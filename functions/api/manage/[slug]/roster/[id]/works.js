import { handle, json, readJson, notFound, bad, HttpError } from '../../../../../_lib/http.js';
import { actorOf } from '../../../../../_lib/auth.js';
import { requireManager, audit } from '../../../../../_lib/exhibitions.js';
import { verifyUploadedFile, deleteFile } from '../../../../../_lib/storage.js';
import * as v from '../../../../../_lib/validate.js';
import { parseCategories, checkCategory, isInvited, isFaculty, FACULTY_CHANNEL, needsVideo } from '../../../../../_lib/categories.js';
import { parseTechniques, checkTechnique } from '../../../../../_lib/techniques.js';

// POST /api/manage/:slug/roster/:id/works { file, title_th, ..., category, subcategory, technique_group, video_url }
// Admins and managers add a work for an artist from the artist panel on the roster page (owner, 2026-12-05).
// Same result as the submission form (owner's choice): an invited group -> shown, stage 'invited' (public once the
// exhibition is on view); any other group -> waits for screening, stage from the form setting (selection / exhibit).
// Every group of the list may be used, invited ones included; no per-artist limit (staff decide).
// Same required fields as the form (owner 2026-12-06: English beside Thai for title, technique and concept, staff too).
// A faculty group ("**", owner 2026-12-06): the artist passes at once and comes in by channel 5, as through the faculty link.
export const onRequestPost = handle(async (context) => {
  const { user, ex } = await requireManager(context);
  const { env } = context;
  const db = env.DB;
  const artistId = v.int(context.params.id, { field: 'id', min: 1 });
  const artist = await db.prepare('SELECT id, name_th FROM artists WHERE id = ? AND exhibition_id = ?').bind(artistId, ex.id).first();
  if (!artist) throw notFound('ไม่พบศิลปิน');
  const b = await readJson(context.request);
  const cats = parseCategories(ex.categories);
  const techs = parseTechniques(ex.techniques);
  const w = {
    ...checkCategory(cats, b.category, b.subcategory),
    technique_group: checkTechnique(techs, b.technique_group, { required: techs.length > 0 }),
    video_url: v.httpsUrl(b.video_url, { field: 'ลิงก์วิดีโอ' }),
    title_th: v.text(b.title_th, { field: 'ชื่อผลงาน', max: 300, required: true }),
    title_en: v.text(b.title_en, { field: 'ชื่อผลงานภาษาอังกฤษ', max: 300, required: true }),
    title_zh: v.text(b.title_zh, { field: 'ชื่อผลงานภาษาจีน', max: 300 }),
    technique_th: v.text(b.technique_th, { field: techs.length ? 'รายละเอียดเทคนิค' : 'เทคนิค', max: 300, required: true }),
    technique_en: v.text(b.technique_en, { field: techs.length ? 'รายละเอียดเทคนิคภาษาอังกฤษ' : 'เทคนิคภาษาอังกฤษ', max: 300, required: true }),
    technique_zh: v.text(b.technique_zh, { field: 'เทคนิคภาษาจีน', max: 300 }),
    dimensions: v.text(b.dimensions, { field: 'ขนาด', max: 120 }),
    year_created: v.text(b.year_created, { field: 'ปีที่สร้าง', max: 20 }),
    concept_th: v.longText(b.concept_th, { field: 'แนวคิด', max: 4000, required: true }),
    concept_en: v.longText(b.concept_en, { field: 'แนวคิดภาษาอังกฤษ', max: 4000, required: true }),
    concept_zh: v.longText(b.concept_zh, { field: 'แนวคิดภาษาจีน', max: 4000 })
  };
  if (needsVideo(w.category, w.subcategory) && !w.video_url) throw bad('กรุณาใส่ลิงก์วิดีโอ');
  if (!b.file || typeof b.file !== 'object' || !b.file.public_id) throw bad('กรุณาอัปโหลดภาพผลงาน');
  const used = await db.prepare('SELECT 1 FROM works WHERE exhibition_id = ? AND image_file_id = ? LIMIT 1').bind(ex.id, String(b.file.public_id)).first();
  if (used) throw bad('รูปนี้ถูกใช้กับผลงานอื่นแล้ว กรุณาอัปโหลดใหม่');
  const f = await verifyUploadedFile(ex, env, b.file, 'work');
  if (ex.storage_bytes + f.size > ex.storage_quota_bytes) {
    await deleteFile(ex, env, f.fileId);
    throw new HttpError(507, 'พื้นที่เก็บรูปของนิทรรศการนี้เต็มแล้ว');
  }
  const invited = isInvited(cats, w.category);
  const stage = invited ? 'invited' : (ex.submit_stage === 'selection' ? 'selection' : 'exhibit');
  const status = invited ? 'shown' : 'submitted';
  const order = await db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM works WHERE exhibition_id = ?').bind(ex.id).first();
  const [ins] = await db.batch([
    db.prepare(
      `INSERT INTO works (exhibition_id, artist_id, title_th, title_en, title_zh, technique_th, technique_en, technique_zh,
                          dimensions, year_created, concept_th, concept_en, concept_zh,
                          category, subcategory, technique_group, video_url,
                          image_url, image_file_id, image_width, image_height, image_bytes, display_order, stage, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
    ).bind(ex.id, artistId, w.title_th, w.title_en, w.title_zh, w.technique_th, w.technique_en, w.technique_zh,
      w.dimensions, w.year_created, w.concept_th, w.concept_en, w.concept_zh,
      w.category, w.subcategory, w.technique_group, w.video_url,
      f.url, f.fileId, f.width, f.height, f.size, order.m + 10, stage, status),
    db.prepare('UPDATE exhibitions SET storage_bytes = storage_bytes + ? WHERE id = ?').bind(f.size, ex.id),
    ...(isFaculty(cats, w.category) ? [db.prepare(
      `UPDATE artists SET roster = 'selected', channel = CASE WHEN channel = 0 THEN ? ELSE channel END,
              category = CASE WHEN category = '' THEN ? ELSE category END, updated_at = datetime('now')
        WHERE id = ? AND exhibition_id = ?`
    ).bind(FACULTY_CHANNEL, w.category, artistId, ex.id)] : [])
  ]);
  const workId = ins.results && ins.results[0] ? ins.results[0].id : null;
  await audit(db, ex.id, actorOf(user), 'work.add', { artistId, workId, category: w.category, stage, status });
  return json({ ok: true, id: workId, stage, status }, { status: 201 });
});
