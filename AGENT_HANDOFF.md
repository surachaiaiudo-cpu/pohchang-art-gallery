# Agent handoff — Poh-Chang online art gallery (new system)

Last updated: 2026-10-21 (Asia/Bangkok). Read this whole file before changing anything.
Owner-facing setup steps are in `README.md` (Thai); this file is for AI agents and developers.

## 1. What this is

One online art gallery ("หอศิลป์กลาง") that hosts many exhibitions ("นิทรรศการย่อย"), each at
`/e/<slug>` with its own look (theme), its own submission form, curator screening, expert-panel
review and badge. It replaces an older system of one Cloudflare project per event (section 11).

| | |
|---|---|
| Live site | https://pohchang-art-gallery.pages.dev |
| Repo | https://github.com/surachaiaiudo-cpu/pohchang-art-gallery (branch `main`, push = deploy) |
| Cloudflare | account "Surachai.ai.udo@gmail.com's Account" (id `1267c7588440871af7ee472d7bac2be5`), Pages project `pohchang-art-gallery`, D1 `art-gallery-platform` (id `c2c07697-40c2-4140-8a56-c3c8792059be`) |
| Images | Cloudinary cloud `uukpgvmz`, unsigned upload preset `20workshop` |
| Owner | Thai-speaking; organiser of the Poh-Chang art workshops |

## 2. Rules for working with the owner (important)

1. **Always ask before deciding anything yourself** ("ให้ถามข้อสงสัยก่อนจัดการเองเสมอ ห้ามตัดสินใจเอง").
   Present options with a recommendation and wait. This includes data changes on the live site,
   changing an exhibition's status, editing the old system, and design choices.
2. Reply to the owner in **Thai**.
3. Never type, request in chat, or commit secrets (passwords, API secrets, `APP_ENCRYPTION_KEY`).
   The owner enters them in the Cloudflare dashboard or the app's settings screens.
4. Never set `DEV_FAKE_STORAGE` or `DEV_ALLOW_HTTP_IMPORT` in production.
5. Do not change the old system (section 11) unless the owner asks for that specific change.
6. The owner also pushes to this repo (sometimes with another AI). Always `git pull` first.
7. A logged-in browser session may be the owner's admin session: read-only checks are fine,
   anything that writes needs the owner's go-ahead.

## 3. Current state (2026-10-20)

- Exhibition `pohchang-art-workshop` — "20th pohchang international art workshop": status open,
  accepting submissions, max 5 works per artist, closes **10 Nov 2026 09:03 (+07:00)**, 0 works so far.
  The owner was told this deadline is after the expert review start (9 Nov); not changed.
- Exhibition `queen-sirikit-art-exhibition`: imported from the old site (100 works, images still on the
  old Cloudinary account). Status is **open with no submission dates, so it accepts new submissions** —
  owner was asked whether to close it or archive it; no answer yet.
- Old event "18 Poh Chang art workshop" (152 works) is **not imported yet**; preview showed one row with
  shifted columns (artist name "Thailand", email in the nationality field) and "Kurdistan" ×2.
- Open questions to the owner (do not decide them yourself):
  1. Keep the dark `heritage` theme dark, or make it light? (they picked "colour + heading font", not "dark allowed")
  2. ~~Technique prefix~~ decided 2026-10-21: "Technique :" is hidden on display only (data kept). "size" prefix: not asked yet.
  3. What to do with the Sirikit exhibition's open submissions?
  4. Who runs the 18 Poh Chang import, with which slug/titles (proposed `poh-chang-18`)?
- Design canvas (Claude Design artifact, private to the owner): https://claude.ai/artifact/7VQCsWFiH7Rf4HKfjkchJw
  — home, exhibition, work, submission pages and the 7 themes. The live site implements it.

## 4. Architecture

Cloudflare Pages (static `public/`) + Pages Functions (`functions/`) + one D1 database + Cloudinary.
No build step, no framework: plain ES modules in the browser, plain JS in Functions. Free plans only.

```
functions/
  _middleware.js        same-origin check on /api writes, runs DB upgrades, security headers + CSP
  _lib/
    migrate.js          schema upgrades applied automatically on the first /api request per isolate
    auth.js             users, PBKDF2 passwords, session cookie `gsid`, bootstrap admin
    exhibitions.js      lookup by slug (+ slug redirects), requireManager, submissionWindow, publicExhibition
    storage.js          Cloudinary: signed or unsigned upload auth, upload verification, delete, usage
    review.js           tally() for the expert panel + recompute()
    categories.js       per-exhibition category lists ("ไทย | English | 中文" labels, sub-types)
    techniques.js       per-exhibition technique groups, default 15, guessTechnique() for old free text
    import-old.js       reading the old event sites and mapping their rows
    country-names.js    generated en/th/zh country name -> ISO code table (for the importer)
    validate.js http.js crypto.js ratelimit.js ticket.js reviewer.js public.js themes.js
  api/                  file-based routes (see section 7)
public/
  index.html exhibition.html work.html submit.html review.html   public pages (3 languages)
  login.html admin.html manage.html                              back office (Thai only)
  css/themes.css   7 theme presets as CSS variables      css/base.css  public layout
  css/app.css      back office + reviewer page
  js/i18n.js       th/en/zh dictionary, language choice, pick() fallbacks, dates
  js/countries.js  ISO country list, names via Intl.DisplayNames, flags   (also imported by Functions)
  js/core.js       api(), esc(), Cloudinary img()/srcset, theme + font loading
  flags/*.svg      242 flag images (flag-icons, MIT, licence included) + xr.svg (Kurdistan, drawn here)
  _redirects       /e/:slug, /e/:slug/work/:id, /e/:slug/submit, /manage/:slug, /review/:token rewrites
  _headers         CSS/JS revalidate every load; flags cached 7 days
schema/0001..0019  SQL history (0001 creates everything; later files are also applied by migrate.js; 0006 lives only in migrate.js)
tests/*.test.js    node:test unit tests (`npm test`)
```

## 5. Data model (D1)

- `users` (role `admin` | `staff`), `sessions`, `rate_limits`, `audit_log`
- `exhibitions`: slug, titles/subtitles/statements in `_th` `_en` `_zh`, status `draft|open|closed|archived` (= ร่าง / เปิด / ซ่อน / ปิด, see 6.3),
  submission dates, `max_works_per_artist`, `theme_preset`, `layout` (grid|masonry|salon),
  `theme_overrides` (JSON: accent, headingFont, ornament), hero image, Cloudinary settings
  (`cloudinary_cloud_name`, `cloudinary_upload_preset`, `cloudinary_api_key`, `cloudinary_api_secret_enc`),
  review settings (`review_open`, `review_deadline`, `review_threshold` default 3, `review_panel_size` default 5,
  `review_blind`), badge labels `_th` `_en` `_zh`, `categories` (text, see 6.5), `techniques` (text, see 6.5b)
- `slug_redirects` (old slug -> exhibition), `exhibition_members` (staff <-> exhibition)
- `artists` (per exhibition; `_th` is the primary/original name, `_en` `_zh` optional; `email`, `phone`
  private; `nationality` = ISO code)
- `works`: titles/technique/concept in `_th` `_en` `_zh` (technique text = free detail), `category`, `subcategory`,
  `technique_group` (chosen group, Thai label; '' = not confirmed), `video_url`, image fields,
  `status` `submitted|shown|rejected`, `review_result`, `badge_override`, `endorsed`, `display_order`, soft delete
- `reviewers` (token stored as SHA-256 hash), `votes` (approve|reject|abstain + comment)

Schema changes: add `schema/000N_*.sql` **and** a step in `functions/_lib/migrate.js` (with a cheap `needed()`
check). Production upgrades itself on deploy; nobody runs SQL by hand.

## 6. How the main features work

### 6.1 Submission (public, no account)
`/e/<slug>/submit` → on first upload or send the page asks `POST /api/x/:slug/ticket` (HMAC ticket, 2 h, bound
to IP + slug; Turnstile when configured) → `POST /api/x/:slug/upload-auth` → browser resizes to ≤10 MB / 25 MP
(`public/js/upload.js`) and uploads straight to Cloudinary → `POST /api/x/:slug/submit` with the Cloudinary
response. The server verifies each file: signed mode checks Cloudinary's response signature; unsigned-preset mode
HEADs the delivery URL and takes the real size, and refuses a public_id in another exhibition's folder.
Required: name, nationality (ISO list), consent (**email optional since 2026-11-12, owner**; checked only when typed); per work: image, title, technique group (from the
exhibition's list; the technique text is then optional detail), category (+ sub-type,
+ video link for video art). Emails/phones never leave the back office.
Rate limits per IP per hour: ticket 150, upload 240, submit 60; per exhibition uploads 1500/h.
**Which artist (owner, 2026-11-12):** a submission joins an earlier artist only when **email AND name** match
(no email + the same name counts as a match too)
(`matchArtist()` in `functions/_lib/artist-match.js`: case, extra spaces and zero-width marks ignored). Before this, the
email alone decided, so an organiser sending for several artists with one email had every work filed under the first
name and the new names were lost (case "เนติ พิเคราะห์"). The per-artist limit counts that artist's works.
Layout (2026-10-29): on screens ≤960px the title comes first, then the deadline card and the rules (folded,
`details.aside-rules`), then the form; the category card is hidden there (the form's chips show the list).

**English required beside Thai (exhibition committee via owner, 2026-12-06; branch `english-required`):** every
exhibition, every form (public, faculty link, staff mode) and the artist panel "เพิ่มผลงาน": artist name in English
(`name_en`), work title in English, technique in Thai and English (with a technique list: the group plus the detail "รายละเอียดเทคนิค" in Thai and
English, owner 2026-12-07), concept in Thai **and** English. The English fields moved out of the
"optional" box (now Chinese + English bio only). Server checks in `api/x/[slug]/submit.js` and `roster/[id]/works.js`;
client checks + i18n errors in all three dictionaries. Not changed: bios stay optional; "เพิ่มศิลปินเอง", Excel import,
artist edits and the work editor do not require English; existing records are not touched.

### 6.2 Screening and expert panel
Curators (staff assigned to the exhibition, or admins) screen works in `/manage/<slug>` (shown / rejected).
Shown works appear publicly at once. Reviewers get personal links `/review/<token>`; `tally()` in
`functions/_lib/review.js`: endorsed when approvals ≥ threshold; `needs_curator` when too many abstain to reach
it; `not_endorsed` when it can no longer be reached. A curator `badge_override` wins. Badge label per exhibition.

Screening order (owner, 2026-11-13): a select next to the search — as sent (display order, then id; default), by
artist name (th collation, spaces normalised; one artist's works together) or by category (exhibition list order) then
artist. Client-side only (`sortWorks()` in manage.js), remembered in localStorage `manage:sort`; the public page keeps
the display order. manage.js?v=2.

Whose work (owner, 2026-11-12): the work editor's artist section has a choice — edit the artist (all their works,
the old behaviour), **this work only: a new artist** made from the form (for a work sent on someone's behalf), or **move
this work to an artist already in the exhibition**. `PUT /api/manage/:slug/works/:id` `artist_mode: all|new|move`
(+ `artist_id`); the previous artist row is deleted when no work (not even a soft-deleted one) refers to it; audited.

Hover preview (owner, 2026-11-12): on the screening tab, resting the mouse on a work's picture for ~0.2 s shows it large
(1600 px, the 400 px copy first) beside the card on the side with more room, with title / artist / technique · size · year.
Mouse/trackpad only (`(hover: hover) and (pointer: fine)`), never takes clicks; hides on leave, click, scroll, Esc.
`public/js/hover-preview.js` (reusable), styles `.hover-preview` in app.css (v=4).

### 6.3 Exhibition status and submissions (owner's model, 2026-10-21)
Stored values are from the first schema (its CHECK cannot change in place); meanings now:
`draft` = **ร่าง** (preparing, imports, not public) · `open` = **เปิด** (on view, lobby "on view") ·
`archived` = **ปิด** (lobby "past exhibitions") · `closed` = **ซ่อน** (hidden, was shown). Public = `open`/`archived`
(`PUBLIC_STATUSES` in `functions/_lib/exhibitions.js`). Staff may set ร่าง/เปิด/ซ่อน; ปิด is admin-only.
**On view and open call are separate (owner, 2026-10-25)** — two switches on an `open` exhibition, set in
`/manage/<slug>` settings and the admin drawer: `on_view` = **จัดแสดง** (lobby section "กำลังจัดแสดง" `#now`) and
`accepting` = **เปิดรับผลงาน** (lobby section "เปิดรับผลงาน" `#call`, only while the call is actually open; upcoming
or ended calls are not listed there). Both may be on; lobby order is on view → open call → past.
Submissions: `submissionWindow(ex)` needs status `open`, `accepting = 1`, a
`submission_closes_at` in the future (no closing date = no call), `submission_opens_at` past or empty, storage set.
Migration `0013_view_and_call` (0011/0012 are taken by the `catalog` branch) added the columns: open exhibitions got
`accepting = 1`, and `on_view = 1` when they had shown works. New exhibitions start with both off.
It returns `phase` none|upcoming|open|ended; public pages show "ปิดรับผลงานแล้ว" / "เปิดรับผลงาน <date>".
Migration `0009_status_model` (marker row in `site_settings`) turned old `closed` (on view, no submissions) into `open`.
**Preview deployments share the production D1**: visiting a preview runs its migrations on the real data.

### 6.4 Languages
Public pages + submission + reviewer page in Thai / English / Chinese. Choice: `?lang=th|en|zh`, then saved choice,
then browser language. `pick(obj, 'title')` falls back zh→en→th, en→th→zh. Every key must exist in all three
dictionaries (a test checks). Server error messages are Thai; `localError()` prefixes them in other languages.
Back office stays Thai.

### 6.5 Categories
`exhibitions.categories` text, one category per line, sub-types after `:`, labels after `|`:
`Mixed media technique | Mixed media technique | 综合材料技法: 2D | 2D | 平面 (2D), วิดีโออาร์ต | Video art | 录像艺术`.
Works store the first label. Default list (6 groups) in `categories.js`. A sub-type containing วิดีโอ/video
requires a video link. Empty text = no categories.
**Invited group (owner, 2026-12-05; branch `invited-group`):** a line starting with `*` is an invited group, e.g.
`* ผู้ทรงคุณวุฒิของโครงการ | Invited Artists | 特邀艺术家` (artists invited by the college, no committee). Parsed with
`invited: true` and always put first (list order, roster filter, selection report). Hidden from the public submission
form; a signed-in admin / manager of the exhibition sees it there and **may always use the form, even when the call is
closed** (`submitAccess()` in exhibitions.js, used by ticket / upload-auth / submit; `GET /api/x/:slug/staff`; form shows
"โหมดผู้ดูแล"). Works sent in an invited group: status `shown`, **stage `invited`** = off the public pages until the exhibition's
`on_view` switch is on (`PUBLIC_STAGE_SQL` in `_lib/public.js`, used by the exhibition page, work page + prev/next and
the lobby; owner 2026-12-05 "ซ่อนไว้ก่อน"); moving a work into / out of an invited group in the work editor sets / clears
that stage; "stage_all" on the roster leaves invited works alone. When staff send for an artist already on the roster
(same name, and same email when it has one) a new artist photo replaces the old one (owner, same day); a new artist
sent only in invited groups gets channel 1. They never reach the expert panel (review list and vote skip them) or the
expert-panel report (`buildReport()` drops them); they stay in the selection report / roster as the first group. Staff
submissions are audited as `submission.staff` with the user. Saving settings keeps the `*` (manage.js `catText`).
**Work group on the roster (owner, same day):** migration `0024_artist_category` adds `artists.category` ('' = none;
validated against the list by `categoryOf()` in `_lib/roster.js`, any th/en/zh label). Chosen in "เพิ่มศิลปินเอง",
per row (select in the column "กลุ่มงาน", groups of the works listed below it) and in the Excel import (column
"กลุ่มงาน / Category", unknown group = error row; template updated). Roster API `categories` = chosen group first, then the
works' groups (owner: show all together) → roster filter and selection report follow.
**Artist panel on the roster (owner, 2026-12-05):** clicking a name opens a right-hand drawer (`public/js/artist-panel.js`,
admins + managers only, as the whole roster page): edit every artist field incl. names th/en/zh, academic titles,
bios th/en/zh; upload / change / remove the artist photo (`PUT /roster/:id { avatar_file }`, old file deleted, storage
counted); the artist's works (thumbnail, group, status, stage) with "แก้ไข" → `/manage/<slug>?work=<id>` (opens the work
editor); "เพิ่มผลงาน" → `POST /api/manage/:slug/roster/:id/works`: same result as the submission form (owner's choice):
invited group → shown + stage invited; others → submitted + stage from `submit_stage`; no per-artist limit; audited
`work.add`. `GET /roster/:id` returns the artist + works.
**Faculty group (owner, 2026-12-06; branch `faculty-group`):** a line starting with `**` (e.g.
`** อาจารย์วิทยาลัยเพาะช่าง | Poh-Chang Artists`) is an invited group (`invited: true`, all of the above applies) with
`faculty: true`. The artists fill in the form themselves through its own link `/e/<slug>/submit?group=faculty` (plain link,
owner's choice; **always open**, no sign-in, independent of the open call; shown under the category hint in manage
settings). `submitAccess(db, request, ex, { group })`: group `faculty` + a `**` group + storage → open, `faculty: true`;
ticket / upload-auth / submit read `group` from the body, `/staff?group=faculty` answers `faculty`. Through that link only
the `**` groups can be chosen. A work in a `**` group (form or artist panel "เพิ่มผลงาน") makes the artist pass at once:
`roster = 'selected'`, channel 5 when the channel is still 0, `artists.category` = that group when empty. **Channel 5
= อาจารย์วิทยาลัยเพาะช่าง** (roster-logic CHANNELS, `channelOf` 0–5, Excel import `parseChannel` 5 / อาจารย์ / เพาะช่าง,
template dropdown, selection-report short label + filter) so faculty artists can be counted apart. Audited
`submission.faculty`. **One work per artist in the faculty groups** (owner, same evening; `FACULTY_MAX_WORKS = 1` in
categories.js; submit counts the artist's earlier works in `**` groups; the faculty form shows 1 work only; the artist panel
keeps no limit, staff decide); other groups keep `max_works_per_artist`. Not covered: moving a work into the group in the work editor, or choosing the group in
"เพิ่มศิลปินเอง", does not change pass / channel (staff set those there). Old code read `**` as a name starting with `*`, so
the line is added only once this code is live.

### 6.5b Techniques and the exhibition filters (owner's decisions, 2026-10-21)
`exhibitions.techniques`: one group per line, `ไทย | English | 中文` (default 15 in `techniques.js`: oil, acrylic,
watercolour, tempera, pastel, drawing, printmaking, modelling/casting, carving, ceramic, digital, photography, video,
mixed media, other). Curators edit it in the exhibition settings. Artists pick **one** group per work (`technique_group`)
and may type detail in `technique_th/en/zh`. Old works (imported, or sent before 0008) have only free text:
`GET /api/manage/:slug/works` adds `technique_guess` (keyword rules; two or more different media → mixed media); the
manage page shows "ยังไม่ยืนยันเทคนิค", per-card confirm and a bulk "ยืนยันเทคนิคตามคำแนะนำ"
(`POST /api/manage/:slug/techniques`). A guess is never public until confirmed. Display: `techniqueLabel()` in
`i18n.js` (group in the visitor's language + detail when it adds something; "Technique :" prefix hidden).
Exhibition page filters: category, technique (groups with works, counts), country (countries with works, flag + count,
plus "ไม่ระบุประเทศ" for blank/unrecognised nationality), sort, search; state is kept in the URL
(`?cat=&tech=&country=&q=&sort=&show=endorsed`) so a filtered view can be shared. On phones the filter bar is not sticky.

### 6.6 Nationality and flags
Stored as ISO 3166-1 alpha-2. Names come from `Intl.DisplayNames` in the page language. Flags are local SVGs.
Old free text was converted by migration 0006 / the importer; unknown text is kept for curators to fix.

Places outside ISO 3166-1 (owner, 2026-11-12): `EXTRA_PLACES` in `countries.js` with a code from the user-assigned
range and their own th/en/zh names. **XR = Kurdistan** (เคอร์ดิสถาน / Kurdistan / 库尔德斯坦; owner chose the plain name
"Kurdistan" and the flag of the Kurdistan Region, `flags/xr.svg`, drawn for this site). No flag emoji for these
(the `<option>` lists show the name only). Old free text "Kurdistan" is turned into XR by the 0006 step through
`COUNTRY_ALIASES` (added after the XR code was live, so no deploy ever wrote a code the live code could not read).

### 6.7 Themes and design
"Gallery wall + museum labels": works hang on `--wall` with a label (catalogue No., title, flag + artist,
category, technique, size). Seven presets in `themes.css` (keys unchanged since launch): white-cube, thai-classic,
thai-contemporary, monochrome, pop, craft, heritage (dark). Each sets colours + heading font; body font is
IBM Plex Sans Thai everywhere. The home page (lobby) shows **only the exhibitions** (owner's request, 2026-10-21):
one full-width "room" per exhibition (cover = hero image, else first work; title over it; open-call pill, deadline,
work count; left edge in the exhibition's accent), grouped "on view" / "past". Header: gallery name, organiser
link, language switch. White + vermilion (`#b4321f`) chrome. Each room has a preview strip: 6 works picked at random in the
browser from a pool of up to 24 that `/api/exhibitions` returns (`samples`: id, url, title, artist name; no contact data), 3-4 in view by screen width, moving one tile
every 4 s; it pauses off screen, on hover/focus, in hidden tabs, and does not move with prefers-reduced-motion.
**Room cards (2026-10-21): 7 styles, one per theme** — white-cube = gallery wall, thai-classic = gilded Thai
frame (art left, centred text, gold seal pill), thai-contemporary = indigo diagonal poster, monochrome = catalogue
page with No. NN, pop = dotted sticker poster (art left, tilted, work-count sticker), craft = taped photo/polaroids,
heritage = night gallery (dark, spotlight, gold glow). `exhibitions.card_style` ('' = follow theme; migration 0010),
set by admins (`/admin` drawer) and the exhibition's staff (manage settings). The room takes `data-card` and
`data-theme` = that style, so colours/heading font are the style's. CSS: base.css "Lobby room cards"; labels and
fonts: `CARD_STYLES` in public/js/presets.js. Works stay whole; on phones art above text.
Strips (2026-10-21): soft right-edge fade, the arriving tile comes out of a blur, hovered tile lifts while others dim,
tiles rise in one by one when first scrolled to.
Above the rooms: a hero beside the gallery name and a short intro: **8 works, 4 s each**, chosen fairly (exhibitions in
random order, one work from each in turn; owner's choice 2026-10-21). Wipe reveal + settle from slight zoom + one light
sweep; museum label (no. / title / artist / "จากนิทรรศการ …" linking to `/e/:slug`); time bars (clickable), arrows,
swipe, arrow keys; pauses on hover/focus/hidden tab; pointer parallax; no autoplay with reduced motion. Owner wants
changes previewed on a branch first (Cloudflare builds `<branch>.pohchang-art-gallery.pages.dev`) before `main`. **works are never cropped** anywhere in the lobby (owner's request, 2026-10-21: portraits
lost their heads): the hero work, the room cover and strip tiles are shown whole (`contain`) in front of a dark,
blurred copy of the same image (400 px version + CSS blur);
below: a dark footer (organiser, address, contact, social links, exhibition list, organiser link, language switch).
Hero text and footer details are **edited by admins at `/admin` → "ตั้งค่าหอศิลป์"** in th/en/zh (`site_settings` table,
`GET /api/site`, `GET/PUT /api/admin/site`, `functions/_lib/site.js`); empty fields are hidden. Never invent these
details: the owner fills them in. Per-exhibition overrides: accent colour, heading font, ornament level, layout.

**Design B (owner's choice 2026-10-29, from the design canvas https://claude.ai/artifact/3nS9AKUFchQGMEs8ofpoCh):**
the lobby is one system, not the 7 card styles: a wall (#efeeea) with ONE work hung whole + its label + prev/next
("ผลงานที่ n จาก 8"; fair pick of 8, 4 s, paused on hover/focus/hidden tab, still with reduced motion), the site name
(or hero_title) edge to edge underneath (`fitName()` in lobby.js), rooms as stretches of wall with up to 4 whole works,
open calls on one accent field with whole days left. Styles in `public/css/lobby.css`. Each room and each open call is a band
in its exhibition's own look (owner, 2026-10-29: exhibitions must look different): `data-theme` = `cardStyle(e)` (the
lobby card style set in /admin, else the theme) plus its accent/heading-font overrides; band = `--bg`, wall = `--wall`,
name in `--font-head`, 6px `--accent` bar on top. A room whose exhibition has a poster (`hero_url`)
shows the poster large as its main picture, with up to 3 works beside the name (owner, 2026-10-29); the exhibition page
shows the poster whole and large beside the title. The old card layouts (`.room[data-card]` in base.css) are unused. Exhibition page: title on the theme's `--wall` with one summary line
(`nArtists` key), hero image whole, filled filters, label number in the text face (base.css "Design B" block).

**Design review fixes (2026-10-29, taste-skill review, PR "Design review fixes (group A)"):** masonry keeps reading
order across rows (exhibition.js `masonry()`: each work goes into the shortest column, estimated from
image_width/height; re-laid out when the column count changes; never CSS `columns`, which put No. 001 beside
No. 049); lobby room names over 26 characters get `.room-title.long` (one size smaller, two lines max) and a room
with no picture has no minimum height; the work page hint on touch screens is `figHintTouch` (Previous / Next, not
arrow keys); no public text under 13px. Review notes and the owner's open "group B" questions (mono catalogue
numbers, ornaments, eyebrows, number of typefaces) are in the claude.ai project doc `claude/taste-review-2026-10-29.md`.

**Home page look: design B or the Poh-Chang design (owner's request, 2026-11-08).** `/admin` →
ตั้งค่าหอศิลป์ → "หน้าตาหน้าแรก" stores `home_design` (`b` default | `pohchang`), `home_mood` (`` | `mourning`)
and `logo_url` in the site settings (`functions/_lib/site.js`, validated, tested). The Poh-Chang design is the
"จ × เพาะช่าง" row of the design canvas (https://claude.ai/artifact/3nS9AKUFchQGMEs8ofpoCh): poster layout in the
colours and type of pohchang.rmutr.ac.th (lacquer #15110e, gold #c8a04a, vermilion #a51c1c, khoi #f5eddd;
Chonburi + Sarabun; gold teeth under the header). Same `index.html` and `lobby.js` as design B: extra parts are
`.pc-only` and `public/css/lobby-pohchang.css` restyles everything under `<html data-design="pohchang">`
(mourning: `data-mood="mourning"`, vermilion → dark brown). Design B must stay pixel-identical when not chosen
(checked 2026-11-08). `public/js/design-early.js` re-applies the last look before first paint (localStorage
`home-look`). `?design=pohchang[&mood=mourning]` previews a look without saving. Only the home page changes;
exhibition pages keep their own 7 themes. Seal: `logo_url` if set, else `public/img/pohchang-seal-gold.png` (owner's file 2026-11-08, recoloured gold #c8a04a on transparent, 256 px), in the header and as the footer mark (`--pc-logo`). The pause button and quieter screen-reader label exist only in the
Poh-Chang design (design B unchanged until the owner decides; see `claude/uiux-review-2026-10-30.md`).

**Bento and studio looks (owner, 2026-12-20; branch `home-bento-studio`).** From the design canvas rows "ช Bento" and
"ฌ ผนังสตูดิโอ" (https://claude.ai/artifact/3nS9AKUFchQGMEs8ofpoCh). `home_design` gains `bento`, `bento-pohchang`,
`studio`, `studio-pohchang` (one list in /admin; "-pohchang" = same layout in Poh-Chang colours, mourning tone applies).
Unlike B / Poh-Chang, these two **also restyle every exhibition page** (owner's choice): the exhibition's theme
colours, accent and heading font give way to the look (CSS custom properties overridden with !important on `html`
and on `[data-theme]` rooms). Shared code: `public/js/look.js` (parse / choose / set `<html data-design data-palette
data-mood>`), `design-early.js` (now also on exhibition.html, `<html data-page="exhibition">`). CSS:
`public/css/look-bento.css` (rounded tiles; hero = the hero section as a grid, .wall-row/.wall-side `display:
contents`) and `public/css/look-studio.css` (thin rules, mono labels, serif names; the slideshow is replaced by
`#st-wall`, three works from the same fair pick, built by `studioWall()` in lobby.js). Bento shows the pause button,
the seal + organiser and the stats (`.pc-only` parts). Room strips are hidden in both. `?design=<value>` previews a
look **for the browser tab** (sessionStorage `look-preview`, so exhibition pages opened from it show it too); close
the tab to end the preview. Fonts: Anuphan (bento), Noto Serif Thai + IBM Plex Mono (studio), Chonburi (Poh-Chang colours).
Bento's solid tiles always carry halftone dots that grow toward the bottom-right corner over a dark gradient
(owner 2026-12-21; `public/img/halftone-light.svg` / `halftone-gold.svg`, end of look-bento.css).

Endless loops on the home page (owner, 2026-11-12): (1) Poh-Chang design: the gold band of exhibition names under the
hero; (2) both designs: a strip of up to 12 works (not those already on the room's wall) under each room of "on view"
and "past" (needs ≥ 3 shown works). `fillLoop()` in lobby.js builds two identical halves (content repeated until a half
is wider than the screen) and CSS moves `.loop-track` by -50 % (`--loop-dur`; names ~60 px/s, works ~40 px/s).
Loops run only while on screen (IntersectionObserver adds `.running`; strip pictures load then, 400 px), hover pauses,
a tap pauses the name band, reduced motion keeps them still. Strip pictures get their box from `w`/`h`, which
`GET /api/exhibitions` now returns with each sample. lobby.css v=6, lobby-pohchang.css v=4, lobby.js v=13.

**Home page in three parts (owner, 2026-11-20; branch `home-sections`):** กำลังจัดแสดง / **เวิร์กช็อป / กิจกรรม** /
นิทรรศการที่ผ่านมา (the open-call band stays between them for ordinary exhibitions). `exhibitions.kind`
(`exhibition` default | `workshop`) and `workshop_starts_on` / `workshop_ends_on` (migration `0021_kind`), set in
`/manage/<slug>` → ข้อมูลนิทรรศการ → "ประเภทงาน". A workshop with status `open` and `on_view` off is listed only under
"เวิร์กช็อป / กิจกรรม" (`#ws`, `wsCard()` in lobby.js; not repeated under open calls): its cover (`hero_url`, uploaded in
the settings — owner: the admin uploads it) or a plain block, **never selection-round works**, the workshop days, venue,
and a label from `workshopPhase()` (exhibitions.js): call (application open → "สมัครเข้าร่วม" button) > during > after >
signing (acceptance page open; **the acceptance link is never shown on the home page — coordinators send it**, owner
2026-11-20) > selecting. Switching on "จัดแสดง" moves it to "กำลังจัดแสดง" (later: automatically on the opening day,
part F). Migration `0022_kind_workshops` (once, marker row) set kind = workshop for exhibitions already using roster / coordinators / acceptance (owner 2026-11-20). Archived workshops show a "เวิร์กช็อป" tag in "นิทรรศการที่ผ่านมา". Tests: `tests/workshop-phase.test.js`.
lobby.css v=7, lobby-pohchang.css v=5, lobby.js v=14, manage.js v=5. For an ordinary exhibition (kind `exhibition`) the workshop-only tools are hidden, data kept (owner 2026-11-20): manage page "รายชื่อศิลปิน / เลขที่" button, admin drawer coordinator box (with a hint), staff home "ศิลปินที่ฉันดูแล" for managers. Direct URLs still work.

### 6.8 Importing old events
`/admin` → "นำเข้างานจากระบบเดิม": preview (`step: preview`), then create a DRAFT exhibition and import in chunks of
40 (`step: create`, `step: chunk` with a double-send guard). Reads only the old site's public
`/api/submissions` and `/api/config`; images keep their old Cloudinary URLs (`image_file_id` empty so nothing is
ever deleted from old accounts); emails kept private, phones not imported.

### 6.10 Printed wall captions (ป้าย caption, owner's request 2026-10-26; live on `main` since 12d9e20)
`/manage/<slug>/captions` (link "พิมพ์ป้าย caption" on the manage page). Captions **9 × 5.5 cm, 10 per A4 portrait**
(2 × 5, grid at 15 mm left / 11 mm top), thin solid cut line round each caption; printed with the browser
(`window.print()`, `@page A4 margin 0` — tell users to print at 100 % / actual size).
**Layout (owner, 2026-10-26):** split left/right **30 : 70** (27 mm | 63 mm) with a thin vertical line; left = the
exhibition's **logo** (shown whole), right = details in this order: artist, country, title, technique (own line),
size · year (one line, owner 2026-10-26). Every field can be switched off; affiliation and flag are options, off by default. Languages chosen each
time (main + extras; an extra-language line is skipped when that text is empty).
Logo: uploaded once per exhibition on the captions page (`PUT /api/manage/:slug/caption-logo`, upload kind `logo` →
Cloudinary folder `<slug>/site`), stored in `exhibitions.caption_logo_url` / `caption_logo_file_id` (migration
`0014_caption_logo`; 0011/0012 belong to `catalog`, 0013 is on main).
**Design (owner, 2026-10-26, third round), saved with the exhibition** in `exhibitions.caption_settings` (JSON,
migration `0015_caption_settings`, `PUT /api/manage/:slug/caption-settings`, cleaned by `normalizeCaptionSettings()`
which the server and page share): languages, fields, **font size per field in pt** (artist / country / title /
technique·size·year; extra-language lines 80 %), **logo position** top / middle / bottom, **gradient templates**
built from the exhibition's theme colours (`THEME_COLORS` mirrors themes.css; accent override respected) — plain,
logo strip accent, logo strip deep→accent, soft whole, wall→white, rich whole, two theme colours — or **custom**
(area whole / logo / details, two colours, direction, text colour auto/dark/white). A template id follows the theme if
the theme changes later; custom stores its colours. Text colour "auto" is judged on the gradient's darkest end.
**Size unit** (setting `unit`: cm / mm / m / in, default cm): `withUnit()` appends it, in the caption's main language
(ซม. / cm / 厘米 …), only when the size text has numbers and no unit (x × * between numbers do not count as a unit).
**Background pictures** (owner, 2026-10-26): one for the logo part, one for the details part, uploaded on the page
(`PUT /api/manage/:slug/caption-bg { part: 'logo'|'body', file }`, columns `caption_bg_logo_url/_file_id`,
`caption_bg_body_url/_file_id`, migration `0016_caption_bg`). Shown full-cover (`object-fit: cover`) over the
colour/gradient with strength 10–100 % (settings `imgLogo`, `imgBody`). They are `<img>` elements, so they print even
with "background graphics" off; text colour on a picture is the user's choice (auto only judges the gradient).
Print-run choices (status filter, category, order, start slot, selection) stay in localStorage.
Also: automatic text shrink down to 65 % with a red frame on captions that still overflow. Users must turn on
"Background graphics" in the print dialog when a background is used. Text logic: `public/js/caption-text.js` (tested in `tests/captions.test.js`).

### 6.11 Report for the expert panel (รายงานสำหรับผู้ทรงคุณวุฒิ, owner's request 2026-11-12; branch `review-report`)
`/manage/<slug>/report` (button "รายงานสำหรับผู้ทรงฯ (PDF)" on the manage page). Read-only page, no new API or migration:
uses `GET /api/manage/:slug` and `/works?status=all`. Owner's choices (2026-11-12): a page in the back office,
**all submitted works** by default, **artist names and bios shown**, several works per page; then (20:30)
**A4 landscape, one artist per page**, so the PDF can also be shown on a screen.
Sheets are fixed 297 × 210 mm `.sheet` elements (`@page A4 landscape, margin 0`, page number in each sheet's footer):
cover (title + summary table categories × artists × works), then one page per artist per category, in category order
(list order, unknown categories, "ไม่ระบุกลุ่มงาน"). Artist page: strip "กลุ่มงานที่ n · name" + "ศิลปิน i / N ในกลุ่มนี้";
left 74 mm = academic title, name (+extra language), country/flag, affiliation, work count, bio; right = works grid by
count (`workGrid()`: 1–3 one row, 4 → 2×2, 5–6 → 3×2, more → 4 per row): image, No. through the whole report, status chip,
title, technique · size · year · sub-type, video link, concept (short = clamped lines / full / none).
**Thai / foreign artists (owner, 2026-11-13):** sheet after the cover (option `countries`, on by default): three boxes
(Thai artists, foreign artists, number of foreign countries) and the foreign countries ก–ฮ with flag, Thai + English
name, artists and works; counted over the whole report, each artist once (`countryStats()` in report-data.js);
40 countries per sheet in two columns; no country / old free text listed as its text or "ไม่ระบุประเทศ". report.js?v=2.
**Order (owner, 2026-11-12 20:53):** cover, then **each category on its own**: divider sheet (ใบคั่น: กลุ่มงานที่ n, names
in th/en/zh, counts) → checklist for that category → one page per artist. Options (all on by default): cover, divider,
checklist, and **work titles in the checklist**. Checklist (`checklistPages(section, { titles })`): by artist (#, name ·
country, number of works in merged cells); with titles one row + boxes ผ่าน / ไม่ผ่าน per work (No., title cut with …),
without titles one row + boxes per artist with its No. list. 20 rows per sheet, an artist's rows stay on one sheet
(split and marked "(ต่อ)" only if longer than a sheet), signature line (ลงชื่อ … ผู้ทรงคุณวุฒิ / วันที่) on every sheet.
Text in each `[data-fit]` part shrinks to 70 % to fit; still too long → red frame on screen + warning. The preview is
zoomed to the column width (`zoom`), reset to 1 for print. Print button waits for all images.
Options in localStorage `report:<slug>`. **Emails/phones are never in the report.** Logic: `public/js/report-data.js`
(tests/report.test.js).

### 6.12 Artist roster, artist numbers, selection-round works (owner's workshop process, 2026-11-14/17; branch `roster`)
The owner's 8-step workshop process (selection → invitation → acceptance → attendance → workshop → works → exhibition →
academic review) is planned in the claude.ai project doc `claude/workshop-process-2026-11-14.md` (all decisions so far).
This is part A of the build ("do it, leave the rest for later", owner 2026-11-17). Migration `0017_roster` (columns only):
- `artists.channel` 0 not set | 1 invited directly (e.g. National Artist) | 2 committee picks samples → expert panel |
  3 MOU partner | 4 self-applied → expert panel (opens after round 1; same panel, 3 of 5).
- `artists.roster` '' (not decided) | selected = **ผ่าน** | not_selected = **ไม่ผ่าน** (owner 2026-11-19: pass / not pass only, as two tick boxes per row — one at a time, neither = ยังไม่พิจารณา; "candidate" dropped). The table is split by result with tabs ยังไม่พิจารณา / ผ่าน / ไม่ผ่าน / ทั้งหมด (counts; ticking moves the row to the other tab with a toast; last tab remembered `roster:view`; first time: ยังไม่พิจารณา if any, else ผ่าน) — owner 2026-11-19 "แยกออกเป็นตาราง ผ่าน ไม่ผ่าน"; `withdrawn` (0/1) + `roster_note`.
- `artists.artist_no` = **เลขที่ศิลปิน**, 3 digits, unique per exhibition (checked in code). "รันเลขที่" (`planNumbers()`
  in `public/js/roster-logic.js`, tested): selected, not withdrawn, no number yet; **foreign first, by country (English
  name A–Z), then English name A–Z; Thai last by English name** (Thai name if no English); unknown nationality between.
  Given numbers never change; a withdrawn artist keeps theirs; later ones continue after the highest. Admin-only
  "ล้างเลขที่ทั้งหมด". Number editable per row (duplicate refused).
- `works.stage` 'exhibit' | **'selection' = selection-round samples, never public** (filtered in `PUBLIC_WORK_SQL`,
  `/api/exhibitions` samples/counts/cover, prev/next). The panel still sees them (status shown). Manage cards show
  "รอบคัดเลือก · ไม่เผยแพร่" and "ส่งผู้ทรงฯ" instead of "จัดแสดง".
- `exhibitions.submit_stage`: stage given to works sent through the public form (for channel 4 later).
Page `/manage/<slug>/roster` (link "รายชื่อศิลปิน / เลขที่"): stats, stage card (form stage select; "mark all current
works as selection" and back, confirmed by typing the slug), filters, bulk channel/status, per-row channel/status/number/
withdrawn/note (saved on change), delete (only artists with no works), add an artist by hand (duplicate-name warning, any
th/en name against any). **Work-group filter + sort (owner, 2026-11-19; first asked for technique, then "เปลี่ยนจากเทคนิคเป็นกลุ่มงาน"):** box
"กลุ่มงาน" filters by the categories of the artist's works (the exhibition's list, then other groups in use, then
"ไม่ระบุกลุ่มงาน"; only groups in use, with counts; an artist with works in several groups appears under each); box "เรียง"
= by number (default; no number = order added) or by artist name, remembered per browser (`roster:sort`). Column
"กลุ่มงาน" lists the groups of the artist's works (API `categories` per artist).
**Import from Excel (owner, 2026-11-17):** card "นำเข้ารายชื่อจาก Excel" on the roster page. Template
`public/templates/roster-template.xlsx` (sheet 1 = list with dropdowns for channel/status, sheet 2 = how to fill + examples;
channel and status per row, owner's choice). The browser reads the first sheet of .xlsx/.csv with no library
(`public/js/xlsx-read.js`: zip via DecompressionStream, XML by regex; tested on the template and `tests/fixtures/roster-import.xlsx`)
and posts the rows; the server finds the header (first of 10 rows with a name column; th/en spellings, "ไทย / English" headers,
`parseImport()` in `functions/_lib/roster.js`), maps countries with the importer's `matchCountry()` (+ 2-letter codes), and
returns a preview: ready / duplicate name (in the list or earlier in the file; skipped unless "เพิ่มอยู่ดี" is ticked) / error
(no name, unknown country, bad email, channel or status) — errors are never saved. Max 1000 rows; request body up to 1.5 MB
(`readJson(request, { max })`). Note: NFKC splits Thai ำ, so header spellings are normalised like the cells.
API `GET/POST /api/manage/:slug/roster` (actions add | set | number | clear_numbers | stage_all | import_preview | import),
`PUT/DELETE /api/manage/:slug/roster/:id`; all audited (no email/phone in the audit detail).
**Not done on purpose (owner decides):** marking the 20th's 321 works as selection, setting channel 2 / statuses for its
111 artists (round-1 voting still running), how an artist "passes" when several sample works are voted (per-row counts
"ผ่าน n/m" are shown; status is set by hand or in bulk). Parts B–G (acceptance page, coordinators, badges + QR, Excel,
new submission flow, catalogue/captions changes, round 2) wait — see the project doc.

### 6.13 Coordinators (ผู้ประสานงาน) (owner, 2026-11-19; branch `coordinators`)
Owner: every artist has one coordinator who contacts them and must see whether the artist has signed the acceptance on
the website after the invitation was sent; coordinators have their own accounts, set by the admin; notices on the page only.
Migration `0018_coordinators` (columns only): `exhibition_members.member_role` 'manager' (as before, default for old rows)
| 'coordinator'; `artists.coordinator_id` (user id, one per artist), `notified_at` / `notified_by`, `accepted_at` /
`accepted_by` ('' | self | coordinator | friend — filled by the acceptance page, part B, not built yet).
- **Managers can coordinate artists too** (owner 2026-11-20): `coordinatorsOf()` / `coordinatorOf()` accept members with role coordinator or manager (labelled "(ผู้ดูแล)"; in the admin drawer a ticked manager's coordinator box is ticked and locked with "เป็นผู้ดูแลอยู่แล้ว จึงเป็นผู้ประสานงานด้วย" — the owner could not see both roles before); artists keep their link while the person is any member; the staff home shows managers both "ศิลปินที่ฉันดูแล" and "จัดการ".
- Access: `memberRole()` / `requireCoordinator()` in `functions/_lib/exhibitions.js`. **`canManage()` now needs
  member_role 'manager'**, so coordinators never reach `/api/manage/*`; they get `/api/coord/:slug` (GET selected artists
  with contact details + progress; POST `{ artist_id, notified }` = "แจ้งแล้ว" with date and who, or undo). Admins and
  managers may use it too.
- Admin: exhibition drawer has "ผู้ประสานงานของนิทรรศการนี้" (`coordinator_user_ids`; removing one clears their artists'
  link). Manager memberships (`staff_user_ids`, user editor `exhibition_slugs`) only replace manager rows; a person ticked as
  both becomes a manager. User list shows "ผู้ประสานงาน: …". Topbar shows "(ผู้ประสานงาน)"; login sends a coordinator of one
  exhibition to `/coord/<slug>`; the staff home links coordinators to it.
- Page `/coord/<slug>` "ศิลปินที่ฉันดูแล": **every artist, all results** (owner 2026-11-20 "ให้ผู้ดูแลเห็นสถานะทุกอย่าง"; tabs ทั้งหมด / ผ่าน / ยังไม่พิจารณา / ไม่ผ่าน, column ผลการคัดเลือก; "แจ้งแล้ว" and the notified/signed state only for ผ่าน; withdrawn struck through); filter mine / all / one
  coordinator / none, state (ยังไม่แจ้ง / แจ้งแล้ว รอลงนาม / ลงนามแล้ว), search; stats; email/phone links; button "แจ้งแล้ว";
  green notice "ลงนามตอบรับใหม่ n ท่าน ตั้งแต่เข้ามาครั้งก่อน" (last visit kept in localStorage `coord:seen:<slug>`).
- Roster page: column "ผู้ประสานงาน" (select + progress), bulk set, summary table per coordinator (owner 2026-11-20: ดูแลทั้งหมด; ผ่าน / ไม่ผ่าน / รอพิจารณา / ถอนตัว, which add up to the total;
  then for passed artists ยังไม่แจ้ง / แจ้งแล้ว รอลงนาม / ลงนามแล้ว; rows for closed accounts and for none), link "หน้าผู้ประสานงาน"; Excel import column "ผู้ประสานงาน / Coordinator" (name or email of a coordinator of
  the exhibition; unknown = error row).
- Admin may set a user's password (owner, 2026-11-19 "admin ตั้งรหัสบัญชีเข้าใช้ของผู้ดูแลศิลปินได้"): new-user form "รหัสผ่าน (ไม่บังคับ)" and user editor "หรือตั้งรหัสผ่านใหม่เอง" (≥10 characters, `v.password`), with "ให้เปลี่ยนรหัสผ่าน…" ticked by default (`must_change`); the typed password is never sent back; setting it signs the user out. Empty = temporary password as before.
- **Admins can view passwords** (owner chose option 3 on 2026-11-19 after the risks were explained: recoverable copies, password reuse). Migration `0019_password_view`: `users.password_enc` = AES-GCM copy (`sealPassword()` with APP_ENCRYPTION_KEY; '' if the key is missing) written on create, reset, admin-set and the user's own change; the PBKDF2 hash still signs people in. `GET /api/admin/users/:id` returns it, every view audited (`user.view_password`). User editor: "ดูรหัสผ่าน". The change-password form tells users the admin can see it. Accounts from before have no copy until the password is set again.
- Delete an account (owner, 2026-11-19 "ใช้วิธีลบบัญชีเลย"): user editor → "ลบบัญชีนี้" (type the email to confirm); `DELETE /api/admin/users/:id`, not yourself, not the last admin; removes sessions + memberships, sets their artists' coordinator to none (notified date stays).
- Preview note: preview shares the production D1. Until this is merged, production code treats any membership as manager,
  so do not create coordinators before merging.

### 6.14 Acceptance page (ลงนามตอบรับ) (owner, 2026-11-14/20; branch `acceptance`)
Owner: coordinators tell the artists to sign on the website; one form for everyone (the 20th "Invitation Reply Form");
search by name, no personal link; anyone may fill it in and the system records who (self / coordinator / friend);
signature = typed name + tick; English first, also Thai and Chinese; open until the closing day (20th: 15 Dec 2026).
2026-11-20: the artist's corrected values are used at once (staff see what changed); no home address, a "contact address"
(workplace / university is fine); peer review YES/NO is answered in the form.
- Migration `0020_acceptance`: `exhibitions.accept_open`, `accept_closes_on` ('YYYY-MM-DD', open to the end of that day,
  Bangkok); table `acceptances` (one row per artist: `data` JSON of the form, `before` = staff values before the first
  reply, `changes` = [{field, from, to, at}], `signed_name`, `filled_by`, `times`).
- `functions/_lib/acceptance.js`: window, validation (`parseReply`), `coreUpdate` (blank email / phone / native name = keep),
  masking. Signable = `roster='selected' AND withdrawn=0`. The page works for a draft exhibition while the switch is on.
- Public (first version, see the next point): `/accept/<slug>` (`accept.html`, `js/accept.js`, `css/accept.css`, i18n keys `ac*`); API `/api/x/:slug/accept`
  (`?q=` name search, ≤8, rate-limited), `/ticket` (Turnstile, ticket scoped `<slug>#accept`), `/upload-auth` (artist
  photo), `/:id` GET (prefill; email/phone only masked; a previous reply is never returned) and POST (sign; again until
  closing = replaces the reply, `times`+1). Photo required if none on file; ≥5 MP checked in the browser and the server.
  Saving updates the artist row (name_en, name_th, email, phone, nationality, affiliation, avatar), sets `accepted_at`
  (first time) and `accepted_by` = filled_by.
- Back office: roster page card (switch, closing date, link + copy, signed count), "แบบตอบรับ" dialog
  (`js/acceptance-view.js`, API `/api/coord/:slug/acceptance/:id`, any admin/manager/coordinator) with "ศิลปินแก้ข้อมูล";
  coordinator page shows the link and the dialog.
- Number and name only (owner 2026-11-20, later): numbers are given (roster button) **before** the invitation letter;
  search by number ("015", "15") or name; the form shows only number + name (name editable) and the artist records
  everything else (email required; nationality, photo chosen by the artist; blank phone / affiliation keep staff data).
  Nothing else of the artist record is returned publicly (no masked email/phone, no photo).
- **Register first, numbers after (owner 2026-12-03, replaces the line above):** artists sign without a number,
  searching by name (number search still works once numbers exist; the hint mentions only the name). After the signing
  closes, the roster button numbers only artists who are ผ่าน, not withdrawn **and signed** (`accepted_at`;
  `needsNumber()` in `roster-logic.js`). Late signers (coordinator fills in later, channel 4) get the next numbers at the
  end when the button is pressed again; numbers given never change.
- **Access code (owner 2026-12-03, option 1 of 3: one code per exhibition; 20th = "pc20"):** `exhibitions.accept_code`
  (migration 0023, '' = no code). Set in the roster card "หน้าลงนามตอบรับ"; shown there and on `/coord/<slug>` to copy
  for the artists. The public page asks for it first (kept in sessionStorage for the tab); every public call sends it
  (`?code=` on GET search / artist, `code` in the POST body and upload-auth) and `requireCode()` answers 403
  `{ needCode }` when wrong. Case and spaces ignored. Wrong tries limited to 30 / hour / IP. Not a password: anyone who
  has the invitation can still sign for someone else (options 2 personal code / 3 email code were offered, not chosen).
- Catalogue artwork (owner 2026-11-20): one earlier artwork per artist, required — title, technique, size, year, optional
  concept, image ≥ 5 MP (Cloudinary folder `work`). Kept in `acceptances.data.work` (with image_url / file id / px), not
  as a `works` row, so it never reaches reviewers or public pages; the catalogue step (part F) reads it from there.
  Signing again without a new image keeps the earlier one. Selection-round works are not offered (they are never public).
  The 7 notes (dates, fees, airports) are 20th-specific text in i18n.js.

### 6.15 Selection result report (รายงานผล ผ่าน / ไม่ผ่าน) (owner, 2026-12-03; branch `selection-report`)
`/manage/<slug>/selection-report` (buttons "รายงานผล ผ่าน / ไม่ผ่าน" on the manage page — workshops only — and on the roster
page). Read-only, no new API or migration: `GET /api/manage/:slug` + `/roster` (managers). Owner's choices (2026-12-03):
**A4 print / PDF**, **pass + not pass**, then (same day) **also the artists not considered yet** (third part, grey; can be switched off; own column in the cover table), **split by category**, columns
**category and channel** (number, country, channel can be switched off). A4 **portrait** (a list). Cover: counts ผ่าน /
ไม่ผ่าน / พิจารณาแล้ว (+ ยังไม่พิจารณา), table per category, notes (channels, date, withdrawn among passed). Then part
"ศิลปินที่ผ่านการพิจารณา" (green) and "ศิลปินที่ไม่ผ่านการพิจารณา" (red), each from a new sheet, a heading per category,
rows # · เลขที่ (pass part only) · name (Thai with academic title, English below) · country with flag · channel ·
ผู้ประสานงาน (owner, same day; name only, from the roster's coordinator list, "—" when none).
Passed sorted by artist number, no number → by name. An artist with works in two categories is listed in both, totals
count once. Filter by channel (2/4 = expert panel, 1/3 = admin ticks). Optional signature lines at the end. Sheets are
filled in the browser by measuring (a row that does not fit moves to the next sheet with "(ต่อ)" and the table head;
headings stay with their first row). Options in localStorage `selection-report:<slug>`. Logic:
`public/js/selection-report-data.js` (tests/selection-report.test.js). No email/phone in the report.

## 7. API (all JSON; writes require same-origin)

| Route | Who | Purpose |
|---|---|---|
| `GET /api/exhibitions` | public | lobby list (status open/archived) with counts and cover |
| `GET /api/x/:slug`, `GET /api/x/:slug/works/:id` | public | exhibition + shown works; one work with prev/next |
| `POST /api/x/:slug/ticket`, `upload-auth`, `submit` | public | submission flow (6.1) |
| `GET /api/config` | public | site name, Turnstile site key |
| `GET /api/site`, `GET/PUT /api/admin/site` | public / admin | home hero text + footer details |
| `POST /api/auth/login`, `logout`, `GET me`, `POST password` | users | session auth, forced first password change |
| `/api/admin/users[/id]`, `/api/admin/exhibitions[/id]` | admin | users (incl. DELETE), create exhibition, slug/status/staff/coordinators |
| `POST /api/admin/import` | admin | old-event import (6.8) |
| `/api/coord/:slug` | coordinators, managers, admins | selected artists + "แจ้งแล้ว" |
| `/api/manage/:slug` (+ `roster`, `roster/:id`, `works`, `works/:id`, `techniques`, `reviewers`, `reviewers/:id`, `results`, `storage`, `hero`, `upload-auth`) | staff of that exhibition | settings, screening, panel, results, Cloudinary |
| `GET/POST /api/review/:token[/vote]` | reviewer link | review works, vote |
| `GET /api/dev/placeholder` | dev only | fake image when `DEV_FAKE_STORAGE=1` |

## 8. Security model (keep it)

PBKDF2-SHA256 100k (Workers cap); 5 failed logins → 15 min lock; bootstrap admin only while `users` is empty;
HttpOnly SameSite=Lax cookie; same-origin check on every `/api` write; every manage query filters by
`exhibition_id`; Cloudinary API secret AES-GCM-encrypted with `APP_ENCRYPTION_KEY` and never returned; output
always escaped with `esc()` (no raw HTML from data); CSP in `_middleware.js` (images only from self, data:, blob:,
res.cloudinary.com); reviewer tokens hashed; public responses never include email/phone/votes.

## 9. Develop, test, deploy

```bash
npm install
cp .dev.vars.example .dev.vars          # fake storage, local bootstrap admin
npm run db:init:local                   # or start with 0001 only and let migrate.js upgrade it
npm run dev                             # http://localhost:8790
npm test                                # 23 unit tests
```
- Deploy = push to `main` (Cloudflare Git integration). Check the "Cloudflare Pages" check run on the commit
  (`gh api repos/surachaiaiudo-cpu/pohchang-art-gallery/commits/<sha>/check-runs`).
  "Retry deployment" in the dashboard rebuilds the OLD commit: push a new commit instead.
- After changing CSS, bump `?v=` on the `<link>` tags of the pages that use it (current: v=7 on public pages).
- End-to-end checks were done with Playwright against `wrangler pages dev` (fake storage, a stand-in old site for
  imports, a Thai `locale` because the UI follows the browser language). Chromium: `/opt/pw-browsers/chromium`.
- Limits to respect: D1 max 100 bound parameters per statement (chunk at 90); free Workers ~50 D1 queries per
  request (bulk work goes in chunks or `json_each`); Cloudinary free 10 MB / 25 MP per image, 25 credits/month.

## 10. Backlog (not started)

Catalogue designer / PDF, catalogue library, 3D gallery, Excel import, account-wide Cloudinary quota check,
copying old-event images into the new Cloudinary account, English/Chinese back office.

## 11. Old system (still live, do not break it)

Repo https://github.com/surachaiaiudoartexhibition/artexhibition — one Pages project + D1 per event, Git-connected.
Sites: https://sirikit.pages.dev (100 works), https://18pohchangartworkshop.pages.dev (152 works), master portal
https://artexhibition.pages.dev. Its own `AGENT_HANDOFF.md` has the rules (never re-create D1/Pages, never run
`sync-all` on the full dataset). Artist emails are public in its API **by the organiser's decision**; the owner chose
on 2026-10-20 to keep it that way.

### New-exhibition wizard and checklist (owner, 2026-12-22; branch `setup-wizard`)
"＋ เปิดนิทรรศการใหม่" in /admin opens a wizard (`public/js/wizard.js`): kind first (open call / showcase / workshop /
import), then questions for that kind, then name, slug and theme. It creates the exhibition (draft) and saves the answers'
settings (kind, dates, accepting, max works, submit_stage, review panel, accept_closes_on, `*` / `**` category lines).
The answers go to `exhibitions.setup` (JSON, migration 0025_setup). The manage page then shows a checklist
(`public/js/setup-checklist.js`, tests in tests/setup-checklist.test.js): items tick themselves from the data, and three are
ticked by hand (`setup.done`). Links use `#settings:<part id>`. Owner: checklist only for exhibitions made through the wizard.
