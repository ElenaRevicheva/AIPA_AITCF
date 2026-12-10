// Read-only: ask Venice for the status of one queued video; save it if it is ready. No new job, no charge.
// node venice_video_retrieve.mjs <model> <queue_id> <outfile>
import fs from 'fs';
const [model, queue_id, out] = process.argv.slice(2);
let K = '';
for (const f of ['.env', process.env.HOME + '/cto-aipa/.env']) {
  if (K || !fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) if (line.startsWith('VENICE_API_KEY=')) K = line.slice(15).trim().split('"').join('');
}
const r = await fetch('https://api.venice.ai/api/v1/video/retrieve', { method: 'POST',
  headers: { Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, queue_id }) });
const ct = r.headers.get('content-type') || '';
if (ct.includes('json')) console.log(r.status, JSON.stringify(await r.json()).slice(0, 300));
else { fs.writeFileSync(out, Buffer.from(await r.arrayBuffer())); console.log(r.status, 'saved', out, ct); }
