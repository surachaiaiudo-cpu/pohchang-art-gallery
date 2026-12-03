-- Acceptance page access code (owner 2026-12-03): one simple code per exhibition, e.g. "pc20".
-- Empty = no code asked. Compared without regard to letter case.
ALTER TABLE exhibitions ADD COLUMN accept_code TEXT NOT NULL DEFAULT '';
