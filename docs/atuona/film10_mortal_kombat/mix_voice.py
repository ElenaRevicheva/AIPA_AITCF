"""11 Dec 2026, MORTAL KOMBAT: the narrator over our own track, under the film (plan 10.144). Her word: "cover the track with onyx
tech co founder voice reading stanzas". Each stanza is read when its piece of film starts (when its words begin to type), never
over the one before: if the voice before is still speaking, it waits 0.6 s after it. The music ducks under the voice (side-chain,
the club-radio way), and the whole mix is brought to -14 LUFS in two linear passes, so the quiet Gauguin scenes stay quiet.
    python mix_voice.py <version, e.g. v8> <track.wav> <vo dir> <out.wav>"""
import sys, os, re, json, subprocess
V, TRACK, VO, OUT = sys.argv[1:5]
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
OPEN, X = 11.5, 0.6                                       # the Gauguin opening, then the flow cut's 0.6 s dissolves
dur = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
parts = [l.split("'")[1] for l in open(f'{R}/render_rough_cut_{V}/work/list.txt', encoding='utf-8') if l.strip()]
t, prev_g, starts = OPEN, True, []
for p in parts:                                           # each piece on the film's clock
    g = 'glitch' in os.path.basename(p)
    if not prev_g and not g: t -= X
    starts.append((os.path.basename(p), t)); t += dur(p); prev_g = g
FILM = t
def at(key, nth=0):
    hits = [s for b, s in starts if key in b] or [s for b, s in starts if key.replace('t_', 'p_', 1) in b]   # v13+: clean pieces are p_
    return hits[nth]
# stanza -> the piece whose words it is (the typed text on screen)
CUE = [('11a', at('lotus1')), ('1a', at('shot1a')), ('2', at('shot2_')), ('3a', at('shot3a_pipevideo', 1)), ('3b', at('shot3b')),
       ('4', at('shot4_')), ('8b', at('t_8b_dance')), ('8c', at('t_8c')), ('8a', at('t_8a_katana')), ('10b', at('t_8a_the_four')),
       ('13b', at('t_14b.mp4')), ('14a', at('t_14b_ribbon')), ('14b', at('t_jet'))]
GAP = 0.6
MODE = sys.argv[5] if len(sys.argv) > 5 else ''
if MODE in ('paced', 'clear'):   # v11 (11 Dec, her word: "pronouncing the poem gradually, not rushing so that
    # pausas are present"): the stanzas from pace_voice.py (each line apart, 0.8 s of silence between lines), 1.3 s between
    # stanzas; the Lotus prologue reads tighter and 1a starts on the last stone shot, so the middle has room; the last stanza
    # ("... other fanatical lovers of Hiva Oa") ends over the first seconds of Nevermore, before its story is typed.
    GAP = 1.3
    CUE = [('11a', at('lotus1')), ('11b', at('shot11a_piece2')), ('12a', at('piece3b_crosscut__0')), ('12b', at('piece3b_crosscut__3')),
           ('13a', at('piece4l__2')), ('1a', at('piece4l__6')), ('1b', at('shot1a')), ('2', at('shot2_')), ('5', at('still_glitch_mk2')),
           ('3a', at('shot3a_pipevideo', 1)), ('3b', at('shot3b')), ('4', at('shot4_')), ('8b', at('t_8b_dance')), ('8c', at('t_8c')),
           ('6a', at('arearea_dance')), ('6b', at('arearea_dance')), ('7a', at('moon_dance')), ('7b', at('8a_heel')),
           ('9a', at('8a_powder')), ('8a', at('t_8a_katana')), ('10b', at('t_8a_the_four')), ('10a', at('t_8a_the_four')),
           ('13b', at('t_14b.mp4')), ('14a', at('t_14b_ribbon')), ('9b', at('broken_light')), ('14b', at('t_jet'))]
if len(sys.argv) > 5 and sys.argv[5] == 'whole':   # v10 (11 Dec, her word: "We need to add more stanzas to cover with voice ...
    # Phrase with Fossils are in several shots already. It is plenty time to pronounce more stanzas. The poem is big"):
    # all 26 stanzas; the 13 new ones fill the silences, by what is on screen (the Lotus prologue reads 11b-13a, the striped
    # shirt still reads 5, the dances read 6a-7a, the heel 7b, the powder 9a, the receiver 10a, the broken light 9b). Time order.
    CUE = [('11a', at('lotus1')), ('11b', at('shot11a_piece2')), ('12a', at('piece3b_crosscut__1')), ('12b', at('piece4l__0')),
           ('13a', at('piece4l__4')), ('1a', at('shot1a')), ('1b', at('shot1a')), ('2', at('shot2_')), ('5', at('still_glitch_mk2')),
           ('3a', at('shot3a_pipevideo', 1)), ('3b', at('shot3b')), ('4', at('shot4_')), ('8b', at('t_8b_dance')), ('8c', at('t_8c')),
           ('6a', at('arearea_dance')), ('6b', at('arearea_dance')), ('7a', at('moon_dance')), ('7b', at('8a_heel')),
           ('9a', at('8a_powder')), ('8a', at('t_8a_katana')), ('10b', at('t_8a_the_four')), ('10a', at('t_8a_the_four')),
           ('13b', at('t_14b.mp4')), ('14a', at('t_14b_ribbon')), ('9b', at('broken_light')), ('14b', at('t_jet'))]
if MODE == 'clear':   # v13 (11 Dec, her word on v12: 'The music is too loud and the music covers the voice ... Voice should be
    # understandable, matching the stanzas, and loud enough'): 1.0 s between stanzas; each stanza is then TYPED when its voice starts
    # (stanza_overlay.py), so words on screen and words heard are always the same stanza; the music ducks deep under the voice
    GAP = 1.0
end, plan = 0.0, []
for k, s in CUE:
    f = next(x for x in (f'{d}/mk_{k}.mp3' for d in VO.split(',')) if os.path.exists(x))   # VO: one dir or several, comma-separated
    a = max(s + (0.5 if GAP > 1 else 0.7), end + GAP); end = a + dur(f)
    plan.append((k, round(a, 2), round(end, 2), f))
    print(f'{k:>4} piece {s:7.2f}  voice {a:7.2f} - {end:7.2f}')
json.dump({'film': FILM, 'voice': plan, 'starts': starts}, open(OUT + '.plan.json', 'w'), indent=1)
if MODE == 'clear':   # v13: the music is turned down 18 dB under every stanza (soft 0.3 s fades; stanzas closer than 2 s share one
    # dip) and comes back up between them and in the painting part: measured 11 Dec, the side-chain alone left the voice 2 dB UNDER
    # the music, and v12 had it 15 dB under (her ear: "the music covers the voice")
    import numpy as np
    DUCK, PAD_IN, PAD_OUT, RAMP = 10 ** (-18 / 20), 0.35, 0.5, 0.3
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', TRACK, '-f', 'f32le', '-ac', '2', '-ar', '48000', 'pipe:1'], capture_output=True, check=True).stdout
    mus = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    win = []
    for k, a_, e_, f_ in plan:
        lo, hi = a_ - PAD_IN, e_ + PAD_OUT
        if win and lo - win[-1][1] < 2.0: win[-1][1] = hi
        else: win.append([lo, hi])
    tt = np.arange(len(mus)) / 48000
    g = np.ones(len(mus))
    for lo, hi in win:   # 1 -> DUCK over RAMP before lo, back over RAMP after hi
        x = np.clip(np.minimum((tt - (lo - RAMP)) / RAMP, ((hi + RAMP) - tt) / RAMP), 0, 1)
        g = np.minimum(g, 1 - (1 - DUCK) * x)
    TRACK = OUT + '.music_ducked.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-i', 'pipe:0', '-c:a', 'pcm_f32le', TRACK],
                   input=(mus * g[:, None]).astype(np.float32).tobytes(), check=True)
    print('music dips', len(win), 'times, under', f'{sum(h - l for l, h in win):.0f} s of voice')
ins, fc = ['-i', TRACK], []
for i, (k, a, e, f) in enumerate(plan, 1):
    ins += ['-i', f]
    fc.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(a * 1000)}|{int(a * 1000)}[v{i}]')
n = len(plan)
fc.append(''.join(f'[v{i}]' for i in range(1, n + 1)) + f'amix=inputs={n}:normalize=0,'
          'highpass=f=90,acompressor=threshold=0.15:ratio=3:attack=5:release=120,'
          'aecho=0.8:0.5:60|110:0.18|0.10,volume=' + ('4.0' if MODE == 'clear' else '2.2') + '[vo]')
fc.append('[vo]asplit=2[vsc][vmix]')
fc.append('[0:a]aresample=48000[mu];[mu][vsc]sidechaincompress=' +
          ('threshold=0.02:ratio=4:attack=25:release=500:makeup=1' if MODE == 'clear' else 'threshold=0.03:ratio=6:attack=40:release=450:makeup=1') + '[duck]')
fc.append(f'[duck][vmix]amix=inputs=2:normalize=0,atrim=0:{FILM:.3f}[mix]')
base = ['ffmpeg', '-hide_banner'] + ins + ['-filter_complex', ';'.join(fc), '-map', '[mix]']
tmp = OUT + '.pre.wav'
subprocess.run(base[:1] + ['-v', 'error', '-y'] + base[2:] + ['-c:a', 'pcm_f32le', tmp], check=True)
meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=20:print_format=json', '-f', 'null', '-'],
                      capture_output=True, text=True).stderr
m = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', meas).group(0))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af',
                f"loudnorm=I=-14:TP=-1.0:LRA=20:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
                f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}",
                '-ar', '48000', '-c:a', 'pcm_s24le', OUT], check=True)
os.remove(tmp)
# the ducked music stays next to the mix (OUT.music_ducked.wav), so it can be measured
print('OK', OUT, f'{FILM:.2f} s')
