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
    '.tabbar.tabbar button:focus-visible{outline:2px solid currentColor;outline-offset:2px}',
    '.trade-gallery{display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:1.4rem}',
    '.trade-gallery figure{margin:0;overflow:hidden;border-radius:14px;border:1px solid color-mix(in srgb, currentColor 14%, transparent)}',
    '.trade-gallery img{display:block;width:100%;height:100%;aspect-ratio:4/5;object-fit:cover}',
    '.trade-gallery figcaption{padding:.55rem .7rem;font-size:.85rem;opacity:.8}'
  ].join('');
  document.head.append(style);
})();

/* Trade work wording and photo gallery. The section itself is built in site.js;
   the words and the pictures are owned here, so a copy change is a small edit. */
addEventListener('DOMContentLoaded', () => {
  const note = document.querySelector('#trade-note');
  if (note) note.remove();

  // Each photo carries the job it belongs to, so the gallery reads as three jobs.
  // The groups follow the captions: the walk-in shower room, the second bathroom
  // named in its own caption, and the decking.
  const PHOTOS = [
    ['1jK64V11O8U0IKxBZP4DULlt24LVQRSTS', 'Walk-in shower with a black frame, wall-hung toilet and large-format tiles.', 'Bathroom one'],
    ['1gOgoWD4L9gBEKTz7yNcIDkAg4YuTjFNa', 'Basin on a wall-hung unit, lit mirror and black towel rail.', 'Bathroom one'],
    ['12hi7-gsKAU-fIZOize4QNCB7M33Kmq96', 'Tiling in progress: marble-effect tiles set around the window.', 'Bathroom one'],
    ['1K2KFpSFTuPk_rjYy5O_9Kf9s1JKn3fSk', 'Shower enclosure, wall-hung toilet and basin, on black floor tiles.', 'Bathroom one'],
    ['1kilbeUXjET2UEUW_jc6psbMHA9zPJ9Uy', 'Bath, black-framed shower enclosure and basin, seen from the door.', 'Bathroom one'],
    ['1N7GFFX0UJC7REOXnBcqv5BY8iuW-mpyA', 'Basin, lit mirror and bath, with the black towel rail.', 'Bathroom one'],
    ['1f1sKgDQCy_NwiVAG3f6cpAsaeV0yubKf', 'Bath, wall-hung toilet and lit niche in the tiled wall.', 'Bathroom one'],
    ['1eZ9KkwNzbHIadgBWVfQ891smhEdPb825', 'Tiling in progress: tiles held with props while the adhesive sets.', 'Bathroom one'],
    ['1to-rZ3jjp07qhClTJyuFB0uP1yP1BCiE', 'Tiling in progress around the window reveal.', 'Bathroom one'],
    ['1FdLwx_XjZSh42EgOdVN-y-Dbv3VPEFFh', 'Shower valve, lit niche and shower tray.', 'Bathroom one'],
    ['1lxAXbUIKaF5IRSlRiZNLagLKEfSruZVQ', 'Corner shower cubicle and toilet in a second bathroom.', 'Bathroom two'],
    ['1BB55zSLQxJc13vn4BKOgPoSwJ_qmzzz9', 'Freestanding bath on a patterned tiled floor.', 'Bathroom two'],
    ['1-4YoNvZXagB008boIU1JsQfISwddfvhs', 'Garden decking with a timber balustrade.', 'Decking'],
    ['1FgxU3tDGb0uUHVanfCA1zhwsuUgz1GP6', 'Decking with steps and a handrail up to the back door.', 'Decking']
  ];

  const grid = document.querySelector('#trade-grid');
  if (!grid || document.querySelector('.trade-gallery')) return;
  const gallery = document.createElement('div');
  gallery.className = 'trade-gallery';
  let job = '';
  for (const [id, alt, group] of PHOTOS) {
    if (group !== job) {
      job = group;
      const heading = document.createElement('h3');
      heading.className = 'trade-group';
      heading.textContent = group;
      gallery.append(heading);
    }
    const figure = document.createElement('figure');
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = `https://lh3.googleusercontent.com/d/${id}=w1200`;
    img.alt = alt;
    const caption = document.createElement('figcaption');
    caption.textContent = alt;
    figure.append(img, caption);
    gallery.append(figure);
  }
  grid.after(gallery);
});
