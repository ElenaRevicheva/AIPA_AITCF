// 10 Dec 2026, MORTAL KOMBAT: one typed stanza (.ass) for a clip, made by the film compiler's OWN code, not a copy.
// Her words: "compile the new version ... again with the stanzas. Stanzas should be from my real content, properly translated
// into English." The finished pieces (1a-4, 11a) carry the compiler's terminal typing (termAss); the clips added since (the club,
// the hotel room, the jet, 14b) get the same: this reads termAss, wrap, balanced, assTime and the TD design straight out of
// scripts/atuona-film9.mjs (one source) and the design block from the AREAREA master cut_v17 (one source), then writes one file.
//   node docs/atuona/film10_mortal_kombat/type_stanza.mjs <stanza id> <clip seconds> <out.ass>
import fs from 'fs';
import path from 'path';
const [, , sid, dsec, out] = process.argv;
const src = fs.readFileSync('scripts/atuona-film9.mjs', 'utf8');
const fn = name => {   // a top-level `function name(...) {...}` by brace matching
  const i = src.indexOf(`\nfunction ${name}(`); if (i < 0) throw new Error('not found: ' + name);
  let j = src.indexOf('{', i), depth = 0;
  for (let k = j; k < src.length; k++) { if (src[k] === '{') depth++; else if (src[k] === '}' && --depth === 0) return src.slice(i, k + 1); }
  throw new Error('unbalanced: ' + name);
};
const a = src.indexOf('const FLOW_SIZE'), b = src.indexOf('\nfunction flowAss(');
const tdBlock = src.slice(a, b).replace(/^function assTime[^\n]*\n/m, '');   // FLOW_SIZE, flowLines, TD (assTime comes from fn())
const v17 = JSON.parse(fs.readFileSync('docs/atuona/film9_stanza_work/cut_v17_2026-10-12.json', 'utf8'));
const stanzas = JSON.parse(fs.readFileSync('docs/atuona/film10_mortal_kombat/stanzas_v1.json', 'utf8'));
// 11 Dec: `text:<words>` types those words instead of a stanza (the Gauguin opening's credit); FILE_NAME sets the file in the
// typed command (default 101 = .\fragments\101.txt); SHIFT moves every line later by that many seconds.
const st = sid === 'stream' ? { en: '' } : sid.startsWith('text:') ? { en: sid.slice(5).split('|').join('\n') } : stanzas.find(s => (s.id || s.shot) === sid);
if (!st) throw new Error('no stanza ' + sid);
const en = Array.isArray(st.en) ? st.en.join('\n') : st.en;
if (fs.existsSync(out)) throw new Error(out + ' exists, nothing written');
const body = `const VW = 1920, VH = 1080; const CUT = { text_design: v17.text_design };\n${fn('wrap')}\n${fn('balanced')}\n${fn('assTime')}\n${tdBlock}\n${fn('termAss')}\n${fn('termStreamAss')}\nreturn [termAss, termStreamAss];`;
const [termAss, termStreamAss] = new Function('fs', 'v17', body)(fs, v17);
// 11 Dec: STREAM_JSON = {poem, lines, voiced: [a, b], lead, vd}: the AREAREA ending's streaming terminal (termStreamAss, the
// whole text printing and scrolling, the voiced lines typed by hand) instead of one typed stanza (the Nevermore ending).
const STREAM = process.env.STREAM_JSON ? JSON.parse(fs.readFileSync(process.env.STREAM_JSON, 'utf8')) : null;
fs.mkdirSync(path.dirname(out), { recursive: true });
if (STREAM) termStreamAss({ poem: STREAM.poem, term_stream: { lines: STREAM.lines, voiced: STREAM.voiced } }, Number(dsec), STREAM.lead, STREAM.vd, out);
else termAss(en, process.env.FILE_NAME || '101', Number(dsec), 0, 0, out);
const SHIFT = Number(process.env.SHIFT || 0);
if (SHIFT) {   // every Dialogue start and end moved later by SHIFT seconds
  const tt = x => { const [h, m, sc] = x.split(':'); const v = Math.round((+h * 3600 + +m * 60 + +sc + SHIFT) * 100);
    return `${Math.floor(v / 360000)}:${String(Math.floor(v / 6000) % 60).padStart(2, '0')}:${String(Math.floor(v / 100) % 60).padStart(2, '0')}.${String(v % 100).padStart(2, '0')}`; };
  fs.writeFileSync(out, fs.readFileSync(out, 'utf8').replace(/^(Dialogue: \d+,)([^,]+),([^,]+),/gm, (_, p, a, b) => `${p}${tt(a)},${tt(b)},`));
}
console.log('OK', sid, out);
