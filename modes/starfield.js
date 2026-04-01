// modes/starfield.js
// warp-speed starfield with optional extras: galaxies, planets, roaming ufos
// v1.2 - Doles

// ─── module state ─────────────────────────────────────────────────────────────

let rafId   = null;
let canvas  = null;
let ctx     = null;
let stars   = [];
let speed   = 4;
let density = 5;
let extras  = { galaxies: false, planets: false, ufo: false };

let planets  = [];
let galaxies = [];
let ufos     = [];
let ufoSpawning = false;  // prevents the spawn loop from firing every frame

let frameCount = 0;

const DENSITY_MAP = [80, 150, 220, 300, 380, 460, 560, 680, 800, 1000];

// ─── stars ────────────────────────────────────────────────────────────────────

function makeStar() {
  return {
    x:  (Math.random() - 0.5) * canvas.width,
    y:  (Math.random() - 0.5) * canvas.height,
    z:  Math.random() * canvas.width,
    pz: 0,
  };
}

function resetStars() {
  stars = Array.from({ length: DENSITY_MAP[density - 1] }, makeStar);
}

// ─── planets ──────────────────────────────────────────────────────────────────

const PLANET_PALETTES = [
  { base: [180, 60, 14],  dark: [100, 30, 5],   atmo: [220, 100, 40],  bands: true  },  // mars
  { base: [200, 170, 100], dark: [140, 110, 60], atmo: [230, 200, 140], bands: true  },  // saturn
  { base: [60, 140, 180],  dark: [30, 80, 120],  atmo: [100, 180, 220], bands: false },  // ice giant
  { base: [120, 100, 80],  dark: [70, 55, 40],   atmo: [160, 140, 110], bands: true  },  // rocky
  { base: [200, 155, 50],  dark: [140, 100, 20], atmo: [230, 190, 80],  bands: true  },  // gas giant
];

function makePlanet() {
  const r       = 22 + Math.random() * 50;
  const palette = PLANET_PALETTES[Math.floor(Math.random() * PLANET_PALETTES.length)];
  const hasRing = Math.random() < 0.35;
  const tilt    = (Math.random() - 0.5) * 0.4;  // ring tilt angle
  return {
    x: r * 2 + Math.random() * (canvas.width  - r * 4),
    y: r * 2 + Math.random() * (canvas.height - r * 4),
    r, palette, hasRing, tilt,
    opacity: 0,
    fadeIn: true,
    bandOffsets: Array.from({ length: 6 }, () => (Math.random() - 0.5) * r * 0.4),
  };
}

function resetPlanets() {
  if (!extras.planets) { planets = []; return; }
  planets = Array.from({ length: 2 + Math.floor(Math.random() * 2) }, makePlanet);
}

function drawPlanets() {
  console.log(canvas.width, canvas.height, window.innerWidth, window.innerHeight);
  for (const p of planets) {
    if (p.fadeIn) {
      p.opacity = Math.min(1, p.opacity + 0.004);
      if (p.opacity >= 1) p.fadeIn = false;
    }
    ctx.save();
    ctx.globalAlpha = p.opacity;

    const { base, dark, atmo, bands } = p.palette;
    const [br, bg, bb] = base;
    const [dr, dg, db] = dark;
    const [ar, ag, ab] = atmo;

    // ring back half (behind planet)
    if (p.hasRing) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt);
      ctx.scale(1, 0.28);
      // draw only the back arc (pi to 2pi)
      const rGrad = ctx.createLinearGradient(-p.r * 2.5, 0, p.r * 2.5, 0);
      rGrad.addColorStop(0,    `rgba(${dr},${dg},${db},0)`);
      rGrad.addColorStop(0.15, `rgba(${br},${bg},${bb},0.5)`);
      rGrad.addColorStop(0.5,  `rgba(${br},${bg},${bb},0.25)`);
      rGrad.addColorStop(0.85, `rgba(${br},${bg},${bb},0.5)`);
      rGrad.addColorStop(1,    `rgba(${dr},${dg},${db},0)`);
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 2.2, Math.PI, Math.PI * 2);
      ctx.lineWidth = p.r * 0.4;
      ctx.strokeStyle = rGrad;
      ctx.stroke();
      ctx.restore();
    }

    // clip to sphere for all surface drawing
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.clip();

    // base color
    const baseGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    baseGrad.addColorStop(0, `rgb(${br},${bg},${bb})`);
    baseGrad.addColorStop(1, `rgb(${dr},${dg},${db})`);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);

    // equatorial bands (gas/rocky planets)
    if (bands) {
      const bandHeights = [0.18, 0.14, 0.12, 0.16, 0.13, 0.12];
      let by = p.y - p.r * 0.75;
      for (let i = 0; i < bandHeights.length; i++) {
        const bh = bandHeights[i] * p.r * 2;
        const yOff = p.bandOffsets[i];
        const alpha = 0.08 + Math.random() * 0.0;  // fixed per planet
        // alternate lighter and darker bands
        const col = i % 2 === 0
          ? `rgba(${Math.min(255, br + 30)},${Math.min(255, bg + 20)},${Math.min(255, bb + 10)},${alpha + 0.05})`
          : `rgba(${Math.max(0, br - 25)},${Math.max(0, bg - 20)},${Math.max(0, db - 10)},${alpha})`;
        ctx.fillStyle = col;
        ctx.fillRect(p.x - p.r, by + yOff, p.r * 2, bh);
        by += bh;
      }
    }

    // terminator shadow - dark half coming from one side
    const shadowGrad = ctx.createLinearGradient(p.x - p.r, p.y, p.x + p.r * 0.3, p.y);
    shadowGrad.addColorStop(0,    `rgba(0,0,0,0.72)`);
    shadowGrad.addColorStop(0.45, `rgba(0,0,0,0.15)`);
    shadowGrad.addColorStop(0.75, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);

    ctx.restore();  // unclip

    // atmosphere rim glow
    const rim = ctx.createRadialGradient(p.x, p.y, p.r * 0.78, p.x, p.y, p.r * 1.22);
    rim.addColorStop(0,    'transparent');
    rim.addColorStop(0.55, `rgba(${ar},${ag},${ab},0.14)`);
    rim.addColorStop(1,    'transparent');
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.22, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();

    // specular highlight - upper right brightspot
    const spec = ctx.createRadialGradient(p.x + p.r * 0.3, p.y - p.r * 0.35, 0, p.x + p.r * 0.3, p.y - p.r * 0.35, p.r * 0.55);
    spec.addColorStop(0,   'rgba(255,255,255,0.22)');
    spec.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    spec.addColorStop(1,   'transparent');
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = spec;
    ctx.fill();

    // ring front half (in front of planet)
    if (p.hasRing) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt);
      ctx.scale(1, 0.28);
      const rGrad = ctx.createLinearGradient(-p.r * 2.5, 0, p.r * 2.5, 0);
      rGrad.addColorStop(0,    `rgba(${dr},${dg},${db},0)`);
      rGrad.addColorStop(0.15, `rgba(${br},${bg},${bb},0.6)`);
      rGrad.addColorStop(0.5,  `rgba(${br},${bg},${bb},0.3)`);
      rGrad.addColorStop(0.85, `rgba(${br},${bg},${bb},0.6)`);
      rGrad.addColorStop(1,    `rgba(${dr},${dg},${db},0)`);
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 2.2, 0, Math.PI);
      ctx.lineWidth = p.r * 0.4;
      ctx.strokeStyle = rGrad;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();  // globalAlpha
  }
}

// ─── galaxies ─────────────────────────────────────────────────────────────────

function makeGalaxy() {
  const arms   = 2 + Math.floor(Math.random() * 2);  // 2 or 3 arms
  const size   = 70 + Math.random() * 100;
  const hue    = Math.floor(Math.random() * 80) + 190;  // blue to violet range
  const angle  = Math.random() * Math.PI;
  const tilt   = 0.25 + Math.random() * 0.45;

  // pre-generate star positions along logarithmic spiral arms
  const starCount = 220 + Math.floor(Math.random() * 180);
  const starDots  = [];
  for (let i = 0; i < starCount; i++) {
    const arm      = Math.floor(Math.random() * arms);
    const t        = Math.random();
    const r        = t * size;
    // logarithmic spiral: angle grows with radius
    const theta    = (arm / arms) * Math.PI * 2 + t * 3.5 + (Math.random() - 0.5) * 0.8;
    const scatter  = (0.06 + t * 0.12) * size;
    const sx       = Math.cos(theta) * r + (Math.random() - 0.5) * scatter;
    const sy       = Math.sin(theta) * r + (Math.random() - 0.5) * scatter;
    // brightness fades with distance from core
    const brightness = 0.3 + (1 - t) * 0.7;
    // color shifts: core is warm white, arms are cooler blue
    const starHue  = hue + (1 - t) * 40;
    starDots.push({ x: sx, y: sy, brightness, hue: starHue, size: 0.4 + Math.random() * 1.2 * (1 - t * 0.7) });
  }

  return {
    x: 80  + Math.random() * (canvas.width  - 160),
    y: 60  + Math.random() * (canvas.height - 120),
    size, hue, angle, tilt, starDots,
    opacity: 0,
    fadeIn: true,
  };
}

function resetGalaxies() {
  if (!extras.galaxies) { galaxies = []; return; }
  galaxies = Array.from({ length: 3 }, makeGalaxy);
}

function drawGalaxies() {
  for (const g of galaxies) {
    if (g.fadeIn) {
      g.opacity = Math.min(1, g.opacity + 0.002);
      if (g.opacity >= 1) g.fadeIn = false;
    }
    ctx.save();
    ctx.globalAlpha = g.opacity * 0.75;
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.scale(1, g.tilt);

    // dust cloud base
    const dust = ctx.createRadialGradient(0, 0, 0, 0, 0, g.size * 0.9);
    dust.addColorStop(0,   `hsla(${g.hue + 30}, 50%, 20%, 0.3)`);
    dust.addColorStop(0.4, `hsla(${g.hue}, 40%, 12%, 0.15)`);
    dust.addColorStop(1,   'transparent');
    ctx.fillStyle = dust;
    ctx.beginPath();
    ctx.ellipse(0, 0, g.size * 0.9, g.size * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // draw individual star dots along the spiral arms
    for (const s of g.starDots) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${s.hue}, 70%, ${50 + s.brightness * 45}%, ${s.brightness * 0.9})`;
      ctx.fill();
    }

    // bright core bloom (on top of stars)
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, g.size * 0.18);
    core.addColorStop(0,   `hsla(${g.hue + 50}, 90%, 95%, 0.95)`);
    core.addColorStop(0.3, `hsla(${g.hue + 30}, 80%, 75%, 0.5)`);
    core.addColorStop(0.7, `hsla(${g.hue}, 60%, 50%, 0.2)`);
    core.addColorStop(1,   'transparent');
    ctx.beginPath();
    ctx.arc(0, 0, g.size * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = core;
    ctx.fill();

    ctx.restore();
  }
}

// ─── ufos ─────────────────────────────────────────────────────────────────────

function makeUfo() {
  const edge = Math.floor(Math.random() * 4);
  let x, y;
  if      (edge === 0) { x = -80;                      y = Math.random() * canvas.height; }
  else if (edge === 1) { x = canvas.width  + 80;       y = Math.random() * canvas.height; }
  else if (edge === 2) { x = Math.random() * canvas.width; y = -80; }
  else                 { x = Math.random() * canvas.width; y = canvas.height + 80; }

  const tx   = 100 + Math.random() * (canvas.width  - 200);
  const ty   = 100 + Math.random() * (canvas.height - 200);
  const dist = Math.hypot(tx - x, ty - y);
  const spd  = 1 + Math.random() * 1.5;

  return {
    x, y, tx, ty,
    vx: ((tx - x) / dist) * spd,
    vy: ((ty - y) / dist) * spd,
    done: false,
    bobPhase: Math.random() * Math.PI * 2,
    beamOn: false,
    beamTimer: 60 + Math.floor(Math.random() * 80),
    localFrame: 0,
  };
}

function resetUfos() {
  ufos = [];
  ufoSpawning = false;
  if (!extras.ufo) return;
  // start with exactly one
  setTimeout(() => {
    if (extras.ufo) ufos.push(makeUfo());
  }, 1000);
}

function scheduleNextUfo() {
  if (ufoSpawning || !extras.ufo) return;
  ufoSpawning = true;
  setTimeout(() => {
    ufoSpawning = false;
    if (extras.ufo) ufos.push(makeUfo());
  }, 4000 + Math.random() * 6000);
}

function drawUfos() {
  for (let i = ufos.length - 1; i >= 0; i--) {
    const u = ufos[i];
    if (u.done) { ufos.splice(i, 1); scheduleNextUfo(); continue; }

    u.localFrame++;
    u.x += u.vx;
    u.y += u.vy + Math.sin(u.localFrame * 0.05 + u.bobPhase) * 0.35;

    // mark done if past target or off canvas
    const dist = Math.hypot(u.tx - u.x, u.ty - u.y);
    if (dist < 6 || u.x < -140 || u.x > canvas.width + 140 || u.y < -140 || u.y > canvas.height + 140) {
      u.done = true;
      continue;
    }

    u.beamTimer--;
    if (u.beamTimer <= 0) {
      u.beamOn    = !u.beamOn;
      u.beamTimer = u.beamOn
        ? 20 + Math.floor(Math.random() * 35)
        : 50 + Math.floor(Math.random() * 100);
    }

    ctx.save();
    ctx.translate(u.x, u.y);

    // tractor beam
    if (u.beamOn) {
      const beam = ctx.createLinearGradient(0, 8, 0, 65);
      beam.addColorStop(0, 'rgba(160, 255, 160, 0.4)');
      beam.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.moveTo(-7, 8);
      ctx.lineTo(7, 8);
      ctx.lineTo(22, 65);
      ctx.lineTo(-22, 65);
      ctx.closePath();
      ctx.fillStyle = beam;
      ctx.fill();
    }

    // shadow under saucer
    ctx.save();
    ctx.scale(1, 0.3);
    const shadow = ctx.createRadialGradient(0, 30, 0, 0, 30, 26);
    shadow.addColorStop(0, 'rgba(0,0,0,0.35)');
    shadow.addColorStop(1, 'transparent');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 30, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // saucer body with gradient
    const bodyGrad = ctx.createLinearGradient(0, -8, 0, 10);
    bodyGrad.addColorStop(0, '#c0c0c0');
    bodyGrad.addColorStop(0.5, '#888');
    bodyGrad.addColorStop(1, '#555');
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // dome
    const domeGrad = ctx.createRadialGradient(-4, -5, 1, 0, -2, 12);
    domeGrad.addColorStop(0, 'rgba(220, 255, 230, 0.9)');
    domeGrad.addColorStop(0.5, 'rgba(140, 200, 160, 0.6)');
    domeGrad.addColorStop(1, 'rgba(60, 120, 80, 0.3)');
    ctx.beginPath();
    ctx.ellipse(0, -1, 13, 10, 0, Math.PI, 0);
    ctx.fillStyle = domeGrad;
    ctx.fill();

    // rim lights
    const lightCols = ['#ff3333', '#33ff33', '#3366ff', '#ffcc00'];
    for (let j = 0; j < 4; j++) {
      const lx = (j - 1.5) * 11;
      const blink = (u.localFrame + j * 7) % 28 < 10;
      ctx.beginPath();
      ctx.arc(lx, 6, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = blink ? lightCols[j] : '#222';
      ctx.fill();
    }

    ctx.restore();
  }
}

// ─── resize ───────────────────────────────────────────────────────────────────

function resize() {
  if (!canvas) return;
  canvas.width  = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;
  resetStars();
  resetPlanets();
  resetGalaxies();
  resetUfos();
}

// ─── render loop ──────────────────────────────────────────────────────────────

function draw() {
  rafId = requestAnimationFrame(draw);
  frameCount++;

  // save a clean state at the top of every frame, restore at the bottom --
  // this is the only reliable way to reset clip paths between frames since
  // setTransform resets transforms but NOT clips. any leaked clip from a
  // mismatched save/restore inside drawPlanets gets nuked here.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const w  = canvas.width;
  const h  = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const spd = speed * 4;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 0, w, h);

  if (extras.galaxies) drawGalaxies();
  if (extras.planets)  drawPlanets();

  for (const star of stars) {
    star.pz = star.z;
    star.z -= spd;

    if (star.z <= 0) {
      star.x  = (Math.random() - 0.5) * w;
      star.y  = (Math.random() - 0.5) * h;
      star.z  = w;
      star.pz = w;
      continue;
    }

    const sx = (star.x / star.z)  * w + cx;
    const sy = (star.y / star.z)  * h + cy;
    const px = (star.x / star.pz) * w + cx;
    const py = (star.y / star.pz) * h + cy;

    const bright = 1 - star.z / w;
    const size   = Math.max(0.5, bright * 2.5);

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(sx, sy);
    ctx.strokeStyle = `rgba(255, 255, 255, ${bright})`;
    ctx.lineWidth = size;
    ctx.stroke();
  }

  if (extras.ufo) drawUfos();

  ctx.restore();  // back to the clean state we saved at the top - kills any leaked clips
}

// ─── public api ───────────────────────────────────────────────────────────────

export function initStarfield(canvasEl, initialSpeed, initialDensity, initialExtras) {
  canvas  = canvasEl;
  ctx     = canvas.getContext('2d');
  speed   = initialSpeed;
  density = initialDensity;
  extras  = { ...initialExtras };

  resize();
  window.addEventListener('resize', resize);

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  draw();
}

export function destroyStarfield() {
  if (!rafId) return;
  cancelAnimationFrame(rafId);
  rafId = null;
  window.removeEventListener('resize', resize);
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas = null; ctx = null;
  stars = []; planets = []; galaxies = []; ufos = [];
  ufoSpawning = false;
}

export function setStarSpeed(s)   { speed = s; }
export function setStarDensity(d) { density = d; if (stars.length) resetStars(); }
export function setStarExtras(e) {
  const prev = { ...extras };
  extras = { ...e };
  if (extras.planets  !== prev.planets)  resetPlanets();
  if (extras.galaxies !== prev.galaxies) resetGalaxies();
  if (extras.ufo      !== prev.ufo)      resetUfos();
}
