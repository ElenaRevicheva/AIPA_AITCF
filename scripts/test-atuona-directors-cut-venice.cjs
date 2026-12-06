#!/usr/bin/env node
/**
 * Proof for the Atuona Director's Cut on Venice (6 Dec 2026): the same function /dcut uses.
 *
 *   --quote-only  FREE: asks Venice to price each editor for this clip (no money moves).
 *   (no flag)     PAID: one real Director's Cut, saved as dcut-<page>-<time>.mp4 next to the shots.
 *
 * Never calls saveState(): the live bot owns atuona-state.json.
 *
 *   cd ~/cto-aipa && node scripts/test-atuona-directors-cut-venice.cjs <baseVideoUrl> <page> "<prompt>" [--quote-only]
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const args = process.argv.slice(2);
const quoteOnly = args.includes('--quote-only');
const [baseVideoUrl, page = 'test', prompt] = args.filter(a => a !== '--quote-only');
if (!baseVideoUrl || !prompt) {
  console.error('usage: <baseVideoUrl> <page> "<prompt>" [--quote-only]');
  process.exit(2);
}

(async () => {
  const key = (process.env.VENICE_API_KEY || '').trim();
  const base = (process.env.VENICE_API_BASE || 'https://api.venice.ai/api/v1').replace(/\/$/, '');
  if (quoteOnly) {
    // Same payload as the paid queue: the clip's measured seconds as text ("10.03"); "Auto" and a bare number are refused by the queue.
    const { execFileSync } = require('child_process');
    const duration = Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', baseVideoUrl]).toString().trim()) * 100) / 100;
    console.log(`DURATION ${duration}s`);
    if (!(duration > 0)) { console.log('could not measure the clip'); process.exit(1); }
    for (const [model, resolution] of [
      [process.env.DCUT_VENICE_MODEL || 'wan-2-7-video-to-video', '1080p'],
      [process.env.DCUT_VENICE_BACKUP_MODEL || 'kling-v4-video-to-video', '1080p'],
    ]) {
      const r = await fetch(`${base}/video/quote`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, video_url: baseVideoUrl, duration: String(duration), resolution }), // seconds as text, same as the queue
      });
      console.log(`QUOTE ${model} ${resolution}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
    process.exit(0);
  }
  const { directorsCutViaVenice } = require(path.join(__dirname, '..', 'dist', 'atuona-creative-ai.js'));
  const t0 = Date.now();
  const r = await directorsCutViaVenice(baseVideoUrl, prompt, page, async (m) => console.log('STATUS', m));
  const secs = Math.round((Date.now() - t0) / 1000);
  console.log(r.success ? `RESULT ok after ${secs}s: ${r.editor} ${r.usd ?? ''} ${r.videoUrl}` : `RESULT fail after ${secs}s: ${r.error}`);
  process.exit(r.success ? 0 : 1);
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
