# Short interview: design

Date: 2026-12-07. Branch: `feat/short-interview`. Builds on `2026-12-07-interview-app-design.md` (the app is deployed as v1).

## Why

Accountants feel a 20-minute interview wastes their time, so Ramin avoids asking, and the go/no-go check (after 5 and 10 interviews) never starts. The fix is a small ask: "5 minutes of your expert advice". People say yes, and Ramin actually has the conversations. The app must make a 5-minute conversation easy to run and still collect what the tally needs.

## Goals

- Openers ask for 5 minutes of expert advice, not 20 minutes.
- The interview tab puts the 5 short questions first, so Ramin can run a 5-minute conversation top to bottom.
- The other 13 questions stay one tap away for when the person has time.

## Anti-goals

- Anything that makes the go/no-go rule unreliable. The short set must still fill `pain_rating` (Q14, with the example from Q9) and `pilot_interest` (Q16).
- Extra steps during the conversation: no mode to pick, no new taps before the first question.

## Non-goals

Voice notes, a gift up front, a short/full switch, a CSV column saying short or full, changing the tally, CSV format, stored data shape (`v: 1` stays), Q16's pitch text, or the empty state and summary tab.

## Approaches

Ramin's pick, in order: a 5-minute ask, over voice-note answers, a gift first, or offering a test.

Layouts (mockups in `artifacts/short-mode-mockups/`):
- **A, picked** (`a-short-first.html/.png`): a «۵ دقیقه‌ای» section with the 5 short questions on top, then the other 13 in a closed «اگه وقت داشت» section. One list, no switch, so nothing to do before the first question.
- B, rejected (`b-toggle`): a «کوتاه | کامل» switch. One more control and one more state to get wrong mid-conversation.
- C, rejected (`c-badges`): tags on the 18 in kit order. The short questions stay scattered, so Ramin has to hunt for them.

## Design

Calls marked **(orchestrator call)** were made by the orchestrator, not Ramin; Ramin can correct them.

### Question order and key set

- Short set, in asking order: **Q14 → Q9 → Q16 → Q17 → Q18** (Q18, referral, is the closing line). Original numbers stay on every row and sheet. (Ramin)
- Display order: those 5, then the other 13 in kit order (1-8, 10-13, 15). Put the short list once in `data.js` (e.g. `SHORT = [14, 9, 16, 17, 18]`) and derive the full order from it.
- Key questions become **14, 9, 16, 17**: set `key: false` on Q5 (`data.js:115`). Q18 stays non-key. (orchestrator call)

### Logic (`logic.js`)

- `emptyKeys` (`logic.js:120`) returns empty key questions in display order, so the finish dialog (`finishInterview`, `app.js:252-253`) lists «۱۴، ۹، ۱۶، ۱۷». (orchestrator call)
- `keyHints` (`logic.js:122-124`) today flags an empty key question when a question with a higher number has a note. Change "later" to mean later in display order. The trigger stays "a later question has a note", as today. (orchestrator call)
- `isFilled`, `isHit`, `tally`, `buildCsv` do not change.

### Interview tab (`renderInterview`, `app.js:407-457`)

Replace the group loop (`app.js:432`) with:

1. **«۵ دقیقه‌ای» section**: a header with live progress «N از ۵» (count of short questions where `isFilled` is true, Q18 included), then the 5 rows in asking order, using `rowHtml` as is. (orchestrator call)
2. **Bottom «پایان»**: once all 5 short questions are filled, show a «پایان» button right below Q18, in thumb reach. It does the same as the header «پایان» (`finishInterview`); the header button stays. Not shown when editing a past interview (that screen has «تمام» instead). (orchestrator call)
3. **«اگه وقت داشت» section**: a `<details>` (same look as «قبل از شروع», `styles.css:48-52`), closed by default. Inside: the 13 rows under the kit's group headings, in original order. Skip a group with no rows left (group 6 is all short). (orchestrator call)
   - It renders open when any of the 13 has a note, so old 18-question interviews never hide answers. Notes only, not facts: facts typed in the top facts form (Q1-Q3, Q6, Q8, Q11, Q12 fields) already show there, and counting them would pop the section open in the middle of a 5-minute talk. (orchestrator call)
   - The «N از ۵» count uses `isFilled` (notes or facts), matching the row check marks.

Live updates go in `patchDependents` (`app.js:860-890`), which updates rows without a re-render: refresh the «N از ۵» text, show or hide the bottom «پایان», and open the «اگه وقت داشت» section if a note lands in it (for example, typed via «بعدی» from Q18).

### Question sheet (`showQuestion`, `app.js:465-494`)

«→ قبلی» and «بعدی ←» follow display order: 14, 9, 16, 17, 18, 1, 2, ... 15. Step by index in the display order instead of `sheetN ± 1` (`app.js:483`); disable «قبلی» on Q14 and «بعدی» on Q15 (today `n === 1` and `n === QUESTIONS.length`, `app.js:477-479`). (orchestrator call)

### Timer (`app.js:378-393`)

- Text becomes «MM:SS از ۰۵:۰۰» (today «از ۲۰:۰۰»).
- At 5:00 or more, a gentle signal: a class (e.g. `over`) that adds a saffron tint fill (`--saft`) behind the timer. Text stays ink. No sound, vibration or animation. Saffron is fill only, never text colour. (orchestrator call)
- Red text at 20:00 stays (`isLate`, `#timer.late` at `styles.css:58`). Check red on the saffron tint passes AA.

### Openers and kit

- Rewrite the 20-minute ask in all `OPENERS` (`data.js:255-300`: A1 both copies, A2, A3, walk-in) as a 5-minute ask framed as asking for their expert advice. Keep the honest line that nothing is sold. A1's second copy must still be the inner message with no «», since `tests/data.test.js:38-44` checks that.
- Apply the same wording to `/home/ramin/projects/idea/validation/accountant-kit.md` section A (not under git; edit in place), and add one line in section B naming the 5-minute set and its order.
- Kit section B: keep the heading and the full script (it is still the script for when there is time); just add the one line. (orchestrator call)
- `DONT_DO` («ایده را زود نگویم. تا ۳ دقیقه‌ی آخر...», `data.js:242`) stays: in a 5-minute talk Q16's pitch falls in the last 3 minutes anyway. (orchestrator call)

### Release

Bump `VERSION` (`app.js:6`) and `CACHE` (`sw.js:2`) together, v1 → v2, so installed phones get the «نسخه‌ی تازه آماده است» banner. The stored state stays `v: 1`; no migration.

## Known risk

The after-5 rule counts doc chasing **or** deadlines as a hit, with a recent example. The short set's example question (Q9) is about late documents only; the deadline example lived in Q5, which is not in the short set (Ramin's set). If someone names deadlines as their top pain at Q14, Ramin gets the example from Q14's follow-up «آخرین بار کی بود؟». Ramin chose this over adding Q5 (2026-12-07). No app change for this; Ramin can add Q5 to the set later if ratings come out thin.

## Tests

- `tests/data.test.js:21`: key set becomes `[9, 14, 16, 17]` (data order).
- `tests/logic.test.js:131-145`: `emptyKeys` returns display order (`[14, 9, 16, 17]` when empty); `keyHints` follows display order (a note on Q18 flags empty 14, 9, 16, 17; a note on Q1 flags them too; a note on Q9 flags only 14; Q5 never flagged).
- `tests/smoke.mjs`, update and add:
  - step 7 (`:169`): timer shows « از ۰۵:۰۰»; still 18 rows; the first 5 rows are 14, 9, 16, 17, 18; «اگه وقت داشت» is closed.
  - steps 8 and 11 (`:173-223`): open Q3 via the section; nav order checks: 14 → 9 → 16 → 17 → 18 → 1, «قبلی» from 16 is 9, «قبلی» disabled on 14 and «بعدی» disabled on 15. Step 11's "no pitch on q15" after «قبلی» from 16 must change.
  - step 10 (`:195-202`): any note in the 13 now flags every empty key question, so hints on 14, 9, 16 and 17 already show after step 8's Q3 note; Q5 never shows a hint. Rewrite the step around that (e.g. check no hints on a fresh interview, then after the first note in the 13).
  - progress «N از ۵» rises as short questions fill; bottom «پایان» appears only when all 5 are filled and opens the finish sheet.
  - auto-open: an interview with a note in one of the 13 renders with the section open (after reload too); a fact typed in the facts form alone does not open it.
  - timer: next to step 20c (`:632-637`), backdate `startedAt` by 6 minutes: `over` class, not `late`; 21 minutes: `late`.
  - with two «پایان» buttons, keep `[data-end]` clicks pointing at the header one (or give the bottom one its own attribute).

## Left to the builder

- Markup and CSS for the section header, progress text and bottom button; heading levels inside `<details>` (keep the "h2 for groups, h3 for rows" rule where it fits).
- Exact Persian wording of the openers, the kit line, and any new labels. All new Persian copy goes through `persian-writing`, then `humanizer`, before finish.
- Whether the derived display order lives in `data.js` or `logic.js`.
