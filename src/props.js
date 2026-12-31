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
  rodBlank: 0x22262c,
  rodBlankLight: 0x353b44,
  cork: 0xb98a58,
  corkDark: 0x8f673f,
  reel: 0x7f878d,
  reelDark: 0x454b50,
  guide: 0xb9c0c4,
  tipRed: 0xd9382b,
  fishSilver: 0x93a8b6,
  fishSilverLight: 0xd9e1e4,
  fishBlue: 0x3d6f8e,
  fishBlueLight: 0x82b5cc,
  fishGreen: 0x4f7a4a,
  fishGreenLight: 0xa8c07c,
  fishGold: 0xd7a13a,
  fishGoldLight: 0xf6d987,
  fishGiant: 0x3b6e78,
  fishGiantLight: 0x9bc7c6,
  fishDark: 0x1d2428,
  bucket: 0x6c7c84,
  bucketDark: 0x3d474d,
  water: 0x3f8796,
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


// ---------------------------------------------------------------------------
// Fishing props: detailed rod, fish, and bait bucket.
// ---------------------------------------------------------------------------

/** Detailed fishing rod. Grip at y≈0, shaft extends toward -Y, tip anchor
 *  exposed as root.userData.tip. Cork handle, reel seat, reel + crank, guides. */
export function createFishingRod() {
  const root = new THREE.Group();
  const parts = [];

  // Butt cap and cork grip.
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.CylinderGeometry(0.028, 0.032, 0.035, 10), [0, 0.18, 0]) });
  parts.push({ color: COLORS.cork, geo: bake(new THREE.CylinderGeometry(0.031, 0.029, 0.24, 10), [0, 0.07, 0]) });
  parts.push({ color: COLORS.corkDark, geo: bake(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), [0, -0.04, 0]) });
  // Winding checks either side of the reel seat.
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.CylinderGeometry(0.025, 0.027, 0.025, 8), [0, -0.075, 0]) });
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.CylinderGeometry(0.03, 0.027, 0.075, 8), [0, -0.155, 0]) });
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.CylinderGeometry(0.025, 0.023, 0.025, 8), [0, -0.2, 0]) });

  // Tapered graphite blank (three sections).
  parts.push({ color: COLORS.rodBlank, geo: bake(new THREE.CylinderGeometry(0.010, 0.02, 0.62, 8), [0, -0.51, 0]) });
  parts.push({ color: COLORS.rodBlankLight, geo: bake(new THREE.CylinderGeometry(0.007, 0.010, 0.62, 8), [0, -1.13, 0]) });
  parts.push({ color: COLORS.rodBlank, geo: bake(new THREE.CylinderGeometry(0.004, 0.007, 0.56, 8), [0, -1.72, 0]) });
  // Red/white tip and a bright bite indicator bead.
  parts.push({ color: COLORS.tipRed, geo: bake(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), [0, -2.02, 0]) });
  parts.push({ color: COLORS.hat, geo: bake(new THREE.SphereGeometry(0.007, 6, 5), [0, -2.055, 0]) });

  // Spinning reel: mounting foot, body, spool and crank handle.
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.BoxGeometry(0.022, 0.085, 0.05), [0.018, -0.15, 0]) });
  parts.push({ color: COLORS.reel, geo: bake(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 12), [0.06, -0.155, 0], [0, 0, Math.PI / 2]) });
  parts.push({ color: COLORS.reelDark, geo: bake(new THREE.CylinderGeometry(0.04, 0.046, 0.025, 12), [0.095, -0.155, 0], [0, 0, Math.PI / 2]) });
  parts.push({ color: COLORS.guide, geo: bake(new THREE.BoxGeometry(0.012, 0.075, 0.014), [0.112, -0.195, 0.018], [0.2, 0, 0.1]) });
  parts.push({ color: COLORS.guide, geo: bake(new THREE.SphereGeometry(0.016, 6, 5), [0.112, -0.232, 0.026]) });

  // Line guides along the blank.
  for (const gy of [-0.5, -0.88, -1.24, -1.58, -1.86]) {
    const r = 0.02 - Math.abs(gy + 1.1) * 0.004;
    parts.push({ color: COLORS.guide, geo: bake(new THREE.TorusGeometry(Math.max(0.009, r), 0.0035, 4, 10), [0, gy, -0.018], [Math.PI / 2, 0, 0]) });
    parts.push({ color: COLORS.reelDark, geo: bake(new THREE.BoxGeometry(0.008, 0.016, 0.024), [0, gy, -0.007]) });
  }

  const mesh = buildMerged(parts, TOOL_MAT, true);
  if (mesh) root.add(mesh);
  const tip = new THREE.Object3D();
  tip.position.set(0, -2.08, 0);
  root.add(tip);
  root.userData.tip = tip;
  root.userData.baseScale = 1;
  return root;
}

/** Procedural fish built from a body mesh + articulated tail group.
 *  Local forward is -Z (head at -Z). Nominal length is 0.5 m at scale 1. */
export function createFish(opts = {}) {
  const {
    length = 0.5, color = COLORS.fishSilver, belly = COLORS.fishSilverLight,
    top = COLORS.fishBlue, giant = false,
  } = opts;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const parts = [];

  // Main body + lighter belly.
  parts.push({ color, geo: bake(new THREE.SphereGeometry(0.5, 16, 12), [0, 0, 0], [0, 0, 0], [0.2, 0.32, 0.55]) });
  parts.push({ color: belly, geo: bake(new THREE.SphereGeometry(0.5, 14, 10), [0, -0.045, -0.015], [0, 0, 0], [0.165, 0.21, 0.48]) });
  // Darker back stripe.
  parts.push({ color: top, geo: bake(new THREE.SphereGeometry(0.5, 12, 8), [0, 0.075, 0.005], [0, 0, 0], [0.15, 0.16, 0.5]) });
  // Head/cheek plates.
  for (const sx of [-1, 1]) {
    parts.push({ color: top, geo: bake(new THREE.SphereGeometry(0.5, 10, 8), [sx * 0.072, 0.018, -0.15], [0, 0, 0], [0.07, 0.2, 0.18]) });
    // Gill arc.
    parts.push({ color: COLORS.fishDark, geo: bake(new THREE.TorusGeometry(0.11, 0.007, 4, 12, Math.PI * 0.7), [sx * 0.086, -0.005, -0.1], [0, sx * Math.PI / 2, sx * -0.7], [1, 1, 0.55]) });
    // Eyes: white + dark pupil.
    parts.push({ color: COLORS.hat, geo: bake(new THREE.SphereGeometry(0.024, 8, 6), [sx * 0.083, 0.055, -0.205]) });
    parts.push({ color: COLORS.fishDark, geo: bake(new THREE.SphereGeometry(0.013, 6, 5), [sx * 0.098, 0.057, -0.213]) });
    // Pectoral fins.
    parts.push({ color: top, geo: bake(new THREE.ConeGeometry(0.055, 0.13, 4), [sx * 0.09, -0.055, -0.06], [Math.PI / 2, 0, sx * 0.9], [0.25, 1, 1]) });
  }
  // Mouth.
  parts.push({ color: COLORS.fishDark, geo: bake(new THREE.BoxGeometry(0.045, 0.016, 0.025), [0, -0.02, -0.265]) });
  // Dorsal fin (two peaks).
  parts.push({ color: top, geo: bake(new THREE.ConeGeometry(0.07, 0.16, 4), [0, 0.17, 0.015], [0, 0, 0], [0.22, 1, 1.5]) });
  parts.push({ color: top, geo: bake(new THREE.ConeGeometry(0.045, 0.1, 4), [0, 0.13, 0.15], [0, 0, 0], [0.22, 1, 1.35]) });
  // Ventral fin.
  parts.push({ color: top, geo: bake(new THREE.ConeGeometry(0.045, 0.1, 4), [0, -0.145, 0.03], [Math.PI, 0, 0], [0.22, 1, 1.2]) });
  // Scale shimmer along the flank.
  for (let i = 0; i < 7; i++) {
    const z = -0.12 + i * 0.055;
    const w = 0.085 * Math.sin((i + 1.2) / 8 * Math.PI) + 0.01;
    for (const sx of [-1, 1]) {
      parts.push({ color: belly, geo: bake(new THREE.SphereGeometry(0.02, 6, 4), [sx * w, 0.012 + Math.sin(i * 1.7) * 0.02, z], [0, 0, 0], [0.4, 1, 1.1]) });
    }
  }

  const bodyMesh = buildMerged(parts, PROP_MAT, true);
  if (bodyMesh) body.add(bodyMesh);

  // Articulated forked tail (wiggles while reeling / being held).
  const tail = new THREE.Group();
  tail.position.set(0, 0, 0.245);
  const tailParts = [];
  for (const sy of [-1, 1]) {
    tailParts.push({
      color: top,
      geo: bake(new THREE.ConeGeometry(0.085, 0.22, 4), [0, sy * 0.045, 0.09], [Math.PI / 2, 0, sy * 0.42], [0.2, 1, 1]),
    });
  }
  tailParts.push({ color, geo: bake(new THREE.CylinderGeometry(0.045, 0.075, 0.12, 8), [0, 0, 0.03], [Math.PI / 2, 0, 0], [0.55, 1, 0.8]) });
  const tailMesh = buildMerged(tailParts, PROP_MAT, true);
  if (tailMesh) tail.add(tailMesh);
  root.add(tail);

  const sc = length / 0.5;
  root.scale.setScalar(sc);
  root.userData.baseScale = sc;
  root.userData.tail = tail;
  root.userData.giant = giant;
  return root;
}

/** Metal bait bucket with handle, water surface and a spare catch poking out. */
export function createBucket() {
  const root = new THREE.Group();
  const parts = [];
  parts.push({ color: COLORS.bucket, geo: bake(new THREE.CylinderGeometry(0.21, 0.17, 0.38, 14, 1, true), [0, 0.19, 0]) });
  parts.push({ color: COLORS.bucketDark, geo: bake(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 14), [0, 0.012, 0]) });
  parts.push({ color: COLORS.bucket, geo: bake(new THREE.TorusGeometry(0.21, 0.018, 6, 16), [0, 0.38, 0], [Math.PI / 2, 0, 0]) });
  parts.push({ color: COLORS.bucketDark, geo: bake(new THREE.TorusGeometry(0.195, 0.008, 5, 14, Math.PI * 1.2), [0, 0.37, 0], [Math.PI / 2, 0.2, 0.35]) });
  parts.push({ color: COLORS.water, geo: bake(new THREE.CylinderGeometry(0.185, 0.185, 0.015, 14), [0, 0.31, 0]) });
  // A small fish tail sticking out of the bucket.
  parts.push({ color: COLORS.fishSilver, geo: bake(new THREE.ConeGeometry(0.07, 0.22, 4), [0.04, 0.44, 0.01], [0.35, 0.4, -0.25], [0.22, 1, 1.5]) });
  parts.push({ color: COLORS.fishBlue, geo: bake(new THREE.ConeGeometry(0.03, 0.1, 4), [0.055, 0.55, 0.02], [0.35, 0.4, -0.4], [0.22, 1, 1]) });
  const mesh = buildMerged(parts, TOOL_MAT, true);
  if (mesh) root.add(mesh);
  return root;
}
