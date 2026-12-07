# Director's Cut: what it is today, what a true one could be (7 Dec 2026)

Research only. Nothing in the bot was changed. Asked by Elena: "dive what is Director's Cut and which are
the best solutions, special effects, tools, features for a true Director's Cut. It should not be stale."

## 1. What the bot calls a Director's Cut today

One finished 9-second page video is sent to a video-to-video model with a short text. The model repaints
the clip. That is a **restyle pass**, not a director's cut in the cinema sense (the director's own version:
other shots, order, pacing, grade, sound).

What the bot sends to Luma (`startModifyVideo`, verified in `cto-aipa-out-9.log`, 7 Dec 11:21 UTC):

```
{ model: "ray-3.2", type: "video", mode: "flex_1", prompt: <320 chars>, media: { url: <base video> } }
```

Measured result for page 100: accepted (201), delivered as **720p, 5.04 s** from a base ordered at 1080p, 9 s.
The link Luma returns lives one hour. Base video + cut together cost **200 credits** (balance 3343 -> 3143).

## 2. Why every cut looks the same (from code + 32 logged prompts)

1. The writer (`buildFashionEditorialPrompt`) is forbidden to describe the scene or the person and is handed
   the phrases to use: "shadow sculpts silhouette", "moonlit specular on fabric", fabric drape, couture.
   Of 32 logged prompts: fabric 25, sculpt 17, silk 15, silhouette 10, couture 10.
2. `sanitizeModifyPrompt` cuts the text at 320 characters, mid-word. The generic opening survives; the
   poem-specific end is lost. Luma's limit is 6,000 characters.
3. Nothing anchors the cut to the page's own picture: `firstFrameImageUrl` is passed in and ignored.
4. Claude answers 400 on every Atuona call (86 in the kept logs), so free writers write the prompts and
   copy the examples word for word. Cause not investigated.
5. `flex_1` lets Luma change wardrobe and framing, and with only fabric words it frames the dress.

## 3. What Luma's own editor offers now (official guide, read 7 Dec)

Source: https://docs.agents.lumalabs.ai/guides/videos/editing and /guides/pricing.

| Feature | Field | What it gives a director |
|---|---|---|
| Edit request | `type: "video_edit"`, `source.url` or `source.generation_id` | The documented shape. The bot uses an older shape that still answers 201. |
| Strength | `video.edit.strength`: adhere_1-3, flex_1-3, reimagine_1-3 | adhere keeps motion and composition; flex is balanced (flex_2 is the common default); reimagine lets the prompt lead. |
| Start frame | `video.start_frame` (one image) | Anchor the cut on the page's own gallery still. |
| Keyframes | `video.edit.keyframes` + `keyframe_indexes` (up to 64) | Pin chosen pictures at chosen moments. The guide: keyframes "give you the most control". |
| Controls | `video.edit.controls`: pose, depth, normals, trajectory, face | Keep the face, the body pose or the camera path while the look changes. Not together with `auto_controls`. |
| Resolution | `video.resolution`: 360p-1080p, default 720p | Explains today's 720p. |
| Source limit | 18 s, 200 MB by URL | A 9 s page fits. |
| Price list | 720p: 360 credits per 5 s; 1080p: 720 per 5 s | Higher than today's real charge (200 credits for base + cut). The gap is not explained; one paid test would settle it. |

Not available on an edit: an end frame, and `image_ref`. Character reference is described in Luma's Dec 2025
product post for the app; the API guide does not list it.

## 4. Other editors, by public blind vote

Arena video-edit board (10 Nov 2026, 55,880 votes): 1 Wan 3.0 · 2 Seedance 2.5 · 3 Gemini Omni 1.2 Flash ·
4 gemini-omni-flash · 5 MiniMax H3 · ... · 9 Kling O3 Pro · 11 Kling O1 Pro · 12 Runway Gen-4 Aleph.
Luma ray-3.2 is not on that board.

Already reachable with the Venice key on the server (catalog read 7 Dec, free call): Seedance 2.5 Edit,
Seedance 2.5 Flash Edit, Gemini Omni Flash 1.1 Edit, Wan 2.7 Edit, Kling 4.0 Edit, Kling 4.0 Flash Edit,
HappyHorse 1.0 Edit, Grok Imagine, MiniMax H3 Max Recast (replaces people; not a restyle).
The current backup order is Wan 2.7 then Kling 4.0. None of the Venice editors was tested against Luma on
Elena's footage.

## 5. Options, smallest first (none started)

1. **Writer gets the page.** Pass the page's own scene (its still prompt, title, lines) into the cut writer,
   remove the fixed phrase list, stop cutting at 320 characters. One function. No new tool.
2. **Anchor on her own picture.** Send the gallery still as `start_frame`, pick strength per page
   (adhere for a face that must stay, reimagine for an object or landscape page), ask for 1080p.
   One function, Luma only. Needs one paid test to learn the real price.
3. **Backup editors.** Try Seedance 2.5 Edit or Gemini Omni Flash Edit on Venice before Wan/Kling.
   Venice quotes are free; a real cut is paid.

## 6. Where cuts are kept

Elena, 7 Dec: cuts live on drive D of the laptop, not on Oracle. Folder found:
`D:\aideazz\04.04.2026_Atuona Gallery materials\` (her April base videos and Luma cut results are there).
Page 100's three cuts were copied there and match Oracle by md5:

```
db3a0b67d9f8ac473af16dff6046ac27  dcut-100-1796602297008.mp4   (Venice Kling 4.0)
4e761ef62f9d73ec06ec1b1f5f3a37d1  dcut-100-wan27-1796602863.mp4 (Venice Wan 2.7)
6fda6c63b73deb3ffb0a15342f476676  dcut-100-luma-1796642888.mp4  (Luma flex_1)
```

Nothing was removed from Oracle. The bot runs on Oracle and cannot write to the laptop, and Luma's link dies
in one hour, so a cut has to rest on Oracle until the laptop pulls it (existing method:
`scripts/oracle-resilience/archive-to-laptop.sh`, then `safe-remove.sh`). Size: a Luma cut is 1.5 MB, a Venice
cut 6-10 MB; Oracle has 16 GB free (66% used).

## 7. What was built the same day (after Elena's "Yes, build it")

**Bigger cause found while building.** The request the bot sent Luma was not an edit at all. Luma ignores the
`mode` and `media` fields: a probe with `mode:"nonsense_9"` and `media.url:12345` was refused only for its empty
prompt. So every "Director's Cut" was a NEW video made from the fashion words alone. Luma's own record for
page 100: `type:"video"`, 100 credits, 720p, 5.04 s. Side by side, the keyframe the bot sent (Kira on the blue
chair with the login slip), the first frame of the base video (hands holding a paper, a linen shirt) and the cut
(a dress in a corridor) share nothing. The base-video call of `/visualize` has the same fault (it asks for 1080p
and 9 s with `keyframes.frame0`, and gets 720p, 5 s and a picture unrelated to the keyframe). That call was NOT
changed: it belongs to the `/visualize` chain and waits for Elena's word.

**Update, same day (Elena: "Yes, fix it"), live 14:40 UTC, `bb0d742d`:** the base-video call now uses Luma's documented shape: `type:"video"`, `aspect_ratio`, `video{resolution, duration:"5s", loop, start_frame}`, the still sent as bytes. Free probes: `9s` is not a valid duration (only 5s and 10s) and 10s is refused together with a start frame, so a picture-to-video clip on Luma is 5 seconds. Price list for this request: 720p 100 credits per 5 s (what was billed all along), 1080p 400 credits. The default stays 720p; 1080p is one setting, on Elena's word. Not proven yet: a finished video whose first frame matches the still.

**Live since 14:05 UTC (`da8694b8`), Director's Cut functions only:**
- Luma request = `type:"video_edit"`, `source{url, media_type:"video/mp4"}`, `video.edit.strength` (flex_1),
  `video.start_frame` = the page's own still, sent as bytes (Luma answered 404 on an expired Replicate link).
  If Luma refuses the frame, one retry without it. The moderation-safe retry sends text only.
- Writer receives the page's still prompt; the fixed phrase list is gone; text ends at a sentence within 900
  characters (was 320, mid-word).
- A finished Luma cut is saved as `dcut-<page>-luma-<time>.mp4` (its link lives one hour).
- `scripts/atuona-pull-cuts.sh` copies cuts to drive D with md5 proof and never deletes; `scripts/sync-check.sh`
  reports a cut that is on Oracle only.

**Proven free** (credits 3143 before and after): field shapes, by probes whose source file answers 404 so no
edit could start. **Not proven yet:** a finished real edit. It needs one paid `/dcut` (price list: 360 credits
per 5 s at 720p, about $1.08).

## 8. Which model fits Elena's content (arthouse adult, underground, realistic people)

Her pages (read from the saved state, 7 Dec): interiors, clinics, night rooms, one or two people, faces and skin
close to the lens, slow breath, implied desire, illness, exile. Two things decide the engine: how real a person
looks when a still starts to move, and whether the engine refuses an implied-erotic frame.

**Realism, by public blind vote, image-to-video:**

| Arena, 1 Dec 2026, 2.7M votes | Artificial Analysis (no date shown) |
|---|---|
| 1 Gemini Omni 1.2 Flash 1510 | 1 Seedance 2.5 1163 |
| 2 Kling 4.0 1498 | 2 MAGI-2 1162 |
| 3 MiniMax H3 1495 | 3 Utopai X 1151 (no API) |
| 4 Seedance 2.5 1495 | 4 Boreal-H3 1144 |
| 5 Gemini Omni 1.1 Flash 1488 | 5 Seedance 2.0 1141 |
| 6 Wan 3.0 1483 | 6 Kling 4.0 1140 |
| 11 Grok Imagine Video 1.5 1453 | 7 MiniMax H3 1136 |

Luma ray-3.2, the first engine in the `/visualize` chain, is not in the top 15 of either board. Neither board
ranks "people" separately, and the top six sit within 30 points of each other: the boards say which engines are
in the first league, not which one wins on her footage.

**Adult tolerance** (Venice's own `uncensored` flag, catalog read 7 Dec): marked uncensored = Wan 3.0 family
(up to 4K, 30 s), MiniMax H3 family (H3 Max to 1080p), Wan 2.x, Longcat, Ovi. Not marked = Kling 4.0, Seedance 2.5,
Gemini Omni, Veo 3.1, Grok Imagine. Her own record agrees: 20 Sep, Seedance 2.5 flagged 1 of 3 and Flux 2 of 6;
6 Oct (film #9), Venice passed sensual-but-clothed frames that Replicate's Veo, Wan and Sora refused.

**Face held to the last frame** (her film #9 test, 6 Oct): Kling O3 4K and O3 Pro held it best; Veo 3.1 and
Wan 3.0 changed the woman. Kling 4.0 is the next generation of the winner. MiniMax H3 has not been tested on her
faces.

**Free Venice quotes, 5 s at 1080p, 7 Dec:** MiniMax H3 Max $0.62 · Wan 3.0 $0.85 · Gemini Omni Flash 1.1 $1.05
(6 s) · Kling 4.0 $1.47 · Seedance 2.5 $2.31 · Wan 3.0 Prime Pro $2.37.

**Verdict (evidence, not yet a test on her footage):**
- Implied-erotic pages: **MiniMax H3 Max** or **Wan 3.0** on Venice. They are the only first-league engines
  marked uncensored, so her real still can be the start frame and the softened keyframe is not needed.
  Watch Wan for face drift.
- Every other page with a person: **Kling 4.0** on Venice, the best record for keeping her heroine's face.
- Gemini Omni 1.2 Flash leads both vote boards for general quality and is the cheapest of the leaders, but it
  is Google's policy and the bot has 1.1; good for object, city and landscape pages.
- All of them are reachable with the Venice key already on the server. No new account is needed.

**Honest next step:** one page, her hardest shot, through MiniMax H3 Max, Wan 3.0 and Kling 4.0 from the same
still, judged by her on full-size face crops. About $3 in total at the quotes above.

Sources: arena.ai/leaderboard/image-to-video, arena.ai/leaderboard/text-to-video,
artificialanalysis.ai/video/leaderboard/image-to-video, api.venice.ai/api/v1/models?type=video (catalog and
quotes), docs.agents.lumalabs.ai/guides/videos/editing.

## 9. The chain after Elena's word (live 15:05 UTC, `c3371c09`)

Elena: "Kling to 4.0, Omni to 1.2 - update, the dead Veo step removed", then "put kling first if it fits best my content".

A plain `/visualize NNN` now asks: **Kling 4.0 → Luma ray-3.2 → Luma on Replicate → Gemini Omni 1.2 Flash → Seedance 2.5 → Runway Gen-4.5.**
`/visualize luma NNN` still starts with Luma. The Director's Cut (a Luma edit) runs after whichever engine made the base video.

Why Kling first, among the engines already in the chain: second of all engines in the Arena picture-to-video vote (1498, section 8),
and its previous generation held her heroine's face best in her own film #9 test. Not proven: Kling 4.0 itself on her footage.
Kling is not marked uncensored, so an implied-erotic still can be refused; the run then goes on to Luma, as before.

What Google offers instead of Veo 3.1 preview (shut down 22 Oct 2026): Gemini Omni Flash, which the chain already has (now 1.2).
Veo 3.1 as a finished product exists only on Google Cloud's Gemini Enterprise Agent Platform (`veo-3.1-generate-001`, 4/6/8 s, up to 4K),
a separate Google Cloud account; her current key answers "not found" for every Veo id. Nothing was opened there.

Price per 5-second base video: Kling 4.0 on Replicate about $1.18 at 1080p ($0.79 at 720p); Luma about $0.30 at 720p.
Two settings change this without a deploy: `KLING_VIDEO_RESOLUTION=720p`, `ATUONA_VIDEO_FIRST=luma`.

Found on the way: Google's prepaid balance is empty today (the bot's log: Gemini 402, "prepayment credits are depleted"),
so the Omni step fails until it is topped up; on Oracle the Veo step had already been skipped by an older setting.

## 10. First Kling 4.0 run, and the cut moved to Kling (live 15:53 UTC, `34e4d328`)

Page 100, 15:24-15:34 UTC. Elena: "video is better than director's cut - woman is more beautiful".
The base video was Kling 4.0 (1924x1076, 5.04 s, with sound). The cut was Luma `video_edit`, 360 credits.

Why the cut was worse (frames at start, middle, end of both files): Kling filmed the softened video keyframe, a close
shot. The Luma cut was anchored on the gallery still, a wide shot with a glass of water. It opened on the gallery still
and turned into Kling's framing with a different face. Kling held one woman through all five seconds.

Changed after her words ("maybe 8 sec is better? ... rotate kling and luma with their places, putting kling first ...
special effects ... surrealistic, impressionism"):

- **Length:** Kling base video 8 s (`KLING_VIDEO_SECONDS`, 3-30). About $1.88 at 1080p.
- **Cut order:** Kling 4.0 edit (same model, `base_video`, Replicate) -> Luma -> Venice. About $1.13 for an 8 s clip at 1080p.
  Venice quoted $1.78 for the same edit of a 5 s clip. `DCUT_KLING=off` puts Luma back first.
- **Luma's anchor:** the clip's own first frame, never a different picture.
- **Effects:** the writer now leads each cut with one named effect, turning between three registers:
  SURREAL (one impossible thing happens to the place, light or an object already there; the person stays real),
  IMPRESSIONIST (the air turns to paint, the person stays photoreal), FEVER COLOUR (flat hot colour, deep shadow, wet light).
  The effect is built from the poem's own images. Free preview for page 100: the printed numbers lift off the paper as
  green particles; the off-white wall dissolves into brushstrokes; the corridor burns in one hue.

Not proven: a finished 8 s video and a finished Kling cut. Both need one paid `/visualize`.

## 11. The painted woman, and effects as light (live 17:29 UTC, `01eb7e5f`)

First Kling 4.0 cut of an 8 s Kling video (page 100, 16:33-16:44 UTC). Elena: "the concept is good but the woman looks
painted like from a cartoon - the video should be realistic human".

What Kling did well: same framing, same pose, same woman, all 8 seconds, in 3 minutes.
What went wrong: that cut drew the IMPRESSIONIST register, written as "the air itself turns to paint: broken strokes of
colour". A video editor applies a style to every pixel. It cannot paint the room and photograph the person, whatever
the next sentence says. The bot also turned a painter's name into the word "painterly".

How Luma handled it in April (two results on drive D): both kept people real. Their directions were camera words:
"drain saturation", "cyan-green undertones", "16mm film grain", "halation", "lens breathing". The effect was light and
colour moving over a real scene: a blue night room turning to warm cream light, a glowing sea behind two real faces.

Changed, words only:
- Registers: SURREAL (an impossible event, filmed), BROKEN LIGHT (dappled, trembling light and reflections, heat haze,
  rippled glass), FEVER COLOUR (coloured light as from gels, neon or fire).
- The writer must describe something a camera could record on set and may not use painting or drawing words.
- `stripPaintWords()` removes such words from every direction whatever the writer wrote.
- Kling is told "Relight and grade ... live-action ... real skin", stated positively.

Order agreed with Elena if words are not enough: (2) give Kling the clip's first frame as a reference picture;
(3) Luma with face and pose controls for such pages. Not proven: a finished cut with the new words (`/dcut 100`, about $1.13).

## 12. The new cut, and how Arearea was really made (evaluation only, 18:08 UTC, no code changed)

Elena: "sent /dcut 100 - evaluate the new cut", then "deeply evaluate Arerea last film - how it was made - this is more or
less what i want - compare this dcut shot with it".

**The new cut** (`dcut-100-kling-1796666476848.mp4`, Kling 4.0 edit, 8.04 s, 1924x1076; on Oracle and on drive D, fingerprint checked):

- The paint is gone: walls, floor and door are photographed surfaces again. The words-only fix of section 11 worked for the room.
- The woman is still not a photographed person up close: smooth airbrushed skin, a heavy pink blush drawn on the cheek, hair as
  drawn strands. **The base clip already has that smooth skin** (same crop, same second); the cut inherited it and added the blush.
- The cut changed what it was told to keep: the slip dress became an off-shoulder satin shirt, a glass appeared on the rail,
  cracks appeared on the wall.
- The effect is weak: the corridor swells from dark green to a white wall and back, like a lamp turned up.

**How Arearea was made** (final = v17, 12 Oct, 2:49, 1920x1080; sources: `film9_stanza_work/arearea/arearea_plan_v1..v4*.py`,
`ghost.sh`, `grade_24b.sh`, `arearea_v2_render.sh`, `cut_v17_2026-10-12.json`, `AREAREA_NIIO_YOUTUBE_INSTAGRAM_KIT_2026-10-12.md`):

1. Research first (`AREAREA_RESEARCH_2026-10-11.md`): the painting's facts and her fragment #087.
2. **A photoreal still per shot, before any video.** Seedream v5 Pro (also GPT Image, Nano Banana) with the cast's reference
   portraits. The whole look is written into the still: black space, one or two burning colours as LIGHT on wet skin and a wet
   floor, the wardrobe, the pose, "real skin, sweat and water; heavy film grain; crushed blacks".
3. **Image-to-video once**, Kling O3 Pro, 10 s, with a movement direction (bodies always moving, handheld camera circling).
4. **Finishing on the laptop with ffmpeg, $0, no AI**: deeper blacks, crimson in the shadows, halation (highlights bloom),
   afterimage, grain, vignette, the glitch, the typed stanza, the narrator, the music.
5. Four rounds in one day on her notes (gallery wall "ugly" -> living night -> "more seductive, more movement" -> the dance).

**The difference.** Arearea never re-filmed a finished clip with a second model. The Director's Cut does exactly that
(video-to-video): the model redraws every pixel, the face included, so each pass moves the woman further from a photograph.
Measured on single frames (0-255): Arearea is dark with true black (mean brightness 32-49, darkest tone 5-6, colour strength up
to 19); the new cut is a bright even green (mean 61-109, darkest tone 27-41, colour strength 10-15).

**Free proof made the same hour** (laptop ffmpeg, the `grade_24b.sh` / `ghost.sh` recipe applied to the 8 s Kling base, no model):
mean brightness 29-44, true black, her face exactly as Kling filmed it. It gives Arearea's depth, not Arearea's staging: the
colour, wardrobe and movement of Arearea were decided in the still, so they cannot be added after the clip exists.

corrects: "step 2: give Kling the clip's first frame as a reference picture" (section 11) - was the next step, now not
recommended, because the first frame already carries the smooth skin (face crop of the base, 7 Dec); a reference that is itself
smooth cannot make the cut more real.

Open, Elena's call (nothing built): make the Director's Cut the free finishing pass over the Kling base (the Arearea recipe),
and move the effect registers (SURREAL / BROKEN LIGHT / FEVER COLOUR) into the still and the movement direction, where Arearea had them.

## 13. The Arearea way, built into /visualize (live 18:33 UTC, `9c53fa0d` + `b5e1b1d7`)

Elena: "Yes ... adapt the maximum of those brilliant accomplishments that were in Arearea ... do not erase, wipe, or destroy
what we have already done those 2 days ... golden middle ... maximum human, realistic, moving videos, not just sitting, not
just walking, but movement, live movement, juicy videos with surrealistic, impressionistic effects ... bonded to my true poetry."

**Why the clips sat still.** The motion anchor sent to every engine asked for "stillness" and "Subtle motion only", and the
motion writer was told "Describe ONLY subtle motion: moonlight drift, linen breathing". Arearea's shots were directed the
other way ("the bodies always moving").

**What changed (words and one free step; no model, order or request shape of the video waterfall was touched):**

1. **Director's Cut = free finishing pass, asked first.** New file `src/atuona-dcut-finish.ts`: ffmpeg on Oracle grades the
   base video with the Arearea recipe (`ghost.sh`, `grade_24b.sh`): true black, colour in the shadows, glowing highlights,
   an afterimage on what moves, grain. No model runs, so the face, dress and room stay as filmed. Three looks named like the
   effect registers: SURREAL (a cold second self 0.42 s behind, long afterimage), BROKEN LIGHT (wide warm bloom, colour split
   on edges, shimmer), FEVER COLOUR (crimson light rising from the floor, heartbeat pulse). Saved as `dcut-<page>-finish-<time>.mp4`.
2. **The paid edits are unchanged behind it.** After `/visualize` they run only if the finishing pass fails. On command:
   `/dcut ai 100` (Kling 4.0, then Luma, then Venice). `/dcut 100` is the free pass; `/dcut 100 surreal|light|fever` picks the look.
   A failed free pass on `/dcut` stops and spends nothing.
3. **One effect register per page**, chosen in turn at `/visualize` and stored on the page (`effectRegister`): the still,
   the movement and the cut all work under it.
4. **The still** is written "the Arearea way": a photograph of real people (pores, sweat, grain, true black), the body
   caught mid-movement in an action taken from the poem's own verbs and images, the effect physically in front of the
   camera, one or two burning colours against black, full body or medium-wide, no black bars, no artist names.
   The softened video keyframe is told to keep all of that.
5. **The movement** direction: one continuous action, the face alive, a handheld camera moving with the body, the effect
   moving across skin and floor; the writer now sees the still it must move. The anchor says "the body is alive and always
   moving". Kling 4.0 receives up to 900 characters of it (was 350).
6. One word in the old canon: "rendered with painterly reverence" became "photographic reverence".

**Switches (Oracle `.env`, no deploy):** `DCUT_FINISH=off` puts the paid edits back as the automatic cut;
`ATUONA_MOTION=subtle` brings back the quiet anchor and brief, kept word for word in the code.

**Proof (all free):**
- `node scripts/test-atuona-video-pins.cjs`: 46 checks pass.
- The three looks ran on Oracle's own ffmpeg on the saved page-100 base (1924x1076, 8.04 s): 27 to 29 s each, about 13.4 MB each.
- Face crop, base against SURREAL and FEVER COLOUR: the same face, dress and hand, only graded.
- Text preview on page 100 ("Blanc cassé"): the woman is now caught mid-turn standing with the paper held by its corner,
  real pores and sweat, the broken-white light on her; the movement has her rising, turning, crossing to the lens, the camera orbiting.
- Oracle: `dist/atuona-creative-ai.js` md5 `2592b9cf74429f96e60a406cc7991ea6`, `dist/atuona-dcut-finish.js` md5
  `b85888b26f5c655c535f4ad5de6c298c`, both equal to the laptop build; start 18:33:07 UTC after file 18:33:04; restarts 21.
  Backup of the file before this change: `dist/atuona-creative-ai.js.bak-20261207-arearea-way`.

**Not proven:** a finished video made with the new words. It is paid and hers to order (`/visualize 100`: new still, 8 s
Kling base about $1.88, then the free cut).

**Found on the way:** the page-100 base has a black band along its top edge (about 7 % of the height, brightness 16); it
came with the base, the Kling edit had filled it in. New stills are told to fill the frame. `scripts/test-atuona-image-pins.cjs`
fails 5 checks; it failed the same 5 on the code before this change (`2b2136d8`), so it is an older stale test, not touched.

## 14. Menu audit, and the three looks listed (live 18:53 UTC, `714910e7`)

Elena, with the menu pasted: "check that this menu contain all actual valid working commands ... there is no additional commands with light".

- **Added to the menu:** `/dcut 100 surreal`, `/dcut 100 light`, `/dcut 100 fever` (the command already understood them; the menu did not show them).
- **Commands:** all 55 commands in the menu have a handler in the code (54 in `src/atuona-creative-ai.ts`, `/channel` in `src/atuona-channel.ts`).
  Handlers not in the menu, on purpose: `/start`, `/menu` (the menu itself), `/directorscut` (second name of `/dcut`), `/announce`.
- **Engine words:** all 15 `/visualize` words and all 15 `/imagine` words resolve to a pinned model. Read-only check on Oracle the same
  minute: every Replicate model (18) answers that it exists; the 4 Venice words point to 3 models that are in Venice's own list; the keys for Luma, Google,
  Runway, Venice, DeepSeek and Replicate are on the server.
- **What "exists" does not prove:** that a paid run succeeds. Nothing paid was fired. Known from today's log and already said by the menu:
  Google's prepaid wallet answered 402 (so `/visualize omni`, `/visualize veo`, `/imagine omni` wait for a top-up; Veo itself was shut
  down by Google), `/post` has no Instagram or YouTube key, `/import_backup` only shows the steps.
- **First real use of the free cut:** Elena's `/dcut 100` at 18:51 UTC, log line
  `✅ Director's Cut ready via finishing pass (FEVER COLOUR, free)`, file `dcut-100-finish-1796669443737.mp4`, 13.4 MB.
- Oracle: `dist/atuona-creative-ai.js` md5 `d580d0b88b572ee9663573d6ab9f9438` = laptop build; start 18:53:22 UTC after file 18:53:19;
  restarts 22; backup `.bak-20261207-menu-looks`. The deploy gate this time exits by itself when a job runs or a fingerprint differs.

## 15. "Are they the best existing now? What about Seedance?" (answer only, 19:05 UTC, no code changed)

- Luma, Google, Runway, Venice, DeepSeek and Replicate are the SHOPS (where the keys are). The models are what matters.
- **Seedance is already in the bot**: `/visualize seedance NNN` and step 5 of the default chain, pinned `bytedance/seedance-2.5`.
  2.5 is the newest: Replicate answers 404 for seedance-3, -3.0, -3-pro, -2.5-pro (read 7 Dec); a web search the same hour found no later release.
- Newest of each pinned leader, read on Replicate 7 Dec: Kling 4.0 (no 4.5, no 5), Gemini Omni 1.2 Flash, Seedance 2.5, Luma ray-3.2 (no ray-4).
- **One gap:** MiniMax H3 (first league on both vote boards, section 8; marked uncensored on Venice) exists on Replicate as
  `minimax/h3` (134,717 runs) but the bot's `hailuo` word still points to the older Hailuo 2.3. Not changed: its input shape has not been read.
- Seedance for her pages: first on Artificial Analysis image-to-video, fourth on the Arena (section 8); native sound, takes up to 30 s.
  Against it, from her own record: it flagged 1 of 3 sensual frames on 20 Sep, it was the dearest of the leaders on Venice's quote
  ($2.31 against Kling's $1.47 for 5 s), and it has never been tested on her heroines' faces. Since 18:33 UTC it receives the
  live-movement anchor like every engine, but only 350 characters of the direction (Kling 4.0 gets 900).

## 16. `hailuo` runs MiniMax H3; Seedance reads the whole direction; menu and wallets checked (live 20:00 UTC)

Elena: "point the hailuo word at MiniMax H3 and give Seedance the full movement direction too - sure, do that. then provide me the
links for topping up credits ... then make sure menu of the bot contain all commands, all actual, nothing wiped".

- **`/visualize hailuo NNN` now runs `minimax/h3`** (`39cf2a92`). Its input format was read from Replicate first: it calls the
  start picture `first_frame_image` like Hailuo 2.3, but the shape of the frame is `ratio` (sent as `adaptive`) and the sizes are
  written `768P` and `2K`. Sent: 8 seconds at 2K, about $1.04 a video. `H3_VIDEO_SECONDS` (4 to 15) and `H3_VIDEO_RESOLUTION=768P`
  change that on Oracle with no deploy. The words `minimax` and `h3` run it too.
- **Hailuo 2.3 was kept**: it is the new word `/visualize hailuo23 NNN`, sent exactly what it was sent before (6 s, 768p, $0.28).
  `HAILUO_REPLICATE_MODEL=minimax/hailuo-2.3` also points the `hailuo` word back, with the old fields.
- **Seedance 2.5 reads 900 characters of the movement direction** instead of 350. The default chain and the backup chain were cutting
  the direction to 380 characters before Seedance ever saw it, so both now hand over the uncut text and Seedance cuts it itself.
  The same in the backup chain for Kling. H3 reads 900 too; Sora, PixVerse, HappyHorse and Hailuo 2.3 keep the 350 they were tested with.
- **Menu** (`857fad08`): `/announce` (a working command since `870d7ae5`) was not listed; it is now. Every registered command is in the
  menu except `/start`, `/menu` (the menu itself) and `/directorscut` (second name of `/dcut`). Against the menu as it was before
  these two days (`7d892f63`, 26 Nov): 0 commands missing, 0 menu lines missing; added: five `/dcut` lines, `/visualize hailuo23`, `/announce`.
  A test now fails if a working command is left out of the menu.
- **Wallets and top-up links**: `docs/atuona/2026-09-22_MODEL_AUDIT_AND_TOPUPS.md` section 8.
- **Not proven:** a paid H3 video and a paid Seedance video. Nothing paid was fired. Seedance has no success line in the current log;
  it sends `aspect_ratio: '16:9'` with a start picture, which its page allows for a single start picture (only first-and-last-frame
  needs `adaptive`), but no run of ours confirms it.
- Proof: `node scripts/test-atuona-video-pins.cjs` 63 pass. Oracle `dist/atuona-creative-ai.js` md5 `3fee348c14b1d18d485630ea357d86d6`,
  `dist/atuona-video-pins.js` md5 `58466acdb11d5e0184e4f8531c702e06`, both = laptop build; start 20:00:15 UTC after file 20:00:08;
  restarts 24; backups `.bak-20261207-h3` (the files before this change) and `.bak-20261207-menu-announce`. Result line: Telegram's own
  answer to getMyCommands lists `...|happyhorse|hailuo|hailuo23|venice|venice18|deepseek` under `/visualize`, 21 commands.
