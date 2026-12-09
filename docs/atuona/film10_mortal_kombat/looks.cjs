// 8 Dec 2026, film #10 MORTAL KOMBAT: gives each filmed take its free finishing look on the LAPTOP, with the bot's own
// filter (dist/atuona-dcut-finish.js -> dcutFinishFilter, the /dcut looks: BROKEN LIGHT, SURREAL, FEVER COLOUR). Nothing new:
// the same graph, encoded at film quality (crf 14) instead of Telegram size. Run from the repo root:
//   node docs/atuona/film10_mortal_kombat/looks.cjs <cut.json> <raw clips dir> <out clips dir> [shot,shot]
// A finished file is never overwritten (delete it by hand to redo a shot).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { dcutFinishFilter } = require(path.resolve('dist/atuona-dcut-finish.js'));
const [cutFile, rawDir, outDir, only] = process.argv.slice(2);
const NAME = { BL: 'BROKEN LIGHT', S: 'SURREAL', F: 'FEVER COLOUR' };
const cut = JSON.parse(fs.readFileSync(cutFile, 'utf8'));
const pick = only ? only.split(',') : null;
for (const it of cut.items) {
  if (pick && !pick.includes(it.sid)) continue;
  const src = path.join(rawDir, it.file || `${it.take}__venice-${it.engine || 'kling-o3-pro'}.mp4`), out = path.join(outDir, `${it.sid}.mp4`);   // it.file: a take filmed on Replicate (9 Dec, vmk11a23__kling.mp4)
  if (!fs.existsSync(src)) { console.log('MISSING', it.sid, src); continue; }
  if (fs.existsSync(out) && fs.statSync(out).size > 1e5) { console.log('kept', it.sid); continue; }
  const p = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'csv=p=0', src]).toString().trim().split(/\s+/);
  const [w, h] = p[0].split(',').map(Number), d = parseFloat(p[1]);
  const look = NAME[it.look];   // it.pre (qc_notes.json): a crop from the clip check, applied before the look
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-filter_complex', dcutFinishFilter(look, w, h, d).replace('[0:v]', it.pre ? `[0:v]${it.pre},` : '[0:v]'), '-map', '[v]', '-an',
    '-t', d.toFixed(3), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
  console.log('OK', it.sid, look, `${w}x${h}`, d.toFixed(2) + 's');
}
