// App shell: state, storage, tabs, sheets, toast, clipboard, first-run card.
import { parseState, toFa } from './logic.js';
import { SEED } from './data.js';

export const KEY = 'interview-app-v1';
export const VERSION = 'v1';

export let state;
export const view = { tab: 'interview', editingId: null };
let saveError = false;
let lastSavedAt = null;
// Task 9 sets this when the service worker is ready; renderers read it.
export let offlineReady = false;
export const setOfflineReady = (v) => { offlineReady = !!v; };

const $ = (id) => document.getElementById(id);

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- storage ---------- */

function paintSave() {
  const text = saveError
    ? 'ذخیره نشد. همین حالا پشتیبان بگیر.'
    : lastSavedAt
      ? `ذخیره شد، ${toFa(lastSavedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}`
      : '';
  document.querySelectorAll('.saveline').forEach((el) => {
    el.textContent = text;
    el.classList.toggle('err', saveError);
  });
  // success text is not announced; only the error goes to a live region
  $('save-alert').textContent = saveError ? text : '';
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveError = false;
    lastSavedAt = new Date();
  } catch {
    saveError = true;
  }
  paintSave();
  return !saveError;
}

/* ---------- tabs ---------- */

const placeholder = (title) => (root) => {
  root.innerHTML = `<div class="top"><h1>${esc(title)}</h1></div>`;
};
// Tasks 4, 6, 7 replace these. Each renderer gets its tab root element.
export const renderers = {
  interview: placeholder('مصاحبه'),
  contacts: placeholder('مخاطبان'),
  summary: placeholder('خلاصه'),
};

export function render() {
  for (const t of Object.keys(renderers)) $(`tab-${t}`).hidden = t !== view.tab;
  renderers[view.tab]($(`tab-${view.tab}`));
  paintSave();
}

export function go(tab) {
  const changed = tab !== view.tab;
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
  $('sheet').style.bottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`;
}
window.visualViewport?.addEventListener('resize', fitSheet);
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
    `<h2>کپی نشد</h2><p>متن را نگه دار و کپی کن.</p><textarea readonly dir="auto">${esc(text)}</textarea><div class="actions"><button type="button" data-close>بستن</button></div>`,
  );
  const ta = $('sheet').querySelector('textarea');
  ta.focus();
  ta.select();
  return false;
}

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
    go('interview');
  });
}

/* ---------- boot ---------- */

document.querySelector('nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) go(b.dataset.tab);
});

function boot() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* blocked storage: first save reports it */ }
  const parsed = parseState(raw, SEED, new Date().toISOString());
  state = parsed.state;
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
  if (!state.meta.onboarded) showOnboarding();
}

boot();
