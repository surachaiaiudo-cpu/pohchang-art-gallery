// New-exhibition wizard and its checklist (owner, 2026-12-22). Shared by the browser (admin wizard, manage page)
// and the server (validating what is saved). No DOM here.
//
// exhibitions.setup (JSON): { v: 1, type, answers: {…}, done: { key: true } } — '' for exhibitions opened before the
// wizard, which get no checklist (owner's choice). Items the system can see are ticked by themselves; the others
// (a test submission, checking the page, printing captions) are ticked by hand and kept in `done`.

export const SETUP_TYPES = {
  open_call: 'นิทรรศการเปิดรับผลงาน',
  showcase: 'นิทรรศการเชิญ / จัดแสดงอย่างเดียว',
  space: 'ขอใช้พื้นที่หอศิลป์ (ผู้จัดภายนอก / นักศึกษา)',
  workshop: 'เวิร์กช็อป / กิจกรรม'
};
const ANSWER_KEYS = ['panel', 'invited', 'faculty', 'sampleWorks', 'coordinators', 'acceptance'];
export const MANUAL_KEYS = ['test_submit', 'check_page', 'captions', 'send_link'];
// Space use (owner 2026-12-22): someone asks to show in the gallery; the admin opens the exhibition, and the artists or
// students register and send their works themselves. Who asked is kept here (back office only, never public).
export const SPACE_KINDS = { solo: 'นิทรรศการเดี่ยว', group: 'นิทรรศการกลุ่ม', student: 'ผลงานนักศึกษา', other: 'อื่น ๆ' };
const REQUESTER_KEYS = ['name', 'org', 'email', 'phone'];

export function parseSetup(text) {
  if (!text) return null;
  try {
    const s = JSON.parse(text);
    return s && typeof s === 'object' && SETUP_TYPES[s.type] ? s : null;
  } catch { return null; }
}

// Server side: keep only what the wizard and the checklist use. `bad` makes a 400 error.
export function cleanSetup(input, bad) {
  if (input === null || input === '') return '';
  if (!input || typeof input !== 'object' || !SETUP_TYPES[input.type]) throw bad('ข้อมูลเช็กลิสต์ไม่ถูกต้อง');
  const answers = {};
  for (const k of ANSWER_KEYS) answers[k] = !!(input.answers && input.answers[k]);
  const done = {};
  for (const k of MANUAL_KEYS) if (input.done && input.done[k]) done[k] = true;
  const out = { v: 1, type: input.type, answers, done };
  if (input.type === 'space') {
    const r = input.requester && typeof input.requester === 'object' ? input.requester : {};
    out.requester = {};
    for (const k of REQUESTER_KEYS) out.requester[k] = String(r[k] || '').trim().slice(0, 200);
    out.requester.kind = SPACE_KINDS[r.kind] ? r.kind : 'other';
    if (!out.requester.name && !out.requester.org) throw bad('กรุณาใส่ชื่อผู้ขอใช้พื้นที่หรือหน่วยงาน');
  }
  return JSON.stringify(out);
}

// Category list text in the settings format (same as manage.js), so the wizard can add the special groups.
const labelled = ({ name, en, zh }) => (zh ? `${name} | ${en || ''} | ${zh}` : en ? `${name} | ${en}` : name);
export function categoriesText(list) {
  return (list || []).map((c) => {
    const head = (c.faculty ? '** ' : c.invited ? '* ' : '') + labelled(c);
    if (!c.subs || !c.subs.length) return head;
    return `${head}: ${c.subs.map((s) => labelled({ name: s, ...((c.subLabels || {})[s] || {}) })).join(', ')}`;
  }).join('\n');
}
export const INVITED_LINE = '* ศิลปินรับเชิญ | Invited Artists | 特邀艺术家';
export const FACULTY_LINE = '** อาจารย์วิทยาลัยเพาะช่าง | Poh-Chang Artists';

const todayBangkok = (now) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);

// The checklist for one exhibition. data: { counts, reviewers, roster: { artists, accept } | null, now }.
// Each item: { group, key, label, done, manual?, warn?, link } — link is a place in the back office.
export function checklist(ex, data = {}) {
  const setup = ex && ex.setup;
  if (!setup) return [];
  const a = setup.answers || {};
  const done = setup.done || {};
  const slug = encodeURIComponent(ex.slug);
  const M = `/manage/${slug}`;
  const counts = data.counts || {};
  const now = data.now || Date.now();
  const cats = ex.categories || [];
  const items = [];
  const add = (group, key, label, ok, link, extra = {}) => items.push({ group, key, label, done: !!ok, link, ...extra });
  const manual = (group, key, label, link) => add(group, key, label, done[key], link, { manual: true });

  const G1 = 'เตรียมงาน';
  add(G1, 'storage', 'ตั้งที่เก็บรูป (Cloudinary)', ex.has_storage, `${M}#settings:set-storage`);
  add(G1, 'title_en', 'ใส่ชื่อภาษาอังกฤษ', ex.title_en, `${M}#settings:set-info`);
  add(G1, 'statement', 'ใส่บทภัณฑารักษ์', ex.statement_th, `${M}#settings:set-info`);
  add(G1, 'cover', 'อัปโหลดภาพปก', ex.hero_url, `${M}#settings:set-cover`);
  if (setup.type !== 'showcase') add(G1, 'categories', 'ตรวจรายชื่อกลุ่มงาน', cats.some((c) => !c.invited), `${M}#settings:set-call`);
  if (a.invited) add(G1, 'invited', 'มีกลุ่มรับเชิญ (*) ในรายชื่อกลุ่มงาน', cats.some((c) => c.invited && !c.faculty), `${M}#settings:set-call`);
  if (a.faculty) add(G1, 'faculty', 'มีกลุ่มอาจารย์เพาะช่าง (**) ในรายชื่อกลุ่มงาน', cats.some((c) => c.faculty), `${M}#settings:set-call`);

  if (setup.type === 'space') {
    const GR = 'ผู้ขอใช้พื้นที่';
    manual(GR, 'send_link', 'ส่งลิงก์ส่งผลงานให้ผู้ขอใช้พื้นที่ (ให้ศิลปิน / นักศึกษาลงทะเบียนเอง)', `/e/${slug}/submit`);
  }

  const callOpen = !!(ex.submission && ex.submission.open);
  const closed = ex.submission_closes_at && Date.parse(ex.submission_closes_at) < now;
  if (setup.type === 'open_call' || setup.type === 'space' || (setup.type === 'workshop' && a.sampleWorks)) {
    const G2 = setup.type === 'workshop' ? 'รับผลงานตัวอย่าง (รอบคัดเลือก)' : 'รับผลงาน';
    add(G2, 'call_dates', 'ใส่วันเปิดและปิดรับผลงาน', ex.submission_opens_at && ex.submission_closes_at, `${M}#settings:set-call`);
    if (setup.type === 'workshop') add(G2, 'stage', 'ผลงานที่ส่งเข้ามาเป็น "รอบคัดเลือก" (ไม่เผยแพร่)', ex.submit_stage === 'selection', `${M}/roster#stage-card`);
    add(G2, 'accepting', 'เปิดสวิตช์ "เปิดรับผลงาน" และสถานะ "เปิด"', callOpen || closed, `${M}#settings:set-info`,
      ex.accepting && !callOpen && !closed ? { warn: `เปิดสวิตช์ไว้แต่ยังรับไม่ได้: ${(ex.submission && ex.submission.reason) || ''}` } : {});
    manual(G2, 'test_submit', 'ทดลองส่งผลงาน 1 ชิ้น แล้วลบทิ้ง', `/e/${slug}/submit`);
    if (a.panel) add(G2, 'panel', `เพิ่มผู้ทรงคุณวุฒิครบ ${ex.review_panel_size || 0} ท่าน`, (data.reviewers || 0) >= (ex.review_panel_size || 1), `${M}#panel`);
    add(G2, 'screened', 'คัดกรองผลงานครบ (ไม่มีค้าง "รอคัดกรอง")', closed && !counts.submitted && (counts.shown || counts.rejected), `${M}#works`);
  }

  if (setup.type === 'workshop') {
    const G3 = 'คัดเลือกและเชิญศิลปิน';
    const roster = data.roster;
    const artists = roster ? roster.artists.filter((x) => !x.withdrawn) : [];
    const passed = artists.filter((x) => x.roster === 'selected');
    const R = `${M}/roster`;
    add(G3, 'ws_dates', 'ใส่วันเวิร์กช็อป', ex.workshop_starts_on && ex.workshop_ends_on, `${M}#settings:set-info`);
    add(G3, 'roster', 'มีรายชื่อศิลปิน', artists.length, R);
    add(G3, 'considered', 'พิจารณาครบทุกคน (ผ่าน / ไม่ผ่าน)', artists.length && artists.every((x) => x.roster), R);
    if (a.coordinators) {
      add(G3, 'coordinators', 'ศิลปินที่ผ่านมีผู้ประสานงานครบ', passed.length && passed.every((x) => x.coordinator_id), R);
      add(G3, 'notified', 'แจ้งศิลปินที่ผ่านครบ', passed.length && passed.every((x) => x.notified_at || x.accepted_at), `/coord/${slug}`);
    }
    if (a.acceptance) {
      const closes = roster && roster.accept ? roster.accept.closes_on : ex.accept_closes_on;
      const unsigned = passed.filter((x) => !x.accepted_at).length;
      const over = closes && closes < todayBangkok(now);
      add(G3, 'accept_date', 'ตั้งวันปิดลงนามตอบรับ', closes, `${R}#accept-card`,
        over && unsigned ? { warn: `วันปิดลงนามผ่านแล้ว แต่ยังไม่ได้ลงนาม ${unsigned} ท่าน` } : {});
      add(G3, 'signed', 'ศิลปินที่ผ่านลงนามตอบรับครบ', passed.length && !unsigned, `${R}#accept-card`);
      add(G3, 'numbers', 'รันเลขที่ศิลปิน (หลังปิดลงนาม)', passed.some((x) => x.accepted_at) && passed.filter((x) => x.accepted_at).every((x) => x.artist_no), `${R}#sec-table`);
    }
  }

  const G4 = 'เปิดให้ชม';
  if (setup.type === 'showcase') add(G4, 'works', 'มีผลงานจัดแสดง', counts.shown, `${M}#works`);
  add(G4, 'status', 'สถานะ "เปิด"', ex.status === 'open', `${M}#settings:set-info`);
  add(G4, 'on_view', 'เปิดสวิตช์ "จัดแสดง"', ex.on_view, `${M}#settings:set-info`);
  manual(G4, 'check_page', 'ตรวจหน้าเว็บนิทรรศการแล้ว', `/e/${slug}`);
  manual(G4, 'captions', 'พิมพ์ป้ายผลงาน (caption) แล้ว', `${M}/captions`);
  return items;
}
