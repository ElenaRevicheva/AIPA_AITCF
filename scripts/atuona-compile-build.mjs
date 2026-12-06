// One-off: compile the 16.06.2026 base clips into one Atuona film — poem text per clip
// (film-compiler style: bottom band, DejaVuSerif), ATUONA title cards, crossfades, scored
// with the new free Pixabay track "Calm Chillout". Output → films out dir (auto-published).
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const execFileP = promisify(execFile);

const CLIPS = '/home/ubuntu/atuona-compile/clips';
const W = '/home/ubuntu/atuona-compile/work';
const OUTDIR = '/home/ubuntu/cto-aipa/data/atuona/films/out';
const MUSIC = '/home/ubuntu/cto-aipa/data/atuona/films/music/calm-chillout-pixabay.mp3';
const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';
const XFADE_D = 0.8;

const TITLE = 'BETWEEN COMPILE AND RUN';
const SUBTITLE = 'an underground poetry film';

// Clip order → one poem stanza each (Atuona voice: moments, time, paradise, code, the body, the sea).
const SEQ = [
  ['atuona-base.mp4',  'Every moment\narrives already leaving —\na drop, then the place\nwhere the drop has been.'],
  ['atuona-base1.mp4', 'We do not keep time.\nTime accumulates in us\nlike paint on canvas,\nlayer over layer.'],
  ['atuona-base2.mp4', 'Between compile and run\nthere is a second.\nPure. Naked.\nNobody knows yet.'],
  ['atuona-base3.mp4', 'The hand remembers\nwhat the screen forgets —\nwarmth, weight,\nthe grain of the hour.'],
  ['atuona-base5.mp4', 'Somewhere a clock\nstill measures the old world\nin minutes\nnobody asked for.'],
  ['atuona-base6.mp4', 'Salt in the air.\nRed earth.\nThe first light\nis the first commit of the day.'],
  ['atuona-base7.mp4', 'I loved you the way\none loves an error message —\nrepeated until\nit became a mantra.'],
  ['atuona-base8.mp4', 'Gauguin’s shadow\nstill walks the black rock,\nlooking for the last\nclean canvas.'],
  ['_4yA81jD.mp4',     'The small machinery\nof staying:\nthe wrist, the watch,\ntick, tick, tick.'],
  ['7WX2HL3q.mp4',     'We are distributed now\nbetween servers, markets,\nmemory —\nthe soul, sharded.'],
  ['cCLYn_93.mp4',     'Too much body.\nToo little distance.\nWe keep polishing\nwhat was already enough.'],
  ['ebNTs-gY.mp4',     'A one-day flower.\nRed, not black.\nIt knows\nwhat it is for.'],
  ['n4SJCtgK.mp4',     'The city breathes in glass.\nEvery window\na frame someone\nforgot to close.'],
  ['oOwWKWa3.mp4',     'Debug yourself\nuntil you compile.\nForgive the syntax\nof being human.'],
  ['vMdBxEcn.mp4',     'And if paradise exists,\nwe will not find it.\nWe will\ncommit it.'],
  ['TfEHtOnu.mp4',     'Drops of moments.\nDrops, then the dark.\nDrops,\nthen the next light.'],
];

function stripMd(s) { return (s || '').replace(/\r/g, '').replace(/[*_`]+/g, ''); }
function wrap(s, maxCols, maxLines) {
  const out = [];
  for (const raw of stripMd(s).split('\n')) {
    const words = raw.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let cur = '';
    for (const w of words) {
      if (cur && (cur.length + 1 + w.length) > maxCols) { out.push(cur); cur = w; }
      else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) out.push(cur);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  while (out.length && out[0] === '') out.shift();
  return out.slice(0, maxLines).join('\n');
}
async function dur(f) {
  try { const { stdout } = await execFileP('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1', f]); const d = parseFloat(stdout.trim()); return d > 0 ? d : 6; } catch { return 6; }
}

async function makeCard(title, sub, outFile, d) {
  const tFile = outFile + '_t.txt'; fs.writeFileSync(tFile, wrap(title, 24, 3));
  let draw = `drawtext=fontfile=${FONT_BOLD}:textfile=${tFile}:expansion=none:fontcolor=white:fontsize=56:line_spacing=12:x=(w-text_w)/2:y=(h-text_h)/2-28`;
  if (sub) { const sFile = outFile + '_s.txt'; fs.writeFileSync(sFile, wrap(sub, 48, 2)); draw += `,drawtext=fontfile=${FONT}:textfile=${sFile}:expansion=none:fontcolor=0xBBBBBB:fontsize=26:line_spacing=8:x=(w-text_w)/2:y=(h/2)+40`; }
  const vf = `${draw},fade=t=in:st=0:d=0.8,fade=t=out:st=${(d-0.8).toFixed(2)}:d=0.8,format=yuv420p`;
  await execFileP('ffmpeg', ['-y','-f','lavfi','-i',`color=c=black:s=1280x720:r=30:d=${d.toFixed(2)}`,'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=44100','-filter_complex',`[0:v]${vf}[v]`,'-map','[v]','-map','1:a','-t',d.toFixed(2),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2',outFile], { maxBuffer: 1<<26, timeout: 60000 });
  return outFile;
}

async function main() {
  fs.mkdirSync(W, { recursive: true }); fs.mkdirSync(OUTDIR, { recursive: true });
  const seq = [];

  // intro card
  seq.push(await makeCard(TITLE, SUBTITLE, path.join(W, 'card_intro.mp4'), 4.0));

  // per-clip: normalize 720p/30, drop original audio (silent), overlay stanza bottom band
  for (let i = 0; i < SEQ.length; i++) {
    const [name, poem] = SEQ[i];
    const src = path.join(CLIPS, name);
    if (!fs.existsSync(src)) { process.stderr.write(`MISSING ${name}\n`); continue; }
    const cd = await dur(src);
    const txt = path.join(W, `p_${i}.txt`); fs.writeFileSync(txt, wrap(poem, 50, 7));
    // Fade text IN over 0.7s and OUT over the last 0.8s so it's gone before the crossfade
    // (otherwise the outgoing and incoming stanzas overlap into mush during the dissolve).
    const foStart = (cd - 0.8).toFixed(2);
    const alpha = `if(lt(t,0.7),t/0.7,if(gt(t,${foStart}),max(0,(${cd.toFixed(2)}-t)/0.8),1))`;
    const draw = `,drawtext=fontfile=${FONT}:textfile=${txt}:expansion=none:fontcolor=white:fontsize=22:line_spacing=6:box=1:boxcolor=black@0.5:boxborderw=14:x=(w-text_w)/2:y=h-text_h-30:alpha='${alpha}'`;
    const vf = `scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,fps=30,format=yuv420p${draw}`;
    const clip = path.join(W, `clip_${String(i).padStart(2,'0')}.mp4`);
    await execFileP('ffmpeg', ['-y','-i',src,'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=44100','-filter_complex',`[0:v]${vf}[v]`,'-map','[v]','-map','1:a','-t',cd.toFixed(2),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2',clip], { maxBuffer: 1<<26, timeout: 150000 });
    seq.push(clip); process.stderr.write(`clip ${i+1}/${SEQ.length} ${name} ✓\n`);
  }

  // outro card
  seq.push(await makeCard('ATUONA', 'poems · Elena Revicheva', path.join(W, 'card_outro.mp4'), 3.8));

  // crossfade chain (video xfade + audio acrossfade on the silent beds)
  const durs = []; for (const c of seq) durs.push(await dur(c));
  const inputs = seq.flatMap(c => ['-i', c]);
  let fc = ''; let vlab = '0:v'; let alab = '0:a'; let merged = durs[0];
  for (let k = 1; k < seq.length; k++) {
    const ofs = Math.max(0, merged - XFADE_D).toFixed(3);
    fc += `[${vlab}][${k}:v]xfade=transition=fade:duration=${XFADE_D}:offset=${ofs}[vc${k}];`;
    fc += `[${alab}][${k}:a]acrossfade=d=${XFADE_D}[ac${k}];`;
    vlab = `vc${k}`; alab = `ac${k}`; merged += durs[k] - XFADE_D;
  }
  const body = path.join(W, 'body.mp4');
  await execFileP('ffmpeg', ['-y', ...inputs, '-filter_complex', fc.replace(/;$/,''), '-map',`[${vlab}]`,'-map',`[${alab}]`,'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2', body], { maxBuffer: 1<<27, timeout: 300000 });

  // score with the new Pixabay track (music is the only audio), normalized to web loudness
  const filmLen = await dur(body);
  const stamp = new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
  const final = path.join(OUTDIR, `between-compile-and-run-${stamp}.mp4`);
  await execFileP('ffmpeg', ['-y','-i',body,'-stream_loop','-1','-i',MUSIC,'-filter_complex',`[1:a]afade=t=in:st=0:d=2,afade=t=out:st=${(filmLen-3).toFixed(2)}:d=3,loudnorm=I=-16:TP=-1.5:LRA=11[a]`,'-map','0:v','-map','[a]','-t',filmLen.toFixed(2),'-c:v','copy','-c:a','aac','-ar','44100','-b:a','192k', final], { maxBuffer: 1<<27, timeout: 200000 });
  const mb = fs.statSync(final).size/1e6;
  console.log(`DONE ${final} (${mb.toFixed(1)}MB, ${filmLen.toFixed(0)}s, ${SEQ.length} clips)`);
}
main().catch(e => { console.error('BUILD FAIL:', e.stderr ? String(e.stderr).slice(-400) : e.message); process.exit(1); });
