'use strict';
/**
 * cv-guard.cjs — the last gate before any CV text reaches a PDF.
 *
 * WHY (3 Dec 2026). Elena, applying to Firstwork, found our provenance line at the bottom of her CV:
 * "Figures are minimums from production logs and the live CRM, counted 28–29 September 2026; CRM totals
 * re-checked 6 October 2026…". Her words: "make sure it never happens again — it clearly shows that ai agent
 * creates my cvs". A recruiter reads that as a machine-made CV. Removing the one line fixed one leak; this gate
 * makes the whole class impossible: build-lane-cv.cjs calls assertPrintable() on every string it draws, so a CV
 * carrying any internal note, pipeline word, third-person "she/her", placeholder or source tag is REFUSED (the
 * build fails loudly) instead of being written and attached.
 *
 * The list names META text (how the CV was made), never content. Her real work with AI agents, LLMs and CRMs is
 * content and is allowed. Tests: node scripts/test-cv-guard.cjs
 */

const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';

const RULES = [
  ['provenance footnote', /figures are minimums/i],
  ['provenance footnote', /production logs and the live CRM/i],
  ['measurement date', new RegExp(`\\b(?:counted|re-?checked|measured|verified|recounted)\\s+(?:on\\s+the\\s+server\\s+)?\\d{1,2}(?:\\s*[–-]\\s*\\d{1,2})?\\s+${MONTH}\\b`, 'i')],
  ['measurement date', new RegExp(`\\b(?:count|figures?|numbers?)\\s+as\\s+of\\s+\\d{1,2}\\s+${MONTH}\\b`, 'i')],
  ['pipeline word', /\bcv[-_ ]?(?:bank|compose|composer|guard)\b/i],
  ['pipeline word', /\bposting[- ]shaped\b/i],
  ['pipeline word', /\bline bank\b/i],
  ['pipeline word', /\bverbatim from\b/i],
  ['pipeline word', /\b(?:the\s+)?(?:composer|independent reviewer)\b/i],
  ['pipeline word', /\bfit[_ ]note\b/i],
  ['AI authorship', /\b(?:generated|written|drafted|composed|tailored)\s+by\s+(?:an?\s+)?(?:AI|LLM|model|GPT|Claude|Gemini|Grok|agent|bot)\b/i],
  ['AI authorship', /\bas an AI\b/i],
  ['third person about her', /\b(?:she|her|hers|herself)\b/i],
  ['third person about her', /\bElena(?:'s|’s)\b/],
  ['placeholder', /\[(?:edit|todo|placeholder|insert|tbd)[^\]]*\]/i],
  ['placeholder', /\b(?:TODO|FIXME|TBD|lorem ipsum)\b/],
  ['placeholder', /\{\{[^}]*\}\}/],
  ['source tag', /\{[A-Z]:[\w.-]+\}/],
];

/** Every rule the text breaks, as [label, matched text]. Empty = printable. */
function findLeaks(text) {
  const s = String(text == null ? '' : text);
  const out = [];
  for (const [label, re] of RULES) { const m = s.match(re); if (m) out.push([label, m[0]]); }
  return out;
}

/** Throws if the text must not appear on a CV. Called on every string a CV builder draws. */
function assertPrintable(text, where) {
  const leaks = findLeaks(text);
  if (!leaks.length) return text;
  const err = new Error(`CV GUARD: refused to print ${leaks.map(([l, m]) => `${l} ("${m}")`).join(', ')}${where ? ` in ${where}` : ''}: "${String(text).slice(0, 140)}"`);
  err.code = 'CV_GUARD';
  throw err;
}

module.exports = { findLeaks, assertPrintable, RULES };
