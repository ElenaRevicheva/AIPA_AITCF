"""10 Dec 2026, MORTAL KOMBAT: our own score in deep house, one take on Venice (plan 10.99).

Her words, 10 Dec between 14:45 and 14:50 UTC, while the first take was being made: "no words. deep house latest 2026 that is
played at after parties of luxurious guys held by best DJs of the world". The first take (`mortal_kombat`, techno noir,
ElevenLabs on Replicate, $1.54) was already paid; Replicate was then nearly empty. Venice (her top-up) offers the newer
ElevenLabs Music v2.5 with force_instrumental: 61-120 s = $1.38, inside the ~$1.54 she accepted.

  `mortal_kombat_deephouse`  120 s, instrumental, Venice `elevenlabs-music-v2-5`.
Writes the prompt to prompt_mortal_kombat_deephouse.txt; the take runs with venice_music.mjs (quote, queue, retrieve, ledger)."""
PROMPT = ("Instrumental only, no vocals, no words, no vocal chops. Luxurious late-night deep house, the newest 2026 sound "
          "of exclusive after-parties on yacht decks and penthouse terraces where the world's best DJs play at sunrise. "
          "121 BPM, a deep warm rolling bassline, a tight hypnotic kick, crisp shuffled hi-hats and shakers, soft organic "
          "percussion, silky dark-minor chords and lush analog pads, a sensual, slightly melancholic lead motif that comes "
          "back, subtle tension and release, long elegant builds without cheesy drops or risers. Expensive, seductive, "
          "sophisticated, cinematic, perfect club-quality mix and master. Shape: 0-16 s kick and bass only; 16-60 s groove "
          "builds with chords and percussion; 60-75 s a breakdown on pads and the motif; 75-110 s full groove, deeper and "
          "more sensual; 110-120 s it thins to kick and bass.")
if __name__ == '__main__':
    open('prompt_mortal_kombat_deephouse.txt', 'w').write(PROMPT)
    print('prompt written')
