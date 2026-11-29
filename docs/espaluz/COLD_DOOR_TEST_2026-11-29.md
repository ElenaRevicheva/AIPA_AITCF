# EspaLuz COLD door: 0 / 12 strict passes (29 Nov 2026, 18:3x-19:03 UTC)

Why this test: the 23 Nov strict families (8/10) always tapped a landing PATH BUTTON first. Real people arrive cold (film, ad,
search) and type "Hola" / "What do you do?" with no path (aideazz-private-docs `docs/02-portfolio/EVAL_2026/espaluz/ESPALUZ_REAL_USERS_AND_WHY_NO_PAYERS_2026-11-29.md`).
Runner: EspaLuzWhatsApp `scripts/synthetic_cold.py` (`02b1b2b`), run 1012, live bots, synthetic ids only, replies never
delivered. Raw results: Oracle `~/_session-backups/synthetic-cold-2026-11-29T1903.json`.

| Newcomer (first message) | WhatsApp | Telegram (plain /start, then the message) |
|---|---|---|
| Daniela "Hola" (es) | FAIL 5/10 · 1,765 chars · price + MENU + voice + token link | FAIL 2/10 · "I didn't recognize Hola as a country" |
| Rosa "¡Hola! Quiero más información" (es, the ad text) | FAIL 3/10 · translation line "In English you'd say…", vague | FAIL 2/10 · treated as a country name, English form |
| Mike "What do you do?" (en, Costa Rica) | FAIL 4/10 · "your friend for life in Panamá" (wrong country) | FAIL 3/10 · "En español se dice: ¿A qué te dedicas?" + Panama |
| Sarah "Hi, what do you tutor?" (en, Mexico) | FAIL 4/10 · price first, never says what it tutors, Panama | FAIL 4/10 · 2,501 chars, /start dump + country form, Panama |
| Olga "Что это за бот?" (ru, Argentina) | FAIL 4/10 · 3-language price line, "живёшь в Панаме", 🇵🇦 stays after correction | FAIL 6/10 · recovers after correction |
| Joana "Olá, como funciona?" (pt) | FAIL 4/10 · Portuguese ignored, EN translation line | FAIL 7/10 · useful, but 1,734 chars |

## The failures, ranked (each seen in many runs)
1. **Panama assumed for everyone.** A newcomer with no known country is told about life in Panamá ("¡Qué xopá!", 🇵🇦) - Costa
   Rica, Mexico, Argentina personas all hit it; the critics call it a dealbreaker.
2. **Telegram cold /start = two walls + a country FORM.** The map/commands dump and "where are you located?" come before the person
   says anything, and the person's first real message is parsed as a country ("I didn't recognize Hola as a country"), in English.
3. **WhatsApp "Hola" gets the command MENU** (greeting = help word) on top of the price line, the answer, a voice note and a
   class link with a long token that looks like phishing.
4. **Price before any answer** (the 23 Nov welcome line) - "sold to before greeted".
5. **Translation lesson on a cold first message** ("In English you'd say…", "En español se dice…") - reads as a broken bot, and
   on Telegram it REPLACES the answer to "What do you do?".
6. **Walls and language:** bilingual doubles of every sentence, 1,100-2,500 characters, Portuguese ignored, trilingual price line
   to a Russian speaker.

## ~~Fix plan (first draft)~~ SUPERSEDED - it removed the map, menu and questionnaire, which are Elena's built design. Use the "Deep evaluation" section below: fix only the 5 defects.
"Cold first contact" = a brand-new person with no path code:
- First answer = what they asked, in THEIR language, <= ~600 characters, ending with ONE question: which country they live in
  and what they need. No price, no menu, no voice note, no class link, no translation line in the first two turns.
- Never assume a country: no Panamá words or flag until the person names a country (number prefix only when it is a LatAm one).
- Telegram plain /start: two short lines in the user's Telegram language + the same one question; no map dump, no country form;
  a free-text answer is never parsed as a country unless it is one.
- The price line moves to the second reply (still honest, still the same words).
Then re-run `synthetic_cold.py` (target: >= 10/12 strict) and the 23 Nov path families (must stay >= 8/10).

## Deep evaluation against what is ALREADY built (Elena: "we fixed exactly this thousands of times - evaluate deeply")
The cold-arrival design EXISTS and is NOT to be rebuilt: the EspaLuz map at first contact (12 Nov, both bots), the short
menu by default (19 Nov, both bots), the welcoming questionnaire (Telegram onboarding: country -> name -> ...; web
questionnaire answers reach the bots since 15 Nov), path arrivals that skip all of it (19-23 Nov, 8/10 strict).
The 0/12 comes from DEFECTS inside that design, not from a missing design:
| # | Defect (code) | Built design it breaks |
|---|---|---|
| 1 | Telegram questionnaire, country step: any non-country text -> English "I didn't recognize 'Hola' as a country", the question is dropped (`main.py` ~7044). WhatsApp got this fix on 18 Nov ("a stranger's question during setup is answered") - the Telegram twin was never made. | "a newcomer may type any word and still gets clear guidance" |
| 2 | Telegram map + questionnaire are English-only (`ONBOARDING_MESSAGES`, `espaluz_map_text`), whatever the person writes or their Telegram language. | bilingual / their language |
| 3 | WhatsApp: no country asked (country "comes up in conversation" since 23 Nov), but every prompt falls back to `detected_country or "panama"` (`espaluz_bridge.py` 2489, 2525, 2798, 3001, 3010, 3078, 3545). | "never assume" - Costa Rica / Mexico / Argentina families told about Panamá |
| 4 | WhatsApp "short" menu = 19 lines, 1,321 characters (measured 29 Nov) - a full phone screen on a single "Hola". | "a clear, short menu" |
| 5 | The bilingual teaching line ("In English you'd say…", "En español se dice…") fires on a cold greeting / a meta-question ("What do you do?") and on Telegram replaced the answer. | teaching stays (feedback_espaluz_bilingual_teaching_stays) - but not on "what is this?" |
Design choices the strict critics disliked but that are Elena's to decide (NOT defects): price line first (23 Nov), voice
note + class link on the first answer, the map on first contact.
