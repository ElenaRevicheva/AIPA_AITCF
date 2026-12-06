// One-off OCR of Atuona "Paradise" frames via free Gemini vision.
// Reads frames/f_###.jpg, prints JSON [{frame, t, text}] (text = verbatim overlay, NONE if blank).
import fs from 'fs';
import path from 'path';

const KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODEL = 'gemini-2.5-flash';
const FRAMES = '/home/ubuntu/atuona-oneoff/frames';
const SEC_PER_FRAME = 6; // extracted at fps=1/6

const PROMPT =
  'Transcribe ONLY the overlaid caption/poem/narration text in this video frame, verbatim, ' +
  'preserving line breaks. If a word is obviously cut off at the left/right screen edge, ' +
  'reconstruct the full word from context. Do NOT describe the image. ' +
  'If there is no overlaid text, output exactly: NONE';

async function ocr(file) {
  const b64 = fs.readFileSync(file).toString('base64');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 500, thinkingConfig: { thinkingBudget: 0 } },
      }),
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!res.ok) return `ERR ${res.status}`;
  const d = await res.json();
  return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}

const files = fs.readdirSync(FRAMES).filter((f) => f.endsWith('.jpg')).sort();
const out = [];
for (const f of files) {
  const idx = parseInt(f.match(/(\d+)/)[1], 10);
  const t = (idx - 1) * SEC_PER_FRAME;
  let text = 'ERR';
  for (let attempt = 0; attempt < 2; attempt++) {
    text = await ocr(path.join(FRAMES, f));
    if (!text.startsWith('ERR')) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  out.push({ frame: f, t, text });
  process.stderr.write(`${f} (${t}s): ${text.replace(/\n/g, ' / ').slice(0, 70)}\n`);
}
fs.writeFileSync('/home/ubuntu/atuona-oneoff/ocr.json', JSON.stringify(out, null, 2));
console.log('WROTE /home/ubuntu/atuona-oneoff/ocr.json with', out.length, 'frames');
