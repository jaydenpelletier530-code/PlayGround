import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const PLAY_RADIUS = 81.5;
export const WORLD_LIMIT = 102;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const clamp01 = (value) => clamp(value, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (v - a) / (b - a);
export const smoothstep = (edge0, edge1, value) => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
export const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));
export const angleDelta = (from, to) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const dampAngle = (current, target, lambda, dt) => current + angleDelta(current, target) * (1 - Math.exp(-lambda * dt));
export const randRange = (rng, min, max) => min + (max - min) * rng();
export const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashInt(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Bruit de valeur lissé, borné [0, 1]. */
export function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hashInt(ix, iy);
  const b = hashInt(ix + 1, iy);
  const c = hashInt(ix, iy + 1);
  const d = hashInt(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Bruit fractal, borné [0, 1]. */
export function fbm(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
    x += 17.13;
    y -= 9.71;
  }
  return sum / norm;
}

/** Contour irrégulier du rivage de l'île. */
export function shoreRadius(angle) {
  return 88.6
    + Math.sin(angle * 3 + 0.8) * 2.1
    + Math.sin(angle * 5 - 0.4) * 1.15
    + Math.sin(angle * 9 + 1.7) * 0.55
    + Math.sin(angle * 2 - 1.1) * 1.3;
}

export function formatScore(value) {
  return Math.round(value).toLocaleString('fr-FR');
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Texture radiale douce, utilisée pour les halos et les particules. */
export function makeGlowTexture(size = 64, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.42)') {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Halo en forme d'étoile à quatre branches (éclats, sève). */
export function makeSparkTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 2; i += 1) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.98);
    ctx.quadraticCurveTo(c * 0.08, -c * 0.12, c * 0.98, 0);
    ctx.quadraticCurveTo(c * 0.08, c * 0.12, 0, c * 0.98);
    ctx.quadraticCurveTo(-c * 0.08, c * 0.12, -c * 0.98, 0);
    ctx.quadraticCurveTo(-c * 0.08, -c * 0.12, 0, -c * 0.98);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Retourne un point uniformément réparti dans un disque. */
export function randomPointInDisc(rng, radius) {
  const a = rng() * TAU;
  const r = Math.sqrt(rng()) * radius;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

export function colorCss(hex) {
  return `#${new THREE.Color(hex).getHexString()}`;
}
