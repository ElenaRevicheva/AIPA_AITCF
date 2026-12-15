'use strict';
/**
 * test-posting-extras.cjs — the gated lines of cv-bank.json / defense-bank.json `extras` (14 Dec 2026).
 *   node scripts/test-posting-extras.cjs
 * Proves: a posting that asks for the work gets the line; any other posting gets the same kit as before; no extra
 * breaks the CV guard or names the startup.
 */
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { postingExtras, matchesPosting } = require(path.join(ROOT, 'dist', 'cover-letter.js'));
const { findLeaks } = require('./lib/cv-guard.cjs');
const t = require('./lib/job-tailor.cjs');
const bank = require(path.join(ROOT, 'docs', 'applications', 'cv-bank.json'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const ids = (title, jd) => postingExtras(title, jd, bank).map((x) => x.id).sort().join(',');

const AGENTS = 'Design agentic workflows, own tracing and observability of AI agents, and work daily in Claude Code and Cursor.';
const PRIVACY = 'Define AI governance, protect personal data and PII, and review datasets for training data quality.';
const CRM = 'Own HubSpot: automate lead qualification, outbound and CRM hygiene with AI agents.';
const STRATEGY = 'AI strategy: lead discovery with founders, rank pain points, bring structure to ambiguity, process redesign.';
ok(ids('AI Operations Lead', AGENTS).includes('b-x-work-record'), 'agent posting gets the work record');
ok(ids('Data Lead', PRIVACY).includes('b-x-privacy-maker-checker'), 'privacy posting gets the maker-checker line');
ok(ids('RevOps Automation', CRM).includes('b-x-agent-crm-records'), 'CRM posting gets the CRM line');
ok(ids('AI Strategist', STRATEGY).includes('b-x-problem-to-system'), 'strategy posting gets the method line');

// Postings that must stay exactly as before.
for (const [title, jd] of [
  ['Executive Assistant', 'Manage calendars, travel and inbox for the CEO. See our privacy policy. All information is confidential.'],
  ['Video Editor', 'Edit short videos for social media with Premiere and generative video tools.'],
  ['Customer Support', 'Answer customer tickets in Zendesk and log them in the CRM.'],
  ['Spanish Tutor', 'Teach Spanish online to adults.'],
  ['Generative Filmmaker', 'AI-native studio with agentic tools, multi-agent pipelines and Claude Code.'],
  ['Senior Support Engineer', 'AI product. Ambiguous problems, business transformation, pain points, be a trusted advisor.'],
  ['', ''],
]) ok(ids(title, jd) === '', `${title || 'empty'} gets no extra, got "${ids(title, jd)}"`);

// The usual five interview answers keep their place; extras only come after them.
const db = t.loadBank();
// Extras belong to the engineering voice; her executive voice (15 Dec 2026) does not offer the work-record figures.
const before = t.pickDefense({ title: 'AI Operations Lead', jd: AGENTS }, { ...db, extras: [], executive: undefined }).map((e) => e.id);
const after = t.pickDefense({ title: 'AI Operations Lead', jd: AGENTS }, { ...db, executive: undefined }).map((e) => e.id);
ok(after.slice(0, before.length).join() === before.join() && after.length > before.length, `extras are appended: ${after.join()}`);

ok(postingExtras('x', 'y', {}).length === 0, 'a bank without extras still works');
ok(matchesPosting({ must: '(' }, 'x', 'y') === false, 'a broken pattern is skipped, never thrown');
for (const e of [...bank.extras, ...db.extras]) {
  const txt = [e.text, e.q, e.a, e.push].filter(Boolean).join(' ');
  ok(findLeaks(txt).length === 0, `${e.id} passes the CV guard: ${JSON.stringify(findLeaks(txt))}`);
  ok(!/aideazz|datavendor|co-?founder|\bsolo\b|\bfor sale\b/i.test(txt), `${e.id} names no startup, marketplace or "solo"`);
  ok(e.must && (e.when || []).length >= e.min, `${e.id} is gated`);
}
console.log(`posting-extras: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
