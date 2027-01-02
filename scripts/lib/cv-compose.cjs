/**
 * cv-compose.cjs — a CV shaped like ONE posting, assembled from lines that already passed review.
 *
 * WHY (11 Oct 2026, Elena: "fix the kit so every deal gets CVs like this"). The 28 Sep kit only re-ordered six
 * engineering paragraphs and swapped the headline, so a Product Manager posting got the AI-builder CV with
 * "Product Manager" on top. The CVs she calls profound — Supabase v3, Puente Founder's Associate, AI Operations
 * Lead and Product Manager (5–11 Oct) — were built by hand the same way every time: the POSTING's own duties as
 * the section headings, and under them only lines that a fact-trace / recruiter / skeptic review had passed.
 *
 * THE RULE (unchanged from job-tailor.cjs): no model writes a CV sentence. A model only CHOOSES:
 *   · headings — each a verbatim piece of a posting line that describes the WORK (checked as a substring in code);
 *   · lines — ids from docs/applications/cv-bank.json, each placed under the duty it shows (ids checked in code).
 * Then an independent reviewer (gpt-5, as for the 🎯 note) removes any line that does not show the duty above it
 * and any heading that is a requirement she has not met. Anything that fails returns null, and the kit falls back
 * to the job-tailor CV — a deal never gets a broken or invented CV.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const BANK = path.join(ROOT, 'docs', 'applications', 'cv-bank.json');
const { norm, describesHerAlone, stripLoneSurrogates, postingExtras } = require(path.join(ROOT, 'dist', 'cover-letter.js'));
const { asksHandCoding } = require(path.join(__dirname, 'job-tailor.cjs'));
const { plainVoiceProblems } = require(path.join(__dirname, 'cv-guard.cjs'));

const MIN_JD = 200;
// Professional Outlook text — it lives in the Outlook, never in a role's CV (Elena, 11 Oct 2026).
const OUTLOOK_ONLY = new Set(['s-ai-native-daily-tools']);
// The shape a cached CV must have to be reused: a CV built before a composer change is built again.
const SHAPE = 'one-role-2026-10-11';
// Floor for a shaped CV (13 Oct 2026): below this the kit falls back to the generic lane CV. The prompt aims higher.
const MIN_SECTIONS = 2;
const MIN_LINES = 5;
const ATTEMPTS = 3;
// A heading is a claim that she did that work, so a requirement she may lack can never be one.
// Language words count only as a LEVEL ("English C1", "native speaker"): "AI-native operations" is a duty.
const REQUIREMENT_RE = /\b\d+\s*\+?\s*years?\b|\byears? of\b|\bexperience (in|with)\b|\bdegree\b|\bbachelor|\bmaster'?s\b|\bcertif|\bproficien|\bbackground in\b|\bfamiliar(ity)? with\b|\bnative (speaker|english|spanish|portuguese|level)\b|\b(english|spanish|portuguese)\s+(fluen|proficien|level|native|[abc][12])/i;

// Industries her bank lines do not show; a heading clause naming one would claim that domain (1 Nov 2026).
const DOMAIN_RE = /\b(clinic\w*|patients?|medical|health\w*|care plans?|pharma\w*|fashion|apparel|garments?|footwear|insurance|banking|lending|legal cases?|retail)\b/i;

/** A broken bank must fall back before any model is paid (code review, 11 Oct 2026). */
function bankProblem(bank) {
  const has = (x) => Array.isArray(x) && x.length > 0;
  const r = bank && bank.roles;
  if (!bank || !has(bank.bullets) || !has(bank.summary) || !has(bank.chips) || !has(bank.tagline) || !has(bank.steps)
    || !has(bank.live) || !r || !r.aideazz || !has(r.aideazz.intros) || !r.egov || !has(r.egov.bullets) || !r.omnibazaar || !r.fundery) {
    return 'cv-bank.json is missing a part';
  }
  return '';
}

/**
 * 19 Dec 2026 (Elena): in her voice, which comes first. AI roles (implementation, automation, AI systems, strategist,
 * solutions) lead with her AI work; leadership and operations roles (Chief of Staff, operations lead) keep the
 * executive-first order. Production evidence: all 12 kit CVs of 15-18 Dec were executive-first, and the two AI-role CVs
 * she actually sent (Whippy 17 Dec, TRM 19 Dec) were both rewritten by hand to lead with the AI work.
 * Decided by the posting TITLE only; anything that matches neither keeps the old executive-first order.
 */
const LEADERSHIP_TITLE_RE = /chief of staff|\bCOO\b|chief operating|head of operations|director of operations|operations (lead|manager|director)|business operations|founding operator/i;
const AI_ROLE_TITLE_RE = /\bAI\b|artificial intelligence|automation|agentic|\bagents?\b|\bLLMs?\b|\bGTM\b.*\bsystems?\b|solutions? (engineer|consultant|architect|lead|specialist)|implementation|enablement|adoption|strategist/i;
function aiFirstRole(title) {
  const t = String(title || '');
  if (/chief of staff|founding operator/i.test(t)) return false;
  if (LEADERSHIP_TITLE_RE.test(t) && !/\bAI\b|automation/i.test(t)) return false;
  return AI_ROLE_TITLE_RE.test(t);
}

function loadBank(file = BANK) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** "the roadmap for your product area: what gets built and in what order" → "What gets built and in what order" */
function headingOf(s) {
  const t = String(s).replace(/^[\s*•\-–—:;,.]+|[\s:;,.]+$/g, '').replace(/\s+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * A posting duty line is often longer than a heading should be. The first clause of a verbatim quote is still a
 * verbatim quote, so cut at the first clause break that leaves 12-70 characters — never add a word.
 * (First Oracle dry run, 11 Oct 2026: all four of a Chief of Staff posting's duty headings were whole sentences.)
 */
function fitHeading(h) {
  let t = String(h || '').trim();
  // 1 Nov 2026 (Sapling): "Build and ship AI agents that support clinical documentation" headed her blog and CRM lines —
  // a healthcare claim. A relative clause naming an industry is where a posting puts its domain, so a heading stops
  // before it ("…infrastructure that makes agents dependable" names none and stays whole).
  const rel = t.search(/\s(that|which|who)\s/i);
  if (rel >= 12 && DOMAIN_RE.test(t.slice(rel))) t = t.slice(0, rel).trim();
  if (t.length <= 70) return t;
  const head = t.slice(0, 71);
  // A cut inside brackets leaves "(adoption, accuracy/quality" with no ")" (SIPEngines, 11 Oct): never break
  // after an unclosed "(" — cut before it instead.
  const open = head.indexOf('(');
  const breaks = [...head.matchAll(/[,:;(—–]|\s-\s/g)].map((m) => m.index)
    .filter((i) => i >= 12 && (open < 0 || i <= open));
  if (breaks.length) return t.slice(0, breaks[breaks.length - 1]).trim();
  const words = head.slice(0, head.lastIndexOf(' ')).trim().split(' ');
  while (words.length && /^(the|a|an|and|or|to|of|for|with|that|in|into|on|by|from|as|so|your|our)$/i.test(words[words.length - 1])) words.pop();
  return words.join(' ');
}

/** Share of a's words that already appear in b — a pitch that repeats a chosen summary line is dropped. */
function overlap(a, b) {
  const wa = norm(a).split(' ').filter((w) => w.length > 3);
  const wb = new Set(norm(b).split(' '));
  return wa.length ? wa.filter((w) => wb.has(w)).length / wa.length : 0;
}

async function openaiJson(system, user, model) {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  if (!key) throw new Error('no OPENAI_API_KEY');
  const reasoning = /^(gpt-5|o\d)/.test(model); // reasoning models reject `temperature`
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    // 13 Oct 2026: a posting cut inside an emoji leaves a lone surrogate; JSON.stringify writes it as a bare escape and
    // OpenAI answers 400 "Invalid body" (SPACE44 — every structured call fell back to Gemini). Strip unpaired halves.
    body: JSON.stringify({ model, ...(reasoning ? {} : { temperature: 0.2 }), response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: stripLoneSurrogates(system) }, { role: 'user', content: stripLoneSurrogates(user) }] }),
    signal: AbortSignal.timeout(reasoning ? 240_000 : 90_000),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`openai ${r.status}: ${(j.error && j.error.message) || ''}`.slice(0, 160));
  return { text: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '', provider: `openai:${model}` };
}

/** OpenAI first (same models as the 🎯 note); the quality chain when OpenAI is out of credits — logged, never silent. */
async function ask(system, user, model, label) {
  try { return await openaiJson(system, user, model); }
  catch (e) {
    console.warn(`[${label}] ${String(e.message || e).slice(0, 160)} — falling back to the quality chain`);
    const { completeWithProfileDetailed } = require(path.join(ROOT, 'dist', 'llm-resilience.js'));
    const out = await completeWithProfileDetailed('quality', system, user, 8000, label);
    return { text: out.text, provider: out.provider };
  }
}
const parseJson = (raw) => JSON.parse(String(raw).slice(String(raw).indexOf('{'), String(raw).lastIndexOf('}') + 1));

/**
 * Choose and check. Returns { spec, provider } or { spec: null, reason }.
 * `pitch` is the 🎯 role-defense one-liner (already fact-checked); Elena's 1 Oct rule keeps it as the opening line.
 */
async function composeCv({ title, company, jd, lane, pitch = '', cvName, bank, log = () => {} }) {
  // 15 Dec 2026: a posting titled "Empirical - AI Strategist" printed the company glued into her CV headline. The title on
  // her CV is the role alone (a leading "<company> - " / "<company>: " is dropped).
  if (company) title = String(title).replace(new RegExp(`^\\s*${String(company).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[-–—:|]\\s*`, 'i'), '') || title;
  const posting = String(jd || '').slice(0, 9000);
  if (posting.length < MIN_JD) return { spec: null, reason: `posting too short (${posting.length} chars)` };
  try { bank = bank || loadBank(); } catch (e) { return { spec: null, reason: `cv-bank.json unreadable: ${String(e.message).slice(0, 80)}` }; }
  if (bankProblem(bank)) return { spec: null, reason: bankProblem(bank) };
  // 14 Dec 2026 (Elena): lines from her work record and Professional Outlook, offered only to a posting that asks for
  // that work (cv-bank.json `extras`). None matched → the prompt and the pool are exactly what they were.
  // 15 Dec 2026 (Elena: "my resume and technical defense for each job be tailored to my actual skills ... AI augmented
  // building skills, not manual coding"): a posting that does not ask for hand coding gets HER voice — cv-bank.json
  // `executive`, the CV version 3 / Sample 2 lines — and none of the engineering lines. A coding posting: unchanged.
  const X = bank.executive;
  const plain = Boolean(X && lane !== 'creative' && !asksHandCoding(title, posting));
  if (plain) log('  ⓘ compose: the posting does not ask for hand coding — her executive voice');
  // 19 Dec 2026 (Elena): her own section names instead of a piece copied from the posting, and AI-first order for AI roles.
  // Both live in cv-bank.json `executive`; a bank without them behaves exactly as before.
  const OWN = plain && X.own_headings && Array.isArray(X.own_headings.names) && X.own_headings.names.length ? X.own_headings.names : null;
  const AF = plain && X.ai_first && Array.isArray(X.ai_first.summary) && X.ai_first.summary.length && aiFirstRole(title) ? X.ai_first : null;
  if (AF) log('  ⓘ compose: an AI role — her AI work first, executive years after it');
  // 2 Jan 2027 (Elena): a gated line marked `"voice": "executive"` may also enter her voice; the work-record lines she
  // cut from CV version 3 carry no such mark and stay out of it.
  const extras = postingExtras(title, posting, bank).filter((x) => !plain || x.voice === 'executive');
  if (extras.length) log(`  ⓘ compose: ${extras.length} extra line(s) fit this posting: ${extras.map((x) => x.id).join(', ')}`);
  const bullets = plain ? [...X.bullets, ...extras] : [...bank.bullets, ...extras];
  const byId = Object.fromEntries(bullets.map((b) => [b.id, b]));
  const pool = (list) => Object.fromEntries((list || []).map((x) => [x.id, x]));
  const P = {
    summary: pool(bank.summary), chips: pool(bank.chips), tagline: pool(bank.tagline), live: pool(bank.live),
    omnibazaar: pool(bank.roles.omnibazaar.bullets), egov: pool(bank.roles.egov.bullets), steps: pool(bank.steps),
    intro: pool(bank.roles.aideazz.intros),
  };
  const list = (o) => Object.values(o).map((x) => `${x.id}: ${x.text || x.title}`).join('\n');
  const catalog = [
    'BULLETS (for the sections):', bullets.map((b) => `${b.id}: ${b.text}`).join('\n'),
    ...(plain ? [] : [
      '', 'SUMMARY:', list(Object.fromEntries(Object.entries(P.summary).filter(([id]) => !OUTLOOK_ONLY.has(id)))), '', 'CHIPS:', list(P.chips),
      '', 'AIDEAZZ INTRO (pick one):', list(P.intro),
      '', 'LIVE WORK:', list(P.live), '', 'OMNIBAZAAR:', list(P.omnibazaar), '', 'E-GOV:', list(P.egov),
    ]),
  ].join('\n');
  // Her voice: two fixed sections (what she built, how her executive years shaped it) lead the CV, so the posting's
  // duties take 2-3 headings and 3-7 of her lines — two pages at most.
  const minSections = plain ? 2 : MIN_SECTIONS;
  const minLines = plain ? 3 : MIN_LINES;

  const system = [
    'You arrange a CV for ONE job from a BANK of checked lines. You never write CV text: you only choose ids and headings.',
    ...(OWN ? [
      `HEADINGS: choose the headings ONLY from her own section names, written exactly as here: ${OWN.map((n) => `"${n}"`).join(', ')}. Pick the ones whose lines show the work THIS posting needs; never copy a heading from the posting.`,
    ] : [
      'HEADINGS: choose 3-5 headings for her current role. Copy each WORD FOR WORD from one line of the POSTING that describes the WORK of the job (what the person will do, own or deliver) — a contiguous piece of that line, 12-70 characters.',
      'Keep the posting\'s exact word forms and punctuation inside the piece you copy ("driving feature scope", not "drive feature scope"; "managing project roadmaps", not "manage project roadmaps"): a heading that is not a character-for-character substring of the posting is rejected and costs an attempt.',
    ]),
    'Never use a requirement as a heading (years of experience, a degree, a language level, a certificate, a tool she must already know): every line under a heading claims she has done that work.',
    ...(plain ? [
      'The headings sit under her CURRENT role (AIdeazz AI Lab); their ids come ONLY from BULLETS. Choose 2-3 headings.',
      'Under each heading put 1-3 BULLET ids that SHOW her doing exactly that work, the strongest first. Each id at most once; 3-7 bullets in total. If no bullet shows a duty, leave the duty out — never stretch a line to fit.',
      'Leave summary, chips, intro, live, omnibazaar and egov empty: they are fixed for this CV.',
    ] : [
      'The headings sit under her CURRENT role (AIdeazz AI Lab), so their ids come ONLY from BULLETS (ids starting with "b-"); E-GOV ("eg-") and OmniBazaar ("om-") ids go only in their own lists.',
      'Under each heading put 2-4 BULLET ids that SHOW her doing exactly that work, the strongest first. Each id at most once; 7-14 bullets in total. If no bullet shows a duty, leave the duty out — never stretch a line to fit.',
      'Also choose, for THIS role only: summary 1-2 ids (most relevant first); chips 3-5 ids; intro 1 id; live 3-4 ids; omnibazaar 0-2 ids; egov 1-3 ids.',
    ]),
    'SUMMARY: at most ONE of the two AIdeazz lab summaries (s-products-end-to-end, s-automation-owner). When the posting names stakeholders, clients, compliance, governance, regulated environments or executive leadership, also pick s-cofounder-and-board or s-regulated-constraints, choose ALL the E-GOV lines and both OmniBazaar lines, and prefer bullets that show guardrails, approvals, fail-closed behaviour or cost control.',
    'CHIPS: scale figures only (products, services, tests, postings screened, executive years); never a chip that reads as a loss or a small count on its own (lost sign-ups, a ten-day audit count) — those belong in their bullets.',
    'Return one JSON object only.',
  ].join('\n');
  const lessons = pastWarnings(lane, cvName);
  if (lessons.length) log(`  ⓘ compose: ${lessons.length} past reviewer warning(s) for lane ${lane} in the prompt`);
  const user = [
    `JOB: ${title} at ${company}`, '', 'POSTING:', posting, '', 'BANK:', catalog, '',
    ...(lessons.length ? ['LESSONS — the independent reviewer said these earlier CVs for this kind of role did NOT read as the job. Do not repeat the pattern:',
      ...lessons.map((l) => `- ${l}`), ''] : []),
    ...(extras.length ? [`THIS posting asks for the work these lines show: ${extras.map((x) => x.id).join(', ')}. Use each one that shows a duty you chose as a heading; leave out any that does not.`, ''] : []),
    `Return {"sections":[{"heading":"${OWN ? 'one of her section names' : 'verbatim piece of a posting duty line'}","ids":["b-…"]}],"summary":[],"chips":[],"intro":"","live":[],"omnibazaar":[],"egov":[]}`,
  ].join('\n');

  let lastReason = '';
  let warned = null; // the latest complete CV the reviewer warned about — shipped if no attempt reads as the role
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    let pick, provider;
    try {
      const out = await ask(system, attempt ? `${user}\n\nYour previous choice was rejected: ${lastReason}. Fix exactly that.` : user,
        (process.env.CV_COMPOSE_MODEL || process.env.ROLE_DEFENSE_MODEL || 'gpt-4.1').trim(), 'cv-compose');
      provider = out.provider;
      pick = parseJson(out.text);
    } catch (e) { lastReason = String(e.message || e).slice(0, 160); continue; }

    // ── gates in code: a prompt is a request, the check is the guarantee ──
    const problems = [];
    const used = new Set();
    const sections = [];
    for (const s of Array.isArray(pick && pick.sections) ? pick.sections : []) {
      let heading;
      if (OWN) {
        // Her voice (19 Dec 2026): the heading must be one of her own section names, printed exactly as she wrote it.
        const raw = String((s && s.heading) || '');
        heading = OWN.find((n) => norm(n) === norm(raw));
        if (!heading) { problems.push(`heading "${raw.slice(0, 50)}" is not one of her section names (${OWN.join(', ')})`); continue; }
      } else {
        heading = fitHeading((s && s.heading) || '');
        if (heading.length < 12 || heading.length > 70) { problems.push(`heading "${heading.slice(0, 40)}" must be 12-70 characters`); continue; }
        // STRICT substring, not quotedIn(): quotedIn forgives a model-written "label:" in front of a real quote, and that
        // label would print on the CV (code review, 11 Oct 2026). Case, dashes and quote styles still do not matter.
        if (!norm(posting).includes(norm(heading))) { problems.push(`heading "${heading.slice(0, 50)}" is not copied word for word from the posting`); continue; }
      }
      if (REQUIREMENT_RE.test(heading)) { problems.push(`heading "${heading.slice(0, 50)}" is a requirement, not a duty`); continue; }
      if (plain && plainVoiceProblems(heading).length) { problems.push(`heading "${heading.slice(0, 50)}" names an engineering tool (${plainVoiceProblems(heading)[0]}); choose a duty in plain words`); continue; }
      const sIds = Array.isArray(s.ids) ? s.ids.map(String) : [];
      const ids = sIds.filter((id) => byId[id] && !used.has(id));
      const unknown = sIds.filter((id) => !byId[id]);
      if (unknown.length) problems.push(`unknown bullet ids: ${unknown.slice(0, 3).join(', ')}`);
      ids.forEach((id) => used.add(id));
      // 31 Oct 2026 (Nuro test, Grok composing): one heading printed three times. Same heading → one section.
      const same = sections.find((x) => norm(x.heading) === norm(headingOf(heading)));
      if (same) same.ids.push(...ids);
      else if (ids.length) sections.push({ heading: headingOf(heading), ids });
    }
    const total = sections.reduce((n, s) => n + s.ids.length, 0);
    // 13 Oct 2026 (Elena): a posting far from her evidence used to fall all the way back to the generic lane CV. The
    // floor is now 2 sections / 5 lines — a short CV of lines that survived the review, with the reviewer's note on
    // the 🛡️ line, beats a generic one. The prompt still asks for 3-5 and 7-14; this is the floor, not the aim.
    if (sections.length < minSections || total < minLines) problems.push(`only ${sections.length} usable sections / ${total} bullets — need at least ${minSections} sections and ${minLines} bullets (aim for ${plain ? '2-3 and 3-7' : '3-5 and 7-14'})`);
    if (problems.length) { lastReason = problems.slice(0, 4).join('; '); log(`  ↺ compose attempt ${attempt + 1}: ${lastReason}`); continue; }

    // ── independent review (the 6 Oct recruiter + skeptic lenses; fact-trace is guaranteed by the bank) ──
    let kept = sections;
    let reviewer = '';
    let fitNote = '';
    try {
      const revSys = [
        'You review a CV assembled for one job. Every line under a heading claims the candidate did that heading\'s work.',
        'For EACH line: supported=true only if the line itself shows her doing the work its heading names. A related skill, or the same tool used for something else, is NOT support.',
        'For EACH heading: ok=false if it is a requirement (years, degree, language level, credential) rather than a duty of the job, or if it names a way of working that its lines do not show — e.g. "with engineering and design", "with customers", "cross-functional" teams, "stakeholders", or team rituals such as "standups" and "sprint/release planning" when no line shows her doing that WITH OTHER PEOPLE. Her lines describe work with AI agents, not with a human team: a heading that implies a human team is ok=false unless a line shows one. A heading that names an industry or domain (clinical, patients, healthcare, fashion, finance, legal cases…) is ok=false unless a line under it shows work in that domain. Industry experience the posting says is NOT required is never, by itself, a reason for reads_as=false.',
        `Finally: does the whole CV read as a CV for "${title}"? Answer reads_as true/false with one short reason. This is a note for the candidate, not a verdict on her: gaps in her experience are covered by her honest-gap answers elsewhere.`,
        'Return JSON only.',
      ].join('\n');
      const revUser = [
        'POSTING:', posting, '', 'CV SECTIONS:',
        sections.map((s, i) => `${i}. ${s.heading}\n${s.ids.map((id) => `   ${id}: ${byId[id].text}`).join('\n')}`).join('\n'),
        '', 'Return {"headings":[{"i":0,"ok":true,"why":""}],"lines":[{"id":"b-…","supported":true,"why":""}],"reads_as":true,"reads_as_why":""}',
      ].join('\n');
      const rv = await ask(revSys, revUser, (process.env.ROLE_REVIEW_MODEL || 'gpt-5').trim(), 'cv-review');
      reviewer = rv.provider;
      const rj = parseJson(rv.text);
      // The review must COVER everything — every heading, every line, and an explicit yes on the whole CV.
      // A partial or empty answer is not a pass (code review, 11 Oct 2026).
      const heads = Array.isArray(rj.headings) ? rj.headings.filter(Boolean) : [];
      const lines = Array.isArray(rj.lines) ? rj.lines.filter(Boolean) : [];
      const allHeads = sections.every((_, i) => heads.some((h) => Number(h.i) === i && typeof h.ok === 'boolean'));
      const allLines = sections.every((s) => s.ids.every((id) => lines.some((l) => String(l.id) === id && typeof l.supported === 'boolean')));
      if (!allHeads || !allLines || typeof rj.reads_as !== 'boolean') {
        lastReason = 'the independent review did not judge every heading and line';
        log(`  ↺ compose attempt ${attempt + 1}: ${lastReason}`);
        continue;
      }
      const badHead = new Set(heads.filter((h) => h.ok === false).map((h) => Number(h.i)));
      const badLine = new Set(lines.filter((l) => l.supported === false).map((l) => String(l.id)));
      kept = sections.filter((_, i) => !badHead.has(i))
        .map((s) => ({ ...s, ids: s.ids.filter((id) => !badLine.has(id)) })).filter((s) => s.ids.length);
      const left = kept.reduce((n, s) => n + s.ids.length, 0);
      const dropped = [...badLine].map((id) => `${id} (${(lines.find((l) => String(l.id) === id) || {}).why || ''})`.slice(0, 90));
      if (dropped.length || badHead.size) log(`  ✂ review dropped ${badHead.size} heading(s), ${dropped.length} line(s): ${dropped.slice(0, 3).join('; ')}`);
      // reads_as is the recruiter lens of the 6 Oct recipe: it informs, it does not veto. Those reviewers fixed lines
      // and still shipped a "borderline" PM CV with its gaps written down; the first Oracle dry run (11 Oct) showed a
      // veto here refusing every role she is not a perfect fit for. What gates is honesty: the lines that survive.
      if (rj.reads_as === false) log(`  ⓘ reviewer fit note: ${String(rj.reads_as_why || '').slice(0, 160)}`);
      fitNote = rj.reads_as === false ? String(rj.reads_as_why || '').slice(0, 300) : '';
      if (kept.length < minSections || left < minLines) {
        lastReason = `too few lines survived the review: ${dropped.slice(0, 3).join('; ')}. Choose lines that show each duty`;
        log(`  ↺ compose attempt ${attempt + 1}: ${lastReason.slice(0, 200)}`);
        continue;
      }
    } catch (e) {
      // No silent pass: without the independent review this CV is not the 6 Oct standard — fall back.
      if (plain) return baseExecutive(`review unavailable: ${String(e.message || e).slice(0, 80)}`);
      return { spec: null, reason: `review unavailable: ${String(e.message || e).slice(0, 120)}` };
    }

    // ── assemble from bank text only ──
    const take = (pool2, ids, n, min = 0) => {
      const out = [...new Set(ids || [])].filter((id) => pool2[id]).slice(0, n).map((id) => pool2[id]);
      return out.length >= min ? out : Object.values(pool2).slice(0, Math.max(min, n));
    };
    // ── ONE ROLE, not the Professional Outlook (Elena, 11 Oct 2026: "a tailored CV is a tailored CV — it should fit
    // each role, not repeat the professional outlook"). So: the tagline is this posting's own duties (the headings),
    // the summary opens with the pitch written for THIS posting, the Outlook's operating-model paragraph and the
    // "How I …" method block stay in the Outlook, and the figure boxes are the few this role cares about.
    const roleSummaries = Object.fromEntries(Object.entries(P.summary).filter(([id]) => !OUTLOOK_ONLY.has(id)));
    // 12 Oct 2026 (CodeRoad v1): the model picked BOTH lab-era summaries and the CV said "Since 2025 …" twice. At most one
    // of them; a second paragraph, if any, is the one about the other eras (OmniBazaar / E-GOV / regulated constraints).
    const LAB_SUMMARIES = new Set(['s-products-end-to-end', 's-automation-owner']);
    const chosenIds = [...new Set(Array.isArray(pick.summary) ? pick.summary.map(String) : [])].filter((id) => roleSummaries[id]);
    const firstLab = chosenIds.find((id) => LAB_SUMMARIES.has(id));
    const summaryIds = chosenIds.filter((id) => !LAB_SUMMARIES.has(id) || id === firstLab).slice(0, 2);
    const summary = (summaryIds.length ? summaryIds.map((id) => roleSummaries[id]) : take(roleSummaries, pick.summary, 1, 1)).map((x) => x.text);
    const lead = String(pitch || '').replace(/\s+/g, ' ').trim();
    // 0.4: the SIPEngines CV printed "requirements, architecture, orchestration…" in the pitch AND in a chosen
    // summary paragraph (11 Oct) — half the pitch's words repeated is already a repeat.
    if (lead && !describesHerAlone(lead) && overlap(lead, summary.join(' ')) < 0.4) summary.unshift(lead);
    const egov = take(P.egov, pick.egov, 3, 1);
    const spec = {
      _note: 'Posting-shaped CV by scripts/lib/cv-compose.cjs: headings verbatim from the posting, every line verbatim from docs/applications/cv-bank.json.',
      base_lane: lane,
      cv: cvName,
      headline: `${title} — ${kept.map((s) => s.heading).join(' · ')}`,
      summary,
      chips: take(P.chips, pick.chips, 5, 3).map((x) => x.text),
      roles: {
        aideazz: { line: bank.roles.aideazz.line, intro: (P.intro[pick.intro] || Object.values(P.intro)[0]).text },
        omnibazaar: { line: bank.roles.omnibazaar.line, bullets: take(P.omnibazaar, pick.omnibazaar, 2).map((x) => x.text) },
        egov: { line: bank.roles.egov.line, intro: bank.roles.egov.intro, bullets: egov.map((x) => x.text) },
        insolvency: bank.roles.insolvency ? { line: bank.roles.insolvency.line, bullets: (bank.roles.insolvency.bullets || []).map((x) => x.text) } : undefined,
        fundery: bank.roles.fundery,
      },
      sections: kept.map((s) => ({ heading: s.heading, bullets: s.ids.map((id) => byId[id].text) })),
      live: take(P.live, pick.live, 4, 3).map((x) => ({ text: x.text, links: x.links || [] })),
      tools: bank.tools,
      education: bank.education,
      languages: bank.languages,
      note: bank.figures_note,
      _composed: { shape: SHAPE, provider, reviewer, ids: kept.map((s) => s.ids), fit_note: fitNote, attempt: attempt + 1 },
    };
    if (plain) {
      // Her voice, fixed from the bank: no per-job pitch here — the pitch is model-written and her opening carries the
      // message she asked for ("AI coding agents, Claude Code and Cursor, write ... it").
      const built = { heading: X.built.heading, bullets: X.built.bullets.map((b) => b.text) };
      const shaped = { heading: X.shaped.heading, bullets: X.shaped.bullets.map((b) => b.text) };
      Object.assign(spec, {
        headline: `${title} — ${AF ? AF.headline_tail : X.headline_tail}`,
        summary: (AF ? AF.summary : X.summary).map((x) => x.text),
        chips: voiceChips(),
        steps: X.steps,
        // 19 Dec 2026: an AI role reads AI work → her section names → executive years; everything else as before.
        sections: AF ? [built, ...spec.sections.slice(0, 3), shaped] : [built, shaped, ...spec.sections.slice(0, 3)],
        live: X.live,
        tools: X.tools,
      });
      spec._composed.order = AF ? 'ai-first' : 'executive-first';
      spec.roles.aideazz.intro = X.intro;
      spec.roles.omnibazaar.bullets = X.omnibazaar;
      spec.roles.egov.bullets = bank.roles.egov.bullets.map((x) => x.text);
      spec._composed.voice = 'executive';
      // The gate, not the prompt: nothing printed in her voice may carry engineering jargon.
      const jargon = [spec.headline, ...spec.summary, ...spec.chips, spec.tools, spec.roles.aideazz.intro,
        ...spec.sections.flatMap((s) => [s.heading, ...s.bullets])].flatMap((t) => plainVoiceProblems(t));
      if (jargon.length) return { spec: null, reason: `executive voice carried engineering words: ${[...new Set(jargon)].join(', ')}` };
    }
    // 31 Oct 2026 (Elena: "the reviewer's warning is written down and appropriate actions should follow"). INDG got a
    // job-hunter CV for a fashion-artist role while this note said so. A warning is now a retry in the reviewer's own
    // words; the warned CV is kept, so a role far from her evidence still gets the short honest CV of 13 Oct.
    if (fitNote && attempt < ATTEMPTS - 1) {
      warned = { spec, provider: `${provider} + review ${reviewer}` };
      lastReason = `the independent reviewer said the CV does not read as one for "${title}": ${fitNote}. Choose headings and lines a hiring manager for this job would recognise as its work, and leave out lines that only show other kinds of work`;
      log(`  ↺ compose attempt ${attempt + 1}: reviewer warning — retrying with it`);
      continue;
    }
    return { spec, provider: `${provider} + review ${reviewer}` };
  }
  if (!warned && plain) return baseExecutive(lastReason || 'no usable choice');
  return warned || { spec: null, reason: lastReason || 'no usable choice' };

  /**
   * 15 Dec 2026 (first live run: all three new deals fell back to the ENGINEERING job-tailor CV because the stricter
   * gpt-5.1 review rejected the posting-shaped duty lines). In her voice the floor is her own base CV — her opening,
   * "What I built, with AI agents as my team" and "How my executive years shaped it", word for word from cv-bank.json
   * `executive` (her CV version 3) — never the engineering CV. No model writes or picks anything here.
   */
  /** Her chips: the executive ones as they are, or (AI role) the same chips in her AI-first order. Unknown ids are skipped. */
  function voiceChips() {
    if (!AF || !Array.isArray(AF.chips) || !AF.chips.length) return X.chips.map((x) => x.text);
    const byChip = Object.fromEntries(X.chips.map((x) => [x.id, x.text]));
    const out = AF.chips.map((id) => byChip[id]).filter(Boolean);
    return out.length ? out : X.chips.map((x) => x.text);
  }

  function baseExecutive(why) {
    const spec = {
      _note: 'Her base executive CV by scripts/lib/cv-compose.cjs: every line verbatim from docs/applications/cv-bank.json `executive`.',
      base_lane: lane,
      cv: cvName,
      headline: `${title} — ${AF ? AF.headline_tail : X.headline_tail}`,
      summary: (AF ? AF.summary : X.summary).map((x) => x.text),
      chips: voiceChips(),
      steps: X.steps,
      roles: {
        aideazz: { line: bank.roles.aideazz.line, intro: X.intro },
        omnibazaar: { line: bank.roles.omnibazaar.line, bullets: X.omnibazaar },
        egov: { line: bank.roles.egov.line, intro: bank.roles.egov.intro, bullets: bank.roles.egov.bullets.map((x) => x.text) },
        insolvency: bank.roles.insolvency ? { line: bank.roles.insolvency.line, bullets: (bank.roles.insolvency.bullets || []).map((x) => x.text) } : undefined,
        fundery: bank.roles.fundery,
      },
      sections: [
        { heading: X.built.heading, bullets: X.built.bullets.map((b) => b.text) },
        { heading: X.shaped.heading, bullets: X.shaped.bullets.map((b) => b.text) },
      ],
      live: X.live,
      tools: X.tools,
      education: bank.education,
      languages: bank.languages,
      note: bank.figures_note,
      _composed: { shape: SHAPE, provider: 'her base executive CV (no model)', reviewer: '', ids: [], fit_note: '', voice: 'executive', order: AF ? 'ai-first' : 'executive-first', base: true, why: String(why).slice(0, 200) },
    };
    const jargon = [spec.headline, ...spec.summary, ...spec.chips, spec.tools, spec.roles.aideazz.intro,
      ...spec.sections.flatMap((x) => [x.heading, ...x.bullets])].flatMap((t) => plainVoiceProblems(t));
    if (jargon.length) return { spec: null, reason: `executive voice carried engineering words: ${[...new Set(jargon)].join(', ')}` };
    log(`  ⓘ compose: no posting-shaped duty lines passed review (${String(why).slice(0, 90)}) — her base executive CV`);
    return { spec, provider: 'her base executive CV (no model)' };
  }
}

/**
 * The reviewer's warnings on earlier CVs of the same lane (newest first, distinct). They live in the built CVs' JSON
 * (`_composed.fit_note`) — the loop's memory needs no new store. Never this deal's own file.
 */
function pastWarnings(lane, cvName, max = 4) {
  const dir = path.join(ROOT, 'docs', 'applications', 'cv-by-job', 'auto');
  const own = String(cvName || '').replace(/\.pdf$/, '.json');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== own); } catch { return []; }
  const out = [];
  for (const f of files.map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t)) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(dir, f.f), 'utf8'));
      const note = String((d._composed && d._composed.fit_note) || '').trim();
      if (d.base_lane === lane && note && !out.includes(note)) out.push(note.slice(0, 240));
    } catch { /* a half-written file is skipped */ }
    if (out.length >= max) break;
  }
  return out;
}

module.exports = { composeCv, aiFirstRole, loadBank, bankProblem, fitHeading, headingOf, overlap, pastWarnings, REQUIREMENT_RE, BANK, SHAPE };
