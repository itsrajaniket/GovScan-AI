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
import { getCounterStats, canCallAPI } from '../core/gemini.js';
import { queryCalendar, closeDB } from '../core/database.js';
import { processCalendarDocument } from '../core/calendar-parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');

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

  const stats = getCounterStats(config.gemini.dailyLimit);
  console.log(`🤖 Extracting profile-aligned exams via Gemini [Calls: ${stats.calls}/${stats.limit}]...`);

  const calRes = await processCalendarDocument({
    doc,
    sourceRef: sourceUrl || path.basename(filePath),
    config,
  });

  console.log(`✅ Calendar processed (${calRes.mode})! Extracted ${calRes.extracted} relevant exam(s) -> Inserted: ${calRes.inserted}, Updated: ${calRes.updated}`);
  closeDB(true);

  // Refresh dashboard so Exam Roadmap tab shows immediately
  console.log('🖥️  Regenerating dashboard...');
  execSync('node src/cli/dashboard.js', { cwd: ROOT, stdio: 'inherit' });
}

main().catch(err => {
  console.error(`❌ Calendar error: ${err.message}`);
  process.exit(1);
});
