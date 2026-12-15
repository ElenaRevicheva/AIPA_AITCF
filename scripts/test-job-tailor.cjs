#!/usr/bin/env node
/**
 * test-job-tailor.cjs — the auto-tailored CV and defense note are chosen, never written.
 *
 *   npm run build && node scripts/test-job-tailor.cjs
 *
 * WHY (28 Sep 2026): every new ACT-TODAY hiring deal now gets a tailored CV + a technical-defense
 * note (hs-fill-apply-kit.cjs → scripts/lib/job-tailor.cjs). These checks pin the selection rules
 * and the bank's integrity, so a future edit cannot slip an unverified or "solo" line onto a deal.
 */
'use strict';
const path = require('path');
const t = require(path.join(__dirname, 'lib', 'job-tailor.cjs'));
const { OPERATING_MODEL } = require(path.join(__dirname, '..', 'dist', 'cover-letter.js'));

let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };

const NIURO = 'Build, deploy, and improve AI systems, agents, and workflow automations. Track KPIs, evaluate impact. '
  + 'Client delivery, SLA management, account growth. Nice to have: agent orchestration, MCP/API integrations, '
  + 'agent context and memory design, AI evaluations and feedback loops.';
const CRM = 'HubSpot CRM administrator: lead routing, sales pipeline, marketing automation, email sequences, RevOps reporting.';
const SEO = 'SEO and GEO specialist: organic search visibility, structured data, content strategy, AI search, analytics.';
const VIDEO = 'Generative AI video producer: film, motion, image generation with Runway, creative storytelling.';

const lane = (l) => ({ lane: l, laneHeadline: 'AI Automation Architect — agents, workflows and the operations around them' });

// ── CV selection ──────────────────────────────────────────────────────────────
const n = t.tailorJob({ title: 'AI Operations & Growth Lead', company: 'Niuro', jd: NIURO, ...lane('automation') });
check('evaluation-heavy posting puts the eval loop first', n.order[0] === 'evalloop');
check('exactly three project blocks (keeps the CV at two pages)', n.order.length === 3);
check('never the unconfirmed EspaLuz block or the small-sample judge block',
  !n.order.includes('espaluz') && !n.order.includes('judge'));
check('headline = the posting title + the lane tagline',
  n.headline === 'AI Operations & Growth Lead — agents, workflows and the operations around them');
check('CRM posting puts the CRM loop first', t.tailorJob({ title: 'HubSpot Admin', company: 'X', jd: CRM, ...lane('crm') }).order[0] === 'loop');
check('SEO posting puts the visibility API first', t.tailorJob({ title: 'SEO Lead', company: 'X', jd: SEO, ...lane('geo') }).order[0] === 'api');
check('creative lane can use the film blocks',
  t.tailorJob({ title: 'AI Video Producer', company: 'X', jd: VIDEO, ...lane('creative') }).order[0] === 'film');
check('other lanes never get the film blocks',
  !t.tailorJob({ title: 'AI Video Producer', company: 'X', jd: VIDEO, ...lane('automation') }).order.some((k) => k === 'film' || k === 'studio'));
check('no posting text still yields three blocks', t.tailorJob({ title: 'AI Lead', company: 'X', jd: '', ...lane('pm') }).order.length === 3);

// ── titles and file names ─────────────────────────────────────────────────────
check('location noise removed', t.cleanTitle('Senior AI Engineer (Remote - LATAM)') === 'Senior AI Engineer');
check('"| Remote" tail removed', t.cleanTitle('AI Ops Lead | Remote') === 'AI Ops Lead');
check('an em dash in the title cannot break the headline split', !t.cleanTitle('Head of AI — Platform').includes('—'));
check('file name is safe', /^[A-Za-z0-9_]+$/.test(t.slugOf('Bjak / KIRA!', 'TPM — AI Finance (Remote)')));

// ── defense note ──────────────────────────────────────────────────────────────
const bank = t.loadBank();
const ids = bank.entries.map((e) => e.id);
check('bank ids are unique', new Set(ids).size === ids.length);
check('every entry has a question and an answer', bank.entries.every((e) => e.id && e.q && e.a));
check('no answer says "solo"', bank.entries.every((e) => !/\bsolo\b/i.test(`${e.a} ${e.push || ''}`)));
check('the frame is her approved sentence, word for word', bank.frame === OPERATING_MODEL);
// The engineering voice (a posting that asks for hand coding, or a bank without `executive`) is unchanged:
const eng = { ...bank, executive: undefined };
const d = t.pickDefense({ title: 'AI Operations & Growth Lead', jd: NIURO }, eng);
check('"Who writes the code?" always comes first', d[0].id === 'code');
check('at most five usual answers, plus one extra at most (one screen)', d.filter((e) => !String(e.id).startsWith('x-')).length <= 5 && d.length <= 6);
check('Niuro posting pulls evals, memory and MCP', ['evals', 'memory', 'mcp'].every((id) => d.some((e) => e.id === id)));
const g = t.pickDefense({ title: 'Specialist', jd: '' }, eng);
check('a posting with no signal still gets the core set', g.map((e) => e.id).join(',') === 'code,evals,rules,bottleneck');
const html = t.renderDefenseHtml({ title: 'A <b>', company: 'B & C', entries: d, frame: bank.frame, cvName: 'CV_x.pdf', mark: '🛡️ TECHNICAL DEFENSE' });
check('note escapes HTML from the posting', html.includes('A &lt;b&gt;') && html.includes('B &amp; C'));
check('note names the tailored CV and carries the frame', html.includes('CV_x.pdf') && html.includes('I operate an AI-native'));

// ── her executive voice (15 Dec 2026, Elena: tailored to her actual skills, not manual coding) ──────────────
const { plainVoiceProblems } = require('./lib/cv-guard.cjs');
check('"Strong Python" asks for hand coding', t.asksHandCoding('AI Engineer', 'Requirements: Strong Python and SQL.'));
check('"5+ years of software engineering" asks for hand coding', t.asksHandCoding('AI Lead', 'You have 5+ years of software engineering experience.'));
check('"strong hands-on experience with Python" asks for hand coding', t.asksHandCoding('Automation Manager', 'Strong hands-on experience with Python and SQL for automation'));
check('a Backend Developer title asks for hand coding', t.asksHandCoding('Senior Backend Developer', 'Join us.'));
check('"AI Automation Engineer" on no-code tools is HER work (her two interviews)',
  !t.asksHandCoding('AI Automation Engineer', 'Build automations in Make.com and Zapier, read JSON and connect APIs with AI agents.'));
check('the word "engineer" alone never decides', !t.asksHandCoding('AI Process Engineer', 'Map processes and roll out AI tools across teams.'));
const xd = t.pickDefense({ title: 'AI Strategist', jd: 'Lead AI adoption with clients. Evaluate AI quality and metrics.' }, bank);
check('her voice: "Who writes the code?" first, in her words', xd[0].id === 'code' && /Claude Code and Cursor/.test(xd[0].a));
check('her voice: no engineering jargon in any answer', xd.every((e) => !plainVoiceProblems(`${e.q} ${e.a} ${e.push || ''}`).length));
check('her voice: the work-record figures are not offered (cut from CV v3)', xd.every((e) => !String(e.id).startsWith('x-')));
check('her voice: five answers, one screen', xd.length === 5);
check('her voice: the frame says she does not code by hand', /don't code by hand/.test(t.defenseFrame({ title: 'AI Strategist', jd: 'adoption' }, bank)));
check('a coding posting keeps the engineering frame', t.defenseFrame({ title: 'Backend Developer', jd: '' }, bank) === bank.frame);
check('the balance-at-zero line is gone from every answer', !JSON.stringify(bank).includes('balance has been at zero'));

// ── word boundaries (first dry run on 20 real postings, 28 Sep) ───────────────
check('"research" does not trigger the SEO answer',
  !t.pickDefense({ title: 'Coach', jd: 'user research and discovery sessions' }, bank).some((e) => e.id === 'seo'));
check('"rapid" / "capital" do not count as an API',
  t.tailorJob({ title: 'Founding Engineer', company: 'Shaper Capital', jd: 'rapid growth capital firm', ...lane('pm') })._scores.chain === 0);
check('"KPIs" (plural) still counts as KPI',
  t.pickDefense({ title: 'Ops', jd: 'Track KPIs weekly.' }, bank).some((e) => e.id === 'kpi'));
check('"creative problem solving" does not pull the film answer',
  !t.pickDefense({ title: 'AI Engineer', jd: 'creative problem solving, generative AI' }, bank).some((e) => e.id === 'creative'));

// ── creative lane: the films always lead (29 Sep, a real "AI Video Producer" posting scored film 1) ──
check('creative job with only generic studio words still puts the films first',
  t.tailorJob({ title: 'AI Video Producer - Senior-Level', company: 'X',
    jd: 'Own AI video production. Prompting workflows, generative tools, image model pipeline, production automation, budget.',
    ...lane('creative') }).order[0] === 'film');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
