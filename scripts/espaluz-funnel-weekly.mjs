#!/usr/bin/env node
/**
 * Weekly EspaLuz funnel line (2 Nov 2026, Elena: "connect all the pieces into one funnel").
 *
 * Every machine that talks about EspaLuz sends families to https://aideazz.xyz/espaluz?utm_source=<machine>.
 * The page counts each door button (GA4 events espaluz_door_web / _whatsapp / _telegram). This script reads
 * the last 7 days and sends ONE line per source to Elena's Telegram:
 *     influencer: 12 visits -> 3 doors (wa 2, tg 1, web 0)
 * plus the payments the payment truth recorded in the same 7 days. Read-only everywhere.
 *
 * Run on Oracle:
 *   node scripts/espaluz-funnel-weekly.mjs --dry-run     # print, send nothing
 *   node scripts/espaluz-funnel-weekly.mjs
 * Cron: 30 13 * * 1 (after the Monday citation probe).
 *
 * 6 Nov 2026 (Elena: "not just publish but track who will actually watch this and click"): --films sends only the film
 * scoreboard, for the daily cron. Views come from the public YouTube Shorts page; Facebook and Instagram views are not read.
 */
import dotenv from 'dotenv';
import { execFileSync } from 'node:child_process';
import { GA4_READONLY_SCOPE, getGoogleAccessToken } from './google-analytics-auth.mjs';

dotenv.config({ override: true });

const DRY_RUN = process.argv.includes('--dry-run');
const FILMS_ONLY = process.argv.includes('--films');
const YT_CHANNEL = 'UCMhNF55kLPSk-tv5CW13VHQ';
const GA4_PROPERTY_ID = (process.env.GA4_PROPERTY_ID || '515154124').trim();
const TG = process.env.TELEGRAM_BOT_TOKEN?.trim();
const CHAT = (process.env.CONCIERGE_TG_CHAT || process.env.ATLAS_TELEGRAM_CHAT_ID || '').trim();
const FAMILYBOT = '/home/ubuntu/EspaLuzFamilybot';

async function ga4(body) {
  const token = await getGoogleAccessToken(GA4_READONLY_SCOPE);
  if (!token) throw new Error('GA4 auth failed — check GOOGLE_ANALYTICS_CREDENTIALS');
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}:runReport`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }], ...body }),
  });
  if (!res.ok) throw new Error(`GA4 runReport ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).rows || [];
}

/** Payments recorded by the one payment truth in the last 7 days (count only — no payer is printed). */
function paymentsLast7Days() {
  const py = [
    'import espaluz_payment_truth as t',
    'c=t._conn(); cur=c.cursor()',
    "cur.execute(\"SELECT provider, COUNT(*) FROM payment_events WHERE received_at > NOW() - INTERVAL '7 days' GROUP BY provider\")",
    "print(' '.join(f'{p}={n}' for p, n in cur.fetchall()) or 'none')",
  ].join('\n');
  try {
    const out = execFileSync('bash', ['-c', `cd ${FAMILYBOT} && set -a && . ./.env && set +a && venv/bin/python -c "$PY"`], {
      env: { ...process.env, PY: py },
      encoding: 'utf8',
      timeout: 30_000,
    });
    return out.trim().split('\n').pop();
  } catch (e) {
    return `unreadable (${String(e.message).slice(0, 80)})`;
  }
}

/** The newest Shorts on the channel with their public view text. No key needed; a page change only loses this line. */
async function youtubeViews() {
  try {
    const res = await fetch(`https://www.youtube.com/channel/${YT_CHANNEL}/shorts`, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' } });
    const html = await res.text();
    const found = [...html.matchAll(/"accessibilityText":"([^"]{1,140}?), ([^",]*views?) - play Short"/g)].slice(0, 4);
    return found.length ? found.map((m) => `${m[2]}: ${m[1].slice(0, 44)}`).join('\n') : 'no Shorts read from the page';
  } catch (err) {
    return `unreadable (${String(err.message).slice(0, 80)})`;
  }
}

/** People who arrived in a bot by a film's link, per film and channel. Distinct people, counts only. */
function botArrivals() {
  const py = [
    'import espaluz_talking as t',
    'c=t._db(); cur=c.cursor()',
    "cur.execute(\"SELECT event_data->>'reason', platform, COUNT(DISTINCT event_data->>'who') FROM event_log WHERE event_type='promo_arrival' AND event_data->>'reason' NOT LIKE '%eeee%' GROUP BY 1,2 ORDER BY 1,2\")",
    "print('; '.join(f'{f} {p} {n}' for f, p, n in cur.fetchall()) or 'none yet')",
  ].join('\n');
  try {
    const out = execFileSync('bash', ['-c', `cd ${FAMILYBOT} && set -a && . ./.env && set +a && venv/bin/python -c "$PY"`], {
      env: { ...process.env, PY: py }, encoding: 'utf8', timeout: 30_000,
    });
    return out.trim().split('\n').pop();
  } catch (e) {
    return `unreadable (${String(e.message).slice(0, 80)})`;
  }
}

/** One block per film: views, then who came, then what they did. GA4 keeps utm_campaign on the session. */
async function filmScoreboard() {
  const appHost = { filter: { fieldName: 'hostName', stringFilter: { matchType: 'EXACT', value: 'app.espaluz.lat' } } };
  // 22 Nov 2026: a raw GA4 "session" is not a person. When a post goes live, Facebook / Instagram / YouTube fetch every
  // link for the preview card - US desktop, 0 s engaged, 100% bounce. They made ~45 "film visits" look like interest.
  // So the report leads with ENGAGED sessions (GA4: >10 s, or 2+ pages, or a conversion) and names the rest as robots.
  const sessions = await ga4({
    dimensions: [{ name: 'sessionCampaignName' }, { name: 'sessionSource' }],
    metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }],
    dimensionFilter: appHost,
  });
  const steps = await ga4({
    dimensions: [{ name: 'sessionCampaignName' }, { name: 'sessionSource' }, { name: 'eventName' }],
    metrics: [{ name: 'eventCount' }],
    dimensionFilter: { andGroup: { expressions: [appHost, { filter: { fieldName: 'eventName', stringFilter: { matchType: 'BEGINS_WITH', value: 'app_' } } }] } },
  });
  // Normalise: an old caption put a newline inside the link ("video\n"), some rows carry a leading space; unfilled
  // templates ({source}, {film}, PLACEHOLDER) and the eeee test code are our own tests, never a person.
  const clean = (s) => {
    const t = String(s || '').replace(/\\n/g, '').trim();
    return /^\((not set|referral|organic|direct)\)$/.test(t) ? '' : t.replace(/\s+/g, '');
  };
  const isTest = (campaign, source) => /[{}]|PLACEHOLDER/i.test(campaign + source) || /eeee/.test(campaign);
  const tagged = (campaign, source) => /^f\d{8}/.test(campaign) || /^(espaluz-lat|video|youtube|instagram|facebook)$/.test(source);
  const rows = new Map();
  let robots = 0;
  let tests = 0;
  for (const r of sessions) {
    const [campaign, source] = r.dimensionValues.map((d) => clean(d.value));
    const all = Number(r.metricValues[0].value) || 0;
    const engaged = Number(r.metricValues[1].value) || 0;
    if (isTest(campaign, source)) { tests += all; continue; }
    if (!tagged(campaign, source)) continue;
    robots += all - engaged;
    const key = `${campaign} ${source}`.trim();
    const row = rows.get(key) || { people: 0, opens: 0, events: {} };
    row.people += engaged;
    row.opens += all;
    rows.set(key, row);
  }
  for (const r of steps) {
    const [campaign, source, name] = r.dimensionValues.map((d) => clean(d.value));
    const row = rows.get(`${campaign} ${source}`.trim());
    if (row) row.events[name] = (row.events[name] || 0) + (Number(r.metricValues[0].value) || 0);
  }
  const lines = [...rows.entries()].filter(([, v]) => v.people || Object.keys(v.events).length).map(([key, v]) => {
    const n = (name) => v.events[name] || 0;
    return `${key}: ${v.people} real visitors -> chat ${n('app_chat_first')} -> limit ${n('app_free_wall')} -> sign-up ${n('app_signup_sent')} -> class ${n('app_classroom_open')} -> doors ${n('app_door_whatsapp') + n('app_door_telegram')}`;
  });
  const people = [...rows.values()].reduce((s, v) => s + v.people, 0);
  return `🎬 Films, last 7 days\nYouTube views:\n${await youtubeViews()}\n\n` +
    `App arrivals from films: ${people} real visitors (stayed and looked).\n${lines.join('\n') || 'none yet'}\n` +
    `Not counted: ${robots} link-preview robots (0 s, left at once)${tests ? `, ${tests} our own test opens` : ''}.\n\n` +
    `Bot arrivals from films, all time: ${botArrivals()}\nFacebook and Instagram views: not read, see the platforms.\nPaid: see the payments line on Mondays.`;
}

async function sendTelegram(text) {
  console.log(text);
  if (DRY_RUN) return;
  if (!TG || !CHAT) {
    console.error('espaluz-funnel-weekly: TELEGRAM_BOT_TOKEN / CONCIERGE_TG_CHAT missing — nothing sent');
    process.exit(1);
  }
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: CHAT, text, disable_web_page_preview: true }),
  });
  console.log(r.ok ? 'sent to Telegram' : `Telegram send failed: ${(await r.text()).slice(0, 200)}`);
}

/** The people part (who arrived from a film, what the bots already did) from espaluz-people-watch.mjs --digest --stdout. */
function peopleDigest() {
  try {
    return execFileSync('node', ['scripts/espaluz-people-watch.mjs', '--digest', '--stdout'], { encoding: 'utf8', timeout: 60_000 }).trim();
  } catch (e) {
    return `People: unreadable (${String(e.message).slice(0, 80)})`;
  }
}

// 24 Dec 2026 (Elena: wake up the trackers, connect only): the whole site in the same Monday message.
// GA4 already names AI assistants as a source, so this is the free part of what Ahrefs would show.
const AI_SOURCE = /chatgpt|openai|perplexity|gemini|bard|claude|copilot|you\.com|phind/i;
async function siteLine() {
  try {
    const rows = await ga4({
      dimensions: [{ name: 'sessionSource' }],
      metrics: [{ name: 'sessions' }],
      dimensionFilter: { filter: { fieldName: 'hostName', stringFilter: { matchType: 'EXACT', value: 'aideazz.xyz' } } },
    });
    const total = rows.reduce((sum, r) => sum + (Number(r.metricValues[0].value) || 0), 0);
    const top = rows.slice(0, 5).map((r) => `${r.dimensionValues[0].value} ${r.metricValues[0].value}`).join(', ');
    const ai = rows.filter((r) => AI_SOURCE.test(r.dimensionValues[0].value));
    const aiTotal = ai.reduce((sum, r) => sum + (Number(r.metricValues[0].value) || 0), 0);
    const aiList = ai.map((r) => `${r.dimensionValues[0].value} ${r.metricValues[0].value}`).join(', ');
    return `🌐 aideazz.xyz, last 7 days: ${total} visits${top ? ` (top: ${top})` : ''}\n` +
      `-> sent by AI assistants: ${aiTotal}${aiList ? ` (${aiList})` : ''}`;
  } catch (e) {
    return `🌐 aideazz.xyz: GA4 unreadable (${String(e.message).slice(0, 80)})`;
  }
}

// 24 Dec 2026 (Elena created a read-only PostHog key): what PostHog saw on app.espaluz.lat (front page + sign-in,
// only after cookie Accept), in the same Monday message. No key -> the line says so and nothing else changes.
async function posthogLine() {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const project = (process.env.POSTHOG_PROJECT_ID || '740401').trim();
  const host = (process.env.POSTHOG_HOST || 'https://us.posthog.com').trim();
  if (!key) return '📈 PostHog: no read key on Oracle';
  try {
    const q = "select properties.$pathname as page, count() as views, count(distinct person_id) as people from events " +
      "where event = '$pageview' and timestamp > now() - interval 7 day group by page order by views desc limit 5";
    const res = await fetch(`${host}/api/projects/${project}/query/`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query: q } }),
    });
    if (!res.ok) return `📈 PostHog: unreadable (HTTP ${res.status})`;
    const rows = (await res.json()).results || [];
    const people = rows.reduce((sum, r) => sum + (Number(r[2]) || 0), 0);
    const pages = rows.map((r) => `${r[0] || '/'} ${r[1]}`).join(', ');
    return `📈 PostHog, app.espaluz.lat, last 7 days (visitors who pressed Accept): ${people} people${pages ? ` (${pages})` : ''}`;
  } catch (e) {
    return `📈 PostHog: unreadable (${String(e.message).slice(0, 80)})`;
  }
}

// 24 Dec 2026 (Elena created a free Ahrefs key): the free public Domain Rating endpoint only (visitor stats need a paid plan).
// License asks for the attribution "Domain Rating by Ahrefs".
async function ahrefsLine() {
  const key = process.env.AHREFS_API_KEY?.trim();
  if (!key) return '🔗 Ahrefs: no key on Oracle';
  try {
    const res = await fetch('https://api.ahrefs.com/v3/public/domain-rating-free', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ targets: ['aideazz.xyz', 'espaluz.lat', 'atuona.xyz'] }),
    });
    if (!res.ok) return `🔗 Ahrefs: unreadable (HTTP ${res.status})`;
    const t = (await res.json())?.domain_rating?.targets || [];
    return `🔗 Site strength 0-100 (Domain Rating by Ahrefs): ${t.map((x) => `${String(x.target).replace(/\/$/, '')} ${x.domain_rating}`).join(', ')}`;
  } catch (e) {
    return `🔗 Ahrefs: unreadable (${String(e.message).slice(0, 80)})`;
  }
}

async function main() {
  // 21 Nov 2026 (Elena: one message, not three): the people summary rides in the same daily film report.
  if (FILMS_ONLY) return sendTelegram(`${await filmScoreboard()}\n\n${peopleDigest()}`);
  const visits = await ga4({
    dimensions: [{ name: 'sessionSource' }],
    metrics: [{ name: 'screenPageViews' }],
    dimensionFilter: { filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/espaluz' } } },
  });
  const doors = await ga4({
    dimensions: [{ name: 'sessionSource' }, { name: 'eventName' }],
    metrics: [{ name: 'eventCount' }],
    dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { matchType: 'BEGINS_WITH', value: 'espaluz_door_' } } },
  });

  const bySource = new Map();
  const row = (s) => {
    if (!bySource.has(s)) bySource.set(s, { visits: 0, web: 0, whatsapp: 0, telegram: 0 });
    return bySource.get(s);
  };
  for (const r of visits) row(r.dimensionValues[0].value).visits += Number(r.metricValues[0].value) || 0;
  for (const r of doors) {
    const door = r.dimensionValues[1].value.replace('espaluz_door_', '');
    row(r.dimensionValues[0].value)[door] = (row(r.dimensionValues[0].value)[door] || 0) + (Number(r.metricValues[0].value) || 0);
  }

  const lines = [...bySource.entries()]
    .sort((a, b) => b[1].visits - a[1].visits)
    .map(([src, v]) => {
      const total = v.web + v.whatsapp + v.telegram;
      return `${src}: ${v.visits} visits -> ${total} doors (wa ${v.whatsapp}, tg ${v.telegram}, web ${v.web})`;
    });
  // app.espaluz.lat (counting added 6 Nov 2026): where people stop inside the app. No classroom data beyond the open count.
  const appFilter = { filter: { fieldName: 'hostName', stringFilter: { matchType: 'EXACT', value: 'app.espaluz.lat' } } };
  const appVisits = await ga4({
    dimensions: [{ name: 'sessionSource' }],
    metrics: [{ name: 'sessions' }],
    dimensionFilter: appFilter,
  });
  const appEvents = await ga4({
    dimensions: [{ name: 'eventName' }],
    metrics: [{ name: 'eventCount' }],
    dimensionFilter: { andGroup: { expressions: [
      appFilter,
      { filter: { fieldName: 'eventName', stringFilter: { matchType: 'BEGINS_WITH', value: 'app_' } } },
    ] } },
  });
  const appCount = new Map(appEvents.map((r) => [r.dimensionValues[0].value, Number(r.metricValues[0].value) || 0]));
  const n = (name) => appCount.get(name) || 0;
  const appSessions = appVisits.reduce((sum, r) => sum + (Number(r.metricValues[0].value) || 0), 0);
  const appSources = appVisits
    .slice(0, 5)
    .map((r) => `${r.dimensionValues[0].value} ${r.metricValues[0].value}`)
    .join(', ');
  const appLine =
    `app.espaluz.lat: ${appSessions} visits${appSources ? ` (${appSources})` : ''}\n` +
    `-> first chat ${n('app_chat_first')} -> came back ${n('app_chat_return')} -> free limit ${n('app_free_wall')}\n` +
    `-> sign-up sent ${n('app_signup_sent')}, failed ${n('app_signup_error')}, unconfirmed ${n('app_signin_unconfirmed')}, signed in ${n('app_signin')}\n` +
    `-> classroom opened ${n('app_classroom_open')}, doors wa ${n('app_door_whatsapp')}, tg ${n('app_door_telegram')}`;

  const text =
    `🦥🐒 EspaLuz funnel, last 7 days\n` +
    (lines.length ? lines.join('\n') : 'no visits to aideazz.xyz/espaluz yet') +
    `\n\n${appLine}` +
    `\n\npayments recorded: ${paymentsLast7Days()}`;

  await sendTelegram(`${text}\n\n${await siteLine()}\n\n${await posthogLine()}\n${await ahrefsLine()}\n\n${await filmScoreboard()}`);
}

main().catch((e) => {
  console.error('espaluz-funnel-weekly failed:', e.message);
  process.exit(1);
});
