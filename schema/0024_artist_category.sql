-- Work group chosen for an artist on the roster (owner 2026-12-05), e.g. "ผู้ทรงคุณวุฒิของโครงการ" for an invited
-- artist added by hand who has no works yet. '' = none; shown together with the groups of the artist's works.
ALTER TABLE artists ADD COLUMN category TEXT NOT NULL DEFAULT '';
