/* Motion tokens. The durations and curves live in site.css (:root) and nowhere
   else; scripts read them from there. Reduced motion sets every duration to 0. */
window.motion = (function () {
  var css = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  var time = function (v) { return /ms$/.test(v) ? parseFloat(v) : (parseFloat(v) || 0) * 1000; };
  return {
    ms: function (name) { return time(css('--dur-' + name)); },
    loop: function (name) { return time(css('--loop-' + name)) / 1000; },
    ease: function (name) { return css('--ease-' + name) || 'ease'; },
    curve: function (name) {
      var m = css('--ease-' + name).match(/cubic-bezier\(([^)]+)\)/);
      return m ? m[1].split(',').map(Number) : [0.42, 0, 0.58, 1];
    }
  };
})();

/* Small, shared animation loop. No network calls, storage or external code.
   The theme toggle lives in theme.js. */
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

  /* Certificates. Add one object per certificate here and the section appears on the page.
     Name, awarding body, month and year, and one short line on what it covers.
     No certificate numbers, student numbers, dates of birth or addresses, and no scans: type it in. */
  const CERTIFICATES = [
    { name: 'First aid course', from: 'British Red Cross', date: 'November 2026', covers: 'First aid learning: the first response to a casualty, bleeding, burns and choking. A learning record, not a workplace first aid qualification.' },
    { name: 'Certificate of Completion - Academic Study Techniques 2.1', from: 'East Sussex College Group (CPD enrichment)', date: 'August 2026', covers: 'Study skills for higher level work: reading, notes, research and written assignments.' },
    { name: 'Certificate of Completion - Building Confidence and Personal Emotional Resilience 2.2', from: 'East Sussex College Group (CPD enrichment)', date: 'August 2026', covers: 'Confidence, managing pressure and personal resilience.' },
    { name: 'Certificate of Completion - British Values 3.0', from: 'East Sussex College Group (CPD enrichment)', date: 'August 2026', covers: 'British values, the rule of law, individual liberty and mutual respect.' },
    { name: 'Certificate of Completion - Extremism and Prevent Awareness 3.0', from: 'East Sussex College Group (CPD enrichment)', date: 'August 2026', covers: 'Awareness of extremism and the Prevent duty.' },
    { name: 'Google AI Professional Learning Path - AI Fundamentals', from: 'Coursera (self-paced study)', date: '2026', covers: 'How AI models work and how to use them well.' },
    { name: 'Google AI Professional Learning Path - Brainstorming and Planning', from: 'Coursera (self-paced study)', date: '2026', covers: 'Using AI to plan work and generate options.' },
    { name: 'Google AI Professional Learning Path - Research and Insights', from: 'Coursera (self-paced study)', date: '2026', covers: 'Research with AI and judging the sources it gives.' },
    { name: 'Google AI Professional Learning Path - Writing and Communicating', from: 'Coursera (self-paced study)', date: '2026', covers: 'Drafting and editing clear written work with AI assistance.' },
    { name: 'Google AI Professional Learning Path - Content Creation', from: 'Coursera (self-paced study)', date: '2026', covers: 'Making images, text and other content with AI tools.' },
    { name: 'Google AI Professional Learning Path - Data Analysis', from: 'Coursera (self-paced study)', date: '2026', covers: 'Reading data and drawing conclusions with AI help.' },
    { name: 'Google AI Professional Learning Path - App Building', from: 'Coursera (self-paced study)', date: '2026', covers: 'Building a small working app with AI assistance.' },
    { name: 'Spreadsheets for Beginners Using Google Sheets', from: 'Coursera (self-paced study)', date: '2026', covers: 'Formulas, functions, formatting, sorting, filtering and charts.' },
    { name: 'Basics of Robotics with Siemens', from: 'Coursera (self-paced study)', date: '2026', covers: 'Sensors, actuators, control systems and the basics of industrial automation.' },
    { name: 'Virtual Work Experience - Certificate of Achievement', from: 'Young Professionals', date: 'October 2021', covers: 'Work experience tasks done online.' }
  ];
  const certSection = document.querySelector('#certificates');
  if (certSection && CERTIFICATES.length) {
    const list = document.querySelector('#certificate-list');
    // One record opens larger, the same way a trade photo does.
    const viewer = document.createElement('dialog');
    viewer.className = 'viewer cert-viewer';
    viewer.setAttribute('aria-label', 'Certificate');
    viewer.innerHTML = '<div class="cert-view"><p class="cert-kicker">Certificate</p><h3></h3><p class="cert-meta"></p><p class="cert-covers"></p></div>' +
      '<button class="viewer-close" type="button" aria-label="Close the certificate">×</button>';
    document.body.append(viewer);
    const openCert = c => {
      viewer.querySelector('h3').textContent = c.name;
      viewer.querySelector('.cert-meta').textContent = `${c.from} · ${c.date}`;
      viewer.querySelector('.cert-covers').textContent = c.covers;
      viewer.showModal();
    };
    viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });

    for (const c of CERTIFICATES) {
      const li = document.createElement('li');
      const name = document.createElement('h3');
      const meta = document.createElement('p');
      const covers = document.createElement('p');
      name.textContent = c.name;
      meta.className = 'certificate-meta';
      meta.textContent = `${c.from} · ${c.date}`;
      covers.textContent = c.covers;
      li.append(name, meta, covers);
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.setAttribute('aria-label', `Open ${c.name}`);
      li.addEventListener('click', () => openCert(c));
      li.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openCert(c); }
      });
      list.append(li);
    }
    certSection.hidden = false;
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return; // The inline SVG and all text remain available.


  const plantCanvas = document.querySelector('#plant-canvas');
  const plantStage = document.querySelector('#plant-stage');
  const plantSection = document.querySelector('#plant');
  const steps = [...document.querySelectorAll('.plant-step')];
  const hotspotLayer = document.querySelector('#plant-hotspots');
  const progressLabel = document.querySelector('#stage-progress');
  const counters = [...document.querySelectorAll('[data-count]')];
  let webgl = null;
  let plantSeen = false;
  // A parked tab (see the tab code) is still in the page but not on screen.
  const plantShown = () => plantSeen && !plantSection.classList.contains('tab-parked');
  let activeStep = 0;
  let counterStart = 0;
  let countersDone = false;
  let raf = 0;
  let lastFrame = 0;
  let pointerX = innerWidth / 2;
  let pointerY = innerHeight / 2;
  let movingPointer = false;

  const glow = document.createElement('div');
  glow.className = 'cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.append(glow);
  addEventListener('pointermove', event => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    movingPointer = true;
    glow.classList.add('is-visible');
    start();
  }, { passive: true });
  addEventListener('pointerleave', () => glow.classList.remove('is-visible'));


  document.documentElement.classList.add('motion-ready');

  // Each section's content fades up as it appears. A section that the tab bar
  // has hidden is not on screen, so its content waits for its own tab.
  const revealTargets = [...document.querySelectorAll('.section-heading h1, .section-heading h2, .section-heading p:not(.eyebrow), .about-copy p, .now-layout p:not(.eyebrow), .contact-layout p:not(.eyebrow), .case-study, .feature-card, .trade-card, .method-grid article, .certificate-list li, .hardware-links a, .offers')];
  revealTargets.forEach((node, index) => {
    node.dataset.reveal = '';
    node.style.setProperty('--i', index % 3);
  });
  // Anything already on screen when this runs stays as it was painted: no blink.
  revealTargets.forEach(node => {
    const r = node.getBoundingClientRect();
    if (r.height && r.top < innerHeight && r.bottom > 0) node.classList.add('in-view');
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

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === plantSection) plantSeen = entry.isIntersecting;
      if (entry.target.classList.contains('model-stats') && entry.isIntersecting && !counterStart) {
        counterStart = performance.now();
      }
    }
    start();
  }, { rootMargin: '100px 0px' });
  visibility.observe(plantSection);
  visibility.observe(document.querySelector('.model-stats'));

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
    if (!webgl || !plantShown()) return;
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
    if (!plantShown()) return;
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
    const fraction = Math.min(1, (time-counterStart)/(motion.ms('slow')*2 || 1));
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
    updateStep();
    drawPlant(time);
    updateCounters(time);
    if (movingPointer) {
      glow.style.transform = `translate(${pointerX}px, ${pointerY}px) translate(-50%, -50%)`;
      movingPointer = false;
    }
    // Ask for another frame only while something on screen still moves.
    if ((webgl && plantShown()) || (counterStart && !countersDone)) raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && !document.hidden && !reduced.matches) raf = requestAnimationFrame(tick); }
  document.addEventListener('visibilitychange', () => {
    start();
  });
  document.addEventListener('tabchange', start);
  reduced.addEventListener('change', () => { if (reduced.matches) { cancelAnimationFrame(raf); raf = 0; plantStage.classList.remove('has-webgl'); hotspotLayer.hidden = true; } else { if (webgl) { plantStage.classList.add('has-webgl'); hotspotLayer.hidden = false; } start(); } });
  start();
})();

/* proof strip: pointer, focus and tap show one note, inline */
(function(){
  var s=document.querySelector('.proof-strip');if(!s)return;
  var it=[].slice.call(s.querySelectorAll('.proof'));
  function f(o,v){o.setAttribute('aria-expanded',v?'true':'false');o.querySelector('i').hidden=!v;}
  function c(x){it.forEach(function(o){if(o!==x)f(o,false);});}
  it.forEach(function(o){
    var on=function(){c(o);f(o,true);},off=function(){f(o,false);};
    o.addEventListener('click',function(){var v=o.getAttribute('aria-expanded')!=='true';c(o);f(o,v);});
    o.addEventListener('focus',function(){if(o.matches(':focus-visible'))on();});
    o.addEventListener('blur',off);
    if(window.matchMedia('(hover:hover)').matches){o.addEventListener('mouseenter',on);o.addEventListener('mouseleave',off);}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape')c(null);});
})();

/* Home: the arm's labels. Hover, tap or focus a part to read what it does.
   Every note sits in the same grid cell, so the caption keeps the height of the
   longest one and never jumps; the old note leaves before the new one arrives
   (CSS, on the quick token). A hidden live line reads the change out. */
(function () {
  var svg = document.querySelector('.arm-svg');
  var live = document.querySelector('#arm-caption');
  var stack = document.querySelector('.arm-notes');
  if (!svg || !live || !stack) return;
  var rest = live.textContent;
  var NOTES = {
    fingers: 'Four fingers in three parts and a thumb in two, with a pin at each joint so the hand can curl.',
    palm: 'The palm plate. Screw holes hold it on, and the pad in the middle is where a sensor would sit.',
    wrist: 'The wrist gimbal. A ring turns the hand and takes the pull of the tendons.',
    forearm: 'The forearm shell. It holds the servo and leaves space for power.',
    servo: 'The servo. It turns electrical power into movement for the wrist and fingers.',
    cable: 'The cable. It carries power and signals from the arm to the hand.',
    tendons: 'The tendons. Thin lines that pull a finger closed when the motor turns.'
  };
  var notes = { '': stack.querySelector('.arm-note') }, names = {}, current = '';
  [].slice.call(svg.querySelectorAll('[data-part]')).forEach(function (part) {
    var key = part.getAttribute('data-part');
    if (!NOTES[key] || notes[key]) return;
    names[key] = part.getAttribute('aria-label') || key.charAt(0).toUpperCase() + key.slice(1);
    var el = document.createElement('span'), b = document.createElement('b');
    el.className = 'arm-note';
    b.textContent = names[key];
    el.append(b, document.createTextNode(' - ' + NOTES[key]));
    stack.append(el);
    notes[key] = el;
  });
  function set(key) {
    if (key === current) return;
    current = key;
    Object.keys(notes).forEach(function (k) { notes[k].classList.toggle('is-on', k === key); });
    live.textContent = key ? names[key] + ' - ' + NOTES[key] : rest;
  }
  [].slice.call(svg.querySelectorAll('[data-part]')).forEach(function (part) {
    var key = part.getAttribute('data-part');
    var on = function () { set(key); };
    var off = function (event) {
      // A finger lifting off the screen is not a reason to hide what it just tapped.
      if (event && event.pointerType === 'touch') return;
      if (current === key) set('');
    };
    part.addEventListener('pointerenter', on);
    part.addEventListener('focus', on);
    part.addEventListener('click', on);
    part.addEventListener('pointerleave', off);
    part.addEventListener('blur', function () { if (current === key) set(''); });
    part.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); on(); }
    });
  });
  document.addEventListener('click', function (event) {
    if (!event.target.closest || !event.target.closest('.arm-svg [data-part]')) set('');
  });
})();

/* One section at a time. The tab bar replaces the flat scroll page:
   each tab shows its own sections and hides the rest. */
(function () {
  var TABS = [
    { id: 'home', label: 'Home', sections: [] },
    { id: 'trade', label: 'Trade work', sections: ['#trade'] },
    { id: 'work', label: 'Projects', sections: ['#work'] },
    { id: 'study', label: 'Education', sections: ['#study', '#certificates'] },
    { id: 'plant', label: 'Engineering', sections: ['#plant'] },
    { id: 'hardware', label: 'Hardware', sections: ['#hardware'] },
    { id: 'about', label: 'About', sections: ['#about', '#method', '#now'] },
    { id: 'contact', label: 'Contact', sections: ['#contact'] }
  ];
  var hero = document.querySelector('.hero');
  var header = document.querySelector('.site-header');
  if (!hero || !header) return;

  var trade = document.querySelector('#trade');
  if (!trade) {
    trade = document.createElement('section');
    trade.id = 'trade';
    trade.className = 'section wrap trade-section';
    trade.setAttribute('aria-labelledby', 'trade-title');
    trade.innerHTML = '<h1 class="sr-only">Trade work</h1><div class="section-heading"><div><p class="eyebrow">Trade work</p><h2 id="trade-title">Bathrooms, plumbing and tiling.</h2></div><p>Paid work I have done: bathroom refits, plumbing, tiling and garden decking, finished to a standard I would accept in my own home.</p></div>' +
      '<p class="trade-own">Every photo here is my own work from a paid job. The bathroom jobs included removing the old suite, running the pipework, tiling and fitting the new suite.</p>' +
      '<div class="trade-grid" id="trade-grid">' +
      '<article class="trade-card"><h3>Bathroom fitting</h3><p>I removed the old suite, set up the pipework, then fitted the new bath, basin, toilet and shower.</p></article>' +
      '<article class="trade-card"><h3>Plumbing</h3><p>I connected and secured the fixtures, then checked for leaks and correct flow before anything was closed in.</p></article>' +
      '<article class="trade-card"><h3>Tiling</h3><p>I set out walls and floors from a datum, cut them accurately to reduce waste, and finished with clean joints.</p></article>' +
      '</div>';
    hero.after(trade);
  }


  // The bar, its tabs and the hint are in the page (index.html) so the first
  // paint already has them; build them here only if a page lacks them.
  var bar = document.querySelector('.tabbar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'tabbar';
    bar.innerHTML = '<div class="tablist" role="tablist" aria-label="Sections" aria-describedby="tab-hint">' +
      TABS.map(function (t) { return '<button type="button" role="tab" data-label="' + t.label + '" data-tab="' + t.id + '" aria-selected="false" tabindex="-1">' + t.label + '</button>'; }).join('') +
      '</div><a class="tab-skills" href="skills.html">Skills</a>';
    header.after(bar);
  }
  if (!document.querySelector('#tab-hint')) {
    var hint = document.createElement('p');
    hint.className = 'tab-hint';
    hint.id = 'tab-hint';
    hint.textContent = 'Use the left and right arrow keys to move between tabs.';
    bar.after(hint);
  }
  var buttons = {};
  TABS.forEach(function (tab) {
    var b = bar.querySelector('[data-tab="' + tab.id + '"]');
    b.addEventListener('click', function () { show(tab.id, true); });
    buttons[tab.id] = b;
  });

  // Left and right arrows move between tabs, and open the tab they land on.
  bar.addEventListener('keydown', function (event) {
    var keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (keys.indexOf(event.key) === -1) return;
    var list = TABS.map(function (t) { return buttons[t.id]; });
    var at = list.indexOf(document.activeElement);
    if (at === -1) return;
    event.preventDefault();
    var next = event.key === 'Home' ? 0
      : event.key === 'End' ? list.length - 1
      : (at + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
    list[next].focus();
    show(TABS[next].id, true);
  });

  var all = [hero, trade].concat(Array.prototype.slice.call(document.querySelectorAll('#plant, #work, #study, #certificates, #about, #method, #hardware, #now, #contact')));

  /* A tab change: the old section leaves (quick), the page goes back to the top
     while nothing is on screen, then the new section arrives (normal). The two
     steps run in turn, never together. Durations come from the motion tokens,
     so reduced motion (all 0) makes the change instant. */
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var live = [];      // the sections in the page flow right now
  var target = null;  // the tab the visitor last chose
  var run = 0;        // guards a change that a newer choice has replaced
  var timer = 0;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function nodesFor(tab) {
    return all.filter(function (node) {
      return node === hero ? tab.id === 'home' : tab.sections.some(function (sel) { return node.matches(sel); });
    });
  }

  // Exactly these nodes are in the flow; every other section is display:none.
  // The page's data-tab (set before the first paint) follows, so the CSS that
  // chose the first tab agrees with every later one.
  var stage = document.querySelector('main');
  // A section that has been laid out once is parked when its tab is closed: it
  // stays in the page, out of the flow, invisible and skipped by the browser
  // (content-visibility:hidden), which keeps its layout for the next open.
  function settle(nodes, id) {
    if (id) document.documentElement.dataset.tab = id;
    stage.classList.remove('tab-out', 'tab-in');
    all.forEach(function (node) {
      var on = nodes.indexOf(node) !== -1;
      node.classList.remove('tab-out', 'tab-in');
      if (on) node.laid = true;
      node.classList.toggle('tab-parked', !on && !!node.laid);
      node.style.display = on ? '' : (node.laid ? 'block' : 'none');
    });
    live = nodes;
    document.dispatchEvent(new CustomEvent('tabchange'));
  }

  // Only scroll when the page is not already at the top: a scroll makes the
  // browser lay the page out there and then.
  function top() { if (scrollY) scrollTo({ top: 0, behavior: 'instant' }); }

  function show(id, push, moved) {
    var tab = TABS.filter(function (t) { return t.id === id; })[0] || TABS[0];
    var next = nodesFor(tab);
    TABS.forEach(function (t) {
      buttons[t.id].setAttribute('aria-selected', t.id === tab.id ? 'true' : 'false');
      buttons[t.id].tabIndex = t.id === tab.id ? 0 : -1;
    });
    if (push) {
      // A new history entry per tab, so Back and Forward move between tabs.
      var url = tab.id === 'home' ? location.pathname + location.search : '#' + tab.id;
      if (fromHash() !== tab.id || (tab.id === 'home' && location.hash)) history.pushState(null, '', url);
    }
    if (target === tab.id) { if (push) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    var first = target === null;
    target = tab.id;
    var me = ++run;
    clearTimeout(timer);
    // After the first change the Home arrival never plays again.
    if (!first) document.documentElement.classList.add('is-return');

    // Picking a tab starts fetching and decoding its first images at once, off
    // the main thread, while the old tab is still leaving.
    setTimeout(function () { next.forEach(function (node) {
      [].slice.call(node.querySelectorAll('img[data-warm]')).forEach(function (img) {
        if (img.complete && img.naturalWidth) return;
        var copy = new Image();
        copy.decoding = 'async';
        if (img.sizes) copy.sizes = img.sizes;
        if (img.srcset) copy.srcset = img.srcset;
        copy.src = img.src;
        if (copy.decode) copy.decode().catch(function () {});
      });
    }); });

    var onScreen = live.filter(function (node) { return node.style.display !== 'none' && !node.classList.contains('tab-parked'); });
    var same = onScreen.length === next.length && next.every(function (node) { return onScreen.indexOf(node) !== -1; });
    var leave = motion.ms('quick'), arrive = motion.ms('normal');

    if (!leave || !onScreen.length || same) {
      settle(next, tab.id);
      if (push || moved) top();
      return;
    }

    // A newer choice clears this timer and starts again from a known list, so
    // nothing is left half faded or stuck hidden.
    // The fade runs on <main>, which keeps one layer of its own for good, so the
    // new panel is painted once rather than again when its fade ends.
    // The tap only marks the new tab; the fade starts on the next frame, so the
    // two never land in one long frame.
    requestAnimationFrame(function () {
      if (me !== run) return;
      stage.classList.remove('tab-in');
      stage.classList.add('tab-out');
    });
    timer = setTimeout(function () {
      if (me !== run) return;
      settle(next, tab.id);
      top();
      // What the new tab shows on arrival is already in place: it arrives with
      // the panel's own fade, not with a second fade of its own.
      next.forEach(function (node) {
        [].slice.call(node.querySelectorAll('[data-reveal]:not(.in-view)')).slice(0, 12).forEach(function (el) { el.classList.add('in-view', 'no-reveal'); });
      });
      stage.classList.remove('tab-out');
      stage.classList.add('tab-in');
      timer = setTimeout(function () {
        if (me === run) stage.classList.remove('tab-in');
      }, arrive);
    }, leave);
  }

  function fromHash() {
    var id = location.hash.replace('#', '');
    if (buttons[id]) return id;
    var map = { plant: 'plant', work: 'work', study: 'study', certificates: 'study', about: 'about', method: 'about', hardware: 'hardware', now: 'about', contact: 'contact', trade: 'trade' };
    return map[id] || 'home';
  }

  window.addEventListener('hashchange', function () { show(fromHash(), false, true); });
  window.addEventListener('popstate', function () { show(fromHash(), false, true); });
  calm.addEventListener('change', function () {
    if (!calm.matches) return;
    clearTimeout(timer);
    run++;
    settle(nodesFor(TABS.filter(function (t) { return t.id === target; })[0] || TABS[0]), target);
  });
  /* Pre-render: once the page is idle, the long tabs are shown hidden and out of
     the flow for two frames and then put back. Their text is laid out and shaped
     then, so the first real open has far less to do. It waits for a moment when
     the Home arm is still (or not on screen), so nothing visibly stutters. */
  var PRIME = ['work', 'study', 'about', 'trade'];
  function prime() {
    var id = PRIME.shift();
    if (!id) return;
    var tab = TABS.filter(function (t) { return t.id === id; })[0];
    var nodes = nodesFor(tab).filter(function (n) { return live.indexOf(n) === -1; });
    var arm = window.__arm;
    if (!nodes.length || calm.matches) return later();
    if (arm && arm.still && !arm.still()) { PRIME.unshift(id); return later(); }
    // Laid out for two frames as a parked section that is not yet skipped, then
    // parked for good: its layout is kept for the first real open.
    // Images keep their size (width and height) but not their source while this
    // happens, so nothing is fetched before the tab is actually picked.
    var held = [];
    nodes.forEach(function (n) {
      [].slice.call(n.querySelectorAll('img')).forEach(function (img) {
        held.push([img, img.getAttribute('src'), img.getAttribute('srcset')]);
        img.removeAttribute('srcset'); img.removeAttribute('src');
      });
      n.classList.add('tab-parked', 'tab-priming'); n.style.display = 'block';
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        nodes.forEach(function (n) { n.classList.remove('tab-priming'); });
        held.forEach(function (h) { if (h[2]) h[0].setAttribute('srcset', h[2]); if (h[1]) h[0].setAttribute('src', h[1]); });
        nodes.forEach(function (n) {
          if (live.indexOf(n) === -1) { n.laid = true; } else { n.classList.remove('tab-parked'); n.style.removeProperty('display'); }
        });
        later();
      });
    });
  }
  function later() {
    if (!PRIME.length) return;
    if ('requestIdleCallback' in window) requestIdleCallback(prime, { timeout: 4000 }); else setTimeout(prime);
  }
  addEventListener('load', later);

  try {
    var last = localStorage.getItem('tab');
    if (!location.hash && last && buttons[last] && last !== 'home') history.replaceState(null, '', '#' + last);
  } catch (e) { /* storage blocked: start on Home */ }
  show(fromHash(), false);
})();

/* Small pointer extras: a tilt and a glow on cards, a light on Home, a scroll
   line, project cards that open in place, and the beam in the Engineering tab.
   The pointer extras stay off on a touch screen and for reduced motion. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var pointerOn = function () { return fine.matches && !calm.matches; };

  // A thin line at the top shows how far down the page the visitor is.
  var progress = document.querySelector('.scroll-progress span');
  if (progress) {
    var queued = false;
    var drawLine = function () {
      var max = document.documentElement.scrollHeight - innerHeight;
      progress.style.width = (max > 0 ? Math.min(1, Math.max(0, scrollY / max)) * 100 : 0) + '%';
      queued = false;
    };
    addEventListener('scroll', function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(drawLine);
    }, { passive: true });
    addEventListener('resize', drawLine);
    drawLine();
  }

  // Cards lean a little towards the pointer, with a soft glow under it.
  [].slice.call(document.querySelectorAll('.feature-card, .trade-card')).forEach(function (card) {
    var frame = 0;
    card.addEventListener('pointermove', function (event) {
      if (!pointerOn() || event.pointerType === 'touch') return;
      var box = card.getBoundingClientRect();
      var px = (event.clientX - box.left) / box.width;
      var py = (event.clientY - box.top) / box.height;
      card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        card.classList.add('is-tilting');
        card.style.transform = 'perspective(700px) rotateX(' + ((0.5 - py) * 5).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * 5).toFixed(2) + 'deg) translateY(-3px)';
      });
    });
    card.addEventListener('pointerleave', function () {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      card.classList.remove('is-tilting');
      card.style.transform = '';
    });
  });

  // Home: a soft light follows the pointer behind the text and the arm.
  var hero = document.querySelector('.hero');
  var light = document.querySelector('.hero-light');
  if (hero && light) {
    hero.addEventListener('pointermove', function (event) {
      if (!pointerOn() || event.pointerType === 'touch') return;
      var box = hero.getBoundingClientRect();
      light.style.setProperty('--lx', ((event.clientX - box.left) / box.width * 100).toFixed(1) + '%');
      light.style.setProperty('--ly', ((event.clientY - box.top) / box.height * 100).toFixed(1) + '%');
      light.classList.add('is-on');
    });
    hero.addEventListener('pointerleave', function () { light.classList.remove('is-on'); });
  }

  // Project cards open in place. One is open at a time.
  var moreButtons = [].slice.call(document.querySelectorAll('.card-more'));
  var shut = function (button) {
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Read more';
    var panel = document.getElementById(button.getAttribute('aria-controls'));
    if (panel) panel.setAttribute('aria-hidden', 'true');
    var card = button.closest('.feature-card');
    if (card) card.classList.remove('is-open');
  };
  moreButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var open = button.getAttribute('aria-expanded') === 'true';
      moreButtons.forEach(function (other) { if (other !== button) shut(other); });
      if (open) { shut(button); return; }
      button.setAttribute('aria-expanded', 'true');
      button.textContent = 'Show less';
      var panel = document.getElementById(button.getAttribute('aria-controls'));
      if (panel) panel.setAttribute('aria-hidden', 'false');
      var card = button.closest('.feature-card');
      if (card) card.classList.add('is-open');
    });
  });

  // Engineering: a simply supported beam with one point load.
  var beam = document.querySelector('#beam');
  if (beam) {
    var svg = beam.querySelector('.beam-svg');
    var load = beam.querySelector('#beam-load');
    var loadRange = beam.querySelector('#beam-load-range');
    var spanRange = beam.querySelector('#beam-span-range');
    var loadOut = beam.querySelector('#beam-load-out');
    var spanOut = beam.querySelector('#beam-span-out');
    var raOut = beam.querySelector('#beam-ra');
    var rbOut = beam.querySelector('#beam-rb');
    var mOut = beam.querySelector('#beam-m');
    var A = 30, B = 330;
    var at = 0.5;

    var draw = function () {
      var P = Number(loadRange.value);
      var L = Number(spanRange.value);
      var a = at * L;
      var b = L - a;
      load.setAttribute('transform', 'translate(' + (A + at * (B - A)).toFixed(1) + ' 0)');
      loadOut.textContent = P.toFixed(0) + ' kN';
      spanOut.textContent = L.toFixed(1) + ' m';
      raOut.textContent = (P * b / L).toFixed(1) + ' kN';
      rbOut.textContent = (P * a / L).toFixed(1) + ' kN';
      mOut.textContent = (P * a * b / L).toFixed(1) + ' kNm';
      load.setAttribute('aria-valuenow', String(Math.round(at * 100)));
      load.setAttribute('aria-valuetext', 'Load ' + a.toFixed(1) + ' metres from A');
    };
    var fromPointer = function (event) {
      var box = svg.getBoundingClientRect();
      var x = (event.clientX - box.left) * (360 / box.width);
      at = Math.min(1, Math.max(0, (x - A) / (B - A)));
      draw();
    };
    var dragging = false;
    load.addEventListener('pointerdown', function (event) {
      dragging = true;
      load.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    load.addEventListener('pointermove', function (event) { if (dragging) fromPointer(event); });
    load.addEventListener('pointerup', function () { dragging = false; });
    load.addEventListener('pointercancel', function () { dragging = false; });
    load.addEventListener('keydown', function (event) {
      var step = event.shiftKey ? 0.1 : 0.02;
      if (event.key === 'ArrowLeft') { at = Math.max(0, at - step); draw(); event.preventDefault(); }
      if (event.key === 'ArrowRight') { at = Math.min(1, at + step); draw(); event.preventDefault(); }
    });
    loadRange.addEventListener('input', draw);
    spanRange.addEventListener('input', draw);
    draw();
  }
})();
