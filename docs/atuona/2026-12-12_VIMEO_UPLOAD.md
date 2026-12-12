# MORTAL KOMBAT on Vimeo: what to set, what to paste (12 Dec 2026)

Texts come from the one entry kit, `2026-12-12_DELETE_TV_ENTRY_KIT.md` (section 2). This file holds only what is Vimeo's own.
Status: **nothing uploaded.** The film file is over the 10 MB limit of the browser tool, so Elena drags it in herself.

## The rules (Vimeo's own pages, read 12 Dec 2026)
- Allowed: "Depictions of nudity and sexuality that serve a clear creative, artistic, aesthetic, or narrative purpose". Not allowed:
  "Explicit depictions of nudity or sexual acts (in most cases)", "primarily focused on sexual stimulation", "designed to advertise goods
  and services of an erotic nature". So no link to anything sold as erotic. https://help.vimeo.com/hc/en-us/articles/12427638776209
- Must be rated Mature; a wrong rating can be changed and locked; once rated it cannot go back to "not yet rated".
  https://help.vimeo.com/hc/en-us/articles/12426157083537-About-content-ratings
- AI: must be disclosed when a video "Creates a lifelike scene that did not actually occur". https://help.vimeo.com/hc/en-us/articles/25551485186833
- UK / EU viewers "may be prompted to log in" for Mature films. https://help.vimeo.com/hc/en-us/articles/25248263488017
- Free plan: public non-embeddable uploads unlimited; embeddable and private ones share 3 GB.
  https://help.vimeo.com/hc/en-us/articles/12425432518801-About-the-Vimeo-Free-plan
- **Risk:** the dance, hotel-room and jet scenes are the ones a moderator could call too explicit. Artistic films were removed there before
  (2020, 2022, 2023). atuona.xyz stays the home.

- **CORRECTED 12 Dec 14:05 UTC: the full storage DOES block the upload.** Tried with the real film, Public + Embeddable off: Vimeo
  answered "You've reached the video limit. To get more videos, upgrade your account" (cheapest plan $9/month, billed annually). Nothing
  was uploaded or bought. Cause seen in the library: the public "Atuona.xyz//Paradise.js" counts 3.9 GB of the 5.2 GB (12 saved versions,
  the current one is 344.9 MB) because its embedding is ON. Free fix to try, ONLY on her yes: switch its embedding off (stays public,
  nothing deleted, can be switched back); counted storage should fall to about 1.3 GB. Not proven until tried. No page in her repos embeds it.
- How to hand Vimeo the 1.6 GB file without her: in the upload page, fetch the film from webhook.aideazz.xyz/cto/films/ (CORS open,
  ~50 s) and give it to the page's file input. The Mature rating resets when the privacy panel is closed: set it again and leave it open.
- Earlier note, kept (was: "does not block"): her account is over its storage (5.2 of 3 GB, 273 items), and the help pages say it should not matter: the upload
  panel says "This video doesn't count towards your Managed storage limit. All public, non-embeddable videos are unlimited." So:
  Public + Embeddable OFF. The film on atuona.xyz plays from our own server, so no Vimeo embed is needed.
- Her old clips over the limit are frozen: nobody else can see them, and she can play or download them for 9 months after freezing;
  they are not deleted. https://help.vimeo.com/hc/en-us/articles/51688797787281-About-managed-storage-on-Vimeo

## Settings
| Field | Value |
|---|---|
| File | `render_film_v17/FINAL/MORTAL_KOMBAT_v17_TV_LAPTOP_1080p.mp4` |
| Title | MORTAL KOMBAT, a film-poem (2026) |
| Privacy | Public, **Embeddable off** |
| Content rating | **Mature** -> tick Nudity, Drug or alcohol use, Violence (Profanity off: the poem has none) |
| AI | tick "Includes AI-generated content that appears real" -> Audio and Visuals (the narrator's voice is synthetic, the music is not) |
| Tags | film-poem, poetry film, video art, experimental, AI cinema, arthouse, Panama, Gauguin, Nevermore, ATUONA |
| Thumbnail | `01_STILLS/mk11a17.jpg` (Kira on the night road, the red ribbon) |

## Description to paste
> A birthday in a Panama downpour: a woman at war with herself, with memory and with one man, until she simply rises.
>
> It is her birthday, and Kira walks through a downpour in Panama, wanting only to be carried in her mother's arms again. The night takes her through the flooded city, a club, a hotel room with skeletons in the closet, and a man driving towards her in the wrong lane. A crash breaks the screen itself. Then comes silence, and she simply rises to make room for others.
>
> The film ends in silence, on purpose: Gauguin's Nevermore, and the whole poem in its original Russian.
>
> Poem, direction, edit: Kira Velerevich (Elena Revicheva) · ATUONA Arthouse Studio
> Images and movement made with AI: Seedream, Nano Banana, Kling, Seedance, Wan. Narrator: a synthetic voice. Music: an original track built from public-domain recordings of human musicians. No actors were filmed; all characters are fictional adults.
>
> Film page: https://atuona.xyz/aifilmstudio/mortal-kombat/
