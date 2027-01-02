// src/cli/calendar.js
// Annual Exam Calendar Parser & Forecast Manager
// Reads yearly exam calendars (UPSC, SSC, IBPS, BPSC, UPPSC, MPPSC, etc.),
// extracts only exams matching the candidate profile via Gemini,
// and stores them into the separate `exam_calendar` table (`📅 Exam Roadmap` dashboard tab).
//
// Usage:
//   node src/cli/calendar.js <url-or-local-pdf>
//   node src/cli/calendar.js --list

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { getConfig } from '../core/config.js';
import { downloadNotice, readDocument } from '../core/pdf-handler.js';
import { checkEligibility, getCounterStats, canCallAPI } from '../core/gemini.js';
import { upsertCalendarEntry, queryCalendar, closeDB } from '../core/database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');

function parseCalendarJson(rawText) {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
  if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();
  const parsed = JSON.parse(cleaned);
  return Array.isArray(parsed) ? parsed : [parsed];
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list')) {
    const items = await queryCalendar();
    console.log(`\n📅 GovScan AI — Stored Annual Exam Calendar (${items.length} entries)\n`);
    for (const it of items) {
      console.log(`  [Tier ${it.likely_tier}] ${it.expected_advt_display} | ${it.organisation} — ${it.exam_name} (Exam: ${it.expected_exam_date || 'TBD'})`);
    }
    closeDB(false);
    return;
  }

  const input = args.find(a => !a.startsWith('--'));
  if (!input) {
    console.log('Usage:');
    console.log('  npm run calendar -- <url-or-pdf-path>   Parse an annual exam calendar into the 2027 Roadmap');
    console.log('  npm run calendar -- --list              List all stored exam calendar forecasts');
    process.exit(1);
  }

  const config = getConfig();
  if (!config.gemini.apiKey) {
    console.error('❌ ERROR: GEMINI_API_KEY is not set in .env');
    process.exit(1);
  }

  const calPromptPath = path.join(ROOT, 'config', 'calendar_prompt.txt');
  const calendarPrompt = fs.readFileSync(calPromptPath, 'utf-8');

  let filePath = input;
  let sourceUrl = null;
  if (/^https?:\/\//i.test(input)) {
    sourceUrl = input;
    console.log(`🌐 Downloading calendar: ${input}`);
    const dl = await downloadNotice(input, config.paths.notices);
    filePath = dl.filePath;
  } else {
    filePath = path.resolve(input);
    if (!fs.existsSync(filePath)) {
      console.error(`❌ File not found: ${filePath}`);
      process.exit(1);
    }
  }

  const doc = await readDocument(filePath, sourceUrl);
  if (doc.isPasswordProtected) {
    console.error('❌ Calendar PDF is password-protected.');
    process.exit(1);
  }

  if (!canCallAPI(config.gemini.dailyLimit)) {
    console.error('❌ Daily Gemini API limit reached.');
    process.exit(1);
  }

  const isTextPdf = doc.type === 'pdf' && !doc.isScanned && doc.text && doc.text.trim().length >= 200;
  const useInlineMedia = doc.type === 'image' || (doc.type === 'pdf' && !isTextPdf);

  const stats = getCounterStats(config.gemini.dailyLimit);
  console.log(`🤖 Extracting profile-aligned exams via Gemini (${useInlineMedia ? doc.type + ' vision' : 'text mode'}) [Calls: ${stats.calls}/${stats.limit}]...`);

  const res = await checkEligibility({
    apiKey: config.gemini.apiKey,
    model: config.gemini.model,
    dailyLimit: config.gemini.dailyLimit,
    promptTemplate: calendarPrompt,
    profileJson: config.profileJson,
    pdfBuffer: useInlineMedia ? doc.buffer : null,
    textContent: !useInlineMedia ? doc.text : null,
    mimeType: doc.mimeType,
  });

  const entries = parseCalendarJson(res.raw);
  let inserted = 0;
  let updated = 0;

  for (const item of entries) {
    const tier = parseInt(item.likely_tier, 10);
    if (isNaN(tier) || tier > 3) continue; // Only keep Tier 1-3 relevant exams
    const r = await upsertCalendarEntry({
      ...item,
      source_url: sourceUrl || path.basename(filePath),
    });
    if (r.action === 'inserted') inserted++;
    else updated++;
  }

  console.log(`✅ Calendar processed! Extracted ${entries.length} relevant exam(s) -> Inserted: ${inserted}, Updated: ${updated}`);
  closeDB(true);

  // Refresh dashboard so Exam Roadmap tab shows immediately
  console.log('🖥️  Regenerating dashboard...');
  execSync('node src/cli/dashboard.js', { cwd: ROOT, stdio: 'inherit' });
}

main().catch(err => {
  console.error(`❌ Calendar error: ${err.message}`);
  process.exit(1);
});
