// One-off: score Atuona "Paradise.js" with the film music + a key-line voiceover (onyx),
// each line placed where it appears on screen. Replaces the source audio with the score.
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const execFileP = promisify(execFile);

const DIR = '/home/ubuntu/atuona-oneoff';
const SRC = path.join(DIR, 'paradise_src.mp4');
const MUSIC = '/home/ubuntu/cto-aipa/data/atuona/films/music/melancholic-ambient-background.mp3';
const OUTDIR = '/home/ubuntu/cto-aipa/data/atuona/films/out';
const VODIR = path.join(DIR, 'vo');
function readEnvKey(name) {
  try {
    const line = fs.readFileSync('/home/ubuntu/cto-aipa/.env', 'utf8').split('\n').find((l) => l.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, '') : '';
  } catch { return ''; }
}
const KEY = (process.env.OPENAI_API_KEY || readEnvKey('OPENAI_API_KEY')).trim();
const VIDEO_LEN = 222;

// Key lines, placed at the second they appear on screen.
const LINES = [
  { t: 7,   text: 'Something will happen, spill like ocean over granite’s endless shore.' },
  { t: 20,  text: 'Every glance quietly hides as eternity, in the labyrinths of your pupils.' },
  { t: 44,  text: 'Vibe composing isn’t a metaphor. When the soul is distributed — between servers, markets, and memory.' },
  { t: 60,  text: 'Sun rises over the bay. Red earth. Salt in the air. First commit of the day.' },
  { t: 90,  text: 'In Atuona, time doesn’t flow. It accumulates, like paint on canvas, layer by layer.' },
  { t: 126, text: 'Mom loved hibiscus, Kira suddenly remembers. Red, not black. She said it was a one-day flower.' },
  { t: 144, text: 'I’ve become my own paralysis incarnate. These chunks of air freeze inside me, stick to my insides like plasticine.' },
  { t: 168, text: 'Dans l’Atuona qui se meurt. My voice shakes.' },
  { t: 192, text: 'Gauguin’s shadow still searched for the last clean canvas.' },
  { t: 210, text: 'Debug yourself until you compile. Commit your changes. Paradise dot js.' },
];

async function tts(text, out) {
  // node's native fetch hangs on this host; curl is reliable. Body via temp file = no shell escaping.
  const bodyFile = `${out}.json`;
  fs.writeFileSync(bodyFile, JSON.stringify({ model: 'tts-1', voice: 'onyx', input: text, response_format: 'mp3' }));
  let lastErr = 'unknown';
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      // --fail-with-body → non-zero on HTTP error; -S surfaces errors. NEVER include e.message (has key).
      await execFileP('curl', [
        '-sS', '--fail-with-body', '-m', '60', '-o', out,
        'https://api.openai.com/v1/audio/speech',
        '-H', `Authorization: Bearer ${KEY}`,
        '-H', 'Content-Type: application/json',
        '-d', `@${bodyFile}`,
      ], { timeout: 70000 });
      const sz = fs.existsSync(out) ? fs.statSync(out).size : 0;
      if (sz >= 1000) { try { fs.unlinkSync(bodyFile); } catch {} return; }
      lastErr = `small file ${sz}B`;
    } catch (e) {
      lastErr = `curl exit ${e && e.code != null ? e.code : '?'}`; // sanitized — no key
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  try { fs.unlinkSync(bodyFile); } catch {}
  throw new Error(`TTS failed after retries: ${lastErr}`);
}

async function main() {
  fs.mkdirSync(VODIR, { recursive: true });
  fs.mkdirSync(OUTDIR, { recursive: true });

  // 1) Generate VO clips
  const vo = [];
  for (let i = 0; i < LINES.length; i++) {
    const out = path.join(VODIR, `vo_${String(i).padStart(2, '0')}.mp3`);
    if (fs.existsSync(out) && fs.statSync(out).size > 1000) {
      vo.push({ ...LINES[i], file: out });
      process.stderr.write(`tts ${i + 1}/${LINES.length} @${LINES[i].t}s (cached)\n`);
      continue;
    }
    await tts(LINES[i].text, out);
    vo.push({ ...LINES[i], file: out });
    process.stderr.write(`tts ${i + 1}/${LINES.length} @${LINES[i].t}s ok\n`);
    await new Promise((r) => setTimeout(r, 700)); // ease rate limits
  }

  // 2) Build ffmpeg filter: looped+ducked music + each VO delayed to its timestamp, summed, limited.
  const inputs = ['-i', SRC, '-stream_loop', '-1', '-i', MUSIC];
  vo.forEach((v) => inputs.push('-i', v.file));
  // Music bed (present in gaps), each VO delayed to its timestamp and summed into one voice bus,
  // then the music is side-chain ducked under the voice so lines stay clear. Final loudnorm to web level.
  let fc = `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.6[music];`;
  const vlabs = [];
  vo.forEach((v, k) => {
    const idx = k + 2; // inputs after src(0) + music(1)
    const lab = `v${k}`;
    fc += `[${idx}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${v.t * 1000}:all=1[${lab}];`;
    vlabs.push(`[${lab}]`);
  });
  fc += `${vlabs.join('')}amix=inputs=${vlabs.length}:normalize=0:dropout_transition=0,volume=1.5,asplit=2[vsc][vmix];`;
  fc += `[music][vsc]sidechaincompress=threshold=0.03:ratio=6:attack=5:release=350[ducked];`;
  fc += `[ducked][vmix]amix=inputs=2:normalize=0:dropout_transition=0[premix];`;
  fc += `[premix]loudnorm=I=-17:TP=-1.5:LRA=11[a]`;

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const final = path.join(OUTDIR, `paradise-js-by-kira-velerevich-${stamp}.mp4`);
  const args = [
    '-y', ...inputs,
    '-filter_complex', fc,
    '-map', '0:v', '-map', '[a]',
    '-t', String(VIDEO_LEN),
    '-c:v', 'copy', '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '192k',
    final,
  ];
  process.stderr.write('running ffmpeg mix...\n');
  await execFileP('ffmpeg', args, { maxBuffer: 1 << 27, timeout: 300000 });
  const mb = fs.statSync(final).size / 1e6;
  console.log(`DONE ${final} (${mb.toFixed(1)}MB)`);
}
main().catch((e) => { console.error('BUILD FAIL:', e.message); process.exit(1); });
