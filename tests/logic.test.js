process.env.TZ = 'Asia/Tehran';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED, LOG_HEADERS } from '../data.js';
import {
  normalizeDigits, toFa, tomanText, localDate, faDate, daysAgoText, clockText,
  newState, parseState, validateBackup, newInterview, isFilled, keyHints, emptyKeys, shortFilled, moreHasNote,
  factsLine, tally, isHit, CSV_HEADERS, buildCsv, csvName,
} from '../logic.js';

const NOW = '2026-12-07T08:00:00.000Z';
const mk = (status, facts = {}, extra = {}) => {
  const base = newInterview({ id: 'x', contactId: null, channel: 'divar', now: new Date(2026, 11, 7, 10) });
  return { ...base, status, ...extra, facts: { ...base.facts, ...facts } };
};

test('normalizeDigits', () => {
  assert.equal(normalizeDigits('۸۰۰٬۰۰۰'), '800000');
  assert.equal(normalizeDigits('٣٤٥'), '345');
  assert.equal(normalizeDigits('1,200,000'), '1200000');
  assert.equal(normalizeDigits('۱۲ تا'), '12');
  assert.equal(normalizeDigits('abc'), '');
  assert.equal(normalizeDigits('۸۰۰ هزار'), '800');
  assert.equal(normalizeDigits('۱٫۵ میلیون'), '15');
});

test('toFa', () => {
  assert.equal(toFa('12:05 ab'), '۱۲:۰۵ ab');
  assert.equal(toFa(7), '۷');
});

test('tomanText', () => {
  assert.equal(tomanText('800000'), '۸۰۰ هزار تومان');
  assert.equal(tomanText('1500000'), '۱ میلیون و ۵۰۰ هزار تومان');
  assert.equal(tomanText('2000000'), '۲ میلیون تومان');
  assert.equal(tomanText('750'), '۷۵۰ تومان');
  assert.equal(tomanText('1250'), '۱ هزار و ۲۵۰ تومان');
  assert.equal(tomanText('3000000000'), '۳ میلیارد تومان');
  assert.equal(tomanText(''), '');
  assert.equal(tomanText('0'), '۰ تومان');
});

test('localDate uses local day, not UTC day', () => {
  assert.equal(localDate(new Date('2026-12-06T21:30:00Z')), '2026-12-07');
});

test('faDate', () => {
  assert.equal(faDate('2026-12-07T08:00:00Z'), '۱۶ آذر ۱۴۰۵');
  assert.equal(faDate('2026-12-07'), '۱۶ آذر ۱۴۰۵');
});

test('daysAgoText', () => {
  const now = new Date(2026, 11, 7, 12).getTime();
  assert.equal(daysAgoText(null, now), '');
  assert.equal(daysAgoText(new Date(2026, 11, 7, 0, 5).toISOString(), now), 'امروز');
  assert.equal(daysAgoText(new Date(2026, 11, 6, 23, 59).toISOString(), now), 'دیروز');
  assert.equal(daysAgoText(new Date(2026, 11, 4, 9).toISOString(), now), '۳ روز پیش');
  const early = new Date(2026, 11, 7, 1).getTime();
  assert.equal(daysAgoText(new Date(2026, 11, 6, 23).toISOString(), early), 'دیروز');
});

test('clockText', () => {
  assert.equal(clockText(550000), '۰۹:۱۰');
  assert.equal(clockText(3900000), '۶۵:۰۰');
});

test('newState', () => {
  const s = newState(SEED, NOW);
  assert.equal(s.v, 1);
  assert.deepEqual(s.interviews, []);
  assert.deepEqual(s.meta, { onboarded: false, persisted: null, lastBackupAt: null, lastCsvAt: null });
  assert.equal(s.contacts.length, SEED.length);
  assert.deepEqual(
    { ...s.contacts[0] },
    { ...SEED[0], status: 'new', bookedAt: null, note: '', source: 'seed', updatedAt: NOW },
  );
});

test('parseState', () => {
  const a = parseState(null, SEED, NOW);
  assert.equal(a.error, null);
  assert.equal(a.state.contacts.length, 30);
  assert.equal(parseState('{oops', SEED, NOW).error, 'corrupt');
  assert.equal(parseState('5', SEED, NOW).error, 'corrupt');
  assert.equal(parseState('null', SEED, NOW).error, 'corrupt');
  assert.equal(parseState('{"v":2,"contacts":[],"interviews":[]}', SEED, NOW).error, 'corrupt');
  assert.equal(parseState('{"v":1,"contacts":{},"interviews":[]}', SEED, NOW).error, 'corrupt');
  const bad = parseState('{"v":2}', SEED, NOW);
  assert.equal(bad.state.contacts.length, 30);
  const raw = JSON.stringify({ v: 1, contacts: [{ id: 'm' }], interviews: [], meta: { onboarded: true } });
  const ok = parseState(raw, SEED, NOW);
  assert.equal(ok.error, null);
  assert.deepEqual(ok.state.contacts, [{ id: 'm' }]);
  assert.equal(ok.state.meta.lastCsvAt, null);
  assert.equal(ok.state.meta.onboarded, true);
});

test('validateBackup', () => {
  assert.deepEqual(validateBackup('x'), { ok: false, reason: 'json' });
  assert.deepEqual(validateBackup('{"v":2,"contacts":[],"interviews":[]}'), { ok: false, reason: 'version' });
  assert.deepEqual(validateBackup('{"v":1,"contacts":[]}'), { ok: false, reason: 'shape' });
  const r = validateBackup('{"v":1,"contacts":[{"id":"a"},{"id":"b"}],"interviews":[{"facts":{},"notes":{}}]}');
  assert.equal(r.ok, true);
  assert.deepEqual(r.counts, { contacts: 2, interviews: 1 });
  assert.equal(r.state.meta.lastBackupAt, null);
  const iv = '{"facts":{},"notes":{}}';
  assert.equal(validateBackup(`{"v":1,"contacts":[],"interviews":[${iv}]}`).ok, true);
  for (const bad of [
    '{"v":1,"contacts":[],"interviews":[{}]}',
    '{"v":1,"contacts":[],"interviews":[null]}',
    '{"v":1,"contacts":[5],"interviews":[]}',
    '{"v":1,"contacts":[[]],"interviews":[]}',
  ]) assert.deepEqual(validateBackup(bad), { ok: false, reason: 'shape' }, bad);
  assert.equal(parseState('{"v":1,"contacts":[],"interviews":[{}]}', SEED, NOW).error, 'corrupt');
});

test('newInterview', () => {
  const iv = newInterview({ id: 'i1', contactId: 'divar-1', channel: 'walkin', now: new Date(2026, 11, 7, 1, 30) });
  assert.equal(iv.facts.date, '2026-12-07');
  assert.equal(iv.facts.city, 'مشهد');
  assert.equal(iv.facts.channel, 'walkin');
  assert.equal(iv.status, 'active');
  assert.equal(iv.endedAt, null);
  assert.equal(iv.contactId, 'divar-1');
  assert.equal(iv.startedAt, iv.updatedAt);
  assert.deepEqual(Object.keys(iv.notes), Array.from({ length: 18 }, (_, i) => `q${i + 1}`));
  assert.ok(Object.values(iv.notes).every((v) => v === ''));
  assert.equal(iv.facts.pain_rating, '');
});

test('isFilled / keyHints / emptyKeys', () => {
  const iv = mk('active');
  assert.deepEqual(keyHints(iv), []);
  assert.deepEqual(emptyKeys(iv), [14, 9, 16, 17]);
  iv.notes.q9 = 'x';
  assert.deepEqual(keyHints(iv), [14]);
  iv.facts.pain_rating = 'strong';
  assert.equal(isFilled(iv, 14), true);
  assert.deepEqual(emptyKeys(iv), [16, 17]);
  const late = mk('active'); late.notes.q18 = 'x';
  assert.deepEqual(keyHints(late), [14, 9, 16, 17]);
  const more = mk('active'); more.notes.q1 = 'x';
  assert.deepEqual(keyHints(more), [14, 9, 16, 17]);
  more.notes.q5 = '   ';
  assert.equal(isFilled(more, 5), false);
  more.notes.q5 = 'ok';
  assert.equal(isFilled(more, 5), true);
  assert.ok(!keyHints(more).includes(5) && !emptyKeys(mk('active')).includes(5));
});

test('shortFilled / moreHasNote', () => {
  const iv = mk('active');
  assert.equal(shortFilled(iv), 0);
  assert.equal(moreHasNote(iv), false);
  iv.facts.pain_rating = 'strong';
  iv.notes.q18 = 'x';
  assert.equal(shortFilled(iv), 2);
  assert.equal(moreHasNote(iv), false);
  iv.facts.clients_count = '12'; // a Q1 fact does not count
  assert.equal(moreHasNote(iv), false);
  iv.notes.q1 = ' ';
  assert.equal(moreHasNote(iv), false);
  iv.notes.q1 = 'y';
  assert.equal(moreHasNote(iv), true);
});

test('factsLine', () => {
  const iv = mk('active', { clients_count: '12', charge_per_client_toman: '800000', pilot_interest: 'maybe' });
  assert.equal(factsLine(iv), '۱۲ مشتری، ماهی ۸۰۰ هزار، پایلوت: شاید');
  assert.equal(factsLine(mk('active')), '');
});

test('isHit', () => {
  const hit = (pain_rating) => isHit({ facts: { pain_rating } });
  assert.deepEqual(['strong', 'medium', 'weak', ''].map(hit), [true, true, false, false]);
});

test('tally', () => {
  const many = (n, f) => Array.from({ length: n }, () => mk('done', f));
  assert.equal(tally(many(4, { pain_rating: 'strong' })).pass5, null);
  const t5 = tally([...many(2, { pain_rating: 'strong' }), ...many(1, { pain_rating: 'medium' }), ...many(2, { pain_rating: 'weak' })]);
  assert.equal(t5.pass5, true);
  assert.equal(t5.hits, 3);
  assert.equal(tally([...many(2, { pain_rating: 'strong' }), ...many(3, { pain_rating: 'weak' })]).pass5, false);
  const t = tally([...many(1, { pain_rating: 'strong' }), mk('abandoned', { pain_rating: 'strong' }), mk('active', { pain_rating: 'strong' })]);
  assert.equal(t.done, 1);
  assert.equal(t.strong, 1);
  assert.equal(tally(many(2, { pain_rating: '' })).missingRating, 2);
  const ten = (strong) => [
    ...many(strong, { pain_rating: 'strong', pilot_interest: 'yes' }).map((x, i) => (i < 3 ? x : { ...x, facts: { ...x.facts, pilot_interest: 'no' } })),
    ...many(10 - strong, { pain_rating: 'weak', pilot_interest: 'no' }),
  ];
  const a = tally(ten(5));
  assert.equal(a.pilotYes, 3);
  assert.equal(a.pass10, true);
  assert.equal(tally(ten(4)).pass10, false);
  assert.equal(tally(many(9, { pain_rating: 'strong' })).pass10, null);
});

test('buildCsv', () => {
  assert.equal(CSV_HEADERS.length, 38);
  const c = { id: 'c1', title: 'حسابدار, آزمون', link: 'https://divar.ir/v/1' };
  const a = mk('done', { name: 'الف', pilot_interest: 'maybe', pain_rating: 'strong' }, { contactId: 'c1', startedAt: '2026-12-02T08:00:00Z' });
  a.notes.q1 = 'گفت "سلام", بعد\nرفت';
  const b = mk('done', { name: 'ب' }, { startedAt: '2026-12-01T08:00:00Z' });
  const out = buildCsv({ contacts: [c], interviews: [a, b, mk('abandoned'), mk('active')] });
  assert.ok(out.startsWith('\uFEFF'));
  assert.ok(out.endsWith('\r\n'));
  assert.ok(out.includes('"گفت ""سلام"", بعد\nرفت"'));
  const lines = out.slice(1).split('\r\n');
  assert.equal(lines[0], CSV_HEADERS.join(','));
  assert.deepEqual(CSV_HEADERS.slice(0, 17), LOG_HEADERS);
  assert.equal(lines.length, 4); // header, 2 rows, trailing ''
  assert.ok(lines[1].includes(',ب,'));
  assert.ok(lines[2].includes(',الف,'));
  assert.ok(lines[2].includes(',maybe,'));
  assert.ok(lines[2].includes('"حسابدار, آزمون",https://divar.ir/v/1'));
  // pin columns on a row with no commas or quotes
  const plain = mk('done', { name: 'ج', pain_rating: 'weak', pilot_interest: 'yes' });
  plain.notes.q2 = 'x\ry';
  const row = buildCsv({ contacts: [], interviews: [plain] }).slice(1).split('\r\n')[1];
  assert.ok(row.includes('"x\ry"'));
  const cols = row.replace('"x\ry"', 'Q').split(',');
  assert.equal(cols.length, CSV_HEADERS.length);
  assert.equal(cols[CSV_HEADERS.indexOf('pain_rating')], 'weak');
  assert.equal(cols[CSV_HEADERS.indexOf('pilot_interest(yes/no/maybe)')], 'yes');
  assert.equal(cols[CSV_HEADERS.indexOf('q2_note')], 'Q');
  assert.equal(cols[CSV_HEADERS.indexOf('contact_title')], '');
});

test('csvName', () => {
  assert.equal(csvName(new Date(2026, 11, 7, 1, 30)), 'accountant-log-2026-12-07.csv');
});
