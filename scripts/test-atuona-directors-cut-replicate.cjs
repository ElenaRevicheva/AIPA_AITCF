#!/usr/bin/env node
/**
 * Live proof for the Director's Cut Replicate route (6 Dec 2026).
 * Runs ONE real `luma/modify-video` on Replicate (costs Replicate credit) through the exact
 * function the bot uses, then saves the result next to the shots under a prefixed name
 * (dc-<page>-replicate-<stamp>.mp4) so nothing existing is overwritten.
 *
 * Never calls saveState(): the live bot owns atuona-state.json.
 *
 *   cd ~/cto-aipa && node scripts/test-atuona-directors-cut-replicate.cjs <baseVideoUrl> <page> "<prompt>"
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const [baseVideoUrl, page = 'test', prompt] = process.argv.slice(2);
if (!baseVideoUrl || !prompt) {
  console.error('usage: <baseVideoUrl> <page> "<prompt>"');
  process.exit(2);
}

(async () => {
  const { modifyVideoViaReplicate } = require(path.join(__dirname, '..', 'dist', 'atuona-creative-ai.js'));
  const t0 = Date.now();
  const r = await modifyVideoViaReplicate(baseVideoUrl, prompt);
  const secs = Math.round((Date.now() - t0) / 1000);
  if (!r.success) {
    console.log(`RESULT fail after ${secs}s: ${r.error}`);
    process.exit(1);
  }
  console.log(`RESULT ok after ${secs}s: ${r.videoUrl}`);
  const resp = await fetch(r.videoUrl);
  const buf = Buffer.from(await resp.arrayBuffer());
  const out = path.join(__dirname, '..', 'data', 'atuona', 'films', 'shots',
    `dc-${page}-replicate-${new Date().toISOString().replace(/[:.]/g, '-')}.mp4`);
  fs.writeFileSync(out, buf, { flag: 'wx' });
  console.log(`SAVED ${out} ${(buf.length / 1e6).toFixed(2)}MB`);
  process.exit(0);
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
