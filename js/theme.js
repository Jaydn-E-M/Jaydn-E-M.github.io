/* Theme toggle and print helper, shared by every page.
   The theme follows the system until the visitor picks one; the pick is kept
   in this browser's localStorage under "theme". No cookies, no network. */
(() => {
  'use strict';

  const root = document.documentElement;
  const button = document.querySelector('#theme-toggle');
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
  const COLOURS = { light: '#f2f3ef', dark: '#101d21' };

  const current = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');

  function show() {
    const theme = current();
    const next = theme === 'dark' ? 'light' : 'dark';
    if (button) {
      button.textContent = next === 'dark' ? 'Dark theme' : 'Light theme';
      button.setAttribute('aria-label', `Switch to the ${next} theme`);
    }
    if (root.dataset.theme) metas.forEach(meta => meta.setAttribute('content', COLOURS[theme]));
  }

  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch { /* storage blocked: the choice lasts for this page only */ }
      show();
    });
  }
  systemDark.addEventListener('change', show);
  show();

  // Print every collapsed section, then put them back as they were.
  let opened = [];
  addEventListener('beforeprint', () => {
    opened = [...document.querySelectorAll('details:not([open])')];
    opened.forEach(node => { node.open = true; });
  });
  addEventListener('afterprint', () => {
    opened.forEach(node => { node.open = false; });
    opened = [];
  });
})();

/* Section tab bar look. The tab logic lives in site.js.
   Colours follow the theme, so the bar reads the same in light and dark. */
(() => {
  const style = document.createElement('style');
  style.textContent = [
    '.tabbar.tabbar{background:transparent;padding:.8rem 4vw;border-bottom:1px solid color-mix(in srgb, currentColor 18%, transparent)}',
    '.tabbar.tabbar button{color:inherit;background:transparent;padding:.5rem .95rem;font-size:.92rem;border-radius:999px;border:1px solid color-mix(in srgb, currentColor 28%, transparent);cursor:pointer}',
    '.tabbar.tabbar button:hover{background:color-mix(in srgb, currentColor 8%, transparent)}',
    '.tabbar.tabbar button[aria-selected="true"]{background:color-mix(in srgb, currentColor 13%, transparent);border-color:color-mix(in srgb, currentColor 62%, transparent);font-weight:600}',
    '.tabbar.tabbar button:focus-visible{outline:2px solid currentColor;outline-offset:2px}'
  ].join('');
  document.head.append(style);
})();

/* Trade work wording. The section is built in site.js; this keeps the words owned
   here, so small copy changes do not need a big file rewrite. */
addEventListener('DOMContentLoaded', () => {
  const intro = document.querySelector('#trade .section-heading p:not(.eyebrow)');
  if (intro) intro.textContent = 'My own work, on top of my employed jobs. I fitted the bathroom, ran and connected the pipework, and tiled the walls and floor.';
  const fitting = document.querySelector('#trade .trade-card:nth-child(1) p');
  if (fitting) fitting.textContent = 'Taking out the old suite, setting up the pipework, then fitting the new bath, basin, toilet and shower.';
  const note = document.querySelector('#trade-note');
  if (note) note.textContent = 'Photos of finished jobs are on the way.';
});
