#!/usr/bin/env node
/**
 * hs-outcomes-to-atlas.cjs — #4: real CRM outcomes -> Atlas feedback loop.
 *
 * Reads every [CLIENT-MANUAL] + [CLIENT-ATLAS] + [ATLAS-RADAR] + [ESPALUZ-ATLAS] deal from HubSpot, maps each to one of
 * Elena's service lanes (dealname keywords), buckets its Sales-Pipeline stage into
 * staged/sent/replied/won/lost, and POSTs the per-lane aggregate to Atlas
 * (POST /api/atlas/outcomes, Bearer ATLAS_OUTCOMES_TOKEN). Atlas then serves "what
 * actually converts" alongside "what's open" on /api/atlas/angle.
 *
 * Stage map (Sales Pipeline, default):
 *   qualifiedtobuy        -> staged   (🔥 I Act TODAY)
 *   decisionmakerboughtin -> sent     (⏳ Sent — passive wait)
 *   contractsent          -> replied  (💬 They replied — I act)
 *   closedwon             -> won · closedlost -> lost
 *
 * ADDITIVE + STANDALONE: read-only on HubSpot, no service touched. Cron weekly after
 * the campaign alert. Flags: --dry-run (print, don't POST).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const env = fs.readFileSync(path.join(root, '.env'), 'utf8');
const g = (k) => (env.match(new RegExp('^' + k + '=(.+)$', 'm')) || [])[1]?.trim();

const KEY = g('HUBSPOT_API_KEY');
const TOKEN = g('ATLAS_OUTCOMES_TOKEN');
const ATLAS = (g('ATLAS_PUBLIC_BASE') || 'https://webhook.aideazz.xyz/whitespace').replace(/\/$/, '');
const DRY = process.argv.includes('--dry-run');

if (!KEY) { console.error('HUBSPOT_API_KEY missing'); process.exit(1); }

const STAGE = {
  qualifiedtobuy: 'staged',
  decisionmakerboughtin: 'sent',
  contractsent: 'replied',
  closedwon: 'won',
  closedlost: 'lost',
};

/** dealname keywords -> service lane (order matters: most specific first). */
function lane(dealname) {
  const d = dealname.toLowerCase();
  if (/\bwhatsapp\b|booking agent|wa agent/.test(d)) return 'whatsapp_ai_agents';
  if (/automation|automatiza/.test(d)) return 'ai_automation';
  // 19 Oct 2026: the Atlas AI-video lane tags its deals "AI promo video"; reliability/rescue deals used to
  // fall through to the GEO default and be scored against the wrong lane.
  if (/promo video|video generation/.test(d)) return 'ai_video_generation';
  if (/reliability|rescue/.test(d)) return 'ai_reliability_and_rescue';
  if (/video|film|atuona/.test(d)) return 'ai_film_making_studios';
  if (/fractional|cto retainer/.test(d)) return 'fractional_cto';
  if (/marketing/.test(d)) return 'ai_marketing_studios';
  if (/product building|mvp/.test(d)) return 'ai_augmented_product_building';
  // Default: the [CLIENT-MANUAL] play pitches the visibility audit (GEO/AEO fix).
  return 'geo_aeo_tech_seo_makers';
}

async function hs(body) {
  // 25 Dec 2026: died every Monday on "HubSpot 429 … secondly limit" (outcomes.json stuck at 2 Dec). Same wait-and-retry
  // as hs-audit-apply-kit.cjs: honour Retry-After, else 1.5 s, 3 s, 4.5 s, 6 s.
  let r;
  for (let attempt = 0; ; attempt++) {
    r = await fetch('https://api.hubapi.com/crm/v3/objects/deals/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.status !== 429 || attempt >= 4) break;
    await r.text();
    await new Promise((res) => setTimeout(res, Number(r.headers.get('retry-after')) * 1000 || 1500 * (attempt + 1)));
  }
  if (!r.ok) throw new Error(`HubSpot ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function fetchDeals(prefix) {
  const out = [];
  let after;
  do {
    const res = await hs({
      filterGroups: [{ filters: [{ propertyName: 'dealname', operator: 'CONTAINS_TOKEN', value: prefix }] }],
      properties: ['dealname', 'dealstage', 'description', 'createdate'],
      limit: 100,
      ...(after ? { after } : {}),
    });
    for (const d of res.results || []) {
      const name = d.properties?.dealname || '';
      if (name.includes(`[${prefix}]`)) {
        out.push({
          name,
          stage: d.properties?.dealstage || '',
          source: prefix,
          description: d.properties?.description || '',
          created: d.properties?.createdate || '',
        });
      }
    }
    after = res.paging?.next?.after;
  } while (after);
  return out;
}

async function main() {
  // [CLIENT-ATLAS] is the Monday lead machine's output. It was missing here, so
  // every lead it created was invisible to the feedback loop — Atlas could never
  // learn from the deals it caused.
  const deals = [
    ...(await fetchDeals('CLIENT-MANUAL')),
    ...(await fetchDeals('CLIENT-ATLAS')),
    ...(await fetchDeals('ATLAS-RADAR')),
    // 2 Dec 2026 (Elena: "use what exists, make it work"): the EspaLuz partner letters join the same loop. Own source,
    // own lane (expat_language), so they never mix with the AI-services scoreboards.
    ...(await fetchDeals('ESPALUZ-ATLAS')),
  ];
  console.log(`deals: ${deals.length} ([CLIENT-MANUAL] + [CLIENT-ATLAS] + [ATLAS-RADAR] + [ESPALUZ-ATLAS])`);

  const blank = () => ({ staged: 0, sent: 0, replied: 0, won: 0, lost: 0, other: 0, total: 0 });
  /**
   * Always publish the DENOMINATOR next to the rate.
   *
   * The first [CLIENT-ATLAS] run reported reply_rate 100 — one reply out of one
   * delivered email. Printed bare, that reads as "the new machine converts
   * perfectly" and would justify pouring effort into a motion nobody has measured.
   * `reached` makes 100%-of-1 self-evidently meaningless, and `confident` marks
   * when the sample is big enough to act on.
   */
  const MIN_CONFIDENT = Number(process.env.OUTCOMES_MIN_SAMPLE || 20);
  const rate = (o) => {
    const reached = o.sent + o.replied + o.won + o.lost;
    o.reached = reached;
    o.confident = reached >= MIN_CONFIDENT;
    return reached ? Math.round(((o.replied + o.won) / reached) * 100) : null;
  };

  /**
   * Outcomes are kept STRICTLY PER SOURCE (Elena, Aug 2 2026: "I do not want to mix
   * things"). [CLIENT-MANUAL] is a 96-deal cold list Atlas never influenced; folding
   * it in with the Monday machine's output hides whether the new machine works. Two
   * motions, two scoreboards.
   *
   * ATLAS_OUTCOMES_SOURCE decides which one Atlas LEARNS from — CLIENT-ATLAS by
   * default, because Atlas should be graded on the deals it actually drove. The
   * others are still reported, just not fed into its angle scoring.
   */
  const LEARN_FROM = process.env.ATLAS_OUTCOMES_SOURCE || 'CLIENT-ATLAS';
  const bySource = {};
  const anglesBySource = {};

  for (const d of deals) {
    const src = d.source || 'UNKNOWN';
    const v = src === 'ESPALUZ-ATLAS' ? 'expat_language' : lane(d.name);
    const bucket = STAGE[d.stage] || 'other';
    bySource[src] = bySource[src] || {};
    bySource[src][v] = bySource[src][v] || blank();
    bySource[src][v][bucket] = (bySource[src][v][bucket] || 0) + 1;
    bySource[src][v].total++;

    // Per-ANGLE: the lead machine stamps " · social_proof" on the deal name. Lane
    // says which service converts; angle says which OPENING converts — the thing
    // Atlas rewrites every Monday and, until now, had no way of grading.
    // EspaLuz deal names end in the SEGMENT (" · relocation"), not an angle: their line is graded below instead.
    const am = src === 'ESPALUZ-ATLAS' ? null : String(d.name || '').match(/·\s*([a-z_]+)\s*$/i);
    if (am) {
      const a = am[1].toLowerCase();
      anglesBySource[src] = anglesBySource[src] || {};
      anglesBySource[src][a] = anglesBySource[src][a] || blank();
      anglesBySource[src][a][bucket] = (anglesBySource[src][a][bucket] || 0) + 1;
      anglesBySource[src][a].total++;
    }
  }
  for (const src of Object.keys(bySource)) {
    for (const v of Object.keys(bySource[src])) bySource[src][v].reply_rate = rate(bySource[src][v]);
  }
  for (const src of Object.keys(anglesBySource)) {
    for (const a of Object.keys(anglesBySource[src])) anglesBySource[src][a].reply_rate = rate(anglesBySource[src][a]);
  }

  for (const src of Object.keys(bySource)) {
    const n = Object.values(bySource[src]).reduce((s, o) => s + o.total, 0);
    console.log(`\n===== [${src}] — ${n} deals${src === LEARN_FROM ? '  ← Atlas learns from this' : ''} =====`);
    console.log(JSON.stringify(bySource[src], null, 2));
    if (anglesBySource[src]) console.log(`per-angle [${src}]:`, JSON.stringify(anglesBySource[src], null, 2));
  }

  // EspaLuz: which SENTENCE each partner letter carried (lead machine stamps "EspaLuz line: <id>" in the deal
  // description; deals before 2 Dec carried the original pain line). The lead machine reads this back to choose
  // next week's line (docs/selling/espaluz-kit.cjs chooseEspaluzLine): replies outweigh the market only with evidence.
  const espaluz = deals.filter((d) => d.source === 'ESPALUZ-ATLAS');
  const lineOf = (d) => (String(d.description || '').match(/EspaLuz line:\s*([a-z_]+)/i) || [])[1] || 'pain_point';
  const espaluzLines = {};
  for (const d of espaluz) {
    const id = lineOf(d);
    const bucket = STAGE[d.stage] || 'other';
    espaluzLines[id] = espaluzLines[id] || blank();
    espaluzLines[id][bucket] = (espaluzLines[id][bucket] || 0) + 1;
    espaluzLines[id].total++;
  }
  for (const id of Object.keys(espaluzLines)) espaluzLines[id].reply_rate = rate(espaluzLines[id]);
  const newest = espaluz.slice().sort((a, b) => String(b.created).localeCompare(String(a.created)))[0];
  if (espaluz.length) console.log(`
per-line [ESPALUZ-ATLAS]:`, JSON.stringify(espaluzLines, null, 2), `
current line: ${lineOf(newest)}`);

  // Atlas reads outcomes[vertical], so the payload it consumes must stay keyed by
  // lane — only the SOURCE feeding it changes.
  const outcomes = { ...(bySource[LEARN_FROM] || {}) };
  // Additive: the EspaLuz lane has its own key, so it shows on /api/atlas/angle for expat_language without
  // touching any AI-services lane.
  if (bySource['ESPALUZ-ATLAS']?.expat_language) outcomes.expat_language = bySource['ESPALUZ-ATLAS'].expat_language;
  if (espaluz.length) {
    outcomes._espaluz_lines = espaluzLines;
    outcomes._espaluz_current = lineOf(newest);
  }
  if (anglesBySource[LEARN_FROM]) outcomes._by_angle = anglesBySource[LEARN_FROM];
  outcomes._by_source = bySource;
  outcomes._learn_from = LEARN_FROM;
  if (!Object.keys(bySource[LEARN_FROM] || {}).length) {
    console.warn(`\n⚠️  no [${LEARN_FROM}] deals yet — Atlas receives an empty learning set this run.`);
  }

  console.log(JSON.stringify(outcomes, null, 2));
  if (DRY) { console.log('(dry-run — not pushed)'); return; }
  if (!TOKEN) { console.error('ATLAS_OUTCOMES_TOKEN missing — cannot push'); process.exit(1); }

  const r = await fetch(`${ATLAS}/api/atlas/outcomes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'hs-outcomes-to-atlas', outcomes }),
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Atlas push ${r.status}: ${body.slice(0, 200)}`);
  console.log(`pushed to Atlas: ${body}`);
}

main().catch((e) => { console.error('hs-outcomes-to-atlas fatal:', e); process.exit(1); });
