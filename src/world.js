import * as THREE from 'three';
import {
  makePaverTexture, makeAsphaltTexture, makeConcreteTexture, makeStoneTexture, makeGrassTexture,
  makeFacadeTexture, makeRoofMaterialColor, makeSignTexture, makeTransparentTextTexture,
  makeCheckerTexture, mulberry32,
} from './textures.js';

export const WORLD = {
  SHORE_Z: -55,
  WEST_X: -66,
  PROM_X0: -64,
  PROM_X1: 8,
  PROM_Z0: -54,
  PROM_Z1: 84,
  BRIDGE_HALF: 7.55,
  LAND_MIN_X: -63.05,
  LAND_MIN_Z_PROM: -53.1,
  LAND_MIN_Z: -54.15,
  LAND_MAX_X: 246,
  LAND_MAX_Z: 228,
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function cloneTex(tex, rx = 1, ry = 1) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

function sampleCurve(points, n) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.35);
  const samples = [];
  let dist = 0;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    t.y = 0; t.normalize();
    const rx = -t.z, rz = t.x;
    if (prev) dist += p.distanceTo(prev);
    samples.push({ x: p.x, y: p.y, z: p.z, tx: t.x, tz: t.z, rx, rz, dist, u, i });
    prev = p.clone();
  }
  return samples;
}

function makeRibbonGeometry(samples, offset, width, yOff, tileLength = width) {
  const pos = [], uv = [], idx = [];
  const half = width / 2;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const cx = s.x + s.rx * offset, cz = s.z + s.rz * offset;
    pos.push(cx - s.rx * half, s.y + yOff, cz - s.rz * half);
    pos.push(cx + s.rx * half, s.y + yOff, cz + s.rz * half);
    const v = s.dist / tileLength;
    uv.push(0, v, 1, v);
    if (i < samples.length - 1) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeSideCurve(samples, offset, yAdd = 0, u0 = 0, u1 = 1) {
  const pts = [];
  for (const s of samples) {
    if (s.u < u0 - 1e-4 || s.u > u1 + 1e-4) continue;
    pts.push(new THREE.Vector3(s.x + s.rx * offset, s.y + yAdd, s.z + s.rz * offset));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
}

export function createWorld(scene, renderer) {
  const colliders = [];
  const animated = [];
  const rng = mulberry32(20260417);

  scene.fog = new THREE.Fog(0xcdd4cf, 130, 560);

  // -------------------------------------------------------------------------
  // Shared textures & materials
  // -------------------------------------------------------------------------
  const paverTex = makePaverTexture();
  const asphaltTex = makeAsphaltTexture();
  const concreteTex = makeConcreteTexture();
  const stoneTex = makeStoneTexture();
  const grassTex = makeGrassTexture();
  const checkerTex = makeCheckerTexture();

  const paverMat = new THREE.MeshStandardMaterial({ map: cloneTex(paverTex, 18, 34.5), roughness: 0.93, metalness: 0.02 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: cloneTex(concreteTex, 60, 56), roughness: 0.95 });
  const concreteSideMat = new THREE.MeshStandardMaterial({ map: cloneTex(concreteTex, 1, 1), roughness: 0.94 });
  const asphaltRibbonMat = new THREE.MeshStandardMaterial({ map: cloneTex(asphaltTex, 1, 1), roughness: 0.9, metalness: 0.03, color: 0xbfbfbf });
  const asphaltStreetMat = new THREE.MeshStandardMaterial({ map: cloneTex(asphaltTex, 1, 1), roughness: 0.92, color: 0xb0b0b0 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: cloneTex(stoneTex, 1, 1), roughness: 0.9, color: 0xd9d2c5 });
  const stonePlainMat = new THREE.MeshStandardMaterial({ color: 0xa99a82, roughness: 0.92 });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x74695b, roughness: 0.95 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2224, roughness: 0.55, metalness: 0.55 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x3c4043, roughness: 0.5, metalness: 0.65 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xd7ae3a, roughness: 0.8, emissive: 0x3b2c08, emissiveIntensity: 0.25 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c4, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.85 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.9 });

  // -------------------------------------------------------------------------
  // Sky dome
  // -------------------------------------------------------------------------
  const sunVisualDir = new THREE.Vector3(-0.5, 0.2, -0.84).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uSunDir: { value: sunVisualDir } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0; float a = 0.5;
        mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 zen = vec3(0.20, 0.43, 0.72);
        vec3 mid = vec3(0.52, 0.71, 0.88);
        vec3 hor = vec3(0.98, 0.86, 0.70);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.20, h));
        col = mix(col, zen, smoothstep(0.16, 0.78, h));
        vec3 sdir = normalize(uSunDir);
        float sd = max(dot(d, sdir), 0.0);
        col += vec3(1.0, 0.60, 0.30) * pow(sd, 5.0) * 0.32;
        col += vec3(1.0, 0.82, 0.58) * pow(sd, 38.0) * 0.5;
        col += vec3(1.0, 0.96, 0.84) * smoothstep(0.9992, 0.99965, sd) * 1.6;
        if (d.y > 0.01) {
          vec2 p = d.xz / (d.y + 0.17);
          p = p * vec2(0.82, 1.65) + vec2(uTime * 0.004, 0.0);
          float base = fbm(p * 0.85 + vec2(3.1, 1.7));
          float detail = fbm(p * 2.1 + vec2(1.3, 4.2));
          float wisp = base * 0.74 + detail * 0.26;
          float cov = smoothstep(0.50, 0.72, wisp);
          cov *= smoothstep(0.012, 0.14, d.y);
          vec3 ccol = mix(vec3(0.80, 0.84, 0.88), vec3(1.0, 0.95, 0.86), smoothstep(0.46, 0.80, wisp));
          ccol = mix(ccol, vec3(1.0, 0.78, 0.56), pow(sd, 3.0) * 0.55);
          col = mix(col, ccol, cov * 0.9);
        }
        col = mix(col, vec3(0.90, 0.84, 0.74), smoothstep(0.12, -0.07, d.y) * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(820, 40, 22), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);

  // -------------------------------------------------------------------------
  // Water
  // -------------------------------------------------------------------------
  const waterMat = new THREE.ShaderMaterial({
    fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uSunDir: { value: sunVisualDir } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorld;
      void main(){
        vec2 p = vWorld.xz;
        float t = uTime;
        float w1 = sin(p.x * 0.21 + t * 0.8 + sin(p.y * 0.12 + t * 0.4) * 2.2);
        float w2 = sin(p.y * 0.27 - t * 0.65 + sin(p.x * 0.09 - t * 0.2) * 2.0);
        float w3 = sin((p.x + p.y) * 0.55 + t * 1.2);
        float w4 = sin((p.x - p.y * 0.6) * 0.9 - t * 1.5);
        vec3 n = normalize(vec3((w1 * 0.055 + w3 * 0.03), 1.0, (w2 * 0.06 + w4 * 0.025)));
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
        vec3 deep = vec3(0.09, 0.20, 0.27);
        vec3 skyRef = vec3(0.70, 0.79, 0.84);
        vec3 col = mix(deep, skyRef, clamp(fres * 0.9 + 0.10, 0.0, 1.0));
        vec3 sdir = normalize(vec3(uSunDir.x, 0.22, uSunDir.z));
        vec3 r = reflect(-viewDir, n);
        float sun = max(dot(r, sdir), 0.0);
        col += vec3(1.0, 0.78, 0.52) * pow(sun, 70.0) * 1.5;
        col += vec3(1.0, 0.70, 0.45) * pow(sun, 10.0) * 0.15;
        float sp = pow(max(sin(p.x * 1.7 + t * 2.2) * sin(p.y * 1.4 - t * 1.7), 0.0), 22.0);
        col += vec3(1.0, 0.9, 0.74) * sp * 0.28;
        float dist = length(cameraPosition.xz - vWorld.xz);
        col = mix(col, vec3(0.86, 0.83, 0.76), smoothstep(170.0, 780.0, dist) * 0.78);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.42, -240);
  water.renderOrder = -5;
  scene.add(water);

  // -------------------------------------------------------------------------
  // Lights
  // -------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x6d5a45, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 360;
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);
  const sunOffset = new THREE.Vector3(-78, 95, 68);
  const fillLight = new THREE.DirectionalLight(0x9fc1e6, 0.38);
  fillLight.position.set(60, 50, -80);
  scene.add(fillLight);

  // -------------------------------------------------------------------------
  // Ground planes
  // -------------------------------------------------------------------------
  const land = new THREE.Mesh(new THREE.PlaneGeometry(330, 308), concreteMat);
  land.rotation.x = -Math.PI / 2;
  land.position.set(95, 0, 96);
  land.receiveShadow = true;
  scene.add(land);

  // promenade
  const prom = new THREE.Mesh(new THREE.PlaneGeometry(72, 138), paverMat);
  prom.rotation.x = -Math.PI / 2;
  prom.position.set(-28, 0.12, 15);
  prom.receiveShadow = true;
  scene.add(prom);

  // thin dark edge strip between promenade and road sidewalk
  const promEdge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 138), stonePlainMat);
  promEdge.position.set(8.1, 0.1, 15);
  promEdge.receiveShadow = true;
  scene.add(promEdge);

  // grass patches near city edges for warmth
  const grassMat = new THREE.MeshStandardMaterial({ map: cloneTex(grassTex, 6, 8), roughness: 0.95 });
  const grass1 = new THREE.Mesh(new THREE.PlaneGeometry(20, 24), grassMat);
  grass1.rotation.x = -Math.PI / 2;
  grass1.position.set(-50, 0.135, 50);
  grass1.receiveShadow = true;
  scene.add(grass1);
  // low stone border around little green
  for (const [bx, bz, bw, bd] of [[-60, 50, 0.3, 24], [-40, 50, 0.3, 24], [-50, 38, 20, 0.3], [-50, 62, 20, 0.3]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.28, bd), stonePlainMat);
    b.position.set(bx, 0.26, bz);
    b.castShadow = true; b.receiveShadow = true;
    scene.add(b);
  }

  // -------------------------------------------------------------------------
  // Road spline + bridge spline
  // -------------------------------------------------------------------------
  const roadSamples = sampleCurve([
    [22, 0.04, 170], [21, 0.04, 125], [18.5, 0.04, 80], [16.5, 0.04, 40],
    [16.8, 0.04, 8], [20.5, 0.04, -20], [28, 0.04, -36], [40, 0.04, -47], [58, 0.04, -52],
  ], 170);
  const bridgeSamples = sampleCurve([
    [58, 0, -52], [63, 0, -92], [55, 0, -135], [36, 0, -180], [8, 0, -225], [-22, 0, -276],
  ], 160);
  for (const s of bridgeSamples) s.y = 0.05 + 7.0 * smoothstep(0.015, 0.17, s.u);

  function deckYAt(u) {
    const f = clamp(u, 0, 1) * (bridgeSamples.length - 1);
    const i = Math.floor(f), k = f - i;
    const a = bridgeSamples[i], b = bridgeSamples[Math.min(bridgeSamples.length - 1, i + 1)];
    return lerp(a.y, b.y, k);
  }
  function bridgeAt(u) {
    const f = clamp(u, 0, 1) * (bridgeSamples.length - 1);
    const i = Math.floor(f), k = f - i;
    const a = bridgeSamples[i], b = bridgeSamples[Math.min(bridgeSamples.length - 1, i + 1)];
    return {
      x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
      rx: lerp(a.rx, b.rx, k), rz: lerp(a.rz, b.rz, k),
      tx: lerp(a.tx, b.tx, k), tz: lerp(a.tz, b.tz, k),
    };
  }

  // Road surface
  const roadGroup = new THREE.Group();
  scene.add(roadGroup);
  const roadAsphalt = new THREE.Mesh(makeRibbonGeometry(roadSamples, 0, 11.2, 0.016, 11.2), asphaltRibbonMat);
  roadAsphalt.receiveShadow = true;
  roadGroup.add(roadAsphalt);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(makeRibbonGeometry(roadSamples, side * 7.0, 2.8, 0.055, 2.8), concreteSideMat);
    sw.receiveShadow = true;
    roadGroup.add(sw);
    const curb = new THREE.Mesh(makeRibbonGeometry(roadSamples, side * 5.68, 0.24, 0.085, 2), stonePlainMat);
    curb.receiveShadow = true;
    roadGroup.add(curb);
    const edge = new THREE.Mesh(makeRibbonGeometry(roadSamples, side * 5.1, 0.1, 0.036, 2), whiteLineMat);
    roadGroup.add(edge);
    const center = new THREE.Mesh(makeRibbonGeometry(roadSamples, side * 0.17, 0.11, 0.036, 2), yellowLineMat);
    roadGroup.add(center);
  }

  // -------------------------------------------------------------------------
  // Bridge
  // -------------------------------------------------------------------------
  const bridgeGroup = new THREE.Group();
  scene.add(bridgeGroup);
  const bAsphaltMat = new THREE.MeshStandardMaterial({ map: cloneTex(asphaltTex, 1, 1), roughness: 0.88, metalness: 0.03, color: 0xb4b4b4 });
  const bDeck = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, 0, 11.5, 0.012, 11.5), bAsphaltMat);
  bDeck.receiveShadow = true;
  bridgeGroup.add(bDeck);
  const bBottom = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, 0, 15.8, -0.55, 6), stoneDarkMat);
  bBottom.receiveShadow = true;
  bridgeGroup.add(bBottom);
  for (const side of [-1, 1]) {
    const walk = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 6.72, 2.05, 0.13, 2.05), concreteSideMat);
    walk.receiveShadow = true;
    bridgeGroup.add(walk);
    const fascia = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 7.72, 0.3, 0.35, 2), stonePlainMat);
    bridgeGroup.add(fascia);
    const edge = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 5.15, 0.1, 0.034, 2), whiteLineMat);
    bridgeGroup.add(edge);
    const center = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 0.17, 0.11, 0.034, 2), yellowLineMat);
    bridgeGroup.add(center);
  }

  // bridge stone towers
  const TOWER_BASE = -1.5;
  const TOWER_TOP_WORLD = 57.2;
  function makeTower(u) {
    const s = bridgeAt(u);
    const g = new THREE.Group();
    g.position.set(s.x, TOWER_BASE, s.z);
    g.rotation.y = Math.atan2(s.tx, s.tz);
    const shape = new THREE.Shape();
    shape.moveTo(-8.6, 0); shape.lineTo(8.6, 0); shape.lineTo(8.6, 51); shape.lineTo(7.2, 51);
    shape.lineTo(7.2, 58.7); shape.lineTo(-7.2, 58.7); shape.lineTo(-7.2, 51); shape.lineTo(-8.6, 51); shape.closePath();
    for (const cx of [-4.05, 4.05]) {
      const hole = new THREE.Path();
      hole.moveTo(cx - 2.15, 1.2);
      hole.lineTo(cx - 2.15, 26);
      hole.quadraticCurveTo(cx - 2.15, 31.5, cx, 36.2);
      hole.quadraticCurveTo(cx + 2.15, 31.5, cx + 2.15, 26);
      hole.lineTo(cx + 2.15, 1.2);
      hole.closePath();
      shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 4.6, bevelEnabled: false, curveSegments: 8 });
    geo.translate(0, 0, -2.3);
    const tex = cloneTex(stoneTex, 3, 6);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, color: 0xd6c8ae });
    const body = new THREE.Mesh(geo, mat);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    // buttresses
    for (const sx of [-1, 1]) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 52, 6.0), mat);
      b1.position.set(sx * 8.9, 26, 0); b1.castShadow = true; g.add(b1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 8, 6.8), mat);
      b2.position.set(sx * 9.0, 4, 0); b2.castShadow = true; g.add(b2);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(16.6, 1.8, 5.9), stonePlainMat);
    cornice.position.set(0, 59.3, 0); cornice.castShadow = true; g.add(cornice);
    const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(15.0, 1.0, 5.2), stonePlainMat);
    cornice2.position.set(0, 60.6, 0); g.add(cornice2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.6, 1.5), stonePlainMat);
      pin.position.set(sx * 7.2, 60.8, sz * 2.05); g.add(pin);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.4, 4), stonePlainMat);
      tip.position.set(sx * 7.2, 63.6, sz * 2.05); tip.rotation.y = Math.PI / 4; g.add(tip);
    }
    bridgeGroup.add(g);
  }
  makeTower(0.27);
  makeTower(0.70);

  // main cables + suspenders
  const cableTop = 56.4;
  const uA = 0.035, uB = 0.965, u1 = 0.27, u2 = 0.70;
  const cableLow = 7.05 + 4.2;
  const endA = deckYAt(uA) + 1.4, endB = deckYAt(uB) + 1.4;
  function cableHeight(u) {
    if (u <= u1) {
      const k = clamp((u - uA) / (u1 - uA), 0, 1);
      return lerp(endA, cableTop, Math.pow(k, 1.55));
    }
    if (u <= u2) {
      const mid = (u1 + u2) / 2, half = (u2 - u1) / 2;
      const k = (u - mid) / half;
      return cableLow + (cableTop - cableLow) * k * k;
    }
    const k = clamp((u - u2) / (uB - u2), 0, 1);
    return lerp(cableTop, endB, Math.pow(k, 0.65));
  }
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const u = lerp(uA, uB, i / 72);
      const b = bridgeAt(u);
      pts.push(new THREE.Vector3(b.x + b.rx * side * 7.25, cableHeight(u), b.z + b.rz * side * 7.25));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 130, 0.3, 6, false), darkSteelMat);
    cable.castShadow = true;
    bridgeGroup.add(cable);
    // diagonal stays from tower tops to deck
    for (const tu of [u1, u2]) {
      const tb = bridgeAt(tu);
      for (const off of [-0.055, -0.03, 0.03, 0.055]) {
        const db = bridgeAt(tu + off);
        const top = new THREE.Vector3(tb.x + tb.rx * side * 7.25, cableTop - 1.5, tb.z + tb.rz * side * 7.25);
        const bot = new THREE.Vector3(db.x + db.rx * side * 7.3, db.y + 0.7, db.z + db.rz * side * 7.3);
        const len = top.distanceTo(bot);
        const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 5), darkSteelMat);
        stay.position.copy(top).lerp(bot, 0.5);
        stay.quaternion.setFromUnitVectors(Y_AXIS, bot.clone().sub(top).normalize());
        bridgeGroup.add(stay);
      }
    }
  }
  // suspenders as instanced mesh
  {
    const list = [];
    for (let u = 0.06; u <= 0.94; u += 0.028) {
      if (Math.abs(u - u1) < 0.014 || Math.abs(u - u2) < 0.014) continue;
      list.push(u);
    }
    const geo = new THREE.CylinderGeometry(0.06, 0.06, 1, 5);
    const inst = new THREE.InstancedMesh(geo, darkSteelMat, list.length * 2);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const u of list) {
      const b = bridgeAt(u);
      const yTop = cableHeight(u) - 0.15;
      const yBot = b.y + 0.35;
      const h = Math.max(0.2, yTop - yBot);
      for (const side of [-1, 1]) {
        m.makeScale(1, h, 1);
        m.setPosition(b.x + b.rx * side * 7.25, (yTop + yBot) / 2, b.z + b.rz * side * 7.25);
        inst.setMatrixAt(n++, m);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    bridgeGroup.add(inst);
  }
  // bridge railing posts and rails
  {
    const posts = [];
    for (let i = 4; i < bridgeSamples.length - 3; i += 3) posts.push(bridgeSamples[i]);
    const geo = new THREE.BoxGeometry(0.34, 1.25, 0.34);
    const inst = new THREE.InstancedMesh(geo, stoneMat, posts.length * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let n = 0;
    for (const s of posts) {
      for (const side of [-1, 1]) {
        m.compose(
          new THREE.Vector3(s.x + s.rx * side * 7.58, s.y + 0.62, s.z + s.rz * side * 7.58),
          q, new THREE.Vector3(1, 1, 1),
        );
        inst.setMatrixAt(n++, m);
      }
    }
    inst.castShadow = true;
    bridgeGroup.add(inst);
    for (const side of [-1, 1]) {
      const railCurve = makeSideCurve(bridgeSamples, side * 7.58, 1.28, 0.02, 0.98);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 120, 0.11, 5, false), stonePlainMat);
      bridgeGroup.add(rail);
      const rail2 = new THREE.Mesh(new THREE.TubeGeometry(makeSideCurve(bridgeSamples, side * 7.58, 0.72, 0.02, 0.98), 120, 0.07, 5, false), stonePlainMat);
      bridgeGroup.add(rail2);
    }
  }
  // bridge anchorages
  for (const u of [0.035, 0.965]) {
    const b = bridgeAt(u);
    const anch = new THREE.Mesh(new THREE.BoxGeometry(18.5, 5.2, 10), stoneMat);
    anch.position.set(b.x, b.y - 2.3, b.z);
    anch.rotation.y = Math.atan2(b.tx, b.tz);
    bridgeGroup.add(anch);
  }

  // -------------------------------------------------------------------------
  // Promenade balustrade, benches, lamps, trees, kiosk, cart
  // -------------------------------------------------------------------------
  const propGroup = new THREE.Group();
  scene.add(propGroup);

  function addBalustradeX(z, x0, x1) {
    const len = x1 - x0;
    const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.56), stoneMat);
    base.position.set((x0 + x1) / 2, 0.12 + 0.17, z);
    base.castShadow = true; base.receiveShadow = true; propGroup.add(base);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.62), stoneMat);
    rail.position.set((x0 + x1) / 2, 1.08, z);
    rail.castShadow = true; rail.receiveShadow = true; propGroup.add(rail);
    const nBal = Math.floor(len / 0.46);
    const balGeo = new THREE.BoxGeometry(0.13, 0.58, 0.13);
    const inst = new THREE.InstancedMesh(balGeo, stonePlainMat, nBal);
    const m = new THREE.Matrix4();
    for (let i = 0; i < nBal; i++) {
      m.makeTranslation(x0 + 0.3 + i * ((len - 0.6) / (nBal - 1 || 1)), 0.12 + 0.34 + 0.29, z);
      inst.setMatrixAt(i, m);
    }
    inst.castShadow = true;
    propGroup.add(inst);
    const nPost = Math.floor(len / 4.2) + 1;
    for (let i = 0; i < nPost; i++) {
      const x = x0 + (len * i) / (nPost - 1 || 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.26, 0.64), stoneMat);
      post.position.set(x, 0.12 + 0.63, z);
      post.castShadow = true; post.receiveShadow = true; propGroup.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.8), stonePlainMat);
      cap.position.set(x, 0.12 + 1.32, z); cap.castShadow = true; propGroup.add(cap);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), stonePlainMat);
      ball.position.set(x, 0.12 + 1.54, z); ball.castShadow = true; propGroup.add(ball);
    }
  }
  function addBalustradeZ(x, z0, z1) {
    const len = z1 - z0;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, len), stoneMat);
    base.position.set(x, 0.12 + 0.17, (z0 + z1) / 2);
    base.castShadow = true; base.receiveShadow = true; propGroup.add(base);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, len), stoneMat);
    rail.position.set(x, 1.08, (z0 + z1) / 2);
    rail.castShadow = true; rail.receiveShadow = true; propGroup.add(rail);
    const nBal = Math.floor(len / 0.5);
    const balGeo = new THREE.BoxGeometry(0.13, 0.58, 0.13);
    const inst = new THREE.InstancedMesh(balGeo, stonePlainMat, nBal);
    const m = new THREE.Matrix4();
    for (let i = 0; i < nBal; i++) {
      m.makeTranslation(x, 0.12 + 0.34 + 0.29, z0 + 0.3 + i * ((len - 0.6) / (nBal - 1 || 1)));
      inst.setMatrixAt(i, m);
    }
    inst.castShadow = true;
    propGroup.add(inst);
    const nPost = Math.floor(len / 4.6) + 1;
    for (let i = 0; i < nPost; i++) {
      const z = z0 + (len * i) / (nPost - 1 || 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.26, 0.58), stoneMat);
      post.position.set(x, 0.12 + 0.63, z);
      post.castShadow = true; post.receiveShadow = true; propGroup.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.74), stonePlainMat);
      cap.position.set(x, 0.12 + 1.32, z); cap.castShadow = true; propGroup.add(cap);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), stonePlainMat);
      ball.position.set(x, 0.12 + 1.54, z); ball.castShadow = true; propGroup.add(ball);
    }
  }
  addBalustradeX(-53.75, -63.8, 8.0);
  addBalustradeZ(-63.75, -53.75, 83.8);

  function addBench(x, z, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0.12, z);
    g.rotation.y = rot;
    for (const sx of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.62), ironMat);
      leg.position.set(sx, 0.24, 0); leg.castShadow = true; g.add(leg);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.72), ironMat);
      arm.position.set(sx, 0.68, 0); arm.castShadow = true; g.add(arm);
      const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), ironMat);
      armPost.position.set(sx, 0.46, -0.32); g.add(armPost);
      const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), ironMat);
      backPost.position.set(sx, 0.72, 0.3); g.add(backPost);
    }
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.055, 0.13), woodMat);
      slat.position.set(0, 0.5, -0.25 + i * 0.16); slat.castShadow = true; g.add(slat);
    }
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.055), woodMat);
      slat.position.set(0, 0.72 + i * 0.16, 0.34 + i * 0.025); slat.rotation.x = -0.12; slat.castShadow = true; g.add(slat);
    }
    propGroup.add(g);
    const c = Math.cos(rot), s = Math.sin(rot);
    const hw = Math.abs(c) * 1.05 + Math.abs(s) * 0.42, hd = Math.abs(s) * 1.05 + Math.abs(c) * 0.42;
    colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, label: 'bench' });
  }
  addBench(-36, -50.3, 0);
  addBench(-55, -50.3, 0);
  addBench(-8, -50.3, 0);
  addBench(-59.5, 22, Math.PI / 2);

  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4b0, emissive: 0xffc77a, emissiveIntensity: 2.4, roughness: 0.4 });
  function addLamp(x, z, lit = false) {
    const g = new THREE.Group();
    g.position.set(x, 0.12, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 8), ironMat);
    base.position.y = 0.275; base.castShadow = true; g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 4.7, 8), ironMat);
    pole.position.y = 2.6; pole.castShadow = true; g.add(pole);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.25, 8), ironMat);
    collar.position.y = 4.95; g.add(collar);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 6), lampBulbMat);
    lantern.position.y = 5.28; g.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.36, 6), ironMat);
    cap.position.y = 5.73; g.add(cap);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), ironMat);
    finial.position.y = 5.96; g.add(finial);
    if (lit) {
      const pl = new THREE.PointLight(0xffc98a, 28, 17, 2);
      pl.position.set(0, 5.2, 0);
      g.add(pl);
    }
    propGroup.add(g);
  }
  addLamp(-58, -47.0, false);
  addLamp(-38, -47.0, false);
  addLamp(-18, -47.0, true);
  addLamp(2, -47.0, true);
  addLamp(-58.5, -24, false);
  addLamp(-58.5, 2, false);
  addLamp(-58.5, 30, false);
  addLamp(-58.5, 58, false);
  addLamp(-24, 80.5, false);
  addLamp(2, 78.5, true);

  function addTree(x, z, scale = 1, autumn = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0.12, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.46 * scale, 3.6 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x4d3a2a, roughness: 0.95 }));
    trunk.position.y = 1.8 * scale; trunk.castShadow = true; g.add(trunk);
    const cols = autumn ? [0x7d7038, 0x9a7434, 0xb07632] : [0x52623a, 0x66743e, 0x76803f];
    const blobs = [[0, 4.7, 0, 1.85], [1.25, 4.1, 0.4, 1.25], [-1.1, 4.2, -0.45, 1.35], [0.2, 5.8, -0.2, 1.2], [-0.3, 3.9, 1.1, 1.15]];
    for (let i = 0; i < blobs.length; i++) {
      const [bx, by, bz, br] = blobs[i];
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(br * scale, 1), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.95, flatShading: true }));
      leaf.position.set(bx * scale, by * scale, bz * scale);
      leaf.scale.set(1, 0.82, 1);
      leaf.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      leaf.castShadow = true;
      g.add(leaf);
    }
    propGroup.add(g);
    colliders.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, label: 'tree' });
  }
  addTree(-55, 44, 1.1, 0);
  addTree(-45, 55, 1.25, 1);
  addTree(-52, 58, 0.95, 0);
  addTree(-44, 43, 0.9, 1);
  addTree(-30, 70, 1.05, 1);
  addTree(-8, 72, 1.1, 0);
  addTree(4, 65, 0.95, 1);
  addTree(-61, 72, 0.95, 0);

  function addTrashCan(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.12, z);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2d3a32, roughness: 0.65, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.95, 10), mat);
    body.position.y = 0.48; body.castShadow = true; g.add(body);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 10), mat);
    rim.position.y = 0.98; g.add(rim);
    propGroup.add(g);
    colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, label: 'can' });
  }
  addTrashCan(-34, -48.9); addTrashCan(-6, -48.9); addTrashCan(-40, 39.2); addTrashCan(-57, 12);

  // newsstand kiosk
  {
    const g = new THREE.Group();
    g.position.set(-44, 0.12, 22);
    const green = new THREE.MeshStandardMaterial({ color: 0x274b3c, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 2.0), green);
    body.position.y = 1.25; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.14, 2.3), woodDarkMat);
    counter.position.y = 1.12; g.add(counter);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.18, 2.6), new THREE.MeshStandardMaterial({ color: 0x1d3329, roughness: 0.8 }));
    roof.position.y = 2.64; roof.castShadow = true; g.add(roof);
    const signTex = makeSignTexture('LIBERTY NEWS', { bg: '#163126', fg: '#f2dfb2', accent: '#c8442c', border: '#d7b46a', w: 512, h: 128 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.62), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
    sign.position.set(0, 2.95, 0.0); g.add(sign);
    const sign2 = sign.clone(); sign2.rotation.y = Math.PI; sign2.position.z = 0; g.add(sign2);
    for (const sx of [-1.8, 1.8]) for (const sz of [-0.9, 0.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.9, 0.1), ironMat);
      post.position.set(sx, 1.45, sz); g.add(post);
    }
    // magazines on counter front
    const magCols = [0xc8442c, 0xe2b23a, 0x3d6b8a, 0xd8d2c2, 0x7a4b86];
    for (let i = 0; i < 5; i++) {
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.05), new THREE.MeshStandardMaterial({ color: magCols[i], roughness: 0.7 }));
      mag.position.set(-1.2 + i * 0.6, 1.45, 1.03); g.add(mag);
    }
    propGroup.add(g);
    colliders.push({ minX: -46, maxX: -42, minZ: 20.8, maxZ: 23.2, label: 'kiosk' });
  }

  // hot dog cart
  {
    const g = new THREE.Group();
    g.position.set(-11, 0.12, -47.6);
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.35, metalness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.95), steel);
    body.position.y = 0.95; body.castShadow = true; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.05), new THREE.MeshStandardMaterial({ color: 0x8f2323, roughness: 0.5 }));
    top.position.y = 1.49; g.add(top);
    for (const sx of [-0.75, 0.75]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), ironMat);
      wheel.rotation.x = Math.PI / 2; wheel.position.set(sx, 0.34, 0.5); g.add(wheel);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), steel);
    pole.position.set(0, 2.4, 0); g.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0xc93a2c, roughness: 0.75, side: THREE.DoubleSide }));
    umb.position.set(0, 3.55, 0); umb.castShadow = true; g.add(umb);
    const signTex = makeSignTexture('HOT DOGS', { bg: '#f0dca8', fg: '#9e2a20', accent: '#9e2a20', border: '#9e2a20', w: 384, h: 128 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.55), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
    sign.position.set(0, 2.1, 0.03); g.add(sign);
    propGroup.add(g);
    colliders.push({ minX: -12.1, maxX: -9.9, minZ: -48.2, maxZ: -47.0, label: 'cart' });
  }

  // a few seagulls
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xe8e4da, side: THREE.DoubleSide });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.75, 0.12, 0.12, 0.05, 0, 0.34], 3));
    wingGeo.computeVertexNormals();
    const wl = new THREE.Mesh(wingGeo, mat);
    const wr = new THREE.Mesh(wingGeo, mat); wr.scale.x = -1;
    b.add(wl, wr);
    b.userData = { wl, wr, phase: rng() * 10, radius: 16 + rng() * 30, cx: -30 + rng() * 50, cz: -40 + rng() * 25, y: 18 + rng() * 20, speed: 0.14 + rng() * 0.12 };
    scene.add(b);
    birds.push(b);
  }

  // -------------------------------------------------------------------------
  // Far skyline
  // -------------------------------------------------------------------------
  const farGroup = new THREE.Group();
  scene.add(farGroup);
  const facadeBases = {};
  {
    let seed = 3;
    for (const style of ['deco', 'decoDark', 'brickRed', 'brickBrown', 'beige', 'gray', 'glassBlue', 'glassDark', 'industrial']) {
      facadeBases[style] = makeFacadeTexture(style, seed++);
    }
  }
  const roofMats = {};
  for (const style of Object.keys(facadeBases)) {
    roofMats[style] = new THREE.MeshStandardMaterial({ color: makeRoofMaterialColor(style), roughness: 0.92 });
  }

  function makeBuildingMaterials(style, w, d, h, bayW = 6.4, floorH = 6.8) {
    const base = facadeBases[style] || facadeBases.beige;
    const repW = Math.max(1, Math.round(w / bayW));
    const repD = Math.max(1, Math.round(d / bayW));
    const repY = Math.max(1, Math.round(h / floorH));
    const tW = cloneTex(base, repW, repY);
    const tD = cloneTex(base, repD, repY);
    const glass = style === 'glassBlue' || style === 'glassDark';
    const matW = new THREE.MeshStandardMaterial({ map: tW, roughness: glass ? 0.28 : 0.88, metalness: glass ? 0.38 : 0.02 });
    const matD = new THREE.MeshStandardMaterial({ map: tD, roughness: glass ? 0.28 : 0.88, metalness: glass ? 0.38 : 0.02 });
    const roof = roofMats[style] || roofMats.beige;
    return [matD, matD, roof, roof, matW, matW];
  }

  function addFarTower(x, z, w, d, h, style, opts = {}) {
    const baseY = 0.2;
    const mats = makeBuildingMaterials(style, w, d, h);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.position.set(x, baseY + h / 2, z);
    farGroup.add(mesh);
    let top = baseY + h;
    if (opts.setback) {
      let cw = w, cd = d;
      const tiers = opts.tiers || 2;
      for (let i = 0; i < tiers; i++) {
        const th = h * (i === 0 ? 0.12 : 0.07);
        cw *= 0.68; cd *= 0.68;
        const tm = new THREE.Mesh(new THREE.BoxGeometry(cw, th, cd), makeBuildingMaterials(style, cw, cd, th));
        tm.position.set(x, top + th / 2, z);
        farGroup.add(tm);
        top += th;
      }
    }
    if (opts.crown) {
      const ch = h * 0.06, cw = w * 0.42;
      const cm = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cw), makeBuildingMaterials(style, cw, cw, ch));
      cm.position.set(x, top + ch / 2, z); farGroup.add(cm);
      top += ch;
    }
    if (opts.spire) {
      const sh = h * (opts.spire === true ? 0.22 : opts.spire);
      const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, w * 0.12, sh, 6), roofMats[style] || roofMats.beige);
      sm.position.set(x, top + sh / 2, z); farGroup.add(sm);
      top += sh;
    }
    if (opts.antenna) {
      const ah = h * 0.16;
      const am = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, ah, 5), darkSteelMat);
      am.position.set(x, top + ah / 2, z); farGroup.add(am);
    }
    return top;
  }

  // far shore slab + piers
  const farLand = new THREE.Mesh(new THREE.BoxGeometry(640, 2.4, 200), new THREE.MeshStandardMaterial({ color: 0x5a564f, roughness: 0.95 }));
  farLand.position.set(0, -1.0, -370);
  scene.add(farLand);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x6f6659, roughness: 0.95 });
  for (const [px, pw] of [[-140, 22], [-92, 16], [-30, 26], [24, 18], [86, 24], [148, 20]]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.8, 20), pierMat);
    pier.position.set(px, 0.05, -268);
    scene.add(pier);
  }

  // landmark towers
  addFarTower(-84, -342, 26, 26, 152, 'deco', { setback: true, tiers: 3, crown: true, spire: 0.16 });
  addFarTower(-50, -318, 21, 21, 122, 'beige', { setback: true, tiers: 2, crown: true, spire: 0.14 });
  addFarTower(-16, -305, 23, 23, 98, 'decoDark', { setback: true, tiers: 2, antenna: true });
  addFarTower(16, -326, 22, 22, 118, 'glassBlue', { setback: true, tiers: 1, crown: true, spire: 0.18 });
  addFarTower(52, -344, 18, 18, 102, 'deco', { setback: true, tiers: 2, crown: true, spire: 0.2 });
  addFarTower(86, -326, 24, 24, 82, 'glassDark', { setback: true, tiers: 1, antenna: true });
  addFarTower(122, -308, 22, 22, 70, 'glassBlue', { crown: true });
  addFarTower(-126, -322, 28, 26, 88, 'deco', { setback: true, tiers: 2, crown: true });
  addFarTower(-166, -346, 32, 28, 68, 'brickBrown', { antenna: true });
  addFarTower(168, -338, 30, 28, 62, 'beige', { setback: true, tiers: 1 });
  addFarTower(-208, -330, 26, 26, 52, 'gray', {});
  addFarTower(210, -328, 28, 26, 56, 'glassBlue', {});
  addFarTower(-4, -358, 30, 28, 78, 'gray', { antenna: true });

  // random background towers with spacing checks
  const farFoot = [];
  function reserve(x, z, w, d) { farFoot.push({ x, z, w, d }); }
  farFoot.push({ x: -84, z: -342, w: 26, d: 26 }, { x: -50, z: -318, w: 21, d: 21 }, { x: -16, z: -305, w: 23, d: 23 }, { x: 16, z: -326, w: 22, d: 22 }, { x: 52, z: -344, w: 18, d: 18 }, { x: 86, z: -326, w: 24, d: 24 }, { x: 122, z: -308, w: 22, d: 22 }, { x: -126, z: -322, w: 28, d: 26 }, { x: -166, z: -346, w: 32, d: 28 }, { x: 168, z: -338, w: 30, d: 28 }, { x: -208, z: -330, w: 26, d: 26 }, { x: 210, z: -328, w: 28, d: 26 }, { x: -4, z: -358, w: 30, d: 28 });
  const farStyles = ['deco', 'decoDark', 'brickRed', 'brickBrown', 'beige', 'gray', 'glassBlue', 'glassDark'];
  let attempts = 0, made = 0;
  while (made < 46 && attempts < 600) {
    attempts++;
    const w = 14 + rng() * 16, d = 14 + rng() * 15;
    const x = -265 + rng() * 530, z = -392 + rng() * 88;
    if (z > -296 && Math.abs(x + 20) < 150) continue;
    if (farFoot.some((f) => Math.abs(f.x - x) < (f.w + w) / 2 + 2.5 && Math.abs(f.z - z) < (f.d + d) / 2 + 2.5)) continue;
    const h = 22 + rng() * (Math.abs(x) < 150 ? 62 : 42);
    const style = farStyles[Math.floor(rng() * farStyles.length)];
    addFarTower(x, z, w, d, h, style, { antenna: rng() < 0.18, crown: rng() < 0.15 });
    reserve(x, z, w, d);
    made++;
  }
  // low waterfront warehouses and docks
  const lowRow = [-140, -112, -64, -38, -8, 34, 66, 100, 136, 170, 200];
  for (let i = 0; i < lowRow.length; i++) {
    const x = lowRow[i] + (rng() - 0.5) * 6;
    const w = 18 + rng() * 8, d = 13 + rng() * 5, h = 7 + rng() * 8;
    const style = i % 3 === 0 ? 'brickRed' : i % 3 === 1 ? 'industrial' : 'brickBrown';
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), makeBuildingMaterials(style, w, d, h, 5.5, 5));
    mesh.position.set(x, 0.2 + h / 2, -286 + rng() * 5);
    farGroup.add(mesh);
    if (i % 4 === 0) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0x7a5b47, roughness: 0.9 }));
      tank.position.set(x + w * 0.22, 0.2 + h + 1.6, -286);
      farGroup.add(tank);
    }
  }

  // ferry crossing between bridge and skyline
  const ferry = new THREE.Group();
  {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 6.2), new THREE.MeshStandardMaterial({ color: 0xd4652a, roughness: 0.7 }));
    hull.position.y = 0.6; ferry.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(18, 2.4, 5.2), new THREE.MeshStandardMaterial({ color: 0xe7e0cf, roughness: 0.7 }));
    cabin.position.y = 2.9; ferry.add(cabin);
    const win = new THREE.Mesh(new THREE.BoxGeometry(18.1, 0.7, 5.25), new THREE.MeshStandardMaterial({ color: 0x2b3c48, roughness: 0.3, metalness: 0.4 }));
    win.position.y = 3.15; ferry.add(win);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 5.6), new THREE.MeshStandardMaterial({ color: 0x9b3c2a, roughness: 0.7 }));
    bridgeDeck.position.y = 4.2; ferry.add(bridgeDeck);
    for (const sx of [-5.5, 0, 5.5]) {
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.5, 8), new THREE.MeshStandardMaterial({ color: 0xc23a2c, roughness: 0.6 }));
      funnel.position.set(sx, 5.0, 0); ferry.add(funnel);
    }
    ferry.position.set(-120, -0.4, -238);
    scene.add(ferry);
  }
  animated.push((dt, t) => {
    const x = -260 + ((t * 4.2 + 80) % 520);
    ferry.position.x = x;
    ferry.position.z = -238 - Math.sin(t * 0.08) * 8;
  });

  // -------------------------------------------------------------------------
  // Near city buildings
  // -------------------------------------------------------------------------
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  function addSignPlane(tex, w, h, face, x, y, z, w0, d0, offset = 0.09) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    if (face === 'west') { plane.position.set(x - w0 / 2 - offset, y, z); plane.rotation.y = -Math.PI / 2; }
    else if (face === 'east') { plane.position.set(x + w0 / 2 + offset, y, z); plane.rotation.y = Math.PI / 2; }
    else if (face === 'north') { plane.position.set(x, y, z - d0 / 2 - offset); plane.rotation.y = Math.PI; }
    else { plane.position.set(x, y, z + d0 / 2 + offset); plane.rotation.y = 0; }
    cityGroup.add(plane);
    return plane;
  }

  function addBuilding(spec) {
    const { x, z, w, d, h, style = 'beige', seed = 1, sign = null, face = 'west', waterTower = false, garage = false, signColor = null, signSub = '' } = spec;
    const baseY = 0.04;
    const mats = makeBuildingMaterials(style, w, d, h, 6.2, 3.6);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.position.set(x, baseY + h / 2, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    cityGroup.add(mesh);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, label: 'building' });
    // roof parapet
    const roofMat = roofMats[style] || roofMats.beige;
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.42, d + 0.25), new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 0.95 }));
    parapet.position.set(x, baseY + h + 0.15, z);
    parapet.castShadow = true;
    cityGroup.add(parapet);
    if (waterTower) {
      const wt = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x5b4534, roughness: 0.92 });
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.6, 10), wood);
      tank.position.y = 3.1; tank.castShadow = true; wt.add(tank);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 10), wood);
      cone.position.y = 4.9; wt.add(cone);
      for (const sx of [-0.85, 0.85]) for (const sz of [-0.85, 0.85]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), wood);
        leg.position.set(sx, 0.95, sz); wt.add(leg);
      }
      wt.position.set(x + w * 0.16, baseY + h + 0.35, z - d * 0.1);
      cityGroup.add(wt);
    }
    // storefront glass strip
    if (sign) {
      const sw = Math.min(w, d) * 0.66;
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x2e3b40, roughness: 0.25, metalness: 0.35, emissive: 0x5c4524, emissiveIntensity: 0.35 });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(sw, 2.15), glassMat);
      let awningPos, awningSize, rotY;
      if (face === 'west') { glass.position.set(x - w / 2 - 0.05, 1.45, z); glass.rotation.y = -Math.PI / 2; awningPos = [x - w / 2 - 0.62, 3.02, z]; awningSize = [1.25, 0.16, sw + 0.5]; }
      else if (face === 'east') { glass.position.set(x + w / 2 + 0.05, 1.45, z); glass.rotation.y = Math.PI / 2; awningPos = [x + w / 2 + 0.62, 3.02, z]; awningSize = [1.25, 0.16, sw + 0.5]; }
      else if (face === 'north') { glass.position.set(x, 1.45, z - d / 2 - 0.05); glass.rotation.y = Math.PI; awningPos = [x, 3.02, z - d / 2 - 0.62]; awningSize = [sw + 0.5, 0.16, 1.25]; }
      else { glass.position.set(x, 1.45, z + d / 2 + 0.05); awningPos = [x, 3.02, z + d / 2 + 0.62]; awningSize = [sw + 0.5, 0.16, 1.25]; }
      cityGroup.add(glass);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(...awningSize), new THREE.MeshStandardMaterial({ color: signColor || 0x7c2d24, roughness: 0.8 }));
      awning.position.set(...awningPos);
      awning.castShadow = true;
      cityGroup.add(awning);
      const tex = makeSignTexture(sign, { bg: '#191a1b', fg: '#f5e6c4', accent: signColor ? '#' + new THREE.Color(signColor).getHexString() : '#c8442c', border: '#d6c39a', sub: signSub, w: 640, h: 192 });
      const planeW = Math.min(face === 'west' || face === 'east' ? d : w, 12) * 0.82;
      addSignPlane(tex, planeW, planeW * 0.3, face, x, 4.35, z, w, d, 0.1);
    }
    if (garage) {
      const doorMat = new THREE.MeshStandardMaterial({ color: 0xd7a327, roughness: 0.65, metalness: 0.15 });
      const door = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.4), doorMat);
      door.position.set(x, 2.25, z - d / 2 - 0.07); door.rotation.y = Math.PI;
      cityGroup.add(door);
      for (let i = 0; i < 6; i++) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.06), new THREE.MeshBasicMaterial({ color: 0x6e5113 }));
        line.position.set(x, 0.5 + i * 0.72, z - d / 2 - 0.08); line.rotation.y = Math.PI; cityGroup.add(line);
      }
      const tex = makeSignTexture('AUTO REPAIR', { bg: '#1a1c1e', fg: '#f4d58c', accent: '#d7a327', border: '#d7a327', sub: 'BODY · TOWING · 24H', w: 768, h: 224 });
      addSignPlane(tex, 10.5, 3.05, 'north', x, 6.9, z, w, d, 0.12);
    }
    return mesh;
  }

  // city streets (asphalt)
  const streetLines = [];
  function addStreet(x0, z0, x1, z1, width) {
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const len = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const mat = new THREE.MeshStandardMaterial({ map: cloneTex(asphaltTex, horiz ? len / 9 : width / 9, horiz ? width / 9 : len / 9), roughness: 0.92, color: 0xb4b4b4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, width), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.028, (z0 + z1) / 2);
    m.receiveShadow = true;
    cityGroup.add(m);
    // center lines
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xc7a23e, roughness: 0.85 });
    for (const off of [-0.14, 0.14]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? len : 0.1, horiz ? 0.1 : len), lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(horiz ? (x0 + x1) / 2 : (x0 + x1) / 2 + off, 0.04, horiz ? (z0 + z1) / 2 + off : (z0 + z1) / 2);
      cityGroup.add(line);
    }
  }
  addStreet(38, 25, 246, 25, 10);
  addStreet(38, 80, 246, 80, 10);
  addStreet(38, 135, 246, 135, 10);
  addStreet(70, -32, 70, 222, 10);
  addStreet(125, -32, 125, 222, 10);
  addStreet(180, -32, 180, 222, 10);

  // near city buildings
  const B = (x, z, w, d, h, style, extra = {}) => addBuilding({ x, z, w, d, h, style, seed: Math.round(x * 3 + z * 7 + h), ...extra });

  // Block A (next to the lot at x 33..45)
  B(56.5, -10, 21, 26, 19, 'brickRed', { sign: 'PAWN · LOANS', face: 'west', signColor: 0x9a2f25, waterTower: true });
  B(56, 13, 20, 12, 14, 'brickBrown', { sign: 'LIQUOR', face: 'west', signColor: 0x2c6b4f });
  // Block B
  B(90, -8, 24, 28, 27, 'beige', { sign: 'HOTEL', face: 'north', signColor: 0x8f2c2c });
  B(112, -6, 18, 30, 35, 'gray', { face: 'north' });
  // Block C
  B(145, -6, 24, 30, 40, 'glassBlue', { crown: true });
  B(167, 0, 16, 32, 25, 'brickBrown', { waterTower: true });
  // Block D
  B(202, -5, 26, 32, 31, 'beige', { sign: 'THE PALACE', face: 'north', signColor: 0x7a3a26 });
  B(226, -1, 16, 28, 23, 'brickRed', {});
  // Block E
  B(56.5, 47, 21, 26, 21, 'brickBrown', { sign: '24/7 DELI', face: 'west', signColor: 0x2b6b55, waterTower: true });
  B(56, 68, 20, 10, 13, 'beige', { face: 'west' });
  // Block F
  B(90, 49, 24, 28, 25, 'brickRed', { sign: 'DINER', face: 'north', signColor: 0xb03a2e });
  B(112, 62, 18, 20, 33, 'gray', { face: 'north' });
  // Block G - garage
  B(148, 55, 28, 36, 13, 'brickBrown', { garage: true, waterTower: true });
  // Block H
  B(202, 49, 24, 28, 29, 'glassDark', {});
  B(226, 60, 16, 22, 21, 'brickRed', {});
  // Block I
  B(56.5, 106, 21, 34, 27, 'beige', { sign: 'HOTEL', face: 'west', signColor: 0x7d2b2b, waterTower: true });
  B(56, 128, 20, 8, 15, 'brickRed', { face: 'west' });
  // Block J
  B(92, 106, 26, 30, 33, 'glassBlue', {});
  B(114, 112, 16, 26, 22, 'brickBrown', { waterTower: true });
  // Block K
  B(148, 106, 26, 32, 28, 'decoDark', {});
  B(148, 128, 26, 8, 16, 'beige', {});
  // Block L
  B(203, 106, 28, 32, 38, 'gray', { sign: 'LIBERTY BANK', face: 'north', signColor: 0x2e4b66 });
  B(227, 108, 14, 28, 20, 'brickRed', {});
  // Block M (z 140..200)
  B(56.5, 168, 21, 38, 23, 'brickRed', { sign: 'BAR', face: 'west', signColor: 0x7d2730, waterTower: true });
  B(97, 166, 28, 28, 37, 'glassBlue', {});
  B(112, 187, 14, 14, 17, 'brickBrown', {});
  B(148, 168, 26, 34, 27, 'beige', { sign: 'LAUNDROMAT', face: 'north', signColor: 0x3c5c8c });
  B(204, 168, 28, 34, 41, 'gray', {});
  B(226, 189, 14, 16, 19, 'brickBrown', {});
  // South promenade row (when player turns around)
  B(-48, 108, 26, 30, 25, 'brickRed', { sign: 'MOLLY WEE', face: 'north', signColor: 0x2c5942, waterTower: true });
  B(-17, 106, 26, 28, 31, 'beige', { sign: 'CASTLE GARDENS', face: 'north', signColor: 0x7a3a26 });
  B(6, 122, 16, 20, 19, 'brickBrown', { face: 'north' });

  // Lot next to block A: dumpsters, crates, barrels (mission 4 arena)
  {
    const dumpMat = new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.7, metalness: 0.25 });
    const dump = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.45, 1.35), dumpMat);
    dump.position.set(42.8, 0.78, -22.2); dump.rotation.y = 0.08; dump.castShadow = true; dump.receiveShadow = true; cityGroup.add(dump);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x1f3328, roughness: 0.7 }));
    lid.position.set(42.8, 1.52, -22.2); lid.rotation.y = 0.08; lid.rotation.x = -0.08; cityGroup.add(lid);
    colliders.push({ minX: 41.3, maxX: 44.3, minZ: -23.0, maxZ: -21.4, label: 'dumpster' });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x8a6a43, roughness: 0.9 });
    const crates = [[42.4, -8.2, 1.3, 1.2, 1.3, 0.15], [41.6, -7.0, 1.1, 1.0, 1.1, 0.4], [42.4, -8.3, 1.0, 0.9, 1.0, 0.15, 1.85], [35.4, -15.8, 1.3, 1.25, 1.3, 0.25], [36.7, -16.3, 1.1, 1.0, 1.1, -0.2]];
    for (const [cx, cz, cw, ch, cd, rot, cy = null] of crates) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), crateMat);
      c.position.set(cx, cy ? cy + ch / 2 : 0.04 + ch / 2, cz); c.rotation.y = rot; c.castShadow = true; c.receiveShadow = true; cityGroup.add(c);
      if (!cy) colliders.push({ minX: cx - cw * 0.65, maxX: cx + cw * 0.65, minZ: cz - cd * 0.65, maxZ: cz + cd * 0.65, label: 'crate' });
    }
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x3e5a66, roughness: 0.6, metalness: 0.45 });
    for (const [bx, bz] of [[37.4, -22.2], [38.4, -22.5], [37.9, -21.2]]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.15, 12), barrelMat);
      barrel.position.set(bx, 0.62, bz); barrel.castShadow = true; cityGroup.add(barrel);
    }
    colliders.push({ minX: 36.8, maxX: 39.0, minZ: -23.1, maxZ: -20.7, label: 'barrels' });
    // low chain fence posts along lot edge x=45? no, buildings are at x=46
    for (let z = -24; z <= 22; z += 4) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), ironMat);
      post.position.set(45.2, 0.74, z); cityGroup.add(post);
    }
  }

  // dumpsters & street props along city
  for (const [dx, dz, rot] of [[68.2, 16, 0], [123.2, 74, 0.1], [178.2, 40, 0]]) {
    const dump = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.2), new THREE.MeshStandardMaterial({ color: 0x36453e, roughness: 0.75, metalness: 0.2 }));
    dump.position.set(dx, 0.68, dz); dump.rotation.y = rot; dump.castShadow = true; cityGroup.add(dump);
    colliders.push({ minX: dx - 1.3, maxX: dx + 1.3, minZ: dz - 0.75, maxZ: dz + 0.75, label: 'dumpster' });
  }

  // city street lamps (simple, instanced poles + bulbs)
  {
    const lampPositions = [];
    for (let x = 50; x <= 235; x += 34) { lampPositions.push([x, 31.2]); lampPositions.push([x + 12, 18.8]); }
    for (let z = -20; z <= 200; z += 36) { lampPositions.push([65.2, z]); lampPositions.push([74.8, z + 12]); }
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 5.2, 6);
    const poleInst = new THREE.InstancedMesh(poleGeo, ironMat, lampPositions.length);
    const bulbGeo = new THREE.SphereGeometry(0.22, 8, 6);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
    const m = new THREE.Matrix4();
    lampPositions.forEach(([x, z], i) => {
      m.makeTranslation(x, 2.64, z); poleInst.setMatrixAt(i, m);
      m.makeTranslation(x, 5.35, z); bulbInst.setMatrixAt(i, m);
    });
    poleInst.castShadow = true;
    cityGroup.add(poleInst, bulbInst);
  }

  // -------------------------------------------------------------------------
  // Movement / collision helpers
  // -------------------------------------------------------------------------
  function nearestBridge(x, z) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < bridgeSamples.length; i++) {
      const s = bridgeSamples[i];
      const dx = x - s.x, dz = z - s.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        const lateral = dx * s.rx + dz * s.rz;
        const along = dx * s.tx + dz * s.tz;
        best = { index: i, distSq: d, dist: Math.sqrt(d), lateral, along, sample: s };
      }
    }
    return best;
  }

  function groundHeightAt(x, z) {
    if (z < -46) {
      const nb = nearestBridge(x, z);
      if (nb && nb.distSq < (WORLD.BRIDGE_HALF + 1.0) * (WORLD.BRIDGE_HALF + 1.0) && z < -51.5) return nb.sample.y;
    }
    if (x >= WORLD.PROM_X0 - 0.3 && x <= WORLD.PROM_X1 + 0.3 && z >= WORLD.PROM_Z0 - 0.3 && z <= WORLD.PROM_Z1 + 0.3) return 0.12;
    return 0.04;
  }

  function onBridge(x, z) {
    if (z > -50) return null;
    const nb = nearestBridge(x, z);
    if (nb && nb.dist < WORLD.BRIDGE_HALF) return nb;
    return null;
  }

  // Keep an entity inside walkable land / bridge corridor. Returns collision info.
  function constrainToWalkable(pos, radius = 0.45) {
    const hit = { hit: false, nx: 0, nz: 0 };
    const nb = nearestBridge(pos.x, pos.z);
    if (pos.z < -50.5 && nb.dist < WORLD.BRIDGE_HALF + 0.5) {
      // On the bridge: clamp to corridor
      const limit = WORLD.BRIDGE_HALF - 0.75 - radius * 0.35;
      if (Math.abs(nb.lateral) > limit) {
        const excess = nb.lateral - Math.sign(nb.lateral) * limit;
        pos.x -= nb.sample.rx * excess;
        pos.z -= nb.sample.rz * excess;
        hit.hit = true; hit.nx = -Math.sign(nb.lateral) * nb.sample.rx; hit.nz = -Math.sign(nb.lateral) * nb.sample.rz;
      }
      return hit;
    }
    // west boundary (water)
    if (pos.x < WORLD.LAND_MIN_X + radius) {
      pos.x = WORLD.LAND_MIN_X + radius; hit.hit = true; hit.nx = 1; hit.nz = 0;
    }
    if (pos.x > WORLD.LAND_MAX_X - radius) {
      pos.x = WORLD.LAND_MAX_X - radius; hit.hit = true; hit.nx = -1; hit.nz = 0;
    }
    if (pos.z > WORLD.LAND_MAX_Z - radius) {
      pos.z = WORLD.LAND_MAX_Z - radius; hit.hit = true; hit.nx = 0; hit.nz = -1;
    }
    const minZ = (pos.x < 12 ? WORLD.LAND_MIN_Z_PROM : WORLD.LAND_MIN_Z) + radius;
    if (pos.z < minZ) {
      pos.z = minZ; hit.hit = true; hit.nx = 0; hit.nz = 1;
    }
    return hit;
  }

  function resolveColliders(pos, radius, skipBridge = false) {
    let any = false;
    let nx = 0, nz = 0;
    for (let iter = 0; iter < 2; iter++) {
      for (const b of colliders) {
        if (pos.x + radius < b.minX || pos.x - radius > b.maxX || pos.z + radius < b.minZ || pos.z - radius > b.maxZ) continue;
        const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            dx /= d; dz /= d;
            const push = radius - d;
            pos.x += dx * push; pos.z += dz * push;
            nx += dx; nz += dz;
          } else {
            const l = pos.x - b.minX, r = b.maxX - pos.x, t = pos.z - b.minZ, bt = b.maxZ - pos.z;
            const mn = Math.min(l, r, t, bt);
            if (mn === l) { pos.x = b.minX - radius; nx -= 1; }
            else if (mn === r) { pos.x = b.maxX + radius; nx += 1; }
            else if (mn === t) { pos.z = b.minZ - radius; nz -= 1; }
            else { pos.z = b.maxZ + radius; nz += 1; }
          }
          any = true;
        }
      }
      if (!any) break;
    }
    if (any) {
      const l = Math.hypot(nx, nz) || 1;
      return { hit: true, nx: nx / l, nz: nz / l };
    }
    return { hit: false, nx: 0, nz: 0 };
  }

  // Point inside building footprint (for camera collision or spawn checks)
  function isBlocked(x, z, radius = 0.5) {
    for (const b of colliders) {
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) return true;
    }
    return false;
  }

  // Combine road + bridge for traffic and police spawn path
  const trafficSamples = [...roadSamples, ...bridgeSamples.slice(2)];
  let trafficDist = 0;
  for (const s of trafficSamples) { trafficDist += 0; }
  // recompute cumulative dist over combined path
  {
    let d = 0;
    for (let i = 0; i < trafficSamples.length; i++) {
      if (i > 0) {
        const a = trafficSamples[i - 1], b = trafficSamples[i];
        d += Math.hypot(b.x - a.x, b.z - a.z);
      }
      trafficSamples[i] = { ...trafficSamples[i], cdist: d };
    }
    trafficSamples.total = d;
  }
  function sampleTrafficAt(t) {
    const total = trafficSamples.total;
    const target = clamp(t, 0, 1) * total;
    let lo = 0, hi = trafficSamples.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (trafficSamples[mid].cdist < target) lo = mid; else hi = mid;
    }
    const a = trafficSamples[lo], b = trafficSamples[hi];
    const span = b.cdist - a.cdist || 1;
    const k = clamp((target - a.cdist) / span, 0, 1);
    const tx = lerp(a.tx, b.tx, k), tz = lerp(a.tz, b.tz, k);
    const tl = Math.hypot(tx, tz) || 1;
    return {
      x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
      tx: tx / tl, tz: tz / tl, rx: -tz / tl, rz: tx / tl,
    };
  }

  // update animated elements
  const tmpV = new THREE.Vector3();
  function update(dt, time, camera, focusPos) {
    skyMat.uniforms.uTime.value = time;
    waterMat.uniforms.uTime.value = time;
    if (camera) sky.position.copy(camera.position);
    if (focusPos) {
      const fx = Math.round(focusPos.x / 4) * 4, fz = Math.round(focusPos.z / 4) * 4;
      sun.target.position.set(fx, 0, fz);
      sun.position.set(fx + sunOffset.x, sunOffset.y, fz + sunOffset.z);
    }
    for (const fn of animated) fn(dt, time);
    for (const b of birds) {
      const u = b.userData;
      const a = time * u.speed + u.phase;
      b.position.set(u.cx + Math.cos(a) * u.radius, u.y + Math.sin(a * 2.3) * 1.2, u.cz + Math.sin(a) * u.radius * 0.6);
      b.rotation.y = -a;
      const flap = Math.sin(time * 5 + u.phase * 3) * 0.45;
      u.wl.rotation.z = flap; u.wr.rotation.z = -flap;
    }
  }

  return {
    colliders, roadSamples, bridgeSamples, trafficSamples, sampleTrafficAt, groundHeightAt, nearestBridge, onBridge,
    constrainToWalkable, resolveColliders, isBlocked, update, sun, sunOffset, checkerTex, stoneMat, stonePlainMat, ironMat,
    makeSignTexture, makeTransparentTextTexture, darkSteelMat,
  };
}
