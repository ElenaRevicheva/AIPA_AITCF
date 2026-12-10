"""10 Dec 2026, MORTAL KOMBAT: our own score, one take (plan 10.98).

Her word, 10 Dec between 14:45 and 14:55 UTC: "yes write the new MORTAL KOMBAT track", after I named the price (about $1.54 on
Replicate, which has about $1.61). The studio is the existing one: `node gen.mjs music <id>` (ElevenLabs Music on Replicate,
force_instrumental), the same as film #9 (3 and 10 Oct). Nothing new built.

  `mortal_kombat`  140 s, instrumental: dark underground techno noir, slow and sensual, a heartbeat kick, glass and metal hits.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v77_music.py"""
import json, shutil, sys, time

PROMPT = ("Original instrumental score for a dark surreal arthouse film about love as a fight to the death. Underground "
          "techno noir at 118 BPM, slow, hypnotic and sensual. A deep heartbeat kick and a rolling sub bass; cold metallic "
          "percussion like blades and chains; distant shattering glass and steel hits used as accents; dark analog pads that "
          "swell like breathing; a single haunting minor-key synth motif that returns, wounded and seductive. Shape: 0-20 s "
          "only pulse and breath, a heartbeat in the dark; 20-60 s the kick and bass enter, tension rising like a chase at "
          "night; 60-75 s a sudden stop and a crash of glass, then silence with only a low drone; 75-120 s the full groove "
          "returns, heavier and more erotic, layered percussion; 120-140 s it thins out to the heartbeat and fades into dark "
          "reverb. Cinematic, expensive, raw, never cheerful, no vocals, no words, no choir, no piano, no lo-fi, no EDM "
          "drops, no risers.")

MUSIC = {'mortal_kombat': {'engine': 'elevenlabs', 'seconds': 140, 'prompt': PROMPT,
                           'note': '10 Dec 2026 MORTAL KOMBAT own score: underground techno noir, heartbeat, glass and blade hits'}}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan.get('music', {}) for k in MUSIC): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-music-{time.strftime("%Y%m%d-%H%M%S")}')
    plan.setdefault('music', {}).update(MUSIC)
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(MUSIC), '(not made)')
