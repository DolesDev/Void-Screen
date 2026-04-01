// modes/dvd.js
// dvd logo bounce - recolors via css filter, corner hit celebration
// v1.3 - Doles

// ─── module state ─────────────────────────────────────────────────────────────

let rafId  = null;
let logoEl = null;
let imgEl  = null;

let x = 0, y = 0;
let vx = 1.8, vy = 1.2;

// distinct colors with enough perceptual distance that every change is obvious
// using explicit rgb values via filter tricks rather than hue steps which can
// produce near-identical results when hues are close
const COLORS = [
  { h: 0,   s: 5, b: 1.0 },   // white
  { h: 0,   s: 8, b: 0.9 },   // red
  { h: 30,  s: 8, b: 0.9 },   // orange
  { h: 55,  s: 8, b: 0.9 },   // yellow
  { h: 120, s: 8, b: 0.85 },  // green
  { h: 180, s: 8, b: 0.85 },  // cyan
  { h: 210, s: 8, b: 0.85 },  // blue
  { h: 270, s: 8, b: 0.85 },  // purple
  { h: 300, s: 8, b: 0.85 },  // magenta
];
let colorIdx = 0;

// ─── helpers ──────────────────────────────────────────────────────────────────

function nextColor() {
  // always advance by at least 2 steps so consecutive colors are never adjacent
  colorIdx = (colorIdx + 2 + Math.floor(Math.random() * (COLORS.length - 3))) % COLORS.length;
  applyColor();
}

function applyColor() {
  const c = COLORS[colorIdx];
  imgEl.style.filter = `brightness(0) invert(1) sepia(1) saturate(${c.s}) hue-rotate(${c.h}deg) brightness(${c.b})`;
}

// ─── corner celebration ───────────────────────────────────────────────────────

function triggerCornerCelebration() {
  // spawn a burst of confetti particles using a temporary canvas overlay
  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50';
  overlay.width  = window.innerWidth;
  overlay.height = window.innerHeight;
  document.body.appendChild(overlay);

  const ctx      = overlay.getContext('2d');
  const confetti = [];
  const colors   = ['#ff3c3c','#ff8c00','#ffe000','#39d353','#00cfff','#a78bfa','#f472b6','#fff'];

  for (let i = 0; i < 120; i++) {
    confetti.push({
      x:    x + logoEl.offsetWidth  / 2,
      y:    y + logoEl.offsetHeight / 2,
      vx:   (Math.random() - 0.5) * 14,
      vy:   (Math.random() - 0.5) * 14 - 4,
      size: 4 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot:  Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.3,
      life: 1,
    });
  }

  let frame;
  function animateConfetti() {
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    let allDead = true;
    for (const p of confetti) {
      p.x   += p.vx;
      p.y   += p.vy;
      p.vy  += 0.35;   // gravity
      p.vx  *= 0.98;
      p.rot += p.vrot;
      p.life -= 0.018;
      if (p.life <= 0) continue;
      allDead = false;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (!allDead) {
      frame = requestAnimationFrame(animateConfetti);
    } else {
      overlay.remove();
    }
  }
  animateConfetti();
}

// ─── animation loop ───────────────────────────────────────────────────────────

function tick() {
  rafId = requestAnimationFrame(tick);

  const maxX = window.innerWidth  - logoEl.offsetWidth;
  const maxY = window.innerHeight - logoEl.offsetHeight;

  x += vx;
  y += vy;

  let hitWallCount = 0;

  if (x <= 0)    { x = 0;    vx =  Math.abs(vx); hitWallCount++; }
  if (x >= maxX) { x = maxX; vx = -Math.abs(vx); hitWallCount++; }
  if (y <= 0)    { y = 0;    vy =  Math.abs(vy); hitWallCount++; }
  if (y >= maxY) { y = maxY; vy = -Math.abs(vy); hitWallCount++; }

  if (hitWallCount > 0) {
    nextColor();
    // corner = hit two walls at once
    if (hitWallCount === 2) triggerCornerCelebration();
  }

  logoEl.style.left = `${x}px`;
  logoEl.style.top  = `${y}px`;
}

// ─── public api ───────────────────────────────────────────────────────────────

export function initDvd(logo) {
  logoEl = logo;
  imgEl  = logo.querySelector('img');

  x = window.innerWidth  / 2 - logoEl.offsetWidth  / 2;
  y = window.innerHeight / 2 - logoEl.offsetHeight / 2;

  applyColor();
  logoEl.style.left = `${x}px`;
  logoEl.style.top  = `${y}px`;

  tick();
}

export function destroyDvd() {
  if (!rafId) return;
  cancelAnimationFrame(rafId);
  rafId  = null;
  logoEl = null;
  imgEl  = null;
}
