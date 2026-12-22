-- Expert panel on/off per exhibition (owner 2026-12-22: "งานที่ไม่ต้องใช้ ทำไมมีแท็บขึ้น"). 0 = the panel tab, its
-- stat box and the expert report are hidden in the back office, and reviewers cannot vote. Existing exhibitions keep
-- the panel only if they already used it (reviewers, endorsed works or an open review). Also applied by migrate.js.
ALTER TABLE exhibitions ADD COLUMN uses_panel INTEGER NOT NULL DEFAULT 1;
UPDATE exhibitions SET uses_panel = 0
 WHERE review_open = 0
   AND NOT EXISTS (SELECT 1 FROM reviewers r WHERE r.exhibition_id = exhibitions.id)
   AND NOT EXISTS (SELECT 1 FROM works w WHERE w.exhibition_id = exhibitions.id AND w.endorsed = 1);
