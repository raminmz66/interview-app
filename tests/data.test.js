import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOG_HEADERS, FACT_KEYS, FIELDS, QUESTIONS, SHORT, ORDER, SEED, OPENERS } from '../data.js';

const csv = readFileSync('/home/ramin/projects/idea/validation/accountant-log.csv', 'utf8');

test('log headers match csv', () => {
  assert.deepEqual(LOG_HEADERS, csv.split(/\r?\n/)[0].split(','));
});

test('fact keys', () => {
  assert.equal(FACT_KEYS.length, 18);
  assert.ok(FACT_KEYS.includes('pilot_interest'));
  assert.ok(FACT_KEYS.includes('pain_rating'));
  for (const k of FACT_KEYS) assert.ok(FIELDS[k], k);
});

test('questions', () => {
  assert.equal(QUESTIONS.length, 18);
  assert.deepEqual(QUESTIONS.filter(q => q.key).map(q => q.n), [9, 14, 16, 17]);
  assert.deepEqual(SHORT, [14, 9, 16, 17, 18]);
  assert.deepEqual(ORDER, [14, 9, 16, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 15]);
  for (const q of QUESTIONS) for (const f of q.fields) assert.ok(FACT_KEYS.includes(f), f);
  assert.ok(QUESTIONS[0].text.startsWith('الان تقریباً برای چند تا مشتری'));
});

test('seed', () => {
  assert.equal(SEED.length, 30);
  const want = Array.from({ length: 30 }, (_, i) => 'divar-' + (i + 1)).sort();
  assert.deepEqual(SEED.map(s => s.id).sort(), want);
  const r = SEED.map(s => 'ABSCX'.indexOf(s.priority));
  assert.ok(r.every((v, i) => v >= 0 && (i === 0 || v >= r[i - 1])));
  assert.equal(SEED[0].id, 'divar-1');
  const last = SEED[29];
  assert.equal(last.id, 'divar-30');
  assert.equal(last.priority, 'X');
});

test('openers', () => {
  assert.deepEqual(OPENERS.map(o => o.id), ['A1', 'A2', 'A3', 'walkin']);
  assert.equal(OPENERS[0].copies.length, 2);
  const c2 = OPENERS[0].copies[1].text;
  assert.ok(c2.startsWith('سلام، من رامین هستم'));
  assert.ok(!/[«»]/.test(c2));
  for (const o of OPENERS) for (const c of o.copies) {
    assert.ok(c.text.includes('۵ دقیقه'), o.id + ' asks for 5 minutes');
    assert.ok(!c.text.includes('۲۰'), o.id + ' has no 20 minutes');
  }
  assert.ok(OPENERS[0].copies[0].text.includes(`«${c2}»`), 'A1 copy 1 wraps copy 2');
});
