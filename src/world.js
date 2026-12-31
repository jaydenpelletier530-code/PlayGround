import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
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
  // Accessible waterfront district on the far side of Northwood Bridge.
  FAR: { minX: -132, maxX: 44, minZ: -412, maxZ: -270, y: 0.2 },
  // Hot-dog cart moved inland, away from the fishing spot on the waterfront.
  HOTDOG: { x: -11, z: -42.8 },
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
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
      // Wind triangles so the ribbon surface faces up (counter-clockwise from above).
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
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
  let setLibertyNews = () => {};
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
  // Water — planar-reflection ocean: layered wind-driven swell, rich analytic
  // normal detail, Fresnel sky/scene reflection, backlit crest scatter, sun
  // glitter, breaking whitecaps, lapping shore foam and horizon-matched haze.
  // -------------------------------------------------------------------------
  const waterShader = {
    name: 'ShoreLeaveWater',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uSunDir: { value: sunVisualDir },
      uDebug: { value: 0 },
    },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      uniform float uTime;
      varying vec4 vReflectCoord;
      varying vec3 vWorld;
      varying vec3 vFlatWorld;

      // Long open-water swell for silhouettes; shading normals come from the
      // fragment wave field so the surface reads as a moving body of water.
      float swellDisp(vec2 p, float t) {
        float d = 0.0;
        d += sin(dot(p, vec2(0.040, 0.031)) + t * 0.52) * 0.150;
        d += sin(dot(p, vec2(-0.063, 0.041)) + t * 0.74 + 1.7) * 0.105;
        d += sin(dot(p, vec2(0.034, -0.079)) + t * 0.96 + 4.1) * 0.060;
        d += sin(dot(p, vec2(0.108, 0.075)) + t * 1.28 + 2.3) * 0.026;
        return d;
      }

      void main() {
        vec4 basePos = modelMatrix * vec4(position, 1.0);
        vec3 wp = basePos.xyz;
        wp.y += swellDisp(wp.xz, uTime);
        vWorld = wp;
        vFlatWorld = basePos.xyz;
        vReflectCoord = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uDebug;
      varying vec4 vReflectCoord;
      varying vec3 vWorld;
      varying vec3 vFlatWorld;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm3(vec2 p) {
        float v = 0.0, a = 0.55;
        for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; }
        return v;
      }

      // Multi-band wind sea: returns surface height + analytic normal slope.
      // High frequencies fade with distance to avoid shimmer on the horizon.
      float seaWaves(vec2 p, float t, float dist, out vec2 grad) {
        vec2 w = p + 3.4 * vec2(sin(p.y * 0.038 + t * 0.19), cos(p.x * 0.034 - t * 0.16));
        float gust = 0.66 + 0.56 * vnoise(p * 0.043 + vec2(t * 0.025, -t * 0.02));
        grad = vec2(0.0);
        float h = 0.0;
        float fade, ph;
        vec2 d;
        #define WAVE(dx, dz, fr, sl, sp, off, ha) \
          fade = 1.0 / (1.0 + dist * fr * 0.12); \
          fade *= fade; \
          d = normalize(vec2(dx, dz)); \
          ph = dot(w, d) * fr + t * sp + off; \
          grad += d * (cos(ph) * sl * gust * fade); \
          h += sin(ph) * ha * fade;
        WAVE(0.78, 0.63, 0.045, 0.050, 0.50, 0.0, 0.62)
        WAVE(0.60, 0.80, 0.074, 0.042, 0.72, 1.3, 0.42)
        WAVE(0.93, 0.36, 0.118, 0.036, 0.94, 3.1, 0.26)
        WAVE(0.39, 0.92, 0.183, 0.030, 1.18, 5.2, 0.16)
        WAVE(0.84, -0.54, 0.287, 0.024, 1.42, 2.4, 0.09)
        WAVE(-0.34, 0.94, 0.463, 0.019, 1.72, 0.9, 0.05)
        WAVE(0.72, 0.69, 0.771, 0.015, 2.05, 4.4, 0.03)
        WAVE(0.45, -0.89, 1.270, 0.011, 2.55, 1.8, 0.018)
        WAVE(0.88, 0.47, 2.110, 0.008, 3.30, 3.6, 0.010)
        WAVE(0.20, 0.98, 3.420, 0.006, 4.10, 5.0, 0.006)
        #undef WAVE
        return h;
      }

      // Approximate shoreline distance (water outside both land masses).
      float sdBox(vec2 p, vec2 c, vec2 b) {
        vec2 d = abs(p - c) - b;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      }
      float landDistance(vec2 p) {
        float mainLand = sdBox(p, vec2(91.0, 86.5), vec2(155.0, 141.5));
        float northwood = sdBox(p, vec2(-44.0, -341.0), vec2(88.0, 71.0));
        return min(mainLand, northwood);
      }

      void main() {
        vec2 p = vFlatWorld.xz;
        float t = uTime;
        vec3 toCam = cameraPosition - vWorld;
        float dist = length(toCam);
        vec3 vdir = toCam / max(dist, 0.0001);
        vec3 sdir = normalize(uSunDir);

        // --- Surface normal from multi-scale wave field + fine capillary ripples
        vec2 g;
        float h = seaWaves(p, t, dist, g);
        float microFade = 1.0 / (1.0 + dist * 0.055);
        vec2 micro = vec2(
          cos(dot(p, vec2(3.10, 1.70)) + t * 3.7) + 0.55 * cos(dot(p, vec2(-2.30, 3.40)) - t * 3.1),
          cos(dot(p, vec2(-2.10, 3.30)) - t * 3.3) + 0.55 * cos(dot(p, vec2(3.50, -2.40)) + t * 3.9)
        ) * 0.014 * microFade;
        vec2 wind = normalize(vec2(0.78, 0.63));
        float streakPh = dot(p, vec2(-wind.y, wind.x)) * 1.45 + dot(p, wind) * 0.30 + t * 2.3;
        vec2 streak = vec2(-wind.y, wind.x) * cos(streakPh) * 0.013 * microFade;
        vec2 slope = g + micro + streak;
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        float ndv = clamp(dot(n, vdir), 0.0, 1.0);

        // --- Fresnel reflectance (Schlick, water F0 = 0.02)
        float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
        fres = clamp(fres, 0.02, 0.95);

        // --- Planar reflection of the real skyline / bridge / sky, blurred and
        //     stretched vertically like a roughened water surface
        vec2 ruv = vReflectCoord.xy / max(vReflectCoord.w, 0.0001);
        vec3 nView = normalize((viewMatrix * vec4(n, 0.0)).xyz);
        float distortAmt = (0.050 + 0.075 * pow(1.0 - ndv, 1.5)) / (1.0 + dist * 0.004);
        vec2 distort = vec2(nView.x, nView.y * 0.78) * distortAmt;
        vec2 baseUv = ruv + distort;
        float smear = 0.0014 + 0.0040 * smoothstep(20.0, 220.0, dist);
        float chroma = 0.0006 + 0.0012 * smoothstep(40.0, 260.0, dist);
        vec3 refl = texture2D(tDiffuse, clamp(baseUv, vec2(0.002), vec2(0.998))).rgb * 0.68;
        refl += texture2D(tDiffuse, clamp(baseUv + vec2(chroma, smear), vec2(0.002), vec2(0.998))).rgb * 0.18;
        refl += texture2D(tDiffuse, clamp(baseUv - vec2(chroma * 0.6, smear * 0.8), vec2(0.002), vec2(0.998))).rgb * 0.14;
        refl *= vec3(0.96, 0.99, 1.02);

        // --- Water body colour: depth gradient, shallow shelf, sky ambient and
        //     warm sub-surface scatter through backlit crests
        float shore = landDistance(p);
        float shallow = 1.0 - smoothstep(0.0, 17.0, shore);
        float hN = clamp(h * 0.42 + 0.5, 0.0, 1.0);
        vec3 deepCol = vec3(0.012, 0.050, 0.082);
        vec3 midCol = vec3(0.032, 0.122, 0.152);
        vec3 shallowCol = vec3(0.070, 0.205, 0.185);
        vec3 body = mix(deepCol, midCol, 0.22 + 0.55 * smoothstep(0.15, 0.9, hN));
        body = mix(body, shallowCol, shallow * 0.62);
        body += vec3(0.022, 0.050, 0.066) * (0.35 + 0.65 * n.y);
        float back = pow(max(dot(vdir, -sdir), 0.0), 2.5);
        float crest = smoothstep(0.32, 0.95, hN);
        body += vec3(0.115, 0.165, 0.085) * back * (0.22 + 0.78 * crest);

        vec3 col = mix(body, refl, fres);

        // --- Sharp sun glitter path + surface sparkle
        vec3 rdir = reflect(-vdir, n);
        float sdot = max(dot(rdir, sdir), 0.0);
        float glintN = fbm3(p * 1.45 + vec2(t * 0.80, -t * 0.60));
        float glintS = vnoise(p * 4.4 - vec2(t * 1.15, t * 0.85));
        float spec = pow(sdot, 900.0) * 4.2 + pow(sdot, 180.0) * 0.55 + pow(sdot, 24.0) * 0.060;
        spec *= 0.35 + 1.05 * glintN + 0.55 * glintS;
        col += vec3(1.0, 0.82, 0.58) * spec * 0.60;
        float spark2 = pow(vnoise(p * 3.9 + vec2(t * 0.85, -t * 0.60)) * (0.55 + 0.45 * glintS), 6.0);
        col += vec3(1.0, 0.90, 0.72) * spark2 * pow(sdot, 3.0) * 0.85 * (1.0 - smoothstep(35.0, 150.0, dist));

        // --- Breaking whitecaps + lapping shoreline foam
        float foamN = fbm3(p * 0.56 + vec2(t * 0.19, -t * 0.13)) * 0.64 + vnoise(p * 1.95 - vec2(t * 0.36, t * 0.26)) * 0.36;
        float slopeLen = length(slope);
        float caps = smoothstep(0.155, 0.30, slopeLen + (foamN - 0.5) * 0.06) * smoothstep(0.44, 0.75, foamN);
        caps *= (0.35 + 0.65 * smoothstep(0.52, 1.0, hN)) * (1.0 - smoothstep(120.0, 420.0, dist)) * 0.55;
        float lapPhase = shore * 0.62 - t * 1.25 + (foamN - 0.5) * 3.0;
        float lap = 0.5 + 0.5 * sin(lapPhase);
        float edgeBand = 1.0 - smoothstep(0.0, 1.15 + foamN * 2.3, shore);
        edgeBand = pow(edgeBand, 1.25) * (0.30 + 0.70 * smoothstep(0.22, 0.85, lap * (0.58 + 0.70 * foamN)));
        float lineD = shore - (1.9 + 1.3 * foamN + 0.55 * sin(t * 0.85 + shore * 0.8));
        float foamLine = smoothstep(0.45, 0.0, abs(lineD)) * smoothstep(0.44, 0.76, foamN) * (1.0 - edgeBand) * 0.42;
        float foam = clamp(edgeBand * 0.90 + foamLine + caps, 0.0, 1.0);
        vec3 foamCol = vec3(0.86, 0.90, 0.88) * (0.80 + 0.20 * max(dot(n, sdir), 0.0));
        foamCol += vec3(0.14, 0.075, 0.03) * back * 0.4;
        col = mix(col, foamCol, foam);

        // --- Atmospheric haze matched to the golden-hour sky horizon
        vec2 hDir = normalize(toCam.xz + vec2(0.0001));
        float sunAlign = max(dot(hDir, normalize(sdir.xz)), 0.0);
        vec3 horizon = vec3(0.92, 0.85, 0.71);
        horizon += vec3(0.32, 0.19, 0.10) * pow(sunAlign, 4.0);
        horizon += vec3(0.25, 0.18, 0.10) * pow(sunAlign, 24.0);
        float hazeT = smoothstep(110.0, 760.0, dist);
        col = mix(col, horizon, hazeT * 0.96);

        if (uDebug > 0.5) col = refl;
        gl_FragColor = vec4(col, 1.0);
      }`,
  };
  const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const water = new Reflector(new THREE.PlaneGeometry(1800, 1800, 48, 48), {
    shader: waterShader,
    textureWidth: 384,
    textureHeight: 216,
    clipBias: 0.003,
    multisample: 0,
  });
  water.material.toneMapped = false;
  const waterMat = water.material;
  // The planar reflection re-renders the whole scene, so update it every other
  // frame (every third on touch devices) instead of every single frame. The
  // previous reflection texture is reused in between, which is imperceptible
  // at speed but saves a full scene render pass.
  {
    const baseBeforeRender = water.onBeforeRender;
    let reflectTick = 0;
    water.onBeforeRender = function (renderer, scene, camera) {
      const interval = IS_TOUCH ? 3 : 2;
      const shouldUpdate = reflectTick % interval === 0;
      reflectTick++;
      if (!shouldUpdate) return;
      baseBeforeRender.call(this, renderer, scene, camera);
    };
  }
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.42, -240);
  water.renderOrder = -5;
  water.frustumCulled = false;
  scene.add(water);

  // Underside of the sea surface, seen when the camera is submerged.
  // Facing down so it is invisible from above; animated ripples/caustics.
  const waterUnderMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    side: THREE.FrontSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz * 0.16;
        float w1 = sin(p.x * 1.9 + uTime * 1.15) * sin(p.y * 1.6 - uTime * 0.85);
        float w2 = sin((p.x + p.y) * 3.2 + uTime * 1.4);
        float w3 = sin((p.x - p.y) * 5.4 - uTime * 1.9);
        float ripple = w1 * 0.55 + w2 * 0.28 + w3 * 0.17;
        float caust = smoothstep(0.18, 0.85, ripple * 0.5 + 0.5);
        vec3 deep = vec3(0.035, 0.24, 0.33);
        vec3 bright = vec3(0.48, 0.82, 0.86);
        vec3 col = mix(deep, bright, caust * 0.78);
        // soft refracted sun glare
        float glow = max(0.0, 1.0 - length(p * 0.07 - vec2(-0.35, -0.55)) * 0.9);
        col += vec3(0.80, 0.95, 0.92) * pow(glow, 3.0) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const waterUnder = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800, 1, 1), waterUnderMat);
  waterUnder.rotation.x = Math.PI / 2;
  waterUnder.position.set(0, -0.405, -240);
  waterUnder.renderOrder = 4;
  waterUnder.frustumCulled = false;
  waterUnder.visible = false;
  scene.add(waterUnder);

  // -------------------------------------------------------------------------
  // Lights
  // -------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x6d5a45, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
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
    [58, 0, -52], [42, 0, -97], [26, 0, -142], [10, 0, -186], [-6, 0, -231], [-22, 0, -276],
  ], 160);
  // Smooth arch: gentle climb, long flat crown between the towers, gradual descent to the far shore (no bumps).
  for (const s of bridgeSamples) {
    const arch = smoothstep(0.035, 0.235, s.u) - smoothstep(0.76, 0.965, s.u);
    s.y = 0.05 + 0.15 * smoothstep(0.94, 0.995, s.u) + 7.0 * arch;
  }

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
  const bBottomMat = new THREE.MeshStandardMaterial({ color: 0x5d5449, roughness: 0.95, side: THREE.DoubleSide });
  const bBottom = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, 0, 15.6, -0.55, 6), bBottomMat);
  bBottom.receiveShadow = true;
  bridgeGroup.add(bBottom);

  // Steel edge girders carried under the deck edges
  {
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), darkSteelMat, (bridgeSamples.length - 1) * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const dir = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < bridgeSamples.length - 1; i++) {
      const a = bridgeSamples[i], b = bridgeSamples[i + 1];
      dir.set(b.x - a.x, b.y - a.y, b.z - a.z);
      const len = dir.length() + 0.06;
      dir.normalize();
      q.setFromUnitVectors(Z_AXIS, dir);
      for (const side of [-1, 1]) {
        p.set((a.x + b.x) / 2 + a.rx * side * 5.94, (a.y + b.y) / 2 - 0.46, (a.z + b.z) / 2 + a.rz * side * 5.94);
        sc.set(0.44, 0.98, len);
        m.compose(p, q, sc);
        inst.setMatrixAt(n++, m);
      }
    }
    inst.castShadow = true;
    bridgeGroup.add(inst);
  }

  for (const side of [-1, 1]) {
    // raised concrete sidewalk + stone curb
    const walk = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 6.72, 2.05, 0.13, 2.05), concreteSideMat);
    walk.receiveShadow = true;
    bridgeGroup.add(walk);
    const curb = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 5.74, 0.24, 0.15, 2), stonePlainMat);
    curb.receiveShadow = true;
    bridgeGroup.add(curb);
    // stone fascia
    const fascia = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 7.72, 0.3, 0.35, 2), stonePlainMat);
    bridgeGroup.add(fascia);
    // solid white edge line
    const edge = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 5.04, 0.11, 0.036, 2), whiteLineMat);
    bridgeGroup.add(edge);
    // double yellow centre line
    const center = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 0.19, 0.1, 0.036, 2), yellowLineMat);
    bridgeGroup.add(center);
  }

  // dashed lane dividers (two lanes in each direction)
  {
    const dashes = [];
    for (let i = 5; i < bridgeSamples.length - 6; i += 4) dashes.push(i);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.022, 2.35), whiteLineMat, dashes.length * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    const dir = new THREE.Vector3();
    let n = 0;
    for (const i of dashes) {
      const a = bridgeSamples[i], b = bridgeSamples[i + 1];
      dir.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
      q.setFromUnitVectors(Z_AXIS, dir);
      for (const side of [-1, 1]) {
        p.set(a.x + a.rx * side * 2.72, a.y + 0.04, a.z + a.rz * side * 2.72);
        m.compose(p, q, sc);
        inst.setMatrixAt(n++, m);
      }
    }
    bridgeGroup.add(inst);
  }

  // expansion joints across the deck
  {
    const joints = [];
    for (let i = 14; i < bridgeSamples.length - 10; i += 18) joints.push(i);
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.9 });
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(10.9, 0.016, 0.17), jointMat, joints.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const i of joints) {
      const s = bridgeSamples[i];
      q.setFromAxisAngle(Y_AXIS, Math.atan2(s.tx, s.tz));
      p.set(s.x, s.y + 0.032, s.z);
      m.compose(p, q, sc);
      inst.setMatrixAt(n++, m);
    }
    bridgeGroup.add(inst);
  }

  // bridge stone towers
  const TOWER_BASE = -1.5;
  const TOWER_TOP_WORLD = 57.2;
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3a24, emissive: 0xff2a12, emissiveIntensity: 2.2, roughness: 0.4 });
  animated.push((dt, time) => { beaconMat.emissiveIntensity = 1.2 + 2.2 * (0.5 + 0.5 * Math.sin(time * 2.4)); });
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
    // Underwater footing: carries the pier down into the sea bed so it does
    // not look like it floats when seen from below while diving.
    const footing = new THREE.Mesh(new THREE.BoxGeometry(17.2, 17, 6.4), mat);
    footing.position.set(0, -8.6, 0);
    footing.receiveShadow = true;
    g.add(footing);
    // buttresses
    for (const sx of [-1, 1]) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 52, 6.0), mat);
      b1.position.set(sx * 8.9, 26, 0); b1.castShadow = true; g.add(b1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 8, 6.8), mat);
      b2.position.set(sx * 9.0, 4, 0); b2.castShadow = true; g.add(b2);
      // sloped step-backs on the buttress faces
      for (const sy of [18, 34, 46]) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.55, 6.25), stonePlainMat);
        step.position.set(sx * 8.92, sy, 0); step.castShadow = true; g.add(step);
      }
    }
    // vertical pilasters on the main faces
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, 46, 0.42), mat);
        pil.position.set(sx * 8.08, 25, sz * 2.42); pil.castShadow = true; g.add(pil);
        const pilCap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.6), stonePlainMat);
        pilCap.position.set(sx * 8.08, 48.3, sz * 2.46); g.add(pilCap);
      }
    }
    // horizontal string courses above the arches
    for (const by of [40.6, 47.6, 51.2]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(18.15, 0.5, 5.55), stonePlainMat);
      band.position.set(0, by, 0); band.castShadow = true; g.add(band);
    }
    // dark keystones crowning the two arch openings
    for (const cx of [-4.05, 4.05]) {
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 5.0), stonePlainMat);
      key.position.set(cx, 36.6, 0); g.add(key);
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
      // red aviation beacon on every pinnacle
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), beaconMat);
      beacon.position.set(sx * 7.2, 65.25, sz * 2.05); g.add(beacon);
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
    // Abutment blocks flank the approach beyond the sidewalks so they never cross the roadway.
    for (const side of [-1, 1]) {
      const anch = new THREE.Mesh(new THREE.BoxGeometry(7.6, 6.4, 10), stoneMat);
      anch.position.set(b.x + b.rx * side * 13.2, b.y - 3.0, b.z + b.rz * side * 13.2);
      anch.rotation.y = Math.atan2(b.tx, b.tz);
      anch.castShadow = true; anch.receiveShadow = true;
      bridgeGroup.add(anch);
    }
    // low parapet walls flanking the approach, behind the sidewalks
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 9.2), stoneMat);
      wall.position.set(b.x + b.rx * side * 8.7, b.y + 1.0, b.z + b.rz * side * 8.7);
      wall.rotation.y = Math.atan2(b.tx, b.tz);
      wall.castShadow = true; wall.receiveShadow = true;
      bridgeGroup.add(wall);
      const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 9.4), stonePlainMat);
      wallCap.position.set(b.x + b.rx * side * 8.7, b.y + 1.58, b.z + b.rz * side * 8.7);
      wallCap.rotation.y = Math.atan2(b.tx, b.tz);
      bridgeGroup.add(wallCap);
    }
  }

  // railing plinth strip under the balustrade posts
  for (const side of [-1, 1]) {
    const plinth = new THREE.Mesh(makeRibbonGeometry(bridgeSamples, side * 7.58, 0.46, 0.26, 2), stonePlainMat);
    plinth.receiveShadow = true;
    bridgeGroup.add(plinth);
  }

  // stone gateway piers with warm lanterns at the city entrance
  const bridgeLampMat = new THREE.MeshStandardMaterial({ color: 0xffe6b8, emissive: 0xffc477, emissiveIntensity: 2.8, roughness: 0.4 });
  {
    const b = bridgeAt(0.052);
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const pierX = b.x + b.rx * side * 9.2, pierZ = b.z + b.rz * side * 9.2;
      g.position.set(pierX, 0, pierZ);
      g.rotation.y = Math.atan2(b.tx, b.tz);
      colliders.push({ minX: pierX - 1.75, maxX: pierX + 1.75, minZ: pierZ - 1.75, maxZ: pierZ + 1.75, label: 'bridge pier' });
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.4, 2.8), stoneMat);
      shaft.position.y = 1.2; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.6, 3.3), stonePlainMat);
      plinth.position.y = 2.0; g.add(plinth);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.44, 3.35), stonePlainMat);
      cornice.position.y = 4.55; cornice.castShadow = true; g.add(cornice);
      const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.3, 2.95), stonePlainMat);
      cornice2.position.y = 4.92; g.add(cornice2);
      const pyramid = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.25, 4), stoneMat);
      pyramid.position.y = 5.68; pyramid.rotation.y = Math.PI / 4; pyramid.castShadow = true; g.add(pyramid);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.5, 8), ironMat);
      neck.position.y = 6.5; g.add(neck);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), bridgeLampMat);
      lantern.position.y = 7.0; g.add(lantern);
      const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 8), ironMat);
      capTop.position.y = 7.55; g.add(capTop);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), ironMat);
      finial.position.y = 7.86; g.add(finial);
      // recessed relief panels on the two road-facing sides
      for (const rz of [0, Math.PI]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.9, 0.12), stonePlainMat);
        panel.position.set(0, 3.35, 0); panel.rotation.y = rz; panel.translateZ(1.38); g.add(panel);
        const inset = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.3, 0.14), stoneMat);
        inset.position.set(0, 3.35, 0); inset.rotation.y = rz; inset.translateZ(1.39); g.add(inset);
      }
      bridgeGroup.add(g);
    }
  }

  // ornate street lanterns along both sidewalks
  {
    const lampSamples = [];
    for (let i = 12; i < bridgeSamples.length - 10; i += 12) lampSamples.push(bridgeSamples[i]);
    const count = lampSamples.length * 2;
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.12, 4.6, 7), ironMat, count);
    const collarInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.1, 0.24, 7), ironMat, count);
    const lanternInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.29, 0.5, 6), bridgeLampMat, count);
    const capInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.36, 0.34, 6), ironMat, count);
    const finialInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), ironMat, count);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const s of lampSamples) {
      for (const side of [-1, 1]) {
        const x = s.x + s.rx * side * 7.28, z = s.z + s.rz * side * 7.28, y = s.y + 0.13;
        m.makeTranslation(x, y + 2.3, z); poleInst.setMatrixAt(n, m);
        m.makeTranslation(x, y + 4.68, z); collarInst.setMatrixAt(n, m);
        m.makeTranslation(x, y + 4.98, z); lanternInst.setMatrixAt(n, m);
        m.makeTranslation(x, y + 5.42, z); capInst.setMatrixAt(n, m);
        m.makeTranslation(x, y + 5.66, z); finialInst.setMatrixAt(n, m);
        n++;
      }
    }
    poleInst.castShadow = true;
    bridgeGroup.add(poleInst, collarInst, lanternInst, capInst, finialInst);
  }

  // final cap on every balustrade post
  {
    const posts = [];
    for (let i = 4; i < bridgeSamples.length - 3; i += 3) posts.push(bridgeSamples[i]);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), stonePlainMat, posts.length * 2);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const s of posts) {
      for (const side of [-1, 1]) {
        m.makeTranslation(s.x + s.rx * side * 7.58, s.y + 1.31, s.z + s.rz * side * 7.58);
        inst.setMatrixAt(n++, m);
      }
    }
    bridgeGroup.add(inst);
  }

  // The span is fully open: the far end crosses onto the Northwood waterfront.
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
  colliders.push({ minX: -64.0, maxX: 8.2, minZ: -54.15, maxZ: -53.35, label: 'balustrade' });
  colliders.push({ minX: -64.15, maxX: -63.35, minZ: -54.0, maxZ: 84.0, label: 'balustrade' });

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
  function addLamp(x, z, lit = false, yBase = 0.12) {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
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
    // Les lanternes restent emissives ; on n'ajoute pas de PointLight par lampadaire
    // (chaque lumière supplémentaire ralentit tous les shaders de la scène).
    propGroup.add(g);
    colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, label: 'lamp' });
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

  // ---- Detailed street trees ------------------------------------------------
  // Shared unit geometries: trees are assembled from bent trunk segments, a
  // root flare, main limbs + twigs, and layered leaf clusters that are merged
  // into a handful of meshes per tree (one per foliage tone).
  const TREE = {
    flare: new THREE.CylinderGeometry(0.5, 1, 1, 9),
    trunk: new THREE.CylinderGeometry(0.72, 1, 1, 8),
    branch: new THREE.CylinderGeometry(0.38, 1, 1, 6),
    leafLo: new THREE.IcosahedronGeometry(1, 1),
    leafHi: new THREE.IcosahedronGeometry(1, 2),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  const treeBarkMat = new THREE.MeshStandardMaterial({ color: 0x5a4531, roughness: 0.95 });
  const treeSoilMat = new THREE.MeshStandardMaterial({ color: 0x392d22, roughness: 1 });
  const treePitMat = new THREE.MeshStandardMaterial({ color: 0x8b8374, roughness: 0.88 });
  const leafGreenMats = [0x3a4d22, 0x53652e, 0x6e7d39, 0x8a9143].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  const leafAutumnMats = [0x8d4c22, 0xb06427, 0xc98633, 0xdfb04f].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  const _te = new THREE.Euler(), _tq = new THREE.Quaternion(), _tp = new THREE.Vector3(), _ts = new THREE.Vector3(), _tm = new THREE.Matrix4(), _td = new THREE.Vector3();
  function placedGeo(geo, x, y, z, ry, sx, sy, sz) {
    const c = geo.clone();
    _tq.setFromEuler(_te.set(0, ry, 0));
    _tm.compose(_tp.set(x, y, z), _tq, _ts.set(sx, sy, sz));
    c.applyMatrix4(_tm);
    return c;
  }
  function limbGeo(geo, ax, ay, az, bx, by, bz, r) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    _td.set(dx / len, dy / len, dz / len);
    _tq.setFromUnitVectors(Y_AXIS, _td);
    _tm.compose(_tp.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _tq, _ts.set(r, len, r));
    const c = geo.clone();
    c.applyMatrix4(_tm);
    return c;
  }
  function addTree(x, z, scale = 1, autumn = 0, yBase = 0.12) {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rng() * Math.PI * 2;

    // soil bed with a stone kerb
    const soil = new THREE.Mesh(TREE.box, treeSoilMat);
    soil.position.y = 0.03; soil.scale.set(1.9, 0.06, 1.9); soil.receiveShadow = true; g.add(soil);
    const kerb = [];
    for (const [dx, dz, w, d] of [[0, -0.97, 2.08, 0.15], [0, 0.97, 2.08, 0.15], [-0.97, 0, 0.15, 1.8], [0.97, 0, 0.15, 1.8]]) {
      kerb.push(placedGeo(TREE.box, dx, 0.06, dz, 0, w, 0.13, d));
    }
    const kerbMesh = new THREE.Mesh(mergeGeometries(kerb, false), treePitMat);
    kerbMesh.receiveShadow = true; g.add(kerbMesh);

    // trunk: flared root collar + gently bending segments
    const wood = [];
    wood.push(limbGeo(TREE.flare, 0, 0.0, 0, 0, 0.82, 0, 0.68));
    const trunkPts = [[0, 0.02, 0], [0.07, 0.9, 0.03], [-0.05, 2.05, 0.06], [0.06, 3.1, -0.01], [0.14, 4.05, 0.05]];
    const trunkR = [0.45, 0.37, 0.3, 0.225];
    for (let i = 0; i < trunkPts.length - 1; i++) {
      const a = trunkPts[i], b = trunkPts[i + 1];
      wood.push(limbGeo(TREE.trunk, a[0], a[1], a[2], b[0], b[1], b[2], trunkR[i]));
    }
    // main limbs plus secondary twigs reaching up into the crown
    const branchSpecs = [
      [2.3, 0.35, 2.15, 1.15, 0.16], [2.7, 2.5, 2.3, 1.05, 0.17], [2.95, 4.5, 2.05, 1.25, 0.15],
      [3.3, 1.45, 1.95, 1.3, 0.14], [3.5, 5.35, 1.9, 1.25, 0.13], [3.75, 3.4, 1.6, 1.4, 0.12],
    ];
    for (const [fy, ang, out, up, r] of branchSpecs) {
      const bx = Math.cos(ang) * out, bz = Math.sin(ang) * out;
      wood.push(limbGeo(TREE.branch, 0.02, fy, 0.02, bx, fy + up, bz, r));
      const bx2 = bx * 0.58 + Math.cos(ang + 0.85) * 0.6, bz2 = bz * 0.58 + Math.sin(ang + 0.85) * 0.6;
      wood.push(limbGeo(TREE.branch, bx * 0.56, fy + up * 0.56, bz * 0.56, bx2, fy + up + 0.6, bz2, r * 0.48));
    }
    const trunkMesh = new THREE.Mesh(mergeGeometries(wood, false), treeBarkMat);
    trunkMesh.castShadow = true; trunkMesh.receiveShadow = true;
    g.add(trunkMesh);

    // layered crown: top dome, upper ring, wide mid ring, drooping skirt
    const canopy = new THREE.Group();
    g.add(canopy);
    const mats = autumn ? leafAutumnMats : leafGreenMats;
    const buckets = mats.map(() => []);
    function clump(cx, cy, cz, r, hi, ci) {
      const geo = (hi ? TREE.leafHi : TREE.leafLo).clone();
      _tq.setFromEuler(_te.set((rng() - 0.5) * 0.7, rng() * 6.28, (rng() - 0.5) * 0.7));
      _tm.compose(
        _tp.set(cx, cy, cz), _tq,
        _ts.set(r * (0.94 + rng() * 0.16), r * (0.74 + rng() * 0.14), r * (0.94 + rng() * 0.16)),
      );
      geo.applyMatrix4(_tm);
      buckets[ci % mats.length].push(geo);
    }
    clump(0.12, 6.25, 0.02, 2.0, true, 0);
    clump(0.72, 6.85, 0.3, 1.3, false, 1);
    clump(-0.62, 6.7, -0.35, 1.25, false, 2);
    clump(0.0, 7.0, -0.5, 1.2, false, 3);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.35;
      const rad = 1.5 + rng() * 0.45;
      clump(Math.cos(a) * rad, 5.65 + rng() * 0.6, Math.sin(a) * rad, 1.2 + rng() * 0.3, false, 1 + i);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.9;
      const rad = 2.1 + rng() * 0.45;
      clump(Math.cos(a) * rad, 4.7 + rng() * 0.65, Math.sin(a) * rad, 1.2 + rng() * 0.35, false, 2 + i);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 1.75;
      const rad = 1.8 + rng() * 0.4;
      clump(Math.cos(a) * rad, 3.75 + rng() * 0.4, Math.sin(a) * rad, 0.95 + rng() * 0.25, false, i);
    }
    clump(0.95, 5.0, -0.95, 1.3, false, 2);
    clump(-1.0, 5.05, 0.9, 1.25, false, 3);
    for (let ci = 0; ci < mats.length; ci++) {
      if (!buckets[ci].length) continue;
      const leaf = new THREE.Mesh(mergeGeometries(buckets[ci], false), mats[ci]);
      leaf.castShadow = true;
      canopy.add(leaf);
    }

    g.scale.setScalar(scale);
    propGroup.add(g);
    // gentle breeze sway on the foliage only
    const phase = rng() * 6.28;
    animated.push((dt, time) => {
      canopy.rotation.z = Math.sin(time * 0.8 + phase) * 0.017;
      canopy.rotation.x = Math.cos(time * 0.63 + phase * 1.4) * 0.012;
    });
    const cr = 0.58 * scale;
    colliders.push({ minX: x - cr, maxX: x + cr, minZ: z - cr, maxZ: z + cr, label: 'tree' });
  }
  addTree(-55, 44, 1.1, 0);
  addTree(-45, 55, 1.25, 1);
  addTree(-52, 58, 0.95, 0);
  addTree(-44, 43, 0.9, 1);
  addTree(-30, 70, 1.05, 1);
  addTree(-8, 72, 1.1, 0);
  addTree(4, 65, 0.95, 1);
  addTree(-61, 72, 0.95, 0);
  addTree(-56.5, 51.5, 1.15, 0);
  addTree(-42.5, 59.5, 1.0, 1);
  addTree(-18, 38, 1.0, 0);
  addTree(-33, 34, 0.92, 1);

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
    setLibertyNews = (headline, edition) => {
      const canvas = signTex.image;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#163126';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#d7b46a';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
      ctx.fillStyle = '#c8442c';
      ctx.fillRect(14, 14, canvas.width - 28, 6);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f2dfb2';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText('LIBERTY NEWS', canvas.width / 2, 36, canvas.width - 36);
      ctx.font = 'bold 30px Arial, sans-serif';
      ctx.fillText(headline, canvas.width / 2, 78, canvas.width - 34);
      ctx.fillStyle = '#e8b866';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.fillText(edition, canvas.width / 2, 109, canvas.width - 34);
      signTex.needsUpdate = true;
    };
    setLibertyNews('JOURNÉE CALME', 'ÉDITION DU JOUR 1');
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

  // hot dog stand (detailed)
  {
    const g = new THREE.Group();
    g.position.set(WORLD.HOTDOG.x, 0.12, WORLD.HOTDOG.z);
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.35, metalness: 0.7 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x8a8f92, roughness: 0.4, metalness: 0.8 });
    // main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.2), steel);
    body.position.y = 0.95; body.castShadow = true; body.receiveShadow = true; g.add(body);
    // serving counter front
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 1.4), steelDark);
    counter.position.y = 1.5; counter.castShadow = true; g.add(counter);
    // grill top
    const grill = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.0), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.2, metalness: 0.9 }));
    grill.position.y = 1.57; g.add(grill);
    // The detailed hot dogs on the grill are created and animated in main.js.
    // A thin serving board keeps the counter front readable from the promenade.
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.04, 0.46), new THREE.MeshStandardMaterial({ color: 0x7a4e2b, roughness: 0.82 }));
    board.position.set(0, 1.6, 0.3); board.castShadow = true; g.add(board);
    // wheels
    for (const sx of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 14), ironMat);
      wheel.rotation.x = Math.PI / 2; wheel.position.set(sx, 0.36, 0.62); wheel.castShadow = true; g.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), steelDark);
      hub.position.copy(wheel.position); g.add(hub);
    }
    // pole + umbrella
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), steel);
    pole.position.set(0.6, 2.35, 0); g.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0xc93a2c, roughness: 0.75, side: THREE.DoubleSide }));
    umb.position.set(0.6, 3.7, 0); umb.castShadow = true; g.add(umb);
    // main sign
    const signTex = makeSignTexture('HOT DOGS', { bg: '#f0dca8', fg: '#9e2a20', accent: '#9e2a20', border: '#9e2a20', w: 512, h: 128 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.62), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
    sign.position.set(0.6, 2.85, 0.02); g.add(sign);
    // price sign
    const priceTex = makeSignTexture('25 $', { bg: '#9e2a20', fg: '#fff', accent: '#fff', border: '#fff', w: 256, h: 96 });
    const price = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.42), new THREE.MeshBasicMaterial({ map: priceTex, toneMapped: false }));
    price.position.set(1.55, 2.35, 0.72); price.rotation.y = 0.6; g.add(price);
    // condiment bottles
    const bottle = (color, x, z) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.42, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
      b.position.set(x, 1.78, z); g.add(b);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2 }));
      cap.position.set(x, 2.05, z); g.add(cap);
    };
    bottle(0xe22b2b, -0.62, -0.55); // ketchup
    bottle(0xf2c12b, -0.2, -0.55);  // mustard
    bottle(0x6aa84f, 0.22, -0.55);  // relish
    // stools
    for (const sx of [-1.15, 1.15]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.5), new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.8 }));
      seat.position.set(sx, 1.56, 0.85); g.add(seat);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), ironMat);
      leg.position.set(sx, 1.12, 0.85); g.add(leg);
    }
    // trash bin
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.4 }));
    bin.position.set(1.3, 0.75, -0.75); bin.castShadow = true; g.add(bin);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12), ironMat);
    lid.position.set(1.3, 1.13, -0.75); g.add(lid);

    propGroup.add(g);
    // Tight cart footprint so the cook can work behind it and customers can
    // reach the counter from the promenade side.
    colliders.push({
      minX: WORLD.HOTDOG.x - 1.45, maxX: WORLD.HOTDOG.x + 1.45,
      minZ: WORLD.HOTDOG.z - 0.7, maxZ: WORLD.HOTDOG.z + 0.7, label: 'cart',
    });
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
    const rep = Math.max(1, Math.round(((w + d) * 0.5) / bayW));
    const repY = Math.max(1, Math.round(h / floorH));
    const tex = cloneTex(base, rep, repY);
    const glass = style === 'glassBlue' || style === 'glassDark';
    // One shared material per building (instead of a 6-slot material array)
    // turns each box into a single draw call; the parapet hides the roof.
    return new THREE.MeshStandardMaterial({ map: tex, roughness: glass ? 0.28 : 0.88, metalness: glass ? 0.38 : 0.02 });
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
  // Keep the waterfront clear around the bridge landing and the Northwood district.
  const lowRow = [-188, -152, 66, 100, 136, 170, 200];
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
      colliders.push({ minX: 45.06, maxX: 45.34, minZ: z - 0.14, maxZ: z + 0.14, label: 'post' });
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
    for (const [x, z] of lampPositions) colliders.push({ minX: x - 0.26, maxX: x + 0.26, minZ: z - 0.26, maxZ: z + 0.26, label: 'lamp' });
  }

  // -------------------------------------------------------------------------
  // Northwood waterfront — the district across the bridge (fully drivable / walkable)
  // -------------------------------------------------------------------------
  {
    const F = WORLD.FAR;
    const endB = bridgeSamples[bridgeSamples.length - 1];
    // Paved ground matching the walkable far-shore rectangle.
    const farGroundMat = new THREE.MeshStandardMaterial({ map: cloneTex(concreteTex, 26, 20), roughness: 0.93 });
    const farGround = new THREE.Mesh(new THREE.PlaneGeometry(F.maxX - F.minX, F.maxZ - F.minZ), farGroundMat);
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.set((F.minX + F.maxX) / 2, F.y + 0.004, (F.minZ + F.maxZ) / 2);
    farGround.receiveShadow = true;
    scene.add(farGround);

    // Continuation of the bridge road inland.
    const shoreLen = 96;
    const shoreSamples = [];
    for (let i = 0; i <= 28; i++) {
      const k = i / 28;
      shoreSamples.push({
        x: endB.x + endB.tx * shoreLen * k, y: F.y, z: endB.z + endB.tz * shoreLen * k,
        tx: endB.tx, tz: endB.tz, rx: endB.rx, rz: endB.rz, dist: shoreLen * k, u: k, i,
      });
    }
    const shoreRoad = new THREE.Mesh(makeRibbonGeometry(shoreSamples, 0, 11.2, 0.018, 11.2), asphaltRibbonMat);
    shoreRoad.receiveShadow = true; scene.add(shoreRoad);
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(makeRibbonGeometry(shoreSamples, side * 7.0, 2.8, 0.055, 2.8), concreteSideMat);
      sw.receiveShadow = true; scene.add(sw);
      const curb = new THREE.Mesh(makeRibbonGeometry(shoreSamples, side * 5.68, 0.24, 0.085, 2), stonePlainMat);
      scene.add(curb);
      const edge = new THREE.Mesh(makeRibbonGeometry(shoreSamples, side * 5.1, 0.1, 0.036, 2), whiteLineMat);
      scene.add(edge);
      const center = new THREE.Mesh(makeRibbonGeometry(shoreSamples, side * 0.17, 0.11, 0.036, 2), yellowLineMat);
      scene.add(center);
    }
    // T-junction plaza where the road ends.
    const plazaMat = new THREE.MeshStandardMaterial({ map: cloneTex(asphaltTex, 6, 3), roughness: 0.9, color: 0xb4b4b4 });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(34, 13), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.rotation.z = -Math.atan2(endB.tx, -endB.tz);
    plaza.position.set(endB.x + endB.tx * (shoreLen + 2), F.y + 0.024, endB.z + endB.tz * (shoreLen + 2));
    plaza.receiveShadow = true; scene.add(plaza);

    // Stone sea wall along the water's edge (leaving the bridge approach open).
    for (const [x0, x1] of [[F.minX, -31], [-7, F.maxX]]) {
      const len = x1 - x0;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.08, 0.6), stoneMat);
      wall.position.set((x0 + x1) / 2, F.y + 0.54, F.maxZ + 0.25);
      wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.78), stonePlainMat);
      cap.position.set((x0 + x1) / 2, F.y + 1.12, F.maxZ + 0.25); scene.add(cap);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.3), stonePlainMat);
      rail.position.set((x0 + x1) / 2, F.y + 1.42, F.maxZ + 0.25); rail.castShadow = true; scene.add(rail);
    }

    // Buildings of Northwood.
    B(-56, -290, 22, 20, 22, 'brickRed', { sign: 'NORTHWOOD DELI', face: 'east', signColor: 0x2b6b55, waterTower: true });
    B(-70, -316, 24, 26, 34, 'glassBlue', { face: 'east' });
    B(-88, -348, 24, 28, 26, 'brickRed', { sign: 'MOTEL', face: 'east', signColor: 0x7d2b2b, waterTower: true });
    B(-84, -386, 28, 26, 34, 'decoDark', {});
    B(-116, -372, 22, 26, 28, 'brickBrown', { waterTower: true });
    B(-110, -316, 22, 24, 22, 'beige', {});
    B(-14, -312, 22, 26, 26, 'beige', { sign: 'HOTEL', face: 'west', signColor: 0x7d2b2b, waterTower: true });
    B(-30, -338, 24, 26, 34, 'glassBlue', {});
    B(-46, -364, 22, 24, 22, 'brickRed', { sign: 'DINER', face: 'west', signColor: 0xb03a2e });
    B(4, -348, 20, 24, 20, 'gray', { face: 'west' });
    B(18, -382, 22, 26, 30, 'brickBrown', { waterTower: true });
    B(-10, -392, 22, 24, 24, 'beige', { face: 'west' });

    // Lamps along the far road.
    for (let k = 0.14; k <= 0.95; k += 0.2) {
      const px = endB.x + endB.tx * shoreLen * k, pz = endB.z + endB.tz * shoreLen * k;
      addLamp(px + endB.rx * 7.6, pz + endB.rz * 7.6, false, F.y + 0.02);
      addLamp(px - endB.rx * 7.6, pz - endB.rz * 7.6, true, F.y + 0.02);
    }
    // Trees in the district.
    addTree(-38, -302, 1.0, 1, F.y + 0.02);
    addTree(-100, -292, 1.1, 0, F.y + 0.02);
    addTree(-8, -372, 1.05, 1, F.y + 0.02);
    addTree(28, -358, 1.0, 0, F.y + 0.02);
    addTree(-60, -392, 1.1, 1, F.y + 0.02);

    // Welcome gateway sign at the far bridge landing.
    {
      const g = new THREE.Group();
      const bx = endB.x + endB.tx * 4.5, bz = endB.z + endB.tz * 4.5;
      const gwX = bx + endB.rx * 9.4, gwZ = bz + endB.rz * 9.4;
      const gwRot = Math.atan2(endB.tx, endB.tz);
      g.position.set(gwX, F.y, gwZ);
      g.rotation.y = gwRot;
      for (const sx of [-2.6, 2.6]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 0.4), stoneMat);
        post.position.set(sx, 2.6, 0); post.castShadow = true; g.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), stonePlainMat);
        cap.position.set(sx, 5.35, 0); g.add(cap);
        const px = gwX + sx * Math.cos(gwRot), pz = gwZ - sx * Math.sin(gwRot);
        colliders.push({ minX: px - 0.42, maxX: px + 0.42, minZ: pz - 0.42, maxZ: pz + 0.42, label: 'gateway post' });
      }
      const tex = makeSignTexture('NORTHWOOD', { bg: '#1c2b24', fg: '#f2e2bd', accent: '#e0b04c', border: '#e0b04c', sub: 'WELCOME TO THE WATERFRONT', w: 1024, h: 256 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.7, 0.16), new THREE.MeshStandardMaterial({ color: 0x24332b, roughness: 0.8 }));
      board.position.set(0, 4.35, 0); board.castShadow = true; g.add(board);
      for (const dir of [-1, 1]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        face.position.set(0, 4.35, dir * 0.09); face.rotation.y = dir < 0 ? Math.PI : 0; g.add(face);
      }
      scene.add(g);
    }
  }

  // -------------------------------------------------------------------------
  // Movement / collision helpers
  // -------------------------------------------------------------------------
  // Project a point onto the bridge spline, interpolating position/height between samples so
  // vehicles glide smoothly up and down the deck without stair-step bumps.
  function nearestBridge(x, z) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < bridgeSamples.length - 1; i++) {
      const a = bridgeSamples[i], b = bridgeSamples[i + 1];
      const abx = b.x - a.x, abz = b.z - a.z;
      const len2 = abx * abx + abz * abz || 1;
      const k = clamp(((x - a.x) * abx + (z - a.z) * abz) / len2, 0, 1);
      const px = a.x + abx * k, pz = a.z + abz * k;
      const dx = x - px, dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) {
        bestD = d2;
        let tx = lerp(a.tx, b.tx, k), tz = lerp(a.tz, b.tz, k);
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        const rx = -tz, rz = tx;
        const y = lerp(a.y, b.y, k);
        const lateral = dx * rx + dz * rz;
        const along = dx * tx + dz * tz;
        best = {
          index: i, distSq: d2, dist: Math.sqrt(d2), lateral, along, y,
          sample: { ...a, x: px, y, z: pz, tx, tz, rx, rz, u: lerp(a.u, b.u, k), i },
        };
      }
    }
    return best;
  }

  function inFarShore(x, z) {
    const F = WORLD.FAR;
    return x > F.minX && x < F.maxX && z > F.minZ && z < F.maxZ;
  }

  function bridgeY(x, z) {
    if (z > -46) return null;
    const nb = nearestBridge(x, z);
    if (!nb || nb.distSq > (WORLD.BRIDGE_HALF + 1.0) * (WORLD.BRIDGE_HALF + 1.0)) return null;
    // Points past the far end of the spline belong to the far shore, not the deck.
    const atFarEnd = nb.index >= bridgeSamples.length - 2;
    if (atFarEnd && nb.along > 0.2) return null;
    return nb;
  }

  // Surface du plan d'eau (niveau de la mer).
  const WATER_LEVEL = -0.42;
  // Au-delà de cette Z (bord de la dalle de la ville), c'est l'eau.
  const WATER_EDGE_Z = -58.0;
  // Limites de la mer explorable à la nage (entre la ville et Northwood).
  const WATER_BOUNDS = { minX: -150, maxX: 190, minZ: -262, maxZ: -50 };
  const WATER_FLOOR_SHALLOW = -0.99;
  const WATER_FLOOR_DEEP = -13.2;

  // Profondeur du fond marin : plage douce -> petit plateau -> bassin profond.
  function seabedHeight(x, z) {
    const shoreT = smoothstep(-58, -62, z);
    const shallow = WATER_LEVEL - 0.57 * shoreT; // -0.42 -> -0.99
    const deep = smoothstep(-62, -116, z);
    if (deep <= 0) return shallow;
    const dunes =
      Math.sin(x * 0.055 + z * 0.032) * 0.62 +
      Math.sin(x * 0.024 - z * 0.05 + 1.7) * 0.92 +
      Math.sin(x * 0.11 + z * 0.08) * 0.22;
    return shallow + deep * (WATER_FLOOR_DEEP + dunes * 0.85);
  }

  function groundHeightAt(x, z) {
    if (z < -46) {
      const nb = bridgeY(x, z);
      if (nb && z < -51.5) {
        // sidewalks sit a curb-height above the road deck
        return nb.y + (Math.abs(nb.lateral) > 5.72 ? 0.12 : 0);
      }
      if (z < WORLD.FAR.maxZ) return WORLD.FAR.y;
      if (z < WATER_EDGE_Z) return seabedHeight(x, z);
    }
    if (x >= WORLD.PROM_X0 - 0.3 && x <= WORLD.PROM_X1 + 0.3 && z >= WORLD.PROM_Z0 - 0.3 && z <= WORLD.PROM_Z1 + 0.3) return 0.12;
    return 0.04;
  }

  // Ignore le tablier du pont : utilisé pour la caméra sous l'eau / la nage.
  function seabedHeightAt(x, z) {
    if (z >= WATER_EDGE_Z) return groundHeightAt(x, z);
    if (z < WORLD.FAR.maxZ) return WORLD.FAR.y;
    return seabedHeight(x, z);
  }

  // Informations sur l'eau à une position donnée (nage / profondeur).
  function waterInfoAt(x, z) {
    const F = WORLD.FAR;
    if (z >= WATER_EDGE_Z || z <= F.maxZ ||
        x < WATER_BOUNDS.minX || x > WATER_BOUNDS.maxX || z < WATER_BOUNDS.minZ) {
      return { inWater: false, floorY: groundHeightAt(x, z), depth: 0, surfaceY: WATER_LEVEL };
    }
    const floorY = seabedHeight(x, z);
    return { inWater: true, floorY, depth: Math.max(0, WATER_LEVEL - floorY), surfaceY: WATER_LEVEL };
  }

  function clampToWater(pos, radius = 0.4) {
    const b = WATER_BOUNDS;
    let hit = false;
    if (pos.x < b.minX + radius) { pos.x = b.minX + radius; hit = true; }
    if (pos.x > b.maxX - radius) { pos.x = b.maxX - radius; hit = true; }
    if (pos.z < b.minZ + radius) { pos.z = b.minZ + radius; hit = true; }
    if (pos.z > -55) { pos.z = -55; hit = true; }
    return hit;
  }

  // --- État sous-marin (lumière, brouillard, surface vue du dessous) ---
  let underwater = false;
  function setUnderwater(on) {
    if (on === underwater) return;
    underwater = on;
    water.visible = !on;
    waterUnder.visible = on;
    sky.visible = !on;
    // Fond lointain assorti au brouillard sous-marin (évite une bande de ciel
    // clair au-dessus du fond marin lorsqu'on regarde vers l'horizon).
    renderer.setClearColor(on ? 0x0f5a70 : 0xe6d7bb, 1);
    if (on) {
      scene.fog.color.setHex(0x0f5a70);
      scene.fog.near = 1.2;
      scene.fog.far = 68;
      hemi.intensity = 0.6;
      hemi.color.setHex(0x8ed6e2);
      hemi.groundColor.setHex(0x0b2a34);
      sun.intensity = 1.25;
      fillLight.intensity = 0.22;
    } else {
      scene.fog.color.setHex(0xcdd4cf);
      scene.fog.near = 130;
      scene.fog.far = 560;
      hemi.intensity = 0.95;
      hemi.color.setHex(0xcfe0f2);
      hemi.groundColor.setHex(0x6d5a45);
      sun.intensity = 2.7;
      fillLight.intensity = 0.38;
    }
  }

  function onBridge(x, z) {
    if (z > -50) return null;
    const nb = bridgeY(x, z);
    if (nb && nb.dist < WORLD.BRIDGE_HALF) return nb;
    return null;
  }

  // Keep an entity inside walkable land / bridge corridor / far shore. Returns collision info.
  function constrainToWalkable(pos, radius = 0.45) {
    const hit = { hit: false, nx: 0, nz: 0 };
    const F = WORLD.FAR;
    // Far shore (Northwood waterfront): bounded by a soft sea-wall rectangle.
    if (pos.z < F.maxZ) {
      if (pos.x < F.minX + radius) { pos.x = F.minX + radius; hit.hit = true; hit.nx = 1; hit.nz = 0; }
      if (pos.x > F.maxX - radius) { pos.x = F.maxX - radius; hit.hit = true; hit.nx = -1; hit.nz = 0; }
      if (pos.z < F.minZ + radius) { pos.z = F.minZ + radius; hit.hit = true; hit.nx = 0; hit.nz = 1; }
      // Only clamp the north edge (toward the water gap) when off the bridge approach.
      const nbF = nearestBridge(pos.x, pos.z);
      if (pos.z > F.maxZ - radius && nbF.dist > WORLD.BRIDGE_HALF + 0.5) {
        pos.z = F.maxZ - radius; hit.hit = true; hit.nx = 0; hit.nz = -1;
      } else if (pos.z > F.maxZ - radius && Math.abs(nbF.lateral) > WORLD.BRIDGE_HALF - 0.75 - radius * 0.35) {
        // On the final approach: stay inside the bridge corridor.
        const limit = WORLD.BRIDGE_HALF - 0.75 - radius * 0.35;
        if (Math.abs(nbF.lateral) > limit) {
          const excess = nbF.lateral - Math.sign(nbF.lateral) * limit;
          pos.x -= nbF.sample.rx * excess; pos.z -= nbF.sample.rz * excess;
          hit.hit = true; hit.nx = -Math.sign(nbF.lateral) * nbF.sample.rx; hit.nz = -Math.sign(nbF.lateral) * nbF.sample.rz;
        }
      }
      return hit;
    }
    const nb = nearestBridge(pos.x, pos.z);
    if (pos.z < -50.5 && nb.dist < WORLD.BRIDGE_HALF + 0.5) {
      // On the bridge: clamp to corridor (the whole span is open).
      const limit = WORLD.BRIDGE_HALF - 0.75 - radius * 0.35;
      if (Math.abs(nb.lateral) > limit) {
        const excess = nb.lateral - Math.sign(nb.lateral) * limit;
        pos.x -= nb.sample.rx * excess;
        pos.z -= nb.sample.rz * excess;
        hit.hit = true; hit.nx = -Math.sign(nb.lateral) * nb.sample.rx; hit.nz = -Math.sign(nb.lateral) * nb.sample.rz;
      }
      return hit;
    }
    // west / south boundary (water) — keep the side edges, but allow entering
    // the water so the player can walk into the shallows and swim.
    if (pos.x < WORLD.LAND_MIN_X + radius) {
      pos.x = WORLD.LAND_MIN_X + radius; hit.hit = true; hit.nx = 1; hit.nz = 0;
    }
    if (pos.x > WORLD.LAND_MAX_X - radius) {
      pos.x = WORLD.LAND_MAX_X - radius; hit.hit = true; hit.nx = -1; hit.nz = 0;
    }
    if (pos.z > WORLD.LAND_MAX_Z - radius) {
      pos.z = WORLD.LAND_MAX_Z - radius; hit.hit = true; hit.nx = 0; hit.nz = -1;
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
    waterUnderMat.uniforms.uTime.value = time;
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
    makeSignTexture, makeTransparentTextTexture, setLibertyNews, darkSteelMat, water,
    WATER_LEVEL, WATER_BOUNDS, seabedHeightAt, waterInfoAt, clampToWater, setUnderwater,
    get underwater() { return underwater; },
  };
}
