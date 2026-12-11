"""11 Dec 2026, MORTAL KOMBAT: the English of her poem, second pass, as literature (plan 10.152). Her words: "Are they properly
translated with a high quality translation, not generic word for word translation? Translation that truly fits my underground
aesthetic, symbolism, and everything." Her images and their order kept line for line (62 lines, the same as her Russian); what
changes is the English itself: tighter, spoken, her capitals kept (Meat, Gut, Stoically, Etiquette, Last Reverse, Woman's True
Tale), the wordplay carried where English can (spit / spit, weary / wearies), one plain error fixed (ривью = a revue, not a review).
Writes stanzas_v1.json's "en" (backup first, by the caller) and vo_mk_v12_lines.json (only the changed lines are re-recorded).
    python stanzas_en_v2.py"""
import json, io, os
H = os.path.dirname(os.path.abspath(__file__))
EN2 = {
 '1b': ["And you just want to be carried in mama's arms,", "lost little thing, forty-one years on this earth."],
 '2':  ["You want to drown your birthday,", "forget it, switch it off.", "Rain, rain... In Panama, you swim.", "Whisky, coffee. And you'll live."],
 '3a': ["The downpour, a backhand out of nowhere,", "lashes straight into the swamp,", "no shame at all."],
 '3b': ["So many times the bastards hit like this,", "like you were their own; even strangers flinched."],
 '4':  ["All inside out, wide open,", "you stride, now swimming, now wading.", "And doesn't it weary you that nothing wearies you:", "back to port, and back on board?"],
 '5':  ["You strut along, little lost one,", "so funny; humour heals the nerves.", "Obviously, the sailor's striped shirt", "doesn't fit you anymore."],
 '6a': ["I'll make the flight, it's just that", "I need to catch my breath a little."],
 '6b': ["How much longer, how long, how long,", "till I spin the top with all I've got?"],
 '7a': ["For your smile and one kind word, mama,", "I'll cross the pass where the others are long gone to ash and dust."],
 '7b': ["Played to holes in my ears: Artik and Asti and their \"Karma\".", "\"Trendy pop\": all of it my irony, a Woman's True Tale."],
 '8b': ["But my strength is running out", "in this unhinged revue."],
 '8c': ["They drive bones like pikes into the Meat of a rich memory,", "so my harmless déjà vu won't taste like honey."],
 '9a': ["I stand at a closed door, playing the silence game with it.", "I wait for the machine to grudgingly spit a ticket at me."],
 '9b': ["And I spit on getting up again before first light.", "I stand, and Stoically I follow Etiquette."],
 '10a': ["Towards morning I switch off this hissing receiver", "of thoughts that shoot their current straight through my Gut."],
 '10b': ["It's like a good old lover, my favourite one,", "who with one uneven glance", "breaks the bone beneath the skin."],
 '11b': ["We look into our own eyes: the cream in there soured long ago,", "and all that filth goes swinging again, a sledgehammer in the sick brain."],
 '12a': ["Two non-contradictions:", "tonight your Lotus has taken every bridge on the embankment."],
 '12b': ["And it's not how far from flawless you are, Boy.", "It's where you came from, head-on in the wrong lane, so drunk and so devout."],
 '13a': ["This, baby, is our Last Reverse, you and me.", "We circle slower and slower,", "gliding down into discount service."],
 '13b': ["A conveyor of pit stops... we know their grey weekdays too.", "We're so dead-set alive, you and I, it's like we croaked long ago."],
 '14a': ["Silence comes when you're ready to leave.", "No more voices, and no apnoeas at all."],
 '14b': ["You rise, you simply, silently rise, to make room", "for other fanatical lovers of Hiva Oa."],
}
st = json.load(open(f'{H}/stanzas_v1.json', encoding='utf-8'))
v11 = json.load(open(f'{H}/vo_mk_v11_lines.json', encoding='utf-8'))
old = {x['sid']: x['stanza'] for x in v11['items']}
changed, items = [], []
for s in st:
    if s['shot'] in EN2:
        assert len(EN2[s['shot']]) == len(s['ru']), s['shot']
        s['en'] = EN2[s['shot']]
    for n, line in enumerate(s['en'], 1):
        sid = f"mk_{s['shot']}_L{n}"
        items.append({'sid': sid, 'stanza': line, 'voice': 'onyx85', 'edit': 0})
        if old.get(sid) != line: changed.append(sid)
assert len(items) == 62 and set(old) == {i['sid'] for i in items}
io.open(f'{H}/stanzas_v1.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(st, ensure_ascii=False, indent=1) + '\n')
json.dump({'title': 'MORTAL KOMBAT narrator, paced, English second pass as literature (11 Dec; plan 10.152). Same onyx at 0.85; '
           'only the changed lines are recorded again, the rest are v11\'s files copied.', 'changed': changed, 'items': items},
          io.open(f'{H}/vo_mk_v12_lines.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
print(len(changed), 'of 62 lines changed;', sum(len(i['stanza']) for i in items if i['sid'] in changed), 'characters to record')
