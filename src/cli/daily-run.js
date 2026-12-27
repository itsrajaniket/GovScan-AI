// src/cli/daily-run.js
// Daily Master Pipeline:
// Intended to be triggered daily via Windows Task Scheduler (e.g. at 8:30 AM).
//
// Pipeline Steps:
// 1. Logging setup (logs/daily_YYYY-MM-DD.log)
// 2. Mark expired jobs & run deadline reminders (7d/2d + Sunday weekly report)
// 3. Source health audit (alert if any watcher or feed silent >= 7 days)
// 4. Discovery runner (poll watchers & Google Alerts, verify, evaluate with Gemini, alert)
// 5. Refresh Local HTML Dashboard & Multi-Tab Excel Workbook (and Telegram dispatch)
// 6. Automated Git sync (commit & push docs/index.html to GitHub Pages once daily)
// 7. Catch any pipeline failure and send an urgent alert to Telegram

import fs from 'fs';
import path from 'path';
import dns from 'dns';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';
import { getConfig } from '../core/config.js';
import { getDB, closeDB } from '../core/database.js';
import { sendMessage, sendDocument } from '../core/telegram.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');

/**
 * Wait briefly for network/DNS readiness (handles laptop wake-from-sleep Wi-Fi delays).
 */
async function waitForNetwork(maxAttempts = 4, delayMs = 15000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await dns.promises.lookup('api.telegram.org');
      return true;
    } catch {
      if (attempt < maxAttempts) {
        console.log(`🌐 Network not ready yet (attempt ${attempt}/${maxAttempts}). Waiting ${delayMs / 1000}s...`);
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
  return false;
}

// Helper to run a CLI script and capture output to log
function runScript(scriptRelativePath, args = []) {
  return new Promise((resolve, reject) => {
    const fullPath = path.join(ROOT, scriptRelativePath);
    const child = spawn(process.execPath, [fullPath, ...args], {
      cwd: ROOT,
      env: process.env,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', data => {
      stdout += data.toString();
      process.stdout.write(data);
    });

    child.stderr.on('data', data => {
      stderr += data.toString();
      process.stderr.write(data);
    });

    child.on('close', code => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`Script ${scriptRelativePath} exited with code ${code}.\n${stderr || stdout}`));
      }
    });

    child.on('error', err => reject(err));
  });
}

/**
 * Check source health table and send a warning if an enabled source has had no updates for 7+ days.
 */
async function checkSourcesHealth() {
  const sourcesPath = path.join(ROOT, 'config', 'sources.json');
  const enabledIds = new Set();
  try {
    const sourcesData = JSON.parse(fs.readFileSync(sourcesPath, 'utf8'));
    for (const w of sourcesData.watchers || []) if (w.enabled) enabledIds.add(w.id);
    for (const r of sourcesData.google_alerts_rss || []) if (r.enabled) enabledIds.add(r.id);
    for (const a of sourcesData.aggregators || []) if (a.enabled) enabledIds.add(a.id);
  } catch {}

  const db = await getDB();
  const rows = db.exec(`
    SELECT source_id, source_name, last_checked, last_found_items, consecutive_empty_checks
    FROM source_health
    WHERE is_healthy = 1
  `);

  if (!rows.length || !rows[0].values.length) return;

  const now = new Date();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const silentSources = [];

  for (const [id, name, lastChecked, lastFound, emptyChecks] of rows[0].values) {
    if (enabledIds.size > 0 && !enabledIds.has(id)) continue; // Ignore disabled sources (e.g. ncs)
    if (lastFound) {
      const lastFoundDate = new Date(lastFound);
      if (now - lastFoundDate > sevenDaysMs) {
        silentSources.push({ id, name, daysSilent: Math.floor((now - lastFoundDate) / (24 * 60 * 60 * 1000)) });
      }
    } else if (emptyChecks >= 7) {
      silentSources.push({ id, name, daysSilent: emptyChecks });
    }
  }

  if (silentSources.length > 0) {
    console.log(`\n⚠️  Found ${silentSources.length} silent source(s) (>= 7 days without new items):`);
    let alertMsg = `⚠️ <b>Source Health Warning</b>\n━━━━━━━━━━━━━━━━━━\nThe following career sources have detected 0 items for 7+ days (possible site layout redesign or CSS selector change):\n\n`;
    for (const s of silentSources) {
      console.log(`   • ${s.name} (${s.id}): ${s.daysSilent} days`);
      alertMsg += `• <b>${s.name}</b> (${s.daysSilent} days silent)\n`;
    }
    alertMsg += `\n<i>Please check career pages in config/sources.json if vacancies are expected.</i>`;
    try {
      await sendMessage(alertMsg);
    } catch (msgErr) {
      console.warn(`⚠️ Source health Telegram alert skipped: ${msgErr.message}`);
    }
  }
  closeDB(false);
}

async function main() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const logDir = path.join(ROOT, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const logFilePath = path.join(logDir, `daily_${todayStr}.log`);

  const logStream = fs.createWriteStream(logFilePath, { flags: 'a' });
  const originalStdout = process.stdout.write.bind(process.stdout);
  const originalStderr = process.stderr.write.bind(process.stderr);

  // Tee stdout and stderr into log file
  process.stdout.write = (chunk, encoding, callback) => {
    logStream.write(chunk, encoding);
    return originalStdout(chunk, encoding, callback);
  };
  process.stderr.write = (chunk, encoding, callback) => {
    logStream.write(chunk, encoding);
    return originalStderr(chunk, encoding, callback);
  };

  console.log('\n' + '='.repeat(65));
  console.log(`🚀 GovScan AI — Daily Automated Run Started [${new Date().toISOString()}]`);
  console.log('='.repeat(65) + '\n');

  const isOnline = await waitForNetwork();
  if (!isOnline) {
    console.warn('📴 Offline: No internet/DNS connectivity detected after retries. Skipping today\'s automated run cleanly.');
    logStream.end();
    return;
  }

  try {
    // Step 1: Run Reminders & Missed Jobs Handler
    console.log('--- Step 1: Deadlines & Reports ---');
    await runScript('src/cli/reminders.js');

    // Step 2: Source Health Check
    console.log('\n--- Step 2: Source Health Audit ---');
    await checkSourcesHealth();

    // Step 3: Run Discovery Engine
    console.log('\n--- Step 3: Discovery Engine ---');
    await runScript('src/cli/discover.js');

    // Step 4: Refresh Local HTML Dashboard & Multi-Tab Excel Workbook
    console.log('\n--- Step 4: Refreshing Local Dashboard & Excel Export ---');
    await runScript('src/cli/dashboard.js');
    await runScript('src/cli/export-excel.js');

    // Keep docs/index.html updated for GitHub Pages
    const dashPath = path.join(ROOT, 'data', 'dashboard.html');
    const docsDir = path.join(ROOT, 'docs');
    fs.mkdirSync(docsDir, { recursive: true });
    if (fs.existsSync(dashPath)) {
      fs.copyFileSync(dashPath, path.join(docsDir, 'index.html'));
      console.log(`🌐 Updated docs/index.html for GitHub Pages.`);
    }

    // Send latest Excel report to Telegram
    const excelFilename = `GovScan_Job_Report_${todayStr}.xlsx`;
    const excelFilePath = path.join(ROOT, 'data', 'exports', excelFilename);
    if (fs.existsSync(excelFilePath)) {
      try {
        await sendDocument(excelFilePath, `📊 GovScan AI — Daily Job Report (${todayStr})\nIncludes all 4 tabs: Ready to Apply, Manual Review, Expired, and Archive.`);
        console.log(`📱 Sent Excel report directly to Telegram.`);
      } catch (docErr) {
        console.warn(`Could not send Excel document: ${docErr.message}`);
      }
    }

    // Step 5: Automated Daily Git Sync (GitHub Pages)
    console.log('\n--- Step 5: Automated Daily Git Sync (GitHub Pages) ---');
    try {
      const statusOutput = execSync('git status --porcelain docs/', { cwd: ROOT }).toString().trim();
      if (statusOutput) {
        console.log('📦 Changes detected in docs/index.html. Staging and committing...');
        execSync('git add docs/', { cwd: ROOT });
        execSync(`git commit -m "chore: automated daily dashboard update [${todayStr}]"`, { cwd: ROOT });
      }

      const aheadCount = parseInt(
        execSync('git rev-list --count @{u}..HEAD', { cwd: ROOT }).toString().trim() || '0',
        10
      );
      if (aheadCount > 0) {
        console.log(`🚀 Syncing ${aheadCount} commit(s) to GitHub Pages (origin/main)...`);
        execSync('git pull --rebase --autostash origin main', { cwd: ROOT });
        execSync('git push origin main', { cwd: ROOT });
        console.log('🚀 Successfully pushed daily update to GitHub Pages.');
      } else {
        console.log('✔️ Everything is already up to date with origin/main. Skipping git push.');
      }
    } catch (gitErr) {
      console.warn(`⚠️ Automated git push skipped/failed: ${gitErr.message}`);
    }

    console.log('\n' + '='.repeat(65));
    console.log(`✅ GovScan AI — Daily Run Completed Successfully [${new Date().toISOString()}]`);
    console.log(`📄 Log saved to: ${logFilePath}`);
    console.log('='.repeat(65) + '\n');
  } catch (err) {
    console.error(`\n❌ CRITICAL: Daily Run Failed: ${err.message}`);
    // Send urgent Telegram alert on failure
    try {
      await sendMessage(`🚨 <b>Daily GovScan Run Failed!</b>\n━━━━━━━━━━━━━━━━━━\nError:\n<code>${err.message.slice(0, 500)}</code>\n\nCheck log: <i>${path.basename(logFilePath)}</i>`);
    } catch (telegramErr) {
      console.error(`Failed to send Telegram alert: ${telegramErr.message}`);
    }
    process.exit(1);
  } finally {
    closeDB(false);
    logStream.end();
  }
}

main();
