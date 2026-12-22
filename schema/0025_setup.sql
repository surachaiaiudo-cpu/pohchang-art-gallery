-- New-exhibition wizard (owner 2026-12-22): the answers given when the exhibition was opened through the wizard, and
-- the checklist items ticked by hand, as JSON. '' = opened before the wizard (no checklist). Also applied by migrate.js.
ALTER TABLE exhibitions ADD COLUMN setup TEXT NOT NULL DEFAULT '';
