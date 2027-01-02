// src/core/pdf-handler.js
// Handles reading and classifying documents: PDF, DOCX, HTML, URL.
// Detects scanned/image PDFs, password-protected PDFs, oversized PDFs.

import fs from 'fs';
import path from 'path';
import https from 'https';
import { createHash } from 'crypto';
import * as cheerio from 'cheerio';
import { verifyNoticeCandidate } from './verify.js';

/**
 * Inspect magic bytes to identify PDF, JPEG, PNG, or HTML files reliably.
 */
function detectMagicFormat(buffer) {
  if (!buffer || buffer.length < 4) return null;
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) return 'pdf'; // %PDF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return 'png';
  const head = buffer.slice(0, 256).toString('utf-8').trimStart().toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return 'html';
  return null;
}

/**
 * Classify and read a document file.
 * Returns:
 * {
 *   type: 'pdf' | 'image' | 'docx' | 'html' | 'text',
 *   buffer: Buffer (for PDFs/images to send to Gemini vision),
 *   text: string (extracted text, for non-PDF or fallback),
 *   embeddedPdfUrl: string | null (for HTML pages wrapping a PDF link),
 *   hash: string (SHA-256 of the file),
 *   pageCount: number | null,
 *   isScanned: boolean,
 *   isPasswordProtected: boolean,
 *   isTooLarge: boolean,
 *   mimeType: string,
 *   warnings: string[],
 * }
 */
export async function readDocument(filePath, sourceUrl = null) {
  const ext = path.extname(filePath).toLowerCase();
  const buffer = fs.readFileSync(filePath);
  const hash = createHash('sha256').update(buffer).digest('hex');
  const magic = detectMagicFormat(buffer);

  const result = {
    type: 'unknown',
    buffer: null,
    text: null,
    embeddedPdfUrl: null,
    hash,
    pageCount: null,
    isScanned: false,
    isPasswordProtected: false,
    isTooLarge: false,
    mimeType: 'application/octet-stream',
    warnings: [],
  };

  if (magic === 'jpg' || ext === '.jpg' || ext === '.jpeg') {
    return handleImage(buffer, 'image/jpeg', result);
  } else if (magic === 'png' || ext === '.png') {
    return handleImage(buffer, 'image/png', result);
  } else if (magic === 'html' || ext === '.html' || ext === '.htm') {
    return handleHTML(buffer, hash, result, sourceUrl);
  } else if (magic === 'pdf' || ext === '.pdf') {
    return await handlePDF(buffer, hash, result);
  } else if (ext === '.docx' || ext === '.doc') {
    return await handleDocx(buffer, hash, result);
  } else if (ext === '.txt') {
    return handleText(buffer, hash, result);
  } else {
    result.warnings.push(`Unknown file extension: ${ext}. Attempting to read as text.`);
    return handleText(buffer, hash, result);
  }
}

function handleImage(buffer, mimeType, result) {
  result.type = 'image';
  result.mimeType = mimeType;
  result.buffer = buffer;
  return result;
}

/**
 * Detect legacy font-encoded PDFs (e.g., Kruti Dev / Chanakya / Nudi) where pdf-parse
 * extracts garbled ASCII/Latin-1 punctuation instead of readable Unicode text.
 */
function isGarbledLegacyFont(text) {
  if (!text || text.length < 100) return false;
  const sample = text.slice(0, 6000);
  const latinExtendedMatches = (sample.match(/[\u00C0-\u00FF\u0152-\u0178]/g) || []).length;
  const krutiClusters = (sample.match(/[a-z][\[\\\]\/;{}][a-zA-Z]|[A-Za-z][&@][a-z0-9]/g) || []).length;
  return latinExtendedMatches >= 8 || krutiClusters >= 10;
}

async function handlePDF(buffer, hash, result) {
  result.type = 'pdf';
  result.mimeType = 'application/pdf';
  result.buffer = buffer;

  // Check for password protection (look for /Encrypt in PDF header)
  const headerStr = buffer.slice(0, Math.min(buffer.length, 4096)).toString('latin1');
  if (!headerStr.startsWith('%PDF')) {
    result.warnings.push('File does not start with %PDF header — may not be a valid PDF.');
  }

  // Check full file for encryption
  const fullStr = buffer.toString('latin1');
  if (fullStr.includes('/Encrypt')) {
    result.isPasswordProtected = true;
    result.warnings.push('PDF appears to be password-protected. Flagging for manual review.');
    return result;
  }

  // Try to extract text to detect if it's scanned
  try {
    // Dynamic import since pdf-parse is CJS
    const pdfParse = (await import('pdf-parse')).default;
    const pdfData = await pdfParse(buffer);
    result.text = pdfData.text;
    result.pageCount = pdfData.numpages;

    // If extracted text is very short relative to page count, likely scanned
    const textLength = (pdfData.text || '').replace(/\s+/g, '').length;
    if (pdfData.numpages > 0 && textLength < pdfData.numpages * 50) {
      result.isScanned = true;
      result.warnings.push(
        `PDF appears to be scanned/image-based (${textLength} chars from ${pdfData.numpages} pages). ` +
        `Will send as image to Gemini vision.`
      );
    } else if (isGarbledLegacyFont(pdfData.text)) {
      result.isScanned = true;
      result.warnings.push(
        `PDF uses legacy font encoding (e.g. Kruti Dev / non-Unicode Indic). Routing to Gemini PDF vision for readable translation.`
      );
    }

    // Check for oversized PDFs
    if (pdfData.numpages > 50) {
      result.isTooLarge = true;
      result.warnings.push(
        `PDF has ${pdfData.numpages} pages (>50). Will be flagged as "too_large_for_auto_check" ` +
        `or sent in page ranges.`
      );
    }
  } catch (err) {
    result.warnings.push(`Could not parse PDF text: ${err.message}. Will send raw PDF to Gemini.`);
    result.isScanned = true; // Assume scanned if we can't parse
  }

  return result;
}

async function handleDocx(buffer, hash, result) {
  result.type = 'docx';
  result.mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  result.hash = hash;

  try {
    const mammoth = await import('mammoth');
    const docResult = await mammoth.default.extractRawText({ buffer });
    result.text = docResult.value;
    if (!result.text || result.text.trim().length < 20) {
      result.warnings.push('DOCX extracted text is very short. May be an image-heavy document.');
    }
  } catch (err) {
    result.warnings.push(`Failed to extract text from DOCX: ${err.message}`);
  }

  return result;
}

function handleHTML(buffer, hash, result, sourceUrl = null) {
  result.type = 'html';
  result.mimeType = 'text/html';
  result.hash = hash;

  try {
    const htmlStr = buffer.toString('utf-8');
    const $ = cheerio.load(htmlStr);

    // Search for an embedded detailed advertisement PDF (1-hop wrapper support)
    if (sourceUrl) {
      let bestPdf = null;
      $('a').each((_, a) => {
        if (bestPdf) return;
        let href = $(a).attr('href');
        if (!href) return;
        // Handle SEBI-style JS wrappers like javascript: setIframeCareer('...', 'https://...pdf')
        if (/^javascript:/i.test(href)) {
          const jsMatch = href.match(/https?:\/\/[^'"\s)]+\.pdf/i);
          if (!jsMatch) return;
          href = jsMatch[0];
        }
        if (!href.toLowerCase().includes('.pdf')) return;
        const linkText = $(a).text().replace(/\s+/g, ' ').trim();
        try {
          const fullPdfUrl = new URL(href, sourceUrl).href;
          if (!/^https?:\/\//i.test(fullPdfUrl)) return;
          const check = verifyNoticeCandidate(linkText || 'Advertisement PDF', fullPdfUrl);
          if (check.isVacancy) {
            bestPdf = fullPdfUrl;
          }
        } catch {}
      });
      result.embeddedPdfUrl = bestPdf;
    }

    // Strip navigation, scripts, headers, footers before extracting clean body text
    $('script, style, noscript, nav, header, footer, aside, .navbar, .sidebar, .menu, .breadcrumb').remove();
    const mainArea = $('main, #content, .content, article').first();
    const textSource = mainArea.length ? mainArea : $('body');
    result.text = (textSource.text() || $.text()).replace(/\s+/g, ' ').trim();
  } catch (err) {
    result.warnings.push(`Failed to extract text from HTML: ${err.message}`);
  }

  return result;
}

function handleText(buffer, hash, result) {
  result.type = 'text';
  result.mimeType = 'text/plain';
  result.hash = hash;
  result.text = buffer.toString('utf-8');
  return result;
}

const sslAgent = new https.Agent({ rejectUnauthorized: false });

/**
 * Fetch a URL and save to data/notices/.
 * Returns the local file path, or throws if the download fails.
 */
export async function downloadNotice(url, noticesDir) {
  const fetch = (await import('node-fetch')).default;
  const isHttps = url.toLowerCase().startsWith('https://');

  const response = await fetch(url, {
    ...(isHttps ? { agent: sslAgent } : {}),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/pdf,image/jpeg,image/png,application/xhtml+xml,*/*',
    },
    timeout: 30000,
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText} for ${url}`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const buffer = Buffer.from(await response.arrayBuffer());
  const magic = detectMagicFormat(buffer);

  // Determine accurate extension using magic bytes first, then content-type
  let ext = '.pdf';
  if (magic === 'jpg' || contentType.includes('image/jpeg') || contentType.includes('image/jpg')) {
    ext = '.jpg';
  } else if (magic === 'png' || contentType.includes('image/png')) {
    ext = '.png';
  } else if (magic === 'html' || contentType.includes('html')) {
    ext = '.html';
  } else if (magic === 'pdf' || contentType.includes('application/pdf')) {
    ext = '.pdf';
  } else if (contentType.includes('msword') || contentType.includes('wordprocessing')) {
    ext = '.docx';
  } else if (contentType.includes('text/plain')) {
    ext = '.txt';
  } else if (/\.(jpg|jpeg)(\?|$)/i.test(url)) {
    ext = '.jpg';
  } else if (/\.png(\?|$)/i.test(url)) {
    ext = '.png';
  }

  // Generate a filename from the URL
  const urlSlug = url
    .replace(/https?:\/\//, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .slice(0, 80);
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = `${timestamp}_${urlSlug}${ext}`;
  const filePath = path.join(noticesDir, filename);

  fs.mkdirSync(noticesDir, { recursive: true });
  fs.writeFileSync(filePath, buffer);

  return { filePath, contentType, size: buffer.length };
}
