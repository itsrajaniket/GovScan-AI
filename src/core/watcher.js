// src/core/watcher.js
// Career page watcher with CSS-selector content hashing & link extraction.
// Tracks source health, respects politeness delays, detects updates.

import * as cheerio from 'cheerio';
import { createHash } from 'crypto';
import { getDB, save } from './database.js';
import { verifyNoticeCandidate, isOfficialDomain } from './verify.js';

/**
 * Fetch HTML of a career page politely.
 */
async function fetchPage(url) {
  const fetch = (await import('node-fetch')).default;
  const https = (await import('https')).default;
  const agent = new https.Agent({ rejectUnauthorized: false });
  const res = await fetch(url, {
    agent,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    timeout: 30000,
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }

  return await res.text();
}

/**
 * Check a single source for changes and extract new notice links.
 *
 * @param {Object} source
 * @param {string} source.id - Unique ID (e.g., 'cdac')
 * @param {string} source.name - Friendly name
 * @param {string} source.career_url - URL of careers page
 * @param {string} source.css_selector - CSS selector targeting the notices area/table
 * @returns {Promise<{ changed: boolean, notices: Array, error: string|null }>}
 */
export async function checkSource(source) {
  const db = await getDB();

  try {
    const html = await fetchPage(source.career_url);
    const $ = cheerio.load(html);

    // Strip header/nav/footer chrome so site menus never eat the top-25 link budget
    $('header, nav, footer, ul.menu, .navbar, .sidehoverbar, #myTopnavlist').remove();

    const bodyTextLen = $('body').text().replace(/\s+/g, ' ').trim().length;
    const isSpaShell = (html.includes('<div id="root">') || html.includes('<app-root')) && bodyTextLen < 200;

    // Select the configured CSS container; track whether the configured selector matched itself
    const explicitTarget = $(source.css_selector);
    const selectorMatched = explicitTarget.length > 0;
    let targetArea = selectorMatched ? explicitTarget : $('main, #content, .content, table, body');

    // Count non-trivial links inside the explicit CSS selector so silent selector breakage is surfaced
    const countValidLinks = ($root) => $root.find('a').filter((_, el) => {
      const h = $(el).attr('href') || '';
      return h && !h.startsWith('#') && !h.startsWith('javascript:');
    }).length;
    const selectorLinksCount = selectorMatched ? countValidLinks(explicitTarget) : 0;

    // Collect ordered anchor elements (supporting bottom-up tables via reverse_anchors)
    let anchorElems = targetArea.find('a').get();
    if (source.reverse_anchors) {
      anchorElems = anchorElems.reverse();
    }

    // Hash normalized (URL + text) anchor list rather than raw HTML so dynamic CSRF/timestamps don't trigger false changes
    const linkSignatures = [];
    const seenSig = new Set();
    for (const a of anchorElems) {
      const $a = $(a);
      const href = ($a.attr('href') || '').trim();
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
      let fullUrl;
      try {
        fullUrl = new URL(href, source.career_url).href;
      } catch {
        continue;
      }
      const text = $a.text().replace(/\s+/g, ' ').trim();
      const sig = `${fullUrl}|${text}`;
      if (!seenSig.has(sig)) {
        seenSig.add(sig);
        linkSignatures.push(sig);
      }
    }

    const currentHash = createHash('sha256').update(linkSignatures.join('\n')).digest('hex');

    // Check stored hash in table
    const storedHashRow = db.exec(`SELECT content_hash FROM source_health WHERE source_id = ?`, [source.id]);
    const storedHash = storedHashRow.length && storedHashRow[0].values.length ? storedHashRow[0].values[0][0] : null;

    const changed = !storedHash || storedHash !== currentHash;
    const notices = [];
    const seenUrls = new Set();

    if (changed) {
      for (const a of anchorElems) {
        if (notices.length >= 25) break;
        const $a = $(a);
        const href = $a.attr('href');
        const text = $a.text().replace(/\s+/g, ' ').trim();
        // Extract row / block context to catch annual reports, dates, or historical years in the table row
        const rowContext = $a.closest('tr, li, .item, .card, .views-row, .update-item').text().replace(/\s+/g, ' ').trim();
        const contextualText = rowContext && rowContext.length > text.length ? `${text} - ${rowContext}` : text;

        if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
          let fullUrl;
          try {
            fullUrl = new URL(href, source.career_url).href;
          } catch {
            continue;
          }
          if (seenUrls.has(fullUrl)) continue;
          seenUrls.add(fullUrl);

          // Verify if it's a vacancy link
          const check = verifyNoticeCandidate(contextualText, fullUrl);
          if (check.isVacancy) {
            notices.push({
              source_id: source.id,
              source_name: source.name,
              title: (text && text.length > 10 ? text : rowContext.slice(0, 100)) || (source.name + ' Notification'),
              url: fullUrl,
              isCorrigendum: check.isCorrigendum,
              confidence: check.confidence,
              source_type: 'watcher',
            });
          }
        }
      }
    }

    // Update source health: healthy when configured selector still holds live links (not a SPA shell/selector rot)
    const now = new Date().toISOString();
    const hasItems = notices.length > 0 || (selectorMatched && !isSpaShell && selectorLinksCount > 0);

    db.run(`
      INSERT INTO source_health (source_id, source_name, last_checked, last_found_items, consecutive_empty_checks, is_healthy, content_hash)
      VALUES (?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT(source_id) DO UPDATE SET
        last_checked = ?,
        last_found_items = CASE WHEN ? THEN ? ELSE last_found_items END,
        consecutive_empty_checks = CASE WHEN ? THEN 0 ELSE consecutive_empty_checks + 1 END,
        is_healthy = 1,
        content_hash = ?
    `, [
      source.id, source.name, now, hasItems ? now : null, hasItems ? 0 : 1, currentHash,
      now, hasItems ? 1 : 0, now, hasItems ? 1 : 0, currentHash
    ]);
    save();

    return { changed, notices, error: null };
  } catch (err) {
    db.run(`
      INSERT INTO source_health (source_id, source_name, last_checked, is_healthy)
      VALUES (?, ?, datetime('now'), 0)
      ON CONFLICT(source_id) DO UPDATE SET
        last_checked = datetime('now'),
        is_healthy = 0
    `, [source.id, source.name]);
    save();

    return { changed: false, notices: [], error: err.message };
  }
}
