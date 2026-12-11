// One Venice music take: quote, queue, poll, save mp3, append to the film ledger. Run on Oracle in ~/atuona-film9.
// node venice_music.mjs <id> <model> <seconds> <maxUsd> <promptFile>
// 11 Dec: for engines without a length or an instrumental switch (Lyria 3 Pro, Sonilo): seconds 0 = no length sent;
// MUSIC_NO_INSTRUMENTAL=1 = no force_instrumental (the brief itself says instrumental); MUSIC_EXT = file type (Sonilo gives m4a).
import fs from 'fs';
const [id, model, secs, maxUsd, promptFile] = process.argv.slice(2);
function readKey() {
  for (const f of ['.env', process.env.HOME + '/cto-aipa/.env']) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (line.startsWith('VENICE_API_KEY=')) return line.slice(15).trim().split('"').join('').split("'").join('');
    }
  }
  throw new Error('no VENICE_API_KEY');
}
const K = readKey();
const H = { Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' }, B = 'https://api.venice.ai/api/v1';
const prompt = fs.readFileSync(promptFile, 'utf8').trim();
const q = await (await fetch(`${B}/audio/quote`, { method: 'POST', headers: H, body: JSON.stringify(Number(secs) > 0 ? { model, duration_seconds: Number(secs) } : { model }) })).json();
const quote = q.quote ?? q.price ?? q.usd ?? q.total;
console.log('quote', JSON.stringify(q).slice(0, 200));
if (!(Number(quote) > 0) || Number(quote) > Number(maxUsd)) { console.log(`REFUSED: quote ${quote} vs cap ${maxUsd}`); process.exit(2); }
const r = await fetch(`${B}/audio/queue`, { method: 'POST', headers: H, body: JSON.stringify(Object.assign({ model, prompt }, Number(secs) > 0 ? { duration_seconds: Number(secs) } : {}, process.env.MUSIC_NO_INSTRUMENTAL ? {} : { force_instrumental: true },
  process.env.MUSIC_LYRICS_FILE ? { lyrics_prompt: fs.readFileSync(process.env.MUSIC_LYRICS_FILE, 'utf8').trim() } : {})) });   // 11 Dec: MiniMax needs lyrics_prompt for a voice
const j = await r.json();
console.log('queue', r.status, JSON.stringify(j).slice(0, 200));
if (!j.queue_id) process.exit(3);
const EXT = process.env.MUSIC_EXT || 'mp3';
const save = (buf) => fs.writeFileSync(`music/${id}.${EXT}`, buf);
for (let i = 0; i < 120; i++) {
  await new Promise(s => setTimeout(s, 10000));
  const g = await fetch(`${B}/audio/retrieve`, { method: 'POST', headers: H, body: JSON.stringify({ model, queue_id: j.queue_id }) });
  const ct = g.headers.get('content-type') || '';
  if (ct.includes('json')) {
    const s = await g.json();
    if (s.status === 'PROCESSING' || s.status === 'QUEUED') continue;
    const url = s.audio_url || s.url || (s.audio && s.audio.url);
    if (url) save(Buffer.from(await (await fetch(url)).arrayBuffer()));
    else if (typeof s.audio === 'string') save(Buffer.from(s.audio, 'base64'));
    else { console.log('retrieve', g.status, JSON.stringify(s).slice(0, 300)); process.exit(4); }
  } else save(Buffer.from(await g.arrayBuffer()));
  fs.appendFileSync('ledger.jsonl', JSON.stringify({ ts: new Date().toISOString(), kind: 'music', id, engine: `venice:${model}`, model, seconds: Number(secs), status: 'succeeded', usd: Number(quote), error: null }) + '\n');
  console.log(`OK music ${id} -> music/${id}.${EXT} ($${quote})`);
  process.exit(0);
}
console.log('timeout');
process.exit(5);
