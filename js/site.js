/* Small, shared animation loop. No network calls, storage or external code. */
(() => {
  'use strict';

  const form = document.querySelector('#contact-form');
  if (form) form.hidden = false;
  form?.addEventListener('submit', event => {
    if (!form.reportValidity()) return;
    event.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const message = form.elements.message.value.trim();
    const subject = encodeURIComponent(`Portfolio enquiry from ${name}`);
    const body = encodeURIComponent(`${message}\n\nFrom: ${name}\nReply to: ${email}`);
    window.location.href = `mailto:jaydnelliottmccarthy@gmail.com?subject=${subject}&body=${body}`;
  });

  const lessonButton = document.querySelector('#lesson-open');
  if (lessonButton) {
    lessonButton.hidden = false;
    let loaded = false;
    lessonButton.addEventListener('click', async () => {
      const mount = document.querySelector('#lesson-demo');
      if (!loaded) {
        lessonButton.disabled = true;
        try {
          const { mountLesson } = await import('./lesson-demo.js');
          mountLesson(mount);
          loaded = true;
          lessonButton.setAttribute('aria-expanded', 'true');
        } catch {
          mount.textContent = 'The lesson could not load. Please try again.';
        }
        lessonButton.disabled = false;
      }
      if (loaded) {
        mount.querySelector('#lesson-title').focus({ preventScroll: true });
        mount.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start'
        });
      }
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return; // The inline SVG and all text remain available.

  const hero = document.querySelector('.hero');
  const drawing = hero?.querySelector('.hero-drawing');
  if (hero && drawing) {
    hero.classList.add('opening-animate');
    drawing.setAttribute('role', 'button');
    drawing.setAttribute('aria-label', 'Replay the robot arm opening animation');
    drawing.tabIndex = 0;
    drawing.querySelector('p').textContent = 'Select the drawing to replay its movement.';
    let replayTimer;
    const replay = () => {
      clearTimeout(replayTimer);
      hero.classList.remove('opening-animate');
      replayTimer = setTimeout(() => hero.classList.add('opening-animate'), 1100);
    };
    drawing.addEventListener('click', replay);
    drawing.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        replay();
      }
    });
  }

  const backdrop = document.querySelector('#backdrop');
  const bg = backdrop.getContext('2d', { alpha: true });
  const plantCanvas = document.querySelector('#plant-canvas');
  const plantStage = document.querySelector('#plant-stage');
  const plantSection = document.querySelector('#plant');
  const steps = [...document.querySelectorAll('.plant-step')];
  const hotspotLayer = document.querySelector('#plant-hotspots');
  const progressLabel = document.querySelector('#stage-progress');
  const sceneSections = [...document.querySelectorAll('[data-backdrop]')];
  const counters = [...document.querySelectorAll('[data-count]')];
  let webgl = null;
  let plantVisible = false;
  let activeStep = 0;
  let counterStart = 0;
  let countersDone = false;
  let raf = 0;
  let lastFrame = 0;
  let pointerX = innerWidth / 2;
  let pointerY = innerHeight / 2;
  let movingPointer = false;
  const frameTimes = [];
  window.__portfolioPerf = { frameTimes, get averageFps() {
    if (frameTimes.length < 2) return 0;
    return Math.round(1000 * (frameTimes.length - 1) / (frameTimes.at(-1) - frameTimes[0]));
  } };

  const glow = document.createElement('div');
  glow.className = 'cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.append(glow);
  addEventListener('pointermove', event => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    movingPointer = true;
    glow.classList.add('is-visible');
  }, { passive: true });
  addEventListener('pointerleave', () => glow.classList.remove('is-visible'));

  const revealTargets = [...document.querySelectorAll('.section-heading h2, .section-heading p:not(.eyebrow), .about-copy p, .now-layout p:not(.eyebrow), .contact-layout p:not(.eyebrow)')];
  revealTargets.forEach((node, index) => {
    node.dataset.reveal = '';
    node.style.setProperty('--delay', `${(index % 3) * 90}ms`);
  });
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -5% 0px' });
  revealTargets.forEach(node => revealObserver.observe(node));
  document.documentElement.classList.add('motion-ready');

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === plantSection) plantVisible = entry.isIntersecting;
      if (entry.target.classList.contains('model-stats') && entry.isIntersecting && !counterStart) {
        counterStart = performance.now();
      }
    }
  }, { rootMargin: '100px 0px' });
  visibility.observe(plantSection);
  visibility.observe(document.querySelector('.model-stats'));
  const marquee = document.querySelector('.marquee-track');
  let marqueeVisible = false;
  new IntersectionObserver(entries => {
    marqueeVisible = entries[0].isIntersecting;
    marquee.classList.toggle('is-playing', marqueeVisible && !document.hidden);
  }).observe(document.querySelector('.skills-marquee'));

  const labels = [
    ['Waste in', [-3.1, .9, .2], 'assumed input'],
    ['Grate and furnace', [-1.35, .7, .2], 'modelled'],
    ['Boiler', [.55, 1.2, .2], 'modelled'],
    ['Turbine', [2.05, .2, .2], 'modelled'],
    ['Cleaning and stack', [3.25, 1.65, .2], 'modelled'],
    ['Ash out', [-1.5, -1.02, .2], 'modelled']
  ];
  let hotspotButtons = [];

  function initialiseWebGL() {
    const gl = plantCanvas.getContext('webgl', { alpha: true, antialias: true, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const vertexSource = 'attribute vec3 p; attribute vec4 c; varying vec4 v; uniform float pointSize; void main(){gl_Position=vec4(p,1.0);gl_PointSize=pointSize;v=c;}';
    const fragmentSource = 'precision mediump float; varying vec4 v; void main(){gl_FragColor=v;}';
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Plant shader did not compile');
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Plant programme did not link');
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const p = gl.getAttribLocation(program, 'p');
    const c = gl.getAttribLocation(program, 'c');
    gl.enableVertexAttribArray(p);
    gl.enableVertexAttribArray(c);
    gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(c, 4, gl.FLOAT, false, 28, 12);
    const pointSize = gl.getUniformLocation(program, 'pointSize');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    plantStage.classList.add('has-webgl');
    hotspotLayer.hidden = false;
    hotspotButtons = labels.map(([label,,status], index) => {
      const button = document.createElement('button');
      button.className = 'hotspot';
      button.type = 'button';
      button.setAttribute('aria-label', `Show ${label} in the model walkthrough`);
      button.innerHTML = `<span>${label} · ${status}</span>`;
      button.addEventListener('click', () => steps[index].scrollIntoView({ behavior: 'smooth', block: 'center' }));
      hotspotLayer.append(button);
      return button;
    });
    return { gl, buffer, pointSize };
  }
  try { webgl = initialiseWebGL(); } catch (error) { console.warn('Plant model uses the SVG diagram:', error.message); }
  steps[0].classList.add('is-active');

  const particleSeeds = Array.from({ length: 36 }, (_, i) => ({
    x: ((i * 67.41) % 100) / 100,
    y: ((i * 39.83) % 100) / 100,
    r: 1 + (i % 3),
    speed: .12 + (i % 6) * .025
  }));
  let bgW = 0, bgH = 0, bgRatio = 1;
  function resizeBackdrop() {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    if (bgW === innerWidth && bgH === innerHeight && bgRatio === ratio) return;
    bgW = innerWidth; bgH = innerHeight; bgRatio = ratio;
    backdrop.width = Math.round(bgW * ratio);
    backdrop.height = Math.round(bgH * ratio);
    bg.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  const colour = () => getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
  function backdropMode() {
    const y = innerHeight * .5;
    return sceneSections.find(node => { const r = node.getBoundingClientRect(); return r.top <= y && r.bottom > y; })?.dataset.backdrop || 'particles';
  }
  function drawBackdrop(time) {
    resizeBackdrop();
    bg.clearRect(0, 0, bgW, bgH);
    const rgb = colour();
    const mode = backdropMode();
    if (mode === 'particles') {
      for (const seed of particleSeeds) {
        const x = seed.x * bgW + Math.sin(time * .0002 + seed.y * 8) * 16;
        const y = (seed.y * bgH - time * seed.speed * .015 % bgH + bgH) % bgH;
        bg.beginPath(); bg.arc(x, y, seed.r, 0, Math.PI * 2);
        bg.fillStyle = `rgba(${rgb},.28)`; bg.fill();
      }
    } else if (mode === 'heat') {
      for (let row = 0; row < 15; row++) {
        bg.beginPath();
        const y = bgH * row / 14;
        for (let x = 0; x <= bgW; x += 32) {
          const wave = Math.sin(x * .012 + row * .8 + time * .0006) * 8;
          if (x === 0) bg.moveTo(x, y + wave); else bg.lineTo(x, y + wave);
        }
        bg.strokeStyle = `rgba(${rgb},.14)`; bg.lineWidth = 1; bg.stroke();
      }
    } else if (mode === 'contours') {
      for (let ring = 0; ring < 9; ring++) {
        bg.beginPath();
        for (let j = 0; j <= 64; j++) {
          const a = j / 64 * Math.PI * 2;
          const r = 70 + ring * 46 + Math.sin(a * 4 + time * .00035 + ring) * 10;
          const x = bgW * .68 + Math.cos(a) * r;
          const y = bgH * .5 + Math.sin(a) * r * .72;
          if (j === 0) bg.moveTo(x, y); else bg.lineTo(x, y);
        }
        bg.strokeStyle = `rgba(${rgb},.13)`; bg.stroke();
      }
    } else if (mode === 'grid') {
      const shift = (time * .004) % 44;
      for (let x = -44; x < bgW + 44; x += 44) {
        bg.beginPath(); bg.moveTo(x + shift, 0); bg.lineTo(x + shift - 100, bgH);
        bg.strokeStyle = `rgba(${rgb},.10)`; bg.stroke();
      }
    } else if (mode === 'sparks') {
      for (let i = 0; i < 26; i++) {
        const seed = particleSeeds[i];
        const x = (seed.x * bgW + time * seed.speed * .01) % bgW;
        const y = seed.y * bgH + Math.sin(time * .0003 + i) * 8;
        bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + 12, y - 18);
        bg.strokeStyle = `rgba(${rgb},.16)`; bg.stroke();
      }
    } else if (mode === 'radar') {
      const x = bgW * .22, y = bgH * .68;
      for (let ring = 1; ring <= 6; ring++) {
        bg.beginPath(); bg.arc(x, y, ring * 70 + Math.sin(time * .0004 + ring) * 4, 0, Math.PI * 2);
        bg.strokeStyle = `rgba(${rgb},.13)`; bg.stroke();
      }
      const angle = time * .00017;
      bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(angle) * 440, y + Math.sin(angle) * 440);
      bg.strokeStyle = `rgba(${rgb},.14)`; bg.stroke();
    } else {
      const x = bgW * (.55 + .1 * Math.sin(time * .00025));
      const y = bgH * (.5 + .1 * Math.cos(time * .0002));
      const gradient = bg.createRadialGradient(x, y, 0, x, y, Math.max(bgW, bgH) * .7);
      gradient.addColorStop(0, `rgba(${rgb},.20)`); gradient.addColorStop(1, `rgba(${rgb},0)`);
      bg.fillStyle = gradient; bg.fillRect(0, 0, bgW, bgH);
    }
  }

  const parts = [
    { centre: [-3.1, .22, 0], size: [.85, 1.35, .9], colour: [112, 162, 165], stage: 0 },
    { centre: [-1.8, -.45, 0], size: [1.35, .42, 1.1], colour: [216, 132, 92], stage: 1 },
    { centre: [-1.15, .55, 0], size: [1.25, 1.5, 1.12], colour: [165, 101, 76], stage: 1 },
    { centre: [.55, .6, 0], size: [1.05, 1.95, 1.1], colour: [133, 171, 169], stage: 2 },
    { centre: [2.05, -.35, 0], size: [1.15, .72, 1.0], colour: [104, 151, 156], stage: 3 },
    { centre: [2.82, .14, 0], size: [.64, .8, .66], colour: [96, 139, 144], stage: 4 },
    { centre: [3.55, .8, 0], size: [.40, 2.9, .42], colour: [153, 188, 184], stage: 4 },
    { centre: [-1.75, -1.15, 0], size: [.95, .36, .75], colour: [145, 151, 144], stage: 5 }
  ];
  const flowPaths = [
    { points: [[-3.75,.7,.15],[-2.45,.3,.15],[-1.8,-.45,.15]], colour: [240,157,101] },
    { points: [[-1.15,1.2,.15],[.55,1.2,.15],[2.05,.0,.15]], colour: [245,199,129] },
    { points: [[.55,1.55,.15],[2.82,.4,.15],[3.55,1.8,.15]], colour: [140,219,213] },
    { points: [[-1.8,-.5,.15],[-1.75,-1.15,.15]], colour: [210,208,188] }
  ];
  function project(point, yaw, tilt) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    const x = point[0] * cy - point[2] * sy;
    const z = point[0] * sy + point[2] * cy;
    const y = point[1] * ct - z * st;
    const depth = point[1] * st + z * ct;
    const perspective = 1 / (1 + depth * .065);
    return [x / 4.8 * perspective, y / 2.75 * perspective, depth / 10];
  }
  function vertex(out, xyz, rgba, yaw, tilt) {
    const q = project(xyz, yaw, tilt);
    out.push(q[0], q[1], q[2], rgba[0], rgba[1], rgba[2], rgba[3]);
  }
  function color(rgb, light = 1, alpha = 1) { return rgb.map(n => Math.min(1, n * light / 255)).concat(alpha); }
  function boxFaces(part, yaw, tilt, active) {
    const [x, y, z] = part.centre, [w, h, d] = part.size;
    const corners = [
      [x-w/2,y-h/2,z-d/2],[x+w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z-d/2],[x-w/2,y+h/2,z-d/2],
      [x-w/2,y-h/2,z+d/2],[x+w/2,y-h/2,z+d/2],[x+w/2,y+h/2,z+d/2],[x-w/2,y+h/2,z+d/2]
    ];
    const faces = [[0,1,2,3,.72],[4,5,6,7,1],[0,4,7,3,.84],[1,5,6,2,.95],[3,2,6,7,1.23],[0,1,5,4,.58]];
    return faces.map(([a,b,c,d,shade]) => ({
      depth: (project(corners[a],yaw,tilt)[2]+project(corners[b],yaw,tilt)[2]+project(corners[c],yaw,tilt)[2]+project(corners[d],yaw,tilt)[2])/4,
      corners:[corners[a],corners[b],corners[c],corners[a],corners[c],corners[d]],
      rgba:color(part.colour,shade * (active ? 1.22 : .82))
    }));
  }
  function line(out, a, b, rgba, yaw, tilt) { vertex(out,a,rgba,yaw,tilt); vertex(out,b,rgba,yaw,tilt); }
  function samplePath(points, t) {
    const scaled = Math.min(points.length - 1 - 1e-6, Math.max(0,t) * (points.length - 1));
    const i = Math.floor(scaled), f = scaled - i;
    return points[i].map((n,j) => n + (points[i+1][j]-n)*f);
  }
  function drawPlant(time) {
    if (!webgl || !plantVisible) return;
    const { gl, buffer, pointSize } = webgl;
    const rect = plantStage.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
    if (!width || !height) return;
    if (plantCanvas.width !== width || plantCanvas.height !== height) {
      plantCanvas.width = width; plantCanvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    const sectionRect = plantSection.getBoundingClientRect();
    const scrollFraction = Math.min(1, Math.max(0, -sectionRect.top / Math.max(1, sectionRect.height - innerHeight)));
    const yaw = -.28 + scrollFraction * .75 + Math.sin(time * .00016) * .12;
    const tilt = .30;
    const faces = parts.flatMap(part => boxFaces(part,yaw,tilt,part.stage===activeStep)).sort((a,b)=>b.depth-a.depth);
    const triangles = [];
    for (const face of faces) for (const corner of face.corners) vertex(triangles,corner,face.rgba,yaw,tilt);
    const lines = [];
    const lineColour = [0.7,0.88,0.85,.38];
    for (let x = -4; x <= 4; x += 1) line(lines,[x,-1.42,-1.7],[x,-1.42,1.7],lineColour,yaw,tilt);
    for (let z = -1.5; z <= 1.5; z += .5) line(lines,[-4,-1.42,z],[4,-1.42,z],lineColour,yaw,tilt);
    const pipe = [0.82,.91,.87,.7];
    const segments = [[[-2.55,.25,0],[-2.45,.25,0]],[[-.4,1.1,0],[0,1.1,0]],[[1.1,.9,0],[1.48,.2,0]],[[2.6,-.1,0],[2.82,-.1,0]],[[3.1,.15,0],[3.35,.15,0]],[[-1.8,-.7,0],[-1.8,-1.1,0]]];
    for (const [a,b] of segments) line(lines,a,b,pipe,yaw,tilt);
    const detail = [.86,.96,.92,.75], hot = [1,.63,.38,.8];
    // The fine lines describe the process, not measured machine dimensions.
    for (let i = 0; i < 5; i++) {
      const x = -2.33 + i * .27;
      line(lines,[x,-.22,-.58],[x,-.22,.58],hot,yaw,tilt); // grate bars
    }
    for (let i = 0; i < 6; i++) {
      const x = .12 + i * .17;
      line(lines,[x,-.25,.57],[x,1.52,.57],detail,yaw,tilt); // boiler tubes
    }
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, b = (i+1) * Math.PI / 8;
      line(lines,[2.05+Math.cos(a)*.29,-.35+Math.sin(a)*.29,.52],[2.05+Math.cos(b)*.29,-.35+Math.sin(b)*.29,.52],detail,yaw,tilt); // turbine wheel
    }
    for (const y of [-.25,.6,1.45,2.2]) {
      line(lines,[3.34,y,.23],[3.76,y,.23],detail,yaw,tilt); // stack bands
    }
    line(lines,[-3.54,.9,.48],[-2.67,.9,.48],detail,yaw,tilt); // hopper rim
    line(lines,[-2.2,-.94,.40],[-1.3,-.94,.40],detail,yaw,tilt); // ash bin rim
    const points = [];
    for (const flow of flowPaths) {
      for (let i = 0; i < 14; i++) {
        const phase = (i/14 + time * .00012) % 1;
        vertex(points,samplePath(flow.points,phase),color(flow.colour,1,.8),yaw,tilt);
      }
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    const draw = (data, mode, size) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      gl.uniform1f(pointSize, size);
      gl.drawArrays(mode, 0, data.length / 7);
    };
    draw(triangles, gl.TRIANGLES, 1);
    draw(lines, gl.LINES, 1);
    draw(points, gl.POINTS, 4 * ratio);
    hotspotButtons.forEach((button,index) => {
      const q = project(labels[index][1],yaw,tilt);
      button.style.left = `${(q[0]+1)*50}%`;
      button.style.top = `${(1-q[1])*50}%`;
      button.classList.toggle('is-active', index === activeStep);
    });
  }

  function updateStep() {
    if (!plantVisible) return;
    const centre = innerHeight * .55;
    let best = 0, distance = Infinity;
    steps.forEach((step,index) => {
      const r = step.getBoundingClientRect();
      const d = Math.abs((r.top+r.bottom)/2 - centre);
      if (d < distance) { distance = d; best = index; }
    });
    if (best !== activeStep) {
      activeStep = best;
      steps.forEach((step,index)=>step.classList.toggle('is-active',index===best));
      progressLabel.textContent = `0${best+1} / 06`;
    }
  }
  function updateCounters(time) {
    if (!counterStart || countersDone) return;
    const fraction = Math.min(1, (time-counterStart)/1100);
    const eased = 1 - Math.pow(1-fraction,3);
    for (const node of counters) {
      const places = Number(node.dataset.decimals || 0);
      const value = Number(node.dataset.count) * eased;
      node.textContent = new Intl.NumberFormat('en-GB',{minimumFractionDigits:places,maximumFractionDigits:places}).format(value);
    }
    if (fraction === 1) countersDone = true;
  }
  function tick(time) {
    raf = 0;
    if (document.hidden || reduced.matches) return;
    if (time-lastFrame < 1000/30) { raf = requestAnimationFrame(tick); return; }
    lastFrame = time;
    frameTimes.push(time);
    if (frameTimes.length > 90) frameTimes.shift();
    updateStep();
    drawBackdrop(time);
    drawPlant(time);
    updateCounters(time);
    if (movingPointer) {
      glow.style.left = `${pointerX}px`; glow.style.top = `${pointerY}px`;
      movingPointer = false;
    }
    const hero = document.querySelector('.hero');
    if (hero.getBoundingClientRect().bottom > 0) {
      const drift = Math.min(28, Math.max(0, scrollY * .06));
      document.querySelector('.hero-drawing').style.transform = `translateY(${drift}px)`;
    }
    raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && !document.hidden && !reduced.matches) raf = requestAnimationFrame(tick); }
  document.addEventListener('visibilitychange', () => {
    marquee.classList.toggle('is-playing', marqueeVisible && !document.hidden);
    start();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) { cancelAnimationFrame(raf); raf = 0; backdrop.getContext('2d').clearRect(0,0,backdrop.width,backdrop.height); plantStage.classList.remove('has-webgl'); hotspotLayer.hidden = true; } else { if (webgl) { plantStage.classList.add('has-webgl'); hotspotLayer.hidden = false; } start(); } });
  start();
})();
