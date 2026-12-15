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
    // The last tab viewed is kept under "tab" in localStorage, beside the theme
    // choice; site.js opens it on a return visit before the first paint.

    // The tabs scroll inside their own strip on a narrow screen; Skills stays put
    // beside it. The line rides inside the strip, so it scrolls with the tabs.
    const strip = bar.querySelector('.tablist') || bar;
    const ink = document.createElement('span');
    ink.className = 'tab-ink';
    ink.setAttribute('aria-hidden', 'true');
    strip.append(ink);
    // A soft fade at whichever edge still has tabs beyond it.
    const edges = () => {
      const more = strip.scrollWidth - strip.clientWidth > 1;
      strip.classList.toggle('more-left', more && strip.scrollLeft > 1);
      strip.classList.toggle('more-right', more && strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 1);
    };
    // The strip's scroll position is tracked here, so placing the line never has
    // to ask the page for it.
    let stripX = 0;
    strip.addEventListener('scroll', () => { stripX = strip.scrollLeft; edges(); }, { passive: true });

    // Where each tab sits is measured once (and again after a resize or once the
    // fonts are in), so choosing a tab never makes the page lay out to read it.
    let spots = null;
    const measure = () => {
      spots = new Map([...strip.querySelectorAll('[role="tab"]')].map(b => [b, [b.offsetLeft, b.offsetWidth]]));
      spots.width = strip.clientWidth;
    };
    const place = () => {
      const on = bar.querySelector('[aria-selected="true"]');
      if (!on) return;
      if (!spots) { measure(); edges(); }
      const [left, width] = spots.get(on) || [on.offsetLeft, on.offsetWidth];
      // Moved and sized by transform only (the line is 100 px wide in CSS), so
      // the slide never asks the page for a new layout.
      ink.style.transform = `translateX(${left}px) scaleX(${width / 100})`;
      // Centre the chosen tab in the strip on the next frame, and only if it is
      // not fully in view already, so the tap itself stays light.
      const goal = Math.max(0, left - (spots.width - width) / 2);
      if (left < stripX || left + width > stripX + spots.width) requestAnimationFrame(() => strip.scrollTo({ left: goal, behavior: behaviour() }));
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
    addEventListener('resize', () => { spots = null; place(); });
    document.fonts?.ready.then(() => { spots = null; place(); });
    place();
    bar.classList.add('has-ink');
    requestAnimationFrame(() => ink.classList.add('is-ready'));

  }

  // iOS only shows :active (the press state on cards and buttons) once a page
  // listens for touches.
  document.addEventListener('touchstart', () => {}, { passive: true });

  // Skip link: move focus to the open tab's heading. Following #main would
  // change the address and send the visitor back to Home.
  document.querySelector('.skip-link')?.addEventListener('click', event => {
    const heading = [...document.querySelectorAll('main h1, main h2')].find(node => node.offsetParent);
    if (!heading) return;
    event.preventDefault();
    heading.tabIndex = -1;
    heading.focus();
  });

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
    viewer.innerHTML = '<div class="viewer-veil"></div><figure><img alt=""><figcaption></figcaption></figure>' +
      '<p class="viewer-count"></p>' +
      '<button class="viewer-close" type="button" aria-label="Close the photo">×</button>' +
      '<button class="viewer-prev" type="button" aria-label="Previous photo">‹</button>' +
      '<button class="viewer-next" type="button" aria-label="Next photo">›</button>';
    document.body.append(viewer);
    const big = viewer.querySelector('img');
    const veil = viewer.querySelector('.viewer-veil');
    const caption = viewer.querySelector('figcaption');
    const count = viewer.querySelector('.viewer-count');
    const chrome = [caption, count, ...viewer.querySelectorAll('button')];
    let at = 0;
    let closing = false;
    let remPx = 0, radii = null;
    big.decoding = 'async';

    // The large photo is sized from the shape of the one on the page, so it is
    // the right size at once and does not jump when the sharper copy arrives.
    const fit = () => {
      const img = images[at];
      const ratio = (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 4 / 5;
      const rem = remPx || (remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
      let w = Math.min(innerWidth * 0.92, rem * 70), h = w / ratio;
      if (h > innerHeight * 0.8) { h = innerHeight * 0.8; w = h * ratio; }
      big.style.width = `${Math.round(w)}px`;
      big.style.height = `${Math.round(h)}px`;
    };
    const show = index => {
      at = (index + figures.length) % figures.length;
      const want = at, sharp = new Image();
      big.src = images[at].currentSrc || images[at].src;
      // The sharp copy is decoded off the main thread, then swapped in.
      sharp.src = sized(images[at].src, 1600);
      (sharp.decode ? sharp.decode() : Promise.resolve()).then(() => { if (want === at) big.src = sharp.src; }).catch(() => {});
      big.alt = images[at].alt;
      caption.textContent = images[at].alt;
      count.textContent = `${at + 1} / ${figures.length}`;
      fit();
      // Neighbours are fetched once the page is idle, not during the opening.
      const next = () => [at - 1, at + 1].forEach(n => { new Image().src = sized(images[(n + figures.length) % figures.length].src, 1600); });
      'requestIdleCallback' in window ? requestIdleCallback(next, { timeout: 2000 }) : setTimeout(next, 0);
    };

    /* Opening and closing move like a tab change: the backdrop and controls fade
       on the normal and quick tokens, and the photo travels (move curve) from its
       own place on the page to the middle, cropped to the square it came from,
       and back again on close. Reduced motion: instant. */
    const still = () => calm.matches || !motion.ms('normal');
    const onPage = () => {
      const r = images[at].getBoundingClientRect();
      return r.width && r.bottom > 0 && r.top < innerHeight ? r : null;
    };
    const flight = (from, to) => {
      const s = Math.max(from.width / to.width, from.height / to.height);
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      const ix = Math.max(0, (to.width - from.width / s) / 2), iy = Math.max(0, (to.height - from.height / s) / 2);
      radii = radii || [parseFloat(getComputedStyle(images[at].closest('figure')).borderRadius) || 0, parseFloat(getComputedStyle(big).borderRadius) || 0];
      const round = radii[0];
      return [
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${round / s}px)` },
        { transform: 'none', clipPath: `inset(0px 0px round ${radii[1]}px)` }
      ];
    };
    const fade = (nodes, to, duration, easing) => nodes.map(node =>
      node.animate([{ opacity: to ? 0 : 1 }, { opacity: to ? 1 : 0 }], { duration, easing, fill: 'both' }).finished);

    const open = index => {
      if (viewer.open) return;
      show(index);
      viewer.showModal();
      if (still()) return;
      const from = onPage(), to = big.getBoundingClientRect();
      const normal = motion.ms('normal');
      fade([veil, ...chrome], true, normal, motion.ease('out'));
      if (from && to.width) {
        images[at].style.visibility = 'hidden';
        big.animate(flight(from, to), { duration: normal, easing: motion.ease('move') });
      } else {
        fade([big], true, normal, motion.ease('out'));
      }
    };
    const close = () => {
      if (!viewer.open || closing) return;
      if (still()) { viewer.close(); return; }
      closing = true;
      const from = onPage(), to = big.getBoundingClientRect();
      const quick = motion.ms('quick'), normal = motion.ms('normal');
      const done = fade([veil, ...chrome], false, quick, motion.ease('in'));
      if (from && to.width) {
        images[at].style.visibility = 'hidden';
        done.push(big.animate(flight(from, to).reverse(), { duration: normal, easing: motion.ease('move'), fill: 'both' }).finished);
      } else {
        done.push(...fade([big], false, quick, motion.ease('in')));
      }
      Promise.all(done).catch(() => {}).then(() => { closing = false; viewer.close(); });
    };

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

    // Next and previous: the new photo fades in on the quick token.
    const step = n => {
      show(n);
      if (!still()) big.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motion.ms('quick'), easing: motion.ease('out') });
    };
    viewer.querySelector('.viewer-close').addEventListener('click', close);
    viewer.querySelector('.viewer-prev').addEventListener('click', () => step(at - 1));
    viewer.querySelector('.viewer-next').addEventListener('click', () => step(at + 1));
    viewer.addEventListener('click', event => { if (event.target === viewer || event.target === veil) close(); });
    viewer.addEventListener('cancel', event => { event.preventDefault(); close(); });
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(at - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); step(at + 1); }
    });
    viewer.addEventListener('close', () => {
      [big, veil, ...chrome].forEach(node => node.getAnimations().forEach(a => a.cancel()));
      images.forEach(img => { img.style.visibility = ''; });
      figures[at].focus();
    });
    addEventListener('resize', () => { if (viewer.open) fit(); });

    let startX = null;
    viewer.addEventListener('touchstart', event => { startX = event.touches[0].clientX; }, { passive: true });
    viewer.addEventListener('touchend', event => {
      if (startX === null) return;
      const dx = event.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) step(dx < 0 ? at + 1 : at - 1);
    }, { passive: true });
  });
})();
