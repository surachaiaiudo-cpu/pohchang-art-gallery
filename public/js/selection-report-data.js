// Report of the selection result (รายงานผลการพิจารณาคัดเลือกศิลปิน, owner 2026-12-03): artists who passed and
// who did not pass, each part split by category (กลุ่มงาน). Built from GET /api/manage/:slug/roster.
// Pure functions, no DOM, unit-tested in tests/selection-report.test.js.
import { categoryOrder, NO_CATEGORY } from './report-data.js';
import { formatNo } from './roster-logic.js';

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// The parts, in printed order (owner 2026-12-03: pass + not pass, then also the artists not considered yet).
export const RESULT_PARTS = [
  { key: 'selected', label: 'ศิลปินที่ผ่านการพิจารณา', short: 'ผ่าน' },
  { key: 'not_selected', label: 'ศิลปินที่ไม่ผ่านการพิจารณา', short: 'ไม่ผ่าน' },
  { key: 'pending', label: 'ศิลปินที่ยังไม่ได้รับการพิจารณา', short: 'ยังไม่พิจารณา' }
];
// Stored roster value -> part key ('' / anything else = not considered yet).
export const resultOf = (a) => (a.roster === 'selected' || a.roster === 'not_selected' ? a.roster : 'pending');

// Short channel names for a table column (full names are in roster-logic CHANNELS).
export const CHANNEL_SHORT = { 0: '—', 1: '1 · เชิญโดยตรง', 2: '2 · กรรมการเสนอ', 3: '3 · MOU', 4: '4 · สมัครเอง', 5: '5 · อาจารย์เพาะช่าง' };
export const CHANNEL_FILTERS = [
  { key: 1, label: '1 · เชิญโดยตรง' },
  { key: 2, label: '2 · กรรมการเสนอ (ผู้ทรงฯ เลือก)' },
  { key: 3, label: '3 · MOU' },
  { key: 4, label: '4 · สมัครเอง (ผู้ทรงฯ เลือก)' },
  { key: 5, label: '5 · อาจารย์วิทยาลัยเพาะช่าง' },
  { key: 0, label: 'ยังไม่ระบุช่องทาง' }
];

const catsOf = (a) => {
  const list = (Array.isArray(a.categories) ? a.categories : []).map(clean);
  return list.length ? [...new Set(list)] : [NO_CATEGORY];
};

// Display name: Thai (with academic title) first, English on a second line when different.
export function displayName(a) {
  const th = clean(a.name_th);
  const en = clean(a.name_en);
  const zh = clean(a.name_zh);
  const main = th || en || zh;
  const title = th ? clean(a.academic_title_th) : '';
  return { main: title ? `${title} ${main}` : main, second: th && en && en !== th ? en : '' };
}

const sortKey = (a) => clean(a.name_th || a.name_en || a.name_zh);
// By artist number; artists without one (not passed, or not numbered yet) after, by name ก–ฮ / A–Z.
export function compareRow(a, b) {
  const na = Number.isInteger(a.artist_no) && a.artist_no > 0 ? a.artist_no : null;
  const nb = Number.isInteger(b.artist_no) && b.artist_no > 0 ? b.artist_no : null;
  if (na !== null || nb !== null) {
    if (na === null) return 1;
    if (nb === null) return -1;
    if (na !== nb) return na - nb;
  }
  return sortKey(a).localeCompare(sortKey(b), 'th', { sensitivity: 'base' }) || (a.id - b.id);
}

// -> {
//   parts: [{ key, label, short, total, groups: [{ cat, rows: [artist + { no }] }] }],
//   summary: [{ cat, selected, not_selected, pending }],   per category (an artist in two categories counts in both)
//   counts: { selected, not_selected, pending, considered, all, withdrawn }   each artist once
// }
// `channels`: channel keys to include (null = all). `pending`: include the part of artists not considered yet.
export function buildSelection(artists, { categories = [], channels = null, pending = true } = {}) {
  const want = channels ? new Set(channels.map(Number)) : null;
  const pool = (artists || []).filter((a) => !want || want.has(Number(a.channel) || 0));
  const pseudo = [];
  for (const a of pool) for (const c of catsOf(a)) if (c) pseudo.push({ category: c });
  const cats = categoryOrder(categories, pseudo);

  const counts = { selected: 0, not_selected: 0, pending: 0, withdrawn: 0, all: pool.length };
  for (const a of pool) {
    if (a.roster === 'selected') counts.selected += 1;
    else if (a.roster === 'not_selected') counts.not_selected += 1;
    else counts.pending += 1;
    if (a.roster === 'selected' && a.withdrawn) counts.withdrawn += 1;
  }
  counts.considered = counts.selected + counts.not_selected;

  const parts = RESULT_PARTS.filter((p) => pending || p.key !== 'pending').map((p) => {
    const mine = pool.filter((a) => resultOf(a) === p.key);
    const groups = cats.map((cat) => ({
      cat,
      rows: mine.filter((a) => catsOf(a).includes(cat.key)).sort(compareRow).map((a) => ({ ...a, no: formatNo(a.artist_no) }))
    })).filter((g) => g.rows.length);
    return { ...p, total: mine.length, groups };
  });

  const summary = cats.map((cat) => {
    const has = (a) => catsOf(a).includes(cat.key);
    return {
      cat,
      selected: pool.filter((a) => a.roster === 'selected' && has(a)).length,
      not_selected: pool.filter((a) => a.roster === 'not_selected' && has(a)).length,
      pending: pool.filter((a) => resultOf(a) === 'pending' && has(a)).length
    };
  }).filter((s) => s.selected || s.not_selected || s.pending);

  return { parts, summary, counts };
}

// Flat list of blocks for page filling in the browser: a part title, then per category a heading and its rows.
// `first` marks the first row of a category, so a heading is never left alone at the foot of a sheet.
export function blocks(rep) {
  const out = [];
  rep.parts.forEach((p, pi) => {
    out.push({ type: 'part', part: p, pi });
    if (!p.groups.length) out.push({ type: 'empty', part: p });
    p.groups.forEach((g, gi) => {
      out.push({ type: 'cat', part: p, cat: g.cat, gi, n: g.rows.length });
      g.rows.forEach((a, i) => out.push({ type: 'row', part: p, cat: g.cat, artist: a, i, first: i === 0 }));
    });
  });
  return out;
}
