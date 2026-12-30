import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function addGrain(ctx, w, h, amount, rng) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function toTexture(c, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return t;
}

export function makePaverTexture() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(1337);
  ctx.fillStyle = '#5d5448';
  ctx.fillRect(0, 0, S, S);
  const slabW = 128, slabH = 64;
  for (let row = 0; row < S / slabH; row++) {
    const off = (row % 2) * (slabW / 2);
    for (let col = -1; col < S / slabW + 1; col++) {
      const x = col * slabW + off + 2;
      const y = row * slabH + 2;
      const v = rng();
      const r = 148 + Math.floor(v * 26);
      const g = 134 + Math.floor(v * 22);
      const b = 113 + Math.floor(v * 20);
      const grd = ctx.createLinearGradient(x, y, x + slabW, y + slabH);
      grd.addColorStop(0, `rgb(${r + 8},${g + 8},${b + 6})`);
      grd.addColorStop(1, `rgb(${r - 8},${g - 8},${b - 8})`);
      ctx.fillStyle = grd;
      ctx.fillRect(x, y, slabW - 4, slabH - 4);
      ctx.strokeStyle = 'rgba(55,45,36,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, slabW - 6, slabH - 6);
      if (rng() < 0.4) {
        ctx.strokeStyle = 'rgba(60,50,42,0.3)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const sx = x + 20 + rng() * 70, sy = y + 10 + rng() * 30;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rng() - 0.5) * 40, sy + 10 + rng() * 14);
        ctx.lineTo(sx + (rng() - 0.5) * 50, sy + 24 + rng() * 14);
        ctx.stroke();
      }
    }
  }
  // soft grime and damp patches
  for (let i = 0; i < 26; i++) {
    const x = rng() * S, y = rng() * S, r = 24 + rng() * 80;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const dark = rng() < 0.6;
    g.addColorStop(0, dark ? 'rgba(52,42,32,0.20)' : 'rgba(232,214,184,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  addGrain(ctx, S, S, 26, rng);
  return toTexture(c);
}

export function makeAsphaltTexture() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(4242);
  ctx.fillStyle = '#3b3b3d';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rng() * S, y = rng() * S, s = 1 + rng() * 2.2;
    const v = rng();
    ctx.fillStyle = v < 0.5 ? `rgba(20,20,22,${0.15 + rng() * 0.3})` : `rgba(130,128,122,${0.08 + rng() * 0.2})`;
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 8; i++) {
    let x = rng() * S, y = rng() * S;
    ctx.strokeStyle = 'rgba(18,18,20,0.45)';
    ctx.lineWidth = 1.4 + rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (rng() - 0.5) * 60; y += 20 + rng() * 35;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const x = rng() * S, y = rng() * S, r = 30 + rng() * 60;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(20,20,24,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  addGrain(ctx, S, S, 20, rng);
  return toTexture(c);
}

export function makeConcreteTexture() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(909);
  ctx.fillStyle = '#777268';
  ctx.fillRect(0, 0, S, S);
  const cell = 128;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const v = 148 + Math.floor(rng() * 22);
      ctx.fillStyle = `rgb(${v + 6},${v},${v - 12})`;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      ctx.strokeStyle = 'rgba(50,46,40,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = rng() * S, y = rng() * S, r = 20 + rng() * 70;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rng() < 0.6 ? 'rgba(50,45,38,0.20)' : 'rgba(230,222,206,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  addGrain(ctx, S, S, 24, rng);
  return toTexture(c);
}

export function makeStoneTexture() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(2121);
  ctx.fillStyle = '#7c6f5c';
  ctx.fillRect(0, 0, S, S);
  const bw = 128, bh = 64;
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 64;
    for (let col = -1; col < 3; col++) {
      const x = col * bw + off, y = row * bh;
      const v = 158 + Math.floor(rng() * 26);
      ctx.fillStyle = `rgb(${v + 12},${v + 2},${v - 22})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.strokeStyle = 'rgba(70,58,44,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, bw - 4, bh - 4);
      if (rng() < 0.5) {
        ctx.fillStyle = 'rgba(90,74,55,0.16)';
        ctx.fillRect(x + 8 + rng() * 50, y + 10 + rng() * 30, 12 + rng() * 28, 6 + rng() * 10);
      }
    }
  }
  addGrain(ctx, S, S, 22, rng);
  return toTexture(c);
}

export function makeGrassTexture() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(515);
  ctx.fillStyle = '#5b6338';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) {
    const x = rng() * S, y = rng() * S;
    const g = 78 + Math.floor(rng() * 46);
    ctx.fillStyle = `rgba(${g - 18},${g + 12},${g - 42},0.5)`;
    ctx.fillRect(x, y, 1 + rng() * 2, 2 + rng() * 4);
  }
  addGrain(ctx, S, S, 18, rng);
  return toTexture(c);
}

const FACADE_STYLES = {
  deco: { wall: '#c6ac83', wall2: '#b79b72', trim: '#dccaa9', frame: '#6f5a43', glass: '#3e4144', glass2: '#585a58', lit: '#e8b56f', litChance: 0.22, mode: 'wall' },
  decoDark: { wall: '#978267', wall2: '#867156', trim: '#b29c7d', frame: '#584736', glass: '#33373a', glass2: '#4b4f50', lit: '#e0a75f', litChance: 0.2, mode: 'wall' },
  brickRed: { wall: '#874837', wall2: '#7a3f30', trim: '#d2baa0', frame: '#5b3c30', glass: '#2d3439', glass2: '#49535a', lit: '#efbd77', litChance: 0.24, mode: 'brick' },
  brickBrown: { wall: '#6d4938', wall2: '#603e2f', trim: '#c3aa8d', frame: '#4a3227', glass: '#2c3338', glass2: '#444e54', lit: '#efba70', litChance: 0.22, mode: 'brick' },
  beige: { wall: '#b9a88d', wall2: '#aa987d', trim: '#d6c6aa', frame: '#74634f', glass: '#343c42', glass2: '#505a60', lit: '#eec17e', litChance: 0.18, mode: 'wall' },
  gray: { wall: '#848885', wall2: '#767a77', trim: '#a5a9a5', frame: '#4d5357', glass: '#2c373e', glass2: '#46555e', lit: '#e9bd7d', litChance: 0.2, mode: 'wall' },
  glassBlue: { glass: '#4f7b99', glass2: '#7aa4bd', mullion: '#243541', lit: '#d9e9ef', litChance: 0.12, mode: 'glass' },
  glassDark: { glass: '#394852', glass2: '#576a76', mullion: '#1c262d', lit: '#e8c28a', litChance: 0.2, mode: 'glass' },
  industrial: { wall: '#7e4538', wall2: '#703b2f', trim: '#9c6c58', frame: '#3b2b25', glass: '#2b3135', glass2: '#475158', lit: '#f0bd72', litChance: 0.16, mode: 'brick' },
};

export const FACADE_STYLE_NAMES = Object.keys(FACADE_STYLES);

export function makeFacadeTexture(styleName, seed = 1) {
  const s = FACADE_STYLES[styleName] || FACADE_STYLES.beige;
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed * 7919 + 17);
  const bay = 128, floor = 128;

  for (let fy = 0; fy < 2; fy++) {
    for (let fx = 0; fx < 2; fx++) {
      const ox = fx * bay, oy = fy * floor;
      if (s.mode === 'glass') {
        // curtain wall: four panes per bay/floor
        for (let py = 0; py < 2; py++) {
          for (let px = 0; px < 2; px++) {
            const x = ox + 6 + px * 60, y = oy + 6 + py * 60;
            const lit = rng() < s.litChance;
            const g = ctx.createLinearGradient(x, y, x + 52, y + 52);
            if (lit) {
              g.addColorStop(0, s.lit); g.addColorStop(1, '#f1d9a8');
            } else {
              g.addColorStop(0, s.glass2); g.addColorStop(0.55, s.glass); g.addColorStop(1, '#2c3b46');
            }
            ctx.fillStyle = g;
            ctx.fillRect(x, y, 54, 54);
            // sky reflection streak
            ctx.fillStyle = 'rgba(255,235,205,0.10)';
            ctx.beginPath();
            ctx.moveTo(x, y + 40); ctx.lineTo(x + 34, y); ctx.lineTo(x + 50, y); ctx.lineTo(x, y + 54);
            ctx.closePath(); ctx.fill();
          }
        }
        ctx.strokeStyle = s.mullion;
        ctx.lineWidth = 8;
        ctx.strokeRect(ox + 2, oy + 2, bay - 4, floor - 4);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ox + bay / 2, oy); ctx.lineTo(ox + bay / 2, oy + floor);
        ctx.moveTo(ox, oy + floor / 2); ctx.lineTo(ox + bay, oy + floor / 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(ox + 4, oy + 4, bay - 8, 6);
        continue;
      }

      // masonry wall
      const g = ctx.createLinearGradient(ox, oy, ox + bay, oy + floor);
      g.addColorStop(0, s.wall); g.addColorStop(1, s.wall2);
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, bay, floor);
      if (s.mode === 'brick') {
        ctx.strokeStyle = 'rgba(30,18,14,0.18)';
        ctx.lineWidth = 1;
        for (let y = 0; y < floor; y += 8) {
          ctx.beginPath(); ctx.moveTo(ox, oy + y + 0.5); ctx.lineTo(ox + bay, oy + y + 0.5); ctx.stroke();
          for (let x = ((y / 8) % 2) * 12; x < bay; x += 24) {
            ctx.beginPath(); ctx.moveTo(ox + x + 0.5, oy + y); ctx.lineTo(ox + x + 0.5, oy + y + 8); ctx.stroke();
          }
        }
      } else {
        // stone joints
        ctx.strokeStyle = 'rgba(70,56,42,0.14)';
        ctx.lineWidth = 1.5;
        for (let y = 32; y < floor; y += 32) {
          ctx.beginPath(); ctx.moveTo(ox, oy + y + 0.5); ctx.lineTo(ox + bay, oy + y + 0.5); ctx.stroke();
        }
      }
      // vertical pilaster shadow at bay edge
      ctx.fillStyle = 'rgba(40,28,18,0.12)';
      ctx.fillRect(ox, oy, 5, floor);

      // window
      const wx = ox + 34, wy = oy + 26, ww = 60, wh = 74;
      // frame / lintel
      ctx.fillStyle = s.trim;
      ctx.fillRect(wx - 6, wy - 8, ww + 12, 8);
      ctx.fillRect(wx - 5, wy, 5, wh);
      ctx.fillRect(wx + ww, wy, 5, wh);
      ctx.fillStyle = s.frame;
      ctx.fillRect(wx - 7, wy + wh, ww + 14, 7);
      const lit = rng() < s.litChance;
      const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (lit) {
        wg.addColorStop(0, s.lit); wg.addColorStop(0.7, '#f6d8a4'); wg.addColorStop(1, '#c68f4d');
      } else {
        wg.addColorStop(0, s.glass2); wg.addColorStop(0.5, s.glass); wg.addColorStop(1, '#232a2e');
      }
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // mullions
      ctx.fillStyle = lit ? 'rgba(90,55,25,0.55)' : 'rgba(20,24,28,0.8)';
      ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh * 0.46, ww, 4);
      // reflections / blinds
      if (!lit) {
        ctx.fillStyle = 'rgba(210,225,235,0.10)';
        ctx.beginPath(); ctx.moveTo(wx, wy + wh * 0.7); ctx.lineTo(wx + ww * 0.65, wy); ctx.lineTo(wx + ww, wy); ctx.lineTo(wx, wy + wh); ctx.closePath(); ctx.fill();
        if (rng() < 0.35) {
          ctx.fillStyle = 'rgba(200,188,164,0.28)';
          ctx.fillRect(wx + 2, wy + 2, ww - 4, 10 + rng() * 22);
        }
      }
      // sill highlight
      ctx.fillStyle = 'rgba(255,240,215,0.28)';
      ctx.fillRect(wx - 7, wy + wh, ww + 14, 2);
    }
  }
  // floor band shadow
  ctx.fillStyle = 'rgba(30,22,16,0.20)';
  ctx.fillRect(0, 0, S, 5);
  ctx.fillRect(0, 128, S, 5);
  addGrain(ctx, S, S, 16, rng);
  return toTexture(c);
}

export function makeRoofMaterialColor(styleName) {
  const map = {
    deco: 0x6f6659, decoDark: 0x5f584d, brickRed: 0x4f4038, brickBrown: 0x443a32,
    beige: 0x69655d, gray: 0x5e605e, glassBlue: 0x3c4a54, glassDark: 0x2f363c, industrial: 0x4b3c34,
  };
  return map[styleName] || 0x5a5650;
}

export function makeSignTexture(text, opts = {}) {
  const {
    bg = '#1c1c1c', fg = '#f4e6c4', accent = '#c8442c', font = 'bold 96px "Barlow Condensed", "Arial Narrow", Arial, sans-serif',
    border = '#f4e6c4', sub = '', w = 512, h = 160, vertical = false,
  } = opts;
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = accent;
  ctx.fillRect(18, 18, w - 36, 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 6;
  if (sub) {
    ctx.fillText(text, w / 2, h * 0.43, w - 50);
    ctx.font = 'bold 32px "Barlow Condensed", Arial, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(sub, w / 2, h * 0.78, w - 70);
  } else {
    ctx.fillText(text, w / 2, h * 0.52, w - 50);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function makeTransparentTextTexture(text, opts = {}) {
  const { color = '#22314f', font = '900 100px "Barlow Condensed", "Arial Narrow", Arial, sans-serif', w = 512, h = 160, sub = '' } = opts;
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.fillText(text, w / 2, sub ? h * 0.4 : h * 0.52, w - 30);
  if (sub) {
    ctx.font = 'bold 34px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText(sub, w / 2, h * 0.78, w - 50);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function makeCheckerTexture() {
  const c = canvas(64, 32);
  const ctx = c.getContext('2d');
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#161616' : '#f0c230';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 1);
  return t;
}

export function makeWaterNormalCanvas() {
  // small tiling ripple texture used as emissive/foam variation in shader (not required)
  const c = canvas(128, 128);
  const ctx = c.getContext('2d');
  const rng = mulberry32(77);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) {
    ctx.strokeStyle = `rgba(${rng() < 0.5 ? 255 : 0},${rng() < 0.5 ? 255 : 0},${rng() < 0.5 ? 255 : 0},0.06)`;
    ctx.beginPath();
    const x = rng() * 128, y = rng() * 128;
    ctx.ellipse(x, y, 10 + rng() * 30, 2 + rng() * 5, rng() * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  return c;
}

export { mulberry32, addGrain };
