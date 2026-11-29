# EspaLuz: how many real people, and why none of them pay (29 Nov 2026)

Elena asked: "where exactly did you find this, in real logs?" Everything below was read live on 29 Nov 2026,
read-only, from the sources named in each line. No phone numbers, emails or message owners appear here.

## 1. Real people: 51, not 71 (my earlier count was wrong)

Source: `~/cto-aipa/data/espaluz-truth.json` on Oracle, written hourly by `scripts/espaluz-truth-sync.py`
(cron `53 * * * *`). It reads every store (3 Postgres DBs, the bots' JSON files, Supabase web accounts) and checks
payments with PayPal's own API and PagueloFácil operation codes. Snapshot `checked_at 2026-11-29T16:53 UTC`.

| Step | Count | How it was found |
|---|---|---|
| People the job calls "real" | 305 | `summary.real_people` |
| Minus synthetic WhatsApp/Telegram ids (`9990000…`, `99990000…`) | −234 | id patterns from `EspaLuzWhatsApp/scripts/synthetic_families.py` line 300 |
| Minus web accounts that belong to synthetic families | −20 | they are `f<hash>@family.espaluz.lat` accounts made by the `kids-memory` function when a bot user opens the web app; Supabase `connected_bots` maps all 20 to synthetic Telegram ids |
| **Real people** | **51** | 36 WhatsApp · 9 Telegram · 6 web |

The 29 Nov re-evaluation said 71: it removed the synthetic ids but missed the 20 web twins. Corrected there.
The truth job itself has the same two blind spots (a fix waits for Elena's yes).

## 2. What those 51 did

Same snapshot:

- **Paid:** 0. 50 `not_paid`, 1 `unverified_claim` (a bot file says "active", no PayPal id or receipt behind it).
- **Messages sent:** 16 sent none, 24 sent exactly one, 11 sent two or more. Most ever by one person: 10.
- **Came back:** 43 of 51 were never seen after their first day. 4 came back a week or more later.
- **Reached the paywall:** 3 wrote anything after their 7-day trial ended.
- **Active in the last 30 days:** 13.

## 3. What the chats show (Twilio's own WhatsApp record, both directions)

Read with Twilio's message API, filtered per number (the same read-only method as
`EspaLuzWhatsApp/scripts/checks/wa_conversation_log.py`). 28 of the 36 WhatsApp people still have a Twilio record.

- The first messages are greetings or "what is this": "Hola", "Hi", "What do you tutor?", "What do you do",
  "¡Hola! Quiero más información" (8 people wrote exactly that on 30 Jun – 1 Jul, which looks like one ad or link
  with a pre-filled message), one in Portuguese, one person looking for a sailing tour.
- **The bot answers every one of them with the same canned welcome, never with an answer to the question.** In the
  first 2 minutes it sends 2–3 long messages: median **2,764 characters**, up to 5,933 (a mode menu with dividers,
  "7 days FREE", "Coming soon" lines).
- WhatsApp marks **84 of those 100 welcome messages "read"**. People read the wall and left: only **7 of 28** wrote
  a second message.
- One person sent a photo as their first message and got "Could not download the image".

## 4. So why don't they pay

The price is not the reason. Almost nobody stays long enough to see a price.

1. **First reply, not price.** 43 of 51 people leave on the first day, and only 3 ever reached the end of the
   trial. A question ("what do you do?") gets a menu instead of an answer.
2. **The wrong people arrive.** Most first messages are curious clicks ("more information", a sailing tour),
   not the target family settling in Latin America with a concrete need.
3. **Paying is hard for the few who get there.** After paying on PayPal, the family must send their email or
   subscription ID back to the bot (`espaluz_bridge.py` lines 4029, 4052, 5295).

Not checked here: the 9 Telegram and 6 web people's chats (Telegram logs on Oracle, web in Supabase), and the 8
WhatsApp people with no Twilio record left.

## 5. Fixes (each needs Elena's yes; nothing was changed)

- First reply: answer the person's actual message in 1–2 short lines, then ONE question about their situation.
  The menu only on request.
- Truth job: exclude synthetic ids and their `@family.espaluz.lat` twins so the hourly count says 51, not 305.
- The PayPal unlock step (item 4 of the re-evaluation's §5 list).
