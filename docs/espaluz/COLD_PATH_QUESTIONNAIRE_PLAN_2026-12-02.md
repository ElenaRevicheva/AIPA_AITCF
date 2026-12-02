# EspaLuz cold path: menu + "About your new life" questionnaire on WhatsApp and Telegram (2 Dec 2026) - PLAN, waiting for Elena

Elena (2 Dec): a cold newcomer ("Hola", "What do you do?") gets an appropriate answer (fixed 2 Dec, defects 1,2,3,5),
then must be GUIDED: the existing menu (do NOT touch it) and, in the first messages, the same questionnaire the web app
has. Check what exists first; connect pieces, touch surgically.

## What exists today (checked 2 Dec, read-only)
| Piece | Where | State |
|---|---|---|
| Web questionnaire "About your new life" | ascent `src/components/dashboard/FamilyProfileDialog.tsx` | 18 questions, one per screen, options in EN/RU/ES + a typed answer, only the first needed, saved values in English, stored as `learning_sessions {event:'family_profile'}` |
| Bots READ those answers | both `espaluz_enhancements.py` `profile_line()` / `profile_country()` | works only for a bot user LINKED to a web family (kids-memory `connected_bots`) |
| Bots WRITE answers | `profile_fill()` -> kids-memory `profile_fill` | **linked users only** (`linked:false` otherwise -> dropped) and only 10 of the 18 keys (country_now, country_from, native_language, moved_when, household, spanish_feel, miss_most, work, profession, learn) |
| Bots ASK the questionnaire | - | **nowhere.** The reply prompt may ask ONE missing question "lightly" per conversation |
| Telegram's own setup | EspaLuzFamilybot `main.py` ONBOARDING_MESSAGES | country -> name -> role -> partner -> children (its own questions, not the web ones) |
| WhatsApp setup | EspaLuzWhatsApp | none since 23 Nov (country "comes up in conversation") |
| Bot-only family record | both `espaluz_enhancements.py` `heart_language.json` (`platform:id` keys) | exists for heart language + settle path; the pattern to reuse for bot-only answers |
| Menu | both bots | exists, NOT touched |

## Proposed connection (no new service, no new table)
1. **One question list, twin of the web dialog** (same keys, same EN/RU/ES words and options, saved values in English) in
   the shared `espaluz_enhancements.py` - the TWIN convention both bots and the web already follow.
2. **Answers saved twice:** `profile_fill` (reaches the web family when linked) + the bots' own record (same file pattern
   as `heart_language.json`), so a bot-only family keeps its answers and `profile_line` reads them.
3. **First reply to a newcomer** = the answer to what they wrote + one short closing block: question 1 of the
   questionnaire with numbered options, "escribe menu para ver todo lo que hago", "luego para seguir después".
4. **Each next message:** a number or a typed answer -> saved, next question. A real question -> answered, the
   questionnaire waits (the same rule as the 2 Dec Telegram fix). "luego/later/skip" -> stops; it resumes where it stopped.
5. Telegram: decision below. Menu, map, price line, voice note: unchanged.
6. Optional, separate: kids-memory `profile_fill` accepts the 8 missing keys (Supabase function, ascent push + version check).

## Decisions (Elena, 2 Dec: "Yes, build it this way")
- Telegram keeps country + name; then the menu and the web questions REPLACE role/partner/children (old steps kept for
  anyone already mid-way). "Where is home now?" is pre-filled from the country step.
- All 18 offered, one per message; "luego / later / потом" pauses, "seguir / continue / продолжить" resumes where it
  stopped, "siguiente / next / дальше" skips one. The family question is not asked of a couple or someone on their own.

## Built and live (2 Dec ~15:40 UTC)
- Shared `espaluz_enhancements.py` (both bots, byte-identical): `LIFE_QUESTIONS` (twin of the web list) + `life_take`,
  `life_offer`, `life_start`, `life_after_reply`, `life_answers`. Answers in `heart_language.json` key `<platform>:<id>:life`
  + `profile_fill` (linked families). `profile_line` / `profile_country` read them; web answers win.
- Side effects reuse the menu's own switches: the learn answer -> `learn_switch`; Russian heart language ->
  `set_heart_language`; children typed as "Sofia 8, Marco 5" -> `add_family`.
- WhatsApp `espaluz_bridge.py` (commit `690b138`): newcomer marked at the welcome; "Hola" -> short menu + Q1; any other
  first message -> answer, then short menu + Q1. Telegram `main.py` (commit `ae7f7af`): name step -> greeting + short menu + Q2.
- Known trade-off: the cold-door test's rule A ("no menu in the first turn", <= 1,500 characters) now conflicts with
  Elena's decision; the test needs her call before its next run is read as a regression.
- Still optional: kids-memory `profile_fill` accepts only 10 of the 18 keys, so a LINKED family's chat answers for the
  other 8 reach the bots' replies (local record) but not the web dashboard.

## Verify
Cold-door runner (`scripts/synthetic_cold.py`) + path families (`synthetic_families.py`, must stay >= 8/10) + one linked
test family to prove the answers reach the web dashboard.
