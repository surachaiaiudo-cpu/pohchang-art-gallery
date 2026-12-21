import { api, esc, img, srcset, applyTheme, paras, badgeHtml, slugFromPath, icons, loadFonts } from './core.js';
import { t, pick, pickOther, fmtDate, fmtTime, catName, catLabel, techName, techniqueLabel, applyStatic, mountSwitcher, localError, locale } from './i18n.js';
import { chosenLook, setLook } from './look.js';
import { countryName, flagImg, flagUrl, flagEmoji, canShowFlagEmoji, isCountryCode } from './countries.js';

applyStatic();
mountSwitcher(document.getElementById('lang'));

const slug = slugFromPath(1);
const $ = (id) => document.getElementById(id);
// Filters live in the address (?cat=&tech=&country=&q=&sort=&show=endorsed) so a filtered view can be shared.
const NO_COUNTRY = '-';
const params = new URLSearchParams(location.search);
const state = {
  ex: null, works: [], filter: params.get('show') === 'endorsed' ? 'endorsed' : 'all', q: params.get('q') || '',
  cat: params.get('cat') || '', tech: params.get('tech') || '', country: params.get('country') || '',
  sort: ['artist', 'title'].includes(params.get('sort')) ? params.get('sort') : 'order'
};
const countryOf = (w) => (isCountryCode(w.nationality) ? w.nationality : NO_COUNTRY);

function syncUrl() {
  const p = new URLSearchParams();
  if (state.filter === 'endorsed') p.set('show', 'endorsed');
  for (const k of ['cat', 'tech', 'country', 'q']) if (state[k].trim()) p.set(k, state[k].trim());
  if (state.sort !== 'order') p.set('sort', state.sort);
  const qs = p.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
}

function heroHtml(ex, works) {
  const sub = ex.submission || {};
  const dates = ex.starts_on ? `${fmtDate(ex.starts_on)}${ex.ends_on ? ` – ${fmtDate(ex.ends_on)}` : ''}` : '';
  const subtitle = pick(ex, 'subtitle');
  const other = pickOther(ex, 'title');
  const artists = new Set(works.map((w) => w.artist_id)).size;
  // Breadcrumb to the home page section this exhibition is listed in (on view first, then open call).
  const section = ex.status === 'archived' ? `<a href="/#past">${esc(t('pastTitle'))}</a>`
    : ex.on_view ? `<a href="/#now">${esc(t('navNow'))}</a>`
    : sub.open ? `<a href="/#call">${esc(t('navCall'))}</a>` : '';
  // Design B (2026-10-29): the name large on the exhibition's wall, then one plain line that says
  // what is here (works, artists, place, dates); no small labels over big numbers.
  const summary = [t('nWorks', { n: works.length }), t('nArtists', { n: artists }), ex.venue, dates].filter(Boolean).join(' · ');
  const call = sub.open && ex.submission_closes_at
    ? t('closesOn', { d: `${fmtDate(ex.submission_closes_at)} · ${fmtTime(ex.submission_closes_at)}` })
    : sub.phase === 'ended' ? t('callEnded')
    : sub.phase === 'upcoming' && ex.submission_opens_at ? t('callUpcoming', { d: `${fmtDate(ex.submission_opens_at)} · ${fmtTime(ex.submission_opens_at)}` }) : '';
  return `
    <div class="hero-main">
      <nav class="crumbs" aria-label="breadcrumb"><a href="/">${esc(t('siteName'))}</a>${section ? `<span aria-hidden="true">/</span>${section}` : ''}</nav>
      <h1>${esc(pick(ex, 'title'))}</h1>
      ${other ? `<p class="ex-other">${esc(other)}</p>` : ''}
      ${subtitle ? `<p class="subtitle">${esc(subtitle)}</p>` : ''}
      <p class="ex-summary">${esc(summary)}</p>
      ${call ? `<p class="ex-call">${sub.open ? `<strong>${esc(t('openCall'))}</strong> · ` : ''}${esc(call)}</p>` : ''}
      ${sub.open ? `<a class="btn btn-lg" href="/e/${encodeURIComponent(ex.slug)}/submit">${esc(t('submitCta'))} ${icons.arrowRight}</a>` : ''}
    </div>
    ${ex.hero_url ? `<div class="hero-side"><figure class="hero-image"><img src="${esc(img(ex.hero_url, 1200))}" alt=""></figure></div>` : ''}`;
}

function cardClass(w, i) {
  if (state.ex.layout !== 'salon' || !w.image_width || !w.image_height) return '';
  const r = w.image_width / w.image_height;
  if (r > 1.45 && i % 3 === 0) return 'wide';
  if (r < 0.75 && i % 2 === 0) return 'tall';
  return '';
}

function visible() {
  const q = state.q.trim().toLowerCase();
  const list = state.works.filter((w) =>
    (state.filter === 'all' || w.endorsed) && (!state.cat || w.category === state.cat) &&
    (!state.tech || w.technique_group === state.tech) && (!state.country || countryOf(w) === state.country) &&
    (!q || [w.title_th, w.title_en, w.title_zh, w.artist_name_th, w.artist_name_en, w.artist_name_zh].some((x) => (x || '').toLowerCase().includes(q))));
  const by = (f) => (a, b) => (f(a) || '').localeCompare(f(b) || '', locale);
  if (state.sort === 'artist') list.sort(by((w) => pick(w, 'artist_name')));
  if (state.sort === 'title') list.sort(by((w) => pick(w, 'title')));
  return list;
}

function renderWorks() {
  const list = visible();
  const el = $('works');
  if (!list.length) {
    el.innerHTML = state.works.length
      ? `<div class="empty"><p>${esc(t('noMatch'))}</p><button type="button" class="btn btn-ghost" id="clear-filters">${esc(t('clearFilters'))}</button></div>`
      : `<p class="empty">${esc(t('noWorks'))}</p>`;
    return;
  }
  const label = pick(state.ex, 'badge_label');
  const cats = state.ex.categories;
  const cards = list.map((w, i) => {
    const title = pick(w, 'title'), name = pick(w, 'artist_name');
    const meta = [catLabel(cats, w), techniqueLabel(state.ex.techniques, w), w.dimensions].filter(Boolean).join(' · ');
    return `<a class="work-card ${cardClass(w, i)}" href="/e/${encodeURIComponent(slug)}/work/${w.id}">
      <div class="frame">
        <img src="${esc(img(w.image_url, 600))}" ${srcset(w.image_url) ? `srcset="${esc(srcset(w.image_url))}" sizes="(min-width: 900px) 25vw, 50vw"` : ''}
             alt="${esc(t('by', { title, artist: name }))}" loading="lazy"
             ${w.image_width ? `width="${w.image_width}" height="${w.image_height}"` : ''}>
        ${w.endorsed ? badgeHtml(label) : ''}
      </div>
      <div class="label">
        <span class="no">No. ${w.no}</span>
        <p class="title">${esc(title)}</p>
        <p class="artist">${flagImg(w.nationality, { alt: countryName(w.nationality, locale) }, esc)}${esc([w.academic_title_th, name].filter(Boolean).join(' '))}</p>
        ${meta ? `<p class="meta">${esc(meta)}</p>` : ''}
      </div>
    </a>`;
  });
  el.innerHTML = state.ex.layout === 'masonry' ? masonry(list, cards) : cards.join('');
}

// Masonry keeps reading order across the rows: each work goes into the column that is shortest so
// far (heights estimated from the stored image size), so No. 001, 002, 003 … run left to right
// instead of down the first column (CSS columns did that: No. 001 sat beside No. 049).
function masonryCols() {
  const w = $('works').clientWidth || innerWidth;
  return Math.max(1, Math.min(4, Math.floor((w + 32) / (260 + 32))));
}
function masonry(list, cards) {
  const n = masonryCols();
  const cols = Array.from({ length: n }, () => ({ h: 0, html: [] }));
  list.forEach((w, i) => {
    const c = cols.reduce((a, b) => (b.h < a.h - 1 ? b : a));
    c.html.push(cards[i]);
    c.h += (w.image_width && w.image_height ? w.image_height / w.image_width : 1) + 0.45; // + the label
  });
  state.masonryCols = n;
  return cols.map((c) => `<div class="mcol">${c.html.join('')}</div>`).join('');
}
addEventListener('resize', () => {
  if (state.ex && state.ex.layout === 'masonry' && state.masonryCols && masonryCols() !== state.masonryCols) renderWorks();
});

// Technique filter: groups that have works, in the exhibition's order. Works whose technique a
// curator has not confirmed yet only show under "all".
function fillTechniques(ex) {
  const n = (g) => state.works.filter((w) => w.technique_group === g).length;
  const order = (ex.techniques || []).map((x) => x.name);
  const used = [...new Set(state.works.map((w) => w.technique_group).filter(Boolean))]
    .sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  const useful = used.length > 1 || (used.length === 1 && n(used[0]) < state.works.length);
  $('tech').hidden = !useful;
  $('tech').innerHTML = `<option value="">${esc(t('allTechniques'))}</option>${used.map((g) => `<option value="${esc(g)}">${esc(techName(ex.techniques, g))} (${n(g)})</option>`).join('')}`;
  if (!used.includes(state.tech)) state.tech = '';
}

// Country filter: only countries with works, by name in the visitor's language, with a flag
// (inside the list where the system draws flag emoji, otherwise beside it) and a count.
let emojiFlags = false;
function fillCountries() {
  const counts = {};
  for (const w of state.works) counts[countryOf(w)] = (counts[countryOf(w)] || 0) + 1;
  const codes = Object.keys(counts).filter((c) => c !== NO_COUNTRY)
    .sort((a, b) => countryName(a, locale).localeCompare(countryName(b, locale), locale));
  const options = codes.length + (counts[NO_COUNTRY] ? 1 : 0);
  $('country-wrap').hidden = options < 2;
  emojiFlags = canShowFlagEmoji();
  $('country').innerHTML = `<option value="">${esc(t('allCountries'))}</option>${codes.map((c) =>
    `<option value="${c}">${emojiFlags ? `${flagEmoji(c)} ` : ''}${esc(countryName(c, locale))} (${counts[c]})</option>`).join('')}${counts[NO_COUNTRY] ? `<option value="${NO_COUNTRY}">${esc(t('noCountry'))} (${counts[NO_COUNTRY]})</option>` : ''}`;
  if (!(state.country in counts)) state.country = '';
}

function showCountryFlag() {
  const url = emojiFlags ? '' : flagUrl(state.country);
  $('country-flag').hidden = !url;
  $('country-wrap').classList.toggle('has-flag', !!url);
  if (url) $('country-flag').src = url;
}

function restoreControls(usedCats) {
  if (!usedCats.includes(state.cat)) state.cat = '';
  $('cat').value = state.cat;
  $('tech').value = state.tech;
  $('country').value = state.country;
  $('sort').value = state.sort;
  $('q').value = state.q;
  if (state.filter === 'endorsed' && $('f-endorsed').hidden) state.filter = 'all';
  document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === state.filter)));
  showCountryFlag();
  syncUrl();
}

async function main() {
  try {
    const data = await api(`/api/x/${encodeURIComponent(slug)}`);
    if (data.redirectTo) { location.replace(`/e/${encodeURIComponent(data.redirectTo)}`); return; }
    const ex = data.exhibition;
    state.ex = ex;
    // Catalogue numbers follow the exhibition's own order, whatever the visitor sorts by.
    state.works = data.works.map((w, i) => ({ ...w, no: String(i + 1).padStart(3, '0') }));
    applyTheme(ex);
    applySiteLook();
    document.title = pick(ex, 'title');
    $('hero').innerHTML = heroHtml(ex, state.works);
    const statement = pick(ex, 'statement');
    $('statement').innerHTML = statement ? `<div class="statement">${paras(statement)}</div>` : '';
    $('ex-nav').innerHTML = `
      <a href="#works">${esc(t('works'))}</a>
      ${ex.submission && ex.submission.open ? `<a href="/e/${encodeURIComponent(slug)}/submit">${esc(t('submit'))}</a>` : ''}`;
    const nEnd = state.works.filter((w) => w.endorsed).length;
    $('n-all').textContent = `(${state.works.length})`;
    $('n-end').textContent = `(${nEnd})`;
    $('f-endorsed').hidden = nEnd === 0;
    // Category filter: only categories that have shown works, in the exhibition's order.
    const used = [...new Set(state.works.map((w) => w.category).filter(Boolean))];
    const order = (ex.categories || []).map((c) => c.name);
    used.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
    $('cat').hidden = used.length < 2;
    $('cat').innerHTML = `<option value="">${esc(t('allCategories'))}</option>${used.map((n) => `<option value="${esc(n)}">${esc(catName(ex.categories, n))} (${state.works.filter((w) => w.category === n).length})</option>`).join('')}`;
    fillTechniques(ex);
    fillCountries();
    restoreControls(used);
    renderWorks();
  } catch (e) {
    $('hero').innerHTML = `<div class="hero-main"><h1>${esc(t('notFoundEx'))}</h1><p class="muted">${esc(localError(e.message))}</p><a class="btn btn-ghost" href="/">${esc(t('backGallery'))}</a></div>`;
  }
}

// The gallery look chosen in /admin (look.js): the Bento and studio looks restyle every exhibition page in one
// system (owner, 2026-12-20); with design B or the Poh-Chang design the page keeps the exhibition's own theme.
async function applySiteLook() {
  try {
    const { site } = await api('/api/site');
    const look = chosenLook(site || {});
    setLook(look, { page: 'exhibition' });
    // The college seal (or the logo set in /admin) in the header, as on the home page (owner 2026-12-21).
    const seal = (site && site.logo_url) || '/img/pohchang-seal-gold.png';
    document.documentElement.style.setProperty('--pc-logo', `url("${seal.replace(/["\\\n]/g, '')}")`);
    if (look.design === 'bento') loadFonts(['Anuphan']);
    if (look.design === 'studio') loadFonts(['Noto Serif Thai', 'IBM Plex Mono']);
    if (look.palette && look.design !== 'pohchang') loadFonts(['Chonburi']);
  } catch { /* the exhibition's own theme stays */ }
}

const update = () => { syncUrl(); renderWorks(); };
document.addEventListener('click', (e) => {
  if (e.target.closest('#clear-filters')) {
    Object.assign(state, { filter: 'all', cat: '', tech: '', country: '', q: '' });
    restoreControls([]);
    renderWorks();
    return;
  }
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  state.filter = b.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  update();
});
$('cat').addEventListener('change', (e) => { state.cat = e.target.value; update(); });
$('tech').addEventListener('change', (e) => { state.tech = e.target.value; update(); });
$('country').addEventListener('change', (e) => { state.country = e.target.value; showCountryFlag(); update(); });
$('sort').addEventListener('change', (e) => { state.sort = e.target.value; update(); });
$('q').addEventListener('input', (e) => { state.q = e.target.value; update(); });
main();
