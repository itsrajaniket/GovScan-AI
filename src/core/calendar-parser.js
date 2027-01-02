// src/core/calendar-parser.js
// Shared parser & pipeline helper for multi-exam Annual Exam Calendars.
// Used by both `src/cli/calendar.js` and `src/cli/discover.js` so calendar
// forecasts route cleanly into `exam_calendar` without polluting live `jobs`.

import fs from 'fs';
import path from 'path';
import { checkEligibility } from './gemini.js';
import { upsertCalendarEntry } from './database.js';

const CALENDAR_PATTERN = /\b(exam(ination)?\s+calendar|annual\s+(exam\s+)?(calendar|planner)|tentative\s+calendar(\s+of\s+examinations?)?|proposed\s+examination\s+programme)\b/i;

/**
 * Determine whether a discovered notice title/URL is an Annual Exam Calendar
 * rather than a single recruitment advertisement.
 */
export function isExamCalendarCandidate(title = '', url = '') {
  let cleanUrl = String(url || '');
  try {
    cleanUrl = decodeURIComponent(cleanUrl);
  } catch {}
  const normalized = `${title || ''} ${cleanUrl}`.replace(/[_-]+/g, ' ');
  return CALENDAR_PATTERN.test(normalized);
}

/**
 * Parse raw Gemini JSON text into an array of exam calendar entries.
 */
export function parseCalendarJson(rawText) {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
  if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();
  const parsed = JSON.parse(cleaned);
  return Array.isArray(parsed) ? parsed : [parsed];
}

/**
 * Run Gemini extraction with `config/calendar_prompt.txt` on a parsed document
 * and upsert Tier 1-3 relevant entries into `exam_calendar`.
 */
export async function processCalendarDocument({ doc, sourceRef, config }) {
  const calPromptPath = path.join(config.paths.root, 'config', 'calendar_prompt.txt');
  const calendarPrompt = fs.readFileSync(calPromptPath, 'utf-8');

  const isTextPdf = doc.type === 'pdf' && !doc.isScanned && doc.text && doc.text.trim().length >= 200;
  const useInlineMedia = doc.type === 'image' || (doc.type === 'pdf' && !isTextPdf);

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
      source_url: sourceRef || '',
    });
    if (r.action === 'inserted') inserted++;
    else updated++;
  }

  return {
    extracted: entries.length,
    inserted,
    updated,
    tokensUsed: res.tokensUsed,
    modelUsed: res.modelUsed,
    mode: useInlineMedia ? `${doc.type} vision` : 'text mode',
  };
}
