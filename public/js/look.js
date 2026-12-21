// The gallery look chosen in /admin → ตั้งค่าหอศิลป์ → หน้าตาหน้าแรก (home_design), shared by the home page
// and the exhibition pages.
//   'b'                 design B (2026-10-29), home page only
//   'pohchang'          poster design in Poh-Chang Academy colours (2026-11-08), home page only
//   'bento[-pohchang]'  rounded tiles (2026-12-20), home page and exhibition pages
//   'studio[-pohchang]' works hung on a studio wall (2026-12-20), home page and exhibition pages
// "-pohchang" = the same layout in Poh-Chang colours (lacquer, gold, vermilion). The mourning tone applies to
// every look in Poh-Chang colours.
// <html data-design="pohchang|bento|studio" data-palette="pohchang" data-mood="mourning">.
// ?design=<value>[&mood=mourning] previews a look without changing the setting; the preview lasts for this browser
// tab (sessionStorage), so the exhibition pages opened from the previewed home page show it too.
// The look is remembered (localStorage) so design-early.js can put it back before the first paint.
const TEXTURES = ['glow', 'dots', 'thai', 'wave', 'halftone'];
const VALUES = ['b', 'pohchang', 'bento', 'bento-pohchang', 'studio', 'studio-pohchang'];

export function parseLook(value, wantMood) {
  const v = VALUES.includes(value) ? value : 'b';
  const design = v.split('-')[0];
  const palette = v === 'pohchang' || v.endsWith('-pohchang') ? 'pohchang' : '';
  const mood = palette && wantMood === 'mourning' ? 'mourning' : '';
  return { value: v, design, palette, mood };
}

// The look to show: a preview in the address (kept for the tab) or the one in this tab's preview, else the setting.
export function chosenLook(site) {
  const q = new URLSearchParams(location.search);
  let preview = null;
  if (VALUES.includes(q.get('design'))) {
    preview = { design: q.get('design'), mood: q.get('mood') || '' };
    try { sessionStorage.setItem('look-preview', JSON.stringify(preview)); } catch { /* ignore */ }
  } else {
    try { preview = JSON.parse(sessionStorage.getItem('look-preview') || 'null'); } catch { preview = null; }
  }
  const look = preview ? parseLook(preview.design, preview.mood) : parseLook(site.home_design, site.home_mood);
  look.preview = !!preview;
  return look;
}

// Sets the attributes on <html>. homeOnly looks (design B, Poh-Chang) leave the exhibition pages alone.
export function setLook(look, { page = 'home' } = {}) {
  const root = document.documentElement;
  const show = page === 'home' || look.design === 'bento' || look.design === 'studio';
  const set = (k, val) => { if (show && val) root.dataset[k] = val; else delete root.dataset[k]; };
  set('design', look.design === 'b' ? '' : look.design);
  set('palette', look.palette);
  set('mood', look.mood);
  // Pattern samples for the Bento look (owner 2026-12-21): ?texture=glow|dots|thai|wave, kept for this tab.
  const q = new URLSearchParams(location.search).get('texture');
  let tex = '';
  try { if (q !== null) sessionStorage.setItem('look-texture', q); tex = sessionStorage.getItem('look-texture') || ''; } catch { tex = q || ''; }
  if (show && look.design === 'bento' && TEXTURES.includes(tex)) root.dataset.texture = tex; else delete root.dataset.texture;
  if (!look.preview) try { localStorage.setItem('home-look', JSON.stringify({ design: look.value, mood: look.mood })); } catch { /* ignore */ }
}

export const isTileLook = () => ['bento', 'studio'].includes(document.documentElement.dataset.design);
