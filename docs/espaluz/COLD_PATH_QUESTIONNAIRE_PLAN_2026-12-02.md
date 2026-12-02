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

## Decisions for Elena
- Telegram already asks country, name, role, partner, children. Replace role/partner/children with the web questions
  (no question asked twice), or ask the web questions after them?
- All 18 questions in a row (skippable at any point), or the first few now and the rest later in conversation?

## Verify
Cold-door runner (`scripts/synthetic_cold.py`) + path families (`synthetic_families.py`, must stay >= 8/10) + one linked
test family to prove the answers reach the web dashboard.
