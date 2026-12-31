import * as THREE from 'three';
import { makeSignTexture, makeTransparentTextTexture, makeCheckerTexture } from './textures.js';
import { mergeGroupByMaterial } from './optimize.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const CAR_TYPES = {
  sedan: {
    name: 'Emperor', length: 4.55, width: 1.84, height: 1.45, wheelR: 0.35, wheelBase: 1.42,
    maxSpeed: 27, accel: 11.5, reverseMax: 9, steerRate: 2.1, radius: 1.35, mass: 1.0,
    colors: [0x2e3c50, 0x6f2a25, 0x8d9194, 0x2f4a3a, 0xd6d2c6, 0x4a3f5c, 0x9a7a34],
  },
  taxi: {
    name: 'Liberty Cab', length: 4.62, width: 1.86, height: 1.48, wheelR: 0.35, wheelBase: 1.44,
    maxSpeed: 27, accel: 11, reverseMax: 9, steerRate: 2.05, radius: 1.36, mass: 1.0,
    colors: [0xe4ae1e],
  },
  police: {
    name: 'LCPD Cruiser', length: 4.72, width: 1.9, height: 1.48, wheelR: 0.36, wheelBase: 1.46,
    maxSpeed: 29.5, accel: 12.5, reverseMax: 9.5, steerRate: 2.15, radius: 1.4, mass: 1.12,
    colors: [0xe7dcc2],
  },
  sports: {
    name: 'Banshee GT', length: 4.4, width: 1.93, height: 1.22, wheelR: 0.36, wheelBase: 1.36,
    maxSpeed: 34, accel: 16.5, reverseMax: 10, steerRate: 2.2, radius: 1.32, mass: 0.95,
    colors: [0xa8241c, 0x1f2f49, 0xd7d3ca, 0x242629, 0xc96a1c],
  },
  suv: {
    name: 'Cavalcade', length: 4.72, width: 1.96, height: 1.74, wheelR: 0.41, wheelBase: 1.48,
    maxSpeed: 25.5, accel: 10.5, reverseMax: 8.5, steerRate: 1.95, radius: 1.42, mass: 1.25,
    colors: [0x2e3033, 0x3c4a58, 0x6e5a45, 0x7c2a26, 0xc9c6bd],
  },
};

function shapeFrom(points) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
  s.closePath();
  return s;
}

function extrudeProfile(points, width, bevel = 0.05) {
  const shape = shapeFrom(points);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1, curveSegments: 4 });
  geo.rotateY(Math.PI / 2);
  geo.translate(-width / 2, 0, 0);
  return geo;
}

function addBox(parent, w, h, d, mat, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  m.castShadow = opts.castShadow !== false;
  if (opts.receiveShadow) m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeWheel(radius, width, tireMat, hubMat) {
  const pivot = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  pivot.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.025, 14), hubMat);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = false;
  pivot.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.05, 10), tireMat);
  cap.rotation.z = Math.PI / 2;
  pivot.add(cap);
  // spokes
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.035, 0.035, radius * 0.82), tireMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    pivot.add(spoke);
  }
  // Merge the wheel parts by material (tire+spokes, hub) so each wheel is two
  // draw calls instead of eight. The merged tire mesh is what spins.
  const mergedWheel = mergeGroupByMaterial(pivot);
  pivot.userData.tire = mergedWheel.find((m) => m.material === tireMat) || tire;
  return pivot;
}

function buildCarMesh(type, color) {
  const spec = CAR_TYPES[type];
  const { length: L, width: W, wheelR, wheelBase } = spec;
  const half = L / 2;
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.42 });
  const paintDark = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.62), roughness: 0.45, metalness: 0.35 });
  // Transparent tinted glass so the interior, seats and seated driver stay visible.
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd4e4, roughness: 0.06, metalness: 0.18,
    transparent: true, opacity: 0.20, depthWrite: false, side: THREE.DoubleSide,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.62, metalness: 0.25 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9c9c6, roughness: 0.22, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f0f11, roughness: 0.96 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xbfc0be, roughness: 0.28, metalness: 0.8 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd58a, emissiveIntensity: 1.5, roughness: 0.25 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7d0f0f, emissive: 0xff2018, emissiveIntensity: 1.1, roughness: 0.35 });

  // profiles
  let lower, cabin, roof;
  if (type === 'sports') {
    lower = [[half - 0.05, 0.28], [half + 0.02, 0.4], [half + 0.03, 0.56], [half - 0.1, 0.72], [half - 0.6, 0.8], [0.75, 0.86], [-1.3, 0.9], [-half + 0.12, 0.86], [-half - 0.01, 0.68], [-half, 0.4], [-half + 0.06, 0.28]];
    cabin = [[0.78, 0.85], [0.2, 1.2], [-0.62, 1.22], [-1.24, 0.88]];
    roof = { y: 1.225, z0: -0.2, len: 0.84, w: W * 0.76 };
  } else if (type === 'suv') {
    lower = [[half - 0.06, 0.36], [half + 0.03, 0.52], [half + 0.03, 0.84], [half - 0.08, 1.04], [half - 0.65, 1.1], [1.15, 1.12], [-half + 0.08, 1.12], [-half - 0.01, 0.92], [-half - 0.01, 0.46], [-half + 0.06, 0.36]];
    cabin = [[1.2, 1.08], [0.78, 1.68], [-1.82, 1.7], [-2.0, 1.1]];
    roof = { y: 1.705, z0: 0.52, len: 2.62, w: W * 0.8 };
  } else {
    lower = [[half - 0.06, 0.3], [half + 0.02, 0.44], [half + 0.03, 0.64], [half - 0.06, 0.84], [half - 0.42, 0.9], [0.95, 0.94], [-1.4, 0.96], [-half + 0.1, 0.92], [-half - 0.01, 0.76], [-half, 0.42], [-half + 0.06, 0.3]];
    cabin = [[1.02, 0.92], [0.42, 1.4], [-0.74, 1.43], [-1.4, 0.95]];
    roof = { y: 1.43, z0: 0.16, len: 1.18, w: W * 0.78 };
  }
  const bodyWidth = W - 0.04;
  const lowerMesh = new THREE.Mesh(extrudeProfile(lower, bodyWidth, 0.055), paint);
  lowerMesh.castShadow = true; lowerMesh.receiveShadow = true;
  tilt.add(lowerMesh);

  const cabinWidth = W * 0.8;
  const cabinMesh = new THREE.Mesh(extrudeProfile(cabin, cabinWidth, 0.035), glass);
  // Transparent glass should not cast an opaque block shadow over the cabin.
  cabinMesh.castShadow = false;
  tilt.add(cabinMesh);

  // roof
  const roofMesh = addBox(tilt, roof.w, 0.075, roof.len, paint, 0, roof.y, roof.z0, {});
  roofMesh.castShadow = true;

  // pillars (A, B, C) on both sides
  const cw = cabinWidth / 2 + 0.012;
  if (type === 'suv') {
    for (const side of [-1, 1]) {
      addBox(tilt, 0.065, 0.72, 0.09, paint, side * cw, 1.4, -1.4, { rot: [0.85, 0, 0] });
      addBox(tilt, 0.065, 0.66, 0.09, paint, side * cw, 1.4, -0.22, { rot: [0, 0, 0] });
      addBox(tilt, 0.065, 0.66, 0.09, paint, side * cw, 1.4, 0.7, { rot: [0, 0, 0] });
      addBox(tilt, 0.075, 0.76, 0.1, paint, side * cw, 1.4, 1.68, { rot: [-0.1, 0, 0] });
      addBox(tilt, 0.06, 0.055, 2.35, paintDark, side * (roof.w / 2 - 0.1), roof.y + 0.06, 0.5, {});
    }
  } else if (type === 'sports') {
    for (const side of [-1, 1]) {
      addBox(tilt, 0.065, 0.58, 0.09, paint, side * cw, 1.02, -0.56, { rot: [0.9, 0, 0] });
      addBox(tilt, 0.07, 0.5, 0.1, paint, side * cw, 1.04, 0.94, { rot: [-0.9, 0, 0] });
      addBox(tilt, 0.06, 0.06, 1.1, paintDark, side * (roof.w / 2 - 0.04), roof.y + 0.045, -0.03, {});
    }
  } else {
    for (const side of [-1, 1]) {
      addBox(tilt, 0.065, 0.76, 0.085, paint, side * cw, 1.16, -0.71, { rot: [0.88, 0, 0] });
      addBox(tilt, 0.065, 0.5, 0.085, paint, side * cw, 1.19, 0.1, { rot: [0, 0, 0] });
      addBox(tilt, 0.07, 0.75, 0.095, paint, side * cw, 1.17, 1.06, { rot: [-0.87, 0, 0] });
      addBox(tilt, 0.06, 0.055, roof.len, paintDark, side * (roof.w / 2 - 0.04), roof.y + 0.045, roof.z0, {});
    }
  }

  // bumpers, grille, lights
  const frontZ = -half - 0.015, rearZ = half + 0.015;
  addBox(tilt, W * 0.94, 0.17, 0.18, trim, 0, 0.42, frontZ, {});
  addBox(tilt, W * 0.94, 0.17, 0.18, trim, 0, 0.42, rearZ, {});
  addBox(tilt, W * 0.44, 0.13, 0.06, trim, 0, 0.67, frontZ - 0.055, {});
  for (let i = 0; i < 4; i++) addBox(tilt, W * 0.42, 0.016, 0.075, chrome, 0, 0.625 + i * 0.03, frontZ - 0.07, { castShadow: false });
  for (const side of [-1, 1]) {
    addBox(tilt, 0.3, 0.14, 0.065, headMat, side * (W / 2 - 0.28), 0.68, frontZ - 0.045, { castShadow: false });
    addBox(tilt, 0.26, 0.12, 0.06, tailMat, side * (W / 2 - 0.25), 0.72, rearZ + 0.045, { castShadow: false });
    addBox(tilt, 0.16, 0.09, 0.09, paint, side * (W / 2 + 0.05), 1.0, -0.82, {});
  }
  // license plate
  addBox(tilt, 0.48, 0.14, 0.03, new THREE.MeshStandardMaterial({ color: 0xe6d8ad, roughness: 0.6 }), 0, 0.56, rearZ + 0.095, { castShadow: false });
  // exhaust
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.2, 8), chrome);
  exhaust.rotation.x = Math.PI / 2; exhaust.position.set(-W * 0.28, 0.3, rearZ + 0.08); tilt.add(exhaust);

  // wheels
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pivot = makeWheel(wheelR, 0.27, tireMat, hubMat);
    pivot.position.set(sx * (W / 2 - 0.08), wheelR, sz * wheelBase);
    root.add(pivot);
    wheels.push({ pivot, front: sz < 0, side: sx, mesh: pivot.userData.tire });
  }

  // side mirrors
  for (const side of [-1, 1]) addBox(tilt, 0.16, 0.09, 0.1, paint, side * (W / 2 + 0.08), 0.98, -0.86, {});

  // ---------------------------------------------------------------------------
  // Animated body parts: two front doors, hood (with engine bay) and trunk.
  // Front of the car is local -Z. Hinges sit at the front edge of each door,
  // the cowl end of the hood and the cabin end of the trunk lid.
  // ---------------------------------------------------------------------------
  const cfg = type === 'sports' ? {
    doorFront: -0.78, doorRear: 0.46, doorBottom: 0.28, doorTop: 0.94, windowTop: 1.21,
    hoodCowl: -1.24, hoodFront: -2.14, hoodHingeY: 0.93, hoodDrop: 0.07, hoodW: W * 0.78,
    trunkFront: 1.32, trunkRear: 2.14, trunkHingeY: 0.98, trunkDrop: 0.075, trunkW: W * 0.76,
  } : type === 'suv' ? {
    doorFront: -1.16, doorRear: -0.18, doorBottom: 0.38, doorTop: 1.16, windowTop: 1.68,
    hoodCowl: -1.99, hoodFront: -2.34, hoodHingeY: 1.135, hoodDrop: 0.045, hoodW: W * 0.82,
    trunkFront: 1.38, trunkRear: 2.30, trunkHingeY: 1.16, trunkDrop: 0.035, trunkW: W * 0.82,
  } : {
    doorFront: -0.86, doorRear: 0.10, doorBottom: 0.31, doorTop: 1.00, windowTop: 1.42,
    hoodCowl: -1.38, hoodFront: -2.22, hoodHingeY: 0.985, hoodDrop: 0.075, hoodW: W * 0.80,
    trunkFront: 1.38, trunkRear: 2.22, trunkHingeY: 1.055, trunkDrop: 0.105, trunkW: W * 0.78,
  };

  const bayMat = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: 0.92, metalness: 0.15 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x33383d, roughness: 0.55, metalness: 0.65 });
  const engineCoverMat = new THREE.MeshStandardMaterial({ color: type === 'sports' ? 0x8f2620 : 0x7c8389, roughness: 0.42, metalness: 0.55 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.95 });
  const batteryMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.74, metalness: 0.2 });
  const coolantMat = new THREE.MeshStandardMaterial({ color: 0x9bbfca, roughness: 0.35, metalness: 0.15, transparent: true, opacity: 0.85 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x4b4a35, roughness: 0.95 });

  const parts = { doors: { left: null, right: null }, hood: null, trunk: null };

  // Driver placement (local to tilt) per body style: left-hand drive.
  const driver = type === 'sports'
    ? { x: -W * 0.19, y: -0.65, z: -0.08 }
    : type === 'suv'
      ? { x: -W * 0.19, y: -0.32, z: -0.24 }
      : { x: -W * 0.19, y: -0.50, z: -0.14 };

  // Visible cabin interior: dashboard, steering wheel and front seats. All of
  // it sits behind the transparent glass and turns with the car body.
  {
    const seatX = W * 0.19;
    const dashY = cfg.doorTop + 0.015;
    const dashZ = driver.z - 0.58;
    addBox(tilt, cabinWidth * 0.82, 0.13, 0.24, bayMat, 0, dashY, dashZ, { castShadow: false });
    addBox(tilt, cabinWidth * 0.72, 0.028, 0.09, trim, 0, dashY + 0.078, dashZ - 0.07, { castShadow: false });
    // steering wheel (tilted toward the driver)
    const wheelGrp = new THREE.Group();
    wheelGrp.position.set(driver.x, dashY + 0.055, driver.z - 0.42);
    wheelGrp.rotation.x = -0.30;
    tilt.add(wheelGrp);
    parts.steeringWheel = wheelGrp;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 18), trim);
    rim.castShadow = false; wheelGrp.add(rim);
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.022, 0.024), chrome);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.024), chrome);
    spokeV.position.y = -0.07;
    wheelGrp.add(spokeH, spokeV);
    // front seats + rear bench base
    const seatBaseY = cfg.doorTop - 0.14;
    const backBottom = cfg.doorTop - 0.10;
    const backTop = Math.min(roof.y - 0.055, backBottom + 0.46);
    const backH = Math.max(0.22, backTop - backBottom);
    for (const sx of [-seatX, seatX]) {
      addBox(tilt, 0.42, 0.10, 0.46, trim, sx, seatBaseY, driver.z + 0.04, { castShadow: false });
      addBox(tilt, 0.42, backH, 0.10, trim, sx, backBottom + backH / 2, driver.z + 0.29, { castShadow: false });
      addBox(tilt, 0.24, 0.13, 0.085, trim, sx, Math.min(roof.y - 0.12, backTop + 0.045), driver.z + 0.28, { castShadow: false });
    }
    if (type !== 'sports') {
      addBox(tilt, cabinWidth * 0.76, 0.10, 0.40, trim, 0, seatBaseY, 0.82, { castShadow: false });
    }
    // center console / handbrake tunnel
    addBox(tilt, 0.20, 0.16, 0.72, trim, 0, seatBaseY + 0.02, driver.z + 0.34, { castShadow: false });
  }

  // Doors (driver on the left, passenger on the right)
  {
    const doorLen = cfg.doorRear - cfg.doorFront;
    const panelH = cfg.doorTop - cfg.doorBottom;
    const winH = Math.max(0.12, cfg.windowTop - cfg.doorTop);
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (W / 2 + 0.04), cfg.doorBottom, cfg.doorFront);
      tilt.add(pivot);
      // painted outer skin and dark inner card
      addBox(pivot, 0.03, panelH, doorLen, paint, side * 0.006, panelH / 2, doorLen / 2, {});
      addBox(pivot, 0.01, panelH * 0.82, doorLen * 0.84, trim, -side * 0.002, panelH * 0.52, doorLen * 0.5, { castShadow: false });
      // lower body moulding + beltline strip
      addBox(pivot, 0.032, 0.04, doorLen * 0.94, paintDark, side * 0.012, panelH * 0.28, doorLen * 0.5, { castShadow: false });
      addBox(pivot, 0.036, 0.032, doorLen, trim, side * 0.008, panelH - 0.016, doorLen / 2, { castShadow: false });
      // side window pane (leans inward toward the cabin roof)
      const pane = addBox(pivot, 0.022, winH, doorLen * 0.78, glass, -side * 0.072, panelH + winH / 2, doorLen * 0.48, { castShadow: false });
      pane.rotation.z = side * 0.2;
      // door handle
      addBox(pivot, 0.026, 0.038, 0.16, chrome, side * 0.028, panelH * 0.72, doorLen * 0.78, { castShadow: false });
      // small red marker at the trailing edge
      addBox(pivot, 0.03, 0.03, 0.05, tailMat, side * 0.018, panelH * 0.76, doorLen * 0.97, { castShadow: false });
      parts.doors[side < 0 ? 'left' : 'right'] = {
        pivot, axis: 'y', closedRot: 0, openRot: side * 1.08, angle: 0, target: 0, speed: 3.4,
        pane, broken: false,
      };
    }
  }

  // Hood + detailed engine bay underneath
  {
    const hoodLen = cfg.hoodCowl - cfg.hoodFront;
    const baseRot = -Math.atan2(cfg.hoodDrop, hoodLen);
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, cfg.hoodHingeY, cfg.hoodCowl);
    hoodPivot.rotation.x = baseRot;
    tilt.add(hoodPivot);
    addBox(hoodPivot, cfg.hoodW, 0.032, hoodLen, paint, 0, 0, -hoodLen / 2, {});
    // under-hood insulation pad
    addBox(hoodPivot, cfg.hoodW * 0.8, 0.008, hoodLen * 0.72, trim, 0, -0.018, -hoodLen / 2, { castShadow: false });
    // twin character creases on top of the hood
    for (const sx of [-1, 1]) {
      addBox(hoodPivot, 0.022, 0.008, hoodLen * 0.84, paintDark, sx * cfg.hoodW * 0.25, 0.019, -hoodLen / 2, { castShadow: false });
    }
    // bonnet catch
    addBox(hoodPivot, 0.05, 0.02, 0.05, chrome, 0, 0.006, -hoodLen + 0.03, { castShadow: false });
    parts.hood = { pivot: hoodPivot, axis: 'x', closedRot: baseRot, openRot: baseRot + 0.98, angle: 0, target: 0, speed: 2.7 };

    const bay = new THREE.Group();
    bay.position.set(0, cfg.hoodHingeY - 0.038, cfg.hoodCowl);
    bay.rotation.x = baseRot;
    tilt.add(bay);
    const bayW = cfg.hoodW * 0.82;
    const bayLen = hoodLen * 0.82;
    const midZ = -hoodLen * 0.47;
    addBox(bay, bayW, 0.008, bayLen, bayMat, 0, 0, midZ, { castShadow: false });
    // engine block, cylinder head cover, intake runners
    addBox(bay, bayW * 0.42, 0.014, bayLen * 0.38, engineMat, 0, 0.007, midZ, { castShadow: false });
    addBox(bay, bayW * 0.38, 0.008, bayLen * 0.32, engineCoverMat, 0, 0.018, midZ, { castShadow: false });
    addBox(bay, bayW * 0.06, 0.01, bayLen * 0.34, chrome, -bayW * 0.12, 0.02, midZ, { castShadow: false });
    addBox(bay, bayW * 0.06, 0.01, bayLen * 0.34, chrome, bayW * 0.12, 0.02, midZ, { castShadow: false });
    // round air filter / oil cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 12), chrome);
    cap.position.set(bayW * 0.15, 0.024, midZ + bayLen * 0.13); bay.add(cap);
    // battery with terminals
    addBox(bay, bayW * 0.2, 0.017, bayLen * 0.18, batteryMat, bayW * 0.35, 0.009, midZ + bayLen * 0.18, { castShadow: false });
    addBox(bay, 0.03, 0.006, 0.03, engineCoverMat, bayW * 0.31, 0.02, midZ + bayLen * 0.14, { castShadow: false });
    addBox(bay, 0.03, 0.006, 0.03, chrome, bayW * 0.39, 0.02, midZ + bayLen * 0.14, { castShadow: false });
    // coolant reservoir
    addBox(bay, bayW * 0.18, 0.015, bayLen * 0.15, coolantMat, -bayW * 0.36, 0.008, midZ + bayLen * 0.2, { castShadow: false });
    // fuse box
    addBox(bay, bayW * 0.15, 0.012, bayLen * 0.12, trim, bayW * 0.36, 0.006, midZ - bayLen * 0.18, { castShadow: false });
    // radiator support at the front
    addBox(bay, bayW * 0.9, 0.014, 0.045, engineMat, 0, 0.008, midZ - bayLen * 0.48, { castShadow: false });
  }

  // Trunk lid + cargo compartment underneath
  {
    const trunkLen = cfg.trunkRear - cfg.trunkFront;
    const baseRot = Math.atan2(cfg.trunkDrop, trunkLen);
    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, cfg.trunkHingeY, cfg.trunkFront);
    trunkPivot.rotation.x = baseRot;
    tilt.add(trunkPivot);
    addBox(trunkPivot, cfg.trunkW, 0.032, trunkLen, paint, 0, 0, trunkLen / 2, {});
    addBox(trunkPivot, cfg.trunkW * 0.8, 0.008, trunkLen * 0.72, trim, 0, -0.018, trunkLen / 2, { castShadow: false });
    for (const sx of [-1, 1]) {
      addBox(trunkPivot, 0.022, 0.008, trunkLen * 0.8, paintDark, sx * cfg.trunkW * 0.24, 0.019, trunkLen / 2, { castShadow: false });
    }
    // little chrome trunk handle / badge
    addBox(trunkPivot, 0.34, 0.03, 0.03, chrome, 0, 0.005, trunkLen - 0.06, { castShadow: false });
    parts.trunk = { pivot: trunkPivot, axis: 'x', closedRot: baseRot, openRot: baseRot - 1.02, angle: 0, target: 0, speed: 2.7 };

    const bay = new THREE.Group();
    bay.position.set(0, cfg.trunkHingeY - 0.038, cfg.trunkFront);
    bay.rotation.x = baseRot;
    tilt.add(bay);
    const tW = cfg.trunkW * 0.84;
    const tLen = trunkLen * 0.82;
    const midZ = trunkLen * 0.48;
    addBox(bay, tW, 0.008, tLen, bayMat, 0, 0, midZ, { castShadow: false });
    // spare wheel laid flat
    const spareR = Math.min(tW * 0.22, 0.3);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(spareR, spareR, 0.012, 18), rubberMat);
    spare.position.set(-tW * 0.24, 0.009, midZ + tLen * 0.03); bay.add(spare);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(spareR * 0.48, spareR * 0.48, 0.016, 12), hubMat);
    spareHub.position.copy(spare.position); spareHub.position.y += 0.001; bay.add(spareHub);
    // canvas duffel bag + straps
    addBox(bay, tW * 0.38, 0.018, tLen * 0.34, canvasMat, tW * 0.22, 0.009, midZ, { castShadow: false });
    addBox(bay, tW * 0.4, 0.006, 0.035, trim, tW * 0.22, 0.019, midZ - tLen * 0.08, { castShadow: false });
    addBox(bay, tW * 0.4, 0.006, 0.035, trim, tW * 0.22, 0.019, midZ + tLen * 0.08, { castShadow: false });
    // red roadside toolkit
    addBox(bay, tW * 0.16, 0.016, tLen * 0.14, engineCoverMat, tW * 0.24, 0.008, midZ - tLen * 0.28, { castShadow: false });
  }

  // Extra small details shared by every model: wipers, fuel flap, front plate,
  // roof aerial (non-police), side sill trim.
  {
    const wiperZ = cfg.hoodCowl - 0.04;
    const wiperY = cfg.hoodHingeY - 0.005;
    for (const sx of [-0.2, 0.22]) {
      addBox(tilt, 0.52, 0.014, 0.02, trim, sx, wiperY, wiperZ, { rot: [0.3, 0, sx < 0 ? -0.08 : 0.08], castShadow: false });
    }
    // fuel filler flap on the rear right quarter
    addBox(tilt, 0.02, 0.13, 0.16, paintDark, (W / 2 + 0.042), cfg.doorTop - 0.16, cfg.trunkFront - 0.18, { castShadow: false });
    // front license plate
    addBox(tilt, 0.46, 0.13, 0.025, new THREE.MeshStandardMaterial({ color: 0xe6d8ad, roughness: 0.6 }), 0, 0.5, -L / 2 - 0.10, { castShadow: false });
    if (type !== 'police' && type !== 'sports') {
      const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.62, 5), trim);
      aerial.position.set(0.48, roof.y + 0.34, roof.z0 + roof.len * 0.42); tilt.add(aerial);
    }
  }

  const lights = { red: null, blue: null, white: null };
  const extras = {};

  if (type === 'police') {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1c2c4c, roughness: 0.45, metalness: 0.3 });
    for (const side of [-1, 1]) {
      addBox(tilt, 0.012, 0.18, L * 0.74, stripeMat, side * (W / 2 + 0.037), 0.64, 0.08, { castShadow: false });
      addBox(tilt, 0.012, 0.05, L * 0.74, new THREE.MeshStandardMaterial({ color: 0xb58b2a, roughness: 0.45, metalness: 0.4 }), side * (W / 2 + 0.039), 0.56, 0.08, { castShadow: false });
    }
    const lcpdTex = makeTransparentTextTexture('LCPD', { color: '#1b2a47', sub: 'LIBERTY CITY POLICE', w: 640, h: 220 });
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.43), new THREE.MeshBasicMaterial({ map: lcpdTex, transparent: true, depthWrite: false, toneMapped: false }));
      decal.position.set(side * (W / 2 + 0.041), 0.79, 0.72);
      decal.rotation.y = side * Math.PI / 2;
      tilt.add(decal);
    }
    // push bar
    for (const sx of [-0.46, 0.46]) addBox(tilt, 0.075, 0.56, 0.075, trim, sx, 0.58, frontZ - 0.18, {});
    addBox(tilt, 1.22, 0.075, 0.075, trim, 0, 0.62, frontZ - 0.19, {});
    addBox(tilt, 1.22, 0.075, 0.075, trim, 0, 0.82, frontZ - 0.19, {});
    // roof lightbar
    const barBase = addBox(tilt, 1.26, 0.075, 0.36, trim, 0, roof.y + 0.1, 0.06, {});
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb51616, emissive: 0xff1a1a, emissiveIntensity: 0.45, roughness: 0.3 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1a3fb5, emissive: 0x1f4dff, emissiveIntensity: 0.45, roughness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e4, emissive: 0xfff2d0, emissiveIntensity: 0.5, roughness: 0.3 });
    const redL = addBox(tilt, 0.46, 0.135, 0.29, redMat, -0.34, roof.y + 0.2, 0.06, { castShadow: false });
    const blueL = addBox(tilt, 0.46, 0.135, 0.29, blueMat, 0.34, roof.y + 0.2, 0.06, { castShadow: false });
    addBox(tilt, 0.18, 0.14, 0.27, whiteMat, 0, roof.y + 0.2, 0.06, { castShadow: false });
    lights.red = redMat; lights.blue = blueMat; lights.white = whiteMat;
    // spotlight + antenna
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 10), chrome);
    spot.rotation.x = Math.PI / 2; spot.position.set(-0.58, 1.0, -0.78); tilt.add(spot);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 5), trim);
    ant.position.set(0.55, roof.y + 0.38, 0.9); tilt.add(ant);
    extras.siren = true;
  }

  if (type === 'taxi') {
    const checkerTex = makeCheckerTexture();
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.72, 0.15), new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6 }));
      stripe.position.set(side * (W / 2 + 0.039), 0.63, 0.05);
      stripe.rotation.y = side * Math.PI / 2;
      tilt.add(stripe);
    }
    const signMat = new THREE.MeshStandardMaterial({ color: 0xf3d77a, emissive: 0xffc94a, emissiveIntensity: 0.8, roughness: 0.4 });
    addBox(tilt, 0.66, 0.19, 0.26, signMat, 0, roof.y + 0.14, 0.06, {});
    const taxiTex = makeSignTexture('TAXI', { bg: '#f3d77a', fg: '#181818', accent: '#181818', border: '#181818', w: 384, h: 128 });
    for (const dir of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.165), new THREE.MeshBasicMaterial({ map: taxiTex, toneMapped: false }));
      p.position.set(0, roof.y + 0.145, 0.06 + dir * 0.136);
      p.rotation.y = dir < 0 ? Math.PI : 0;
      tilt.add(p);
    }
    // medallion number on front fender
    const medTex = makeTransparentTextTexture('2T41', { color: '#1b1b1b', font: '900 86px "Barlow Condensed", Arial, sans-serif', w: 256, h: 128 });
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: medTex, transparent: true, depthWrite: false, toneMapped: false }));
      decal.position.set(side * (W / 2 + 0.040), 0.8, -1.3);
      decal.rotation.y = side * Math.PI / 2;
      tilt.add(decal);
    }
  }

  if (type === 'sports') {
    // rear spoiler
    for (const sx of [-0.6, 0.6]) addBox(tilt, 0.08, 0.22, 0.16, trim, sx, 1.0, half - 0.3, {});
    addBox(tilt, 1.62, 0.07, 0.34, paintDark, 0, 1.13, half - 0.28, {});
    // hood vents travel with the opening hood
    for (const sx of [-0.32, 0.32]) addBox(parts.hood.pivot, 0.28, 0.025, 0.42, trim, sx, 0.024, -0.54, { rot: [-0.06, 0, 0], castShadow: false });
  }

  if (type === 'suv') {
    for (const sx of [-0.58, 0.58]) addBox(tilt, 0.08, 0.16, 0.2, trim, sx, 0.95, -half + 0.12, {});
  }

  // Collapse the dozens of static body boxes into one mesh per material and
  // do the same for each animated panel (doors, hood, trunk).
  const animatedPivots = [parts.doors.left.pivot, parts.doors.right.pivot, parts.hood.pivot, parts.trunk.pivot];
  for (const key of ['left', 'right']) {
    const d = parts.doors[key];
    mergeGroupByMaterial(d.pivot, d.pane ? [d.pane] : []);
  }
  mergeGroupByMaterial(parts.hood.pivot);
  mergeGroupByMaterial(parts.trunk.pivot);
  mergeGroupByMaterial(tilt, parts.steeringWheel ? animatedPivots.concat([parts.steeringWheel]) : animatedPivots);

  return { root, tilt, wheels, lights, spec, extras, parts, driver };
}

export function createVehicle(scene, world, type = 'sedan', opts = {}) {
  const spec = CAR_TYPES[type] || CAR_TYPES.sedan;
  const color = opts.color ?? spec.colors[Math.floor(Math.random() * spec.colors.length)];
  const built = buildCarMesh(type, color);
  const root = built.root;
  scene.add(root);
  const v = {
    type, name: opts.name || spec.name, color, spec, root, tilt: built.tilt, wheels: built.wheels, lights: built.lights, extras: built.extras,
    parts: built.parts, driver: built.driver, lastDoorSide: 'left',
    pos: new THREE.Vector3(opts.x || 0, 0.04, opts.z || 0), heading: opts.heading || 0, vel: new THREE.Vector3(), speed: 0,
    steering: 0, steerVisual: 0, radius: spec.radius, health: 100, maxHealth: 100, isPolice: type === 'police',
    isPlayer: false, sirenOn: false, ai: null, stunned: 0, impact: 0, wheelSpin: 0, label: opts.label || spec.name,
    parked: !!opts.parked, missionLocked: false, unlocked: !!opts.unlocked,
  };
  placeVehicle(v, opts.x || 0, opts.z || 0, opts.heading || 0, world);
  return v;
}

// Animated parts API ---------------------------------------------------------
export function setVehiclePart(v, name, open) {
  const p = v && v.parts && v.parts[name];
  if (p) p.target = open ? 1 : 0;
}

export function setVehicleDoor(v, side, open) {
  const doors = v && v.parts && v.parts.doors;
  if (!doors) return;
  const key = side === 'right' || side === 1 ? 'right' : 'left';
  if (doors[key]) doors[key].target = open ? 1 : 0;
}

export function updateVehicleParts(v, dt) {
  const parts = v && v.parts;
  if (!parts) return;
  for (const p of [parts.doors.left, parts.doors.right, parts.hood, parts.trunk]) {
    if (!p || p.angle === p.target) continue;
    const step = (p.speed || 3) * dt;
    if (p.angle < p.target) p.angle = Math.min(p.target, p.angle + step);
    else p.angle = Math.max(p.target, p.angle - step);
    const t = p.angle;
    const e = t * t * (3 - 2 * t);
    p.pivot.rotation[p.axis] = p.closedRot + (p.openRot - p.closedRot) * e;
  }
}

export function placeVehicle(v, x, z, heading, world) {
  v.pos.set(x, world ? world.groundHeightAt(x, z) : 0.04, z);
  v.heading = heading;
  v.vel.set(0, 0, 0);
  v.speed = 0;
  v.root.position.copy(v.pos);
  v.root.rotation.y = -heading;
}

export function stepVehicle(v, dt, input, world) {
  const spec = v.spec;
  const throttle = clamp(input.throttle || 0, -1, 1);
  const steerIn = clamp(input.steer || 0, -1, 1);
  const handbrake = !!input.handbrake;
  const f = { x: Math.sin(v.heading), z: -Math.cos(v.heading) };
  const r = { x: Math.cos(v.heading), z: Math.sin(v.heading) };
  let vf = v.vel.x * f.x + v.vel.z * f.z;
  let vr = v.vel.x * r.x + v.vel.z * r.z;

  const maxSpeed = spec.maxSpeed * (v.health < 30 ? 0.75 : 1);
  if (throttle > 0) {
    if (vf < maxSpeed) vf += spec.accel * throttle * dt * (vf < 0 ? 1.7 : 1);
  } else if (throttle < 0) {
    if (vf > -spec.reverseMax) vf += spec.accel * 0.78 * throttle * dt;
  }
  // rolling resistance + engine braking
  const drag = throttle === 0 ? 0.85 : 0.22;
  vf -= vf * drag * dt;
  const brake = handbrake ? 15 : (throttle === 0 ? 1.4 : 0.25);
  if (Math.abs(vf) < brake * dt) vf = 0; else vf -= Math.sign(vf) * brake * dt;
  if (vf > maxSpeed) vf -= (vf - maxSpeed) * 2.5 * dt;
  if (vf < -spec.reverseMax) vf += (-spec.reverseMax - vf) * 2.5 * dt;

  // lateral grip
  const grip = handbrake ? 1.15 : 7.5;
  vr -= vr * Math.min(1, grip * dt);

  // steering
  const absV = Math.abs(vf);
  const speedFactor = clamp(absV / 5.0, 0, 1);
  const steerMax = spec.steerRate * (1 - 0.48 * clamp(absV / spec.maxSpeed, 0, 1));
  if (absV > 0.2) {
    v.heading += steerIn * steerMax * speedFactor * dt * Math.sign(vf) * (handbrake ? 1.28 : 1);
  }

  // build new velocity
  v.vel.x = f.x * vf + r.x * vr;
  v.vel.z = f.z * vf + r.z * vr;

  v.pos.x += v.vel.x * dt;
  v.pos.z += v.vel.z * dt;

  const hitWalk = world.constrainToWalkable(v.pos, v.radius * 0.82);
  const hitCol = world.resolveColliders(v.pos, v.radius * 0.86);
  if (hitWalk.hit || hitCol.hit) {
    let nx = 0, nz = 0;
    if (hitWalk.hit) { nx += hitWalk.nx; nz += hitWalk.nz; }
    if (hitCol.hit) { nx += hitCol.nx; nz += hitCol.nz; }
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const vn = v.vel.x * nx + v.vel.z * nz;
    if (vn < 0) { v.vel.x -= nx * vn * 1.2; v.vel.z -= nz * vn * 1.2; }
    const sp = Math.hypot(v.vel.x, v.vel.z);
    if (sp > 2) { v.vel.x *= 0.72; v.vel.z *= 0.72; }
    v.impact = Math.max(v.impact, clamp(absV / 24, 0, 1));
  }

  // recompute speed
  v.speed = v.vel.x * f.x + v.vel.z * f.z;
  v.pos.y = world.groundHeightAt(v.pos.x, v.pos.z);
  v.root.position.copy(v.pos);
  v.root.rotation.y = -v.heading;

  // visuals
  v.steerVisual += (steerIn * 0.5 - v.steerVisual) * Math.min(1, dt * 9);
  v.wheelSpin -= (v.speed / spec.wheelR) * dt;
  for (const w of v.wheels) {
    // Positive steer turns the car right; model front is local -Z, so a right
    // turn needs a negative Y rotation on the wheel pivots.
    if (w.front) w.pivot.rotation.y = -v.steerVisual;
    w.mesh.rotation.x = v.wheelSpin;
  }
  if (v.parts && v.parts.steeringWheel) v.parts.steeringWheel.rotation.z = -steerIn * 1.85;
  const rollTarget = steerIn * clamp(absV / spec.maxSpeed, 0, 1) * 0.055;
  const pitchTarget = clamp(throttle, -1, 1) * (throttle > 0 ? 0.018 : -0.028) * clamp(absV / 8 + 0.2, 0, 1);
  v.tilt.rotation.z += (rollTarget - v.tilt.rotation.z) * Math.min(1, dt * 6);
  v.tilt.rotation.x += (pitchTarget - v.tilt.rotation.x) * Math.min(1, dt * 6);
  v.impact *= Math.max(0, 1 - dt * 4);
}

export function updateSirenVisual(v, time) {
  if (!v.lights.red || !v.lights.blue) return;
  if (v.sirenOn) {
    const t = time * 10.5;
    const a = Math.sin(t) > 0;
    v.lights.red.emissiveIntensity = a ? 4.8 : 0.25;
    v.lights.blue.emissiveIntensity = a ? 0.25 : 4.8;
    v.lights.white.emissiveIntensity = 0.8 + 0.6 * Math.sin(t * 2);
  } else {
    v.lights.red.emissiveIntensity = 0.35;
    v.lights.blue.emissiveIntensity = 0.35;
    if (v.lights.white) v.lights.white.emissiveIntensity = 0.35;
  }
}

// Kinematic traffic helpers -------------------------------------------------
export function spawnTrafficVehicle(v, t, dir, lane, world) {
  const s = world.sampleTrafficAt(t);
  const x = s.x + s.rx * lane, z = s.z + s.rz * lane;
  const heading = dir > 0 ? Math.atan2(s.tx, -s.tz) : Math.atan2(-s.tx, s.tz);
  v.pos.set(x, world.groundHeightAt(x, z) + 0.02, z);
  v.heading = heading;
  v.speed = dir * v.ai.speed;
  v.root.position.copy(v.pos);
  v.root.rotation.y = -heading;
  v.tilt.rotation.set(0, 0, 0);
}

export function stepTrafficVehicle(v, dt, world) {
  const ai = v.ai;
  if (!ai) return;
  if (v.stunned > 0) {
    v.stunned = Math.max(0, v.stunned - dt);
    v.speed *= Math.max(0, 1 - dt * 2.5);
    return;
  }
  const total = world.trafficSamples.total;
  const sgn = ai.dir;
  let t = ai.t + (sgn * ai.speed * dt) / total;
  // Loop across the full route (city streets + open bridge).
  if (t > 0.985) t = 0.02;
  if (t < 0.015) t = 0.98;
  ai.t = t;
  const s = world.sampleTrafficAt(t);
  const lane = ai.lane;
  const x = s.x + s.rx * lane, z = s.z + s.rz * lane;
  const targetHeading = sgn > 0 ? Math.atan2(s.tx, -s.tz) : Math.atan2(-s.tx, s.tz);
  let diff = targetHeading - v.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  v.heading += diff * Math.min(1, dt * 6);
  v.pos.x = x; v.pos.z = z;
  v.pos.y = world.groundHeightAt(x, z) + 0.015;
  v.speed = sgn * ai.speed;
  v.root.position.copy(v.pos);
  v.root.rotation.y = -v.heading;
  v.wheelSpin -= (v.speed / v.spec.wheelR) * dt;
  for (const w of v.wheels) {
    if (w.front) w.pivot.rotation.y = -clamp(diff * 1.2, -0.4, 0.4);
    w.mesh.rotation.x = v.wheelSpin;
  }
}

export { CAR_TYPES };
