// Exhibition lookup and access control. Every exhibition-scoped endpoint goes through
// loadExhibition / requireManager so exhibition_id is always resolved in one place.
import { forbidden, notFound } from './http.js';
import { requireUser, currentUser } from './auth.js';
import { parseCategories, facultyCategories } from './categories.js';
import { parseTechniques } from './techniques.js';

export async function findBySlug(db, slug) {
  if (typeof slug !== 'string' || slug.length > 60) return null;
  let ex = await db.prepare('SELECT * FROM exhibitions WHERE slug = ?').bind(slug).first();
  if (!ex) {
    const r = await db.prepare(
      'SELECT e.* FROM slug_redirects r JOIN exhibitions e ON e.id = r.exhibition_id WHERE r.old_slug = ?'
    ).bind(slug).first();
    if (r) ex = { ...r, _redirectedFrom: slug };
  }
  return ex;
}

// Exhibition status (owner's model, 2026-10-21). The stored values are kept from the first schema
// because its CHECK constraint cannot be changed in place; what each one means now:
//   draft    = ร่าง  being prepared (imports go here); not public
//   open     = เปิด  public; two switches decide where it appears (2026-10-25):
//                    on_view   = จัดแสดง → home page "on view" section
//                    accepting = เปิดรับ → takes work inside its submission dates; listed under
//                                "open call" only while the call is actually open
//   archived = ปิด   finished, listed under past exhibitions; never accepts work
//   closed   = ซ่อน  hidden from the public (was shown before); never accepts work
export const PUBLIC_STATUSES = ['open', 'archived'];
export const isPublic = (ex) => PUBLIC_STATUSES.includes(ex.status);

// Public view: drafts and hidden exhibitions are not found.
export async function loadPublicExhibition(db, slug) {
  const ex = await findBySlug(db, slug);
  if (!ex || !isPublic(ex)) throw notFound('ไม่พบนิทรรศการ');
  return ex;
}

// 'admin' | 'manager' (ผู้ดูแลนิทรรศการ) | 'coordinator' (ผู้ประสานงาน, owner 2026-11-19) | null
export async function memberRole(db, user, exhibitionId) {
  if (user.role === 'admin') return 'admin';
  const m = await db.prepare('SELECT member_role FROM exhibition_members WHERE exhibition_id = ? AND user_id = ?')
    .bind(exhibitionId, user.id).first();
  return m ? (m.member_role === 'coordinator' ? 'coordinator' : 'manager') : null;
}

// Coordinators are members too, but they only get /coord/<slug>, never the manage pages.
export async function canManage(db, user, exhibitionId) {
  const r = await memberRole(db, user, exhibitionId);
  return r === 'admin' || r === 'manager';
}

// For /api/manage/:slug/* — returns { user, ex } or throws 401/403/404.
export async function requireManager(context) {
  const user = await requireUser(context);
  const ex = await findBySlug(context.env.DB, context.params.slug);
  if (!ex) throw notFound('ไม่พบนิทรรศการ');
  if (!(await canManage(context.env.DB, user, ex.id))) throw forbidden('คุณไม่ได้เป็นผู้ดูแลนิทรรศการนี้');
  return { user, ex };
}

// For /api/coord/:slug/* — admins, managers and coordinators of the exhibition -> { user, ex, role }.
export async function requireCoordinator(context) {
  const user = await requireUser(context);
  const ex = await findBySlug(context.env.DB, context.params.slug);
  if (!ex) throw notFound('ไม่พบนิทรรศการ');
  const role = await memberRole(context.env.DB, user, ex.id);
  if (!role) throw forbidden('คุณไม่ได้เป็นผู้ประสานงานหรือผู้ดูแลนิทรรศการนี้');
  return { user, ex, role };
}

export function hasStorage(ex) {
  return !!(ex.cloudinary_cloud_name && (ex.cloudinary_upload_preset || ex.cloudinary_api_secret_enc));
}

// phase: 'none' (no call for work), 'upcoming', 'open' or 'ended' - what the public pages show.
export function submissionWindow(ex, at = Date.now()) {
  if (ex.status !== 'open') return { open: false, phase: 'none', reason: 'นิทรรศการนี้ไม่ได้เปิดรับผลงาน' };
  if (!ex.accepting) return { open: false, phase: 'none', reason: 'ปิดสวิตช์เปิดรับผลงาน' };
  if (!ex.submission_closes_at) return { open: false, phase: 'none', reason: 'ยังไม่ได้กำหนดวันปิดรับผลงาน' };
  if (at > Date.parse(ex.submission_closes_at)) return { open: false, phase: 'ended', reason: 'ปิดรับผลงานแล้ว' };
  if (ex.submission_opens_at && at < Date.parse(ex.submission_opens_at)) {
    return { open: false, phase: 'upcoming', reason: 'ยังไม่ถึงวันเปิดรับผลงาน' };
  }
  if (!hasStorage(ex)) return { open: false, phase: 'none', reason: 'นิทรรศการยังไม่ได้ตั้งค่าที่เก็บรูป' };
  return { open: true, phase: 'open', reason: '' };
}

// Who may use the submission form right now (owner, 2026-12-05): everyone while the call is open; a signed-in admin or
// manager of the exhibition always (even when closed), so they can send works for invited artists. -> { open, staff, user, reason }
// The faculty link (owner, 2026-12-06: group = 'faculty', e.g. อาจารย์วิทยาลัยเพาะช่าง) is always open, without sign-in,
// when the exhibition has a faculty group ("**" line); through it only the faculty groups may be chosen.
// -> { open, staff, faculty, user, reason }
export async function submitAccess(db, request, ex, { group = '' } = {}) {
  const win = submissionWindow(ex);
  const user = await currentUser(db, request);
  const staff = !!(user && !user.mustChangePassword && await canManage(db, user, ex.id));
  const faculty = group === 'faculty' && facultyCategories(parseCategories(ex.categories)).length > 0;
  if (faculty) {
    if (hasStorage(ex)) return { open: true, staff, faculty, user: staff ? user : null, reason: '' };
    return { open: false, staff, faculty, user: null, reason: 'นิทรรศการยังไม่ได้ตั้งค่าที่เก็บรูป' };
  }
  if (win.open) return { open: true, staff, faculty, user: staff ? user : null, reason: '' };
  if (staff && hasStorage(ex)) return { open: true, staff, faculty, user, reason: '' };
  return { open: false, staff, faculty, user: null, reason: staff ? 'นิทรรศการยังไม่ได้ตั้งค่าที่เก็บรูป' : win.reason };
}
// The group a submission request names (body or query): only 'faculty' means anything.
export const groupOf = (x) => (String(x || '') === 'faculty' ? 'faculty' : '');

// Kind of event (owner, 2026-11-20): an exhibition to view, or a workshop (artists selected and invited, then their
// works exhibited). A workshop that is open but not yet on view goes in the home page section "เวิร์กช็อป / กิจกรรม".
export const KINDS = ['exhibition', 'workshop'];

// Where a workshop stands, for the label on its home page card. Worked out from settings that already exist:
//   call      the open call (application) is open now
//   during    today is within the workshop days
//   after     the workshop days are over, works not on view yet
//   signing   the acceptance page is open (the link itself is never public: coordinators send it, owner 2026-11-20)
//   selecting anything before that
// Days are Bangkok days (UTC+7).
export function workshopPhase(ex, at = Date.now()) {
  if (submissionWindow(ex, at).open) return 'call';
  const day = new Date(at + 7 * 3600000).toISOString().slice(0, 10);
  const from = ex.workshop_starts_on || '', to = ex.workshop_ends_on || from;
  if (from && day >= from && day <= to) return 'during';
  if (to && day > to) return 'after';
  if (ex.accept_open && (!ex.accept_closes_on || day <= ex.accept_closes_on)) return 'signing';
  return 'selecting';
}

export function parseOverrides(ex) {
  try {
    const o = JSON.parse(ex.theme_overrides || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}

// Fields safe to show anyone.
export function publicExhibition(ex) {
  return {
    slug: ex.slug,
    title_th: ex.title_th,
    title_en: ex.title_en,
    title_zh: ex.title_zh || '',
    subtitle_th: ex.subtitle_th,
    subtitle_en: ex.subtitle_en,
    subtitle_zh: ex.subtitle_zh || '',
    statement_th: ex.statement_th,
    statement_en: ex.statement_en,
    statement_zh: ex.statement_zh || '',
    venue: ex.venue,
    status: ex.status,
    on_view: !!ex.on_view,
    accepting: !!ex.accepting,
    starts_on: ex.starts_on,
    ends_on: ex.ends_on,
    submission_opens_at: ex.submission_opens_at,
    submission_closes_at: ex.submission_closes_at,
    max_works_per_artist: ex.max_works_per_artist,
    theme_preset: ex.theme_preset,
    // Home page card style: '' follows the theme (cardStyle() in public/js/presets.js).
    card_style: ex.card_style || '',
    layout: ex.layout,
    theme_overrides: parseOverrides(ex),
    hero_url: ex.hero_url,
    badge_label_th: ex.badge_label_th,
    badge_label_en: ex.badge_label_en,
    badge_label_zh: ex.badge_label_zh || '',
    review_threshold: ex.review_threshold,
    review_panel_size: ex.review_panel_size,
    categories: parseCategories(ex.categories),
    techniques: parseTechniques(ex.techniques),
    submission: submissionWindow(ex),
    kind: KINDS.includes(ex.kind) ? ex.kind : 'exhibition',
    workshop_starts_on: ex.workshop_starts_on || '',
    workshop_ends_on: ex.workshop_ends_on || '',
    workshop_phase: ex.kind === 'workshop' ? workshopPhase(ex) : ''
  };
}

export async function audit(db, exhibitionId, actor, action, detail = '') {
  await db.prepare('INSERT INTO audit_log (exhibition_id, actor, action, detail) VALUES (?, ?, ?, ?)')
    .bind(exhibitionId, actor, action, typeof detail === 'string' ? detail : JSON.stringify(detail)).run();
}
