"""13 Dec 2026: the LITERARY Spanish of MORTAL KOMBAT, from her Russian. Same 72 time slots as the first version (measured against the
film's sound by make_es_subtitles.py), only the words change. The film is never read or written here.
    python make_es_literary.py -> MORTAL_KOMBAT_v17_es_literary.srt, .vtt and a page for reading with the Russian beside it"""
import ast, json, os, re, textwrap
H = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(f'{H}/{p}', encoding='utf-8').read()
old = next(ast.literal_eval(n.value) for n in ast.parse(rd('make_es_subtitles.py')).body if isinstance(n, ast.Assign) and n.targets[0].id == 'ES')
new = json.loads(rd('es_literary_v2.json')); ru = json.loads(rd('../stanzas_v1.json'))
assert {k: len(v) for k, v in old.items()} == {k: len(v) for k, v in new.items()}
flat = lambda s: ' '.join(s.split()); swap = {flat(a): b for k in old for a, b in zip(old[k], new[k])}
def sec(t): h, m, s = t.replace(',', '.').split(':'); return int(h) * 3600 + int(m) * 60 + float(s)
def wrap(t):                                   # two balanced lines, broken after punctuation when possible
    if len(t) <= 42: return t
    c = [m.start() for m in re.finditer(' ', t) if max(m.start(), len(t) - m.start() - 1) <= 46]
    assert c, t
    i = min(c, key=lambda i: abs(i - len(t) / 2) - (12 if t[i - 1] in ',.:;' else 0)); return t[:i] + '\n' + t[i + 1:]
used, srt, vtt, fast = set(), [], ['WEBVTT\n'], []
for b in rd('MORTAL_KOMBAT_v17_es.srt').strip().split('\n\n'):
    n, t, *x = b.split('\n'); a, z = t.split(' --> '); key = flat(' '.join(x)); poem = key in swap
    txt = wrap(swap[key]) if poem else '\n'.join(x); used.add(key) if poem else None
    cps = len(txt) / (sec(z) - sec(a)); fast += [(n, round(cps, 1), txt)] if cps > 17 else []
    srt.append(f'{n}\n{t}\n{txt}\n'); top = poem or n == '1'
    vtt.append(f'{t.replace(",", ".")}{" line:6%" if top else ""}\n{txt}\n')
assert used == set(swap), set(swap) - used
w = lambda p, s: open(f'{H}/{p}', 'w', encoding='utf-8', newline='\n').write(s)
w('MORTAL_KOMBAT_v17_es_literary.srt', '\n'.join(srt)); w('MORTAL_KOMBAT_v17_es_literary.vtt', '\n'.join(vtt))
w('MORTAL_KOMBAT_es_literary_for_reading.html', '<!doctype html><html lang=es><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>MORTAL KOMBAT en español</title>'
  '<style>body{margin:0 auto;max-width:640px;padding:20px 16px;background:#fff;color:#161616;font:18px/1.55 Georgia,serif}h1{font-size:24px}section{border-top:1px solid #ddd;padding:13px 0}p{margin:0 0 8px}.r{color:#6a6a6a;font-size:16px}</style>'
  '<h1>MORTAL KOMBAT</h1><p>Your Russian in grey, the new literary Spanish below it.</p>'
  + ''.join(f'<section><p class=r lang=ru>{"<br>".join(x["ru"])}</p><p lang=es>{"<br>".join(new[x["shot"]])}</p></section>' for x in ru))
print(len(srt), 'subtitles,', len(swap), 'poem lines replaced; faster than 17 letters a second:', *fast, sep='\n  ')
