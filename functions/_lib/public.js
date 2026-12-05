// Shapes for public responses: only what visitors may see (no email, no phone, no votes).
// Selection-round works (stage 'selection') are never public, even when shown to the panel.
// Works of an invited group (stage 'invited', owner 2026-12-05) are public only once the exhibition is on view
// (switch จัดแสดง). Use with the works table aliased as w.
export const PUBLIC_STAGE_SQL = `(w.stage NOT IN ('selection', 'invited')
  OR (w.stage = 'invited' AND (SELECT x.on_view FROM exhibitions x WHERE x.id = w.exhibition_id) = 1))`;
export const PUBLIC_WORK_SQL = `
  SELECT w.id, w.title_th, w.title_en, w.title_zh, w.technique_th, w.technique_en, w.technique_zh,
         w.dimensions, w.year_created, w.concept_th, w.concept_en, w.concept_zh, w.price, w.image_url, w.image_width, w.image_height, w.zone,
         w.display_order, w.endorsed, w.category, w.subcategory, w.technique_group, w.video_url,
         a.id AS artist_id, a.name_th AS artist_name_th, a.name_en AS artist_name_en, a.name_zh AS artist_name_zh,
         a.academic_title_th, a.academic_title_en, a.nationality, a.affiliation,
         a.bio_th, a.bio_en, a.bio_zh, a.avatar_url
    FROM works w JOIN artists a ON a.id = w.artist_id
   WHERE w.exhibition_id = ? AND w.status = 'shown' AND ${PUBLIC_STAGE_SQL} AND w.deleted_at IS NULL`;
