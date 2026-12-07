// Pure logic: no DOM, no storage, no Date code at module top level.
import { LOG_HEADERS, FACT_KEYS, QUESTIONS, SHORT, ORDER } from './data.js';

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export const normalizeDigits = (s) =>
  String(s ?? '')
    .replace(/[۰-۹]/g, (c) => FA.indexOf(c))
    .replace(/[٠-٩]/g, (c) => AR.indexOf(c))
    .replace(/\D/g, '');

export const toFa = (x) => String(x).replace(/\d/g, (d) => FA[d]);

export function tomanText(digits) {
  if (!digits) return '';
  const n = BigInt(digits);
  const parts = [
    [n / 1000000000n, 'میلیارد'],
    [(n / 1000000n) % 1000n, 'میلیون'],
    [(n / 1000n) % 1000n, 'هزار'],
    [n % 1000n, ''],
  ]
    .filter(([v]) => v > 0n)
    .map(([v, w]) => toFa(`${v}${w ? ' ' + w : ''}`));
  return (parts.length ? parts.join(' و ') : '۰') + ' تومان';
}

const p2 = (n) => String(n).padStart(2, '0');

export const localDate = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

export function faDate(iso) {
  // date-only strings are local days; Date() would read them as UTC
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(iso);
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

const dayNum = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;

export function daysAgoText(iso, nowMs) {
  if (iso == null) return '';
  const n = Math.round(dayNum(new Date(nowMs)) - dayNum(new Date(iso)));
  if (n <= 0) return 'امروز';
  if (n === 1) return 'دیروز';
  return `${toFa(n)} روز پیش`;
}

export function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return toFa(`${p2(Math.floor(s / 60))}:${p2(s % 60)}`);
}

const defaultMeta = () => ({ onboarded: false, persisted: null, lastBackupAt: null, lastCsvAt: null });

export function newState(seed, nowIso) {
  return {
    v: 1,
    contacts: seed.map((r) => ({ ...r, status: 'new', bookedAt: null, note: '', source: 'seed', updatedAt: nowIso })),
    interviews: [],
    meta: defaultMeta(),
  };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// Returns null when o is a valid v1 state, else the failed reason: 'version' or 'shape'.
function check(o) {
  if (o === null || typeof o !== 'object' || Array.isArray(o) || o.v !== 1) return 'version';
  if (!Array.isArray(o.contacts) || !Array.isArray(o.interviews)) return 'shape';
  if (!o.contacts.every(isObj) || !o.interviews.every((iv) => isObj(iv) && isObj(iv.facts) && isObj(iv.notes))) return 'shape';
  return null;
}

const withMeta = (o) => ({
  ...o,
  meta: { ...defaultMeta(), ...(o.meta && typeof o.meta === 'object' ? o.meta : {}) },
});

export function parseState(raw, seed, nowIso) {
  if (raw === null) return { state: newState(seed, nowIso), error: null };
  let o;
  try {
    o = JSON.parse(raw);
  } catch {
    o = undefined;
  }
  if (o === undefined || check(o)) return { state: newState(seed, nowIso), error: 'corrupt' };
  return { state: withMeta(o), error: null };
}

export function validateBackup(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'json' };
  }
  const reason = check(o);
  if (reason) return { ok: false, reason };
  return { ok: true, state: withMeta(o), counts: { contacts: o.contacts.length, interviews: o.interviews.length } };
}

export function newInterview({ id, contactId, channel, now }) {
  const iso = now.toISOString();
  const facts = Object.fromEntries(FACT_KEYS.map((k) => [k, '']));
  Object.assign(facts, { date: localDate(now), city: 'مشهد', channel });
  const notes = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [`q${i + 1}`, '']));
  return { id, contactId, status: 'active', startedAt: iso, endedAt: null, updatedAt: iso, facts, notes };
}

const filled = (v) => typeof v === 'string' && v.trim() !== '';

export function isFilled(iv, n) {
  const q = QUESTIONS.find((x) => x.n === n);
  return filled(iv.notes[`q${n}`]) || q.fields.some((f) => filled(iv.facts[f]));
}

export const emptyKeys = (iv) =>
  ORDER.filter((n) => QUESTIONS.find((q) => q.n === n).key && !isFilled(iv, n));

export const keyHints = (iv) =>
  emptyKeys(iv).filter((m) => ORDER.slice(ORDER.indexOf(m) + 1).some((n) => filled(iv.notes[`q${n}`])));

export const shortFilled = (iv) => SHORT.filter((n) => isFilled(iv, n)).length;

export const moreHasNote = (iv) => ORDER.some((n) => !SHORT.includes(n) && filled(iv.notes[`q${n}`]));

const PILOT = { yes: 'بله', maybe: 'شاید', no: 'نه' };

export function factsLine(iv) {
  const f = iv.facts;
  const parts = [];
  if (filled(f.clients_count)) parts.push(`${toFa(f.clients_count.trim())} مشتری`);
  const t = tomanText(normalizeDigits(f.charge_per_client_toman));
  if (t) parts.push(`ماهی ${t.replace(' تومان', '')}`);
  if (PILOT[f.pilot_interest]) parts.push(`پایلوت: ${PILOT[f.pilot_interest]}`);
  return parts.join('، ');
}

export const isHit = (iv) => ['strong', 'medium'].includes(iv.facts.pain_rating);

export function tally(interviews) {
  const d = interviews.filter((iv) => iv.status === 'done');
  const count = (pred) => d.filter(pred).length;
  const done = d.length;
  const hits = count(isHit);
  const strong = count((iv) => iv.facts.pain_rating === 'strong');
  const pilotYes = count((iv) => iv.facts.pilot_interest === 'yes');
  return {
    done,
    hits,
    pass5: done >= 5 ? hits >= 3 : null,
    strong,
    pilotYes,
    pass10: done >= 10 ? strong >= 5 && pilotYes >= 3 : null,
    missingRating: count((iv) => !filled(iv.facts.pain_rating)),
  };
}

const NOTE_KEYS = Array.from({ length: 18 }, (_, i) => `q${i + 1}`);
export const CSV_HEADERS = [...LOG_HEADERS, 'pain_rating', 'contact_title', 'contact_link', ...NOTE_KEYS.map((k) => `${k}_note`)];

const esc = (v) => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buildCsv(state) {
  const byId = new Map(state.contacts.map((c) => [c.id, c]));
  const rows = state.interviews
    .filter((iv) => iv.status === 'done')
    .sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0))
    .map((iv) => {
      const c = byId.get(iv.contactId);
      return [
        ...LOG_HEADERS.map((h) => iv.facts[h.replace(/\(.*\)$/, '')]),
        iv.facts.pain_rating,
        c ? c.title : '',
        c ? c.link : '',
        ...NOTE_KEYS.map((k) => iv.notes[k]),
      ];
    });
  return '\uFEFF' + [CSV_HEADERS, ...rows].map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}

export const csvName = (d) => `accountant-log-${localDate(d)}.csv`;
