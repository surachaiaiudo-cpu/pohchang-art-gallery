// Report for the expert panel (รายงานสำหรับผู้ทรงคุณวุฒิ): artists with their works, grouped by
// category (กลุ่มงาน). Pure functions, no DOM, unit-tested in tests/report.test.js.

const LOCALE = { th: 'th', en: 'en', zh: 'zh-Hans' };
const ORDER = { th: ['th', 'en', 'zh'], en: ['en', 'th', 'zh'], zh: ['zh', 'en', 'th'] };
const clean = (s) => String(s ?? '').replace(/[ \t]+/g, ' ').trim();

// `${base}_${lang}` in the main language, falling back to the others so nothing is blank.
export function pickLang(obj, base, lang = 'th') {
  for (const l of ORDER[lang] || ORDER.th) { const v = clean(obj[`${base}_${l}`]); if (v) return v; }
  return '';
}

export const REPORT_STATUSES = [
  { key: 'all', label: 'ทุกผลงานที่ส่งมา' },
  { key: 'submitted', label: 'รอคัดกรอง' },
  { key: 'shown', label: 'ผ่านคัดกรอง (จัดแสดง)' },
  { key: 'rejected', label: 'ไม่ผ่านคัดกรอง' }
];
export const STATUS_LABEL = { submitted: 'รอคัดกรอง', shown: 'ผ่านคัดกรอง', rejected: 'ไม่ผ่าน' };

export const ARTIST_ORDERS = [
  { key: 'name', label: 'ตามชื่อศิลปิน (ก–ฮ / A–Z)' },
  { key: 'sent', label: 'ตามลำดับที่ส่ง' }
];
export const CONCEPT_MODES = [
  { key: 'short', label: 'ย่อ (ตัดให้พอดีช่อง)' },
  { key: 'full', label: 'เต็ม' },
  { key: 'none', label: 'ไม่แสดง' }
];
export const NO_CATEGORY = '';

// Category list of the exhibition first (its order), then any other value found on works,
// then works without a category ("ไม่ระบุกลุ่มงาน") last.
export function categoryOrder(categories = [], works = []) {
  const out = (categories || []).map((c) => ({ key: c.name, name: c.name, en: c.en || '', zh: c.zh || '' }));
  const seen = new Set(out.map((c) => c.key));
  for (const w of works) {
    const k = clean(w.category);
    if (k && !seen.has(k)) { seen.add(k); out.push({ key: k, name: k, en: '', zh: '' }); }
  }
  out.push({ key: NO_CATEGORY, name: 'ไม่ระบุกลุ่มงาน', en: 'No category', zh: '' });
  return out;
}

export const categoryLabel = (c, lang = 'th') =>
  (lang === 'th' ? c.name : (c[lang] || (lang === 'zh' && c.en) || c.name));

const artistName = (w, lang) => pickLang({ name_th: w.artist_name_th, name_en: w.artist_name_en, name_zh: w.artist_name_zh }, 'name', lang);
const workOrder = (a, b) => (a.display_order - b.display_order) || (a.id - b.id);

// -> { sections: [{ cat, artists: [{ id, works: [...] }], nArtists, nWorks }], total: { works, artists } }
// Each work gets `no` ("001" …), numbered through the whole report in printed order.
// An artist with works in two categories appears in both sections.
export function buildReport(works, { categories = [], status = 'all', cat = null, artistOrder = 'name', lang = 'th' } = {}) {
  // Works of an invited group (ผู้ทรงคุณวุฒิของโครงการ, owner 2026-12-05) are not judged by the panel: left out.
  const invited = new Set((categories || []).filter((c) => c.invited).map((c) => c.name));
  const pool = works.filter((w) => !w.deleted_at && (status === 'all' || w.status === status) && !invited.has(clean(w.category)));
  const cats = categoryOrder(categories, pool).filter((c) => cat === null || cat === undefined || cat === '*' || c.key === cat);
  let n = 0;
  const allArtists = new Set();
  const sections = [];
  for (const c of cats) {
    const inCat = pool.filter((w) => clean(w.category) === c.key);
    if (!inCat.length) continue;
    const byArtist = new Map();
    for (const w of [...inCat].sort(workOrder)) {
      if (!byArtist.has(w.artist_id)) byArtist.set(w.artist_id, []);
      byArtist.get(w.artist_id).push(w);
    }
    let artists = [...byArtist.entries()].map(([id, list]) => ({ id, works: list, first: Math.min(...list.map((w) => w.id)) }));
    artists.sort(artistOrder === 'sent'
      ? (a, b) => a.first - b.first
      : (a, b) => artistName(a.works[0], lang).localeCompare(artistName(b.works[0], lang), LOCALE[lang] || 'th') || (a.first - b.first));
    artists = artists.map(({ id, works: list }) => ({
      id, works: list.map((w) => ({ ...w, no: String(++n).padStart(3, '0') }))
    }));
    artists.forEach((a) => allArtists.add(a.id));
    sections.push({ cat: c, artists, nArtists: artists.length, nWorks: inCat.length });
  }
  return { sections, total: { works: n, artists: allArtists.size } };
}

// Bio/concept text -> paragraphs of plain text (escaping is the caller's job).
export const paragraphs = (text) => String(text ?? '').replace(/\r/g, '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

// Landscape sheet, one artist per page: how the works sit beside the artist panel.
// 1-3 works in one row, 4 as 2 x 2, 5-6 as 3 x 2, more as 4 per row.
export function workGrid(n) {
  const cols = n <= 3 ? Math.max(1, n) : n === 4 ? 2 : n <= 6 ? 3 : 4;
  return { cols, rows: Math.max(1, Math.ceil(n / cols)) };
}

// One page per artist per category, in report order -> [{ section, index, artist }]
export function artistPages(rep) {
  const out = [];
  rep.sections.forEach((section, si) => section.artists.forEach((artist, ai) => out.push({ section, si, ai, artist })));
  return out;
}

// Checklist for ticking ผ่าน / ไม่ผ่าน (owner, 2026-11-12), one per category (each category starts on a new
// page after its divider sheet). With titles: one row per work (boxes per work), the artist's name and number of
// works in merged cells. Without titles (owner's option): one row per artist (boxes per artist).
// An artist's rows stay on one sheet unless they alone need more than a sheet.
// -> pages: [[{ artist, ai, works, cont }]]
export const CHECK_ROWS_PER_PAGE = 20;
export function checklistPages(section, { perPage = CHECK_ROWS_PER_PAGE, titles = true } = {}) {
  const items = [];
  section.artists.forEach((a, ai) => {
    if (!titles) { items.push({ artist: a, ai, works: a.works, cont: false, rows: 1 }); return; }
    for (let i = 0; i < a.works.length; i += perPage) {
      const works = a.works.slice(i, i + perPage);
      items.push({ artist: a, ai, works, cont: i > 0, rows: works.length });
    }
  });
  const pages = [];
  let cur = []; let used = 0;
  for (const it of items) {
    if (cur.length && used + it.rows > perPage) { pages.push(cur); cur = []; used = 0; }
    cur.push(it); used += it.rows;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

// Thai and foreign artists (owner, 2026-11-13), counted over the whole report: each artist once (by artist_id),
// works counted where they are. Foreign countries sorted by their Thai name (ก–ฮ). An artist with no country,
// or old free text that is not a country code, is listed under its text or "ไม่ระบุประเทศ".
// countryName(code, locale) is passed in so this file stays free of browser-only code.
export function countryStats(rep, countryName, home = 'TH') {
  const artists = new Map();
  for (const s of rep.sections) {
    for (const a of s.artists) {
      const nat = clean(a.works[0].nationality).toUpperCase() === home ? home : clean(a.works[0].nationality);
      const cur = artists.get(a.id) || { nat, works: 0 };
      cur.works += a.works.length;
      artists.set(a.id, cur);
    }
  }
  const thai = { artists: 0, works: 0 };
  const foreign = new Map();
  for (const { nat, works } of artists.values()) {
    if (nat === home) { thai.artists += 1; thai.works += works; continue; }
    const key = nat || '';
    const c = foreign.get(key) || { code: key, name: key ? (countryName(key, 'th') || key) : 'ไม่ระบุประเทศ', artists: 0, works: 0 };
    c.artists += 1; c.works += works;
    foreign.set(key, c);
  }
  const list = [...foreign.values()].sort((a, b) => (a.code === '') - (b.code === '') || a.name.localeCompare(b.name, 'th'));
  const known = list.filter((c) => c.code);
  return {
    thai,
    foreign: { artists: list.reduce((n, c) => n + c.artists, 0), works: list.reduce((n, c) => n + c.works, 0), countries: known.length, list }
  };
}
