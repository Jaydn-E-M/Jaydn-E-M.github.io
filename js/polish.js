/* Tab underline and smooth tab scrolling, the trade photo viewer and the phone
   contact button. Runs after site.js (tab bar) and theme.js (photo gallery).
   No network calls beyond the photos themselves, and no storage. */
(() => {
  'use strict';

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const behaviour = () => (calm.matches ? 'auto' : 'smooth');

  // A thin accent line slides under the active tab.
  const bar = document.querySelector('.tabbar');
  const homeTitle = document.title;
  // Link previews cannot see the #tab part of an address, so each tab also has a
  // share page in /share/ with these same words. Keep the two in step.
  const ABOUT_TAB = {
    Home: 'Jaydn Elliott-McCarthy is an engineering student in Southampton, looking for work while he studies.',
    'Trade work': 'Bathroom refits, plumbing, tiling and garden decking that Jaydn has been paid for, with photos of each job.',
    Projects: 'A waste-to-energy plant model, the CodeForge Python course and a paper-only trading bot, each with what was checked and what failed.',
    Education: 'The Access to HE Diploma in Engineering, Level 2 Engineering, certificates and university offers held for 2027 entry.',
    Engineering: 'A modelled 100,000 tonne-a-year waste-to-energy plant: where the mass and energy go, and what is assumed.',
    Hardware: 'Hardware notes: a 3D printer in use, and a prosthetic arm, cyberdeck and homelab still on paper.',
    About: 'How Jaydn works: the tools he uses, how he checks his results and what he is learning next.',
    Contact: 'Contact Jaydn Elliott-McCarthy about paid work now, or a placement or an apprenticeship from 2027.'
  };
  if (bar) {
    // A return visit with no tab in the address opens the tab last viewed.
    // Kept under "tab" in this browser's localStorage, beside the theme choice.
    try {
      const last = localStorage.getItem('tab');
      if (!location.hash && last && /^[a-z]+$/.test(last) && last !== 'home') {
        history.replaceState(null, '', `#${last}`);
        dispatchEvent(new HashChangeEvent('hashchange'));
      }
    } catch { /* storage blocked: start on Home */ }

    const ink = document.createElement('span');
    ink.className = 'tab-ink';
    ink.setAttribute('aria-hidden', 'true');
    bar.append(ink);

    const place = () => {
      const on = bar.querySelector('[aria-selected="true"]');
      if (!on) return;
      ink.style.width = `${on.offsetWidth}px`;
      ink.style.transform = `translateX(${on.offsetLeft}px)`;
      bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: behaviour() });
      const label = on.textContent.trim();
      document.documentElement.classList.toggle('on-contact', label === 'Contact');
      // Each tab already has its own address (/#trade and so on); give it its own title too.
      document.title = label === 'Home' ? homeTitle : `${label} | Jaydn Elliott-McCarthy`;
      const words = ABOUT_TAB[label] || ABOUT_TAB.Home;
      document.querySelector('meta[name="description"]')?.setAttribute('content', words);
      document.querySelector('meta[property="og:description"]')?.setAttribute('content', words);
      document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
      try { localStorage.setItem('tab', location.hash.slice(1) || 'home'); } catch { /* storage blocked */ }
    };
    new MutationObserver(place).observe(bar, { subtree: true, attributeFilter: ['aria-selected'] });
    addEventListener('resize', place);
    document.fonts?.ready.then(place);
    place();
    requestAnimationFrame(() => ink.classList.add('is-ready'));

    // site.js jumps to the top when a tab is chosen; glide there instead.
    let from = 0;
    bar.addEventListener('click', () => { from = scrollY; }, true);
    bar.addEventListener('click', event => {
      if (!event.target.closest('[role="tab"]') || calm.matches || from <= 0) return;
      const max = document.documentElement.scrollHeight - innerHeight;
      scrollTo({ top: Math.min(from, max), behavior: 'instant' });
      requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'smooth' }));
    });
  }

  // Skip link: move focus to the open tab's heading. Following #main would
  // change the address and send the visitor back to Home.
  document.querySelector('.skip-link')?.addEventListener('click', event => {
    const heading = [...document.querySelectorAll('main h1, main h2')].find(node => node.offsetParent);
    if (!heading) return;
    event.preventDefault();
    heading.tabIndex = -1;
    heading.focus();
  });

  // The Home arm is a solid, not a sheet. Each of the 45 pieces gets a filled
  // body behind its line work, shaded mid to dark from the top left, so the
  // twist shows the sides of every part instead of a blank edge. Built here so
  // the page itself stays small, and built once, not on every frame.
  const armSvg = document.querySelector('.arm-svg');
  if (armSvg) {
    const NS = 'http://www.w3.org/2000/svg';
    const pieces = [...armSvg.querySelectorAll('.arm-piece')];
    const layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'arm-bodies');
    layer.setAttribute('aria-hidden', 'true');
    for (const piece of pieces) {
      const isClosed = node => {
        const tag = node.tagName.toLowerCase();
        return tag === 'rect' || tag === 'polygon' || tag === 'circle' || tag === 'ellipse' ||
          (tag === 'path' && /z\s*$/i.test(node.getAttribute('d') || ''));
      };
      /* Thickness for this part: a finger link is thin, the forearm is deep. */
      const wide = piece.getBBox().width || 1;
      piece.style.setProperty('--tx', Math.min(26, Math.max(6, wide * .35)) / wide);
      const body = document.createElementNS(NS, 'g');
      body.setAttribute('class', 'arm-solid');
      body.style.setProperty('--dx', piece.style.getPropertyValue('--dx'));
      body.style.setProperty('--dy', piece.style.getPropertyValue('--dy'));
      body.style.setProperty('--tx', piece.style.getPropertyValue('--tx'));
      for (const shape of [...piece.children]) {
        if (!isClosed(shape)) continue;
        shape.classList.add('arm-face');
        const copy = shape.cloneNode(false);
        copy.removeAttribute('class');
        copy.removeAttribute('style');
        body.append(copy);
      }
      if (body.children.length) layer.append(body);
    }
    // The bodies sit outside the twist group, so they keep their thickness when
    // the line work narrows to nothing at the edge-on point.
    armSvg.querySelector('.arm-turn')?.prepend(layer);
  }

  // Printing shows every tab, so fetch photos that lazy loading has held back.
  addEventListener('beforeprint', () => {
    document.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
  });

  // Trade work: tap a photo to open it large, then use arrows, swipe or the arrow keys.
  addEventListener('DOMContentLoaded', () => {
    const gallery = document.querySelector('.trade-gallery');
    if (!gallery) return;
    const figures = [...gallery.querySelectorAll('figure')];
    const images = figures.map(figure => figure.querySelector('img'));
    const sized = (src, width) => src.replace(/=w\d+$/, `=w${width}`);
    if (!figures.length) return;

    const viewer = document.createElement('dialog');
    viewer.className = 'viewer';
    viewer.setAttribute('aria-label', 'Trade work photo');
    viewer.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure>' +
      '<p class="viewer-count"></p>' +
      '<button class="viewer-close" type="button" aria-label="Close the photo">×</button>' +
      '<button class="viewer-prev" type="button" aria-label="Previous photo">‹</button>' +
      '<button class="viewer-next" type="button" aria-label="Next photo">›</button>';
    document.body.append(viewer);
    const big = viewer.querySelector('img');
    const caption = viewer.querySelector('figcaption');
    const count = viewer.querySelector('.viewer-count');
    let at = 0;

    const show = index => {
      at = (index + figures.length) % figures.length;
      big.src = sized(images[at].src, 1600);
      big.alt = images[at].alt;
      caption.textContent = images[at].alt;
      count.textContent = `${at + 1} / ${figures.length}`;
      [at - 1, at + 1].forEach(n => { new Image().src = sized(images[(n + figures.length) % figures.length].src, 1600); });
    };
    const open = index => { show(index); viewer.showModal(); };

    figures.forEach((figure, index) => {
      const img = images[index];
      img.src = sized(img.src, 700);
      figure.tabIndex = 0;
      figure.setAttribute('role', 'button');
      figure.setAttribute('aria-label', `Open photo ${index + 1} of ${figures.length}: ${img.alt}`);
      figure.addEventListener('click', () => open(index));
      figure.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(index); }
      });
    });

    viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
    viewer.querySelector('.viewer-prev').addEventListener('click', () => show(at - 1));
    viewer.querySelector('.viewer-next').addEventListener('click', () => show(at + 1));
    viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); show(at - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); show(at + 1); }
    });
    viewer.addEventListener('close', () => figures[at].focus());

    let startX = null;
    viewer.addEventListener('touchstart', event => { startX = event.touches[0].clientX; }, { passive: true });
    viewer.addEventListener('touchend', event => {
      if (startX === null) return;
      const dx = event.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) show(dx < 0 ? at + 1 : at - 1);
    }, { passive: true });
  });
})();
