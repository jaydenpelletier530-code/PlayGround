// Procedural pixel-art asset library. Everything is generated at runtime from
// tiny hand-authored canvases: no external textures are needed.
import * as THREE from '../vendor/three.module.js';

export const TILE = 16;
export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 16;

export const TILE_NAMES = [
  'grass_top', 'dirt', 'grass_side', 'stone', 'log_side', 'log_top', 'leaves',
  'sand', 'planks', 'water', 'bedrock', 'aube', 'torch', 'tallgrass',
  'flower_red', 'flower_yellow', 'portal', 'wool', 'cobble', 'path', 'fire', 'log_end'
];
export const TILE_INDEX = Object.fromEntries(TILE_NAMES.map((n, i) => [n, i]));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function p(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function noise(ctx, rng, base, palette, density = 0.55) {
  p(ctx, 0, 0, 16, 16, base);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (rng() < density) {
        ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function blobs(ctx, rng, base, palette, count, maxSize = 4) {
  noise(ctx, rng, base, palette, 0.42);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rng() * 14), y = Math.floor(rng() * 14);
    const w = 2 + Math.floor(rng() * maxSize), h = 2 + Math.floor(rng() * maxSize);
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    ctx.fillRect(x, y, Math.min(w, 16 - x), Math.min(h, 16 - y));
  }
}

const TILE_PAINTERS = {
  grass_top(ctx, rng) {
    noise(ctx, rng, '#63a83f', ['#579a36', '#6fb647', '#7bc24e', '#4f9132', '#86cd59'], 0.7);
    for (let i = 0; i < 7; i++) {
      const x = 1 + Math.floor(rng() * 14), y = 1 + Math.floor(rng() * 14);
      p(ctx, x, y, 1, 2, rng() > 0.5 ? '#8ed35e' : '#4b8d30');
    }
  },
  dirt(ctx, rng) {
    blobs(ctx, rng, '#805a3c', ['#6d4a30', '#916948', '#5f402a', '#9a7350', '#765237'], 8, 3);
  },
  grass_side(ctx, rng) {
    TILE_PAINTERS.dirt(ctx, rng);
    const greens = ['#63a83f', '#579a36', '#6fb647', '#7bc24e'];
    for (let x = 0; x < 16; x++) {
      const depth = 3 + (rng() > 0.55 ? 1 : 0) + (rng() > 0.86 ? 1 : 0);
      for (let y = 0; y < depth; y++) p(ctx, x, y, 1, 1, greens[Math.floor(rng() * greens.length)]);
      if (rng() > 0.72) p(ctx, x, depth, 1, 1, '#4f9132');
    }
  },
  stone(ctx, rng) {
    blobs(ctx, rng, '#8b8e93', ['#7b7e84', '#9b9ea3', '#70747a', '#a4a7ab', '#86898e'], 10, 3);
    p(ctx, 3, 5, 4, 1, '#6b6e74'); p(ctx, 8, 4, 1, 3, '#6b6e74');
    p(ctx, 10, 11, 4, 1, '#74777d'); p(ctx, 5, 12, 2, 2, '#a1a4a8');
  },
  log_side(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#6d4d2e');
    for (let x = 0; x < 16; x++) {
      const c = x % 4 === 0 ? '#4f351f' : x % 4 === 2 ? '#7d5a36' : rng() > 0.5 ? '#644529' : '#755331';
      p(ctx, x, 0, 1, 16, c);
      for (let y = 0; y < 16; y++) if (rng() > 0.84) p(ctx, x, y, 1, 1 + Math.floor(rng() * 2), rng() > 0.5 ? '#8b6742' : '#53381f');
    }
    p(ctx, 5, 2, 1, 3, '#4a301b'); p(ctx, 11, 9, 1, 4, '#4a301b'); p(ctx, 2, 11, 1, 2, '#8a6741');
  },
  log_top(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#b08a55');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      const ring = Math.floor(d / 1.7) % 2;
      let c = ring ? '#c49c63' : '#967242';
      if (x === 0 || y === 0 || x === 15 || y === 15) c = '#5d4126';
      if (d < 1.4) c = '#8a6638';
      p(ctx, x, y, 1, 1, c);
    }
  },
  leaves(ctx, rng) {
    noise(ctx, rng, '#2f7c35', ['#276c2d', '#3b8f41', '#225f29', '#4aa04e', '#1c5324'], 0.92);
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(rng() * 15), y = Math.floor(rng() * 15);
      p(ctx, x, y, 1 + (rng() > 0.7 ? 1 : 0), 1, rng() > 0.5 ? '#56ab54' : '#1c5123');
    }
  },
  sand(ctx, rng) {
    noise(ctx, rng, '#ddca91', ['#d1bc7f', '#ead9a5', '#c9b374', '#e4d193'], 0.72);
    p(ctx, 4, 4, 2, 1, '#f0e2b5'); p(ctx, 10, 11, 2, 1, '#c3ac6c');
  },
  planks(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#b98b55');
    for (let r = 0; r < 4; r++) {
      const y = r * 4;
      for (let x = 0; x < 16; x++) {
        let c = rng() > 0.5 ? '#b98b55' : rng() > 0.5 ? '#c39560' : '#ad7f4a';
        p(ctx, x, y, 1, 4, c);
      }
      p(ctx, 0, y + 3, 16, 1, '#75512e');
      p(ctx, 0, y, 16, 1, '#cfa16a');
      const jx = (r * 7 + 4) % 14 + 1;
      p(ctx, jx, y, 1, 3, '#7d5833');
      p(ctx, (jx + 1) % 16, y + 1, 1, 1, '#5c4026');
    }
    p(ctx, 3, 9, 3, 1, '#a17442'); p(ctx, 10, 13, 2, 1, '#9d7040');
  },
  water(ctx, rng) {
    noise(ctx, rng, '#3d8fda', ['#347fca', '#4c9ce2', '#58a6ea', '#2f76c0'], 0.6);
    p(ctx, 2, 3, 5, 1, '#71b6f0'); p(ctx, 9, 9, 4, 1, '#68aeee'); p(ctx, 4, 13, 3, 1, '#2d72ba');
  },
  bedrock(ctx, rng) {
    blobs(ctx, rng, '#44474d', ['#34373c', '#555960', '#2c2e32', '#60646a'], 16, 3);
  },
  aube(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#131c2a');
    noise(ctx, rng, '#131c2a', ['#1a2637', '#0e1622', '#223046'], 0.6);
    // gold border + glowing rune
    p(ctx, 0, 0, 16, 1, '#e7b84e'); p(ctx, 0, 15, 16, 1, '#e7b84e');
    p(ctx, 0, 0, 1, 16, '#e7b84e'); p(ctx, 15, 0, 1, 16, '#e7b84e');
    p(ctx, 3, 2, 2, 12, '#d8a742'); p(ctx, 11, 2, 2, 12, '#d8a742');
    p(ctx, 6, 5, 4, 2, '#61ecdf'); p(ctx, 7, 3, 2, 10, '#61ecdf');
    p(ctx, 5, 7, 6, 2, '#9af7ee'); p(ctx, 7, 7, 2, 2, '#ffffff');
    p(ctx, 4, 4, 1, 1, '#61ecdf'); p(ctx, 11, 11, 1, 1, '#61ecdf');
    p(ctx, 4, 11, 1, 1, '#f4c95d'); p(ctx, 11, 4, 1, 1, '#f4c95d');
  },
  torch(ctx) {
    ctx.clearRect(0, 0, 16, 16);
    p(ctx, 7, 6, 2, 10, '#8a5a2a'); p(ctx, 8, 6, 1, 10, '#ad783c'); p(ctx, 7, 14, 2, 2, '#5a3a1c');
    p(ctx, 6, 3, 4, 3, '#ff9d2e'); p(ctx, 6, 5, 4, 1, '#f4c95d');
    p(ctx, 7, 1, 2, 3, '#ffe27a'); p(ctx, 7, 2, 1, 2, '#ffffff'); p(ctx, 5, 4, 1, 1, '#ff7a1a'); p(ctx, 10, 4, 1, 1, '#ff7a1a');
  },
  tallgrass(ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    const cols = ['#4d9738', '#64ad46', '#3e812e', '#7ac457'];
    for (let i = 0; i < 9; i++) {
      const x = 1 + Math.floor(rng() * 14), top = 3 + Math.floor(rng() * 7);
      p(ctx, x, top, 1, 16 - top, cols[Math.floor(rng() * cols.length)]);
      if (rng() > 0.5) p(ctx, x + (rng() > 0.5 ? 1 : -1), top + 2, 1, Math.max(1, 16 - top - 4), cols[Math.floor(rng() * cols.length)]);
    }
  },
  flower_red(ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    p(ctx, 7, 7, 2, 9, '#3f8a34'); p(ctx, 8, 11, 3, 1, '#58a946'); p(ctx, 5, 9, 2, 1, '#58a946');
    p(ctx, 5, 3, 6, 4, '#d9413b'); p(ctx, 4, 4, 8, 2, '#e9554c'); p(ctx, 6, 2, 4, 1, '#f16a60');
    p(ctx, 7, 4, 2, 2, '#ffd75e'); p(ctx, 6, 5, 1, 1, '#b72f2c');
  },
  flower_yellow(ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    p(ctx, 7, 7, 2, 9, '#3f8a34'); p(ctx, 8, 12, 3, 1, '#58a946'); p(ctx, 5, 10, 2, 1, '#58a946');
    p(ctx, 5, 3, 6, 4, '#f3c63f'); p(ctx, 4, 4, 8, 2, '#ffd95a'); p(ctx, 6, 2, 4, 1, '#ffe680');
    p(ctx, 7, 4, 2, 2, '#b9791f'); p(ctx, 8, 3, 1, 1, '#fff2a8');
  },
  portal(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#1c5f8f');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = Math.sin((x + y * 0.6) * 0.9) + Math.cos((x * 0.5 - y) * 0.8);
      let c = v > 0.9 ? '#e9fdff' : v > 0.25 ? '#7ce8f4' : v > -0.45 ? '#36b4d9' : '#246fb0';
      if (rng() > 0.93) c = '#ffffff';
      p(ctx, x, y, 1, 1, c);
    }
    p(ctx, 2, 2, 2, 2, '#ffffff'); p(ctx, 11, 6, 2, 2, '#d8fbff'); p(ctx, 5, 11, 2, 2, '#f2feff');
  },
  wool(ctx, rng) {
    noise(ctx, rng, '#eceae1', ['#dfdccf', '#f7f5ee', '#d5d1c2', '#e6e2d6', '#fcfbf6'], 0.8);
    for (let i = 0; i < 6; i++) p(ctx, Math.floor(rng() * 14), Math.floor(rng() * 14), 2, 1, '#d0ccbd');
  },
  cobble(ctx, rng) {
    p(ctx, 0, 0, 16, 16, '#6e7076');
    const cells = [[0, 0, 7, 5], [7, 0, 9, 5], [0, 5, 4, 5], [4, 5, 7, 5], [11, 5, 5, 5], [0, 10, 6, 6], [6, 10, 5, 6], [11, 10, 5, 6]];
    for (const [x, y, w, h] of cells) {
      const c = ['#8d9096', '#84878c', '#989ba0', '#7c7f85'][Math.floor(rng() * 4)];
      p(ctx, x + 1, y + 1, w - 1, h - 1, c);
      p(ctx, x + 1, y + 1, w - 2, 1, '#a5a8ac');
      for (let i = 0; i < 3; i++) p(ctx, x + 1 + Math.floor(rng() * (w - 1)), y + 1 + Math.floor(rng() * (h - 1)), 1, 1, '#6a6d72');
    }
  },
  path(ctx, rng) {
    blobs(ctx, rng, '#9b7d53', ['#8d7047', '#aa8c61', '#81663f', '#b3986c', '#94774d'], 10, 3);
    p(ctx, 3, 3, 2, 2, '#bd9f73'); p(ctx, 10, 9, 3, 2, '#7d623d'); p(ctx, 5, 12, 2, 1, '#c2a67c');
  },
  fire(ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    p(ctx, 5, 8, 6, 8, '#ff7d1f'); p(ctx, 3, 10, 10, 6, '#ff9c28'); p(ctx, 6, 4, 4, 8, '#ffc83d');
    p(ctx, 7, 2, 2, 6, '#ffe57a'); p(ctx, 4, 6, 2, 5, '#ff8a22'); p(ctx, 10, 5, 2, 6, '#ffb331');
    p(ctx, 6, 12, 4, 4, '#fff2a6'); p(ctx, 2, 13, 3, 3, '#ff6a16'); p(ctx, 11, 13, 3, 3, '#ff6a16');
  },
  log_end(ctx, rng) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      p(ctx, x, y, 1, 1, d < 4.5 ? '#bb925a' : d < 5.5 ? '#775331' : '#8a6339');
    }
  }
};

export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  TILE_NAMES.forEach((name, i) => {
    const col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS);
    const rng = mulberry32(1337 + i * 977);
    ctx.save();
    ctx.translate(col * TILE, row * TILE);
    ctx.beginPath(); ctx.rect(0, 0, TILE, TILE); ctx.clip();
    ctx.clearRect(0, 0, TILE, TILE);
    TILE_PAINTERS[name](ctx, rng);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const uv = (name) => {
    const i = TILE_INDEX[name];
    const col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS);
    const pad = 0.0004;
    return {
      u0: (col + pad) / ATLAS_COLS, u1: (col + 1 - pad) / ATLAS_COLS,
      vTop: 1 - (row + pad) / ATLAS_ROWS, vBottom: 1 - (row + 1 - pad) / ATLAS_ROWS
    };
  };
  return { canvas, texture, uv, icon(name) { return tileIcon(canvas, name); } };
}

function tileIcon(atlasCanvas, name) {
  const i = TILE_INDEX[name];
  const c = document.createElement('canvas'); c.width = 32; c.height = 32;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(atlasCanvas, (i % ATLAS_COLS) * TILE, Math.floor(i / ATLAS_COLS) * TILE, TILE, TILE, 0, 0, 32, 32);
  return c.toDataURL();
}
