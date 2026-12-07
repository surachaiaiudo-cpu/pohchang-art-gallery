// Artist panel on the roster page (owner, 2026-12-05): click a name to see the artist, edit their details, upload or
// change their photo, see their works (link to the work editor) and add a work. Admins and exhibition managers only
// (the roster page is theirs). A work added here is the same as one sent through the submission form.
import { api, esc, toast, img } from './core.js';
import { countryOptions } from './countries.js';
import { fitForUpload, uploadImage, imageProblem } from './upload.js';

const $ = (id) => document.getElementById(id);
const needsVideo = (cat, sub) => /วิดีโอ|วีดิทัศน์|video|录像|视频/i.test(`${cat} ${sub}`);
const STATUS = { submitted: 'รอคัดกรอง', shown: 'จัดแสดง', rejected: 'ไม่ผ่านคัดกรอง' };

let ctx = null; // { M, ex, onChange }
let cur = null; // { artist, works }
let pending = { avatar: null, work: null }; // uploads in progress / done

export function initArtistPanel({ M, ex, onChange }) {
  ctx = { M, ex, onChange };
  $('ap-close').addEventListener('click', close);
  $('ap-back').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('ap').classList.contains('open')) close(); });
}

function close() {
  $('ap').classList.remove('open');
  $('ap-back').classList.remove('open');
  if (cur && cur.changed) ctx.onChange();
  cur = null;
}

export async function openArtistPanel(id) {
  $('ap-title').textContent = 'กำลังโหลด…';
  $('ap-body').innerHTML = '';
  $('ap').classList.add('open');
  $('ap-back').classList.add('open');
  try {
    const d = await api(`${ctx.M}/roster/${id}`);
    cur = { artist: d.artist, works: d.works, changed: cur && cur.changed };
    pending = { avatar: null, work: null };
    render();
  } catch (err) {
    $('ap-title').textContent = 'เปิดข้อมูลศิลปินไม่ได้';
    $('ap-body').innerHTML = `<p class="error-text">${esc(err.message)}</p>`;
  }
}

const field = (id, label, value, { max = 200, type = 'text', hint = '' } = {}) =>
  `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" maxlength="${max}" value="${esc(value || '')}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
const area = (id, label, value, max = 6000) =>
  `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" maxlength="${max}" rows="4">${esc(value || '')}</textarea></div>`;

function workCard(w) {
  const stage = w.stage === 'selection' ? '<span class="tag tag-needs">รอบคัดเลือก · ไม่เผยแพร่</span>'
    : w.stage === 'invited' ? `<span class="tag tag-needs">${ctx.ex.on_view ? 'รับเชิญ' : 'รับเชิญ · แสดงเมื่อเปิดจัดแสดง'}</span>` : '';
  return `<li class="ap-work">
    ${w.image_url ? `<img src="${esc(img(w.image_url, 200))}" alt="" loading="lazy">` : '<span class="ap-noimg"></span>'}
    <div><b>${esc(w.title_th)}</b>
      <span class="small muted">${esc([w.category, w.subcategory].filter(Boolean).join(' · ') || 'ไม่ระบุกลุ่มงาน')}${w.dimensions ? ` · ${esc(w.dimensions)}` : ''}${w.year_created ? ` · ${esc(w.year_created)}` : ''}</span>
      <span><span class="tag tag-${esc(w.status)}">${esc(STATUS[w.status] || w.status)}</span> ${stage}</span></div>
    <a class="btn btn-ghost btn-sm" href="/manage/${encodeURIComponent(ctx.ex.slug)}?work=${w.id}" target="_blank" rel="noopener">แก้ไข</a>
  </li>`;
}

function render() {
  const a = cur.artist;
  const cats = ctx.ex.categories || [];
  const techs = ctx.ex.techniques || [];
  $('ap-title').textContent = a.name_th;
  $('ap-body').innerHTML = `
    <section class="ap-sec">
      <div class="ap-photo">
        <div class="ap-avatar" id="ap-avatar">${a.avatar_url ? `<img src="${esc(img(a.avatar_url, 400))}" alt="รูปศิลปิน">` : '<span class="muted small">ยังไม่มีรูป</span>'}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" type="button" id="ap-photo-btn">${a.avatar_url ? 'เปลี่ยนรูปศิลปิน' : 'อัปโหลดรูปศิลปิน'}</button>
          ${a.avatar_url ? '<button class="btn btn-ghost btn-sm" type="button" id="ap-photo-del">ลบรูป</button>' : ''}
          <span class="small muted" id="ap-photo-state"></span>
        </div>
      </div>
    </section>

    <form class="ap-sec" id="ap-form" novalidate>
      <h3>ข้อมูลศิลปิน</h3>
      <div class="grid-2">
        ${field('ap-name_th', 'ชื่อ-นามสกุล (ภาษาหลัก) *', a.name_th)}
        ${field('ap-name_en', 'ชื่อภาษาอังกฤษ', a.name_en)}
        ${field('ap-name_zh', 'ชื่อภาษาจีน', a.name_zh)}
        ${field('ap-academic_title_th', 'ตำแหน่งทางวิชาการ', a.academic_title_th)}
        ${field('ap-academic_title_en', 'ตำแหน่งทางวิชาการ (อังกฤษ)', a.academic_title_en)}
        <div class="field"><label for="ap-nationality">ประเทศ</label><select id="ap-nationality"><option value="">— ไม่ระบุ —</option>${countryOptions('th', a.nationality || '', esc)}</select></div>
        ${field('ap-email', 'อีเมล', a.email, { type: 'email' })}
        ${field('ap-phone', 'โทรศัพท์', a.phone, { max: 40 })}
        ${field('ap-affiliation', 'สังกัด', a.affiliation, { max: 300 })}
      </div>
      ${area('ap-bio_th', 'ประวัติโดยย่อ', a.bio_th)}
      <details><summary>ประวัติภาษาอังกฤษและภาษาจีน</summary>
        ${area('ap-bio_en', 'ประวัติภาษาอังกฤษ', a.bio_en)}
        ${area('ap-bio_zh', 'ประวัติภาษาจีน', a.bio_zh)}
      </details>
      <button class="btn" type="submit" style="margin-top:12px">บันทึกข้อมูลศิลปิน</button>
    </form>

    <section class="ap-sec">
      <h3>ผลงาน (${cur.works.length})</h3>
      ${cur.works.length ? `<ul class="ap-works">${cur.works.map(workCard).join('')}</ul>` : '<p class="muted small">ยังไม่มีผลงานในระบบ</p>'}
    </section>

    <form class="ap-sec" id="ap-add" novalidate>
      <h3>เพิ่มผลงาน</h3>
      <p class="small muted">เหมือนส่งผ่านฟอร์ม: กลุ่มรับเชิญ (ขึ้นต้นด้วย * ในตั้งค่า) จัดแสดงโดยไม่ต้องคัดเลือก และขึ้นหน้าเว็บเมื่อเปิดสวิตช์ "จัดแสดง" (กลุ่ม ** เช่น อาจารย์วิทยาลัยเพาะช่าง: ศิลปินผ่านอัตโนมัติ ช่องทาง 5) · กลุ่มอื่น${ctx.ex.submit_stage === 'selection' ? 'เป็นผลงานรอบคัดเลือก (ไม่เผยแพร่)' : ''} รอคัดกรองในหน้าจัดการ</p>
      <div class="field"><span class="label-text">ภาพผลงาน *</span>
        <div class="drop ap-drop" id="ap-work-drop" tabindex="0" role="button">แตะเพื่อเลือกรูป</div></div>
      <div class="grid-2">
        ${cats.length ? `<div class="field"><label for="ap-w-category">กลุ่มงาน *</label><select id="ap-w-category"><option value="">— เลือกกลุ่มงาน —</option>${cats
    .map((c) => `<option value="${esc(c.name)}"${a.category === c.name ? ' selected' : ''}>${esc(c.name)}${c.invited ? ' (รับเชิญ)' : ''}</option>`).join('')}</select></div>` : ''}
        <div class="field" id="ap-w-sub-f" hidden><label for="ap-w-subcategory">ประเภท *</label><select id="ap-w-subcategory"></select></div>
        ${field('ap-w-title_th', 'ชื่อผลงาน *', '', { max: 300 })}
        ${field('ap-w-title_en', 'ชื่อผลงานภาษาอังกฤษ *', '', { max: 300 })}
        ${techs.length ? `<div class="field"><label for="ap-w-technique_group">เทคนิค *</label><select id="ap-w-technique_group"><option value="">— เลือกเทคนิค —</option>${techs
    .map((x) => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('')}</select></div>` : ''}
        ${field('ap-w-technique_th', techs.length ? 'รายละเอียดเทคนิค *' : 'เทคนิค *', '', { max: 300 })}
        ${field('ap-w-technique_en', techs.length ? 'รายละเอียดเทคนิคภาษาอังกฤษ *' : 'เทคนิคภาษาอังกฤษ *', '', { max: 300 })}
        ${field('ap-w-dimensions', 'ขนาด', '', { max: 120 })}
        ${field('ap-w-year_created', 'ปีที่สร้าง', '', { max: 20 })}
      </div>
      <div class="field" id="ap-w-video-f" hidden><label for="ap-w-video_url">ลิงก์วิดีโอ *</label><input id="ap-w-video_url" type="url" maxlength="1000" placeholder="https://"></div>
      ${area('ap-w-concept_th', 'แนวคิด *', '', 4000)}
      ${area('ap-w-concept_en', 'แนวคิดภาษาอังกฤษ *', '', 4000)}
      <details><summary>ภาษาจีน (ไม่บังคับ)</summary>
        <div class="grid-2">
          ${field('ap-w-title_zh', 'ชื่อผลงานภาษาจีน', '', { max: 300 })}
          ${field('ap-w-technique_zh', 'เทคนิคภาษาจีน', '', { max: 300 })}
        </div>
        ${area('ap-w-concept_zh', 'แนวคิดภาษาจีน', '', 4000)}
      </details>
      <p class="error-text" id="ap-add-err"></p>
      <button class="btn" type="submit" id="ap-add-go">เพิ่มผลงาน</button>
    </form>`;
  wire();
  syncSub();
}

function syncSub() {
  const sel = $('ap-w-category');
  const c = sel ? (ctx.ex.categories || []).find((x) => x.name === sel.value) : null;
  const subs = c ? c.subs : [];
  $('ap-w-sub-f').hidden = !subs.length;
  $('ap-w-subcategory').innerHTML = `<option value="">— เลือกประเภท —</option>${subs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}`;
  $('ap-w-video-f').hidden = !needsVideo(c ? c.name : '', '');
}

// Pick a file, resize in the browser if needed, upload straight to the exhibition's storage.
function pickFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.addEventListener('change', () => resolve(input.files[0] || null));
    input.click();
  });
}
async function upload(kind, file, onState) {
  const problem = imageProblem(file);
  if (problem) throw new Error(problem === 'type' ? 'ไฟล์ต้องเป็น JPG, PNG หรือ WebP' : 'ไฟล์รูปไม่ถูกต้อง');
  const { upload: auth } = await api(`${ctx.M}/upload-auth`, { method: 'POST', body: { kind } });
  const fitted = await fitForUpload(file, auth.maxBytes, auth.maxPixels);
  onState(fitted.resized ? 'กำลังย่อและอัปโหลด…' : 'กำลังอัปโหลด…');
  return uploadImage(fitted.file, auth, (p) => onState(`กำลังอัปโหลด ${Math.round(p)}%`));
}

async function saveArtist(body, done) {
  await api(`${ctx.M}/roster/${cur.artist.id}`, { method: 'PUT', body });
  cur.changed = true;
  toast(done, 'ok');
  await openArtistPanel(cur.artist.id);
}

function wire() {
  $('ap-photo-btn').addEventListener('click', async () => {
    const file = await pickFile();
    if (!file) return;
    const state = (t) => { $('ap-photo-state').textContent = t; };
    try {
      $('ap-photo-btn').disabled = true;
      const res = await upload('artist', file, state);
      state('กำลังบันทึก…');
      await saveArtist({ avatar_file: res }, 'บันทึกรูปศิลปินแล้ว');
    } catch (err) {
      state('');
      toast(err.message, 'error');
      if ($('ap-photo-btn')) $('ap-photo-btn').disabled = false;
    }
  });
  if ($('ap-photo-del')) {
    $('ap-photo-del').addEventListener('click', async () => {
      if (!confirm('ลบรูปศิลปินนี้?')) return;
      try { await saveArtist({ avatar_file: null }, 'ลบรูปแล้ว'); } catch (err) { toast(err.message, 'error'); }
    });
  }
  $('ap-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (k) => $(`ap-${k}`).value.trim();
    if (!val('name_th')) { toast('กรุณาใส่ชื่อศิลปิน', 'error'); return; }
    const body = {};
    for (const k of ['name_th', 'name_en', 'name_zh', 'academic_title_th', 'academic_title_en', 'nationality', 'email', 'phone', 'affiliation', 'bio_th', 'bio_en', 'bio_zh']) body[k] = val(k);
    try { await saveArtist(body, 'บันทึกข้อมูลศิลปินแล้ว'); } catch (err) { toast(err.message, 'error'); }
  });

  if ($('ap-w-category')) $('ap-w-category').addEventListener('change', syncSub);
  $('ap-w-subcategory').addEventListener('change', () => {
    $('ap-w-video-f').hidden = !needsVideo($('ap-w-category') ? $('ap-w-category').value : '', $('ap-w-subcategory').value);
  });
  const drop = $('ap-work-drop');
  const choose = async () => {
    if (pending.work && pending.work.busy) return;
    const file = await pickFile();
    if (!file) return;
    const preview = URL.createObjectURL(file);
    pending.work = { busy: true, file: null };
    drop.classList.add('has-image');
    drop.innerHTML = `<img src="${preview}" alt=""><span class="drop-text" id="ap-work-state">กำลังเตรียม…</span>`;
    try {
      pending.work = { busy: false, file: await upload('work', file, (t) => { const s = $('ap-work-state'); if (s) s.textContent = t; }) };
      $('ap-work-state').textContent = 'อัปโหลดแล้ว';
    } catch (err) {
      pending.work = null;
      drop.classList.remove('has-image');
      drop.textContent = 'อัปโหลดไม่สำเร็จ แตะเพื่อเลือกใหม่';
      toast(err.message, 'error');
    }
  };
  drop.addEventListener('click', choose);
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });

  $('ap-add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (k) => ($(`ap-w-${k}`) ? $(`ap-w-${k}`).value.trim() : '');
    const err = (t) => { $('ap-add-err').textContent = t; };
    const cats = ctx.ex.categories || [];
    const c = cats.find((x) => x.name === val('category'));
    const techs = ctx.ex.techniques || [];
    if (pending.work && pending.work.busy) return err('รอให้อัปโหลดรูปเสร็จก่อน');
    if (!pending.work || !pending.work.file) return err('กรุณาอัปโหลดภาพผลงาน');
    if (cats.length && !c) return err('กรุณาเลือกกลุ่มงาน');
    if (c && c.subs.length && !val('subcategory')) return err('กรุณาเลือกประเภท');
    if (!val('title_th')) return err('กรุณาใส่ชื่อผลงาน');
    if (!val('title_en')) return err('กรุณาใส่ชื่อผลงานภาษาอังกฤษ');
    if (techs.length && !val('technique_group')) return err('กรุณาเลือกเทคนิค');
    if (!val('technique_th')) return err(techs.length ? 'กรุณาใส่รายละเอียดเทคนิค' : 'กรุณาใส่เทคนิค');
    if (!val('technique_en')) return err(techs.length ? 'กรุณาใส่รายละเอียดเทคนิคภาษาอังกฤษ' : 'กรุณาใส่เทคนิคภาษาอังกฤษ');
    if (!val('concept_th')) return err('กรุณาใส่แนวคิด');
    if (!val('concept_en')) return err('กรุณาใส่แนวคิดภาษาอังกฤษ');
    if (needsVideo(val('category'), val('subcategory')) && !/^https:\/\/\S+$/.test(val('video_url'))) return err('กรุณาใส่ลิงก์วิดีโอ (https://…)');
    err('');
    const body = { file: pending.work.file };
    for (const k of ['category', 'subcategory', 'technique_group', 'title_th', 'title_en', 'title_zh', 'technique_th', 'technique_en',
      'technique_zh', 'dimensions', 'year_created', 'video_url', 'concept_th', 'concept_en', 'concept_zh']) body[k] = val(k);
    $('ap-add-go').disabled = true;
    try {
      const r = await api(`${ctx.M}/roster/${cur.artist.id}/works`, { method: 'POST', body });
      cur.changed = true;
      toast(r.stage === 'invited' ? 'เพิ่มผลงานแล้ว (ขึ้นหน้าเว็บเมื่อเปิดจัดแสดง)' : 'เพิ่มผลงานแล้ว รอคัดกรอง', 'ok');
      await openArtistPanel(cur.artist.id);
    } catch (ex) {
      err(ex.message);
      $('ap-add-go').disabled = false;
    }
  });
}
