// App shell: state, storage, tabs, sheets, toast, clipboard, first-run card.
import { parseState, tally, isHit, daysAgoText, toFa, emptyKeys, newInterview, normalizeDigits, tomanText, clockText, faDate, localDate, isFilled, keyHints, shortFilled, moreHasNote, factsLine, buildCsv, csvName, validateBackup } from './logic.js';
import { SEED, SHORT, ORDER, QUESTIONS, GROUPS, FIELDS, FACT_KEYS, FOLLOWUPS, BEFORE_START, MAIN_RULE, DONT_DO, PITCH, PAIN_HELP, OPENERS, STATUS_LABELS, RULE_AFTER_5, RULE_AFTER_10 } from './data.js';

export const KEY = 'interview-app-v1';
export const VERSION = 'v3';

export let state;
// filter: contacts chip; contact: the contact open in the edit sheet (a draft until its first input)
export const view = { tab: 'interview', editingId: null, filter: 'todo', contact: null };
let saveError = false;
let lastSavedAt = null;
// Set once the service worker is ready; renderers read it so the text survives re-renders.
let offlineReady = false;
// The exact string this page last read or wrote for KEY; another value in storage means a newer tab wrote it.
let lastWritten = null;

const $ = (id) => document.getElementById(id);

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- storage ---------- */

function paintSave() {
  const text = lastSavedAt
    ? `ذخیره شد، ${toFa(lastSavedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}`
    : '';
  // on error the red bar speaks (and the live region); the plain line stays empty
  $('saveline').textContent = saveError ? '' : text;
  // success text is not announced; only the error goes to a live region
  $('save-alert').textContent = saveError ? 'ذخیره نشد. همین حالا پشتیبان بگیر.' : '';
  $('save-bar').hidden = !saveError;
}

export function save() {
  try {
    // a stale tab must not overwrite what a newer tab saved: reload and show that data instead
    const cur = localStorage.getItem(KEY);
    if (cur !== null && cur !== lastWritten) { location.reload(); return false; }
    const json = JSON.stringify(state);
    localStorage.setItem(KEY, json);
    lastWritten = json;
    saveError = false;
    lastSavedAt = new Date();
  } catch {
    saveError = true;
  }
  paintSave();
  return !saveError;
}

/* ---------- tabs ---------- */

// Each renderer gets its tab root element.
export const renderers = {};

export function render() {
  for (const t of Object.keys(renderers)) $(`tab-${t}`).hidden = t !== view.tab;
  renderers[view.tab]($(`tab-${view.tab}`));
  paintSave();
}

export function go(tab) {
  const changed = tab !== view.tab;
  if (tab !== 'interview') view.editingId = null;
  view.tab = tab;
  render();
  document.querySelectorAll('nav [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (changed) $('main').scrollTop = 0;
}

/* ---------- sheets ---------- */

let sheetOpen = false;
let closing = false;
let inertBefore = new Set();
let sheetOnClose = null;
let closeWaiters = [];
let returnFocus = null;
const BEHIND = 'main,nav,#onboard';

export function openSheet(html, { onClose } = {}) {
  const host = $('sheet-host');
  const sheet = $('sheet');
  if (sheetOpen) {
    // swap content, keep the single history entry
    const prev = sheetOnClose;
    sheetOnClose = onClose || null;
    prev?.();
  } else {
    sheetOpen = true;
    sheetOnClose = onClose || null;
    returnFocus = document.activeElement;
    history.pushState({ sheet: 1 }, '');
    host.hidden = false;
    inertBefore = new Set([...document.querySelectorAll(BEHIND)].filter((el) => el.inert));
    document.querySelectorAll(BEHIND).forEach((el) => { el.inert = true; });
  }
  sheet.onclick = null;
  sheet.oninput = null;
  sheet.innerHTML = html;
  const title = sheet.querySelector('h2');
  if (title) {
    title.id = 'sheet-title';
    sheet.setAttribute('aria-labelledby', 'sheet-title');
    sheet.removeAttribute('aria-label');
  } else {
    sheet.removeAttribute('aria-labelledby');
    sheet.setAttribute('aria-label', 'پنجره');
  }
  sheet.scrollTop = 0;
  sheet.focus({ preventScroll: true });
  fitSheet();
}

export function closeSheet() {
  if (!sheetOpen) return Promise.resolve();
  return new Promise((resolve) => {
    closeWaiters.push(resolve);
    if (closing) return; // back already requested; a second back() would leave the app
    closing = true;
    history.back();
  });
}

function onPopState() {
  if (!sheetOpen) return;
  const cb = sheetOnClose;
  const waiters = closeWaiters;
  sheetOpen = false;
  closing = false;
  sheetOnClose = null;
  closeWaiters = [];
  $('sheet-host').hidden = true;
  $('sheet').innerHTML = '';
  document.querySelectorAll(BEHIND).forEach((el) => { el.inert = inertBefore.has(el); });
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
  cb?.();
  waiters.forEach((r) => r());
}
window.addEventListener('popstate', onPopState);

function fitSheet() {
  const vv = window.visualViewport;
  if (!vv) return;
  const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  $('sheet').style.bottom = `${kb}px`;
  // iOS may scroll the page by the keyboard height, which zeroes kb; the keyboard is still up
  const up = window.innerHeight - vv.height > 100; // 100px: ignore sub-pixel and toolbar jitter, a keyboard is far taller
  // keyboard up: keep the whole sheet inside the visible area, it scrolls inside
  $('sheet').style.maxHeight = up ? `${Math.round(vv.height * 0.92)}px` : '';
  // keyboard up: the nav scrolls with the content (CSS .kb) so it never covers a field
  $('sheet').classList.toggle('kb', up);
}
window.visualViewport?.addEventListener('resize', () => {
  fitSheet();
  const a = document.activeElement;
  const sh = $('sheet');
  if (!sh.classList.contains('kb') || a === sh || !sh.contains(a)) return;
  // only when the field is outside the visible sheet, so the question stays in view and rereading isn't undone
  const r = a.getBoundingClientRect();
  const box = sh.getBoundingClientRect();
  if (r.top < box.top || r.bottom > box.bottom) a.scrollIntoView({ block: 'nearest' });
});
window.visualViewport?.addEventListener('scroll', fitSheet);

$('sheet-host').addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheetOpen) closeSheet();
});

export function ask(title, body, options) {
  return new Promise((resolve) => {
    let chosen = null;
    const buttons = options
      .map((o) => `<button type="button" class="${o.kind === 'pri' ? 'pri' : o.kind === 'danger' ? 'danger' : ''}" data-ask="${esc(o.id)}">${esc(o.label)}</button>`)
      .join('');
    openSheet(
      `<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="actions">${buttons}<button type="button" data-close>لغو</button></div>`,
      { onClose: () => resolve(chosen) },
    );
    $('sheet').onclick = (e) => {
      const b = e.target.closest('[data-ask]');
      if (!b) return;
      chosen = b.dataset.ask;
      closeSheet();
    };
  });
}

/* ---------- toast ---------- */

let toastTimer = 0;
export function toast(msg, { error = false, ms = 3000 } = {}) {
  const host = $('toast');
  host.innerHTML = `<span${error ? ' class="err"' : ''}>${esc(msg)}</span>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { host.innerHTML = ''; }, ms);
}

/* ---------- clipboard ---------- */

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* fall through */ }
  try {
    const keep = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.readOnly = true;
    ta.setAttribute('aria-hidden', 'true');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.append(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    keep?.focus?.({ preventScroll: true });
    if (ok) return true;
  } catch { /* fall through */ }
  openSheet(
    `<h2>کپی نشد</h2><p>متن را خودت انتخاب و کپی کن.</p><textarea readonly dir="auto">${esc(text)}</textarea><div class="actions"><button type="button" data-close>بستن</button></div>`,
  );
  const ta = $('sheet').querySelector('textarea');
  ta.focus();
  ta.select();
  return false;
}

/* ---------- interview tab ---------- */

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
let factsOpen = false;
let timerId = 0;
let sheetN = 0;

export const currentInterview = () =>
  (view.editingId && state.interviews.find((i) => i.id === view.editingId)) ||
  state.interviews.find((i) => i.status === 'active') ||
  null;

export function startInterview(contactId, channel) {
  const iv = newInterview({ id: crypto.randomUUID(), contactId, channel, now: new Date() });
  state.interviews.push(iv);
  view.editingId = null;
  save();
  go('interview');
  return iv;
}

const nowIso = () => new Date().toISOString();
const toSummary = () => { view.editingId = null; go('summary'); };

export async function finishInterview(iv, { skipNav = false } = {}) {
  const empty = emptyKeys(iv);
  let body = empty.length ? `سؤال‌های کلیدی بی‌جواب: ${empty.map(toFa).join('، ')}` : 'همه‌ی سؤال‌های کلیدی جواب دارند';
  const noPain = !iv.facts.pain_rating;
  if (noPain) body += '\nشدت درد ثبت نشده؛ بدون آن، درد این مصاحبه حساب نمی‌شود.';
  const pick = await ask('پایان مصاحبه؟', body, [
    ...(noPain ? [{ id: 'pain', label: 'ثبت شدت درد', kind: 'pri' }] : []),
    { id: 'finish', label: 'پایان', kind: noPain ? '' : 'pri' },
  ]);
  if (pick === 'pain') {
    if (view.tab !== 'interview' || view.editingId) { view.editingId = null; go('interview'); }
    showQuestion(14, { scrollTo: '.seg' });
    return false;
  }
  if (pick !== 'finish') return false;
  const now = nowIso();
  iv.status = 'done';
  iv.endedAt = now;
  iv.updatedAt = now;
  const contact = iv.contactId && state.contacts.find((c) => c.id === iv.contactId);
  if (contact) { contact.status = 'done'; contact.updatedAt = now; }
  save();
  if (!skipNav) {
    toSummary();
    offerBackup();
  }
  return true;
}

// Own sheet, not ask(): ask() resolves after the sheet closed, and by then the tap
// no longer counts as a user gesture, so navigator.share would be refused.
function offerBackup() {
  const done = state.interviews.filter((i) => i.status === 'done').length;
  openSheet(`<h2>مصاحبه‌ی ${toFa(done)} ثبت شد</h2><p>یادداشت‌ها فقط روی همین گوشی است. پشتیبان بگیرم؟</p>
    <div class="actions"><button type="button" class="pri" data-bk>پشتیبان JSON</button><button type="button" data-close>حالا نه</button></div>`);
  $('sheet').onclick = (e) => {
    if (!e.target.closest('[data-bk]')) return;
    backupJson(); // starts the share synchronously, inside this tap
    closeSheet();
  };
}

export async function abandonInterview(iv) {
  const pick = await ask('رها کردن مصاحبه؟', 'در شمارش مصاحبه‌ها نمی‌آید. نوشته‌هایش می‌ماند.', [{ id: 'abandon', label: 'رها کردن', kind: 'danger' }]);
  if (pick !== 'abandon') return false;
  iv.status = 'abandoned';
  iv.updatedAt = nowIso();
  save();
  return true;
}

export async function deleteInterview(id) {
  const iv = state.interviews.find((i) => i.id === id);
  if (iv?.status !== 'abandoned') return false;
  const pick = await ask('پاک کردن مصاحبه؟', 'برای همیشه پاک می‌شود.', [{ id: 'delete', label: 'پاک کردن', kind: 'danger' }]);
  if (pick !== 'delete') return false;
  state.interviews = state.interviews.filter((i) => i.id !== id);
  if (view.editingId === id) view.editingId = null;
  save();
  return true;
}

const latestDoneFor = (contactId) => state.interviews
  .filter((i) => i.status === 'done' && i.contactId === contactId)
  .reduce((a, b) => (!a || b.startedAt > a.startedAt ? b : a), null);

export function openPast(id) {
  view.editingId = id;
  go('interview');
}

// The one entry point for starting or resuming an interview.
export async function beginFor(contactId = null) {
  const active = state.interviews.find((i) => i.status === 'active');
  if (active && active.contactId !== contactId) {
    const pick = await ask('یک مصاحبه هنوز باز است', 'اول آن را تمام کن یا رها کن.', [
      { id: 'finish', label: 'تمامش کن' },
      { id: 'abandon', label: 'رهایش کن', kind: 'danger' },
    ]);
    if (!pick) return;
    if (!(pick === 'finish' ? await finishInterview(active, { skipNav: true }) : await abandonInterview(active))) return;
  } else if (active) {
    view.editingId = null;
    go('interview');
    return;
  }
  const contact = contactId && state.contacts.find((c) => c.id === contactId);
  if (contactId && !contact) { toast('این مخاطب پیدا نشد', { error: true }); return; }
  const latestDone = contact && latestDoneFor(contactId);
  if (latestDone) {
    const pick = await ask('با این مخاطب قبلاً مصاحبه کرده‌ای', 'ادامه‌ی قبلی یا مصاحبه‌ی تازه؟', [
      { id: 'continue', label: 'ادامه‌ی قبلی', kind: 'pri' },
      { id: 'new', label: 'مصاحبه‌ی تازه' },
    ]);
    if (!pick) return;
    if (pick === 'continue') { openPast(latestDone.id); return; }
  }
  startInterview(contactId, contact ? (contact.source === 'seed' ? 'divar' : '') : 'walkin');
}

// Live readback under a field: toman words or the Persian date; null = field has none.
const readback = (key, v) => (FIELDS[key].toman ? tomanText(v) : FIELDS[key].type === 'date' ? (v ? faDate(v) : '') : null);
const firstLine = (iv, n) => (iv.notes[`q${n}`] || '').split('\n').find((l) => l.trim()) || '';
const rowLabel = (iv, n) => `سؤال ${toFa(n)}${isFilled(iv, n) ? '، پر شده' : ''}`;

export function fieldHtml(key, ctx = 'f') {
  const f = FIELDS[key];
  const v = currentInterview()?.facts[key] ?? '';
  const path = `facts.${key}`;
  if (f.type === 'choice') {
    const opts = f.options
      .map(([code, label]) => `<label><input type="radio" name="${ctx}-${key}" value="${code}" data-f="${path}"${v === code ? ' checked' : ''}>${esc(label)}</label>`)
      .join('');
    return `<fieldset class="fs"><legend>${esc(f.label)}</legend><div class="seg">${opts}</div>${key === 'pain_rating' ? `<p class="help">${esc(PAIN_HELP)}</p>` : ''}</fieldset>`;
  }
  const attrs = `data-f="${path}" autocomplete="off"`;
  const ctl =
    f.type === 'longtext' ? `<textarea ${attrs}>\n${esc(v)}</textarea>`
      : f.type === 'number' ? `<input ${attrs} inputmode="numeric" dir="ltr" value="${esc(toFa(v))}">`
        : f.type === 'date' ? `<input ${attrs} type="date" dir="ltr" value="${esc(v)}">`
          : `<input ${attrs} value="${esc(v)}">`;
  const rb = readback(key, v) !== null ? `<div class="rb" data-rb="${path}">${esc(readback(key, v))}</div>` : '';
  return `<div><label class="field">${esc(f.label)}${ctl}</label>${rb}</div>`;
}

const ivTitle = (iv, contact) => contact?.title || iv.facts.name?.trim() || 'بدون مخاطب';

const timerText = (iv) => {
  const ms = (iv.endedAt ? Date.parse(iv.endedAt) : Date.now()) - Date.parse(iv.startedAt);
  return ms >= 5 * 60000 ? clockText(ms) : `${clockText(ms)} از ۰۵:۰۰`;
};

const progress = (iv) => `${toFa(shortFilled(iv))} از ${toFa(SHORT.length)}`;
const isOver = (iv) => Date.now() - Date.parse(iv.startedAt) >= 5 * 60000;
const isLate = (iv) => Date.now() - Date.parse(iv.startedAt) >= 20 * 60000;

function tickTimer() {
  const el = $('timer');
  const iv = currentInterview();
  if (!el || view.tab !== 'interview' || iv?.status !== 'active') {
    clearInterval(timerId);
    timerId = 0;
    return;
  }
  el.textContent = timerText(iv);
  el.classList.toggle('over', isOver(iv));
  el.classList.toggle('late', isLate(iv));
  syncEnd(iv);
}

// «پایان»: bottom one shown at 5/5 or once over 5:00, dark only at 5/5; top one always shown, dark at 5/5 or over 5:00
function syncEnd(iv) {
  const end = $('end-bottom');
  if (!end) return;
  const full = shortFilled(iv) === SHORT.length;
  end.hidden = !(full || isOver(iv));
  end.classList.toggle('dark', full);
  $('end-top')?.classList.toggle('dark', full || isOver(iv));
}
const hintsFor = (iv) => (view.editingId === iv.id ? [] : keyHints(iv));


const tags = (list) => `<ul class="tags">${list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

function rowHtml(q, iv) {
  const note = firstLine(iv, q.n);
  return `<div class="q${isFilled(iv, q.n) ? ' done' : ''}" data-n="${q.n}">
    <span class="n" role="img" aria-label="${rowLabel(iv, q.n)}"><b>${toFa(q.n)}</b>${CHECK}</span>
    <div class="qb"><h3><button type="button" class="qbtn" data-open="${q.n}">${esc(q.text)}</button></h3>
    <div class="note1">${esc(note)}</div>
    <div class="hint"${hintsFor(iv).includes(q.n) ? '' : ' hidden'}>هنوز جواب ندارد</div></div>
  </div>`;
}

function renderInterview(root) {
  const iv = currentInterview();
  if (!iv) {
    const t = tally(state.interviews);
    const done = t.done;
    // under 5: count to 5. After a passed 5-check: count to 10. A failed check shows the stop verdict instead of a goal.
    const goal = done < 5 ? 5 : t.pass5 && done < 10 ? 10 : 0;
    const note = done < 5
      ? `<p class="meta">بعد از ۵ مصاحبه: اگر دست‌کم ۳ نفر پیگیری مدارک یا مهلت‌ها را جزو ۳ درد اصلی‌شان بدانند و نمونه‌ی تازه بگویند، ادامه می‌دهم.</p>`
      : t.pass5 ? `<p class="meta">${esc(RULE_AFTER_10)}</p>` : `<p class="verdict no">${STOP}</p><p class="meta">${esc(RULE_AFTER_5)}</p>`;
    root.innerHTML = `<div class="top"><h1>مصاحبه</h1></div>
      <div class="row"><div class="big">${goal ? `${toFa(done)} از ${toFa(goal)}` : `${toFa(done)} مصاحبه`}</div>
      ${goal ? `<div class="bar" aria-hidden="true"><i style="width:${Math.min(done / goal, 1) * 100}%"></i></div>` : ''}
      ${note}</div>
      <div class="stack"><button type="button" class="pri" data-pick>انتخاب از مخاطبان</button>
      <button type="button" data-walkin>مصاحبه بدون مخاطب</button></div>`;
    syncTimer();
    root.onclick = (e) => {
      if (e.target.closest('[data-pick]')) go('contacts');
      else if (e.target.closest('[data-walkin]')) beginFor(null);
    };
    return;
  }
  const contact = iv.contactId && state.contacts.find((c) => c.id === iv.contactId);
  const strip = factsLine(iv);
  const past = view.editingId === iv.id;
  const rows = (list) => list.map((n) => rowHtml(QUESTIONS.find((q) => q.n === n), iv)).join('');
  const more = GROUPS.map((g) => ({ g, ns: QUESTIONS.filter((q) => q.group === g.id && !SHORT.includes(q.n)).map((q) => q.n) }))
    .filter(({ ns }) => ns.length)
    .map(({ g, ns }) => `<h2 class="sec">${toFa(g.id)}. ${esc(g.title)}</h2>${rows(ns)}`).join('');
  const groups = `<h2 class="sec short">سؤال‌های ۵ دقیقه‌ای <span class="cnt" id="short-progress">${progress(iv)}</span></h2>${rows(SHORT)}
    ${past ? '' : '<button type="button" id="end-bottom" data-end hidden>پایان</button>'}
    <details id="more-qs"${moreHasNote(iv) ? ' open' : ''}><summary>اگر وقت شد، ${toFa(QUESTIONS.length - SHORT.length)} سؤال دیگر${CHEV}</summary>${more}</details>`;
  root.innerHTML = `<div class="top"><div><h1 id="iv-title" class="iv-title">${esc(ivTitle(iv, contact))}</h1>${past ? '' : `<div class="meta${isOver(iv) ? ' over' : ''}${isLate(iv) ? ' late' : ''}" id="timer">${timerText(iv)}</div>`}</div>
    <div class="acts">${past ? '<button type="button" class="dark" data-done>تمام</button>' : '<button type="button" class="danger" data-abandon>رها کردن</button><button type="button" id="end-top" data-end>پایان</button>'}</div></div>
    ${past ? `<p class="banner">ویرایش مصاحبه‌ی ${esc(faDate(iv.startedAt))}</p>` : ''}
    <button type="button" class="facts-strip" data-toggle-facts aria-expanded="${factsOpen}" aria-controls="facts-form"><span id="facts-strip"${strip ? '' : ' class="muted"'}>${esc(strip || 'اطلاعات را اینجا بنویس')}</span>${CHEV}</button>
    <div id="facts-form" class="facts-form"${factsOpen ? '' : ' hidden'}>${FACT_KEYS.map((k) => fieldHtml(k, 'form')).join('')}</div>
    <details><summary>قبل از شروع${CHEV}</summary>
      <p>${esc(BEFORE_START)}</p><p>${esc(MAIN_RULE)}</p>${tags(FOLLOWUPS)}
      <ul class="rules">${DONT_DO.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></details>
    ${groups}`;
  syncTimer(iv);
  syncEnd(iv);
  root.onclick = (e) => {
    const open = e.target.closest('[data-open]');
    if (open) showQuestion(+open.dataset.open);
    else if (e.target.closest('[data-end]')) finishInterview(iv);
    else if (e.target.closest('[data-abandon]')) abandonInterview(iv).then((ok) => ok && go('interview'));
    else if (e.target.closest('[data-done]')) toSummary();
    else if (e.target.closest('[data-toggle-facts]')) {
      factsOpen = !factsOpen;
      $('facts-form').hidden = !factsOpen;
      e.target.closest('[data-toggle-facts]').setAttribute('aria-expanded', factsOpen);
    }
  };
}
renderers.interview = renderInterview;

function syncTimer(iv) {
  clearInterval(timerId);
  timerId = iv?.status === 'active' && view.tab === 'interview' ? setInterval(tickTimer, 1000) : 0;
}

// Never focuses a field (the keyboard would pop up at once). scrollTo: a selector to bring into view.
function showQuestion(n, { scrollTo } = {}) {
  const iv = currentInterview();
  const q = QUESTIONS.find((x) => x.n === n);
  if (!iv || !q) return;
  sheetN = n;
  // a visited question outside the short set must not hide when the sheet closes
  if (!SHORT.includes(n)) $('more-qs')?.setAttribute('open', '');
  const group = GROUPS.find((g) => g.id === q.group);
  openSheet(`<h2>سؤال ${toFa(n)}، ${esc(group.title)}${SHORT.includes(n) ? '' : ' <span class="xtra">(اگر وقت شد)</span>'}</h2>
    <p class="qtext">${esc(q.text)}</p>
    ${tags(FOLLOWUPS)}
    ${n === 16 ? `<div class="pitch"><div class="sec">متن معرفی</div><p>${esc(PITCH)}</p></div>` : ''}
    ${q.fields.map((k) => fieldHtml(k, 'sheet')).join('')}
    <label class="field">یادداشت<textarea data-f="notes.q${n}" autocomplete="off">\n${esc(iv.notes[`q${n}`])}</textarea></label>
    <div class="nav"><button type="button" data-step="-1"${n === ORDER[0] ? ' disabled' : ''}>→ قبلی</button>
    <button type="button" data-close>بستن</button>
    <button type="button" data-step="1"${n === ORDER.at(-1) ? ' disabled' : ''}>بعدی ←</button></div>`);
  const sheet = $('sheet');
  sheet.onclick = (e) => {
    const b = e.target.closest('[data-step]');
    if (b) showQuestion(ORDER[ORDER.indexOf(sheetN) + +b.dataset.step]);
  };
  if (scrollTo) sheet.querySelector(scrollTo)?.scrollIntoView({ block: 'center' });
}

/* ---------- contacts tab ---------- */

const FILTERS = [['todo', 'کارها'], ['booked', 'قرارها'], ['done', 'انجام‌شده'], ['more', 'همه']];
const FILTER_STATUS = { todo: ['new', 'messaged'], booked: ['booked'], done: ['done'] };
const EMPTY_LINE = { todo: 'کاری نمانده.', booked: 'هنوز قراری نیست.', done: 'هنوز مصاحبه‌ای انجام نشده.', more: 'مخاطبی نیست.' };
const ST_CLASS = { messaged: ' m', booked: ' b', done: ' d', declined: ' x' };
const CONTACT_KEYS = ['title', 'area', 'priority', 'link', 'status', 'bookedAt', 'note'];
const PRIORITIES = ['A', 'B', 'S', 'C', 'X'];
const LINK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

const refreshContacts = () => { if (view.tab === 'contacts') render(); };
const contactById = (id) => state.contacts.find((c) => c.id === id);
const hhmm = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
// stored ISO <-> datetime-local value (local clock)
const toLocalInput = (iso) => { const d = iso && new Date(iso); return d && !isNaN(d) ? `${localDate(d)}T${hhmm(d)}` : ''; };
const fromLocalInput = (v) => { const d = v && new Date(v); return d && !isNaN(d) ? d.toISOString() : null; };
const bookedText = (iso) => {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return `${new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long', day: 'numeric' }).format(d)}، ${toFa(hhmm(d))}`;
};

// live Jalali readback under a datetime-local input
const bookedRb = (v) => { const iso = fromLocalInput(v); return iso ? bookedText(iso) : ''; };
function watchBookedRb() {
  const sheet = $('sheet');
  const input = sheet.querySelector('input[type="datetime-local"]');
  const rb = sheet.querySelector('.rb');
  sheet.oninput = () => { rb.textContent = bookedRb(input.value); };
}

function setStatus(c, status) {
  c.status = status;
  c.updatedAt = nowIso();
  save();
}

function contactRow(c) {
  const title = c.title || 'بدون عنوان';
  const act = {
    new: ['copy', 'کپی پیام'],
    messaged: ['book', 'قرار گذاشتم'],
    booked: ['start', 'شروع مصاحبه'],
    done: latestDoneFor(c.id) ? ['view', 'دیدن مصاحبه'] : null,
  }[c.status];
  const link = /^https?:\/\//i.test(c.link || '')
    ? `<a class="ico" href="${esc(c.link)}" target="_blank" rel="noopener" aria-label="باز کردن آگهی دیوار، ${esc(title)}">${LINK_ICON}</a>` : '';
  const opts = Object.entries(STATUS_LABELS)
    .map(([code, label]) => `<option value="${code}"${c.status === code ? ' selected' : ''}>${esc(label)}</option>`).join('');
  const pill = STATUS_LABELS[c.status] + (c.status === 'booked' && c.bookedAt ? `، ${bookedText(c.bookedAt)}` : '');
  return `<div class="row crow">
    <div class="cacts">${act ? `<button type="button" class="act${act[0] === 'start' ? ' pri' : ''}" data-act="${act[0]}" data-id="${esc(c.id)}">${act[1]}</button>` : ''}${link}
    <select aria-label="وضعیت، ${esc(title)}" data-status="${esc(c.id)}">${opts}</select></div>
    <h2><button type="button" class="qbtn" data-edit="${esc(c.id)}">${esc(title)}</button></h2>
    <div class="meta"><span class="pb ${esc(c.priority)}" role="img" aria-label="اولویت ${esc(c.priority)}">${esc(c.priority)}</span>${c.area ? `<span>${esc(c.area)}</span>` : ''}<span class="st${ST_CLASS[c.status] || ''}" aria-hidden="true">${esc(pill)}</span></div>
  </div>`;
}

function renderContacts(root) {
  const allowed = FILTER_STATUS[view.filter];
  const list = state.contacts.filter((c) => !allowed || allowed.includes(c.status));
  const chips = FILTERS.map(([k, label]) => `<button type="button" class="chip${k === view.filter ? ' on' : ''}" data-filter="${k}" aria-pressed="${k === view.filter}">${label}</button>`).join('');
  root.innerHTML = `<div class="top"><h1>مخاطبان</h1><button type="button" class="pri" data-add>+ افزودن مخاطب</button></div>
    <div class="chips" role="group" aria-label="فیلتر مخاطبان">${chips}</div>
    ${list.length ? list.map(contactRow).join('') : `<p class="empty">${EMPTY_LINE[view.filter]}</p>${view.filter === 'more' ? '' : '<button type="button" data-all>نمایش همه</button>'}`}`;
  root.onclick = async (e) => {
    const chip = e.target.closest('[data-filter]');
    if (chip || e.target.closest('[data-all]')) {
      view.filter = chip ? chip.dataset.filter : 'more';
      render();
      root.querySelector(`[data-filter="${view.filter}"]`).focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-add]')) { openContactSheet(newManualContact()); return; }
    const edit = e.target.closest('[data-edit]');
    if (edit) { openContactSheet(contactById(edit.dataset.edit)); return; }
    const b = e.target.closest('[data-act]');
    const c = b && contactById(b.dataset.id);
    if (!c) return;
    if (b.dataset.act === 'copy') openCopySheet(c);
    else if (b.dataset.act === 'book') openBookSheet(c);
    else if (b.dataset.act === 'view') { const d = latestDoneFor(c.id); if (d) openPast(d.id); }
    else { await beginFor(c.id); refreshContacts(); }
  };
  root.onchange = (e) => {
    const sel = e.target.closest('[data-status]');
    const c = sel && contactById(sel.dataset.status);
    if (!c) return;
    setStatus(c, sel.value);
    render();
    // keep keyboard focus: the row's select, or the active chip if the row left the filter
    (root.querySelector(`[data-status="${CSS.escape(c.id)}"]`) || root.querySelector(`[data-filter="${view.filter}"]`)).focus({ preventScroll: true });
  };
}
renderers.contacts = renderContacts;

/* ---------- summary tab ---------- */

const STOP = 'دست نگه دار یا مسیر را عوض کن';
const PERSIST_TEXT = { true: 'فعال', false: 'فعال نشد' };
const IV_PILL = { active: ['m', 'در حال انجام'], done: ['d', 'انجام شد'], abandoned: ['', 'رها شده'] };

function ivRow(iv) {
  const c = state.contacts.find((x) => x.id === iv.contactId);
  const title = esc(ivTitle(iv, c));
  const [cls, label] = IV_PILL[iv.status] ?? ['', ''];
  const meta = `<div class="meta"><span>${faDate(iv.startedAt)}</span><span class="st ${cls}">${label}</span></div>`;
  if (iv.status === 'abandoned') {
    return `<div class="row ivrow off" data-iv="${esc(iv.id)}"><div class="ivb"><h3>${title}</h3>${meta}</div><button type="button" class="danger del" data-del="${esc(iv.id)}" aria-label="حذف ${title}">حذف</button></div>`;
  }
  const attr = iv.status === 'done' ? 'data-open' : 'data-resume';
  return `<div class="row crow" data-iv="${esc(iv.id)}"><h3><button type="button" class="qbtn" ${attr}="${esc(iv.id)}">${title}</button></h3>${meta}</div>`;
}

function renderSummary(root) {
  const t = tally(state.interviews);
  const done = state.interviews.filter((i) => i.status === 'done').sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  const verdict5 = t.pass5
    ? `<p class="verdict ok">ادامه بده: ${toFa(t.hits)} نفر از ${toFa(t.done)} نفر درد واقعی داشتند</p>`
    : `<p class="verdict no">${STOP}</p>`;
  const card5 = `<div class="row">${t.done < 5
    ? `<div class="big">${toFa(t.done)} از ۵ مصاحبه</div>`
    : `<div class="tally" role="img" aria-label="${toFa(t.hits)} از ${toFa(t.done)}">${done.map((iv) => (isHit(iv) ? `<i class="y">${CHECK}</i>` : '<i></i>')).join('')}</div>${verdict5}`}
    <p class="help">${esc(RULE_AFTER_5)}</p></div>`;
  const card10 = t.pass10 === null ? '' : `<div class="row" id="tally10">${t.pass10
    ? `<p class="verdict ok">دمو بساز: ${toFa(t.strong)} نفر درد قوی و ${toFa(t.pilotYes)} نفر به پایلوت بله گفتند</p>`
    : `<p class="verdict no">${STOP}</p><p class="help">درد قوی: ${toFa(t.strong)} نفر، پایلوت بله: ${toFa(t.pilotYes)} نفر</p>`}
    <p class="help">${esc(RULE_AFTER_10)}</p></div>`;
  const warn = t.missingRating ? `<p class="banner" id="warn-rating">${toFa(t.missingRating)} مصاحبه شدت درد ندارد. بدون آن، درد واقعی حساب نمی‌شود.</p>` : '';
  const bk = state.meta.lastBackupAt;
  const lastEnd = done.reduce((m, i) => (i.endedAt && i.endedAt > m ? i.endedAt : m), '');
  const stale = done.length > 0 && (!bk || bk < lastEnd);
  const stamp = `<p id="backup-stamp" class="${stale ? 'stamp' : 'help'} bk">${bk ? `آخرین پشتیبان: ${daysAgoText(bk, Date.now())}` : 'هنوز پشتیبان نگرفته‌ای'}</p>`;
  const list = [...state.interviews].sort((a, b) => (a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : 0));
  root.innerHTML = `<div class="top"><h1>خلاصه</h1></div>
    ${card5}${card10}${warn}${stamp}
    <div id="summary-actions">
      <p class="meta">${toFa(t.done)} مصاحبه در فایل</p>
      <button type="button" class="pri wide" data-csv>خروجی CSV برای بله یا تلگرام</button>
      <button type="button" data-csv-copy>کپی متن CSV</button>
      <button type="button" data-backup>پشتیبان JSON</button>
      <button type="button" class="wide" data-restore>بازیابی از پشتیبان</button>
      <input type="file" id="restore-file" accept=".json,application/json" hidden>
    </div>
    <h2 class="sec" tabindex="-1">مصاحبه‌ها</h2>
    ${list.map(ivRow).join('')}
    <footer class="foot">
      <p>ذخیره‌ی ماندگار: ${PERSIST_TEXT[state.meta.persisted] ?? 'پشتیبانی نمی‌شود'}</p>
      <p id="offline-status">${offlineReady ? 'آماده‌ی کار آفلاین' : ''}</p>
      <p>نسخه‌ی <bdi>${toFa(VERSION.replace(/^v/, ''))}</bdi></p>
      <button type="button" data-guide>راهنما</button>
    </footer>`;
  root.onclick = async (e) => {
    const open = e.target.closest('[data-open]');
    if (open) { openPast(open.dataset.open); return; }
    if (e.target.closest('[data-resume]')) { view.editingId = null; go('interview'); return; }
    const del = e.target.closest('[data-del]');
    if (del) { if (await deleteInterview(del.dataset.del)) { render(); root.querySelector('h2').focus({ preventScroll: true }); } return; }
    if (e.target.closest('[data-guide]')) showOnboarding();
    else if (e.target.closest('[data-csv]')) exportCsv();
    else if (e.target.closest('[data-csv-copy]')) copyCsv();
    else if (e.target.closest('[data-backup]')) backupJson();
    else if (e.target.closest('[data-restore]')) $('restore-file').click();
  };
  root.onchange = (e) => {
    if (e.target.id !== 'restore-file') return;
    const file = e.target.files[0];
    e.target.value = ''; // the same file can be picked again
    if (file) restoreJson(file);
  };
}
renderers.summary = renderSummary;

/* ---------- export, backup, restore ---------- */

export async function sendFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
      // any other error: fall through to a download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(`فایل \u2066${name}\u2069 دانلود شد`);
  return true;
}

export async function exportCsv() {
  if (!state.interviews.some((i) => i.status === 'done')) { toast('هنوز مصاحبه‌ی تمام‌شده‌ای نیست'); return; }
  if (await sendFile(csvName(new Date()), buildCsv(state), 'text/csv')) {
    state.meta.lastCsvAt = nowIso();
    save();
  }
}

export async function copyCsv() {
  if (!state.interviews.some((i) => i.status === 'done')) { toast('هنوز مصاحبه‌ی تمام‌شده‌ای نیست'); return; }
  if (await copyText(buildCsv(state).slice(1))) toast('کپی شد');
}

export async function backupJson() {
  if (await sendFile(`interview-backup-${localDate(new Date())}.json`, JSON.stringify(state), 'application/json')) {
    state.meta.lastBackupAt = nowIso();
    save();
    if (view.tab === 'summary') render();
  }
}

export async function restoreJson(file) {
  let result;
  try {
    result = validateBackup(await file.text());
  } catch {
    result = { ok: false };
  }
  if (!result.ok) { toast('این فایل پشتیبان این برنامه نیست', { error: true, ms: 6000 }); return; }
  const { contacts, interviews } = result.counts;
  // newest change inside the file; file.lastModified changes when a chat app re-downloads it
  const stamps = [...result.state.interviews.flatMap((i) => [i.startedAt, i.endedAt, i.updatedAt]), ...result.state.contacts.map((c) => c.updatedAt)]
    .map(Date.parse).filter(Number.isFinite);
  const last = stamps.length ? new Date(Math.max(...stamps)) : null;
  // non-breaking spaces keep the date and time on one line
  const lastLine = last ? `\nآخرین تغییر در فایل: ${`${faDate(last.toISOString())}، ${toFa(hhmm(last))}`.replace(/ /g, '\u00a0')}.` : '';
  const live = state.interviews.some((i) => i.status === 'active');
  const body = `${toFa(contacts)} مخاطب، ${toFa(interviews)} مصاحبه.${lastLine}\nهمه‌ی داده‌های فعلی جایگزین می‌شود.${live ? '\nمصاحبه‌ی در حال انجام هم جایگزین می‌شود.' : ''}`;
  const pick = await ask('بازیابی از پشتیبان', body, [{ id: 'go', label: 'جایگزین کن', kind: 'danger' }]);
  if (pick !== 'go') return;
  try {
    localStorage.setItem('interview-app-v1-before-restore', JSON.stringify(state));
  } catch {
    toast('بازیابی انجام نشد: نسخه‌ی فعلی ذخیره نشد', { error: true, ms: 6000 });
    return;
  }
  const prev = state;
  const next = result.state;
  next.meta.persisted = prev.meta.persisted; // describes this phone, not the backup
  // the restored data is as safe as the newer of the two backups, so the stamp is not falsely red
  const [a, b] = [prev.meta.lastBackupAt, next.meta.lastBackupAt];
  next.meta.lastBackupAt = a && (!b || a > b) ? a : b;
  state = next;
  view.editingId = null;
  if (!save()) {
    state = prev;
    toast('بازیابی ذخیره نشد', { error: true, ms: 6000 });
    render();
    return;
  }
  render();
  toast('بازیابی شد');
}

const newManualContact = () => ({
  id: `m-${crypto.randomUUID()}`, title: '', area: '', priority: 'A', link: '', status: 'new', bookedAt: null, note: '', source: 'manual', updatedAt: nowIso(),
});

function openCopySheet(c) {
  const blocks = OPENERS.map((o, i) => `<div class="opener"><h3>${esc(o.title)}</h3>
    <p class="pv">${esc(o.copies.at(-1).text)}</p>
    <div class="cp">${o.copies.map((k, j) => `<button type="button" data-copy="${i}.${j}"${o.copies.length === 1 ? ` aria-label="${esc(k.label)}، ${esc(o.title)}"` : ''}>${esc(k.label)}</button>`).join('')}</div></div>`).join('');
  openSheet(`<h2>انتخاب پیام</h2>${blocks}
    <div class="actions">${c.status === 'new' ? '<button type="button" class="pri" data-mark>پیام دادم</button>' : ''}<button type="button" data-close>بستن</button></div>`, { onClose: refreshContacts });
  $('sheet').onclick = async (e) => {
    const b = e.target.closest('[data-copy]');
    if (b) {
      const [i, j] = b.dataset.copy.split('.');
      if (await copyText(OPENERS[i].copies[j].text)) toast('کپی شد');
    } else if (e.target.closest('[data-mark]')) {
      setStatus(c, 'messaged');
      closeSheet();
    }
  };
}

function openBookSheet(c) {
  openSheet(`<h2>زمان قرار (اختیاری)</h2>
    <label class="field">روز و ساعت<input type="datetime-local" dir="ltr" id="book-at" value="${esc(toLocalInput(c.bookedAt))}"></label>
    <div class="rb">${esc(bookedRb(toLocalInput(c.bookedAt)))}</div>
    <div class="actions"><button type="button" class="pri" data-save>ذخیره</button><button type="button" data-close>لغو</button></div>`, { onClose: refreshContacts });
  watchBookedRb();
  $('sheet').onclick = (e) => {
    if (!e.target.closest('[data-save]')) return;
    c.bookedAt = fromLocalInput($('book-at').value);
    setStatus(c, 'booked');
    closeSheet();
  };
}

// c is a draft (not in state.contacts) until its first input; see resolveField.
function openContactSheet(c) {
  view.contact = c;
  const inState = state.contacts.includes(c);
  const prio = PRIORITIES.map((p) => `<option${c.priority === p ? ' selected' : ''}>${p}</option>`).join('');
  const stat = Object.entries(STATUS_LABELS).map(([k, l]) => `<option value="${k}"${c.status === k ? ' selected' : ''}>${esc(l)}</option>`).join('');
  openSheet(`<h2>${inState ? 'ویرایش مخاطب' : 'مخاطب تازه'}</h2>
    <label class="field">عنوان<input data-f="contact.title" value="${esc(c.title)}" autocomplete="off"></label>
    <label class="field">محله<input data-f="contact.area" value="${esc(c.area)}" autocomplete="off"></label>
    <label class="field">اولویت<select data-f="contact.priority">${prio}</select></label>
    <label class="field">لینک آگهی<input data-f="contact.link" type="url" dir="ltr" inputmode="url" value="${esc(c.link)}" autocomplete="off"></label>
    <label class="field">وضعیت<select data-f="contact.status">${stat}</select></label>
    <label class="field">زمان قرار<input data-f="contact.bookedAt" type="datetime-local" dir="ltr" value="${esc(toLocalInput(c.bookedAt))}"></label>
    <div class="rb">${esc(bookedRb(toLocalInput(c.bookedAt)))}</div>
    <label class="field">یادداشت<textarea data-f="contact.note" autocomplete="off">\n${esc(c.note)}</textarea></label>
    <div class="actions"><button type="button" class="pri" id="c-start" data-start${inState ? '' : ' hidden'}>شروع مصاحبه</button>${c.source === 'manual' ? `<button type="button" class="danger" id="c-del" data-del${inState ? '' : ' hidden'}>حذف مخاطب</button>` : ''}<button type="button" data-close>بستن</button></div>`,
  { onClose: () => {
    view.contact = null;
    // a just-created contact must be visible when the list returns
    const allowed = FILTER_STATUS[view.filter];
    if (!inState && state.contacts.includes(c) && allowed && !allowed.includes(c.status)) {
      view.filter = FILTER_STATUS.todo.includes(c.status) ? 'todo' : 'more';
    }
    refreshContacts();
  } });
  watchBookedRb();
  $('sheet').onclick = async (e) => {
    if (e.target.closest('[data-start]')) { await closeSheet(); await beginFor(c.id); refreshContacts(); return; }
    if (!e.target.closest('[data-del]')) return;
    const pick = await ask('حذف مخاطب؟', 'برای همیشه پاک می‌شود. مصاحبه‌هایش می‌ماند.', [{ id: 'delete', label: 'حذف', kind: 'danger' }]);
    if (pick !== 'delete') { openContactSheet(c); return; }
    state.contacts = state.contacts.filter((x) => x !== c);
    save();
    refreshContacts();
  };
}

/* ---------- field binding: one delegated handler ---------- */

// data-f="facts.<key>", "notes.q<n>" or "contact.<key>". Returns { obj, key, touch, num, parse? }.
function resolveField(path) {
  const [scope, key] = path.split('.');
  if (scope === 'contact') {
    const c = view.contact;
    if (!c || !CONTACT_KEYS.includes(key)) return null;
    return {
      obj: c, key, num: false, patch: false, parse: key === 'bookedAt' ? fromLocalInput : null,
      touch: () => {
        c.updatedAt = nowIso();
        if (!state.contacts.includes(c)) { // first input of a new contact: create it now, not on open
          state.contacts.unshift(c);
          $('c-del')?.removeAttribute('hidden');
          $('c-start')?.removeAttribute('hidden');
        }
      },
    };
  }
  const iv = currentInterview();
  const known = scope === 'facts' ? FACT_KEYS.includes(key) : scope === 'notes' && /^q([1-9]|1[0-8])$/.test(key);
  if (iv && known) {
    return { obj: iv[scope], key, num: FIELDS[key]?.type === 'number', touch: () => { iv.updatedAt = nowIso(); } };
  }
  return null;
}

// Patch only what depends on the changed value; never re-render, so focus and caret stay.
function patchDependents(path, source, value) {
  const key = path.split('.')[1];
  const num = FIELDS[key]?.type === 'number';
  document.querySelectorAll(`[data-f="${path}"]`).forEach((el) => {
    if (el === source) return;
    if (el.type === 'radio') el.checked = el.value === value;
    else if (el !== document.activeElement) el.value = num ? toFa(value) : value;
  });
  document.querySelectorAll(`[data-rb="${path}"]`).forEach((el) => { el.textContent = readback(key, value); });
  const iv = currentInterview();
  const strip = $('facts-strip');
  if (!iv || !strip) return;
  const line = factsLine(iv);
  if (!iv.contactId) $('iv-title').textContent = ivTitle(iv, null);
  strip.textContent = line || 'اطلاعات را اینجا بنویس';
  strip.classList.toggle('muted', !line);
  const hints = hintsFor(iv);
  document.querySelectorAll('#tab-interview .q').forEach((row) => {
    const n = +row.dataset.n;
    row.classList.toggle('done', isFilled(iv, n));
    row.querySelector('.n').setAttribute('aria-label', rowLabel(iv, n));
    row.querySelector('.note1').textContent = firstLine(iv, n);
    row.querySelector('.hint').hidden = !hints.includes(n);
  });
  $('short-progress').textContent = progress(iv);
  syncEnd(iv);
  // a note in one of the 13 opens the section; never close it here (respects a manual close)
  if (path.startsWith('notes.') && !SHORT.includes(+key.slice(1)) && value.trim()) $('more-qs').open = true;
}

const onField = (e) => {
  const el = e.target;
  const path = el.dataset?.f;
  const t = path && resolveField(path);
  if (!t || (el.type === 'radio' && !el.checked)) return;
  const value = t.parse ? t.parse(el.value) : t.num ? normalizeDigits(el.value) : el.value;
  t.obj[t.key] = value;
  t.touch();
  save();
  if (t.patch !== false) patchDependents(path, el, value); // contacts: the list re-renders when the sheet closes
};
// input covers typing; change covers browsers that fire only change for radios or date pickers
document.addEventListener('input', onField);
document.addEventListener('change', onField);

// numbers: show the stored Persian digits once typing is done
document.addEventListener('focusout', (e) => {
  const el = e.target;
  const t = el.dataset?.f && resolveField(el.dataset.f);
  if (t?.num) el.value = toFa(t.obj[t.key]);
});

/* ---------- first run ---------- */

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('install-btn')?.removeAttribute('hidden');
  $('install-menu')?.setAttribute('hidden', '');
});

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function showOnboarding() {
  const firstRun = !state.meta.onboarded;
  $('onboard')?.remove();
  const el = document.createElement('div');
  el.id = 'onboard';
  const install = isInstalled()
    ? ''
    : isIos()
      ? `<h2>نصب روی آیفون</h2>
         <p>«اشتراک‌گذاری» ← «افزودن به صفحه‌ی اصلی».</p>
         <p>آیفون ممکن است داده‌ی سایتی را که نصب نشده، بعد از حدود ۷ روز پاک کند. حتماً نصبش کن.</p>`
      : `<h2>نصب روی اندروید</h2>
         <button type="button" id="install-btn" class="dark"${installPrompt ? '' : ' hidden'}>نصب برنامه</button>
         <p id="install-menu"${installPrompt ? ' hidden' : ''}>«منو» ← «نصب برنامه».</p>`;
  el.innerHTML = `<div class="card">
    <h1 tabindex="-1">همه‌چیز فقط روی همین گوشی می‌ماند</h1>
    <p>چیزی به جایی فرستاده نمی‌شود، مگر خودت خروجی بگیری.</p>
    ${install}
    <p id="offline-line" class="meta">${offlineReady ? 'آماده‌ی کار آفلاین' : ''}</p>
    <button type="button" id="onboard-start" class="pri">شروع</button>
  </div>`;
  document.body.append(el);
  document.querySelectorAll('main,nav').forEach((n) => { n.inert = true; });
  el.querySelector('h1').focus({ preventScroll: true });
  $('install-btn')?.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
    $('install-btn')?.setAttribute('hidden', '');
  });
  $('onboard-start').addEventListener('click', async () => {
    let persisted = null;
    try {
      const r = await navigator.storage?.persist?.();
      if (typeof r === 'boolean') persisted = r;
    } catch { /* unsupported: stays null */ }
    state.meta.persisted = persisted;
    state.meta.onboarded = true;
    save();
    el.remove();
    document.querySelectorAll('main,nav').forEach((n) => { n.inert = false; });
    go(firstRun ? 'interview' : view.tab);
  });
}

/* ---------- boot ---------- */

window.addEventListener('storage', (e) => { if (e.key === KEY) location.reload(); });

// from the error bar: backs up what is in memory, even when storage is failing
$('save-bar-btn').addEventListener('click', backupJson);

document.querySelector('nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) go(b.dataset.tab);
});

function boot() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* blocked storage: first save reports it */ }
  const parsed = parseState(raw, SEED, new Date().toISOString());
  state = parsed.state;
  lastWritten = raw;
  if (history.state?.sheet) history.back(); // reload left a stale sheet entry; pop it (popstate ignored: no sheet open)
  go('interview');
  if (parsed.error === 'corrupt') {
    let kept = false;
    try {
      localStorage.setItem(`${KEY}-corrupt-${Date.now()}`, raw);
      kept = true;
    } catch { /* copy failed */ }
    if (kept) save(); // only overwrite the bad value once a copy exists
    toast(
      kept ? 'داده‌های قبلی خوانده نشد. یک نسخه از آن نگه داشته شد.' : 'داده‌های قبلی خوانده نشد و نسخه‌ای از آن نگه داشته نشد.',
      { error: true, ms: 6000 },
    );
  }
  if (state.interviews.some((i) => i.status === 'active')) toast('مصاحبه‌ی نیمه‌کاره باز شد');
  if (!state.meta.onboarded) showOnboarding();
}

boot();

/* ---------- offline and updates ---------- */

function paintOffline() {
  ['offline-status', 'offline-line'].forEach((id) => {
    const el = $(id);
    if (el) el.textContent = 'آماده‌ی کار آفلاین';
  });
}

function watchUpdates(reg) {
  let reloading = false;
  const offer = (worker) => {
    $('update-banner').hidden = false;
    $('update-reload').onclick = () => {
      reloading = true;
      worker.postMessage('SKIP_WAITING');
      if (!navigator.serviceWorker.controller) location.reload(); // uncontrolled page gets no controllerchange
    };
  };
  const track = (w) => w.addEventListener('statechange', () => {
    if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
  });
  // no clients.claim(), so the first install fires no controllerchange; the guard keeps it that way
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  if (reg.waiting) offer(reg.waiting);
  if (reg.installing) track(reg.installing);
  reg.addEventListener('updatefound', () => track(reg.installing));
  // a home-screen app reopened from memory does not re-check on its own
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(watchUpdates, () => { /* no worker: app still works online */ });
  navigator.serviceWorker.ready.then(() => {
    offlineReady = true;
    paintOffline();
  });
}
