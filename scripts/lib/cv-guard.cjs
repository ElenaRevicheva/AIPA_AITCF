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

/**
 * PLAIN VOICE (15 Dec 2026, Elena): a kit for a job that does NOT ask for hand coding must read as hers — an executive
 * who directs AI agents — "without all that super terminology, jargonized engineering numbers". The live kits of 14 Dec
 * printed "600+ automated tests" three times, "five-provider chain" twice and "Build: Python · TypeScript · FastAPI ·
 * PostgreSQL · Docker", which is exactly what draws the Python 5+ years seats. These words are refused in the executive
 * voice only; postings that ask for hand coding keep the engineering bank unchanged. Content words about her work with
 * AI (Claude Code, Cursor, AI agents, CRM, HubSpot, APIs) are allowed.
 */
const JARGON = [
  /\bfail[- ]closed\b/i, /\bgolden[- ]set\b/i, /\bunit,? integration\b/i, /\bagentic pipeline\b/i, /\borchestration\b/i,
  /\bpgvector\b/i, /\bRAG\b/, /\bLangGraph\b/i, /\bLangChain\b/i, /\bFastAPI\b/i, /\bDocker\b/i, /\bPostgreSQL\b/i,
  /\bTypeScript\b/i, /\bNode\.js\b/i, /\bPython\b/i, /\bPlaywright\b/i, /\bcron\b/i, /\bREST APIs?\b/i, /\bLLM routing\b/i,
  /\bmulti-provider\b/i, /\bfive-provider (?:chain|fallback)\b/i, /\b\d[\d,]*\+? automated tests\b/i, /\bdeterministic\b/i,
  /\boffline evaluation\b/i, /\bacceptance tests?\b/i, /\bLLM\b/, /\bAI-native development environment\b/i,
  /\bimplementation execution\b/i, /\bmodel calls?\b/i, /\bconfig change\b/i,
];

/** The engineering words in a text written in her executive voice. Empty = plain. */
function plainVoiceProblems(text) {
  const s = String(text == null ? '' : text);
  return JARGON.map((re) => (s.match(re) || [])[0]).filter(Boolean);
}

module.exports = { findLeaks, assertPrintable, RULES, plainVoiceProblems, JARGON };
