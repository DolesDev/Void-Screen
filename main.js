// main.js
// entry point - wires up the ui, manages mode switching, and owns screen state
// v1.2 - Doles

import { initMatrix, destroyMatrix, setMatrixColor, setMatrixSpeed } from './modes/matrix.js';
import { initStarfield, destroyStarfield, setStarSpeed, setStarDensity, setStarExtras } from './modes/starfield.js';
import { initDvd, destroyDvd } from './modes/dvd.js';
import { initFire, destroyFire, stokefire } from './modes/fire.js';
import { initTerminal, destroyTerminal, setTerminalColor, setTerminalSpeed } from './modes/terminal.js';

// ─── state ────────────────────────────────────────────────────────────────────

const state = {
  mode: 'solid',
  color: '#000000',
  brightness: 1,
};

// ─── element refs ─────────────────────────────────────────────────────────────

const body          = document.body;
const canvas        = document.getElementById('fx-canvas');
const fireCanvas    = document.getElementById('fire-canvas');
const uiPanel       = document.getElementById('ui-panel');
const hideHint      = document.getElementById('hide-hint');
const modeBtns      = document.querySelectorAll('.mode-btn');
const swatches      = document.querySelectorAll('.swatch:not(.custom-swatch)');
const customSwatch  = document.getElementById('custom-swatch');
const colorPicker   = document.getElementById('color-picker');
const brightnessEl  = document.getElementById('brightness-slider');
const brightnessVal = document.getElementById('brightness-val');
const stokeBtn      = document.getElementById('stoke-btn');

const controlGroups = {
  solid:     document.getElementById('color-controls'),
  keylight:  document.getElementById('keylight-controls'),
  matrix:    document.getElementById('matrix-controls'),
  starfield: document.getElementById('starfield-controls'),
  terminal:  document.getElementById('terminal-controls'),
  dvd:  document.getElementById('dvd-controls'),
  fire: null,
};

const modeLayers = {
  terminal:  document.getElementById('terminal-container'),
  dvd:       document.getElementById('dvd-container'),
  keylight:  document.getElementById('keylight-container'),
};

// ─── ui auto-hide ─────────────────────────────────────────────────────────────

let hideTimer = null;
const HIDE_DELAY = 3000;

function showUi() {
  uiPanel.classList.add('visible');
  body.classList.add('ui-active');
  body.classList.remove('cursor-hidden');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideUi, HIDE_DELAY);
}

function hideUi() {
  uiPanel.classList.remove('visible');
  body.classList.remove('ui-active');
  body.classList.add('cursor-hidden');
}

document.addEventListener('mousemove', showUi);
document.addEventListener('mousedown', showUi);
document.addEventListener('keydown', showUi);
document.addEventListener('touchstart', showUi, { passive: true });

document.addEventListener('mousemove', () => {
  hideHint.classList.add('gone');
  // fade the fullscreen hint slightly after the controls hint
  setTimeout(() => document.getElementById('fs-hint').classList.add('gone'), 1200);
}, { once: true });
hideTimer = setTimeout(hideUi, HIDE_DELAY + 1000);

// ─── mode switching ───────────────────────────────────────────────────────────

function teardownCurrentMode() {
  destroyMatrix();
  destroyStarfield();
  destroyDvd();
  destroyFire();
  destroyTerminal();

  canvas.classList.remove('active');
  fireCanvas.classList.add('hidden');

  for (const layer of Object.values(modeLayers)) {
    if (layer) layer.classList.add('hidden');
  }
  for (const group of Object.values(controlGroups)) {
    if (group) group.classList.add('hidden');
  }
}

function activateMode(mode) {
  teardownCurrentMode();
  state.mode = mode;

  // stoke button visibility is gated on this class in css
  body.classList.toggle('mode-fire', mode === 'fire');

  const group = controlGroups[mode];
  if (group) group.classList.remove('hidden');

  switch (mode) {
    case 'solid':
      applyColor(state.color);
      break;

    case 'keylight':
      body.style.background = '#000';
      modeLayers.keylight.classList.remove('hidden');
      applyKeyLight();
      break;

    case 'matrix':
      body.style.background = '#000';
      canvas.classList.add('active');
      initMatrix(canvas, currentMatrixColor, currentMatrixSpeed);
      break;

    case 'starfield':
      body.style.background = '#000';
      canvas.classList.add('active');
      initStarfield(canvas, currentStarSpeed, currentStarDensity, getStarExtras());
      break;

    case 'dvd':
      body.style.background = '#000';
      modeLayers.dvd.classList.remove('hidden');
      initDvd(document.getElementById('dvd-logo'));
      break;

    case 'fire':
      body.style.background = '#000';
      fireCanvas.classList.remove('hidden');
      initFire(fireCanvas);
      break;

    case 'terminal':
      body.style.background = '#000';
      modeLayers.terminal.classList.remove('hidden');
      initTerminal(
        document.getElementById('terminal-output'),
        currentTerminalColor,
        currentTerminalSpeed
      );
      break;
  }
}

modeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    modeBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activateMode(btn.dataset.mode);
  });
});

// ─── solid color ──────────────────────────────────────────────────────────────

function applyColor(hex) {
  state.color = hex;
  body.style.background = hex;
}

swatches.forEach(sw => {
  sw.addEventListener('click', () => {
    swatches.forEach(s => s.classList.remove('active'));
    customSwatch.classList.remove('active');
    sw.classList.add('active');
    applyColor(sw.dataset.color);
    colorPicker.value = sw.dataset.color;
  });
});

colorPicker.addEventListener('input', (e) => {
  swatches.forEach(s => s.classList.remove('active'));
  customSwatch.classList.add('active');
  applyColor(e.target.value);
});

customSwatch.addEventListener('click', (e) => {
  if (e.target !== colorPicker) colorPicker.click();
});

// ─── brightness ───────────────────────────────────────────────────────────────

brightnessEl.addEventListener('input', () => {
  const val = brightnessEl.value / 100;
  state.brightness = val;
  document.documentElement.style.setProperty('--brightness', val);
  brightnessVal.textContent = `${brightnessEl.value}%`;
});

// ─── key light ────────────────────────────────────────────────────────────────

let currentKeyTemp       = 5600;
let currentKeyBrightness = 100;

function kelvinToRgb(kelvin) {
  const temp = kelvin / 100;
  let r, g, b;

  r = temp <= 66
    ? 255
    : Math.max(0, Math.min(255, 329.698727446 * Math.pow(temp - 60, -0.1332047592)));

  g = temp <= 66
    ? Math.max(0, Math.min(255, 99.4708025861 * Math.log(temp) - 161.1195681661))
    : Math.max(0, Math.min(255, 288.1221695283 * Math.pow(temp - 60, -0.0755148492)));

  b = temp >= 66 ? 255
    : temp <= 19  ? 0
    : Math.max(0, Math.min(255, 138.5177312231 * Math.log(temp - 10) - 305.0447927307));

  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}

function applyKeyLight() {
  const { r, g, b } = kelvinToRgb(currentKeyTemp);
  const f  = currentKeyBrightness / 100;
  modeLayers.keylight.style.background = `rgb(${Math.round(r*f)},${Math.round(g*f)},${Math.round(b*f)})`;
}

document.getElementById('keylight-temp').addEventListener('input', (e) => {
  currentKeyTemp = parseInt(e.target.value);
  document.getElementById('keylight-temp-val').textContent = `${currentKeyTemp}K`;
  document.querySelectorAll('.kl-preset').forEach(b => b.classList.remove('active'));
  if (state.mode === 'keylight') applyKeyLight();
});

document.getElementById('keylight-brightness').addEventListener('input', (e) => {
  currentKeyBrightness = parseInt(e.target.value);
  document.getElementById('keylight-brightness-val').textContent = `${currentKeyBrightness}%`;
  if (state.mode === 'keylight') applyKeyLight();
});

document.querySelectorAll('.kl-preset').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.kl-preset').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentKeyTemp = parseInt(btn.dataset.temp);
    document.getElementById('keylight-temp').value = currentKeyTemp;
    document.getElementById('keylight-temp-val').textContent = `${currentKeyTemp}K`;
    if (state.mode === 'keylight') applyKeyLight();
  });
});

// ─── matrix controls ──────────────────────────────────────────────────────────

let currentMatrixColor = '#00ff41';
let currentMatrixSpeed = 5;

document.querySelectorAll('#matrix-controls .m-swatch').forEach(sw => {
  sw.addEventListener('click', () => {
    document.querySelectorAll('#matrix-controls .m-swatch').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    currentMatrixColor = sw.dataset.color;
    if (state.mode === 'matrix') setMatrixColor(currentMatrixColor);
  });
});

document.getElementById('matrix-speed').addEventListener('input', (e) => {
  currentMatrixSpeed = parseInt(e.target.value);
  if (state.mode === 'matrix') setMatrixSpeed(currentMatrixSpeed);
});

// ─── starfield controls ───────────────────────────────────────────────────────

let currentStarSpeed   = 4;
let currentStarDensity = 5;

function getStarExtras() {
  return {
    galaxies: document.getElementById('star-galaxies').checked,
    planets:  document.getElementById('star-planets').checked,
    ufo:      document.getElementById('star-ufo').checked,
  };
}

document.getElementById('star-speed').addEventListener('input', (e) => {
  currentStarSpeed = parseInt(e.target.value);
  if (state.mode === 'starfield') setStarSpeed(currentStarSpeed);
});

document.getElementById('star-density').addEventListener('input', (e) => {
  currentStarDensity = parseInt(e.target.value);
  if (state.mode === 'starfield') setStarDensity(currentStarDensity);
});

['star-galaxies', 'star-planets', 'star-ufo'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    if (state.mode === 'starfield') setStarExtras(getStarExtras());
  });
});

// ─── stoke button ─────────────────────────────────────────────────────────────

stokeBtn.addEventListener('click', () => {
  if (state.mode === 'fire') stokefire();
});

// ─── terminal controls ────────────────────────────────────────────────────────

let currentTerminalColor = '#00ff41';
let currentTerminalSpeed = 5;

document.querySelectorAll('#terminal-controls .m-swatch').forEach(sw => {
  sw.addEventListener('click', () => {
    document.querySelectorAll('#terminal-controls .m-swatch').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    currentTerminalColor = sw.dataset.color;
    if (state.mode === 'terminal') setTerminalColor(currentTerminalColor);
  });
});

document.getElementById('terminal-speed').addEventListener('input', (e) => {
  currentTerminalSpeed = parseInt(e.target.value);
  if (state.mode === 'terminal') setTerminalSpeed(currentTerminalSpeed);
});

// ─── fullscreen ──────────────────────────────────────────────────────────────

const fsBtn       = document.getElementById('fullscreen-btn');
const fsIconEnter = document.getElementById('fs-icon-enter');
const fsIconExit  = document.getElementById('fs-icon-exit');

function updateFsIcon() {
  const isFs = !!document.fullscreenElement;
  fsIconEnter.style.display = isFs ? 'none'  : 'block';
  fsIconExit.style.display  = isFs ? 'block' : 'none';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

fsBtn.addEventListener('click', toggleFullscreen);
document.addEventListener('dblclick', (e) => {
  // don't trigger on clicks inside the ui panel
  if (!e.target.closest('#ui-panel')) toggleFullscreen();
});
document.addEventListener('fullscreenchange', updateFsIcon);

// ─── dvd size ─────────────────────────────────────────────────────────────────

let currentDvdSize = 220;

document.querySelectorAll('[data-dvd-size]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-dvd-size]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentDvdSize = parseInt(btn.dataset.dvdSize);
    const logo = document.getElementById('dvd-logo');
    logo.style.width = currentDvdSize + 'px';
  });
});

// ─── init ─────────────────────────────────────────────────────────────────────

activateMode('solid');
applyColor('#000000');
