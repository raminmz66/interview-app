# Interview app: design

Date: 2026-12-07. Branch: `feat/interview-app`. Repo: `raminmz66/interview-app` (public).

## Why

Ramin is testing a product idea (a tool for accountants) with 5 to 10 in-person, 20-minute interviews in Mashhad. Today the script, log and contacts are md and csv files. He wants one phone app to follow the script, jot a note per question, record facts, track contacts, see the pass/fail tally, and send results to Claude as CSV via Bale or Telegram. One user, his own phone (Android or iPhone), about 2 to 3 weeks.

## Goals

- Run an interview from one screen: checklist, a note per question, facts along the way.
- Never lose a note: autosave, resume, backups.
- Manage seed and hand-added contacts; copy openers.
- Show the decision-rule tally in plain words.
- Export CSV and JSON; restore from JSON.

## Non-goals

Sync, accounts, multi-device, analytics, editing the script in the app, dark mode (spec call), a "delete all" button (spec call).

## Anti-goals

- Data leaving the phone without an export tap.
- Losing notes (crash, reload, update, eviction).
- Slow jotting: a note is one tap from the checklist.

## Constraints

- Iran: `github.io` may need a VPN on first load. After that the app must work fully offline. No CDN, no external fonts, no network requests at runtime. Opening a Divar link is a user tap and is fine.
- Static files on GitHub Pages under `/interview-app/`, so every path is relative.
- No framework, no build step, no runtime dependencies.
- RTL Persian UI. Script and openers ship verbatim from the kit.

## Approaches considered

- **Offline PWA on GitHub Pages: picked.** Free, private, works offline.
- Google Form: needs internet, data on Google.
- Bale bot: needs a server; notes in chat are slow.
- Synced app: backend cost for a 3-week solo job.

Layouts: A (one question per page), B (scrolling form), C (bottom tabs, question checklist, note sheet). **Picked: hybrid built on C.** From A: big question text, follow-up prompt chips, and the matching fact field inside the sheet. From B: the one-line facts strip, the "ذخیره شد" status, and the red hint under unanswered key questions.

Mockups (reuse their CSS): `/home/ramin/projects/idea/artifacts/interview-app-mockups/` `c-tabs.html` (base), `a-one-question.html`, `b-scroll-form.html`.

## Content sources

All in `/home/ramin/projects/idea/validation/`:
- `accountant-kit.md`: script, openers, "what not to do", decision rule.
- `accountant-log.csv`: the 17 log fields; add `pain_rating`.
- `divar-mashhad-accountants.md`: 30 seed contacts (title, area, priority, link). Seed all, sorted A, B, S, C, X (spec call).

## Visual rules

- Ledger paper tokens from the mockups' `:root`.
- WCAG AA text contrast. Saffron `#e0a02a` is fill only, never text (2.2:1). C badge `#9aa3b8` becomes `#5d6780` (5.6:1 with white) (spec call).
- Vazirmatn TTFs from `/home/ramin/.claude/skills/persian-writing/assets/fonts/`; ship only weights the CSS uses (spec call).
- Tap targets ≥44px. Input font ≥16px (iOS zoom).
- One `h1` per tab, `h2` for groups, `h3` for rows.
- RTL arrows: «→ قبلی» and «بعدی ←».
- No "·" next to Persian digits (reads as zero); use «،».
- UI shows Persian digits and Persian-calendar dates (`Intl.DateTimeFormat('fa-IR-u-ca-persian')`); store ISO and ASCII (spec call).

## Screens

Bottom tabs: مصاحبه / مخاطبان / خلاصه. Android back closes an open sheet (use `history.pushState`) (spec call).

### First run

A full-screen card, shown once (reachable again from خلاصه):
- "Data stays only on this phone; nothing is sent unless you tap export."
- Install steps. Android: button on `beforeinstallprompt`, else "menu → Install app". iOS: "Share → Add to Home Screen"; iPhone may delete a non-installed site's data after ~7 days.
- Start button calls `navigator.storage.persist()`; store the result.
- «آماده‌ی کار آفلاین» once the service worker is ready.

### مخاطبان (contacts)

- Filter chips (4): «کارها» (not contacted + messaged), «قرار» (booked), «انجام‌شده» (done), «بیشتر» (all, declined) (spec call).
- Statuses: پیام نداده‌ام / پیام دادم / قرار شد / انجام شد / نپذیرفت.
- Row leads with the next action: not contacted → «کپی پیام»; messaged → «قرار گذاشتم» (optional `datetime-local`); booked → «شروع مصاحبه»; done → «دیدن مصاحبه». Beside it: open-Divar icon button and a status `<select>`. Then title (`h3`), priority badge، area، status pill.
- «کپی پیام» sheet: openers A1, A2, A3 and walk-in, each with copy (clipboard API, fallback select text); then offer «علامت بزن: پیام دادم».
- Row body → edit sheet (all fields, note). Delete only hand-added. «+ افزودن مخاطب» opens it empty.
- Empty filter: one line plus «نمایش همه».

### مصاحبه (interview)

No active interview: an empty state with «۰ از ۵» progress, the after-5 rule in one line, «انتخاب از مخاطبان» and «مصاحبه بدون مخاطب» (walk-in, spec call).

Active interview, top to bottom:
1. Header: contact title, timer «۰۹:۱۰ از ۲۰:۰۰» (spec call), «پایان».
2. Facts strip: one line («۱۲ مشتری، ماهی ۸۰۰ هزار، پایلوت: شاید»); tap toggles the full facts form.
3. «قبل از شروع» card, collapsed: before-start lines, main rule, follow-ups, "what not to do".
4. Checklist by group. Row: number circle (green check if note or fact filled), question, first note line.
5. Red hint under an unanswered key question (5, 9, 14, 16, 17; spec call) once a later question has a note.
6. Footer: «ذخیره شد، ۰۹:۱۲» or the storage error.

Question sheet: number and group, big question (~20px), follow-ups as non-tappable tags (spec call), that question's fact field, note textarea (focused), «→ قبلی» / «بستن» / «بعدی ←». No save button. Q16 also shows the pitch. Keep above the keyboard (`visualViewport`).

Fact fields per question (spec call):

| Q | Field |
|---|---|
| 1 | clients_count |
| 2 | solo_or_firm (تنها / دفتر) |
| 3 | charge_per_client_toman |
| 6 | late_fee_story |
| 8 | doc_chasing_method |
| 11 | tools |
| 12 | pays_for_software_toman |
| 14 | top_pains, pain_rating |
| 16 | pilot_interest (بله / شاید / نه) |
| 17 | price_ok_toman, price_too_high_toman |
| 18 | referrals |

Form only: date (today), name, channel (دیوار / معرفی / نقشه / حضوری), city («مشهد»), notes.

`pain_rating` helper text (spec call): قوی = doc chasing or deadlines is top-3, recent concrete example, plus cost, fine or lots of time; متوسط = top-3 with a recent example; ضعیف = else.

Numbers: `inputmode="numeric" dir="ltr"`, accept Persian/Arabic/ASCII digits and separators, store ASCII. Live readback: «۸۰۰ هزار تومان».

Lifecycle:
- One `active` interview at a time; starting another asks to finish or abandon it.
- Contact with a done interview: ask «ادامه‌ی قبلی» or «مصاحبه‌ی تازه».
- Reopen with an active interview: resume it, with a toast.
- «پایان»: list empty key questions, confirm, set `done`, contact → «انجام شد», go to خلاصه with a backup prompt.
- «رها کردن»: confirm, set `abandoned`; greyed, deletable, out of tally and CSV (spec call).
- Edit past: same screen, banner «ویرایش مصاحبه‌ی <date>», «تمام» button.

### خلاصه (summary)

- Tally card. Under 5: «۲ از ۵ مصاحبه» plus rule text. At 5+: a box per done interview (saffron ✓ or empty outline) and a plain verdict («ادامه بده: ۳ نفر از ۵ نفر درد واقعی گفتند» / «بایست یا مسیر را عوض کن»). At 10+, a second card. Warn on missing `pain_rating`.
- Tally rule (spec call, maps the kit's rule to fields):
  - After 5: pass if at least 3 done interviews have `pain_rating` قوی or متوسط.
  - After 10: pass if at least 5 have قوی and at least 3 have `pilot_interest` = yes.
- Backup stamp «آخرین پشتیبان: ۳ روز پیش»; red if none or older than the last finished interview.
- Buttons: «خروجی CSV برای بله یا تلگرام», «کپی متن CSV», «پشتیبان JSON», «بازیابی از پشتیبان».
- Interview list, newest first; tap to edit.
- Footer: persist result, offline status, version, «راهنما».

## Data

**localStorage, one key `interview-app-v1`, whole state as JSON** (spec call). Data is far under the ~5MB limit; a sync write per input keeps autosave simple with no in-flight async writes to lose. IndexedDB adds async code for no gain; iOS evicts both alike.

```
{ v: 1,
  contacts: [{ id, title, area, priority, link, status, bookedAt, note, source: "seed"|"manual", updatedAt }],
  interviews: [{ id, contactId|null, status: "active"|"done"|"abandoned",
                 startedAt, endedAt, updatedAt,
                 facts: { <17 log fields>, pain_rating },
                 notes: { q1: "", ..., q18: "" } }],
  meta: { onboarded, persisted, lastBackupAt, lastCsvAt } }
```

- Write per `input` in try/catch; on failure show a red «ذخیره نشد. همین حالا پشتیبان بگیر.» and keep memory state.
- Seed loads on first run only (ids `divar-1`…`divar-30`).

Export:
- CSV: UTF-8 with BOM, CRLF, RFC 4180 quoting. One row per done interview. Columns: the 17 log headers verbatim and in order, then `pain_rating`, `contact_title`, `contact_link`, `q1_note` to `q18_note`. `pilot_interest` as yes/no/maybe, dates as `YYYY-MM-DD`, numbers as plain ASCII digits. File name `accountant-log-YYYY-MM-DD.csv`.
- Send: `navigator.share({files})` when `canShare`, else Blob download; «کپی متن CSV» as fallback.
- JSON backup: full state, same send path, sets `lastBackupAt`. Restore: file picker, check `v === 1`, show counts, confirm, replace all (spec call: not merge).

## Files

```
index.html, styles.css
app.js                 UI, state, storage (ES module)
logic.js               pure: digits, toman text, CSV, tally (spec call: so node can test it)
data.js                script, openers, rules, seed (verbatim Persian)
sw.js, manifest.webmanifest   start_url/scope "./", standalone, lang fa, dir rtl
icons/                 192, 512, maskable, apple-touch 180
fonts/
tests/logic.test.js, tests/smoke.mjs
```

## Offline and updates

- Precache all files under a versioned cache (`interview-v1`, bump per release); cache-first; delete old caches on activate.
- No auto `skipWaiting`. Waiting worker → banner «نسخه‌ی تازه آماده است» / «بارگذاری دوباره» → `SKIP_WAITING` → reload on `controllerchange`. Notes are already saved.

## Testing

- `node --test tests/` on `logic.js`: digit normalization (Persian, Arabic, separators, junk), toman readback, CSV (BOM, header order, quotes, commas and newlines in notes, abandoned rows left out), tally edges (4 done, exactly 3 hits, missing ratings, the after-10 rule).
- `tests/smoke.mjs`: Playwright via `npx` (dev only), 390×844, Chromium and WebKit (spec call): no console errors; first run shows; start interview from a seed contact; type a note; reload, note persists; CSV starts with BOM and header; offline reload after SW ready still renders.

## Deployment

GitHub Pages from `main`, root, repo `interview-app` → `https://raminmz66.github.io/interview-app/`.

## Left to the builder

- Markup and CSS details, icon art, sheet animation, timer look.
- Wording of new helper and error lines; check new Persian copy with `persian-writing` then `humanizer`.
- How the seed table gets into `data.js`.

## Builder-check answers (added 2026-12-07)

1. **Smoke test is Chromium-only (orchestrator call).** No WebKit download, no `playwright install-deps`/sudo. Use the cached Playwright Chromium. iOS-specific behaviour (`navigator.storage.persist`, `navigator.share({files})`, keyboard/`visualViewport`) is checked by Ramin on his real phone in the Verify step.
2. **Deploy is in the plan (answered by Ramin's choices).** Ramin picked "offline web app on GitHub Pages". Last task: create public repo `raminmz66/interview-app`, push `main`, enable Pages from `main` root, check the live URL loads and works offline after first load. Commits use the personal noreply email already set in the repo.
3. **A1 opener gets two copy buttons (orchestrator call):** «کپی برای دوستم» copies the whole note to the friend (with `[اسم]` left for Ramin to fill), and «کپی پیام حسابدار» copies only the inner quoted message. A2, A3 and walk-in copy as-is.
