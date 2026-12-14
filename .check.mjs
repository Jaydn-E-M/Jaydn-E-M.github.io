import { chromium } from 'file:///C:/Users/JAYDNE~1/AppData/Local/Temp/pw/node_modules/playwright-core/index.mjs';

const EXE = 'C:/Users/jaydnelliott33/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const URL = process.argv[2] || 'http://127.0.0.1:8123/';
const OUT = 'C:/Users/jaydnelliott33/AppData/Local/Temp/';
let fails = 0;
const ok = (name, pass, extra = '') => { if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const freeze = (page, t) => page.evaluate(ms => { document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }); }, t * 1000);
const num = m => { const n = m && m.match(/matrix\(([^)]+)\)/); return n ? n[1].split(',').map(Number) : [1, 0, 0, 1, 0, 0]; };
const scale = m => Math.round(num(m)[0] * 1000) / 1000;
const angle = m => { const v = num(m); return Math.round((Math.atan2(v[1], v[0]) * 180 / Math.PI) * 10) / 10; };
const isHome = m => { const v = num(m); return Math.abs(v[4]) < 0.5 && Math.abs(v[5]) < 0.5; };

const browser = await chromium.launch({ executablePath: EXE });

{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const svg = document.querySelector('.arm-svg');
    const pieces = [...document.querySelectorAll('.arm-piece')];
    const bodies = [...document.querySelectorAll('.arm-solid')];
    const down = pieces.filter(p => parseFloat(p.style.getPropertyValue('--dx')) > 0).map(p => p.dataset.piece);
    const shadows = [...svg.querySelectorAll('*')].filter(n => {
      const s = getComputedStyle(n);
      return (s.filter && s.filter !== 'none') || (s.boxShadow && s.boxShadow !== 'none');
    }).length;
    const thinnest = Math.min(...pieces.map(p => parseFloat(p.style.getPropertyValue('--tx')) * (p.getBBox().width || 1)));
    return {
      pieces: pieces.length, bodies: bodies.length,
      inside: bodies.every(b => b.closest('.arm-turn') && !b.closest('.arm-twist')),
      shaded: bodies.every(b => getComputedStyle(b.firstElementChild).fill.includes('arm-side')),
      filled: document.querySelectorAll('.arm-face').length,
      down, shadows, thinnest,
      plinth: document.querySelectorAll('.arm-static ellipse').length
    };
  });
  ok('45 pieces', info.pieces === 45, `(${info.pieces})`);
  ok('bodies for the pieces', info.bodies >= 40, `(${info.bodies})`);
  ok('bodies sit outside the narrowing group', info.inside);
  ok('bodies filled mid to dark', info.shaded);
  ok('faces filled light', info.filled > 80, `(${info.filled})`);
  ok('narrow links carry a deeper body', info.thinnest >= 8.5, `(thinnest ${info.thinnest.toFixed(1)} units)`);
  ok('no piece moves down', info.down.length === 0);
  ok('no shadow or filter', info.shadows === 0);
  ok('one flat disc', info.plinth === 1);
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const at = {};
  for (const t of [0.5, 2.0, 2.97, 4.4, 8.5, 9.9, 12.6, 16.4, 17.5, 21.5]) {
    await freeze(page, t);
    await page.waitForTimeout(60);
    at[t] = await page.evaluate(() => ({
      turn: getComputedStyle(document.querySelector('.arm-turn')).transform,
      front: getComputedStyle(document.querySelector('.arm-twist')).transform,
      piece: getComputedStyle(document.querySelector('.arm-piece')).transform,
      w: document.querySelector('.arm-twist').getBoundingClientRect().width,
      bw: document.querySelector('.arm-bodies').getBoundingClientRect().width
    }));
  }
  ok('starts upright and flat on', angle(at[0.5].turn) === 0 && scale(at[0.5].front) === 1);
  ok('twist complete before the tilt', scale(at[4.4].front) < -0.95, `(${scale(at[4.4].front)})`);
  ok('settles horizontal', [8.5, 9.9, 12.6].every(t => Math.abs(angle(at[t].turn) - 90) < 0.9));
  ok('a whole turn at the horizontal', scale(at[9.9].front) === 1);
  ok('line work reaches zero at edge-on', Math.abs(scale(at[2.97].front)) < 0.02);
  ok('body still has width at edge-on', at[2.97].bw > 8 && at[2.97].bw > at[2.97].w + 4, `(${Math.round(at[2.97].bw)}px)`);
  ok('pieces home through the twist', isHome(at[2.0].piece) && isHome(at[4.4].piece));
  ok('pieces apart at the horizontal', !isHome(at[12.6].piece));
  ok('pieces home before the turn back', isHome(at[16.4].piece) && isHome(at[17.5].piece));
  ok('back upright', Math.abs(angle(at[21.5].turn)) < 1.2);

  const rest = at[0.5].bw;
  let thinnest = rest, when = 0, prev = null;
  const steps = [];
  for (let t = 1.3; t <= 8.0; t += 0.05) {
    await freeze(page, t);
    await page.waitForTimeout(16);
    const w = await page.evaluate(() => document.querySelector('.arm-bodies').getBoundingClientRect().width);
    if (w < thinnest) { thinnest = w; when = t; }
    if (prev !== null) steps.push(Math.abs(w - prev));
    prev = w;
  }
  ok('the arm never disappears', thinnest > rest * 0.3, `(thinnest ${Math.round(thinnest)}px of ${Math.round(rest)} at ${when.toFixed(2)}s)`);
  const big = Math.max(...steps);
  ok('no jump in the twist', big < rest * 0.22, `(max ${Math.round(big)}px per 50ms of ${Math.round(rest)}px)`);
  await ctx.close();
}

for (const [w, theme] of [[390, 'light'], [390, 'dark'], [1366, 'light'], [1366, 'dark']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(t => { try { localStorage.setItem('theme', t); } catch (e) {} }, theme);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await freeze(page, 12600);
  await page.waitForTimeout(120);
  const info = await page.evaluate(() => {
    const svg = document.querySelector('.arm-svg').getBoundingClientRect();
    const ink = [...document.querySelectorAll('.arm-svg :is(path,rect,circle,ellipse,line)')].some(n => {
      const b = n.getBoundingClientRect();
      return b.width && b.height && (b.left < svg.left - 1 || b.right > svg.right + 1 || b.top < svg.top - 1 || b.bottom > svg.bottom + 1);
    });
    const boxes = [...document.querySelectorAll('.arm-piece')].map(p => {
      const b = p.getBBox();
      const dx = parseFloat(p.style.getPropertyValue('--dx')) || 0;
      const dy = parseFloat(p.style.getPropertyValue('--dy')) || 0;
      return { id: p.dataset.piece, x0: b.x + dx, y0: b.y + dy, x1: b.x + b.width + dx, y1: b.y + b.height + dy };
    });
    const clashes = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) clashes.push(`${a.id}/${b.id}`);
    }
    return { scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth, ink, clashes };
  });
  ok(`${w} ${theme} no sideways scroll`, info.scrollX === 0, `(${info.scrollX}px)`);
  ok(`${w} ${theme} exploded view inside the drawing`, info.ink === false);
  ok(`${w} ${theme} no overlaps`, info.clashes.length === 0, info.clashes.slice(0, 3).join(','));
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await freeze(page, 500);
  for (const [part, text] of [['wrist', 'Wrist gimbal'], ['palm', 'Palm plate'], ['fingers', 'Fingers and thumb']]) {
    await page.focus(`.arm-part[data-part="${part}"]`);
    await page.waitForTimeout(120);
    ok(`label reads ${text}`, (await page.textContent('#arm-caption')).startsWith(text));
  }
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const rm = await page.evaluate(() => ({
    turn: getComputedStyle(document.querySelector('.arm-turn')).animationName,
    twist: getComputedStyle(document.querySelector('.arm-twist')).animationName,
    body: getComputedStyle(document.querySelector('.arm-solid')).animationName,
    bodyT: getComputedStyle(document.querySelector('.arm-solid')).transform,
    pieces: [...new Set([...document.querySelectorAll('.arm-piece')].map(p => getComputedStyle(p).animationName))],
    turnT: getComputedStyle(document.querySelector('.arm-turn')).transform,
    note: document.querySelector('#arm-caption').textContent
  }));
  ok('reduced motion stops the loop', rm.turn === 'none' && rm.twist === 'none' && rm.body === 'none' && rm.pieces.every(n => n === 'none'));
  ok('reduced motion shows the arm whole and upright', rm.turnT === 'none' && rm.bodyT === 'matrix(1, 0, 0, 1, 5, 5)', rm.bodyT);
  ok('note still says design study', /design study, not a built arm/.test(rm.note));
  await ctx.close();
}

await browser.close();
console.log(fails === 0 ? 'ALL CHECKS PASS' : `${fails} FAILURES`);
