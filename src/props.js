import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Detailed hot dog, raw dog, phone and cook-tool props. Each prop is merged
// into a single vertex-coloured mesh (plus a tiny emissive screen for the
// phone) so the stand stays cheap to draw.
// ---------------------------------------------------------------------------

const PROP_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.68, metalness: 0.04,
});
const TOOL_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.34, metalness: 0.72,
});
const HAT_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.85, metalness: 0.0,
});
const SCREEN_MAT = new THREE.MeshStandardMaterial({
  color: 0x9fe6f5, emissive: 0x4fb8d4, emissiveIntensity: 1.15, roughness: 0.28, metalness: 0.05,
});

const COLORS = {
  bun: 0xe0aa56,
  bunPale: 0xecc98a,
  bunInner: 0xf6dda6,
  seed: 0xf7e7bd,
  sausage: 0x9e4324,
  sausageRaw: 0xd66f6b,
  grill: 0x4a2011,
  mustard: 0xf3c32b,
  ketchup: 0xbd291c,
  relish: 0x5d9237,
  onion: 0xf1e6d2,
  paper: 0xf4efe2,
  paperStripe: 0xc43b2e,
  phoneBody: 0x15181c,
  phoneTrim: 0x555b60,
  phoneKey: 0x8b8e88,
  steel: 0xbfc3c4,
  steelDark: 0x6e7477,
  wood: 0x6b4526,
  hat: 0xf6f2e8,
  hatShade: 0xd9d3c4,
  kerchief: 0xb33228,
};

function bake(geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
  geo.applyMatrix4(m);
  return geo;
}

function tinted(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function buildMerged(parts, material, castShadow = true) {
  const geos = [];
  for (const p of parts) geos.push(tinted(p.geo, p.color));
  if (!geos.length) return null;
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = castShadow;
  return mesh;
}

function addDrizzle(parts, color, zBase, amp, freq, phase, radius) {
  const pts = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = -0.132 + u * 0.264;
    const z = zBase + Math.sin(u * Math.PI * 2 * freq + phase) * amp;
    const y = 0.131 - Math.abs(z) * 0.10;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  parts.push({ geo: new THREE.TubeGeometry(curve, 34, radius, 5, false), color });
}

/**
 * Build a detailed hot dog lying along the local X axis, resting on y = 0.
 * Bun halves with sesame seeds, grilled sausage + char marks, mustard and
 * ketchup drizzles, relish, onions and an optional paper tray.
 */
export function createHotDog(opts = {}) {
  const { scale = 1, wrapper = false } = opts;
  const root = new THREE.Group();
  const parts = [];

  // Bun: two toasted half-capsules slightly opened, plus a soft inner bed.
  for (const side of [-1, 1]) {
    parts.push({
      color: COLORS.bun,
      geo: bake(new THREE.CapsuleGeometry(0.052, 0.245, 5, 12),
        [0, 0.058, side * 0.043], [side * -0.10, 0, Math.PI / 2]),
    });
  }
  parts.push({
    color: COLORS.bunInner,
    geo: bake(new THREE.CapsuleGeometry(0.036, 0.25, 4, 10),
      [0, 0.062, 0], [0, 0, Math.PI / 2], [0.85, 1, 1.1]),
  });

  // Sesame seeds along both bun halves.
  const seedXs = [-0.135, -0.085, -0.03, 0.025, 0.08, 0.13];
  for (let i = 0; i < seedXs.length; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    parts.push({
      color: COLORS.seed,
      geo: bake(new THREE.SphereGeometry(0.0075, 6, 4),
        [seedXs[i], 0.108 - Math.abs(seedXs[i]) * 0.03, side * 0.052],
        [0.2 * side, 0, 0], [1, 0.45, 1.55]),
    });
  }

  // Plump grilled sausage with rounded ends.
  parts.push({
    color: COLORS.sausage,
    geo: bake(new THREE.CapsuleGeometry(0.041, 0.288, 6, 14),
      [0, 0.088, 0], [0, 0, Math.PI / 2]),
  });
  for (const end of [-1, 1]) {
    parts.push({
      color: COLORS.sausage,
      geo: bake(new THREE.SphereGeometry(0.034, 8, 6),
        [end * 0.185, 0.09, 0], [0, 0, 0], [0.7, 0.92, 0.92]),
    });
  }
  // Diagonal char / grill marks across the sausage.
  for (let i = 0; i < 5; i++) {
    const x = -0.115 + i * 0.0575;
    parts.push({
      color: COLORS.grill,
      geo: bake(new THREE.BoxGeometry(0.011, 0.006, 0.07),
        [x, 0.127, 0], [0, i % 2 === 0 ? 0.5 : -0.5, 0]),
    });
  }

  // Mustard zigzag + thinner ketchup wave piped on top.
  addDrizzle(parts, COLORS.mustard, 0.012, 0.022, 2.5, 0.2, 0.0072);
  addDrizzle(parts, COLORS.ketchup, -0.024, 0.012, 1.9, 1.4, 0.0058);

  // Relish and diced onion bits.
  for (let i = 0; i < 7; i++) {
    const x = -0.118 + i * 0.039;
    parts.push({
      color: COLORS.relish,
      geo: bake(new THREE.BoxGeometry(0.016, 0.009, 0.015),
        [x, 0.128, 0.026 + Math.sin(i * 1.7) * 0.012], [0, i * 0.6, 0]),
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = -0.1 + i * 0.04;
    parts.push({
      color: COLORS.onion,
      geo: bake(new THREE.BoxGeometry(0.018, 0.008, 0.014),
        [x, 0.132, -0.004 + Math.cos(i * 1.3) * 0.017], [0, i * 0.45, 0]),
    });
  }

  // Optional paper serving tray with red stripes.
  if (wrapper) {
    parts.push({ color: COLORS.paper, geo: bake(new THREE.BoxGeometry(0.42, 0.01, 0.22), [0, 0.005, 0]) });
    parts.push({ color: COLORS.paper, geo: bake(new THREE.BoxGeometry(0.42, 0.045, 0.012), [0, 0.028, 0.112]) });
    parts.push({ color: COLORS.paper, geo: bake(new THREE.BoxGeometry(0.42, 0.045, 0.012), [0, 0.028, -0.112]) });
    parts.push({ color: COLORS.paper, geo: bake(new THREE.BoxGeometry(0.012, 0.045, 0.236), [0.208, 0.028, 0]) });
    parts.push({ color: COLORS.paper, geo: bake(new THREE.BoxGeometry(0.012, 0.045, 0.236), [-0.208, 0.028, 0]) });
    for (const x of [-0.11, 0.11]) {
      parts.push({ color: COLORS.paperStripe, geo: bake(new THREE.BoxGeometry(0.045, 0.012, 0.232), [x, 0.011, 0]) });
      parts.push({ color: COLORS.paperStripe, geo: bake(new THREE.BoxGeometry(0.045, 0.048, 0.014), [x, 0.029, 0.112]) });
      parts.push({ color: COLORS.paperStripe, geo: bake(new THREE.BoxGeometry(0.045, 0.048, 0.014), [x, 0.029, -0.112]) });
    }
  }

  const mesh = buildMerged(parts, PROP_MAT, true);
  if (mesh) root.add(mesh);
  root.scale.setScalar(scale);
  root.userData.baseScale = scale;
  return root;
}

/** Uncooked hot dog shown on the grill while the cook is preparing it. */
export function createRawHotDog(opts = {}) {
  const { scale = 1 } = opts;
  const root = new THREE.Group();
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push({
      color: COLORS.bunPale,
      geo: bake(new THREE.CapsuleGeometry(0.053, 0.245, 5, 10),
        [0, 0.058, side * 0.046], [side * -0.08, 0, Math.PI / 2]),
    });
  }
  parts.push({
    color: COLORS.sausageRaw,
    geo: bake(new THREE.CapsuleGeometry(0.038, 0.28, 5, 10),
      [0, 0.086, 0], [0, 0, Math.PI / 2]),
  });
  const mesh = buildMerged(parts, PROP_MAT, true);
  if (mesh) root.add(mesh);
  root.scale.setScalar(scale);
  root.userData.baseScale = scale;
  return root;
}

/** Metal spatula used by the cook to flip dogs (and to swing at thieves).
 *  Handle points along +Y so it sits naturally in the hand (blade along -Y). */
export function createSpatula() {
  const root = new THREE.Group();
  const parts = [];
  parts.push({ color: COLORS.wood, geo: bake(new THREE.CylinderGeometry(0.022, 0.026, 0.3, 8), [0, 0.15, 0]) });
  parts.push({ color: COLORS.steelDark, geo: bake(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8), [0, -0.025, 0]) });
  parts.push({ color: COLORS.steel, geo: bake(new THREE.BoxGeometry(0.15, 0.2, 0.016), [0, -0.15, 0]) });
  for (const sx of [-0.035, 0.035]) {
    parts.push({ color: COLORS.steelDark, geo: bake(new THREE.BoxGeometry(0.02, 0.13, 0.022), [sx, -0.16, 0]) });
  }
  const mesh = buildMerged(parts, TOOL_MAT, true);
  if (mesh) root.add(mesh);
  return root;
}

/** White paper diner hat for the hot-dog cook. */
export function createChefHat() {
  const root = new THREE.Group();
  const parts = [];
  parts.push({ color: COLORS.hatShade, geo: bake(new THREE.CylinderGeometry(0.148, 0.152, 0.085, 14), [0, 0.04, 0]) });
  parts.push({ color: COLORS.hat, geo: bake(new THREE.CylinderGeometry(0.155, 0.145, 0.12, 14), [0, 0.135, 0]) });
  parts.push({ color: COLORS.hat, geo: bake(new THREE.SphereGeometry(0.155, 14, 10), [0, 0.2, 0], [0, 0, 0], [1, 0.55, 1]) });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({
      color: COLORS.hat,
      geo: bake(new THREE.SphereGeometry(0.062, 8, 6),
        [Math.cos(a) * 0.1, 0.23, Math.sin(a) * 0.1], [0, 0, 0], [1, 0.9, 1]),
    });
  }
  parts.push({ color: COLORS.kerchief, geo: bake(new THREE.BoxGeometry(0.075, 0.035, 0.02), [0, 0.012, -0.153]) });
  const mesh = buildMerged(parts, HAT_MAT, true);
  if (mesh) root.add(mesh);
  return root;
}

/** Old-style candybar phone used by the cook when calling the police. */
export function createPhoneMesh() {
  const root = new THREE.Group();
  const parts = [];
  parts.push({ color: COLORS.phoneBody, geo: bake(new THREE.BoxGeometry(0.075, 0.16, 0.026), [0, 0, 0]) });
  parts.push({ color: COLORS.phoneBody, geo: bake(new THREE.CylinderGeometry(0.006, 0.007, 0.075, 6), [-0.04, 0.085, 0]) });
  parts.push({ color: COLORS.phoneTrim, geo: bake(new THREE.BoxGeometry(0.08, 0.012, 0.03), [0, 0.074, 0]) });
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      parts.push({
        color: COLORS.phoneKey,
        geo: bake(new THREE.BoxGeometry(0.015, 0.013, 0.004),
          [-0.019 + col * 0.019, 0.006 - row * 0.021, -0.014]),
      });
    }
  }
  const body = buildMerged(parts, TOOL_MAT, true);
  if (body) root.add(body);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.045, 0.004), SCREEN_MAT);
  screen.position.set(0, 0.044, -0.014);
  root.add(screen);
  return root;
}
