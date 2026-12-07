import { handle, json, readJson, clientIp, bad, HttpError } from '../../../_lib/http.js';
import { loadPublicExhibition, submitAccess, groupOf, audit } from '../../../_lib/exhibitions.js';
import { verifyUploadedFile, deleteFile } from '../../../_lib/storage.js';
import { checkTicket } from '../../../_lib/ticket.js';
import { enforce } from '../../../_lib/ratelimit.js';
import * as v from '../../../_lib/validate.js';
import { parseCategories, publicCategories, facultyCategories, isInvited, isFaculty, FACULTY_CHANNEL, FACULTY_MAX_WORKS, checkCategory, needsVideo } from '../../../_lib/categories.js';
import { parseTechniques, checkTechnique } from '../../../_lib/techniques.js';
import { matchArtist } from '../../../_lib/artist-match.js';
import { actorOf } from '../../../_lib/auth.js';

// POST /api/x/:slug/submit { ticket, consent, artist: {...}, works: [{..., file}], artist: {..., avatar_file?} }
// file = the JSON Cloudinary returned for that upload (public_id, version, signature, format, bytes, width, height)
export const onRequestPost = handle(async ({ request, env, params }) => {
  const db = env.DB;
  const ex = await loadPublicExhibition(db, params.slug);
  const b = await readJson(request);
  const win = await submitAccess(db, request, ex, { group: groupOf(b.group) });
  if (!win.open) throw new HttpError(409, win.reason);
  await checkTicket(env, request, ex.slug, b.ticket);
  await enforce(db, `submit:${clientIp(request)}`, { limit: 60, windowSec: 3600 });
  if (b.consent !== true) throw bad('กรุณายืนยันการยินยอมให้เผยแพร่ผลงาน');

  const a = b.artist && typeof b.artist === 'object' ? b.artist : {};
  const artist = {
    name_th: v.text(a.name_th, { field: 'ชื่อ-นามสกุล', max: 200, required: true }),
    name_en: v.text(a.name_en, { field: 'ชื่อ-นามสกุลภาษาอังกฤษ', max: 200, required: true }), // English required (committee, 2026-12-06)
    name_zh: v.text(a.name_zh, { field: 'ชื่อภาษาจีน', max: 200 }),
    academic_title_th: v.text(a.academic_title_th, { field: 'ตำแหน่งทางวิชาการ', max: 200 }),
    email: v.email(a.email), // optional (owner, 2026-11-12)
    phone: v.text(a.phone, { field: 'โทรศัพท์', max: 40 }),
    nationality: v.country(a.nationality, { required: true }),
    affiliation: v.text(a.affiliation, { field: 'สังกัด', max: 300 }),
    bio_th: v.longText(a.bio_th, { field: 'ประวัติ', max: 6000 }),
    bio_en: v.longText(a.bio_en, { field: 'ประวัติภาษาอังกฤษ', max: 6000 }),
    bio_zh: v.longText(a.bio_zh, { field: 'ประวัติภาษาจีน', max: 6000 })
  };
  const list = Array.isArray(b.works) ? b.works : [];
  if (!list.length) throw bad('กรุณาเพิ่มผลงานอย่างน้อย 1 ชิ้น');
  if (list.length > ex.max_works_per_artist) throw bad(`ส่งได้ไม่เกิน ${ex.max_works_per_artist} ผลงาน`);
  // Invited groups (e.g. ผู้ทรงคุณวุฒิของโครงการ) are offered only to signed-in managers (owner, 2026-12-05).
  const allCats = parseCategories(ex.categories);
  // Through the faculty link (owner, 2026-12-06) only the faculty groups ("**", e.g. อาจารย์วิทยาลัยเพาะช่าง).
  const cats = win.faculty ? facultyCategories(allCats) : win.staff ? allCats : publicCategories(allCats);
  // With a technique list the artist picks a group and adds detail ("บนผ้าใบ"); Thai + English text required either way
  // (owner, 2026-12-07).
  const techs = parseTechniques(ex.techniques);
  const works = list.map((w, i) => ({
    ...checkCategory(cats, w.category, w.subcategory, ` (ผลงานชิ้นที่ ${i + 1})`),
    technique_group: checkTechnique(techs, w.technique_group, { label: ` (ผลงานชิ้นที่ ${i + 1})` }),
    video_url: v.httpsUrl(w.video_url, { field: `ลิงก์วิดีโอของผลงานชิ้นที่ ${i + 1}` }),
    title_th: v.text(w.title_th, { field: `ชื่อผลงานชิ้นที่ ${i + 1}`, max: 300, required: true }),
    title_en: v.text(w.title_en, { field: `ชื่อผลงานภาษาอังกฤษของผลงานชิ้นที่ ${i + 1}`, max: 300, required: true }),
    title_zh: v.text(w.title_zh, { field: 'ชื่อผลงานภาษาจีน', max: 300 }),
    technique_th: v.text(w.technique_th, { field: `${techs.length ? 'รายละเอียดเทคนิค' : 'เทคนิค'}ของผลงานชิ้นที่ ${i + 1}`, max: 300, required: true }),
    technique_en: v.text(w.technique_en, { field: `${techs.length ? 'รายละเอียดเทคนิค' : 'เทคนิค'}ภาษาอังกฤษของผลงานชิ้นที่ ${i + 1}`, max: 300, required: true }),
    technique_zh: v.text(w.technique_zh, { field: 'เทคนิคภาษาจีน', max: 300 }),
    dimensions: v.text(w.dimensions, { field: 'ขนาด', max: 120 }),
    year_created: v.text(w.year_created, { field: 'ปีที่สร้าง', max: 20 }),
    concept_th: v.longText(w.concept_th, { field: `แนวคิดของผลงานชิ้นที่ ${i + 1}`, max: 4000, required: true }),
    concept_en: v.longText(w.concept_en, { field: `แนวคิดภาษาอังกฤษของผลงานชิ้นที่ ${i + 1}`, max: 4000, required: true }),
    concept_zh: v.longText(w.concept_zh, { field: 'แนวคิดภาษาจีน', max: 4000 }),
    file: w.file && typeof w.file === 'object' ? w.file : {}
  }));
  works.forEach((w, i) => {
    if (needsVideo(w.category, w.subcategory) && !w.video_url) throw bad(`กรุณาใส่ลิงก์วิดีโอของผลงานชิ้นที่ ${i + 1}`);
  });

  // An earlier submission by the same artist = same email AND same name (owner, 2026-11-12: one email may send
  // for several artists; email is optional, so "no email" + the same name is the same artist too).
  // The per-artist limit counts that artist's works across submissions.
  const { results: sameEmail } = await db.prepare(
    `SELECT a.id, a.name_th, (SELECT COUNT(*) FROM works w WHERE w.artist_id = a.id AND w.deleted_at IS NULL) AS n
       FROM artists a WHERE a.exhibition_id = ? AND a.email = ? ORDER BY a.id LIMIT 200`
  ).bind(ex.id, artist.email).all();
  const prior = matchArtist(sameEmail, artist.name_th);
  if (prior && prior.n + works.length > ex.max_works_per_artist) {
    throw bad(`ศิลปินท่านนี้ส่งผลงานไว้แล้ว ${prior.n} ชิ้น (สูงสุด ${ex.max_works_per_artist} ชิ้น)`);
  }

  // Faculty groups (owner, 2026-12-06): one work per artist, counting what the artist already sent in those groups.
  const facNew = works.filter((w) => isFaculty(allCats, w.category)).length;
  if (facNew) {
    const facOld = prior ? (await db.prepare(
      `SELECT category FROM works WHERE artist_id = ? AND exhibition_id = ? AND deleted_at IS NULL`
    ).bind(prior.id, ex.id).all()).results.filter((r) => isFaculty(allCats, r.category)).length : 0;
    if (facOld + facNew > FACULTY_MAX_WORKS) {
      throw bad(facOld ? `ท่านส่งผลงานกลุ่มนี้ไว้แล้ว (ส่งได้ ${FACULTY_MAX_WORKS} ชิ้น)` : `กลุ่มนี้ส่งผลงานได้ ${FACULTY_MAX_WORKS} ชิ้น`);
    }
  }

  const ids = works.map((w) => String(w.file.public_id || ''));
  if (new Set(ids).size !== ids.length) throw bad('มีรูปผลงานซ้ำกัน กรุณาใช้รูปแยกสำหรับแต่ละผลงาน');
  const reused = await db.prepare(
    `SELECT 1 FROM works WHERE exhibition_id = ? AND image_file_id IN (${ids.map(() => '?').join(',')}) LIMIT 1`
  ).bind(ex.id, ...ids).first();
  if (reused) throw bad('รูปนี้ถูกใช้ส่งผลงานไปแล้ว กรุณาอัปโหลดใหม่');

  // Confirm every image was really uploaded to this exhibition's Cloudinary folder.
  const files = [];
  for (const w of works) files.push(await verifyUploadedFile(ex, env, w.file, 'work'));
  let avatar = null;
  if (a.avatar_file && a.avatar_file.public_id) avatar = await verifyUploadedFile(ex, env, a.avatar_file, 'artist');
  const added = files.reduce((s, f) => s + f.size, 0) + (avatar ? avatar.size : 0);
  if (ex.storage_bytes + added > ex.storage_quota_bytes) {
    for (const f of files) await deleteFile(ex, env, f.fileId);
    if (avatar) await deleteFile(ex, env, avatar.fileId);
    throw new HttpError(507, 'พื้นที่เก็บรูปของนิทรรศการนี้เต็มแล้ว กรุณาติดต่อผู้จัด');
  }

  let artistId = prior ? prior.id : null;
  // Staff sending for an artist already on the roster (owner, 2026-12-05): a new artist photo replaces the old one.
  let oldAvatar = '';
  if (prior && avatar && win.staff) {
    const cur = await db.prepare('SELECT avatar_file_id FROM artists WHERE id = ?').bind(prior.id).first();
    oldAvatar = (cur && cur.avatar_file_id) || '';
    await db.prepare("UPDATE artists SET avatar_url = ?, avatar_file_id = ?, updated_at = datetime('now') WHERE id = ? AND exhibition_id = ?")
      .bind(avatar.url, avatar.fileId, prior.id, ex.id).run();
  }
  if (!artistId) {
    const res = await db.prepare(
      `INSERT INTO artists (exhibition_id, name_th, name_en, name_zh, academic_title_th, email, phone, nationality, affiliation, bio_th, bio_en, bio_zh, avatar_url, avatar_file_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(ex.id, artist.name_th, artist.name_en, artist.name_zh, artist.academic_title_th, artist.email, artist.phone, artist.nationality,
      artist.affiliation, artist.bio_th, artist.bio_en, artist.bio_zh, avatar ? avatar.url : '', avatar ? avatar.fileId : '').run();
    artistId = res.meta.last_row_id;
  }
  const order = await db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM works WHERE exhibition_id = ?').bind(ex.id).first();
  // Works of an invited group need no committee and no panel: shown at once, never a selection-round sample.
  const invited = works.map((w) => isInvited(allCats, w.category));
  const stmts = works.map((w, i) => db.prepare(
    `INSERT INTO works (exhibition_id, artist_id, title_th, title_en, title_zh, technique_th, technique_en, technique_zh,
                        dimensions, year_created, concept_th, concept_en, concept_zh,
                        category, subcategory, technique_group, video_url,
                        image_url, image_file_id, image_width, image_height, image_bytes, display_order, stage, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(ex.id, artistId, w.title_th, w.title_en, w.title_zh, w.technique_th, w.technique_en, w.technique_zh,
    w.dimensions, w.year_created, w.concept_th, w.concept_en, w.concept_zh,
    w.category, w.subcategory, w.technique_group, w.video_url,
    files[i].url, files[i].fileId, files[i].width, files[i].height, files[i].size, order.m + 10 * (i + 1),
    // Selection-round samples (owner, 2026-11-14) are kept off every public page.
    // Invited works wait off the public pages until the exhibition is on view (owner, 2026-12-05).
    invited[i] ? 'invited' : (ex.submit_stage === 'selection' ? 'selection' : 'exhibit'),
    invited[i] ? 'shown' : 'submitted'));
  // A work in a faculty group (owner, 2026-12-06): the artist passes at once (roster 'selected'), comes in by channel 5
  // (unless staff set another channel before) and gets that group on the roster, so faculty artists can be counted apart.
  const faculty = works.find((w) => isFaculty(allCats, w.category));
  if (faculty) {
    stmts.push(db.prepare(
      `UPDATE artists SET roster = 'selected', channel = CASE WHEN channel = 0 THEN ? ELSE channel END,
              category = CASE WHEN category = '' THEN ? ELSE category END, updated_at = datetime('now')
        WHERE id = ? AND exhibition_id = ?`
    ).bind(FACULTY_CHANNEL, faculty.category, artistId, ex.id));
  } else if (!prior && invited.every(Boolean)) {
    // A new artist sent only in an invited group is channel 1 (invited directly) on the roster.
    stmts.push(db.prepare('UPDATE artists SET channel = 1 WHERE id = ? AND exhibition_id = ? AND channel = 0').bind(artistId, ex.id));
  }
  stmts.push(db.prepare('UPDATE exhibitions SET storage_bytes = storage_bytes + ? WHERE id = ?').bind(added, ex.id));
  await db.batch(stmts);
  if (oldAvatar && oldAvatar !== avatar.fileId) await deleteFile(ex, env, oldAvatar);
  await audit(db, ex.id, win.staff ? actorOf(win.user) : 'public', win.staff ? 'submission.staff' : win.faculty ? 'submission.faculty' : 'submission',
    { artistId, works: works.length, faculty: !!faculty, invited: invited.filter(Boolean).length, photo: !!(prior && avatar && win.staff) });
  return json({ ok: true, received: works.length, name: artist.name_th }, { status: 201 });
});
