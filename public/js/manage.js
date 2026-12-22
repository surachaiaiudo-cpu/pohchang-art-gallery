import { api, esc, img, bytes, thDate, toast, toLocalInput, fromLocalInput, slugFromPath } from './core.js';
import { requireLogin, tabs, copyText, STATUS_TH, STATUS_HINT, submissionText, roleText } from './backoffice.js';
import { PRESETS, cardOptions } from './presets.js';
import { checkImageFile, uploadImage, fitForUpload } from './upload.js';
import { countryOptions, isCountryCode, countryName, flagImg } from './countries.js';
import { hoverPreview } from './hover-preview.js';
import { checklist, SETUP_TYPES, SPACE_KINDS } from './setup-checklist.js';

const slug = slugFromPath(1);
const M = `/api/manage/${encodeURIComponent(slug)}`;
const $ = (id) => document.getElementById(id);
const S = { ex: null, counts: {}, works: [], status: 'submitted', q: '', cat: '', tech: '', sort: 'order', selected: new Set(), page: 0, reviewers: [], shownWorks: 0, headingFonts: [] };

const RESULT_TH = { pending: 'รอผล', endorsed: 'ได้ badge', not_endorsed: 'ไม่ได้ badge', needs_curator: 'ให้ภัณฑารักษ์ตัดสิน' };
const DECISION = { approve: '✓', reject: '✕', abstain: '–' };
const catLabel = (w) => [w.category, w.subcategory].filter(Boolean).join(' · ');
// Same text format as functions/_lib/categories.js formatCategories (keeps the EN / 中文 labels).
const labelled = ({ name, en, zh }) => (zh ? `${name} | ${en || ''} | ${zh}` : en ? `${name} | ${en}` : name);
const catText = (list) => list.map((c) => {
  const head = (c.faculty ? '** ' : c.invited ? '* ' : '') + labelled(c);
  if (!c.subs.length) return head;
  return `${head}: ${c.subs.map((s) => labelled({ name: s, ...((c.subLabels || {})[s] || {}) })).join(', ')}`;
}).join('\n');

// Technique groups: works store the Thai label in technique_group; old works carry technique_guess
// (from their free text) until a curator confirms it.
const techText = (list) => list.map(labelled).join('\n');
const techOptions = (selected, blank) => `<option value="">${blank}</option>${(S.ex.techniques || [])
  .map((x) => `<option value="${esc(x.name)}"${x.name === selected ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}`;
const UNCONFIRMED = '__none__';
const cleanTechnique = (s) => String(s || '').replace(/^\s*technique\s*:\s*/i, '').trim();

async function saveTechniques(items) {
  const d = await api(`${M}/techniques`, { method: 'POST', body: { items } });
  toast(`ยืนยันเทคนิค ${d.updated} ผลงานแล้ว`, 'ok');
  await loadWorks();
}

// ------------------------------------------------------------------ helpers
function openDrawer(title, html) {
  $('d-title').textContent = title;
  $('d-body').innerHTML = html;
  $('drawer').classList.add('open');
  $('dback').classList.add('open');
}
function closeDrawer() { $('drawer').classList.remove('open'); $('dback').classList.remove('open'); }
$('d-close').addEventListener('click', closeDrawer);
$('dback').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

let pickHandler = null;
function pickImage(handler) { pickHandler = handler; $('picker').value = ''; $('picker').click(); }
$('picker').addEventListener('change', (e) => { const f = e.target.files[0]; if (f && pickHandler) pickHandler(f); });

async function uploadFor(kind, file, onProgress) {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);
  const { upload } = await api(`${M}/upload-auth`, { method: 'POST', body: { kind } });
  const fitted = await fitForUpload(file, upload.maxBytes, upload.maxPixels);
  return uploadImage(fitted.file, upload, onProgress);
}

function statusTag(w) {
  const t = { submitted: 'รอคัดกรอง', shown: 'จัดแสดง', rejected: 'ไม่ผ่าน' }[w.status];
  // Selection-round works are never public (owner, 2026-11-14): "shown" only sends them to the panel.
  const stage = w.stage === 'selection' ? ' <span class="tag tag-needs" title="ผลงานรอบคัดเลือก เห็นเฉพาะผู้ดูแลและผู้ทรงคุณวุฒิ">รอบคัดเลือก · ไม่เผยแพร่</span>'
    : w.stage === 'invited' ? ` <span class="tag tag-needs" title="ผลงานกลุ่มรับเชิญ ขึ้นหน้าเว็บเมื่อเปิดสวิตช์ จัดแสดง">${S.ex && S.ex.on_view ? 'รับเชิญ' : 'รับเชิญ · แสดงเมื่อเปิดจัดแสดง'}</span>` : '';
  return `<span class="tag tag-${w.status}">${w.stage === 'selection' && w.status === 'shown' ? 'ส่งผู้ทรงฯ' : t}</span>${stage}`;
}
function reviewTag(w) {
  if (w.status !== 'shown') return '';
  if (w.endorsed) return `<span class="tag tag-endorsed">badge${w.badge_override ? ' (ภัณฑารักษ์)' : ''}</span>`;
  if (w.review_result === 'needs_curator') return '<span class="tag tag-needs">ให้ภัณฑารักษ์ตัดสิน</span>';
  return `<span class="tag">${esc(RESULT_TH[w.review_result] || '')}</span>`;
}

// ------------------------------------------------------------------ overview
async function loadOverview() {
  const d = await api(M);
  S.ex = d.exhibition;
  S.counts = d.counts;
  S.headingFonts = d.headingFonts;
  S.reviewerCount = d.reviewers;
  if (S.checklistShown !== undefined) renderChecklist().catch(() => {});
  document.title = `จัดการ: ${S.ex.title_th}`;
  $('ex-title').textContent = S.ex.title_th;
  $('ex-sub').textContent = [`/e/${S.ex.slug}`, STATUS_TH[S.ex.status], roleText(S.ex), submissionText(S.ex).slice(2)].filter(Boolean).join(' · ');
  $('view-public').href = `/e/${encodeURIComponent(S.ex.slug)}`;
  $('captions-link').href = `/manage/${encodeURIComponent(S.ex.slug)}/captions`;
  $('report-link').href = `/manage/${encodeURIComponent(S.ex.slug)}/report`;
  $('roster-link').href = `/manage/${encodeURIComponent(S.ex.slug)}/roster`;
  // Workshop-only tools (roster, numbers, coordinators, acceptance) are hidden for an ordinary exhibition (owner,
  // 2026-11-20); nothing is deleted, and they come back when the kind is set to workshop again.
  $('selrep-link').href = `/manage/${encodeURIComponent(S.ex.slug)}/selection-report`;
  $('roster-link').hidden = S.ex.kind !== 'workshop';
  // No expert panel for this exhibition (owner 2026-12-22): no panel tab, stat or expert report.
  const panel = S.ex.uses_panel !== 0;
  $('t-panel').hidden = !panel;
  $('t-results').hidden = !panel;
  $('report-link').hidden = !panel;
  if (!panel && ['#panel', '#results'].includes(location.hash)) $('t-works').click();
  $('selrep-link').hidden = S.ex.kind !== 'workshop';
  const quota = S.ex.storage_quota_bytes || 1;
  $('stats').innerHTML = `
    <div class="stat"><b>${d.counts.submitted}</b><span>รอคัดกรอง</span></div>
    <div class="stat"><b>${d.counts.shown}</b><span>จัดแสดง</span></div>
    <div class="stat"><b>${d.counts.rejected}</b><span>ไม่ผ่าน</span></div>
    ${panel ? `<div class="stat"><b>${d.counts.endorsed}</b><span>ได้ badge ผู้ทรงคุณวุฒิ</span></div>
    <div class="stat"><b>${d.reviewers}/${S.ex.review_panel_size}</b><span>ผู้ทรงคุณวุฒิ${S.ex.review_is_open ? ' · เปิดพิจารณา' : ''}</span></div>` : ''}
    <div class="stat"><b>${Math.round((S.ex.storage_bytes / quota) * 100)}%</b><span>พื้นที่รูป ${bytes(S.ex.storage_bytes)}</span></div>`;
}

// ------------------------------------------------------------------ works (phase 1)
async function loadWorks() {
  const d = await api(`${M}/works?status=all`);
  S.works = d.works;
  // Category filter: the exhibition's list plus anything already used by a work.
  const names = [...new Set([...(S.ex.categories || []).map((c) => c.name), ...S.works.map((w) => w.category).filter(Boolean)])];
  const count = (n) => S.works.filter((w) => w.category === n).length;
  $('w-cat').hidden = !names.length;
  $('w-cat').innerHTML = `<option value="">ทุกกลุ่มงาน</option>${names.map((n) => `<option value="${esc(n)}">${esc(n)} (${count(n)})</option>`).join('')}`;
  if (!names.includes(S.cat)) S.cat = '';
  $('w-cat').value = S.cat;
  // Technique filter: unconfirmed first (the curator's to-do), then each group in the exhibition's order.
  const techs = S.ex.techniques || [];
  const todo = S.works.filter((w) => !w.technique_group);
  const guessed = todo.filter((w) => w.technique_guess);
  const tcount = (n) => S.works.filter((w) => w.technique_group === n).length;
  const used = [...new Set([...techs.map((x) => x.name), ...S.works.map((w) => w.technique_group).filter(Boolean)])].filter((n) => tcount(n));
  $('w-tech').hidden = !techs.length;
  $('w-tech').innerHTML = `<option value="">ทุกเทคนิค</option>${todo.length ? `<option value="${UNCONFIRMED}">ยังไม่ยืนยันเทคนิค (${todo.length})</option>` : ''}${used.map((n) => `<option value="${esc(n)}">${esc(n)} (${tcount(n)})</option>`).join('')}`;
  if (S.tech && S.tech !== UNCONFIRMED && !used.includes(S.tech)) S.tech = '';
  if (S.tech === UNCONFIRMED && !todo.length) S.tech = '';
  $('w-tech').value = S.tech;
  $('tech-notice').hidden = !techs.length || !todo.length;
  $('tech-notice-text').textContent = `มี ${todo.length} ผลงานยังไม่ได้ยืนยันเทคนิค (ระบบเดาให้ ${guessed.length} งาน) ผลงานจะขึ้นในตัวกรองเทคนิคหน้านิทรรศการเมื่อยืนยันแล้ว`;
  $('bulk-tech').hidden = !guessed.length;
  renderWorks();
}

// Screening order (owner, 2026-11-13): as sent (display order, the default), by artist name, or by category
// (the exhibition's list order) then artist. Only this page; the public page keeps the display order.
const SORT_KEY = 'manage:sort';
const artistKey = (w) => String(w.artist_name_th || w.artist_name_en || '').replace(/\s+/g, ' ').trim();
const nameCmp = (a, b) => artistKey(a).localeCompare(artistKey(b), 'th', { sensitivity: 'base' }) || (a.artist_id - b.artist_id);
const sentCmp = (a, b) => (a.display_order - b.display_order) || (a.id - b.id);
function sortWorks(list) {
  if (S.sort === 'artist') return [...list].sort((a, b) => nameCmp(a, b) || sentCmp(a, b));
  if (S.sort === 'category') {
    const names = (S.ex.categories || []).map((c) => c.name);
    const rank = (w) => { const i = names.indexOf(w.category || ''); return i >= 0 ? i : (w.category ? names.length : names.length + 1); };
    return [...list].sort((a, b) => (rank(a) - rank(b)) || String(a.category || '').localeCompare(String(b.category || ''), 'th') || nameCmp(a, b) || sentCmp(a, b));
  }
  return list; // the API already returns display order, then id
}

function visibleWorks() {
  const q = S.q.trim().toLowerCase();
  const techOk = (w) => !S.tech || (S.tech === UNCONFIRMED ? !w.technique_group : w.technique_group === S.tech);
  return sortWorks(S.works.filter((w) => (S.status === 'all' || w.status === S.status) && (!S.cat || w.category === S.cat) && techOk(w) &&
    (!q || [w.title_th, w.title_en, w.artist_name_th, w.artist_email].some((t) => (t || '').toLowerCase().includes(q)))));
}

// Works are shown a page at a time (owner 2026-12-22: 300+ works on one page was too long, and "select all"
// picked them all at once). "Select all" now means this page; a selection stays when moving between pages.
const PAGE = 48;
function pageOf(list) {
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  S.page = Math.min(Math.max(0, S.page), pages - 1);
  return { pages, items: list.slice(S.page * PAGE, S.page * PAGE + PAGE) };
}
function pagerHtml(total, pages) {
  if (pages < 2) return '';
  const from = S.page * PAGE + 1, to = Math.min(total, (S.page + 1) * PAGE);
  const nums = [];
  for (let i = 0; i < pages; i++) {
    if (i === 0 || i === pages - 1 || Math.abs(i - S.page) <= 2) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return `<nav class="pager" aria-label="หน้าผลงาน">
    <button class="btn btn-ghost btn-sm" type="button" data-page="${S.page - 1}" ${S.page === 0 ? 'disabled' : ''}>← ก่อนหน้า</button>
    ${nums.map((n) => (n === '…' ? '<span class="muted">…</span>' : `<button class="btn btn-ghost btn-sm" type="button" data-page="${n}" ${n === S.page ? 'aria-current="true"' : ''}>${n + 1}</button>`)).join('')}
    <button class="btn btn-ghost btn-sm" type="button" data-page="${S.page + 1}" ${S.page >= pages - 1 ? 'disabled' : ''}>ถัดไป →</button>
    <span class="small muted">แสดง ${from}–${to} จาก ${total}</span>
  </nav>`;
}

function renderWorks() {
  const all = visibleWorks();
  S.selected = new Set([...S.selected].filter((id) => all.some((w) => w.id === id)));
  const { pages, items: list } = pageOf(all);
  $('sel-count').textContent = S.selected.size ? `(เลือกแล้ว ${S.selected.size} จาก ${all.length})` : `(${all.length} ผลงาน)`;
  $('sel-all').checked = list.length > 0 && list.every((w) => S.selected.has(w.id));
  $('w-pager').innerHTML = pagerHtml(all.length, pages);
  $('w-grid').innerHTML = list.map((w) => `
    <article class="wcard ${S.selected.has(w.id) ? 'selected' : ''}">
      <button class="thumb" data-open="${w.id}" aria-label="เปิดรายละเอียด ${esc(w.title_th)}"><img src="${esc(img(w.image_url, 400))}" alt="" loading="lazy"></button>
      <div class="body">
        <div class="t">${esc(w.title_th)}</div>
        <div class="small muted">${flagImg(w.nationality, { alt: countryName(w.nationality, 'th') }, esc)}${esc([w.academic_title_th, w.artist_name_th].filter(Boolean).join(' '))}</div>
        <div class="small muted">${esc(cleanTechnique(w.technique_th))}${w.dimensions ? ` · ${esc(w.dimensions)}` : ''}</div>
        ${catLabel(w) ? `<div class="small"><span class="tag">${esc(catLabel(w))}</span>${w.video_url ? ' <span class="small muted">มีวิดีโอ</span>' : ''}</div>` : ''}
        ${techCell(w)}
        <div class="row">${statusTag(w)} ${reviewTag(w)}
          ${w.status === 'shown' ? `<span class="small muted">✓${w.approvals} ✕${w.rejections} –${w.abstentions}</span>` : ''}</div>
      </div>
      <div class="foot">
        <label class="sel"><input type="checkbox" data-sel="${w.id}" ${S.selected.has(w.id) ? 'checked' : ''}> เลือก</label>
        ${w.status !== 'shown' ? `<button class="btn btn-sm" data-quick="shown" data-id="${w.id}">จัดแสดง</button>` : ''}
        ${w.status !== 'rejected' ? `<button class="btn btn-danger btn-sm" data-quick="rejected" data-id="${w.id}">ไม่ผ่าน</button>` : ''}
      </div>
    </article>`).join('') || '<p class="muted">ไม่มีผลงานในหมวดนี้</p>';
}

function techCell(w) {
  if (!(S.ex.techniques || []).length && !w.technique_group) return '';
  if (w.technique_group) return `<div class="small"><span class="tag">เทคนิค: ${esc(w.technique_group)}</span></div>`;
  return `<div class="small tech-confirm">
      <label class="sr-only" for="tc-${w.id}">เทคนิคของ ${esc(w.title_th)}</label>
      <select id="tc-${w.id}" data-tech-sel="${w.id}">${techOptions(w.technique_guess || '', '— เลือกเทคนิค —')}</select>
      <button class="btn btn-sm" type="button" data-tech-ok="${w.id}">ยืนยัน</button>
      <span class="muted">${w.technique_guess ? 'ระบบเดาจากข้อความเทคนิค' : 'ระบบเดาไม่ได้ กรุณาเลือก'}</span>
    </div>`;
}

async function setStatus(ids, status) {
  await api(`${M}/works`, { method: 'POST', body: { ids, status } });
  toast(`อัปเดต ${ids.length} ผลงานแล้ว`, 'ok');
  S.selected.clear();
  await Promise.all([loadWorks(), loadOverview()]);
}

// Owner, 2026-11-12: one work of an artist may really belong to someone else (sent on their behalf).
// Choice in the work editor: edit the artist (all their works), make a new artist for this work only,
// or give this work to an artist already in the exhibition.
function artistsInExhibition() {
  const map = new Map();
  for (const x of S.works) {
    if (!map.has(x.artist_id)) map.set(x.artist_id, { id: x.artist_id, name: [x.academic_title_th, x.artist_name_th].filter(Boolean).join(' ') || x.artist_name_en, n: 0 });
    map.get(x.artist_id).n += 1;
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'th'));
}
function artistModeHtml(w) {
  const all = artistsInExhibition();
  const n = (all.find((a) => a.id === w.artist_id) || { n: 1 }).n;
  const others = all.filter((a) => a.id !== w.artist_id);
  return `<fieldset class="we-amode" id="we-amode">
    <legend class="small">การแก้ไขข้อมูลศิลปิน${n > 1 ? ` · ศิลปินท่านนี้มี ${n} ผลงานในนิทรรศการ` : ''}</legend>
    <label><input type="radio" name="we-amode" value="all" checked> แก้ข้อมูลศิลปินท่านนี้${n > 1 ? ` (เปลี่ยนทั้ง ${n} ผลงาน)` : ''}</label>
    ${n > 1 ? `<label><input type="radio" name="we-amode" value="new"> เฉพาะผลงานชิ้นนี้: เป็นของศิลปินอีกท่าน (สร้างศิลปินใหม่จากข้อมูลด้านล่าง)</label>` : ''}
    ${others.length ? `<label><input type="radio" name="we-amode" value="move"> ย้ายผลงานชิ้นนี้ไปเป็นของศิลปินที่มีอยู่แล้ว</label>
    <div class="field" id="we-move-wrap" hidden><label for="we-move-to" class="sr-only">เลือกศิลปิน</label>
      <select id="we-move-to"><option value="">— เลือกศิลปิน —</option>${others.map((a) => `<option value="${a.id}">${esc(a.name)} (${a.n} ผลงาน)</option>`).join('')}</select></div>` : ''}
    <div class="hint" id="we-amode-hint"></div>
  </fieldset>`;
}
let artistMode = 'all';
function bindArtistMode(w) {
  artistMode = 'all';
  const box = $('we-amode');
  const hint = {
    all: '',
    new: `ผลงานอื่นของ ${w.artist_name_th} ไม่เปลี่ยน · แก้ชื่อและข้อมูลด้านล่างให้เป็นของศิลปินผู้สร้างผลงานชิ้นนี้`,
    move: 'ข้อมูลศิลปินจะเป็นของท่านที่เลือก ช่องด้านล่างจะไม่ถูกใช้'
  };
  box.addEventListener('change', () => {
    artistMode = (box.querySelector('input[name="we-amode"]:checked') || {}).value || 'all';
    $('we-amode-hint').textContent = hint[artistMode];
    if ($('we-move-wrap')) $('we-move-wrap').hidden = artistMode !== 'move';
    $('we-artist-fields').querySelectorAll('input, select').forEach((x) => { x.disabled = artistMode === 'move'; });
  });
}
function artistModeBody() {
  if (artistMode === 'move') {
    const id = Number($('we-move-to').value);
    if (!id) throw new Error('กรุณาเลือกศิลปินที่จะย้ายผลงานไป');
    return { artist_mode: 'move', artist_id: id };
  }
  return { artist_mode: artistMode };
}

function workEditor(w) {
  const f = (k, label, v = w[k], type = 'text') => `<div class="field"><label for="we-${k}">${label}</label><input id="we-${k}" type="${type}" value="${esc(v)}"></div>`;
  openDrawer(w.title_th, `
    <img src="${esc(img(w.image_url, 1200))}" alt="" style="max-height:52vh;margin:0 auto 12px;display:block">
    <div class="row" style="margin-bottom:16px"><button class="btn btn-ghost btn-sm" type="button" id="we-replace">เปลี่ยนภาพ</button>
      <span class="small muted">${w.image_width ? `${w.image_width}×${w.image_height} px · ` : ''}${bytes(w.image_bytes)}</span></div>
    <form id="we-form">
      <div class="grid-2">
        <div class="field"><label for="we-status">ผลคัดกรอง (ระยะที่ 1)</label><select id="we-status">
          <option value="submitted">รอคัดกรอง</option><option value="shown">ผ่าน → จัดแสดง</option><option value="rejected">ไม่ผ่าน</option></select></div>
        <div class="field"><label for="we-override">badge ผู้ทรงคุณวุฒิ</label><select id="we-override">
          <option value="">ตามผลโหวต (${esc(RESULT_TH[w.review_result])})</option>
          <option value="endorsed">ภัณฑารักษ์ให้ badge</option><option value="not_endorsed">ภัณฑารักษ์ไม่ให้ badge</option></select>
          <span class="hint">ใช้เมื่อผลเป็น "ให้ภัณฑารักษ์ตัดสิน"</span></div>
      </div>
      <h3>ผลงาน</h3>
      <div class="grid-2">
        <div class="field"><label for="we-category">กลุ่มงาน</label><select id="we-category"></select></div>
        <div class="field"><label for="we-subcategory">ประเภท</label><select id="we-subcategory"></select></div>
      </div>
      ${(S.ex.techniques || []).length || w.technique_group ? `<div class="field"><label for="we-technique_group">เทคนิค (สำหรับตัวกรอง)</label>
        <select id="we-technique_group">${techOptions(w.technique_group, '— ยังไม่ยืนยัน —')}${w.technique_group && !(S.ex.techniques || []).some((x) => x.name === w.technique_group) ? `<option value="${esc(w.technique_group)}" selected>${esc(w.technique_group)} (ไม่อยู่ในรายการแล้ว)</option>` : ''}</select>
        ${!w.technique_group && w.technique_guess ? `<span class="hint">ระบบแนะนำ: ${esc(w.technique_guess)} <button class="btn btn-ghost btn-sm" type="button" id="we-use-guess">ใช้คำแนะนำ</button></span>` : ''}</div>` : ''}
      ${f('video_url', 'ลิงก์วิดีโอ', w.video_url, 'url')}
      ${w.video_url ? `<p class="small" style="margin-top:-6px"><a href="${esc(w.video_url)}" target="_blank" rel="noopener noreferrer">เปิดวิดีโอ ↗</a></p>` : ''}
      <div class="grid-2">${f('title_th', 'ชื่อผลงาน')}${f('title_en', 'ชื่อภาษาอังกฤษ')}${f('title_zh', 'ชื่อภาษาจีน')}
        ${f('technique_th', 'เทคนิค')}${f('technique_en', 'เทคนิคภาษาอังกฤษ')}${f('technique_zh', 'เทคนิคภาษาจีน')}
        ${f('dimensions', 'ขนาด')}${f('year_created', 'ปีที่สร้าง')}${f('zone', 'โซน')}${f('display_order', 'ลำดับการแสดง', w.display_order, 'number')}</div>
      <div class="field"><label for="we-concept_th">แนวคิด</label><textarea id="we-concept_th">${esc(w.concept_th)}</textarea></div>
      <div class="field"><label for="we-concept_en">แนวคิดภาษาอังกฤษ</label><textarea id="we-concept_en">${esc(w.concept_en)}</textarea></div>
      <div class="field"><label for="we-concept_zh">แนวคิดภาษาจีน</label><textarea id="we-concept_zh" lang="zh-Hans">${esc(w.concept_zh)}</textarea></div>
      <h3>ศิลปิน</h3>
      ${artistModeHtml(w)}
      <div class="grid-2" id="we-artist-fields">
        ${f('a-name_th', 'ชื่อ', w.artist_name_th)}${f('a-name_en', 'ชื่อภาษาอังกฤษ', w.artist_name_en)}${f('a-name_zh', 'ชื่อภาษาจีน', w.artist_name_zh)}
        ${f('a-academic_title_th', 'ตำแหน่งทางวิชาการ', w.academic_title_th)}${f('a-affiliation', 'สังกัด', w.affiliation)}
        ${f('a-email', 'อีเมล', w.artist_email, 'email')}${f('a-phone', 'โทรศัพท์', w.artist_phone)}
        <div class="field"><label for="we-a-nationality">สัญชาติ</label><select id="we-a-nationality">
          ${isCountryCode(w.nationality) ? '' : `<option value="" selected>${w.nationality ? `ข้อความเดิม: ${esc(w.nationality)} (กรุณาเลือกใหม่)` : '— ไม่ระบุ —'}</option>`}
          ${countryOptions('th', w.nationality, esc)}</select></div></div>
      <p class="small muted">ส่งเมื่อ ${esc(thDate(w.created_at.replace(' ', 'T') + 'Z', true))}</p>
      <div class="row"><button class="btn" type="submit">บันทึก</button>
        <button class="btn btn-danger" type="button" id="we-delete">ลบผลงาน</button> <span class="error-text" id="we-err"></span></div>
    </form>`);
  $('we-status').value = w.status;
  $('we-override').value = w.badge_override || '';
  const cats = (S.ex.categories || []).slice();
  if (w.category && !cats.some((c) => c.name === w.category)) cats.push({ name: w.category, subs: w.subcategory ? [w.subcategory] : [] });
  $('we-category').innerHTML = `<option value="">${cats.length ? '— เลือก —' : 'ไม่แบ่งกลุ่มงาน'}</option>${cats.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}`;
  $('we-category').value = w.category || '';
  const syncSub = (keep) => {
    const c = cats.find((x) => x.name === $('we-category').value);
    const subs = c ? c.subs : [];
    $('we-subcategory').innerHTML = `<option value="">${subs.length ? '— เลือก —' : '—'}</option>${subs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}`;
    $('we-subcategory').disabled = !subs.length;
    if (subs.includes(keep)) $('we-subcategory').value = keep;
  };
  syncSub(w.subcategory);
  $('we-category').addEventListener('change', () => syncSub(''));
  if ($('we-use-guess')) $('we-use-guess').addEventListener('click', () => { $('we-technique_group').value = w.technique_guess; });
  const val = (k) => $(`we-${k}`).value;
  bindArtistMode(w);
  $('we-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`${M}/works/${w.id}`, {
        method: 'PUT',
        body: {
          status: val('status'), badge_override: val('override') || null,
          category: val('category'), subcategory: val('subcategory'), video_url: val('video_url').trim(),
          ...($('we-technique_group') ? { technique_group: val('technique_group') } : {}),
          title_th: val('title_th'), title_en: val('title_en'), title_zh: val('title_zh'),
          technique_th: val('technique_th'), technique_en: val('technique_en'), technique_zh: val('technique_zh'),
          dimensions: val('dimensions'), year_created: val('year_created'), zone: val('zone'), display_order: Number(val('display_order') || 0),
          concept_th: val('concept_th'), concept_en: val('concept_en'), concept_zh: val('concept_zh'),
          ...artistModeBody(),
          artist: { name_th: val('a-name_th'), name_en: val('a-name_en'), name_zh: val('a-name_zh'), academic_title_th: val('a-academic_title_th'),
            affiliation: val('a-affiliation'), email: val('a-email'), phone: val('a-phone'), nationality: val('a-nationality') }
        }
      });
      toast('บันทึกแล้ว', 'ok');
      closeDrawer();
      await Promise.all([loadWorks(), loadOverview()]);
    } catch (err) { $('we-err').textContent = err.message; }
  });
  $('we-delete').addEventListener('click', async () => {
    if (!confirm(`ลบ "${w.title_th}" และไฟล์ภาพ? กู้คืนไม่ได้`)) return;
    try {
      await api(`${M}/works/${w.id}`, { method: 'DELETE' });
      toast('ลบแล้ว', 'ok');
      closeDrawer();
      await Promise.all([loadWorks(), loadOverview()]);
    } catch (err) { $('we-err').textContent = err.message; }
  });
  $('we-replace').addEventListener('click', () => pickImage(async (file) => {
    try {
      toast('กำลังอัปโหลด…');
      const r = await uploadFor('work', file, () => {});
      await api(`${M}/works/${w.id}`, { method: 'PUT', body: { file: r } });
      toast('เปลี่ยนภาพแล้ว', 'ok');
      closeDrawer();
      await loadWorks();
    } catch (err) { toast(err.message, 'error'); }
  }));
}

// ------------------------------------------------------------------ panel (phase 2)
async function loadPanel() {
  const d = await api(`${M}/reviewers`);
  S.reviewers = d.reviewers;
  S.shownWorks = d.shownWorks;
  const ex = S.ex;
  $('rs-panel').value = ex.review_panel_size;
  $('rs-threshold').value = ex.review_threshold;
  $('rs-deadline').value = toLocalInput(ex.review_deadline);
  $('rs-open').checked = !!ex.review_open;
  $('rs-blind').checked = !!ex.review_blind;
  $('rs-badge').value = ex.badge_label_th;
  $('rs-badge-en').value = ex.badge_label_en;
  $('rs-badge-zh').value = ex.badge_label_zh || '';
  $('rv-rows').innerHTML = S.reviewers.map((r) => `
    <tr>
      <td><strong>${esc(r.name)}</strong>${r.active ? '' : ' <span class="tag">ปิดใช้งาน</span>'}<div class="small muted">${esc(r.title)}${r.email ? ` · ${esc(r.email)}` : ''}</div></td>
      <td>${r.voted} / ${S.shownWorks}<div class="meter" style="width:140px"><span style="width:${S.shownWorks ? Math.round((r.voted / S.shownWorks) * 100) : 0}%"></span></div></td>
      <td class="small">${r.last_seen_at ? esc(thDate(r.last_seen_at.replace(' ', 'T') + 'Z', true)) : '<span class="muted">ยังไม่เปิด</span>'}</td>
      <td><div class="row">
        <button class="btn btn-ghost btn-sm" data-rv-link="${r.id}">ออกลิงก์ใหม่</button>
        <button class="btn ${r.active ? 'btn-danger' : 'btn-ghost'} btn-sm" data-rv-active="${r.id}" data-on="${r.active ? 0 : 1}">${r.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
      </div></td>
    </tr>`).join('') || '<tr><td colspan="4" class="muted">ยังไม่มีผู้ทรงคุณวุฒิ</td></tr>';
}

function showLink(name, link) {
  $('ra-link').hidden = false;
  $('ra-link').innerHTML = `<div class="card" style="background:#fffbe8;border-color:#ecd98d;margin:16px 0 0">
    <p style="margin-top:0"><strong>ลิงก์สำหรับ ${esc(name)}</strong> — แสดงครั้งเดียว คัดลอกไปส่งทาง LINE หรืออีเมล</p>
    <div class="linkbox"><span>${esc(link)}</span><button class="btn btn-ghost btn-sm" type="button" data-copy="${esc(link)}">คัดลอก</button></div>
    <p class="hint">ถ้าลิงก์หลุดหรือส่งผิดคน กด "ออกลิงก์ใหม่" ลิงก์เดิมจะใช้ไม่ได้ทันที</p></div>`;
  $('ra-link').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ------------------------------------------------------------------ results
let resultRows = [];
async function loadResults() {
  const d = await api(`${M}/results`);
  const rv = d.reviewers;
  const vote = new Map(d.votes.map((v) => [`${v.work_id}:${v.reviewer_id}`, v]));
  const endorsed = d.works.filter((w) => w.endorsed).length;
  $('res-summary').innerHTML = `เกณฑ์ <strong>${d.threshold} ใน ${d.panelSize}</strong> · ได้ badge <strong>${endorsed}</strong> จาก ${d.works.length} ผลงานที่จัดแสดง`;
  resultRows = d.works.map((w) => [w.id, w.title_th, w.artist_name_th, w.category || '', w.subcategory || '', ...rv.map((r) => (vote.get(`${w.id}:${r.id}`) || {}).decision || ''), RESULT_TH[w.review_result], w.endorsed ? 'ได้ badge' : '']);
  resultRows.unshift(['id', 'ผลงาน', 'ศิลปิน', 'กลุ่มงาน', 'ประเภท', ...rv.map((r) => r.name), 'ผลโหวต', 'badge']);
  $('res-table').innerHTML = `<thead><tr><th>ผลงาน</th>${rv.map((r) => `<th title="${esc(r.name)}">${esc(r.name)}${r.active ? '' : ' (ปิด)'}</th>`).join('')}<th>ผล</th></tr></thead>
    <tbody>${d.works.map((w) => `<tr>
      <td><div class="row" style="flex-wrap:nowrap"><img src="${esc(img(w.image_url, 120))}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:4px">
        <div><strong>${esc(w.title_th)}</strong><div class="small muted">${esc([w.artist_name_th, catLabel(w)].filter(Boolean).join(' · '))}</div></div></div></td>
      ${rv.map((r) => { const v = vote.get(`${w.id}:${r.id}`); return `<td title="${esc(v && v.comment ? v.comment : '')}" style="text-align:center">${v ? DECISION[v.decision] : '<span class="muted">·</span>'}${v && v.comment ? '<sup class="muted">*</sup>' : ''}</td>`; }).join('')}
      <td>${reviewTag({ ...w, status: 'shown' })}</td></tr>`).join('') || `<tr><td colspan="${rv.length + 2}" class="muted">ยังไม่มีผลงานที่จัดแสดง</td></tr>`}</tbody>`;
}

function downloadCsv() {
  const csv = resultRows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${slug}-results.csv`;
  a.click();
}

// ------------------------------------------------------------------ settings
// Unsaved changes in the settings form (owner 2026-12-22): a bar at the bottom says so, leaving the page asks first,
// and refreshing the page parts (cover, storage, switching tabs) no longer overwrites what was typed.
let dirty = false;
function setDirty(v) {
  dirty = v;
  $('set-dirty').hidden = !v;
  $('set-savebar').classList.toggle('is-dirty', v);
}
function fillCover() {
  const ex = S.ex;
  $('hero-img').hidden = !ex.hero_url;
  $('hero-remove').hidden = !ex.hero_url;
  if (ex.hero_url) $('hero-img').src = img(ex.hero_url, 400);
}

function fillSettings() {
  const ex = S.ex;
  if (dirty) { fillCover(); return; }
  for (const k of ['title_th', 'title_en', 'title_zh', 'subtitle_th', 'subtitle_en', 'subtitle_zh', 'venue', 'statement_th', 'statement_en', 'statement_zh']) $(`s-${k}`).value = ex[k] || '';
  // Staff may choose ร่าง / เปิด / ซ่อน; ปิด (archived) is set by an admin, so it is listed for admins or when already set.
  const canArchive = S.me && S.me.role === 'admin';
  $('s-status').innerHTML = Object.keys(STATUS_TH).filter((k) => k !== 'archived' || canArchive || ex.status === 'archived')
    .map((k) => `<option value="${k}" ${k === ex.status ? 'selected' : ''}>${esc(`${STATUS_TH[k]} — ${STATUS_HINT[k]}`)}</option>`).join('');
  $('s-kind').value = ex.kind === 'workshop' ? 'workshop' : 'exhibition';
  $('s-uses_panel').checked = ex.uses_panel !== 0;
  $('s-ws_from').value = ex.workshop_starts_on || '';
  $('s-ws_to').value = ex.workshop_ends_on || '';
  $('s-ws-dates').hidden = $('s-kind').value !== 'workshop';
  $('s-on_view').checked = !!ex.on_view;
  $('s-accepting').checked = !!ex.accepting;
  $('s-starts_on').value = ex.starts_on || '';
  $('s-ends_on').value = ex.ends_on || '';
  $('s-opens').value = toLocalInput(ex.submission_opens_at);
  $('s-closes').value = toLocalInput(ex.submission_closes_at);
  $('s-max').value = ex.max_works_per_artist;
  $('s-categories').value = catText(ex.categories || []);
  // The faculty link (owner, 2026-12-06), shown once the list has a "**" group.
  const fac = (ex.categories || []).filter((c) => c.faculty);
  const facUrl = `${location.origin}/e/${encodeURIComponent(ex.slug)}/submit?group=faculty`;
  $('faculty-link').hidden = !fac.length;
  $('faculty-link').innerHTML = fac.length
    ? `ลิงก์สำหรับ${esc(fac.map((c) => c.name).join(', '))} (ส่งให้ผู้สมัครกลุ่มนี้ เปิดรับตลอด): <a href="${esc(facUrl)}" target="_blank" rel="noopener">${esc(facUrl)}</a>`
    : '';
  $('s-techniques').value = techText(ex.techniques || []);
  $('sub-state').textContent = ex.submission.open ? 'ขณะนี้เปิดรับผลงานอยู่' : `ขณะนี้ไม่รับผลงาน: ${ex.submission.reason}`;
  $('s-layout').value = ex.layout;
  const o = ex.theme_overrides || {};
  $('s-font').innerHTML = S.headingFonts.map((f) => `<option value="${esc(f)}">${f ? esc(f) : 'ตามธีม'}</option>`).join('');
  $('s-font').value = o.headingFont || '';
  $('s-ornament').value = o.ornament || 'light';
  $('s-accent').value = o.accent || '';
  if (o.accent) $('s-accent-pick').value = o.accent;
  renderPresets(ex.theme_preset);
  $('s-card').innerHTML = cardOptions(ex.card_style || '', ex.theme_preset);
  fillCover();
  $('cl-cloud').value = ex.cloudinary_cloud_name || 'uukpgvmz';
  $('cl-preset').value = ex.cloudinary_upload_preset || '20workshop';
  $('cl-key').value = ex.cloudinary_api_key || '';
  renderStorage(null, '');
  loadStorage();
}

function renderStorage(u, warning = '') {
  const ex = S.ex;
  const own = `ผลงานของนิทรรศการนี้ใช้พื้นที่ ${bytes(ex.storage_bytes)}`;
  const connected = ex.has_storage || (ex.cloudinary_cloud_name && (ex.cloudinary_upload_preset || ex.has_private_key));
  const detail = ex.cloudinary_upload_preset ? ` (preset: <code>${esc(ex.cloudinary_upload_preset)}</code>)` : '';
  let html = `<p class="small">${connected ? `เชื่อมต่อแล้ว: <strong>${esc(ex.cloudinary_cloud_name)}</strong>${detail}` : '<strong>ยังไม่ได้เชื่อมต่อ</strong> — ต้องตั้งค่าก่อนเปิดรับผลงาน'}</p>`;
  if (warning) {
    html += `<div class="card" style="background:#fffbe8;border-color:#ecd98d;margin:8px 0"><p class="small" style="margin:0">${esc(warning)}</p></div>`;
  }
  if (u && u.creditsLimit) {
    const pct = Math.min(100, Math.round(u.creditsPercent ?? (u.creditsUsed / u.creditsLimit) * 100));
    html += `<div class="meter ${pct > 90 ? 'bad' : pct > 75 ? 'warn' : ''}"><span style="width:${pct}%"></span></div>
      <p class="small muted">บัญชี Cloudinary ใช้ไป ${u.creditsUsed} จาก ${u.creditsLimit} credits (${pct}%) · พื้นที่ ${bytes(u.storageBytes)} · ส่งภาพ ${bytes(u.bandwidthBytes)} · แปลงภาพ ${u.transformations} ครั้ง ใน 30 วัน<br>${own} (1 credit = พื้นที่ 1 GB หรือการส่งภาพ 1 GB หรือแปลงภาพ 1,000 ครั้ง)</p>`;
  } else {
    html += `<p class="small muted">${own}</p>`;
  }
  $('storage-meter').innerHTML = html;
}

async function loadStorage() {
  if (!S.ex.has_storage && !S.ex.has_private_key) return;
  try { const d = await api(`${M}/storage`); renderStorage(d.usage, d.warning); } catch { /* usage is optional */ }
}

let chosenPreset = '';
function renderPresets(current) {
  chosenPreset = current;
  $('presets').innerHTML = PRESETS.map((p) => `
    <button type="button" class="preset" data-preset="${p.key}" aria-pressed="${p.key === current}">
      <div class="sw">${p.sw.map((c) => `<span style="background:${c}"></span>`).join('')}</div>${esc(p.th)}</button>`).join('');
}

async function saveSettings(e) {
  e.preventDefault();
  $('set-err').textContent = '';
  const v = (id) => $(id).value;
  try {
    await api(M, {
      method: 'PUT',
      body: {
        title_th: v('s-title_th'), title_en: v('s-title_en'), title_zh: v('s-title_zh'),
        subtitle_th: v('s-subtitle_th'), subtitle_en: v('s-subtitle_en'), subtitle_zh: v('s-subtitle_zh'),
        venue: v('s-venue'), statement_th: v('s-statement_th'), statement_en: v('s-statement_en'), statement_zh: v('s-statement_zh'), status: v('s-status'), on_view: $('s-on_view').checked, accepting: $('s-accepting').checked,
        starts_on: v('s-starts_on'), ends_on: v('s-ends_on'),
        kind: v('s-kind'), uses_panel: $('s-uses_panel').checked, workshop_starts_on: v('s-ws_from'), workshop_ends_on: v('s-ws_to'),
        submission_opens_at: fromLocalInput(v('s-opens')), submission_closes_at: fromLocalInput(v('s-closes')),
        max_works_per_artist: Number(v('s-max') || 3),
        categories: v('s-categories'), techniques: v('s-techniques'),
        theme_preset: chosenPreset, card_style: v('s-card'), layout: v('s-layout'),
        theme_overrides: { accent: v('s-accent').trim(), headingFont: v('s-font'), ornament: v('s-ornament') }
      }
    });
    toast('บันทึกการตั้งค่าแล้ว', 'ok');
    setDirty(false);
    await loadOverview();
    fillSettings();
  } catch (err) { $('set-err').textContent = err.message; }
}

// ------------------------------------------------------------------ wiring
async function onTab(tab) {
  try {
    if (tab === 'works') await loadWorks();
    if (tab === 'panel') await loadPanel();
    if (tab === 'results') await loadResults();
    if (tab === 'settings') fillSettings();
  } catch (e) { toast(e.message, 'error'); }
}

document.addEventListener('click', async (e) => {
  const t = e.target;
  const copy = t.closest('[data-copy]');
  if (copy) { toast((await copyText(copy.dataset.copy)) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่ได้ กรุณาเลือกข้อความเอง'); return; }
  const filt = t.closest('#w-filter [data-status]');
  if (filt) {
    S.status = filt.dataset.status;
    S.page = 0;
    document.querySelectorAll('#w-filter [data-status]').forEach((b) => b.setAttribute('aria-pressed', String(b === filt)));
    document.querySelectorAll('#w-filter [data-status]').forEach((b) => b.classList.toggle('btn-ghost', b !== filt));
    renderWorks();
    return;
  }
  const open = t.closest('[data-open]');
  if (open) { workEditor(S.works.find((w) => w.id === Number(open.dataset.open))); return; }
  const quick = t.closest('[data-quick]');
  if (quick) { try { await setStatus([Number(quick.dataset.id)], quick.dataset.quick); } catch (err) { toast(err.message, 'error'); } return; }
  const tok = t.closest('[data-tech-ok]');
  if (tok) {
    const id = Number(tok.dataset.techOk);
    const value = $(`tc-${id}`).value;
    if (!value) { toast('กรุณาเลือกเทคนิคก่อน'); $(`tc-${id}`).focus(); return; }
    try { await saveTechniques([{ id, technique_group: value }]); } catch (err) { toast(err.message, 'error'); }
    return;
  }
  if (t.closest('#bulk-tech')) {
    // Selected works if any, otherwise every unconfirmed work on screen; only those with a suggestion.
    const pool = S.selected.size ? S.works.filter((w) => S.selected.has(w.id)) : visibleWorks();
    const items = pool.filter((w) => !w.technique_group && w.technique_guess).map((w) => ({ id: w.id, technique_group: w.technique_guess }));
    if (!items.length) { toast('ไม่มีผลงานที่มีคำแนะนำในรายการนี้'); return; }
    const by = {};
    for (const it of items) by[it.technique_group] = (by[it.technique_group] || 0) + 1;
    const summary = Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ');
    if (!confirm(`ยืนยันเทคนิคตามคำแนะนำ ${items.length} ผลงาน?\n${summary}\n(ตรวจทีละงานก่อนได้ที่ตัวกรอง "ยังไม่ยืนยันเทคนิค")`)) return;
    try { S.selected.clear(); await saveTechniques(items); } catch (err) { toast(err.message, 'error'); }
    return;
  }
  if (t.closest('#tech-notice-show')) {
    S.tech = UNCONFIRMED; S.status = 'all'; S.page = 0;
    document.querySelectorAll('#w-filter [data-status]').forEach((b) => { const on = b.dataset.status === 'all'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('btn-ghost', !on); });
    $('w-tech').value = UNCONFIRMED;
    renderWorks();
    return;
  }
  const bulk = t.closest('[data-bulk]');
  if (bulk) {
    if (!S.selected.size) { toast('ยังไม่ได้เลือกผลงาน'); return; }
    try { await setStatus([...S.selected], bulk.dataset.bulk); } catch (err) { toast(err.message, 'error'); }
    return;
  }
  const preset = t.closest('[data-preset]');
  if (preset) { renderPresets(preset.dataset.preset); return; }
  const rl = t.closest('[data-rv-link]');
  if (rl) {
    const r = S.reviewers.find((x) => x.id === Number(rl.dataset.rvLink));
    if (!confirm(`ออกลิงก์ใหม่ให้ ${r.name}? ลิงก์เดิมจะใช้ไม่ได้ทันที`)) return;
    try { const d = await api(`${M}/reviewers/${r.id}`, { method: 'PUT', body: { new_link: true } }); showLink(r.name, d.link); }
    catch (err) { toast(err.message, 'error'); }
    return;
  }
  const ra = t.closest('[data-rv-active]');
  if (ra) {
    try { await api(`${M}/reviewers/${ra.dataset.rvActive}`, { method: 'PUT', body: { active: ra.dataset.on === '1' } }); await loadPanel(); await loadOverview(); }
    catch (err) { toast(err.message, 'error'); }
  }
});
document.addEventListener('change', (e) => {
  const sel = e.target.closest('[data-sel]');
  if (sel) {
    const id = Number(sel.dataset.sel);
    if (sel.checked) S.selected.add(id); else S.selected.delete(id);
    renderWorks();
  }
});
$('sel-all').addEventListener('change', (e) => {
  const onPage = pageOf(visibleWorks()).items;
  for (const w of onPage) { if (e.target.checked) S.selected.add(w.id); else S.selected.delete(w.id); }
  renderWorks();
});
$('w-cat').addEventListener('change', (e) => { S.cat = e.target.value; S.page = 0; renderWorks(); });
$('w-tech').addEventListener('change', (e) => { S.tech = e.target.value; S.page = 0; renderWorks(); });
$('w-q').addEventListener('input', (e) => { S.q = e.target.value; S.page = 0; renderWorks(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-page]');
  if (!b || b.disabled) return;
  S.page = Number(b.dataset.page);
  renderWorks();
  $('w-filter').closest('.card').scrollIntoView({ block: 'start' });
});
try { S.sort = localStorage.getItem(SORT_KEY) || 'order'; } catch { S.sort = 'order'; }
if (![...$('w-sort').options].some((o) => o.value === S.sort)) S.sort = 'order';
$('w-sort').value = S.sort;
$('w-sort').addEventListener('change', (e) => {
  S.sort = e.target.value;
  S.page = 0;
  try { localStorage.setItem(SORT_KEY, S.sort); } catch { /* ignore */ }
  renderWorks();
});
$('res-csv').addEventListener('click', downloadCsv);
$('set-form').addEventListener('submit', saveSettings);
$('set-form').addEventListener('input', () => setDirty(true));
$('set-form').addEventListener('change', () => setDirty(true));
$('set-form').addEventListener('click', (e) => { if (e.target.closest('[data-preset], #s-accent-clear')) setDirty(true); });
$('set-undo').addEventListener('click', () => { setDirty(false); fillSettings(); });
document.querySelector('.jump').addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault(); // the address keeps #settings, so a reload stays on this tab
  $(a.getAttribute('href').slice(1)).scrollIntoView({ block: 'start' });
});
window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
$('s-accent-pick').addEventListener('input', (e) => { $('s-accent').value = e.target.value; });
$('s-accent-clear').addEventListener('click', () => { $('s-accent').value = ''; });
$('rv-settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api(M, {
      method: 'PUT',
      body: {
        review_panel_size: Number($('rs-panel').value), review_threshold: Number($('rs-threshold').value),
        review_deadline: fromLocalInput($('rs-deadline').value), review_open: $('rs-open').checked, review_blind: $('rs-blind').checked,
        badge_label_th: $('rs-badge').value, badge_label_en: $('rs-badge-en').value, badge_label_zh: $('rs-badge-zh').value
      }
    });
    toast('บันทึกกติกาแล้ว', 'ok');
    await loadOverview();
    await loadPanel();
  } catch (err) { toast(err.message, 'error'); }
});
$('rv-add').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('ra-err').textContent = '';
  try {
    const d = await api(`${M}/reviewers`, { method: 'POST', body: { name: $('ra-name').value, title: $('ra-title').value, email: $('ra-email').value } });
    showLink(d.reviewer.name, d.link);
    e.target.reset();
    await loadPanel();
    await loadOverview();
  } catch (err) { $('ra-err').textContent = err.message; }
});
$('cl-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('cl-err').textContent = '';
  try {
    const d = await api(`${M}/storage`, {
      method: 'PUT',
      body: {
        cloud_name: $('cl-cloud').value.trim(),
        upload_preset: $('cl-preset').value.trim(),
        api_key: $('cl-key').value.trim(),
        api_secret: $('cl-secret').value.trim()
      }
    });
    $('cl-secret').value = '';
    toast('บันทึกการตั้งค่า Cloudinary แล้ว', 'ok');
    await loadOverview();
    fillSettings();
    renderStorage(d.usage, d.warning);
  } catch (err) { $('cl-err').textContent = err.message; }
});
$('s-kind').addEventListener('change', () => { $('s-ws-dates').hidden = $('s-kind').value !== 'workshop'; });
$('hero-pick').addEventListener('click', () => pickImage(async (file) => {
  try {
    $('hero-state').textContent = 'กำลังอัปโหลด…';
    const r = await uploadFor('hero', file, (p) => { $('hero-state').textContent = `กำลังอัปโหลด ${p}%`; });
    await api(`${M}/hero`, { method: 'PUT', body: { file: r } });
    $('hero-state').textContent = '';
    toast('เปลี่ยนภาพปกแล้ว', 'ok');
    await loadOverview();
    fillSettings();
  } catch (err) { $('hero-state').textContent = ''; toast(err.message, 'error'); }
}));
$('hero-remove').addEventListener('click', async () => {
  await api(`${M}/hero`, { method: 'PUT', body: { file: null } });
  await loadOverview();
  fillSettings();
});

// ------------------------------------------------------------------ checklist (owner 2026-12-22)
// Only for exhibitions opened through the wizard. Ticks itself from the real data; three items are ticked by hand.
async function renderChecklist() {
  if (!S.ex || !S.ex.setup) { $('checklist').hidden = true; return; }
  let roster = null;
  if (S.ex.setup.type === 'workshop') {
    try { const r = await api(`${M}/roster`); roster = { artists: r.artists || [], accept: r.accept }; } catch { roster = { artists: [], accept: null }; }
  }
  const items = checklist(S.ex, { counts: S.counts, reviewers: S.reviewerCount, roster });
  const ok = items.filter((i) => i.done).length;
  $('checklist').hidden = false;
  if (!S.checklistShown) { $('checklist').open = ok < items.length; S.checklistShown = true; }
  $('cl-progress').textContent = `${ok}/${items.length}`;
  $('cl-progress').classList.toggle('all-done', ok === items.length);
  $('cl-type').textContent = SETUP_TYPES[S.ex.setup.type] || '';
  const r = S.ex.setup.requester;
  const who = r ? `<p class="small cl-who"><b>ผู้ขอใช้พื้นที่:</b> ${esc([r.name, r.org].filter(Boolean).join(' · '))} · ${esc(SPACE_KINDS[r.kind] || '')}${r.email ? ` · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ''}${r.phone ? ` · ${esc(r.phone)}` : ''}</p>` : '';
  const groups = [...new Set(items.map((i) => i.group))];
  $('cl-body').innerHTML = who + groups.map((g) => `<h3>${esc(g)}</h3><ul>${items.filter((i) => i.group === g).map((i) => `
    <li class="${i.done ? 'done' : ''}${i.warn ? ' warn' : ''}">
      ${i.manual
        ? `<label class="check"><input type="checkbox" data-cl="${esc(i.key)}"${i.done ? ' checked' : ''}> ${esc(i.label)}</label>`
        : `<span class="cl-mark" aria-hidden="true">${i.done ? '✓' : '○'}</span><span>${esc(i.label)}<span class="sr-only">${i.done ? ' (ทำแล้ว)' : ' (ยังไม่ทำ)'}</span></span>`}
      ${i.link ? `<a class="small" href="${esc(i.link)}">${i.done ? 'ดู' : 'ไปทำ'} →</a>` : ''}
      ${i.warn ? `<div class="small warn-text">⚠ ${esc(i.warn)}</div>` : ''}
    </li>`).join('')}</ul>`).join('');
}
document.addEventListener('change', async (e) => {
  const box = e.target.closest('[data-cl]');
  if (!box) return;
  const setup = { ...S.ex.setup, done: { ...(S.ex.setup.done || {}), [box.dataset.cl]: box.checked } };
  try { await api(M, { method: 'PUT', body: { setup } }); S.ex.setup = setup; renderChecklist(); }
  catch (err) { box.checked = !box.checked; toast(err.message, 'error'); }
});
// Checklist links: #settings:set-cover = the settings tab, then that part of it.
function followHash() {
  const [tab, part] = location.hash.slice(1).split(':');
  const btn = document.querySelector(`#tabs [data-tab="${tab}"]`);
  if (btn && btn.getAttribute('aria-selected') !== 'true') btn.click();
  if (part && $(part)) setTimeout(() => $(part).scrollIntoView({ block: 'start' }), 50);
}
window.addEventListener('hashchange', followHash);

async function main() {
  const me = await requireLogin();
  S.me = (me && me.user) || null;
  try {
    await loadOverview();
  } catch (e) {
    $('ex-title').textContent = 'เปิดนิทรรศการนี้ไม่ได้';
    $('ex-sub').textContent = e.message;
    document.querySelector('.tabs').hidden = true;
    return;
  }
  const startHash = location.hash;
  if (startHash.includes(':')) history.replaceState(null, '', startHash.split(':')[0]);
  tabs($('tabs'), onTab);
  if (startHash.includes(':')) { history.replaceState(null, '', startHash); followHash(); }
  renderChecklist().catch(() => {});
  // ?work=<id> (from the artist panel on the roster page, owner 2026-12-05) opens that work's editor.
  const wanted = Number(new URLSearchParams(location.search).get('work'));
  if (wanted) {
    try {
      const d = await api(`${M}/works?status=all`);
      const w = (d.works || []).find((x) => x.id === wanted);
      if (w) workEditor(w); else toast('ไม่พบผลงานนี้', 'error');
    } catch (err) { toast(err.message, 'error'); }
  }
}
main().catch(() => {});

// Screening: resting the mouse on a work's picture shows it large beside the card (owner, 2026-11-12).
hoverPreview($('w-grid'), '.thumb[data-open]', (el) => {
  const w = S.works.find((x) => x.id === Number(el.dataset.open));
  if (!w || !w.image_url) return null;
  return {
    small: img(w.image_url, 400),
    large: img(w.image_url, 1600),
    ratio: w.image_width && w.image_height ? w.image_width / w.image_height : 0,
    lines: [
      w.title_th,
      [w.academic_title_th, w.artist_name_th].filter(Boolean).join(' '),
      [cleanTechnique(w.technique_th), w.dimensions, w.year_created].filter(Boolean).join(' · ')
    ]
  };
});
