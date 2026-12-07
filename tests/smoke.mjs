// Browser smoke test. Chromium only, 390x844. Run: node tests/smoke.mjs
// BASE_URL set: test that URL instead of serving the repo locally.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOME = process.env.HOME;
const PW_CORE = process.env.PW_CORE || '/home/ramin/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core/index.mjs';
const CHROME = process.env.CHROME || `${HOME}/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`;
const { chromium } = await import(PW_CORE);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ttf': 'font/ttf',
};

let server = null;
let base = process.env.BASE_URL;
if (!base) {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith('/interview-app/')) { res.writeHead(404).end(); return; }
    const rel = p.slice('/interview-app/'.length) || 'index.html';
    const file = path.join(ROOT, rel.endsWith('/') ? rel + 'index.html' : rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/interview-app/`;
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fa-IR' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const assert = (ok, msg) => { if (!ok) throw new Error('FAIL: ' + msg); };
const step = (n) => console.log('step', n);
let failed = null;

try {
  step('1 first-run card');
  await page.goto(base);
  await page.waitForSelector('#onboard h1');
  assert((await page.textContent('#onboard h1')).includes('فقط روی همین گوشی'), 'onboarding heading');

  step('2 start');
  await page.click('#onboard-start');
  await page.waitForSelector('#onboard', { state: 'detached' });
  assert((await page.locator('nav [data-tab]').count()) === 3, '3 tabs');
  assert(await page.locator('nav').isVisible(), 'tab bar visible');
  assert((await page.textContent('h1:visible')).trim() === 'مصاحبه', 'h1 مصاحبه');
  assert((await page.textContent('#saveline')).includes('ذخیره شد، '), 'save line after start');
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('interview-app-v1')).meta);
  assert(meta.onboarded === true && (meta.persisted === null || typeof meta.persisted === 'boolean'), 'meta stored');

  step('3 reload keeps onboarded');
  await page.reload();
  await page.waitForSelector('h1:visible');
  assert((await page.locator('#onboard').count()) === 0, 'no onboarding after reload');

  step('4 tab contacts');
  await page.click('nav [data-tab=contacts]');
  assert((await page.textContent('h1:visible')).trim() === 'مخاطبان', 'h1 مخاطبان');
  assert((await page.getAttribute('nav [data-tab=contacts]', 'aria-current')) === 'page', 'aria-current');
  assert((await page.locator('nav [aria-current]').count()) === 1, 'one aria-current');

  step('5 sheets: ask, back, swap, copy fallback');
  const opened = () => page.evaluate(() => !document.getElementById('sheet-host').hidden);
  // choose
  await page.evaluate(async () => { const m = await import('./app.js'); window.__r = m.ask('عنوان', 'متن', [{ id: 'yes', label: 'بله', kind: 'pri' }]); });
  assert(await opened(), 'ask opens sheet');
  assert(await page.evaluate(() => history.state && history.state.sheet === 1), 'sheet history entry');
  await page.click('#sheet [data-ask=yes]');
  assert((await page.evaluate(() => window.__r)) === 'yes', 'ask resolves id');
  assert(!(await opened()), 'sheet closed after choose');
  // android back
  await page.evaluate(async () => { const m = await import('./app.js'); window.__r = m.ask('عنوان', 'متن', [{ id: 'yes', label: 'بله' }]); });
  await page.goBack();
  assert((await page.evaluate(() => window.__r)) === null, 'back resolves null');
  assert(!(await opened()), 'sheet closed by back');
  // cancel button
  await page.evaluate(async () => { const m = await import('./app.js'); window.__r = m.ask('عنوان', 'متن', [{ id: 'yes', label: 'بله' }]); });
  await page.click('#sheet [data-close]');
  assert((await page.evaluate(() => window.__r)) === null, 'cancel resolves null');
  assert(!(await page.evaluate(() => history.state && history.state.sheet)), 'cancel consumed the sheet entry');
  // double tap on cancel must not leave the app
  const url0 = page.url();
  await page.evaluate(async () => { const m = await import('./app.js'); window.__r = m.ask('عنوان', 'متن', [{ id: 'yes', label: 'بله' }]); });
  await page.dblclick('#sheet [data-close]');
  assert((await page.evaluate(() => window.__r)) === null, 'dblclick cancel resolves null');
  assert(page.url() === url0, 'dblclick cancel stays on page ' + page.url());
  await page.evaluate(async () => { const m = await import('./app.js'); m.openSheet('<h2>t</h2>'); m.closeSheet(); m.closeSheet(); });
  await page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  await page.waitForTimeout(300); // a stray second back() navigates async
  assert(page.url() === url0, 'double closeSheet stays on page');
  // dialog has an accessible name; inert restored
  await page.evaluate(async () => { (await import('./app.js')).openSheet('<h2>نام</h2>'); });
  assert((await page.getAttribute('#sheet', 'aria-labelledby')) === 'sheet-title', 'dialog labelled');
  assert(await page.evaluate(() => document.getElementById('main').inert), 'main inert while open');
  await page.goBack();
  assert(!(await page.evaluate(() => document.getElementById('main').inert)), 'main not inert after close');
  // swap keeps one entry, second ask right after first resolves
  const swapped = await page.evaluate(async () => {
    const m = await import('./app.js');
    m.openSheet('<h2>one</h2>');
    m.openSheet('<h2>two</h2>');
    const stateOn = history.state && history.state.sheet;
    const text = document.querySelector('#sheet h2').textContent;
    await m.closeSheet();
    const stateOff = history.state && history.state.sheet;
    const a = m.ask('x', 'y', [{ id: 'k', label: 'k' }]);
    document.querySelector('#sheet [data-ask=k]').click();
    return { stateOn, stateOff, text, a: await a, open: !document.getElementById('sheet-host').hidden };
  });
  assert(swapped.stateOn === 1 && !swapped.stateOff && swapped.text === 'two' && swapped.a === 'k' && !swapped.open, 'swap/close/ask chain ' + JSON.stringify(swapped));
  // copy fallback when clipboard + execCommand fail
  const copied = await page.evaluate(async () => {
    const m = await import('./app.js');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true });
    document.execCommand = () => false;
    const ok = await m.copyText('<b>متن</b>');
    const ta = document.querySelector('#sheet textarea');
    return { ok, val: ta && ta.value, ro: ta && ta.readOnly };
  });
  assert(copied.ok === false && copied.val === '<b>متن</b>' && copied.ro, 'copy fallback sheet ' + JSON.stringify(copied));
  await page.goBack();
  assert(!(await opened()), 'fallback sheet closed by back');
  // reload with a sheet open: first back must reach the real earlier entry
  const prev = page.url();
  await page.goto(prev.split('?')[0] + '?a');
  await page.evaluate(async () => { (await import('./app.js')).openSheet('<h2>x</h2>'); });
  await page.reload();
  await page.waitForTimeout(500);
  assert(page.url().endsWith('?a') && (await page.evaluate(() => !history.state)), 'reload settles on the page without a sheet');
  await page.goBack();
  await page.waitForTimeout(300);
  assert(page.url() === prev.split('?')[0], 'first back after reload leaves the page ' + page.url());
  await page.waitForSelector('h1:visible');
  // toast
  await page.evaluate(async () => { (await import('./app.js')).toast('سلام'); });
  assert(await page.locator('#toast [role=status], #toast[role=status]').first().isVisible(), 'toast visible');

  step('6 corrupt storage');
  await page.evaluate(() => localStorage.setItem('interview-app-v1', '{oops'));
  await page.reload();
  await page.waitForSelector('#toast:not(:empty)');
  const found = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('interview-app-v1-corrupt-')).map((k) => localStorage.getItem(k)));
  assert(found.length === 1 && found[0] === '{oops', 'corrupt copy kept ' + JSON.stringify(found));
  assert((await page.textContent('#toast')).includes('خوانده نشد'), 'corrupt toast text');
  assert(await page.locator('#toast').isVisible(), 'toast visible');
  const fresh = await page.evaluate(() => JSON.parse(localStorage.getItem('interview-app-v1')));
  assert(fresh.v === 1 && fresh.contacts.length === 30, 'fresh state saved after corrupt copy');
  await page.waitForSelector('#onboard');
  await page.click('#onboard-start');
  await page.waitForSelector('#onboard', { state: 'detached' });

  step('7 interview: empty state and start');
  await page.click('nav [data-tab=interview]');
  assert((await page.textContent('#tab-interview')).includes('۰ از ۵'), 'empty progress');
  await page.click('text=مصاحبه بدون مخاطب');
  await page.waitForSelector('#timer');
  assert((await page.textContent('#timer')).includes(' از ۰۵:۰۰'), 'timer text ' + (await page.textContent('#timer')));
  assert((await page.locator('#more-qs h2').count()) === 5 && !(await page.textContent('#more-qs')).includes('جمع‌بندی'), 'folded section has 5 group headings, no empty جمع‌بندی');
  assert((await page.getAttribute('#short-progress', 'aria-live')) === null, 'progress has no aria-live');
  assert((await page.locator('#tab-interview .q').count()) === 18, '18 rows');
  const first5 = await page.$$eval('#tab-interview .q', (r) => r.slice(0, 5).map((x) => +x.dataset.n));
  assert(JSON.stringify(first5) === '[14,9,16,17,18]', 'short set first ' + first5);
  assert(!(await page.$eval('#more-qs', (d) => d.open)), 'more section closed');
  assert((await page.textContent('#short-progress')).trim() === '۰ از ۵', 'progress 0');
  assert(await page.locator('#end-bottom').isHidden(), 'no bottom finish yet');
  assert(await page.locator('#end-top').isVisible() && !(await page.getAttribute('#end-top', 'class') || '').includes('dark'), 'top finish is visible and outline at start');
  assert((await page.locator('#tab-interview .hint:visible').count()) === 0, 'no hints on a fresh interview');
  assert((await page.locator('#tab-interview h1').textContent()).trim() === 'بدون مخاطب', 'walk-in title');

  step('8 question sheet: fields, readback, next, back');
  await page.click('#more-qs summary');
  await page.click('.q[data-n="3"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۳'), 'sheet title');
  assert((await page.locator('#sheet [data-f="facts.charge_per_client_toman"]').count()) === 1, 'charge field');
  assert(await page.evaluate(() => document.activeElement?.dataset.f !== 'notes.q3'), 'note not focused on open (no keyboard pop-up)');
  assert((await page.$eval('#sheet h2', (e) => getComputedStyle(e).fontVariantNumeric)) === 'normal', 'sheet title digits are proportional (no gap before «،»)');
  assert((await page.locator('#sheet h2 .xtra').textContent()).trim() === '(اگر وقت شد)', 'extra marker in the title of a non-short question');
  // keyboard up: fake a smaller visual viewport; the nav must stop being sticky and the focused note must stay visible
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => window.innerHeight - 300 });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  assert(await page.$eval('#sheet', (e) => e.classList.contains('kb')), 'sheet gets kb class while the keyboard is up');
  assert((await page.$eval('#sheet .nav', (e) => getComputedStyle(e).position)) === 'static', 'nav is static under .kb');
  // iOS scrolls the page by the keyboard height: offsetTop eats the bottom offset, but the keyboard is still up
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, 'offsetTop', { configurable: true, get: () => 300 });
    window.visualViewport.dispatchEvent(new Event('scroll'));
  });
  assert(await page.$eval('#sheet', (e) => e.classList.contains('kb')), 'kb class survives a page scroll by the keyboard height');
  await page.evaluate(() => {
    delete window.visualViewport.offsetTop;
    window.visualViewport.dispatchEvent(new Event('scroll'));
  });
  await page.focus('#sheet textarea[data-f="notes.q3"]');
  await page.evaluate(() => window.visualViewport.dispatchEvent(new Event('resize')));
  assert(await page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect();
    const sh = document.getElementById('sheet').getBoundingClientRect();
    return r.top >= sh.top && r.bottom <= sh.bottom;
  }), 'focused note inside the visible sheet under .kb');
  // the note already fits: a further resize must not move the sheet (the user may have scrolled up to reread)
  const top0 = await page.$eval('#sheet', (e) => { e.scrollTop = Math.max(0, e.scrollTop - 5); return e.scrollTop; });
  await page.evaluate(() => window.visualViewport.dispatchEvent(new Event('resize')));
  assert((await page.$eval('#sheet', (e) => e.scrollTop)) === top0, 'resize with the note already visible does not scroll the sheet');
  // the focused field is below the visible box: the resize brings it into view
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => window.innerHeight - 500 });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await page.$eval('#sheet', (e) => { e.scrollTop = 0; });
  const hidden = await page.evaluate(() => document.activeElement.getBoundingClientRect().bottom > document.getElementById('sheet').getBoundingClientRect().bottom);
  assert(hidden, 'setup: note is below the sheet bottom after scrolling to the top');
  await page.evaluate(() => window.visualViewport.dispatchEvent(new Event('resize')));
  assert(await page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect();
    const sh = document.getElementById('sheet').getBoundingClientRect();
    return r.top >= sh.top && r.bottom <= sh.bottom + 1;
  }), 'resize scrolls a hidden focused note into view');
  await page.evaluate(() => {
    delete window.visualViewport.height;
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  assert(!(await page.$eval('#sheet', (e) => e.classList.contains('kb'))), 'kb class gone when the keyboard closes');
  assert((await page.$eval('#sheet .nav', (e) => getComputedStyle(e).position)) === 'sticky', 'nav sticky again without the keyboard');
  await page.fill('#sheet [data-f="facts.charge_per_client_toman"]', '۸۰۰۰۰۰');
  assert((await page.textContent('#sheet .rb')).trim() === '۸۰۰ هزار تومان', 'toman readback');
  await page.fill('#sheet textarea', 'تست یادداشت');
  assert(await page.evaluate(() => document.activeElement?.dataset.f === 'notes.q3'), 'typing keeps focus');
  const entries = await page.evaluate(() => history.length);
  await page.click('#sheet [data-step="1"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۴'), 'next shows q4');
  assert((await page.evaluate(() => history.length)) === entries, 'next pushes no history');
  await page.goBack();
  assert(await page.evaluate(() => document.getElementById('sheet-host').hidden), 'sheet gone after back');
  assert((await page.getAttribute('nav [data-tab=interview]', 'aria-current')) === 'page', 'still on interview tab');

  step('9 row state and facts strip');
  assert(await page.locator('.q[data-n="3"].done').count() === 1, 'row 3 done');
  assert((await page.textContent('.q[data-n="3"] .note1')).trim() === 'تست یادداشت', 'first note line');
  assert((await page.textContent('#facts-strip')).includes('ماهی ۸۰۰ هزار'), 'facts strip');

  step('10 key hints');
  for (const n of [14, 9, 16, 17]) assert(await page.locator(`.q[data-n="${n}"] .hint`).isVisible(), 'hint on ' + n);
  assert(await page.locator('.q[data-n="5"] .hint').isHidden(), 'no hint on 5');

  step('11 facts form syncs with sheet');
  await page.click('[data-toggle-facts]');
  await page.fill('#facts-form [data-f="facts.clients_count"]', '12');
  assert((await page.textContent('#facts-strip')).includes('۱۲ مشتری'), 'strip clients');
  await page.click('.q[data-n="1"]');
  assert((await page.inputValue('#sheet [data-f="facts.clients_count"]')) === '۱۲', 'sheet shows form value in Persian digits');
  await page.goBack();
  await page.check('#facts-form [data-f="facts.pilot_interest"][value="yes"]');
  assert((await page.textContent('#facts-strip')).includes('پایلوت: بله'), 'strip pilot');
  await page.fill('#facts-form [data-f="facts.date"]', '2026-12-07');
  assert((await page.textContent('#facts-form [data-rb="facts.date"]')).trim() === '۱۶ آذر ۱۴۰۵', 'persian date readback');
  await page.click('.q[data-n="16"]');
  assert(await page.locator('#sheet .pitch').isVisible(), 'pitch on q16');
  assert(await page.isChecked('#sheet [data-f="facts.pilot_interest"][value="yes"]'), 'radio synced form to sheet');
  await page.check('#sheet [data-f="facts.pilot_interest"][value="no"]');
  assert(await page.isChecked('#facts-form [data-f="facts.pilot_interest"][value="no"]'), 'radio synced sheet to form');
  assert((await page.textContent('#short-progress')).trim() === '۱ از ۵', 'progress counts the pilot fact');
  await page.click('#sheet [data-step="-1"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۹') && (await page.locator('#sheet .pitch').count()) === 0, 'back from 16 is 9');
  await page.click('#sheet [data-step="-1"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۱۴') && await page.isDisabled('#sheet [data-step="-1"]'), 'back disabled on 14');
  for (const n of ['۹', '۱۶', '۱۷', '۱۸', '۱']) {
    await page.click('#sheet [data-step="1"]');
    assert((await page.textContent('#sheet h2')).includes(`سؤال ${n}،`), 'next shows ' + n);
  }
  assert((await page.getAttribute('.q[data-n="16"] .n', 'aria-label')) === 'سؤال ۱۶، پر شده', 'row aria-label');
  await page.goBack();
  await page.click('.q[data-n="15"]');
  assert(await page.isDisabled('#sheet [data-step="1"]'), 'next disabled on 15');
  await page.goBack();

  step('12 reload keeps notes');
  await page.reload();
  await page.waitForSelector('.q[data-n="3"]');
  assert((await page.textContent('.q[data-n="3"] .note1')).trim() === 'تست یادداشت', 'note after reload');

  step('13 storage failure');
  await page.evaluate(() => { window.__si = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('quota'); }; });
  assert(await page.locator('#save-bar').isHidden(), 'no error bar before a failed save');
  await page.evaluate(async () => { (await import('./app.js')).save(); });
  // no sheet open: the bar sits in the flow and covers nothing
  assert(await page.locator('#save-bar').isVisible(), 'error bar visible without a sheet');
  assert(await page.evaluate(() => document.getElementById('save-bar').getBoundingClientRect().bottom <= document.querySelector('[data-end]').getBoundingClientRect().top), 'bar sits above the header buttons');
  await page.click('[data-end]'); // a covered button would not open the finish sheet
  await page.waitForSelector('#sheet [data-ask=finish]');
  await page.click('#sheet [data-close]');
  await page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  await page.click('.q[data-n="1"]');
  await page.fill('#sheet textarea', 'بدون ذخیره');
  assert((await page.textContent('#saveline')).trim() === '' && (await page.textContent('#save-alert')).includes('ذخیره نشد. همین حالا پشتیبان بگیر.') && (await page.textContent('#save-bar')).includes('ذخیره نشد'), 'error text lives in the bar, not the save line');
  assert((await page.inputValue('#sheet textarea')) === 'بدون ذخیره', 'text kept');
  // the error bar shows above the open sheet and its backup button works from memory
  assert(await page.locator('#save-bar').isVisible(), 'error bar visible over sheet');
  assert(await page.evaluate(() => { const r = document.getElementById('save-bar').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#save-bar') !== null; }), 'error bar is the top layer');
  assert(!(await page.evaluate(() => document.getElementById('sheet-host').hidden)), 'sheet still open under the bar');
  const [memDl] = await Promise.all([page.waitForEvent('download'), page.click('#save-bar button')]);
  assert(fs.readFileSync(await memDl.path(), 'utf8').includes('بدون ذخیره'), 'bar backup holds the unsaved text');
  await page.evaluate(async () => { (await import('./app.js')).state.meta.lastBackupAt = null; Storage.prototype.setItem = window.__si; }); // the bar backup counts; later steps expect none
  await page.fill('#sheet textarea', '');
  assert(await page.locator('#save-bar').isHidden(), 'error bar hides after a good save');
  await page.goBack();
  await page.reload();
  await page.waitForSelector('.q[data-n="3"]');

  // finishing an interview that navigates to the summary offers a backup; dismiss it
  const dismissBackup = async () => {
    await page.waitForSelector('#sheet [data-bk]');
    await page.click('#sheet [data-close]');
    await page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  };

  step('13b resume, finish, abandon, edit past');
  // the LAST seed contact is used here so the contacts steps keep divar-1 as the first row
  const lastId = await page.evaluate(async () => (await import('./data.js')).SEED.at(-1).id);
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('مصاحبه‌ی نیمه‌کاره باز شد'));
  assert(await page.locator('#timer').isVisible(), 'interview tab shown after reload');
  await page.click('[data-end]');
  assert((await page.textContent('#sheet')).includes('۱۴، ۹، ۱۷'), 'key list in finish sheet');
  assert((await page.textContent('#sheet')).includes('شدت درد ثبت نشده') && (await page.locator('#sheet [data-ask=pain]').textContent()).trim() === 'ثبت شدت درد', 'finish sheet flags missing pain rating');
  await page.click('#sheet [data-ask=pain]');
  await page.waitForSelector('#sheet [data-f="facts.pain_rating"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۱۴'), 'pain option opens question 14');
  assert(await page.evaluate(() => {
    const seg = document.querySelector('#sheet .seg').getBoundingClientRect();
    const sh = document.getElementById('sheet').getBoundingClientRect();
    return document.activeElement?.dataset.f !== 'notes.q14' && seg.top >= sh.top && seg.bottom <= sh.bottom;
  }), 'pain option lands on the rating, not the note');
  await page.click('#sheet [data-close]');
  await page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  assert((await page.locator('#timer').count()) === 1, 'interview still active after the pain detour');
  await page.click('[data-end]');
  await page.click('#sheet [data-ask=finish]');
  await page.waitForFunction(() => document.querySelector('#tab-summary h1')?.textContent.trim() === 'خلاصه');
  assert((await page.textContent('#sheet h2')).includes('مصاحبه‌ی ۱ ثبت شد') && (await page.textContent('#sheet')).includes('پشتیبان بگیرم؟') && !(await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt)), 'backup prompt after finish');
  await dismissBackup();
  assert(!(await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt)), 'dismissed prompt makes no backup');
  assert((await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews[0].status)) === 'done', 'stored done');
  await page.click('nav [data-tab=interview]');
  assert((await page.textContent('#tab-interview')).includes('۱ از ۵'), 'progress 1 of 5');
  await page.click('[data-walkin]');
  await page.waitForSelector('#timer');
  await page.click('[data-abandon]');
  await page.click('#sheet [data-ask=abandon]');
  await page.waitForSelector('[data-walkin]');
  assert((await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews[1].status)) === 'abandoned', 'stored abandoned');
  assert((await page.textContent('#tab-interview')).includes('۱ از ۵'), 'abandoned not counted');
  await page.click('[data-walkin]');
  await page.waitForSelector('#timer');
  await page.evaluate(async () => { const m = await import('./app.js'); await m.beginFor(null); });
  assert(await page.evaluate(() => document.getElementById('sheet-host').hidden), 'same walk-in resumes without prompt');
  // rule 1: active walk-in + another contact -> prompt; finish it, new interview for the seed contact
  await page.evaluate((id) => { import('./app.js').then((m) => { window.__p = m.beginFor(id); }); }, lastId);
  await page.waitForSelector('#sheet [data-ask=finish]');
  assert((await page.textContent('#sheet h2')).includes('یک مصاحبه هنوز باز است'), 'rule 1 sheet');
  await page.click('#sheet [data-ask=finish]');
  await page.click('#sheet [data-ask=finish]'); // its own confirm
  await page.waitForSelector('#timer');
  const ivs = await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews);
  assert(ivs[2].status === 'done', 'walk-in finished by rule 1');
  assert(ivs[3].contactId === lastId && ivs[3].facts.channel === 'divar' && ivs[3].status === 'active', 'seed interview, channel divar');
  // finish it, then rule 3: contact with a done interview
  await page.click('[data-end]');
  await page.click('#sheet [data-ask=finish]');
  await page.waitForSelector('#tab-summary:not([hidden]) h1');
  await dismissBackup();
  assert((await page.evaluate((id) => JSON.parse(localStorage['interview-app-v1']).contacts.find((c) => c.id === id).status, lastId)) === 'done', 'contact marked done');
  await page.evaluate((id) => { import('./app.js').then((m) => { window.__p = m.beginFor(id); }); }, lastId);
  await page.waitForSelector('#sheet [data-ask=continue]');
  assert((await page.textContent('#sheet')).includes('ادامه‌ی قبلی') && (await page.textContent('#sheet')).includes('مصاحبه‌ی تازه'), 'rule 3 sheet');
  await page.click('#sheet [data-ask=continue]');
  await page.waitForSelector('#tab-interview .banner');
  await page.click('[data-done]');
  await page.evaluate(() => { import('./app.js').then((m) => { window.__p = m.beginFor('nope'); }); });
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('پیدا نشد'));
  assert((await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews.length)) === 4, 'missing contact starts nothing');
  const doneId = await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews[0].id);
  await page.evaluate(async (id) => { (await import('./app.js')).openPast(id); }, doneId);
  assert((await page.textContent('#tab-interview .banner')).includes('ویرایش مصاحبه‌ی'), 'edit banner');
  assert(await page.$eval('#more-qs', (d) => d.open), 'old answers open the section in edit mode');
  assert((await page.locator('#tab-interview .hint:visible').count()) === 0, 'no key hints in edit mode');
  assert((await page.locator('#timer').count()) === 0 && (await page.locator('[data-end]').count()) === 0, 'no timer or end in edit mode');
  await page.click('.q[data-n="1"]');
  await page.fill('#sheet textarea', 'ویرایش بعدی');
  assert((await page.locator('#tab-interview .hint:visible').count()) === 0, 'no key hints after an edit in edit mode');
  await page.goBack();
  assert((await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews[0].notes.q1)) === 'ویرایش بعدی', 'past interview autosaved');
  // leaving the interview tab drops edit mode
  await page.click('nav [data-tab=summary]');
  await page.click('nav [data-tab=interview]');
  assert(!(await page.textContent('#tab-interview')).includes('ویرایش مصاحبه‌ی'), 'edit banner gone after tab round trip');
  await page.evaluate(async (id) => { (await import('./app.js')).openPast(id); }, doneId);
  await page.click('[data-done]');
  await page.waitForFunction(() => document.querySelector('#tab-summary h1')?.textContent.trim() === 'خلاصه');
  await page.reload();
  await page.waitForSelector('[data-walkin]');

  step('14b stale second tab does not overwrite');
  {
    const p2 = await ctx.newPage();
    await p2.goto(base);
    await p2.waitForSelector('h1:visible');
    // block p2's storage listener so only the save guard is under test
    await p2.evaluate(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true));
    const addContact = (pg, id) => pg.evaluate(async (cid) => {
      const m = await import('./app.js');
      m.state.contacts.push({ id: cid, title: cid, area: '', priority: 'A', link: '', status: 'new', bookedAt: null, note: '', source: 'manual', updatedAt: new Date().toISOString() });
      return m.save();
    }, id);
    assert((await addContact(page, 'p1-x')) === true, 'page 1 saves');
    const [, saved] = await Promise.all([p2.waitForEvent('load'), addContact(p2, 'p2-x').catch(() => 'reloaded')]);
    assert(saved !== true, 'stale page save is refused');
    const stored = await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).contacts.map((c) => c.id));
    assert(stored.includes('p1-x') && !stored.includes('p2-x'), 'stale page left page 1 data alone');
    await p2.waitForSelector('h1:visible');
    assert(await p2.evaluate(async () => (await import('./app.js')).state.contacts.some((c) => c.id === 'p1-x')), 'stale page reloaded with page 1 data');
    // storage event reloads an idle second tab
    await Promise.all([p2.waitForEvent('load'), addContact(page, 'p1-y')]);
    await p2.waitForSelector('h1:visible');
    assert(await p2.evaluate(async () => (await import('./app.js')).state.contacts.some((c) => c.id === 'p1-y')), 'storage event reloads other tab');
    await p2.close();
    await page.evaluate(async () => {
      const m = await import('./app.js');
      m.state.contacts = m.state.contacts.filter((c) => !c.id.startsWith('p1-'));
      m.save();
    });
  }

  step('15 contacts tab: filters and rows');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const seed = await page.evaluate(async () => (await import('./data.js')).SEED);
  const store = () => page.evaluate(() => JSON.parse(localStorage['interview-app-v1']));
  const rows = page.locator('#tab-contacts .row');
  const first = rows.first();
  const closed = () => page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  await page.click('nav [data-tab=contacts]');
  assert((await page.textContent('#tab-contacts h1')).trim() === 'مخاطبان', 'contacts h1');
  const chips = (await page.locator('#tab-contacts .chip').allTextContents()).map((t) => t.trim());
  assert(chips.join('|') === 'کارها|قرارها|انجام‌شده|همه', 'chips: ' + chips);
  // the last seed contact was finished in step 13b, so it is not a todo
  const todo = (await store()).contacts.filter((c) => ['new', 'messaged'].includes(c.status)).length;
  assert((await rows.count()) === seed.length - 1 && todo === seed.length - 1, 'todo rows ' + (await rows.count()));
  assert((await first.locator('h2').textContent()).trim() === seed[0].title && (await first.locator('h3').count()) === 0, 'first row is divar-1, title is an h2');
  assert((await first.locator('.st').getAttribute('aria-hidden')) === 'true', 'status pill hidden from readers');
  assert((await first.locator('[data-act=copy]').count()) === 1 && (await first.locator('a[target=_blank][rel=noopener][aria-label]').count()) === 1, 'copy action and divar link');
  assert((await first.locator('select option').count()) === 5, 'status select');

  step('16 copy sheet, mark messaged');
  await first.locator('[data-act=copy]').click();
  await page.waitForSelector('#sheet .opener');
  assert((await page.locator('#sheet .opener').count()) === 4, '4 openers');
  assert((await page.locator('#sheet button:has-text("کپی برای دوستم")').count()) === 1, 'friend copy button');
  await page.click('#sheet button:has-text("کپی پیام حسابدار")');
  assert((await page.evaluate(() => navigator.clipboard.readText())).startsWith('سلام، من رامین هستم'), 'clipboard text');
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('کپی شد'));
  await page.click('#sheet [data-mark]');
  await closed();
  assert((await first.locator('.st').textContent()).trim() === 'پیام دادم', 'pill messaged');
  assert((await first.locator('.act').textContent()).trim() === 'قرار گذاشتم', 'action book');
  assert((await store()).contacts[0].status === 'messaged', 'stored messaged');

  step('17 book, start, finish, view');
  await first.locator('.act').click();
  await page.waitForSelector('#sheet input[type=datetime-local]');
  await page.click('#sheet [data-save]');
  await closed();
  const c0 = (await store()).contacts[0];
  assert(c0.status === 'booked' && c0.bookedAt === null, 'booked without time');
  await page.click('[data-filter=booked]');
  assert((await rows.count()) === 1 && (await first.locator('.act').textContent()).trim() === 'شروع مصاحبه', 'booked row with start action');
  await first.locator('.act').click();
  await page.waitForSelector('#timer');
  assert((await page.textContent('#tab-interview h1')).trim() === seed[0].title, 'interview header has contact title');
  await page.click('[data-end]');
  await page.click('#sheet [data-ask=finish]');
  await page.waitForSelector('#tab-summary:not([hidden]) h1');
  await dismissBackup();
  await page.click('nav [data-tab=contacts]');
  await page.click('[data-filter=done]');
  const doneRow = rows.filter({ hasText: seed[0].title });
  assert((await doneRow.locator('.act').textContent()).trim() === 'دیدن مصاحبه', 'done row action');
  await doneRow.locator('.act').click();
  await page.waitForSelector('#tab-interview .banner');
  assert((await page.textContent('#tab-interview .banner')).includes('ویرایش مصاحبه‌ی'), 'opens past interview');
  await page.click('[data-done]');
  await page.click('nav [data-tab=contacts]');

  step('17b status select, booking with a time');
  await page.click('[data-filter=todo]');
  const row1 = rows.filter({ hasText: seed[1].title });
  const before = (await store()).contacts[1];
  await row1.locator('select').selectOption('messaged');
  assert(await page.evaluate(() => document.getElementById('sheet-host').hidden), 'select opens no sheet');
  const after = (await store()).contacts[1];
  assert(before.status === 'new' && after.status === 'messaged' && after.updatedAt !== before.updatedAt, 'select changed status and updatedAt');
  assert(await page.evaluate((id) => document.activeElement?.dataset.status === id, seed[1].id), 'focus back on the row select');
  await row1.locator('.act').click();
  assert((await page.locator('#sheet .rb').count()) === 1 && (await page.textContent('#sheet .rb')).trim() === '' && (await page.locator('#sheet .rb').evaluate((e) => getComputedStyle(e).display)) === 'none', 'book sheet readback empty and takes no space at first');
  await page.fill('#sheet #book-at', '2026-12-10T10:30');
  const bookRb = (await page.textContent('#sheet .rb')).trim();
  assert(bookRb.includes('آذر') && bookRb.includes('۱۰:۳۰') && !/\d/.test(bookRb), 'book readback in Jalali: ' + bookRb);
  await page.click('#sheet [data-save]');
  await closed();
  await page.click('[data-filter=booked]');
  const pill = (await rows.filter({ hasText: seed[1].title }).locator('.st').textContent()).trim();
  assert(pill.includes('،') && pill.includes('۱۰:۳۰') && !/\d/.test(pill), 'booked pill with Persian time: ' + pill);
  await rows.filter({ hasText: seed[1].title }).locator('select').selectOption('new');
  assert((await rows.count()) === 0 && (await page.evaluate(() => document.activeElement?.dataset.filter)) === 'booked', 'focus on chip when the row leaves');

  step('18 add, autosave, delete');
  await page.click('[data-add]');
  await page.waitForSelector('#sheet [data-f="contact.title"]');
  assert((await page.inputValue('#sheet [data-f="contact.title"]')) === '', 'empty edit sheet');
  assert((await page.locator('#sheet [data-del]:visible').count()) === 0 && (await page.locator('#sheet [data-start]:visible').count()) === 0, 'no delete or start before first input');
  await page.click('#sheet [data-close]');
  await closed();
  const n0 = (await store()).contacts.length;
  assert(n0 === seed.length, 'untouched sheet leaves no blank row');
  await page.click('[data-add]');
  await page.fill('#sheet [data-f="contact.title"]', 'تست دستی');
  await page.selectOption('#sheet [data-f="contact.priority"]', 'B');
  await page.fill('#sheet [data-f="contact.bookedAt"]', '2026-12-10T10:30');
  assert((await page.textContent('#sheet .rb')).includes('۱۰:۳۰'), 'contact sheet readback');
  assert((await page.locator('#sheet [data-start]:visible').count()) === 1, 'start button after first input');
  assert((await page.locator('#sheet [data-del]:visible').count()) === 1, 'delete button on manual contact');
  await page.click('#sheet [data-close]');
  await closed();
  const m = (await store()).contacts[0];
  const iso = await page.evaluate(() => new Date('2026-12-10T10:30').toISOString());
  assert(m.title === 'تست دستی' && m.source === 'manual' && m.priority === 'B' && m.bookedAt === iso && m.id.startsWith('m-'), 'manual contact stored');
  assert((await store()).contacts.length === seed.length + 1, 'one manual contact');
  // the filter was «قرارها»: closing the sheet must switch to «کارها» so the new row shows
  assert((await page.getAttribute('[data-filter=todo]', 'aria-pressed')) === 'true', 'filter switched to todo');
  assert((await first.locator('h2').textContent()).trim() === 'تست دستی', 'manual row on top');
  await rows.nth(1).locator('[data-edit]').click();
  await page.waitForSelector('#sheet [data-f="contact.title"]');
  assert((await page.locator('#sheet [data-del]').count()) === 0, 'seed row has no delete');
  await page.click('#sheet [data-close]');
  await closed();
  await first.locator('[data-edit]').click();
  await page.click('#sheet [data-del]');
  await page.click('#sheet [data-ask=delete]');
  await closed();
  assert((await store()).contacts.length === seed.length, 'manual contact deleted');
  assert((await first.locator('h2').textContent()).trim() === seed[1].title, 'row gone');

  step('19 empty filter');
  await page.click('[data-filter=booked]');
  assert((await rows.count()) === 0 && (await page.locator('#tab-contacts [data-all]').textContent()).trim() === 'نمایش همه', 'empty line and show all');
  await page.click('#tab-contacts [data-all]');
  assert((await page.getAttribute('[data-filter=more]', 'aria-pressed')) === 'true' && (await rows.count()) === seed.length, 'show all switches to همه');

  step('20 summary tab');
  const orig = await page.evaluate(() => localStorage['interview-app-v1']);
  // specs: [status, pain_rating, pilot_interest]; interview i started (n - i) * 3 days ago, newest last
  const seedState = (specs, meta = {}) => page.evaluate(async ({ specs, meta }) => {
    const L = await import('./logic.js');
    const D = await import('./data.js');
    const t0 = Date.now();
    const st = L.newState(D.SEED, new Date(t0).toISOString());
    st.meta = { ...st.meta, onboarded: true, ...meta };
    st.interviews = specs.map(([status, pain, pilot], i) => {
      const at = new Date(t0 - (specs.length - i) * 3 * 86400000);
      const iv = L.newInterview({ id: 't' + i, contactId: i < 3 ? D.SEED[i].id : null, channel: 'divar', now: at });
      iv.status = status;
      if (status === 'done') iv.endedAt = new Date(at.getTime() + 1800000).toISOString();
      iv.facts.pain_rating = pain || '';
      iv.facts.pilot_interest = pilot || '';
      return iv;
    });
    localStorage['interview-app-v1'] = JSON.stringify(st);
  }, { specs, meta });
  const openSummary = async () => {
    await page.reload();
    await page.waitForSelector('nav [data-tab=summary]');
    await page.click('nav [data-tab=summary]');
    await page.waitForSelector('#tab-summary:not([hidden]) h1');
  };
  const sum = page.locator('#tab-summary');
  // 1 and 4 and 5 (no backup) and 6 (list)
  await seedState([['done', 'strong'], ['done', ''], ['abandoned'], ['active']], { lastBackupAt: null });
  await openSummary();
  const t1 = await sum.textContent();
  assert(t1.includes('۲ از ۵ مصاحبه') && t1.includes((await page.evaluate(async () => (await import('./data.js')).RULE_AFTER_5))), 'under 5: count and rule text');
  assert((await sum.locator('.verdict').count()) === 0 && (await sum.locator('.tally').count()) === 0, 'under 5: no verdict, no boxes');
  assert((await sum.locator('#warn-rating').textContent()).includes('۱ مصاحبه'), 'missing rating names the count');
  assert((await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp') && (await sum.locator('#backup-stamp').textContent()).trim() === 'هنوز پشتیبان نگرفته‌ای', 'no backup is red');
  assert((await sum.locator('#summary-actions').count()) === 1 && (await sum.locator('#summary-actions button').count()) === 4 && (await sum.locator('#summary-actions').textContent()).includes('۲ مصاحبه در فایل'), '#summary-actions has 4 buttons and the row count');
  assert((await sum.locator('h2').textContent()).trim() === 'مصاحبه‌ها', 'list heading');
  const ids = await sum.locator('[data-iv]').evaluateAll((els) => els.map((e) => e.dataset.iv));
  assert(ids.join() === 't3,t2,t1,t0', 'newest first ' + ids);
  const off = sum.locator('[data-iv=t2]');
  assert((await off.getAttribute('class')).includes('off') && (await off.locator('[data-del]').count()) === 1 && (await sum.locator('[data-del]').count()) === 1, 'abandoned greyed with delete only there');
  assert((await sum.locator('[data-iv=t3]').textContent()).includes('در حال انجام'), 'active label');
  // row buttons (.qbtn) stretch over the whole row with ::after, so their row is the tap target
  for (const b of await sum.locator('button:visible:not(.qbtn)').all()) assert((await b.boundingBox()).height >= 44, 'tap target ' + (await b.textContent()));
  for (const r of await sum.locator('.crow').all()) assert((await r.boundingBox()).height >= 44, 'row tap target');
  await off.locator('[data-del]').click();
  await page.click('#sheet [data-ask=delete]');
  await page.waitForFunction(() => !document.querySelector('#tab-summary [data-iv=t2]'));
  assert(await page.evaluate(() => document.activeElement?.tagName === 'H2'), 'focus on list heading after delete');
  assert((await sum.locator('[data-iv]').count()) === 3 && (await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).interviews.length)) === 3, 'abandoned deleted');
  await sum.locator('[data-iv=t1] [data-open]').click();
  await page.waitForSelector('#tab-interview .banner');
  assert((await page.textContent('#tab-interview .banner')).includes('ویرایش مصاحبه‌ی'), 'done row opens edit');
  await page.click('[data-done]');
  await page.waitForSelector('#tab-summary:not([hidden]) h1');
  await sum.locator('[data-iv=t3] [data-resume]').click();
  await page.waitForSelector('#timer');
  // 2 and 5 (fresh backup)
  await seedState([['done', 'strong'], ['done', 'medium'], ['done', 'weak'], ['done', 'strong'], ['done', 'weak']], { lastBackupAt: new Date().toISOString() });
  await openSummary();
  assert((await sum.locator('.tally i').count()) === 5 && (await sum.locator('.tally i.y').count()) === 3, '5 boxes, 3 filled');
  assert((await sum.locator('.tally').getAttribute('aria-label')) === '۳ از ۵' && (await sum.locator('.tally').getAttribute('role')) === 'img', 'tally announces count');
  await sum.locator('.tally').screenshot({ path: '/home/ramin/.claude/jobs/c8013be2/tmp/tally5.png' });
  assert((await sum.locator('.verdict').first().textContent()).trim() === 'ادامه بده: ۳ نفر از ۵ نفر درد واقعی داشتند', 'verdict continue');
  assert((await sum.locator('#warn-rating').count()) === 0, 'no warning when all rated');
  assert(!(await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp') && (await sum.locator('#backup-stamp').textContent()).trim() === 'آخرین پشتیبان: امروز', 'fresh backup not red');
  assert((await sum.locator('#tally10').count()) === 0, 'no second card under 10');
  // 3 and 5 (backup older than last interview)
  await seedState([['done', 'strong'], ['done', 'weak'], ['done', 'weak'], ['done', 'medium'], ['done', 'weak']], { lastBackupAt: new Date(Date.now() - 20 * 86400000).toISOString() });
  await openSummary();
  assert((await sum.locator('.verdict').first().textContent()).trim() === 'دست نگه دار یا مسیر را عوض کن', 'verdict stop');
  assert((await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp'), 'old backup is red');
  // 10+: second card
  const ten = (strong, yes) => Array.from({ length: 10 }, (_, i) => ['done', i < strong ? 'strong' : 'weak', i < yes ? 'yes' : 'no']);
  await seedState(ten(5, 3), { lastBackupAt: new Date().toISOString() });
  await openSummary();
  assert((await sum.locator('#tally10 .verdict').textContent()).includes('دمو'), 'pass10 verdict');
  await seedState(ten(5, 2), { lastBackupAt: new Date().toISOString() });
  await openSummary();
  assert((await sum.locator('#tally10 .verdict').textContent()).trim() === 'دست نگه دار یا مسیر را عوض کن', 'fail10 verdict');
  // 7 footer
  await seedState([], { persisted: true });
  await openSummary();
  const foot = await sum.locator('.foot').textContent();
  assert(foot.includes('ذخیره‌ی ماندگار: فعال') && /نسخه‌ی [۰-۹]+/.test(foot) && !foot.includes('v') && (await sum.locator('#offline-status').count()) === 1, 'footer text');
  assert(!(await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp') && (await sum.locator('#backup-stamp').textContent()).trim() === 'هنوز پشتیبان نگرفته‌ای', 'no red stamp with nothing to back up');
  await seedState([], { persisted: false });
  await openSummary();
  assert((await sum.locator('.foot').textContent()).includes('ذخیره‌ی ماندگار: فعال نشد'), 'footer persisted false');
  await seedState([], { persisted: null });
  await openSummary();
  assert((await sum.locator('.foot').textContent()).includes('پشتیبانی نمی‌شود'), 'footer persisted null');
  await seedState([['done', 'strong']], { lastBackupAt: new Date(Date.now() - 10 * 86400000).toISOString() });
  await openSummary();
  assert((await sum.locator('#backup-stamp').textContent()).trim() === 'آخرین پشتیبان: ۱۰ روز پیش', 'backup N days old in Persian digits');
  await seedState([['done', 'strong']], { lastBackupAt: null });
  await openSummary();
  assert((await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp'), 'no backup with a done interview is red');
  assert((await sum.locator('h2').evaluate((h) => h.tabIndex)) === -1, 'list heading focusable');
  // guide reopened by an onboarded user returns to the same tab
  await sum.locator('[data-guide]').click();
  await page.waitForSelector('#onboard h1');
  await page.click('#onboard-start');
  await page.waitForSelector('#onboard', { state: 'detached' });
  assert((await page.getAttribute('nav [data-tab=summary]', 'aria-current')) === 'page', 'guide returns to summary');
  await page.evaluate((o) => { localStorage['interview-app-v1'] = o; }, orig);
  await page.reload();
  await page.waitForSelector('nav [data-tab=summary]');

  step('20c empty progress, walk-in name, pain flag, start from contact');
  const emptyBig = async (n) => {
    await seedState(Array.from({ length: n }, () => ['done', 'strong']), {});
    await page.reload();
    await page.waitForSelector('#tab-interview .big');
    return (await page.textContent('#tab-interview .big')).trim();
  };
  assert((await emptyBig(4)) === '۴ از ۵' && (await emptyBig(5)) === '۵ از ۱۰' && (await emptyBig(12)) === '۱۲ مصاحبه', 'progress target 5, then 10, then plain count');
  // a failed 5-check: no 10-goal, the stop verdict and the 5-rule instead
  await seedState(Array.from({ length: 5 }, () => ['done', 'weak']), {});
  await page.reload();
  await page.waitForSelector('#tab-interview .big');
  assert((await page.textContent('#tab-interview .big')).trim() === '۵ مصاحبه' && (await page.locator('#tab-interview .bar').count()) === 0, 'failed check: plain count, no bar');
  assert((await page.textContent('#tab-interview .verdict.no')).trim() === 'دست نگه دار یا مسیر را عوض کن', 'failed check: stop verdict');
  assert((await page.textContent('#tab-interview .row')).includes(await page.evaluate(async () => (await import('./data.js')).RULE_AFTER_5)), 'failed check: rule 5 text');
  // walk-in title falls back to the typed name; timer turns red after 20 minutes
  await seedState([], {});
  await page.reload();
  await page.waitForSelector('[data-walkin]');
  await page.evaluate(async () => { (await import('./app.js')).startInterview(null, 'walkin'); });
  await page.waitForSelector('#timer');
  assert(!(await page.getAttribute('#timer', 'class'))?.includes('late'), 'timer not late at start');
  assert(!(await page.getAttribute('#timer', 'class'))?.includes('over'), 'timer not over at start');
  assert(await page.locator('#end-bottom').isHidden(), 'no bottom finish before 5:00 with an empty short set');
  await page.click('[data-toggle-facts]');
  await page.fill('#facts-form [data-f="facts.name"]', 'آقای رضایی');
  assert((await page.textContent('#tab-interview h1')).trim() === 'آقای رضایی', 'header shows the typed name');
  await page.fill('#facts-form [data-f="facts.clients_count"]', '5');
  assert(!(await page.$eval('#more-qs', (d) => d.open)), 'a Q1 fact does not open the section');
  const backdate = (min) => page.evaluate(async (m) => { const a = await import('./app.js'); a.state.interviews[0].startedAt = new Date(Date.now() - m * 60000).toISOString(); a.save(); a.render(); }, min);
  // the live tick crosses 5:00 without a re-render
  await page.evaluate(async () => { const m = await import('./app.js'); m.state.interviews[0].startedAt = new Date(Date.now() - (5 * 60000 - 500)).toISOString(); });
  await page.waitForTimeout(1500);
  assert(((await page.getAttribute('#timer', 'class')) || '').includes('over'), 'tick adds over at 5:00');
  assert(!(await page.textContent('#timer')).includes('از') && /^[۰-۹]{2}:[۰-۹]{2}$/.test((await page.textContent('#timer')).trim()), 'timer text drops the target after 5:00: ' + (await page.textContent('#timer')));
  assert(await page.locator('#end-bottom').isVisible() && !(await page.getAttribute('#end-bottom', 'class') || '').includes('dark'), 'live tick shows the bottom finish at 5:00, outline style');
  await backdate(6);
  const cls = async () => (await page.getAttribute('#timer', 'class')) || '';
  assert((await cls()).includes('over') && !(await cls()).includes('late'), 'timer over after 5:00, not late');
  await backdate(21);
  assert((await cls()).includes('late') && (await cls()).includes('over'), 'timer late and over after 20:00');
  // with a rating the finish sheet has no pain warning
  await page.check('#facts-form [data-f="facts.pain_rating"][value="strong"]');
  assert((await page.textContent('#short-progress')).trim() === '۱ از ۵', 'rating counts for Q14');
  await page.click('.q[data-n="9"]');
  await page.fill('#sheet textarea', 'الف');
  await page.click('#sheet [data-step="1"]');
  await page.fill('#sheet textarea', 'ب');
  await page.click('#sheet [data-step="1"]');
  await page.fill('#sheet textarea', 'ج');
  assert((await page.textContent('#short-progress')).trim() === '۴ از ۵' && (await page.locator('#end-bottom').isVisible()) && !(await page.getAttribute('#end-bottom', 'class') || '').includes('dark'), 'four of five but over time: bottom finish, outline');
  await page.click('#sheet [data-step="1"]');
  await page.fill('#sheet textarea', 'د');
  assert((await page.textContent('#short-progress')).trim() === '۵ از ۵', 'five of five');
  await page.click('#sheet [data-step="1"]');
  assert((await page.textContent('#sheet h2')).includes('سؤال ۱،'), 'next after 18 is 1');
  await page.fill('#sheet textarea', 'اضافه');
  await page.goBack();
  assert(await page.locator('#end-bottom').isVisible() && (await page.getAttribute('#end-bottom', 'class')).includes('dark'), 'bottom finish visible and dark at five');
  assert((await page.getAttribute('#end-top', 'class') || '').includes('dark'), 'top finish dark at five');
  assert(await page.$eval('#more-qs', (d) => d.open), 'a note in the 13 opens the section');
  await page.reload();
  await page.waitForSelector('#timer');
  assert(await page.locator('#end-bottom').isVisible() && (await page.getAttribute('#end-bottom', 'class')).includes('dark'), 'render of a 5/5 interview shows the dark bottom finish without any edit');
  assert(await page.$eval('#more-qs', (d) => d.open), 'open after reload');
  await page.click('#more-qs summary');
  await page.click('.q[data-n="9"]');
  await page.fill('#sheet textarea', 'بیشتر');
  await page.goBack();
  assert(!(await page.$eval('#more-qs', (d) => d.open)), 'short-question typing keeps it closed');
  await page.click('.q[data-n="18"]');
  assert((await page.locator('#sheet h2 .xtra').count()) === 0, 'no extra marker on a short question');
  assert(!(await page.$eval('#more-qs', (d) => d.open)), 'visiting a short question keeps the section closed');
  await page.click('#sheet [data-step="1"]');
  assert((await page.locator('#sheet h2 .xtra').count()) === 1, 'extra marker on Q1');
  await page.click('#sheet [data-close]');
  await page.waitForFunction(() => document.getElementById('sheet-host').hidden);
  assert(await page.$eval('#more-qs', (d) => d.open), 'visiting a hidden question opens the section');
  await page.click('#end-bottom');
  assert(!(await page.textContent('#sheet')).includes('شدت درد ثبت نشده') && (await page.locator('#sheet [data-ask=pain]').count()) === 0, 'no pain flag when rated');
  await page.click('#sheet [data-ask=finish]');
  await page.waitForSelector('#tab-summary:not([hidden]) h1');
  await dismissBackup();
  assert((await page.textContent('#tab-summary [data-iv] h3')).trim() === 'آقای رضایی', 'summary row shows the typed name');
  // start from any contact, here a declined one
  await page.evaluate(async () => { const m = await import('./app.js'); m.state.contacts[2].status = 'declined'; m.save(); });
  await page.click('nav [data-tab=contacts]');
  await page.click('[data-filter=more]');
  await rows.nth(2).locator('[data-edit]').click();
  await page.waitForSelector('#sheet [data-start]');
  await page.click('#sheet [data-start]');
  await page.waitForSelector('#timer');
  const startedFor = (await store()).interviews.at(-1);
  assert(startedFor.contactId === seed[2].id && startedFor.status === 'active', 'interview started for the declined contact');
  await page.click('[data-abandon]');
  await page.click('#sheet [data-ask=abandon]');
  await page.waitForSelector('[data-walkin]');
  await page.evaluate((o) => { localStorage['interview-app-v1'] = o; }, orig);
  await page.reload();
  await page.waitForSelector('nav [data-tab=summary]');

  step('20b export, backup, restore');
  const lsRaw = () => page.evaluate(() => localStorage['interview-app-v1']);
  const toastText = () => page.evaluate(() => document.getElementById('toast').textContent);
  await seedState([['done', 'strong'], ['done', 'weak']], { lastBackupAt: null });
  await openSummary();
  const [csvDl] = await Promise.all([page.waitForEvent('download'), sum.locator('[data-csv]').click()]);
  assert(/^accountant-log-\d{4}-\d{2}-\d{2}\.csv$/.test(csvDl.suggestedFilename()), 'csv name ' + csvDl.suggestedFilename());
  const csvBytes = fs.readFileSync(await csvDl.path());
  assert(csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf, 'csv starts with BOM');
  assert(csvBytes.toString('utf8').slice(1).startsWith('date,name,channel,city,'), 'csv header');
  await page.waitForFunction(() => JSON.parse(localStorage['interview-app-v1']).meta.lastCsvAt);
  const [bkDl] = await Promise.all([page.waitForEvent('download'), sum.locator('[data-backup]').click()]);
  assert(/^interview-backup-\d{4}-\d{2}-\d{2}\.json$/.test(bkDl.suggestedFilename()), 'backup name');
  assert((await toastText()).includes(bkDl.suggestedFilename()) && (await toastText()).includes('دانلود شد'), 'download toast names the file');
  const bkText = fs.readFileSync(await bkDl.path(), 'utf8');
  assert(JSON.parse(bkText).v === 1, 'backup json v1');
  await page.waitForFunction(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt);
  await page.waitForFunction(() => document.getElementById('backup-stamp').textContent.includes('امروز'));
  assert(!(await sum.locator('#backup-stamp').getAttribute('class')).includes('stamp'), 'stamp not red after backup');
  // share sheet cancelled: no stamp, no download fallback
  const stampBefore = (await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt));
  await page.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = () => Promise.reject(new DOMException('', 'AbortError'));
  });
  const fellBack = page.waitForEvent('download', { timeout: 1500 }).then(() => true, () => false);
  await sum.locator('[data-backup]').click();
  assert(!(await fellBack), 'share cancel starts no download');
  assert((await page.evaluate(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt)) === stampBefore, 'share cancel leaves lastBackupAt');
  await page.evaluate(() => { delete navigator.canShare; delete navigator.share; });
  // bad file
  const rawBefore = await lsRaw();
  await page.setInputFiles('#restore-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":2}') });
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('این فایل پشتیبان این برنامه نیست'));
  assert((await lsRaw()) === rawBefore && (await page.evaluate(() => localStorage['interview-app-v1-before-restore'] ?? null)) === null, 'bad file changes nothing');
  // restore fails safe when the copy cannot be written
  const addManual = () => page.evaluate(async () => {
    const m = await import('./app.js');
    m.state.contacts.push({ id: 'm-x', title: 'دستی', area: '', priority: 'A', link: '', status: 'new', bookedAt: null, note: '', source: 'manual', updatedAt: new Date().toISOString() });
    m.state.meta.persisted = true;
    m.save();
  });
  const good = { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(bkText) };
  await addManual();
  await page.evaluate(() => {
    window.__setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k.endsWith('before-restore')) throw new Error('quota'); return window.__setItem.call(this, k, v); };
  });
  await page.setInputFiles('#restore-file', good);
  await page.waitForSelector('#sheet [data-ask=go]');
  await page.click('#sheet [data-ask=go]');
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('بازیابی انجام نشد: نسخه‌ی فعلی ذخیره نشد'));
  assert((await page.evaluate(async () => (await import('./app.js')).state.contacts.some((c) => c.id === 'm-x'))), 'failed copy keeps current state');
  assert(JSON.parse(await lsRaw()).contacts.some((c) => c.id === 'm-x'), 'failed copy keeps stored state');
  await page.evaluate(() => { Storage.prototype.setItem = window.__setItem; });
  // restore refuses to claim success when the new state cannot be saved
  await page.evaluate(() => {
    Storage.prototype.setItem = function (k, v) { if (k === 'interview-app-v1') throw new Error('quota'); return window.__setItem.call(this, k, v); };
  });
  await page.setInputFiles('#restore-file', good);
  await page.waitForSelector('#sheet [data-ask=go]');
  await page.click('#sheet [data-ask=go]');
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('بازیابی ذخیره نشد'));
  assert((await toastText()) !== 'بازیابی شد', 'no success toast when save fails');
  assert((await page.evaluate(async () => (await import('./app.js')).state.contacts.some((c) => c.id === 'm-x'))), 'save failure rolls memory back');
  assert(JSON.parse(await lsRaw()).contacts.some((c) => c.id === 'm-x'), 'save failure keeps stored state');
  await page.evaluate(() => { Storage.prototype.setItem = window.__setItem; });
  // good restore
  await page.evaluate(async () => { (await import('./app.js')).startInterview(null, 'walkin'); });
  await page.setInputFiles('#restore-file', good);
  await page.waitForSelector('#sheet [data-ask=go]');
  const sheetText = await page.textContent('#sheet');
  assert(sheetText.includes('آخرین تغییر در فایل:') && sheetText.includes('مصاحبه‌ی در حال انجام هم جایگزین می‌شود'), 'confirm shows file date and the active interview ' + sheetText);
  assert(sheetText.includes(`${seed.length}`.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) + ' مخاطب') && sheetText.includes('۲ مصاحبه'), 'confirm shows counts ' + sheetText);
  await page.click('#sheet [data-ask=go]');
  await closed();
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('بازیابی شد'));
  const restored = JSON.parse(await lsRaw());
  assert(!restored.contacts.some((c) => c.id === 'm-x') && restored.contacts.length === seed.length, 'manual contact gone');
  assert(restored.meta.persisted === true, 'persisted kept from this phone');
  assert(restored.meta.lastBackupAt, 'newer lastBackupAt kept after restore');
  assert(JSON.parse(await page.evaluate(() => localStorage['interview-app-v1-before-restore'])).contacts.some((c) => c.id === 'm-x'), 'before-restore copy holds the old state');
  // the confirm shows the newest change inside the file, not the file's own date
  {
    const old = JSON.parse(bkText);
    const T = '2020-03-05T10:00:00.000Z';
    old.interviews.forEach((i) => { i.startedAt = T; i.endedAt = T; i.updatedAt = T; });
    old.contacts.forEach((c) => { c.updatedAt = T; });
    await page.setInputFiles('#restore-file', { name: 'o.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
    await page.waitForSelector('#sheet [data-ask=go]');
    const txt = await page.textContent('#sheet');
    const want = await page.evaluate(async (t) => { const d = new Date(t); return `${(await import('./logic.js')).faDate(t)}، ${(await import('./logic.js')).toFa(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}`.replace(/ /g, '\u00a0'); }, T);
    assert(txt.includes('آخرین تغییر در فایل: ' + want), 'confirm shows newest change in file: ' + txt);
    await page.click('#sheet [data-close]');
    await closed();
    old.interviews = []; old.contacts = [];
    await page.setInputFiles('#restore-file', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
    await page.waitForSelector('#sheet [data-ask=go]');
    assert(!(await page.textContent('#sheet')).includes('آخرین تغییر'), 'no stamps, no line');
    await page.click('#sheet [data-close]');
    await closed();
  }
  // a backup stamped newer than the phone's wins
  const future = '2099-01-01T00:00:00.000Z';
  const newer = JSON.parse(bkText);
  newer.meta.lastBackupAt = future;
  await page.setInputFiles('#restore-file', { name: 'n.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(newer)) });
  await page.waitForSelector('#sheet [data-ask=go]');
  await page.click('#sheet [data-ask=go]');
  await closed();
  await page.waitForFunction((f) => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt === f, future);
  // finishing shows the backup prompt
  await page.evaluate(async () => { (await import('./app.js')).startInterview(null, 'walkin'); });
  await page.waitForSelector('[data-end]');
  await page.click('[data-end]');
  await page.click('#sheet [data-ask=finish]');
  await page.waitForSelector('#tab-summary:not([hidden]) h1');
  // the backup button shares inside its own tap: the sheet is still open when share runs
  await page.evaluate(() => {
    window.__shareOpen = null;
    navigator.canShare = () => true;
    navigator.share = () => { window.__shareOpen = !document.getElementById('sheet-host').hidden; return Promise.resolve(); };
  });
  await page.waitForSelector('#sheet [data-bk]');
  await page.click('#sheet [data-bk]');
  await closed();
  assert((await page.evaluate(() => window.__shareOpen)) === true, 'share starts inside the click, before the sheet closes');
  await page.waitForFunction(() => JSON.parse(localStorage['interview-app-v1']).meta.lastBackupAt !== '2099-01-01T00:00:00.000Z');
  await page.evaluate(() => { delete navigator.canShare; delete navigator.share; });

  step('21 sw ASSETS match shipped files');
  {
    const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    const v = appSrc.match(/VERSION = '([^']+)'/)?.[1];
    assert(v && src.match(/const CACHE = 'interview-([^']+)'/)?.[1] === v, 'sw CACHE matches app VERSION');
    const listed = [...src.match(/const ASSETS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    for (const a of listed) assert(a === './' || fs.existsSync(path.join(ROOT, a)), 'ASSETS path exists: ' + a);
    const shipped = [
      ...['fonts', 'icons'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).map((f) => `${d}/${f}`)),
      ...fs.readdirSync(ROOT).filter((f) => /\.(html|css|js|webmanifest)$/.test(f) && f !== 'sw.js'),
    ];
    for (const f of shipped) assert(listed.includes(f), 'shipped file missing from ASSETS: ' + f);
  }

  step('22 service worker ready');
  await page.evaluate(() => Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rej) => setTimeout(() => rej(new Error('service worker never became ready (10s)')), 10000)),
  ]));
  await page.click('nav [data-tab=summary]');
  await page.waitForFunction(() => document.getElementById('offline-status')?.textContent.trim() === 'آماده‌ی کار آفلاین');

  step('23 offline reload (last browser step)');
  // an in-progress interview with a note, so reload has stored data to show
  await page.evaluate(async () => { (await import('./app.js')).startInterview(null, 'walkin'); });
  await page.click('.q[data-n="9"]');
  await page.fill('#sheet textarea', 'یادداشت آفلاین');
  await page.goBack();
  if (server) { server.closeAllConnections(); server.close(); }
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('h1:visible');
  assert((await page.locator('nav [data-tab]').count()) === 3, 'offline: tab bar renders');
  assert((await page.locator('h1:visible').count()) >= 1, 'offline: h1 present');
  assert((await page.textContent('.q[data-n="9"] .note1')).trim() === 'یادداشت آفلاین', 'offline: stored note shown');
  assert((await page.evaluate(async () => (await document.fonts.load('16px Vazirmatn')).length)) > 0, 'offline: font loads');

  step('24 no errors');
  const real = errors.filter((e) => !e.includes('net::ERR_INTERNET_DISCONNECTED'));
  assert(real.length === 0, real.join('\n'));
} catch (e) {
  failed = e;
} finally {
  await browser.close();
  if (server?.listening) { server.closeAllConnections(); server.close(); }
}
if (failed) { console.error(failed.message); console.error(errors.join('\n')); process.exit(1); }
console.log('smoke ok');
