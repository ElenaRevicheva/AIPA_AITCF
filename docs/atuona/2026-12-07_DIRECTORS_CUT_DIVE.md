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
