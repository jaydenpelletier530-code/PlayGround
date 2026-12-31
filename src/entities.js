// Characters, creatures, first-person arm, particles, pickups and persistent body parts.
import * as THREE from '../vendor/three.module.js';

export const MOB_INFO = {
  sheep: { name: 'Mouton', hp: 8, radius: 0.56, height: 1.38, speed: 1.25, category: 'passive', meat: 1, drops: 'sheep' },
  cow: { name: 'Vache', hp: 10, radius: 0.66, height: 1.5, speed: 1.1, category: 'passive', meat: 2, drops: 'cow' },
  chicken: { name: 'Poule', hp: 4, radius: 0.34, height: 0.95, speed: 1.5, category: 'passive', meat: 1, drops: 'chicken' },
  zombie: { name: 'Zombie', hp: 16, radius: 0.4, height: 1.9, speed: 2.0, category: 'hostile', shards: 1 },
  skeleton: { name: 'Squelette', hp: 12, radius: 0.4, height: 1.85, speed: 2.1, category: 'hostile', shards: 1 },
  creeper: { name: 'Creeper', hp: 14, radius: 0.42, height: 1.76, speed: 1.85, category: 'hostile', shards: 2 }
};

const L = (tex, extra = {}) => new THREE.MeshLambertMaterial({ map: tex, ...extra });
const mesh = (w, h, d, mats) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
const faceMats = (side, face, top = side) => [side, side, top, side, face, side];

function cloneMaterials(root) {
  const mats = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const convert = (m) => {
      const c = m.clone();
      if (c.emissive) mats.push(c);
      return c;
    };
    o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
  });
  return mats;
}

function addShadowBlob(root, radius) {
  const g = new THREE.CircleGeometry(radius, 14);
  const m = new THREE.MeshBasicMaterial({ color: 0x06100a, transparent: true, opacity: 0.32, depthWrite: false });
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.035;
  mesh.renderOrder = 1;
  mesh.userData.blob = true;
  root.add(mesh);
}

function makePivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// Mob models (all face +Z, origin at feet)
// ---------------------------------------------------------------------------
function makeSheep(T) {
  const wool = L(T.wool), face = L(T.sheepFace), leg = L(T.sheepLeg);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const torso = mesh(0.8, 0.72, 1.22, wool); torso.position.set(0, 0.93, -0.04); body.add(torso);
  const back = mesh(0.64, 0.18, 0.92, wool); back.position.set(0, 1.36, -0.04); body.add(back);
  for (const [x, z, r] of [[-0.38, 0.34, 0.5], [0.38, 0.3, 0.5], [-0.39, -0.38, -0.4], [0.39, -0.36, -0.4]]) {
    const tuft = mesh(0.24, 0.5, 0.42, wool); tuft.position.set(x, 0.94, z); tuft.rotation.x = r; body.add(tuft);
  }
  const head = makePivot(body, 0, 1.05, 0.62);
  const skull = mesh(0.54, 0.5, 0.5, faceMats(wool, face, wool)); skull.position.set(0, 0.08, 0); head.add(skull);
  const cap = mesh(0.6, 0.2, 0.56, wool); cap.position.set(0, 0.36, -0.03); head.add(cap);
  const forelock = mesh(0.22, 0.16, 0.16, wool); forelock.position.set(0.03, 0.34, 0.22); head.add(forelock);
  const tail = mesh(0.2, 0.24, 0.2, wool); tail.position.set(0, 1.03, -0.7); body.add(tail);
  const legs = [];
  for (const x of [-0.25, 0.25]) for (const z of [-0.36, 0.34]) {
    const p = makePivot(body, x, 0.58, z);
    const l = mesh(0.19, 0.55, 0.19, leg); l.position.y = -0.27; p.add(l);
    legs.push(p);
  }
  addShadowBlob(root, 0.62);
  return { root, body, anim: { legs, head, tail, kind: 'sheep' } };
}

function makeCow(T) {
  const bodyM = L(T.cowBody), face = L(T.cowFace), legM = L(T.cowLeg), horn = L(T.horn), pink = L(T.pink);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const torso = mesh(0.84, 0.8, 1.4, bodyM); torso.position.set(0, 1.0, -0.03); body.add(torso);
  const shoulder = mesh(0.76, 0.26, 0.8, bodyM); shoulder.position.set(0, 1.42, 0.02); body.add(shoulder);
  const head = makePivot(body, 0, 1.22, 0.78);
  const skull = mesh(0.58, 0.56, 0.56, faceMats(bodyM, face, bodyM)); skull.position.set(0, 0.04, 0); head.add(skull);
  for (const s of [-1, 1]) {
    const h = mesh(0.11, 0.24, 0.11, horn); h.position.set(s * 0.31, 0.38, -0.02); h.rotation.z = -s * 0.38; head.add(h);
    const ear = mesh(0.17, 0.09, 0.1, bodyM); ear.position.set(s * 0.36, 0.16, -0.02); ear.rotation.z = -s * 0.25; head.add(ear);
  }
  const fringe = mesh(0.3, 0.14, 0.12, bodyM); fringe.position.set(0.08, 0.32, 0.24); head.add(fringe);
  const udder = mesh(0.26, 0.16, 0.34, pink); udder.position.set(0, 0.56, -0.32); body.add(udder);
  const tailP = makePivot(body, 0, 1.35, -0.72);
  const tail = mesh(0.07, 0.62, 0.07, bodyM); tail.position.set(0, -0.3, -0.03); tailP.add(tail);
  const tuft = mesh(0.14, 0.18, 0.13, L(T.darkWood)); tuft.position.set(0, -0.64, -0.05); tailP.add(tuft);
  const legs = [];
  for (const x of [-0.27, 0.27]) for (const z of [-0.46, 0.44]) {
    const p = makePivot(body, x, 0.62, z);
    const l = mesh(0.22, 0.62, 0.22, legM); l.position.y = -0.31; p.add(l);
    legs.push(p);
  }
  addShadowBlob(root, 0.72);
  return { root, body, anim: { legs, head, tail: tailP, kind: 'cow' } };
}

function makeChicken(T) {
  const bodyM = L(T.chickenBody), faceM = L(T.chickenFace), wingM = L(T.chickenWing), legM = L(T.chickenLeg), beak = L(T.beak), wattle = L(T.wattle);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const torso = mesh(0.44, 0.4, 0.56, bodyM); torso.position.set(0, 0.5, -0.02); body.add(torso);
  const head = makePivot(body, 0, 0.8, 0.24);
  const skull = mesh(0.34, 0.34, 0.32, faceMats(bodyM, faceM, bodyM)); skull.position.set(0, 0.02, 0); head.add(skull);
  const bk = mesh(0.16, 0.1, 0.17, beak); bk.position.set(0, -0.02, 0.23); head.add(bk);
  const wt = mesh(0.11, 0.15, 0.09, wattle); wt.position.set(0, -0.16, 0.17); head.add(wt);
  const comb = mesh(0.08, 0.11, 0.14, wattle); comb.position.set(0, 0.22, 0.02); head.add(comb);
  const wings = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.24, 0.56, -0.03);
    const w = mesh(0.09, 0.3, 0.42, wingM); w.position.set(0, -0.12, 0); p.add(w); wings.push(p);
  }
  const tailP = makePivot(body, 0, 0.64, -0.3);
  for (const [dx, rot] of [[-0.11, 0.35], [0, 0.55], [0.11, 0.35]]) {
    const f = mesh(0.1, 0.12, 0.38, bodyM); f.position.set(dx, 0.1, -0.18); f.rotation.x = -rot; tailP.add(f);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.11, 0.3, 0);
    const l = mesh(0.07, 0.3, 0.07, legM); l.position.y = -0.15; p.add(l);
    const foot = mesh(0.17, 0.05, 0.2, legM); foot.position.set(0, -0.285, 0.05); p.add(foot); legs.push(p);
  }
  addShadowBlob(root, 0.36);
  return { root, body, anim: { legs, head, wings, tail: tailP, kind: 'chicken' } };
}

function makeZombie(T) {
  const skin = L(T.zombieSkin), faceM = L(T.zombieFace), shirt = L(T.zombieShirt), pants = L(T.zombiePants), shoes = L(T.shoes);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.15, 0.74, 0);
    const l = mesh(0.25, 0.66, 0.26, pants); l.position.y = -0.33; p.add(l);
    const sh = mesh(0.27, 0.16, 0.3, shoes); sh.position.set(0, -0.65, 0.02); p.add(sh); legs.push(p);
  }
  const torso = mesh(0.58, 0.72, 0.32, shirt); torso.position.set(0, 1.08, 0); body.add(torso);
  const hem = mesh(0.6, 0.12, 0.34, shirt); hem.position.set(0, 0.76, 0); body.add(hem);
  const head = makePivot(body, 0, 1.66, 0.01);
  const skull = mesh(0.55, 0.55, 0.55, faceMats(skin, faceM, L(T.hair, { color: 0x40543a }))); skull.position.y = 0.02; head.add(skull);
  const arms = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.39, 1.36, 0.02);
    p.rotation.x = -1.32 + (s > 0 ? 0.1 : 0);
    const sleeve = mesh(0.24, 0.22, 0.24, shirt); sleeve.position.y = -0.1; p.add(sleeve);
    const arm = mesh(0.21, 0.62, 0.21, skin); arm.position.y = -0.42; p.add(arm);
    const claw = mesh(0.22, 0.15, 0.26, skin); claw.position.set(0, -0.73, 0.05); p.add(claw); arms.push(p);
  }
  addShadowBlob(root, 0.48);
  return { root, body, anim: { legs, arms, head, kind: 'zombie' } };
}

function makeSkeleton(T) {
  const bone = L(T.bone), faceM = L(T.skeletonFace), ribs = L(T.ribs), wood = L(T.darkWood);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.13, 0.76, 0);
    const l = mesh(0.13, 0.7, 0.14, bone); l.position.y = -0.35; p.add(l);
    const knee = mesh(0.16, 0.1, 0.17, bone); knee.position.set(0, -0.35, 0.02); p.add(knee);
    const foot = mesh(0.16, 0.1, 0.26, bone); foot.position.set(0, -0.69, 0.06); p.add(foot); legs.push(p);
  }
  const pelvis = mesh(0.4, 0.2, 0.22, bone); pelvis.position.set(0, 0.82, 0); body.add(pelvis);
  const torso = mesh(0.42, 0.62, 0.22, ribs); torso.position.set(0, 1.2, 0); body.add(torso);
  const shoulders = mesh(0.62, 0.11, 0.16, bone); shoulders.position.set(0, 1.48, 0); body.add(shoulders);
  const neck = mesh(0.1, 0.14, 0.1, bone); neck.position.set(0, 1.56, 0); body.add(neck);
  const head = makePivot(body, 0, 1.82, 0.01);
  const skull = mesh(0.48, 0.48, 0.46, faceMats(bone, faceM, bone)); head.add(skull);
  const jaw = mesh(0.34, 0.1, 0.36, bone); jaw.position.set(0, -0.27, 0.03); head.add(jaw);
  const arms = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.34, 1.44, 0);
    const upper = mesh(0.13, 0.36, 0.13, bone); upper.position.y = -0.18; p.add(upper);
    const lower = mesh(0.12, 0.36, 0.12, bone); lower.position.y = -0.5; p.add(lower);
    const hand = mesh(0.15, 0.13, 0.16, bone); hand.position.y = -0.72; p.add(hand);
    arms.push(p);
  }
  // pose: right arm holds the bow forward, left arm draws
  arms[0].rotation.x = -1.25; arms[0].rotation.z = -0.2;
  arms[1].rotation.x = -1.05; arms[1].rotation.z = 0.45;
  const bow = new THREE.Group();
  const grip = mesh(0.07, 0.3, 0.08, wood); bow.add(grip);
  for (const s of [-1, 1]) {
    const limb = mesh(0.065, 0.36, 0.07, wood); limb.position.set(0, s * 0.3, 0.0); limb.rotation.z = s * 0.42; bow.add(limb);
    const tip = mesh(0.06, 0.18, 0.065, wood); tip.position.set(-s * 0.12, s * 0.46, 0.0); tip.rotation.z = s * 0.9; bow.add(tip);
  }
  const string = mesh(0.015, 0.95, 0.015, L(T.wool, { color: 0xe8e2d0 })); string.position.set(-0.23, 0, 0); bow.add(string);
  bow.position.set(-0.43, 1.08, 0.36); bow.rotation.x = -0.08; body.add(bow);
  addShadowBlob(root, 0.46);
  return { root, body, anim: { legs, arms, head, bow, kind: 'skeleton' } };
}

function makeCreeper(T) {
  const skin = L(T.creeperSkin), face = L(T.creeperFace);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) {
    const l = mesh(0.27, 0.38, 0.27, skin); l.position.set(x, 0.19, z); body.add(l);
  }
  const torso = mesh(0.56, 0.88, 0.38, skin); torso.position.set(0, 0.82, 0); body.add(torso);
  const head = makePivot(body, 0, 1.5, 0.02);
  const skull = mesh(0.58, 0.58, 0.58, faceMats(skin, face, skin)); head.add(skull);
  addShadowBlob(root, 0.48);
  return { root, body, anim: { legs: [], head, kind: 'creeper' } };
}

// ---------------------------------------------------------------------------
// Steve aux Yeux Blancs (the guide, and the player skin reference)
// ---------------------------------------------------------------------------
export function makeSteve(T, whiteEyes = true) {
  const skin = L(T.skin), shirt = L(T.shirt), pants = L(T.pants), shoes = L(T.shoes), hair = L(T.hair);
  const faceTx = whiteEyes ? T.whiteFace : T.playerFace;
  const face = whiteEyes ? new THREE.MeshBasicMaterial({ map: faceTx, toneMapped: false }) : L(faceTx);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.15, 0.76, 0);
    const l = mesh(0.26, 0.66, 0.28, pants); l.position.y = -0.33; p.add(l);
    const sh = mesh(0.28, 0.18, 0.31, shoes); sh.position.set(0, -0.65, 0.025); p.add(sh); legs.push(p);
  }
  const torso = mesh(0.6, 0.72, 0.34, shirt); torso.position.set(0, 1.08, 0); body.add(torso);
  const hem = mesh(0.62, 0.12, 0.36, shirt); hem.position.set(0, 0.76, 0); body.add(hem);
  const head = makePivot(body, 0, 1.66, 0.01);
  const skull = mesh(0.56, 0.56, 0.56, [hair, hair, hair, skin, face, hair]); skull.position.y = 0.02; head.add(skull);
  if (whiteEyes) {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    for (const s of [-1, 1]) {
      const eye = mesh(0.13, 0.075, 0.025, eyeMat); eye.position.set(s * 0.125, 0.04, 0.288); head.add(eye);
    }
    // tiny radiance halo so the eyes stay readable at night
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({
      map: makeGlowTexture(), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    }));
    aura.position.set(0, 0.02, 0.3); head.add(aura);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const p = makePivot(body, s * 0.4, 1.36, 0);
    const sleeve = mesh(0.26, 0.26, 0.28, shirt); sleeve.position.y = -0.1; p.add(sleeve);
    const arm = mesh(0.23, 0.48, 0.25, skin); arm.position.y = -0.45; p.add(arm);
    const hand = mesh(0.24, 0.14, 0.26, skin); hand.position.y = -0.73; p.add(hand);
    arms.push(p);
  }
  // crystalline sword in the right hand
  const sword = new THREE.Group();
  const blade = mesh(0.07, 0.72, 0.16, new THREE.MeshLambertMaterial({ color: 0xbff7fa, emissive: 0x3ed6e2, emissiveIntensity: 0.85 }));
  blade.position.y = 0.52; sword.add(blade);
  const tip = mesh(0.05, 0.16, 0.08, blade.material); tip.position.y = 0.94; tip.rotation.y = Math.PI / 4; sword.add(tip);
  const guard = mesh(0.1, 0.09, 0.38, L(T.planks)); guard.position.y = 0.14; sword.add(guard);
  const grip = mesh(0.08, 0.26, 0.08, L(T.darkWood)); grip.position.y = -0.02; sword.add(grip);
  sword.position.set(0, -0.72, 0.1); sword.rotation.x = 1.35; sword.rotation.z = 0.12; arms[1].add(sword);
  addShadowBlob(root, 0.48);
  if (whiteEyes) {
    const haloLight = new THREE.PointLight(0xa9efff, 10.5, 7.5, 2);
    haloLight.position.set(0, 1.75, 0.25); root.add(haloLight);
    root.userData.haloLight = haloLight;
    const orb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({
      map: makeGlowTexture(), color: 0xaef4ff, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    }));
    orb.position.set(0, 1.68, 0.32); orb.userData.auraOrb = true; body.add(orb);
  }
  return { root, body, anim: { legs, arms, head, sword, kind: 'steve' } };
}

let _glowTex = null;
function makeGlowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(200,245,255,0.55)');
  g.addColorStop(0.6, 'rgba(130,220,255,0.16)'); g.addColorStop(1, 'rgba(100,200,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c); _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

// ---------------------------------------------------------------------------
// Entity kit: manages creation and per-frame cosmetic animation data
// ---------------------------------------------------------------------------
export class EntityKit {
  constructor(scene, atlas, T) {
    this.scene = scene; this.atlas = atlas; this.T = T;
  }
  createMob(kind, x, y, z, home = null) {
    const builder = { sheep: makeSheep, cow: makeCow, chicken: makeChicken, zombie: makeZombie, skeleton: makeSkeleton, creeper: makeCreeper }[kind];
    const model = builder(this.T);
    model.root.position.set(x, y, z);
    this.scene.add(model.root);
    const mats = cloneMaterials(model.root);
    // the blob shadow is not a character material: keep it dim on hurt flash
    const info = MOB_INFO[kind];
    return {
      kind, info, root: model.root, body: model.body, anim: model.anim, mats,
      pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), yaw: Math.random() * Math.PI * 2,
      hp: info.hp, maxHp: info.hp, radius: info.radius, height: info.height, category: info.category,
      home: home || { x, z }, ai: 'idle', target: null, dir: new THREE.Vector3(), timer: 1 + Math.random() * 3,
      walkPhase: Math.random() * 6, moving: false, hurt: 0, dead: false, fuse: 0, fusing: false, fuseSound: 0,
      attackCd: 0.8 + Math.random() * 0.8, flee: 0, wool: kind === 'sheep', alive: true, spawnId: home?.spawnId || null
    };
  }
  removeMob(mob) {
    this.scene.remove(mob.root);
    mob.root.traverse((o) => { if (o.isMesh) { if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose()); else if (o.material && !o.userData.blob && !o.material.userData?.shared) o.material.dispose(); } });
    mob.root.clear();
  }
  updateMobAnim(mob, dt, t) {
    const a = mob.anim, moving = mob.moving;
    mob.hurt = Math.max(0, mob.hurt - dt);
    const flash = mob.hurt > 0 ? 0.55 : 0;
    for (const m of mob.mats) { m.emissive.setHex(mob.hurt > 0 ? 0xff2a2a : 0x000000); m.emissiveIntensity = flash; }
    if (mob.kind === 'creeper') {
      const k = mob.fusing ? 1 + Math.sin(t * 26) * 0.06 + mob.fuse * 0.025 : 1;
      mob.body.scale.setScalar(k);
      if (mob.fusing) {
        for (const m of mob.mats) { m.emissive.setHex(Math.sin(t * 30) > 0 ? 0xffffff : 0x000000); m.emissiveIntensity = 0.65; }
      }
    }
    if (moving) mob.walkPhase += dt * (mob.kind === 'chicken' ? 12 : mob.kind === 'sheep' || mob.kind === 'cow' ? 7 : 8.5);
    const sw = Math.sin(mob.walkPhase);
    if (a.legs && a.legs.length) {
      if (mob.kind === 'chicken') { a.legs[0].rotation.x = moving ? sw * 0.7 : 0; a.legs[1].rotation.x = moving ? -sw * 0.7 : 0; }
      else if (mob.kind === 'zombie' || mob.kind === 'skeleton' || mob.kind === 'steve') {
        a.legs[0].rotation.x = moving ? sw * 0.7 : 0; a.legs[1].rotation.x = moving ? -sw * 0.7 : 0;
      } else {
        const amp = mob.kind === 'sheep' || mob.kind === 'cow' ? 0.55 : 0.5;
        a.legs[0].rotation.x = moving ? sw * amp : 0; a.legs[1].rotation.x = moving ? -sw * amp : 0;
        if (a.legs[2]) { a.legs[2].rotation.x = moving ? -sw * amp : 0; a.legs[3].rotation.x = moving ? sw * amp : 0; }
      }
    }
    if (a.head) {
      if (mob.kind === 'sheep' || mob.kind === 'cow' || mob.kind === 'chicken') {
        a.head.rotation.x = Math.sin(t * 1.4 + mob.pos.x) * 0.07 + (moving ? Math.sin(mob.walkPhase) * 0.06 : 0);
        if (!moving && mob.ai === 'graze') a.head.rotation.x = 0.48 + Math.sin(t * 2.2 + mob.pos.z) * 0.08;
        a.head.rotation.y = Math.sin(t * 0.7 + mob.pos.z) * 0.18;
      } else if (mob.kind === 'zombie') {
        a.head.rotation.z = Math.sin(t * 1.2 + mob.pos.x) * 0.1; a.head.rotation.x = 0.08;
      } else if (mob.kind === 'skeleton') {
        a.head.rotation.y = Math.sin(t * 0.9 + mob.pos.z) * 0.14;
        if (mob.attackCd < 0.45) { a.arms[1].rotation.x = -1.6; a.arms[0].rotation.x = -1.35; } else { a.arms[1].rotation.x = -1.05; a.arms[0].rotation.x = -1.25; }
      } else if (mob.kind === 'creeper') {
        a.head.rotation.y = Math.sin(t * 1.1 + mob.pos.x) * 0.12;
      }
    }
    if (mob.kind === 'zombie' && a.arms) {
      a.arms[0].rotation.x = -1.32 + Math.sin(t * 2 + mob.walkPhase) * 0.08;
      a.arms[1].rotation.x = -1.32 - Math.sin(t * 2 + mob.walkPhase) * 0.08;
    }
    if (a.tail) a.tail.rotation.x = Math.sin(t * 2.4 + mob.pos.x) * 0.2;
    if (a.wings) { const fl = moving ? Math.abs(Math.sin(mob.walkPhase)) * 0.5 : 0.06 + Math.sin(t * 2) * 0.04; a.wings[0].rotation.z = fl; a.wings[1].rotation.z = -fl; }
    if (mob.kind === 'chicken') mob.body.position.y = moving ? Math.abs(Math.sin(mob.walkPhase * 0.5)) * 0.035 : 0;
    if (mob.kind === 'sheep' || mob.kind === 'cow' || mob.kind === 'chicken') mob.body.rotation.x = 0;
    mob.root.rotation.y = mob.yaw;
    mob.root.position.copy(mob.pos);
  }
  updateSteveAnim(steve, dt, t) {
    const a = steve.anim, moving = steve.moving;
    if (moving) steve.walkPhase += dt * (steve.sprinting ? 11 : 8);
    const sw = Math.sin(steve.walkPhase);
    a.legs[0].rotation.x = moving ? sw * 0.72 : 0; a.legs[1].rotation.x = moving ? -sw * 0.72 : 0;
    a.arms[0].rotation.x = moving ? -sw * 0.55 : Math.sin(t * 1.3) * 0.04;
    a.arms[0].rotation.z = 0.03;
    const atk = steve.attackAnim || 0;
    a.arms[1].rotation.x = -0.08 - (moving ? sw * 0.45 : 0) - Math.sin(atk * Math.PI) * 2.2;
    a.arms[1].rotation.z = -0.06 - Math.sin(atk * Math.PI) * 0.25;
    a.head.rotation.x = steve.talk ? -0.05 : Math.sin(t * 0.9) * 0.03;
    a.head.rotation.y = Math.sin(t * 0.55) * 0.08;
    steve.body.position.y = moving ? Math.abs(Math.sin(steve.walkPhase)) * 0.035 : Math.sin(t * 1.5) * 0.012;
    steve.root.position.copy(steve.pos);
    steve.root.rotation.y = steve.yaw;
    const orb = steve.body.children.find((c) => c.userData.auraOrb);
    if (orb) { orb.lookAt(steve.root.position.clone().add(new THREE.Vector3(0, 1.5, 3))); orb.material.opacity = 0.09 + Math.sin(t * 1.8) * 0.025; }
    if (steve.root.userData.haloLight) steve.root.userData.haloLight.intensity = 10.5 + Math.sin(t * 2.3) * 1.6;
  }

  // ---- Gib factories -------------------------------------------------------
  gibMesh(kind, part) {
    const T = this.T;
    let g, size;
    const mk = (w, h, d, mats) => { const m = mesh(w, h, d, mats); g = new THREE.Group(); g.add(m); size = [w, h, d]; };
    if (kind === 'sheep') {
      const wool = L(T.wool), face = L(T.sheepFace), leg = L(T.sheepLeg);
      if (part === 'head') mk(0.5, 0.47, 0.48, faceMats(wool, face, wool));
      else if (part === 'torso') mk(0.62, 0.56, 0.86, wool);
      else if (part === 'leg') mk(0.19, 0.4, 0.19, leg);
      else mk(0.28, 0.24, 0.34, wool);
    } else if (kind === 'cow') {
      const bodyM = L(T.cowBody), face = L(T.cowFace), legM = L(T.cowLeg);
      if (part === 'head') mk(0.52, 0.5, 0.52, faceMats(bodyM, face, bodyM));
      else if (part === 'torso') mk(0.7, 0.62, 1.02, bodyM);
      else if (part === 'leg') mk(0.21, 0.44, 0.21, legM);
      else mk(0.12, 0.22, 0.12, L(T.horn));
    } else if (kind === 'chicken') {
      const bodyM = L(T.chickenBody), face = L(T.chickenFace), wing = L(T.chickenWing), legM = L(T.chickenLeg);
      if (part === 'head') mk(0.32, 0.32, 0.3, faceMats(bodyM, face, bodyM));
      else if (part === 'torso') mk(0.4, 0.36, 0.5, bodyM);
      else if (part === 'wing') mk(0.09, 0.27, 0.38, wing);
      else if (part === 'leg') mk(0.075, 0.36, 0.075, legM);
      else mk(0.14, 0.09, 0.32, bodyM);
    } else if (kind === 'zombie') {
      const skin = L(T.zombieSkin), face = L(T.zombieFace), shirt = L(T.zombieShirt);
      if (part === 'head') mk(0.5, 0.5, 0.5, faceMats(skin, face, L(T.hair, { color: 0x40543a })));
      else if (part === 'torso') mk(0.52, 0.6, 0.3, shirt);
      else mk(0.2, 0.56, 0.2, skin);
    } else if (kind === 'skeleton') {
      const bone = L(T.bone), face = L(T.skeletonFace), ribs = L(T.ribs);
      if (part === 'head') mk(0.44, 0.44, 0.42, faceMats(bone, face, bone));
      else if (part === 'ribcage') mk(0.4, 0.56, 0.2, ribs);
      else mk(0.1, 0.62, 0.1, bone);
    } else if (kind === 'creeper') {
      const skin = L(T.creeperSkin), face = L(T.creeperFace);
      if (part === 'head') mk(0.54, 0.54, 0.54, faceMats(skin, face, skin));
      else if (part === 'chunk') mk(0.42, 0.5, 0.34, skin);
      else mk(0.24, 0.32, 0.24, skin);
    }
    g.userData.gibSize = size;
    g.userData.gibKind = kind;
    return g;
  }

  // parts lists per creature; the head & torso are always in the mix so the loss is legible
  gibParts(kind) {
    if (kind === 'sheep') return ['head', 'torso', 'leg', 'leg', 'leg', 'leg', 'tuft', 'tuft'];
    if (kind === 'cow') return ['head', 'torso', 'leg', 'leg', 'leg', 'leg', 'horn', 'horn'];
    if (kind === 'chicken') return ['head', 'torso', 'wing', 'wing', 'leg', 'leg', 'feather', 'feather'];
    if (kind === 'zombie') return ['head', 'torso', 'arm', 'arm'];
    if (kind === 'skeleton') return ['head', 'ribcage', 'bone', 'bone'];
    return ['head', 'chunk', 'leg', 'chunk'];
  }
}

// ---------------------------------------------------------------------------
// GPU-instanced cube particles
// ---------------------------------------------------------------------------
export class Particles {
  constructor(scene, max = 320) {
    this.max = max; this.items = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.castShadow = false;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.dummy.position.set(0, -100, 0); this.dummy.scale.setScalar(0.0001); this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix); this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }
  clear() { this.items.length = 0; }
  spawn(o) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      life: o.life ?? 0.8, maxLife: o.life ?? 0.8, size: o.size ?? 0.1, color: o.color ?? 0xffffff,
      gravity: o.gravity ?? 14, drag: o.drag ?? 0.4, spin: o.spin ?? 4, grow: o.grow ?? 0, floor: o.floor ?? null
    });
  }
  burst(x, y, z, colors, count, speed = 3, opts = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u) * (0.4 + Math.random() * 0.6);
      const s = speed * (0.35 + Math.random() * 0.75);
      const life = (opts.life ?? 0.7) * (0.6 + Math.random() * 0.7);
      this.spawn({
        x: x + (Math.random() - 0.5) * (opts.spread ?? 0.2), y: y + (Math.random() - 0.5) * 0.2, z: z + (Math.random() - 0.5) * (opts.spread ?? 0.2),
        vx: Math.cos(a) * r * s, vy: (Math.abs(u) * 0.7 + (opts.up ?? 0.5)) * s, vz: Math.sin(a) * r * s,
        life, size: (opts.size ?? 0.11) * (0.65 + Math.random() * 0.8), color: colors[Math.floor(Math.random() * colors.length)],
        gravity: opts.gravity ?? 15, drag: opts.drag ?? 0.4, spin: opts.spin ?? 6, grow: opts.grow ?? 0, floor: opts.floor ?? null
      });
    }
  }
  update(dt) {
    const items = this.items, dummy = this.dummy;
    let w = 0;
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.gravity * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== null && p.y < p.floor) { p.y = p.floor; p.vy *= -0.25; p.vx *= 0.6; p.vz *= 0.6; }
      items[w++] = p;
    }
    items.length = w;
    for (let i = 0; i < this.max; i++) {
      const p = items[i];
      if (!p) { dummy.position.set(0, -100, 0); dummy.scale.setScalar(0.0001); dummy.rotation.set(0, 0, 0); }
      else {
        const k = p.life / p.maxLife;
        dummy.position.set(p.x, p.y, p.z);
        const s = p.size * (p.grow ? (1 + (1 - k) * p.grow) : 1) * Math.min(1, k * 3.2);
        dummy.scale.setScalar(Math.max(0.0001, s));
        dummy.rotation.set(p.life * p.spin, p.life * p.spin * 0.7, p.x * 3);
        this.color.setHex(p.color);
        this.mesh.setColorAt(i, this.color);
      }
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Pickup meshes (food, wool, dawn shards)
// ---------------------------------------------------------------------------
export function makePickupMesh(kind, T) {
  const g = new THREE.Group();
  if (kind === 'meat') {
    const a = mesh(0.26, 0.2, 0.22, new THREE.MeshLambertMaterial({ color: 0xc85849, emissive: 0x35100c, emissiveIntensity: 0.4 }));
    const b = mesh(0.13, 0.11, 0.13, new THREE.MeshLambertMaterial({ color: 0xf0eadb }));
    b.position.set(0.13, -0.02, 0.08); g.add(a, b);
  } else if (kind === 'wool') {
    g.add(mesh(0.28, 0.28, 0.28, new THREE.MeshLambertMaterial({ color: 0xf1eee5, emissive: 0x222222, emissiveIntensity: 0.3 })));
  } else if (kind === 'shard') {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0x9bf4fb, toneMapped: false }));
    m.scale.set(0.75, 1.35, 0.75); g.add(m);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); core.scale.set(0.8, 1.4, 0.8); g.add(core);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: makeGlowTexture(), color: 0x7ef0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    g.add(glow); g.userData.glow = glow;
  }
  return g;
}

// ---------------------------------------------------------------------------
// First-person arm & held item
// ---------------------------------------------------------------------------
function heldBlockGeometry(atlas, tiles) {
  // tiles: {top, side, bottom}
  const g = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  const uv = g.attributes.uv;
  const order = [tiles.side, tiles.side, tiles.top, tiles.bottom, tiles.side, tiles.side];
  for (let f = 0; f < 6; f++) {
    const t = atlas.uv(order[f]);
    const o = f * 4;
    uv.setXY(o, t.u0, t.vBottom); uv.setXY(o + 1, t.u1, t.vBottom); uv.setXY(o + 2, t.u1, t.vTop); uv.setXY(o + 3, t.u0, t.vTop);
  }
  uv.needsUpdate = true;
  return g;
}

export function createHand(scene, camera, atlas, T) {
  const group = new THREE.Group();
  group.name = 'firstPersonHand';
  camera.add(group);
  const skinMat = new THREE.MeshLambertMaterial({ map: T.skin, emissive: 0x3b2a20, emissiveIntensity: 0.55 });
  const shirtMat = new THREE.MeshLambertMaterial({ map: T.shirt, emissive: 0x0f2c30, emissiveIntensity: 0.6 });
  const arm = new THREE.Group();
  const sleeve = mesh(0.27, 0.38, 0.27, shirtMat); sleeve.position.y = -0.32; arm.add(sleeve);
  const cuff = mesh(0.29, 0.08, 0.29, shirtMat); cuff.position.y = -0.11; arm.add(cuff);
  const fore = mesh(0.23, 0.3, 0.23, skinMat); fore.position.y = 0.06; arm.add(fore);
  const hand = mesh(0.245, 0.18, 0.24, skinMat); hand.position.y = 0.27; arm.add(hand);
  // thumb
  const thumb = mesh(0.09, 0.13, 0.11, skinMat); thumb.position.set(-0.13, 0.25, 0.05); thumb.rotation.z = 0.3; arm.add(thumb);
  group.add(arm);

  const held = new THREE.Group();
  held.position.set(0.0, 0.38, 0.0);
  group.add(held);

  const positions = {
    block: new THREE.Vector3(0.62, -0.52, -1.02),
    tool: new THREE.Vector3(0.64, -0.55, -1.06)
  };
  const rotations = {
    block: new THREE.Euler(-0.26, -0.2, -0.18, 'YXZ'),
    tool: new THREE.Euler(-0.2, -0.3, -0.3, 'YXZ')
  };
  const atlasMat = new THREE.MeshLambertMaterial({ map: atlas.texture, emissive: 0x1e1a14, emissiveIntensity: 0.5 });

  const items = {};
  // blocks
  const blockTiles = {
    dirt: { top: 'dirt', side: 'dirt', bottom: 'dirt' },
    stone: { top: 'stone', side: 'stone', bottom: 'stone' },
    planks: { top: 'planks', side: 'planks', bottom: 'planks' },
    wool: { top: 'wool', side: 'wool', bottom: 'wool' }
  };
  for (const [name, tiles] of Object.entries(blockTiles)) {
    const m = new THREE.Mesh(heldBlockGeometry(atlas, tiles), atlasMat);
    m.rotation.set(0.22, 0.72, 0.08); m.position.set(0, 0.02, 0.08);
    held.add(m); items[name] = m;
  }
  // torch
  const torchGroup = new THREE.Group();
  const stick = mesh(0.075, 0.46, 0.075, new THREE.MeshLambertMaterial({ color: 0x8a5a2a, emissive: 0x2e1a08, emissiveIntensity: 0.5 }));
  const flame1 = mesh(0.14, 0.16, 0.14, new THREE.MeshBasicMaterial({ color: 0xffb32e, toneMapped: false })); flame1.position.y = 0.3;
  const flame2 = mesh(0.08, 0.12, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff2a0, toneMapped: false })); flame2.position.y = 0.34;
  torchGroup.add(stick, flame1, flame2); torchGroup.rotation.set(0.1, 0.0, -0.18); torchGroup.position.set(0, 0.06, 0.04);
  held.add(torchGroup); items.torch = torchGroup;

  // meat
  const meatGroup = new THREE.Group();
  const flesh = mesh(0.22, 0.2, 0.2, new THREE.MeshLambertMaterial({ color: 0xc85849, emissive: 0x3a120e, emissiveIntensity: 0.55 }));
  const bone = mesh(0.09, 0.09, 0.28, new THREE.MeshLambertMaterial({ color: 0xf0eadb, emissive: 0x3b382e, emissiveIntensity: 0.4 }));
  bone.position.set(0, -0.1, 0.12); bone.rotation.x = 0.4;
  meatGroup.add(flesh, bone); meatGroup.position.set(0, 0.03, 0.05);
  held.add(meatGroup); items.meat = meatGroup;

  // shard
  const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), new THREE.MeshBasicMaterial({ color: 0x9bf4fb, toneMapped: false }));
  shard.scale.set(0.75, 1.4, 0.75); shard.position.set(0, 0.1, 0.06); held.add(shard); items.shard = shard;

  // sword + pickaxe with updatable blade materials
  const swordBladeMat = new THREE.MeshLambertMaterial({ color: 0xb98b55, emissive: 0x342410, emissiveIntensity: 0.5 });
  const swordEdgeMat = new THREE.MeshLambertMaterial({ color: 0xd8ad77, emissive: 0x3c2a12, emissiveIntensity: 0.5 });
  const swordGroup = new THREE.Group();
  const sBlade = mesh(0.14, 0.66, 0.055, swordBladeMat); sBlade.position.y = 0.5;
  const sEdge = mesh(0.07, 0.62, 0.06, swordEdgeMat); sEdge.position.set(0.035, 0.5, 0.0);
  const sTip = mesh(0.1, 0.14, 0.055, swordEdgeMat); sTip.position.set(0.0, 0.86, 0); sTip.rotation.z = Math.PI / 4;
  const sGuard = mesh(0.38, 0.09, 0.11, new THREE.MeshLambertMaterial({ color: 0x6f747b, emissive: 0x1d2023, emissiveIntensity: 0.4 })); sGuard.position.y = 0.15;
  const sGrip = mesh(0.09, 0.26, 0.09, new THREE.MeshLambertMaterial({ color: 0x6b4426, emissive: 0x21140a, emissiveIntensity: 0.4 })); sGrip.position.y = 0.0;
  swordGroup.add(sBlade, sEdge, sTip, sGuard, sGrip);
  swordGroup.position.set(0.03, 0.04, 0.04); swordGroup.rotation.set(0.2, -0.35, -0.38);
  held.add(swordGroup); items.sword = swordGroup;

  const pickHeadMat = new THREE.MeshLambertMaterial({ color: 0xb98b55, emissive: 0x342410, emissiveIntensity: 0.5 });
  const pickEdgeMat = new THREE.MeshLambertMaterial({ color: 0xd8ad77, emissive: 0x3c2a12, emissiveIntensity: 0.5 });
  const pickGroup = new THREE.Group();
  const pHandle = mesh(0.085, 0.72, 0.085, new THREE.MeshLambertMaterial({ color: 0x7a5a34, emissive: 0x22170b, emissiveIntensity: 0.4 })); pHandle.position.y = 0.32;
  const pHead = mesh(0.52, 0.11, 0.13, pickHeadMat); pHead.position.set(0.02, 0.67, 0);
  const pTipL = mesh(0.16, 0.1, 0.13, pickEdgeMat); pTipL.position.set(-0.27, 0.62, 0); pTipL.rotation.z = 0.6;
  const pTipR = mesh(0.16, 0.1, 0.13, pickEdgeMat); pTipR.position.set(0.29, 0.62, 0); pTipR.rotation.z = -0.6;
  pickGroup.add(pHandle, pHead, pTipL, pTipR);
  pickGroup.position.set(0.03, -0.03, 0.05); pickGroup.rotation.set(0.2, -0.35, -0.42);
  held.add(pickGroup); items.pick = pickGroup;

  for (const k of Object.keys(items)) items[k].visible = false;
  let current = 'sword';
  const SLOT_ITEMS = ['sword', 'pick', 'dirt', 'stone', 'planks', 'torch', 'meat', 'shard', 'wool'];
  let basePos = positions.tool.clone(), baseRot = rotations.tool.clone();
  function setItem(slot, tier = 'wood') {
    current = SLOT_ITEMS[slot];
    for (const k of Object.keys(items)) items[k].visible = k === current;
    if (current === 'sword') {
      const s = tier === 'stone';
      swordBladeMat.color.setHex(s ? 0x9da1a8 : 0xb98b55); swordEdgeMat.color.setHex(s ? 0xe3e7ec : 0xd8ad77);
      swordBladeMat.emissive.setHex(s ? 0x2b2f34 : 0x342410); swordEdgeMat.emissive.setHex(s ? 0x3d4248 : 0x3c2a12);
    }
    if (current === 'pick') {
      const s = tier === 'stone';
      pickHeadMat.color.setHex(s ? 0x9da1a8 : 0xb98b55); pickEdgeMat.color.setHex(s ? 0xe3e7ec : 0xd8ad77);
      pickHeadMat.emissive.setHex(s ? 0x2b2f34 : 0x342410); pickEdgeMat.emissive.setHex(s ? 0x3d4248 : 0x3c2a12);
    }
    const isBlock = ['dirt', 'stone', 'planks', 'wool', 'torch'].includes(current);
    basePos.copy(isBlock ? positions.block : positions.tool);
    baseRot.copy(isBlock ? rotations.block : rotations.tool);
    held.position.set(0, 0.36, 0.02);
    held.scale.setScalar(current === 'torch' || current === 'sword' || current === 'pick' ? 0.74 : 0.8);
  }
  setItem(0, 'wood');

  const state = { swing: 0, mining: false, walkPhase: 0, moving: false, equip: 0 };
  function update(dt, t) {
    state.swing = Math.max(0, state.swing - dt * 3.4);
    const sw = Math.sin(state.swing * Math.PI);
    const bobX = Math.sin(state.walkPhase) * 0.018 * (state.moving ? 1 : 0.25);
    const bobY = Math.abs(Math.cos(state.walkPhase)) * 0.024 * (state.moving ? 1 : 0.25);
    const idle = Math.sin(t * 1.25) * 0.008;
    let mine = 0;
    if (state.mining) mine = Math.sin(t * 17) * 0.5 + 0.5;
    group.position.set(basePos.x + bobX - mine * 0.1 + sw * 0.1, basePos.y - bobY + idle + mine * 0.03 + sw * 0.05, basePos.z + sw * 0.08 - mine * 0.06);
    group.rotation.set(baseRot.x - sw * 0.85 - mine * 0.35, baseRot.y + sw * 0.35, baseRot.z + sw * 0.25 + mine * 0.18);
    if (current === 'shard') { shard.rotation.y += dt * 2.5; shard.position.y = 0.1 + Math.sin(t * 3) * 0.03; }
  }
  return { group, update, setItem, state, get current() { return current; } };
}

export { makeGlowTexture };
