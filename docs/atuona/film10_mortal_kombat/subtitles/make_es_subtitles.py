"""12 Dec 2026, MORTAL KOMBAT v17: Spanish subtitles for the Bogota showcase (its rule: Spanish subtitles for films not in Spanish).
Separate text files only: the film is READ for its sound, never written. Translated from her Russian, not from the English.
Times = the mixer's own plan (v15) + each line's recorded length + 0.8 s between lines; the offset of the published film is measured
by matching the voice recordings against the film's sound.
    python make_es_subtitles.py  -> MORTAL_KOMBAT_v17_es.srt, .vtt (lines at the top: the film types English at the bottom)"""
import json, subprocess, os, textwrap
import numpy as np
def match(x, v):          # where the recording v sits inside the sound x
    n = len(x) + len(v); c = np.fft.irfft(np.fft.rfft(x, n) * np.conj(np.fft.rfft(v, n)), n)
    return int(np.argmax(c[: len(x) - len(v) + 1]))
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; H = os.path.dirname(os.path.abspath(__file__))
F = f'{R}/render_film_v17/FINAL/MORTAL_KOMBAT_v17_TV_LAPTOP_1080p.mp4'
ES = {
'1a': ['Caminas bajo el aguacero en Panamá.', 'Está claro: quieres libertad.'],
'1b': ['Y tanto quieres que mamá te cargue en brazos,', 'perdidita, a tus cuarenta y un años.'],
'2': ['Quieres ahogar tu cumpleaños,', 'olvidarlo, desconectarlo.', 'Lluvia, lluvia... En Panamá, a nadar.', 'Whisky, café. Y vivirás.'],
'3a': ['El aguacero, un revés salido de la nada,', 'azota de lleno el pantano,', 'sin ninguna vergüenza.'],
'3b': ['Cuántas veces te pegaron así los canallas,', 'como si fueras suya; hasta los extraños se asustaban.'],
'4': ['Toda al revés, abierta de par en par,', 'avanzas, ya nadando, ya vadeando.', '¿Y no te cansa que nada te canse:', 'otra vez al puerto y otra vez a bordo?'],
'5': ['Vas marcando el paso, perdidita,', 'tan graciosa; el humor cura los nervios.', 'Está claro: la camiseta de marinero', 'ya no es de tu talla.'],
'6a': ['Alcanzaré el vuelo, es solo que', 'necesito recobrar un poco el aliento.'],
'6b': ['¿Cuánto más hay que esperar, cuánto, cuánto,', 'para hacer girar el trompo con todas las fuerzas?'],
'7a': ['Por tu sonrisa y una buena palabra, mamá,', 'cruzaré el paso donde otros hace mucho son ceniza y polvo.'],
'7b': ['Gastado en mis oídos, hasta los agujeros, ese “Karma” de Artik y Asti.', '“Pop de moda”: todo eso es mi ironía, una Historia Real de Mujer.'],
'8a': ['Rompo los esqueletos del armario,', 'los saco y los vuelvo a romper,', 'los rompo, los rompo.'],
'8b': ['Pero ya se me acaban las fuerzas', 'en este cabaret desquiciado.'],
'8c': ['Clavan sus huesos como picas en la Carne de una memoria rica,', 'para que mi inofensivo déjà vu no me sepa a miel.'],
'9a': ['Estoy ante una puerta cerrada, jugando con ella a callar.', 'Espero que la máquina, de mala gana, me escupa un boleto.'],
'9b': ['Y me importa un escupitajo tener que madrugar otra vez.', 'Estoy de pie y Estoicamente sigo la Etiqueta.'],
'10a': ['Al amanecer apago este receptor que sisea', 'pensamientos que me atraviesan las Entrañas como corriente.'],
'10b': ['Es como un viejo y buen amante, mi preferido,', 'que con una sola mirada torcida', 'quiebra el hueso bajo la piel.'],
'11a': ['Somos unos antagonismos tan graciosos,', 'fósiles a la carrera.'],
'11b': ['Nos miramos a los ojos: allí la crema se agrió hace mucho,', 'y toda esa porquería vuelve a andar, como un mazo, por el cerebro enfermo.'],
'12a': ['Dos no contradicciones:', 'hoy tu Lotus se ha quedado con todos los puentes del malecón.'],
'12b': ['Y no se trata de lo lejos que estás de ser perfecto, Muchacho.', 'Sino de dónde saliste tú, en contravía, tan borracho y tan devoto.'],
'13a': ['Esta es, nene, nuestra Última Reversa.', 'Giramos cada vez más despacio,', 'bajando suavemente al servicio de descuento.'],
'13b': ['Una cadena de pit stops... No nos son ajenos sus días grises.', 'Estamos tan mortalmente vivos, tú y yo, que es como si hubiéramos reventado hace mucho.'],
'14a': ['El silencio llega cuando uno está listo para irse.', 'Ya no hay voces, ni apnea alguna.'],
'14b': ['Te levantas, simplemente en silencio te levantas, para dejar lugar', 'a otros fanáticos amantes de Hiva Oa.'],
}
SCREEN = [  # typed on screen, read off the film's frames (s)
(11.6, 15.2, 'Paul Gauguin, 1892. Manao tupapau.\nEl espíritu de los muertos vela.', 'top'),
(293.2, 295.6, 'Paul Gauguin. Nevermore.\nTahití, febrero de 1897.', 'low'),
(295.7, 298.3, 'Poco antes había muerto el recién nacido\nde Gauguin y Pahura.', 'low'),
(298.4, 301.4, 'Ese mismo año su hija Aline\nmurió de neumonía, lejos, en Europa.', 'low'),
(301.5, 304.8, 'Él escribió: no es el cuervo de Edgar Poe,\nsino el pájaro del diablo, que vigila.', 'low'),
(304.9, 306.9, 'Más tarde tragó arsénico.\nNo lo mató.', 'low'),
(307.0, 309.7, 'Murió en 1903 en Atuona, en Hiva Oa,\ny yace en su cementerio, en la colina.', 'low'),
(309.8, 313.2, 'En 1978 enterraron cerca de él a Jacques Brel:\notro fanático amante de Hiva Oa.', 'low'),
(313.3, 318.0, 'Atuona.\nEl nombre de esta galería.', 'low'),
(321.5, 327.5, '[El poema completo en ruso,\nsu lengua original]', 'low'),
]
# the Gauguin story stays on screen until 320.4 s, so its eight captions share that time by length and stay readable
_st = [i for i, c in enumerate(SCREEN) if 293 < c[0] < 320]; _n = sum(len(SCREEN[i][2]) for i in _st); _t = 293.2
for _i in _st:
    _d = 27.2 * len(SCREEN[_i][2]) / _n; SCREEN[_i] = (_t, _t + _d, *SCREEN[_i][2:]); _t += _d
SR = 8000
def ld(p, ss=None, d=None):
    c = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss is not None else []) + (['-t', str(d)] if d else []) + ['-i', p, '-vn', '-af', 'highpass=f=250,lowpass=f=3000', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def length(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
plan = json.load(open(f'{R}/03_MUSIC/own_track/MORTAL_KOMBAT_v15_MIX_ONYX_clear.wav.plan.json', encoding='utf-8'))['voice']
cues, offs = [], []
for k, s, e, f in plan:
    v = ld(f); guess = s + 4.2 + (1.5 if s > 78 else 0); a0 = guess - 4
    x = ld(F, a0, len(v) / SR + 8); t = a0 + match(x, v) / SR
    offs.append(t - guess); t0 = t
    durs = [length(f'{R}/04_VOICE/vo_mk_v12b_lines/mk_{k}_L{i+1}.mp3') for i in range(len(ES[k]))]
    assert abs(sum(durs) + .8 * (len(durs) - 1) - (e - s)) < .25, (k, sum(durs), e - s)
    for d, tx in zip(durs, ES[k]):
        cues.append([t0, t0 + d + .7, '\n'.join(textwrap.wrap(tx, 44)), 'top']); t0 += d + .8
print('voice found in the film, distance from the plan (s):', np.round(offs, 2))
cues = sorted(cues + [list(c) for c in SCREEN]); bad = []
for i, c in enumerate(cues):
    if i + 1 < len(cues): c[1] = min(c[1], cues[i + 1][0] - .04)
    cps = len(c[2]) / (c[1] - c[0])
    if cps > 20 or c[2].count('\n') > 1 or max(map(len, c[2].split('\n'))) > 46: bad.append((round(c[0], 1), round(cps, 1), c[2]))
def ts(x, sep): ms = int(round(x * 1000)); return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d}{sep}{ms%1000:03d}'
open(f'{H}/MORTAL_KOMBAT_v17_es.srt', 'w', encoding='utf-8', newline='\n').write('\n'.join(f'{i+1}\n{ts(a, ",")} --> {ts(b, ",")}\n{t}\n' for i, (a, b, t, p) in enumerate(cues)))
open(f'{H}/MORTAL_KOMBAT_v17_es.vtt', 'w', encoding='utf-8', newline='\n').write('WEBVTT\n\n' + '\n'.join(f'{ts(a, ".")} --> {ts(b, ".")}{" line:6%" if p == "top" else ""}\n{t}\n' for a, b, t, p in cues))
print(len(cues), 'subtitles; first', cues[0][:2], 'last', cues[-1][:2]); print('too fast or too long:', *bad, sep='\n  ')

ru = {x['shot']: x['ru'] for x in json.load(open(f'{H}/../stanzas_v1.json', encoding='utf-8'))}
assert set(ru) == set(ES), set(ru) ^ set(ES)
row = lambda k: f'<section><p class=r lang=ru>{"<br>".join(ru[k])}</p><p class=e lang=es>{"<br>".join(ES[k])}</p></section>'
story = ''.join(f'<section><p class=e lang=es>{c[2].replace(chr(10), "<br>")}</p></section>' for c in SCREEN)
open(f'{H}/MORTAL_KOMBAT_es_for_reading.html', 'w', encoding='utf-8', newline='\n').write(
 '<!doctype html><html lang=es><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>MORTAL KOMBAT: subtítulos</title>'
 '<style>body{margin:0 auto;max-width:640px;padding:20px 16px;background:#fff;color:#161616;font:17px/1.5 Georgia,serif}h1{font-size:23px}h2{font-size:18px;margin-top:30px}'
 'section{border-top:1px solid #ddd;padding:12px 0}p{margin:0 0 8px}.r{color:#6a6a6a}.e{color:#111}</style>'
 '<h1>MORTAL KOMBAT: the Spanish subtitles</h1><p>Your Russian in grey, the Spanish below it. In the poem\'s own order; on screen they follow the film\'s order.</p>'
 + ''.join(row(k) for k in ru) + '<h2>Captions about Gauguin</h2>' + story)
