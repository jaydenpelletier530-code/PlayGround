import '@fontsource/bebas-neue/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './style.css';
import * as THREE from 'three';
import { createWorld, WORLD } from './world.js';
import { createHumanoid, animateHumanoid, animateSwimming, animateSeated, createPed, createEnemy, getMuzzleWorld } from './character.js';
import { createOceanLife } from './ocean.js';
import {
  createVehicle, stepVehicle, updateSirenVisual, spawnTrafficVehicle, stepTrafficVehicle,
  setVehiclePart, setVehicleDoor, updateVehicleParts,
} from './vehicles.js';
import { GameAudio } from './audio.js';
import { Minimap } from './minimap.js';
import {
  createHotDog, createRawHotDog, createPhoneMesh, createSpatula, createChefHat,
  createFishingRod, createFish, createBucket,
} from './props.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
const $ = (id) => document.getElementById(id);

const SPAWN = { x: -30, z: -34, heading: 0 };
const TAXI_SPOT = { x: 3.0, z: -34, heading: 0 };
const HOTDOG_POS = { x: WORLD.HOTDOG.x, z: WORLD.HOTDOG.z };
const HOTDOG_COST = 25;
const HOTDOG_STEAL_TIME = 10;
const COOK_STATION = { x: HOTDOG_POS.x + 0.1, z: HOTDOG_POS.z - 1.12, heading: Math.PI };
const HOTDOG_SLOTS = [-0.66, -0.22, 0.22, 0.66].map((dx, i) => ({
  x: HOTDOG_POS.x + dx, y: 1.745, z: HOTDOG_POS.z + 0.3, rotY: [-0.06, 0.04, -0.03, 0.05][i],
}));
// Waterfront fishing spot: NPC anglers line the Castle Gardens balustrade,
// well away from the relocated hot-dog cart.
const FISHING_SPOTS = [
  { x: -30.0, z: -52.25, heading: 0, variant: 4 },
  { x: -25.2, z: -52.25, heading: 0, variant: 1 },
  { x: -20.4, z: -52.25, heading: 0, variant: 2 },
];
const FISH_SPECIES = [
  { name: 'Sardine', length: 0.34, color: 0x93a8b6, belly: 0xe4ebee, top: 0x3d6f8e, weight: [0.2, 0.5] },
  { name: 'Maquereau', length: 0.48, color: 0x6f95a8, belly: 0xdde6e8, top: 0x2d5e77, weight: [0.5, 1.2] },
  { name: 'Bar rayé', length: 0.62, color: 0xa9b8bd, belly: 0xf0f2ee, top: 0x445b63, weight: [1.2, 3.4] },
  { name: 'Carpe', length: 0.58, color: 0xc79a4a, belly: 0xf1d99a, top: 0x7e5a24, weight: [2.0, 5.5] },
  { name: 'Brochet', length: 0.72, color: 0x6b8e52, belly: 0xc8d99b, top: 0x33552f, weight: [2.5, 6.8] },
];
const GIANT_FISH = {
  name: 'Silure géant', length: 1.65, color: 0x416f78, belly: 0xb4d2ce, top: 0x1f4249,
  weight: [28, 64], giant: true,
};

const FISH_LINE_POINTS = 15;

function createBobber() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xd83a2a, roughness: 0.45 }),
  );
  top.position.y = 0.02;
  const bottom = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.5 }),
  );
  bottom.position.y = 0.02;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6),
    new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.6 }),
  );
  stem.position.y = -0.09;
  g.add(top, bottom, stem);
  g.scale.setScalar(1.15);
  return g;
}

function makeFishingLine() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FISH_LINE_POINTS * 3), 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xe9efe9, transparent: true, opacity: 0.72, depthWrite: false });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.visible = false;
  return { line, geo, mat };
}

/** Rebuild a sagging fishing line between a rod tip and a bobber. */
function updateFishingLine(geo, tip, bobber, sag = 0.7, sway = 0, time = 0) {
  const attr = geo.attributes.position;
  for (let i = 0; i < FISH_LINE_POINTS; i++) {
    const u = i / (FISH_LINE_POINTS - 1);
    const sagK = Math.sin(u * Math.PI);
    const wave = Math.sin(time * 7 + u * 9) * sway * sagK;
    attr.setXYZ(
      i,
      lerp(tip.x, bobber.x, u) + wave * 0.4,
      lerp(tip.y, bobber.y, u) - sag * sagK,
      lerp(tip.z, bobber.z, u) + wave * 0.25,
    );
  }
  attr.needsUpdate = true;
}

const GARAGE = { x: 148, z: 77.2 };
const LOT = { x: 40.5, z: -13 };
const BOARDWALK_MEET = { x: -30, z: -40 };
const TRAFFIC_COUNT = 8;
const MAG_SIZE = 12;
const MAX_RESERVE = 120;
// Underwater breathing: 20 s of air, then 10 s of health drain (30 s total
// before drowning) unless the player reaches the surface.
const OXYGEN_MAX = 20;
const DROWN_DURATION = 10;
const DROWN_DPS = 100 / DROWN_DURATION;

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
try {
  boot();
} catch (err) {
  console.error(err);
  const f = $('fatal-error');
  if (f) {
    f.classList.remove('hidden');
    f.textContent = 'Could not start Liberty City: ' + (err && err.message ? err.message : err) + '. Try a WebGL-capable browser.';
  }
}

function boot() {
  // Affiche toujours les contrôles tactiles sur les appareils à écran tactile,
  // même si le navigateur annonce un pointeur "fin" (mode bureau mobile, etc.).
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.documentElement.classList.add('has-touch');
    const startNote = document.querySelector('.start-note');
    if (startNote) startNote.textContent = 'Contrôles tactiles à l’écran';
  }
  const el = {
    canvas: $('game-canvas'), hud: $('hud'),
    missionKicker: $('mission-kicker-text'), missionTitle: $('mission-title'), missionObjective: $('mission-objective'),
    missionDistance: $('mission-distance'), distanceText: $('distance-text'),
    distanceArrow: document.querySelector('#mission-distance .arrow'),
    wantedLabel: $('wanted-label'), stars: Array.from(document.querySelectorAll('#wanted-stars .star')),
    money: $('money'), ammo: $('ammo'),
    vehicleHud: $('vehicle-hud'), speed: $('speed'), carHealthFill: $('car-health-fill'), carName: $('car-name'),
    oxygenHud: $('oxygen-hud'), oxygenName: $('oxygen-name'), oxygenTime: $('oxygen-time'), oxygenFill: $('oxygen-fill'),
    crosshair: $('crosshair'), hitMarker: $('hit-marker'),
    interactPrompt: $('interact-prompt'), interactText: $('interact-text'),
    interactKey: $('interact-key'), interactExtra: $('interact-extra'),
    toastContainer: $('toast-container'), missionBanner: $('mission-banner'),
    bannerKicker: $('banner-kicker'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
    hintBar: $('hint-bar'), pauseBtn: $('pause-btn'),
    touchControls: $('touch-controls'), joystick: $('joystick'),
    moveUp: $('move-up'), moveDown: $('move-down'), moveLeft: $('move-left'), moveRight: $('move-right'),
    btnFire: $('btn-fire'), btnJump: $('btn-jump'), btnEnter: $('btn-enter'),
    btnPunch: $('btn-punch'), btnReload: $('btn-reload'),
    startScreen: $('start-screen'), startBtn: $('start-btn'),
    pauseScreen: $('pause-screen'), resumeBtn: $('resume-btn'), restartBtn: $('restart-btn'),
    wastedOverlay: $('wasted-overlay'),
    completeOverlay: $('complete-overlay'), completeMoney: $('complete-money'),
    completeShots: $('complete-shots'), completeDeaths: $('complete-deaths'),
    roamBtn: $('roam-btn'), completeRestartBtn: $('complete-restart-btn'),
    damageFlash: $('damage-flash'), minimapCanvas: $('minimap'),
    clock: $('clock'), district: $('district'), weather: $('weather'),
    btnPhone: $('btn-phone'),
    phoneOverlay: $('phone-overlay'), phoneTitle: $('phone-title'), phoneContent: $('phone-content'),
    phoneSoftLeft: $('phone-soft-left'), phoneSoftRight: $('phone-soft-right'),
    phoneLeft: $('phone-left'), phoneRight: $('phone-right'), phoneClock: $('phone-clock'),
    phoneKeypad: $('phone-keypad'),
  };

  // -------------------------------------------------------------------------
  // Renderer / scene / camera / world
  // -------------------------------------------------------------------------
  const IS_TOUCH_DEVICE = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, powerPreference: 'high-performance' });
  let maxDpr = Math.min(window.devicePixelRatio || 1, IS_TOUCH_DEVICE ? 1.15 : 1.25);
  let renderDpr = maxDpr;
  renderer.setPixelRatio(renderDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadow map is refreshed every other frame (every third on touch), not on
  // both the main pass and the planar-reflection pass.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  // Empty regions of the planar reflection (below the horizon clip plane) use
  // the sky's warm horizon tone instead of black.
  renderer.setClearColor(0xe6d7bb, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 900);
  camera.position.set(-4, 4.8, -6);

  const world = createWorld(scene, renderer);
  const WLEVEL = world.WATER_LEVEL;
  const ocean = createOceanLife(scene, world);
  const audio = new GameAudio();
  const minimap = new Minimap(el.minimapCanvas);

  const clock = new THREE.Clock();
  let time = 0;

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const S = {
    started: false, paused: false, dead: false, overlayOpen: false, storyComplete: false,
    deathTimer: 0, startDelay: 0, hintTimer: 0, hintFaded: false,
    money: 0, shots: 0, deaths: 0, missionsDone: 0,
    wanted: 0, wantedEvade: 0, wantedCooldown: 0, evading: false, copSpawnTimer: 0, sirenProx: 0, sirenActive: false,
    shake: 0, flash: 0, crashCooldown: 0, trafficHitCooldown: 0, trafficRespawn: 5, lastPedCrimeToast: -10,
    shootTimer: 0, reloading: false, reloadTimer: 0, recoil: 0, lastShotAt: -10, muted: false,
    pendingNext: false, nextMissionIndex: 0, missionCooldown: 0,
    throttleSmoothed: 0, nearVehicle: null, phoneOpen: false, phoneTap: 0,
    hotdog: false, hotdogBites: 0, hotdogSource: null, hotdogPending: false,
    hotdogAction: 'none', hotdogActionTimer: 0, hotdogActionDuration: 0,
    eating: false, eatTimer: 0, eatBiteDone: false, eatBiteIndex: 0,
    stealTimer: 0, stealWarned: false, snatchSprint: 0, snatchMove: 0, snatchDir: { x: 0, z: 1 },
    swimming: false, underwater: false, swimPhase: 0, swimHintShown: false,
    oxygen: OXYGEN_MAX, drowning: false, drownToast: false, drownHitTimer: 0,
    hasRod: false, fishCaught: 0, giantCaught: 0,
    libertyDay: 0, libertyArticles: [], libertyActivity: {
      fishCaught: 0, giantCaught: 0, hotdogsBought: 0, hotdogsEaten: 0,
      hotdogsStolen: 0, missionsDone: 0, shots: 0, deaths: 0,
    },
    fishing: {
      active: false, phase: 'idle', timer: 0, wait: 0, progress: 0, tension: 0,
      targetX: 0, targetZ: 0, fish: null, catchTimer: 0, castT: 0, reelHold: 0,
      nibbleT: 0, fightT: 0, castDur: 0.72, biteWindow: 0, bobX: 0, bobZ: 0, bobY: 0,
      reelHeld: false, caught: false, giant: false, fishSpec: null, castResult: null,
    },
    punchTimer: 0, punchDuration: 0.4, punchCooldown: 0, punchHitDone: false, punchTarget: null,
    punchCombo: 0, punchComboTimer: 0,
  };
  const mission = { active: false, state: {}, t: 0 };
  let cameraYaw = 0;
  let cameraPitch = 0.07;
  let vehicleCamHold = 0;

  const keys = new Set();
  const joy = { x: 0, y: 0 };
  const pad = { up: false, down: false, left: false, right: false };
  function syncPadJoy() {
    joy.x = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    joy.y = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
  }
  let touchFire = false, touchJump = false, touchDive = false, touchReel = false, jumpQueued = false, aimHeld = false;
  let padMoveTime = 0;
  let lookPointer = null, lookLastX = 0, lookLastY = 0, lookMoved = 0, lookIsMouse = false, lookButton = 0;

  // -------------------------------------------------------------------------
  // Player
  // -------------------------------------------------------------------------
  const player = {
    pos: new THREE.Vector3(SPAWN.x, world.groundHeightAt(SPAWN.x, SPAWN.z), SPAWN.z),
    heading: SPAWN.heading, vy: 0, grounded: true, health: 100, armor: 0,
    ammo: MAG_SIZE, reserve: 72, inVehicle: false, sprinting: false, stepPhase: 0,
    human: createHumanoid({
      jacket: 0x6d3f24, jacketDark: 0x4a2a17, pants: 0x25364c, shoes: 0x2b1c14,
      shirt: 0xd6cfc0, hair: 0x1b1410, armed: true, scale: 0.97,
      hairStyle: 'short', beard: true, chain: true, watch: true, glasses: false,
    }),
  };
  scene.add(player.human.root);
  player.human.root.position.copy(player.pos);

  // -------------------------------------------------------------------------
  // Hot-dog stand: detailed hot dogs, grill states, held hot dog & cook props
  // -------------------------------------------------------------------------
  const playerHotDogMesh = createHotDog({ scale: 0.8 });
  playerHotDogMesh.visible = false;
  playerHotDogMesh.position.set(0, -0.79, -0.06);
  player.human.parts.armR.add(playerHotDogMesh);

  // Phone held in the left hand whenever the phone menu is open (GTA IV
  // style: the character takes it out, raises it and looks down at the screen).
  const playerPhone = createPhoneMesh();
  playerPhone.visible = false;
  // Attached to the left forearm, top pointing away from the wrist, screen
  // facing back toward the player's face once the elbow is bent.
  playerPhone.position.set(0.0, -0.45, -0.065);
  playerPhone.rotation.set(0.28, 0.05, Math.PI);
  player.human.parts.elbowL.add(playerPhone);
  let playerPhonePose = 0;

  // Fishing rod: slung across the back while exploring, moved to the right
  // hand while the player is fishing or reeling a catch in.
  const playerRod = createFishingRod();
  playerRod.visible = false;
  player.human.parts.armR.add(playerRod);
  const playerFishLine = makeFishingLine();
  scene.add(playerFishLine.line);
  const playerBobber = createBobber();
  playerBobber.visible = false;
  scene.add(playerBobber);
  let playerCatchFish = null;
  let playerCatchFishGiant = false;

  const hotdogCart = {
    slots: HOTDOG_SLOTS.map(() => ({ state: 'cooked', pop: 0 })),
    dogs: [], raws: [],
    cooking: false, cookingSlot: -1, cookTime: 0, cookDuration: 3.4,
    cookCooldown: 0, cookDoneTimer: 0,
    serveTimer: 0, serveGiven: true,
    handoffDog: null,
    steam: null,
  };
  for (let i = 0; i < HOTDOG_SLOTS.length; i++) {
    const s = HOTDOG_SLOTS[i];
    const dog = createHotDog({ scale: 0.78 });
    dog.position.set(s.x, s.y, s.z);
    dog.rotation.y = s.rotY;
    scene.add(dog);
    hotdogCart.dogs.push(dog);
    const raw = createRawHotDog({ scale: 0.78 });
    raw.position.set(s.x, s.y, s.z);
    raw.rotation.y = s.rotY;
    raw.visible = false;
    scene.add(raw);
    hotdogCart.raws.push(raw);
  }
  {
    const COUNT = 18;
    const pos = new Float32Array(COUNT * 3);
    const seed = [];
    for (let i = 0; i < COUNT; i++) {
      seed.push({
        ox: (Math.random() - 0.5) * 1.6, oz: (Math.random() - 0.5) * 0.35,
        life: Math.random(), speed: 0.35 + Math.random() * 0.35,
      });
      pos[i * 3] = HOTDOG_POS.x + seed[i].ox;
      pos[i * 3 + 1] = 1.95;
      pos[i * 3 + 2] = HOTDOG_POS.z + 0.3 + seed[i].oz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xdfe7e4, size: 0.16, transparent: true, opacity: 0.0,
      depthWrite: false, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    hotdogCart.steam = { points, geo, mat, seed };
  }

  // -------------------------------------------------------------------------
  // Entities
  // -------------------------------------------------------------------------
  const parked = [];
  const traffic = [];
  const sinkingVehicles = [];
  const copUnits = [];
  const peds = [];
  const enemies = [];
  const transients = [];
  const glassBursts = [];
  const rodPickups = [];
  let currentVehicle = null;
  let taxi = null;
  let vehicleTransition = null;
  const phone = {
    view: 'home', stack: [], index: 0, dial: '', call: null, message: null, job: null, tones: true,
  };

  function allVehicles() {
    const list = parked.slice();
    for (const v of traffic) list.push(v);
    for (const c of copUnits) if (c.vehicle) list.push(c.vehicle);
    if (currentVehicle) list.push(currentVehicle);
    return list;
  }

  function addParked(type, x, z, heading, opts = {}) {
    const v = createVehicle(scene, world, type, { ...opts, x, z, heading, parked: true });
    v.root.userData.entity = v;
    v.health = 100; v.maxHealth = 100; v._destroyed = false;
    parked.push(v);
    return v;
  }

  function spawnTaxi() {
    taxi = addParked('taxi', TAXI_SPOT.x, TAXI_SPOT.z, TAXI_SPOT.heading, { name: 'Liberty Cab', label: 'Liberty Cab' });
    return taxi;
  }

  function spawnTrafficDriver(v) {
    const human = createPed({ variant: Math.floor(Math.random() * 6) });
    // Drivers sit inside the car, so skip their shadow-map pass for speed.
    human.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    const d = v.driver || { x: -v.spec.width * 0.19, y: -0.5, z: -0.14 };
    v.tilt.add(human.root);
    human.root.position.set(d.x, d.y, d.z);
    human.root.rotation.set(0, 0, 0);
    human.root.visible = true;
    human.dead = false;
    animateSeated(human, { dt: 0.05, time, steer: 0, speed: 7, jolt: 0 });
    v.driverHuman = human;
    return human;
  }

  function spawnTraffic(t, dir, type) {
    const v = createVehicle(scene, world, type, { x: 0, z: 0, heading: 0 });
    v.root.userData.entity = v;
    v._destroyed = false;
    v.ai = { t, dir, lane: dir > 0 ? 2.2 : -2.2, baseSpeed: 7.4 + Math.random() * 3.2, speed: 7 };
    spawnTrafficVehicle(v, t, dir, v.ai.lane, world);
    spawnTrafficDriver(v);
    traffic.push(v);
    return v;
  }

  // --- Tracers --------------------------------------------------------------
  const TRACER_COUNT = 10;
  const tracers = [];
  for (let i = 0; i < TRACER_COUNT; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0, depthWrite: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false; line.visible = false;
    scene.add(line);
    tracers.push({ line, mat, geo, life: 0, max: 0.08 });
  }
  let tracerIdx = 0;
  function spawnTracer(a, b, color = 0xffe2a8, life = 0.08) {
    const tr = tracers[tracerIdx++ % TRACER_COUNT];
    const p = tr.geo.attributes.position;
    p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true;
    tr.mat.color.setHex(color); tr.mat.opacity = 0.95; tr.life = life; tr.max = life; tr.line.visible = true;
  }
  function updateTracers(dt) {
    for (const tr of tracers) {
      if (tr.life > 0) {
        tr.life -= dt;
        tr.mat.opacity = Math.max(0, tr.life / tr.max) * 0.95;
        if (tr.life <= 0) tr.line.visible = false;
      }
    }
  }

  // --- Objective beacon -----------------------------------------------------
  const marker = new THREE.Group();
  const markerRingMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const markerRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.28, 40), markerRingMat);
  markerRing.rotation.x = -Math.PI / 2; markerRing.position.y = 0.07;
  const markerRing2 = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.64, 40), markerRingMat.clone());
  markerRing2.rotation.x = -Math.PI / 2; markerRing2.position.y = 0.07;
  const markerBeamMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const markerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 9, 20, 1, true), markerBeamMat);
  markerBeam.position.y = 4.5;
  marker.add(markerRing, markerRing2, markerBeam);
  marker.visible = false;
  scene.add(marker);

  // -------------------------------------------------------------------------
  // Vehicle placement
  // -------------------------------------------------------------------------
  spawnTaxi();
  // Parked cars on the road spline (curb lane)
  {
    const us = [0.07, 0.2, 0.34, 0.5, 0.64, 0.78];
    const types = ['sedan', 'suv', 'sedan', 'sports', 'sedan', 'suv'];
    us.forEach((u, i) => {
      const s = world.roadSamples[Math.floor(u * (world.roadSamples.length - 1))];
      const lane = i % 2 === 0 ? 4.1 : -4.1;
      const x = s.x + s.rx * lane, z = s.z + s.rz * lane;
      const heading = lane > 0 ? Math.atan2(s.tx, -s.tz) : Math.atan2(-s.tx, s.tz);
      if (!world.isBlocked(x, z, 2.0)) addParked(types[i], x, z, heading);
    });
  }
  // Parked cars around the city grid
  addParked('sedan', 100, 22.2, Math.PI / 2);
  addParked('taxi', 150, 77.9, -Math.PI / 2, { name: 'Liberty Cab' });
  addParked('suv', 72.3, 110, 0);
  addParked('sedan', 123.7, 52, Math.PI);
  addParked('taxi', 85, 82.3, Math.PI / 2, { name: 'Liberty Cab' });
  addParked('sedan', 160, 27.8, -Math.PI / 2);
  addParked('suv', 177.8, 100, 0);
  addParked('sedan', 72.3, 160, 0);
  addParked('sports', 37.5, -3.5, 0.2);
  addParked('suv', 100, 132.2, -Math.PI / 2);

  // Traffic loop
  {
    const types = ['sedan', 'taxi', 'suv', 'sedan', 'sports', 'taxi', 'sedan', 'suv'];
    for (let i = 0; i < TRAFFIC_COUNT; i++) {
      const t = 0.03 + (i / TRAFFIC_COUNT) * 0.94 + (Math.random() - 0.5) * 0.02;
      const dir = i % 2 === 0 ? 1 : -1;
      spawnTraffic(t, dir, types[i % types.length]);
    }
  }

  // -------------------------------------------------------------------------
  // Pedestrians
  // -------------------------------------------------------------------------
  const PED_ROUTES = [
    [{ x: -22, z: -44 }, { x: -22, z: 28 }, { x: -24, z: 66 }],
    [{ x: -4, z: -42 }, { x: -2, z: 20 }, { x: -6, z: 74 }],
    [{ x: -40, z: -40 }, { x: -42, z: -6 }, { x: -36, z: 30 }],
    [{ x: -52, z: -44 }, { x: -50, z: -6 }, { x: -54, z: 34 }],
    [{ x: -58, z: -40 }, { x: -14, z: -41 }],
    [{ x: -34, z: 4 }, { x: -8, z: 12 }, { x: -30, z: 36 }],
    [{ x: 46, z: 18.5 }, { x: 118, z: 18.5 }],
    [{ x: 150, z: 18.5 }, { x: 228, z: 18.5 }],
    [{ x: 40, z: -30 }, { x: 34, z: -26 }, { x: 34, z: 14 }],
    [{ x: -30, z: 76 }, { x: 0, z: 76 }],
  ];

  function spawnPed(routeIndex, frac = Math.random()) {
    const route = PED_ROUTES[routeIndex];
    const f = clamp(frac, 0, 0.94) * (route.length - 1);
    const seg = Math.min(Math.floor(f), route.length - 2);
    const k = f - seg;
    const a = route[seg], b = route[seg + 1];
    const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k;
    const human = createPed({ variant: Math.floor(Math.random() * 6) });
    scene.add(human.root);
    const p = {
      kind: 'ped', human, homeRoute: routeIndex, route, dir: 1, wpIndex: seg + 1,
      pos: new THREE.Vector3(x, world.groundHeightAt(x, z), z),
      heading: Math.atan2(b.x - a.x, -(b.z - a.z)), speed: 1.1 + Math.random() * 0.55,
      wait: Math.random() * 2, panic: 0, health: 55, dead: false, deadTime: 0,
    };
    human.hitMesh.userData.entity = p;
    human.root.position.copy(p.pos);
    human.root.rotation.y = -p.heading;
    peds.push(p);
    return p;
  }
  // Cuisinier du stand de hot-dogs : il prépare les hot-dogs derrière le
  // comptoir, poursuit les voleurs, puis appelle la police au bout de 10 s.
  function spawnCook() {
    const human = createPed({
      jacket: 0xffffff, jacketDark: 0xe4ded0, pants: 0x2a2a2a, shirt: 0xf2eee4,
      shoes: 0x222222, hair: 0x2a1f19, scale: 0.95, hairStyle: 'buzz', glasses: false, cap: null,
    });
    scene.add(human.root);
    const hat = createChefHat();
    hat.position.set(0, 0.13, 0);
    human.parts.headGroup.add(hat);
    const spatula = createSpatula();
    spatula.position.set(0.01, -0.72, -0.06);
    spatula.rotation.set(0.15, 0, 0);
    human.parts.armR.add(spatula);
    const phoneMesh = createPhoneMesh();
    phoneMesh.position.set(-0.02, -0.75, -0.09);
    phoneMesh.rotation.set(-0.2, 0, 0.15);
    phoneMesh.visible = false;
    human.parts.armR.add(phoneMesh);
    const handoffDog = createHotDog({ scale: 0.78 });
    handoffDog.position.set(0, -0.8, -0.08);
    handoffDog.visible = false;
    human.parts.armL.add(handoffDog);
    const p = {
      kind: 'cook', human,
      pos: new THREE.Vector3(COOK_STATION.x, world.groundHeightAt(COOK_STATION.x, COOK_STATION.z), COOK_STATION.z),
      heading: COOK_STATION.heading, speed: 0, wait: 0, panic: 0, health: 80, dead: false, deadTime: 0,
      cookPhase: Math.random() * 6.28,
      cookState: 'station', chaseTimer: 0, chaseWarned: false,
      attackTimer: 0, attackCooldown: 0, attackHit: false,
      phoneTimer: 0, phoneCalled: false, phoneKeyTimer: 0,
      carryingDog: false,
      hat, spatula, phoneMesh, handoffDog,
    };
    human.hitMesh.userData.entity = p;
    human.root.position.copy(p.pos);
    human.root.rotation.y = -p.heading;
    peds.push(p);
    return p;
  }

  // -------------------------------------------------------------------------
  // Fishing: NPC anglers along the waterfront, rod pickups, player fishing
  // -------------------------------------------------------------------------
  const _fishingTip = new THREE.Vector3();
  const rodPickupRingGeo = new THREE.RingGeometry(0.6, 0.74, 28);

  function spawnAngler(spot, index) {
    const human = createPed({
      variant: spot.variant,
      hairStyle: index === 1 ? 'long' : 'short',
      glasses: index === 0,
      cap: index === 2 ? 0x4c5a3c : null,
    });
    scene.add(human.root);
    const rod = createFishingRod();
    rod.position.set(0.015, -0.73, -0.05);
    rod.rotation.set(0.82, 0.08, 0.12);
    rod.scale.setScalar(0.78);
    human.parts.armR.add(rod);
    const line = makeFishingLine();
    scene.add(line.line);
    const bobber = createBobber();
    scene.add(bobber);
    const bucket = createBucket();
    bucket.scale.setScalar(0.72);
    bucket.position.set(spot.x + (index % 2 === 0 ? 0.85 : -0.85), world.groundHeightAt(spot.x, spot.z), spot.z + 0.35);
    scene.add(bucket);
    const p = {
      kind: 'angler', human, spot, spotIndex: index, bucket,
      pos: new THREE.Vector3(spot.x, world.groundHeightAt(spot.x, spot.z), spot.z),
      heading: spot.heading, speed: 0, wait: 0, panic: 0, health: 60, dead: false, deadTime: 0,
      hasRod: true, rodTaken: false, rod, line, bobber,
      bobBaseX: spot.x + (index % 2 === 0 ? 0.55 : -0.55),
      bobBaseZ: -61.1 - (index % 3) * 0.85,
      bitePhase: Math.random() * 6.28, biteTimer: 2.5 + Math.random() * 4.5, bitePulse: 0,
    };
    human.hitMesh.userData.entity = p;
    human.root.position.copy(p.pos);
    human.root.rotation.y = -p.heading;
    peds.push(p);
    return p;
  }

  function spawnAnglers() {
    for (let i = 0; i < FISHING_SPOTS.length; i++) spawnAngler(FISHING_SPOTS[i], i);
  }

  function dropAnglerRod(p) {
    if (!p || !p.hasRod) return;
    p.hasRod = false;
    p.rod.visible = false;
    p.line.line.visible = false;
    p.bobber.visible = false;
    let dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
    let l = Math.hypot(dx, dz);
    if (l < 0.01) { dx = 0; dz = 1; l = 1; }
    let gx = p.pos.x + (dx / l) * 0.72, gz = p.pos.z + (dz / l) * 0.72;
    const test = { x: gx, z: gz };
    world.constrainToWalkable(test, 0.28);
    world.resolveColliders(test, 0.28);
    gx = test.x; gz = test.z;
    const rod = createFishingRod();
    rod.scale.setScalar(0.78);
    rod.rotation.set(0, Math.atan2(dx, dz) + 1.2, Math.PI / 2 - 0.12);
    rod.position.set(gx, world.groundHeightAt(gx, gz) + 0.1, gz);
    scene.add(rod);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa8e8ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false,
    });
    const ring = new THREE.Mesh(rodPickupRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(gx, world.groundHeightAt(gx, gz) + 0.035, gz);
    scene.add(ring);
    rodPickups.push({ x: gx, z: gz, rod, ring, ringMat, owner: p, taken: false, phase: Math.random() * 6.28 });
    if (!S.hasRod) {
      toast('Canne à pêche', `Le pêcheur a lâché sa canne ! Ramassez-la avec ${IS_TOUCH_DEVICE ? 'le bouton ENTER' : 'E'}.`, 3000);
    }
  }

  function updateRodPickups(dt) {
    for (let i = rodPickups.length - 1; i >= 0; i--) {
      const pk = rodPickups[i];
      if (pk.taken) { rodPickups.splice(i, 1); continue; }
      const gy = world.groundHeightAt(pk.x, pk.z);
      pk.rod.position.y = gy + 0.11 + Math.sin(time * 2.2 + pk.phase) * 0.025;
      pk.rod.rotation.z = Math.PI / 2 - 0.12;
      pk.ring.scale.setScalar(1 + Math.sin(time * 3.2 + pk.phase) * 0.08);
      pk.ringMat.opacity = 0.45 + 0.25 * (0.5 + 0.5 * Math.sin(time * 3.6 + pk.phase));
    }
  }

  function nearestRodPickup(maxDist = 2.4) {
    let best = null, bestD = maxDist * maxDist;
    for (const pk of rodPickups) {
      if (pk.taken) continue;
      const dx = pk.x - player.pos.x, dz = pk.z - player.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) { bestD = d2; best = pk; }
    }
    return best;
  }

  function pickUpRod(pk) {
    if (!pk || pk.taken) return;
    if (S.hasRod) { toast('Canne à pêche', 'Vous avez déjà une canne.', 1400); return; }
    pk.taken = true;
    scene.remove(pk.rod); scene.remove(pk.ring);
    const idx = rodPickups.indexOf(pk); if (idx >= 0) rodPickups.splice(idx, 1);
    if (pk.owner) pk.owner.rodTaken = true;
    S.hasRod = true;
    setPlayerRodMount(false);
    audio.blip();
    audio.tone(880, 0.12, 'triangle', 0.06, 0.08);
    toast('Canne à pêche', `Canne obtenue ! Au bord de l’eau, appuyez sur ${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour pêcher.`, 4200);
  }

  function setPlayerRodMount(inHand) {
    const armR = player.human.parts.armR;
    const torso = player.human.parts.torsoGroup;
    const target = inHand ? armR : torso;
    if (playerRod.parent !== target) target.add(playerRod);
    if (inHand) {
      playerRod.position.set(0.015, -0.73, -0.05);
      playerRod.rotation.set(0.82, 0.08, 0.12);
      playerRod.scale.setScalar(0.85);
    } else {
      playerRod.position.set(0.15, -0.45, 0.19);
      playerRod.rotation.set(0.1, 0.12, -2.62);
      playerRod.scale.setScalar(0.78);
    }
    playerRod.visible = S.hasRod;
  }

  function findWaterCastPoint(maxRadius = 11.2) {
    if (world.onBridge(player.pos.x, player.pos.z)) return null;
    const px = player.pos.x, pz = player.pos.z;
    for (let ring = 0; ring < 6; ring++) {
      const rad = 4.2 + ring * 2.0;
      if (rad > maxRadius) break;
      let best = null, bestScore = Infinity;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const x = px + Math.cos(a) * rad;
        const z = pz + Math.sin(a) * rad;
        const wi = world.waterInfoAt(x, z);
        if (!wi.inWater || wi.depth < 0.3) continue;
        const dirA = Math.atan2(Math.cos(a), -Math.sin(a));
        const diff = Math.abs(wrapAngle(dirA - player.heading));
        const score = rad + diff * 1.1;
        if (score < bestScore) {
          bestScore = score;
          best = { x, z, rad, angle: a };
        }
      }
      if (best) return best;
    }
    return null;
  }

  function rollCatch() {
    const forceGiant = S.giantCaught === 0 && S.fishCaught >= 3;
    const giant = forceGiant || Math.random() < 0.18;
    if (giant) {
      const w = GIANT_FISH.weight;
      return {
        name: GIANT_FISH.name, length: GIANT_FISH.length, color: GIANT_FISH.color,
        belly: GIANT_FISH.belly, top: GIANT_FISH.top, giant: true,
        weightVal: w[0] + Math.random() * (w[1] - w[0]),
      };
    }
    const sp = FISH_SPECIES[Math.floor(Math.random() * FISH_SPECIES.length)];
    return {
      ...sp, giant: false,
      weightVal: sp.weight[0] + Math.random() * (sp.weight[1] - sp.weight[0]),
    };
  }

  function spawnCatchFish(spec) {
    if (playerCatchFish) { scene.remove(playerCatchFish); playerCatchFish = null; }
    const fish = createFish({
      length: spec.length, color: spec.color, belly: spec.belly, top: spec.top, giant: !!spec.giant,
    });
    scene.add(fish);
    playerCatchFish = fish;
    playerCatchFishGiant = !!spec.giant;
  }

  function stopFishing(silent = false) {
    const f = S.fishing;
    const had = f.active;
    f.active = false; f.phase = 'idle'; f.progress = 0; f.tension = 0; f.timer = 0;
    f.castResult = null; f.caught = false; f.giant = false; f.reelHeld = false; f.fishSpec = null;
    if (playerCatchFish) { scene.remove(playerCatchFish); playerCatchFish = null; }
    playerCatchFishGiant = false;
    playerBobber.visible = false;
    playerFishLine.line.visible = false;
    if (S.hasRod) setPlayerRodMount(false);
    else playerRod.visible = false;
    if (had && !silent && S.hasRod) toast('Pêche', 'Ligne retirée.', 1400);
  }

  function startFishing(pt = null) {
    if (!S.hasRod || S.dead || currentVehicle || S.swimming || S.fishing.active || !canPlay()) return false;
    if (!pt) pt = findWaterCastPoint(11.2);
    if (!pt) {
      toast('Pêche', 'Approchez-vous du bord de l’eau pour pêcher.', 2200);
      return false;
    }
    const f = S.fishing;
    f.active = true; f.phase = 'cast'; f.castT = 0; f.castDur = 0.72;
    f.targetX = pt.x; f.targetZ = pt.z;
    f.wait = 2.6 + Math.random() * 3.2; f.timer = 0;
    f.progress = 0; f.tension = 0; f.biteWindow = 0;
    f.castResult = null; f.caught = false; f.giant = false;
    f.bobX = pt.x; f.bobZ = pt.z; f.bobY = WLEVEL + 0.04;
    f.fightT = 0; f.reelHold = 0; f.nibbleT = 0; f.reelHeld = false;
    if (S.eating) { S.eating = false; S.eatTimer = 0; S.eatBiteDone = false; S.eatBiteIndex = 0; }
    S.hotdogAction = 'none'; S.hotdogActionTimer = 0;
    S.snatchMove = 0; S.punchTimer = 0; S.punchHitDone = false; S.punchTarget = null;
    const dx = pt.x - player.pos.x, dz = pt.z - player.pos.z;
    player.heading = Math.atan2(dx, -dz);
    player.human.root.rotation.y = -player.heading;
    setPlayerRodMount(true);
    playerRod.visible = true;
    playerBobber.visible = true;
    playerFishLine.line.visible = true;
    audio.noise(0.16, 0.06, 1300, 'bandpass', 0.7);
    toast('Pêche', 'Lancer ! Attendez qu’un poisson morde…', 2200);
    return true;
  }

  function interactFishing() {
    const f = S.fishing;
    if (!f.active) return;
    if (f.phase === 'bite') {
      f.phase = 'reel';
      f.progress = 0; f.tension = 0; f.fightT = 0; f.reelHold = 0; f.nibbleT = 0;
      audio.tone(520, 0.06, 'square', 0.05);
      toast('Pêche', f.castResult && f.castResult.giant
        ? `C’est lourd ! Maintenez ${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour rembobiner !`
        : `Ferré ! Maintenez ${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour rembobiner.`, 2400);
    } else if (f.phase === 'wait' || f.phase === 'cast') {
      stopFishing(false);
    }
  }

  function beginCatch() {
    const f = S.fishing;
    const spec = f.castResult || rollCatch();
    f.castResult = spec;
    f.phase = 'catch'; f.catchTimer = 0; f.caught = true; f.giant = !!spec.giant;
    spawnCatchFish(spec);
    audio.noise(0.35, 0.16, 700, 'bandpass', 0.8);
    if (spec.giant) {
      audio.tone(196, 0.32, 'sawtooth', 0.075);
      audio.tone(261.6, 0.34, 'triangle', 0.09, 0.08);
      audio.tone(392, 0.5, 'triangle', 0.1, 0.2);
      toast('Prise légendaire', `${spec.name} ! ${spec.length.toFixed(2)} m · ${spec.weightVal.toFixed(1)} kg — SILURE GÉANT !`, 5400);
      S.giantCaught++;
      trackLibertyActivity('giantCaught');
      S.shake = Math.max(S.shake, 0.26);
    } else {
      audio.tone(660, 0.12, 'triangle', 0.07);
      audio.tone(880, 0.16, 'triangle', 0.07, 0.1);
      toast('Prise', `${spec.name} · ${spec.weightVal.toFixed(2)} kg · ${spec.length.toFixed(2)} m`, 3000);
      S.shake = Math.max(S.shake, 0.1);
    }
    S.fishCaught++;
    trackLibertyActivity('fishCaught');
  }

  function finishCatch() {
    const giant = S.fishing.giant;
    if (playerCatchFish) { scene.remove(playerCatchFish); playerCatchFish = null; }
    playerCatchFishGiant = false;
    S.fishing.active = false; S.fishing.phase = 'idle';
    S.fishing.castResult = null; S.fishing.progress = 0; S.fishing.tension = 0;
    playerBobber.visible = false;
    playerFishLine.line.visible = false;
    if (S.hasRod) setPlayerRodMount(false);
    if (giant) toast('Pêche', 'Silure géant remis à l’eau ? Non — direction la glacière !', 2600);
  }

  function updateFishing(dt) {
    const f = S.fishing;
    if (!f.active) return;
    if (!S.hasRod || currentVehicle || S.swimming || S.dead) { stopFishing(true); return; }
    if (playerRod.parent !== player.human.parts.armR) setPlayerRodMount(true);
    playerRod.visible = true;
    playerBobber.visible = true;
    playerFishLine.line.visible = true;
    player.human.root.updateMatrixWorld(true);
    playerRod.userData.tip.getWorldPosition(_fishingTip);
    const fwdX = Math.sin(player.heading), fwdZ = -Math.cos(player.heading);

    if (f.phase === 'cast') {
      f.castT += dt;
      const u = clamp(f.castT / f.castDur, 0, 1);
      const sx = player.pos.x + fwdX * 0.55, sz = player.pos.z + fwdZ * 0.55;
      const sy = player.pos.y + 1.75;
      const e = u * u * (3 - 2 * u);
      const bx = lerp(sx, f.targetX, e), bz = lerp(sz, f.targetZ, e);
      const by = lerp(sy, WLEVEL + 0.03, u) + Math.sin(u * Math.PI) * 2.15;
      f.bobX = bx; f.bobZ = bz; f.bobY = by;
      playerBobber.position.set(bx, by, bz);
      updateFishingLine(playerFishLine.geo, _fishingTip, playerBobber.position, lerp(0.25, 1.0, u), 0.02, time);
      if (u >= 1) {
        f.phase = 'wait'; f.timer = f.wait;
        f.bobX = f.targetX; f.bobZ = f.targetZ; f.bobY = WLEVEL + 0.03;
        audio.noise(0.18, 0.09, 420, 'bandpass', 0.8);
        audio.tone(260, 0.09, 'sine', 0.04, 0, 140);
      }
    } else if (f.phase === 'wait') {
      f.timer -= dt;
      const bx = f.targetX + Math.sin(time * 0.7) * 0.12;
      const bz = f.targetZ + Math.cos(time * 0.55) * 0.08;
      const by = WLEVEL + 0.02 + Math.sin(time * 2.4) * 0.03;
      f.bobX = bx; f.bobZ = bz; f.bobY = by;
      playerBobber.position.set(bx, by, bz);
      playerBobber.rotation.z = Math.sin(time * 1.9) * 0.1;
      updateFishingLine(playerFishLine.geo, _fishingTip, playerBobber.position, 1.05, 0.05, time);
      if (f.timer <= 0) {
        f.phase = 'bite'; f.biteWindow = 1.9; f.timer = f.biteWindow;
        f.castResult = rollCatch();
        audio.tone(760, 0.09, 'triangle', 0.08);
        audio.tone(1020, 0.09, 'triangle', 0.07, 0.1);
        audio.tone(1280, 0.12, 'triangle', 0.07, 0.2);
        toast('Pêche', `Ça mord ! Appuyez sur ${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour ferrer !`, 2200);
      }
    } else if (f.phase === 'bite') {
      f.timer -= dt;
      const dip = -0.12 + Math.sin(time * 36) * 0.06;
      f.bobX = f.targetX; f.bobZ = f.targetZ; f.bobY = WLEVEL + 0.02 + dip;
      playerBobber.position.set(f.bobX, f.bobY, f.bobZ);
      playerBobber.rotation.z = Math.sin(time * 28) * 0.25;
      updateFishingLine(playerFishLine.geo, _fishingTip, playerBobber.position, 0.85, 0.1, time);
      if (f.timer <= 0) {
        f.phase = 'wait'; f.timer = 2.8 + Math.random() * 3.0; f.castResult = null;
        toast('Pêche', 'Le poisson s’est échappé…', 1800);
      }
    } else if (f.phase === 'reel') {
      f.fightT += dt;
      f.reelHeld = keys.has('KeyE') || keys.has('KeyF') || touchFire || touchReel ||
        (lookPointer !== null && lookIsMouse && lookButton === 0);
      const spec = f.castResult;
      const giant = !!(spec && spec.giant);
      const rate = giant ? 0.22 : 0.42;
      if (f.reelHeld) {
        f.progress = Math.min(1, f.progress + dt * rate);
        f.tension = Math.min(1, f.tension + dt * 0.75);
        f.reelHold += dt;
        f.nibbleT -= dt;
        if (f.nibbleT <= 0) {
          f.nibbleT = 0.19;
          audio.tone(340 + Math.sin(time * 20) * 90, 0.035, 'square', 0.025);
        }
      } else {
        f.progress = Math.max(0, f.progress - dt * 0.14);
        f.tension = Math.max(0, f.tension - dt * 1.1);
      }
      const pull = giant ? 0.65 : 0.35;
      const side = Math.sin(f.fightT * (giant ? 5.2 : 7.5)) * pull * (1 - f.progress * 0.5);
      const shoreX = player.pos.x + fwdX * 1.2;
      const shoreZ = player.pos.z + fwdZ * 1.2;
      const near = Math.pow(f.progress, 1.4);
      const bx = lerp(f.targetX, shoreX, near) + side * 0.9;
      const bz = lerp(f.targetZ, shoreZ, near) + Math.cos(f.fightT * 4.3) * 0.25;
      const by = WLEVEL - 0.06 + Math.sin(time * 9) * 0.045 + (giant && f.progress > 0.7 ? (f.progress - 0.7) * 2.2 : 0);
      f.bobX = bx; f.bobZ = bz; f.bobY = by;
      playerBobber.position.set(bx, by, bz);
      playerBobber.rotation.z = Math.sin(time * 16) * 0.18;
      updateFishingLine(playerFishLine.geo, _fishingTip, playerBobber.position, lerp(0.65, 0.18, f.progress), 0.08, time);
      if (f.progress >= 1) beginCatch();
    } else if (f.phase === 'catch') {
      f.catchTimer += dt;
      const spec = f.castResult;
      const u = clamp(f.catchTimer / 0.75, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      const giant = !!(spec && spec.giant);
      const holdY = player.pos.y + (giant ? 2.32 : 1.52);
      const holdFwd = giant ? 0.12 : 0.5;
      const hx = player.pos.x + fwdX * holdFwd;
      const hz = player.pos.z + fwdZ * holdFwd;
      if (playerCatchFish) {
        const startY = WLEVEL - 0.1;
        playerCatchFish.position.set(
          lerp(f.targetX, hx, e),
          lerp(startY, holdY, e) + Math.sin(u * Math.PI) * 1.35,
          lerp(f.targetZ, hz, e),
        );
        playerCatchFish.rotation.set(0, -player.heading + Math.PI / 2 + Math.sin(time * 6) * 0.08 * e, Math.sin(time * 10) * 0.1 * e);
        if (playerCatchFish.userData.tail) {
          playerCatchFish.userData.tail.rotation.y = Math.sin(time * (giant ? 13 : 19)) * (giant ? 0.55 : 0.45);
        }
        playerBobber.position.set(lerp(f.targetX, hx, e), lerp(startY, holdY, e), lerp(f.targetZ, hz, e));
        updateFishingLine(playerFishLine.geo, _fishingTip, playerBobber.position, 0.12, 0.02, time);
      }
      if (f.catchTimer >= 2.6) finishCatch();
    }
  }

  function applyPlayerFishingPose(dt) {
    const h = player.human;
    const armR = h.parts.armR, armL = h.parts.armL, torso = h.parts.torsoGroup, head = h.parts.headGroup, rig = h.rig;
    const f = S.fishing;
    const k = Math.min(1, dt * 16);
    let rx = 1.18, ry = 0.12, rz = 0.16;
    let lx = 0.88, ly = -0.35, lz = -0.18;
    let torsoY = 0, lean = -0.03, headX = 0.06;
    let rodBend = 0.82;
    if (f.phase === 'cast') {
      const u = clamp(f.castT / f.castDur, 0, 1);
      if (u < 0.4) {
        const q = u / 0.4;
        rx = lerp(1.18, 2.55, q); rz = lerp(0.16, 0.3, q);
        lx = lerp(0.88, 1.4, q); ly = lerp(-0.35, -0.25, q); lz = lerp(-0.18, -0.1, q);
        torsoY = lerp(0, -0.38, q); lean = lerp(-0.03, -0.14, q); rodBend = 0.9;
      } else if (u < 0.76) {
        const q = clamp((u - 0.4) / 0.36, 0, 1);
        const e = q * q;
        rx = lerp(2.55, 0.88, e); ry = lerp(0.05, 0.16, e); rz = lerp(0.3, 0.1, e);
        lx = lerp(1.4, 0.85, e); ly = lerp(-0.25, -0.38, e); lz = lerp(-0.1, -0.2, e);
        torsoY = lerp(-0.38, 0.34, e); lean = lerp(-0.14, -0.02, e); rodBend = lerp(0.92, 0.62, e);
        headX = 0.02;
      } else {
        const q = clamp((u - 0.76) / 0.24, 0, 1);
        rx = lerp(0.88, 1.18, q); torsoY = lerp(0.34, 0, q); rodBend = lerp(0.62, 0.82, q);
        headX = 0.08;
      }
    } else if (f.phase === 'wait') {
      rx = 1.18 + Math.sin(time * 1.8) * 0.025;
      lx = 0.88 + Math.sin(time * 1.8 + 0.5) * 0.02;
      headX = 0.1;
    } else if (f.phase === 'bite') {
      const jit = Math.sin(time * 34) * 0.06;
      rx = 1.2 + jit; ry = 0.12 + jit * 0.4;
      lx = 1.0 + Math.sin(time * 18) * 0.08;
      torsoY = Math.sin(time * 26) * 0.05;
      rodBend = 0.74 + Math.sin(time * 34) * 0.05;
      headX = 0.12;
    } else if (f.phase === 'reel') {
      const crank = Math.sin(time * 15);
      rx = 1.22 + Math.sin(time * 7.5) * 0.1 * (0.5 + f.tension);
      ry = 0.14; rz = 0.16;
      lx = 1.2 + crank * 0.32; ly = -0.42 + crank * 0.1; lz = -0.28;
      torsoY = Math.sin(time * 7.5) * 0.11;
      lean = -0.08 - f.progress * 0.05;
      rodBend = 0.66 - f.progress * 0.1 + Math.sin(time * 12) * 0.04;
      headX = 0.1;
    } else if (f.phase === 'catch') {
      const wob = Math.sin(time * 9) * 0.05;
      if (f.giant) {
        rx = 2.45 + wob; ry = 0.2; rz = 0.12;
        lx = 2.45 - wob; ly = -0.2; lz = -0.12;
        lean = -0.14 + Math.sin(time * 6) * 0.025;
        torsoY = Math.sin(time * 6) * 0.06;
        rodBend = 0.95; headX = 0.14;
      } else {
        const wob2 = Math.sin(time * 11) * 0.04;
        rx = 1.86 + wob2; ry = 0.22; rz = 0.14;
        lx = 1.74 - wob2; ly = -0.24; lz = -0.16;
        lean = -0.07 + Math.sin(time * 8) * 0.02;
        rodBend = 0.88; headX = 0.16;
      }
    }
    armR.rotation.x += (rx - armR.rotation.x) * Math.min(1, dt * 22);
    armR.rotation.y += (ry - armR.rotation.y) * k;
    armR.rotation.z += (rz - armR.rotation.z) * k;
    armL.rotation.x += (lx - armL.rotation.x) * k;
    armL.rotation.y += (ly - armL.rotation.y) * k;
    armL.rotation.z += (lz - armL.rotation.z) * k;
    torso.rotation.y += (torsoY - torso.rotation.y) * k;
    rig.rotation.x += (lean - rig.rotation.x) * k;
    rig.rotation.z += (0 - rig.rotation.z) * k;
    head.rotation.x += (headX - head.rotation.x) * k;
    head.rotation.y += (0 - head.rotation.y) * k;
    playerRod.rotation.x += (rodBend - playerRod.rotation.x) * Math.min(1, dt * 20);
    playerRod.rotation.y += (0.08 - playerRod.rotation.y) * k;
    playerRod.rotation.z += (0.12 - playerRod.rotation.z) * k;
  }

  // -------------------------------------------------------------------------
  // Melee punch: used to knock a fishing rod out of an angler's hands.
  // -------------------------------------------------------------------------
  function startPunch() {
    if (!canPlay() || currentVehicle || S.dead || S.swimming || S.overlayOpen) return false;
    if (S.punchTimer > 0 || S.punchCooldown > 0) return false;
    if (S.fishing.active) stopFishing(true);
    if (S.eating) { S.eating = false; S.eatTimer = 0; S.eatBiteDone = false; S.eatBiteIndex = 0; }
    S.punchTimer = S.punchDuration;
    S.punchCooldown = 0.46;
    S.punchHitDone = false;
    S.punchTarget = null;
    S.punchCombo = S.punchComboTimer > 0 ? S.punchCombo + 1 : 0;
    S.punchComboTimer = 0.9;
    audio.noise(0.12, 0.055, 780, 'bandpass', 0.9);
    return true;
  }

  function resolvePunchHit() {
    S.punchHitDone = true;
    const fx = Math.sin(player.heading), fz = -Math.cos(player.heading);
    let best = null, bestDist = 2.4, bestKind = null;
    const test = (ent, kind) => {
      const dx = ent.pos.x - player.pos.x, dz = ent.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist + 0.001) return;
      if (dist > 0.05) {
        const dot = (dx * fx + dz * fz) / dist;
        if (dot < 0.1 && dist > 0.65) return;
      }
      best = ent; bestDist = dist; bestKind = kind;
    };
    for (const e of enemies) if (!e.dead) test(e, 'enemy');
    for (const p of peds) if (!p.dead) test(p, 'ped');
    if (!best) return;
    S.punchTarget = best;
    const dx = best.pos.x - player.pos.x, dz = best.pos.z - player.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = dx / l, nz = dz / l;
    const push = (ent, amount) => {
      const tx = ent.pos.x + nx * amount, tz = ent.pos.z + nz * amount;
      if (!world.isBlocked(tx, tz, 0.32)) { ent.pos.x = tx; ent.pos.z = tz; }
      world.constrainToWalkable(ent.pos, 0.34);
      world.resolveColliders(ent.pos, 0.34);
      ent.pos.y = world.groundHeightAt(ent.pos.x, ent.pos.z);
    };
    if (bestKind === 'enemy') {
      push(best, 0.55);
      damageEnemy(best, 34 + Math.random() * 8);
    } else {
      push(best, 0.5);
      damagePed(best, 34 + Math.random() * 6);
      if (best.kind === 'angler') best.panic = Math.max(best.panic, 5.5);
    }
    S.shake = Math.max(S.shake, 0.24);
    showHitMarker();
    audio.hit();
    audio.noise(0.07, 0.12, 900, 'bandpass', 1.0);
    S.recoil = Math.max(S.recoil, 0.4);
  }

  function applyPlayerPunchPose(dt) {
    if (S.punchTimer <= 0) return;
    const h = player.human;
    const armR = h.parts.armR, armL = h.parts.armL, torso = h.parts.torsoGroup, head = h.parts.headGroup, rig = h.rig;
    const elapsed = S.punchDuration - S.punchTimer;
    const k = Math.min(1, dt * 30);
    let rx, ry, rz, torsY, lean, lx;
    if (elapsed < 0.13) {
      const q = elapsed / 0.13;
      rx = lerp(1.1, 0.55, q); ry = 0.1; rz = 0.3;
      torsY = lerp(0, -0.34, q); lean = -0.03; lx = 1.25;
    } else if (elapsed < 0.27) {
      const q = (elapsed - 0.13) / 0.14;
      const e = 1 - Math.pow(1 - q, 3);
      rx = lerp(0.55, 1.62, e); ry = lerp(0.1, 0.32, e); rz = lerp(0.3, -0.04, e);
      torsY = lerp(-0.34, 0.46, e); lean = lerp(-0.03, -0.12, e); lx = 1.15;
    } else {
      const q = clamp((elapsed - 0.27) / (S.punchDuration - 0.27), 0, 1);
      rx = lerp(1.62, 1.05, q); ry = lerp(0.32, 0.2, q); rz = lerp(-0.04, 0.2, q);
      torsY = lerp(0.46, 0, q); lean = lerp(-0.12, -0.03, q);
      lx = lerp(1.15, 0.2, q);
    }
    armR.rotation.x += (rx - armR.rotation.x) * k;
    armR.rotation.y += (ry - armR.rotation.y) * k;
    armR.rotation.z += (rz - armR.rotation.z) * k;
    armL.rotation.x += (lx - armL.rotation.x) * k;
    armL.rotation.y += (-0.3 - armL.rotation.y) * k;
    armL.rotation.z += (-0.25 - armL.rotation.z) * k;
    torso.rotation.y += (torsY - torso.rotation.y) * k;
    rig.rotation.x += (lean - rig.rotation.x) * k;
    head.rotation.x += (0.04 - head.rotation.x) * k;
    head.rotation.y += (0 - head.rotation.y) * k;
  }

  function respawnAngler(p) {
    p.dead = false; p.deadTime = 0; p.health = 60; p.panic = 0;
    p.pos.set(p.spot.x, world.groundHeightAt(p.spot.x, p.spot.z), p.spot.z);
    p.heading = p.spot.heading;
    p.human.dead = false; p.human.deadTime = 0;
    p.human.rig.rotation.set(0, 0, 0); p.human.rig.position.set(0, 0, 0);
    p.human.root.position.copy(p.pos);
    p.human.root.rotation.y = -p.heading;
    const hasPickup = rodPickups.some((pk) => pk.owner === p && !pk.taken);
    if (!p.rodTaken && !hasPickup) { p.hasRod = true; p.rod.visible = true; }
  }

  function poseAngler(p, dt) {
    const h = p.human;
    const armR = h.parts.armR, armL = h.parts.armL, head = h.parts.headGroup, rig = h.rig;
    if (!p.hasRod) return;
    const k = Math.min(1, dt * 10);
    const bite = p.bitePulse > 0 ? Math.sin(time * 26) * 0.07 : 0;
    armR.rotation.x += ((1.1 + bite) - armR.rotation.x) * k;
    armR.rotation.y += (0.12 - armR.rotation.y) * k;
    armR.rotation.z += (0.16 - armR.rotation.z) * k;
    armL.rotation.x += (0.86 - armL.rotation.x) * k;
    armL.rotation.y += (-0.35 - armL.rotation.y) * k;
    armL.rotation.z += (-0.18 - armL.rotation.z) * k;
    rig.rotation.x += (-0.025 - rig.rotation.x) * k;
    head.rotation.x += (0.09 - head.rotation.x) * k;
    head.rotation.y += (0 - head.rotation.y) * k;
  }

  function updateAnglerLine(p, dt) {
    if (!p.hasRod || p.dead || p.panic > 0) {
      p.line.line.visible = false;
      p.bobber.visible = false;
      return;
    }
    p.line.line.visible = true;
    p.bobber.visible = true;
    p.biteTimer -= dt;
    if (p.biteTimer <= 0) {
      p.biteTimer = 3.2 + Math.random() * 5.2;
      p.bitePulse = 0.8;
      audio.tone(540, 0.06, 'triangle', 0.018);
    }
    if (p.bitePulse > 0) p.bitePulse = Math.max(0, p.bitePulse - dt);
    const dip = p.bitePulse > 0 ? Math.sin(p.bitePulse * 30) * 0.085 - 0.055 : 0;
    const bx = p.bobBaseX + Math.sin(time * 0.55 + p.bitePhase) * 0.16;
    const bz = p.bobBaseZ + Math.cos(time * 0.42 + p.bitePhase) * 0.1;
    const by = WLEVEL + 0.025 + Math.sin(time * 2.1 + p.bitePhase) * 0.025 + dip;
    p.bobber.position.set(bx, by, bz);
    p.bobber.rotation.z = Math.sin(time * 1.8 + p.bitePhase) * 0.12;
    p.human.root.updateMatrixWorld(true);
    p.rod.userData.tip.getWorldPosition(_fishingTip);
    updateFishingLine(p.line.geo, _fishingTip, p.bobber.position, 1.2, 0.06, time);
  }

  function updateAngler(p, dt) {
    if (p.dead) {
      p.line.line.visible = false;
      p.bobber.visible = false;
      animateHumanoid(p.human, { speed: 0, dt, time });
      p.deadTime += dt;
      if (p.deadTime > 18) respawnAngler(p);
      return;
    }
    let speed = 0, running = false;
    if (p.panic > 0) {
      p.panic -= dt;
      let dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = p.pos.x + dx * 3.3 * dt, nz = p.pos.z + dz * 3.3 * dt;
      if (!world.isBlocked(nx, p.pos.z, 0.32)) p.pos.x = nx;
      if (!world.isBlocked(p.pos.x, nz, 0.32)) p.pos.z = nz;
      p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 10));
      speed = 3.3; running = true;
    } else {
      const dx = p.spot.x - p.pos.x, dz = p.spot.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.12) {
        const nx = dx / d, nz = dz / d;
        const st = Math.min(d, 1.5 * dt);
        p.pos.x += nx * st; p.pos.z += nz * st;
        p.heading = lerpAngle(p.heading, Math.atan2(nx, -nz), Math.min(1, dt * 7));
        speed = 1.5;
      } else {
        p.pos.x = p.spot.x; p.pos.z = p.spot.z;
        p.heading = lerpAngle(p.heading, p.spot.heading, Math.min(1, dt * 5));
      }
    }
    world.constrainToWalkable(p.pos, 0.34);
    world.resolveColliders(p.pos, 0.34);
    p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z);
    p.human.root.position.copy(p.pos);
    p.human.root.rotation.y = -p.heading;
    animateHumanoid(p.human, { speed, running, aiming: false, grounded: true, dt, time });
    poseAngler(p, dt);
    updateAnglerLine(p, dt);
  }

  for (let i = 0; i < PED_ROUTES.length; i++) spawnPed(i);
  spawnPed(0, 0.55); spawnPed(6, 0.4); spawnPed(4, 0.3);
  spawnCook();
  spawnAnglers();

  // -------------------------------------------------------------------------
  // Hot-dog stand logic: stock, cooking, purchase, theft, chase, phone call
  // -------------------------------------------------------------------------
  function findCook() {
    return peds.find((p) => p.kind === 'cook' && !p.dead) || peds.find((p) => p.kind === 'cook') || null;
  }

  function cancelCooking() {
    if (!hotdogCart.cooking) return;
    const idx = hotdogCart.cookingSlot;
    if (idx >= 0 && hotdogCart.slots[idx].state === 'raw') hotdogCart.slots[idx].state = 'empty';
    hotdogCart.cooking = false;
    hotdogCart.cookingSlot = -1;
    hotdogCart.cookTime = 0;
  }

  function startCooking() {
    if (hotdogCart.cooking || hotdogCart.cookCooldown > 0) return false;
    const idx = hotdogCart.slots.findIndex((s) => s.state === 'empty');
    if (idx < 0) return false;
    hotdogCart.slots[idx].state = 'raw';
    hotdogCart.slots[idx].pop = 0;
    hotdogCart.cooking = true;
    hotdogCart.cookingSlot = idx;
    hotdogCart.cookTime = 0;
    hotdogCart.cookDoneTimer = 0;
    return true;
  }

  function finishCooking() {
    const idx = hotdogCart.cookingSlot;
    if (idx >= 0) {
      hotdogCart.slots[idx].state = 'cooked';
      hotdogCart.slots[idx].pop = 1;
    }
    hotdogCart.cooking = false;
    hotdogCart.cookingSlot = -1;
    hotdogCart.cookTime = 0;
    hotdogCart.cookCooldown = 0.55;
    hotdogCart.cookDoneTimer = 1.0;
    audio.tone(1280, 0.11, 'triangle', 0.07);
    audio.tone(1760, 0.17, 'triangle', 0.05, 0.08);
  }

  function removeCookedHotDog() {
    for (let i = hotdogCart.slots.length - 1; i >= 0; i--) {
      if (hotdogCart.slots[i].state === 'cooked') {
        hotdogCart.slots[i].state = 'empty';
        hotdogCart.slots[i].pop = 0;
        return i;
      }
    }
    return -1;
  }

  function addCookedHotDog() {
    let idx = hotdogCart.slots.findIndex((s) => s.state === 'empty');
    if (idx < 0) idx = hotdogCart.slots.findIndex((s) => s.state === 'raw');
    if (idx < 0) return -1;
    if (hotdogCart.slots[idx].state === 'raw' && hotdogCart.cookingSlot === idx) {
      hotdogCart.cooking = false;
      hotdogCart.cookingSlot = -1;
      hotdogCart.cookTime = 0;
    }
    hotdogCart.slots[idx].state = 'cooked';
    hotdogCart.slots[idx].pop = 1;
    return idx;
  }

  function giveHotDogToPlayer(source) {
    S.hotdogPending = false;
    hotdogCart.serveTimer = 0;
    if (hotdogCart.handoffDog) hotdogCart.handoffDog.visible = false;
    hotdogCart.serveGiven = true;
    S.hotdog = true;
    S.hotdogBites = 0;
    S.hotdogSource = source;
    S.eating = false;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.hotdogAction = 'receive';
    S.hotdogActionTimer = 0.8;
    S.hotdogActionDuration = 0.8;
    if (source === 'bought') trackLibertyActivity('hotdogsBought');
    if (source === 'stolen') trackLibertyActivity('hotdogsStolen');
    playerHotDogMesh.visible = true;
    playerHotDogMesh.scale.setScalar(0.8);
    audio.tone(660, 0.07, 'triangle', 0.05);
    toast('Hot dog', `Hot-dog acheté (25 $) — ${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour le manger en 4 bouchées.`, 2800);
  }

  function beginEatHotDog() {
    if (!S.hotdog || S.eating || S.hotdogPending) return;
    S.eating = true;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.hotdogBites = 0;
    S.hotdogAction = 'none';
    S.hotdogActionTimer = 0;
    audio.noise(0.06, 0.05, 900, 'bandpass', 1.2);
  }

  function updateHotdogOnFoot(dt) {
    if (S.hotdogActionTimer > 0) {
      S.hotdogActionTimer = Math.max(0, S.hotdogActionTimer - dt);
      if (S.hotdogActionTimer === 0) S.hotdogAction = 'none';
    }
    if (S.eating) {
      S.eatTimer += dt;
      if (!S.eatBiteDone && S.eatTimer >= 0.3) {
        S.eatBiteDone = true;
        S.eatBiteIndex = Math.min(4, S.eatBiteIndex + 1);
        S.hotdogBites = S.eatBiteIndex;
        audio.noise(0.08, 0.11, 620, 'bandpass', 1.5);
        audio.tone(140, 0.055, 'triangle', 0.045, 0, 90);
        player.health = Math.min(100, player.health + (S.eatBiteIndex >= 4 ? 3 : 4));
        if (S.eatBiteIndex < 4) toast('Hot dog', `Bouchée ${S.eatBiteIndex}/4`, 900);
        if (S.eatBiteIndex >= 4) {
          S.hotdog = false;
          S.hotdogSource = null;
          S.hotdogPending = false;
          trackLibertyActivity('hotdogsEaten');
        }
      }
      if (S.eatTimer >= 0.6) {
        if (S.eatBiteIndex >= 4) {
          S.eating = false;
          S.eatTimer = 0;
          S.eatBiteDone = false;
          S.hotdogBites = 0;
          S.hotdogAction = 'none';
          toast('Hot dog', 'Miam ! Hot-dog mangé — Santé +15', 2000);
        } else {
          S.eatTimer = 0;
          S.eatBiteDone = false;
        }
      }
    }
    if (S.hotdog) {
      const remain = 1 - Math.min(4, S.hotdogBites) * 0.21;
      let sq = 1;
      if (S.eating) {
        const u = clamp(S.eatTimer / 0.6, 0, 1);
        sq = 1 - Math.sin(u * Math.PI) * 0.16;
      }
      playerHotDogMesh.scale.set(0.8 * Math.max(0.12, remain) * sq, 0.8, 0.8);
      playerHotDogMesh.rotation.x = S.eating ? Math.sin((S.eatTimer / 0.6) * Math.PI * 2) * 0.08 : 0;
    } else {
      playerHotDogMesh.scale.setScalar(0.8);
      playerHotDogMesh.rotation.x = 0;
    }
    if (!currentVehicle && !player.inVehicle) {
      player.human.gun.visible = !S.hotdog && !S.fishing.active && S.punchTimer <= 0 && !S.phoneOpen && playerPhonePose < 0.05;
    }
  }

  // GTA IV-style break-in: wind up, drive an elbow through the driver window,
  // then reach inside, open the door and climb in.
  function applyPlayerSmashWindowPose(dt, tr, t) {
    const h = player.human;
    const armL = h.parts.armL, armR = h.parts.armR;
    const elbowL = h.parts.elbowL, elbowR = h.parts.elbowR;
    const torso = h.parts.torsoGroup, head = h.parts.headGroup, rig = h.rig;
    const impact = tr.smashImpact;
    const approach = tr.approach ?? 0.34;
    let shoulderX, shoulderZ, elbowX, torsoY, lean, lunge, leftX, leftElbow;
    if (t < impact) {
      const u = clamp((t - approach) / Math.max(0.05, impact - approach), 0, 1);
      const wind = Math.min(1, u / 0.42);
      const strike = clamp((u - 0.42) / 0.58, 0, 1);
      const e = strike * strike * (3 - 2 * strike);
      shoulderX = lerp(lerp(0.15, -0.55, wind), 1.52, e);
      shoulderZ = lerp(lerp(0.2, 1.02, wind), -0.28, e);
      elbowX = lerp(lerp(0.5, 2.05, wind), 1.88, e);
      torsoY = lerp(lerp(0, -0.36, wind), 0.32, e);
      lean = lerp(lerp(0, 0.07, wind), -0.17, e);
      lunge = lerp(0, 0.17, e);
      leftX = lerp(0.32, 0.8, e);
      leftElbow = lerp(0.2, 0.55, e);
    } else {
      const u = clamp((t - impact) / Math.max(0.05, (tr.swapT ?? 1.22) - impact), 0, 1);
      const open = clamp(u / 0.58, 0, 1);
      const settle = clamp((u - 0.58) / 0.42, 0, 1);
      shoulderX = lerp(1.52, 0.98, open) - 0.24 * settle;
      shoulderZ = lerp(-0.28, -0.12, open) + 0.28 * settle;
      elbowX = lerp(1.88, 0.68, open) - 0.26 * settle;
      torsoY = lerp(0.32, 0.06, open) * (1 - settle * 0.5);
      lean = lerp(-0.17, -0.07, open) * (1 - settle * 0.5);
      lunge = lerp(0.17, 0.05, open) * (1 - settle * 0.5);
      leftX = lerp(0.8, 1.0, open);
      leftElbow = lerp(0.55, 0.82, open);
    }
    const k = Math.min(1, dt * 22);
    armR.rotation.x = lerp(armR.rotation.x, shoulderX, k);
    armR.rotation.z = lerp(armR.rotation.z, shoulderZ, k);
    armR.rotation.y = lerp(armR.rotation.y, 0.12, k);
    if (elbowR) elbowR.rotation.x = lerp(elbowR.rotation.x, elbowX, k);
    armL.rotation.x = lerp(armL.rotation.x, leftX, k);
    armL.rotation.z = lerp(armL.rotation.z, 0.24, k);
    armL.rotation.y = lerp(armL.rotation.y, 0, k);
    if (elbowL) elbowL.rotation.x = lerp(elbowL.rotation.x, leftElbow, k);
    torso.rotation.y = lerp(torso.rotation.y, torsoY, k);
    torso.rotation.x = lerp(torso.rotation.x, 0, k);
    head.rotation.x = lerp(head.rotation.x, -0.04, k);
    head.rotation.y = lerp(head.rotation.y, -torsoY * 0.5, k);
    rig.rotation.x = lerp(rig.rotation.x, lean, k);
    rig.rotation.z = lerp(rig.rotation.z, 0, k);
    rig.position.z = lerp(rig.position.z, -lunge, k);
  }

  // Reach through the open door, grab the driver, haul them out and shove them
  // aside before climbing in.
  function applyPlayerVehicleTheftPose(dt, tr, u) {
    const h = player.human;
    const armL = h.parts.armL, armR = h.parts.armR, elbowL = h.parts.elbowL, elbowR = h.parts.elbowR;
    const torso = h.parts.torsoGroup, head = h.parts.headGroup, rig = h.rig;
    const w = clamp((tr.t - (tr.approach ?? 0.5)) / 0.12, 0, 1);
    let armX, elbowX, armZ, lean, torsY, headX;
    if (u < 0.28) {
      const q = clamp(u / 0.28, 0, 1);
      armX = lerp(1.25, 1.78, q);
      elbowX = lerp(0.12, 0.24, q);
      armZ = lerp(0.16, 0.22, q);
      lean = lerp(-0.04, -0.16, q);
      torsY = lerp(0, 0.22 * (tr.sideSgn || 1), q);
      headX = -0.14;
    } else if (u < 0.78) {
      const q = clamp((u - 0.28) / 0.5, 0, 1);
      const e = 1 - Math.pow(1 - q, 2);
      armX = lerp(1.78, 0.92, e);
      elbowX = lerp(0.24, 0.95, e);
      armZ = lerp(0.22, 0.34, e);
      lean = lerp(-0.16, 0.12, e);
      torsY = lerp(0.22 * (tr.sideSgn || 1), -0.16 * (tr.sideSgn || 1), e);
      headX = lerp(-0.14, 0.02, e);
    } else {
      const q = clamp((u - 0.78) / 0.22, 0, 1);
      armX = lerp(0.92, 1.42, q);
      elbowX = lerp(0.95, 0.16, q);
      armZ = lerp(0.34, 0.12, q);
      lean = lerp(0.12, -0.06, q);
      torsY = lerp(-0.16 * (tr.sideSgn || 1), 0, q);
      headX = -0.06;
    }
    armL.rotation.x = lerp(armL.rotation.x, armX, w);
    armR.rotation.x = lerp(armR.rotation.x, armX * 0.96, w);
    armL.rotation.z = lerp(armL.rotation.z, armZ, w);
    armR.rotation.z = lerp(armR.rotation.z, -armZ, w);
    armL.rotation.y = lerp(armL.rotation.y, -0.22, w);
    armR.rotation.y = lerp(armR.rotation.y, 0.22, w);
    if (elbowL) elbowL.rotation.x = elbowX * w;
    if (elbowR) elbowR.rotation.x = elbowX * w;
    torso.rotation.y = lerp(torso.rotation.y, torsY, w);
    head.rotation.x = lerp(head.rotation.x, headX, w);
    head.rotation.y = lerp(head.rotation.y, 0, w);
    rig.rotation.x = lerp(rig.rotation.x, lean, w);
    rig.rotation.z = lerp(rig.rotation.z, 0, w);
  }

  // Smoothly raise the left arm with the phone when the phone is open, tilt
  // the head toward the screen, and put it away when the phone closes.
  function applyPlayerPhonePose(dt) {
    const h = player.human;
    if (!h) return;
    const target = S.phoneOpen ? 1 : 0;
    const rate = S.phoneOpen ? 7.5 : 9.0;
    const step = dt * rate;
    playerPhonePose = target > playerPhonePose
      ? Math.min(target, playerPhonePose + step)
      : Math.max(target, playerPhonePose - step);
    const elbowL = h.parts.elbowL;
    if (playerPhonePose <= 0.001) {
      playerPhonePose = 0;
      playerPhone.visible = false;
      if (elbowL) elbowL.rotation.set(0, 0, 0);
      return;
    }
    playerPhone.visible = true;
    const p = playerPhonePose;
    const blend = p * p * (3 - 2 * p);
    const armL = h.parts.armL, armR = h.parts.armR, head = h.parts.headGroup;
    const torso = h.parts.torsoGroup, rig = h.rig;

    // Small idle sway while reading the screen, plus a tap pulse when a key
    // is pressed or a menu item is selected.
    const sway = Math.sin(time * 1.7) * 0.012;
    const tap = S.phoneTap > 0 ? Math.sin((1 - S.phoneTap / 0.22) * Math.PI) * 0.16 : 0;
    const lx = 0.76 + sway * 0.4 - tap * 0.3, ly = -0.16, lz = -0.16 + sway;
    const ex = 1.58 + tap * 0.45 + sway * 0.6, ey = 0.05, ez = 0;
    const hx = -0.36, hy = 0.30;
    // Bend the left elbow so the phone is held upright in front of the face.
    if (elbowL) elbowL.rotation.set(ex * blend, ey * blend, ez * blend);

    if (currentVehicle) {
      // Keep the right hand on the wheel from animateSeated; just raise the
      // phone hand and look down at it.
      armL.rotation.x = lerp(armL.rotation.x, lx, blend);
      armL.rotation.y = lerp(armL.rotation.y, ly, blend);
      armL.rotation.z = lerp(armL.rotation.z, lz, blend);
      head.rotation.x = lerp(head.rotation.x, hx, blend);
      head.rotation.y = lerp(head.rotation.y, hy, blend);
      torso.rotation.y = lerp(torso.rotation.y, 0.05, blend);
    } else {
      armL.rotation.x = lerp(armL.rotation.x, lx, blend);
      armL.rotation.y = lerp(armL.rotation.y, ly, blend);
      armL.rotation.z = lerp(armL.rotation.z, lz, blend);
      // Right arm rests slightly bent; a little key press brings it up.
      const rx = 0.32 + tap * 0.9, ry = 0.22, rz = -0.12;
      armR.rotation.x = lerp(armR.rotation.x, rx + S.recoil * 0.1, blend);
      armR.rotation.y = lerp(armR.rotation.y, ry, blend);
      armR.rotation.z = lerp(armR.rotation.z, rz, blend);
      head.rotation.x = lerp(head.rotation.x, hx, blend);
      head.rotation.y = lerp(head.rotation.y, hy, blend);
      head.rotation.z = lerp(head.rotation.z, 0.03, blend);
      torso.rotation.y = lerp(torso.rotation.y, 0.07, blend);
      rig.rotation.x = lerp(rig.rotation.x, -0.035, blend);
      rig.rotation.z = lerp(rig.rotation.z, 0.015, blend);
    }
  }

  function applyPlayerHotdogPose(dt) {
    if (!player.human || currentVehicle || S.fishing.active || S.punchTimer > 0) return;
    const h = player.human;
    const armR = h.parts.armR, armL = h.parts.armL, head = h.parts.headGroup;
    const k = Math.min(1, dt * 13);
    let tx = null, ty = 0, tz = 0, kk = k;
    if (S.eating) {
      const u = clamp(S.eatTimer / 0.6, 0, 1);
      const bob = Math.sin(u * Math.PI);
      tx = 1.82 + 0.14 * bob;
      ty = -0.78;
      tz = -0.30 - 0.04 * bob;
      armL.rotation.x += (0.3 - armL.rotation.x) * k * 0.6;
      armL.rotation.z += (-0.12 - armL.rotation.z) * k * 0.6;
      head.rotation.x += ((0.16 + 0.08 * bob) - head.rotation.x) * k;
    } else if (S.hotdogAction === 'receive' && S.hotdogActionTimer > 0) {
      const u = 1 - S.hotdogActionTimer / (S.hotdogActionDuration || 0.8);
      if (u < 0.45) { tx = 1.55; ty = 0.5; tz = 0.12; }
      else { tx = 1.05; ty = 0.35; tz = 0.2; }
      kk = Math.min(1, dt * 18);
    } else if (S.hotdogAction === 'snatch' && S.hotdogActionTimer > 0) {
      const u = 1 - S.hotdogActionTimer / (S.hotdogActionDuration || 0.75);
      if (u < 0.28) { tx = 1.68; ty = 0.12; tz = -0.06; kk = Math.min(1, dt * 22); }
      else { tx = 1.02; ty = 0.35; tz = 0.2; kk = Math.min(1, dt * 14); }
    } else if (S.hotdogAction === 'return' && S.hotdogActionTimer > 0) {
      const u = 1 - S.hotdogActionTimer / (S.hotdogActionDuration || 0.45);
      if (u < 0.55) { tx = 1.55; ty = 0.35; tz = 0.1; }
      else { tx = 1.05; ty = 0.35; tz = 0.2; }
      kk = Math.min(1, dt * 18);
    } else if (S.hotdog) {
      tx = 1.05;
      ty = 0.35;
      tz = 0.2;
    }
    if (tx !== null) {
      armR.rotation.x += (tx - armR.rotation.x) * kk;
      armR.rotation.y += (ty - armR.rotation.y) * kk;
      armR.rotation.z += (tz - armR.rotation.z) * kk;
    }
  }

  function startCookChase(p) {
    cancelCooking();
    hotdogCart.serveTimer = 0;
    hotdogCart.serveGiven = true;
    hotdogCart.handoffDog = null;
    if (p.handoffDog) p.handoffDog.visible = false;
    p.cookState = 'chase';
    p.chaseTimer = HOTDOG_STEAL_TIME;
    p.attackTimer = 0;
    p.attackCooldown = 0.45;
    p.attackHit = false;
    p.phoneMesh.visible = false;
    p.spatula.visible = true;
    S.stealTimer = HOTDOG_STEAL_TIME;
    S.stealWarned = false;
    toast('Cuisinier', 'Hé ! Rends-moi mon hot-dog !', 2400);
    audio.tone(300, 0.12, 'square', 0.05);
    audio.tone(240, 0.16, 'square', 0.04, 0.1);
    panicPeds(p.pos.x, p.pos.z, 8);
  }

  function startCookPhone(p) {
    p.cookState = 'phone';
    p.phoneTimer = 3.2;
    p.phoneCalled = false;
    p.phoneKeyTimer = 0;
    p.attackTimer = 0;
    p.carryingDog = false;
    p.handoffDog.visible = false;
    p.spatula.visible = false;
    p.phoneMesh.visible = true;
    S.stealTimer = 0;
    toast('Cuisinier', 'Allô, police ? On m’a volé un hot-dog !', 2600);
    audio.tone(600, 0.08, 'square', 0.045);
    audio.tone(800, 0.08, 'square', 0.045, 0.1);
    audio.tone(600, 0.08, 'square', 0.045, 0.2);
  }

  function recoverHotDogFromPlayer(p) {
    S.hotdog = false;
    S.hotdogSource = null;
    S.hotdogBites = 0;
    S.eating = false;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.hotdogAction = 'none';
    S.hotdogActionTimer = 0;
    S.hotdogPending = false;
    S.stealTimer = 0;
    S.snatchMove = 0;
    playerHotDogMesh.visible = false;
    p.cookState = 'return';
    p.attackTimer = 0;
    p.attackCooldown = 0;
    p.carryingDog = true;
    p.handoffDog.visible = true;
    p.phoneMesh.visible = false;
    p.spatula.visible = true;
    toast('Cuisinier', 'Et voilà ! On ne vole pas mon hot-dog !', 2800);
  }

  function returnStolenHotDog() {
    if (!S.hotdog || S.hotdogSource !== 'stolen' || S.hotdogPending) return;
    S.hotdog = false;
    S.hotdogSource = null;
    S.hotdogBites = 0;
    S.eating = false;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.hotdogAction = 'return';
    S.hotdogActionTimer = 0.45;
    S.hotdogActionDuration = 0.45;
    S.stealTimer = 0;
    S.snatchMove = 0;
    playerHotDogMesh.visible = false;
    addCookedHotDog();
    const p = findCook();
    if (p && p.cookState === 'chase') {
      p.cookState = 'return';
      p.attackTimer = 0;
      p.carryingDog = false;
      p.handoffDog.visible = false;
      p.phoneMesh.visible = false;
      p.spatula.visible = true;
    }
    toast('Cuisinier', 'C’est ça, rends-le. La prochaine fois, tu paies.', 3000);
    audio.uiClick();
  }

  function cookAttackLand(p) {
    const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = dx / l, nz = dz / l;
    for (let i = 0; i < 5; i++) {
      player.pos.x += nx * 0.22;
      player.pos.z += nz * 0.22;
      world.constrainToWalkable(player.pos, 0.42);
      world.resolveColliders(player.pos, 0.42);
      resolveVehicleCollisions(player.pos, 0.42);
    }
    player.pos.y = world.groundHeightAt(player.pos.x, player.pos.z);
    damagePlayer(5 + Math.random() * 3);
    audio.hit();
    S.shake = Math.max(S.shake, 0.2);
    if (!S.dead && S.hotdog && S.hotdogSource === 'stolen') recoverHotDogFromPlayer(p);
  }

  function segmentHitsCart(ax, az, bx, bz) {
    // Slab test against the cart footprint expanded by the cook's radius.
    const minX = HOTDOG_POS.x - 1.77, maxX = HOTDOG_POS.x + 1.77;
    const minZ = HOTDOG_POS.z - 1.02, maxZ = HOTDOG_POS.z + 1.02;
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => {
      if (Math.abs(p) < 1e-8) return q >= 0;
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    return clip(-dx, ax - minX) && clip(dx, maxX - ax) &&
      clip(-dz, az - minZ) && clip(dz, maxZ - az) && t0 <= t1;
  }

  // Route the cook around the hot-dog cart instead of sliding against its back.
  function cookWaypoint(p, tx, tz) {
    const cx = HOTDOG_POS.x, cz = HOTDOG_POS.z;
    const leftX = cx - 2.2, rightX = cx + 2.2;
    const sx = p.pos.x <= cx ? leftX : rightX;
    const behind = p.pos.z < cz - 0.9;
    const front = p.pos.z > cz + 0.9;
    const targetBehind = tz < cz - 0.85;
    const targetFront = tz > cz + 1.05;
    const frontWayZ = cz + 1.7;
    const backWayZ = cz - 1.45;
    if (behind && !targetBehind) {
      if (Math.abs(p.pos.x - sx) > 0.12) return { x: sx, z: p.pos.z };
      return { x: sx, z: frontWayZ };
    }
    if (front && targetBehind) {
      if (Math.abs(p.pos.x - sx) > 0.12) return { x: sx, z: p.pos.z };
      return { x: sx, z: backWayZ };
    }
    if (!behind && !front) {
      // Beside the cart: follow the side lane until clear of the front/back.
      if (!targetFront && tz > cz + 1.3 && p.pos.z < cz + 1.3) {
        if (Math.abs(p.pos.x - sx) > 0.12) return { x: sx, z: p.pos.z };
        return { x: sx, z: frontWayZ };
      }
      if (!targetBehind && tz < cz - 1.1 && p.pos.z > cz - 1.1) {
        if (Math.abs(p.pos.x - sx) > 0.12) return { x: sx, z: p.pos.z };
        return { x: sx, z: backWayZ };
      }
    }
    if (segmentHitsCart(p.pos.x, p.pos.z, tx, tz)) {
      if (Math.abs(p.pos.x - sx) > 0.12) return { x: sx, z: p.pos.z };
    }
    return null;
  }

  function moveCookToward(p, tx, tz, speed, dt) {
    const dx = tx - p.pos.x, dz = tz - p.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const step = Math.max(0.02, speed * dt);
    const offsets = [0, 0.55, -0.55, 1.05, -1.05, 1.55, -1.55, 2.1, -2.1];
    for (const a of offsets) {
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = (dx / dist) * ca - (dz / dist) * sa;
      const nz = (dx / dist) * sa + (dz / dist) * ca;
      let px = p.pos.x + nx * step, pz = p.pos.z + nz * step;
      if (world.isBlocked(px, pz, 0.32)) continue;
      if (pz < -53.4) continue;
      const test = { x: px, z: pz };
      world.constrainToWalkable(test, 0.32);
      p.pos.x = test.x;
      p.pos.z = test.z;
      return true;
    }
    return false;
  }

  function navigateCookTo(p, tx, tz, speed, dt) {
    const wp = cookWaypoint(p, tx, tz);
    return wp ? moveCookToward(p, wp.x, wp.z, speed, dt) : moveCookToward(p, tx, tz, speed, dt);
  }

  function resetCookToStation(p, snap = true) {
    cancelCooking();
    if (snap) {
      p.pos.set(COOK_STATION.x, world.groundHeightAt(COOK_STATION.x, COOK_STATION.z), COOK_STATION.z);
      p.heading = COOK_STATION.heading;
    }
    p.cookState = 'station';
    p.chaseTimer = 0;
    p.attackTimer = 0;
    p.attackCooldown = 0;
    p.attackHit = false;
    p.phoneTimer = 0;
    p.phoneCalled = false;
    p.phoneKeyTimer = 0;
    p.carryingDog = false;
    p.phoneMesh.visible = false;
    p.handoffDog.visible = false;
    p.spatula.visible = true;
    p.human.root.position.copy(p.pos);
    p.human.root.rotation.y = -p.heading;
  }

  function respawnCook(p) {
    p.dead = false;
    p.deadTime = 0;
    p.health = 80;
    p.human.dead = false;
    p.human.deadTime = 0;
    p.human.rig.rotation.set(0, 0, 0);
    p.human.rig.position.set(0, 0, 0);
    resetCookToStation(p, true);
  }

  function onCookDown(p) {
    cancelCooking();
    hotdogCart.serveTimer = 0;
    hotdogCart.serveGiven = true;
    if (hotdogCart.handoffDog) hotdogCart.handoffDog.visible = false;
    hotdogCart.handoffDog = null;
    p.cookState = 'station';
    p.attackTimer = 0;
    p.phoneMesh.visible = false;
    p.handoffDog.visible = false;
    p.spatula.visible = true;
    p.carryingDog = false;
    S.stealTimer = 0;
    S.snatchMove = 0;
  }

  function resetHotdogSystem() {
    const p = findCook();
    if (p) {
      if (p.dead) { respawnCook(p); }
      resetCookToStation(p, true);
    }
    for (const slot of hotdogCart.slots) {
      slot.state = 'cooked';
      slot.pop = 0;
    }
    hotdogCart.serveTimer = 0;
    hotdogCart.serveGiven = true;
    hotdogCart.handoffDog = null;
    hotdogCart.cookDoneTimer = 0;
    hotdogCart.cookCooldown = 0;
    hotdogCart.cooking = false;
    hotdogCart.cookingSlot = -1;
    hotdogCart.cookTime = 0;
    S.hotdog = false;
    S.hotdogSource = null;
    S.hotdogBites = 0;
    S.hotdogPending = false;
    S.hotdogAction = 'none';
    S.hotdogActionTimer = 0;
    S.eating = false;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.stealTimer = 0;
    S.stealWarned = false;
    S.snatchSprint = 0;
    S.snatchMove = 0;
    playerHotDogMesh.visible = false;
    playerHotDogMesh.scale.setScalar(0.8);
  }

  function updateHotdogCart(dt) {
    for (let i = 0; i < HOTDOG_SLOTS.length; i++) {
      const slot = hotdogCart.slots[i];
      const dog = hotdogCart.dogs[i];
      const raw = hotdogCart.raws[i];
      const pos = HOTDOG_SLOTS[i];
      const cooked = slot.state === 'cooked';
      dog.visible = cooked;
      raw.visible = slot.state === 'raw';
      if (cooked) {
        const pop = Math.max(0, slot.pop);
        const sc = 0.78 * (1 + pop * 0.16);
        dog.scale.set(sc, sc, sc);
        dog.position.y = pos.y + pop * 0.06;
        dog.rotation.z = pop * 0.2 * Math.sin(time * 20 + i);
        if (pop <= 0) dog.rotation.z = 0;
      }
      if (slot.state === 'raw') {
        raw.position.y = pos.y + Math.abs(Math.sin(time * 9 + i)) * 0.008;
        raw.rotation.y = pos.rotY + Math.sin(time * 6.5 + i) * 0.06;
      }
      slot.pop = Math.max(0, slot.pop - dt * 3.2);
    }
    if (hotdogCart.cookCooldown > 0) hotdogCart.cookCooldown = Math.max(0, hotdogCart.cookCooldown - dt);
    if (hotdogCart.cookDoneTimer > 0) hotdogCart.cookDoneTimer = Math.max(0, hotdogCart.cookDoneTimer - dt);
    if (hotdogCart.serveTimer > 0) {
      hotdogCart.serveTimer = Math.max(0, hotdogCart.serveTimer - dt);
      if (!hotdogCart.serveGiven && hotdogCart.serveTimer <= 0.62) {
        hotdogCart.serveGiven = true;
        if (hotdogCart.handoffDog) hotdogCart.handoffDog.visible = false;
        giveHotDogToPlayer('bought');
      }
      if (hotdogCart.serveTimer <= 0) {
        hotdogCart.serveGiven = true;
        if (hotdogCart.handoffDog) hotdogCart.handoffDog.visible = false;
      }
    }
    if (hotdogCart.cooking) {
      hotdogCart.cookTime += dt;
      if (hotdogCart.cookTime >= hotdogCart.cookDuration) finishCooking();
    }
    const steam = hotdogCart.steam;
    const steaming = hotdogCart.cooking || hotdogCart.cookDoneTimer > 0.35;
    if (steam) {
      steam.points.visible = steaming;
      if (steaming) {
        const attr = steam.geo.attributes.position;
        for (let i = 0; i < steam.seed.length; i++) {
          const s = steam.seed[i];
          s.life += dt * s.speed;
          if (s.life > 1) s.life -= 1;
          attr.setXYZ(i,
            HOTDOG_POS.x + s.ox + Math.sin(time * 1.6 + i) * 0.07,
            1.84 + s.life * 0.9,
            HOTDOG_POS.z + 0.3 + s.oz + Math.cos(time * 1.3 + i) * 0.05);
        }
        attr.needsUpdate = true;
        steam.mat.opacity = 0.26 * (0.65 + 0.35 * Math.sin(time * 4));
      } else {
        steam.mat.opacity = 0;
      }
    }
    const showHeld = S.hotdog && !currentVehicle && !S.swimming && !S.dead && !player.inVehicle &&
      !S.fishing.active && S.punchTimer <= 0 && !S.hotdogPending;
    if (playerHotDogMesh.visible !== showHeld) playerHotDogMesh.visible = showHeld;
  }

  function poseCook(p, dt, speed, running) {
    const h = p.human;
    const armR = h.parts.armR, armL = h.parts.armL, head = h.parts.headGroup;
    const rig = h.rig, torso = h.parts.torsoGroup;
    let k = Math.min(1, dt * 12);
    if (p.cookState === 'station') {
      if (hotdogCart.serveTimer > 0) {
        k = Math.min(1, dt * 16);
        armL.rotation.x += (1.5 - armL.rotation.x) * k;
        armL.rotation.y += (-0.25 - armL.rotation.y) * k;
        armL.rotation.z += (0.05 - armL.rotation.z) * k;
        armR.rotation.x += (0.55 - armR.rotation.x) * k;
        armR.rotation.y += (0.1 - armR.rotation.y) * k;
        armR.rotation.z += (0.18 - armR.rotation.z) * k;
        rig.rotation.x += (-0.06 - rig.rotation.x) * k;
        head.rotation.x += ((0.05 + Math.sin(time * 5) * 0.05) - head.rotation.x) * k;
        head.rotation.y += (0 - head.rotation.y) * k;
      } else if (hotdogCart.cooking) {
        const t = hotdogCart.cookTime;
        const flip = Math.sin(t * 7.2);
        const stir = Math.sin(t * 3.4);
        armR.rotation.x += ((1.72 + flip * 0.30) - armR.rotation.x) * k;
        armR.rotation.y += ((0.28 + stir * 0.20) - armR.rotation.y) * k;
        armR.rotation.z += ((-0.12 + Math.cos(t * 7.2) * 0.14) - armR.rotation.z) * k;
        armL.rotation.x += ((1.62 - flip * 0.24) - armL.rotation.x) * k;
        armL.rotation.y += ((-0.30 - stir * 0.16) - armL.rotation.y) * k;
        armL.rotation.z += ((0.14 - Math.cos(t * 5.6) * 0.12) - armL.rotation.z) * k;
        rig.rotation.x += ((-0.18 + Math.sin(t * 3.2) * 0.035) - rig.rotation.x) * k;
        rig.rotation.z = Math.sin(t * 2.4) * 0.025;
        torso.rotation.y = Math.sin(t * 2.4) * 0.09;
        head.rotation.x += ((0.2 + Math.sin(t * 5.2) * 0.05) - head.rotation.x) * k;
        head.rotation.y = Math.sin(t * 2.4) * -0.06;
      } else if (hotdogCart.cookDoneTimer > 0.12) {
        k = Math.min(1, dt * 16);
        const u = 1 - hotdogCart.cookDoneTimer / 1.0;
        const hop = Math.abs(Math.sin(u * Math.PI * 2));
        armR.rotation.x += (2.35 - armR.rotation.x) * k;
        armR.rotation.y += (0.15 - armR.rotation.y) * k;
        armR.rotation.z += (0.25 - armR.rotation.z) * k;
        armL.rotation.x += (2.1 - armL.rotation.x) * k;
        armL.rotation.y += (-0.2 - armL.rotation.y) * k;
        armL.rotation.z += (-0.25 - armL.rotation.z) * k;
        rig.position.y = hop * 0.07;
        rig.rotation.x += (-0.02 - rig.rotation.x) * k;
        head.rotation.x += (-0.08 - head.rotation.x) * k;
        head.rotation.y += (0 - head.rotation.y) * k;
      } else {
        // Idle at the counter, watching the promenade.
        armR.rotation.x += ((0.45 + Math.sin(time * 1.6) * 0.03) - armR.rotation.x) * k;
        armR.rotation.y += (0.15 - armR.rotation.y) * k;
        armR.rotation.z += (0.18 - armR.rotation.z) * k;
        armL.rotation.x += ((0.42 + Math.sin(time * 1.6 + 1) * 0.03) - armL.rotation.x) * k;
        armL.rotation.y += (-0.15 - armL.rotation.y) * k;
        armL.rotation.z += (-0.18 - armL.rotation.z) * k;
        rig.rotation.z = Math.sin(time * 1.4) * 0.012;
        const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
        const dist = Math.hypot(dx, dz);
        let lookY = 0;
        if (dist < 7) {
          const ang = wrapAngle(Math.atan2(dx, -dz) - p.heading);
          lookY = clamp(ang, -0.65, 0.65) * 0.65;
        }
        head.rotation.y += (lookY - head.rotation.y) * k;
        head.rotation.x += (0.02 - head.rotation.x) * k;
      }
    } else if (p.cookState === 'chase') {
      if (p.attackTimer > 0) {
        const elapsed = 0.5 - p.attackTimer;
        k = Math.min(1, dt * 26);
        let rx, ry, rz;
        if (elapsed < 0.16) { rx = 2.5; ry = 0.45; rz = 0.6; }
        else if (elapsed < 0.3) { rx = 1.25; ry = -0.25; rz = -0.25; }
        else { rx = 0.9; ry = 0.2; rz = 0.2; }
        armR.rotation.x += (rx - armR.rotation.x) * k;
        armR.rotation.y += (ry - armR.rotation.y) * k;
        armR.rotation.z += (rz - armR.rotation.z) * k;
        armL.rotation.x += (0.6 - armL.rotation.x) * k;
        torso.rotation.y += ((elapsed < 0.16 ? 0.35 : -0.35) - torso.rotation.y) * k;
        head.rotation.y += (0 - head.rotation.y) * Math.min(1, dt * 10);
      } else {
        k = Math.min(1, dt * 14);
        armR.rotation.x += ((0.85 + Math.sin(h.phase) * 0.22) - armR.rotation.x) * k;
        armR.rotation.y += (0.25 - armR.rotation.y) * k;
        armR.rotation.z += (0.25 - armR.rotation.z) * k;
      }
    } else if (p.cookState === 'phone') {
      k = Math.min(1, dt * 16);
      const tap = Math.sin(time * 18) * 0.08;
      armR.rotation.x += (2.35 - armR.rotation.x) * k;
      armR.rotation.y += (0.25 - armR.rotation.y) * k;
      armR.rotation.z += (-0.42 - armR.rotation.z) * k;
      armL.rotation.x += ((1.45 + tap) - armL.rotation.x) * k;
      armL.rotation.y += (-0.55 - armL.rotation.y) * k;
      armL.rotation.z += (0.35 - armL.rotation.z) * k;
      head.rotation.x += (-0.05 - head.rotation.x) * k;
      head.rotation.y += (0 - head.rotation.y) * k;
      rig.rotation.x += (-0.04 - rig.rotation.x) * k;
      rig.rotation.z = Math.sin(time * 1.6) * 0.03;
    } else if (p.cookState === 'return') {
      k = Math.min(1, dt * 14);
      armR.rotation.x += ((0.9 + Math.sin(h.phase) * 0.22) - armR.rotation.x) * k;
      if (p.carryingDog) {
        armL.rotation.x += (1.25 - armL.rotation.x) * k;
        armL.rotation.y += (-0.28 - armL.rotation.y) * k;
        armL.rotation.z += (-0.22 - armL.rotation.z) * k;
      }
    }
  }

  function updateCook(p, dt) {
    let speed = 0, running = false;
    if (p.cookState === 'station') {
      const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
      if (hotdogCart.serveTimer > 0) {
        p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 6));
      } else {
        p.heading = lerpAngle(p.heading, COOK_STATION.heading, Math.min(1, dt * 5));
      }
      const hasEmpty = hotdogCart.slots.some((s) => s.state === 'empty');
      if (!hotdogCart.cooking && hasEmpty && hotdogCart.serveTimer <= 0 &&
          hotdogCart.cookDoneTimer <= 0.12 && hotdogCart.cookCooldown <= 0) {
        startCooking();
      }
      if (hotdogCart.cooking) {
        p.sizzleTimer = (p.sizzleTimer || 0) - dt;
        if (p.sizzleTimer <= 0) {
          p.sizzleTimer = 0.36 + Math.random() * 0.2;
          const d = Math.hypot(player.pos.x - HOTDOG_POS.x, player.pos.z - HOTDOG_POS.z);
          if (d < 18) audio.noise(0.15, 0.016, 4200, 'highpass', 0.7);
        }
      }
    } else if (p.cookState === 'chase') {
      p.chaseTimer -= dt;
      S.stealTimer = Math.max(0, p.chaseTimer);
      if (!S.stealWarned && p.chaseTimer <= 4.6 && p.chaseTimer > 0) {
        S.stealWarned = true;
        toast('Cuisinier', 'Rends-le dans 5 secondes ou j’appelle la police !', 2400);
      }
      if (p.chaseTimer <= 0) {
        startCookPhone(p);
      } else {
        const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 9));
        if (p.attackTimer > 0) {
          p.attackTimer = Math.max(0, p.attackTimer - dt);
          const elapsed = 0.5 - p.attackTimer;
          if (!p.attackHit && elapsed >= 0.26) {
            p.attackHit = true;
            if (!currentVehicle && !S.dead && dist < 2.2) cookAttackLand(p);
          }
        } else {
          p.attackCooldown = Math.max(0, p.attackCooldown - dt);
          if (dist > 1.35) {
            const moved = navigateCookTo(p, player.pos.x, player.pos.z, 4.8, dt);
            if (moved) { speed = 4.8; running = true; }
          }
          if (dist < 2.15 && p.attackCooldown <= 0) {
            p.attackTimer = 0.5;
            p.attackCooldown = 1.05;
            p.attackHit = false;
            audio.noise(0.12, 0.08, 500, 'bandpass', 1.0);
          }
        }
      }
    } else if (p.cookState === 'phone') {
      p.phoneTimer -= dt;
      const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2 && dist < 25) {
        p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 2.5));
      }
      p.phoneKeyTimer -= dt;
      if (p.phoneKeyTimer <= 0) {
        p.phoneKeyTimer = 0.26;
        audio.phoneKey(String(1 + Math.floor(Math.random() * 9)));
      }
      if (!p.phoneCalled && p.phoneTimer <= 1.9) {
        p.phoneCalled = true;
        addWanted(1);
        S.copSpawnTimer = Math.min(S.copSpawnTimer, 0.4);
        toast('LCPD', 'Appel reçu — la police arrive sur les lieux.', 3000);
        audio.blip();
      }
      if (p.phoneTimer <= 0) {
        p.phoneMesh.visible = false;
        p.spatula.visible = true;
        p.cookState = 'return';
      }
    } else if (p.cookState === 'return') {
      const dx = COOK_STATION.x - p.pos.x, dz = COOK_STATION.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.38) {
        p.pos.set(COOK_STATION.x, world.groundHeightAt(COOK_STATION.x, COOK_STATION.z), COOK_STATION.z);
        p.heading = COOK_STATION.heading;
        p.cookState = 'station';
        if (p.carryingDog) {
          p.carryingDog = false;
          p.handoffDog.visible = false;
          addCookedHotDog();
        }
      } else {
        const moved = navigateCookTo(p, COOK_STATION.x, COOK_STATION.z, 4.9, dt);
        if (moved) { speed = 4.9; running = true; }
        p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 9));
      }
    }
    if (p.cookState !== 'phone' && p.cookState !== 'station') {
      world.constrainToWalkable(p.pos, 0.32);
      world.resolveColliders(p.pos, 0.32);
    } else if (p.cookState === 'station') {
      p.pos.x = COOK_STATION.x;
      p.pos.z = COOK_STATION.z;
    }
    p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z);
    p.human.root.position.copy(p.pos);
    p.human.root.rotation.y = -p.heading;
    animateHumanoid(p.human, { speed, running, aiming: false, grounded: true, dt, time });
    poseCook(p, dt, speed, running);
  }

  // -------------------------------------------------------------------------
  // Temp objects
  // -------------------------------------------------------------------------
  const _ray = new THREE.Raycaster();
  const _camOrigin = new THREE.Vector3();
  const _camDir = new THREE.Vector3();
  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _tmpC = new THREE.Vector3();
  const _tmpD = new THREE.Vector3();
  const _tmpE = new THREE.Vector3();
  const _muzzle = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();

  // -------------------------------------------------------------------------
  // Enemies / officers
  // -------------------------------------------------------------------------
  function spawnEnemy(opts = {}) {
    const {
      x = 0, z = 0, kind = 'enemy', health = 45, aggro = true, preferred = 11,
      missionId = -1, removeAfter = 8, onDeath = null,
    } = opts;
    const human = kind === 'officer'
      ? createEnemy({ jacket: 0x1d2c45, jacketDark: 0x152033, pants: 0x18202e, shirt: 0x9fb7d6, cap: 0x1d2c45, bandana: null, badge: true, tie: 0x151d2c, glasses: true })
      : createEnemy();
    scene.add(human.root);
    const e = {
      kind, human, mission: missionId,
      pos: new THREE.Vector3(x, world.groundHeightAt(x, z), z),
      heading: Math.random() * 6.28, health, maxHealth: health, dead: false, deadTime: 0,
      cooldown: 0.7 + Math.random() * 1.2, aggro, speed: kind === 'officer' ? 3.5 : 2.6, preferred,
      onDeath, removeAfter, strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: 1 + Math.random() * 2,
      recoil: 0, leaveTimer: 0,
    };
    human.hitMesh.userData.entity = e;
    human.root.position.copy(e.pos);
    human.root.rotation.y = -e.heading;
    enemies.push(e);
    return e;
  }

  function removeEnemy(e) {
    const i = enemies.indexOf(e);
    if (i >= 0) enemies.splice(i, 1);
    scene.remove(e.human.root);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true; e.deadTime = 0; e.aggro = false; e.human.dead = true;
    audio.hit();
    if (e.kind === 'officer') addWanted(1);
    if (e.onDeath) e.onDeath(e);
  }

  function damageEnemy(e, dmg) {
    if (e.dead) return;
    e.health -= dmg; e.aggro = true;
    audio.hit();
    if (e.health <= 0) killEnemy(e);
  }

  function panicPeds(x, z, radius) {
    for (const p of peds) {
      if (p.dead) continue;
      const dx = p.pos.x - x, dz = p.pos.z - z;
      if (dx * dx + dz * dz < radius * radius) p.panic = Math.max(p.panic, 3.5 + Math.random() * 2.5);
    }
  }

  function updatePeds(dt) {
    updateHotdogCart(dt);
    updateRodPickups(dt);
    for (const p of peds.slice()) {
      if (p.kind === 'angler') {
        updateAngler(p, dt);
        continue;
      }
      if (p.kind === 'cook') {
        if (p.dead) {
          animateHumanoid(p.human, { speed: 0, dt, time });
          p.deadTime += dt;
          if (p.deadTime > 7) respawnCook(p);
          continue;
        }
        updateCook(p, dt);
        continue;
      }
      if (p.kind === 'driver') {
        if (p.dead) {
          animateHumanoid(p.human, { speed: 0, dt, time });
          p.deadTime += dt;
          if (p.deadTime > 12) {
            const idx = peds.indexOf(p); if (idx >= 0) peds.splice(idx, 1);
            scene.remove(p.human.root);
          }
          continue;
        }
        p.life = (p.life || 0) + dt;
        p.fleeTimer = Math.max(0, (p.fleeTimer || 0) - dt);
        let speed = 0, running = false;
        if (p.fleeTimer > 0) {
          let dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z;
          const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          p.pos.x += dx * 4.6 * dt;
          p.pos.z += dz * 4.6 * dt;
          p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 9));
          speed = 4.6; running = true;
        }
        world.constrainToWalkable(p.pos, 0.35);
        world.resolveColliders(p.pos, 0.35);
        p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z);
        p.human.root.position.copy(p.pos);
        p.human.root.rotation.y = -p.heading;
        animateHumanoid(p.human, { speed, running, aiming: false, grounded: true, dt, time });
        if (p.life > 26) {
          const idx = peds.indexOf(p); if (idx >= 0) peds.splice(idx, 1);
          scene.remove(p.human.root);
        }
        continue;
      }
      if (p.dead) {
        animateHumanoid(p.human, { speed: 0, dt, time });
        p.deadTime += dt;
        if (p.deadTime > 14) respawnPed(p);
        continue;
      }
      let speed = 0, running = false;
      if (p.panic > 0) {
        p.panic -= dt;
        let dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        p.pos.x += dx * 4.1 * dt; p.pos.z += dz * 4.1 * dt;
        p.heading = lerpAngle(p.heading, Math.atan2(dx, -dz), Math.min(1, dt * 10));
        speed = 4.1; running = true;
      } else if (p.wait > 0) {
        p.wait -= dt;
      } else {
        const wp = p.route[p.wpIndex];
        const dx = wp.x - p.pos.x, dz = wp.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.5) {
          p.wpIndex += p.dir;
          if (p.wpIndex >= p.route.length) { p.wpIndex = p.route.length - 2; p.dir = -1; p.wait = 1 + Math.random() * 2.5; }
          else if (p.wpIndex < 0) { p.wpIndex = 1; p.dir = 1; p.wait = 1 + Math.random() * 2.5; }
          else if (Math.random() < 0.25) p.wait = 0.6 + Math.random() * 1.5;
        } else {
          const nx = dx / d, nz = dz / d;
          p.heading = lerpAngle(p.heading, Math.atan2(nx, -nz), Math.min(1, dt * 7));
          p.pos.x += nx * p.speed * dt; p.pos.z += nz * p.speed * dt;
          speed = p.speed;
        }
      }
      world.constrainToWalkable(p.pos, 0.35);
      world.resolveColliders(p.pos, 0.35);
      p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z);
      p.human.root.position.copy(p.pos);
      p.human.root.rotation.y = -p.heading;
      animateHumanoid(p.human, { speed, running, aiming: false, grounded: true, dt, time });
    }
  }

  function respawnPed(p) {
    const route = p.route;
    const frac = Math.random() * 0.85;
    const f = frac * (route.length - 1);
    const seg = Math.min(Math.floor(f), route.length - 2);
    const k = f - seg;
    const a = route[seg], b = route[seg + 1];
    p.pos.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
    p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z);
    p.dead = false; p.deadTime = 0; p.health = 55; p.panic = 0; p.wait = 0.5;
    p.dir = 1; p.wpIndex = seg + 1;
    p.human.dead = false; p.human.deadTime = 0;
    p.human.rig.rotation.set(0, 0, 0); p.human.rig.position.set(0, 0, 0);
    p.human.root.position.copy(p.pos);
  }

  function damagePed(p, dmg) {
    if (p.dead) return;
    if (p.kind === 'angler' && p.hasRod && !S.hasRod) dropAnglerRod(p);
    p.health -= dmg; p.panic = Math.max(p.panic, 6);
    audio.hit();
    if (p.health <= 0) {
      p.dead = true; p.deadTime = 0; p.human.dead = true;
      if (p.kind === 'cook') onCookDown(p);
      addWanted(1);
      if (time - S.lastPedCrimeToast > 3) {
        S.lastPedCrimeToast = time;
        toast('LCPD', 'Civilian down — the LCPD is on alert.', 2800);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Wanted level / police
  // -------------------------------------------------------------------------
  function addWanted(n) {
    if (S.dead || S.overlayOpen) return;
    const before = S.wanted;
    S.wanted = clamp(S.wanted + n, 0, 5);
    S.wantedEvade = 0; S.wantedCooldown = 0; S.evading = false;
    if (S.wanted > before) S.copSpawnTimer = Math.min(S.copSpawnTimer, 0.5);
  }

  function clearCops() {
    for (const u of copUnits) if (u.vehicle) scene.remove(u.vehicle.root);
    copUnits.length = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].kind === 'officer') { scene.remove(enemies[i].human.root); enemies.splice(i, 1); }
    }
    S.wanted = 0; S.evading = false; S.wantedEvade = 0; S.wantedCooldown = 0;
    S.sirenActive = false;
    audio.updateSiren(false, 0);
  }

  function findCopSpawn() {
    const px = player.pos.x, pz = player.pos.z;
    const cands = [];
    for (const z of [22.2, 82.2, 132.2]) for (const dx of [-55, 55, -85, 85]) cands.push({ x: clamp(px + dx, 44, 238), z });
    for (const x of [72.3, 123.7, 177.8]) for (const dz of [-55, 55, -85, 85]) cands.push({ x, z: clamp(pz + dz, -26, 215) });
    for (const minDist of [34, 20, 0]) {
      let best = null, bestScore = Infinity;
      for (const c of cands) {
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < minDist) continue;
        if (world.isBlocked(c.x, c.z, 2.3)) continue;
        const score = Math.abs(d - 62) + Math.random() * 14;
        if (score < bestScore) { bestScore = score; best = c; }
      }
      if (best) return best;
    }
    return { x: 72.3, z: clamp(pz + 50, -26, 215) };
  }

  function spawnCop() {
    const spot = findCopSpawn();
    const v = createVehicle(scene, world, 'police', { x: spot.x, z: spot.z, heading: 0 });
    v.root.userData.entity = v;
    v._destroyed = false;
    v.maxHealth = 150; v.health = 150; v.isPolice = true; v.sirenOn = true; v.parked = false;
    const dx = player.pos.x - spot.x, dz = player.pos.z - spot.z;
    v.heading = Math.atan2(dx, -dz);
    v.root.rotation.y = -v.heading;
    const unit = { vehicle: v, shootTimer: 0.9 + Math.random() * 0.8, stuck: 0, reverse: 0, idleTimer: 0, officerSpawned: false, crashCd: 0 };
    copUnits.push(unit);
    return unit;
  }

  function removeCopUnit(unit) {
    const i = copUnits.indexOf(unit);
    if (i >= 0) copUnits.splice(i, 1);
    if (unit.vehicle) scene.remove(unit.vehicle.root);
  }

  function updateWanted(dt) {
    let nearest = Infinity;
    for (const c of copUnits) {
      if (!c.vehicle) continue;
      const d = Math.hypot(c.vehicle.pos.x - player.pos.x, c.vehicle.pos.z - player.pos.z);
      if (d < nearest) nearest = d;
    }
    for (const e of enemies) {
      if (e.dead || e.kind !== 'officer') continue;
      const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
      if (d < nearest) nearest = d;
    }
    S.sirenProx = nearest < 100 ? clamp(1 - nearest / 100, 0, 1) : 0;
    S.sirenActive = S.wanted > 0 && copUnits.length > 0;

    if (S.wanted <= 0) { S.evading = false; S.wantedEvade = 0; return; }
    if (nearest < 24) { S.wantedEvade = 0; S.evading = false; }
    else {
      S.wantedEvade += dt; S.evading = true;
      if (S.wantedEvade > 9) {
        S.wanted--; S.wantedEvade = 0;
        if (S.wanted === 0) { S.evading = false; toast('LCPD', 'You lost the heat. Stay out of trouble.', 3000); }
        else toast('LCPD', 'Heat cooling down…', 1800);
      }
    }
    S.copSpawnTimer -= dt;
    if (S.wanted > 0 && copUnits.length < Math.min(3, S.wanted) && S.copSpawnTimer <= 0) {
      spawnCop();
      S.copSpawnTimer = 1.7;
    }
  }

  function updateCops(dt) {
    for (const u of copUnits.slice()) {
      if (!copUnits.includes(u)) continue;
      const v = u.vehicle;
      if (!v) continue;
      const tgt = currentVehicle ? currentVehicle.pos : player.pos;
      const dx = tgt.x - v.pos.x, dz = tgt.z - v.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      updateSirenVisual(v, time);
      u.crashCd = Math.max(0, u.crashCd - dt);

      if (S.wanted <= 0 || S.dead) {
        v.sirenOn = false; u.idleTimer += dt;
        if (u.idleTimer > 4) { removeCopUnit(u); continue; }
        const away = Math.atan2(-dx, dz);
        const diff = wrapAngle(away - v.heading);
        stepVehicle(v, dt, { throttle: 0.3, steer: clamp(diff * 1.6, -1, 1), handbrake: false }, world);
        if (vehicleInSea(v)) { sinkCopUnit(u, v); continue; }
        continue;
      }

      const desired = Math.atan2(dx, -dz);
      const diff = wrapAngle(desired - v.heading);
      let steer = clamp(diff * 2.0, -1, 1);
      let throttle = dist > 11 ? 0.92 : (Math.abs(v.speed) > 5 ? -0.45 : 0.15);
      if (Math.abs(v.speed) < 1.2 && throttle > 0.3) u.stuck += dt; else u.stuck = Math.max(0, u.stuck - dt * 0.6);
      if (u.stuck > 1.3) { u.reverse = 1.0; u.stuck = 0; }
      if (u.reverse > 0) { u.reverse -= dt; throttle = -0.85; steer = -steer; }
      stepVehicle(v, dt, { throttle, steer, handbrake: false }, world);
      // A patrol car that drives off the waterfront goes under like the player's
      // car instead of continuing to chase along the seabed.
      if (vehicleInSea(v)) { sinkCopUnit(u, v); continue; }
      if (dist > 20) {
        const cap = Math.min(23, 19 + (dist - 20) * 0.06);
        if (v.speed > cap) { const k = cap / v.speed; v.vel.x *= k; v.vel.z *= k; v.speed = cap; }
      }
      if (v.impact > 0.35 && u.crashCd <= 0) {
        u.crashCd = 0.6;
        audio.crash(v.impact * 0.8);
        v.health -= v.impact * 14;
      }
      if (v.health <= 0) { destroyVehicle(v); continue; }

      u.shootTimer -= dt;
      if (dist < 24 && u.shootTimer <= 0) {
        u.shootTimer = 0.9 + Math.random() * 0.9;
        _tmpB.copy(v.pos); _tmpB.y += 1.25;
        _tmpC.copy(tgt); _tmpC.y += 1.0;
        const hitChance = clamp(0.5 - dist * 0.012, 0.14, 0.46);
        const hit = Math.random() < hitChance;
        _tmpD.copy(_tmpC);
        if (!hit) { _tmpD.x += (Math.random() - 0.5) * 2.4; _tmpD.y += (Math.random() - 0.3) * 1.2; _tmpD.z += (Math.random() - 0.5) * 2.4; }
        spawnTracer(_tmpB, _tmpD, 0xffd27a, 0.07);
        audio.noise(0.12, 0.17, 1500, 'bandpass', 0.8);
        if (hit) {
          if (currentVehicle) { damageVehicle(currentVehicle, 5 + Math.random() * 4); damagePlayer(1.2); }
          else damagePlayer(5 + Math.random() * 4);
        }
      }

      if (!u.officerSpawned && dist < 13 && !currentVehicle && !S.dead) {
        u.officerSpawned = true;
        const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
        let ox = v.pos.x + rx * 2.4, oz = v.pos.z + rz * 2.4;
        if (world.isBlocked(ox, oz, 0.5)) { ox = v.pos.x - rx * 2.4; oz = v.pos.z - rz * 2.4; }
        if (!world.isBlocked(ox, oz, 0.5)) {
          spawnEnemy({ x: ox, z: oz, kind: 'officer', health: 55, aggro: true, preferred: 13, removeAfter: 12 });
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Combat / damage
  // -------------------------------------------------------------------------
  function rayBox2D(o, d, b, h) {
    let tmin = 0, tmax = Infinity;
    if (Math.abs(d.x) < 1e-6) { if (o.x < b.minX || o.x > b.maxX) return null; }
    else {
      let t1 = (b.minX - o.x) / d.x, t2 = (b.maxX - o.x) / d.x;
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    }
    if (Math.abs(d.z) < 1e-6) { if (o.z < b.minZ || o.z > b.maxZ) return null; }
    else {
      let t1 = (b.minZ - o.z) / d.z, t2 = (b.maxZ - o.z) / d.z;
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    }
    if (tmax < tmin || tmax < 0) return null;
    const y = o.y + d.y * tmin;
    if (y > h || y < -1.5) return null;
    return tmin;
  }

  function showHitMarker() {
    el.hitMarker.classList.remove('show');
    void el.hitMarker.offsetWidth;
    el.hitMarker.classList.add('show');
  }

  function explodeAt(pos) {
    audio.crash(1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffa63a, transparent: true, opacity: 0.95, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), mat);
    mesh.position.set(pos.x, pos.y + 1.0, pos.z);
    scene.add(mesh);
    const light = new THREE.PointLight(0xff9a3c, 80, 28, 2);
    light.position.copy(mesh.position);
    scene.add(light);
    transients.push({ mesh, light, mat, life: 0.55, max: 0.55 });
    const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
    if (d < 25) S.shake = Math.max(S.shake, 0.6 * (1 - d / 25));
  }

  function updateTransients(dt) {
    for (let i = transients.length - 1; i >= 0; i--) {
      const t = transients[i];
      t.life -= dt;
      const k = Math.max(0, t.life / t.max);
      t.mesh.scale.setScalar(1 + (1 - k) * 3.0);
      t.mat.opacity = k * 0.95;
      t.light.intensity = 80 * k;
      if (t.life <= 0) { scene.remove(t.mesh, t.light); t.mesh.geometry.dispose(); t.mat.dispose(); transients.splice(i, 1); }
    }
  }

  const glassShardGeo = new THREE.CircleGeometry(0.052, 3);
  function spawnGlassBurst(pos, outX, outZ) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc9eef8, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, depthWrite: false, emissive: 0x3a5d66, emissiveIntensity: 0.25,
    });
    const pieces = [];
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(glassShardGeo, mat);
      mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.62,
        pos.y + (Math.random() - 0.5) * 0.34,
        pos.z + (Math.random() - 0.5) * 0.62,
      );
      const sx = 0.5 + Math.random() * 1.05;
      const sy = sx * (0.55 + Math.random() * 0.85);
      mesh.scale.set(sx, sy, 1);
      mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      group.add(mesh);
      const life = 0.8 + Math.random() * 0.55;
      pieces.push({
        mesh, sx, sy, life, max: life,
        vx: outX * (0.8 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.9,
        vy: 1.0 + Math.random() * 2.7,
        vz: outZ * (0.8 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.9,
        rx: (Math.random() - 0.5) * 14, ry: (Math.random() - 0.5) * 14, rz: (Math.random() - 0.5) * 14,
      });
    }
    scene.add(group);
    glassBursts.push({ group, pieces, mat, age: 0 });
  }

  function updateGlassBursts(dt) {
    for (let i = glassBursts.length - 1; i >= 0; i--) {
      const b = glassBursts[i];
      b.age += dt;
      b.mat.opacity = 0.82 * clamp(1 - (b.age - 0.85) / 0.55, 0, 1);
      let anyAlive = false;
      for (const p of b.pieces) {
        if (p.life <= 0) continue;
        anyAlive = true;
        p.life -= dt;
        p.vy -= 9.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const gy = world.groundHeightAt(p.mesh.position.x, p.mesh.position.z) + 0.02;
        if (p.mesh.position.y < gy) {
          p.mesh.position.y = gy;
          if (p.vy < -1.2) { p.vy = -p.vy * 0.22; p.vx *= 0.55; p.vz *= 0.55; }
          else { p.vy = 0; p.vx *= Math.max(0, 1 - dt * 6); p.vz *= Math.max(0, 1 - dt * 6); }
        }
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mesh.rotation.z += p.rz * dt;
        const fade = clamp(p.life / Math.min(0.35, p.max), 0, 1);
        p.mesh.scale.set(p.sx * fade, p.sy * fade, 1);
        if (p.life <= 0) p.mesh.visible = false;
      }
      if (!anyAlive || b.age > 1.45) {
        scene.remove(b.group);
        b.mat.dispose();
        glassBursts.splice(i, 1);
      }
    }
  }

  function smashVehicleWindow(tr) {
    const v = tr.v;
    const pane = tr.windowPart && tr.windowPart.pane;
    let pos;
    if (pane) {
      v.root.updateMatrixWorld(true);
      pos = pane.getWorldPosition(new THREE.Vector3());
      pane.visible = false;
      tr.windowPart.broken = true;
    } else {
      pos = new THREE.Vector3(v.pos.x, v.pos.y + 1.05, v.pos.z);
    }
    spawnGlassBurst(pos, tr.outward.x, tr.outward.z);
    v.unlocked = true;
    audio.glassBreak();
    audio.hit();
    S.shake = Math.max(S.shake, 0.16);
    toast(v.name || v.spec.name, 'Vitre brisée — portière déverrouillée', 1700);
  }

  function destroyVehicle(v) {
    if (!v || v._destroyed) return;
    v._destroyed = true; v.health = 0;
    explodeAt(v.pos);
    if (v === currentVehicle) {
      currentVehicle = null;
      player.inVehicle = false;
      wasted();
      return;
    }
    const ci = copUnits.findIndex((c) => c.vehicle === v);
    if (ci >= 0) {
      copUnits.splice(ci, 1);
      scene.remove(v.root);
      addWanted(1);
      toast('LCPD', 'Unit disabled — more units inbound.', 2600);
      return;
    }
    const ti = traffic.indexOf(v); if (ti >= 0) traffic.splice(ti, 1);
    const pi = parked.indexOf(v); if (pi >= 0) parked.splice(pi, 1);
    const si = sinkingVehicles.indexOf(v); if (si >= 0) sinkingVehicles.splice(si, 1);
    scene.remove(v.root);
  }

  function damageVehicle(v, dmg) {
    if (!v || v._destroyed) return;
    v.health -= dmg;
    if (v.health <= 0) destroyVehicle(v);
  }

  function damageVehicleByBullet(v, dmg) {
    if (!v || v._destroyed || v === currentVehicle) return;
    v.health -= dmg;
    if (v.ai) v.stunned = Math.max(v.stunned, 1.8);
    if (v.isPolice && S.wanted === 0) addWanted(1);
    audio.noise(0.05, 0.12, 2400, 'bandpass', 0.8);
    if (v.health <= 0) destroyVehicle(v);
  }

  function damagePlayer(amount) {
    if (S.dead || S.overlayOpen) return;
    let dmg = amount;
    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, dmg * 0.6);
      player.armor -= absorbed; dmg -= absorbed;
    }
    player.health -= dmg;
    S.flash = Math.min(1, S.flash + 0.28 + dmg / 40);
    audio.hit();
    S.shake = Math.max(S.shake, 0.1);
    if (player.health <= 0) { player.health = 0; wasted(); }
  }

  function wasted() {
    if (S.dead) return;
    if (S.phoneOpen) closePhone();
    if (vehicleTransition) {
      if (vehicleTransition.occupied) releaseTransitionDriver(vehicleTransition);
      setVehicleDoor(vehicleTransition.v, vehicleTransition.side, false);
      vehicleTransition = null;
    }
    S.dead = true; S.deaths++; trackLibertyActivity('deaths'); S.deathTimer = 2.9;
    S.swimming = false;
    stopFishing(true);
    S.punchTimer = 0; S.punchCooldown = 0; S.punchHitDone = false; S.punchTarget = null;
    S.oxygen = OXYGEN_MAX; S.drowning = false; S.drownToast = false; S.drownHitTimer = 0;
    resetHotdogSystem();
    player.inVehicle = false;
    audio.death(); audio.updateEngine(false, 0, 0); audio.updateSiren(false, 0);
    if (currentVehicle) {
      const v = currentVehicle;
      v.isPlayer = false; v._destroyed = true; v.health = 0;
      // Detach the driver mesh before the wreck is removed from the scene.
      if (player.human.root.parent !== scene) scene.add(player.human.root);
      scene.remove(v.root);
      currentVehicle = null;
    }
    player.human.root.visible = false;
    playerPhone.visible = false; playerPhonePose = 0;
    clearInputs();
    if (mission.active) {
      cleanupMission(missions[S.missionIndex]);
      mission.active = false;
      S.pendingNext = true; S.nextMissionIndex = S.missionIndex; S.missionCooldown = 3.4;
    }
    el.wastedOverlay.classList.remove('hidden');
    document.body.classList.remove('playing');
  }

  function respawn() {
    el.wastedOverlay.classList.add('hidden');
    document.body.classList.add('playing');
    S.dead = false; S.deathTimer = 0; S.flash = 0;
    player.health = 100; player.armor = 0; player.ammo = MAG_SIZE; player.reserve = Math.max(player.reserve, 48);
    player.pos.set(SPAWN.x, world.groundHeightAt(SPAWN.x, SPAWN.z), SPAWN.z);
    S.swimming = false;
    stopFishing(true);
    S.punchTimer = 0; S.punchCooldown = 0; S.punchHitDone = false; S.punchTarget = null;
    S.oxygen = OXYGEN_MAX; S.drowning = false; S.drownToast = false; S.drownHitTimer = 0;
    if (S.hasRod) setPlayerRodMount(false);
    resetHotdogSystem();
    player.heading = SPAWN.heading; player.vy = 0; player.grounded = true; player.inVehicle = false;
    releasePlayerFromVehicle();
    player.human.dead = false; player.human.root.visible = true;
    player.human.root.position.copy(player.pos);
    player.human.root.rotation.set(0, -player.heading, 0);
    cameraYaw = player.heading; cameraPitch = 0.07;
    S.wanted = 0; S.evading = false; S.wantedEvade = 0; S.wantedCooldown = 0;
    clearCops();
    S.reloading = false;
  }

  function startReload() {
    if (currentVehicle || S.dead || S.reloading || S.overlayOpen) return;
    if (player.ammo >= MAG_SIZE || player.reserve <= 0) return;
    S.reloading = true; S.reloadTimer = 1.15;
    audio.reload();
  }

  function finishReload() {
    const need = MAG_SIZE - player.ammo;
    const take = Math.min(need, player.reserve);
    player.ammo += take; player.reserve -= take;
    S.reloading = false;
  }

  function fireWeapon() {
    if (S.dead || currentVehicle || S.reloading || S.shootTimer > 0 || S.overlayOpen || S.fishing.active) return;
    if (player.ammo <= 0) { audio.dryFire(); S.shootTimer = 0.3; startReload(); return; }
    player.ammo--; S.shots++; trackLibertyActivity('shots'); S.shootTimer = 0.165; S.recoil = 1; S.lastShotAt = time;
    S.shake = Math.max(S.shake, 0.05);
    audio.gunshot();
    panicPeds(player.pos.x, player.pos.z, 20);
    scene.updateMatrixWorld(true);
    camera.getWorldPosition(_camOrigin);
    camera.getWorldDirection(_camDir);
    _ray.set(_camOrigin, _camDir); _ray.near = 0.2; _ray.far = 120;
    const targets = [];
    for (const e of enemies) if (!e.dead) targets.push(e.human.hitMesh);
    for (const p of peds) if (!p.dead) targets.push(p.human.hitMesh);
    for (const v of allVehicles()) if (v !== currentVehicle) targets.push(v.root);
    const cand = targets.filter((o) => {
      o.getWorldPosition(_tmpA);
      const dist = _tmpA.distanceTo(_camOrigin);
      if (dist > 95) return false;
      if (dist < 16) return true;
      const dot = ((_tmpA.x - _camOrigin.x) * _camDir.x + (_tmpA.y - _camOrigin.y) * _camDir.y + (_tmpA.z - _camOrigin.z) * _camDir.z) / dist;
      return dot > 0.9;
    });
    let blockDist = Infinity;
    for (const b of world.colliders) {
      if (b.label !== 'building') continue;
      const t = rayBox2D(_camOrigin, _camDir, b, 16);
      if (t !== null && t > 0.2 && t < blockDist) blockDist = t;
    }
    const hits = _ray.intersectObjects(cand, true);
    let hit = null;
    for (const h of hits) { if (h.distance < blockDist) { hit = h; break; } }
    const muzzle = getMuzzleWorld(player.human, _muzzle);
    if (hit) _tmpE.copy(hit.point);
    else if (blockDist < Infinity) _tmpE.copy(_camOrigin).addScaledVector(_camDir, blockDist);
    else _tmpE.copy(_camOrigin).addScaledVector(_camDir, 55);
    spawnTracer(muzzle, _tmpE, 0xffe4a8, 0.075);
    if (hit) {
      let obj = hit.object, ent = null;
      while (obj) {
        if (obj.userData && obj.userData.entity) { ent = obj.userData.entity; break; }
        obj = obj.parent;
      }
      if (ent) {
        if (ent.kind === 'ped' || ent.kind === 'cook') { damagePed(ent, 45 + Math.random() * 20); showHitMarker(); }
        else if (ent.human) { damageEnemy(ent, 42 + Math.random() * 22); showHitMarker(); }
        else { damageVehicleByBullet(ent, 11 + Math.random() * 7); showHitMarker(); }
      }
    }
  }

  function enemyFire(e, dist) {
    e.recoil = 1;
    const muzzle = getMuzzleWorld(e.human, _tmpB);
    const tgt = currentVehicle ? _tmpC.copy(currentVehicle.pos).setY(currentVehicle.pos.y + 0.8) : _tmpC.copy(player.pos).setY(player.pos.y + 1.25);
    let hitChance = clamp(0.62 - dist * 0.009, 0.18, 0.58);
    if (!currentVehicle) {
      if (player.sprinting) hitChance *= 0.72;
      if (!player.grounded) hitChance *= 0.7;
    }
    const hit = Math.random() < hitChance;
    _tmpD.copy(tgt);
    if (!hit) {
      _tmpD.x += (Math.random() - 0.5) * 2.6;
      _tmpD.y += (Math.random() - 0.3) * 1.5;
      _tmpD.z += (Math.random() - 0.5) * 2.6;
    }
    spawnTracer(muzzle, _tmpD, 0xffc070, 0.07);
    audio.noise(0.13, clamp(0.24 - dist * 0.004, 0.06, 0.22), 1500, 'bandpass', 0.8);
    if (hit) {
      if (currentVehicle) { damageVehicle(currentVehicle, 5 + Math.random() * 4); damagePlayer(1.4 + Math.random()); }
      else damagePlayer(6 + Math.random() * 4);
    }
  }

  function updateEnemies(dt) {
    for (const e of enemies.slice()) {
      if (!enemies.includes(e)) continue;
      if (e.dead) {
        animateHumanoid(e.human, { speed: 0, dt, time });
        e.deadTime += dt;
        if (e.removeAfter && e.deadTime > e.removeAfter) removeEnemy(e);
        continue;
      }
      if (e.kind === 'officer' && (S.wanted <= 0 || S.overlayOpen)) {
        e.aggro = false; e.leaveTimer += dt;
        if (e.leaveTimer > 6) { removeEnemy(e); continue; }
      }
      const tgt = currentVehicle ? currentVehicle.pos : player.pos;
      const dx = tgt.x - e.pos.x, dz = tgt.z - e.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (S.dead) e.aggro = false;
      if (!e.aggro && e.kind === 'enemy' && !S.dead && dist < 24) e.aggro = true;
      let moveSpeed = 0;
      if (e.aggro) {
        const face = Math.atan2(dx, -dz);
        e.heading = lerpAngle(e.heading, face, Math.min(1, dt * 8));
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) { e.strafeTimer = 1.4 + Math.random() * 1.8; e.strafeDir = Math.random() < 0.5 ? -1 : 1; }
        const nx = dx / dist, nz = dz / dist;
        let radial = 0;
        if (dist > e.preferred + 2) radial = 1; else if (dist < e.preferred - 4) radial = -0.7;
        const strafe = dist < 30 && dist > 5 ? e.strafeDir * 0.55 : 0;
        let mvx = nx * radial + (-nz) * strafe;
        let mvz = nz * radial + nx * strafe;
        const ml = Math.hypot(mvx, mvz);
        if (ml > 0.01) {
          mvx /= ml; mvz /= ml;
          moveSpeed = (radial !== 0 || strafe !== 0) ? e.speed : 0;
          e.pos.x += mvx * moveSpeed * dt; e.pos.z += mvz * moveSpeed * dt;
          world.constrainToWalkable(e.pos, 0.4);
          world.resolveColliders(e.pos, 0.4);
          e.pos.y = world.groundHeightAt(e.pos.x, e.pos.z);
        }
        e.cooldown -= dt;
        if (e.cooldown <= 0 && dist < 36) {
          e.cooldown = 0.95 + Math.random() * 0.75;
          enemyFire(e, dist);
        }
      }
      e.human.root.position.copy(e.pos);
      e.human.root.rotation.y = -e.heading;
      animateHumanoid(e.human, { speed: moveSpeed, running: false, aiming: e.aggro, grounded: true, dt, time, recoil: e.recoil });
      e.recoil = Math.max(0, e.recoil - dt * 10);
    }
  }

  // -------------------------------------------------------------------------
  // Missions
  // -------------------------------------------------------------------------
  function lotTarget() {
    let best = null, bestD = Infinity;
    for (const e of enemies) {
      if (e.dead || e.mission !== 2) continue;
      const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best ? { x: best.pos.x, z: best.pos.z } : { x: LOT.x, z: LOT.z };
  }

  const missions = [
    {
      title: 'Fresh Off the Boat', reward: 100,
      outro: 'There you are. Keep your head up in this city — and take this for the ferry fare.',
      start() {
        toast('LITTLE VINNY', 'Fresh off the boat, huh? Come find me by the bench on the boardwalk.', 5200);
      },
      target() { return { x: -36, z: -50.3 }; },
      objective() { return 'Meet Little Vinny at the bench by the water'; },
      update() {
        const d = Math.hypot(player.pos.x + 36, player.pos.z + 50.3);
        if (d < 2.4) completeMission();
      },
    },
    {
      title: 'Cab Fare', reward: 250,
      outro: "Perfect. The garage pays top dollar for this cab. Stick around — I've got another job.",
      start() {
        if (!taxi || taxi.health <= 0 || taxi._destroyed) spawnTaxi();
        toast('LITTLE VINNY', 'I need a cab delivered to the auto garage in Easton. Take the yellow Liberty Cab parked on the boardwalk.', 5600);
      },
      target() {
        if (mission.state.phase === 0 || currentVehicle !== taxi) {
          return { x: taxi.pos.x, z: taxi.pos.z, type: 'vehicle' };
        }
        return { x: GARAGE.x, z: GARAGE.z };
      },
      objective() {
        if (mission.state.phase === 0) return 'Steal the yellow Liberty Cab on the boardwalk';
        if (currentVehicle !== taxi) return 'Get back into the Liberty Cab';
        return 'Drive the cab to the auto garage in Easton';
      },
      update() {
        if (taxi.health <= 0 || taxi._destroyed) { failMission('The cab was wrecked.'); return; }
        if (mission.state.phase === 0) {
          if (currentVehicle === taxi) {
            mission.state.phase = 1;
            audio.blip();
            toast('LITTLE VINNY', "That's the one. Garage is on the north side of Easton — follow the marker.", 4400);
          }
          return;
        }
        if (currentVehicle === taxi) {
          const d = Math.hypot(taxi.pos.x - GARAGE.x, taxi.pos.z - GARAGE.z);
          if (d < 6.5) completeMission();
        }
      },
      cleanup() {},
    },
    {
      title: 'Dock Trouble', reward: 500,
      outro: "Lot's clear. The Bohan boys won't be leaning on us again.",
      start() {
        mission.state.enemies = [];
        const spots = [[38.6, -11.6], [39.6, -14.2], [43.6, -16.8], [43.4, -12.6], [40.4, -18.6]];
        for (const [x, z] of spots) {
          const e = spawnEnemy({ x, z, kind: 'enemy', health: 45, aggro: false, preferred: 10 + Math.random() * 4, missionId: 2, removeAfter: 7 });
          mission.state.enemies.push(e);
        }
        toast('LITTLE VINNY', 'The Bohan boys are leaning on our lot by the docks. Clear them out — and watch yourself.', 5200);
      },
      target() { return lotTarget(); },
      objective() {
        const alive = mission.state.enemies ? mission.state.enemies.filter((e) => !e.dead).length : 0;
        return alive > 0 ? `Take out the Bohan crew at the loading lot (${alive} left)` : 'Loading lot secured';
      },
      update() {
        if (!mission.state.enemies) return;
        const alive = mission.state.enemies.filter((e) => !e.dead).length;
        if (alive === 0) completeMission();
      },
      cleanup() {},
    },
    {
      title: 'The Big Score', reward: 1000,
      outro: "That's the last of it. The waterfront is yours, my friend. Enjoy the evening.",
      start() {
        mission.state.phase = 0;
        toast('LITTLE VINNY', 'The cash is stashed at the loading lot. Grab it, lose the heat, and meet me back on the boardwalk. Take the Banshee if you need wheels.', 5800);
      },
      target() {
        if (mission.state.phase === 0) return { x: LOT.x, z: LOT.z };
        return { x: BOARDWALK_MEET.x, z: BOARDWALK_MEET.z };
      },
      objective() {
        if (mission.state.phase === 0) return 'Collect the cash at the loading lot';
        if (S.wanted > 0) return 'Lose the LCPD before heading to the boardwalk';
        return 'Meet Little Vinny on the boardwalk';
      },
      update() {
        if (mission.state.phase === 0) {
          const d = Math.hypot(player.pos.x - LOT.x, player.pos.z - LOT.z);
          if (d < 3.6) {
            mission.state.phase = 1;
            addWanted(3);
            S.copSpawnTimer = 0;
            spawnCop();
            audio.blip();
            toast('LCPD DISPATCH', 'All units — armed robbery in progress at the docks!', 4200);
          }
          return;
        }
        if (S.wanted <= 0) {
          const d = Math.hypot(player.pos.x - BOARDWALK_MEET.x, player.pos.z - BOARDWALK_MEET.z);
          if (d < 3.2) completeMission();
        }
      },
      cleanup() { clearCops(); },
    },
  ];

  function startMission(i) {
    const m = missions[i];
    S.missionIndex = i;
    mission.active = true; mission.state = {}; mission.t = 0;
    audio.blip();
    showBanner('NEW JOB', m.title, `MISSION ${i + 1} OF ${missions.length}`, 1900);
    m.start();
  }

  function cleanupMission(m) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].mission === S.missionIndex) { scene.remove(enemies[i].human.root); enemies.splice(i, 1); }
    }
    if (m && m.cleanup) m.cleanup();
  }

  function completeMission() {
    if (!mission.active) return;
    const m = missions[S.missionIndex];
    cleanupMission(m);
    mission.active = false;
    S.money += m.reward; S.missionsDone++;
    trackLibertyActivity('missionsDone');
    player.reserve = Math.min(MAX_RESERVE, player.reserve + 24);
    audio.missionComplete();
    showBanner('MISSION PASSED', m.title, `+$${m.reward}`, 2900);
    toast('LITTLE VINNY', m.outro, 4600);
    S.pendingNext = true; S.nextMissionIndex = S.missionIndex + 1; S.missionCooldown = 4.4;
  }

  function failMission(reason) {
    if (!mission.active) return;
    const m = missions[S.missionIndex];
    cleanupMission(m);
    mission.active = false;
    audio.missionFailed();
    showBanner('MISSION FAILED', m.title, reason || 'Try again', 2800);
    S.pendingNext = true; S.nextMissionIndex = S.missionIndex; S.missionCooldown = 3.4;
  }

  function finishStory() {
    S.storyComplete = true; S.overlayOpen = true;
    clearCops();
    for (let i = enemies.length - 1; i >= 0; i--) { scene.remove(enemies[i].human.root); enemies.splice(i, 1); }
    el.completeMoney.textContent = '$' + S.money.toLocaleString('en-US');
    el.completeShots.textContent = String(S.shots);
    el.completeDeaths.textContent = String(S.deaths);
    el.completeOverlay.classList.remove('hidden');
    document.body.classList.remove('playing');
    clearInputs();
    audio.updateEngine(false, 0, 0); audio.updateSiren(false, 0);
  }

  function updateMissions(dt) {
    if (mission.active) {
      const m = missions[S.missionIndex];
      mission.t += dt;
      m.update(dt);
    } else if (S.pendingNext) {
      S.missionCooldown -= dt;
      if (S.missionCooldown <= 0) {
        S.pendingNext = false;
        if (S.nextMissionIndex >= missions.length) finishStory();
        else { S.missionIndex = S.nextMissionIndex; startMission(S.missionIndex); }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Banners / toasts
  // -------------------------------------------------------------------------
  let bannerTimer = null, bannerHideTimer = null;
  function showBanner(kicker, title, sub, duration = 2600) {
    el.bannerKicker.textContent = kicker;
    el.bannerTitle.textContent = title;
    el.bannerSub.textContent = sub || '';
    el.bannerSub.style.display = sub ? '' : 'none';
    el.missionBanner.classList.remove('hidden');
    void el.missionBanner.offsetWidth;
    el.missionBanner.classList.add('show');
    clearTimeout(bannerTimer); clearTimeout(bannerHideTimer);
    bannerTimer = setTimeout(() => {
      el.missionBanner.classList.remove('show');
      bannerHideTimer = setTimeout(() => el.missionBanner.classList.add('hidden'), 380);
    }, duration);
  }

  function toast(speaker, text, duration = 3600) {
    if (!el.toastContainer) return;
    const div = document.createElement('div');
    div.className = 'toast';
    const sp = document.createElement('div'); sp.className = 'toast-speaker'; sp.textContent = speaker;
    const tx = document.createElement('div'); tx.className = 'toast-text'; tx.textContent = text;
    div.append(sp, tx);
    el.toastContainer.appendChild(div);
    while (el.toastContainer.children.length > 3) el.toastContainer.removeChild(el.toastContainer.firstChild);
    requestAnimationFrame(() => div.classList.add('show'));
    setTimeout(() => { div.classList.remove('show'); setTimeout(() => div.remove(), 420); }, duration);
  }

  // -------------------------------------------------------------------------
  // Player on foot
  // -------------------------------------------------------------------------
  // Oriented-box collision against every parked / moving vehicle. Returns true
  // when the player was pushed out, so walking into a car never ghosts through.
  function resolveVehicleCollisions(pos, radius) {
    let hit = false;
    for (const v of allVehicles()) {
      if (!v || v === currentVehicle || v._destroyed) continue;
      const h = v.heading, c = Math.cos(h), s = Math.sin(h);
      const dx = pos.x - v.pos.x, dz = pos.z - v.pos.z;
      const lx = dx * c + dz * s;       // local right (+X)
      const lz = dx * s - dz * c;       // local forward (+Z is rear, front is -Z)
      const hw = v.spec.width * 0.5 + radius * 0.85;
      const hl = v.spec.length * 0.5 + radius * 0.85;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
      const pushX = hw - Math.abs(lx);
      const pushZ = hl - Math.abs(lz);
      let ox = 0, oz = 0;
      if (pushX < pushZ) ox = (Math.sign(lx) || 1) * pushX;
      else oz = (Math.sign(lz) || 1) * pushZ;
      pos.x += ox * c + oz * s;
      pos.z += ox * s - oz * c;
      hit = true;
    }
    return hit;
  }

  function seatPlayerInVehicle(v) {
    const h = player.human;
    if (h.root.parent !== v.tilt) v.tilt.add(h.root);
    const d = v.driver || { x: -v.spec.width * 0.19, y: -0.50, z: -0.14 };
    h.root.position.set(d.x, d.y, d.z);
    h.root.rotation.set(0, 0, 0);
    h.root.visible = true;
    if (h.gun) h.gun.visible = false;
    if (h.parts.elbowL) h.parts.elbowL.rotation.set(0, 0, 0);
    if (h.parts.elbowR) h.parts.elbowR.rotation.set(0, 0, 0);
    h.dead = false;
  }

  function releasePlayerFromVehicle() {
    const h = player.human;
    if (h.root.parent !== scene) scene.add(h.root);
    if (h.gun) h.gun.visible = true;
    h.rig.position.set(0, 0, 0);
    h.rig.rotation.set(0, 0, 0);
    h.parts.torsoGroup.rotation.set(0, 0, 0);
    h.parts.headGroup.rotation.set(0, 0, 0);
    h.parts.armL.rotation.set(0, 0, 0);
    h.parts.armR.rotation.set(0, 0, 0);
    if (h.parts.elbowL) h.parts.elbowL.rotation.set(0, 0, 0);
    if (h.parts.elbowR) h.parts.elbowR.rotation.set(0, 0, 0);
    h.parts.legL.rotation.set(0, 0, 0);
    h.parts.legR.rotation.set(0, 0, 0);
    h.root.rotation.set(0, 0, 0);
  }

  function updatePlayer(dt) {
    if (vehicleTransition) {
      const tr = vehicleTransition;
      if (tr.type === 'enter' && !tr.swapped && tr.from && tr.to) {
        const approach = tr.approach ?? 0.28;
        if (tr.t < approach) {
          const u = clamp(tr.t / approach, 0, 1);
          const e = u * u * (3 - 2 * u);
          const px = lerp(tr.from.x, tr.to.x, e), pz = lerp(tr.from.z, tr.to.z, e);
          player.pos.set(px, world.groundHeightAt(px, pz), pz);
          player.heading = lerpAngle(tr.fromHeading, tr.toHeading, Math.min(1, u * 1.4));
          player.human.root.position.copy(player.pos);
          player.human.root.rotation.y = -player.heading;
          animateHumanoid(player.human, {
            speed: 4.2, running: false, aiming: false, grounded: true, vy: 0, dt, time, recoil: S.recoil,
          });
        } else if (tr.occupied) {
          const u = clamp((tr.t - approach) / (tr.swapT - approach), 0, 1);
          const pull = Math.sin(clamp((u - 0.22) / 0.55, 0, 1) * Math.PI);
          const px = tr.to.x + tr.outward.x * 0.14 * pull;
          const pz = tr.to.z + tr.outward.z * 0.14 * pull;
          player.pos.set(px, world.groundHeightAt(px, pz), pz);
          player.heading = tr.toHeading;
          player.human.root.position.copy(player.pos);
          player.human.root.rotation.y = -player.heading;
          if (player.human.gun) player.human.gun.visible = false;
          animateHumanoid(player.human, {
            speed: 0, running: false, aiming: false, grounded: true, vy: 0, dt, time, recoil: 0,
          });
          applyPlayerVehicleTheftPose(dt, tr, u);
        } else if (tr.smash) {
          const px = tr.to.x, pz = tr.to.z;
          player.pos.set(px, world.groundHeightAt(px, pz), pz);
          player.heading = tr.toHeading;
          player.human.root.position.copy(player.pos);
          player.human.root.rotation.y = -player.heading;
          if (player.human.gun) player.human.gun.visible = false;
          animateHumanoid(player.human, {
            speed: 0, running: false, aiming: false, grounded: true, vy: 0, dt, time, recoil: 0,
          });
          applyPlayerSmashWindowPose(dt, tr, tr.t);
        }
      } else if (tr.type === 'exit' && tr.swapped) {
        const u = clamp((tr.t - 0.28) / 0.44, 0, 1);
        const e = u * u * (3 - 2 * u);
        const px = lerp(tr.door.x, tr.pos.x, e), pz = lerp(tr.door.z, tr.pos.z, e);
        player.pos.set(px, world.groundHeightAt(px, pz), pz);
        player.heading = tr.faceHeading;
        player.human.root.position.copy(player.pos);
        player.human.root.rotation.y = -player.heading;
        animateHumanoid(player.human, {
          speed: u < 0.98 ? 2.4 : 0, running: false, aiming: false, grounded: true, vy: 0, dt, time, recoil: S.recoil,
        });
      }
      S.throttleSmoothed += (0 - S.throttleSmoothed) * Math.min(1, dt * 6);
      return;
    }
    // Fishing locks the player in place while casting / waiting / reeling.
    // Moving or jumping cancels the line; punching is handled separately.
    if (S.fishing.active) {
      const wantsMove = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD') ||
        keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight') ||
        Math.abs(joy.x) + Math.abs(joy.y) > 0.25;
      if (wantsMove || jumpQueued) {
        jumpQueued = false;
        stopFishing(true);
      }
    }
    if (S.fishing.active) {
      if (S.snatchSprint > 0) S.snatchSprint = Math.max(0, S.snatchSprint - dt);
      updateFishing(dt);
      updateHotdogOnFoot(dt);
      player.sprinting = false;
      player.heading = wrapAngle(player.heading);
      player.human.root.position.copy(player.pos);
      player.human.root.rotation.y = -player.heading;
      animateHumanoid(player.human, {
        speed: 0, running: false, aiming: false, grounded: true, vy: 0, dt, time, recoil: 0,
      });
      if (S.fishing.active) applyPlayerFishingPose(dt);
      S.shootTimer = Math.max(0, S.shootTimer - dt);
      S.recoil *= Math.max(0, 1 - dt * 12);
      S.flash = Math.max(0, S.flash - dt * 1.8);
      S.throttleSmoothed += (0 - S.throttleSmoothed) * Math.min(1, dt * 6);
      return;
    }

    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    mx += joy.x; mz += joy.y;
    const mlen = Math.hypot(mx, mz);
    if (mlen > 1) { mx /= mlen; mz /= mlen; }
    if (S.snatchSprint > 0) S.snatchSprint = Math.max(0, S.snatchSprint - dt);
    const touchMoving = pad.up || pad.down || pad.left || pad.right;
    padMoveTime = touchMoving ? Math.min(2, padMoveTime + dt) : 0;
    const autoSprint = touchMoving && padMoveTime > 0.55;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || S.snatchSprint > 0 || autoSprint;
    player.sprinting = sprint && (Math.abs(mx) + Math.abs(mz) > 0.1);

    const fwdX = Math.sin(cameraYaw), fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw), rightZ = Math.sin(cameraYaw);
    let moveX = fwdX * mz + rightX * mx;
    let moveZ = fwdZ * mz + rightZ * mx;
    let mag = Math.hypot(moveX, moveZ);
    let snatchWindup = false;
    if (S.snatchMove > 0) {
      const before = S.snatchMove;
      S.snatchMove = Math.max(0, S.snatchMove - dt);
      if (before > 0.55) {
        // Brief wind-up: face the counter and grab the hot dog.
        snatchWindup = true;
        player.heading = Math.atan2(-S.snatchDir.x, S.snatchDir.z);
        moveX = 0; moveZ = 0; mag = 0;
        player.sprinting = false;
      } else {
        // Bolt away from the stand.
        moveX = S.snatchDir.x; moveZ = S.snatchDir.z; mag = 1;
        player.sprinting = true;
      }
    }
    const moving = mag > 0.08;

    // --- Nage : surface, plongée et exploration sous-marine ---
    const waterInfo = world.waterInfoAt(player.pos.x, player.pos.z);
    const onBridgeDeck = !!world.onBridge(player.pos.x, player.pos.z) && player.pos.y > WLEVEL + 0.25;
    if (!S.swimming && waterInfo.inWater && waterInfo.depth > 1.12 && !currentVehicle &&
        !onBridgeDeck && player.pos.y <= WLEVEL + 1.0) {
      S.swimming = true;
      S.swimPhase = 0;
      player.grounded = false;
      player.vy = 0;
      if (!S.swimHintShown) {
        S.swimHintShown = true;
        toast('Swim', IS_TOUCH_DEVICE
          ? 'Boutons directionnels : nager · JUMP : remonter · FIRE : plonger · Glissez pour regarder'
          : 'WASD swim · Space rise · C dive · Mouse look', 5200);
      }
    }
    if (S.swimming) {
      S.eating = false;
      S.snatchMove = 0;
      // Retour en marche dès qu'on atteint le bord / le petit fond.
      if (!waterInfo.inWater || waterInfo.depth <= 1.12) {
        S.swimming = false;
        player.pos.y = world.groundHeightAt(player.pos.x, player.pos.z);
        player.vy = 0;
        player.grounded = true;
      } else {
        const ascend = keys.has('Space') || touchJump;
        const descend = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('KeyX') || touchDive;
        const swimSpeed = player.sprinting ? 5.2 : 3.6;
        if (moving) {
          const dirX = moveX / (mag || 1), dirZ = moveZ / (mag || 1);
          player.heading = lerpAngle(player.heading, Math.atan2(dirX, -dirZ), Math.min(1, dt * 8));
          const stepDist = swimSpeed * Math.min(1, mag) * dt;
          const steps = Math.max(1, Math.ceil(stepDist / 0.18));
          const sx = dirX * stepDist / steps, sz = dirZ * stepDist / steps;
          for (let i = 0; i < steps; i++) {
            player.pos.x += sx; player.pos.z += sz;
            // Underwater rocks are solid: swim around them, or over the top.
            ocean.resolveRockCollision(player.pos, 0.5);
            world.clampToWater(player.pos, 0.5);
          }
        } else {
          ocean.resolveRockCollision(player.pos, 0.5);
        }
        let dy = 0;
        if (ascend) dy += 2.8;
        if (descend) dy -= 2.8;
        if (moving && !ascend && !descend) {
          // Plonger en regardant vers le bas / remonter en regardant vers le haut.
          dy += -Math.sin(cameraPitch) * 2.6 * Math.min(1, mag);
        }
        player.pos.y += dy * dt;
        world.clampToWater(player.pos, 0.5);

        const wi = world.waterInfoAt(player.pos.x, player.pos.z);
        if (wi.inWater) {
          const maxY = WLEVEL - 0.18; // nager en surface (corps à fleur d'eau)
          if (player.pos.y > maxY) player.pos.y = maxY;
          const minY = wi.floorY + 0.62;
          if (player.pos.y < minY) player.pos.y = minY;
          ocean.resolveRockCollision(player.pos, 0.5);
          world.clampToWater(player.pos, 0.5);
        }

        S.swimPhase += dt * (moving ? (player.sprinting ? 9.5 : 7.2) : 3.0);
        player.heading = wrapAngle(player.heading);
        player.human.root.position.copy(player.pos);
        player.human.root.rotation.y = -player.heading;
        animateSwimming(player.human, {
          phase: S.swimPhase,
          speed: moving ? 1 : 0,
          ascend, descend,
          turning: mx * 0.8,
          pitch: cameraPitch,
          dt,
        });
        player.grounded = false;
        player.vy = 0;
        S.shootTimer = Math.max(0, S.shootTimer - dt);
        S.recoil *= Math.max(0, 1 - dt * 12);
        return;
      }
    }

    const speed = player.sprinting ? 7.0 : 4.2;
    if (moving) {
      if (S.snatchMove > 0 && !snatchWindup) player.heading = Math.atan2(moveX, -moveZ);
      else player.heading = lerpAngle(player.heading, Math.atan2(moveX, -moveZ), Math.min(1, dt * 12));
      const sp = speed * Math.min(1, mag) * (S.reloading ? 0.82 : 1);
      const dirX = moveX / (mag || 1), dirZ = moveZ / (mag || 1);
      const stepDist = sp * dt;
      // Sub-step fast movement so a long frame can never tunnel through a prop.
      const steps = Math.max(1, Math.ceil(stepDist / 0.16));
      const stepX = dirX * stepDist / steps, stepZ = dirZ * stepDist / steps;
      for (let i = 0; i < steps; i++) {
        player.pos.x += stepX; player.pos.z += stepZ;
        world.constrainToWalkable(player.pos, 0.42);
        world.resolveColliders(player.pos, 0.42);
        resolveVehicleCollisions(player.pos, 0.42);
      }
    } else {
      // Still push out if a moving car or sliding prop encroaches on us.
      world.resolveColliders(player.pos, 0.42);
      resolveVehicleCollisions(player.pos, 0.42);
    }

    const gy = world.groundHeightAt(player.pos.x, player.pos.z);

    // Marche normale partout (terre, plage, eau) : la gravité et le sol
    // gèrent la hauteur, donc les pieds restent toujours au sol.
    if (jumpQueued && player.grounded) { player.vy = 6.6; player.grounded = false; audio.footstep(true); }
    jumpQueued = false;
    if (!player.grounded) {
      player.vy -= 19 * dt;
      player.pos.y += player.vy * dt;
      if (player.pos.y <= gy) { player.pos.y = gy; player.vy = 0; player.grounded = true; }
    } else if (player.pos.y > gy + 0.45) {
      player.grounded = false;
    } else {
      player.pos.y += (gy - player.pos.y) * Math.min(1, dt * 20);
    }

    if (moving && player.grounded) {
      player.stepPhase += speed * Math.min(1, mag) * dt;
      const stride = player.sprinting ? 2.7 : 2.1;
      if (player.stepPhase > stride) { player.stepPhase = 0; audio.footstep(player.sprinting); }
    }

    S.shootTimer = Math.max(0, S.shootTimer - dt);
    S.punchCooldown = Math.max(0, S.punchCooldown - dt);
    if (S.punchComboTimer > 0) {
      S.punchComboTimer -= dt;
      if (S.punchComboTimer <= 0) S.punchCombo = 0;
    }
    if (S.punchTimer > 0) {
      S.punchTimer = Math.max(0, S.punchTimer - dt);
      const elapsed = S.punchDuration - S.punchTimer;
      if (!S.punchHitDone && elapsed >= 0.16) resolvePunchHit();
      if (S.punchTimer <= 0) { S.punchHitDone = false; S.punchTarget = null; }
    }
    const mouseFire = lookPointer !== null && lookIsMouse && lookButton === 0 && lookMoved < 6;
    const wantFire = keys.has('KeyF') || touchFire || mouseFire;
    const aiming = aimHeld || wantFire || (time - S.lastShotAt < 0.9);
    if (wantFire && S.shootTimer <= 0 && S.punchTimer <= 0) fireWeapon();
    if (S.reloading) { S.reloadTimer -= dt; if (S.reloadTimer <= 0) finishReload(); }

    updateHotdogOnFoot(dt);
    player.human.root.position.copy(player.pos);
    player.human.root.rotation.y = -player.heading;
    animateHumanoid(player.human, {
      speed: moving ? speed * Math.min(1, mag) : 0, running: player.sprinting && moving, aiming,
      grounded: player.grounded, vy: player.vy, dt, time, recoil: S.recoil,
    });
    applyPlayerHotdogPose(dt);
    applyPlayerPunchPose(dt);
    S.recoil *= Math.max(0, 1 - dt * 12);
    S.flash = Math.max(0, S.flash - dt * 1.8);
    S.throttleSmoothed += (0 - S.throttleSmoothed) * Math.min(1, dt * 6);
  }

  // -------------------------------------------------------------------------
  // Vehicles: enter / exit / drive
  // -------------------------------------------------------------------------
  function findNearestVehicle(maxDist) {
    let best = null, bestD = maxDist * maxDist;
    for (const v of allVehicles()) {
      if (!v || v === currentVehicle || v._destroyed) continue;
      const dx = v.pos.x - player.pos.x, dz = v.pos.z - player.pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  function exitSpotValid(x, z) {
    if (z > -46) {
      if (x < WORLD.LAND_MIN_X + 0.7 || x > WORLD.LAND_MAX_X - 0.7 || z > WORLD.LAND_MAX_Z - 0.7) return false;
      const minZ = (x < 12 ? WORLD.LAND_MIN_Z_PROM : WORLD.LAND_MIN_Z) + 0.7;
      if (z < minZ) return false;
      if (world.isBlocked(x, z, 0.55)) return false;
      return true;
    }
    if (z < WORLD.FAR.maxZ) {
      if (x < WORLD.FAR.minX + 0.7 || x > WORLD.FAR.maxX - 0.7 || z < WORLD.FAR.minZ + 0.7) return false;
    } else {
      const nb = world.nearestBridge(x, z);
      if (!nb || nb.dist > WORLD.BRIDGE_HALF - 1.0) return false;
    }
    // Reject anything the walkable-area constraints would push back.
    const p = _tmpE.set(x, 0, z);
    const cx = p.x, cz = p.z;
    world.constrainToWalkable(p, 0.45);
    if (Math.hypot(p.x - cx, p.z - cz) > 0.03) return false;
    if (world.isBlocked(x, z, 0.5)) return false;
    return true;
  }

  function nearestDoorSide(v) {
    const h = v.heading, rx = Math.cos(h), rz = Math.sin(h);
    const lat = (player.pos.x - v.pos.x) * rx + (player.pos.z - v.pos.z) * rz;
    return Math.abs(lat) < 0.35 ? 'left' : (lat >= 0 ? 'right' : 'left');
  }

  // Parked, empty and still-locked cars need a window smashed before the door
  // can be opened. Cars the player already unlocked keep normal entry.
  function needsWindowSmash(v, side = nearestDoorSide(v)) {
    if (!v || v === currentVehicle) return false;
    if (v.driverHuman && !v.driverHuman.dead) return false;
    if (v.unlocked) return false;
    if (v.ai || Math.abs(v.speed) > 0.8) return false;
    const d = v.parts && v.parts.doors && v.parts.doors[side];
    return !!(d && d.pane && d.pane.visible);
  }

  function enterVehicle(v) {
    if (!v || v === currentVehicle || !canPlay() || vehicleTransition) return;
    if (S.fishing.active) stopFishing(true);
    clearInputs();
    // Interrupt eating / snatch wind-up when hopping into a car.
    if (S.eating) { S.eating = false; S.eatTimer = 0; S.eatBiteDone = false; }
    S.hotdogAction = 'none';
    S.hotdogActionTimer = 0;
    S.snatchMove = 0;
    const h = v.heading;
    const rx = Math.cos(h), rz = Math.sin(h);
    const fx = Math.sin(h), fz = -Math.cos(h);
    const lat = (player.pos.x - v.pos.x) * rx + (player.pos.z - v.pos.z) * rz;
    const side = Math.abs(lat) < 0.35 ? 'left' : (lat >= 0 ? 'right' : 'left');
    const sideSgn = side === 'left' ? -1 : 1;
    const driver = (v.driverHuman && !v.driverHuman.dead) ? v.driverHuman : null;
    const occupied = !!driver;
    const smash = needsWindowSmash(v, side);
    let wasCop = false;
    if (v.ai) {
      const i = traffic.indexOf(v);
      if (i >= 0) traffic.splice(i, 1);
      v.ai = null; v.stunned = 0; v.speed = 0; v.vel.set(0, 0, 0);
    }
    const ci = copUnits.findIndex((c) => c.vehicle === v);
    wasCop = ci >= 0;
    if (wasCop) { copUnits.splice(ci, 1); v.sirenOn = false; v.isPolice = false; }
    if (!parked.includes(v)) parked.push(v);
    v.parked = true;
    v.lastDoorSide = side;
    if (!smash) {
      setVehicleDoor(v, side, true);
      audio.doorOpen();
    }
    const toX = v.pos.x + rx * sideSgn * (v.spec.width / 2 + 0.7);
    const toZ = v.pos.z + rz * sideSgn * (v.spec.width / 2 + 0.7);
    let ejectX = v.pos.x + rx * sideSgn * (v.spec.width / 2 + 1.15);
    let ejectZ = v.pos.z + rz * sideSgn * (v.spec.width / 2 + 1.15);
    if (occupied) {
      const latSide = v.spec.width / 2 + 1.2;
      // Pull the driver out and shove them toward the rear of the car so they
      // don't clip through the player standing at the open door.
      const cands = [
        { x: v.pos.x + rx * sideSgn * latSide - fx * 1.25, z: v.pos.z + rz * sideSgn * latSide - fz * 1.25 },
        { x: v.pos.x + rx * sideSgn * latSide + fx * 1.25, z: v.pos.z + rz * sideSgn * latSide + fz * 1.25 },
        { x: v.pos.x + rx * sideSgn * (latSide + 0.55) - fx * 1.6, z: v.pos.z + rz * sideSgn * (latSide + 0.55) - fz * 1.6 },
        { x: v.pos.x + rx * sideSgn * (latSide + 0.55) + fx * 1.6, z: v.pos.z + rz * sideSgn * (latSide + 0.55) + fz * 1.6 },
        { x: v.pos.x + rx * sideSgn * (latSide + 0.6), z: v.pos.z + rz * sideSgn * (latSide + 0.6) },
      ];
      for (const c of cands) {
        if (exitSpotValid(c.x, c.z)) { ejectX = c.x; ejectZ = c.z; break; }
      }
    }
    const ejectHeading = Math.atan2(rx * sideSgn, -(rz * sideSgn));
    vehicleTransition = {
      type: 'enter', v, side, sideSgn, t: 0, swapped: false, closed: false, wasCop,
      occupied, driver, driverDetached: false, driverReleased: false,
      smash, windowPart: smash ? v.parts.doors[side] : null, smashed: false, doorOpened: false,
      smashImpact: smash ? 0.62 : 0, doorOpenT: smash ? 0.86 : 0,
      from: { x: player.pos.x, z: player.pos.z }, to: { x: toX, z: toZ },
      outward: { x: rx * sideSgn, z: rz * sideSgn },
      fromHeading: player.heading,
      toHeading: Math.atan2(v.pos.x - toX, -(v.pos.z - toZ)),
      eject: { x: ejectX, z: ejectZ },
      driverEject: { x: ejectX, y: world.groundHeightAt(ejectX, ejectZ), z: ejectZ },
      ejectHeading,
      approach: occupied ? 0.5 : smash ? 0.34 : 0.28,
      swapT: occupied ? 1.3 : smash ? 1.22 : 0.28,
      closeT: occupied ? 1.7 : smash ? 1.56 : 0.52,
      endT: occupied ? 2.05 : smash ? 1.92 : 0.96,
    };
  }

  function finishEnterSwap(tr) {
    const v = tr.v;
    v.driverHuman = null;
    v.unlocked = true;
    const pi = parked.indexOf(v);
    if (pi >= 0) parked.splice(pi, 1);
    v.isPlayer = true; v.parked = false;
    currentVehicle = v;
    S.swimming = false;
    player.inVehicle = true;
    seatPlayerInVehicle(v);
    player.pos.copy(v.pos); player.heading = v.heading;
    cameraYaw = v.heading; cameraPitch = 0.25; vehicleCamHold = 0;
    S.nearVehicle = null; S.reloading = false;
    audio.uiClick();
    if (tr.wasCop) { addWanted(1); toast('LCPD', 'Police cruiser stolen! Units responding.', 2800); }
  }

  function exitVehicle() {
    const v = currentVehicle;
    if (!v || vehicleTransition || !canPlay()) return;
    if (Math.abs(v.speed) > 13) damagePlayer(8);
    if (S.dead) return;
    clearInputs();
    const h = v.heading;
    const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const cands = [
      { x: v.pos.x - rx * 2.3, z: v.pos.z - rz * 2.3, side: 'left' },
      { x: v.pos.x + rx * 2.3, z: v.pos.z + rz * 2.3, side: 'right' },
      { x: v.pos.x - fx * 3.1, z: v.pos.z - fz * 3.1, side: v.lastDoorSide || 'left' },
      { x: v.pos.x + fx * 3.5, z: v.pos.z + fz * 3.5, side: v.lastDoorSide || 'left' },
    ];
    let chosen = null;
    for (const c of cands) {
      if (exitSpotValid(c.x, c.z)) { chosen = c; break; }
    }
    if (!chosen) chosen = { x: v.pos.x, z: v.pos.z, side: v.lastDoorSide || 'left' };
    const side = chosen.side;
    v.lastDoorSide = side;
    setVehicleDoor(v, side, true);
    audio.doorOpen();
    const sideSgn = side === 'left' ? -1 : 1;
    vehicleTransition = {
      type: 'exit', v, side, t: 0, swapped: false, closed: false,
      pos: { x: chosen.x, z: chosen.z },
      door: { x: v.pos.x + rx * sideSgn * (v.spec.width / 2 + 0.55), z: v.pos.z + rz * sideSgn * (v.spec.width / 2 + 0.55) },
      faceHeading: Math.atan2(rx * sideSgn, -(rz * sideSgn)),
    };
  }

  function finishExitSwap(tr) {
    const v = tr.v;
    v.isPlayer = false; v.parked = true; v.sirenOn = false;
    v.vel.set(0, 0, 0); v.speed = 0;
    if (!v._destroyed && v.health > 0 && !parked.includes(v)) parked.push(v);
    currentVehicle = null;
    player.inVehicle = false;
    releasePlayerFromVehicle();
    const px = tr.pos.x, pz = tr.pos.z;
    player.pos.set(px, world.groundHeightAt(px, pz), pz);
    player.heading = v.heading; player.vy = 0; player.grounded = true;
    player.human.root.visible = true;
    player.human.root.position.copy(player.pos);
    player.human.root.rotation.set(0, -player.heading, 0);
    cameraYaw = v.heading; cameraPitch = 0.07; vehicleCamHold = 0;
    audio.uiClick();
    audio.updateEngine(false, 0, 0);
  }

  function posePulledDriver(h, u, dt) {
    animateHumanoid(h, { speed: 0, running: false, aiming: false, grounded: true, dt, time });
    const p = h.parts;
    const seated = 1 - clamp((u - 0.52) / 0.43, 0, 1);
    const w = seated * seated * (3 - 2 * seated);
    const flail = Math.sin(time * 24) * 0.16;
    p.armL.rotation.x = lerp(p.armL.rotation.x, 1.05 + flail, w);
    p.armR.rotation.x = lerp(p.armR.rotation.x, 1.25 - flail, w);
    p.armL.rotation.z = lerp(p.armL.rotation.z, 0.34, w);
    p.armR.rotation.z = lerp(p.armR.rotation.z, -0.34, w);
    p.legL.rotation.x = lerp(p.legL.rotation.x, 1.24, w);
    p.legR.rotation.x = lerp(p.legR.rotation.x, 1.12, w);
    p.legL.rotation.z = lerp(p.legL.rotation.z, 0.04, w);
    p.legR.rotation.z = lerp(p.legR.rotation.z, -0.04, w);
    p.torsoGroup.rotation.x = lerp(p.torsoGroup.rotation.x, -0.12, w);
    p.headGroup.rotation.x = lerp(p.headGroup.rotation.x, 0.12, w);
    h.rig.rotation.x = lerp(h.rig.rotation.x, -0.06 + Math.sin(time * 9) * 0.03, w);
  }

  function releaseTransitionDriver(tr) {
    if (!tr || !tr.driver || tr.driverReleased) return;
    const h = tr.driver, v = tr.v;
    const spot = tr.driverEject;
    if (h.root.parent === v.tilt) {
      scene.add(h.root);
      h.root.position.set(spot.x, spot.y, spot.z);
      h.root.rotation.set(0, -tr.ejectHeading, 0);
    } else {
      const gy = world.groundHeightAt(h.root.position.x, h.root.position.z);
      h.root.position.y = gy;
    }
    h.rig.rotation.set(0, 0, 0);
    h.rig.position.set(0, 0, 0);
    h.dead = false; h.deadTime = 0;
    const px = h.root.position.x, pz = h.root.position.z;
    const p = {
      kind: 'driver', human: h,
      pos: new THREE.Vector3(px, world.groundHeightAt(px, pz), pz),
      heading: Math.atan2(player.pos.x - px, -(player.pos.z - pz)),
      speed: 4.5, wait: 0, panic: 8, health: 55, dead: false, deadTime: 0,
      route: null, fleeTimer: 6.5, life: 0,
    };
    // Run away from the player/car rather than towards them.
    if (!Number.isFinite(p.heading)) p.heading = tr.ejectHeading;
    h.hitMesh.userData.entity = p;
    h.root.position.copy(p.pos);
    h.root.rotation.set(0, -p.heading, 0);
    peds.push(p);
    tr.driverReleased = true;
    v.driverHuman = null;
    S.shake = Math.max(S.shake, 0.14);
    toast('Conducteur', 'Conducteur sorti de la voiture !', 2000);
  }

  function updateOccupiedEnter(tr, dt) {
    const v = tr.v, h = tr.driver;
    if (!h || tr.driverReleased) return;
    if (tr.t < tr.approach) {
      // Driver panics at the wheel while the player opens the door.
      if (h.root.parent === v.tilt) {
        animateSeated(h, { dt, time, steer: Math.sin(time * 24) * 0.35, speed: 0, jolt: 0.2 });
      }
      return;
    }
    if (!tr.driverDetached) {
      // Detach the driver from the car and prepare a path out through the
      // open door to the pavement beside the vehicle.
      h.root.updateWorldMatrix(true, false);
      const p0 = h.root.getWorldPosition(new THREE.Vector3());
      const hd = v.heading;
      const fx = Math.sin(hd), fz = -Math.cos(hd), rx = Math.cos(hd), rz = Math.sin(hd);
      const lat = tr.sideSgn * (v.spec.width / 2 + 0.38);
      const lz = (v.driver && v.driver.z !== undefined) ? v.driver.z : -0.14;
      // Control point just outside the door frame, lifted so the driver clears
      // the sill instead of sliding through the bodywork, and biased rearward.
      tr.driverStartHeading = hd;
      tr.driverStart = { x: p0.x, y: p0.y, z: p0.z };
      tr.driverMid = {
        x: v.pos.x + rx * lat - fx * (lz + 0.32),
        y: tr.driverEject.y + 0.72,
        z: v.pos.z + rz * lat - fz * (lz + 0.32),
      };
      scene.add(h.root);
      h.root.position.copy(p0);
      h.root.rotation.set(0, -hd, 0);
      tr.driverDetached = true;
    }
    const u = clamp((tr.t - tr.approach) / (tr.swapT - tr.approach), 0, 1);
    const e = u * u * (3 - 2 * u);
    const inv = 1 - e;
    const a = tr.driverStart, b = tr.driverMid, c = tr.driverEject;
    const x = inv * inv * a.x + 2 * inv * e * b.x + e * e * c.x;
    const y = inv * inv * a.y + 2 * inv * e * b.y + e * e * c.y;
    const z = inv * inv * a.z + 2 * inv * e * b.z + e * e * c.z;
    h.root.position.set(x, y, z);
    const hd = lerpAngle(tr.driverStartHeading, tr.ejectHeading, e);
    h.root.rotation.set(0, -hd, 0);
    posePulledDriver(h, u, dt);
    if (u >= 0.999) releaseTransitionDriver(tr);
  }

  function updateVehicleTransition(dt) {
    if (!vehicleTransition) return;
    const tr = vehicleTransition;
    tr.t += dt;
    const swapT = tr.swapT ?? 0.28;
    const closeT = tr.closeT ?? 0.52;
    const endT = tr.endT ?? 0.96;
    if (tr.type === 'enter') {
      if (tr.occupied) updateOccupiedEnter(tr, dt);
      if (tr.smash) {
        if (!tr.smashed && tr.t >= tr.smashImpact) { tr.smashed = true; smashVehicleWindow(tr); }
        if (!tr.doorOpened && tr.t >= tr.doorOpenT) {
          tr.doorOpened = true;
          setVehicleDoor(tr.v, tr.side, true);
          audio.doorOpen();
        }
      }
      if (!tr.swapped && tr.t >= swapT) { tr.swapped = true; finishEnterSwap(tr); }
    } else {
      if (!tr.swapped) {
        tr.v.vel.x *= Math.max(0, 1 - dt * 9);
        tr.v.vel.z *= Math.max(0, 1 - dt * 9);
        tr.v.speed = Math.sign(tr.v.speed || 1) * Math.hypot(tr.v.vel.x, tr.v.vel.z);
        if (tr.t >= swapT) { tr.swapped = true; finishExitSwap(tr); }
      }
    }
    if (tr.swapped && !tr.closed && tr.t >= closeT) {
      tr.closed = true;
      setVehicleDoor(tr.v, tr.side, false);
      audio.doorClose();
    }
    if (tr.t >= endT) {
      if (vehicleTransition === tr) vehicleTransition = null;
    }
  }

  function toggleCarPart(name) {
    if (!canPlay() || vehicleTransition || S.phoneOpen) return;
    const v = currentVehicle || findNearestVehicle(4.2);
    if (!v || v._destroyed || !v.parts || !v.parts[name]) return;
    if (!currentVehicle && (v.ai || Math.abs(v.speed) > 0.8)) return;
    if (currentVehicle && Math.abs(v.speed) > 2.5) {
      toast(v.name || v.spec.name, `Stop before opening the ${name === 'trunk' ? 'trunk' : 'hood'}.`, 1600);
      return;
    }
    const p = v.parts[name];
    const open = p.target < 0.5;
    setVehiclePart(v, name, open);
    audio.latch(open);
    if (open) toast(v.name || v.spec.name, name === 'trunk' ? 'Trunk opened' : 'Hood opened — engine bay exposed', 1400);
  }

  function interact() {
    if (!canPlay() || vehicleTransition) return;
    if (currentVehicle) { exitVehicle(); return; }
    if (S.fishing.active) { interactFishing(); return; }
    const pickup = !S.hasRod ? nearestRodPickup(2.4) : null;
    if (pickup) { pickUpRod(pickup); return; }
    // stand de hot-dogs
    const dx = player.pos.x - HOTDOG_POS.x, dz = player.pos.z - HOTDOG_POS.z;
    if (Math.hypot(dx, dz) < 4.2) { interactHotDog(); return; }
    const v = S.nearVehicle || findNearestVehicle(4.2);
    if (S.hotdog && !S.hotdogPending && !v) { beginEatHotDog(); return; }
    if (v) { enterVehicle(v); return; }
    if (S.hasRod && !S.swimming) {
      const castPt = findWaterCastPoint(11.2);
      if (castPt) { startFishing(castPt); return; }
    }
  }

  function buyHotDog(p) {
    if (removeCookedHotDog() < 0) return;
    S.money -= HOTDOG_COST;
    S.hotdogPending = true;
    hotdogCart.serveTimer = 1.05;
    hotdogCart.serveGiven = false;
    hotdogCart.handoffDog = p.handoffDog;
    if (p.handoffDog) p.handoffDog.visible = true;
    audio.uiClick();
    toast('Cuisinier', 'Voilà ! Un hot-dog bien chaud, 25 $.', 1900);
  }

  function stealHotDog(p) {
    if (removeCookedHotDog() < 0) return;
    S.hotdog = true;
    S.hotdogBites = 0;
    S.hotdogSource = 'stolen';
    S.hotdogPending = false;
    S.eating = false;
    S.eatTimer = 0;
    S.eatBiteIndex = 0;
    S.eatBiteDone = false;
    S.hotdogAction = 'snatch';
    S.hotdogActionTimer = 0.75;
    S.hotdogActionDuration = 0.75;
    let dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
    let d = Math.hypot(dx, dz);
    if (d < 0.01) { dx = 0; dz = 1; d = 1; }
    S.snatchDir.x = dx / d;
    S.snatchDir.z = dz / d;
    S.snatchMove = 0.75;
    S.snatchSprint = 1.8;
    startCookChase(p);
    audio.blip();
    toast('Hot dog', 'Volé ! Le cuisinier vous poursuit — rendez-lui dans 10 s.', 3400);
  }

  function interactHotDog() {
    if (S.hotdogPending || hotdogCart.serveTimer > 0) return;
    const p = findCook();
    if (!p || p.dead) {
      toast('Hot dog', 'Le cuisinier n’est pas là.', 1800);
      return;
    }
    if (S.hotdog) {
      if (S.hotdogSource === 'stolen' && S.stealTimer > 0) { returnStolenHotDog(); return; }
      beginEatHotDog();
      return;
    }
    const distCook = Math.hypot(player.pos.x - p.pos.x, player.pos.z - p.pos.z);
    const closeToCook = distCook < 3.6;
    const hasStock = hotdogCart.slots.some((s) => s.state === 'cooked');
    if (p.cookState !== 'station') {
      toast('Hot dog', 'Le cuisinier est occupé !', 1800);
      return;
    }
    if (!hasStock) {
      toast('Hot dog', hotdogCart.cooking ? 'Le cuisinier prépare les hot-dogs…' : 'Plus de hot-dogs pour le moment.', 2000);
      return;
    }
    if (!closeToCook) {
      toast('Hot dog', 'Approchez du comptoir pour commander (25 $).', 2000);
      return;
    }
    if (S.money >= HOTDOG_COST) buyHotDog(p);
    else stealHotDog(p);
  }

  function collideCurrentVehicle(dt) {
    const v = currentVehicle;
    if (!v) return;
    const others = allVehicles().filter((o) => o !== v && !o._destroyed);
    const sp = Math.abs(v.speed);
    for (const o of others) {
      if (!currentVehicle) break;
      if (o._destroyed) continue;
      const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z;
      const minD = (v.radius + o.radius) * 0.92;
      const d2 = dx * dx + dz * dz;
      if (d2 > minD * minD || d2 < 1e-5) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, nz = dz / d;
      const overlap = minD - d;
      v.pos.x -= nx * overlap * 0.5; v.pos.z -= nz * overlap * 0.5;
      o.pos.x += nx * overlap * 0.5; o.pos.z += nz * overlap * 0.5;
      const ovx = o.vel ? o.vel.x : 0, ovz = o.vel ? o.vel.z : 0;
      const rel = (v.vel.x - ovx) * nx + (v.vel.z - ovz) * nz;
      if (rel > 0) {
        v.vel.x -= nx * rel * 0.8; v.vel.z -= nz * rel * 0.8;
        if (o.vel) { o.vel.x += nx * rel * 0.6; o.vel.z += nz * rel * 0.6; }
      }
      if (o.ai) o.stunned = Math.max(o.stunned, 1.2);
      v.root.position.copy(v.pos);
      o.root.position.copy(o.pos);
      if (S.crashCooldown <= 0 && sp > 3) {
        const k = clamp(sp / 24, 0.15, 1);
        audio.crash(k);
        S.crashCooldown = 0.4;
        S.shake = Math.max(S.shake, k * 0.3);
        v.health -= k * 9;
        o.health -= o.isPolice ? k * 22 : k * 15;
        if (o.health <= 0) destroyVehicle(o);
      }
    }
    if (!currentVehicle) return;
    if (v.health <= 0) destroyVehicle(v);
  }

  function vehicleHitsHumans() {
    const v = currentVehicle;
    if (!v || Math.abs(v.speed) < 3.5) return;
    for (const e of enemies.slice()) {
      if (e.dead) continue;
      const dx = e.pos.x - v.pos.x, dz = e.pos.z - v.pos.z;
      if (dx * dx + dz * dz < 1.6 * 1.6) { killEnemy(e); S.shake = Math.max(S.shake, 0.15); }
    }
    for (const p of peds) {
      if (p.dead) continue;
      const dx = p.pos.x - v.pos.x, dz = p.pos.z - v.pos.z;
      if (dx * dx + dz * dz < 1.5 * 1.5) { damagePed(p, 999); S.shake = Math.max(S.shake, 0.12); }
    }
  }

  // -------------------------------------------------------------------------
  // Underwater breathing / drowning
  // -------------------------------------------------------------------------
  function updateOxygen(dt) {
    if (S.dead) return;
    const submerged = !currentVehicle && S.swimming && player.pos.y < WLEVEL - 0.65;
    if (submerged) {
      if (S.oxygen > 0) {
        S.oxygen = Math.max(0, S.oxygen - dt);
        if (S.oxygen === 0 && !S.drownToast) {
          S.drownToast = true;
          toast('Drowning', 'No air left! You have 10 seconds to reach the surface.', 4200);
        }
      } else {
        S.drowning = true;
        player.health -= DROWN_DPS * dt;
        S.flash = Math.max(S.flash, 0.12 + 0.1 * (0.5 + 0.5 * Math.sin(time * 7)));
        S.drownHitTimer -= dt;
        if (S.drownHitTimer <= 0) {
          S.drownHitTimer = 0.85;
          audio.hit();
          S.shake = Math.max(S.shake, 0.12);
        }
        if (player.health <= 0) {
          player.health = 0;
          S.oxygen = OXYGEN_MAX; S.drowning = false; S.drownToast = false;
          wasted();
          return;
        }
      }
    } else {
      S.drowning = false;
      S.drownHitTimer = 0;
      if (S.oxygen < OXYGEN_MAX) {
        S.oxygen = Math.min(OXYGEN_MAX, S.oxygen + dt * 18);
        if (S.oxygen > 3) S.drownToast = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Vehicle sinking + automatic ejection when driving into the sea
  // -------------------------------------------------------------------------
  function vehicleInSea(v) {
    if (!v || world.onBridge(v.pos.x, v.pos.z)) return false;
    const wi = world.waterInfoAt(v.pos.x, v.pos.z);
    return wi.inWater && v.pos.y < WLEVEL + 0.8;
  }

  function launchSinkingWreck(v) {
    const h = v.heading;
    const fx = Math.sin(h), fz = -Math.cos(h);
    v.isPlayer = false; v.parked = false; v.sirenOn = false; v.ai = null;
    v.sinking = true; v._destroyed = false;
    v.vel.x += fx * 5.0; v.vel.z += fz * 5.0;
    v.sinkT = 0;
    v.sinkVelY = 0;
    v.sinkRoll = (Math.random() - 0.5) * 0.5;
    v.sinkPitch = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.24);
    v.sinkYawRate = (Math.random() - 0.5) * 0.6;
    sinkingVehicles.push(v);
  }

  // Police units leave the active chase list as soon as they hit the water, so
  // they stop pursuing/shooting and their sirens cut out while the wreck sinks.
  function sinkCopUnit(u, v) {
    if (!u || !v) return;
    const ui = copUnits.indexOf(u);
    if (ui >= 0) copUnits.splice(ui, 1);
    if (u.vehicle === v) u.vehicle = null;
    v.sirenOn = false;
    updateSirenVisual(v, time);
    const d = Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z);
    if (d < 60) {
      const k = clamp(1 - d / 60, 0.2, 1);
      audio.noise(0.5, 0.35 * k, 850, 'lowpass', 0.7);
      audio.noise(0.22, 0.14 * k, 1800, 'bandpass', 0.8, 0.02);
      if (d < 35) toast('Splash', 'LCPD patrol car went under!', 2200);
    }
    launchSinkingWreck(v);
  }

  function beginVehicleSinking(v) {
    if (!v) return;
    if (vehicleTransition) {
      setVehicleDoor(vehicleTransition.v, vehicleTransition.side, false);
      vehicleTransition = null;
    }
    const h = v.heading;
    const rx = Math.cos(h), rz = Math.sin(h);

    // Detach the driver and place them in the water beside the car.
    currentVehicle = null;
    player.inVehicle = false;
    releasePlayerFromVehicle();
    let px = v.pos.x - rx * (v.spec.width * 0.5 + 1.2);
    let pz = v.pos.z - rz * (v.spec.width * 0.5 + 1.2);
    const b = world.WATER_BOUNDS;
    px = clamp(px, b.minX + 2, b.maxX - 2);
    pz = clamp(pz, b.minZ + 2, -60);
    player.pos.set(px, WLEVEL - 0.55, pz);
    ocean.resolveRockCollision(player.pos, 0.55);
    const wi = world.waterInfoAt(player.pos.x, player.pos.z);
    if (wi.depth > 1.12) {
      S.swimming = true; S.swimPhase = 0;
      player.pos.y = clamp(player.pos.y, wi.floorY + 0.62, WLEVEL - 0.18);
      player.grounded = false;
    } else {
      S.swimming = false;
      player.pos.y = world.groundHeightAt(player.pos.x, player.pos.z);
      player.grounded = true;
    }
    player.vy = 0; player.heading = h;
    player.human.root.visible = true;
    player.human.root.position.copy(player.pos);
    player.human.root.rotation.set(0, -player.heading, 0);
    cameraYaw = h; cameraPitch = 0.12; vehicleCamHold = 0;
    S.reloading = false; S.nearVehicle = null;
    clearInputs();
    audio.updateEngine(false, 0, 0);
    audio.crash(0.85);
    S.shake = Math.max(S.shake, 0.45);
    S.crashCooldown = 0.7;

    // Mark the car as a sinking wreck and give it a forward shove so it drifts
    // into deeper water while it goes down.
    launchSinkingWreck(v);
    toast('Splash', 'The car is sinking — swim to the surface!', 3600);
  }

  function updateSinkingVehicles(dt) {
    for (let i = sinkingVehicles.length - 1; i >= 0; i--) {
      const v = sinkingVehicles[i];
      if (v._destroyed) { sinkingVehicles.splice(i, 1); continue; }
      v.sinkT += dt;
      // Horizontal drift with water drag.
      v.pos.x += v.vel.x * dt;
      v.pos.z += v.vel.z * dt;
      const drag = Math.max(0, 1 - dt * 0.7);
      v.vel.x *= drag; v.vel.z *= drag;
      v.speed *= Math.max(0, 1 - dt * 1.5);
      v.heading += v.sinkYawRate * dt;

      // Sink to the seabed (which deepens as the car drifts seaward).
      const floor = world.seabedHeightAt(v.pos.x, v.pos.z);
      if (v.pos.y > floor) {
        v.sinkVelY = Math.min(v.sinkVelY + 3.2 * dt, 4.2);
        v.pos.y = Math.max(floor, v.pos.y - v.sinkVelY * dt);
      } else {
        v.pos.y = floor;
        v.sinkVelY = 0;
      }
      const k = Math.min(1, v.sinkT / 2.0);
      const e = k * k * (3 - 2 * k);
      v.root.position.copy(v.pos);
      v.root.rotation.set(v.sinkPitch * e, -v.heading, v.sinkRoll * e);
      for (const w of v.wheels) w.mesh.rotation.x -= dt * 1.2 * (1 - e);

      if (v.sinkT >= 2.2 && v.pos.y <= floor + 0.015) {
        // Settled on the seabed as a sunken wreck.
        sinkingVehicles.splice(i, 1);
      }
    }
  }

  function updateCurrentVehicle(dt) {
    S.crashCooldown = Math.max(0, S.crashCooldown - dt);
    S.flash = Math.max(0, S.flash - dt * 1.8);
    if (!currentVehicle) return;
    if (vehicleTransition) {
      S.throttleSmoothed += (0 - S.throttleSmoothed) * Math.min(1, dt * 8);
      return;
    }
    const v = currentVehicle;
    let throttle = 0, steer = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) throttle += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) throttle -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
    throttle = clamp(throttle + joy.y, -1, 1);
    steer = clamp(steer + joy.x, -1, 1);
    const handbrake = keys.has('Space') || touchJump;
    S.throttleSmoothed += (throttle - S.throttleSmoothed) * Math.min(1, dt * 8);
    stepVehicle(v, dt, { throttle, steer, handbrake }, world);
    // Driving off the waterfront edge into the sea: the car sinks and the
    // driver is ejected automatically. The bridge deck crosses the water
    // bounds too, even where it sits close to sea level, so never sink there.
    if (vehicleInSea(v)) {
      beginVehicleSinking(v);
      return;
    }
    if (v.impact > 0.32 && S.crashCooldown <= 0) {
      S.crashCooldown = 0.38;
      const k = clamp(v.impact, 0, 1);
      audio.crash(k);
      S.shake = Math.max(S.shake, k * 0.35);
      v.health -= k * 18;
    }
    if (v.health <= 0) { destroyVehicle(v); return; }
    collideCurrentVehicle(dt);
    if (!currentVehicle) return;
    vehicleHitsHumans();
    if (currentVehicle && currentVehicle.health <= 0) destroyVehicle(currentVehicle);
  }

  // -------------------------------------------------------------------------
  // Ambient simulation: traffic, peds, beacon
  // -------------------------------------------------------------------------
  function updateTraffic(dt) {
    S.trafficHitCooldown = Math.max(0, S.trafficHitCooldown - dt);
    for (const v of traffic.slice()) {
      if (!traffic.includes(v) || !v.ai || v._destroyed) continue;
      const ai = v.ai;
      let target = ai.baseSpeed;
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const checkBlock = (bx, bz) => {
        const dx = bx - v.pos.x, dz = bz - v.pos.z;
        const along = dx * fx + dz * fz;
        const lat = Math.abs(dx * -fz + dz * fx);
        return along > 0.6 && along < 7.8 && lat < 2.05;
      };
      let blocked = false;
      if (currentVehicle && checkBlock(currentVehicle.pos.x, currentVehicle.pos.z)) blocked = true;
      if (!currentVehicle && !S.dead && checkBlock(player.pos.x, player.pos.z)) blocked = true;
      if (!blocked) for (const o of traffic) { if (o !== v && checkBlock(o.pos.x, o.pos.z)) { blocked = true; break; } }
      if (!blocked) for (const c of copUnits) { if (c.vehicle && checkBlock(c.vehicle.pos.x, c.vehicle.pos.z)) { blocked = true; break; } }
      if (blocked) target = 0;
      ai.speed += (target - ai.speed) * Math.min(1, dt * 3.2);
      stepTrafficVehicle(v, dt, world);
      if (v.driverHuman && !v.driverHuman.dead) {
        animateSeated(v.driverHuman, {
          dt, time, steer: Math.sin(time * 0.7 + v.pos.x * 0.05) * 0.08,
          speed: v.speed, jolt: v.impact,
        });
      }
      if (!currentVehicle && !S.dead && Math.abs(v.speed) > 3.5) {
        const dx = player.pos.x - v.pos.x, dz = player.pos.z - v.pos.z;
        if (dx * dx + dz * dz < 1.55 * 1.55 && S.trafficHitCooldown <= 0) {
          S.trafficHitCooldown = 1.2;
          damagePlayer(11 + Math.abs(v.speed) * 0.6);
          if (S.dead) break;
          const l = Math.hypot(dx, dz) || 1;
          player.pos.x += dx / l * 1.5; player.pos.z += dz / l * 1.5;
        }
      }
    }
    // keep the streets populated if the player steals traffic
    S.trafficRespawn -= dt;
    if (S.trafficRespawn <= 0 && traffic.length < TRAFFIC_COUNT) {
      S.trafficRespawn = 5;
      const types = ['sedan', 'taxi', 'suv', 'sports'];
      for (let attempt = 0; attempt < 8; attempt++) {
        const t = 0.03 + Math.random() * 0.94;
        const s = world.sampleTrafficAt(t);
        const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z);
        if (d < 70) continue;
        let clear = true;
        for (const o of traffic) if (Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < 14) { clear = false; break; }
        if (!clear) continue;
        const dir = Math.random() < 0.5 ? 1 : -1;
        spawnTraffic(t, dir, types[Math.floor(Math.random() * types.length)]);
        break;
      }
    }
  }

  function updateBeacon() {
    if (mission.active) {
      const t = missions[S.missionIndex].target();
      if (t) {
        marker.visible = true;
        marker.position.set(t.x, world.groundHeightAt(t.x, t.z) + 0.03, t.z);
        markerRing.rotation.z = time * 0.7;
        markerRing2.scale.setScalar(1 + Math.sin(time * 3.2) * 0.07);
        markerBeamMat.opacity = 0.1 + 0.08 * (0.5 + 0.5 * Math.sin(time * 3));
        return;
      }
    }
    marker.visible = false;
  }

  function updateAmbient(dt) {
    updateTraffic(dt);
    updatePeds(dt);
    updateBeacon();
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------
  function updateCamera(dt) {
    if (currentVehicle) {
      if (vehicleCamHold > 0) vehicleCamHold -= dt;
      else cameraYaw = lerpAngle(cameraYaw, currentVehicle.heading, Math.min(1, dt * 3.0));
      cameraPitch += (0.25 - cameraPitch) * Math.min(1, dt * 1.6);
    }
    const inV = !!currentVehicle;
    const swimming = S.swimming && !inV;
    cameraPitch = clamp(cameraPitch, swimming ? -1.15 : -0.32, swimming ? 1.15 : 0.82);
    const cp = Math.cos(cameraPitch), sp = Math.sin(cameraPitch);
    const vx = Math.sin(cameraYaw) * cp, vy = -sp, vz = -Math.cos(cameraYaw) * cp;
    const rx = Math.cos(cameraYaw), rz = Math.sin(cameraYaw);
    if (inV) {
      _camTarget.copy(currentVehicle.pos); _camTarget.y += 1.35;
    } else if (swimming) {
      _camTarget.copy(player.pos); _camTarget.y += 0.3;
      _camTarget.x += rx * 0.5; _camTarget.z += rz * 0.5;
    } else {
      _camTarget.copy(player.pos); _camTarget.y += 1.55;
      _camTarget.x += rx * 0.72; _camTarget.z += rz * 0.72;
    }
    const dist = inV ? 8.6 : swimming ? 4.1 : 4.7;
    let d = dist;
    for (let k = 0.2; k <= 1.0001; k += 0.1) {
      const px = _camTarget.x - vx * dist * k, pz = _camTarget.z - vz * dist * k;
      if (world.isBlocked(px, pz, 0.3)) { d = Math.max(1.3, dist * (k - 0.1)); break; }
    }
    const px = _camTarget.x - vx * d;
    let py = _camTarget.y - vy * d;
    const pz = _camTarget.z - vz * d;
    const gy = swimming ? world.seabedHeightAt(px, pz) : world.groundHeightAt(px, pz);
    const floorPad = swimming ? 0.35 : 0.45;
    if (py < gy + floorPad) py = gy + floorPad;
    // Garder la caméra sous l'eau quand le nageur est profond.
    if (swimming && player.pos.y < WLEVEL - 0.65 && py > WLEVEL - 0.15) py = WLEVEL - 0.15;
    S.shake *= Math.max(0, 1 - dt * 7);
    if (S.shake < 0.001) S.shake = 0;
    const sh = S.shake;
    camera.position.set(px + (Math.random() - 0.5) * sh, py + (Math.random() - 0.5) * sh, pz + (Math.random() - 0.5) * sh);
    _tmpA.set(_camTarget.x + vx * 20, _camTarget.y + vy * 20, _camTarget.z + vz * 20);
    camera.lookAt(_tmpA);
    const targetFov = 60 + (inV ? clamp(Math.abs(currentVehicle.speed) / currentVehicle.spec.maxSpeed, 0, 1) * 7 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  }

  function updateIdleCamera() {
    camera.position.set(-4 + Math.sin(time * 0.06) * 5, 4.9 + Math.sin(time * 0.11) * 0.25, -7 + Math.cos(time * 0.06) * 2.6);
    camera.lookAt(-24, 2.8, -66);
  }

  function updateOrbitCamera() {
    const a = time * 0.12;
    camera.position.set(player.pos.x + Math.sin(a) * 9, player.pos.y + 4.6, player.pos.z + Math.cos(a) * 9);
    camera.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z);
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  const hudCache = {
    money: -1, ammo: -1, reserve: -1, wanted: -1, evading: null, inV: null, speed: -1, hp: -1,
    carName: '', kicker: '', title: '', objective: '', dist: '', district: '', clock: '', prompt: '', flash: -1,
    oxyShow: null, oxyText: '', oxyWidth: -1, oxyState: '',
  };

  function districtAt(x, z) {
    if (z < -50) return 'Northwood Bridge';
    if (x < 10) return 'Castle Gardens';
    if (x < 70) return z < 80 ? 'Easton' : 'Steinway';
    if (x < 130) return z < 80 ? 'The Triangle' : 'Midpark';
    if (x < 185) return z < 80 ? 'Star Junction' : 'Midpark';
    return z < 80 ? 'Presidents City' : 'Steinway';
  }

  function updateHud() {
    if (S.money !== hudCache.money) {
      el.money.textContent = '$' + S.money.toLocaleString('en-US');
      hudCache.money = S.money;
    }
    if (player.ammo !== hudCache.ammo || player.reserve !== hudCache.reserve) {
      el.ammo.innerHTML = `${player.ammo} <small>/ ${player.reserve}</small>`;
      hudCache.ammo = player.ammo; hudCache.reserve = player.reserve;
    }
    if (S.wanted !== hudCache.wanted || S.evading !== hudCache.evading) {
      el.stars.forEach((s, i) => {
        s.classList.toggle('active', i < S.wanted);
        s.classList.toggle('evading', i < S.wanted && !!S.evading);
      });
      el.wantedLabel.textContent = S.wanted <= 0 ? '' : (S.evading ? 'EVADING' : 'WANTED');
      hudCache.wanted = S.wanted; hudCache.evading = S.evading;
    }
    const inV = !!currentVehicle;
    if (inV !== hudCache.inV) {
      el.vehicleHud.classList.toggle('hidden', !inV);
      el.crosshair.classList.toggle('vehicle', inV);
      hudCache.inV = inV;
    }
    const touchMode = inV ? 'vehicle' : (S.swimming ? 'swim' : 'foot');
    const fishPhase = S.fishing.active ? S.fishing.phase : '';
    const touchCtx = `${touchMode}|${fishPhase}`;
    if (touchCtx !== hudCache.touchMode) {
      el.btnJump.textContent = touchMode === 'vehicle' ? 'BRAKE' : touchMode === 'swim' ? 'UP' : 'JUMP';
      el.btnFire.textContent = touchMode === 'vehicle' ? 'HORN' : touchMode === 'swim' ? 'DIVE' : fishPhase === 'reel' ? 'REEL' : 'FIRE';
      if (fishPhase === 'cast' || fishPhase === 'wait') el.btnEnter.textContent = 'STOP';
      else if (fishPhase === 'bite') el.btnEnter.textContent = 'HOOK';
      else if (fishPhase === 'reel') el.btnEnter.textContent = 'REEL';
      else if (fishPhase === 'catch') el.btnEnter.textContent = 'WAIT';
      else el.btnEnter.textContent = touchMode === 'vehicle' ? 'EXIT' : 'ENTER';
      hudCache.touchMode = touchCtx;
    }
    if (inV) {
      const v = currentVehicle;
      const mph = Math.round(Math.abs(v.speed) * 2.237);
      if (mph !== hudCache.speed) { el.speed.textContent = String(mph); hudCache.speed = mph; }
      const hp = Math.round(clamp(v.health / v.maxHealth, 0, 1) * 100);
      if (hp !== hudCache.hp) { el.carHealthFill.style.width = hp + '%'; hudCache.hp = hp; }
      const nm = v.name || v.spec.name;
      if (nm !== hudCache.carName) { el.carName.textContent = nm; hudCache.carName = nm; }
    }
    let kicker, title, objective, target = null;
    if (mission.active) {
      const m = missions[S.missionIndex];
      kicker = `MISSION ${S.missionIndex + 1} / 4`;
      title = m.title; objective = m.objective(); target = m.target();
    } else if (S.storyComplete) {
      kicker = 'FREE ROAM'; title = 'Castle Gardens';
      objective = 'The waterfront is yours. Roam, drive, and cause trouble.';
    } else if (S.dead) {
      kicker = 'WASTED'; title = 'Liberty City'; objective = 'The city always collects its debts.';
    } else {
      kicker = 'STAND BY'; title = 'Liberty City';
      objective = S.pendingNext ? 'Next job incoming…' : 'Enjoy the golden hour.';
    }
    if (kicker !== hudCache.kicker) { el.missionKicker.textContent = kicker; hudCache.kicker = kicker; }
    if (title !== hudCache.title) { el.missionTitle.textContent = title; hudCache.title = title; }
    if (objective !== hudCache.objective) { el.missionObjective.textContent = objective; hudCache.objective = objective; }
    if (target) {
      const dx = target.x - player.pos.x, dz = target.z - player.pos.z;
      const txt = `${Math.max(0, Math.round(Math.hypot(dx, dz)))} m`;
      if (txt !== hudCache.dist) { el.distanceText.textContent = txt; hudCache.dist = txt; }
      el.missionDistance.classList.remove('hidden');
      el.distanceArrow.style.transform = `rotate(${(Math.atan2(dx, -dz) - cameraYaw).toFixed(2)}rad)`;
    } else {
      el.missionDistance.classList.add('hidden'); hudCache.dist = '';
    }
    const district = districtAt(player.pos.x, player.pos.z);
    if (district !== hudCache.district) { el.district.textContent = district; hudCache.district = district; }
    const totalMin = (17 * 60 + 42 + Math.floor(time * 0.4)) % (24 * 60);
    const clockTxt = `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
    if (clockTxt !== hudCache.clock) { el.clock.textContent = clockTxt; hudCache.clock = clockTxt; }
    S.nearVehicle = null;
    let prompt = '', promptExtra = false;
    if (!S.dead && !S.overlayOpen && !S.phoneOpen) {
      const dxh = player.pos.x - HOTDOG_POS.x, dzh = player.pos.z - HOTDOG_POS.z;
      const nearCart = Math.hypot(dxh, dzh) < 4.2;
      const nearPickup = (!inV && !S.hasRod) ? nearestRodPickup(2.4) : null;
      const nearAngler = !inV ? peds.find((p) => p.kind === 'angler' && !p.dead && p.hasRod &&
        Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 2.5) : null;
      if (S.fishing.active) {
        const f = S.fishing;
        if (f.phase === 'cast') { prompt = 'Lancer la ligne…'; promptExtra = false; }
        else if (f.phase === 'wait') { prompt = `Attendre une touche (${IS_TOUCH_DEVICE ? 'ENTER' : 'E'} pour retirer)`; promptExtra = false; }
        else if (f.phase === 'bite') { prompt = 'Ça mord ! Ferrer le poisson'; promptExtra = true; }
        else if (f.phase === 'reel') { prompt = `Rembobiner — ${Math.round(f.progress * 100)} %`; promptExtra = true; }
        else if (f.phase === 'catch') { prompt = f.giant ? 'Silure géant !' : 'Prise !'; promptExtra = false; }
      } else if (!inV && nearPickup) {
        prompt = 'Ramasser la canne à pêche'; promptExtra = true;
      } else if (nearCart && !inV) {
        const cook = findCook();
        const serving = S.hotdogPending || hotdogCart.serveTimer > 0;
        if (serving) {
          prompt = 'Service en cours…'; promptExtra = false;
        } else if (S.hotdog) {
          if (S.hotdogSource === 'stolen' && S.stealTimer > 0) {
            prompt = 'Rendre le hot-dog au cuisinier'; promptExtra = true;
          } else {
            prompt = 'Manger le hot-dog'; promptExtra = true;
          }
        } else if (!cook || cook.dead) {
          prompt = 'Le cuisinier n’est pas là'; promptExtra = false;
        } else if (cook.cookState !== 'station') {
          prompt = 'Le cuisinier est occupé'; promptExtra = false;
        } else if (!hotdogCart.slots.some((s) => s.state === 'cooked')) {
          prompt = hotdogCart.cooking ? 'Hot-dog en préparation…' : 'Plus de hot-dogs'; promptExtra = false;
        } else if (Math.hypot(player.pos.x - cook.pos.x, player.pos.z - cook.pos.z) >= 3.6) {
          prompt = 'Approchez du comptoir'; promptExtra = false;
        } else if (S.money >= HOTDOG_COST) {
          prompt = `Acheter un hot-dog — ${HOTDOG_COST} $`; promptExtra = true;
        } else {
          prompt = 'Voler le hot-dog'; promptExtra = true;
        }
      } else if (!inV) {
        const nv = findNearestVehicle(4.2);
        S.nearVehicle = nv;
        if (nv) {
          prompt = needsWindowSmash(nv)
            ? `Casser la vitre — ${nv.name || nv.spec.name}`
            : `Steal the ${nv.name || nv.spec.name}`;
          promptExtra = true;
        }
        else if (S.hasRod && !S.swimming && findWaterCastPoint(11.2)) { prompt = 'Pêcher'; promptExtra = true; }
        else if (S.hotdog && !S.hotdogPending) { prompt = 'Manger le hot-dog'; promptExtra = true; }
        else if (nearAngler) { prompt = `Frapper le pêcheur avec ${IS_TOUCH_DEVICE ? 'PUNCH' : 'V'} pour voler sa canne`; promptExtra = false; }
      } else if (currentVehicle && !vehicleTransition && Math.abs(currentVehicle.speed) < 2.5) {
        prompt = 'Exit vehicle';
        promptExtra = true;
      }
    }
    const promptId = prompt ? `${prompt}|${promptExtra ? '1' : '0'}` : '';
    if (promptId !== hudCache.prompt) {
      if (prompt) {
        el.interactText.textContent = prompt;
        el.interactExtra.classList.toggle('hidden', !promptExtra || IS_TOUCH_DEVICE);
        if (IS_TOUCH_DEVICE) {
          let keyTxt = 'ENTER';
          if (S.fishing.active) keyTxt = S.fishing.phase === 'reel' ? 'HOLD' : 'ENTER';
          else if (inV) keyTxt = 'EXIT';
          el.interactKey.textContent = keyTxt;
        }
      }
      el.interactPrompt.classList.toggle('hidden', !prompt);
      hudCache.prompt = promptId;
    }
    const oxyShow = !!(S.swimming && !currentVehicle && !S.dead && !S.overlayOpen);
    if (oxyShow !== hudCache.oxyShow) {
      el.oxygenHud.classList.toggle('hidden', !oxyShow);
      hudCache.oxyShow = oxyShow;
    }
    if (oxyShow) {
      const drowning = S.oxygen <= 0 || S.drowning;
      const secs = drowning ? Math.ceil(player.health / DROWN_DPS) : Math.ceil(S.oxygen);
      const text = Math.max(0, secs) + 's';
      if (text !== hudCache.oxyText) { el.oxygenTime.textContent = text; hudCache.oxyText = text; }
      const pct = Math.round(drowning ? clamp(player.health, 0, 100) : clamp(S.oxygen / OXYGEN_MAX, 0, 1) * 100);
      if (pct !== hudCache.oxyWidth) { el.oxygenFill.style.width = pct + '%'; hudCache.oxyWidth = pct; }
      const state = drowning ? 'danger' : S.oxygen <= 5 ? 'low' : 'ok';
      if (state !== hudCache.oxyState) {
        el.oxygenHud.classList.toggle('low', state === 'low');
        el.oxygenHud.classList.toggle('danger', state === 'danger');
        el.oxygenName.textContent = state === 'danger' ? 'DROWNING' : 'AIR';
        hudCache.oxyState = state;
      }
    }
    if (Math.abs(S.flash - hudCache.flash) > 0.01) {
      el.damageFlash.style.opacity = clamp(S.flash, 0, 1).toFixed(2);
      hudCache.flash = S.flash;
    }
  }

  function minimapState() {
    const blips = [];
    if (mission.active) {
      const t = missions[S.missionIndex].target();
      if (t) blips.push({ x: t.x, z: t.z, type: t.type || 'mission' });
    }
    for (const c of copUnits) if (c.vehicle) blips.push({ x: c.vehicle.pos.x, z: c.vehicle.pos.z, type: 'police', phase: c.shootTimer || 0 });
    for (const e of enemies) if (!e.dead && (e.aggro || e.kind === 'officer')) blips.push({ x: e.pos.x, z: e.pos.z, type: 'enemy' });
    return {
      player: { x: player.pos.x, z: player.pos.z, heading: currentVehicle ? currentVehicle.heading : player.heading },
      cameraYaw, world, blips, time, health: player.health, armor: player.armor,
      inVehicle: !!currentVehicle, vehicles: allVehicles(),
    };
  }

  // -------------------------------------------------------------------------
  // Flow: start / pause / death / roam
  // -------------------------------------------------------------------------
  function canPlay() {
    return S.started && !S.paused && !S.dead && !S.overlayOpen;
  }

  function clearInputs() {
    keys.clear();
    pad.up = pad.down = pad.left = pad.right = false;
    syncPadJoy();
    document.querySelectorAll('.dpad-btn.active').forEach((b) => b.classList.remove('active'));
    touchFire = false; touchJump = false; touchDive = false; touchReel = false; jumpQueued = false; aimHeld = false;
    padMoveTime = 0;
    lookPointer = null; lookMoved = 0;
    document.body.classList.remove('dragging');
  }

  function startGame() {
    if (S.started) return;
    S.started = true;
    audio.init(); audio.uiClick(); audio.resume();
    el.startScreen.classList.add('leaving');
    setTimeout(() => el.startScreen.classList.add('hidden'), 750);
    el.hud.classList.remove('hidden');
    el.touchControls.classList.remove('hidden');
    document.body.classList.add('playing');
    camera.fov = 60; camera.updateProjectionMatrix();
    cameraYaw = player.heading; cameraPitch = 0.07;
    S.startDelay = 0.85; S.hintTimer = 16;
    if (el.startBtn.blur) el.startBtn.blur();
  }

  function setPaused(p) {
    if (!S.started || S.dead || S.overlayOpen) return;
    S.paused = p;
    el.pauseScreen.classList.toggle('hidden', !p);
    document.body.classList.toggle('playing', !p);
    if (p) {
      clearInputs();
      audio.updateEngine(false, 0, 0); audio.updateSiren(false, 0);
    } else {
      audio.resume();
    }
  }

  function togglePause() {
    if (!S.started || S.dead || S.overlayOpen) return;
    setPaused(!S.paused);
  }

  function toggleMute() {
    S.muted = !S.muted;
    audio.setMuted(S.muted);
    toast('AUDIO', S.muted ? 'Sound muted' : 'Sound on', 1600);
  }

  function keepRoaming() {
    if (!S.overlayOpen) return;
    S.overlayOpen = false;
    el.completeOverlay.classList.add('hidden');
    document.body.classList.add('playing');
    camera.fov = 60; camera.updateProjectionMatrix();
    cameraYaw = currentVehicle ? currentVehicle.heading : player.heading;
    cameraPitch = currentVehicle ? 0.25 : 0.07;
    audio.resume(); audio.uiClick();
  }

  // -------------------------------------------------------------------------
  // Old phone (GTA IV style candybar menu)
  // -------------------------------------------------------------------------
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function phoneClockText() {
    const totalMin = (17 * 60 + 42 + Math.floor(time * 0.4)) % (24 * 60);
    return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
  }

  function openPhone() {
    if (!canPlay() || S.phoneOpen || S.overlayOpen) return;
    if (S.fishing.active) stopFishing(true);
    if (S.eating) { S.eating = false; S.eatTimer = 0; S.eatBiteDone = false; S.eatBiteIndex = 0; }
    S.punchTimer = 0; S.punchHitDone = false; S.punchTarget = null;
    S.phoneTap = 0.22;
    S.phoneOpen = true;
    phone.view = 'home'; phone.stack = []; phone.index = 0;
    phone.dial = ''; phone.call = null; phone.message = null; phone.job = null;
    clearInputs();
    el.phoneOverlay.classList.remove('hidden');
    el.phoneOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('phone-open');
    audio.updateEngine(false, 0, 0); audio.updateSiren(false, 0);
    audio.resume(); audio.uiClick();
    renderPhone();
  }

  function closePhone() {
    if (!S.phoneOpen) return;
    S.phoneOpen = false;
    el.phoneOverlay.classList.add('hidden');
    el.phoneOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('phone-open');
    clearInputs();
    audio.uiClick();
  }

  function phoneGo(view) {
    if (view === phone.view) return;
    phone.stack.push(phone.view);
    phone.view = view;
    phone.index = 0;
    renderPhone();
  }

  function phoneBack() {
    if (!phone.stack.length) { closePhone(); return; }
    phone.view = phone.stack.pop();
    phone.index = 0;
    renderPhone();
    audio.uiClick();
  }

  function phoneCallText(name) {
    if (name === 'Little Vinny') {
      if (mission.active) {
        const m = missions[S.missionIndex];
        return `${m.title}: ${m.objective()}. Reward: $${m.reward}.`;
      }
      if (S.storyComplete) return "You're a legend on the waterfront now, my friend. Enjoy the evening — you've earned it.";
      if (S.pendingNext) {
        S.missionCooldown = Math.min(S.missionCooldown, 0.9);
        return "I'm setting up the next job right now. Stay close — details incoming.";
      }
      return "Stay close to the boardwalk. I'll have work for you soon.";
    }
    if (name === 'Liberty Cab') {
      if (!taxi || taxi._destroyed || taxi.health <= 0) {
        spawnTaxi();
        return 'Liberty Cab, 24/7. We just sent a yellow cab to the boardwalk near the pier.';
      }
      return 'Liberty Cab, 24/7. Your cab is already parked on the boardwalk. Try not to scratch the paint.';
    }
    if (name === 'LCPD Dispatch') {
      if (S.wanted > 0) return '911, what is your emergency? ... All units are already responding to your location. Please remain where you are.';
      return '911, what is your emergency? ... The Northwood Bridge? It was fully reopened, sir — the whole span is drivable. Have a good evening.';
    }
    if (name === 'Voicemail') {
      return "One new message from Little Vinny: 'Fresh off the boat, huh? Come find me by the bench on the boardwalk.'";
    }
    return 'The number you have dialed is not in service. Try the Phonebook for contacts.';
  }

  function startPhoneCall(name) {
    phone.call = { name, state: 'CONNECTED', text: phoneCallText(name) };
    phone.stack.push(phone.view);
    phone.view = 'call'; phone.index = 0;
    audio.blip();
    renderPhone();
  }

  function getLibertyDay() {
    return Math.floor((time / 60) * 0.4); // 60 real seconds = 24 in-game minutes
  }

  function trackLibertyActivity(key, amount = 1) {
    if (!S.libertyActivity || !(key in S.libertyActivity)) return;
    S.libertyActivity[key] += amount;
  }

  function publishLibertyNews(day) {
    if (S.libertyArticles.some((article) => article.day === day)) return;
    const a = S.libertyActivity;
    const stories = [];
    if (a.missionsDone) stories.push(`${a.missionsDone} mission${a.missionsDone === 1 ? '' : 's'} menée${a.missionsDone === 1 ? '' : 's'} à bien`);
    if (a.hotdogsStolen) stories.push(`${a.hotdogsStolen} vol${a.hotdogsStolen === 1 ? '' : 's'} au stand de hot-dogs`);
    if (a.hotdogsBought) stories.push(`${a.hotdogsBought} hot-dog${a.hotdogsBought === 1 ? '' : 's'} acheté${a.hotdogsBought === 1 ? '' : 's'}`);
    if (a.hotdogsEaten) stories.push(`${a.hotdogsEaten} repas terminé${a.hotdogsEaten === 1 ? '' : 's'}`);
    if (a.giantCaught) stories.push(`${a.giantCaught} silure${a.giantCaught === 1 ? '' : 's'} géant${a.giantCaught === 1 ? '' : 's'} remonté${a.giantCaught === 1 ? '' : 's'}`);
    if (a.fishCaught) stories.push(`${a.fishCaught} prise${a.fishCaught === 1 ? '' : 's'} rapportée${a.fishCaught === 1 ? '' : 's'} au quai`);
    if (a.shots) stories.push(`${a.shots} coup${a.shots === 1 ? '' : 's'} de feu enregistré${a.shots === 1 ? '' : 's'} en ville`);
    if (a.deaths) stories.push(`${a.deaths} avertissement${a.deaths === 1 ? '' : 's'} mortel${a.deaths === 1 ? '' : 's'} pour le protagoniste`);

    const body = stories.length
      ? `Édition du jour ${day + 1}. Les autorités locales confirment : ${stories.join(', ')} ont rythmé cette journée sur le waterfront. Nouvelles vérifications attendues dès demain.`
      : `Édition du jour ${day + 1}. Une journée relativement calme sur le waterfront. Les habitants ont toutefois signalé une présence inhabituelle près des quais — notre équipe poursuit ses vérifications.`;

    S.libertyArticles.unshift({ day, title: `Liberty News — Jour ${day + 1}`, from: 'Liberty News', time: day === S.libertyDay ? 'TODAY' : `J${day + 1}`, badge: day === S.libertyDay ? 'NEW' : 'READ', body });

    const headline = a.missionsDone ? `${a.missionsDone} MISSION${a.missionsDone === 1 ? '' : 'S'} ACCOMPLIE${a.missionsDone === 1 ? '' : 'S'}`
      : a.hotdogsStolen ? 'VOL AU STAND DE HOT-DOGS'
      : a.hotdogsBought ? 'HOT-DOGS EN VOGUE'
      : a.hotdogsEaten ? 'LE REPAS DU JOUR'
      : a.giantCaught ? 'SILURE GÉANT PÊCHÉ'
      : a.fishCaught ? 'ACTIVITÉ AU QUAI'
      : a.shots ? 'COUPS DE FEU EN VILLE'
      : a.deaths ? 'DRAME SUR LE WATERFRONT'
      : 'JOURNÉE CALME AU QUAI';
    world.setLibertyNews(headline, `ÉDITION DU JOUR ${day + 1}`);
  }

  function updateLibertyNews() {
    const day = getLibertyDay();
    if (day !== S.libertyDay) {
      publishLibertyNews(S.libertyDay);
      S.libertyDay = day;
      Object.keys(S.libertyActivity).forEach((key) => { S.libertyActivity[key] = 0; });
    }
  }

  function phoneMessages() {
    const list = [];
    if (mission.active) {
      const m = missions[S.missionIndex];
      list.push({ title: m.title, from: 'Little Vinny', time: 'NOW', badge: 'NEW', body: `${m.objective()}\n\nReward: $${m.reward}` });
    }
    for (let i = S.missionsDone - 1; i >= 0; i--) {
      const m = missions[i];
      if (!m) continue;
      list.push({ title: m.title, from: 'Little Vinny', time: 'READ', body: `${m.outro}\n\nReward collected: $${m.reward}` });
    }
    if (S.storyComplete) {
      list.push({ title: 'The Waterfront Is Yours', from: 'Little Vinny', time: 'NOW', badge: 'NEW', body: 'Four jobs. One golden evening. Liberty City is yours to roam. Enjoy the evening, my friend.' });
    }
    for (const article of S.libertyArticles) {
      list.push({ title: article.title, from: article.from, time: article.time, badge: article.badge, body: article.body });
    }
    if (!list.length) {
      list.push({ title: 'Welcome to Liberty City', from: 'Little Vinny', time: 'NEW', badge: 'NEW', body: 'Fresh off the boat, huh? Come find me by the bench on the boardwalk in Castle Gardens.' });
    }
    return list;
  }

  const MISSION_HINTS = [
    'Little Vinny is waiting by the bench on the Castle Gardens boardwalk, just off the promenade.',
    'A yellow Liberty Cab is parked on the boardwalk. Drive it to the auto garage on the north side of Easton.',
    'The Bohan crew is holding the loading lot by the docks in Easton. Clear them out — and watch yourself.',
    'Grab the cash at the loading lot, lose the LCPD, then meet Little Vinny back on the boardwalk.',
  ];

  function phoneItems() {
    if (phone.view === 'home') return [
      { icon: '☎', label: 'Phonebook', sub: 'Call a contact', onSelect: () => phoneGo('contacts') },
      { icon: '✉', label: 'Messages', sub: 'Text inbox', badge: String(phoneMessages().length), onSelect: () => phoneGo('messages') },
      { icon: '★', label: 'Jobs', sub: 'Mission log', badge: `${S.missionsDone}/${missions.length}`, onSelect: () => phoneGo('jobs') },
      { icon: '⚙', label: 'Settings', sub: 'Sound & phone info', onSelect: () => phoneGo('options') },
    ];
    if (phone.view === 'contacts') return [
      { icon: 'V', label: 'Little Vinny', sub: 'Jobs & hints', onSelect: () => startPhoneCall('Little Vinny') },
      { icon: 'C', label: 'Liberty Cab', sub: 'Request a cab', onSelect: () => startPhoneCall('Liberty Cab') },
      { icon: '9', label: 'LCPD Dispatch', sub: 'Emergency line', onSelect: () => startPhoneCall('LCPD Dispatch') },
      { icon: '✉', label: 'Voicemail', sub: 'Speed dial 1', onSelect: () => startPhoneCall('Voicemail') },
    ];
    if (phone.view === 'messages') {
      return phoneMessages().map((m) => ({
        icon: '✉', label: m.title, sub: `From ${m.from} · ${m.time}`, badge: m.badge || '',
        onSelect: () => { phone.message = m; phoneGo('message'); },
      }));
    }
    if (phone.view === 'message') return [
      { icon: '↩', label: 'Back', sub: 'Inbox', onSelect: () => phoneBack() },
      { icon: '☎', label: 'Call Little Vinny', sub: 'Jobs & hints', onSelect: () => startPhoneCall('Little Vinny') },
    ];
    if (phone.view === 'jobs') {
      return missions.map((m, i) => {
        const done = S.storyComplete || i < S.missionsDone;
        const active = mission.active && i === S.missionIndex;
        const nextIndex = S.pendingNext ? S.nextMissionIndex : S.missionIndex;
        const status = done ? 'DONE' : active ? 'ACTIVE' : (i === nextIndex ? 'NEXT' : 'LOCKED');
        return {
          icon: done ? '✓' : active ? '▶' : i + 1,
          label: m.title, sub: `Mission ${i + 1} · $${m.reward}`, badge: status,
          onSelect: () => {
            let body;
            if (done) body = m.outro;
            else if (active) body = m.objective();
            else if (status === 'NEXT') body = MISSION_HINTS[i] || 'Details incoming from Little Vinny.';
            else body = 'Locked. Finish the current job first — Little Vinny will be in touch.';
            phone.job = { title: m.title, status, reward: m.reward, body };
            phoneGo('job');
          },
        };
      });
    }
    if (phone.view === 'job') return [
      { icon: '↩', label: 'Back', sub: 'Mission log', onSelect: () => phoneBack() },
      { icon: '☎', label: 'Call Little Vinny', sub: 'Jobs & hints', onSelect: () => startPhoneCall('Little Vinny') },
    ];
    if (phone.view === 'options') return [
      { icon: '♪', label: `Sound: ${S.muted ? 'Off' : 'On'}`, sub: S.muted ? 'Enable game audio' : 'Mute game audio', onSelect: () => { toggleMute(); renderPhone(); } },
      { icon: '#', label: `Keypad tones: ${phone.tones ? 'On' : 'Off'}`, sub: 'DTMF feedback', onSelect: () => { phone.tones = !phone.tones; audio.blip(); renderPhone(); } },
      { icon: 'i', label: 'About phone', sub: 'Badger M2 · 2007', onSelect: () => phoneGo('about') },
      { icon: '⏻', label: 'Close phone', sub: 'Back to Liberty City', onSelect: closePhone },
    ];
    if (phone.view === 'about') return [
      { icon: '↩', label: 'Back', sub: 'Settings', onSelect: () => phoneBack() },
    ];
    if (phone.view === 'dial') {
      if (!phone.dial) return [
        { icon: '1', label: 'Voicemail', sub: 'Speed dial 1', onSelect: () => { phone.dial = '1'; renderPhone(); } },
        { icon: '↩', label: 'Back', sub: 'Menu', onSelect: () => phoneBack() },
      ];
      return [
        { icon: '✆', label: `Call ${phone.dial}`, sub: 'Place call', onSelect: () => {
          phone.call = { name: phone.dial, state: 'CALLING', text: phone.dial === '1' ? phoneCallText('Voicemail') : 'The number you have dialed is not in service. Try the Phonebook for contacts.' };
          phone.stack = []; phone.view = 'call'; phone.index = 0; audio.blip(); renderPhone();
        } },
        { icon: '⌫', label: 'Delete last digit', sub: 'Edit number', onSelect: () => { phone.dial = phone.dial.slice(0, -1); renderPhone(); } },
        { icon: '✕', label: 'Clear', sub: 'Erase number', onSelect: () => { phone.dial = ''; renderPhone(); } },
        { icon: '↩', label: 'Back', sub: 'Menu', onSelect: () => phoneBack() },
      ];
    }
    if (phone.view === 'call') return [
      { icon: '✆', label: 'End call', sub: 'Hang up', onSelect: () => { phone.call = null; phone.stack = []; phone.view = 'home'; phone.index = 0; audio.uiClick(); renderPhone(); } },
    ];
    return [];
  }

  function phoneKey(key) {
    if (!/^[0-9*#]$/.test(key)) return;
    if (phone.view === 'call') return;
    if (phone.tones) audio.phoneKey(key);
    if (phone.view !== 'dial') {
      phone.stack.push(phone.view);
      phone.view = 'dial';
      phone.index = 0;
      phone.dial = '';
    }
    if (phone.dial.length < 16) phone.dial += key;
    S.phoneTap = 0.22;
    renderPhone();
  }

  function phoneNavigate(delta) {
    const n = phoneItems().length;
    if (!n) return;
    phone.index = (phone.index + delta + n) % n;
    S.phoneTap = 0.22;
    audio.tone(780, 0.03, 'square', 0.022);
    renderPhone();
  }

  function phoneSelect() {
    const items = phoneItems();
    const item = items[phone.index];
    if (!item) return;
    S.phoneTap = 0.22;
    audio.uiClick();
    item.onSelect();
  }

  function renderPhone() {
    if (!S.phoneOpen) return;
    const items = phoneItems();
    phone.index = clamp(phone.index, 0, Math.max(0, items.length - 1));
    let title = 'MENU';
    let extra = '';
    if (phone.view === 'home') title = 'MENU';
    else if (phone.view === 'contacts') title = 'PHONEBOOK';
    else if (phone.view === 'messages') title = 'MESSAGES';
    else if (phone.view === 'message' && phone.message) {
      title = 'MESSAGE';
      const m = phone.message;
      extra = `<div class="phone-message-meta">FROM: ${escapeHtml(m.from)} · ${escapeHtml(m.time)}</div><div class="phone-message-body">${escapeHtml(m.body)}</div>`;
    }
    else if (phone.view === 'jobs') title = 'JOBS';
    else if (phone.view === 'job' && phone.job) {
      title = 'JOB';
      const j = phone.job;
      extra = `<div class="phone-message-meta">${escapeHtml(j.title)} · ${escapeHtml(j.status)} · $${j.reward}</div><div class="phone-message-body">${escapeHtml(j.body)}</div>`;
    }
    else if (phone.view === 'options') title = 'SETTINGS';
    else if (phone.view === 'about') {
      title = 'ABOUT PHONE';
      extra = `<div class="phone-message-meta">BADGER M2 · 2007</div><div class="phone-message-body">A sturdy little candybar phone from Liberty City's favourite carrier. Signal bars not guaranteed underground, in tunnels, or on the far side of the Northwood Bridge.\n\nSnake? Snake! SNAAAAKE!</div>`;
    }
    else if (phone.view === 'dial') title = phone.dial ? `DIAL · ${phone.dial}` : 'DIAL';
    else if (phone.view === 'call' && phone.call) {
      title = 'CALL';
      const c = phone.call;
      const initials = c.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '??';
      extra = `<div class="phone-call-head">
        <div class="phone-call-avatar">${escapeHtml(initials)}</div>
        <div class="phone-call-meta">
          <div class="phone-call-name">${escapeHtml(c.name)} <span class="call-wave"><i></i><i></i><i></i><i></i></span></div>
          <div class="phone-call-state">${escapeHtml(c.state)} · ${phoneClockText()}</div>
        </div>
      </div>
      <div class="phone-call-text">${escapeHtml(c.text)}</div>`;
    }
    if (phone.view === 'dial' && phone.dial) extra = `<div class="phone-dial-number">${escapeHtml(phone.dial)}</div>`;
    el.phoneTitle.textContent = title;
    const rows = items.map((it, i) => `<button type="button" class="phone-item${i === phone.index ? ' selected' : ''}" data-phone-index="${i}">
      <span class="pi-icon">${escapeHtml(it.icon || '•')}</span>
      <span class="pi-text"><span class="pi-label">${escapeHtml(it.label)}</span>${it.sub ? `<span class="pi-sub">${escapeHtml(it.sub)}</span>` : ''}</span>
      ${it.badge ? `<span class="pi-badge">${escapeHtml(it.badge)}</span>` : ''}
    </button>`).join('');
    el.phoneContent.innerHTML = extra + rows;
    const sel = el.phoneContent.querySelector('.phone-item.selected');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
    const softL = phone.view === 'home' ? 'EXIT' : 'BACK';
    const softR = items.length ? 'SELECT' : '';
    el.phoneSoftLeft.textContent = softL;
    el.phoneSoftRight.textContent = softR;
    el.phoneLeft.textContent = softL;
    el.phoneRight.textContent = softR;
    el.phoneClock.textContent = phoneClockText();
  }

  function updateDead(dt) {
    S.deathTimer -= dt;
    S.flash = Math.max(0, S.flash - dt * 1.8);
    if (S.pendingNext) S.missionCooldown -= dt;
    if (S.deathTimer <= 0) respawn();
  }

  function updatePlaying(dt) {
    if (S.startDelay > 0) {
      S.startDelay -= dt;
      if (S.startDelay <= 0) { S.missionIndex = 0; startMission(0); }
    }
    if (S.hintTimer > 0) {
      S.hintTimer -= dt;
      if (S.hintTimer <= 0 && !S.hintFaded) { S.hintFaded = true; el.hintBar.classList.add('fade'); }
    }
    updateVehicleTransition(dt);
    for (const v of allVehicles()) updateVehicleParts(v, dt);
    if (S.phoneTap > 0) S.phoneTap = Math.max(0, S.phoneTap - dt);
    if (S.phoneOpen) {
      const pt = phoneClockText();
      if (el.phoneClock.textContent !== pt) el.phoneClock.textContent = pt;
    }
    if (currentVehicle) updateCurrentVehicle(dt); else updatePlayer(dt);
    if (S.dead) return;
    if (currentVehicle && player.inVehicle) {
      animateSeated(player.human, {
        dt, time, steer: currentVehicle.steerVisual,
        speed: currentVehicle.speed, jolt: currentVehicle.impact,
      });
    }
    applyPlayerPhonePose(dt);
    updateOxygen(dt);
    if (S.dead) return;
    updateCops(dt);
    updateEnemies(dt);
    if (S.dead) return;
    updateWanted(dt);
    updateMissions(dt);
    updateAmbient(dt);
    updateCamera(dt);
  }

  // -------------------------------------------------------------------------
  // Input: keyboard / mouse / touch
  // -------------------------------------------------------------------------
  // Boutons tactiles : gère Pointer Events ET Touch Events (anciens navigateurs
  // mobiles), sans capture fragile, plus un temps de maintien minimum pour
  // qu'un appui rapide soit toujours pris en compte même à bas framerate.
  function bindHoldButton(btn, down, up, minHold = 0) {
    if (!btn) return;
    let held = false, activePointer = null, downAt = 0, releaseTimer = null, suppressClickUntil = 0;
    const start = (e) => {
      if (!canPlay()) return;
      suppressClickUntil = performance.now() + 600;
      if (releaseTimer) {
        // Ré-appui pendant le délai de relâchement : on prolonge l'appui.
        clearTimeout(releaseTimer); releaseTimer = null;
        held = true; downAt = performance.now();
        btn.classList.add('active');
        return;
      }
      held = true; downAt = performance.now();
      btn.classList.add('active');
      down(e);
    };
    const stop = () => {
      if (!held) return;
      held = false;
      suppressClickUntil = performance.now() + 600;
      btn.classList.remove('active');
      const finish = () => { releaseTimer = null; if (up) up(); };
      const remain = minHold - (performance.now() - downAt);
      if (remain > 0) {
        if (releaseTimer) clearTimeout(releaseTimer);
        releaseTimer = setTimeout(finish, remain);
      } else {
        finish();
      }
    };

    if (window.PointerEvent) {
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        activePointer = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        start(e);
      });
      const endPointer = (e) => {
        if (activePointer === null || e.pointerId !== activePointer) return;
        activePointer = null;
        stop();
      };
      btn.addEventListener('pointerup', endPointer);
      btn.addEventListener('pointercancel', endPointer);
      // Filet de sécurité si l'événement de fin est perdu (changement d'onglet, etc.).
      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);
    } else {
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault(); e.stopPropagation(); start(e);
      }, { passive: false });
      const endTouch = (e) => { e.preventDefault(); stop(); };
      btn.addEventListener('touchend', endTouch, { passive: false });
      btn.addEventListener('touchcancel', endTouch, { passive: false });
      btn.addEventListener('mousedown', (e) => { e.preventDefault(); start(e); });
      window.addEventListener('mouseup', () => { if (held) stop(); });
    }
    // Filet de sécurité : si le navigateur ne délivre que des événements click
    // (WebView limitée, accessibilité...), un appui déclenche une courte action.
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (performance.now() < suppressClickUntil || !canPlay()) return;
      suppressClickUntil = performance.now() + 600;
      btn.classList.add('active');
      down(e);
      const dur = minHold || 120;
      setTimeout(() => { btn.classList.remove('active'); if (up) up(); }, dur);
    });
    // Empêche le menu contextuel / la sélection lors d'un appui long.
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // Boutons directionnels mobiles (marche, nage, conduite).
  const MOVE_HOLD_MS = 240;
  bindHoldButton(el.moveUp, () => { pad.up = true; syncPadJoy(); }, () => { pad.up = false; syncPadJoy(); }, MOVE_HOLD_MS);
  bindHoldButton(el.moveDown, () => { pad.down = true; syncPadJoy(); }, () => { pad.down = false; syncPadJoy(); }, MOVE_HOLD_MS);
  bindHoldButton(el.moveLeft, () => { pad.left = true; syncPadJoy(); }, () => { pad.left = false; syncPadJoy(); }, MOVE_HOLD_MS);
  bindHoldButton(el.moveRight, () => { pad.right = true; syncPadJoy(); }, () => { pad.right = false; syncPadJoy(); }, MOVE_HOLD_MS);
  bindHoldButton(el.btnFire, () => {
    if (currentVehicle) audio.horn();
    else if (S.swimming) touchDive = true;
    else touchFire = true;
  }, () => { touchFire = false; touchDive = false; }, 160);
  bindHoldButton(el.btnJump, () => {
    touchJump = true;
    if (!currentVehicle && !S.swimming) jumpQueued = true;
  }, () => { touchJump = false; }, 200);
  bindHoldButton(el.btnEnter, () => {
    if (S.fishing.active) {
      const phase = S.fishing.phase;
      if (phase === 'bite') { interactFishing(); touchReel = true; }
      else if (phase === 'reel') { touchReel = true; }
      else if (phase === 'wait' || phase === 'cast') { interactFishing(); }
      else { interact(); }
    } else {
      interact();
    }
  }, () => { touchReel = false; }, 0);
  // Phone toggle uses a normal click so opening the overlay cannot receive a
  // ghost click from the finger lifting off this button.
  el.btnPhone.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (S.phoneOpen) closePhone(); else openPhone();
  });
  bindHoldButton(el.btnPunch, () => { startPunch(); }, null, 120);
  bindHoldButton(el.btnReload, () => { startReload(); }, null, 120);

  // Phone UI pointer controls
  el.phoneLeft.addEventListener('click', () => {
    if (!S.phoneOpen) return;
    if (phone.view === 'home') closePhone(); else phoneBack();
  });
  el.phoneRight.addEventListener('click', () => { if (S.phoneOpen) phoneSelect(); });
  el.phoneKeypad.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('[data-key]') : null;
    if (btn && S.phoneOpen) phoneKey(btn.dataset.key);
  });
  el.phoneContent.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('[data-phone-index]') : null;
    if (!btn || !S.phoneOpen) return;
    phone.index = Number(btn.dataset.phoneIndex) || 0;
    phoneSelect();
  });
  document.querySelectorAll('[data-phone-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!S.phoneOpen) return;
      const nav = btn.dataset.phoneNav;
      if (nav === 'up') phoneNavigate(-1);
      else if (nav === 'down') phoneNavigate(1);
      else if (nav === 'left') { if (phone.view === 'home') closePhone(); else phoneBack(); }
      else phoneSelect();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!S.started) {
      if (e.code === 'Enter' && !e.repeat) startGame();
      return;
    }
    if (S.phoneOpen) {
      e.preventDefault();
      if (e.code === 'Tab' || e.code === 'KeyQ') { closePhone(); return; }
      if (e.repeat && !['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) return;
      if (e.code === 'Escape') phoneBack();
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') phoneNavigate(-1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') phoneNavigate(1);
      else if (e.code === 'ArrowLeft') { if (phone.view === 'home') closePhone(); else phoneBack(); }
      else if (e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') phoneSelect();
      else if (e.code === 'Backspace') {
        if (phone.view === 'dial' && phone.dial) { phone.dial = phone.dial.slice(0, -1); renderPhone(); }
        else if (phone.view !== 'home') phoneBack();
      } else {
        const dm = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
        if (dm) phoneKey(dm[1]);
      }
      return;
    }
    if (e.code === 'Tab') { e.preventDefault(); openPhone(); return; }
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE') interact();
    else if (e.code === 'KeyV') startPunch();
    else if (e.code === 'KeyQ') openPhone();
    else if (e.code === 'KeyT') toggleCarPart('trunk');
    else if (e.code === 'KeyG') toggleCarPart('hood');
    else if (e.code === 'KeyR') startReload();
    else if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyH') { if (currentVehicle && canPlay()) audio.horn(); }
    else if (e.code === 'Space') { if (!currentVehicle) jumpQueued = true; }
    else if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); aimHeld = false; lookMoved = 999; });

  el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  el.canvas.addEventListener('pointerdown', (e) => {
    if (!canPlay()) return;
    if (e.pointerType === 'mouse' && e.button === 2) { aimHeld = true; return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (lookPointer !== null) return;
    lookPointer = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY;
    lookMoved = 0; lookIsMouse = e.pointerType === 'mouse'; lookButton = e.button;
    try { el.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    document.body.classList.add('dragging');
  });
  el.canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPointer) return;
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    lookMoved += Math.abs(dx) + Math.abs(dy);
    cameraYaw += dx * 0.0042;
    cameraPitch = clamp(cameraPitch + dy * 0.0032, S.swimming ? -1.15 : -0.32, S.swimming ? 1.15 : 0.82);
    if (currentVehicle) vehicleCamHold = 1.4;
  });
  function endLook(e) {
    if (e.pointerId !== lookPointer) return;
    const wasClick = lookIsMouse && lookButton === 0 && lookMoved < 6 && e.type === 'pointerup';
    lookPointer = null; lookMoved = 0;
    document.body.classList.remove('dragging');
    if (wasClick && canPlay() && !currentVehicle) { S.shootTimer = 0; fireWeapon(); }
  }
  el.canvas.addEventListener('pointerup', endLook);
  el.canvas.addEventListener('pointercancel', endLook);
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 2) aimHeld = false; });

  el.startBtn.addEventListener('click', startGame);
  el.pauseBtn.addEventListener('click', togglePause);
  el.resumeBtn.addEventListener('click', () => setPaused(false));
  el.restartBtn.addEventListener('click', () => window.location.reload());
  el.completeRestartBtn.addEventListener('click', () => window.location.reload());
  el.roamBtn.addEventListener('click', keepRoaming);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.started && !S.overlayOpen && !S.dead) setPaused(true);
  });

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    maxDpr = Math.min(window.devicePixelRatio || 1, IS_TOUCH_DEVICE ? 1.15 : 1.25);
    renderDpr = Math.min(renderDpr, maxDpr);
    renderer.setPixelRatio(renderDpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    minimap.resize();
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

  // -------------------------------------------------------------------------
  // Main loop
  // -------------------------------------------------------------------------
  camera.fov = 55;
  camera.updateProjectionMatrix();
  clock.start();

  let perfElapsed = 0, perfFrames = 0, shadowTick = 0, minimapAccum = 1;
  const SHADOW_INTERVAL = IS_TOUCH_DEVICE ? 3 : 2;
  const MINIMAP_INTERVAL = IS_TOUCH_DEVICE ? 1 / 15 : 1 / 30;

  function frame() {
    requestAnimationFrame(frame);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    if (!S.paused) {
      // Adaptive resolution: step the internal pixel ratio down when frames run
      // long, and back up once the scene is comfortably smooth again.
      if (rawDt > 0 && rawDt < 0.25) {
        perfElapsed += rawDt; perfFrames++;
        if (perfFrames >= 40) {
          const avg = perfElapsed / perfFrames;
          if (avg > 0.026 && renderDpr > 0.68) {
            renderDpr = Math.max(0.68, renderDpr - 0.12);
            renderer.setPixelRatio(renderDpr);
          } else if (avg < 0.0175 && renderDpr < maxDpr) {
            renderDpr = Math.min(maxDpr, renderDpr + 0.05);
            renderer.setPixelRatio(renderDpr);
          }
          perfElapsed = 0; perfFrames = 0;
        }
      }
      time += dt;
      if (S.started) {
        updateSinkingVehicles(dt);
        updateLibertyNews();
      }
      if (!S.started) {
        updateIdleCamera();
        updateAmbient(dt);
      } else if (S.overlayOpen) {
        updateOrbitCamera();
        updateAmbient(dt);
      } else if (S.dead) {
        updateDead(dt);
        updateEnemies(dt);
        updateCops(dt);
        updateAmbient(dt);
        updateCamera(dt);
      } else {
        updatePlaying(dt);
      }
      updateTransients(dt);
      updateGlassBursts(dt);
      world.update(dt, time, camera, S.started ? player.pos : null);
      const camUnder = S.started && !S.overlayOpen && camera.position.y < world.WATER_LEVEL - 0.03;
      world.setUnderwater(camUnder);
      if (S.underwater !== camUnder) {
        S.underwater = camUnder;
        document.body.classList.toggle('underwater', camUnder);
      }
      ocean.update(dt, time, S.started && !S.overlayOpen ? player.pos : camera.position, camUnder);
      audio.updateEngine(
        !!currentVehicle && S.started && !S.dead && !S.overlayOpen && !S.paused,
        currentVehicle ? Math.abs(currentVehicle.speed) / currentVehicle.spec.maxSpeed : 0,
        S.throttleSmoothed,
      );
      audio.updateSiren(S.started && S.sirenActive && !S.dead && !S.overlayOpen, S.sirenProx);
    }
    shadowTick++;
    if (shadowTick % SHADOW_INTERVAL === 0) renderer.shadowMap.needsUpdate = true;
    updateTracers(dt);
    if (S.started) {
      updateHud();
      minimapAccum += dt;
      if (minimapAccum >= MINIMAP_INTERVAL) { minimapAccum = 0; minimap.draw(minimapState()); }
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // Debug / automation hooks (harmless in production)
  window.__LC = {
    S, player, world, ocean, missions, mission, camera, scene, THREE,
    get currentVehicle() { return currentVehicle; },
    get taxi() { return taxi; },
    get enemies() { return enemies; },
    get peds() { return peds; },
    get hotdogCart() { return hotdogCart; },
    get parked() { return parked; },
    get traffic() { return traffic; },
    get sinkingVehicles() { return sinkingVehicles; },
    get copUnits() { return copUnits; },
    enterVehicle, exitVehicle, fireWeapon, addWanted, spawnCop, spawnEnemy, startMission,
    punch: startPunch, startFishing, stopFishing, interactFishing, pickUpRod, setPlayerRodMount,
    get rodPickups() { return rodPickups; },
    giveRod() { S.hasRod = true; setPlayerRodMount(false); },
    forceBite() {
      if (!S.fishing.active) return false;
      S.fishing.phase = 'bite'; S.fishing.biteWindow = 8; S.fishing.timer = 8;
      S.fishing.castResult = rollCatch();
      return S.fishing.castResult;
    },
    debugCatch(giant = false) {
      if (!S.fishing.active) return false;
      const spec = giant ? { name: GIANT_FISH.name, length: GIANT_FISH.length, color: GIANT_FISH.color, belly: GIANT_FISH.belly, top: GIANT_FISH.top, giant: true, weightVal: 42.5 } : rollCatch();
      if (!giant) spec.giant = false;
      S.fishing.castResult = spec;
      S.fishing.phase = 'catch'; S.fishing.catchTimer = 0; S.fishing.giant = !!spec.giant; S.fishing.caught = true;
      spawnCatchFish(spec);
      if (spec.giant) { S.giantCaught++; toast('Prise légendaire', `${spec.name} ! ${spec.length.toFixed(2)} m · ${spec.weightVal.toFixed(1)} kg — SILURE GÉANT !`, 5200); }
      else { toast('Prise', `${spec.name} · ${spec.weightVal.toFixed(2)} kg · ${spec.length.toFixed(2)} m`, 3000); }
      S.fishCaught++;
      return spec;
    },
    completeMission, failMission, startGame, setPaused, togglePause,
    openPhone, closePhone, toggleCarPart, phone,
    get vehicleTransition() { return vehicleTransition; },
    setCamera(yaw, pitch) { cameraYaw = yaw; if (pitch !== undefined) cameraPitch = pitch; },
    getCamera() { return { yaw: cameraYaw, pitch: cameraPitch }; },
    teleport(x, z, heading) {
      player.pos.set(x, world.groundHeightAt(x, z), z);
      if (heading !== undefined) player.heading = heading;
      if (currentVehicle) { currentVehicle.pos.set(x, world.groundHeightAt(x, z), z); if (heading !== undefined) currentVehicle.heading = heading; }
    },
  };
}
