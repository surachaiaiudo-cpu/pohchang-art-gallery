// /manage/<slug>/roster - artist roster (owner's workshop process, 2026-11-14): channel, selection status,
// artist number (เลขที่ศิลปิน), withdrawn + note; artists added by hand; selection-round works kept private.
import { api, esc, toast, slugFromPath } from './core.js';
import { requireLogin, copyText } from './backoffice.js';
import { showReply } from './acceptance-view.js';
import { flagImg, countryName, countryOptions } from './countries.js';
import { CHANNELS, ROSTER, STAGES, formatNo, passSplit } from './roster-logic.js';
import { readSpreadsheet } from './xlsx-read.js';
import { initArtistPanel, openArtistPanel } from './artist-panel.js';

const slug = slugFromPath(1);
const M = `/api/manage/${encodeURIComponent(slug)}`;
const $ = (id) => document.getElementById(id);
const S = { me: null, ex: null, artists: [], coords: [], accept: null, stages: { exhibit: 0, selection: 0 }, submitStage: 'exhibit', sel: new Set(), im: null, view: null };

// Separate tables by result (owner, 2026-11-19): ยังไม่พิจารณา / ผ่าน / ไม่ผ่าน / ทั้งหมด. Ticking moves the artist to
// the other table; withdrawn artists stay in their result's table (struck through). Last view remembered.
const VIEWS = [
  { key: 'pending', label: 'ยังไม่พิจารณา', test: (a) => !a.roster },
  { key: 'selected', label: 'ผ่าน', test: (a) => a.roster === 'selected' },
  { key: 'not_selected', label: 'ไม่ผ่าน', test: (a) => a.roster === 'not_selected' },
  { key: 'all', label: 'ทั้งหมด', test: () => true }
];
const VIEW_KEY = 'roster:view';
const viewOf = (key) => VIEWS.find((v) => v.key === key) || VIEWS[3];

const opts = (list, value, first) => (first ? `<option value="">${esc(first)}</option>` : '')
  + list.map((x) => `<option value="${esc(String(x.key))}"${String(x.key) === String(value) ? ' selected' : ''}>${esc(x.label)}</option>`).join('');
const label = (list, key) => (list.find((x) => String(x.key) === String(key)) || list[0]).label;
const fullName = (a) => a.name_th + (a.name_en && a.name_en !== a.name_th ? ` / ${a.name_en}` : '');

function stats() {
  const live = S.artists.filter((a) => !a.withdrawn);
  const sel = live.filter((a) => a.roster === 'selected');
  const split = passSplit(sel, (S.ex?.categories || []).filter((c) => c.faculty).map((c) => c.name));
  // One row of six (owner 2026-12-22); "ผ่าน" carries its foreign / Thai / Poh-Chang faculty split underneath.
  const box = (n, t, sub = '') => `<div class="stat"><b>${n}</b><span>${esc(t)}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  $('stats').innerHTML = [
    box(S.artists.length, 'ศิลปินทั้งหมด'),
    box(live.filter((a) => !a.roster).length, 'ยังไม่พิจารณา'),
    box(sel.length, 'ผ่าน (ไม่นับผู้ถอนตัว)', `ต่างประเทศ ${split.foreign} · ไทย ${split.thai} · อาจารย์เพาะช่าง ${split.faculty}`),
    box(live.filter((a) => a.roster === 'not_selected').length, 'ไม่ผ่าน'),
    box(S.artists.filter((a) => a.artist_no).length, 'มีเลขที่แล้ว'),
    box(S.artists.filter((a) => a.withdrawn).length, 'ถอนตัว')
  ].join('');
}

function stageCard() {
  const { exhibit, selection } = S.stages;
  $('stage-card').hidden = false;
  $('stage-text').innerHTML = `ตอนนี้มีผลงานรอบคัดเลือก <b>${selection}</b> ชิ้น และผลงานจัดแสดง <b>${exhibit}</b> ชิ้น`;
  $('submit-stage').innerHTML = opts(STAGES, S.submitStage);
  $('stage-all').hidden = exhibit === 0;
  $('stage-back').hidden = selection === 0;
}

// Work-group filter + sort (owner, 2026-11-19): the "กลุ่มงาน" box filters by the categories of the artist's
// works (an artist with works in several groups shows under each); the sort box orders by number (default;
// no number = order added) or by name.
const SORT_KEY = 'roster:sort';
const NO_CAT = '__none__'; // not a group name: names come from the exhibition's list
const nameOf = (a) => String(a.name_th || a.name_en || '').replace(/\s+/g, ' ').trim();
const byName = (a, b) => nameOf(a).localeCompare(nameOf(b), 'th', { sensitivity: 'base' }) || (a.id - b.id);
const byNo = (a, b) => ((a.artist_no || 1e9) - (b.artist_no || 1e9)) || (a.id - b.id);
const sorted = (list) => [...list].sort($('f-sort').value === 'name' ? byName : byNo);

function catFilter() {
  const box = $('f-cat');
  const keep = box.value;
  const count = (c) => S.artists.filter((a) => (a.categories || []).includes(c)).length;
  const listed = (S.ex.categories || []).map((c) => c.name);
  const used = [...new Set(S.artists.flatMap((a) => a.categories || []).filter(Boolean))];
  const names = [...listed, ...used.filter((c) => !listed.includes(c))];
  const none = count('');
  box.innerHTML = '<option value="">ทุกกลุ่มงาน</option>'
    + names.filter((c) => count(c)).map((c) => `<option value="${esc(c)}">${esc(c)} (${count(c)})</option>`).join('')
    + (none ? `<option value="${NO_CAT}">ไม่ระบุกลุ่มงาน (${none})</option>` : '');
  box.value = [...box.options].some((o) => o.value === keep) ? keep : '';
}

function visible() {
  const ch = $('f-channel').value;
  const cat = $('f-cat').value;
  const q = $('f-q').value.trim().toLowerCase();
  return sorted(S.artists.filter((a) => {
    if (ch !== '' && String(a.channel) !== ch) return false;
    if (cat && !(a.categories || []).includes(cat === NO_CAT ? '' : cat)) return false;
    if (!viewOf(S.view).test(a)) return false;
    if (!q) return true;
    const hay = [a.name_th, a.name_en, a.name_zh, a.affiliation, countryName(a.nationality, 'th'), countryName(a.nationality, 'en'), formatNo(a.artist_no)]
      .join(' ').toLowerCase();
    return hay.includes(q);
  }));
}

function rows() {
  const list = visible();
  $('sel-count').textContent = S.sel.size ? `(เลือก ${S.sel.size})` : '';
  $('sel-all').checked = list.length > 0 && list.every((a) => S.sel.has(a.id));
  if (!list.length) { $('rows').innerHTML = '<tr><td colspan="11" class="muted">ไม่มีศิลปินตามเงื่อนไขนี้</td></tr>'; return; }
  $('rows').innerHTML = list.map((a) => {
    const works = [
      a.works_selection ? `<span class="tag tag-sel" title="ผลงานรอบคัดเลือก (ไม่เผยแพร่)">รอบคัดเลือก ${a.works_selection}</span>` : '',
      a.works_selection ? `<span class="tag ${a.selection_endorsed ? 'tag-endorsed' : 'tag-needs'}" title="ผลงานรอบคัดเลือกที่ผ่านเกณฑ์ผู้ทรงฯ / ที่ส่งให้ผู้ทรงฯ พิจารณา">ผ่าน ${a.selection_endorsed}/${a.selection_reviewed}</span>` : '',
      a.works_exhibit ? `<span class="tag tag-shown">จัดแสดง ${a.works_exhibit}</span>` : ''
    ].join('') || '<span class="muted small">—</span>';
    return `<tr data-id="${a.id}" class="${a.withdrawn ? 'ro-out' : ''}">
      <td><input type="checkbox" data-sel aria-label="เลือก ${esc(a.name_th)}"${S.sel.has(a.id) ? ' checked' : ''}></td>
      <td class="ro-no"><input type="text" inputmode="numeric" maxlength="3" data-f="artist_no" value="${esc(formatNo(a.artist_no))}" aria-label="เลขที่ศิลปิน ${esc(a.name_th)}" placeholder="—"></td>
      <td class="ro-name"><button type="button" class="ro-open" data-open-artist="${a.id}" title="ดูรายละเอียด แก้ข้อมูล เพิ่มรูปและผลงาน">${esc(fullName(a))}</button><span class="small muted">${flagImg(a.nationality, {}, esc)}${esc(countryName(a.nationality, 'th') || 'ไม่ระบุประเทศ')}${a.affiliation ? ` · ${esc(a.affiliation)}` : ''}</span></td>
      <td class="ro-chan"><select data-f="channel" aria-label="ช่องทาง">${opts(CHANNELS, a.channel)}</select></td>
      <td class="ro-pass"><div class="seg3" role="radiogroup" aria-label="ผลการคัดเลือก ${esc(a.name_th)}">${[['', 'ยังไม่พิจารณา'], ['selected', 'ผ่าน'], ['not_selected', 'ไม่ผ่าน']]
        .map(([v, t]) => `<label class="seg3-${v || 'none'}"><input type="radio" name="pass-${a.id}" data-pass="${v || 'none'}"${(a.roster || '') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></td>
      <td class="ro-coord">${coordCell(a)}</td>
      <td class="small ro-cat">${catCell(a)}</td>
      <td class="ro-works">${works}</td>
      <td><input type="checkbox" data-f="withdrawn" aria-label="ถอนตัว"${a.withdrawn ? ' checked' : ''}></td>
      <td class="ro-note"><input type="text" maxlength="500" data-f="roster_note" value="${esc(a.roster_note || '')}" aria-label="หมายเหตุ" placeholder="${a.withdrawn ? 'เหตุผลที่ถอนตัว' : ''}"></td>
      <td>${a.works_selection || a.works_exhibit ? '' : '<button class="btn btn-danger btn-sm" type="button" data-del>ลบ</button>'}</td>
    </tr>`;
  }).join('');
}

// Group chosen for the artist (owner, 2026-12-05) + the groups of their works, shown together.
const catChoices = (selected, blank) => `<option value="">${blank}</option>${(S.ex.categories || [])
  .map((c) => `<option value="${esc(c.name)}"${c.name === selected ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}${selected
  && !(S.ex.categories || []).some((c) => c.name === selected) ? `<option value="${esc(selected)}" selected>${esc(selected)} (ไม่อยู่ในรายการแล้ว)</option>` : ''}`;
function catCell(a) {
  const others = (a.categories || []).filter((c) => !a.category || c !== a.category);
  const sel = (S.ex.categories || []).length || a.category
    ? `<select data-f="category" aria-label="กลุ่มงานของ ${esc(a.name_th)}">${catChoices(a.category || '', '— ไม่เลือก —')}</select>` : '';
  const works = others.map((c) => (c ? esc(c) : '<span class="muted">ไม่ระบุ</span>')).join('<br>');
  return `${sel}${works ? `<div class="muted" title="กลุ่มงานของผลงาน">${works}</div>` : ''}` || '<span class="muted">—</span>';
}

function views() {
  if (!S.view) {
    let saved = null;
    try { saved = localStorage.getItem(VIEW_KEY); } catch { /* no storage */ }
    S.view = VIEWS.some((v) => v.key === saved) ? saved : (S.artists.some((a) => !a.roster) ? 'pending' : 'selected');
  }
  $('views').innerHTML = VIEWS.map((v) => `<button type="button" role="tab" data-view="${v.key}" aria-controls="ro-panel" aria-selected="${v.key === S.view}">${esc(v.label)} (${S.artists.filter(v.test).length})</button>`).join('');
}

// Coordinators (owner, 2026-11-19): one per artist, chosen here; progress (notified / signed) comes from /coord.
const when = (s) => (s ? new Date(`${s.replace(' ', 'T')}Z`) : null);
const fmtDate = (d) => d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
function progress(a) {
  if (a.accepted_at) {
    return `<span class="small co-signed">✓ ลงนามแล้ว ${fmtDate(when(a.accepted_at))}</span>${a.accept_times
      ? ` <button class="linkish small" type="button" data-reply="${a.id}">แบบตอบรับ</button>${a.accept_changed ? ' <span class="tag">ศิลปินแก้ข้อมูล</span>' : ''}` : ''}`;
  }
  if (a.notified_at) return `<span class="small co-wait">แจ้งแล้ว ${fmtDate(when(a.notified_at))}</span>`;
  return a.roster === 'selected' ? '<span class="small co-todo">ยังไม่แจ้ง</span>' : '';
}
function coordCell(a) {
  if (!S.coords.length && !a.coordinator_id) return '<span class="small muted">— (ยังไม่มีผู้ประสานงาน)</span>';
  // A coordinator whose account was closed or who was taken off the exhibition still shows, so it is not lost silently.
  const gone = a.coordinator_id && !S.coords.some((c) => c.id === a.coordinator_id)
    ? `<option value="${a.coordinator_id}" selected>(บัญชีปิดใช้งาน / ไม่ได้เป็นผู้ประสานงานแล้ว)</option>` : '';
  return `<select data-f="coordinator_id" aria-label="ผู้ประสานงานของ ${esc(a.name_th)}"><option value="">— ไม่มี —</option>${gone}${S.coords
    .map((c) => `<option value="${c.id}"${c.id === a.coordinator_id ? ' selected' : ''}>${esc(c.name)}${c.manager ? ' (ผู้ดูแล)' : ''}</option>`).join('')}</select><div>${progress(a)}</div>`;
}
// Summary per coordinator (owner, 2026-11-20): every artist they look after — total, ผ่าน / ไม่ผ่าน / รอพิจารณา,
// withdrawn apart (so the four add up to the total) — then, for passed artists, notified / signed / not notified.
function coordSummary() {
  if (!S.coords.length || !S.artists.some((a) => a.coordinator_id)) { $('coord-sum').hidden = true; return; }
  const cnt = (list, f) => list.filter(f).length;
  const line = (name, list) => {
    const live = list.filter((a) => !a.withdrawn);
    const pass = live.filter((a) => a.roster === 'selected');
    return `<tr><td>${esc(name)}</td><td><b>${list.length}</b></td>
      <td>${pass.length}</td><td>${cnt(live, (a) => a.roster === 'not_selected')}</td><td>${cnt(live, (a) => !a.roster)}</td><td>${cnt(list, (a) => a.withdrawn)}</td>
      <td>${cnt(pass, (a) => !a.notified_at && !a.accepted_at)}</td><td>${cnt(pass, (a) => a.notified_at && !a.accepted_at)}</td><td>${cnt(pass, (a) => a.accepted_at)}</td></tr>`;
  };
  const none = S.artists.filter((a) => !a.coordinator_id);
  $('coord-sum').hidden = false;
  $('coord-sum').innerHTML = `<h2 style="margin-top:0">ผู้ประสานงาน</h2>
    <div class="table-wrap"><table class="co-sum"><thead>
      <tr><th scope="col" rowspan="2">ผู้ประสานงาน</th><th scope="col" rowspan="2">ดูแลทั้งหมด</th><th scope="colgroup" colspan="4">ผลการคัดเลือก</th><th scope="colgroup" colspan="3">ศิลปินที่ผ่าน: การแจ้ง / ลงนาม</th></tr>
      <tr><th scope="col">ผ่าน</th><th scope="col">ไม่ผ่าน</th><th scope="col">รอพิจารณา</th><th scope="col">ถอนตัว</th><th scope="col">ยังไม่แจ้ง</th><th scope="col">แจ้งแล้ว รอลงนาม</th><th scope="col">ลงนามแล้ว</th></tr>
    </thead><tbody>
    ${S.coords.map((c) => line(c.name + (c.manager ? ' (ผู้ดูแล)' : ''), S.artists.filter((a) => a.coordinator_id === c.id))).join('')}
    ${S.artists.filter((a) => a.coordinator_id && !S.coords.some((c) => c.id === a.coordinator_id)).length
      ? line('(บัญชีปิดใช้งาน / ออกจากนิทรรศการแล้ว)', S.artists.filter((a) => a.coordinator_id && !S.coords.some((c) => c.id === a.coordinator_id))) : ''}
    ${none.length ? line('ยังไม่กำหนดผู้ประสานงาน', none) : ''}</tbody></table></div>
    <p class="hint" style="margin-bottom:0">ผ่าน + ไม่ผ่าน + รอพิจารณา + ถอนตัว = ดูแลทั้งหมด · การแจ้ง / ลงนาม นับเฉพาะศิลปินที่ผ่านและไม่ถอนตัว</p>`;
}

// Acceptance page settings + link (owner 2026-11-14: coordinators tell the artists to sign on the website).
function acceptCard() {
  const a = S.accept;
  if (!a) return;
  $('accept-card').hidden = false;
  if (document.activeElement !== $('ac-closes')) $('ac-closes').value = a.closes_on || '';
  $('ac-open').checked = a.open;
  if (document.activeElement !== $('ac-code')) $('ac-code').value = a.code || '';
  $('ac-code-line').innerHTML = a.code
    ? `รหัสเข้าหน้า: <b>${esc(a.code)}</b> (พิมพ์เล็กหรือใหญ่ก็ได้) — ส่งให้ศิลปินพร้อมลิงก์`
    : '<span class="muted">ไม่ใช้รหัส — ใครมีลิงก์ก็ค้นชื่อได้</span>';
  const url = `${location.origin}/accept/${encodeURIComponent(slug)}?lang=en`;
  $('ac-link').textContent = url;
  $('ac-visit').href = url;
  const pass = S.artists.filter((x) => x.roster === 'selected' && !x.withdrawn);
  const signed = pass.filter((x) => x.accepted_at).length;
  $('ac-state').innerHTML = `${a.state.open ? '<b class="co-signed">● เปิดอยู่</b>' : `<b class="co-wait">● ${esc(a.state.reason)}</b>`}
    · ลงนามแล้ว <b>${signed}</b> จาก ${pass.length} คนที่ผ่าน`;
}

const render = () => { stats(); stageCard(); acceptCard(); coordSummary(); catFilter(); views(); rows(); };

async function load() {
  const d = await api(`${M}/roster`);
  S.artists = d.artists;
  S.stages = d.work_stages;
  S.submitStage = d.submit_stage;
  S.coords = d.coordinators || [];
  S.accept = d.accept || null;
  const ids = new Set(S.artists.map((a) => a.id));
  for (const id of [...S.sel]) if (!ids.has(id)) S.sel.delete(id);
  render();
}

async function saveField(a, field, input) {
  let value;
  if (field === 'withdrawn') value = input.checked;
  else if (field === 'channel') value = Number(input.value);
  else if (field === 'coordinator_id') value = input.value ? Number(input.value) : null;
  else if (field === 'artist_no') {
    const t = input.value.trim();
    if (t === formatNo(a.artist_no)) return;
    value = t === '' ? null : Number(t);
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 999)) {
      toast('เลขที่ต้องเป็นตัวเลข 1–999', 'error'); input.value = formatNo(a.artist_no); return;
    }
    if (a.artist_no && value !== a.artist_no
        && !confirm(`เปลี่ยนเลขที่ของ ${a.name_th} จาก ${formatNo(a.artist_no)} เป็น ${value === null ? '(ไม่มีเลข)' : formatNo(value)} ?\nเอกสารที่พิมพ์ไปแล้วจะไม่ตรงกัน`)) {
      input.value = formatNo(a.artist_no); return;
    }
  } else value = input.value;
  if (field === 'withdrawn' && value && a.artist_no) toast(`คงเลขที่ ${formatNo(a.artist_no)} ไว้ให้ ${a.name_th} — ใส่หมายเหตุได้ในช่องท้ายแถว`);
  try {
    await api(`${M}/roster/${a.id}`, { method: 'PUT', body: { [field]: value } });
    Object.assign(a, { [field]: field === 'withdrawn' ? (value ? 1 : 0) : value });
    if (field === 'roster' && !viewOf(S.view).test(a)) toast(`ย้าย ${a.name_th} ไปตาราง “${viewOf(value || 'pending').label}” แล้ว`);
    if (field === 'category') await load(); // the group filter and the column follow
    else if (['withdrawn', 'roster', 'artist_no', 'coordinator_id'].includes(field)) render();
    else stats();
  } catch (err) {
    toast(err.message, 'error');
    await load();
  }
}

function wire() {
  $('f-channel').innerHTML = `<option value="">ทุกช่องทาง</option>${opts(CHANNELS, '')}`;
  $('f-channel').value = '';
  $('views').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    S.view = b.dataset.view;
    try { localStorage.setItem(VIEW_KEY, S.view); } catch { /* no storage */ }
    views();
    rows();
  });
  $('b-channel').innerHTML = opts(CHANNELS, '', '— ช่องทาง (ไม่เปลี่ยน) —');
  $('b-roster').innerHTML = `<option value="*">— สถานะ (ไม่เปลี่ยน) —</option>${opts(ROSTER, '*')}`;
  $('a-channel').innerHTML = opts(CHANNELS, 1);
  $('a-roster').innerHTML = opts(ROSTER, 'selected');
  $('a-cat').innerHTML = catChoices('', '— ไม่เลือก —');
  $('a-nat').innerHTML = `<option value="">— ไม่ระบุ —</option>${countryOptions('th', '', esc)}`;
  for (const id of ['f-channel', 'f-cat']) $(id).addEventListener('change', rows);
  try { const saved = localStorage.getItem(SORT_KEY); if (saved && [...$('f-sort').options].some((o) => o.value === saved)) $('f-sort').value = saved; } catch { /* no storage */ }
  $('f-sort').addEventListener('change', () => {
    try { localStorage.setItem(SORT_KEY, $('f-sort').value); } catch { /* no storage */ }
    rows();
  });
  $('f-q').addEventListener('input', rows);
  $('ac-copy').addEventListener('click', async () => toast(await copyText($('ac-link').textContent) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่ได้ กรุณาคัดลอกเอง', 'info'));
  $('ac-save').addEventListener('click', async () => {
    try {
      await api(M, { method: 'PUT', body: { accept_open: $('ac-open').checked, accept_closes_on: $('ac-closes').value, accept_code: $('ac-code').value } });
      toast('บันทึกแล้ว');
      await load();
    } catch (e) { toast(e.message, 'error'); }
  });
  $('rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-reply]');
    if (b) showReply(slug, b.dataset.reply);
  });

  $('rows').addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const a = S.artists.find((x) => x.id === Number(tr.dataset.id));
    if (e.target.matches('[data-sel]')) {
      if (e.target.checked) S.sel.add(a.id); else S.sel.delete(a.id);
      $('sel-count').textContent = S.sel.size ? `(เลือก ${S.sel.size})` : '';
      return;
    }
    // Selection result (owner 2026-12-22): one choice of three, ยังไม่พิจารณา / ผ่าน / ไม่ผ่าน.
    if (e.target.dataset.pass) {
      saveField(a, 'roster', { value: e.target.dataset.pass === 'none' ? '' : e.target.dataset.pass });
      return;
    }
    if (e.target.dataset.f) saveField(a, e.target.dataset.f, e.target);
  });
  $('rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open-artist]');
    if (b) openArtistPanel(Number(b.dataset.openArtist));
  });
  $('rows').addEventListener('click', async (e) => {
    if (!e.target.matches('[data-del]')) return;
    const a = S.artists.find((x) => x.id === Number(e.target.closest('tr').dataset.id));
    if (!confirm(`ลบ ${a.name_th} ออกจากรายชื่อ?`)) return;
    try { await api(`${M}/roster/${a.id}`, { method: 'DELETE' }); toast('ลบแล้ว'); await load(); } catch (err) { toast(err.message, 'error'); }
  });
  $('sel-all').addEventListener('change', (e) => {
    for (const a of visible()) if (e.target.checked) S.sel.add(a.id); else S.sel.delete(a.id);
    rows();
  });
  $('b-apply').addEventListener('click', async () => {
    if (!S.sel.size) { toast('ยังไม่ได้เลือกศิลปิน', 'error'); return; }
    const body = { action: 'set', ids: [...S.sel] };
    if ($('b-channel').value !== '') body.channel = Number($('b-channel').value);
    if ($('b-roster').value !== '*') body.roster = $('b-roster').value;
    if ($('b-coord').value !== '*') body.coordinator_id = $('b-coord').value ? Number($('b-coord').value) : null;
    if (body.channel === undefined && body.roster === undefined && body.coordinator_id === undefined) { toast('เลือกช่องทาง สถานะ หรือผู้ประสานงานที่จะตั้งก่อน', 'error'); return; }
    try {
      const r = await api(`${M}/roster`, { method: 'POST', body });
      toast(`ปรับแล้ว ${r.updated} ท่าน`);
      S.sel.clear();
      await load();
    } catch (err) { toast(err.message, 'error'); }
  });

  $('number').addEventListener('click', async () => {
    // same rule as needsNumber() in roster-logic.js (inline so a cached roster-logic.js cannot break this page)
    const todo = S.artists.filter((a) => a.roster === 'selected' && !a.withdrawn && a.accepted_at && !a.artist_no).length;
    const unsigned = S.artists.filter((a) => a.roster === 'selected' && !a.withdrawn && !a.accepted_at && !a.artist_no).length;
    if (!todo) { toast(`ไม่มีศิลปินที่ลงนามตอบรับแล้วและยังไม่มีเลขที่${unsigned ? ` (ยังไม่ลงนาม ${unsigned} ท่าน)` : ''}`, 'error'); return; }
    const note = unsigned ? `\nผู้ที่ผ่านแต่ยังไม่ลงนาม ${unsigned} ท่าน จะยังไม่ได้เลขที่` : '';
    const has = S.artists.some((a) => a.artist_no);
    const msg = has
      ? `มีศิลปินที่มีเลขที่แล้ว เลขใหม่ ${todo} ท่านจะต่อท้ายเลขสุดท้าย (ไม่เรียงปนกับเลขเดิม)${note}\nดำเนินการต่อ?`
      : `ให้เลขที่ 3 หลักกับศิลปินที่ลงนามตอบรับแล้ว ${todo} ท่าน?${note}\nเลขที่ให้แล้วจะไม่เปลี่ยนเอง`;
    if (!confirm(msg)) return;
    try {
      const r = await api(`${M}/roster`, { method: 'POST', body: { action: 'number' } });
      toast(`ให้เลขที่แล้ว ${r.numbered} ท่าน${r.skipped ? ` (เกิน 999: ${r.skipped})` : ''}`);
      await load();
    } catch (err) { toast(err.message, 'error'); }
  });
  $('clear-numbers').addEventListener('click', async () => {
    const numbered = S.artists.filter((x) => x.artist_no).length;
    if (!numbered) { toast('ยังไม่มีศิลปินที่มีเลขที่'); return; }
    if (!confirm(`ล้างเลขที่ของศิลปิน ${numbered} ท่านในนิทรรศการนี้?\nเลขที่ทั้งหมดจะหายไป และต้องรันเลขที่ใหม่ (ใช้ก่อนพิมพ์เอกสารเท่านั้น)`)) return;
    try { const r = await api(`${M}/roster`, { method: 'POST', body: { action: 'clear_numbers' } }); toast(`ล้างแล้ว ${r.cleared} ท่าน`); await load(); } catch (err) { toast(err.message, 'error'); }
  });

  $('submit-stage').addEventListener('change', async (e) => {
    try {
      await api(M, { method: 'PUT', body: { submit_stage: e.target.value } });
      S.submitStage = e.target.value;
      toast(`ผลงานที่ส่งทางฟอร์มต่อจากนี้: ${label(STAGES, e.target.value)}`);
    } catch (err) { toast(err.message, 'error'); e.target.value = S.submitStage; }
  });
  const stageAll = async (stage) => {
    const n = stage === 'selection' ? S.stages.exhibit : S.stages.selection;
    const typed = prompt(`เปลี่ยนผลงาน ${n} ชิ้นเป็น “${label(STAGES, stage)}”\nพิมพ์รหัสนิทรรศการ "${S.ex.slug}" เพื่อยืนยัน`);
    if (typed === null) return;
    try {
      const r = await api(`${M}/roster`, { method: 'POST', body: { action: 'stage_all', stage, confirm: typed.trim() } });
      toast(`เปลี่ยนแล้ว ${r.updated} ชิ้น`);
      await load();
    } catch (err) { toast(err.message, 'error'); }
  };
  $('stage-all').addEventListener('click', () => stageAll('selection'));
  $('stage-back').addEventListener('click', () => stageAll('exhibit'));

  $('add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      action: 'add',
      channel: Number($('a-channel').value),
      roster: $('a-roster').value,
      category: $('a-cat').value,
      artist: {
        name_th: $('a-name-th').value, name_en: $('a-name-en').value, academic_title_th: $('a-title').value,
        nationality: $('a-nat').value, email: $('a-email').value, phone: $('a-phone').value, affiliation: $('a-aff').value
      }
    };
    const send = async (force) => {
      await api(`${M}/roster`, { method: 'POST', body: { ...body, force } });
      toast(`เพิ่ม ${body.artist.name_th} แล้ว`);
      $('add-form').reset();
      $('a-channel').value = String(body.channel);
      $('a-roster').value = body.roster;
      $('a-cat').value = body.category;
      await load();
    };
    try {
      await send(false);
    } catch (err) {
      if (err.status === 409 && err.data && err.data.duplicate) {
        const d = err.data.duplicate;
        if (confirm(`มีศิลปินชื่อ “${d.name_th}${d.name_en ? ` / ${d.name_en}` : ''}” ในรายชื่อแล้ว\nยังต้องการเพิ่มเป็นอีกคนหนึ่งหรือไม่?`)) {
          try { await send(true); } catch (e2) { toast(e2.message, 'error'); }
        }
      } else toast(err.message, 'error');
    }
  });
}

// ------------------------------------------------------------- import from Excel (owner, 2026-11-17)
function importPreview() {
  const { rows } = S.im.result;
  const ok = rows.filter((r) => !r.errors.length && !r.duplicate).length;
  const dup = rows.filter((r) => !r.errors.length && r.duplicate).length;
  const bad = rows.filter((r) => r.errors.length).length;
  const force = rows.filter((r) => S.im.force.has(r.line)).length;
  $('im-summary').innerHTML = `ทั้งหมด <b>${rows.length}</b> แถว · พร้อมนำเข้า <b class="im-ok">${ok}</b>`
    + ` · ชื่อซ้ำ <b class="im-dup">${dup}</b> (ข้าม เว้นแต่ติ๊ก “เพิ่มอยู่ดี”) · มีปัญหา <b class="im-bad">${bad}</b> (ข้าม แก้ในไฟล์แล้วนำเข้าใหม่)`;
  $('im-go').textContent = `บันทึกเข้ารายชื่อ ${ok + force} ท่าน`;
  $('im-go').disabled = ok + force === 0;
  $('im-rows').innerHTML = rows.map((r) => {
    const a = r.artist;
    let state;
    if (r.errors.length) state = `<span class="im-bad">✕ ${esc(r.errors.join(' · '))}</span>`;
    else if (r.duplicate) {
      const who = r.duplicate.where === 'list'
        ? `ชื่อซ้ำกับ “${esc(r.duplicate.name_th)}${r.duplicate.name_en ? ` / ${esc(r.duplicate.name_en)}` : ''}” ในรายชื่อ`
        : `ชื่อซ้ำกับแถว ${r.duplicate.line} ในไฟล์`;
      state = `<span class="im-dup">⚠ ${who}</span><label class="check small" style="min-height:0"><input type="checkbox" data-force="${r.line}"${S.im.force.has(r.line) ? ' checked' : ''}> เพิ่มอยู่ดี</label>`;
    } else state = '<span class="im-ok">✓ พร้อม</span>';
    const skip = r.errors.length || (r.duplicate && !S.im.force.has(r.line));
    return `<tr class="${skip ? 'im-skip' : ''}">
      <td>${r.line}</td><td>${state}</td>
      <td class="ro-name"><b>${esc(a.name_th || '—')}</b>${a.name_en && a.name_en !== a.name_th ? `<span class="small">${esc(a.name_en)}</span>` : ''}${a.academic_title_th ? `<span class="small muted">${esc(a.academic_title_th)}</span>` : ''}</td>
      <td class="small">${a.nationality ? `${flagImg(a.nationality, {}, esc)}${esc(countryName(a.nationality, 'th'))}` : '<span class="muted">—</span>'}</td>
      <td class="small">${esc(label(CHANNELS, r.channel))}${r.category ? `<br><span class="muted">${esc(r.category)}</span>` : ''}</td>
      <td class="small">${esc(label(ROSTER, r.roster))}${r.roster_note ? `<br><span class="muted">${esc(r.roster_note)}</span>` : ''}</td>
      <td class="small muted">${esc([a.email, a.phone, a.affiliation].filter(Boolean).join(' · ') || '—')}${r.coordinator_id ? `<br>ผู้ประสานงาน: ${esc((S.coords.find((c) => c.id === r.coordinator_id) || {}).name || '')}` : ''}</td>
    </tr>`;
  }).join('');
  $('im-preview').hidden = false;
}

function importReset() {
  S.im = null;
  $('im-preview').hidden = true;
  $('im-file').value = '';
  $('im-name').textContent = '';
}

function wireImport() {
  $('im-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    $('im-name').textContent = `กำลังอ่าน ${file.name}…`;
    try {
      const rows = await readSpreadsheet(file);
      if (!rows.length) throw new Error('ไฟล์นี้ไม่มีข้อมูลในแผ่นงานแรก');
      const result = await api(`${M}/roster`, { method: 'POST', body: { action: 'import_preview', rows } });
      S.im = { rows, result, force: new Set() };
      $('im-name').textContent = `${file.name} · หัวตารางแถวที่ ${result.headerLine}`;
      importPreview();
    } catch (err) {
      importReset();
      toast(err.message, 'error');
    }
  });
  $('im-rows').addEventListener('change', (e) => {
    if (!e.target.matches('[data-force]')) return;
    const line = Number(e.target.dataset.force);
    if (e.target.checked) S.im.force.add(line); else S.im.force.delete(line);
    importPreview();
  });
  $('im-cancel').addEventListener('click', importReset);
  $('im-go').addEventListener('click', async () => {
    if (!S.im) return;
    $('im-go').disabled = true;
    try {
      const r = await api(`${M}/roster`, { method: 'POST', body: { action: 'import', rows: S.im.rows, force_lines: [...S.im.force] } });
      toast(`นำเข้าแล้ว ${r.added} ท่าน${r.skipped ? ` · ข้าม ${r.skipped} แถว` : ''}`);
      importReset();
      await load();
    } catch (err) {
      toast(err.message, 'error');
      $('im-go').disabled = false;
    }
  });
}

(async () => {
  try {
    S.me = await requireLogin();
    const d = await api(M);
    S.ex = d.exhibition;
    document.title = `รายชื่อศิลปิน · ${S.ex.title_th}`;
    $('ex-sub').textContent = S.ex.title_th;
    $('back').href = `/manage/${encodeURIComponent(S.ex.slug)}`;
    $('coord-link').href = `/coord/${encodeURIComponent(S.ex.slug)}`;
    $('selrep-link').href = `/manage/${encodeURIComponent(S.ex.slug)}/selection-report`;
    $('more-tools').hidden = S.me.user.role !== 'admin';
    $('jump-more').hidden = S.me.user.role !== 'admin';
    // Jump menu: scroll without changing the address; a closed part (details) opens.
    document.querySelector('.jump').addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      e.preventDefault();
      const target = $(link.getAttribute('href').slice(1));
      if (!target || target.hidden) { toast('ส่วนนี้ไม่มีในนิทรรศการนี้'); return; }
      if (target.tagName === 'DETAILS') target.open = true;
      target.scrollIntoView({ block: 'start' });
    });
    wire();
    wireImport();
    initArtistPanel({ M, ex: S.ex, onChange: load });
    await load();
    $('b-coord').innerHTML = `<option value="*">— ผู้ประสานงาน (ไม่เปลี่ยน) —</option><option value="">ไม่มีผู้ประสานงาน</option>${S.coords
      .map((c) => `<option value="${c.id}">${esc(c.name)}${c.manager ? ' (ผู้ดูแล)' : ''}</option>`).join('')}`;
    $('b-coord').hidden = !S.coords.length;
  } catch (err) {
    if (err.message !== 'redirect') $('ex-sub').textContent = err.message;
  }
})();
