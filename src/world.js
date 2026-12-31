import * as THREE from 'three';
import {
  TAU, clamp01, lerp, smoothstep, mulberry32, randRange, fbm, valueNoise,
  shoreRadius, makeGlowTexture, makeSparkTexture,
} from './utils.js';

/* ==========================================================================
   Relief & repères du monde
   ========================================================================== */

const DAIS_RADIUS = 7.9;
const DAIS_TOP = 0.575;

const ARCH_SITES = [
  { x: -27, z: -9, rot: 0.55, broken: false },
  { x: 25, z: -31, rot: -0.55, broken: true },
  { x: -30, z: 29, rot: 1.9, broken: false },
  { x: 31, z: 16, rot: 2.55, broken: true },
  { x: 1, z: -40, rot: 0.05, broken: false },
  { x: -13, z: 63, rot: 3.05, broken: true },
];

const CRYSTAL_SITES = [
  { x: -18, z: -30, kind: 0, light: true },
  { x: 35, z: -14, kind: 1, light: true },
  { x: -43, z: 11, kind: 0, light: false },
  { x: 23, z: 35, kind: 1, light: true },
  { x: -7, z: 52, kind: 0, light: false },
  { x: 57, z: 37, kind: 1, light: true },
  { x: -55, z: -38, kind: 0, light: false },
  { x: 9, z: -60, kind: 1, light: true },
  { x: 46, z: -55, kind: 0, light: false },
  { x: -36, z: 56, kind: 1, light: false },
];

const FLOATING_ISLANDS = [
  { x: -58, y: 25, z: -48, s: 1.0, phase: 0.4 },
  { x: 63, y: 32, z: -20, s: 1.15, phase: 2.1 },
  { x: 44, y: 29, z: 63, s: 0.9, phase: 4.2 },
];

/** Chemin de terre serpentant du sud vers le cercle de pierre. */
export function pathCenterX(z) {
  return Math.sin((z - 8) * 0.16) * 3.2;
}

export function pathWeight(x, z) {
  const dz = smoothstep(7.8, 11.5, z) * (1 - smoothstep(33.5, 37.5, z));
  if (dz <= 0) return 0;
  const dx = Math.abs(x - pathCenterX(z));
  return (1 - smoothstep(1.25, 4.4, dx)) * dz;
}

function rawTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const shore = shoreRadius(ang);

  // Collines douces au centre, plus marquées vers les bords.
  const n = fbm(x * 0.026 + 3.7, z * 0.026 - 2.1, 4);
  const n2 = fbm(x * 0.071 - 11.2, z * 0.071 + 5.6, 3);
  let h = (n - 0.48) * 4.8 + (n2 - 0.5) * 1.35;
  const open = smoothstep(10, 42, r);
  h *= 0.14 + 0.86 * open;

  // Bourrelet de collines près du rivage pour cadrer la vallée.
  h += smoothstep(60, 84, r) * (0.5 + 0.7 * valueNoise(x * 0.06 + 30, z * 0.06 - 12));

  // Le cercle de pierre central est plat.
  const dais = 1 - smoothstep(DAIS_RADIUS - 0.4, DAIS_RADIUS + 7.6, r);
  h = lerp(h, 0.34, dais);

  // Pente douce vers la mer.
  const drop = smoothstep(shore - 1.2, shore + 7.2, r);
  const underwater = -3.4 - Math.max(0, r - shore) * 0.045;
  h = lerp(h, underwater, drop);
  return h;
}

const ARCH_BASE = ARCH_SITES.map((site) => rawTerrainHeight(site.x, site.z));

/** Hauteur du terrain (hors dallage du cercle central). */
export function terrainHeight(x, z) {
  let h = rawTerrainHeight(x, z);
  for (let i = 0; i < ARCH_SITES.length; i += 1) {
    const site = ARCH_SITES[i];
    const d = Math.hypot(x - site.x, z - site.z);
    if (d < 7.4) {
      const w = 1 - smoothstep(3.4, 7.4, d);
      h = lerp(h, ARCH_BASE[i], w);
    }
  }
  return h;
}

/** Hauteur du sol marchable (dallage du cercle inclus). */
export function groundHeight(x, z) {
  const h = terrainHeight(x, z);
  const r = Math.hypot(x, z);
  if (r < DAIS_RADIUS) return Math.max(h, DAIS_TOP);
  return h;
}

/* ==========================================================================
   Shaders (ciel, eau)
   ========================================================================== */

function createSky(sunDir, glowTexture) {
  const geo = new THREE.SphereGeometry(480, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone() },
      uZenith: { value: new THREE.Color('#081b33') },
      uMid: { value: new THREE.Color('#1d4f62') },
      uHorizon: { value: new THREE.Color('#e9a36d') },
      uLow: { value: new THREE.Color('#d58f66') },
      uSunColor: { value: new THREE.Color('#ffe4ae') },
      uCloud: { value: new THREE.Color('#f6b98f') },
      uCloudDark: { value: new THREE.Color('#5f6f8e') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uLow;
      uniform vec3 uSunColor;
      uniform vec3 uCloud;
      uniform vec3 uCloudDark;
      varying vec3 vDir;

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;

        // Dégradé du zénith vers l'horizon doré.
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.15, h));
        col = mix(col, uZenith, smoothstep(0.08, 0.62, h));

        // Disque solaire et large halo chaud.
        float sd = max(dot(dir, uSunDir), 0.0);
        col += uSunColor * (pow(sd, 1100.0) * 14.0 + pow(sd, 90.0) * 0.95 + pow(sd, 10.0) * 0.28);

        // Bande chaleureuse à l'horizon, côté soleil.
        float az = max(dot(normalize(dir.xz + vec2(1e-5)), normalize(uSunDir.xz)), 0.0);
        float low = exp(-max(h, 0.0) * 8.5);
        col += vec3(1.0, 0.46, 0.22) * pow(az, 3.0) * low * 0.26;

        // Nuages fins et étirés, sans bruit coûteux.
        float band = sin(dir.x * 7.5 + sin(dir.z * 4.2 + uTime * 0.008) * 1.6 + dir.y * 16.0);
        band = band * 0.5 + 0.5;
        float veil = smoothstep(0.58, 0.94, band) * smoothstep(0.015, 0.12, h) * (1.0 - smoothstep(0.2, 0.48, h));
        vec3 cloudCol = mix(uCloudDark, uCloud, smoothstep(0.0, 0.2, h));
        cloudCol += uSunColor * pow(sd, 4.0) * 0.35;
        col = mix(col, cloudCol, veil * 0.5);

        // Étoiles discrètes dans la partie haute du ciel.
        vec2 sp = floor(dir.xz / (abs(dir.y) + 0.35) * 96.0);
        float star = fract(sin(dot(sp, vec2(12.9898, 78.233))) * 43758.5453);
        col += vec3(0.85, 0.92, 1.0) * step(0.9972, star) * smoothstep(0.28, 0.65, h) * 0.85;

        // Sous l'horizon : brume marine.
        if (h < 0.0) col = mix(uHorizon, uLow, smoothstep(0.0, -0.25, h));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;
  return mesh;
}

function createWater() {
  const geo = new THREE.PlaneGeometry(1100, 1100, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#0a3142') },
      uShallow: { value: new THREE.Color('#1e7b82') },
      uGlint: { value: new THREE.Color('#ffd690') },
      uSunDir: { value: new THREE.Vector3(-0.44, 0.34, -0.76).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uGlint;
      uniform vec3 uSunDir;
      varying vec3 vWorld;

      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;

        float w1 = sin(p.x * 0.11 + sin(p.y * 0.085 + t * 0.22) * 1.7 + t * 0.24) * 0.5 + 0.5;
        float w2 = sin(p.y * 0.19 - p.x * 0.06 - t * 0.32 + sin(p.x * 0.16 + t * 0.11) * 1.2) * 0.5 + 0.5;
        float w3 = sin(p.x * 0.47 + p.y * 0.33 + t * 0.55) * 0.5 + 0.5;
        float n = w1 * 0.48 + w2 * 0.34 + w3 * 0.18;

        float r = length(p);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.25, 0.86, n));
        // Eau plus claire autour de l'île.
        col = mix(col, uShallow * 1.18, (1.0 - smoothstep(86.0, 155.0, r)) * 0.42);

        // Reflets dorés du couchant.
        float glint = pow(max(0.0, sin(p.x * 0.62 + n * 6.0 + t * 0.75) * sin(p.y * 0.57 - n * 5.0 - t * 0.62)), 18.0);
        col += uGlint * glint * 1.35;

        // Traînée solaire plus large côté soleil.
        vec2 toSun = normalize(uSunDir.xz);
        float lane = exp(-pow(dot(p, vec2(-toSun.y, toSun.x)) * 0.023, 2.0));
        col += vec3(1.0, 0.72, 0.42) * lane * smoothstep(0.35, 0.85, w2) * 0.13;

        // Écume mouvante le long du rivage irrégulier.
        float ang = atan(p.y, p.x);
        float shore = 88.6 + sin(ang * 3.0 + 0.8) * 2.1 + sin(ang * 5.0 - 0.4) * 1.15
          + sin(ang * 9.0 + 1.7) * 0.55 + sin(ang * 2.0 - 1.1) * 1.3;
        float wave = sin(ang * 17.0 + t * 0.55) * 0.5 + 0.5;
        shore += 0.7 + wave * 0.9;
        float foam = (1.0 - smoothstep(0.0, 2.1 + wave * 1.3, abs(r - shore)));
        foam *= smoothstep(84.0, 89.0, r);
        col = mix(col, vec3(0.82, 0.94, 0.9), foam * 0.62);

        gl_FragColor = vec4(col, 0.97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -1.35;
  mesh.renderOrder = -2;
  return mesh;
}

/* ==========================================================================
   Terrain
   ========================================================================== */

function createTerrain(quality) {
  const size = 224;
  const segments = quality === 'high' ? 108 : quality === 'low' ? 88 : 64;
  let geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  }
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);

  const palette = {
    grassDark: new THREE.Color('#1e5242'),
    grassMid: new THREE.Color('#337450'),
    grassLight: new THREE.Color('#5d9656'),
    moss: new THREE.Color('#83994a'),
    ochre: new THREE.Color('#a58d4e'),
    sand: new THREE.Color('#bfa974'),
    rock: new THREE.Color('#566c63'),
    deep: new THREE.Color('#233f45'),
  };
  const c = new THREE.Color();
  const tmp = new THREE.Color();
  const tmp2 = new THREE.Color();

  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const shore = shoreRadius(ang);

    const large = fbm(x * 0.04 + 11.3, z * 0.04 - 4.7, 3);
    const small = valueNoise(x * 0.17 + 4.1, z * 0.17 + 8.3);
    const warm = smoothstep(0.5, 0.76, fbm(x * 0.052 - 21.4, z * 0.052 + 13.8, 3));
    const heightMix = smoothstep(-0.4, 3.2, y);

    c.copy(palette.grassDark).lerp(palette.grassMid, clamp01(large * 1.25 - 0.1));
    c.lerp(palette.grassLight, clamp01((small - 0.25) * 0.75 + heightMix * 0.28));
    c.lerp(palette.moss, warm * 0.34);
    c.lerp(palette.ochre, warm * smoothstep(1.3, 3.2, y) * 0.34);

    // Sentier de terre clair.
    const pw = pathWeight(x, z);
    if (pw > 0.01) {
      tmp.copy(palette.ochre).lerp(palette.sand, 0.45 + small * 0.3);
      c.lerp(tmp, pw * (0.62 + small * 0.22));
    }

    // Plages et fonds marins.
    const beach = smoothstep(shore - 5.2, shore - 0.6, r);
    if (beach > 0) {
      tmp.copy(palette.sand).lerp(palette.ochre, clamp01(small * 0.7));
      c.lerp(tmp, beach * 0.82);
    }
    const deep = smoothstep(shore + 0.8, shore + 8.0, r);
    if (deep > 0) {
      tmp2.copy(palette.rock).lerp(palette.deep, smoothstep(shore + 2, shore + 10, r));
      c.lerp(tmp2, deep);
    }

    // Variation facettée propre à chaque triangle.
    const facet = 0.9 + 0.18 * valueNoise(x * 3.7 + 2.2, z * 3.7 - 9.4);
    colors[i * 3] = c.r * facet;
    colors[i * 3 + 1] = c.g * facet;
    colors[i * 3 + 2] = c.b * facet;
    colors[(i + 1) * 3] = colors[i * 3];
    colors[(i + 1) * 3 + 1] = colors[i * 3 + 1];
    colors[(i + 1) * 3 + 2] = colors[i * 3 + 2];
    colors[(i + 2) * 3] = colors[i * 3];
    colors[(i + 2) * 3 + 1] = colors[i * 3 + 1];
    colors[(i + 2) * 3 + 2] = colors[i * 3 + 2];
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/* ==========================================================================
   Cercle de pierre central
   ========================================================================== */

function createDais() {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#737b6c', roughness: 0.92, metalness: 0.02, flatShading: true });
  const stoneDark = new THREE.MeshStandardMaterial({ color: '#4a5a55', roughness: 0.9, metalness: 0.02, flatShading: true });
  const stoneLight = new THREE.MeshStandardMaterial({ color: '#8d917f', roughness: 0.88, metalness: 0.02, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: '#7dfbe2', transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
  const glowSoft = new THREE.MeshBasicMaterial({ color: '#ffdf8f', transparent: true, opacity: 0.63, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(DAIS_RADIUS, DAIS_RADIUS + 0.55, 0.5, 48, 1), stone);
  base.position.y = DAIS_TOP - 0.25;
  base.receiveShadow = true;
  base.castShadow = false;
  group.add(base);

  const inner = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.75, 0.045, 40, 1), stoneDark);
  inner.position.y = DAIS_TOP + 0.016;
  inner.receiveShadow = true;
  group.add(inner);

  const center = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.34, 0.075, 28, 1), stoneLight);
  center.position.y = DAIS_TOP + 0.03;
  center.receiveShadow = true;
  group.add(center);

  // Anneaux lumineux incrustés.
  const ringA = new THREE.Mesh(new THREE.RingGeometry(5.18, 5.4, 72), glow);
  ringA.rotation.x = -Math.PI / 2;
  ringA.position.y = DAIS_TOP + 0.012;
  group.add(ringA);
  const ringB = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.74, 56), glowSoft);
  ringB.rotation.x = -Math.PI / 2;
  ringB.position.y = DAIS_TOP + 0.062;
  group.add(ringB);
  const ringC = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.34, 80), glow);
  ringC.rotation.x = -Math.PI / 2;
  ringC.position.y = DAIS_TOP + 0.012;
  ringC.material = new THREE.MeshBasicMaterial({ color: '#7dfbe2', transparent: true, opacity: 0.46, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
  group.add(ringC);

  // Rayons de pierre autour du centre.
  const spokeGeo = new THREE.BoxGeometry(0.24, 0.035, 3.2);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const spoke = new THREE.Mesh(spokeGeo, stoneLight);
    spoke.position.set(Math.sin(a) * 3.35, DAIS_TOP + 0.035, Math.cos(a) * 3.35);
    spoke.rotation.y = a;
    spoke.receiveShadow = true;
    group.add(spoke);
  }

  // Petites stèles basses en périphérie (purement décoratives).
  const steleGeo = new THREE.BoxGeometry(0.62, 1, 0.5);
  const capGeo = new THREE.OctahedronGeometry(0.2, 0);
  const capMat = new THREE.MeshBasicMaterial({ color: '#a7fff0', toneMapped: false });
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    const h = 0.78 + ((i * 37) % 5) * 0.08;
    const stele = new THREE.Mesh(steleGeo, stone);
    stele.position.set(Math.sin(a) * 7.35, DAIS_TOP + h / 2, Math.cos(a) * 7.35);
    stele.scale.y = h;
    stele.rotation.y = a;
    stele.rotation.z = ((i % 3) - 1) * 0.045;
    stele.castShadow = true;
    stele.receiveShadow = true;
    group.add(stele);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(stele.position.x, DAIS_TOP + h + 0.12, stele.position.z);
    cap.scale.y = 1.6;
    group.add(cap);
  }

  return group;
}

/* ==========================================================================
   Monolithes de la limite
   ========================================================================== */

function createMonoliths(rng) {
  const group = new THREE.Group();
  const count = 22;
  const stoneGeo = new THREE.BoxGeometry(1.15, 1, 1.05, 1, 2, 1);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0.03, flatShading: true });
  const stoneMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, count);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  stoneMesh.frustumCulled = false;

  const shardGeo = new THREE.OctahedronGeometry(1, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: '#7dfbe2', emissive: '#35d9cf', emissiveIntensity: 1.9, roughness: 0.16, metalness: 0.15, flatShading: true,
  });
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, count);
  shardMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const tones = ['#66766f', '#5a6c68', '#748078', '#52645f', '#7c7c6c'];

  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + 0.13;
    const r = 85.2 + Math.sin(i * 2.3) * 1.1 + rng() * 0.7;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const baseY = Math.max(terrainHeight(x, z), -0.9);
    const h = 4.6 + rng() * 2.4 + (i % 4 === 0 ? 1.3 : 0);
    dummy.position.set(x, baseY + h / 2 - 0.15, z);
    dummy.rotation.set((rng() - 0.5) * 0.1, a + (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.12);
    dummy.scale.set(1 + rng() * 0.35, h, 1 + rng() * 0.3);
    dummy.updateMatrix();
    stoneMesh.setMatrixAt(i, dummy.matrix);
    col.set(tones[i % tones.length]).offsetHSL(0, 0, (rng() - 0.5) * 0.06);
    stoneMesh.setColorAt(i, col);

    dummy.position.set(x, baseY + h + 0.42, z);
    dummy.rotation.set((rng() - 0.5) * 0.28, rng() * TAU, (rng() - 0.5) * 0.28);
    const sh = 0.78 + rng() * 0.38;
    dummy.scale.set(0.46 * sh, 0.95 * sh, 0.46 * sh);
    dummy.updateMatrix();
    shardMesh.setMatrixAt(i, dummy.matrix);

    // Une pierre secondaire penchée près de chaque monolithe.
    const ox = x + Math.cos(a + 1.2) * (1.8 + rng());
    const oz = z + Math.sin(a + 1.2) * (1.8 + rng());
    const by = Math.max(terrainHeight(ox, oz), -1.2);
    dummy.position.set(ox, by + 0.45, oz);
    dummy.rotation.set((rng() - 0.5) * 0.5, rng() * TAU, (rng() - 0.5) * 0.5);
    dummy.scale.set(0.65, 0.85, 0.6);
    // Réutilise le mesh de pierre pour la stèle secondaire ? Non : place un petit cube séparé.
    const little = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
    little.material = stoneMat;
    little.position.copy(dummy.position);
    little.rotation.copy(dummy.rotation);
    little.scale.copy(dummy.scale);
    col.set(tones[(i + 2) % tones.length]);
    little.material = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, flatShading: true });
    little.castShadow = true;
    little.receiveShadow = true;
    group.add(little);
  }
  stoneMesh.instanceMatrix.needsUpdate = true;
  if (stoneMesh.instanceColor) stoneMesh.instanceColor.needsUpdate = true;
  shardMesh.instanceMatrix.needsUpdate = true;
  group.add(stoneMesh, shardMesh);
  return { group, shardMat };
}

/* ==========================================================================
   Végétation : arbres, buissons, rochers, herbes, fleurs
   ========================================================================== */

function nearAny(x, z, sites, radius) {
  for (let i = 0; i < sites.length; i += 1) {
    const dx = x - sites[i].x;
    const dz = z - sites[i].z;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

function createVegetation(rng, quality) {
  const group = new THREE.Group();
  const low = quality !== 'high';
  const lite = quality === 'lite';
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const blockers = [
    ...ARCH_SITES.map((s) => ({ x: s.x, z: s.z })),
    ...CRYSTAL_SITES.map((s) => ({ x: s.x, z: s.z })),
    { x: 0, z: 0 },
    { x: 0, z: 30 },
  ];

  /* ---------- Arbres résineux ---------- */
  const pineTarget = lite ? 100 : low ? 150 : 200;
  const pines = [];
  let guard = 0;
  while (pines.length < pineTarget && guard < 6000) {
    guard += 1;
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 80.2;
    if (r < 16.5) continue;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathWeight(x, z) > 0.012) continue;
    if (nearAny(x, z, blockers, 7.4)) continue;
    if (fbm(x * 0.045 + 40, z * 0.045 - 17, 2) < 0.4 && rng() < 0.72) continue;
    let tooClose = false;
    for (let i = 0; i < pines.length; i += 1) {
      const dx = x - pines[i].x;
      const dz = z - pines[i].z;
      if (dx * dx + dz * dz < 10.5) { tooClose = true; break; }
    }
    if (tooClose) continue;
    pines.push({ x, z, y: terrainHeight(x, z), s: 0.78 + rng() * 0.55, rot: rng() * TAU, tone: rng() });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.3, 1, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);
  pineTrunks.castShadow = true;
  pineTrunks.receiveShadow = true;
  pineTrunks.frustumCulled = false;

  const coneGeo = new THREE.ConeGeometry(1, 1, 7);
  const pineMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true });
  const pineLayers = [0, 1, 2].map(() => {
    const m = new THREE.InstancedMesh(coneGeo, pineMat, pines.length);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  });
  const pinePalette = [
    ['#17483a', '#1d5643', '#286a4f'],
    ['#1d5a40', '#276c4a', '#327c52'],
    ['#2f6542', '#3b7a4a', '#4b8c50'],
    ['#3c6e3d', '#4c8043', '#5f9349'],
    ['#6f6d2e', '#8a7e32', '#a58e3c'],
  ];
  const trunkTone = new THREE.Color('#4b3629');

  pines.forEach((tree, i) => {
    const s = tree.s;
    const trunkH = 1.7 + tree.tone * 0.7;
    dummy.position.set(tree.x, tree.y + trunkH * 0.5 - 0.15, tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.set(s, trunkH + 0.3, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    col.copy(trunkTone).offsetHSL(0, 0, (tree.tone - 0.5) * 0.08);
    pineTrunks.setColorAt(i, col);

    const heightMul = 0.86 + s * 0.22;
    const layers = [
      { y: trunkH + 0.72 * heightMul, w: 2.35 * s, h: 2.75 * heightMul },
      { y: trunkH + 1.95 * heightMul, w: 1.82 * s, h: 2.3 * heightMul },
      { y: trunkH + 3.05 * heightMul, w: 1.24 * s, h: 1.95 * heightMul },
    ];
    const pal = pinePalette[Math.min(pinePalette.length - 1, Math.floor(tree.tone * (tree.tone > 0.9 ? 5 : 4)))];
    layers.forEach((layer, li) => {
      dummy.position.set(tree.x, tree.y + layer.y, tree.z);
      dummy.rotation.set(0, tree.rot + li * 0.52, 0);
      dummy.scale.set(layer.w, layer.h, layer.w);
      dummy.updateMatrix();
      pineLayers[li].setMatrixAt(i, dummy.matrix);
      col.set(pal[li]).offsetHSL((tree.tone - 0.5) * 0.025, 0, (tree.tone - 0.5) * 0.06 + (rng() - 0.5) * 0.035);
      pineLayers[li].setColorAt(i, col);
    });
  });
  pineTrunks.instanceMatrix.needsUpdate = true;
  if (pineTrunks.instanceColor) pineTrunks.instanceColor.needsUpdate = true;
  pineLayers.forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  group.add(pineTrunks, ...pineLayers);

  /* ---------- Arbres à feuilles rondes ---------- */
  const roundTarget = lite ? 26 : low ? 44 : 62;
  const rounds = [];
  guard = 0;
  while (rounds.length < roundTarget && guard < 4000) {
    guard += 1;
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 78.5;
    if (r < 17) continue;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathWeight(x, z) > 0.012) continue;
    if (nearAny(x, z, blockers, 7.4)) continue;
    let tooClose = false;
    for (let i = 0; i < pines.length; i += 1) {
      const dx = x - pines[i].x;
      const dz = z - pines[i].z;
      if (dx * dx + dz * dz < 9) { tooClose = true; break; }
    }
    if (!tooClose) {
      for (let i = 0; i < rounds.length; i += 1) {
        const dx = x - rounds[i].x;
        const dz = z - rounds[i].z;
        if (dx * dx + dz * dz < 12) { tooClose = true; break; }
      }
    }
    if (tooClose) continue;
    rounds.push({ x, z, y: terrainHeight(x, z), s: 0.85 + rng() * 0.5, rot: rng() * TAU, tone: rng() });
  }

  const roundTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, rounds.length);
  roundTrunks.castShadow = true;
  roundTrunks.receiveShadow = true;
  roundTrunks.frustumCulled = false;
  const roundGeo = new THREE.IcosahedronGeometry(1, 1);
  const roundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const roundCanopies = new THREE.InstancedMesh(roundGeo, roundMat, rounds.length);
  roundCanopies.castShadow = true;
  roundCanopies.receiveShadow = true;
  roundCanopies.frustumCulled = false;
  const roundPalette = ['#2c6f4c', '#3a8152', '#4f8f4d', '#6f9440', '#b17b38', '#c98d3f'];

  rounds.forEach((tree, i) => {
    const s = tree.s;
    const trunkH = 2.0 + tree.tone * 0.8;
    dummy.position.set(tree.x, tree.y + trunkH * 0.5 - 0.15, tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.set(s * 1.02, trunkH + 0.3, s * 1.02);
    dummy.updateMatrix();
    roundTrunks.setMatrixAt(i, dummy.matrix);
    col.set('#513a2c').offsetHSL(0, 0, (tree.tone - 0.5) * 0.07);
    roundTrunks.setColorAt(i, col);

    dummy.position.set(tree.x, tree.y + trunkH + 1.5 * s, tree.z);
    dummy.rotation.set(tree.tone * 2.1, tree.rot, tree.tone * 1.3);
    dummy.scale.set(2.3 * s, 1.95 * s, 2.15 * s);
    dummy.updateMatrix();
    roundCanopies.setMatrixAt(i, dummy.matrix);
    col.set(roundPalette[Math.floor(tree.tone * roundPalette.length) % roundPalette.length]).offsetHSL(0, 0, (rng() - 0.5) * 0.06);
    roundCanopies.setColorAt(i, col);
  });
  roundTrunks.instanceMatrix.needsUpdate = true;
  if (roundTrunks.instanceColor) roundTrunks.instanceColor.needsUpdate = true;
  roundCanopies.instanceMatrix.needsUpdate = true;
  if (roundCanopies.instanceColor) roundCanopies.instanceColor.needsUpdate = true;
  group.add(roundTrunks, roundCanopies);

  /* ---------- Buissons ---------- */
  const bushTarget = lite ? 40 : low ? 70 : 105;
  const bushes = [];
  guard = 0;
  while (bushes.length < bushTarget && guard < 2000) {
    guard += 1;
    const a = rng() * TAU;
    const r = 13 + Math.sqrt(rng()) * 68;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathWeight(x, z) > 0.06) continue;
    if (nearAny(x, z, blockers, 5.2)) continue;
    bushes.push({ x, z, y: terrainHeight(x, z), s: 0.55 + rng() * 0.65, rot: rng() * TAU, tone: rng() });
  }
  const bushGeo = new THREE.DodecahedronGeometry(1, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
  const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushes.length);
  bushMesh.castShadow = true;
  bushMesh.receiveShadow = true;
  bushMesh.frustumCulled = false;
  const bushPalette = ['#2a6547', '#34734c', '#447f4c', '#5a8746', '#6e7a3f'];
  bushes.forEach((b, i) => {
    dummy.position.set(b.x, b.y + 0.42 * b.s, b.z);
    dummy.rotation.set(b.tone * 0.5, b.rot, b.tone * 0.3);
    dummy.scale.set(1.25 * b.s, 0.75 * b.s, 1.15 * b.s);
    dummy.updateMatrix();
    bushMesh.setMatrixAt(i, dummy.matrix);
    col.set(bushPalette[Math.floor(b.tone * bushPalette.length) % bushPalette.length]).offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    bushMesh.setColorAt(i, col);
  });
  bushMesh.instanceMatrix.needsUpdate = true;
  if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
  group.add(bushMesh);

  /* ---------- Rochers ---------- */
  const rockTarget = lite ? 36 : low ? 58 : 88;
  const rocks = [];
  guard = 0;
  while (rocks.length < rockTarget && guard < 2000) {
    guard += 1;
    const a = rng() * TAU;
    const r = 9.5 + Math.sqrt(rng()) * 70.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathWeight(x, z) > 0.05) continue;
    if (r < 11.5) continue;
    if (nearAny(x, z, blockers.filter((b) => b.x !== 0 || b.z !== 0), 4.6)) continue;
    const sx = 0.55 + rng() * 1.55;
    const sy = 0.42 + rng() * 0.85;
    const sz = 0.55 + rng() * 1.45;
    rocks.push({ x, z, y: terrainHeight(x, z) + sy * 0.28, sx, sy, sz, rot: rng() * TAU, tilt: rng() * 0.7, tone: rng() });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, metalness: 0.02, flatShading: true });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  rockMesh.frustumCulled = false;
  const rockPalette = ['#6a7871', '#7b857c', '#5b6a63', '#8d8a7b', '#4f605d'];
  rocks.forEach((rk, i) => {
    dummy.position.set(rk.x, rk.y, rk.z);
    dummy.rotation.set(rk.tilt, rk.rot, rk.tilt * 0.6);
    dummy.scale.set(rk.sx, rk.sy, rk.sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
    col.set(rockPalette[Math.floor(rk.tone * rockPalette.length) % rockPalette.length]).offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    rockMesh.setColorAt(i, col);
  });
  rockMesh.instanceMatrix.needsUpdate = true;
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  group.add(rockMesh);

  /* ---------- Touffes d'herbe ---------- */
  const bladePositions = [];
  const bladeColors = [];
  const bladeCount = 5;
  const dark = [0.2, 0.4, 0.24];
  const lightC = [0.86, 1.0, 0.58];
  for (let b = 0; b < bladeCount; b += 1) {
    const a = (b / bladeCount) * TAU + (b % 2) * 0.55;
    const rad = 0.08 + (b % 3) * 0.075;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const lean = 0.24 + ((b * 7) % 5) * 0.045;
    const tx = bx + Math.cos(a) * lean;
    const tz = bz + Math.sin(a) * lean;
    const width = 0.085;
    const px = -Math.sin(a) * width;
    const pz = Math.cos(a) * width;
    const h = 0.62 + ((b * 3) % 4) * 0.08;
    bladePositions.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz);
    bladeColors.push(...dark, ...dark, ...lightC);
  }
  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladePositions, 3));
  tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors, 3));
  tuftGeo.computeVertexNormals();
  const tuftMat = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide });
  const grassTarget = lite ? 900 : low ? 1650 : 2700;
  const grassList = [];
  guard = 0;
  while (grassList.length < grassTarget && guard < 9000) {
    guard += 1;
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 81.5;
    if (r < DAIS_RADIUS + 0.6) continue;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathWeight(x, z) > 0.3) continue;
    if (nearAny(x, z, blockers.slice(0, ARCH_SITES.length + CRYSTAL_SITES.length), 4.4)) continue;
    grassList.push({ x, z, y: terrainHeight(x, z) + 0.01, s: 1.05 + rng() * 1.05, rot: rng() * TAU, tone: rng() });
  }
  const grassMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, grassList.length);
  grassMesh.receiveShadow = false;
  grassMesh.frustumCulled = false;
  const grassPalette = ['#5b9a50', '#6aa756', '#478a4c', '#7fae57', '#8f9f4e', '#3a7a4e', '#7d9a52'];
  grassList.forEach((g, i) => {
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.rot, 0);
    dummy.scale.set(g.s, g.s, g.s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    col.set(grassPalette[Math.floor(g.tone * grassPalette.length) % grassPalette.length]).offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.06);
    grassMesh.setColorAt(i, col);
  });
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  /* ---------- Fleurs lumineuses ---------- */
  const flowerCount = lite ? 48 : low ? 90 : 150;
  const flowerGeo = new THREE.IcosahedronGeometry(0.085, 0);
  const flowerMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowers.frustumCulled = false;
  const flowerPalette = ['#ffe28a', '#fff3d6', '#ffa6be', '#96fff0', '#ffd36e', '#dfc5ff'];
  for (let i = 0; i < flowerCount; i += 1) {
    const a = rng() * TAU;
    const r = DAIS_RADIUS + 1.5 + Math.sqrt(rng()) * 70;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    dummy.position.set(x, terrainHeight(x, z) + 0.5 + rng() * 0.45, z);
    const fs = 0.9 + rng() * 1.3;
    dummy.scale.setScalar(fs);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    col.set(flowerPalette[Math.floor(rng() * flowerPalette.length)]);
    flowers.setColorAt(i, col);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  group.add(flowers);

  return group;
}

/* ==========================================================================
   Cristaux magiques
   ========================================================================== */

function createCrystals(rng) {
  const group = new THREE.Group();
  const shardGeo = new THREE.OctahedronGeometry(1, 0);
  const mats = [
    new THREE.MeshStandardMaterial({ color: '#58eee2', emissive: '#18c7c0', emissiveIntensity: 1.7, roughness: 0.18, metalness: 0.12, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#b389ff', emissive: '#7f4dff', emissiveIntensity: 1.7, roughness: 0.18, metalness: 0.12, flatShading: true }),
  ];
  const lists = [[], []];
  const dummy = new THREE.Object3D();
  const lights = [];
  const lightColors = ['#4fe9df', '#a783ff'];

  CRYSTAL_SITES.forEach((site, si) => {
    const base = terrainHeight(site.x, site.z);
    const shardTotal = 6 + Math.floor(rng() * 3);
    for (let k = 0; k < shardTotal; k += 1) {
      const main = k === 0;
      const a = rng() * TAU;
      const dist = main ? 0 : 0.7 + rng() * 1.7;
      const x = site.x + Math.cos(a) * dist;
      const z = site.z + Math.sin(a) * dist;
      const h = main ? 2.2 + rng() * 1.2 : 1.0 + rng() * 1.25;
      const w = main ? 0.62 + rng() * 0.2 : 0.34 + rng() * 0.28;
      const tiltX = main ? (rng() - 0.5) * 0.26 : (rng() - 0.5) * 0.85;
      const tiltZ = main ? (rng() - 0.5) * 0.26 : (rng() - 0.5) * 0.85;
      dummy.position.set(x, terrainHeight(x, z) + h * 0.92, z);
      dummy.rotation.set(tiltX, rng() * TAU, tiltZ);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      lists[site.kind].push(dummy.matrix.clone());
    }
    // Éclats de roche à la base.
    const baseRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.5, 0),
      new THREE.MeshStandardMaterial({ color: '#5d6b66', roughness: 0.95, flatShading: true }),
    );
    baseRock.position.set(site.x, base + 0.05, site.z);
    baseRock.scale.set(1.35 + rng() * 0.5, 0.42, 1.2 + rng() * 0.45);
    baseRock.rotation.y = rng() * TAU;
    baseRock.castShadow = true;
    baseRock.receiveShadow = true;
    group.add(baseRock);

    if (site.light) {
      const light = new THREE.PointLight(lightColors[site.kind], 38, 24, 2);
      light.position.set(site.x, base + 2.7, site.z);
      light.userData.baseIntensity = 38;
      light.userData.phase = si * 1.37;
      group.add(light);
      lights.push(light);
    }
  });

  const meshes = lists.map((list, idx) => {
    const mesh = new THREE.InstancedMesh(shardGeo, mats[idx], list.length);
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });

  return { group, mats, meshes, lights };
}

/* ==========================================================================
   Ruines : arches de pierre
   ========================================================================== */

function createRuins() {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#8b8b7a', roughness: 0.93, metalness: 0.02, flatShading: true });
  const stoneDark = new THREE.MeshStandardMaterial({ color: '#65736c', roughness: 0.94, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: '#7dfbe2', toneMapped: false });

  const pillarGeo = new THREE.BoxGeometry(1.32, 1, 1.32);
  const lintelGeo = new THREE.BoxGeometry(6.0, 0.95, 1.6);
  const glowGeo = new THREE.BoxGeometry(0.14, 3.0, 0.06);
  const slabGeo = new THREE.BoxGeometry(6.8, 0.34, 3.0);
  const blockGeo = new THREE.BoxGeometry(1.25, 0.75, 1.15);

  ARCH_SITES.forEach((site, idx) => {
    const arch = new THREE.Group();
    const baseY = ARCH_BASE[idx];
    arch.position.set(site.x, baseY, site.z);
    arch.rotation.y = site.rot;

    const slab = new THREE.Mesh(slabGeo, stoneDark);
    slab.position.set(0, 0.05, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    arch.add(slab);

    const leftH = site.broken ? 3.6 : 5.0;
    const rightH = 5.0;
    const left = new THREE.Mesh(pillarGeo, stone);
    left.position.set(-2.05, 0.2 + leftH / 2, 0);
    left.scale.y = leftH;
    left.castShadow = true;
    left.receiveShadow = true;
    arch.add(left);

    const right = new THREE.Mesh(pillarGeo, stone);
    right.position.set(2.05, 0.2 + rightH / 2, 0);
    right.scale.y = rightH;
    right.rotation.z = site.broken ? 0.025 : 0;
    right.castShadow = true;
    right.receiveShadow = true;
    arch.add(right);

    // Gravures lumineuses sur les piliers (face avant et arrière).
    for (const side of [1, -1]) {
      const runeL = new THREE.Mesh(glowGeo, glow);
      runeL.position.set(-2.05, 0.2 + Math.min(leftH, 3.9) / 2 + 0.15, 0.67 * side);
      runeL.scale.y = Math.min(1, (leftH - 0.9) / 3.0);
      arch.add(runeL);
      const runeR = new THREE.Mesh(glowGeo, glow);
      runeR.position.set(2.05, 2.55, 0.67 * side);
      arch.add(runeR);
    }

    if (!site.broken) {
      const lintel = new THREE.Mesh(lintelGeo, stone);
      lintel.position.set(0, 0.2 + 5.0 + 0.44, 0);
      lintel.castShadow = true;
      lintel.receiveShadow = true;
      arch.add(lintel);
      const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.22, 1.74), stoneDark);
      keystone.position.set(0, 0.2 + 5.45, 0);
      keystone.castShadow = true;
      arch.add(keystone);
      const runeTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.06), glow);
      runeTop.position.set(0, 0.2 + 5.45, 0.88);
      arch.add(runeTop);
    } else {
      // Bloc tombé au sol.
      const fallen = new THREE.Mesh(blockGeo, stone);
      fallen.position.set(-1.2, 0.47, 1.85);
      fallen.rotation.set(0.08, 0.55, 0.14);
      fallen.castShadow = true;
      fallen.receiveShadow = true;
      arch.add(fallen);
      const fallen2 = new THREE.Mesh(blockGeo, stoneDark);
      fallen2.position.set(2.9, 0.4, -0.9);
      fallen2.rotation.set(0.2, -0.4, -0.12);
      fallen2.castShadow = true;
      arch.add(fallen2);
    }

    group.add(arch);
  });
  return group;
}

/* ==========================================================================
   Îlots flottants, oiseaux, lucioles
   ========================================================================== */

function createFloatingIslands(rng) {
  const group = new THREE.Group();
  const items = [];
  const slabMat = new THREE.MeshStandardMaterial({ color: '#3f8056', roughness: 0.95, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6a665c', roughness: 0.94, flatShading: true });
  const crystalMat = new THREE.MeshStandardMaterial({ color: '#8af5e8', emissive: '#2fd1c8', emissiveIntensity: 1.9, roughness: 0.2, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a362a', roughness: 1, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2e6f4e', roughness: 0.92, flatShading: true });
  const glowTex = makeGlowTexture(64);
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: '#7ff5e8', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });

  FLOATING_ISLANDS.forEach((spec) => {
    const s = spec.s;
    const island = new THREE.Group();
    island.position.set(spec.x, spec.y, spec.z);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(5.8 * s, 5.0 * s, 1.15 * s, 8), slabMat);
    top.position.y = 0.25 * s;
    top.castShadow = true;
    island.add(top);

    const bottom = new THREE.Mesh(new THREE.ConeGeometry(5.1 * s, 8.6 * s, 8), rockMat);
    bottom.rotation.x = Math.PI;
    bottom.position.y = -4.45 * s;
    bottom.rotation.y = Math.PI / 8;
    bottom.castShadow = true;
    island.add(bottom);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(2.1 * s, 4.8 * s, 6), rockMat);
    spike.rotation.x = Math.PI;
    spike.position.set(0.7 * s, -8.7 * s, 0.1 * s);
    island.add(spike);

    // Un petit arbre et des cristaux sur chaque îlot.
    const tx = -1.2 * s;
    const tz = -0.6 * s;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.25 * s, 2.3 * s, 6), trunkMat);
    trunk.position.set(tx, 1.9 * s, tz);
    island.add(trunk);
    for (let k = 0; k < 2; k += 1) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((1.55 - k * 0.4) * s, 2.1 * s, 7), leafMat);
      cone.position.set(tx, (3.3 + k * 1.25) * s, tz);
      cone.rotation.y = k * 0.5;
      island.add(cone);
    }
    for (let k = 0; k < 3; k += 1) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crystalMat);
      const a = k * 2.1 + 0.4;
      shard.position.set(Math.cos(a) * 2.2 * s + 0.8 * s, (1.4 + rng() * 0.8) * s, Math.sin(a) * 1.7 * s);
      shard.rotation.set((rng() - 0.5) * 0.5, rng() * TAU, (rng() - 0.5) * 0.45);
      const hh = 0.95 + rng() * 0.7;
      shard.scale.set(0.42 * s, hh * s, 0.42 * s);
      island.add(shard);
    }

    const halo = new THREE.Sprite(glowMat);
    halo.scale.set(18 * s, 15 * s, 1);
    halo.position.set(0, 0.5 * s, 0);
    island.add(halo);

    group.add(island);
    items.push({ island, baseY: spec.y, phase: spec.phase, speed: 0.3 + rng() * 0.16, rot: (rng() - 0.5) * 0.05 });
  });
  return { group, items };
}

function createBirds() {
  const group = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    0, 0, 0.55, -1.15, 0.1, -0.3, -0.08, 0, -0.35,
    0, 0, 0.55, 0.08, 0, -0.35, 1.15, 0.1, -0.3,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: '#13272d', side: THREE.DoubleSide, transparent: true, opacity: 0.86, fog: true });
  const birds = [];
  const rng = mulberry32(4411);
  for (let i = 0; i < 11; i += 1) {
    const mesh = new THREE.Mesh(geo, mat);
    const s = 0.85 + rng() * 0.7;
    mesh.scale.setScalar(s);
    const bird = {
      mesh, radius: 26 + rng() * 34, height: 23 + rng() * 11, phase: rng() * TAU,
      speed: 0.075 + rng() * 0.06, s, flap: rng() * TAU, dir: rng() > 0.3 ? 1 : -1,
    };
    birds.push(bird);
    group.add(mesh);
  }
  return { group, birds };
}

function createMotes(rng, glowTexture) {
  const group = new THREE.Group();
  const count = 300;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  const palette = ['#ffe49a', '#ffe49a', '#a4fff0', '#ffd27a', '#cbffe9'];
  for (let i = 0; i < count; i += 1) {
    const a = rng() * TAU;
    const r = 6 + Math.sqrt(rng()) * 82;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    pos[i * 3] = x;
    pos[i * 3 + 1] = terrainHeight(x, z) + 0.8 + rng() * 5.5;
    pos[i * 3 + 2] = z;
    c.set(palette[Math.floor(rng() * palette.length)]);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.52, map: glowTexture, transparent: true, opacity: 0.8, vertexColors: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  // Poussières plus hautes, très discrètes.
  const count2 = 170;
  const pos2 = new Float32Array(count2 * 3);
  for (let i = 0; i < count2; i += 1) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 86;
    pos2[i * 3] = Math.cos(a) * r;
    pos2[i * 3 + 1] = 6 + rng() * 17;
    pos2[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo2 = new THREE.BufferGeometry();
  geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
  const mat2 = new THREE.PointsMaterial({
    size: 0.34, map: glowTexture, color: '#ffe6b0', transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const points2 = new THREE.Points(geo2, mat2);
  points2.frustumCulled = false;
  group.add(points2);

  return { group, mat, mat2, points };
}

/* ==========================================================================
   Montagnes lointaines
   ========================================================================== */

function createMountains(rng) {
  const group = new THREE.Group();
  const geo = new THREE.ConeGeometry(1, 1, 6, 2);
  // Décale quelques sommets pour casser la régularité.
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) > 0.2) {
      pos.setX(i, pos.getX(i) + (rng() - 0.5) * 0.25);
      pos.setZ(i, pos.getZ(i) + (rng() - 0.5) * 0.25);
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#3d5e6a', roughness: 1, metalness: 0, flatShading: true });
  const count = 34;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const tones = ['#33576a', '#3f6470', '#4a6d70', '#2f5068', '#55747a'];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + (rng() - 0.5) * 0.16;
    const r = 195 + rng() * 115;
    const h = 44 + rng() * 64 + (i % 5 === 0 ? 28 : 0);
    const w = 42 + rng() * 46;
    dummy.position.set(Math.cos(a) * r, -6 + h / 2, Math.sin(a) * r);
    dummy.rotation.set(0, rng() * TAU, 0);
    dummy.scale.set(w, h, w * (0.75 + rng() * 0.4));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.set(tones[i % tones.length]).offsetHSL(0, 0, (rng() - 0.5) * 0.05);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return group;
}

/* ==========================================================================
   Création complète
   ========================================================================== */

export function createWorld(scene, renderer, quality = 'high') {
  const rng = mulberry32(20261231);
  const low = quality !== 'high';

  const sunDir = new THREE.Vector3(-0.46, 0.21, -0.86).normalize();
  const glowTex = makeGlowTexture(64);
  const sparkTex = makeSparkTexture(64);

  scene.background = new THREE.Color('#0a1e2b');
  scene.fog = new THREE.FogExp2('#8aa9a4', 0.0046);

  /* ---------- Lumières ---------- */
  const hemi = new THREE.HemisphereLight('#a9d4ef', '#2c4433', 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffcf9f', 2.55);
  sun.position.set(-50, 66, -52);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  const shadowSize = low ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -98;
  sun.shadow.camera.right = 98;
  sun.shadow.camera.top = 98;
  sun.shadow.camera.bottom = -98;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 240;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.08;
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight('#3f7f92', 0.42);
  fill.position.set(48, 30, 60);
  scene.add(fill);

  /* ---------- Ciel & eau ---------- */
  const sky = createSky(sunDir, glowTex);
  scene.add(sky);
  const water = createWater();
  scene.add(water);

  /* ---------- Terrain & décor ---------- */
  scene.add(createTerrain(quality));
  scene.add(createDais());
  const monoliths = createMonoliths(rng);
  scene.add(monoliths.group);
  scene.add(createMountains(rng));
  scene.add(createVegetation(rng, quality));
  const crystals = createCrystals(rng);
  scene.add(crystals.group);
  scene.add(createRuins());
  const floating = createFloatingIslands(rng);
  scene.add(floating.group);
  const birds = createBirds();
  scene.add(birds.group);
  const motes = createMotes(rng, glowTex);
  scene.add(motes.group);

  // Quelques lucioles supplémentaires autour du cercle central.
  const daisMotes = createMotes(rng, glowTex);
  daisMotes.points.geometry.dispose();
  daisMotes.points.geometry = (() => {
    const n = 70;
    const p = new Float32Array(n * 3);
    const c = new Float32Array(n * 3);
    const col = new THREE.Color();
    for (let i = 0; i < n; i += 1) {
      const a = rng() * TAU;
      const r = 3 + rng() * 12;
      p[i * 3] = Math.cos(a) * r;
      p[i * 3 + 1] = DAIS_TOP + 0.8 + rng() * 4.2;
      p[i * 3 + 2] = Math.sin(a) * r;
      col.set(rng() > 0.35 ? '#ffe5a0' : '#96fff0');
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  })();
  daisMotes.points.material = motes.mat.clone();
  daisMotes.points.material.size = 0.42;
  daisMotes.points.material.opacity = 0.85;
  scene.add(daisMotes.points);

  let time = 0;
  const crystalBase = 1.7;
  const islandGlowMat = crystals.mats[0];

  function update(dt) {
    time += dt;
    sky.material.uniforms.uTime.value = time;
    water.material.uniforms.uTime.value = time;
    crystals.mats[0].emissiveIntensity = crystalBase + Math.sin(time * 1.6) * 0.24;
    crystals.mats[1].emissiveIntensity = crystalBase + Math.sin(time * 1.6 + 1.4) * 0.24;
    islandGlowMat.emissiveIntensity = crystalBase + Math.sin(time * 1.6) * 0.24;
    monoliths.shardMat.emissiveIntensity = 1.75 + Math.sin(time * 2.1 + 0.6) * 0.35;
    crystals.lights.forEach((l) => {
      l.intensity = l.userData.baseIntensity * (0.86 + 0.14 * Math.sin(time * 1.7 + l.userData.phase));
    });
    floating.items.forEach((it) => {
      it.island.position.y = it.baseY + Math.sin(time * it.speed + it.phase) * 0.85;
      it.island.rotation.y += it.rot * dt;
    });
    birds.birds.forEach((b) => {
      const a = b.phase + time * b.speed * b.dir;
      const x = Math.cos(a) * b.radius;
      const z = Math.sin(a) * b.radius * 0.82;
      const y = b.height + Math.sin(time * 0.45 + b.phase) * 1.1;
      b.mesh.position.set(x, y, z);
      b.mesh.rotation.y = -a * b.dir;
      b.mesh.rotation.z = Math.sin(time * b.speed * 4 + b.phase) * 0.14;
      const flap = 0.68 + 0.38 * Math.sin(time * 4.6 + b.flap);
      b.mesh.scale.set(b.s * flap, b.s, b.s);
    });
    motes.group.rotation.y = Math.sin(time * 0.035) * 0.045;
    motes.mat.opacity = 0.68 + 0.16 * Math.sin(time * 0.9);
    motes.mat2.opacity = 0.35 + 0.1 * Math.sin(time * 0.6 + 1.2);
    daisMotes.points.rotation.y = time * 0.025;
    daisMotes.points.position.y = Math.sin(time * 0.8) * 0.15;
    daisMotes.points.material.opacity = 0.62 + 0.25 * Math.sin(time * 1.2);
  }

  return {
    update,
    sunDir,
    sun,
    hemi,
    glowTex,
    sparkTex,
    crystalSites: CRYSTAL_SITES,
    archSites: ARCH_SITES,
    sunLight: sun,
  };
}
