import * as THREE from './vendor/three.module.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d1328);
scene.fog = new THREE.FogExp2(0x1d1328, 0.018);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
camera.position.set(6.4, 4.6, 9.4);

/* ---------------- Lights ---------------- */
scene.add(new THREE.HemisphereLight(0xffdcef, 0x51366a, 2.2));

const key = new THREE.DirectionalLight(0xffe4f2, 4.2);
key.position.set(-3, 9, 7);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -8; key.shadow.camera.right = 8;
key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
scene.add(key);

const rim = new THREE.DirectionalLight(0xb48cff, 2.4);
rim.position.set(-6, 5, -7);
scene.add(rim);

const warm = new THREE.PointLight(0xff8fc4, 55, 22, 1.6);
warm.position.set(2.5, 3.8, 4.5);
scene.add(warm);

const cool = new THREE.PointLight(0x9c7bff, 45, 20, 1.6);
cool.position.set(-4.5, 3.4, -1);
scene.add(cool);

const stage = new THREE.PointLight(0xffc2df, 30, 14, 1.6);
stage.position.set(0, 4.6, 0.5);
scene.add(stage);

/* ---------------- Room ---------------- */
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(9, 64),
  new THREE.MeshStandardMaterial({ color: 0x4b3258, roughness: 0.72, metalness: 0.15 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const rug = new THREE.Mesh(
  new THREE.CircleGeometry(4.3, 56),
  new THREE.MeshStandardMaterial({ color: 0x8a3a72, roughness: 0.9 })
);
rug.position.y = 0.012;
rug.rotation.x = -Math.PI / 2;
rug.receiveShadow = true;
scene.add(rug);

const rugRing = new THREE.Mesh(
  new THREE.RingGeometry(4.1, 4.35, 64),
  new THREE.MeshBasicMaterial({ color: 0xff9fd0 })
);
rugRing.position.y = 0.016;
rugRing.rotation.x = -Math.PI / 2;
scene.add(rugRing);

// Curved wall
const wallMat = new THREE.MeshStandardMaterial({ color: 0x4d3560, roughness: 0.85 });
for (let i = 0; i < 28; i++) {
  const a = (i / 28) * Math.PI * 2;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 6.2, 0.5), wallMat);
  panel.position.set(Math.cos(a) * 8.4, 3.1, Math.sin(a) * 8.4);
  panel.lookAt(0, 3.1, 0);
  scene.add(panel);
}

// Glowing architectural arches behind the sofa
function arch(x, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color });
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), mat);
  left.position.set(-1.05, 1.7, 0);
  const right = left.clone(); right.position.x = 1.05;
  const top = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 32, Math.PI), mat);
  top.position.y = 3.4;
  g.add(left, right, top);
  g.position.set(x, 0, -6.6);
  scene.add(g);
}
arch(-2.6, 0xff86c8);
arch(2.6, 0xa98bff);

// Neon strips
function neonBar(x, y, z, color, w = 2.4, rotY = 0) {
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color })
  );
  bar.position.set(x, y, z);
  bar.rotation.y = rotY;
  scene.add(bar);
}
neonBar(-4.2, 4.6, -3.4, 0xff7cc4, 3, 0.9);
neonBar(4.2, 4.6, -3.4, 0x9f82ff, 3, -0.9);

// Sofa
const sofaMat = new THREE.MeshStandardMaterial({ color: 0x7a2f66, roughness: 0.68 });
const seat = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 1.05), sofaMat);
seat.position.set(0, 0.62, -3.3); seat.castShadow = true; seat.receiveShadow = true; scene.add(seat);
const backRest = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 0.38), sofaMat);
backRest.position.set(0, 1.5, -3.78); backRest.castShadow = true; scene.add(backRest);
for (const s of [-1, 1]) {
  const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 1.05), sofaMat);
  armRest.position.set(s * 2.2, 0.95, -3.3); armRest.castShadow = true; scene.add(armRest);
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd98fc0, roughness: 0.9 }));
  cushion.position.set(s * 1.45, 1.2, -3.2); cushion.scale.set(1, 0.95, 0.5); scene.add(cushion);
}

// Side table with glasses
const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 0.1, 40), new THREE.MeshStandardMaterial({ color: 0x8d6aa8, roughness: 0.25, metalness: 0.45 }));
tableTop.position.set(3.7, 0.9, -0.4); tableTop.castShadow = true; scene.add(tableTop);
const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.9, 20), new THREE.MeshStandardMaterial({ color: 0xd8c2e6, metalness: 0.7, roughness: 0.25 }));
tableLeg.position.set(3.7, 0.45, -0.4); tableLeg.castShadow = true; scene.add(tableLeg);

function wineGlass(x, z, y = 1.05) {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfff0f7, transparent: true, opacity: 0.4, roughness: 0.08, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.24, 20, 1, true), glassMat);
  bowl.position.y = 0.26; g.add(bowl);
  const wine = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0xff4f8d, roughness: 0.3 }));
  wine.position.y = 0.2; g.add(wine);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xe9dcef, metalness: 0.5, roughness: 0.2 }));
  stem.position.y = 0.1; g.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), stem.material);
  base.position.y = 0.01; g.add(base);
  g.position.set(x, y, z);
  scene.add(g);
}
wineGlass(3.45, -0.3, 0.96);
wineGlass(3.95, -0.5, 0.96);

// Plants
function plant(x, z) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.6, 20), new THREE.MeshStandardMaterial({ color: 0xd9a3c4, roughness: 0.7 }));
  pot.position.y = 0.3; pot.castShadow = true; g.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5fae8a, roughness: 0.75 });
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), leafMat);
    const a = (i / 7) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.3, 0.95 + (i % 3) * 0.18, Math.sin(a) * 0.3);
    leaf.scale.set(0.55, 1.35, 0.35);
    leaf.rotation.z = Math.cos(a) * 0.6;
    leaf.rotation.x = Math.sin(a) * 0.6;
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}
plant(-4.8, -2.6);
plant(4.9, -2.9);

/* ---------------- Characters ---------------- */
const dark = new THREE.MeshStandardMaterial({ color: 0x241a26, roughness: 0.6 });

function makePerson(shirt, skin, hair, hairStyle = 0) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.72 });
  const skinM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 });
  const hairM = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 });

  const hips = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.25, 1.08, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 6, 12), cloth);
    leg.position.y = -0.46; leg.castShadow = true; pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.42), new THREE.MeshStandardMaterial({ color: 0x241a2e, roughness: 0.5 }));
    shoe.position.set(0, -0.97, 0.09); shoe.castShadow = true; pivot.add(shoe);
    g.add(pivot); hips.push(pivot);
  }

  const upper = new THREE.Group();
  upper.position.set(0, 1.12, 0);
  g.add(upper);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.47, 0.72, 8, 16), cloth);
  torso.position.y = 0.46; torso.scale.set(1, 1, 0.68); torso.castShadow = true; upper.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16), skinM);
  neck.position.y = 1.02; upper.add(neck);

  const head = new THREE.Group();
  head.position.y = 1.48;
  upper.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.37, 24, 18), skinM);
  skull.scale.set(0.9, 1.05, 0.88); skull.castShadow = true; head.add(skull);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), dark);
    eye.position.set(s * 0.125, 0.03, 0.318); head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.02), hairM);
    brow.position.set(s * 0.125, 0.125, 0.325); brow.rotation.z = -s * 0.12; head.add(brow);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 16, Math.PI), dark);
  smile.position.set(0, -0.085, 0.325); smile.rotation.z = Math.PI; head.add(smile);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairM);
  hairCap.position.y = 0.06; hairCap.scale.set(0.93, 1.04, 0.92); hairCap.castShadow = true; head.add(hairCap);
  if (hairStyle === 1) {
    // long hair for Maya
    const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.62, 6, 12), hairM);
    backHair.position.set(0, -0.22, -0.22); backHair.scale.set(1.25, 1, 0.62); backHair.castShadow = true; head.add(backHair);
    for (const s of [-1, 1]) {
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.55, 6, 10), hairM);
      strand.position.set(s * 0.33, -0.25, 0.02); strand.castShadow = true; head.add(strand);
    }
  } else {
    // bun for Alex
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), hairM);
    bun.position.set(0, 0.3, -0.36); head.add(bun);
  }

  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.57, 0.82, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.62, 6, 10), cloth);
    arm.position.y = -0.4; arm.castShadow = true; pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), skinM);
    hand.position.y = -0.81; pivot.add(hand);
    upper.add(pivot); arms.push(pivot);
  }

  return { g, upper, head, hips, arms };
}

const alex = makePerson(0x3a5cc4, 0x8a5a44, 0x1b1420, 0);
const maya = makePerson(0xe0669f, 0xa96b55, 0x2a1520, 1);
alex.g.position.set(-1.3, 0, -0.35);
maya.g.position.set(1.2, 0, -0.35);
alex.g.rotation.y = 0.22;
maya.g.rotation.y = -0.22;
scene.add(alex.g, maya.g);

// Rose (hidden until the ending)
const rose = new THREE.Group();
const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f9b63, roughness: 0.7 });
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8), stemMat);
rose.add(stem);
const bud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff3d77, roughness: 0.5, emissive: 0x6b0a24, emissiveIntensity: 0.6 }));
bud.scale.set(1, 0.82, 1); bud.position.y = 0.32; rose.add(bud);
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * Math.PI * 2;
  const sepal = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), stemMat);
  sepal.position.set(Math.cos(a) * 0.09, 0.25, Math.sin(a) * 0.09);
  sepal.scale.set(1, 0.42, 0.5); rose.add(sepal);
}
rose.position.set(0, -0.88, 0.06);
rose.visible = false;
alex.arms[1].add(rose);

// Heart shape for the ending
function heartMesh(color) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0, 0.55, -0.3, 0.75, -0.55, 0.5);
  s.bezierCurveTo(-0.85, 0.2, -0.45, -0.2, 0, -0.55);
  s.bezierCurveTo(0.45, -0.2, 0.85, 0.2, 0.55, 0.5);
  s.bezierCurveTo(0.3, 0.75, 0, 0.55, 0, 0.35);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geo.center();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.4 }));
  return m;
}

const hearts = [];
function spawnHearts() {
  for (let i = 0; i < 16; i++) {
    const h = heartMesh(i % 3 === 0 ? 0xffd0e6 : 0xff5c9e);
    const scale = 0.16 + Math.random() * 0.12;
    h.scale.setScalar(scale);
    h.position.set((Math.random() - 0.5) * 3.2, 0.8 + Math.random() * 1.2, -0.4 + Math.random() * 1.2);
    h.userData = { vy: 0.35 + Math.random() * 0.45, spin: (Math.random() - 0.5) * 1.4, phase: Math.random() * Math.PI * 2, sc: scale };
    h.visible = false;
    scene.add(h);
    hearts.push(h);
  }
}
spawnHearts();

/* ---------------- Game state ---------------- */
const $ = (s) => document.querySelector(s);
const val = $('#val'), fill = $('#fill'), toast = $('#toast'), title = $('#title'), story = $('#story');
const b1 = $('#b1'), b2 = $('#b2'), b3 = $('#b3');
const endScreen = $('#end'), endText = $('#endtext'), replay = $('#replay');

let mood = 32;
let state = 'play';          // play | ending | end
let endingStart = 0;
let step = 0;

const lines = {
  talk: [
    ['Confidences', "Alex vous parle de son rêve : ouvrir un petit café-librairie. Vous l'écoutez vraiment."],
    ['Un souvenir', "Maya raconte son plus beau voyage. Les rires remplacent le silence."],
    ['Projets', "Vous imaginez ensemble le prochain week-end. Le courant passe, simple et évident."],
    ['Complicité', "Un regard suffit. La conversation devient un murmure complice."],
  ],
  dance: [
    ['Premier pas', "La musique ralentit. Vous tendez la main ; on la prend, tout naturellement."],
    ['Tout près', "Vous dansez sans vous presser, dans un équilibre parfait, à l'écoute l'un de l'autre."],
    ['Tourbillon', "Un tour, puis un autre. Le salon devient votre piste de danse."],
    ['Cœur qui bat', "La chanson touche à sa fin. Personne ne veut vraiment s'éloigner."],
  ],
  rose: [
    ['Une rose', "Vous offrez une rose. Les joues rosissent, un sourire franc répond."],
    ['Attention', "Ce petit geste dit tout : l'attention compte plus que les grands mots."],
  ],
};

function notify(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(notify._t);
  notify._t = setTimeout(() => toast.classList.remove('show'), 1600);
}

function setMood(next, text) {
  mood = Math.min(100, mood + next);
  val.textContent = mood + '%';
  fill.style.width = mood + '%';
  if (text) notify(text);
  if (mood >= 100 && state === 'play') startEnding();
}

function showLine(kind) {
  const arr = lines[kind];
  const line = arr[step % arr.length];
  title.textContent = line[0];
  story.textContent = line[1];
}

b1.addEventListener('click', () => {
  if (state !== 'play') return;
  showLine('talk'); step++;
  setMood(18, 'Connivence +18');
});
b2.addEventListener('click', () => {
  if (state !== 'play') return;
  showLine('dance'); step++;
  setMood(14, 'Proximité +14');
});
b3.addEventListener('click', () => {
  if (state !== 'play') return;
  showLine('rose'); step++;
  setMood(16, 'Attention +16');
});

/* ---------------- Helpers ---------------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const seg = (t, a, b) => smooth((t - a) / (b - a));
const lookTarget = new THREE.Vector3(0, 1.85, 0);

const baseA = new THREE.Vector3(-1.3, 0, -0.35);
const baseM = new THREE.Vector3(1.2, 0, -0.35);

function setArm(target, s, x, z = 0, y = 0) {
  target.arms[s].rotation.set(x, y, z);
}

function resetPose() {
  for (const [p, sx] of [[alex, -1.3], [maya, 1.2]]) {
    p.g.position.copy(sx < 0 ? baseA : baseM);
    p.g.rotation.set(0, sx < 0 ? 0.22 : -0.22, 0);
    p.upper.rotation.set(0, 0, 0);
    p.head.rotation.set(0, 0, 0);
    p.hips[0].rotation.set(0, 0, 0);
    p.hips[1].rotation.set(0, 0, 0);
    setArm(p, 0, 0, sx < 0 ? -0.12 : 0.12);
    setArm(p, 1, 0, sx < 0 ? 0.12 : -0.12);
  }
  rose.visible = false;
  for (const h of hearts) h.visible = false;
}
resetPose();

/* ---------------- Ending ---------------- */
function startEnding() {
  state = 'ending';
  endingStart = performance.now() / 1000;
  b1.disabled = b2.disabled = b3.disabled = true;
  rose.visible = true;
  rose.scale.setScalar(0.01);
  title.textContent = 'Un instant suspendu';
  story.textContent = "Tout s'arrête. Alex fait un pas, puis se baisse pour s'agenouiller…";
  notify('Connexion totale ✦');
}

function updateEnding(t) {
  // t in seconds since ending start
  // --- camera: move to a closer, low, frontal framing ---
  const camT = seg(t, 0, 2.2);
  const camPos = new THREE.Vector3(
    lerp(6.4, 0.35, camT),
    lerp(4.6, 2.15, camT),
    lerp(9.4, 5.9, camT)
  );
  camera.position.lerp(camPos, 0.08);
  lookTarget.y = lerp(1.85, 1.25, camT);
  camera.lookAt(lookTarget);

  // --- step together ---
  const stepT = seg(t, 0.2, 1.6);
  alex.g.position.x = lerp(-1.3, -0.72, stepT);
  maya.g.position.x = lerp(1.2, 0.72, stepT);
  alex.g.position.z = lerp(-0.35, -0.2, stepT);
  maya.g.position.z = lerp(-0.35, -0.2, stepT);

  // face each other, open toward the camera
  alex.g.rotation.y = lerp(0.22, 0.55, stepT);
  maya.g.rotation.y = lerp(-0.22, -0.55, stepT);

  // --- Alex bends down onto one knee ---
  const kneel = seg(t, 1.2, 3.1);
  const alexLean = seg(t, 2.6, 4.6);
  alex.g.position.y = lerp(0, -0.5, kneel);
  alex.upper.rotation.x = lerp(0, 0.32, kneel) + lerp(0, 0.28, alexLean);
  alex.head.rotation.x = lerp(0, -0.12, kneel) + lerp(0, -0.15, alexLean);
  alex.hips[0].rotation.x = lerp(0, -1.05, kneel);
  alex.hips[1].rotation.x = lerp(0, 0.85, kneel);
  // arms present the rose, then open
  setArm(alex, 1, lerp(-0.15, -1.5, kneel) + lerp(0, 0.35, alexLean), lerp(0.12, -0.05, kneel));
  setArm(alex, 0, lerp(0, -0.55, kneel) + lerp(0, 0.25, alexLean), lerp(-0.12, -0.3, kneel));
  rose.scale.setScalar(lerp(0.01, 1, seg(t, 1.5, 2.4)));

  // --- Maya bends down to meet him ---
  const bendM = seg(t, 1.6, 3.4);
  const leanM = seg(t, 3.0, 4.8);
  maya.g.position.y = lerp(0, -0.22, bendM) - lerp(0, 0.1, leanM);
  maya.upper.rotation.x = lerp(0, 0.34, bendM) + lerp(0, 0.42, leanM);
  maya.head.rotation.x = lerp(0, 0.08, bendM) + lerp(0, 0.12, leanM);
  maya.hips[0].rotation.x = lerp(0, -0.38, bendM);
  maya.hips[1].rotation.x = lerp(0, 0.22, bendM);
  // Maya reaches for his hands / rose
  setArm(maya, 0, lerp(0, -0.95, bendM) + lerp(0, 0.25, leanM), lerp(-0.12, 0.1, bendM));
  setArm(maya, 1, lerp(0, -1.15, bendM) + lerp(0, 0.3, leanM), lerp(0.12, -0.1, bendM));

  // --- narrative text beats ---
  if (t > 1.3 && t < 2.9 && story.textContent.indexOf('agenouille') === -1) {
    title.textContent = 'Un genou à terre';
    story.textContent = "Alex se baisse et s'agenouille devant Maya, une rose à la main.";
  }
  if (t > 2.9 && t < 4.6 && story.textContent.indexOf('penche') === -1) {
    title.textContent = 'Se pencher vers l’autre';
    story.textContent = "Maya se penche à son tour, les yeux dans les yeux. Le temps s'efface.";
  }
  if (t > 4.6 && endScreen.hidden && story.textContent.indexOf('fronts') === -1) {
    title.textContent = 'Front contre front';
    story.textContent = "Leurs fronts se touchent. Un sourire, un silence, et tout est dit.";
  }

  // --- hearts float up ---
  for (let i = 0; i < hearts.length; i++) {
    const h = hearts[i];
    const appear = seg(t, 2.0 + (i % 5) * 0.18, 3.2 + (i % 5) * 0.18);
    h.visible = appear > 0.01;
    if (!h.visible) continue;
    const u = h.userData;
    h.position.y = 0.9 + u.vy * Math.max(0, t - 2.0) * 0.55 + Math.sin(t * 1.3 + u.phase) * 0.12;
    h.rotation.y = t * u.spin;
    h.rotation.z = Math.sin(t + u.phase) * 0.24;
    const s = u.sc * appear * (1 + Math.sin(t * 2 + u.phase) * 0.06);
    h.scale.setScalar(s);
  }

  // --- fade into the end card ---
  if (t > 5.2 && endScreen.hidden) {
    endScreen.hidden = false;
    requestAnimationFrame(() => endScreen.classList.add('show'));
    state = 'end';
    endText.textContent = "Alex s'est baissé pour s'agenouiller, Maya s'est penchée vers lui. Une soirée inoubliable.";
  }
}

replay.addEventListener('click', () => {
  endScreen.classList.remove('show');
  setTimeout(() => { endScreen.hidden = true; }, 400);
  mood = 32; step = 0; state = 'play';
  val.textContent = '32%'; fill.style.width = '32%';
  b1.disabled = b2.disabled = b3.disabled = false;
  title.textContent = 'Une soirée à deux';
  story.textContent = 'La musique baisse. Alex vous tend une coupe. Que voulez-vous partager ?';
  resetPose();
  camera.position.set(6.4, 4.6, 9.4);
  lookTarget.set(0, 1.85, 0);
});

/* ---------------- Loop ---------------- */
const clock = new THREE.Clock();
let mouseX = 0, mouseY = 0;
addEventListener('pointermove', (e) => {
  mouseX = e.clientX / innerWidth - 0.5;
  mouseY = e.clientY / innerHeight - 0.5;
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function playPose(t) {
  // gentle idle breathing + sway
  for (const [p, phase, dir] of [[alex, 0, 1], [maya, 1.5, -1]]) {
    p.g.position.y = Math.sin(t * 1.5 + phase) * 0.02;
    p.upper.rotation.z = Math.sin(t * 0.9 + phase) * 0.035;
    p.upper.rotation.x = Math.sin(t * 1.5 + phase) * 0.015;
    p.head.rotation.y = Math.sin(t * 0.55 + phase) * 0.14 + dir * 0.16;
    p.head.rotation.z = Math.sin(t * 0.8 + phase) * 0.04;
    setArm(p, 0, Math.sin(t * 1.1 + phase) * 0.08, dir < 0 ? -0.12 : 0.12);
    setArm(p, 1, -Math.sin(t * 1.1 + phase) * 0.08, dir < 0 ? 0.12 : -0.12);
  }
  // camera slow drift
  const camT = performance.now() / 1000;
  const px = 6.4 + Math.sin(camT * 0.18) * 0.7 + mouseX * 1.6;
  const py = 4.6 - mouseY * 0.8;
  camera.position.x = lerp(camera.position.x, px, 0.03);
  camera.position.y = lerp(camera.position.y, py, 0.03);
  camera.position.z = lerp(camera.position.z, 9.4 + Math.cos(camT * 0.18) * 0.4, 0.03);
  lookTarget.set(0, 1.85, 0);
  camera.lookAt(lookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  if (state === 'play') {
    playPose(t);
  } else {
    const et = performance.now() / 1000 - endingStart;
    updateEnding(et);
  }
  // warm light breathing
  warm.intensity = 50 + Math.sin(t * 1.2) * 8;
  stage.intensity = 26 + Math.sin(t * 2.1) * 4;
  renderer.render(scene, camera);
}
animate();
