// modes/matrix.js
// matrix digital rain renderer - canvas-based, configurable color and speed
// v1.0 - Doles

// ─── module state ─────────────────────────────────────────────────────────────

let rafId     = null;
let canvas    = null;
let ctx       = null;
let cols      = [];
let color     = '#00ff41';
let speed     = 5;
let frameSkip = 0;  // counts frames to skip based on speed setting
let frameCount = 0;

// katakana + latin + digits for that authentic look
const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF';
const FONT_SIZE = 14;

// ─── helpers ──────────────────────────────────────────────────────────────────

function resize() {
  if (!canvas) return;
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  const colCount = Math.floor(canvas.width / FONT_SIZE);

  // reset columns, preserve existing ones where possible
  cols = Array.from({ length: colCount }, (_, i) => cols[i] ?? Math.random() * -canvas.height);
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

// ─── render loop ──────────────────────────────────────────────────────────────

function draw() {
  rafId = requestAnimationFrame(draw);

  // throttle draw calls based on speed (1=slow, 10=fast)
  // speed 10 = draw every frame, speed 1 = draw every 10 frames
  frameCount++;
  frameSkip = Math.floor((10 - speed) * 1.5);
  if (frameCount % (frameSkip + 1) !== 0) return;

  const rgb = hexToRgb(color);

  // semi-transparent black overlay creates the fade trail
  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.font = `${FONT_SIZE}px 'JetBrains Mono', monospace`;

  for (let i = 0; i < cols.length; i++) {
    const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    const x = i * FONT_SIZE;
    const y = cols[i] * FONT_SIZE;

    // leading character is bright white, rest are the chosen color
    if (Math.random() < 0.05) {
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = `rgba(${rgb}, ${0.6 + Math.random() * 0.4})`;
    }

    ctx.fillText(glyph, x, y);

    // reset column to top with some randomness to keep it organic
    if (y > canvas.height && Math.random() > 0.975) {
      cols[i] = 0;
    }
    cols[i] += 1;
  }
}

// ─── public api ───────────────────────────────────────────────────────────────

export function initMatrix(canvasEl, initialColor, initialSpeed) {
  canvas = canvasEl;
  ctx    = canvas.getContext('2d');
  color  = initialColor;
  speed  = initialSpeed;

  resize();
  window.addEventListener('resize', resize);

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  draw();
}

export function destroyMatrix() {
  if (!rafId) return;
  cancelAnimationFrame(rafId);
  rafId = null;
  window.removeEventListener('resize', resize);

  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas = null;
  ctx    = null;
  cols   = [];
}

export function setMatrixColor(c) { color = c; }
export function setMatrixSpeed(s) { speed = s; }
