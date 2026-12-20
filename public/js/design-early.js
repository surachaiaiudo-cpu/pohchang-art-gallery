// Runs before the first paint: puts back the look chosen in /admin last time (or this tab's preview), so a
// returning visitor does not see design B flash before the page script reads the settings. See look.js.
// On exhibition pages (<html data-page="exhibition">) only the Bento and studio looks apply.
try {
  const root = document.documentElement;
  const d = JSON.parse(sessionStorage.getItem('look-preview') || 'null') || JSON.parse(localStorage.getItem('home-look') || '{}');
  const v = String(d.design || 'b');
  const design = v.split('-')[0];
  const palette = v === 'pohchang' || v.endsWith('-pohchang');
  const onPage = root.dataset.page !== 'exhibition' || design === 'bento' || design === 'studio';
  if (onPage && ['pohchang', 'bento', 'studio'].includes(design)) {
    root.dataset.design = design;
    if (palette) root.dataset.palette = 'pohchang';
    if (palette && d.mood === 'mourning') root.dataset.mood = 'mourning';
  }
} catch { /* storage blocked: the page script still applies the look */ }
