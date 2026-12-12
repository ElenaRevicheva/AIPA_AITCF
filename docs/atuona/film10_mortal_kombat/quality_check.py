"""11 Dec 2026, MORTAL KOMBAT: the ironclad quality check of the final files (plan 10.148). Her words: "make sure the highest
quality will be provided, whether I open on tablet, on TV, on cell, on laptop. So make this ironclad check."
Every delivered file against the master picture: it decodes from the first frame to the last with no error; it plays everywhere
(H.264, 8-bit 4:2:0, a profile and level every phone, tablet, TV and browser decodes, the moov atom first so it starts while it
downloads); full size; the same length and frame count as the master; the picture measured against the master (SSIM on one
frame a second, 1.0 = identical); the sound at -14 LUFS, true peak at most -1 dBTP, AAC 48 kHz stereo. Prints PASS/FAIL per
line and one RESULT. Free, laptop.
    python quality_check.py <master_picture.mp4> <file.mp4> [...]"""
import subprocess, json, sys, re, os
MASTER, FILES = sys.argv[1], sys.argv[2:]
LEVELS_OK = {'Main': 31, 'High': 41}          # phone preview: Main 3.1 at most; tablet / TV / laptop: High 4.1 at most
bad = 0

def probe(p):
    return json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', p]))

def say(ok, what):
    global bad
    bad += 0 if ok else 1
    print(('PASS ' if ok else 'FAIL ') + what)

m = probe(MASTER); mv = next(s for s in m['streams'] if s['codec_type'] == 'video')
m_dur = float(m['format']['duration'])
m_frames = int(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries',
                                        'stream=nb_read_packets', '-of', 'csv=p=0', MASTER]).decode().strip())
print(f'master {MASTER}: {mv["width"]}x{mv["height"]} {m_dur:.2f} s {m_frames} frames')
for f in FILES:
    print(f'\n== {f}')
    p = probe(f)
    v = next(s for s in p['streams'] if s['codec_type'] == 'video')
    a = [s for s in p['streams'] if s['codec_type'] == 'audio']
    full = v['height'] >= 1080
    say(v['codec_name'] == 'h264' and v['pix_fmt'] == 'yuv420p', f"video H.264 8-bit 4:2:0 ({v['codec_name']} {v['pix_fmt']})")
    lim = LEVELS_OK.get(v.get('profile', ''), 0)
    say(lim and int(v.get('level', 99)) <= lim, f"profile {v.get('profile')} level {v.get('level')} (every device decodes it)")
    say(v['width'] == (1920 if full else v['width']) and v['height'] in (1080, 540),
        f"size {v['width']}x{v['height']}" + (' (full HD)' if full else ' (the phone preview, under the 30 MB chat limit)'))
    head = open(f, 'rb').read(1 << 16)
    say(head.find(b'moov') != -1 and (head.find(b'mdat') == -1 or head.find(b'moov') < head.find(b'mdat')),
        'moov first: starts playing while it downloads')
    dur = float(p['format']['duration'])
    say(abs(dur - m_dur) < 0.1, f'length {dur:.2f} s vs master {m_dur:.2f} s')
    fr = int(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries',
                                      'stream=nb_read_packets', '-of', 'csv=p=0', f]).decode().strip())
    say(fr == m_frames, f'frames {fr} vs master {m_frames} (nothing dropped)')
    say(len(a) == 1 and a[0]['codec_name'] == 'aac' and a[0]['sample_rate'] == '48000' and a[0]['channels'] == 2,
        f"audio AAC 48 kHz stereo ({a[0]['codec_name'] if a else 'none'} {a[0].get('sample_rate') if a else ''} {a[0].get('channels') if a else ''} ch)")
    mbps = int(p['format']['bit_rate']) / 1e6
    print(f'     size {int(p["format"]["size"]) / 1e6:.0f} MB, {mbps:.1f} Mbit/s average')
    err = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'null', '-'], capture_output=True, text=True).stderr.strip()
    say(not err, 'decodes start to end with no error' + ('' if not err else ': ' + err[:200]))
    sc = f'scale={v["width"]}:{v["height"]}:flags=lanczos,'
    out = subprocess.run(['ffmpeg', '-i', f, '-i', MASTER, '-lavfi',
                          f"[0:v]select='not(mod(n\\,24))',setpts=N/TB[a];[1:v]{sc}select='not(mod(n\\,24))',setpts=N/TB[b];[a][b]ssim",
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = re.search(r'All:([0-9.]+)', out)
    ssim = float(s.group(1)) if s else 0
    need = 0.97 if full else 0.93
    say(ssim >= need, f'picture vs master SSIM {ssim:.4f} (need {need}; 1.0 = identical)')
    out = subprocess.run(['ffmpeg', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    i = re.findall(r'I:\s+(-?[0-9.]+) LUFS', out); tp = re.findall(r'Peak:\s+(-?[0-9.]+) dBFS', out)
    lufs, peak = (float(i[-1]) if i else 0), (float(tp[-1]) if tp else 0)
    say(-15.0 <= lufs <= -13.0, f'loudness {lufs:.1f} LUFS (streaming standard -14)')
    say(peak <= -1.0, f'true peak {peak:.1f} dBTP (no clipping; need -1.0 or lower)')
    # 11 Dec (v16): v8-v15 shipped with 2.5 silent minutes at the end (the mixer's duck ended with the last voice line) and
    # every check above passed: loudness is an AVERAGE. So the sound is measured in 10 s windows from start to end.
    import numpy as _np
    _a = _np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'],
                                       capture_output=True).stdout, _np.float32)
    _lv = [20 * _np.log10(_np.sqrt((_a[t:t + 80000] ** 2).mean()) + 1e-9) for t in range(0, len(_a) - 80000, 80000)]
    # 12 Dec (v17): Elena chose a silent ending ("silence, that the watcher can read ... the story of the painting and my poem"):
    # QC_SILENT_FROM=<s> says where the chosen silence begins; before it the sound must still be unbroken, and after it truly silent.
    _from = float(os.environ.get('QC_SILENT_FROM', 1e9))
    _sil = [round(i * 10) for i, v in enumerate(_lv) if v < -50 and i * 10 < _from]
    if _from < 1e9:
        say(all(v < -50 for i, v in enumerate(_lv) if i * 10 >= _from), f'silent from {_from:.0f} s to the end (her choice)')
    say(not _sil, 'sound from start to end, no silent 10 s stretch' + (f': silent at {_sil} s' if _sil else ''))
print(f'\nRESULT: {"ALL PASS" if not bad else f"{bad} FAIL"} ({len(FILES)} files)')
