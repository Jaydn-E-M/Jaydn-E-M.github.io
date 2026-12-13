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
