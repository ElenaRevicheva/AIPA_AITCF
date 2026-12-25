/**
 * podcast-publish.ts — publishes episodes to the aideazz-podcast repo via GitHub API (ADDITIVE)
 *
 * ensurePodcastRepo(): create + seed the repo (cover art, empty manifest, seed feed/index) if missing.
 * publishEpisode(): commit audio + update manifest + regenerate feed.xml + index.html + episode page.
 *
 * 4everland serves the repo at PODCAST_SITE_URL. Spotify/Apple subscribe to {site}/feed.xml.
 * Gated by the caller (PODCAST_PUBLISH_ENABLED). Uses the same GITHUB_TOKEN as the blog pipeline.
 */

import { generateFeedXml, generateIndexHtml, generateRobotsTxt, generateSitemapXml, generateLlmsTxt, brandCss, brandIconLinks, brandLockup, BRAND_FONTS_HREF, type PodcastEpisode, type PodcastMeta } from './podcast-feed';

/** URL of the real AIdeazz brand icon (the gradient "A" mark in the aideazz.xyz address bar). */
const BRAND_ICON_URL = process.env.PODCAST_ICON_URL?.trim() || 'https://aideazz.xyz/faviconnew.png';

const API = 'https://api.github.com';

function repoFull(): string { return process.env.PODCAST_REPO?.trim() || 'ElenaRevicheva/aideazz-podcast'; }
function siteUrl(): string { return (process.env.PODCAST_SITE_URL?.trim() || 'https://podcast.aideazz.xyz').replace(/\/$/, ''); }
function ghToken(): string {
  const t = process.env.GITHUB_TOKEN?.trim();
  if (!t) throw new Error('GITHUB_TOKEN not set');
  return t;
}

export function podcastMeta(): PodcastMeta {
  const site = siteUrl();
  return {
    title: process.env.PODCAST_TITLE?.trim() || 'AIdeazz — Building in Public On The Go',
    description: process.env.PODCAST_DESC?.trim() || 'Building in public, on the go — AI-augmented, agentic, from A to Z. Honest lessons on building a company with AI agents, marketing engines, and shipping in production. By Elena Revicheva.',
    author: process.env.PODCAST_AUTHOR?.trim() || 'Elena Revicheva',
    // The owner address (itunes:email) comes from PODCAST_EMAIL / MARKETING_INQUIRY_TO in .env (set on Oracle 29 Oct 2026);
    // no personal address lives in source. The derived fallback only exists so a fresh checkout still emits a valid feed.
    email: process.env.PODCAST_EMAIL?.trim() || process.env.MARKETING_INQUIRY_TO?.trim() || `podcast@${new URL(site).hostname.replace(/^podcast\./, '')}`,
    siteUrl: site,
    // 25 Dec 2026: a NEW filename, light RGB JPEG (<500 KB). Spotify/Apple cache artwork by URL, so the Oct 29 redesign
    // never reached Spotify while the feed kept pointing at cover.png (4.6 MB RGBA). Next redesign → next filename.
    // cover.png stays in the repo for old links; podcast-site-rebuild.cjs writes both from the same lockup.
    coverUrl: `${site}/cover-2026.jpg`,
    heroUrl: `${site}/hero.jpg`,            // 29 Oct 2026: Atuona still (Luma) behind the landing hero
    language: process.env.PODCAST_LANG?.trim() || 'en',
    category: process.env.PODCAST_CATEGORY?.trim() || 'Technology',
  };
}

function ghHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${ghToken()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'aideazz-podcast/1.0',
  };
}

async function ghGetFile(path: string): Promise<{ contentB64: string; sha: string } | null> {
  const r = await fetch(`${API}/repos/${repoFull()}/contents/${path}`, { headers: ghHeaders() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub get ${path} failed ${r.status}`);
  const j = (await r.json()) as { content?: string; sha?: string };
  return { contentB64: (j.content || '').replace(/\n/g, ''), sha: j.sha || '' };
}

async function ghPutFile(path: string, contentB64: string, message: string): Promise<void> {
  // June 11 2026: a transient GitHub 401 ("Bad credentials" with a token that was
  // valid minutes later) killed an episode publish. Auth/server blips must not
  // lose an episode — retry up to 3x with backoff before giving up.
  let lastErr: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const existing = await ghGetFile(path).catch(() => null);
    const body: Record<string, string> = { message, content: contentB64 };
    if (existing?.sha) body.sha = existing.sha;
    const r = await fetch(`${API}/repos/${repoFull()}/contents/${path}`, {
      method: 'PUT', headers: ghHeaders(), body: JSON.stringify(body),
    });
    if (r.ok) return;
    const txt = (await r.text()).slice(0, 200);
    lastErr = new Error(`GitHub put ${path} failed ${r.status}: ${txt}`);
    // 422 sha-conflict: refetch sha next loop. 401/403/5xx: transient — backoff.
    const retryable = r.status === 401 || r.status === 403 || r.status === 422 || r.status >= 500;
    if (!retryable || attempt === 3) throw lastErr;
    console.warn(`[podcast-publish] ${lastErr.message} — retry ${attempt + 1}/3`);
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
  if (lastErr) throw lastErr;
}

async function repoExists(): Promise<boolean> {
  const r = await fetch(`${API}/repos/${repoFull()}`, { headers: ghHeaders() });
  return r.ok;
}

/** The Atuona square the cover is built on (committed to the podcast repo as cover-source.jpg). */
export async function fetchCoverSource(meta: PodcastMeta): Promise<Buffer | null> {
  try {
    const r = await fetch(`${meta.siteUrl}/cover-source.jpg`);
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  } catch { return null; }
}

/**
 * Generate the 1500x1500 cover PNG.
 * 29 Oct 2026: when an Atuona still is available (`baseJpeg`, or `${site}/cover-source.jpg`) the cover is that
 * photograph under a dark veil with the AI Lab lockup — the AZ mark, AIDEAZZ·FM, the title line. Without one it
 * falls back to the older purple card with the "A" icon so a fresh repo still gets a cover.
 */
export async function generateCoverPng(meta: PodcastMeta, baseJpeg?: Buffer | null): Promise<Buffer> {
  const sharp = (await import('sharp')).default;
  const W = 1500;
  const base = baseJpeg ?? (await fetchCoverSource(meta));
  if (base) {
    const photo = await sharp(base).resize(W, W, { fit: 'cover', position: 'centre' }).modulate({ saturation: 0.85 }).png().toBuffer();
    // Text lives in the upper half — the still keeps its "generous empty sky" there and the tree stays visible below.
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">
      <defs>
        <linearGradient id="veil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#020617" stop-opacity=".66"/><stop offset=".42" stop-color="#020617" stop-opacity=".46"/>
          <stop offset=".72" stop-color="#020617" stop-opacity=".06"/><stop offset="1" stop-color="#020617" stop-opacity=".22"/>
        </linearGradient>
        <linearGradient id="ramp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c3aed"/><stop offset=".5" stop-color="#facc15"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
        <pattern id="dither" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#000"/><circle cx="4.5" cy="4.5" r="1" fill="#000"/></pattern>
      </defs>
      <rect width="${W}" height="${W}" fill="url(#dither)" opacity=".07"/>
      <rect width="${W}" height="${W}" fill="url(#veil)"/>
      <text x="150" y="470" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="104" letter-spacing="2" fill="#ffffff">AIDEAZZ<tspan fill="url(#ramp)">·FM</tspan></text>
      <line x1="150" y1="517" x2="214" y2="517" stroke="#edb867" stroke-width="3"/>
      <text x="236" y="528" font-family="Arial, Helvetica, sans-serif" font-weight="300" font-size="30" letter-spacing="12" fill="#ffffffdd">AIDEAZZ AI LAB · PODCAST</text>
      <text x="150" y="650" font-family="Georgia, 'Times New Roman', serif" font-size="78" fill="#ffffff">Building in public, <tspan font-style="italic" fill="#fde68a">on the go.</tspan></text>
    </svg>`;
    const layers: Array<{ input: Buffer; top: number; left: number }> = [{ input: Buffer.from(overlay), top: 0, left: 0 }];
    try {
      // The AZ mark (aideazz.xyz/media/az-mark.png) painted in the purple→gold ramp, top-left, as on aideazz.xyz/atlas:
      // the ramp is clipped by the mark's own alpha (dest-in), the same trick the fallback card uses for its icon.
      const mk = await fetch('https://aideazz.xyz/media/az-mark.png');
      if (mk.ok) {
        const markH = 206, markW = Math.round(markH * 176 / 202);
        const shape = await sharp(Buffer.from(await mk.arrayBuffer())).resize(markW, markH).ensureAlpha().png().toBuffer();
        const rampSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${markW}" height="${markH}"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset=".55" stop-color="#facc15"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs><rect width="${markW}" height="${markH}" fill="url(#r)"/></svg>`;
        const mark = await sharp(Buffer.from(rampSvg)).png().composite([{ input: shape, blend: 'dest-in' }]).png().toBuffer();
        layers.push({ input: mark, top: 150, left: 150 });
      }
    } catch { /* cover still carries the wordmark */ }
    return sharp(photo).composite(layers).png().toBuffer();
  }
  const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">
    <defs>
      <radialGradient id="bg" cx="50%" cy="33%" r="85%">
        <stop offset="0" stop-color="#1b1033"/><stop offset="55%" stop-color="#0d0820"/><stop offset="100%" stop-color="#06040f"/>
      </radialGradient>
      <radialGradient id="glow" cx="50%" cy="31%" r="44%">
        <stop offset="0" stop-color="#a855f755"/><stop offset="62%" stop-color="#facc1522"/><stop offset="100%" stop-color="#00000000"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${W}" fill="url(#bg)"/>
    <circle cx="750" cy="620" r="500" fill="url(#glow)"/>
    <text x="750" y="1170" font-family="Figtree, Arial, sans-serif" font-weight="800" font-size="178" text-anchor="middle" letter-spacing="-2"><tspan fill="#ffffff">AI</tspan><tspan fill="#c084fc">deazz</tspan></text>
  </svg>`;
  const bg = await sharp(Buffer.from(bgSvg)).png().toBuffer();
  // Composite the real AIdeazz "A" icon (faviconnew.png) as the central brand mark.
  try {
    const resp = await fetch(BRAND_ICON_URL);
    if (resp.ok) {
      const size = 560;
      const raw = Buffer.from(await resp.arrayBuffer());
      // Crop ~10% into the icon to remove its baked-in white card frame, then round the corners.
      const big = Math.round(size * 1.2);
      const off = Math.round((big - size) / 2);
      const r = Math.round(size * 0.2);
      const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="#fff"/></svg>`;
      const cropped = await sharp(raw).resize(big, big, { fit: 'cover' }).extract({ left: off, top: off, width: size, height: size }).png().toBuffer();
      const icon = await sharp(cropped).composite([{ input: Buffer.from(maskSvg), blend: 'dest-in' }]).png().toBuffer();
      return sharp(bg).composite([{ input: icon, top: 320, left: Math.round((W - size) / 2) }]).png().toBuffer();
    }
  } catch { /* fall back to text-only cover */ }
  return bg;
}

/** Regenerate + push just the cover art (used when the cover design changes). */
export async function reseedCover(): Promise<void> {
  const cover = await generateCoverPng(podcastMeta());
  await ghPutFile('cover.png', cover.toString('base64'), 'design: refresh cover art');
}

/** Create + seed the podcast repo if it does not exist. Returns true if it now exists. */
export async function ensurePodcastRepo(): Promise<boolean> {
  if (await repoExists()) return true;
  const name = repoFull().split('/')[1];
  const create = await fetch(`${API}/user/repos`, {
    method: 'POST', headers: ghHeaders(),
    body: JSON.stringify({ name, private: false, description: 'AIdeazz podcast — auto-published by the Voice Growth Engine', auto_init: true, homepage: siteUrl() }),
  });
  if (!create.ok && create.status !== 422 /* already exists */) {
    throw new Error(`create repo failed ${create.status}: ${(await create.text()).slice(0, 200)}`);
  }
  // small delay for auto_init commit to land
  await new Promise((r) => setTimeout(r, 2500));
  const meta = podcastMeta();
  const cover = await generateCoverPng(meta);
  await ghPutFile('cover.png', cover.toString('base64'), 'seed: cover art');
  await ghPutFile('episodes.json', Buffer.from('[]').toString('base64'), 'seed: empty manifest');
  await ghPutFile('feed.xml', Buffer.from(generateFeedXml(meta, [])).toString('base64'), 'seed: empty feed');
  await ghPutFile('index.html', Buffer.from(generateIndexHtml(meta, [])).toString('base64'), 'seed: landing page');
  await ghPutFile('robots.txt', Buffer.from(generateRobotsTxt(meta)).toString('base64'), 'seed: robots.txt');
  await ghPutFile('sitemap.xml', Buffer.from(generateSitemapXml(meta, [])).toString('base64'), 'seed: sitemap');
  await ghPutFile('llms.txt', Buffer.from(generateLlmsTxt(meta, [])).toString('base64'), 'seed: llms.txt (AEO)');
  return true;
}

async function readManifest(): Promise<PodcastEpisode[]> {
  const f = await ghGetFile('episodes.json');
  if (!f) return [];
  try { return JSON.parse(Buffer.from(f.contentB64, 'base64').toString('utf8')); } catch { return []; }
}

export function episodePageHtml(meta: PodcastMeta, e: PodcastEpisode): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const chapters = e.chapters?.length
    ? '<div class="chapters"><h3>Chapters</h3><ul>' + e.chapters.map((c) => `<li><span class="t">${esc(c.time)}</span> ${esc(c.title)}</li>`).join('') + '</ul></div>'
    : '';
  const hero = meta.heroUrl || meta.coverUrl;
  return `<!DOCTYPE html>
<html lang="${meta.language}"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(e.title)} — ${esc(meta.title)}</title>
<meta name="description" content="${esc(e.description).slice(0, 160)}"/>
<meta property="og:title" content="${esc(e.title)}"/>
<meta property="og:image" content="${meta.coverUrl}"/>
<meta name="theme-color" content="#020617"/>
${brandIconLinks(meta)}
<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="${BRAND_FONTS_HREF}" rel="stylesheet"/>
<style>
${brandCss()}
  body{line-height:1.7}
  .band{position:relative;isolation:isolate;overflow:hidden;min-height:300px;display:flex;align-items:flex-end}
  .band img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 45%;z-index:-2;filter:saturate(.8)}
  .band::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(var(--veil),.45),rgba(var(--veil),.2) 40%,var(--bg) 100%)}
  .topin{max-width:760px;margin:0 auto;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%}
  .top{position:absolute;top:0;left:0;right:0;z-index:5}
  .bandin{max-width:760px;margin:0 auto;padding:120px 22px 26px;width:100%}
  .wrap{max-width:760px;margin:0 auto;padding:10px 22px 80px}
  h1{font:400 clamp(34px,5vw,56px)/1.04 var(--serif);letter-spacing:-.02em;margin:10px 0 12px;text-shadow:0 1px 3px rgba(0,0,0,.6),0 2px 24px rgba(var(--veil),.75)}
  .meta{font:300 11px var(--lab);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-60);margin-bottom:8px}
  .player{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px;margin:18px 0 28px}
  audio{width:100%;display:block}
  .desc{color:var(--ink-80);font-size:16px;white-space:pre-wrap}
  .chapters{margin-top:34px;border-top:1px solid var(--line);padding-top:24px}
  .chapters h3{font:400 26px var(--serif);margin-bottom:14px}
  .chapters ul{list-style:none} .chapters li{padding:9px 0;border-bottom:1px solid var(--line);color:var(--ink-60)}
  .chapters .t{font:300 12px var(--lab);letter-spacing:.08em;color:var(--amber);margin-right:12px}
  .cta{display:inline-flex;align-items:center;gap:7px;margin-top:30px;font:600 14px var(--sans);color:var(--amber-hi);text-decoration:none}
  .cta:hover{gap:11px}
  .back{display:inline-block;margin-top:36px;font:300 11px var(--lab);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-45);text-decoration:none}
  .back:hover{color:var(--amber)}
</style></head>
<body>
<section class="band">
  <img src="${hero}" alt="" aria-hidden="true"/>
  <header class="top"><div class="topin">${brandLockup(meta)}<a class="btn ghost" href="${meta.siteUrl}/">All episodes</a></div></header>
  <div class="bandin">
    <span class="eyebrow">${e.source === 'ai' ? 'AI-narrated episode' : 'Episode'}</span>
    <h1>${esc(e.title)}</h1>
    <div class="meta">${new Date(e.pubDate).toDateString()} &middot; ${Math.round((e.durationSec || 0) / 60)} min &middot; ${esc(meta.author)}</div>
  </div>
</section>
<div class="wrap">
  <div class="player"><audio controls preload="none" src="${e.audioUrl}"></audio></div>
  <p class="desc">${esc(e.description)}</p>
  ${chapters}
  ${e.blogUrl ? `<a class="cta" href="${e.blogUrl}">Read the full write-up &rarr;</a>` : ''}
  <br/><a class="back" href="${meta.siteUrl}/">&larr; ${esc(meta.title)}</a>
</div>
</body></html>`;
}

export interface PublishEpisodeResult { episodeUrl: string; feedUrl: string; audioUrl: string }

/** Publish one episode: commit audio + manifest + feed + index + episode page. */
export async function publishEpisode(
  ep: Omit<PodcastEpisode, 'audioUrl' | 'pubDate'> & { pubDate?: string },
  audio: Buffer,
): Promise<PublishEpisodeResult> {
  await ensurePodcastRepo();
  const meta = podcastMeta();
  const audioUrl = `${meta.siteUrl}/audio/${ep.id}.mp3`;
  const episode: PodcastEpisode = { ...ep, audioUrl, pubDate: ep.pubDate || new Date().toUTCString() };

  // 1. audio
  await ghPutFile(`audio/${ep.id}.mp3`, audio.toString('base64'), `episode: ${ep.id} audio`);
  // 2. manifest
  const manifest = await readManifest();
  const next = [episode, ...manifest.filter((m) => m.id !== ep.id)];
  await ghPutFile('episodes.json', Buffer.from(JSON.stringify(next, null, 2)).toString('base64'), `episode: ${ep.id} manifest`);
  // 3. feed + index + episode page + SEO files (sitemap, llms.txt regenerate with the new episode)
  await ghPutFile('feed.xml', Buffer.from(generateFeedXml(meta, next)).toString('base64'), `episode: ${ep.id} feed`);
  await ghPutFile('index.html', Buffer.from(generateIndexHtml(meta, next)).toString('base64'), `episode: ${ep.id} index`);
  await ghPutFile(`episodes/${ep.id}.html`, Buffer.from(episodePageHtml(meta, episode)).toString('base64'), `episode: ${ep.id} page`);
  await ghPutFile('sitemap.xml', Buffer.from(generateSitemapXml(meta, next)).toString('base64'), `episode: ${ep.id} sitemap`);
  await ghPutFile('llms.txt', Buffer.from(generateLlmsTxt(meta, next)).toString('base64'), `episode: ${ep.id} llms.txt`);

  return { episodeUrl: `${meta.siteUrl}/episodes/${ep.id}.html`, feedUrl: `${meta.siteUrl}/feed.xml`, audioUrl };
}

/** Regenerate feed.xml + index.html (+ episode pages) from the current manifest and current
 * meta/PODCAST_SITE_URL. Use after changing the site URL so all links are consistent. */
export async function reseedSiteFiles(): Promise<{ feedUrl: string; episodes: number }> {
  await ensurePodcastRepo();
  const meta = podcastMeta();
  const manifest = await readManifest();
  await ghPutFile('feed.xml', Buffer.from(generateFeedXml(meta, manifest)).toString('base64'), 'reseed: feed');
  await ghPutFile('index.html', Buffer.from(generateIndexHtml(meta, manifest)).toString('base64'), 'reseed: index');
  await ghPutFile('robots.txt', Buffer.from(generateRobotsTxt(meta)).toString('base64'), 'reseed: robots.txt');
  await ghPutFile('sitemap.xml', Buffer.from(generateSitemapXml(meta, manifest)).toString('base64'), 'reseed: sitemap');
  await ghPutFile('llms.txt', Buffer.from(generateLlmsTxt(meta, manifest)).toString('base64'), 'reseed: llms.txt');
  for (const e of manifest) {
    await ghPutFile(`episodes/${e.id}.html`, Buffer.from(episodePageHtml(meta, e)).toString('base64'), `reseed: ${e.id} page`);
  }
  return { feedUrl: `${meta.siteUrl}/feed.xml`, episodes: manifest.length };
}
