// src/core/verify.js
// Verification step: determines if a link/item is a valid vacancy notice.
// Rules:
// 1. Official domain check (.gov.in, .nic.in, .ac.in, .res.in, PSU domains)
// 2. Keyword heuristic first (skip results, admit cards, tenders, etc.)
// 3. Corrigendum detection (routes to corrigendum flow)
// 4. Ambiguity handling (uses Gemini classification only if strictly needed)

import { getConfig } from './config.js';

/**
 * Check if a URL belongs to a recognized official/PSU domain.
 */
export function isOfficialDomain(urlStr) {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();

    const config = getConfig();
    const allowedSuffixes = config.settings?.pipeline?.official_domains || [
      '.gov.in', '.nic.in', '.ac.in', '.res.in',
      '.cdac.in', '.isro.gov.in', '.drdo.gov.in',
      '.bel-india.in', '.bhel.in', '.ecil.co.in'
    ];

    for (const suffix of allowedSuffixes) {
      if (host.endsWith(suffix) || host === suffix.replace(/^\./, '')) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Choose the higher-priority notice URL between an existing candidate and a new one.
 * Always prefers direct `.pdf` links over HTML landing pages, and rejects registration portals.
 */
export function pickPreferredNoticeUrl(currentUrl, candidateUrl) {
  if (!candidateUrl || !candidateUrl.startsWith('http')) return currentUrl;
  const lower = candidateUrl.toLowerCase();
  // Never pick registration / login portals as a notification document
  if (lower.includes('cdn.digialm.com') || lower.includes('/eforms/')) return currentUrl;
  if (!currentUrl) return candidateUrl;
  const currentIsPdf = currentUrl.toLowerCase().includes('.pdf');
  const candidateIsPdf = lower.includes('.pdf');
  if (candidateIsPdf && !currentIsPdf) return candidateUrl;
  return currentUrl;
}

/**
 * Verify a title or notice headline using keyword heuristics.
 *
 * @param {string} text - Title or anchor text
 * @param {string} url - Link URL
 * @returns {Object} {
 *   isVacancy: boolean,
 *   isCorrigendum: boolean,
 *   skipReason: string | null,
 *   confidence: 'high' | 'medium' | 'low'
 * }
 */
export function verifyNoticeCandidate(text = '', url = '') {
  // Extract path from url so domain names (e.g. sarkariresult.com) don't falsely trigger skip keywords
  let pathOnly = url;
  try {
    const parsed = new URL(url);
    pathOnly = parsed.pathname;
  } catch {}

  const textNormalized = text.toLowerCase().trim();
  const urlNormalized = url.toLowerCase();
  const fullNormalized = `${textNormalized} ${pathOnly.toLowerCase()}`;
  const config = getConfig();

  // Reject empty JS login/registration portals and generic registration link anchors
  if (
    urlNormalized.includes('cdn.digialm.com') ||
    urlNormalized.includes('/eforms/') ||
    urlNormalized.includes('/syllabus/') ||
    urlNormalized.includes('/press-note/') ||
    (!urlNormalized.endsWith('.pdf') && /^(registration link|apply online|click here to apply|login)$/i.test(textNormalized))
  ) {
    return {
      isVacancy: false,
      isCorrigendum: false,
      skipReason: 'Portal registration/syllabus/press-note URL skipped',
      confidence: 'high',
    };
  }

  const skipKeywords = config.settings?.pipeline?.verify_keywords_skip || [
    'admit card', 'call letter', 'hall ticket',
    'answer key', 'result', 'marks', 'score card', 'merit list', 'list of selected', 'candidates selected', 'information handout',
    'tender', 'quotation', 'expression of interest', 'eoi',
    'minutes of meeting', 'annual report', 'rejected list', 'cancellation',
    'amendment order', 'hallmarking', 'advisory committee', 'executive committee',
    'peer review committee', 'gazette notification', 'transfer order', 'seniority list',
    'roster', 'guidelines and exemptions', 'structure of',
    'shortlisted candidate', 'online interview for', 'tentative schedule',
    'syllabus for', 'indicative notice'
  ];

  const corrigendumKeywords = config.settings?.pipeline?.verify_keywords_corrigendum || [
    'corrigendum', 'addendum', 'amendment', 'erratum', 'extension of last date', 'date extension'
  ];

  // 0. Historical year filter (Drop notices with explicit years older than currentYear - 1)
  const currentYear = new Date().getFullYear();
  const minAllowedYear = currentYear - 1; // e.g. 2025 when currentYear is 2026
  const yearMatches = fullNormalized.match(/\b(19\d\d|20\d\d)\b/g);
  if (yearMatches) {
    const years = yearMatches
      .map(y => parseInt(y, 10))
      .filter(y => y >= 1990 && y <= currentYear + 2);
    // If explicit years are found and all of them are older than minAllowedYear, skip
    if (years.length > 0 && years.every(y => y < minAllowedYear)) {
      return {
        isVacancy: false,
        isCorrigendum: false,
        skipReason: `Historical notice year detected (${years.join(', ')} < ${minAllowedYear})`,
        confidence: 'high',
      };
    }
  }

  // 1. Check for skip keywords with word boundary support for single words
  for (const kw of skipKeywords) {
    if (!kw.includes(' ')) {
      const regex = new RegExp(`\\b${kw}s?\\b`, 'i');
      if (regex.test(fullNormalized)) {
        return {
          isVacancy: false,
          isCorrigendum: false,
          skipReason: `Matched skip keyword: "${kw}"`,
          confidence: 'high',
        };
      }
    } else {
      if (fullNormalized.includes(kw)) {
        return {
          isVacancy: false,
          isCorrigendum: false,
          skipReason: `Matched skip keyword: "${kw}"`,
          confidence: 'high',
        };
      }
    }
  }

  // 2. Check for corrigendum keywords
  for (const kw of corrigendumKeywords) {
    if (fullNormalized.includes(kw)) {
      return {
        isVacancy: true,
        isCorrigendum: true,
        skipReason: null,
        confidence: 'high',
      };
    }
  }

  // 3. Positive signals for recruitment/vacancy
  const vacancyKeywords = [
    'recruitment', 'engagement', 'vacancy', 'vacancies', 'advertisement',
    'advt', 'notification', 'project engineer', 'scientist', 'technical assistant',
    'apprentice', 'officer', 'assistant', 'walk-in', 'contract basis', 'applications are invited',
    'online form', 'post', 'trainee', 'faculty', 'executive', 'engineer',
    'grade a', 'grade b', 'grade-a', 'grade-b', 'manager', 'specialist',
    'rbi', 'nabard', 'sebi', 'pfrda', 'irdai', 'ifsca', 'nps', 'fci', 'sidbi', 'ibps'
  ];

  const matchedPositive = vacancyKeywords.some(kw => fullNormalized.includes(kw));

  // If link is directly to a PDF and doesn't match skip keywords, likely a notification
  const isPdf = url.toLowerCase().endsWith('.pdf');

  if (matchedPositive || isPdf) {
    return {
      isVacancy: true,
      isCorrigendum: false,
      skipReason: null,
      confidence: matchedPositive ? 'high' : 'medium',
    };
  }

  // Ambiguous case: not explicitly ruled out, but no clear positive indicator
  return {
    isVacancy: false,
    isCorrigendum: false,
    skipReason: 'No clear recruitment or vacancy indicator found',
    confidence: 'medium',
  };
}
