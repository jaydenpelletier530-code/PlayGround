import * as THREE from 'three';
import { mergeGroupVertexColor } from './optimize.js';

const SKIN = 0xc28a66;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One shared vertex-coloured material for every merged character part, so the
// whole cast renders with a single shader program and a few dozen draw calls.
const HUMAN_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.68, metalness: 0.06,
});

// Shared small-detail materials (reused by every character).
const SHARED = {
  eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.4 }),
  eyeDark: new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.35 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a34a, roughness: 0.32, metalness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.3, metalness: 0.8 }),
  sole: new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.9 }),
  lip: new THREE.MeshStandardMaterial({ color: 0x7a4a3c, roughness: 0.75 }),
  mouthLine: new THREE.MeshStandardMaterial({ color: 0x4a2a22, roughness: 0.8 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x1c242b, roughness: 0.18, metalness: 0.55 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.45, metalness: 0.4 }),
  lace: new THREE.MeshStandardMaterial({ color: 0xd6cebc, roughness: 0.8 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 0.72 }),
  strap: new THREE.MeshStandardMaterial({ color: 0x33251a, roughness: 0.82 }),
};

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
    hairStyle = 'short', beard = false, glasses = false, hood = false, chain = false,
    watch = false, tie = null, badge = false, earrings = false,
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
  const pantsDarkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pants).multiplyScalar(0.78), roughness: 0.92 });
  const shoesDarkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(shoes).multiplyScalar(0.62), roughness: 0.7 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x5a422c, roughness: 0.86 });
  const bagDarkMat = new THREE.MeshStandardMaterial({ color: 0x3c2b1d, roughness: 0.86 });
  const capMat = cap ? new THREE.MeshStandardMaterial({ color: cap, roughness: 0.8 }) : null;
  const tieMat = tie ? new THREE.MeshStandardMaterial({ color: tie, roughness: 0.7 }) : null;

  // ---- Legs -------------------------------------------------------------
  const legGeo = new THREE.CapsuleGeometry(0.098, 0.62, 4, 8);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.115, 0.31);
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.115, 0.94, 0);
    const leg = mesh(legGeo, pantsMat, 0, -0.4, 0);
    if (female) leg.scale.set(0.9, 0.98, 0.9);
    pivot.add(leg);
    // cargo pocket on the outer thigh + stitched knee seam
    const thigh = mesh(new THREE.BoxGeometry(0.125, 0.15, 0.03), pantsDarkMat, side * 0.092, -0.33, 0.0);
    thigh.rotation.y = side * Math.PI / 2;
    pivot.add(thigh);
    const thighFlap = mesh(new THREE.BoxGeometry(0.135, 0.04, 0.036), pantsDarkMat, side * 0.095, -0.265, 0.0);
    thighFlap.rotation.y = side * Math.PI / 2;
    pivot.add(thighFlap);
    const knee = mesh(new THREE.BoxGeometry(0.13, 0.022, 0.022), pantsDarkMat, 0, -0.42, -0.096);
    pivot.add(knee);
    // trouser cuff
    const cuff = mesh(new THREE.CylinderGeometry(0.105, 0.1, 0.1, 8), pantsDarkMat, 0, -0.76, 0);
    pivot.add(cuff);
    // shoe: upper, toe cap, lace panel, heel counter and sole
    const shoe = mesh(shoeGeo, shoesMat, 0, -0.875, -0.055);
    pivot.add(shoe);
    const toe = mesh(new THREE.SphereGeometry(0.088, 10, 8), shoesMat, 0, -0.895, -0.17);
    toe.scale.set(0.98, 0.62, 0.72);
    pivot.add(toe);
    const laces = mesh(new THREE.BoxGeometry(0.072, 0.016, 0.105), SHARED.lace, 0, -0.81, -0.082);
    laces.rotation.x = 0.1;
    pivot.add(laces);
    const heel = mesh(new THREE.BoxGeometry(0.13, 0.075, 0.035), shoesDarkMat, 0, -0.855, 0.1);
    pivot.add(heel);
    const sole = mesh(new THREE.BoxGeometry(0.178, 0.03, 0.325), SHARED.sole, 0, -0.935, -0.058);
    pivot.add(sole);
    pivot.add(mesh(new THREE.BoxGeometry(0.176, 0.038, 0.1), shoesDarkMat, 0, -0.912, -0.205));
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

  // ---- Jacket detailing ---------------------------------------------------
  // waist belt with brass buckle
  const belt = mesh(new THREE.CylinderGeometry(0.252, 0.256, 0.075, 14), SHARED.belt, 0, -0.378, 0);
  belt.scale.set(1.27, 1, 0.75);
  torsoGroup.add(belt);
  torsoGroup.add(mesh(new THREE.BoxGeometry(0.08, 0.062, 0.026), SHARED.brass, 0, -0.378, -0.19));
  torsoGroup.add(mesh(new THREE.BoxGeometry(0.045, 0.032, 0.03), SHARED.belt, 0, -0.378, -0.194));
  // lapels framing the zip
  for (const side of [-1, 1]) {
    const lapel = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.026), jacketDarkMat, side * 0.082, 0.165, -0.17);
    lapel.rotation.z = side * 0.36;
    torsoGroup.add(lapel);
    // chest pocket with flap and brass snap
    const chestP = mesh(new THREE.BoxGeometry(0.11, 0.1, 0.02), jacketDarkMat, side * 0.17, 0.105, -0.156);
    chestP.rotation.y = side * -0.24;
    torsoGroup.add(chestP);
    const chestFlap = mesh(new THREE.BoxGeometry(0.12, 0.032, 0.026), jacketMat, side * 0.17, 0.148, -0.16);
    chestFlap.rotation.y = side * -0.24;
    torsoGroup.add(chestFlap);
    const snap = mesh(new THREE.SphereGeometry(0.013, 6, 5), SHARED.brass, side * 0.168, 0.132, -0.176);
    torsoGroup.add(snap);
    // slanted hip pocket
    const hipP = mesh(new THREE.BoxGeometry(0.15, 0.052, 0.022), jacketDarkMat, side * 0.16, -0.21, -0.152);
    hipP.rotation.z = side * -0.2;
    hipP.rotation.y = side * -0.2;
    torsoGroup.add(hipP);
  }
  // ribbed shirt collar peeking above the jacket
  const neckband = mesh(new THREE.CylinderGeometry(0.102, 0.128, 0.065, 12), shirtMat, 0, 0.388, -0.012);
  torsoGroup.add(neckband);

  if (hood) {
    const hoodBack = mesh(new THREE.SphereGeometry(0.19, 12, 8), jacketDarkMat, 0, 0.3, 0.15);
    hoodBack.scale.set(1.5, 0.62, 0.72);
    torsoGroup.add(hoodBack);
    const hoodRim = mesh(new THREE.TorusGeometry(0.135, 0.05, 6, 14, Math.PI * 1.15), jacketDarkMat, 0, 0.335, 0.07);
    hoodRim.rotation.x = Math.PI / 2 + 0.32;
    hoodRim.rotation.z = -0.3;
    torsoGroup.add(hoodRim);
    // drawstrings
    for (const side of [-1, 1]) {
      torsoGroup.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 5), SHARED.lace, side * 0.055, 0.2, -0.168));
    }
  }

  if (chain) {
    const ch = mesh(new THREE.TorusGeometry(0.088, 0.012, 5, 16, Math.PI), SHARED.brass, 0, 0.31, -0.162);
    ch.rotation.set(0.4, 0, Math.PI);
    torsoGroup.add(ch);
    const pendant = mesh(new THREE.BoxGeometry(0.036, 0.05, 0.016), SHARED.brass, 0, 0.208, -0.178);
    torsoGroup.add(pendant);
  }

  if (tieMat) {
    torsoGroup.add(mesh(new THREE.BoxGeometry(0.062, 0.055, 0.03), tieMat, 0, 0.305, -0.16));
    const blade = mesh(new THREE.ConeGeometry(0.052, 0.3, 4), tieMat, 0, 0.14, -0.171);
    blade.rotation.x = Math.PI;
    blade.rotation.y = Math.PI / 4;
    blade.scale.z = 0.26;
    torsoGroup.add(blade);
  }

  if (bag) {
    const strap = mesh(new THREE.BoxGeometry(0.07, 0.86, 0.03), SHARED.strap, 0.02, -0.02, -0.164);
    strap.rotation.z = 0.62;
    torsoGroup.add(strap);
    torsoGroup.add(mesh(new THREE.BoxGeometry(0.085, 0.07, 0.034), SHARED.strap, 0.02, 0.06, 0.17));
    const bagMesh = mesh(new THREE.BoxGeometry(0.34, 0.28, 0.15), bagMat, -0.33, -0.26, 0.0);
    torsoGroup.add(bagMesh);
    const flap = mesh(new THREE.BoxGeometry(0.35, 0.12, 0.165), bagDarkMat, -0.33, -0.155, 0.0);
    torsoGroup.add(flap);
    const buckle = mesh(new THREE.BoxGeometry(0.05, 0.04, 0.022), SHARED.brass, -0.33, -0.2, -0.086);
    torsoGroup.add(buckle);
    const pocket = mesh(new THREE.BoxGeometry(0.22, 0.07, 0.02), bagDarkMat, -0.33, -0.3, -0.083);
    torsoGroup.add(pocket);
  }

  // ---- Arms -------------------------------------------------------------
  // Each arm has a shoulder pivot and an elbow pivot so a character can bend
  // the forearm (used for the GTA IV-style phone pose).
  const upperArmGeo = new THREE.CapsuleGeometry(0.083, 0.16, 4, 8);
  const lowerArmGeo = new THREE.CapsuleGeometry(0.079, 0.17, 4, 8);
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.335, 1.5, 0);
    const cap = mesh(new THREE.SphereGeometry(0.115, 10, 8), jacketMat, 0, 0, 0);
    cap.scale.set(1, 0.95, 0.92);
    pivot.add(cap);
    // stitched seam down the outside of the upper sleeve
    pivot.add(mesh(new THREE.BoxGeometry(0.016, 0.22, 0.022), jacketDarkMat, side * 0.074, -0.17, 0));
    const upper = mesh(upperArmGeo, jacketMat, 0, -0.17, 0);
    if (female) upper.scale.set(0.86, 1, 0.86);
    pivot.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);
    pivot.add(elbow);
    elbow.userData.isElbow = true;
    // lower sleeve, cuff, wrist watch, and hand all swing from the elbow
    elbow.add(mesh(new THREE.BoxGeometry(0.016, 0.2, 0.022), jacketDarkMat, side * 0.071, -0.17, 0));
    const lower = mesh(lowerArmGeo, jacketMat, 0, -0.17, 0);
    if (female) lower.scale.set(0.86, 1, 0.86);
    elbow.add(lower);
    elbow.add(mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.085, 8), jacketDarkMat, 0, -0.29, 0));
    elbow.add(mesh(new THREE.SphereGeometry(0.016, 6, 5), SHARED.brass, side * 0.07, -0.29, -0.048));
    if (watch && side === -1) {
      elbow.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.036, 10, 1, true), SHARED.steel, 0, -0.33, 0));
      const dial = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 10), SHARED.frame, 0, -0.33, -0.076);
      dial.rotation.x = Math.PI / 2;
      elbow.add(dial);
      const face = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 10), SHARED.eyeWhite, 0, -0.33, -0.078);
      face.rotation.x = Math.PI / 2;
      elbow.add(face);
    }
    // hand: palm, knuckles, curled fingers and thumb
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.385, 0);
    if (female) handGroup.scale.setScalar(0.88);
    const hand = mesh(new THREE.SphereGeometry(0.073, 10, 8), skinMat, 0, 0, 0);
    hand.scale.set(0.9, 1.1, 1.0);
    handGroup.add(hand);
    const knuckles = mesh(new THREE.BoxGeometry(0.106, 0.034, 0.09), skinMat, 0, -0.024, 0.0);
    handGroup.add(knuckles);
    const fingers = mesh(new THREE.BoxGeometry(0.102, 0.078, 0.084), skinMat, 0, -0.058, -0.016);
    fingers.rotation.x = -0.28;
    handGroup.add(fingers);
    const thumb = mesh(new THREE.CapsuleGeometry(0.024, 0.05, 3, 6), skinMat, -side * 0.072, 0.008, -0.038);
    thumb.rotation.z = side * 0.75;
    handGroup.add(thumb);
    elbow.add(handGroup);
    pivot.rotation.z = side * 0.07;
    rig.add(pivot);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);
  const elbowL = armL.children.find((c) => c.userData.isElbow);
  const elbowR = armR.children.find((c) => c.userData.isElbow);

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
  const head = mesh(new THREE.SphereGeometry(0.145, 20, 16), skinMat, 0, 0.03, 0);
  head.scale.set(0.94, 1.12, 1.0);
  headGroup.add(head);
  // jaw + chin block for a less spherical skull
  const jaw = mesh(new THREE.SphereGeometry(0.118, 14, 10), skinMat, 0, -0.06, -0.018);
  jaw.scale.set(0.93, 0.82, 0.98);
  headGroup.add(jaw);
  headGroup.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), skinMat, 0, -0.118, -0.088));
  // cheekbones
  for (const side of [-1, 1]) {
    const cheek = mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat, side * 0.082, -0.008, -0.092);
    cheek.scale.set(1, 0.82, 0.7);
    headGroup.add(cheek);
  }
  // ears with inner concha + lobes
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat, side * 0.133, 0.022, 0.008);
    ear.scale.set(0.55, 1, 0.78);
    headGroup.add(ear);
    const concha = mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color(skin).multiplyScalar(0.72), roughness: 0.8 }), side * 0.142, 0.024, 0.004);
    concha.scale.set(0.45, 1, 0.7);
    headGroup.add(concha);
    headGroup.add(mesh(new THREE.SphereGeometry(0.016, 7, 5), skinMat, side * 0.128, -0.012, 0.0));
    if (earrings) {
      headGroup.add(mesh(new THREE.TorusGeometry(0.017, 0.0045, 5, 10), SHARED.brass, side * 0.132, -0.03, 0.006));
    }
  }
  // eyes: sclera, iris, pupil, upper lid
  for (const side of [-1, 1]) {
    const sclera = mesh(new THREE.SphereGeometry(0.023, 10, 8), SHARED.eyeWhite, side * 0.055, 0.046, -0.123);
    sclera.scale.set(1.08, 0.62, 0.52);
    headGroup.add(sclera);
    const iris = mesh(new THREE.SphereGeometry(0.0125, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.4 }), side * 0.055, 0.046, -0.133);
    iris.scale.set(1, 1, 0.5);
    headGroup.add(iris);
    const pupil = mesh(new THREE.SphereGeometry(0.007, 7, 5), SHARED.eyeDark, side * 0.055, 0.046, -0.137);
    pupil.scale.set(1, 1, 0.45);
    headGroup.add(pupil);
    const lid = mesh(new THREE.BoxGeometry(0.05, 0.01, 0.016), skinMat, side * 0.055, 0.063, -0.126);
    lid.rotation.x = 0.25;
    headGroup.add(lid);
    const brow = mesh(new THREE.BoxGeometry(0.064, 0.015, 0.022), hairMat, side * 0.055, 0.08, -0.128);
    brow.rotation.z = side * 0.14;
    brow.rotation.y = side * -0.18;
    headGroup.add(brow);
  }
  // nose: bridge, tip and nostrils
  const bridge = mesh(new THREE.BoxGeometry(0.032, 0.078, 0.036), skinMat, 0, 0.024, -0.136);
  bridge.rotation.x = -0.18;
  headGroup.add(bridge);
  headGroup.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), skinMat, 0, -0.008, -0.152));
  for (const side of [-1, 1]) {
    headGroup.add(mesh(new THREE.SphereGeometry(0.015, 7, 5), skinMat, side * 0.026, -0.014, -0.142));
    const nostril = mesh(new THREE.SphereGeometry(0.0075, 6, 5), new THREE.MeshStandardMaterial({ color: 0x4a2c22, roughness: 0.8 }), side * 0.014, -0.022, -0.147);
    nostril.scale.set(1, 0.6, 0.5);
    headGroup.add(nostril);
  }
  // mouth: upper lip, lower lip and dark line
  const upperLip = mesh(new THREE.SphereGeometry(0.042, 10, 6), SHARED.lip, 0, -0.046, -0.131);
  upperLip.scale.set(1.05, 0.3, 0.4);
  headGroup.add(upperLip);
  const lowerLip = mesh(new THREE.SphereGeometry(0.036, 10, 6), SHARED.lip, 0, -0.06, -0.129);
  lowerLip.scale.set(1.0, 0.34, 0.42);
  headGroup.add(lowerLip);
  const mouth = mesh(new THREE.BoxGeometry(0.07, 0.008, 0.018), SHARED.mouthLine, 0, -0.053, -0.137);
  headGroup.add(mouth);

  // ---- Hair -------------------------------------------------------------
  const style = hairStyle === 'short' && female ? 'pony' : hairStyle;
  const topHair = mesh(new THREE.SphereGeometry(0.153, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat, 0, 0.04, 0.008);
  topHair.scale.set(0.97, 1.1, 1.03);
  headGroup.add(topHair);
  const backHair = mesh(new THREE.SphereGeometry(0.154, 18, 12, 0.08, Math.PI - 0.16, Math.PI * 0.22, Math.PI * 0.56), hairMat, 0, 0.035, 0.004);
  backHair.scale.set(0.96, 1.12, 1.02);
  headGroup.add(backHair);
  // sideburns
  for (const side of [-1, 1]) {
    const burn = mesh(new THREE.BoxGeometry(0.026, 0.07, 0.038), hairMat, side * 0.126, 0.036, -0.042);
    burn.rotation.y = side * 0.3;
    headGroup.add(burn);
  }
  if (style === 'buzz') {
    topHair.scale.set(0.985, 1.115, 1.04);
    backHair.scale.set(0.97, 1.125, 1.03);
  } else if (style === 'bun') {
    topHair.scale.set(0.97, 1.11, 1.03);
    const bun = mesh(new THREE.SphereGeometry(0.085, 12, 10), hairMat, 0, 0.1, 0.15);
    headGroup.add(bun);
    headGroup.add(mesh(new THREE.TorusGeometry(0.062, 0.018, 6, 12), hairMat, 0, 0.075, 0.128));
  } else if (style === 'pony' || style === 'long') {
    const tie = mesh(new THREE.TorusGeometry(0.045, 0.016, 6, 12), SHARED.belt, 0, 0.035, 0.158);
    headGroup.add(tie);
    const pony = mesh(new THREE.CapsuleGeometry(0.048, 0.24, 4, 8), hairMat, 0, -0.075, 0.178);
    pony.rotation.x = -0.24;
    headGroup.add(pony);
    if (style === 'long') {
      for (const side of [-1, 1]) {
        const lock = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), hairMat, side * 0.118, -0.095, 0.05);
        lock.rotation.x = 0.1; lock.rotation.z = side * 0.08;
        headGroup.add(lock);
      }
      const back = mesh(new THREE.CapsuleGeometry(0.07, 0.24, 4, 8), hairMat, 0, -0.1, 0.11);
      headGroup.add(back);
    }
  } else if (style === 'spiky') {
    // short shaved sides plus a tousled top of hair tufts
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rad = i === 0 ? 0 : 0.07 + (i % 2) * 0.03;
      const tuft = mesh(new THREE.ConeGeometry(0.036, 0.12, 5), hairMat, Math.cos(a) * rad, 0.17 + (i % 3) * 0.02, Math.sin(a) * rad + 0.005);
      tuft.rotation.set(Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4 + (i % 2 ? 0.2 : -0.2));
      headGroup.add(tuft);
    }
  }

  if (beard) {
    const beardMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.95 });
    const chinBeard = mesh(new THREE.SphereGeometry(0.07, 12, 10), beardMat, 0, -0.095, -0.068);
    chinBeard.scale.set(1.3, 0.78, 0.82);
    headGroup.add(chinBeard);
    for (const side of [-1, 1]) {
      const jawBeard = mesh(new THREE.BoxGeometry(0.045, 0.065, 0.08), beardMat, side * 0.092, -0.052, -0.06);
      jawBeard.rotation.y = side * 0.5;
      headGroup.add(jawBeard);
      const stache = mesh(new THREE.BoxGeometry(0.05, 0.018, 0.028), beardMat, side * 0.032, -0.034, -0.134);
      stache.rotation.z = side * 0.22;
      headGroup.add(stache);
    }
  }

  if (glasses) {
    for (const side of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.031, 0.006, 6, 16), SHARED.frame, side * 0.055, 0.046, -0.139);
      rim.scale.set(1.05, 0.82, 1);
      headGroup.add(rim);
      const lens = mesh(new THREE.CircleGeometry(0.029, 16), SHARED.lens, side * 0.055, 0.046, -0.141);
      lens.scale.set(1.05, 0.82, 1);
      lens.rotation.y = Math.PI;
      headGroup.add(lens);
      const temple = mesh(new THREE.BoxGeometry(0.008, 0.01, 0.12), SHARED.frame, side * 0.117, 0.05, -0.078);
      temple.rotation.y = side * 0.12;
      headGroup.add(temple);
    }
    headGroup.add(mesh(new THREE.BoxGeometry(0.036, 0.008, 0.01), SHARED.frame, 0, 0.054, -0.142));
  }

  if (cap && capMat) {
    const dome = mesh(new THREE.SphereGeometry(0.16, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat, 0, 0.088, 0);
    dome.scale.set(0.98, 0.85, 1.04);
    headGroup.add(dome);
    const brim = mesh(new THREE.BoxGeometry(0.235, 0.026, 0.18), capMat, 0, 0.085, -0.188);
    brim.rotation.x = -0.12;
    headGroup.add(brim);
    const underBrim = mesh(new THREE.BoxGeometry(0.2, 0.008, 0.15), SHARED.belt, 0, 0.076, -0.18);
    underBrim.rotation.x = -0.12;
    headGroup.add(underBrim);
    headGroup.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), capMat, 0, 0.228, 0));
    const capBand = mesh(new THREE.CylinderGeometry(0.152, 0.154, 0.036, 16, 1, true), new THREE.MeshStandardMaterial({ color: new THREE.Color(cap).multiplyScalar(0.72), roughness: 0.85 }), 0, 0.094, 0);
    capBand.scale.set(0.97, 1, 1.03);
    headGroup.add(capBand);
    // front crest patch
    const crest = mesh(new THREE.BoxGeometry(0.085, 0.058, 0.016), SHARED.eyeWhite, 0, 0.152, -0.148);
    crest.rotation.x = 0.42;
    headGroup.add(crest);
  }
  if (bandana) {
    const bMat = new THREE.MeshStandardMaterial({ color: bandana, roughness: 0.85 });
    const band = mesh(new THREE.CylinderGeometry(0.142, 0.137, 0.1, 16, 1, true), bMat, 0, -0.045, -0.005);
    band.scale.set(0.96, 1, 1.02);
    headGroup.add(band);
    // paisley dots on the bandana
    for (let i = 0; i < 6; i++) {
      const a = -1.1 + i * 0.44;
      const dot = mesh(new THREE.SphereGeometry(0.01, 6, 4), SHARED.eyeWhite, Math.sin(a) * 0.134, -0.045 + (i % 2 ? 0.018 : -0.018), -Math.cos(a) * 0.142);
      dot.scale.z = 0.4;
      headGroup.add(dot);
    }
    const knot = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), bMat, 0, -0.045, 0.15);
    headGroup.add(knot);
    const tail = mesh(new THREE.BoxGeometry(0.07, 0.17, 0.03), bMat, 0.03, -0.12, 0.165);
    tail.rotation.x = 0.3;
    headGroup.add(tail);
    const tail2 = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.025), bMat, -0.035, -0.1, 0.16);
    tail2.rotation.set(0.25, 0, -0.35);
    headGroup.add(tail2);
  }
  if (headphones) {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.4, metalness: 0.3 });
    const band = mesh(new THREE.TorusGeometry(0.155, 0.018, 6, 16, Math.PI), hpMat, 0, 0.06, 0.005);
    headGroup.add(band);
    for (const side of [-1, 1]) {
      const cup = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), hpMat, side * 0.15, 0.03, 0.0);
      cup.rotation.z = Math.PI / 2;
      headGroup.add(cup);
      const cushion = mesh(new THREE.TorusGeometry(0.04, 0.018, 6, 12), SHARED.frame, side * 0.126, 0.03, 0.0);
      cushion.rotation.y = Math.PI / 2;
      headGroup.add(cushion);
    }
  }

  // police badge + tie clip live on the torso
  if (badge) {
    const shield = mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.06, 5), SHARED.brass, -0.165, 0.16, -0.172);
    shield.rotation.x = Math.PI / 2;
    shield.rotation.z = Math.PI;
    torsoGroup.add(shield);
    const star = mesh(new THREE.SphereGeometry(0.014, 6, 5), SHARED.steel, -0.165, 0.16, -0.192);
    torsoGroup.add(star);
  }

  // Collapse each rigid limb / body part into a single vertex-coloured mesh.
  // This cuts the character from ~90 meshes to 6 draw calls while keeping all
  // articulated animation intact.
  mergeGroupVertexColor(legL, HUMAN_MAT);
  mergeGroupVertexColor(legR, HUMAN_MAT);
  mergeGroupVertexColor(torsoGroup, HUMAN_MAT);
  // Forearms are separate rigid parts so the elbow can bend independently.
  mergeGroupVertexColor(armL, HUMAN_MAT, [elbowL]);
  mergeGroupVertexColor(elbowL, HUMAN_MAT);
  // Keep the pistol separate so it can be hidden while the player is seated
  // behind the wheel (it still follows the right arm when visible).
  mergeGroupVertexColor(armR, HUMAN_MAT, [gun, elbowR]);
  mergeGroupVertexColor(elbowR, HUMAN_MAT);
  mergeGroupVertexColor(headGroup, HUMAN_MAT);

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
    parts: { torsoGroup, headGroup, armL, armR, elbowL, elbowR, legL, legR, torso, hem },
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

  // Relax elbows back to straight for normal walk / run / aim poses.
  if (h.parts.elbowL) h.parts.elbowL.rotation.x += (0 - h.parts.elbowL.rotation.x) * Math.min(1, dt * 12);
  if (h.parts.elbowR) h.parts.elbowR.rotation.x += (0 - h.parts.elbowR.rotation.x) * Math.min(1, dt * 12);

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

/**
 * Animate a humanoid swimming horizontally (body prone, head forward).
 * state: { phase, speed, ascend, descend, turning, pitch, dt }
 */
export function animateSwimming(h, state) {
  const dt = Math.min(state.dt || 0.016, 0.05);
  const { armL, armR, legL, legR, torsoGroup, headGroup } = h.parts;
  const rig = h.rig || h.parts.rig;
  const phase = state.phase || 0;
  const k = Math.min(1, dt * 9);
  const kFast = Math.min(1, dt * 13);
  const moving = (state.speed || 0) > 0.05;

  // Body horizontal (head toward -Z). Pitch up/down with vertical movement.
  const vertical = state.ascend ? 0.30 : state.descend ? -0.28 : 0;
  const targetX = -Math.PI / 2 + vertical + Math.sin(phase * 0.5) * 0.025;
  rig.rotation.x += (targetX - rig.rotation.x) * k;
  rig.rotation.z += ((state.turning || 0) * 0.22 - rig.rotation.z) * k;
  rig.position.y += (0 - rig.position.y) * k;
  // Recentrer le corps allongé autour de player.pos (les pieds sont à l'origine du rig).
  rig.position.z += (0.9 - rig.position.z) * k;

  // Freestyle arm stroke: arms sweep over the head then pull back.
  const stroke = (p) => 2.25 + Math.sin(p) * 1.05;
  armR.rotation.x += (stroke(phase) - armR.rotation.x) * kFast;
  armL.rotation.x += (stroke(phase + Math.PI) - armL.rotation.x) * kFast;
  armR.rotation.z += ((0.30 + Math.cos(phase) * 0.22) - armR.rotation.z) * k;
  armL.rotation.z += ((-0.30 - Math.cos(phase + Math.PI) * 0.22) - armL.rotation.z) * k;
  armR.rotation.y += (0 - armR.rotation.y) * k;
  armL.rotation.y += (0 - armL.rotation.y) * k;

  // Flutter kick: legs alternate up/down.
  const kickAmp = moving ? 0.36 : 0.14;
  const kick = Math.sin(phase * 2.15) * kickAmp;
  legR.rotation.x += (kick - legR.rotation.x) * kFast;
  legL.rotation.x += (-kick - legL.rotation.x) * kFast;
  legR.rotation.z += (0.03 - legR.rotation.z) * k;
  legL.rotation.z += (-0.03 - legL.rotation.z) * k;

  // Torso rolls gently side to side; head lifts to look ahead.
  torsoGroup.rotation.y += (Math.sin(phase) * 0.14 - torsoGroup.rotation.y) * k;
  torsoGroup.rotation.x += (0 - torsoGroup.rotation.x) * k;
  headGroup.rotation.x += ((0.72 + (state.pitch || 0) * 0.25) - headGroup.rotation.x) * k;
  headGroup.rotation.y += (0 - headGroup.rotation.y) * k;
}

/**
 * Pose the player seated behind the wheel of a car. The humanoid root is
 * parented to the vehicle's tilt group so it inherits body roll / pitch.
 * state: { dt, steer, speed, jolt }
 */
export function animateSeated(h, state = {}) {
  const dt = Math.min(state.dt || 0.016, 0.05);
  const k = 1 - Math.exp(-dt * 14);
  const { armL, armR, legL, legR, torsoGroup, headGroup } = h.parts;
  const rig = h.rig || h.parts.rig;
  const steer = clamp(state.steer || 0, -1, 1);
  const speedK = clamp(Math.abs(state.speed || 0) / 24, 0, 1);
  const jolt = clamp(state.jolt || 0, 0, 1);

  // Relax any walking / swimming pose left over from before entering.
  if (h.parts.elbowL) h.parts.elbowL.rotation.x += (0 - h.parts.elbowL.rotation.x) * k;
  if (h.parts.elbowR) h.parts.elbowR.rotation.x += (0 - h.parts.elbowR.rotation.x) * k;
  rig.position.x += (0 - rig.position.x) * k;
  rig.position.y += (0 - rig.position.y) * k;
  rig.position.z += (0 - rig.position.z) * k;
  rig.rotation.x += ((0.06 + speedK * 0.025 + jolt * 0.04) - rig.rotation.x) * k;
  rig.rotation.y += (0 - rig.rotation.y) * k;
  rig.rotation.z += ((steer * 0.05) - rig.rotation.z) * k;

  // Seated legs: thighs forward under the dash, knees slightly apart.
  legL.rotation.x += ((1.34 + steer * 0.02) - legL.rotation.x) * k;
  legR.rotation.x += ((1.34 - steer * 0.02) - legR.rotation.x) * k;
  legL.rotation.z += ((0.05) - legL.rotation.z) * k;
  legR.rotation.z += ((-0.05) - legR.rotation.z) * k;
  legL.rotation.y += (0 - legL.rotation.y) * k;
  legR.rotation.y += (0 - legR.rotation.y) * k;

  // Arms reach forward to the steering wheel and follow the steering input.
  armL.rotation.x += ((1.16) - armL.rotation.x) * k;
  armR.rotation.x += ((1.16) - armR.rotation.x) * k;
  armL.rotation.z += ((0.34 - steer * 0.10) - armL.rotation.z) * k;
  armR.rotation.z += ((-0.34 - steer * 0.10) - armR.rotation.z) * k;
  armL.rotation.y += ((0.12) - armL.rotation.y) * k;
  armR.rotation.y += ((-0.12) - armR.rotation.y) * k;

  torsoGroup.rotation.x += ((-0.02 + speedK * 0.035) - torsoGroup.rotation.x) * k;
  torsoGroup.rotation.y += ((steer * 0.09) - torsoGroup.rotation.y) * k;
  torsoGroup.rotation.z += ((steer * 0.025) - torsoGroup.rotation.z) * k;
  headGroup.rotation.x += ((0.015) - headGroup.rotation.x) * k;
  headGroup.rotation.y += ((steer * 0.16) - headGroup.rotation.y) * k;
  headGroup.rotation.z += ((-steer * 0.035) - headGroup.rotation.z) * k;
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
  const female = Math.random() < 0.4;
  const styles = female ? ['pony', 'long', 'bun', 'bun', 'long'] : ['short', 'short', 'buzz', 'spiky', 'bun'];
  return createHumanoid({
    ...p,
    hair: [0x1d1611, 0x2f2118, 0x4c3524, 0x6b5a4a, 0x151515, 0x8a6a45][Math.floor(Math.random() * 6)],
    skin: [0xc28a66, 0xa36d4f, 0x8a5a40, 0xd19a78, 0x6f4935][Math.floor(Math.random() * 5)],
    female,
    hairStyle: styles[Math.floor(Math.random() * styles.length)],
    beard: !female && Math.random() < 0.22,
    glasses: Math.random() < 0.24,
    earrings: female && Math.random() < 0.5,
    hood: Math.random() < 0.18,
    chain: !female && Math.random() < 0.16,
    watch: Math.random() < 0.28,
    tie: !female && Math.random() < 0.16 ? [0x7d2b2b, 0x2e4b66, 0x3d3d3d][Math.floor(Math.random() * 3)] : null,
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
