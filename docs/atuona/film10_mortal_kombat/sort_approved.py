"""10 Dec 2026, MORTAL KOMBAT: her order (between 15:30 and 15:35 UTC):
"get ready all approved stills and video shots for being compiled into the film in a separate folder while keeping those
stills and shots that were not approved in a separate folder on disk D as well - nothing should be lost or wiped".

COPIES ONLY. Nothing is moved, renamed or deleted: the originals stay where they are (01_STILLS, 02_CLIPS, render_*, ...).
A copy that already exists with the same md5 is skipped; one that exists with a different md5 is never overwritten.
The approved list comes from the plan doc (sections 9-10.99), built read-only into approved_list.json, plus her words
after 10.98 (katana: "katana is super", "super but do not forget to fulfill it with surrealistic effects").

    python sort_approved.py <approved_list.json>
"""
import hashlib, json, os, shutil, sys, glob

R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
A = R + '/05_APPROVED_FOR_THE_FILM'
N = R + '/06_NOT_APPROVED_KEPT'

# poem order of the stanzas, so the approved folder reads like the film
ORDER = {'1a': '01_1a', '2': '02_2', '3a': '03_3a', '3b': '04_3b', '4': '05_4', '8a': '06_8a_hotel_room',
         '8b': '07_8b', '8c': '08_8c', '11a p1': '09_11a_piece1', '11a p2': '10_11a_piece2', '11a p3': '11_11a_piece3',
         '11a p3/p4': '11_11a_piece3', '11a p4': '12_11a_piece4', '14b': '13_14b'}

def folder(stanza, kind):
    if kind == 'portrait' or stanza.startswith('look'):
        return '00_cast_and_looks'
    if kind == 'kept_pick':
        return '90_her_kept_picks'
    return ORDER[stanza]

def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

done, log = set(), []

def put(src, dst_dir, note=''):
    src = src.replace('\\', '/')
    if not os.path.isfile(src):
        log.append(f'MISSING {src}')
        return
    os.makedirs(dst_dir, exist_ok=True)
    name = os.path.basename(src)
    if name.startswith('final') and '/render_' in src:   # every render is called final*.mp4: name the copy after its render
        name = src.split('/')[-3] + '__' + name
    dst = dst_dir + '/' + name
    m = md5(src)
    if os.path.exists(dst):
        if md5(dst) != m:
            log.append(f'KEPT (different file already there, not overwritten) {dst}')
            return
    else:
        shutil.copy2(src, dst)
        if md5(dst) != m:
            raise SystemExit(f'copy check failed: {dst}')
    with open(dst_dir + '/MANIFEST.md5', 'a', encoding='utf-8', newline='\n') as f:
        f.write(f'{m} *{name}\n')
    with open(dst_dir + '/WHERE_FROM.txt', 'a', encoding='utf-8', newline='\n') as f:
        f.write(f'{name}  <-  {src}{("   " + note) if note else ""}\n')
    done.add(os.path.normcase(os.path.abspath(src)))

lst = json.load(open(sys.argv[1], encoding='utf-8'))

# 1. approved, by stanza in poem order
for a in lst['approved']:
    put(a['path'], A + '/' + folder(a['stanza'], a['kind']), a.get('evidence', ''))

# her words after the plan doc the list was built from (10.99): the katana is approved, slow and surreal
for p in ('02_CLIPS/vmk8a18__venice-kling-o3-pro.mp4', '02_CLIPS/slow/vmk8a18_slow2.5.mp4',
          '02_CLIPS/slow/8a_vmk8a18_slow2.5_S.mp4', '00_PLAN/MORTAL_KOMBAT_8a_KATANA_SLOW_SURREAL_phone.mp4'):
    put(R + '/' + p, A + '/06_8a_hotel_room', '10.99: "katana is super, make it slower" + "fulfill it with surrealistic effects"')
for p in ('02_CLIPS/vmk8a19__venice-wan-3-0.mp4', '02_CLIPS/slow/vmk8a19_slow2.0.mp4',
          '02_CLIPS/slow/8a_vmk8a19_slow2_dark_S.mp4', '00_PLAN/MORTAL_KOMBAT_8a_GOLD_SLOW_DARK_SURREAL_phone.mp4',
          '02_CLIPS/slow/8a_vmk8a19_slow2_dark_S_v2.mp4', '00_PLAN/MORTAL_KOMBAT_8a_GOLD_SLOW_DARK_SURREAL_v2_phone.mp4'):
    put(R + '/' + p, A + '/06_8a_hotel_room', '10.100: "the shot itself is super, approved" + dark surreal, "not Cinderella magic"')
for t in ('vmk8a7', 'vmk8a13'):
    for p in (f'02_CLIPS/{t}__venice-wan-3-0.mp4', f'02_CLIPS/slow/{t}_slow2.0.mp4', f'02_CLIPS/slow/8a_{t}_slow2_dark_S.mp4',
              f'00_PLAN/MORTAL_KOMBAT_8a_{t}_SLOW_DARK_SURREAL_phone.mp4'):
        put(R + '/' + p, A + '/06_8a_hotel_room', '10.104: "yeah, approved" + "atmospheric and dark and surrealistic but not cinderella"')
for t in ('vmk8a19', 'vmk8a7', 'vmk8a13'):
    for p in (f'02_CLIPS/slow/8a_{t}_mist_S.mp4', f'00_PLAN/MORTAL_KOMBAT_8a_{t}_MIST_phone.mp4'):
        put(R + '/' + p, A + '/06_8a_hotel_room', '10.105: "more white-grey, more misty colored" powder and bubbles')

# her words after 10.105 (plan 10.106-10.125): the bed scene, the bones and their glitch, her picks for the four and the jet
for p in ('01_STILLS/mk8a23.jpg', '02_CLIPS/vmk8a23__venice-wan-3-0.mp4', '02_CLIPS/slow/vmk8a23_slow2.0.mp4',
          '02_CLIPS/slow/8a_vmk8a23_mist_S.mp4', '00_PLAN/MORTAL_KOMBAT_8a_FOUR_MIST_phone.mp4'):
    put(R + '/' + p, A + '/06_8a_hotel_room', '10.117 "i choose this one" + 10.123 "я одобряю клип с телами ... замедленный и со спецэффектами"')
for p in ('01_STILLS/mkbones3.jpg', '02_CLIPS/glitch/glitch_mkbones3.mp4', '00_PLAN/MORTAL_KOMBAT_8a_GLITCH_BONES3_phone.mp4'):
    put(R + '/' + p, A + '/06_8a_hotel_room', '10.123: "Да, вот сейчас хороший снимок с костями. Мне нравится, я утверждаю."')
for p in ('01_STILLS/mkjet6.jpg', '01_STILLS/mkjet6q.jpg'):
    put(R + '/' + p, A + '/06_8a_hotel_room/jet_stills_she_picked', '10.114 "all in black sneakers and this black costume is much better" + 10.118 the photo she liked; the jet clip itself still waits')

# approved once, then replaced by a later take she preferred: kept apart inside the approved folder
REPLACED = {'mk8a1.jpg', 'mk8a5.jpg', 'mk1a2.jpg', 'mk11a16.jpg', 'mk11a36.jpg', 'vmk11a47__kling.mp4',
            'take_vmk11a47_phone.mp4', 'mk3b4.jpg', 'mk11a41.jpg'}
for u in lst['uncertain']:
    b = os.path.basename(u['path'])
    if b in REPLACED:
        put(u['path'], A + '/80_approved_once_then_replaced', u['why'])
    elif '03_TO_WIRE_LATER' in u['path']:
        put(u['path'], A + '/90_her_kept_picks/with_their_sources', u['why'])
    elif b == 'final.mp4' and 'render_11a_piece4l' in u['path']:
        put(u['path'], A + '/12_11a_piece4/picture_without_sound', u['why'])

# 2. everything else she has not approved (yet), so nothing is lost
WAITING = {'vmk8a1__venice-kling-o3-pro.mp4', 'vmk8a5__venice-kling-o3-pro.mp4',
           # 10.125: the jet she liked but asked to remake; the darker jet still; the dance still and its clip
           'vmkjet6q__venice-kling-o3-pro.mp4', 'MORTAL_KOMBAT_JET_vmkjet6q_phone.mp4', 'mkjet9.jpg', 'mk8b15.jpg',
           'vmk8b15__venice-wan-3-0.mp4'}
pools = (glob.glob(R + '/01_STILLS/*.jpg') + glob.glob(R + '/02_CLIPS/*.mp4') + glob.glob(R + '/02_CLIPS/slow/*.mp4') + glob.glob(R + '/02_CLIPS/glitch/*.mp4') +
         glob.glob(R + '/04_STILL_MOTION/*.mp4') + glob.glob(R + '/04_MUSIC/*.mp3') + glob.glob(R + '/04_MUSIC/*/*.mp3') +
         glob.glob(R + '/03_SOUND/*.*') + glob.glob(R + '/03_TO_WIRE_LATER/*.*') + glob.glob(R + '/00_PLAN/*.mp4') +
         glob.glob(R + '/render_*/work/final*.mp4'))
for p in sorted(pools):
    p = p.replace('\\', '/')
    if p.endswith('.md5') or p.endswith('.md') or os.path.normcase(os.path.abspath(p)) in done:
        continue
    b = os.path.basename(p)
    if b in WAITING:
        sub = 'waiting_for_your_word'
    elif '/04_MUSIC/' in p:
        sub = 'music_not_chosen'
    elif '/render_' in p:
        sub = 'compiled_versions/' + p.split('/')[-3]
    elif '/00_PLAN/' in p:
        sub = 'compiled_versions/phone_copies'
    elif b.endswith('.jpg'):
        sub = 'stills_not_taken'
    else:
        sub = 'clips_not_taken'
    put(p, N + '/' + sub)

print('copied or confirmed:', len(done))
print('\n'.join(log) or 'no problems')
