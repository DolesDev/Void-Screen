// modes/fire.js
// canvas particle fire with log pile, heat shimmer, and bellows stoking
// v1.0 - Doles

// ─── module state ─────────────────────────────────────────────────────────────

let rafId      = null;
let canvas     = null;
let ctx        = null;
let particles  = [];
let embers     = [];
let intensity  = 1.0;   // 1.0 = normal, goes up to 2.5 when stoked
let stokeTimer = null;

// base emit rate and particle cap
const BASE_RATE  = 18;
const MAX_PART   = 600;

// ─── color palette ────────────────────────────────────────────────────────────

// fire color stops keyed by particle age (0 = young/hot, 1 = old/cool)
// interpolated at draw time based on normalised lifetime
const FIRE_COLORS = [
  { t: 0.00, r: 255, g: 255, b: 220 },  // near-white hot core
  { t: 0.10, r: 255, g: 240, b: 60  },  // bright yellow
  { t: 0.28, r: 255, g: 160, b: 20  },  // orange
  { t: 0.50, r: 255, g: 60,  b: 5   },  // red-orange
  { t: 0.72, r: 180, g: 20,  b: 0   },  // deep red
  { t: 0.88, r: 80,  g: 8,   b: 0   },  // near-black ember
  { t: 1.00, r: 20,  g: 5,   b: 0   },  // gone
];

function fireColor(age) {
  // age is 0..1 where 0 = just born, 1 = dead
  let lo = FIRE_COLORS[0], hi = FIRE_COLORS[1];
  for (let i = 1; i < FIRE_COLORS.length; i++) {
    if (age <= FIRE_COLORS[i].t) {
      lo = FIRE_COLORS[i - 1];
      hi = FIRE_COLORS[i];
      break;
    }
    lo = hi = FIRE_COLORS[i];
  }
  const f = lo.t === hi.t ? 0 : (age - lo.t) / (hi.t - lo.t);
  return {
    r: Math.round(lo.r + (hi.r - lo.r) * f),
    g: Math.round(lo.g + (hi.g - lo.g) * f),
    b: Math.round(lo.b + (hi.b - lo.b) * f),
  };
}

// ─── particle factory ─────────────────────────────────────────────────────────

function makeParticle(baseX, baseY) {
  // spread horizontally along the log base width
  const spreadW = 160 * intensity;
  const x = baseX + (Math.random() - 0.5) * spreadW;
  const y = baseY - Math.random() * 10;

  // upward velocity, slight random horizontal drift
  const speed    = (1.2 + Math.random() * 2.8) * intensity;
  const angle    = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
  const lifetime = 60 + Math.random() * 80;

  return {
    x, y,
    vx: Math.cos(angle) * speed * 0.4,
    vy: Math.sin(angle) * speed,
    ax: (Math.random() - 0.5) * 0.06,  // tiny horizontal turbulence
    size: 4 + Math.random() * 14,
    lifetime,
    age: 0,
    shimmerX: (Math.random() - 0.5) * 3,  // per-particle heat shimmer offset
  };
}

function makeEmber(baseX, baseY) {
  const spreadW = 120 * intensity;
  return {
    x: baseX + (Math.random() - 0.5) * spreadW,
    y: baseY,
    vx: (Math.random() - 0.5) * 2.5,
    vy: -(1.5 + Math.random() * 3.5) * intensity,
    lifetime: 80 + Math.random() * 120,
    age: 0,
    size: 1 + Math.random() * 2,
  };
}

// ─── log pile drawing ─────────────────────────────────────────────────────────

function drawLogs(cx, logY) {
  // five logs arranged in a classic campfire X-cross + front logs pattern
  const logs = [
    { x: cx - 80, y: logY - 8,  w: 200, h: 20, angle: -0.38, dark: true  },
    { x: cx - 80, y: logY - 8,  w: 200, h: 20, angle:  0.38, dark: true  },
    { x: cx - 100, y: logY,     w: 180, h: 22, angle: -0.10, dark: false },
    { x: cx - 80,  y: logY,     w: 160, h: 22, angle:  0.10, dark: false },
    { x: cx - 70,  y: logY + 2, w: 140, h: 24, angle:  0,    dark: false },
  ];

  for (const log of logs) {
    ctx.save();
    ctx.translate(log.x + log.w / 2, log.y + log.h / 2);
    ctx.rotate(log.angle);

    const grad = ctx.createLinearGradient(0, -log.h / 2, 0, log.h / 2);
    if (log.dark) {
      grad.addColorStop(0, '#1a0a00');
      grad.addColorStop(1, '#0a0400');
    } else {
      grad.addColorStop(0, '#2e1500');
      grad.addColorStop(0.4, '#1f0e00');
      grad.addColorStop(1, '#0d0500');
    }

    // main log body
    ctx.beginPath();
    ctx.roundRect(-log.w / 2, -log.h / 2, log.w, log.h, log.h / 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // glowing top edge where fire touches the log
    const glow = ctx.createLinearGradient(0, -log.h / 2, 0, 0);
    glow.addColorStop(0, 'rgba(255, 120, 10, 0.25)');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fill();

    // end grain on the right side
    ctx.beginPath();
    ctx.ellipse(log.w / 2, 0, log.h * 0.55, log.h / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = log.dark ? '#150800' : '#221000';
    ctx.fill();
    // growth ring
    ctx.beginPath();
    ctx.ellipse(log.w / 2, 0, log.h * 0.28, log.h * 0.25, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,80,0,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }
}

// ─── ground glow ──────────────────────────────────────────────────────────────

function drawGround(cx, logY) {
  const glowH = Math.min(canvas.height, 500) * intensity;
  const glow = ctx.createRadialGradient(cx, logY + 20, 10, cx, logY + 20, glowH);
  glow.addColorStop(0,    `rgba(255, 100, 10, ${0.22 * intensity})`);
  glow.addColorStop(0.25, `rgba(220, 60,  5,  ${0.14 * intensity})`);
  glow.addColorStop(0.6,  `rgba(180, 30,  0,  ${0.06 * intensity})`);
  glow.addColorStop(1,    'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(cx, logY + 20, glowH * 1.4, glowH, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ─── render loop ──────────────────────────────────────────────────────────────

function draw() {
  rafId = requestAnimationFrame(draw);

  const w    = canvas.width;
  const h    = canvas.height;
  const cx   = w / 2;
  const logY = h * 0.72;   // log base sits at 72% down the screen

  // clear with a near-opaque black for motion blur / trails
  ctx.fillStyle = 'rgba(4, 1, 0, 0.55)';
  ctx.fillRect(0, 0, w, h);

  drawGround(cx, logY);

  // emit new particles this frame
  const emitCount = Math.floor(BASE_RATE * intensity);
  for (let i = 0; i < emitCount && particles.length < MAX_PART; i++) {
    particles.push(makeParticle(cx, logY));
  }

  // occasionally emit an ember
  if (Math.random() < 0.12 * intensity && embers.length < 60) {
    embers.push(makeEmber(cx, logY));
  }

  // draw particles back to front (oldest first so young/bright ones paint on top)
  particles.sort((a, b) => b.age - a.age);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';  // additive blend = realistic fire glow

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age++;

    if (p.age >= p.lifetime) {
      particles.splice(i, 1);
      continue;
    }

    const norm  = p.age / p.lifetime;
    const alpha = norm < 0.15
      ? norm / 0.15             // fade in quickly at birth
      : 1 - ((norm - 0.15) / 0.85);  // slow fade out for the rest of life
    const col   = fireColor(norm);
    const sz    = p.size * (1 - norm * 0.6);  // shrinks as it rises

    // apply physics
    p.vx += p.ax;
    // slight upward acceleration at base, drag higher up
    p.vy += norm < 0.3 ? -0.04 : 0.02;
    p.x  += p.vx;
    p.y  += p.vy;

    // heat shimmer - oscillate x slightly based on height
    const shimmer = Math.sin(p.age * 0.3 + p.shimmerX) * (1 - norm) * 1.5;

    const grad = ctx.createRadialGradient(p.x + shimmer, p.y, 0, p.x + shimmer, p.y, sz);
    grad.addColorStop(0,   `rgba(${col.r},${col.g},${col.b},${alpha})`);
    grad.addColorStop(0.4, `rgba(${col.r},${col.g},${col.b},${alpha * 0.6})`);
    grad.addColorStop(1,   'rgba(0,0,0,0)');

    ctx.beginPath();
    ctx.arc(p.x + shimmer, p.y, sz, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.restore();

  // draw embers on top with normal blend
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.age++;
    if (e.age >= e.lifetime) { embers.splice(i, 1); continue; }

    e.vx  *= 0.99;
    e.vy  += 0.03;   // slight gravity pull
    e.x   += e.vx;
    e.y   += e.vy;

    const norm  = e.age / e.lifetime;
    const alpha = norm < 0.2 ? 1 : 1 - ((norm - 0.2) / 0.8);
    // embers go white-yellow to orange to dark
    const hot   = norm < 0.5;

    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fillStyle = hot
      ? `rgba(255, ${180 + Math.floor((1 - norm * 2) * 75)}, 50, ${alpha})`
      : `rgba(${Math.floor(180 * (1 - norm))}, 30, 0, ${alpha * 0.6})`;
    ctx.fill();
  }

  // logs always render on top of the fire base
  drawLogs(cx, logY);
}

// ─── stoke ────────────────────────────────────────────────────────────────────

export function stokefire() {
  intensity = Math.min(2.5, intensity + 0.5);

  // burst of extra particles immediately
  const w   = canvas ? canvas.width  : 800;
  const h   = canvas ? canvas.height : 600;
  const cx  = w / 2;
  const logY = h * 0.72;
  for (let i = 0; i < 40; i++) {
    particles.push(makeParticle(cx, logY));
    if (Math.random() < 0.5) embers.push(makeEmber(cx, logY));
  }

  // decay back down over ~10 seconds
  clearTimeout(stokeTimer);
  stokeTimer = setTimeout(coolDown, 10000);
}

function coolDown() {
  if (intensity <= 1.0) return;
  intensity = Math.max(1.0, intensity - 0.12);
  if (intensity > 1.0) stokeTimer = setTimeout(coolDown, 400);
}

// ─── public api ───────────────────────────────────────────────────────────────

export function initFire(canvasEl) {
  canvas = canvasEl;
  ctx    = canvas.getContext('2d');
  intensity = 1.0;

  resize();
  window.addEventListener('resize', resize);

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  draw();
}

export function destroyFire() {
  if (!rafId) return;
  cancelAnimationFrame(rafId);
  rafId = null;
  clearTimeout(stokeTimer);
  window.removeEventListener('resize', resize);

  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas = null; ctx = null;
  particles = []; embers = [];
  intensity = 1.0;
}

function resize() {
  if (!canvas) return;
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}
