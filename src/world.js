// Voxel world: deterministic terrain, trees, camp clearing, portal shrine and
// chunked mesh building. 128 x 128 x 46 = 753 664 real blocks; the lore's
// "1 000 000 000 000 de blocs" refers to the endless world beyond the fog.
import * as THREE from '../vendor/three.module.js';

export const CH = 16;
export const W = 128, D = 128, H = 46;
export const WATER_LEVEL = 9;
export const CAMP_X = 58.5, CAMP_Z = 58.5, CAMP_Y = 12;
export const SPAWN = { x: 58.5, y: 12, z: 64.5 };
export const NPC_HOME = { x: 54.8, y: 12, z: 56.2 };
export const PORTAL = { x1: 63, x2: 66, ix1: 64, ix2: 65, z: 54, groundY: 11, baseY: 12, topY: 15 };

export const BLOCK = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5, SAND: 6, PLANKS: 7, WATER: 8,
  BEDROCK: 9, AUBE: 10, TORCH: 11, TALLGRASS: 12, FLOWER_RED: 13, FLOWER_YELLOW: 14,
  PORTAL: 15, WOOL: 16, COBBLE: 17, PATH: 18
};

const ID = BLOCK;
const CROSS = new Set([ID.TORCH, ID.TALLGRASS, ID.FLOWER_RED, ID.FLOWER_YELLOW]);
const NON_SOLID = new Set([ID.AIR, ID.WATER, ID.PORTAL, ...CROSS]);
const REPLACEABLE = new Set([ID.AIR, ID.TALLGRASS, ID.FLOWER_RED, ID.FLOWER_YELLOW, ID.TORCH]);
const UNBREAKABLE = new Set([ID.WATER, ID.PORTAL, ID.AUBE, ID.BEDROCK]);
const OPAQUE_EXTRA = new Set([ID.PORTAL]); // not an opaque cube but handled specially

const TILE_FOR = {
  [ID.GRASS]: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' },
  [ID.DIRT]: { all: 'dirt' }, [ID.STONE]: { all: 'stone' },
  [ID.LOG]: { top: 'log_top', side: 'log_side', bottom: 'log_top' },
  [ID.LEAVES]: { all: 'leaves' }, [ID.SAND]: { all: 'sand' }, [ID.PLANKS]: { all: 'planks' },
  [ID.BEDROCK]: { all: 'bedrock' }, [ID.AUBE]: { all: 'aube' }, [ID.WOOL]: { all: 'wool' },
  [ID.COBBLE]: { all: 'cobble' }, [ID.PATH]: { top: 'path', side: 'dirt', bottom: 'dirt' },
  [ID.TORCH]: { all: 'torch' }, [ID.TALLGRASS]: { all: 'tallgrass' },
  [ID.FLOWER_RED]: { all: 'flower_red' }, [ID.FLOWER_YELLOW]: { all: 'flower_yellow' },
  [ID.PORTAL]: { all: 'portal' }
};

export const BLOCK_NAMES = {
  [ID.GRASS]: 'Bloc de terre', [ID.DIRT]: 'Terre', [ID.STONE]: 'Pierre', [ID.LOG]: 'Bois de chêne',
  [ID.LEAVES]: 'Feuilles', [ID.SAND]: 'Sable', [ID.PLANKS]: 'Planches', [ID.WATER]: 'Eau',
  [ID.BEDROCK]: 'Roche-mère', [ID.AUBE]: 'Pierre de l’Aube', [ID.TORCH]: 'Torche',
  [ID.TALLGRASS]: 'Hautes herbes', [ID.FLOWER_RED]: 'Coquelicot', [ID.FLOWER_YELLOW]: 'Pissenlit',
  [ID.PORTAL]: 'Portail de l’Aube', [ID.WOOL]: 'Laine', [ID.COBBLE]: 'Pierres', [ID.PATH]: 'Sentier'
};

export function isSolidId(id) { return !NON_SOLID.has(id); }
export function isReplaceable(id) { return REPLACEABLE.has(id); }
export function isCross(id) { return CROSS.has(id); }
export function isUnbreakable(id) { return UNBREAKABLE.has(id); }
export function isOpaqueCube(id) { return id !== ID.AIR && id !== ID.WATER && !CROSS.has(id) && !OPAQUE_EXTRA.has(id); }
export function isTargetable(id) { return id !== ID.AIR && id !== ID.WATER && id !== ID.PORTAL; }
export function isOpaqueForMesh(id) { return isOpaqueCube(id); }

function hash2(x, z, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, z, seed = 0) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed), c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  const u = smooth(xf), v = smooth(zf);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
function fbm(x, z, seed = 0) {
  return valueNoise(x, z, seed) * 0.56 + valueNoise(x * 2.03 + 10.1, z * 2.03 + 5.7, seed + 7) * 0.29 + valueNoise(x * 4.11 + 3.3, z * 4.11 + 8.9, seed + 13) * 0.15;
}

const FACES = [
  { n: [1, 0, 0], name: 'side', shade: 0.82, verts: [[1, 0, 1, 0, 0], [1, 0, 0, 0, 0], [1, 1, 0, 0, 1], [1, 1, 1, 0, 1]] },
  { n: [-1, 0, 0], name: 'side', shade: 0.8, verts: [[0, 0, 0, 0, 0], [0, 0, 1, 0, 0], [0, 1, 1, 0, 1], [0, 1, 0, 0, 1]] },
  { n: [0, 1, 0], name: 'top', shade: 1.0, verts: [[0, 1, 1, 0, 0], [1, 1, 1, 0, 0], [1, 1, 0, 0, 0], [0, 1, 0, 0, 0]] },
  { n: [0, -1, 0], name: 'bottom', shade: 0.52, verts: [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 1, 0, 0], [0, 0, 1, 0, 0]] },
  { n: [0, 0, 1], name: 'side', shade: 0.68, verts: [[0, 0, 1, 0, 0], [1, 0, 1, 0, 0], [1, 1, 1, 0, 1], [0, 1, 1, 0, 1]] },
  { n: [0, 0, -1], name: 'side', shade: 0.64, verts: [[1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 1, 0, 0, 1], [1, 1, 0, 0, 1]] }
];

class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  quad(v0, v1, v2, v3, uv0, uv1, uv2, uv3, n, shade) {
    const base = this.pos.length / 3;
    for (const v of [v0, v1, v2, v3]) { this.pos.push(v[0], v[1], v[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(shade, shade, shade); }
    this.uv.push(uv0[0], uv0[1], uv1[0], uv1[1], uv2[0], uv2[1], uv3[0], uv3[1]);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  toGeometry() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

export class VoxelWorld {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.data = new Uint8Array(W * H * D);
    this.baseH = new Int16Array(W * D);
    this.CX = Math.ceil(W / CH); this.CZ = Math.ceil(D / CH);
    this.modified = new Map();
    this.lightsByChunk = new Map();
    this.generated = false;
    this.group = new THREE.Group();
    this.group.name = 'world';
    scene.add(this.group);
    this.opaqueMat = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
    this.alphaMat = new THREE.MeshLambertMaterial({
      map: atlas.texture, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide,
      emissive: 0x1c1c14, emissiveIntensity: 0.35
    });
    this.chunks = new Array(this.CX * this.CZ).fill(null);
    this.treePositions = [];
    this.reserved = new Set();
    this.generate();
  }

  index(x, y, z) { return (y * D + z) * W + x; }
  inBounds(x, y, z) { return x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H; }
  getBlock(x, y, z) {
    if (x < 0 || x >= W || z < 0 || z >= D || y < 0 || y >= H) return ID.AIR;
    return this.data[(y * D + z) * W + x];
  }
  raw(x, y, z, id) { if (this.inBounds(x, y, z)) this.data[(y * D + z) * W + x] = id; }
  key(x, y, z) { return x + ',' + y + ',' + z; }
  solidAt(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (x < 1 || x > W - 2 || z < 1 || z > D - 2 || y < 0) return true;
    if (y >= H) return false;
    return isSolidId(this.getBlock(x, y, z));
  }
  collides(minX, minY, minZ, maxX, maxY, maxZ) {
    const x0 = Math.floor(minX + 0.0001), x1 = Math.floor(maxX - 0.0001);
    const y0 = Math.floor(minY + 0.0001), y1 = Math.floor(maxY - 0.0001);
    const z0 = Math.floor(minZ + 0.0001), z1 = Math.floor(maxZ - 0.0001);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (this.solidAt(x, y, z)) return true;
    }
    return false;
  }
  blockAt(x, y, z) { return this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); }
  wetAt(x, z) {
    return this.getBlock(Math.floor(x), WATER_LEVEL - 1, Math.floor(z)) === ID.WATER && this.getBlock(Math.floor(x), WATER_LEVEL, Math.floor(z)) !== ID.WATER;
  }
  // Height of the topmost walkable solid block (leaves, water, torches & plants ignored).
  walkY(x, z) {
    const bx = Math.floor(x), bz = Math.floor(z);
    if (bx < 0 || bx >= W || bz < 0 || bz >= D) return 99;
    for (let y = H - 1; y >= 0; y--) {
      const id = this.data[(y * D + bz) * W + bx];
      if (isSolidId(id) && id !== ID.LEAVES) return y + 1;
    }
    return 0;
  }
  isDry(x, z) { return !this.wetAt(x, z); }
  groundAtCell(cx, cz) { return this.baseH[cz * W + cx]; }
  reservedCell(cx, cz) { return this.reserved.has(cx + ',' + cz); }

  terrainHeight(x, z) {
    let h = 10.7 + fbm(x * 0.032 + 3.1, z * 0.032 + 7.7, 11) * 7.4 + (fbm(x * 0.085 + 15, z * 0.085 + 22, 23) - 0.5) * 1.8;
    const dp = Math.hypot(x - 76, z - 46);
    const pw = Math.max(0, 1 - dp / 10.5);
    h -= 7.4 * smooth(Math.min(1, pw));
    const dc = Math.hypot(x - CAMP_X, z - CAMP_Z);
    const w = 1 - smooth(Math.min(1, Math.max(0, (dc - 10.5) / 6.5)));
    h = h * (1 - w) + CAMP_Y * w;
    return Math.max(4, Math.min(24, Math.floor(h)));
  }
  pondFactor(x, z) {
    return Math.max(0, 1 - Math.hypot(x - 76, z - 46) / 12.5);
  }

  isReservedNear(x, z) { return this.reserved.has(x + ',' + z); }

  generate() {
    const data = this.data;
    data.fill(0);
    // Pass 1: columns, water, camp paths and surfaces
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const h = this.terrainHeight(x, z);
      this.baseH[z * W + x] = h;
      const dc = Math.hypot(x - CAMP_X, z - CAMP_Z);
      const pond = this.pondFactor(x, z);
      let top = ID.GRASS, sub = ID.DIRT;
      if (pond > 0.02 && h <= 11) { top = ID.SAND; sub = ID.SAND; }
      const onSpine = Math.abs(x - 58.5) <= 1.6 && z >= 59 && z <= 69 && dc < 13;
      const onPortalPath = z >= 55 && z <= 57 && x >= 59 && x <= 67;
      if ((onSpine || onPortalPath) && h === CAMP_Y) top = ID.PATH;
      if (h < WATER_LEVEL) { top = pond > 0.01 ? ID.SAND : (h < WATER_LEVEL - 2 ? ID.DIRT : ID.SAND); sub = top; }
      for (let y = 0; y < h; y++) {
        let id = ID.STONE;
        if (y === 0) id = ID.BEDROCK;
        else if (y >= h - 4) id = sub;
        if (y === h - 1) id = top;
        data[(y * D + z) * W + x] = id;
      }
      if (h < WATER_LEVEL) for (let y = h; y < WATER_LEVEL; y++) data[(y * D + z) * W + x] = ID.WATER;
    }

    // Reserved cells (no plants) around landmarks.
    const reserveDisk = (cx, cz, r) => {
      for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= r) this.reserved.add(x + ',' + z);
    };
    reserveDisk(CAMP_X, CAMP_Z, 2.4);
    reserveDisk(NPC_HOME.x, NPC_HOME.z, 1.5);
    reserveDisk(SPAWN.x, SPAWN.z, 1.6);
    reserveDisk(PORTAL.x1 + 2, PORTAL.z + 0.5, 3.0);
    for (const [x, z] of [[52, 55], [52, 56], [67, 64], [66, 65]]) reserveDisk(x + 0.5, z + 0.5, 1.6);

    // Pass 2: trees
    const tryTree = (x, z, force = false) => {
      if (x < 4 || x > W - 5 || z < 4 || z > D - 5) return false;
      const h = this.baseH[z * W + x];
      if (h <= WATER_LEVEL + 1) return false;
      if (!force && Math.hypot(x - CAMP_X, z - CAMP_Z) < 14.5) return false;
      if (this.pondFactor(x, z) > 0.02 && h <= 11) return false;
      for (const t of this.treePositions) if (Math.hypot(t.x - x, t.z - z) < 4.0) return false;
      // make sure the column is grass / dirt ground
      const top = this.getBlock(x, h - 1, z);
      if (top !== ID.GRASS && top !== ID.DIRT) return false;
      const th = 4 + (hash2(x, z, 51) > 0.45 ? 1 : 0);
      for (let y = 0; y < th; y++) this.raw(x, h + y, z, ID.LOG);
      const topY = h + th - 1;
      for (let ly = -2; ly <= 1; ly++) {
        const rad = ly <= -1 ? 2 : 1;
        const yy = topY + ly;
        for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
          const ax = Math.abs(dx), az = Math.abs(dz);
          if (rad === 2 && ax === 2 && az === 2) {
            if (ly === -2 || hash2(x + dx * 3 + ly, z + dz * 5, 91) > 0.55) continue;
          }
          if (ly === 1 && ax === 1 && az === 1) continue;
          const cur = this.getBlock(x + dx, yy, z + dz);
          if (cur === ID.AIR || cur === ID.TALLGRASS || cur === ID.FLOWER_RED || cur === ID.FLOWER_YELLOW || cur === ID.LEAVES) this.raw(x + dx, yy, z + dz, ID.LEAVES);
        }
      }
      // a little tuft at the very top
      if (this.getBlock(x, topY + 2, z) === ID.AIR) this.raw(x, topY + 2, z, ID.LEAVES);
      this.treePositions.push({ x, z });
      return true;
    };
    for (const [x, z] of [[48, 51], [68, 48], [69, 65], [50, 68], [46, 60]]) tryTree(x, z, true);
    for (let z = 6; z < D - 6; z++) for (let x = 6; x < W - 6; x++) {
      if (hash2(x, z, 201) > 0.9905) tryTree(x, z);
    }

    // Boulders (visible stone for the first tools)
    const boulder = (x, y, z, id) => { if (this.inBounds(x, y, z)) { const cur = this.getBlock(x, y, z); if (cur !== ID.LOG) this.raw(x, y, z, id); } };
    for (const [x, y, z, id] of [
      [52, 12, 55, ID.STONE], [52, 12, 56, ID.STONE], [51, 12, 56, ID.COBBLE], [53, 12, 56, ID.STONE], [52, 13, 55, ID.STONE], [53, 13, 56, ID.COBBLE], [52, 13, 56, ID.STONE],
      [66, 12, 64, ID.STONE], [67, 12, 64, ID.STONE], [66, 12, 65, ID.COBBLE], [67, 12, 65, ID.STONE], [67, 13, 64, ID.STONE], [66, 13, 65, ID.COBBLE]
    ]) boulder(x, y, z, id);

    // Torch posts flanking the camp trail
    for (const [x, z] of [[54, 63], [63, 63], [54, 53], [62, 52]]) {
      if (this.getBlock(x, 12, z) === ID.AIR) {
        this.raw(x, 12, z, ID.LOG);
        this.raw(x, 13, z, ID.TORCH);
      }
    }

    // Portal frame
    this.buildPortalFrame(false);

    // Pass 3: grass tufts and wild flowers
    for (let z = 3; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
      const h = this.baseH[z * W + x];
      if (h !== CAMP_Y && h < WATER_LEVEL) continue;
      const dc = Math.hypot(x - CAMP_X, z - CAMP_Z);
      if (dc < 4.2) continue;
      if (this.getBlock(x, h, z) !== ID.AIR) continue;
      if (this.getBlock(x, h - 1, z) !== ID.GRASS) continue;
      if (this.isReservedNear(x, z)) continue;
      if (this.walkY(x + 0.5, z + 0.5) !== h + 1) {
        // columns with boulders/trees aren't plants
        const above = this.getBlock(x, h, z);
        if (above !== ID.AIR) continue;
      }
      const density = dc < 10 ? 0.07 : 0.16;
      const r = hash2(x, z, 307);
      if (r < density) this.raw(x, h, z, ID.TALLGRASS);
      else if (r > 0.985 && dc > 7) this.raw(x, h, z, hash2(x, z, 311) > 0.5 ? ID.FLOWER_RED : ID.FLOWER_YELLOW);
    }

    // A few hand-placed flowers near the trail for a postcard meadow
    for (const [x, z, id] of [[56, 66, ID.FLOWER_YELLOW], [61, 66, ID.FLOWER_RED], [55, 61, ID.FLOWER_RED], [64, 60, ID.FLOWER_YELLOW], [60, 52, ID.FLOWER_YELLOW], [53, 59, ID.TALLGRASS], [66, 62, ID.TALLGRASS]]) {
      const h = this.baseH[z * W + x];
      if (h === CAMP_Y && this.getBlock(x, h, z) === ID.AIR && !this.isReservedNear(x, z)) this.raw(x, h, z, id);
    }
    this.generated = true;
  }

  buildPortalFrame(lit) {
    for (let x = PORTAL.x1; x <= PORTAL.x2; x++) {
      this.raw(x, PORTAL.groundY, PORTAL.z, ID.AUBE);
      this.raw(x, PORTAL.topY, PORTAL.z, ID.AUBE);
    }
    for (let y = PORTAL.baseY; y < PORTAL.topY; y++) {
      this.raw(PORTAL.x1, y, PORTAL.z, ID.AUBE);
      this.raw(PORTAL.x2, y, PORTAL.z, ID.AUBE);
    }
    for (let x = PORTAL.ix1; x <= PORTAL.ix2; x++) for (let y = PORTAL.baseY; y < PORTAL.topY; y++) this.raw(x, y, PORTAL.z, lit ? ID.PORTAL : ID.AIR);
    // Clear plants right in front/behind the frame
    for (let x = PORTAL.x1; x <= PORTAL.x2; x++) for (const z of [PORTAL.z - 1, PORTAL.z + 1]) for (let y = PORTAL.baseY; y < PORTAL.topY; y++) {
      const id = this.getBlock(x, y, z); if (isCross(id)) this.raw(x, y, z, ID.AIR);
    }
  }

  applyModified(mods) {
    if (!mods) return;
    for (const m of mods) {
      if (this.inBounds(m.x, m.y, m.z)) { this.raw(m.x, m.y, m.z, m.id); this.modified.set(this.key(m.x, m.y, m.z), m.id); }
    }
  }

  buildAll() {
    for (const c of this.chunks) if (c) this.disposeChunk(c);
    this.lightsByChunk.clear();
    for (let cz = 0; cz < this.CZ; cz++) for (let cx = 0; cx < this.CX; cx++) this.buildChunk(cz * this.CX + cx);
  }

  disposeChunk(c) {
    for (const m of [c.opaque, c.alpha]) {
      if (!m) continue;
      this.group.remove(m);
      m.geometry.dispose();
    }
  }

  buildChunk(ci) {
    if (this.chunks[ci]) this.disposeChunk(this.chunks[ci]);
    const cx = ci % this.CX, cz = Math.floor(ci / this.CX);
    const x0 = cx * CH, z0 = cz * CH;
    const op = new GeoBuilder(), al = new GeoBuilder();
    const lights = [];
    for (let z = z0; z < Math.min(D, z0 + CH); z++) for (let x = x0; x < Math.min(W, x0 + CH); x++) {
      for (let y = 0; y < H; y++) {
        const id = this.getBlock(x, y, z);
        if (id === ID.AIR || id === ID.WATER) continue;
        if (id === ID.TORCH) { lights.push({ type: 'torch', x, y, z }); }
        if (id === ID.PORTAL) {
          const t = this.atlas.uv('portal');
          al.quad([x, y, z + 0.52], [x + 1, y, z + 0.52], [x + 1, y + 1, z + 0.52], [x, y + 1, z + 0.52],
            [t.u0, t.vBottom], [t.u1, t.vBottom], [t.u1, t.vTop], [t.u0, t.vTop], [0, 0, 1], 1);
          continue;
        }
        if (CROSS.has(id)) {
          const name = TILE_FOR[id].all, t = this.atlas.uv(name);
          const shade = id === ID.TORCH ? 1 : 0.95;
          const lo = 0.12, hi = 0.88;
          al.quad([x + lo, y, z + lo], [x + hi, y, z + hi], [x + hi, y + 1, z + hi], [x + lo, y + 1, z + lo],
            [t.u0, t.vBottom], [t.u1, t.vBottom], [t.u1, t.vTop], [t.u0, t.vTop], [0.6, 0, 0.6], shade);
          al.quad([x + lo, y, z + hi], [x + hi, y, z + lo], [x + hi, y + 1, z + lo], [x + lo, y + 1, z + hi],
            [t.u0, t.vBottom], [t.u1, t.vBottom], [t.u1, t.vTop], [t.u0, t.vTop], [0.6, 0, -0.6], shade);
          continue;
        }
        const tiles = TILE_FOR[id];
        if (!tiles) continue;
        for (const f of FACES) {
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          const inside = nx >= 0 && nx < W && nz >= 0 && nz < D && ny >= 0 && ny < H;
          if (!inside) continue;
          const nid = this.getBlock(nx, ny, nz);
          if (isOpaqueForMesh(nid)) continue;
          const tileName = tiles.all || tiles[f.name];
          const t = this.atlas.uv(tileName);
          const v = f.verts;
          const p0 = [x + v[0][0], y + v[0][1], z + v[0][2]], p1 = [x + v[1][0], y + v[1][1], z + v[1][2]];
          const p2 = [x + v[2][0], y + v[2][1], z + v[2][2]], p3 = [x + v[3][0], y + v[3][1], z + v[3][2]];
          const s = f.shade * (id === ID.LEAVES ? 0.93 + hash2(x + dxSafe(f), z + y, 17) * 0.12 : 1);
          op.quad(p0, p1, p2, p3, [t.u0, t.vBottom], [t.u1, t.vBottom], [t.u1, t.vTop], [t.u0, t.vTop], f.n, s);
        }
      }
    }
    let opaqueMesh = null, alphaMesh = null;
    const og = op.toGeometry();
    if (og) { opaqueMesh = new THREE.Mesh(og, this.opaqueMat); opaqueMesh.receiveShadow = true; opaqueMesh.matrixAutoUpdate = false; this.group.add(opaqueMesh); }
    const ag = al.toGeometry();
    if (ag) { alphaMesh = new THREE.Mesh(ag, this.alphaMat); alphaMesh.receiveShadow = false; alphaMesh.matrixAutoUpdate = false; this.group.add(alphaMesh); }
    this.chunks[ci] = { opaque: opaqueMesh, alpha: alphaMesh };
    this.lightsByChunk.set(ci, lights);
  }

  setBlock(x, y, z, id, record = true) {
    if (!this.inBounds(x, y, z)) return false;
    if (this.getBlock(x, y, z) === id) return false;
    this.raw(x, y, z, id);
    if (record) this.modified.set(this.key(x, y, z), id);
    const dirty = new Set();
    const addChunk = (cx, cz) => { if (cx >= 0 && cx < this.CX && cz >= 0 && cz < this.CZ) dirty.add(cz * this.CX + cx); };
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
    addChunk(cx, cz);
    if (x % CH === 0) addChunk(cx - 1, cz);
    if (x % CH === CH - 1) addChunk(cx + 1, cz);
    if (z % CH === 0) addChunk(cx, cz - 1);
    if (z % CH === CH - 1) addChunk(cx, cz + 1);
    for (const ci of dirty) this.buildChunk(ci);
    return true;
  }

  activatePortal() {
    this.buildPortalFrame(true);
    for (const ci of new Set([this.chunkOf(PORTAL.ix1, PORTAL.z), this.chunkOf(PORTAL.ix2, PORTAL.z), this.chunkOf(PORTAL.ix1, PORTAL.z - 1), this.chunkOf(PORTAL.ix2, PORTAL.z + 1)])) this.buildChunk(ci);
  }
  portalActive() { return this.getBlock(PORTAL.ix1, PORTAL.baseY, PORTAL.z) === ID.PORTAL; }
  chunkOf(x, z) { return Math.floor(z / CH) * this.CX + Math.floor(x / CH); }

  getLights() {
    const out = [];
    for (const arr of this.lightsByChunk.values()) for (const l of arr) out.push(l);
    return out;
  }

  // Voxel DDA
  raycast(origin, dir, maxDist = 5.4) {
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity;
    let tMaxX = stepX > 0 ? (x + 1 - ox) / dx : stepX < 0 ? (ox - x) / (-dx) : Infinity;
    let tMaxY = stepY > 0 ? (y + 1 - oy) / dy : stepY < 0 ? (oy - y) / (-dy) : Infinity;
    let tMaxZ = stepZ > 0 ? (z + 1 - oz) / dz : stepZ < 0 ? (oz - z) / (-dz) : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 160; i++) {
      if (x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H) {
        const id = this.getBlock(x, y, z);
        if (isTargetable(id) && t <= maxDist) return { x, y, z, nx, ny, nz, id, dist: t };
      }
      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
        if (tMaxX > maxDist) break;
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY <= tMaxZ) {
        if (tMaxY > maxDist) break;
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        if (tMaxZ > maxDist) break;
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
      if (y < -2 || y > H + 1 || x < -2 || x > W + 2 || z < -2 || z > D + 2) break;
    }
    return null;
  }

  // Nearest dry, open ground around a desired location.
  findOpenSpot(preferX, preferZ, ring = 3) {
    for (let r = 0; r <= ring; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const cx = Math.floor(preferX) + dx, cz = Math.floor(preferZ) + dz;
        if (cx < 4 || cx >= W - 4 || cz < 4 || cz >= D - 4) continue;
        if (this.reservedCell(cx, cz)) continue;
        if (this.getBlock(cx, H - 1, cz) !== ID.AIR) continue;
        if (this.wetAt(cx + 0.5, cz + 0.5)) continue;
        const y = this.walkY(cx + 0.5, cz + 0.5);
        if (y <= WATER_LEVEL) continue;
        const top = this.getBlock(cx, y - 1, cz);
        if (top !== ID.GRASS && top !== ID.DIRT && top !== ID.PATH && top !== ID.SAND) continue;
        const head = this.getBlock(cx, y, cz);
        if (isSolidId(head)) continue;
        return { x: cx + 0.5, y, z: cz + 0.5 };
      }
    }
    return { x: preferX, y: this.walkY(preferX, preferZ), z: preferZ };
  }
}

function dxSafe(f) { return f.n[0] * 3 + f.n[2] * 5; }
