// Pixel-art textures for characters and creatures, plus HUD icons and portraits.
import * as THREE from '../vendor/three.module.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const P = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function grain(c, seed, base, cols, density = 0.55) {
  const r = rng(seed); P(c, 0, 0, 16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (r() < density) P(c, x, y, 1, 1, cols[Math.floor(r() * cols.length)]);
}
function blobs(c, seed, base, cols, n, density = 0.35) {
  grain(c, seed, base, cols, density);
  const r = rng(seed + 99);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * 13), y = Math.floor(r() * 13);
    P(c, x, y, 2 + Math.floor(r() * 4), 2 + Math.floor(r() * 4), cols[Math.floor(r() * cols.length)]);
  }
}
function tex(draw) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 16;
  const x = c.getContext('2d'); draw(x);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function steveFace(c, whiteEyes) {
  grain(c, 21, '#b98b6c', ['#ad7e60', '#c29676', '#a97a5c'], 0.5);
  // hair
  P(c, 0, 0, 16, 3, '#2c1e16'); P(c, 0, 3, 2, 2, '#2c1e16'); P(c, 14, 3, 2, 2, '#2c1e16');
  P(c, 2, 3, 4, 1, '#2c1e16'); P(c, 10, 3, 4, 1, '#2c1e16');
  const r = rng(77);
  for (let i = 0; i < 16; i++) P(c, i, 0, 1, 1, r() > 0.5 ? '#3b2a1e' : '#241811');
  // brows + eyes
  P(c, 2, 5, 4, 1, '#5c4030'); P(c, 10, 5, 4, 1, '#5c4030');
  if (whiteEyes) {
    P(c, 2, 6, 5, 3, '#e8fbff'); P(c, 9, 6, 5, 3, '#e8fbff');
    P(c, 3, 6, 3, 2, '#ffffff'); P(c, 10, 6, 3, 2, '#ffffff');
    P(c, 2, 8, 2, 1, '#9fe9ff'); P(c, 12, 8, 2, 1, '#9fe9ff');
    P(c, 1, 5, 1, 3, '#3c2a20'); P(c, 14, 5, 1, 3, '#3c2a20');
  } else {
    P(c, 3, 6, 3, 2, '#f5f2e8'); P(c, 10, 6, 3, 2, '#f5f2e8');
    P(c, 4, 6, 2, 2, '#4e73b3'); P(c, 10, 6, 2, 2, '#4e73b3');
    P(c, 4, 6, 1, 1, '#263c66'); P(c, 10, 6, 1, 1, '#263c66');
  }
  // nose + mouth
  P(c, 7, 8, 2, 3, '#a6775c'); P(c, 7, 10, 2, 1, '#94664e');
  P(c, 5, 12, 6, 1, '#6c4638'); P(c, 6, 11, 4, 1, '#8d624d'); P(c, 6, 13, 4, 1, '#a5765b');
}

export function createMobTextures() {
  const t = {};
  // --- Steve / player parts -------------------------------------------------
  t.playerFace = tex((c) => steveFace(c, false));
  t.whiteFace = tex((c) => steveFace(c, true));
  t.skin = tex((c) => grain(c, 3, '#b98b6c', ['#ad7e60', '#c29676', '#a97a5c'], 0.45));
  t.shirt = tex((c) => grain(c, 4, '#20b6c8', ['#1ca3b5', '#3cc6d6', '#1897a8', '#56d2df'], 0.55));
  t.pants = tex((c) => grain(c, 5, '#3b4da6', ['#344596', '#4759b8', '#2e3e8b'], 0.5));
  t.shoes = tex((c) => grain(c, 6, '#4b4b56', ['#3e3e47', '#5b5b67'], 0.5));
  t.hair = tex((c) => grain(c, 7, '#2c1e16', ['#3a281c', '#221610'], 0.6));
  // --- Sheep ---------------------------------------------------------------
  t.wool = tex((c) => grain(c, 31, '#ece8dc', ['#dcd7c8', '#f7f4ec', '#d2cdbd', '#fbf9f2'], 0.75));
  t.sheepFace = tex((c) => {
    grain(c, 32, '#d8b59b', ['#c8a389', '#e3c2aa', '#bf987f'], 0.45);
    P(c, 0, 0, 16, 4, '#ece8dc'); P(c, 1, 4, 2, 2, '#ece8dc'); P(c, 13, 4, 2, 2, '#ece8dc');
    P(c, 2, 6, 3, 2, '#f6f2e7'); P(c, 11, 6, 3, 2, '#f6f2e7');
    P(c, 3, 7, 2, 2, '#1e1b1a'); P(c, 11, 7, 2, 2, '#1e1b1a');
    P(c, 6, 10, 4, 3, '#99776b'); P(c, 7, 10, 2, 1, '#6f554d'); P(c, 7, 12, 2, 1, '#5f463f');
  });
  t.sheepLeg = tex((c) => { grain(c, 33, '#d3ad93', ['#c29c83', '#e0bda4'], 0.4); P(c, 0, 12, 16, 4, '#5e4c43'); });
  // --- Cow -----------------------------------------------------------------
  t.cowBody = tex((c) => {
    grain(c, 41, '#5b4032', ['#4c3428', '#6b4c3b', '#422c22'], 0.55);
    const r = rng(141);
    for (const [x, y, w, h] of [[1, 2, 5, 4], [9, 1, 5, 3], [5, 9, 5, 4], [11, 11, 4, 4], [0, 11, 3, 3]]) {
      P(c, x, y, w, h, '#ebe5d9');
      P(c, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), r() > 0.5 ? '#f6f1e7' : '#ded7ca');
    }
    for (let i = 0; i < 22; i++) P(c, Math.floor(r() * 16), Math.floor(r() * 16), 1, 1, r() > 0.5 ? '#d8d1c4' : '#3d2a20');
  });
  t.cowFace = tex((c) => {
    grain(c, 42, '#5b4032', ['#4c3428', '#6b4c3b', '#422c22'], 0.5);
    P(c, 6, 1, 4, 8, '#ebe5d9'); P(c, 5, 3, 1, 5, '#ebe5d9'); P(c, 10, 3, 1, 5, '#ebe5d9');
    P(c, 2, 6, 3, 2, '#f3efe5'); P(c, 11, 6, 3, 2, '#f3efe5');
    P(c, 3, 6, 2, 2, '#1d1917'); P(c, 11, 6, 2, 2, '#1d1917');
    P(c, 3, 10, 10, 6, '#d7a39b'); P(c, 4, 11, 2, 2, '#6a463f'); P(c, 10, 11, 2, 2, '#6a463f');
    P(c, 6, 13, 4, 1, '#8a5f58');
  });
  t.cowLeg = tex((c) => { grain(c, 43, '#51382c', ['#432d23', '#5f4436'], 0.5); P(c, 0, 12, 16, 4, '#2e2521'); });
  t.horn = tex((c) => grain(c, 44, '#e6ddc8', ['#d6ccb4', '#f4ecda'], 0.4));
  t.pink = tex((c) => grain(c, 45, '#d7a39b', ['#c9928a', '#e4b6ae'], 0.4));
  // --- Chicken -------------------------------------------------------------
  t.chickenBody = tex((c) => {
    grain(c, 51, '#f0eee6', ['#e2e0d7', '#ffffff', '#d6d4ca'], 0.58);
    for (let y = 3; y < 15; y += 3) for (let x = 1; x < 15; x += 3) P(c, x + (y % 2), y, 2, 1, '#dbd9cf');
  });
  t.chickenFace = tex((c) => {
    grain(c, 52, '#f0eee6', ['#e2e0d7', '#ffffff', '#d6d4ca'], 0.45);
    P(c, 2, 6, 2, 2, '#1f1c1a'); P(c, 12, 6, 2, 2, '#1f1c1a');
    P(c, 3, 6, 1, 1, '#ffffff'); P(c, 12, 6, 1, 1, '#ffffff');
    P(c, 6, 10, 4, 3, '#e5a12c'); P(c, 7, 10, 2, 1, '#f4bd48');
  });
  t.chickenWing = tex((c) => { grain(c, 53, '#e9e7df', ['#d8d6cc', '#f8f6ef'], 0.5); P(c, 0, 11, 16, 5, '#cfcdc3'); });
  t.beak = tex((c) => grain(c, 54, '#e7a431', ['#d38f21', '#f4bc4b'], 0.4));
  t.wattle = tex((c) => grain(c, 55, '#cf3d36', ['#b9312c', '#e25249'], 0.4));
  t.chickenLeg = tex((c) => grain(c, 56, '#dfa033', ['#c98b25', '#efb54d'], 0.35));
  // --- Zombie --------------------------------------------------------------
  t.zombieSkin = tex((c) => grain(c, 61, '#5e8b4a', ['#527b3f', '#6f9c59', '#486f38', '#7aa862'], 0.6));
  t.zombieFace = tex((c) => {
    grain(c, 62, '#5e8b4a', ['#527b3f', '#6f9c59', '#486f38', '#7aa862'], 0.55);
    P(c, 0, 0, 16, 3, '#3d5a32'); P(c, 0, 3, 2, 3, '#3d5a32'); P(c, 14, 3, 2, 3, '#3d5a32');
    P(c, 2, 5, 4, 4, '#1e2a20'); P(c, 10, 5, 4, 4, '#1e2a20');
    P(c, 3, 6, 2, 2, '#b9d78f'); P(c, 11, 6, 2, 2, '#b9d78f'); P(c, 5, 7, 1, 1, '#f0e7a0'); P(c, 10, 7, 1, 1, '#f0e7a0');
    P(c, 5, 11, 6, 2, '#22331f'); P(c, 6, 11, 1, 1, '#c7c29e'); P(c, 9, 11, 1, 1, '#c7c29e');
    P(c, 7, 9, 2, 2, '#456b38');
  });
  t.zombieShirt = tex((c) => grain(c, 63, '#2d8a88', ['#267775', '#3a9c99', '#1f6665'], 0.55));
  t.zombiePants = tex((c) => grain(c, 64, '#3a3e7c', ['#30346b', '#464b8e', '#2a2d5e'], 0.5));
  // --- Skeleton ------------------------------------------------------------
  t.bone = tex((c) => grain(c, 71, '#d9d6c9', ['#c7c3b4', '#e8e5da', '#b9b5a5'], 0.45));
  t.skeletonFace = tex((c) => {
    grain(c, 72, '#d9d6c9', ['#c7c3b4', '#e8e5da', '#b9b5a5'], 0.35);
    P(c, 2, 5, 4, 4, '#17181a'); P(c, 10, 5, 4, 4, '#17181a');
    P(c, 3, 6, 1, 1, '#7de3ea'); P(c, 12, 6, 1, 1, '#7de3ea');
    P(c, 7, 9, 2, 2, '#17181a');
    P(c, 4, 11, 8, 3, '#17181a');
    P(c, 5, 11, 1, 3, '#d9d6c9'); P(c, 8, 11, 1, 3, '#d9d6c9'); P(c, 11, 11, 1, 3, '#d9d6c9');
    P(c, 4, 13, 8, 1, '#bdb8a7');
  });
  t.ribs = tex((c) => {
    grain(c, 73, '#d9d6c9', ['#c7c3b4', '#e8e5da'], 0.3);
    for (let y = 3; y < 15; y += 3) P(c, 1, y, 14, 2, '#57544d');
    P(c, 7, 0, 2, 16, '#e5e1d5'); P(c, 3, 0, 1, 16, '#c2bdae'); P(c, 12, 0, 1, 16, '#c2bdae');
  });
  t.darkWood = tex((c) => grain(c, 74, '#4e3520', ['#3d2918', '#60442a'], 0.5));
  t.planks = tex((c) => {
    grain(c, 73, '#b98b55', ['#a97b48', '#c39560', '#b3834f'], 0.45);
    for (let y = 3; y < 16; y += 4) P(c, 0, y, 16, 1, '#7d5a34');
    P(c, 5, 0, 1, 3, '#8a643b'); P(c, 11, 4, 1, 3, '#8a643b'); P(c, 3, 8, 1, 3, '#8a643b'); P(c, 12, 12, 1, 4, '#8a643b');
  });
  // --- Creeper -------------------------------------------------------------
  t.creeperSkin = tex((c) => {
    grain(c, 81, '#51a83f', ['#3f9233', '#65bc50', '#357f2b', '#7ccd65', '#2f7427'], 0.82);
    const r = rng(181);
    for (let i = 0; i < 9; i++) P(c, Math.floor(r() * 13), Math.floor(r() * 13), 2 + Math.floor(r() * 3), 2 + Math.floor(r() * 2), r() > 0.5 ? '#72c45c' : '#347c2b');
  });
  t.creeperFace = tex((c) => {
    const r = rng(182);
    grain(c, 82, '#51a83f', ['#3f9233', '#65bc50', '#357f2b', '#7ccd65', '#2f7427'], 0.78);
    for (let i = 0; i < 6; i++) P(c, Math.floor(r() * 13), Math.floor(r() * 13), 2 + Math.floor(r() * 3), 2, r() > 0.5 ? '#72c45c' : '#347c2b');
    const k = '#0c120d';
    P(c, 2, 5, 4, 3, k); P(c, 10, 5, 4, 3, k); P(c, 3, 4, 2, 1, k); P(c, 11, 4, 2, 1, k);
    P(c, 6, 8, 4, 3, k); P(c, 5, 9, 6, 3, k); P(c, 5, 12, 2, 3, k); P(c, 9, 12, 2, 3, k);
    P(c, 6, 8, 1, 1, '#3f9233'); P(c, 10, 5, 1, 1, '#7ccd65');
  });
  // --- Extras --------------------------------------------------------------
  t.feather = tex((c) => { c.clearRect(0, 0, 16, 16); P(c, 5, 4, 6, 9, '#f5f3ec'); P(c, 6, 2, 4, 3, '#ffffff'); P(c, 7, 13, 2, 3, '#c9c5ba'); P(c, 6, 6, 4, 1, '#d8d5cb'); P(c, 6, 9, 4, 1, '#d8d5cb'); });
  t.portalSwirl = tex((c) => {
    const r = rng(909);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = Math.atan2(y - 7.5, x - 7.5), d = Math.hypot(x - 7.5, y - 7.5);
      const v = Math.sin(a * 3 + d * 1.3) + Math.cos(a * 2 - d * 0.9) + (r() - 0.5) * 0.7;
      const col = v > 1.15 ? '#f2feff' : v > 0.55 ? '#9df5fb' : v > 0.0 ? '#50d3e9' : v > -0.6 ? '#2d8fce' : v > -1.1 ? '#5444c9' : '#252a80';
      P(c, x, y, 1, 1, col);
    }
    P(c, 0, 0, 16, 1, '#d7fbff'); P(c, 0, 15, 16, 1, '#5b4bd0'); P(c, 0, 0, 1, 16, '#b5f6fc'); P(c, 15, 0, 1, 16, '#4338a7');
  });
  return t;
}

// ---------------------------------------------------------------------------
// Icons for the hotbar & resource counters (32x32 data URLs)
// ---------------------------------------------------------------------------
function canvasIcon(size, draw) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; draw(x);
  return c.toDataURL();
}
function px(x, gx, gy, gw, gh, col, unit = 2) { P(x, gx * unit, gy * unit, gw * unit, gh * unit, col); }

function swordIcon(blade, edge, guard) {
  return canvasIcon(32, (x) => {
    px(x, 3, 12, 3, 2, '#6b4426');
    px(x, 4, 11, 3, 2, guard); px(x, 2, 13, 2, 2, guard);
    for (let i = 0; i < 9; i++) {
      px(x, 6 + i, 11 - i, 2, 2, i % 3 === 1 ? edge : blade);
      px(x, 7 + i, 11 - i, 1, 1, edge);
    }
    px(x, 13, 2, 2, 2, '#ffffff');
  });
}
function pickIcon(head, edge, guard) {
  return canvasIcon(32, (x) => {
    for (let i = 0; i < 8; i++) px(x, 3 + i, 13 - i, 2, 2, i > 5 ? guard : '#6b4426');
    px(x, 9, 4, 6, 2, edge); px(x, 7, 3, 3, 2, edge); px(x, 14, 5, 2, 3, edge);
    px(x, 8, 6, 5, 2, head); px(x, 10, 7, 2, 2, head); px(x, 5, 5, 2, 2, edge); px(x, 15, 8, 2, 2, edge);
  });
}

export function createIcons(atlas) {
  return {
    dirt: atlas.icon('dirt'),
    grass: atlas.icon('grass_top'),
    stone: atlas.icon('stone'),
    planks: atlas.icon('planks'),
    torch: atlas.icon('torch'),
    wool: atlas.icon('wool'),
    log: atlas.icon('log_side'),
    logTop: atlas.icon('log_top'),
    portal: atlas.icon('portal'),
    swordWood: swordIcon('#b98b55', '#d8ad77', '#7a5a34'),
    swordStone: swordIcon('#9da1a8', '#e3e7ec', '#6f747b'),
    pickWood: pickIcon('#b98b55', '#d8ad77', '#7a5a34'),
    pickStone: pickIcon('#9da1a8', '#e3e7ec', '#6f747b'),
    meat: canvasIcon(32, (x) => {
      px(x, 8, 3, 6, 3, '#b94d3e'); px(x, 6, 5, 8, 4, '#d46a55'); px(x, 7, 4, 4, 1, '#ef9a82');
      px(x, 4, 8, 5, 3, '#c85b49'); px(x, 2, 11, 4, 2, '#f0eadb'); px(x, 1, 13, 3, 2, '#d5cebd');
      px(x, 10, 7, 2, 2, '#8f352c');
    }),
    shard: canvasIcon(32, (x) => {
      px(x, 7, 1, 2, 14, '#7de9f2'); px(x, 5, 4, 6, 8, '#66d8ea'); px(x, 4, 6, 2, 4, '#9df5fb');
      px(x, 11, 6, 2, 4, '#3e8edb'); px(x, 6, 3, 2, 4, '#e8feff'); px(x, 7, 7, 2, 2, '#ffffff');
      px(x, 6, 12, 4, 1, '#2d6fc4'); px(x, 1, 4, 1, 1, '#c7fbff'); px(x, 14, 10, 1, 1, '#c7fbff');
    }),
    heart: canvasIcon(32, (x) => {
      const k = '#3c0b10';
      px(x, 2, 3, 5, 2, k, 2); px(x, 9, 3, 5, 2, k, 2); px(x, 1, 5, 14, 3, k, 2); px(x, 2, 8, 12, 2, k, 2); px(x, 4, 10, 8, 2, k, 2); px(x, 6, 12, 4, 1, k, 2);
      px(x, 3, 4, 4, 3, '#ff5d5d', 2); px(x, 9, 4, 4, 3, '#ff5d5d', 2); px(x, 2, 6, 12, 3, '#f2484b', 2); px(x, 4, 9, 8, 2, '#d93a40', 2); px(x, 6, 11, 4, 1, '#b82c33', 2);
      px(x, 4, 4, 2, 2, '#ff9b98', 2);
    })
  };
}

export function createHeroFace(whiteEyes) {
  return canvasIcon(16, (x) => steveFace(x, whiteEyes));
}

export function createFireTexture() {
  return tex((c) => {
    c.clearRect(0, 0, 16, 16);
    P(c, 5, 9, 6, 7, '#ff7f20'); P(c, 3, 11, 10, 5, '#ff9f2c'); P(c, 6, 5, 4, 8, '#ffc63c');
    P(c, 7, 2, 2, 6, '#ffe77e'); P(c, 4, 7, 2, 5, '#ff8b22'); P(c, 10, 6, 2, 6, '#ffb232');
    P(c, 6, 12, 4, 4, '#fff1a1'); P(c, 2, 13, 3, 3, '#ff6a17'); P(c, 11, 13, 3, 3, '#ff6a17');
  });
}
