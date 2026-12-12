"""12 Dec 2026, Elena: "do not forget to save all previous soundtracks, even not approved, into appropriate not approved folder.
nothing should be lost or wiped". COPIES only (the originals stay where the scripts read them); never overwrites; md5 checked."""
import os, shutil, hashlib, glob
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; M = R + '/03_MUSIC'; O = M + '/own_track'
T = 'C:/Users/kirav/AppData/Local/Temp/claude/s/603309431180'
K = R + '/06_NOT_APPROVED_KEPT/music_not_chosen'
def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''): h.update(b)
    return h.hexdigest()
G = {
 f'{K}/1_engine_tracks_10_11_dec': ('AI music engines (Sonilo, Stable Audio, MiniMax). Her words on v2: "Music is not approved. Bad job. We need a dark soundtrack". The sketches led to her pick "our own track".',
    [f'{M}/{n}' for n in ('mortal_kombat_journey.mp3', 'MORTAL_KOMBAT_music_v2_sonilo.mp3', 'mk_journey_v2_sonilo.m4a', 'SKETCH_A_sonilo.mp3', 'SKETCH_B_stable_audio.mp3', 'SKETCH_C_minimax.mp3', 'mk_or_minimax.mp3', 'mk_or_sonilo.m4a', 'mk_or_stable.wav')]),
 f'{K}/2_own_track_earlier_versions': ('Our own track before the approved v15: v1-v3, the versions timed to cuts v9-v12, and the mixes with the voice for films v8-v13.',
    [f for p in ('MORTAL_KOMBAT_own_track_v1.*', 'MORTAL_KOMBAT_own_track_v2.*', 'MORTAL_KOMBAT_own_track_v3.*', 'MORTAL_KOMBAT_own_track_v9clock.wav', 'MORTAL_KOMBAT_own_track_v11clock.wav', 'MORTAL_KOMBAT_own_track_v12clock.wav',
                 'MORTAL_KOMBAT_v8_*', 'MORTAL_KOMBAT_v9_*', 'MORTAL_KOMBAT_v10_*', 'MORTAL_KOMBAT_v11_*', 'MORTAL_KOMBAT_v12_*', 'MORTAL_KOMBAT_v13_*') for f in sorted(glob.glob(f'{O}/{p}'))]),
 f'{K}/3_v16_styles_smoke_noir': ('The four new styles of 11 Dec. A Smoke Room: "too joyful". B Iron Nerve, C Opium Dub: not chosen. D Smoke Noir: sample approved ("I like the melody"), then after watching film v16: "music is not good".',
    sorted(glob.glob(f'{M}/v16_samples/*')) + [f for p in ('MK_v16_*', 'MORTAL_KOMBAT_v16_*') for f in sorted(glob.glob(f'{O}/{p}'))]
    + [f'{T}/sampleA/{n}' for n in ('MK_v16_music_A_smoke_room_66s.mp3', 'trackA_window.wav', 'mixA.wav')] + [f'{T}/sampleD/{n}' for n in ('MK_v16_music_D_smoke_noir_66s.mp3', 'trackD_window.wav', 'mixD.wav')]),
 f'{K}/4_v17_ending_with_music': ('The ending with the approved track playing to the end. She chose silence instead (12 Dec).',
    [f'{O}/MORTAL_KOMBAT_v17_MIX_ONYX_clear_MUSIC_TO_END.wav', f'{O}/MORTAL_KOMBAT_own_track_v17clock.wav', f'{O}/MORTAL_KOMBAT_v17_MIX_ONYX_clear.wav', f'{T}/scratchpad/v17_ending_WITH_MUSIC_sample.m4a']),
 f'{R}/05_APPROVED_FOR_THE_FILM/SOUNDTRACK_approved': ('APPROVED. v17 FINAL STRIKE = the sound of the published film (12 Dec). v15 = the sound first published on 11 Dec. v15clock = its music alone, with the Nevermore part.',
    [f'{O}/MORTAL_KOMBAT_v17_MIX_ONYX_clear_FINAL_STRIKE.wav', f'{O}/MORTAL_KOMBAT_v15_MIX_ONYX_clear.wav', f'{O}/MORTAL_KOMBAT_own_track_v15clock.wav', f'{T}/scratchpad/last_glitch_final_strike_sample.mp4']),
}
bad = n = size = 0
for d, (why, files) in G.items():
    os.makedirs(d, exist_ok=True); lines = [why, '']
    for f in files:
        if not os.path.exists(f): print('MISSING', f); bad += 1; continue
        t = f'{d}/{os.path.basename(f)}'
        if not os.path.exists(t): shutil.copy2(f, t)
        a, b = md5(f), md5(t)
        if a != b: print('DIFFERENT', t); bad += 1
        n += 1; size += os.path.getsize(t); lines.append(f'{b}  {os.path.basename(f)}')
    with open(f'{d}/README.txt', 'w', encoding='utf-8') as h: h.write('\n'.join(lines) + '\n')
    print(os.path.basename(d), len(files), 'files')
print('RESULT', n, 'files kept,', round(size / 1e9, 2), 'GB,', bad, 'problems')
