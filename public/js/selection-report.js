// /manage/<slug>/selection-report - result of the selection by the expert panel (owner, 2026-12-03):
// artists who passed and who did not pass, split by category, A4 portrait, printed with the browser.
// Read-only: uses GET /api/manage/:slug and /roster (managers). Emails and phones are never put in the report.
import { api, esc, img, toast, slugFromPath, thDate, loadFonts } from './core.js';
import { requireLogin } from './backoffice.js';
import { flagUrl, countryName, isCountryCode } from './countries.js';
import { themePalette } from './caption-text.js';
import { buildSelection, blocks, displayName, CHANNEL_SHORT, CHANNEL_FILTERS } from './selection-report-data.js';

loadFonts(['Noto Serif Thai']);

const slug = slugFromPath(1);
const M = `/api/manage/${encodeURIComponent(slug)}`;
const $ = (id) => document.getElementById(id);
const KEY = `selection-report:${slug}`;
const SHEET_W_MM = 210;

const COLS = [
  { key: 'no', label: 'เลขที่ศิลปิน' },
  { key: 'country', label: 'ประเทศ' },
  { key: 'channel', label: 'ช่องทาง' },
  { key: 'coord', label: 'ผู้ประสานงาน' }
];
const LAYOUT = [
  { key: 'cover', label: 'หน้าแรกสรุปยอด' },
  { key: 'pending', label: 'ส่วนศิลปินที่ยังไม่ได้รับการพิจารณา' },
  { key: 'logo', label: 'โลโก้ (จากตั้งค่าป้าย caption)' },
  { key: 'sign', label: 'ช่องลงนามท้ายรายงาน' }
];

const S = {
  ex: null, artists: [], coords: new Map(),
  o: {
    channels: CHANNEL_FILTERS.map((c) => c.key),
    cols: { no: true, country: true, channel: true, coord: true },
    layout: { cover: true, pending: true, logo: true, sign: true }
  }
};
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  if (Array.isArray(saved.channels)) S.o.channels = saved.channels.map(Number);
  if (saved.cols) S.o.cols = { ...S.o.cols, ...saved.cols };
  if (saved.layout) S.o.layout = { ...S.o.layout, ...saved.layout };
} catch { /* storage unavailable */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S.o)); } catch { /* ignore */ } };

const checks = (list, on) => list.map((f) => `<label><input type="checkbox" value="${esc(String(f.key))}"${on(f.key) ? ' checked' : ''}> ${esc(f.label)}</label>`).join('');
function renderControls() {
  $('o-channels').innerHTML = checks(CHANNEL_FILTERS, (k) => S.o.channels.includes(k));
  $('o-cols').innerHTML = checks(COLS, (k) => S.o.cols[k]);
  $('o-layout').innerHTML = checks(LAYOUT, (k) => S.o.layout[k]);
}

// ------------------------------------------------------------------ pieces
const exTitle = () => S.ex.title_th || S.ex.title_en || slug;
const REPORT_NAME = 'รายงานผลการพิจารณาคัดเลือกศิลปิน';
const catName = (c) => `${esc(c.name)}${c.en && c.en !== c.name ? ` <span class="x">${esc(c.en)}</span>` : ''}`;
const allChannels = () => CHANNEL_FILTERS.every((c) => S.o.channels.includes(c.key));
const channelText = () => (allChannels() ? 'ทุกช่องทาง'
  : CHANNEL_FILTERS.filter((c) => S.o.channels.includes(c.key)).map((c) => c.label.split(' (')[0]).join(', ') || '—');

function place(a) {
  const code = a.nationality;
  if (isCountryCode(code)) return `${flagUrl(code) ? `<img class="flag" src="${esc(flagUrl(code))}" alt="">` : ''}${esc(countryName(code, 'th'))}`;
  return esc(code || '');
}

function coverHtml(rep) {
  const ex = S.ex;
  const c = rep.counts;
  const pct = (n) => (c.considered ? Math.round((n / c.considered) * 100) : 0);
  const logo = S.o.layout.logo && ex.caption_logo_url ? `<img class="cv-logo" src="${esc(img(ex.caption_logo_url, 400))}" alt="">` : '';
  const rows = rep.summary.map((s, i) => `<tr><td>${i + 1}</td><td>${catName(s.cat)}</td>
    <td class="n pass">${s.selected}</td><td class="n fail">${s.not_selected}</td><td class="n wait">${s.pending}</td>
    <td class="n">${s.selected + s.not_selected + s.pending}</td></tr>`).join('');
  return `${logo}
    <div class="kicker">ผลการพิจารณาของคณะผู้ทรงคุณวุฒิ</div>
    <h1 class="cv-title">${esc(exTitle())}</h1>
    ${ex.title_en && ex.title_en !== exTitle() ? `<div class="cv-sub">${esc(ex.title_en)}</div>` : ''}
    <div class="rule"></div>
    <h2 class="cv-h">${REPORT_NAME}</h2>
    <div class="sel-boxes">
      <div class="sel-box pass"><div class="k">ผ่าน</div><div class="v">${c.selected} <small>ท่าน</small></div><div class="s">${pct(c.selected)}% ของที่พิจารณาแล้ว</div></div>
      <div class="sel-box fail"><div class="k">ไม่ผ่าน</div><div class="v">${c.not_selected} <small>ท่าน</small></div><div class="s">${pct(c.not_selected)}% ของที่พิจารณาแล้ว</div></div>
      <div class="sel-box wait"><div class="k">ยังไม่ได้รับการพิจารณา</div><div class="v">${c.pending} <small>ท่าน</small></div><div class="s">พิจารณาแล้ว ${c.considered} จาก ${c.all} ท่าน</div></div>
    </div>
    <table class="cv-sum">
      <thead><tr><th>#</th><th>กลุ่มงาน</th><th class="n">ผ่าน</th><th class="n">ไม่ผ่าน</th><th class="n">ยังไม่พิจารณา</th><th class="n">รวม</th></tr></thead>
      <tbody>${rows || '<tr><td></td><td colspan="5">ยังไม่มีศิลปิน</td></tr>'}</tbody>
      <tfoot><tr><td></td><td>รวม (นับศิลปินละครั้ง)</td><td class="n pass">${c.selected}</td><td class="n fail">${c.not_selected}</td><td class="n wait">${c.pending}</td><td class="n">${c.all}</td></tr></tfoot>
    </table>
    <p class="sel-note">ช่องทาง: ${esc(channelText())} · จัดทำเมื่อ ${esc(thDate(new Date().toISOString(), true))}
      · ศิลปินที่ส่งผลงานหลายกลุ่มงานจะอยู่ในทุกกลุ่มที่ส่ง แต่ยอดรวมนับครั้งเดียว${c.withdrawn ? ` · ในจำนวนที่ผ่าน มีผู้ถอนตัว ${c.withdrawn} ท่าน` : ''}
      · รายชื่อผ่านเรียงตามเลขที่ศิลปิน ผู้ที่ยังไม่มีเลขที่ ผู้ไม่ผ่าน และผู้ที่ยังไม่พิจารณาเรียงตามชื่อ</p>`;
}

const head = () => `<header class="sh-head"><span class="sh-cat"><b>${REPORT_NAME}</b></span><span>${esc(exTitle())}</span></header>`;
const foot = (page, total) => `<footer class="sh-foot"><span>${esc(exTitle())} · ${REPORT_NAME}</span><span>${page} / ${total}</span></footer>`;

// Only passed artists have numbers, so only that part has the number column.
const showNo = (part) => S.o.cols.no && part.key === 'selected';
function tableHead(part) {
  const c = S.o.cols;
  return `<thead><tr><th class="i">#</th>${showNo(part) ? '<th class="no">เลขที่</th>' : ''}<th class="nm">ชื่อศิลปิน</th>
    ${c.country ? '<th class="ctry">ประเทศ</th>' : ''}${c.channel ? '<th class="ch">ช่องทาง</th>' : ''}${c.coord ? '<th class="co">ผู้ประสานงาน</th>' : ''}</tr></thead>`;
}
function rowHtml(a, i, part) {
  const c = S.o.cols;
  const n = displayName(a);
  return `<tr><td class="i">${i + 1}</td>${showNo(part) ? `<td class="no">${esc(a.no || '—')}</td>` : ''}
    <td class="nm"><b>${esc(n.main)}</b>${n.second ? `<span class="x">${esc(n.second)}</span>` : ''}</td>
    ${c.country ? `<td class="ctry">${place(a)}</td>` : ''}${c.channel ? `<td class="ch">${esc(CHANNEL_SHORT[Number(a.channel) || 0])}</td>` : ''}${c.coord ? `<td class="co">${esc(S.coords.get(a.coordinator_id) || '—')}</td>` : ''}</tr>`;
}
const partHtml = (p) => `<div class="sel-part ${p.key}"><h2>${esc(p.label)}</h2><span>${p.total} ท่าน</span></div>`;
const catHtml = (b, cont) => `<div class="sel-cat"><span>${catName(b.cat)}${cont ? ' <span class="x">(ต่อ)</span>' : ''}</span><span class="c">${b.part.short} ${b.n} ท่าน</span></div>`;
const signHtml = () => `<div class="sel-sign">${[1, 2].map(() => `<div>ลงชื่อ ......................................................<br>
  ( ...................................................... )<br>ตำแหน่ง ..................................................<br>วันที่ ........ / ........ / ............</div>`).join('')}</div>`;

// ------------------------------------------------------------------ filling the sheets
// Sheets are filled in the page itself: each piece is added and taken back to the next sheet when it does not fit,
// so long names never overflow. A part title and a category heading always go with their first row.
function paginate(rep) {
  const paper = $('paper');
  paper.innerHTML = '';
  const sheets = [];
  let body = null;
  let tbody = null;
  let lastCat = null;

  const newSheet = (cls = '') => {
    const s = document.createElement('section');
    s.className = `sheet ${cls}`;
    s.innerHTML = `${cls ? '' : head()}<div class="sel-body"></div><footer class="sh-foot"></footer>`;
    paper.appendChild(s);
    sheets.push(s);
    body = s.querySelector('.sel-body');
    tbody = null;
    return s;
  };
  const fits = () => body.scrollHeight <= body.clientHeight + 1;
  const add = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    const nodes = [...t.content.childNodes];
    nodes.forEach((n) => body.appendChild(n));
    return nodes;
  };
  const openTable = () => {
    const [t] = add(`<table class="sel-t">${tableHead(lastCat.part)}<tbody></tbody></table>`);
    tbody = t.querySelector('tbody');
  };
  // Adds `fn`'s nodes; when they do not fit, takes them back and does it again on a new sheet.
  const tryPlace = (fn, onNew) => {
    const nodes = fn();
    if (fits()) return;
    nodes.forEach((n) => n.remove());
    newSheet();
    if (onNew) onNew();
    fn();
  };

  if (S.o.layout.cover) {
    newSheet('sel-cover');
    add(coverHtml(rep));
  }
  newSheet();

  let pending = [];
  let firstOnSheet = true;
  for (const b of blocks(rep)) {
    if (b.type === 'part') {
      // Each part (ผ่าน / ไม่ผ่าน) starts on a new sheet, unless it is the first thing on this one.
      if (!firstOnSheet) newSheet();
      firstOnSheet = false;
      pending.push(partHtml(b.part));
      continue;
    }
    if (b.type === 'empty') {
      const html = pending.join('') + `<p class="sel-empty">ไม่มีศิลปินในส่วนนี้</p>`;
      pending = [];
      tryPlace(() => add(html));
      continue;
    }
    if (b.type === 'cat') { lastCat = b; pending.push(catHtml(b, false)); continue; }
    // row
    const rh = rowHtml(b.artist, b.i, b.part);
    if (b.first) {
      const lead = pending.join('');
      pending = [];
      tryPlace(() => {
        const nodes = add(lead);
        openTable();
        nodes.push(tbody.closest('table'));
        tbody.insertAdjacentHTML('beforeend', rh);
        return nodes;
      });
    } else {
      tryPlace(() => {
        if (!tbody) openTable();
        tbody.insertAdjacentHTML('beforeend', rh);
        return [tbody.lastElementChild];
      }, () => { add(catHtml(lastCat, true)); openTable(); });
    }
  }
  if (S.o.layout.sign) tryPlace(() => add(signHtml()));

  const total = sheets.length;
  sheets.forEach((s, i) => { s.querySelector('.sh-foot').outerHTML = foot(i + 1, total); });
  sheets.forEach((s) => { const bd = s.querySelector('.sel-body'); s.classList.toggle('overflow', bd.scrollHeight > bd.clientHeight + 1); });
  return total;
}

// Shows the 210 mm sheets at the width of the preview column (print is always real size).
function zoomPreview() {
  const paper = $('paper');
  const avail = paper.parentElement.clientWidth;
  const full = SHEET_W_MM * 96 / 25.4;
  paper.style.zoom = String(Math.min(1, avail / full));
}

function render() {
  const rep = buildSelection(S.artists, { categories: S.ex.categories, channels: allChannels() ? null : S.o.channels, pending: !!S.o.layout.pending });
  const paper = $('paper');
  const p = themePalette(S.ex);
  paper.style.setProperty('--rep-accent', p.accent === '#d4af37' ? '#8a6d12' : p.accent);
  paper.style.zoom = '1';
  const pages = paginate(rep);
  zoomPreview();
  const c = rep.counts;
  const over = paper.querySelectorAll('.sheet.overflow').length;
  $('status').innerHTML = `${pages} หน้า A4 แนวตั้ง · ผ่าน ${c.selected} · ไม่ผ่าน ${c.not_selected} · ยังไม่พิจารณา ${c.pending} ท่าน`
    + (over ? ` · <span class="warn">เนื้อหาเกินหน้า ${over} หน้า (กรอบแดง)</span>` : '');
  $('print').disabled = !pages;
}

const changed = () => { save(); render(); };
function bind() {
  $('o-channels').addEventListener('change', () => {
    S.o.channels = [...$('o-channels').querySelectorAll('input:checked')].map((x) => Number(x.value));
    changed();
  });
  $('o-cols').addEventListener('change', () => { $('o-cols').querySelectorAll('input').forEach((x) => { S.o.cols[x.value] = x.checked; }); changed(); });
  $('o-layout').addEventListener('change', () => { $('o-layout').querySelectorAll('input').forEach((x) => { S.o.layout[x.value] = x.checked; }); changed(); });
  $('print').addEventListener('click', async () => {
    try { await document.fonts.ready; } catch { /* ignore */ }
    window.print();
  });
  let t = null;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(zoomPreview, 150); });
  window.addEventListener('beforeprint', () => { $('paper').style.zoom = '1'; });
  window.addEventListener('afterprint', zoomPreview);
}

(async function init() {
  await requireLogin();
  $('back').href = `/manage/${encodeURIComponent(slug)}`;
  $('roster').href = `/manage/${encodeURIComponent(slug)}/roster`;
  try {
    const d = await api(M);
    S.ex = d.exhibition;
    $('ex-sub').textContent = exTitle();
    document.title = `${REPORT_NAME} · ${exTitle()}`;
    const r = await api(`${M}/roster`);
    S.artists = r.artists || [];
    // Coordinator names only (the list also carries emails, which never go into the report).
    S.coords = new Map((r.coordinators || []).map((c) => [c.id, c.name]));
  } catch (err) {
    $('ex-sub').textContent = err.message;
    toast(err.message, 'error');
    return;
  }
  renderControls();
  bind();
  render();
  // Fonts change line breaks: fill the sheets again once they are in.
  document.fonts.ready.then(render);
})();
