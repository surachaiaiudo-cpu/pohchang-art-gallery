// Small schema upgrades applied automatically, once per Worker isolate, so a deploy never
// depends on someone remembering to run a SQL file. Each step must be safe to retry.
import { DEFAULT_CATEGORIES, DEFAULT_CATEGORIES_V1 } from './categories.js';
import { DEFAULT_TECHNIQUES } from './techniques.js';
import { COUNTRY_ALIASES } from '../../public/js/countries.js';

const STEPS = [
  {
    // 0002_cloudinary.sql: image storage moved from ImageKit to Cloudinary.
    name: '0002_cloudinary',
    needed: async (db) => !!(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'imagekit_private_enc'"
    ).first()),
    sql: [
      'ALTER TABLE exhibitions RENAME COLUMN imagekit_url_endpoint TO cloudinary_cloud_name',
      'ALTER TABLE exhibitions RENAME COLUMN imagekit_public_key TO cloudinary_api_key',
      'ALTER TABLE exhibitions RENAME COLUMN imagekit_private_enc TO cloudinary_api_secret_enc'
    ]
  },
  {
    // 0003_upload_preset.sql: support Cloudinary unsigned upload preset and default to uukpgvmz / 20workshop.
    name: '0003_upload_preset',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'cloudinary_upload_preset'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN cloudinary_upload_preset TEXT NOT NULL DEFAULT '20workshop'",
      "UPDATE exhibitions SET cloudinary_cloud_name = 'uukpgvmz' WHERE cloudinary_cloud_name = ''",
      "UPDATE exhibitions SET cloudinary_upload_preset = '20workshop' WHERE cloudinary_upload_preset = ''"
    ]
  },
  {
    // 0004_categories.sql: work categories (กลุ่มงาน); existing exhibitions get the default list.
    name: '0004_categories',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('works') WHERE name = 'video_url'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN categories TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN category TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN subcategory TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN video_url TEXT NOT NULL DEFAULT ''",
      ["UPDATE exhibitions SET categories = ? WHERE categories = ''", DEFAULT_CATEGORIES]
    ]
  },
  {
    // 0005_languages.sql: Chinese content columns; the default categories gain EN/中文 labels.
    name: '0005_languages',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('artists') WHERE name = 'bio_zh'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN title_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN subtitle_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN statement_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN badge_label_zh TEXT NOT NULL DEFAULT '经专家评审入选'",
      "ALTER TABLE works ADD COLUMN title_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN technique_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN concept_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE artists ADD COLUMN name_zh TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE artists ADD COLUMN bio_zh TEXT NOT NULL DEFAULT ''",
      ["UPDATE exhibitions SET categories = ? WHERE categories = ?", DEFAULT_CATEGORIES, DEFAULT_CATEGORIES_V1]
    ]
  },
  {
    // 0007_site_settings.sql: gallery-wide settings (home page hero, footer).
    name: '0007_site_settings',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'site_settings'"
    ).first()),
    sql: [
      "CREATE TABLE IF NOT EXISTS site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
    ]
  },
  {
    // 0008_techniques.sql: technique groups for the exhibition filter; existing exhibitions get the default list.
    // Old works keep only their free text until a curator confirms a group (suggested by guessTechnique).
    name: '0008_techniques',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('works') WHERE name = 'technique_group'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN techniques TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN technique_group TEXT NOT NULL DEFAULT ''",
      ["UPDATE exhibitions SET techniques = ? WHERE techniques = ''", DEFAULT_TECHNIQUES]
    ]
  },
  {
    // Nationality became a country code: turn the free text typed so far ("Thailand", "ไทย") into codes.
    // Text that matches no known spelling is kept as typed for the curator to fix.
    name: '0006_nationality_codes',
    needed: async (db) => !!(await db.prepare(
      "SELECT 1 AS x FROM artists WHERE nationality != '' AND nationality NOT GLOB '[A-Z][A-Z]' LIMIT 1"
    ).first()),
    sql: Object.entries(COUNTRY_ALIASES).map(([code, names]) => [
      `UPDATE artists SET nationality = ? WHERE nationality NOT GLOB '[A-Z][A-Z]'
          AND lower(trim(nationality)) IN (${names.map(() => '?').join(',')})`, code, ...names
    ])
  },
  {
    // Status model of 2026-10-21: 'closed' used to mean "on view, not accepting work" and now means
    // ซ่อน (hidden). Those exhibitions stay on view as 'open'; their dates decide submissions.
    // Runs once (marker row), so exhibitions hidden later are never turned back.
    name: '0009_status_model',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM site_settings WHERE key = 'migration:0009_status_model'"
    ).first()),
    sql: [
      "UPDATE exhibitions SET status = 'open' WHERE status = 'closed'",
      "INSERT OR IGNORE INTO site_settings (key, value) VALUES ('migration:0009_status_model', '{}')"
    ]
  },
  {
    // Home page card style per exhibition (2026-10-21); '' follows the exhibition's theme.
    name: '0010_card_style',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'card_style'"
    ).first()),
    sql: ["ALTER TABLE exhibitions ADD COLUMN card_style TEXT NOT NULL DEFAULT ''"]
  },
  {
    // Owner's request 2026-10-25: "on view" and "open call" are separate. Two switches on an open
    // (เปิด) exhibition: on_view = จัดแสดง (listed under "on view"), accepting = เปิดรับ (the call
    // for work, still only inside its dates). Open exhibitions keep accepting as before; they are on
    // view when they already have shown works (owner's choice).
    name: '0013_view_and_call',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'accepting'"
    ).first()),
    sql: [
      'ALTER TABLE exhibitions ADD COLUMN on_view INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE exhibitions ADD COLUMN accepting INTEGER NOT NULL DEFAULT 0',
      `UPDATE exhibitions SET accepting = 1 WHERE status = 'open'`,
      `UPDATE exhibitions SET on_view = 1 WHERE status = 'open' AND EXISTS
         (SELECT 1 FROM works w WHERE w.exhibition_id = exhibitions.id AND w.status = 'shown' AND w.deleted_at IS NULL)`
    ]
  },
  {
    // Printed wall captions (owner, 2026-10-26): the exhibition's logo, printed in the left 30 % of
    // every caption. Uploaded once per exhibition in /manage/<slug>/captions.
    name: '0014_caption_logo',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'caption_logo_url'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN caption_logo_url TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN caption_logo_file_id TEXT NOT NULL DEFAULT ''"
    ]
  },
  {
    // Caption design saved with the exhibition (owner, 2026-10-26): languages, fields, font sizes,
    // logo position, gradient template. JSON, see normalizeCaptionSettings() in public/js/caption-text.js.
    name: '0015_caption_settings',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'caption_settings'"
    ).first()),
    sql: ["ALTER TABLE exhibitions ADD COLUMN caption_settings TEXT NOT NULL DEFAULT ''"]
  },
  {
    // Caption background pictures (owner, 2026-10-26): one for the logo part (30 %), one for the
    // details part (70 %), shown full-cover over the colour/gradient with an adjustable strength.
    name: '0016_caption_bg',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'caption_bg_body_url'"
    ).first()),
    sql: [
      "ALTER TABLE exhibitions ADD COLUMN caption_bg_logo_url TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN caption_bg_logo_file_id TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN caption_bg_body_url TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exhibitions ADD COLUMN caption_bg_body_file_id TEXT NOT NULL DEFAULT ''"
    ]
  },
  {
    // Artist roster (owner's workshop process, 2026-11-14): channel, selection status, artist number,
    // withdrawn + note on artists; works.stage ('selection' works are never public); the stage given to
    // works sent through the form. Columns only, no data is changed.
    name: '0017_roster',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'submit_stage'"
    ).first()),
    sql: [
      'ALTER TABLE artists ADD COLUMN channel INTEGER NOT NULL DEFAULT 0',
      "ALTER TABLE artists ADD COLUMN roster TEXT NOT NULL DEFAULT ''",
      'ALTER TABLE artists ADD COLUMN artist_no INTEGER',
      'ALTER TABLE artists ADD COLUMN withdrawn INTEGER NOT NULL DEFAULT 0',
      "ALTER TABLE artists ADD COLUMN roster_note TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE works ADD COLUMN stage TEXT NOT NULL DEFAULT 'exhibit'",
      'CREATE INDEX IF NOT EXISTS idx_artists_no ON artists(exhibition_id, artist_no)',
      // Last, because needed() looks for it: a half-applied retry fails on the first ALTER and is re-checked.
      "ALTER TABLE exhibitions ADD COLUMN submit_stage TEXT NOT NULL DEFAULT 'exhibit'"
    ]
  },
  {
    // Coordinators (owner, 2026-11-19): exhibition_members.member_role ('manager' | 'coordinator'; existing rows stay
    // managers), artists.coordinator_id (one per artist), notified_at / notified_by, accepted_at / accepted_by.
    name: '0018_coordinators',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibition_members') WHERE name = 'member_role'"
    ).first()),
    sql: [
      'ALTER TABLE artists ADD COLUMN coordinator_id INTEGER',
      'ALTER TABLE artists ADD COLUMN notified_at TEXT',
      'ALTER TABLE artists ADD COLUMN notified_by INTEGER',
      'ALTER TABLE artists ADD COLUMN accepted_at TEXT',
      "ALTER TABLE artists ADD COLUMN accepted_by TEXT NOT NULL DEFAULT ''",
      'CREATE INDEX IF NOT EXISTS idx_artists_coord ON artists(exhibition_id, coordinator_id)',
      // Last, because needed() looks for it.
      "ALTER TABLE exhibition_members ADD COLUMN member_role TEXT NOT NULL DEFAULT 'manager'"
    ]
  },
  {
    // Admin can view passwords (owner's choice 2026-11-19, after the risks were explained): an AES-GCM copy.
    name: '0019_password_view',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('users') WHERE name = 'password_enc'"
    ).first()),
    sql: ["ALTER TABLE users ADD COLUMN password_enc TEXT NOT NULL DEFAULT ''"]
  },
  {
    // Acceptance page (owner, 2026-11-20): open switch + closing day on exhibitions; the reply form per artist.
    name: '0020_acceptance',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'acceptances'"
    ).first()),
    sql: [
      'ALTER TABLE exhibitions ADD COLUMN accept_open INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE exhibitions ADD COLUMN accept_closes_on TEXT',
      `CREATE TABLE acceptances (
        artist_id INTEGER PRIMARY KEY REFERENCES artists(id) ON DELETE CASCADE,
        exhibition_id INTEGER NOT NULL REFERENCES exhibitions(id) ON DELETE CASCADE,
        data TEXT NOT NULL DEFAULT '{}',
        before TEXT NOT NULL DEFAULT '{}',
        changes TEXT NOT NULL DEFAULT '[]',
        signed_name TEXT NOT NULL DEFAULT '',
        filled_by TEXT NOT NULL DEFAULT 'self',
        times INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      'CREATE INDEX IF NOT EXISTS idx_accept_ex ON acceptances(exhibition_id)'
    ]
  },
  {
    // Kind of event (owner, 2026-11-20): exhibition | workshop, and the workshop's own days, for the home page sections.
    name: '0021_kind',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'kind'"
    ).first()),
    sql: [
      'ALTER TABLE exhibitions ADD COLUMN workshop_starts_on TEXT',
      'ALTER TABLE exhibitions ADD COLUMN workshop_ends_on TEXT',
      // Last, because needed() looks for it.
      "ALTER TABLE exhibitions ADD COLUMN kind TEXT NOT NULL DEFAULT 'exhibition'"
    ]
  },
  {
    // Owner's choice 2026-11-20: exhibitions that already use the workshop tools (artist numbers / channels / withdrawn,
    // coordinators, acceptance replies) become workshops once, so their roster button does not disappear.
    // A separate step with a marker row, because 0021 may already have run from the preview (shared D1).
    name: '0022_kind_workshops',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM site_settings WHERE key = 'migration:0022_kind_workshops'"
    ).first()),
    sql: [
      `UPDATE exhibitions SET kind = 'workshop' WHERE kind = 'exhibition' AND (
         id IN (SELECT exhibition_id FROM artists WHERE channel > 0 OR artist_no IS NOT NULL OR withdrawn = 1 OR coordinator_id IS NOT NULL)
         OR id IN (SELECT exhibition_id FROM exhibition_members WHERE member_role = 'coordinator')
         OR id IN (SELECT exhibition_id FROM acceptances))`,
      "INSERT OR IGNORE INTO site_settings (key, value) VALUES ('migration:0022_kind_workshops', '{}')"
    ]
  },
  {
    // Acceptance page access code (owner, 2026-12-03): one simple code per exhibition; '' = none.
    name: '0023_accept_code',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'accept_code'"
    ).first()),
    sql: ["ALTER TABLE exhibitions ADD COLUMN accept_code TEXT NOT NULL DEFAULT ''"]
  },
  {
    // Work group chosen for an artist on the roster (owner, 2026-12-05); '' = none.
    name: '0024_artist_category',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('artists') WHERE name = 'category'"
    ).first()),
    sql: ["ALTER TABLE artists ADD COLUMN category TEXT NOT NULL DEFAULT ''"]
  },
  {
    // New-exhibition wizard (owner, 2026-12-22): wizard answers + checklist items ticked by hand (JSON); '' = none.
    name: '0025_setup',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'setup'"
    ).first()),
    sql: ["ALTER TABLE exhibitions ADD COLUMN setup TEXT NOT NULL DEFAULT ''"]
  },
  {
    // Expert panel on/off per exhibition (owner, 2026-12-22). Existing exhibitions keep it only if they used it.
    name: '0026_uses_panel',
    needed: async (db) => !(await db.prepare(
      "SELECT 1 AS x FROM pragma_table_info('exhibitions') WHERE name = 'uses_panel'"
    ).first()),
    sql: [
      'ALTER TABLE exhibitions ADD COLUMN uses_panel INTEGER NOT NULL DEFAULT 1',
      `UPDATE exhibitions SET uses_panel = 0
        WHERE review_open = 0
          AND NOT EXISTS (SELECT 1 FROM reviewers r WHERE r.exhibition_id = exhibitions.id)
          AND NOT EXISTS (SELECT 1 FROM works w WHERE w.exhibition_id = exhibitions.id AND w.endorsed = 1)`
    ]
  }
];

let done = null;

async function run(db) {
  for (const step of STEPS) {
    if (!(await step.needed(db))) continue;
    try {
      // An entry is SQL text, or [sql, ...bound values].
      await db.batch(step.sql.map((s) => (Array.isArray(s) ? db.prepare(s[0]).bind(...s.slice(1)) : db.prepare(s))));
    } catch (err) {
      // Another isolate may have applied it at the same moment; only fail if it is still needed.
      if (await step.needed(db)) throw err;
    }
  }
}

export function ensureSchema(env) {
  if (!env.DB) return Promise.resolve();
  if (!done) done = run(env.DB).catch((err) => { done = null; throw err; });
  return done;
}
