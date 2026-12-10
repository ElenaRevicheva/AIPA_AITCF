"""10 Dec 2026, MORTAL KOMBAT: our own score, underground arthouse lounge, one take (plan 10.98).

Her words, 10 Dec between 14:57 and 15:00 UTC: "music is not approved. it should be underground arthouse lounge for adults style -
that will fit atmosphere of seductive deep house"; then between 15:02 and 15:06 UTC, choosing the best engine over the cheap ones:
"no. we do not need cheap solutions - we need our own super cool music machinery". Venice ElevenLabs Music v2.5,
force_instrumental, 120 s = $1.38 (the price named before), run with venice_music.mjs.

  `mortal_kombat_lounge`  120 s, instrumental.
Writes the prompt to prompt_mortal_kombat_lounge.txt."""
PROMPT = ("Instrumental only, no vocals, no words, no vocal chops, no choir. Underground arthouse lounge for adults with the "
          "seductive pulse of deep house: the music of a hidden velvet club behind an unmarked door at 3 am, candlelight, "
          "smoke, silk and danger. 112 BPM, slow and sensual: a soft deep kick and a warm round sub bass that breathes, "
          "brushed and organic percussion, finger snaps, a slow shuffled groove; dark jazzy minor-ninth chords on a "
          "detuned vintage electric piano and warm analog pads, a muted trumpet or a breathy saxophone phrase drifting "
          "far away in reverb, a low cello drone, a distant stretched female breath used as an instrument (no words), "
          "tape warmth, slow dub-delay echoes. Cinematic, intimate, expensive, hypnotic, a little dangerous and "
          "melancholic, never cheerful, no EDM drops, no risers, no pop. Shape: 0-15 s pads, breath and the bass alone; "
          "15-55 s the groove enters softly and the chords bloom; 55-70 s a breakdown to piano, cello and echoes; 70-110 s "
          "the groove returns deeper with the horn phrase; 110-120 s it melts back to the bass and a fading echo.")
if __name__ == '__main__':
    open('prompt_mortal_kombat_lounge.txt', 'w').write(PROMPT)
    print('prompt written')
