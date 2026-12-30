import * as THREE from 'three';

const SKIN = 0xc28a66;

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/**
 * Low-poly stylised humanoid with articulated limbs.
 * Local forward is -Z. Root origin is at the feet.
 */
export function createHumanoid(opts = {}) {
  const {
    jacket = 0x5b3b24, jacketDark = 0x452b19, pants = 0x1c2a3b, shoes = 0x35231a,
    skin = SKIN, hair = 0x1d1611, shirt = 0x2a2c2e, cap = null, bandana = null,
    bag = false, armed = false, scale = 0.96, female = false, headphones = false,
  } = opts;

  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const jacketMat = new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.56, metalness: 0.04 });
  const jacketDarkMat = new THREE.MeshStandardMaterial({ color: jacketDark, roughness: 0.6, metalness: 0.03 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.9 });
  const shoesMat = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.88 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.5, metalness: 0.4 });

  // ---- Legs -------------------------------------------------------------
  const legGeo = new THREE.CapsuleGeometry(0.098, 0.62, 4, 8);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.115, 0.31);
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.115, 0.94, 0);
    const leg = mesh(legGeo, pantsMat, 0, -0.4, 0);
    if (female) leg.scale.set(0.9, 0.98, 0.9);
    pivot.add(leg);
    const cuff = mesh(new THREE.CylinderGeometry(0.105, 0.1, 0.1, 8), pantsMat, 0, -0.76, 0);
    pivot.add(cuff);
    const shoe = mesh(shoeGeo, shoesMat, 0, -0.875, -0.055);
    pivot.add(shoe);
    const sole = mesh(new THREE.BoxGeometry(0.175, 0.03, 0.32), new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.9 }), 0, -0.935, -0.055);
    pivot.add(sole);
    rig.add(pivot);
    return pivot;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ---- Torso / jacket ---------------------------------------------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.26;
  rig.add(torsoGroup);

  const torsoGeo = new THREE.CapsuleGeometry(0.225, 0.33, 5, 12);
  const torso = mesh(torsoGeo, jacketMat, 0, 0, 0);
  torso.scale.set(1.28, 1.0, 0.72);
  torsoGroup.add(torso);

  // jacket hem / waistband
  const hem = mesh(new THREE.CylinderGeometry(0.255, 0.25, 0.12, 12), jacketDarkMat, 0, -0.36, 0);
  hem.scale.set(1.26, 1, 0.74);
  torsoGroup.add(hem);

  // shirt under collar (visible at front)
  const vNeck = mesh(new THREE.ConeGeometry(0.105, 0.24, 4), shirtMat, 0, 0.28, -0.135);
  vNeck.rotation.x = Math.PI;
  vNeck.rotation.y = Math.PI / 4;
  vNeck.scale.z = 0.35;
  torsoGroup.add(vNeck);

  // zipper
  const zipper = mesh(new THREE.BoxGeometry(0.022, 0.52, 0.016), darkMat, 0, -0.04, -0.166);
  torsoGroup.add(zipper);
  const zipPull = mesh(new THREE.BoxGeometry(0.035, 0.045, 0.02), new THREE.MeshStandardMaterial({ color: 0xb9a171, roughness: 0.35, metalness: 0.8 }), 0, 0.2, -0.172);
  torsoGroup.add(zipPull);

  // collar
  for (const side of [-1, 1]) {
    const col = mesh(new THREE.BoxGeometry(0.17, 0.09, 0.2), jacketDarkMat, side * 0.125, 0.365, -0.025);
    col.rotation.z = side * -0.32;
    col.rotation.y = side * 0.28;
    torsoGroup.add(col);
  }
  const collarBack = mesh(new THREE.BoxGeometry(0.36, 0.1, 0.09), jacketDarkMat, 0, 0.36, 0.095);
  torsoGroup.add(collarBack);

  // shoulder yoke seam (back) and vertical seams
  const yoke = mesh(new THREE.BoxGeometry(0.49, 0.035, 0.022), jacketDarkMat, 0, 0.19, 0.168);
  torsoGroup.add(yoke);
  for (const side of [-1, 1]) {
    const seam = mesh(new THREE.BoxGeometry(0.022, 0.44, 0.02), jacketDarkMat, side * 0.15, -0.08, 0.158);
    seam.rotation.z = side * 0.06;
    torsoGroup.add(seam);
    const pocket = mesh(new THREE.BoxGeometry(0.12, 0.045, 0.022), jacketDarkMat, side * 0.15, 0.15, 0.166);
    pocket.rotation.z = side * -0.12;
    torsoGroup.add(pocket);
  }
  // leather highlights on shoulders
  for (const side of [-1, 1]) {
    const panel = mesh(new THREE.SphereGeometry(0.125, 10, 8), jacketMat, side * 0.29, 0.27, 0);
    panel.scale.set(1.0, 0.72, 0.95);
    torsoGroup.add(panel);
  }

  if (bag) {
    const strap = mesh(new THREE.BoxGeometry(0.07, 0.8, 0.03), new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.8 }), 0.02, -0.02, -0.16);
    strap.rotation.z = 0.62;
    torsoGroup.add(strap);
    const bagMesh = mesh(new THREE.BoxGeometry(0.34, 0.28, 0.14), new THREE.MeshStandardMaterial({ color: 0x5a422c, roughness: 0.85 }), -0.32, -0.25, 0.02);
    torsoGroup.add(bagMesh);
  }

  // ---- Arms -------------------------------------------------------------
  const armGeo = new THREE.CapsuleGeometry(0.083, 0.5, 4, 8);
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.335, 1.5, 0);
    const cap = mesh(new THREE.SphereGeometry(0.115, 10, 8), jacketMat, 0, 0, 0);
    cap.scale.set(1, 0.95, 0.92);
    pivot.add(cap);
    const arm = mesh(armGeo, jacketMat, 0, -0.3, 0);
    if (female) arm.scale.set(0.86, 1, 0.86);
    pivot.add(arm);
    const cuff = mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.085, 8), jacketDarkMat, 0, -0.6, 0);
    pivot.add(cuff);
    const hand = mesh(new THREE.SphereGeometry(0.073, 10, 8), skinMat, 0, -0.695, 0);
    hand.scale.set(0.9, 1.1, 1.0);
    pivot.add(hand);
    pivot.rotation.z = side * 0.07;
    rig.add(pivot);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // pistol in right hand
  const gun = new THREE.Group();
  if (armed) {
    const slide = mesh(new THREE.BoxGeometry(0.048, 0.24, 0.062), darkMat, 0, -0.8, -0.015);
    const grip = mesh(new THREE.BoxGeometry(0.044, 0.11, 0.055), new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 0.7 }), 0, -0.7, 0.045);
    grip.rotation.x = 0.18;
    gun.add(slide, grip);
    armR.add(gun);
  }

  // ---- Head -------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.79;
  rig.add(headGroup);
  const neck = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 10), skinMat, 0, -0.1, 0);
  headGroup.add(neck);
  const head = mesh(new THREE.SphereGeometry(0.145, 18, 14), skinMat, 0, 0.03, 0);
  head.scale.set(0.94, 1.12, 1.0);
  headGroup.add(head);
  // ears
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat, side * 0.135, 0.02, 0.005);
    ear.scale.set(0.6, 1, 0.8);
    headGroup.add(ear);
  }
  // eyes / brows / nose / mouth
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.5 });
  for (const side of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeMat, side * 0.052, 0.048, -0.128);
    eye.scale.set(1.2, 0.8, 0.5);
    headGroup.add(eye);
    const brow = mesh(new THREE.BoxGeometry(0.06, 0.014, 0.02), hairMat, side * 0.052, 0.078, -0.132);
    brow.rotation.z = side * 0.12;
    headGroup.add(brow);
  }
  const nose = mesh(new THREE.ConeGeometry(0.028, 0.07, 6), skinMat, 0, 0.012, -0.15);
  nose.rotation.x = -Math.PI / 2;
  headGroup.add(nose);
  const mouth = mesh(new THREE.BoxGeometry(0.065, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: 0x6f4438, roughness: 0.8 }), 0, -0.052, -0.132);
  headGroup.add(mouth);

  // hair: top cap + back/sides
  const topHair = mesh(new THREE.SphereGeometry(0.153, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat, 0, 0.04, 0.008);
  topHair.scale.set(0.97, 1.1, 1.03);
  headGroup.add(topHair);
  const backHair = mesh(new THREE.SphereGeometry(0.154, 16, 10, 0.08, Math.PI - 0.16, Math.PI * 0.22, Math.PI * 0.56), hairMat, 0, 0.035, 0.004);
  backHair.scale.set(0.96, 1.12, 1.02);
  headGroup.add(backHair);
  if (female) {
    const bun = mesh(new THREE.SphereGeometry(0.09, 10, 8), hairMat, 0, 0.06, 0.16);
    headGroup.add(bun);
    const pony = mesh(new THREE.CapsuleGeometry(0.05, 0.22, 4, 6), hairMat, 0, -0.08, 0.17);
    pony.rotation.x = -0.25;
    headGroup.add(pony);
  }
  if (cap) {
    const capMat = new THREE.MeshStandardMaterial({ color: cap, roughness: 0.8 });
    const dome = mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat, 0, 0.085, 0);
    dome.scale.set(0.98, 0.85, 1.04);
    headGroup.add(dome);
    const brim = mesh(new THREE.BoxGeometry(0.23, 0.025, 0.18), capMat, 0, 0.085, -0.19);
    brim.rotation.x = -0.12;
    headGroup.add(brim);
  }
  if (bandana) {
    const bMat = new THREE.MeshStandardMaterial({ color: bandana, roughness: 0.85 });
    const band = mesh(new THREE.CylinderGeometry(0.14, 0.135, 0.1, 12, 1, true), bMat, 0, -0.045, -0.005);
    band.scale.set(0.96, 1, 1.02);
    headGroup.add(band);
    const knot = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), bMat, 0, -0.045, 0.15);
    headGroup.add(knot);
    const tail = mesh(new THREE.BoxGeometry(0.07, 0.17, 0.03), bMat, 0.03, -0.12, 0.165);
    tail.rotation.x = 0.3;
    headGroup.add(tail);
  }
  if (headphones) {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.4, metalness: 0.3 });
    const band = mesh(new THREE.TorusGeometry(0.155, 0.018, 6, 14, Math.PI), hpMat, 0, 0.06, 0.005);
    band.rotation.x = 0.0; band.rotation.z = 0;
    headGroup.add(band);
    for (const side of [-1, 1]) {
      const cup = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), hpMat, side * 0.15, 0.03, 0.0);
      cup.rotation.z = Math.PI / 2;
      headGroup.add(cup);
    }
  }

  // invisible hit box (used for raycasts)
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 1.95, 0.62),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  hitMesh.position.set(0, 0.97, 0);
  root.add(hitMesh);

  root.scale.setScalar(scale);

  const human = {
    root, rig, hitMesh, gun,
    parts: { torsoGroup, headGroup, armL, armR, legL, legR, torso, hem },
    phase: Math.random() * 6.28,
    aimBlend: 0, walkBlend: 0, dead: false, deadTime: 0, gun,
    kind: 'ped',
  };
  hitMesh.userData.human = human;
  return human;
}

/**
 * Animate humanoid limbs. All values are smoothed.
 * state: { speed, running, aiming, grounded, vy, dt, time, dead }
 */
export function animateHumanoid(h, state) {
  const dt = Math.min(state.dt || 0.016, 0.05);
  const { armL, armR, legL, legR, torsoGroup, headGroup } = h.parts;
  const rig = h.rig || h.parts.rig;
  const speed = state.speed || 0;
  const running = !!state.running;
  const aiming = !!state.aiming;
  const grounded = state.grounded !== false;

  if (h.dead) {
    h.deadTime += dt;
    const fall = Math.min(1, h.deadTime / 0.45);
    const ease = 1 - Math.pow(1 - fall, 3);
    rig.rotation.x = ease * (Math.PI / 2) * 0.96;
    rig.position.y = ease * 0.1;
    rig.position.z = ease * 0.18;
    armL.rotation.x += (0.3 - armL.rotation.x) * 0.15;
    armR.rotation.x += (-0.5 - armR.rotation.x) * 0.15;
    armL.rotation.z += (-0.9 - armL.rotation.z) * 0.15;
    armR.rotation.z += (0.75 - armR.rotation.z) * 0.15;
    legL.rotation.x += (0.08 - legL.rotation.x) * 0.15;
    legR.rotation.x += (-0.12 - legR.rotation.x) * 0.15;
    return;
  }
  rig.rotation.x = 0; rig.rotation.z = 0;
  rig.position.z = 0;

  const moving = speed > 0.15;
  h.walkBlend += ((moving ? 1 : 0) - h.walkBlend) * Math.min(1, dt * 9);
  h.aimBlend += ((aiming ? 1 : 0) - h.aimBlend) * Math.min(1, dt * 16);
  const amp = running ? 0.95 : 0.52;
  const freq = running ? 2.2 : 2.6;
  if (moving) h.phase += dt * speed * freq;

  const swing = Math.sin(h.phase) * amp * h.walkBlend;
  const cos = Math.cos(h.phase * 2);
  const aim = h.aimBlend;

  // Legs
  if (grounded) {
    legL.rotation.x = swing * (1 - aim * 0.55);
    legR.rotation.x = -swing * (1 - aim * 0.55);
  } else {
    legL.rotation.x += (0.55 - legL.rotation.x) * 0.15;
    legR.rotation.x += (-0.35 - legR.rotation.x) * 0.15;
  }
  // Arms: swing then blend to aiming pose
  const swingArmL = -swing * 0.72;
  const swingArmR = swing * 0.72;
  armL.rotation.x = swingArmL * (1 - aim) + (1.22 + (state.recoil || 0) * 0.15) * aim;
  armR.rotation.x = swingArmR * (1 - aim) + (1.48 + (state.recoil || 0) * 0.22) * aim;
  armL.rotation.z = -0.07 - aim * 0.26;
  armR.rotation.z = 0.07 + aim * 0.17;
  armL.rotation.y = aim * -0.28;
  armR.rotation.y = aim * 0.08;

  // torso bob / lean
  rig.position.y = moving && grounded ? Math.abs(cos) * (running ? 0.045 : 0.022) : Math.sin((state.time || 0) * 1.8 + h.phase) * 0.004;
  rig.rotation.x = (running ? -0.11 : -0.035) * h.walkBlend - aim * 0.02;
  torsoGroup.rotation.y = swing * 0.1 * (1 - aim * 0.5);
  torsoGroup.rotation.x = 0;
  headGroup.rotation.x = aim * 0.03;
  headGroup.rotation.y = -torsoGroup.rotation.y * 0.6;
  // subtle side sway
  rig.rotation.z = moving ? Math.sin(h.phase) * 0.015 : 0;
}

export function getMuzzleWorld(h, out = new THREE.Vector3()) {
  h.root.updateMatrixWorld(true);
  out.set(0, -0.95, -0.02);
  h.parts.armR.localToWorld(out);
  return out;
}

export function createPed(options = {}) {
  const palettes = [
    { jacket: 0x33465a, jacketDark: 0x263444, pants: 0x2c2c30, shirt: 0xd0c8b8, shoes: 0x2a1f19 },
    { jacket: 0x7a3b2c, jacketDark: 0x5c2a20, pants: 0x252a33, shirt: 0xd8cfbc, shoes: 0x30231c },
    { jacket: 0x4c5a3c, jacketDark: 0x37432b, pants: 0x2b2f38, shirt: 0xcfc5ae, shoes: 0x2a211c },
    { jacket: 0x8b6d3f, jacketDark: 0x6a5030, pants: 0x1f2c3d, shirt: 0xe0d7c3, shoes: 0x3a271d },
    { jacket: 0x4c3e58, jacketDark: 0x382d42, pants: 0x2a2b30, shirt: 0xd6cebf, shoes: 0x2b211d },
    { jacket: 0x2d2e33, jacketDark: 0x202125, pants: 0x3a3a3c, shirt: 0xb9b3a6, shoes: 0x241d19 },
  ];
  const p = palettes[options.variant ?? Math.floor(Math.random() * palettes.length)];
  return createHumanoid({
    ...p,
    hair: [0x1d1611, 0x2f2118, 0x4c3524, 0x6b5a4a, 0x151515][Math.floor(Math.random() * 5)],
    skin: [0xc28a66, 0xa36d4f, 0x8a5a40, 0xd19a78, 0x6f4935][Math.floor(Math.random() * 5)],
    female: Math.random() < 0.4,
    cap: Math.random() < 0.2 ? [0x2a3d55, 0x6b2f2a, 0x2f2f31][Math.floor(Math.random() * 3)] : null,
    bag: Math.random() < 0.25,
    headphones: Math.random() < 0.12,
    ...options,
  });
}

export function createEnemy(options = {}) {
  return createHumanoid({
    jacket: 0x2a2a2d, jacketDark: 0x1c1c1f, pants: 0x25262b, shoes: 0x1b1715,
    shirt: 0x7a2727, hair: 0x171310, skin: 0xb07a58, bandana: 0x9c2a22,
    armed: true, scale: 1.0, ...options,
  });
}
