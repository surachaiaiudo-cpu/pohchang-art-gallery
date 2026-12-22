// New-exhibition wizard (owner, 2026-12-22): choose the kind first, answer a few questions, then the system creates
// the exhibition as a draft with those settings and a checklist made for it (see setup-checklist.js).
import { api, esc, toast, fromLocalInput } from './core.js';
import { PRESETS } from './presets.js';
import { SETUP_TYPES, SPACE_KINDS, categoriesText, INVITED_LINE, FACULTY_LINE } from './setup-checklist.js';

const TYPES = [
  ['open_call', 'นิทรรศการเปิดรับผลงาน', 'ศิลปินส่งผลงานผ่านฟอร์มบนเว็บ ภัณฑารักษ์คัดกรอง (และผู้ทรงคุณวุฒิให้ badge ถ้าต้องการ)'],
  ['showcase', 'นิทรรศการเชิญ / จัดแสดงอย่างเดียว', 'ไม่เปิดรับ ผู้ดูแลนำผลงานขึ้นเอง'],
  ['space', 'ขอใช้พื้นที่หอศิลป์ (ผู้จัดภายนอก / นักศึกษา)', 'มีผู้ขอใช้พื้นที่จัดแสดง หอศิลป์เปิดนิทรรศการให้ ศิลปินหรือนักศึกษาลงทะเบียนส่งผลงานเอง'],
  ['workshop', 'เวิร์กช็อป / กิจกรรม', 'คัดเลือกศิลปินก่อน มีรายชื่อศิลปิน ผู้ประสานงาน ลงนามตอบรับ แล้วจัดแสดงภายหลัง'],
  ['import', 'ย้ายงานจากระบบเดิม', 'ดึงผลงานที่จัดแสดงอยู่จากเว็บเดิมเข้ามาเป็นฉบับร่าง']
];

const yes = (id, label, hint, checked = false) => `<label class="check wz-yes"><input type="checkbox" id="${id}"${checked ? ' checked' : ''}> <span><b>${label}</b>${hint ? `<br><span class="hint">${hint}</span>` : ''}</span></label>`;
const dt = (id, label, type = 'datetime-local') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}"></div>`;

function questions(type) {
  const panel = `${yes('wz-panel', 'ใช้ผู้ทรงคุณวุฒิพิจารณา', type === 'workshop' ? 'ช่องทาง 2 และ 4 คัดเลือกด้วยผู้ทรงฯ ต่อคน' : 'ผลงานที่ผ่านเกณฑ์ได้ badge')}
    <div class="grid-2 wz-sub" id="wz-panel-sub" hidden>
      <div class="field"><label for="wz-panel-size">จำนวนผู้ทรงคุณวุฒิ</label><input id="wz-panel-size" type="number" min="1" max="15" value="5"></div>
      <div class="field"><label for="wz-threshold">ผ่านเมื่อเห็นชอบกี่เสียง</label><input id="wz-threshold" type="number" min="1" max="15" value="3"></div>
    </div>`;
  const groups = `${yes('wz-invited', 'มีกลุ่มศิลปินรับเชิญ (*)', 'ผู้ดูแลส่งผลงานแทน ไม่ผ่านผู้ทรงฯ ซ่อนไว้จนกว่าจะเปิด "จัดแสดง"')}
    ${yes('wz-faculty', 'มีกลุ่มอาจารย์วิทยาลัยเพาะช่าง (**)', 'มีลิงก์ส่งผลงานของกลุ่มเอง คนละ 1 ชิ้น ผ่านอัตโนมัติ')}`;
  const show = `<div class="grid-2">${dt('wz-starts', 'วันเริ่มจัดแสดง (ถ้ารู้แล้ว)', 'date')}${dt('wz-ends', 'วันสิ้นสุด', 'date')}</div>`;
  if (type === 'open_call') {
    return `<h3>การรับผลงาน</h3>
      <div class="grid-3">${dt('wz-opens', 'เปิดรับ')}${dt('wz-closes', 'ปิดรับ')}
        <div class="field"><label for="wz-max">ผลงานสูงสุดต่อคน</label><input id="wz-max" type="number" min="1" max="20" value="3"></div></div>
      ${panel}${groups}<h3>การจัดแสดง</h3>${show}`;
  }
  if (type === 'space') {
    const txt = (id, label, typeAttr = 'text') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${typeAttr}" maxlength="200"></div>`;
    return `<h3>ผู้ขอใช้พื้นที่ <span class="hint">(เห็นเฉพาะผู้ดูแล ไม่แสดงบนเว็บ)</span></h3>
      <div class="grid-2">${txt('wz-r-name', 'ชื่อผู้ขอ')}${txt('wz-r-org', 'หน่วยงาน / สถาบัน')}${txt('wz-r-email', 'อีเมล', 'email')}${txt('wz-r-phone', 'โทรศัพท์', 'tel')}
        <div class="field"><label for="wz-r-kind">ประเภทงาน</label><select id="wz-r-kind">${Object.entries(SPACE_KINDS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></div></div>
      <div class="field"><label for="wz-concept">แนวคิดของงาน</label><textarea id="wz-concept" rows="4"></textarea><span class="hint">ใช้เป็นบทภัณฑารักษ์ของนิทรรศการ (แสดงบนเว็บ) แก้ได้ภายหลัง</span></div>
      <h3>ช่วงเวลาใช้พื้นที่</h3>${show}
      <h3>การลงทะเบียนส่งผลงาน (ศิลปิน / นักศึกษากรอกเอง)</h3>
      <div class="grid-3">${dt('wz-opens', 'เปิดรับ')}${dt('wz-closes', 'ปิดรับ')}
        <div class="field"><label for="wz-max">ผลงานสูงสุดต่อคน</label><input id="wz-max" type="number" min="1" max="20" value="3"></div></div>
      ${panel}`;
  }
  if (type === 'showcase') {
    return `<h3>การจัดแสดง</h3>${show}
      <p class="hint">ผู้ดูแลนำผลงานขึ้นได้จากฟอร์มส่งผลงานในโหมดผู้ดูแล (เข้าสู่ระบบแล้วเปิดหน้าส่งผลงาน) แม้ไม่เปิดรับ</p>`;
  }
  return `<h3>เวิร์กช็อป</h3>
    <div class="grid-2">${dt('wz-ws-from', 'วันเริ่มเวิร์กช็อป', 'date')}${dt('wz-ws-to', 'วันสิ้นสุดเวิร์กช็อป', 'date')}</div>
    ${yes('wz-sample', 'รับผลงานตัวอย่างผ่านฟอร์มเพื่อคัดเลือก', 'ผลงานที่ส่งเข้ามาเป็น "รอบคัดเลือก" ไม่เผยแพร่ เห็นเฉพาะผู้ดูแลและผู้ทรงฯ', true)}
    <div class="grid-2 wz-sub" id="wz-sample-sub">${dt('wz-opens', 'เปิดรับผลงานตัวอย่าง')}${dt('wz-closes', 'ปิดรับ')}</div>
    ${panel}
    ${yes('wz-coord', 'ใช้ผู้ประสานงาน', 'แต่ละศิลปินมีผู้ประสานงานคอยแจ้งและติดตามการลงนาม', true)}
    ${yes('wz-accept', 'ใช้หน้าลงนามตอบรับ', 'ศิลปินที่ผ่านลงนามตอบรับบนเว็บ แล้วจึงได้เลขที่', true)}
    <div class="wz-sub" id="wz-accept-sub">${dt('wz-accept-on', 'ลงนามได้ถึงวันที่', 'date')}</div>
    ${groups}`;
}

function basics() {
  return `<h3>ข้อมูลพื้นฐาน</h3>
    <div class="grid-2">
      <div class="field"><label for="wz-title">ชื่อ (ไทย) *</label><input id="wz-title" type="text" maxlength="200" required></div>
      <div class="field"><label for="wz-title-en">ชื่อภาษาอังกฤษ</label><input id="wz-title-en" type="text" maxlength="200" lang="en"></div>
      <div class="field"><label for="wz-slug">ส่วนท้ายลิงก์ (slug) *</label><input id="wz-slug" type="text" maxlength="60" placeholder="เช่น poh-chang-21" spellcheck="false"><span class="hint" id="wz-url">a-z 0-9 และขีดกลางเท่านั้น</span></div>
      <div class="field"><label for="wz-theme">ธีม</label><select id="wz-theme">${PRESETS.map((p) => `<option value="${p.key}">${esc(p.th)}</option>`).join('')}</select></div>
    </div>`;
}

export function openWizard({ openDrawer, closeDrawer, showImport }) {
  openDrawer('เปิดนิทรรศการใหม่', `
    <form id="wz" novalidate>
      <fieldset class="wz-types"><legend><b>1. เลือกประเภท</b></legend>
        ${TYPES.map(([k, t, h]) => `<label class="wz-type"><input type="radio" name="wz-type" value="${k}"> <span><b>${t}</b><br><span class="hint">${h}</span></span></label>`).join('')}
      </fieldset>
      <div id="wz-q" hidden></div>
      <div id="wz-b" hidden>${basics()}</div>
      <div id="wz-go" hidden>
        <p class="small muted">ระบบจะสร้างเป็น <b>ร่าง</b> (คนทั่วไปยังไม่เห็น) ตั้งค่าตามคำตอบ แล้วพาไปหน้าจัดการพร้อมเช็กลิสต์ แก้ทุกอย่างภายหลังได้ในตั้งค่านิทรรศการ</p>
        <button class="btn" type="submit">สร้างนิทรรศการ</button> <span class="error-text" id="wz-err"></span>
      </div>
    </form>`);
  const $ = (id) => document.getElementById(id);
  const form = $('wz');
  const toggle = (box, sub) => { if ($(box) && $(sub)) $(sub).hidden = !$(box).checked; };
  const sync = () => { toggle('wz-panel', 'wz-panel-sub'); toggle('wz-sample', 'wz-sample-sub'); toggle('wz-accept', 'wz-accept-sub'); };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'wz-type') {
      const type = e.target.value;
      if (type === 'import') { closeDrawer(); showImport(); return; }
      $('wz-q').innerHTML = `<h2 class="wz-step">2. ${esc(SETUP_TYPES[type])}</h2>${questions(type)}`;
      $('wz-q').hidden = false; $('wz-b').hidden = false; $('wz-go').hidden = false;
    }
    sync();
  });
  form.addEventListener('input', (e) => {
    if (e.target.id === 'wz-slug') $('wz-url').textContent = e.target.value ? `${location.origin}/e/${e.target.value.trim().toLowerCase()}` : 'a-z 0-9 และขีดกลางเท่านั้น';
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('wz-err').textContent = '';
    const type = (form.querySelector('[name="wz-type"]:checked') || {}).value;
    const on = (id) => !!($(id) && $(id).checked);
    const val = (id) => ($(id) ? $(id).value.trim() : '');
    if (!val('wz-title')) { $('wz-err').textContent = 'กรุณาใส่ชื่อนิทรรศการ'; $('wz-title').focus(); return; }
    if (!val('wz-slug')) { $('wz-err').textContent = 'กรุณาใส่ส่วนท้ายลิงก์ (slug)'; $('wz-slug').focus(); return; }
    const takesWork = type === 'open_call' || type === 'space' || (type === 'workshop' && on('wz-sample'));
    if (type === 'space' && !val('wz-r-name') && !val('wz-r-org')) { $('wz-err').textContent = 'กรุณาใส่ชื่อผู้ขอใช้พื้นที่หรือหน่วยงาน'; $('wz-r-name').focus(); return; }
    const requester = type === 'space'
      ? { name: val('wz-r-name'), org: val('wz-r-org'), email: val('wz-r-email'), phone: val('wz-r-phone'), kind: $('wz-r-kind').value }
      : undefined;
    const answers = {
      panel: on('wz-panel'), invited: on('wz-invited'), faculty: on('wz-faculty'),
      sampleWorks: type === 'workshop' && on('wz-sample'), coordinators: type === 'workshop' && on('wz-coord'),
      acceptance: type === 'workshop' && on('wz-accept')
    };
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    let slug = '';
    try {
      const d = await api('/api/admin/exhibitions', { method: 'POST', body: { title_th: val('wz-title'), title_en: val('wz-title-en'), slug: val('wz-slug').toLowerCase(), theme_preset: $('wz-theme').value } });
      slug = d.exhibition.slug;
      const M = `/api/manage/${encodeURIComponent(slug)}`;
      // Kind and checklist first, so the checklist is there even if a later setting is refused.
      await api(M, { method: 'PUT', body: { kind: type === 'workshop' ? 'workshop' : 'exhibition', setup: { type, answers, done: {}, requester } } });
      const body = { uses_panel: answers.panel };
      if (val('wz-concept')) body.statement_th = val('wz-concept');
      if (val('wz-starts')) body.starts_on = val('wz-starts');
      if (val('wz-ends')) body.ends_on = val('wz-ends');
      if (val('wz-ws-from')) body.workshop_starts_on = val('wz-ws-from');
      if (val('wz-ws-to')) body.workshop_ends_on = val('wz-ws-to');
      if (takesWork) {
        body.accepting = true; // the form opens once the status is "เปิด" and the dates are set
        if (val('wz-opens')) body.submission_opens_at = fromLocalInput(val('wz-opens'));
        if (val('wz-closes')) body.submission_closes_at = fromLocalInput(val('wz-closes'));
        if (val('wz-max')) body.max_works_per_artist = Number(val('wz-max'));
        if (type === 'workshop') body.submit_stage = 'selection';
      }
      if (answers.panel) { body.review_panel_size = Number(val('wz-panel-size') || 5); body.review_threshold = Number(val('wz-threshold') || 3); }
      if (answers.acceptance && val('wz-accept-on')) body.accept_closes_on = val('wz-accept-on');
      if (answers.invited || answers.faculty) {
        const cur = await api(M);
        const extra = [answers.invited ? INVITED_LINE : '', answers.faculty ? FACULTY_LINE : ''].filter(Boolean);
        body.categories = [...extra, categoriesText(cur.exhibition.categories)].filter(Boolean).join('\n');
      }
      await api(M, { method: 'PUT', body });
      toast('สร้างนิทรรศการแล้ว', 'ok');
      location.href = `/manage/${encodeURIComponent(slug)}`;
    } catch (err) {
      btn.disabled = false;
      // Created but a setting was refused (e.g. dates the wrong way round): the draft exists; fix it in its settings.
      $('wz-err').innerHTML = slug
        ? `สร้างนิทรรศการแล้ว แต่ตั้งค่าบางอย่างไม่สำเร็จ: ${esc(err.message)} · <a href="/manage/${encodeURIComponent(slug)}#settings">ไปแก้ในตั้งค่านิทรรศการ</a>`
        : esc(err.message);
    }
  });
}
