import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
function colorize(geo, fn) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    fn(c, pos.getX(i), pos.getY(i), pos.getZ(i), i);
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function clean(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.tangent) g.deleteAttribute('tangent');
  return g;
}

function solidPart(geo, color) {
  const g = clean(geo);
  colorize(g, (c) => c.set(color));
  return g;
}

function bodyPart(geo, colorFn) {
  const g = clean(geo);
  colorize(g, colorFn);
  return g;
}

// Fin lying in the YZ plane (thin along X). Points are [z, y].
function finYZ(points, thickness) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(thickness / 2, 0, 0);
  return geo;
}

// Fin lying roughly in the XZ plane (thin along Y). Points are [x, backDistance].
function finXZ(points, thickness) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function fishBodyGeo(cfg) {
  const { length: L, height: H, width: W, back, belly, fin, bellyStart = -0.3, stripe = null, stripeGap = 0.22 } = cfg;
  const profile = [
    [0.015, -0.5], [0.075, -0.42], [0.145, -0.28], [0.195, -0.12],
    [0.215, 0.04], [0.195, 0.18], [0.155, 0.30], [0.10, 0.40],
    [0.05, 0.47], [0.012, 0.5],
  ];
  const lathe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 14);
  lathe.rotateX(Math.PI / 2);
  lathe.scale((W / 2) / 0.215, (H / 2) / 0.215, L);
  const body = bodyPart(lathe, (c, x, y, z) => {
    const t = smoothstep(bellyStart, bellyStart + 0.55, y / (H * 0.5));
    c.set(belly).lerp(new THREE.Color(back), t);
    if (stripe) {
      const band = Math.sin((z / L) * Math.PI * 2 * (1 / stripeGap) + stripePhase);
      if (band > 0.55) c.lerp(new THREE.Color(stripe), clamp((band - 0.55) * 2.2, 0, 1) * 0.85);
    }
  });

  const parts = [body];
  // dorsal fin
  const dorsal = finYZ([
    [0.20 * L, 0.26 * H], [0.02 * L, 0.80 * H], [-0.20 * L, 0.68 * H], [-0.27 * L, 0.24 * H],
  ], 0.035 * L);
  parts.push(solidPart(dorsal, fin));
  // anal / lower fin
  const anal = finYZ([
    [-0.16 * L, -0.24 * H], [-0.25 * L, -0.62 * H], [-0.35 * L, -0.50 * H], [-0.32 * L, -0.22 * H],
  ], 0.028 * L);
  parts.push(solidPart(anal, fin));
  // pectoral fins (two small swept cones)
  for (const side of [-1, 1]) {
    const pg = new THREE.ConeGeometry(0.09 * L, 0.30 * L, 4);
    pg.rotateX(-Math.PI / 2);
    pg.rotateZ(side * -0.5);
    pg.rotateY(side * -0.45);
    pg.translate(side * W * 0.44, -0.12 * H, 0.10 * L);
    parts.push(solidPart(pg, fin));
  }
  // eyes (white sclera + dark pupil)
  for (const side of [-1, 1]) {
    const sclera = new THREE.SphereGeometry(0.058 * L, 8, 6);
    sclera.translate(side * W * 0.43, 0.14 * H, 0.33 * L);
    parts.push(solidPart(sclera, 0xf2ead6));
    const pupil = new THREE.SphereGeometry(0.036 * L, 8, 6);
    pupil.translate(side * W * 0.49, 0.14 * H, 0.35 * L);
    parts.push(solidPart(pupil, 0x101316));
  }
  const merged = mergeGeometries(parts, false);
  return merged;
}

let stripePhase = 0;

function fishTailGeo(cfg) {
  const { length: L, height: H, fin } = cfg;
  const tail = finYZ([
    [0, 0.03 * H], [-0.14 * L, 0.26 * H], [-0.34 * L, 0.50 * H], [-0.27 * L, 0.16 * H],
    [-0.38 * L, 0.02 * H], [-0.27 * L, -0.16 * H], [-0.34 * L, -0.50 * H],
    [-0.14 * L, -0.26 * H], [0, -0.03 * H],
  ], 0.035 * L);
  return solidPart(tail, fin);
}

function makeFishSpecies(cfg) {
  const geo = fishBodyGeo(cfg);
  const tailGeo = fishTailGeo(cfg);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.42, metalness: 0.32, side: THREE.DoubleSide,
  });
  return { geo, tailGeo, mat, cfg };
}

function spawnFish(species, scale = 1) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const body = new THREE.Mesh(species.geo, species.mat);
  body.scale.setScalar(scale);
  group.add(body);
  const tail = new THREE.Mesh(species.tailGeo, species.mat);
  tail.scale.setScalar(scale);
  tail.position.set(0, 0, -0.47 * species.cfg.length * scale);
  group.add(tail);
  return { group, tail };
}

// ---------------------------------------------------------------------------
// Great white shark geometry (procedural, fully detailed)
// ---------------------------------------------------------------------------
function extrudeFinYZ(build, thickness, bevel = 0.025) {
  const shape = new THREE.Shape();
  build(shape);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, steps: 1, curveSegments: 10,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(thickness / 2, 0, 0);
  return geo;
}

// Fin roughly in the XZ plane (thin along Y). Shape coords: [x, distanceBackward].
function extrudeFinXZ(build, thickness, bevel = 0.02) {
  const shape = new THREE.Shape();
  build(shape);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, steps: 1, curveSegments: 12,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeSharkGeometry() {
  const parts = [];
  const backCol = 0x566870;
  const backDark = 0x3c4c55;
  const bellyCol = 0xeef0eb;
  const finCol = 0x46565f;
  const finLight = 0x5d6f78;
  const darkCol = 0x182126;

  const XSCALE = 0.86;
  // [radius, z] along the body: torpedo torso, thick shoulders, conical snout.
  const profile = [
    [0.03, -2.62], [0.10, -2.50], [0.19, -2.32], [0.30, -2.05], [0.43, -1.70],
    [0.56, -1.30], [0.67, -0.85], [0.745, -0.35], [0.78, 0.20], [0.775, 0.70],
    [0.735, 1.12], [0.66, 1.50], [0.56, 1.82], [0.45, 2.10], [0.34, 2.36],
    [0.235, 2.58], [0.14, 2.76], [0.07, 2.89], [0.015, 2.97],
  ];
  function radiusAt(z) {
    if (z <= profile[0][1]) return profile[0][0];
    const last = profile[profile.length - 1];
    if (z >= last[1]) return last[0];
    for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i], b = profile[i + 1];
      if (z >= a[1] && z <= b[1]) {
        const k = (z - a[1]) / (b[1] - a[1]);
        return lerp(a[0], b[0], k);
      }
    }
    return last[0];
  }
  // y of the underside of the body at (x, z)
  function bellyY(x, z) {
    const r = radiusAt(z);
    return -Math.sqrt(Math.max(0.0004, r * r - (x / XSCALE) * (x / XSCALE)));
  }

  const lathe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 22);
  lathe.rotateX(Math.PI / 2);
  lathe.scale(XSCALE, 1.0, 1.0);
  const body = bodyPart(lathe, (c, x, y, z) => {
    // Countershading: crisp white belly rising to mid-flank, slate back.
    const line = 0.10 + Math.sin(z * 2.35) * 0.055 + Math.sin(z * 5.1 + 1.3) * 0.022;
    const t = smoothstep(line - 0.05, line + 0.30, y);
    c.set(bellyCol).lerp(new THREE.Color(backCol), t);
    c.lerp(new THREE.Color(backDark), smoothstep(0.42, 0.80, y) * 0.6);
  });
  parts.push(body);

  // Dorsal fin (tall, swept-back, concave trailing edge)
  const dorsal = extrudeFinYZ((s) => {
    s.moveTo(0.62, 0.68);
    s.quadraticCurveTo(0.34, 1.12, -0.04, 1.64);
    s.quadraticCurveTo(-0.18, 1.12, -0.54, 0.64);
    s.closePath();
  }, 0.13, 0.03);
  parts.push(solidPart(dorsal, finCol));
  // Second dorsal fin
  const dorsal2 = extrudeFinYZ((s) => {
    s.moveTo(-1.44, 0.38);
    s.quadraticCurveTo(-1.56, 0.54, -1.66, 0.74);
    s.quadraticCurveTo(-1.74, 0.54, -1.88, 0.36);
    s.closePath();
  }, 0.07, 0.02);
  parts.push(solidPart(dorsal2, finCol));
  // Anal fin
  const anal = extrudeFinYZ((s) => {
    s.moveTo(-1.42, -0.38);
    s.quadraticCurveTo(-1.54, -0.54, -1.63, -0.72);
    s.quadraticCurveTo(-1.72, -0.52, -1.84, -0.34);
    s.closePath();
  }, 0.06, 0.02);
  parts.push(solidPart(anal, finCol));

  // Pelvic fins
  for (const side of [-1, 1]) {
    const pg = extrudeFinXZ((s) => {
      s.moveTo(0, -0.10);
      s.quadraticCurveTo(0.24, -0.03, 0.44, 0.28);
      s.quadraticCurveTo(0.24, 0.24, 0, 0.20);
      s.closePath();
    }, 0.06, 0.015);
    pg.rotateZ(side * -0.3);
    if (side < 0) pg.scale(-1, 1, 1);
    pg.translate(side * 0.32, -0.46, -1.0);
    parts.push(solidPart(pg, finCol));
  }

  // --- Mouth: dark crescent hugging the underside of the head ---------------
  {
    const zc = 1.98, hz = 0.30, hw = 0.27;
    const NU = 16, NV = 4;
    const pos = [], col = [];
    const dark = new THREE.Color(0x2a1214);
    const darker = new THREE.Color(0x120809);
    const P = (u, v) => {
      const x = hw * u;
      const z = zc + hz * v;
      const y = bellyY(x, z) - 0.016;
      return [x, y, z];
    };
    const pushTri = (a, b, c) => {
      pos.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) col.push(dark.r, dark.g, dark.b);
    };
    for (let iu = 0; iu < NU; iu++) {
      for (let iv = 0; iv < NV; iv++) {
        const u0 = lerp(-1, 1, iu / NU), u1 = lerp(-1, 1, (iu + 1) / NU);
        const v0 = lerp(-1, 1, iv / NV), v1 = lerp(-1, 1, (iv + 1) / NV);
        // elliptical mask: map (u,v) square onto an oval
        const map = (u, v) => {
          const r = Math.sqrt(u * u + v * v);
          if (r <= 1) return [u, v];
          return [u / r, v / r];
        };
        const [a0, b0] = map(u0, v0), [a1, b1] = map(u1, v0);
        const [a2, b2] = map(u1, v1), [a3, b3] = map(u0, v1);
        const p0 = P(a0, b0), p1 = P(a1, b1), p2 = P(a2, b2), p3 = P(a3, b3);
        pushTri(p0, p2, p1);
        pushTri(p0, p3, p2);
      }
    }
    const mouthGeo = new THREE.BufferGeometry();
    mouthGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    mouthGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    mouthGeo.computeVertexNormals();
    parts.push(clean(mouthGeo));
  }

  // --- Teeth: two rows along the front arc of the mouth ----------------------
  {
    const placeTooth = (x, z, height, radius, tiltX, tiltZ, color) => {
      const g = new THREE.ConeGeometry(radius, height, 5);
      g.rotateX(Math.PI); // point down (-Y)
      if (tiltX) g.rotateX(tiltX);
      if (tiltZ) g.rotateZ(tiltZ);
      const y = bellyY(x, z) - 0.012 - height * 0.42;
      g.translate(x, y, z);
      parts.push(solidPart(g, color));
    };
    // outer upper row
    for (let i = 0; i < 9; i++) {
      const t = lerp(-0.86, 0.86, i / 8);
      const phi = Math.asin(t);
      const x = 0.255 * Math.sin(phi);
      const z = 1.98 + 0.295 * Math.cos(phi);
      placeTooth(x, z, 0.125, 0.034, 0.12, -t * 0.25, 0xf7f3e8);
    }
    // inner row, slightly behind and smaller
    for (let i = 0; i < 8; i++) {
      const t = lerp(-0.74, 0.74, i / 7);
      const phi = Math.asin(t);
      const x = 0.205 * Math.sin(phi);
      const z = 1.93 + 0.24 * Math.cos(phi);
      placeTooth(x, z, 0.085, 0.026, -0.1, -t * 0.2, 0xe8e2d2);
    }
    // lower row visible along the rear arc, shorter and tucked inside
    for (let i = 0; i < 7; i++) {
      const t = lerp(-0.62, 0.62, i / 6);
      const x = 0.185 * t;
      const z = 1.985 - 0.20 * Math.sqrt(1 - t * t * 0.8);
      const g = new THREE.ConeGeometry(0.024, 0.075, 5);
      g.rotateX(-0.34);
      const y = bellyY(x, z) - 0.05;
      g.translate(x, y, z);
      parts.push(solidPart(g, 0xded7c6));
    }
  }

  // Nostrils on the underside of the snout
  for (const side of [-1, 1]) {
    const nx = side * 0.085, nz = 2.52;
    const nostril = new THREE.SphereGeometry(0.024, 6, 5);
    nostril.scale(1, 0.5, 1.6);
    nostril.translate(nx, bellyY(nx, nz) - 0.004, nz);
    parts.push(solidPart(nostril, darkCol));
  }

  // Eyes (small, black, set on the sides of the head behind the snout)
  for (const side of [-1, 1]) {
    const ez = 2.06, ey = 0.06;
    const ex = side * (XSCALE * Math.sqrt(Math.max(0.01, radiusAt(ez) ** 2 - ey * ey)) - 0.015);
    const eye = new THREE.SphereGeometry(0.058, 10, 8);
    eye.translate(ex, ey, ez);
    parts.push(solidPart(eye, 0x090c0e));
    const glint = new THREE.SphereGeometry(0.017, 6, 5);
    glint.translate(ex + side * 0.042, ey + 0.022, ez + 0.028);
    parts.push(solidPart(glint, 0xa9c4d2));
  }

  // Gill slits (five per side, following the body surface)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = 0.80 + i * 0.125;
      const r = radiusAt(z);
      const h = 0.40 - i * 0.022;
      const gill = new THREE.BoxGeometry(0.026, h, 0.032);
      gill.rotateX(-0.16);
      gill.translate(side * (XSCALE * r * 0.995), -0.02, z);
      parts.push(solidPart(gill, darkCol));
    }
  }

  const bodyGeo = mergeGeometries(parts, false);

  // Pectoral fin geometry (right side, origin at the shoulder).
  const pecGeo = (() => {
    const g = extrudeFinXZ((s) => {
      s.moveTo(0, -0.22);
      s.quadraticCurveTo(0.80, -0.12, 1.52, 0.86);
      s.quadraticCurveTo(0.86, 0.66, 0, 0.42);
      s.closePath();
    }, 0.085, 0.022);
    const out = clean(g);
    const p = out.attributes.position;
    const c = new Float32Array(p.count * 3);
    const base = new THREE.Color(finCol), tip = new THREE.Color(finLight), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const k = clamp((p.getX(i) + 0.1) / 1.7, 0, 1);
      tmp.copy(base).lerp(tip, k * 0.65);
      c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
    }
    out.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return out;
  })();

  // Caudal (tail) fin — falcate, separate so it can swing.
  const tailGeo = solidPart(extrudeFinYZ((s) => {
    s.moveTo(0.10, 0.04);
    s.quadraticCurveTo(-0.18, 0.72, -0.66, 1.06);
    s.quadraticCurveTo(-0.58, 0.72, -0.36, 0.28);
    s.quadraticCurveTo(-0.48, -0.06, -0.58, -0.66);
    s.quadraticCurveTo(-0.42, -0.36, 0.06, -0.12);
    s.closePath();
  }, 0.12, 0.03), finCol);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.5, metalness: 0.14, side: THREE.DoubleSide,
  });
  return { bodyGeo, tailGeo, pecGeo, mat };
}

function spawnShark() {
  const { bodyGeo, tailGeo, pecGeo, mat } = makeSharkGeometry();
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const rig = new THREE.Group();
  group.add(rig);
  const body = new THREE.Mesh(bodyGeo, mat);
  rig.add(body);
  const tail = new THREE.Mesh(tailGeo, mat);
  tail.position.set(0, 0.02, -2.50);
  rig.add(tail);
  const pecR = new THREE.Mesh(pecGeo, mat);
  pecR.position.set(0.47, -0.20, 0.98);
  pecR.rotation.z = -0.24;
  rig.add(pecR);
  const pecL = new THREE.Mesh(pecGeo, mat);
  pecL.position.set(-0.47, -0.20, 0.98);
  pecL.scale.x = -1;
  pecL.rotation.z = 0.24;
  rig.add(pecL);
  return { group, rig, tail, body, pecL, pecR };
}

// ---------------------------------------------------------------------------
// Seabed props
// ---------------------------------------------------------------------------
function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b7a887';
  ctx.fillRect(0, 0, 256, 256);
  // ripples
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(${140 + (i % 3) * 10}, ${124 + (i % 4) * 8}, ${92 + (i % 2) * 10}, 0.28)`;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    const y0 = i * 11 + (i % 2) * 5;
    for (let x = 0; x <= 256; x += 12) {
      const y = y0 + Math.sin(x * 0.05 + i) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // speckles / pebbles
  for (let i = 0; i < 900; i++) {
    const g = 90 + Math.floor(Math.random() * 110);
    ctx.fillStyle = `rgba(${g}, ${g - 10}, ${g - 35}, ${0.12 + Math.random() * 0.25})`;
    const r = 0.5 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 16);
  return tex;
}

// ---------------------------------------------------------------------------
// Main factory
// ---------------------------------------------------------------------------
export function createOceanLife(scene, world) {
  const WATER_LEVEL = world.WATER_LEVEL;
  const group = new THREE.Group();
  scene.add(group);

  // --- Seabed mesh -------------------------------------------------------
  const seabedW = 360, seabedD = 224;
  const seabedGeo = new THREE.PlaneGeometry(seabedW, seabedD, 72, 44);
  seabedGeo.rotateX(-Math.PI / 2);
  const centerX = 20, centerZ = -160;
  {
    const pos = seabedGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + centerX, z = pos.getZ(i) + centerZ;
      pos.setY(i, world.seabedHeightAt(x, z) - 0.02);
    }
    seabedGeo.computeVertexNormals();
  }
  const sandMat = new THREE.MeshStandardMaterial({ map: makeSandTexture(), roughness: 0.98, metalness: 0.0 });
  const seabed = new THREE.Mesh(seabedGeo, sandMat);
  seabed.position.set(centerX, 0, centerZ);
  seabed.receiveShadow = false;
  group.add(seabed);

  // --- Rocks (instanced) -------------------------------------------------
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b746d, roughness: 0.95, flatShading: true });
  const ROCK_COUNT = 44;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  const dummy = new THREE.Object3D();
  const rockSpots = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    const x = lerp(-80, 90, Math.random());
    const z = lerp(-150, -72, Math.random());
    const floor = world.seabedHeightAt(x, z);
    const s = 0.35 + Math.random() * 1.5;
    const sx = s * (0.8 + Math.random() * 0.5);
    const sy = s * (0.55 + Math.random() * 0.5);
    const sz = s * (0.8 + Math.random() * 0.4);
    const cy = floor + s * 0.28;
    dummy.position.set(x, cy, z);
    dummy.rotation.set(Math.random() * 3, Math.random() * 6, Math.random() * 3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    // Solid cylinder approximation used for swimming collision.
    rockSpots.push({
      x, z, floor, top: cy + sy * 0.9,
      r: Math.max(sx, sz) * 0.82,
    });
  }
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);

  // Push a swimmer out of any rock they would otherwise pass through. Rocks
  // only block in their vertical span, so you can still swim over the top.
  function resolveRockCollision(pos, radius = 0.46) {
    let hit = false;
    const feet = pos.y, head = pos.y + 1.75;
    for (const r of rockSpots) {
      if (head < r.floor || feet > r.top) continue;
      const dx = pos.x - r.x, dz = pos.z - r.z;
      const minD = r.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-4) {
        pos.x = r.x + (dx / d) * minD;
        pos.z = r.z + (dz / d) * minD;
      } else {
        pos.x = r.x + minD;
      }
      hit = true;
    }
    return hit;
  }

  // --- Kelp / sea grass (instanced, swayed in update) --------------------
  const kelpGeo = new THREE.PlaneGeometry(0.16, 1, 1, 4);
  {
    // taper the blade toward the tip
    const pos = kelpGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = pos.getY(i) + 0.5;
      pos.setX(i, pos.getX(i) * (1 - v * 0.75));
    }
  }
  kelpGeo.translate(0, 0, 0);
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x2f6b45, roughness: 0.85, side: THREE.DoubleSide });
  const KELP_COUNT = 72;
  const kelp = new THREE.InstancedMesh(kelpGeo, kelpMat, KELP_COUNT);
  const kelpData = [];
  for (let i = 0; i < KELP_COUNT; i++) {
    let x, z, floor;
    if (i < 26) { // cluster around reef 1
      x = 18 + (Math.random() - 0.5) * 16; z = -98 + (Math.random() - 0.5) * 14;
    } else if (i < 48) { // cluster around reef 2
      x = -35 + (Math.random() - 0.5) * 16; z = -118 + (Math.random() - 0.5) * 14;
    } else {
      x = lerp(-70, 80, Math.random()); z = lerp(-140, -76, Math.random());
    }
    floor = world.seabedHeightAt(x, z);
    const h = 1.1 + Math.random() * 2.1;
    kelpData.push({ x, z, y: floor, h, phase: Math.random() * 6.28, yaw: Math.random() * 6.28 });
  }
  group.add(kelp);

  // --- Coral heads / sponges (instanced spheres) -------------------------
  const coralGeo = new THREE.IcosahedronGeometry(1, 1);
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xc9715a, roughness: 0.85, flatShading: true });
  const CORAL_COUNT = 30;
  const coral = new THREE.InstancedMesh(coralGeo, coralMat, CORAL_COUNT);
  const coralCols = [0xc9715a, 0xd39b4a, 0x9d5f8a, 0x5f8f74, 0xb8564c];
  for (let i = 0; i < CORAL_COUNT; i++) {
    const reef = i % 2 === 0 ? 1 : 0;
    const cx = reef ? 18 : -35, cz = reef ? -98 : -118;
    const x = cx + (Math.random() - 0.5) * 18;
    const z = cz + (Math.random() - 0.5) * 16;
    const floor = world.seabedHeightAt(x, z);
    const s = 0.35 + Math.random() * 1.15;
    dummy.position.set(x, floor + s * 0.35, z);
    dummy.rotation.set(Math.random(), Math.random() * 6, Math.random());
    dummy.scale.set(s, s * (0.55 + Math.random() * 0.5), s);
    dummy.updateMatrix();
    coral.setMatrixAt(i, dummy.matrix);
    coral.setColorAt(i, new THREE.Color(coralCols[i % coralCols.length]));
  }
  coral.instanceMatrix.needsUpdate = true;
  if (coral.instanceColor) coral.instanceColor.needsUpdate = true;
  group.add(coral);

  // --- Fish species ------------------------------------------------------
  stripePhase = 0.4;
  const species = {
    sardine: makeFishSpecies({
      length: 0.52, height: 0.15, width: 0.10,
      back: 0x2f6f89, belly: 0xe7f1f4, fin: 0x3f86a2, bellyStart: -0.35,
      stripe: 0x9fd0de, stripeGap: 0.5,
    }),
    tang: makeFishSpecies({
      length: 0.62, height: 0.30, width: 0.11,
      back: 0xf2c12e, belly: 0xf7dd7a, fin: 0xe0a91c, bellyStart: -0.45,
      stripe: 0xfaf4dc, stripeGap: 0.36,
    }),
    blue: makeFishSpecies({
      length: 0.74, height: 0.31, width: 0.13,
      back: 0x1f5fb0, belly: 0x5aa0dd, fin: 0x15478a, bellyStart: -0.4,
      stripe: 0x102a52, stripeGap: 0.28,
    }),
    grouper: makeFishSpecies({
      length: 1.45, height: 0.56, width: 0.34,
      back: 0x6f5b3a, belly: 0xd9c9a0, fin: 0x5a472b, bellyStart: -0.32,
      stripe: 0x8f7a52, stripeGap: 0.6,
    }),
  };

  const fishes = [];
  function addSchool(cfg) {
    for (let i = 0; i < cfg.count; i++) {
      const sp = species[cfg.species];
      const scale = (cfg.scale || 1) * (0.82 + Math.random() * 0.36);
      const { group: fg, tail } = spawnFish(sp, scale);
      group.add(fg);
      const off = new THREE.Vector3(
        (Math.random() - 0.5) * cfg.spreadX,
        (Math.random() - 0.5) * cfg.spreadY,
        (Math.random() - 0.5) * cfg.spreadZ,
      );
      const p0 = new THREE.Vector3(cfg.cx + off.x, cfg.y + off.y, cfg.cz + off.z);
      fishes.push({
        cfg, sp, group: fg, tail, scale,
        pos: p0, vel: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(cfg.speed * 0.5),
        offset: off, phase: Math.random() * 6.28,
        yaw: Math.random() * 6.28, pitch: 0, roll: 0,
        speedFactor: 0.85 + Math.random() * 0.35,
      });
    }
  }
  // Sardine school near the first drop-off (easy to spot when entering water).
  addSchool({
    species: 'sardine', count: 16, cx: -14, cz: -86, rx: 11, rz: 8,
    y: -2.9, yWave: 0.55, spreadX: 4.2, spreadY: 1.6, spreadZ: 3.8,
    speed: 0.13, fishSpeed: 2.6, phase0: 0.2, scale: 1.0,
  });
  // Yellow reef fish around the first reef.
  addSchool({
    species: 'tang', count: 8, cx: 18, cz: -98, rx: 6, rz: 5,
    y: -5.4, yWave: 0.35, spreadX: 3.4, spreadY: 1.2, spreadZ: 3.0,
    speed: 0.17, fishSpeed: 1.7, phase0: 2.1, scale: 1.0,
  });
  // Blue fish around the deeper reef.
  addSchool({
    species: 'blue', count: 7, cx: -35, cz: -118, rx: 7, rz: 6,
    y: -7.0, yWave: 0.45, spreadX: 3.8, spreadY: 1.3, spreadZ: 3.4,
    speed: 0.15, fishSpeed: 2.0, phase0: 4.0, scale: 1.0,
  });
  // Deep-basin schools (down with the great white's patrol loop).
  addSchool({
    species: 'blue', count: 10, cx: 8, cz: -142, rx: 10, rz: 8,
    y: -9.4, yWave: 0.6, spreadX: 5.0, spreadY: 1.8, spreadZ: 4.4,
    speed: 0.11, fishSpeed: 2.2, phase0: 1.1, scale: 1.05,
  });
  addSchool({
    species: 'tang', count: 7, cx: -18, cz: -152, rx: 8, rz: 6,
    y: -10.2, yWave: 0.45, spreadX: 3.8, spreadY: 1.3, spreadZ: 3.4,
    speed: 0.14, fishSpeed: 1.8, phase0: 5.2, scale: 1.0,
  });
  addSchool({
    species: 'sardine', count: 14, cx: 36, cz: -128, rx: 9, rz: 7,
    y: -8.0, yWave: 0.55, spreadX: 4.4, spreadY: 1.8, spreadZ: 4.0,
    speed: 0.16, fishSpeed: 2.5, phase0: 3.0, scale: 1.0,
  });
  // A couple of big groupers near the reefs.
  for (const [gx, gz, gy] of [[22, -94, -5.6], [-32, -114, -7.2]]) {
    const sp = species.grouper;
    const { group: fg, tail } = spawnFish(sp, 0.9 + Math.random() * 0.2);
    group.add(fg);
    fishes.push({
      cfg: { species: 'grouper', cx: gx, cz: gz, rx: 3.5, rz: 2.8, y: gy, yWave: 0.2, spreadX: 0, spreadY: 0, spreadZ: 0, speed: 0.08, fishSpeed: 1.0, phase0: gx },
      sp, group: fg, tail, scale: 1,
      pos: new THREE.Vector3(gx, gy, gz), vel: new THREE.Vector3(0.4, 0, 0),
      offset: new THREE.Vector3(), phase: Math.random() * 6.28,
      yaw: 0, pitch: 0, roll: 0, speedFactor: 1,
    });
  }

  // --- Great white shark -------------------------------------------------
  const shark = spawnShark();
  group.add(shark.group);
  const sharkPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-42, -5.0, -96),
    new THREE.Vector3(-6, -3.8, -84),
    new THREE.Vector3(32, -4.4, -90),
    new THREE.Vector3(58, -6.8, -116),
    new THREE.Vector3(44, -8.2, -150),
    new THREE.Vector3(6, -9.0, -164),
    new THREE.Vector3(-34, -8.0, -148),
    new THREE.Vector3(-56, -6.2, -120),
  ], true, 'catmullrom', 0.5);
  const sharkLen = sharkPath.getLength();
  const sharkState = {
    u: 0.02, speed: 4.2, phase: 0, yaw: 0, roll: 0, prevYaw: null,
    pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
  };

  // --- Bubbles / suspended particles ------------------------------------
  const P_COUNT = 170;
  const pPos = new Float32Array(P_COUNT * 3);
  const pData = [];
  for (let i = 0; i < P_COUNT; i++) {
    pData.push({
      x: (Math.random() - 0.5) * 44, y: (Math.random() - 0.5) * 16,
      z: (Math.random() - 0.5) * 44, rise: 0.12 + Math.random() * 0.35,
      drift: Math.random() * 6.28,
    });
  }
  // x/z are world-anchored (wrapped around the swimmer) so motion has parallax.
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xbfe9f2, size: 0.085, transparent: true, opacity: 0.55,
    depthWrite: false, sizeAttenuation: true,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  particles.visible = false;
  group.add(particles);

  const _tmpTarget = new THREE.Vector3();
  const _tmpDesired = new THREE.Vector3();

  function updateFish(dt, time) {
    const t = time;
    for (const f of fishes) {
      const c = f.cfg;
      const a = t * c.speed + c.phase0;
      const cx = c.cx + Math.cos(a) * c.rx;
      const cz = c.cz + Math.sin(a) * c.rz;
      const cy = c.y + Math.sin(t * 0.32 + c.phase0) * c.yWave;
      // rotate the school offsets slowly so the shoal swirls
      const sw = t * 0.25;
      const cs = Math.cos(sw), sn = Math.sin(sw);
      const ox = f.offset.x * cs - f.offset.z * sn;
      const oz = f.offset.x * sn + f.offset.z * cs;
      _tmpTarget.set(
        cx + ox + Math.sin(t * 0.7 + f.phase) * 0.35,
        cy + f.offset.y + Math.sin(t * 0.9 + f.phase * 1.7) * 0.22,
        cz + oz + Math.cos(t * 0.63 + f.phase) * 0.35,
      );
      const floor = world.seabedHeightAt(_tmpTarget.x, _tmpTarget.z);
      _tmpTarget.y = clamp(_tmpTarget.y, floor + 0.9, WATER_LEVEL - 0.9);

      _tmpDesired.subVectors(_tmpTarget, f.pos);
      const dist = _tmpDesired.length();
      const maxSp = c.fishSpeed * f.speedFactor;
      const desiredSpeed = clamp(dist * 1.15, 0.35, maxSp);
      if (dist > 0.001) _tmpDesired.multiplyScalar(desiredSpeed / dist);
      f.vel.lerp(_tmpDesired, Math.min(1, dt * 2.6));
      f.pos.addScaledVector(f.vel, dt);
      // keep inside water column
      const fl = world.seabedHeightAt(f.pos.x, f.pos.z);
      if (f.pos.y < fl + 0.65) f.pos.y = fl + 0.65;
      if (f.pos.y > WATER_LEVEL - 0.6) f.pos.y = WATER_LEVEL - 0.6;

      const sp = f.vel.length();
      const speedFactor = clamp(sp / maxSp, 0, 1.5);
      if (sp > 0.02) {
        const targetYaw = Math.atan2(f.vel.x, f.vel.z);
        f.yaw += wrapAngle(targetYaw - f.yaw) * Math.min(1, dt * 5);
        f.pitch = lerp(f.pitch, -Math.atan2(f.vel.y, Math.hypot(f.vel.x, f.vel.z) || 1), Math.min(1, dt * 4));
        f.roll = lerp(f.roll, clamp(wrapAngle(targetYaw - f.yaw) * -1.2, -0.4, 0.4), Math.min(1, dt * 3));
      }
      f.group.position.copy(f.pos);
      f.group.rotation.set(f.pitch, f.yaw, f.roll);
      f.phase += dt * (5.0 + speedFactor * 6.5);
      f.tail.rotation.y = Math.sin(f.phase) * 0.58;
    }
  }

  function updateShark(dt, time) {
    const s = sharkState;
    s.u = (s.u + (s.speed * dt) / sharkLen) % 1;
    sharkPath.getPointAt(s.u, s.pos);
    sharkPath.getTangentAt(s.u, s.tangent);
    // keep above the seabed and below the surface
    const floor = world.seabedHeightAt(s.pos.x, s.pos.z);
    s.pos.y = clamp(s.pos.y, floor + 1.9, WATER_LEVEL - 1.8);
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const pitch = -Math.asin(clamp(s.tangent.y, -0.5, 0.5));
    if (s.prevYaw !== null) {
      const turn = wrapAngle(yaw - s.prevYaw) / Math.max(dt, 0.001);
      s.roll = lerp(s.roll, clamp(-turn * 0.22, -0.55, 0.55), Math.min(1, dt * 2.2));
    }
    s.prevYaw = yaw;
    s.yaw = yaw;
    s.phase += dt * (2.5 + s.speed * 0.42);
    shark.group.position.copy(s.pos);
    shark.group.rotation.set(pitch, yaw, s.roll);
    shark.rig.rotation.y = Math.sin(s.phase * 0.5) * 0.04;
    shark.tail.rotation.y = Math.sin(s.phase) * 0.42 + Math.sin(s.phase * 2.13 + 1.1) * 0.08;
    const sway = Math.sin(s.phase * 0.7) * 0.055;
    shark.pecR.rotation.z = -0.24 - sway;
    shark.pecL.rotation.z = 0.24 + sway;
  }

  function updateKelp(time) {
    for (let i = 0; i < KELP_COUNT; i++) {
      const k = kelpData[i];
      dummy.position.set(k.x, k.y + k.h * 0.5, k.z);
      dummy.rotation.set(0, k.yaw, Math.sin(time * 0.8 + k.phase) * 0.14);
      dummy.scale.set(1, k.h, 1);
      dummy.updateMatrix();
      kelp.setMatrixAt(i, dummy.matrix);
    }
    kelp.instanceMatrix.needsUpdate = true;
  }

  function updateParticles(dt, time, focus, underwater) {
    particles.visible = underwater;
    if (!underwater) return;
    const attr = pGeo.attributes.position;
    for (let i = 0; i < P_COUNT; i++) {
      const p = pData[i];
      p.y += p.rise * dt;
      p.x += Math.sin(time * 0.6 + p.drift) * dt * 0.18;
      p.z += Math.cos(time * 0.47 + p.drift * 1.7) * dt * 0.18;
      if (p.y > 8) p.y = -8;
      // wrap world coords around the swimmer so particles always surround us
      const dx = ((p.x - focus.x + 22) % 44 + 44) % 44 - 22;
      const dz = ((p.z - focus.z + 22) % 44 + 44) % 44 - 22;
      attr.setXYZ(i, focus.x + dx, focus.y + p.y, focus.z + dz);
    }
    attr.needsUpdate = true;
  }

  function update(dt, time, focus, underwater, sharkFocus) {
    // The whole underwater ecosystem is invisible from above the opaque sea
    // surface; skipping it saves well over a hundred draw calls and all fish
    // steering maths while the player is on land or driving.
    if (!underwater) {
      if (group.visible) group.visible = false;
      return;
    }
    if (!group.visible) group.visible = true;
    updateFish(dt, time);
    updateShark(dt, time);
    updateKelp(time);
    updateParticles(dt, time, focus, true);
  }

  return {
    update, fishes, shark, sharkState, sharkPath, seabed, particles,
    rockSpots, resolveRockCollision,
    stats: { fishCount: fishes.length, sharkLength: sharkLen.toFixed(1) },
  };
}
