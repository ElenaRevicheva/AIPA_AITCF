# MORTAL KOMBAT: film #10, from fragment #101. The plan (8 Dec 2026)

Status: **plan only. Nothing paid was fired, nothing was published.** Waiting for Elena's yes on the stills (gate 1).

Elena, 8 Dec: "dive into practice of Arearea creation and we should move to MORTAL KOMBAT movie creation based on 101 poem on
atuona.xyz - using my existing machinery wired", then: "if i need to top up credits - i will - but firstly - show me the plan -
i want the best quality fitting my adult arthouse underground aesthetic poetry content with all wired surrealism and
impressionism effects and other super cool artistic cinematic stuff with maximum human realism".

## 1. What was found first (all read-only, 8 Dec 15:00-15:10 UTC)

1. **The Venice video you liked on fragment 018 was made by the plain `venice` word**, not `venice18`. The log:
   `Venice SD3.5 (safe mode on) still` then `Venice queued wan-3-0-image-to-video`, file `venice-018-1796741332343.mp4`,
   1280x720, 10 s, with sound. So the engine you liked is **Wan 3.0 at 720p**.
2. **`/visualize venice18` would refuse today.** Venice's free quote for Wan 3.0 Pro, 1080p, 10 s is now **$3.38** (it was
   $2.37 in September). The bot stops any Venice video above $3 (`VENICE_VIDEO_MAX_USD`, default 3), so it would answer
   "Nothing was queued". The plain `venice` word is $1.30 (was $1.04).
3. **Page 101 already has four finished clips from today**, each with its free finishing look, on Oracle and on drive D
   (the hand-over said three; there are four):

   | Clip on drive D | Engine | Length, size | Look | What is in it |
   |---|---|---|---|---|
   | `dcut-101-finish-1796730702846.mp4` | Luma ray-3.2 | 5 s, 1280x720 | BROKEN LIGHT | Woman in a striped top laughing in the rain. From the middle, a stranger's hand with a camera and an orange door appear: only the first 2.5 s are usable |
   | `dcut-101-finish-1796732944689.mp4` | Runway Gen-4.5 | 10 s, 1280x720 | SURREAL | Woman in a striped shirt wading a night street, amber and teal light, face up to the rain |
   | `dcut-101-finish-1796735282449.mp4` | Kling 4.0 | 8 s, 1924x1076 | FEVER COLOUR | Woman in a striped top walking at the lens, crimson light |
   | `dcut-101-finish-1796737586653.mp4` | Seedance 2.5 | 10 s, 1284x716 | BROKEN LIGHT | Woman in a striped robe, close on a wet face; black bars top and bottom |

   Frame sheet: `D:\ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08\00_PLAN\page101_four_clips_and_018_2026-12-08.jpg`.
4. **Why the bot alone cannot make this film.** `/visualize` reads the whole fragment and films its opening image. Four runs
   out of four gave the same scene (a woman in a striped top walking in the rain), and **four different women**. The bot has no
   way to aim at one stanza or to keep one face. Seven more runs would be seven more versions of shot 1.
   The bot is the machine for one page video. The film machine also exists and is the one that made AREAREA.

## 2. The machinery (all of it exists; nothing new is built)

This is exactly how AREAREA was made (`2026-12-07_DIRECTORS_CUT_DIVE.md` section 12, `FILM9_HANDOVER_2026-10-08.md` section 4):

| Step | Existing tool | Where |
|---|---|---|
| A photoreal still per shot, with the heroine's approved portrait as the reference, the whole look written into it | `node gen.mjs image <id>`, Venice `seedream-v5-pro-edit`, ref `kira.jpg` | Oracle `~/atuona-film9/` |
| One image-to-video per still, with a written movement direction | `node gen.mjs video <id> venice` with `VENICE_VIDEO_MODEL=...` | Oracle `~/atuona-film9/` |
| Free finishing: true black, colour in the shadows, glowing highlights, afterimage, grain | the three looks of `/dcut` (`src/atuona-dcut-finish.ts`: SURREAL, BROKEN LIGHT, FEVER COLOUR) = `arearea/grade_24b.sh` + `ghost.sh` | laptop ffmpeg, $0 |
| Narrator | onyx, OpenAI `tts-1`, speed 0.9 (the AREAREA voice), `scripts/atuona-film9-vo.py` | laptop |
| Music | our own ElevenLabs deep-house track, `node gen.mjs music <id>` | Oracle |
| Compile: 1920x1080, shots slowed about 20 % with motion interpolation, flowing glitch on every shot, 1.3 s dissolves, the stanza typed as `Get-Content .\fragments\101.txt`, mono cards | `scripts/atuona-film9.mjs` with a new cut file | **laptop only** |
| Publish: gallery file, film page, site lists | `--publish` copy to `data/atuona/films/out/`, `scripts/atuona-add-film-to-site.py`, film sheet in the atuona repo | Oracle + atuona repo |

Every new file gets a new name. Nothing of film #9 is renamed, overwritten or removed (`plan.json` is backed up before each edit).

## 3. The film

- **Title:** MORTAL KOMBAT (the fragment's own title). Card: `08.12.2026 · atuona.xyz Gallery · Fragments` / `fragment #101 · ATUONA`.
- **Length:** about 1:45 to 2:00. Seven shots of 10 s, each slowed about 20 %.
- **Heroine:** Kira, from her approved portrait (`kira.jpg`): true black long wavy hair, grey-green eyes, the faint healed scar
  through the left eyebrow. One woman in every shot. The fragment says 41; the portrait reads mid-thirties. Say if she should be older.
- **Nobody else is filmed.** The "guy on the oncoming lane" is only his headlights. No kiss, no partner (Kira's canon).
- **Register:** luxury underground, adult, implied: wet silk, a bare back, water, crimson light, raw face. Never explicit.
- **Objects:** only what the fragment names and only on her body or inside the scene: the sailor-striped shirt (too big for
  her now), the closed door, the wardrobe. No glass, no phone, no watch. The whisky stays in the stanza.
- **The game is never drawn.** The words of the title are not written into any prompt (a model would paint the video game).
  The kombat is hers: with the rain, with the wardrobe, with a door, with a glance.
- **Effects are light, never a painting style** (rule of 7 Dec): each shot has one register, physically in front of the camera
  in the still, then deepened by the free finishing look of the same name.
- **Colour road:** amber and teal street -> white rain on black -> crimson room -> one blade of light -> white-gold headlights
  -> grey-blue dawn. True black in every shot.

### The seven shots

Her Russian is verbatim from `metadata/101.json` (atuona repo, commit `9508d2c07`). The English is line for line, her images
kept, nothing added; it is shown on screen and spoken. Corrections against the bot's English of 7 Dec are listed under the table.

| # | Her stanza (Russian) | On screen and spoken (English) | The photograph (still) | The movement (10 s) | Register and free look |
|---|---|---|---|---|---|
| 1 | Ты гуляешь под ливнем в Панаме. / Очевидно - ты хочешь свободы. | You walk under the downpour in Panama. / Obviously, you want freedom. | Night street of the old quarter, flooded to the ankles. Kira barefoot, mid-stride, in a soaked sailor-striped shirt too big for her over a black silk slip, head thrown back, laughing into the rain. Amber and teal light broken into trembling reflections on the water | She wades, kicks the water, turns a full circle with open arms. The camera walks backward in front of her | BROKEN LIGHT |
| 2 | Ливень наотмашь, из ниоткуда, / Хлещет в самую топь, / Не стесняясь. | The downpour, a backhand out of nowhere, / lashes into the very swamp, / unashamed. | A wall of rain hits her from the side like a blow. Caught mid-recoil, the shirt thrown open over the wet slip, rain white against black. For one beat the drops around her hang in the air | She takes the hit, staggers, squares her shoulders like a fighter and walks into it. The hanging drops slowly rise | SURREAL (a cold second self half a second behind her) |
| 3 | Я ломаю скелеты в шкафу, / Достаю их и снова ломаю, / Ломаю, ломаю. | I break the skeletons in the closet, / take them out and break them again, / break, break. | A bare dark room, an open wardrobe like a black mouth with crimson light inside. Kira in the black slip, wet, mid-strike at the empty air, hair whipping. Her shadow on the wall is larger than she is and out of step. No bones are shown | A fight that becomes a dance: she strikes, turns, drops to her knees, rises. The camera circles her. The crimson light pulses | FEVER COLOUR |
| 4 | Я стою у закрытой двери, играю с нею в молчанку. | I stand at a closed door, playing the silent game with it. | Her bare wet back, forehead and palms on a tall closed door. One blade of light under the door lies on the wet floor. Rain shadows run down the wood | Her palm slides down the door. She turns, leans her back on it and sinks slowly, head back, eyes finding the lens | BROKEN LIGHT |
| 5 | Это как старый добрый излюбленный мною любовник, / Одним взглядом неровным / Ломает под кожей кость. | Like a good old lover, my favourite one, / who with a single uneven glance / breaks the bone under the skin. | Very close: face, throat, collarbone. Real pores, water on the skin. One hard line of light crosses the collarbone like a fracture | She turns her head to the lens. A drop runs down her throat. Her hand comes to the collarbone, the line of light shifts under her fingers, her lips part | SURREAL |
| 6 | Мы так намертво живы с тобою, что сдохли давно как будто. | We are so dead-set alive, you and I, / that it is as if we died long ago. | The embankment road at night. Headlights from the oncoming lane burn white-gold behind her; the car is never seen. Kira mid-spin in the middle of the road, the shirt flying, red glow on the wet asphalt | She spins slower and slower, like a top running down, and stops facing the lens as the headlights sweep past | FEVER COLOUR |
| 7 | Тишина наступает, когда ты готов уходить. / Больше нет голосов, и нет никаких апноэ. / Ты встаешь, просто молча встаешь, чтобы место освободить / Для других фанатичных любителей Хива-Оа. | Silence comes when you are ready to leave. / No more voices, and no apnoeas. / You rise, just silently rise, to free the place / for other fanatical lovers of Hiva Oa. | The rain has stopped. First grey-blue light, steam off the street. She sits on wet stone steps by the water, the striped shirt over one shoulder | She rises without hurry and walks out of the frame. The camera stays on the empty wet steps | BROKEN LIGHT, soft |

Not used as spoken stanzas, kept for a later cut if you want a longer film: "Вся навыворот, нараспашку", the ticket machine,
the hissing receiver, "окаменелости на бегу", the Lotus and the bridges, "Последний реверс".

**Flashes (free, your call after you see them):** your taste is one-second glitch inserts between shots. The four clips page 101
already has can give them (a frame each, RGB split, hard cut). They show other women, so in a flash they read as other
selves; if you do not want that, the flashes come from the seven new stills instead.

**English corrected against the bot's 7 Dec translation** (kept only where a stanza is used; the rest is for the record):
"Не стесняясь" = "unashamed" (was "Without shame"); "намертво живы" = "dead-set alive" (was "dead-alive");
"Бабья Быль" is a woman's TRUE story, the bot wrote "an old wives' tale", the opposite; "безбашенном ривью" is a reckless
review, the bot wrote "crazy revue".

## 4. Which engine films the stills (the one open choice)

| Engine on Venice | Free quote today, 10 s | Size | What is known on YOUR footage |
|---|---|---|---|
| **Kling O3 Pro** | **$1.54** | 1080p | Made AREAREA. Held Kira's face best in the film #9 test of 6 Oct. Identity can drift after 4-5 s of a 10 s clip, so the best 6-8 s are used |
| Wan 3.0 (the `venice` word) | $1.30 | 720p | The 018 video you liked today. In the 6 Oct test Wan changed the woman's face. 720p has to be enlarged for a 1080p film |
| Wan 3.0 Pro (the `venice18` word) | $3.38 | 1080p | Same family at full size. More than twice Kling's price |
| Kling 4.0 | $2.94 | 1080p | Next generation of Kling. Second in the public vote. Never run through the film generator; untested on Kira |

**Recommended:** film shot 1 twice from the same still, on Kling O3 Pro and on Wan 3.0, and let your eye decide on full-size
face crops. Then the other six shots on the winner. If you want Kling 4.0 in that test too, it adds $2.94.

## 5. Money (prices read today from the vendors; nothing is spent until you say yes at each gate)

Wallets, read from each vendor's own API on Oracle, 8 Dec 15:04 UTC: **Venice $9.09** · Luma 2,323 credits · Runway 169 credits ·
DeepSeek $11.51 · Replicate gives no balance (last paid success 14:45 UTC) · Google prepaid was answering 402 this morning.

| Gate | What you get | Paid | Wallet |
|---|---|---|---|
| 1 | Seven stills of Kira, one per stanza. You approve or reject each photograph | 7 x $0.12 = **$0.84** | Venice |
| 2 | Shot 1 filmed on Kling O3 Pro and on Wan 3.0 from the same still. You pick the engine | $1.54 + $1.30 = **$2.84** | Venice |
| 3 | The other six shots on the winner | Kling O3 Pro 6 x $1.54 = **$9.24** (Wan 3.0: $7.80) | Venice |
| 4 | Free finishing looks, flashes, your stanzas typed and spoken, music, the compiled film for you to watch | voice about **$0.01**; music **$0** (see below) | OpenAI |
| 5 | Published in the Arthouse Studio, film page, copy on drive D | $0 | |

- **Total on Venice: $12.92** with Kling O3 Pro. Reserve for two re-takes (still + video each): $3.32. Ceiling **$16.24**.
- Venice holds $9.09: enough for gates 1 and 2 and three shots of gate 3. **To finish with the reserve, top up $10**:
  https://venice.ai/settings/api. Work can start before the top-up.
- **Music, free first:** two deep-house takes made for film #9 on 10 Oct were paid for and never used in a published film:
  `film9_v2_noir` (minimal, hypnotic, rolling sub, 117.5 BPM) and `film9_v2_velvet` (swung, sultry, 123 BPM). The third take,
  `basement`, is AREAREA's. I cannot hear; you pick by ear. If neither fits, a new 140 s track is $1.54 on Replicate.
- The `image` price is the last one billed (11 Oct); Venice has no quote call for stills. Videos are quoted before each order
  and refused above the cap passed on the command line.

## 6. Order of work after your yes

1. Back up `plan.json`; add seven new stills (`mk1`..`mk7`) and seven shots (`vmk1`..`vmk7`) by a script kept in
   `docs/atuona/film10_mortal_kombat/`. Gate 1: stills. You see them at full size.
2. Gate 2, then gate 3. Every clip is checked at full size for the face at the first, middle and last frame.
3. Clips, stills and md5 list to `D:\ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08\`. Free looks on the laptop.
4. Cut file `docs/atuona/film10_mortal_kombat/cut_v1.json`; preview on the laptop; you watch; your notes; master.
5. Publish on your word; prove it (gallery file md5 = laptop, studio list, film page 200); NOW.md.

## 7. Found on the way, not touched

- `metadata/101.json` now carries Russian in its `English Text` field (after `/update 101 ru`). `/film build 101` prefers that
  field, so it would put Russian on screen. This film does not use `/film build`.
- `VENICE_VIDEO_MAX_USD` (default $3) is below today's price of `venice18` ($3.38). One line in Oracle's `.env` would lift it,
  on your word. No code change.
- The Venice 018 video (`venice-018-1796741332343.mp4`) is on Oracle only; the cut puller copies `dcut-*` files only.
