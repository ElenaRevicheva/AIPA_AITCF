/**
 * job-tailor.cjs — tailor Elena's CV and technical-defense note to ONE posting, by SELECTION.
 *
 * WHY (28 Sep 2026, Elena): every new "🔥 I Act TODAY" HIRING deal should carry a CV tailored to
 * that posting and a short technical-defense note for the interview. Until now only hand-built
 * kits (KIRA, Niuro) had them; the other deals carried the generic lane CV.
 *
 * THE RULE (same as scripts/build_tailored_cv.py and build-lane-cv.cjs): NO model writes any
 * sentence. Tailoring = which VERIFIED project blocks appear and in what order, the posting's own
 * title as the headline, and which VERIFIED answers from docs/interview/defense-bank.json go in the
 * note. Nothing here can put a claim on a deal that Elena cannot defend.
 *
 * ONE EXCEPTION (1 Oct 2026, Elena: "CV summaries should be written per job"): the SUMMARY may be the
 * 🎯 role defense's one-sentence pitch for this posting. It is not written here — it comes from
 * generateRoleDefense (dist/cover-letter.js), which already rejects any number not in her verified facts,
 * any "solo"/team-lead claim, and passes an independent gpt-5 review. No pitch → the lane summary, as before.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const BANK = path.join(ROOT, 'docs', 'interview', 'defense-bank.json');

// Keywords that make a VERIFIED project block (scripts/build-lane-cv.cjs PROJECTS) relevant.
// Deliberately absent: `espaluz` (its "paying / PayPal / 19 countries" line is still unconfirmed by
// Elena) and `judge` (its 14/20 + 8/18 sample reads as ~55% to an employer — `evalloop` tells the
// same system as a method).
const PROJECT_TAGS = {
  evalloop: ['eval', 'evaluation', 'testing', 'quality', 'accuracy', 'feedback loop', 'feedback', 'llm', 'ai agent',
    'agents', 'agentic', 'rag', 'memory', 'human-in-the-loop', 'human in the loop', 'experiment', 'metrics', 'judg'],
  loop: ['crm', 'hubspot', 'salesforce', 'sales', 'outreach', 'lead', 'pipeline', 'revops', 'marketing automation',
    'email', 'growth', 'account', 'client', 'customer', 'gtm', 'go-to-market', 'acquisition'],
  chain: ['reliab', 'uptime', 'production', 'fallback', 'failover', 'incident', 'on-call', 'monitoring', 'observability',
    'infrastructure', 'devops', 'scal', 'openai', 'anthropic', 'llm provider', 'integration', 'api'],
  api: ['seo', 'geo', 'aeo', 'search', 'visibility', 'content', 'marketing', 'website', 'web', 'analytics', 'audit',
    'public api', 'saas', 'product'],
  film: ['video', 'film', 'filmmak', 'content production', 'motion', 'image generation', 'storytelling', 'media production', 'creative technologist', 'creative ai'],
  studio: ['video', 'image', 'generative', 'creative', 'model', 'pipeline', 'production', 'automation', 'budget'],
};
const CREATIVE_ONLY = new Set(['film', 'studio']);

// Tie-break order per lane (mirrors build-lane-cv.cjs ORDER, minus the two blocks excluded above).
const LANE_ORDER = {
  creative: ['film', 'studio', 'api', 'chain'],
  crm: ['loop', 'api', 'chain', 'evalloop'],
  automation: ['loop', 'chain', 'evalloop', 'api'],
  exec_support: ['loop', 'chain', 'evalloop', 'api'],
  geo: ['api', 'loop', 'chain', 'evalloop'],
  evaluation: ['evalloop', 'chain', 'api', 'loop'],
  default: ['api', 'loop', 'evalloop', 'chain'],
};

// 1 Oct 2026 (Firecrawl Legal Operations Manager): a legal / compliance posting read "AI Automation
// Architect" first and found Elena's Chief Legal Officer years under "Earlier" on page 2. For these
// postings the CLO role moves into Experience on page 1 and the summary leads with it — verified text
// only (resume: Deputy CEO & CLO, E-GOV Operator 2011–2018; IT, legal and compliance teams).
// "Contract" alone is an employment type ("AI Engineer (Contract)"), so only contract-MANAGEMENT titles count.
const LEGAL_TITLE = /\b(legal|counsel|compliance|regulatory|governance|privacy|paralegal|clm)\b|\bcontracts? (manager|management|specialist|administrat\w*|operations)\b/i;
const LEGAL_LEAD = 'Seven years as <b>Deputy CEO and Chief Legal Officer</b> of a state e-government operator: IT, legal and compliance in a heavily regulated environment.';
const LEGAL_PROFILE = LEGAL_LEAD + ' Since 2025 I build and run the AI systems behind my own lab\'s operations — agents do the execution, every irreversible step waits for a human, and every claim traces back to a record.';
const LEGAL_AVAILABLE = [
  'Legal and compliance operations built as systems: intake, routing, approvals, audit trail',
  'Contract and document workflows with a human sign-off before anything irreversible',
  'Data-privacy and licensing compliance: personal-data and secrets gates a buyer can verify',
  'AI-assisted review at volume, with every output checked before it ships',
];
// loop = fail-closed send of signed documents + CRM audit · evalloop = rules enforced in code · chain = traceable output
const LEGAL_ORDER = ['loop', 'evalloop', 'chain'];

// 11 Oct 2026: the line the kit writes on the 🛡️ note when the CV was shaped to the posting by
// scripts/lib/cv-compose.cjs (posting headings + reviewed lines). The audit gives ✓CV only for it, and
// hs-attach-cv.cjs leaves such a deal alone — so no generic lane CV is stapled next to it again.
const CV_MARK = '📎 CV FOR THIS POSTING';
// The older 🛡️ line (selection-only CV) — still a tailored CV for hs-attach-cv's purposes.
const OLD_CV_LINE = 'Tailored CV attached to this note';

const low = (s) => String(s || '').toLowerCase();
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * A tag must start a word: "search" must not fire on "research", nor "api" on "rapid" or "capital"
 * (the first dry run on 20 real postings picked the SEO answer for a coaching role that way). Short
 * tags (≤ 4 letters: api, sla, kpi, rag, crm, seo, geo…) must be the whole word, plural allowed;
 * longer ones are stems ("reliab" → reliability).
 */
function hasTag(text, tag) {
  const t = tag.trim();
  const body = reEsc(t);
  const re = t.length <= 4 && /^[a-z]+$/.test(t)
    ? new RegExp(`(^|[^a-z0-9])${body}s?([^a-z0-9]|$)`)
    : new RegExp(`(^|[^a-z0-9])${body}`);
  return re.test(text);
}
const hits = (text, tags) => tags.filter((t) => hasTag(text, t)).length;

/** The posting's title, safe to use as a CV headline: no location noise, no ' — ' (the builder splits on it). */
function cleanTitle(title) {
  let t = String(title || '').replace(/\s+—\s+/g, ' - ');
  t = t.replace(/\((?:[^)]*\b(remote|latam|americas|worldwide|anywhere|hybrid|on-?site|contract|freelance|part[- ]time|full[- ]time)\b[^)]*)\)/gi, ' ');
  t = t.split(/\s[|•]\s/)[0];
  t = t.replace(/\s+-\s+(remote|latam|americas|worldwide|anywhere|contract|freelance|part[- ]time|full[- ]time)\b.*$/i, '');
  t = t.replace(/\s{2,}/g, ' ').trim();
  return t.length > 70 ? t.slice(0, 70).replace(/\s+\S*$/, '') : t;
}

function slugOf(company, title) {
  const s = `${company}_${cleanTitle(title)}`.normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
    .replace(/[\s-]+/g, '_');
  return s.slice(0, 60).replace(/_+$/, '') || 'job';
}

/**
 * Job spec for build-lane-cv.cjs --job: the lane CV with the posting's title as headline and the
 * three most relevant verified project blocks first. Profile and "available for" stay the lane's.
 */
function tailorJob({ title, company, jd, lane, laneHeadline, summary }) {
  const text = low(`${title}\n${jd}`);
  const base = LANE_ORDER[lane] || LANE_ORDER.default;
  const candidates = Object.keys(PROJECT_TAGS).filter((k) => lane === 'creative' || !CREATIVE_ONLY.has(k));
  const scored = candidates.map((k) => ({
    k, score: hits(text, PROJECT_TAGS[k]), rank: base.includes(k) ? base.indexOf(k) : 99,
  }));
  scored.sort((a, b) => b.score - a.score || a.rank - b.rank);
  let order = scored.slice(0, 3).map((x) => x.k);
  // A creative-lane job is judged on the portfolio, so the films always lead (29 Sep 2026: an "AI Video
  // Producer" posting scored film 1 on narrow tags and the CV shipped without the eight films).
  if (lane === 'creative') order = ['film', ...scored.map((x) => x.k).filter((k) => k !== 'film')].slice(0, 3);
  const legal = lane !== 'creative' && LEGAL_TITLE.test(String(title || ''));
  if (legal) order = LEGAL_ORDER;
  const tagline = legal ? 'legal, compliance and the AI systems that run them'
    : String(laneHeadline || '').split(' — ').slice(1).join(' — ');
  const head = cleanTitle(title) || String(laneHeadline || '').split(' — ')[0];
  const pitch = String(summary || '').replace(/\s+/g, ' ').trim();
  return {
    ...(legal ? { executive_first: true, profile: LEGAL_PROFILE, available: LEGAL_AVAILABLE } : {}),
    // Per-job summary: the checked role-defense pitch. A legal posting keeps the CLO sentence in front of it.
    ...(pitch ? { profile: legal ? `${LEGAL_LEAD} ${pitch}` : pitch, summary_source: 'role-defense pitch (checked)' } : {}),
    _note: 'Auto-tailored by scripts/lib/job-tailor.cjs (selection only; no generated text).',
    base_lane: lane,
    cv: `CV_Elena_Revicheva_${slugOf(company, title)}.pdf`,
    headline: tagline ? `${head} — ${tagline}` : head,
    order,
    _scores: Object.fromEntries(scored.map((x) => [x.k, x.score])),
  };
}

function loadBank(file = BANK) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Does this posting ask for hand coding? (15 Dec 2026, Elena: "I'm not a coder ... I want my resume and technical
 * defense for each job be tailored to my actual skills, because otherwise I will again and again send CV with that fit
 * actually Python coders 5 years plus.") Only a posting that STATES the demand counts — years of software engineering,
 * strong Python/TypeScript, writing production code — or a plain developer/engineer seat by title. The word "engineer"
 * alone never counts: her two interviews came from "AI Automation Engineer" postings built on no-code and AI tools.
 * false → the kit speaks in her executive voice (cv-bank.json / defense-bank.json `executive`); true → unchanged.
 */
const CODE_LANG = '(?:python|typescript|javascript|java|golang|go|c\\+\\+|c#|rust|ruby|php|scala|kotlin|swift)';
const HAND_CODING = [
  new RegExp(`\\b\\d+\\s*\\+?\\s*(?:years?|yrs)\\b[^.\\n]{0,60}\\b(?:software (?:engineering|development)|programming|coding|backend|back-end|full[- ]?stack|front[- ]?end|${CODE_LANG})\\b`, 'i'),
  new RegExp(`\\b(?:strong|solid|expert|advanced|deep|excellent|professional)\\s+(?:hands-on\\s+)?(?:proficiency (?:in|with)\\s+|knowledge of\\s+|experience (?:in|with)\\s+|skills in\\s+)?(?:${CODE_LANG}|programming|coding|software engineering)\\b`, 'i'),
  new RegExp(`\\b(?:develop|write|build|maintain)\\w*\\s+(?:and\\s+\\w+\\s+)?${CODE_LANG}\\s+(?:automation\\s+)?(?:scripts?|code|services?|applications?|backends?)\\b`, 'i'),
  new RegExp(`\\bproficien\\w*\\s+(?:in|with)\\s+${CODE_LANG}\\b`, 'i'),
  /\b(?:write|writing|ship|shipping)\s+(?:production|production-grade|clean|high-quality|maintainable)\s+code\b/i,
  /\bhands-on (?:coding|programming|software development)\b/i,
];
const CODER_TITLE = /\b(?:software|backend|back-end|front-?end|full[- ]?stack|ml|machine learning|data|devops|platform|mobile|ios|android|python|java)\s+(?:engineer|developer)\b|\bdeveloper\b|\bprogrammer\b/i;
function asksHandCoding(title, jd) {
  if (CODER_TITLE.test(String(title || ''))) return true;
  const t = String(jd || '');
  return HAND_CODING.some((re) => re.test(t));
}

/** "Say this early" line: her executive frame unless the posting asks for hand coding. */
function defenseFrame({ title, jd }, bank = loadBank()) {
  return (!asksHandCoding(title, jd) && bank.executive && bank.executive.frame) || bank.frame;
}

/** Verified answers for this posting: the always-on ones + the best matches (max 5 in total). */
function pickDefense({ title, jd }, bank = loadBank(), max = 5) {
  const picked = pickDefenseEngineering({ title, jd }, bank, max);
  if (asksHandCoding(title, jd) || !bank.executive || !bank.executive.answers) return picked;
  // Her voice (15 Dec 2026): same questions, her plain answer where one exists; an old answer only if it carries no
  // engineering jargon; the work-record extras are not offered (she cut those figures from CV version 3).
  const { plainVoiceProblems } = require(path.join(__dirname, 'cv-guard.cjs'));
  const ex = bank.executive.answers;
  const extraIds = new Set((bank.extras || []).map((e) => e.id));
  const out = [];
  const add = (e) => { if (e && out.length < max && !out.some((o) => o.id === e.id)) out.push(e); };
  add({ id: 'code', ...ex.code });
  for (const e of picked) {
    if (extraIds.has(e.id)) continue;
    if (ex[e.id]) add({ id: e.id, ...ex[e.id] });
    else if (!plainVoiceProblems(`${e.q} ${e.a} ${e.push || ''}`).length) add(e);
  }
  for (const id of Object.keys(ex)) add({ id, ...ex[id] });
  return out;
}

function pickDefenseEngineering({ title, jd }, bank = loadBank(), max = 5) {
  const text = low(`${title}\n${jd}`);
  const byId = Object.fromEntries(bank.entries.map((e) => [e.id, e]));
  const chosen = (bank.always || []).filter((id) => byId[id]);
  const ranked = bank.entries
    .filter((e) => !chosen.includes(e.id))
    .map((e, i) => ({ id: e.id, score: hits(text, e.tags || []), i }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i);
  for (const r of ranked) if (chosen.length < max) chosen.push(r.id);
  for (const id of bank.fill || []) if (chosen.length < max && byId[id] && !chosen.includes(id)) chosen.push(id);
  // 14 Dec 2026: one `extras` answer at most is ADDED after the usual ones, only for a posting that matches it — none
  // is displaced, and the note still fits one phone screen.
  const { matchesPosting } = require(path.join(__dirname, '..', '..', 'dist', 'cover-letter.js'));
  return [...chosen.map((id) => byId[id]), ...(bank.extras || []).filter((e) => matchesPosting(e, title, jd)).slice(0, 1)];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The HubSpot note: short, one screen, her voice — every sentence straight from the bank. */
function renderDefenseHtml({ title, company, entries, frame, cvName, mark }) {
  const parts = [
    `<strong>${esc(mark)} — ${esc(title)} @ ${esc(company)}</strong>`,
    cvName ? `<p>📎 <strong>Tailored CV attached to this note — use this one:</strong> ${esc(cvName)}</p>` : '',
    `<p><em>Say this early:</em> "${esc(frame)}"</p>`,
  ];
  for (const e of entries) {
    parts.push(`<p><strong>Q: ${esc(e.q)}</strong><br>${esc(e.a)}${e.push ? `<br><em>If they push:</em> ${esc(e.push)}` : ''}</p>`);
  }
  parts.push('<p><em>Picked for this posting from docs/interview/defense-bank.json — every answer verified, none generated. Full prep example: docs/interview/NIURO_TECHNICAL_DEFENSE.md</em></p>');
  return parts.filter(Boolean).join('');
}

module.exports = { LEGAL_LEAD, tailorJob, pickDefense, defenseFrame, asksHandCoding, renderDefenseHtml, cleanTitle, slugOf, loadBank, PROJECT_TAGS, CV_MARK, OLD_CV_LINE };
