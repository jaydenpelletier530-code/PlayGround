import * as THREE from 'three';
import { createWorld, groundHeight, pathCenterX } from './world.js';
import {
  PLAYER_CONFIG, RIVAL_ROSTER, Snake, FoodSystem, EffectSystem,
} from './entities.js';
import { AudioEngine } from './audio.js';
import {
  TAU, PLAY_RADIUS, clamp, clamp01, lerp, damp, angleDelta, formatScore, formatTime,
} from './utils.js';

/* ==========================================================================
   Constantes de jeu
   ========================================================================== */

const KILL_TARGET = 5;
const RIVAL_SLOTS = 5;
const DASH_COST = 36;
const DASH_DURATION = 0.85;
const ENERGY_REGEN = 14.5;
const GROWTH_PER_RING = 2;
const BEST_KEY = 'serpentis3d.best';
const SOUND_KEY = 'serpentis3d.sound';
const INITIAL_RIVALS = ['vipere', 'mamba', 'boa', 'cobra', 'vouivre'];
const BENCH_RIVALS = ['naga', 'anaconda', 'basilic'];
const STATES = ['title', 'playing', 'paused', 'victory', 'dead'];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

const RANKS = [
  { min: 0, name: 'Naga naissant' },
  { min: 22, name: 'Naga rampant' },
  { min: 32, name: 'Naga écailleux' },
  { min: 44, name: 'Naga redoutable' },
  { min: 56, name: 'Grand Naga' },
  { min: 68, name: 'Naga légendaire' },
];

const rankFor = (segments) => {
  let rank = RANKS[0];
  for (const r of RANKS) if (segments >= r.min) rank = r;
  return rank;
};

/* ==========================================================================
   Références DOM
   ========================================================================== */

const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const loadingEl = $('loading');
const loadingError = $('loading-error');
const hudEl = $('hud');
const labelsEl = $('labels');
const floatEl = $('float-layer');
const feedEl = $('feed');
const bannerEl = $('banner');
const bannerKicker = $('banner-kicker');
const bannerTitle = $('banner-title');
const bannerSub = $('banner-sub');
const tipEl = $('tip');
const tipText = $('tip-text');
const boundaryEl = $('boundary-warning');
const damageFlash = $('damage-flash');
const touchUi = $('touch-ui');
const joystick = $('joystick');
const joystickKnob = $('joystick-knob');
const dashBtn = $('btn-dash');
const pauseBtn = $('btn-pause');
const soundBtn = $('btn-sound');
const playBtn = $('btn-play');
const titleBest = $('title-best');
const screenPause = $('screen-pause');
const screenEnd = $('screen-end');
const scoreEl = $('score');
const comboEl = $('combo');
const killCountEl = $('kill-count');
const killPips = Array.from(document.querySelectorAll('#kill-pips .pip'));
const objectiveRing = $('objective-ring-fill');
const objectiveSub = $('objective-sub');
const rankEl = $('player-rank');
const lengthEl = $('length-val');
const hpFill = $('hp-fill');
const hpText = $('hp-text');
const energyFill = $('energy-fill');
const energyText = $('energy-text');
const statusCard = document.querySelector('.status-card');
const endKicker = $('end-kicker');
const endTitle = $('end-title');
const endDesc = $('end-desc');
const endScore = $('end-score');
const endKills = $('end-kills');
const endLength = $('end-length');
const endTime = $('end-time');
const endRecord = $('end-record');
const endPrimary = $('btn-end-primary');
const endSecondary = $('btn-end-secondary');
const minimap = $('minimap');
const mctx = minimap.getContext('2d');

/* ==========================================================================
   Préférences persistantes & détection de matériel
   ========================================================================== */

function readNumber(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    const n = parseInt(raw ?? '', 10);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

function writePref(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch { /* stockage indisponible */ }
}

let best = Math.max(0, readNumber(BEST_KEY, 0));
let soundOn = readNumber(SOUND_KEY, 1) !== 0;

const params = new URLSearchParams(window.location.search);
const isLikelyMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820;

/** Détecte les rendus logiciels (llvmpipe, SwiftShader…) pour adapter les réglages. */
function detectSoftwareGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

const softwareGL = detectSoftwareGL();
const requestedQuality = params.get('quality');
const quality = ['high', 'low', 'lite'].includes(requestedQuality)
  ? requestedQuality
  : (softwareGL ? 'lite' : (isLikelyMobile ? 'low' : 'high'));
const PIXEL_RATIO_CAP = quality === 'lite' ? 0.64 : quality === 'low' ? 1.15 : 1.75;
const BASE_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_CAP);
const MIN_PIXEL_RATIO = Math.min(BASE_PIXEL_RATIO, quality === 'lite' ? 0.38 : 0.6);

/* ==========================================================================
   Rendu & scène
   ========================================================================== */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality === 'high',
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
  });
} catch (error) {
  showFatalError();
  throw error;
}

let adaptivePixelRatio = BASE_PIXEL_RATIO;
renderer.setPixelRatio(adaptivePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = quality !== 'lite';
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / Math.max(1, window.innerHeight), 0.12, 920);
camera.position.set(22, 13, 22);

const world = createWorld(scene, renderer, quality);
const audio = new AudioEngine();
audio.setEnabled(soundOn);

/* ==========================================================================
   Entités
   ========================================================================== */

const player = new Snake({
  scene,
  config: PLAYER_CONFIG,
  isPlayer: true,
  glowTexture: world.glowTex,
});

const rivalPool = RIVAL_ROSTER.map((config) => {
  const snake = new Snake({ scene, config, isPlayer: false, glowTexture: world.glowTex });
  snake._config = config;
  snake._tag = null;
  snake._stun = 0;
  snake._playerBiteCd = 0;
  snake.setDead();
  return snake;
});

const rivalById = new Map(rivalPool.map((rival) => [rival.id, rival]));

/** Crée l'étiquette DOM flottante d'un rival. */
function createRivalTag(rival) {
  const el = document.createElement('div');
  el.className = 'rival-tag';

  const head = document.createElement('div');
  head.className = 'rival-tag-head';
  const dot = document.createElement('span');
  dot.className = 'rival-tag-dot';
  dot.style.background = rival._config.color;
  dot.style.color = rival._config.color;
  const name = document.createElement('span');
  name.className = 'rival-tag-name';
  name.textContent = rival._config.name;
  const tier = document.createElement('span');
  tier.className = 'rival-tag-tier';
  tier.textContent = `Niv. ${ROMAN[rival._config.tier] || rival._config.tier}`;
  head.append(dot, name, tier);

  const hp = document.createElement('div');
  hp.className = 'rival-tag-hp';
  const fill = document.createElement('i');
  hp.appendChild(fill);

  el.append(head, hp);
  labelsEl.appendChild(el);
  rival._tag = { el, fill };
}

rivalPool.forEach(createRivalTag);

/* ==========================================================================
   Collisions douces avec le décor
   ========================================================================== */

const obstacles = [];
for (const site of world.archSites) {
  const c = Math.cos(site.rot);
  const s = Math.sin(site.rot);
  for (const localX of [-2.05, 2.05]) {
    obstacles.push({ x: site.x + localX * c, z: site.z - localX * s, r: 1.08 });
  }
}
for (const site of world.crystalSites) {
  obstacles.push({ x: site.x, z: site.z, r: 2.25 });
}

/** Écarte la tête d'un serpent des piliers de ruines et des cristaux. */
function resolveObstacles(ent) {
  let px = ent.x;
  let pz = ent.z;
  const reach = ent.radius * 0.7;
  let moved = false;
  for (let i = 0; i < obstacles.length; i += 1) {
    const o = obstacles[i];
    const dx = px - o.x;
    const dz = pz - o.z;
    const min = o.r + reach;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 0.001;
      const push = min - d;
      px += (dx / d) * push;
      pz += (dz / d) * push;
      moved = true;
    }
  }
  if (moved) {
    ent.x = px;
    ent.z = pz;
    if (ent.segX.length) {
      ent.segX[0] = px;
      ent.segZ[0] = pz;
      ent.followChain();
    }
  }
}

/** Ramène un serpent dans l'arène. */
function keepInArena(ent, limit = PLAY_RADIUS) {
  const r = Math.hypot(ent.x, ent.z);
  if (r > limit) {
    const k = limit / r;
    ent.x *= k;
    ent.z *= k;
    if (ent.segX.length) {
      ent.segX[0] = ent.x;
      ent.segZ[0] = ent.z;
      ent.followChain();
    }
  }
}

/* ==========================================================================
   État de la partie
   ========================================================================== */

let state = 'title';
let score = 0;
let kills = 0;
let combo = 1;
let comboTimer = 0;
let runTime = 0;
let visualTime = 0;
let titleTime = 0;
let titlePlayerAngle = 0.7;
let titleCameraTime = 0;
let energy = 100;
let dashTimer = 0;
let dashCooldown = 0;
let growthProgress = 0;
let rankIndex = 0;
let orbStreak = 0;
let orbStreakTimer = 0;
let hitStop = 0;
let shake = 0;
let pendingEnd = null;
let pendingEndAnnounced = false;
let lastMeatSound = -10;
let tips = { start: false, orb: false, kill: false, low: false };
let tipCurrent = null;
let tipQueue = [];
let bannerTimer = 0;
let miniTimer = 0;
let lowestHpWarned = false;

/** Emplacements des 5 rivaux actifs (rival + délai de réapparition). */
const slots = Array.from({ length: RIVAL_SLOTS }, () => ({ rival: null, respawnTimer: 0 }));
/** Rivaux en attente d'entrer en scène. */
let benchQueue = [];

function activeRivalList() {
  const list = [];
  for (const slot of slots) if (slot.rival && slot.rival.alive) list.push(slot.rival);
  return list;
}

/* ==========================================================================
   Effets & nourriture
   ========================================================================== */

const effects = new EffectSystem({
  scene,
  camera,
  renderer,
  glowTexture: world.glowTex,
});

function pushFeed(title, text, type = '') {
  const item = document.createElement('div');
  item.className = `feed-item${type ? ` ${type}` : ''}`;
  const dot = document.createElement('span');
  dot.className = 'feed-dot';
  const color = type === 'warn' ? '#ff7868' : type === 'sap' ? '#5ff5d0' : '#ffe08a';
  dot.style.background = color;
  dot.style.color = color;
  const wrap = document.createElement('div');
  wrap.className = 'feed-text';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = text;
  wrap.append(strong, span);
  item.append(dot, wrap);
  feedEl.appendChild(item);
  while (feedEl.children.length > 4) feedEl.firstChild.remove();
  window.setTimeout(() => {
    item.classList.add('out');
    window.setTimeout(() => item.remove(), 480);
  }, 4000);
}

function showBanner(kicker, title, sub, duration = 2400) {
  bannerKicker.textContent = kicker;
  bannerTitle.textContent = title;
  bannerSub.textContent = sub;
  bannerEl.classList.remove('show');
  // Force le navigateur à redémarrer la transition si une bannière est déjà affichée.
  void bannerEl.offsetWidth;
  bannerEl.classList.add('show');
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), duration);
}

function hideBanner() {
  window.clearTimeout(bannerTimer);
  bannerEl.classList.remove('show');
}

function showTip(html, duration = 5.5) {
  if (tipCurrent) return false;
  tipText.innerHTML = html;
  tipEl.classList.add('show');
  tipCurrent = { until: runTime + duration };
  return true;
}

function hideTip() {
  tipEl.classList.remove('show');
  tipCurrent = null;
}

const _proj = new THREE.Vector3();
function projectToScreen(x, y, z, out) {
  _proj.set(x, y, z).project(camera);
  out.x = (_proj.x * 0.5 + 0.5) * window.innerWidth;
  out.y = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
  out.visible = _proj.z > -1 && _proj.z < 1
    && out.x > -80 && out.x < window.innerWidth + 80
    && out.y > -60 && out.y < window.innerHeight + 60;
  return out;
}

const _screen = { x: 0, y: 0, visible: false };

function floatText(x, y, z, text, type = 'score') {
  projectToScreen(x, y, z, _screen);
  if (!_screen.visible) return;
  const el = document.createElement('div');
  el.className = `float-text${type ? ` ${type}` : ''}`;
  el.textContent = text;
  el.style.left = `${_screen.x}px`;
  el.style.top = `${_screen.y}px`;
  floatEl.appendChild(el);
  while (floatEl.children.length > 28) floatEl.firstChild.remove();
  window.setTimeout(() => el.remove(), 1150);
}

function flashDamage() {
  damageFlash.classList.remove('hit');
  void damageFlash.offsetWidth;
  damageFlash.classList.add('hit');
}

const food = new FoodSystem({
  scene,
  rng: Math.random,
  quality,
  sparkTexture: world.sparkTex,
  glowTexture: world.glowTex,
  onOrb: handleOrb,
  onMeat: handleMeat,
});

/* ==========================================================================
   Croissance, score et collecte
   ========================================================================== */

function addGrowth(amount, silent = false) {
  let added = 0;
  growthProgress += amount;
  while (growthProgress >= GROWTH_PER_RING) {
    growthProgress -= GROWTH_PER_RING;
    if (player.addSegments(1) > 0) {
      player.maxHealth += 3;
      player.heal(1.5);
      added += 1;
    } else {
      growthProgress = 0;
      break;
    }
  }
  if (added > 0) {
    const rank = rankFor(player.segmentCount);
    if (rank.name !== RANKS[rankIndex].name) {
      const prevName = RANKS[rankIndex].name;
      rankIndex = RANKS.findIndex((r) => r.name === rank.name);
      if (!silent) {
        pushFeed('Nouveau rang', `${prevName} → ${rank.name}`);
        audio.orb(9, true);
        const gy = groundHeight(player.x, player.z);
        effects.spawnRing(player.x, gy + 0.25, player.z, '#ffe08a', { life: 0.9, from: 0.8, to: 7.5, alpha: 0.8 });
        effects.spawnRing(player.x, gy + 0.25, player.z, '#5ff5d0', { life: 0.7, from: 0.5, to: 5, alpha: 0.65 });
        effects.burst(player.x, gy + 1.2, player.z, {
          count: 26, colors: ['#ffe08a', '#5ff5d0', '#ffffff'], speedMin: 2, speedMax: 6, up: 3, life: 0.9, size: 0.28, radius: 0.7,
        });
        floatText(player.x, gy + 2.6, player.z, rank.name.toUpperCase(), 'score');
      }
    }
  }
}

function handleOrb(data) {
  if (state !== 'playing' || pendingEnd) return;
  score += data.score;
  player.heal(data.heal);
  orbStreakTimer = 2.6;
  orbStreak = Math.min(9, orbStreak + 1);
  audio.orb(orbStreak, data.kind === 'rare');
  addGrowth(data.value);
  const colors = data.kind === 'rare'
    ? ['#5ff5d0', '#b9fff2', '#ffe08a', '#ffffff']
    : ['#ffe08a', '#ffb14d', '#fff3c4'];
  effects.burst(data.x, data.y, data.z, {
    count: data.kind === 'rare' ? 18 : 10,
    colors, speedMin: 1.2, speedMax: 4.2, up: 1.9, life: 0.55, size: 0.2, radius: 0.25, gravity: 3.5,
  });
  if (data.kind === 'rare') {
    effects.spawnRing(data.x, groundHeight(data.x, data.z) + 0.2, data.z, '#5ff5d0', { life: 0.55, from: 0.4, to: 3.4, alpha: 0.65 });
    floatText(data.x, data.y + 0.8, data.z, `+${data.score} · SÈVE RARE`, 'heal');
    pushFeed('Sève rare', `+${data.value} croissance · +${data.heal} PV`, 'sap');
  } else {
    floatText(data.x, data.y + 0.8, data.z, `+${data.score}`, 'score');
  }
  if (!tips.orb) {
    tips.orb = showTip('Chaque orbe de sève allonge votre corps et restaure vos PV.', 5);
  }
}

function handleMeat(data) {
  if (state !== 'playing' || pendingEnd) return;
  score += data.score;
  player.heal(data.big ? 8 : 3.5);
  addGrowth(data.growth);
  if (runTime - lastMeatSound > 0.09) {
    audio.meat(data.big);
    lastMeatSound = runTime;
  }
  const col = `#${(data.color >>> 0).toString(16).padStart(6, '0')}`;
  effects.burst(data.x, data.y + 0.1, data.z, {
    count: data.big ? 12 : 6, colors: [col, '#ffe08a', '#ffffff'], speedMin: 0.8, speedMax: 3, up: 1.6, life: 0.45, size: 0.18, radius: 0.2, gravity: 3,
  });
  floatText(data.x, data.y + 0.9, data.z, `+${data.score}`, 'score');
  if (data.big) floatText(data.x, data.y + 1.9, data.z, '+8 PV', 'heal');
}

/* ==========================================================================
   Combat
   ========================================================================== */

function damageRival(rival, amount, isCrit) {
  // Applique les dégâts et retourne vrai si le rival succombe.
  return rival.takeDamage(amount);
}

function onRivalKilled(rival) {
  if (!rival.alive) return;
  const slot = slots.find((s) => s.rival === rival);
  if (!slot) return;

  combo = comboTimer > 0 ? Math.min(4, combo + 1) : 1;
  comboTimer = 11;
  const multiplier = 1 + (combo - 1) * 0.5;
  const points = Math.round(rival.reward * multiplier);
  score += points;
  kills += 1;

  const tier = rival._config.tier;
  const accent = rival._config.accent;
  const color = rival._config.color;
  const px = rival.x;
  const pz = rival.z;
  const py = groundHeight(px, pz);

  // Butin : des éclats de chair le long du corps.
  const dropPoints = [];
  for (let i = 0; i < rival.segmentCount; i += 2) {
    dropPoints.push({ x: rival.segX[i], z: rival.segZ[i] });
  }
  if (dropPoints.length === 0) dropPoints.push({ x: px, z: pz });
  food.spawnMeatBurst(dropPoints, tier, accent);

  // Spectacle.
  effects.burst(px, py + 1.2, pz, {
    count: 40 + tier * 6,
    colors: [color, accent, '#ffe08a', '#ffffff'],
    speedMin: 2.4, speedMax: 8.5, up: 3.4, life: 1.0, size: 0.3, radius: 0.8, gravity: 4.5,
  });
  effects.spawnRing(px, py + 0.22, pz, accent, { life: 0.95, from: 0.7, to: 12, alpha: 0.85 });
  effects.spawnRing(px, py + 0.22, pz, '#ffe08a', { life: 0.65, from: 0.4, to: 7, alpha: 0.7 });
  effects.spawnRing(px, py + 0.22, pz, color, { life: 1.25, from: 0.3, to: 17, alpha: 0.45 });

  audio.kill(tier);
  shake = Math.max(shake, 0.55);
  hitStop = 0.085;
  player.heal(12 + tier * 2);
  addGrowth(1);
  floatText(px, py + 2.6, pz, 'TERRASSÉ', 'crit');

  rival.health = 0;
  rival.setDead();
  slot.rival = null;
  slot.respawnTimer = kills >= KILL_TARGET ? 0 : 4.2 + Math.random() * 0.9;
  if (!benchQueue.includes(rival)) benchQueue.push(rival);

  const subParts = [`+${formatScore(points)} points`];
  if (combo >= 2) subParts.push(`Série ×${combo}`);
  showBanner('Serpent terrassé', rival._config.name, subParts.join(' · '), 2500);
  pushFeed('Serpent terrassé', `${rival._config.name} — +${formatScore(points)} pts`, '');
  if (rival._tag) rival._tag.el.classList.remove('visible', 'threat', 'fleeing');

  if (!tips.kill) {
    tips.kill = showTip('Dévorez les éclats de chair laissés par le rival avant qu\'ils ne disparaissent.', 5.5);
  }

  if (kills >= KILL_TARGET) {
    pendingEnd = { type: 'victory', timer: 1.45 };
    pendingEndAnnounced = false;
  }
  updateHud();
}

/** Morsure du joueur sur le corps d'un rival. */
function playerBite(rival, seg) {
  const crit = player.isDashing;
  const extra = Math.max(0, player.segmentCount - 14);
  const dmg = crit
    ? 27 + rival._config.tier * 2.2 + extra * 0.16
    : 10 + rival._config.tier * 1.5 + extra * 0.12;

  const dead = damageRival(rival, dmg, crit);
  rival._playerBiteCd = crit ? 0.44 : 0.64;
  rival.ai.biteCooldown = Math.max(rival.ai.biteCooldown, 0.75);
  rival._stun = Math.max(rival._stun, crit ? 0.3 : 0.08);
  rival.biteAnim = 1;
  player.biteAnim = 1;

  // Recule le rival dans la direction de l'attaque.
  const kx = Math.sin(player.heading);
  const kz = Math.cos(player.heading);
  rival.x = clamp(rival.x + kx * (crit ? 1.0 : 0.25), -PLAY_RADIUS, PLAY_RADIUS);
  rival.z = clamp(rival.z + kz * (crit ? 1.0 : 0.25), -PLAY_RADIUS, PLAY_RADIUS);
  rival.speed *= crit ? 0.35 : 0.72;
  rival.ai.thinkTimer = 0.05;
  rival.ai.fleeTimer = Math.max(rival.ai.fleeTimer, crit || rival.health / rival.maxHealth < 0.45 ? 2.3 : 0.7);

  const hx = seg.x;
  const hz = seg.z;
  const hy = groundHeight(hx, hz) + 1.15;
  effects.burst(hx, hy, hz, {
    count: crit ? 26 : 12,
    colors: [rival._config.color, rival._config.accent, '#ffe08a', '#ffffff'],
    speedMin: 1.8, speedMax: crit ? 7.5 : 4.6, up: 2.2, life: 0.65, size: crit ? 0.3 : 0.22, radius: 0.35, gravity: 4.5,
  });
  if (crit) {
    effects.spawnRing(hx, groundHeight(hx, hz) + 0.2, hz, '#5ff5d0', { life: 0.5, from: 0.5, to: 5.2, alpha: 0.8 });
    shake = Math.max(shake, 0.38);
    hitStop = Math.max(hitStop, 0.045);
    score += 8;
    floatText(hx, hy + 1.1, hz, `${Math.round(dmg)} !`, 'crit');
  } else {
    shake = Math.max(shake, 0.16);
    score += 3;
    floatText(hx, hy + 1.0, hz, `${Math.round(dmg)}`, 'dmg');
  }
  audio.bite(crit);

  if (dead) onRivalKilled(rival);
}

/** Morsure d'un rival sur le corps du joueur. */
function rivalBite(rival) {
  if (player._hurtGrace > 0) return;
  const armor = clamp((player.segmentCount - 14) * 0.0035, 0, 0.2);
  const dmg = rival.damage * (rival.isDashing ? 1.35 : 0.85) * (1 - armor);
  player.takeDamage(dmg);
  player.hitFlash = 1;
  rival.ai.biteCooldown = 1.25;
  rival._playerBiteCd = Math.max(rival._playerBiteCd, 0.35);
  rival.biteAnim = 1;
  player._hurtGrace = 0.6;

  // Petit recul pour se dégager.
  const ang = Math.atan2(player.x - rival.x, player.z - rival.z);
  player.x += Math.sin(ang) * 0.65;
  player.z += Math.cos(ang) * 0.65;
  keepInArena(player);

  const py = groundHeight(player.x, player.z);
  effects.burst(player.x, py + 1.2, player.z, {
    count: 16, colors: ['#ff7868', '#ffb08a', '#ffffff'], speedMin: 1.8, speedMax: 5, up: 2, life: 0.55, size: 0.24, radius: 0.4, gravity: 5,
  });
  floatText(player.x, py + 2.5, player.z, `-${Math.round(dmg)}`, 'dmg');
  audio.hurt();
  flashDamage();
  shake = Math.max(shake, 0.6);

  if (player.health <= 0) beginDeath();
  else if (!lowestHpWarned && player.health / player.maxHealth < 0.34 && runTime > 6) {
    lowestHpWarned = true;
    pushFeed('Prudence', 'PV critiques — dévorez pour vous soigner', 'warn');
    floorHealTip();
  }
}

function floorHealTip() {
  if (!tips.low) tips.low = showTip('PV critiques : dévorez de la chair ou des orbes pour vous soigner.', 5);
}

function updateCombat(dt) {
  player._hurtGrace = Math.max(0, (player._hurtGrace || 0) - dt);
  if (!player.alive || pendingEnd) return;

  for (const rival of activeRivalList()) {
    rival._playerBiteCd = Math.max(0, (rival._playerBiteCd || 0) - dt);
    rival._biteCd = Math.max(0, (rival._biteCd || 0) - dt);
    // Rejet rapide si trop éloigné.
    const dx = rival.x - player.x;
    const dz = rival.z - player.z;
    if (dx * dx + dz * dz > 28 * 28) continue;

    // Le joueur mord le corps du rival.
    if (rival.spawnGrace <= 0 && player.spawnGrace <= 0 && rival._playerBiteCd <= 0) {
      const reach = player.radius + rival.radius + (player.isDashing ? 1.02 : 0.6);
      const seg = rival.nearestSegment(player.x, player.z, 2);
      if (seg.index >= 2 && seg.dist < reach) {
        playerBite(rival, seg);
        if (!rival.alive) continue;
      }
    }

    // Le rival mord le corps du joueur.
    if (rival.alive && rival._biteCd <= 0 && rival.spawnGrace <= 0 && player.spawnGrace <= 0) {
      const reach = rival.radius + player.radius + (rival.isDashing ? 0.92 : 0.48);
      const seg = player.nearestSegment(rival.x, rival.z, 4);
      if (seg.index >= 4 && seg.dist < reach) {
        rival._biteCd = 1.2;
        rivalBite(rival);
        if (!player.alive) return;
      }
    }
  }
}

function beginDeath() {
  if (pendingEnd) return;
  player.health = 0;
  player.setDead();
  const py = groundHeight(player.x, player.z);
  effects.burst(player.x, py + 1.2, player.z, {
    count: 48, colors: ['#5ff5d0', '#ffe08a', '#ffffff', '#ff7868'], speedMin: 2, speedMax: 8, up: 3.2, life: 1.1, size: 0.3, radius: 1.0, gravity: 4,
  });
  effects.spawnRing(player.x, py + 0.22, player.z, '#ff7868', { life: 1.0, from: 0.6, to: 13, alpha: 0.8 });
  audio.hurt();
  audio.defeat();
  shake = Math.max(shake, 0.8);
  hitStop = 0.1;
  pendingEnd = { type: 'dead', timer: 1.65 };
  pendingEndAnnounced = true;
  document.body.classList.remove('dashing', 'low-hp');
  updateHud();
}

/* ==========================================================================
   Intelligence artificielle des rivaux
   ========================================================================== */

const _sep = { x: 0, z: 0 };

function setWanderTarget(rival) {
  const a = Math.random() * TAU;
  const r = 20 + Math.random() * 56;
  rival.ai.targetX = Math.cos(a) * r;
  rival.ai.targetZ = Math.sin(a) * r;
}

function updateRivalAI(rival, dt, combatEnabled) {
  const ai = rival.ai;
  ai.thinkTimer -= dt;
  ai.lungeCooldown -= dt;
  ai.biteCooldown -= dt;
  ai.fleeTimer -= dt;

  const pAlive = player.alive && combatEnabled;
  const dx = player.x - rival.x;
  const dz = player.z - rival.z;
  const dist = Math.hypot(dx, dz);
  const hpRatio = rival.health / rival.maxHealth;

  if (rival._stun > 0) {
    rival._stun -= dt;
    rival.isDashing = false;
    rival.integrate(dt, 0, rival.baseSpeed * 0.22, 7);
    keepInArena(rival, PLAY_RADIUS - 1);
    resolveObstacles(rival);
    return;
  }

  if (ai.thinkTimer <= 0) {
    ai.thinkTimer = 0.3 + Math.random() * 0.34;

    if (!combatEnabled || !pAlive) {
      if (ai.mode !== 'wander') {
        ai.mode = 'wander';
        setWanderTarget(rival);
      }
    } else {
      const fleeThreshold = 0.33 + (1 - rival.courage) * 0.2;
      const playerWeak = player.health / player.maxHealth < 0.52;
      if (hpRatio < fleeThreshold && dist < 32) {
        ai.mode = 'flee';
        ai.fleeTimer = 2.4;
      } else if (ai.fleeTimer > 0) {
        ai.mode = 'flee';
      } else if (dist < 23 + rival.aggression * 13 && (rival.courage >= 0.52 || dist < 13 || playerWeak)) {
        ai.mode = 'hunt';
      } else {
        ai.mode = 'wander';
      }

      if (ai.mode === 'wander' && (Math.hypot(ai.targetX - rival.x, ai.targetZ - rival.z) < 4.5
        || (ai.targetX === 0 && ai.targetZ === 0))) {
        setWanderTarget(rival);
      }

      if (ai.mode === 'flee') {
        const inv = dist > 0.01 ? 1 / dist : 0;
        const ax = -dx * inv;
        const az = -dz * inv;
        let tx = rival.x + ax * 24;
        let tz = rival.z + az * 24;
        const tr = Math.hypot(tx, tz);
        if (tr > PLAY_RADIUS - 6) {
          // Glisse le long de la limite au lieu de s'y écraser.
          const rr = Math.hypot(rival.x, rival.z) || 1;
          const rx = rival.x / rr;
          const rz = rival.z / rr;
          let txDir = -rz;
          let tzDir = rx;
          if (txDir * ax + tzDir * az < 0) {
            txDir = -txDir;
            tzDir = -tzDir;
          }
          tx = rival.x + txDir * 24 - rx * 5;
          tz = rival.z + tzDir * 24 - rz * 5;
        }
        ai.targetX = tx;
        ai.targetZ = tz;
      }
    }
  }

  // Déclenche une ruée vers le joueur.
  if (combatEnabled && pAlive && ai.mode === 'hunt' && ai.lungeTimer <= 0 && ai.lungeCooldown <= 0
    && dist < 11.5 && dist > 2.6 && hpRatio > 0.2) {
    ai.mode = 'lunge';
    ai.lungeTimer = 0.72;
    ai.lungeCooldown = 4.6 - rival.aggression * 1.6;
  }

  if (ai.mode === 'lunge') {
    ai.lungeTimer -= dt;
    if (ai.lungeTimer <= 0) {
      ai.mode = 'hunt';
      ai.thinkTimer = 0;
    }
  }
  rival.isDashing = ai.mode === 'lunge' && combatEnabled && pAlive;

  // Cible de déplacement.
  let tx = ai.targetX;
  let tz = ai.targetZ;
  if (combatEnabled && pAlive && (ai.mode === 'hunt' || ai.mode === 'lunge')) {
    const lead = clamp(dist * 0.045, 0.1, 0.62);
    const pfx = Math.sin(player.heading);
    const pfz = Math.cos(player.heading);
    tx = player.x + pfx * player.speed * lead;
    tz = player.z + pfz * player.speed * lead;
    // Légère sinuosité pour ne pas foncer en ligne droite.
    const weave = Math.sin(visualTime * 1.05 + rival.phase) * Math.min(2.8, dist * 0.22);
    tx += pfz * weave;
    tz -= pfx * weave;
  }

  // Évite le bord de l'arène.
  const rr = Math.hypot(rival.x, rival.z);
  if (rr > PLAY_RADIUS - 7) {
    tx = (-rival.x / rr) * 26;
    tz = (-rival.z / rr) * 26;
  }

  // S'écarte des autres rivaux.
  _sep.x = 0;
  _sep.z = 0;
  for (const other of activeRivalList()) {
    if (other === rival) continue;
    const ox = rival.x - other.x;
    const oz = rival.z - other.z;
    const od = Math.hypot(ox, oz);
    if (od < 4.6 && od > 0.01) {
      const w = (4.6 - od) * 2.2;
      _sep.x += (ox / od) * w;
      _sep.z += (oz / od) * w;
    }
  }
  tx += _sep.x;
  tz += _sep.z;

  const desired = Math.atan2(tx - rival.x, tz - rival.z);
  const diff = angleDelta(rival.heading, desired);
  const turn = clamp(diff * 2.4, -1, 1);

  let speedMul = 0.62;
  if (ai.mode === 'hunt') speedMul = 0.94;
  else if (ai.mode === 'lunge') speedMul = 1.72;
  else if (ai.mode === 'flee') speedMul = 1.05;
  else if (ai.mode === 'wander') {
    const wd = Math.hypot(tx - rival.x, tz - rival.z);
    if (wd < 3.2) setWanderTarget(rival);
    speedMul = clamp(0.42 + wd * 0.018, 0.42, 0.7);
  }
  if (Math.abs(diff) > 1.1) speedMul *= 0.85;

  rival.integrate(dt, turn, rival.baseSpeed * speedMul, ai.mode === 'lunge' ? 9.5 : 5.5);
  keepInArena(rival, PLAY_RADIUS - 0.8);
  resolveObstacles(rival);
}

/* ==========================================================================
   Apparitions & réapparitions
   ========================================================================== */

function findSpawnPoint(minFromPlayer = 26) {
  const others = activeRivalList();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const a = Math.random() * TAU;
    const r = 24 + Math.random() * 50;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x - player.x, z - player.z) < minFromPlayer) continue;
    let ok = true;
    for (const o of others) {
      if (Math.hypot(x - o.x, z - o.z) < 10) { ok = false; break; }
    }
    if (!ok) continue;
    for (const ob of obstacles) {
      if (Math.hypot(x - ob.x, z - ob.z) < ob.r + 3.5) { ok = false; break; }
    }
    if (!ok) continue;
    return { x, z };
  }
  const a = Math.random() * TAU;
  const r = 34 + Math.random() * 34;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

function prepareRival(rival, x, z, heading) {
  rival.configure(rival._config);
  rival._stun = 0;
  rival._playerBiteCd = 0;
  rival._biteCd = 0;
  rival.ai.thinkTimer = 0.05 + Math.random() * 0.3;
  rival.ai.lungeCooldown = 1.6 + Math.random() * 1.4;
  rival.ai.fleeTimer = 0;
  rival.placeAt(x, z, heading, 0.9);
  rival.x = x;
  rival.z = z;
  rival.ai.targetX = x;
  rival.ai.targetZ = z;
  rival.spawnGrace = 1.15;
  if (rival._tag) rival._tag.el.classList.remove('visible', 'threat', 'fleeing');
}

function pickRespawnRival() {
  const activeSet = new Set(slots.map((s) => s.rival).filter(Boolean));
  for (let i = 0; i < benchQueue.length; i += 1) {
    const cand = benchQueue[i];
    if (cand && !activeSet.has(cand)) {
      benchQueue.splice(i, 1);
      return cand;
    }
  }
  return rivalPool.find((r) => !activeSet.has(r)) || null;
}

function spawnIntoSlot(slot, rival) {
  if (!rival) return;
  const pos = findSpawnPoint(24);
  prepareRival(rival, pos.x, pos.z, Math.random() * TAU);
  slot.rival = rival;
  slot.respawnTimer = 0;
  pushFeed('Un rival approche', rival._config.name, 'warn');
}

/* ==========================================================================
   Interface : état, HUD, modales
   ========================================================================== */

const hudCache = {};

function setCached(el, key, text) {
  if (hudCache[key] !== text) {
    hudCache[key] = text;
    el.textContent = text;
  }
}

function setState(next) {
  state = next;
  const cl = document.body.classList;
  for (const s of STATES) cl.remove(`state-${s}`);
  cl.add(`state-${next}`);
  if (next !== 'playing') {
    cl.remove('dashing');
    if (next !== 'dead') cl.remove('low-hp');
  }
  const inGame = next !== 'title';
  hudEl.setAttribute('aria-hidden', inGame ? 'false' : 'true');
  touchUi.setAttribute('aria-hidden', next === 'playing' ? 'false' : 'true');
  pauseBtn.classList.toggle('hidden', next !== 'playing');
  screenPause.classList.toggle('hidden', next !== 'paused');
  screenEnd.classList.toggle('hidden', !(next === 'victory' || next === 'dead'));
  if (next !== 'playing') {
    resetTouch();
    if (next !== 'paused') boundaryEl.classList.remove('show');
  }
  if (next === 'title') {
    clearOverlayDom();
  }
}

function clearOverlayDom() {
  hideBanner();
  hideTip();
  tipQueue = [];
  tipCurrent = null;
  for (const item of floatEl.children) item.remove();
  for (const rival of rivalPool) {
    if (rival._tag) rival._tag.el.classList.remove('visible', 'threat', 'fleeing');
  }
}

function updateHud() {
  const hpRatio = clamp01(player.health / player.maxHealth);
  hpFill.style.transform = `scaleX(${hpRatio})`;
  setCached(hpText, 'hp', String(Math.max(0, Math.ceil(player.health))));

  energyFill.style.transform = `scaleX(${clamp01(energy / 100)})`;
  setCached(energyText, 'energy', energy >= DASH_COST ? 'Prêt' : `${Math.round(energy)}%`);

  setCached(scoreEl, 'score', formatScore(score));
  setCached(lengthEl, 'len', String(player.segmentCount));
  setCached(rankEl, 'rank', rankFor(player.segmentCount).name);
  setCached(killCountEl, 'kills', String(kills));

  objectiveRing.style.strokeDashoffset = String(94.25 * (1 - clamp01(kills / KILL_TARGET)));
  for (let i = 0; i < killPips.length; i += 1) killPips[i].classList.toggle('filled', i < kills);

  let sub = 'Terrassez les serpents rivaux';
  if (kills === KILL_TARGET - 1) sub = 'Le dernier rival vous attend';
  else if (kills > 0 && kills < KILL_TARGET) sub = `Encore ${KILL_TARGET - kills} serpents à terrasser`;
  else if (kills >= KILL_TARGET) sub = 'La vallée est à vous';
  setCached(objectiveSub, 'objsub', sub);

  const low = player.alive && hpRatio < 0.3;
  statusCard.classList.toggle('low', low);
  document.body.classList.toggle('low-hp', low && state === 'playing');
  document.body.classList.toggle('dashing', player.isDashing && state === 'playing');

  comboEl.classList.toggle('show', combo >= 2 && comboTimer > 0);
  setCached(comboEl, 'combo', `Série ×${combo}`);

  dashBtn.classList.toggle('empty', energy < DASH_COST);
  dashBtn.classList.toggle('active', player.isDashing && state === 'playing');
}

function updateRivalTags() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const rival of rivalPool) {
    const tag = rival._tag;
    if (!tag) continue;
    if (!rival.alive || state === 'title' || state === 'paused') {
      tag.el.classList.remove('visible', 'threat', 'fleeing');
      continue;
    }
    const dx = rival.x - player.x;
    const dz = rival.z - player.z;
    const dist = Math.hypot(dx, dz);
    let show = dist < 52;
    if (show) {
      const gy = groundHeight(rival.x, rival.z);
      projectToScreen(rival.x, gy + rival.radius * 2.2 + 2.0, rival.z, _screen);
      show = _screen.visible && _screen.x > 12 && _screen.x < w - 12 && _screen.y > 62 && _screen.y < h - 110;
      if (show) {
        tag.el.style.transform = `translate3d(${_screen.x.toFixed(1)}px, ${_screen.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        tag.fill.style.transform = `scaleX(${clamp01(rival.health / rival.maxHealth)})`;
      }
    }
    tag.el.classList.toggle('visible', show);
    tag.el.classList.toggle('threat', show && (rival.ai.mode === 'hunt' || rival.ai.mode === 'lunge'));
    tag.el.classList.toggle('fleeing', show && rival.ai.mode === 'flee');
  }
}

/* ==========================================================================
   Caméra
   ========================================================================== */

const camState = {
  pos: new THREE.Vector3(24, 12, 24),
  look: new THREE.Vector3(0, 2.2, 0),
  fov: 56,
  orbitAngle: 0,
  orbitCenter: new THREE.Vector3(),
};
let cameraMode = 'title';

const _focus = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function snapTitleCamera() {
  cameraMode = 'title';
  titleCameraTime = 0;
  updateCamera(0.0001);
}

function updateCamera(dt) {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  let desiredFov = 56;

  if (cameraMode === 'title') {
    titleCameraTime += dt;
    const a = 0.72 + titleCameraTime * 0.042;
    const radius = aspect < 1.1 ? 34 : 29.5;
    const height = (aspect < 1.1 ? 15 : 11.8) + Math.sin(titleCameraTime * 0.14) * 1.2;
    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;
    const py = height;

    _focus.set(0, 2.3, 0);
    _dir.set(_focus.x - px, 0, _focus.z - pz).normalize();
    _right.crossVectors(_dir, _up).normalize();
    const shift = aspect > 1.25 ? 8.8 : 0;
    camState.pos.set(px, py, pz);
    camState.look.set(_focus.x - _right.x * shift, 2.4, _focus.z - _right.z * shift);
    camState.fov = 54;
    desiredFov = 54;
  } else if (cameraMode === 'follow') {
    const extra = Math.max(0, player.segmentCount - 14);
    const dist = 12.4 + extra * 0.032;
    const height = 7.0 + extra * 0.02;
    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    const px = player.x - fx * dist;
    const pz = player.z - fz * dist;
    const gy = groundHeight(player.x, player.z);
    const py = Math.max(gy + height, groundHeight(px, pz) + 2.4);

    const posLambda = 4.2;
    camState.pos.x = damp(camState.pos.x, px, posLambda, dt);
    camState.pos.y = damp(camState.pos.y, py, 3.6, dt);
    camState.pos.z = damp(camState.pos.z, pz, posLambda, dt);

    const lead = 4.2 + (player.isDashing ? 1.8 : 0);
    camState.look.x = damp(camState.look.x, player.x + fx * lead, 6.5, dt);
    camState.look.y = damp(camState.look.y, gy + 1.55 + (player.isDashing ? 0.25 : 0), 5.5, dt);
    camState.look.z = damp(camState.look.z, player.z + fz * lead, 6.5, dt);

    desiredFov = 56 + (player.isDashing ? 7.5 : 0) + Math.min(2, extra * 0.03);
  } else {
    // Orbite lente autour du héros après la fin de partie.
    camState.orbitAngle += dt * 0.26;
    const c = camState.orbitCenter;
    const extra = Math.max(0, player.segmentCount - 14);
    const radius = 16.5 + extra * 0.05;
    const px = c.x + Math.cos(camState.orbitAngle) * radius;
    const pz = c.z + Math.sin(camState.orbitAngle) * radius;
    const py = c.y + 7.4;
    camState.pos.x = damp(camState.pos.x, px, 2.4, dt);
    camState.pos.y = damp(camState.pos.y, py, 2.4, dt);
    camState.pos.z = damp(camState.pos.z, pz, 2.4, dt);
    camState.look.x = damp(camState.look.x, c.x, 4, dt);
    camState.look.y = damp(camState.look.y, c.y + 0.5, 4, dt);
    camState.look.z = damp(camState.look.z, c.z, 4, dt);
    desiredFov = 53;
  }

  if (cameraMode !== 'title') {
    camState.fov = damp(camState.fov, desiredFov, 4.5, dt);
  } else {
    camState.fov = 54;
  }
  camera.fov = camState.fov;
  camera.updateProjectionMatrix();

  let sx = 0;
  let sy = 0;
  if (shake > 0.001) {
    shake *= Math.exp(-4.6 * dt);
    const amp = shake * 0.9;
    sx = (Math.random() - 0.5) * amp;
    sy = (Math.random() - 0.5) * amp;
    if (shake < 0.004) shake = 0;
  }
  camera.position.set(camState.pos.x + sx, camState.pos.y + sy, camState.pos.z + sx * 0.6);
  camera.lookAt(camState.look.x + sx * 0.25, camState.look.y + sy * 0.25, camState.look.z);
  camera.updateMatrixWorld();
}

/* ==========================================================================
   Entrées
   ========================================================================== */

const keys = new Set();
let joyX = 0;
let joyY = 0;
let joyPointer = null;
let dashPointer = null;
let mouseDown = false;
let mouseX = 0;
let mouseY = 0;

function resetTouch() {
  joyX = 0;
  joyY = 0;
  joyPointer = null;
  dashPointer = null;
  if (joystickKnob) joystickKnob.style.transform = '';
  if (dashBtn) dashBtn.classList.remove('active');
  mouseDown = false;
}

function readSteering() {
  let turn = 0;
  let throttle = 0;
  const left = keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  const forward = keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp');
  const back = keys.has('KeyS') || keys.has('ArrowDown');
  if (left) turn -= 1;
  if (right) turn += 1;
  if (forward) throttle = Math.max(throttle, 1);
  if (back) throttle = Math.min(throttle, -1);

  if (Math.abs(joyX) > 0.14 || Math.abs(joyY) > 0.14) {
    turn = clamp(turn + joyX * 1.12, -1, 1);
    if (joyY < -0.12) throttle = Math.max(throttle, clamp(-joyY * 1.1, 0, 1));
    else if (joyY > 0.38) throttle = Math.min(throttle, -0.7);
  }

  if (mouseDown) {
    const cx = window.innerWidth * 0.5;
    const raw = (mouseX - cx) / Math.max(140, window.innerWidth * 0.3);
    const steer = Math.sign(raw) * Math.max(0, Math.abs(raw) - 0.07) / 0.93;
    turn = clamp(turn + steer * 1.15, -1, 1);
    throttle = Math.max(throttle, 0.65);
  }
  return { turn: clamp(turn, -1, 1), throttle: clamp(throttle, -1, 1) };
}

function tryDash() {
  if (state !== 'playing' || !player.alive || pendingEnd) return false;
  if (player.isDashing || energy < DASH_COST) return false;
  energy -= DASH_COST;
  player.isDashing = true;
  dashTimer = DASH_DURATION;
  dashCooldown = 0;
  shake = Math.max(shake, 0.22);
  audio.dash();
  const gy = groundHeight(player.x, player.z);
  const hx = player.x + Math.sin(player.heading) * 0.7;
  const hz = player.z + Math.cos(player.heading) * 0.7;
  effects.spawnRing(player.x, gy + 0.22, player.z, '#5ff5d0', { life: 0.5, from: 0.5, to: 4.6, alpha: 0.65 });
  effects.burst(hx, gy + 1.0, hz, {
    count: 12, colors: ['#5ff5d0', '#ffe08a', '#ffffff'], speedMin: 1, speedMax: 3.8, up: 1.4, life: 0.45, size: 0.22, radius: 0.5, gravity: 2.5,
  });
  document.body.classList.add('dashing');
  dashBtn.classList.remove('empty');
  return true;
}

function togglePause() {
  if (state === 'playing' && !pendingEnd) {
    setState('paused');
    audio.click();
  } else if (state === 'paused') {
    setState('playing');
    audio.init();
    audio.click();
  }
}

function bindClick(el, handler) {
  if (!el) return;
  el.addEventListener('click', (event) => {
    event.preventDefault();
    el.blur();
    handler(event);
  });
}

/* ==========================================================================
   Boucle de jeu : joueur, rivaux, timers
   ========================================================================== */

function updateTitlePlayer(dt) {
  titlePlayerAngle += dt * 0.15;
  const radius = 10.6;
  const ahead = titlePlayerAngle + 0.62;
  const tx = Math.cos(ahead) * radius;
  const tz = Math.sin(ahead) * radius;
  const desired = Math.atan2(tx - player.x, tz - player.z);
  const diff = angleDelta(player.heading, desired);
  const turn = clamp(diff * 2.3, -1, 1);
  player.turnRate = PLAYER_CONFIG.turnRate * 0.82;
  player.integrate(dt, turn, 4.6, 5);
  // Ramène doucement le naga sur son cercle décoratif.
  const r = Math.hypot(player.x, player.z);
  if (Math.abs(r - radius) > 0.6) {
    const k = (r + (radius - r) * clamp01(dt * 1.4)) / Math.max(0.001, r);
    player.x *= k;
    player.z *= k;
  }
  player.isDashing = false;
}

function updatePlayer(dt) {
  if (!player.alive) return;

  const steer = pendingEnd ? { turn: 0, throttle: 0 } : readSteering();
  const { turn, throttle } = steer;

  // Élan : minuterie, traînée, recharge.
  if (player.isDashing) {
    dashTimer -= dt;
    const hy = player.getHeadY() + 0.45;
    effects.dashTrail(player.x, hy, player.z, player.heading, '#6ff7e4');
    if (Math.random() < 0.65) effects.dashTrail(player.x, hy + 0.1, player.z, player.heading, '#ffe08a');
    if (dashTimer <= 0) {
      player.isDashing = false;
      dashCooldown = 0.28;
    }
  }
  if (dashCooldown > 0) dashCooldown -= dt;
  if (!player.isDashing && dashCooldown <= 0) {
    energy = Math.min(100, energy + ENERGY_REGEN * dt);
  }

  const extra = Math.max(0, player.segmentCount - 14);
  const growthSpeed = Math.min(1.0, extra * 0.014);
  let targetSpeed;
  if (pendingEnd) {
    targetSpeed = 1.6;
  } else if (player.isDashing) {
    targetSpeed = (player.baseSpeed + growthSpeed) * 1.94;
  } else if (throttle >= 0) {
    targetSpeed = lerp(4.7 + growthSpeed * 0.35, player.baseSpeed + growthSpeed, clamp01(throttle));
  } else {
    targetSpeed = lerp(4.2, 1.9, clamp01(-throttle));
  }

  player.turnRate = PLAYER_CONFIG.turnRate * (player.isDashing ? 0.78 : 1);
  player.integrate(dt, turn, targetSpeed, player.isDashing ? 10 : 6.5);
  resolveObstacles(player);
  keepInArena(player, PLAY_RADIUS);

  // Avertissement de limite.
  const r = Math.hypot(player.x, player.z);
  boundaryEl.classList.toggle('show', r > PLAY_RADIUS - 5.5 && !pendingEnd);
}

function updateIdlePlayer(dt) {
  if (!player.alive) return;
  player.isDashing = false;
  player.turnRate = 1.6;
  player.integrate(dt, 0, 0, 3.2);
  keepInArena(player, PLAY_RADIUS);
}

function updateRivals(dt, combatEnabled) {
  for (const slot of slots) {
    if (slot.respawnTimer > 0) {
      slot.respawnTimer -= dt;
      if (slot.respawnTimer <= 0 && state === 'playing' && kills < KILL_TARGET && !pendingEnd) {
        const next = pickRespawnRival();
        if (next) spawnIntoSlot(slot, next);
      }
      continue;
    }
    const rival = slot.rival;
    if (!rival || !rival.alive) continue;
    updateRivalAI(rival, dt, combatEnabled);
  }
}

function updateTimers(dt) {
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 1;
  }
  if (orbStreakTimer > 0) {
    orbStreakTimer -= dt;
    if (orbStreakTimer <= 0) orbStreak = 0;
  }

  // Astuces contextuelles.
  if (!tips.start && runTime > 0.85) {
    const mobileTip = isLikelyMobile || window.matchMedia('(hover: none)').matches;
    tips.start = showTip(
      mobileTip
        ? 'Touchez <strong>Élan</strong> pour charger et mordre les serpents rivaux.'
        : 'Maintiens <strong>Espace</strong> pour charger et mordre les serpents rivaux.',
      6,
    );
  }
  if (tipCurrent && runTime >= tipCurrent.until) hideTip();

  if (player.alive && !lowestHpWarned && player.health / player.maxHealth < 0.34 && runTime > 6) {
    lowestHpWarned = true;
    pushFeed('Prudence', 'PV critiques — dévorez pour vous soigner', 'warn');
    floorHealTip();
  }

  if (pendingEnd) {
    pendingEnd.timer -= dt;
    if (pendingEnd.timer <= 0) endRun(pendingEnd.type);
  }
}

function updateSnakeVisuals(dt) {
  if (player.alive) player.updateVisuals(dt, visualTime);
  for (const rival of activeRivalList()) {
    rival.updateVisuals(dt, visualTime);
    rival._stun = Math.max(0, rival._stun || 0);
  }
}

/* ==========================================================================
   Cycle de vie d'une partie
   ========================================================================== */

function startRun() {
  window.clearTimeout(bannerTimer);
  bannerEl.classList.remove('show');
  feedEl.innerHTML = '';
  floatEl.innerHTML = '';
  hideTip();
  tipQueue = [];
  boundaryEl.classList.remove('show');
  damageFlash.classList.remove('hit');
  document.body.classList.remove('dashing', 'low-hp');
  effects.clear();

  score = 0;
  kills = 0;
  combo = 1;
  comboTimer = 0;
  runTime = 0;
  energy = 100;
  dashTimer = 0;
  dashCooldown = 0;
  growthProgress = 0;
  rankIndex = 0;
  orbStreak = 0;
  orbStreakTimer = 0;
  hitStop = 0;
  shake = 0;
  pendingEnd = null;
  pendingEndAnnounced = false;
  lowestHpWarned = false;
  lastMeatSound = -10;
  tips = { start: false, orb: false, kill: false, low: false };
  hudCache.hp = hudCache.energy = hudCache.score = hudCache.len = hudCache.rank = hudCache.kills = hudCache.objsub = hudCache.combo = null;

  resetTouch();
  keys.clear();

  // Joueur : réinitialisation complète sur le sentier sud, face au cercle de pierre.
  player.configure({ ...PLAYER_CONFIG, segments: 14 });
  player._hurtGrace = 0;
  player.x = 0;
  player.z = 26;
  player.placeAt(0, 26, Math.PI, 0.9);
  player.spawnGrace = 1.4;

  // Rivaux : tous au repos puis 5 actifs répartis dans la vallée.
  for (const rival of rivalPool) {
    rival.setDead();
    rival.health = 0;
    rival._stun = 0;
    rival._playerBiteCd = 0;
    rival._biteCd = 0;
    if (rival._tag) rival._tag.el.classList.remove('visible', 'threat', 'fleeing');
  }
  for (const slot of slots) {
    slot.rival = null;
    slot.respawnTimer = 0;
  }
  const activeSnakes = INITIAL_RIVALS.map((id) => rivalById.get(id)).filter(Boolean);
  for (let i = 0; i < RIVAL_SLOTS; i += 1) {
    const rival = activeSnakes[i];
    if (!rival) continue;
    const pos = findSpawnPoint(28);
    prepareRival(rival, pos.x, pos.z, Math.random() * TAU);
    slots[i].rival = rival;
  }
  benchQueue = BENCH_RIVALS.map((id) => rivalById.get(id)).filter(Boolean);

  food.reset(player, activeRivalList());
  miniTimer = 0;

  cameraMode = 'follow';
  setState('playing');
  updateHud();
  drawMinimap();

  pushFeed('Chasse Alpha', 'Terrassez 5 serpents rivaux', 'sap');
  showBanner('Vallée d\'Émeraude', 'Que la chasse commence', 'Terrassez 5 serpents rivaux', 2400);
}

function endRun(type) {
  if (state === 'victory' || state === 'dead' || state === 'title') return;
  pendingEnd = null;
  hideTip();
  const won = type === 'victory';

  if (won) {
    endKicker.textContent = 'La vallée est à vous';
    endTitle.textContent = 'Règne sans partage';
    endDesc.textContent = 'Vous avez terrassé les cinq grands serpents de la vallée. Les brumes d\'Émeraude s\'inclinent devant leur nouveau maître.';
    endPrimary.querySelector('.btn-label').textContent = 'Rejouer';
  } else {
    const remaining = Math.max(0, KILL_TARGET - kills);
    endKicker.textContent = 'La chasse s\'achève';
    endTitle.textContent = 'La vallée vous réclame';
    if (kills === 0) {
      endDesc.textContent = 'Les serpents rivaux ont eu raison de vous avant même que ne tombe le premier. Relevez la tête et reprenez la chasse.';
    } else {
      endDesc.textContent = `Vous avez terrassé ${kills} serpent${kills > 1 ? 's' : ''} rival${kills > 1 ? 'aux' : ''} sur ${KILL_TARGET}. Il vous en manquait ${remaining} pour régner sur la vallée.`;
    }
    endPrimary.querySelector('.btn-label').textContent = 'Retenter la chasse';
  }

  endScore.textContent = formatScore(score);
  endKills.textContent = `${kills} / ${KILL_TARGET}`;
  endLength.textContent = String(player.segmentCount);
  endTime.textContent = formatTime(runTime);

  const prevBest = best;
  const newBest = score > prevBest;
  if (newBest) {
    best = Math.round(score);
    writePref(BEST_KEY, best);
    titleBest.textContent = formatScore(best);
  }
  if (newBest) {
    endRecord.textContent = 'Nouveau record personnel !';
    endRecord.classList.remove('hidden');
  } else if (best > 0) {
    endRecord.textContent = `Record personnel : ${formatScore(best)}`;
    endRecord.classList.remove('hidden');
  } else {
    endRecord.classList.add('hidden');
  }

  setState(type);

  cameraMode = 'orbit';
  const gy = groundHeight(player.x, player.z);
  camState.orbitCenter.set(player.x, gy + 1.2, player.z);
  camState.orbitAngle = Math.atan2(camState.pos.z - camState.orbitCenter.z, camState.pos.x - camState.orbitCenter.x);

  if (won) audio.victory();
  else audio.defeat();
  drawMinimap();
}

function enterTitle() {
  window.clearTimeout(bannerTimer);
  bannerEl.classList.remove('show');
  feedEl.innerHTML = '';
  floatEl.innerHTML = '';
  hideTip();
  tipQueue = [];
  boundaryEl.classList.remove('show');
  damageFlash.classList.remove('hit');
  document.body.classList.remove('dashing', 'low-hp');
  effects.clear();

  score = 0;
  kills = 0;
  combo = 1;
  comboTimer = 0;
  runTime = 0;
  energy = 100;
  dashTimer = 0;
  pendingEnd = null;
  hitStop = 0;
  shake = 0;
  growthProgress = 0;
  rankIndex = 0;
  resetTouch();
  keys.clear();

  player.configure({ ...PLAYER_CONFIG, segments: 14 });
  player._hurtGrace = 0;
  titlePlayerAngle = 0.7;
  const px = Math.cos(titlePlayerAngle) * 10.6;
  const pz = Math.sin(titlePlayerAngle) * 10.6;
  player.placeAt(px, pz, -titlePlayerAngle, 0.9);
  player.spawnGrace = 0;

  for (const rival of rivalPool) {
    rival.setDead();
    rival._stun = 0;
    rival._playerBiteCd = 0;
    rival._biteCd = 0;
    if (rival._tag) rival._tag.el.classList.remove('visible', 'threat', 'fleeing');
  }
  for (const slot of slots) {
    slot.rival = null;
    slot.respawnTimer = 0;
  }
  const activeSnakes = INITIAL_RIVALS.map((id) => rivalById.get(id)).filter(Boolean);
  for (let i = 0; i < activeSnakes.length; i += 1) {
    const rival = activeSnakes[i];
    const a = (i / activeSnakes.length) * TAU + 0.5 + Math.random() * 0.5;
    const r = 26 + Math.random() * 34;
    prepareRival(rival, Math.cos(a) * r, Math.sin(a) * r, Math.random() * TAU);
    rival.spawnGrace = 999;
    slots[i].rival = rival;
  }
  benchQueue = BENCH_RIVALS.map((id) => rivalById.get(id)).filter(Boolean);

  food.reset(player, activeRivalList());
  setState('title');
  snapTitleCamera();
}

/* ==========================================================================
   Mini-carte
   ========================================================================== */

const MW = 420;
const MH = 300;
const MCX = 210;
const MCY = 150;
const MSCALE = 1.44;

function drawMinimap() {
  const ctx = mctx;
  ctx.clearRect(0, 0, MW, MH);

  // Fond marin.
  const bg = ctx.createRadialGradient(MCX, MCY, 20, MCX, MCY, 190);
  bg.addColorStop(0, '#12414a');
  bg.addColorStop(0.72, '#0a2932');
  bg.addColorStop(1, '#061820');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, MW, MH);

  // Halo côtier.
  ctx.save();
  ctx.beginPath();
  const steps = 90;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * TAU;
    const rr = (88.6 + Math.sin(a * 3 + 0.8) * 2.1 + Math.sin(a * 5 - 0.4) * 1.15
      + Math.sin(a * 9 + 1.7) * 0.55 + Math.sin(a * 2 - 1.1) * 1.3 + 2.4) * MSCALE;
    const x = MCX + Math.cos(a) * rr;
    const y = MCY + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(47, 126, 132, 0.35)';
  ctx.fill();
  ctx.restore();

  // Île.
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * TAU;
    const rr = (88.6 + Math.sin(a * 3 + 0.8) * 2.1 + Math.sin(a * 5 - 0.4) * 1.15
      + Math.sin(a * 9 + 1.7) * 0.55 + Math.sin(a * 2 - 1.1) * 1.3) * MSCALE;
    const x = MCX + Math.cos(a) * rr;
    const y = MCY + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const land = ctx.createRadialGradient(MCX, MCY, 8, MCX, MCY, 130);
  land.addColorStop(0, '#235a44');
  land.addColorStop(0.5, '#1b4a3c');
  land.addColorStop(1, '#143a33');
  ctx.fillStyle = land;
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 224, 196, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Sentier sud.
  ctx.beginPath();
  for (let z = 10; z <= 36; z += 2) {
    const x = pathCenterX(z);
    const px = MCX + x * MSCALE;
    const py = MCY + z * MSCALE;
    if (z === 10) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(196, 171, 108, 0.34)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Limite de jeu.
  ctx.beginPath();
  ctx.arc(MCX, MCY, PLAY_RADIUS * MSCALE, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cercle de pierre central.
  ctx.beginPath();
  ctx.arc(MCX, MCY, 7.9 * MSCALE, 0, TAU);
  ctx.fillStyle = 'rgba(160, 176, 150, 0.38)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 251, 226, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(MCX, MCY, 3.2 * MSCALE, 0, TAU);
  ctx.strokeStyle = 'rgba(125, 251, 226, 0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Ruines.
  for (const site of world.archSites) {
    const x = MCX + site.x * MSCALE;
    const y = MCY + site.z * MSCALE;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-site.rot);
    ctx.fillStyle = site.broken ? 'rgba(160, 168, 148, 0.62)' : 'rgba(186, 194, 168, 0.8)';
    ctx.fillRect(-5, -2, 3.5, 4);
    ctx.fillRect(1.5, -2, 3.5, 4);
    ctx.restore();
  }

  // Cristaux.
  for (const site of world.crystalSites) {
    const x = MCX + site.x * MSCALE;
    const y = MCY + site.z * MSCALE;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = site.kind === 0 ? 'rgba(88, 238, 226, 0.8)' : 'rgba(179, 137, 255, 0.82)';
    ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
    ctx.restore();
  }

  // Sève.
  for (const orb of food.orbs) {
    if (!orb.active) continue;
    const x = MCX + orb.x * MSCALE;
    const y = MCY + orb.z * MSCALE;
    ctx.beginPath();
    ctx.arc(x, y, orb.kind === 'rare' ? 3.2 : 2.3, 0, TAU);
    ctx.fillStyle = orb.kind === 'rare' ? '#7ffbe6' : '#ffd97b';
    ctx.shadowColor = orb.kind === 'rare' ? '#5ff5d0' : '#ffc45c';
    ctx.shadowBlur = 5;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Éclats de chair.
  for (const piece of food.meat) {
    if (!piece.active) continue;
    const x = MCX + piece.x * MSCALE;
    const y = MCY + piece.z * MSCALE;
    ctx.fillStyle = 'rgba(255, 138, 112, 0.85)';
    ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
  }

  // Rivaux.
  if (state !== 'title') {
    const pulse = 0.5 + 0.5 * Math.sin(visualTime * 6);
    for (const rival of activeRivalList()) {
      const x = MCX + rival.x * MSCALE;
      const y = MCY + rival.z * MSCALE;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TAU);
      ctx.fillStyle = 'rgba(6, 20, 22, 0.5)';
      ctx.fill();
      if (rival.ai.mode === 'hunt' || rival.ai.mode === 'lunge') {
        ctx.beginPath();
        ctx.arc(x, y, 9 + pulse * 4, 0, TAU);
        ctx.strokeStyle = `rgba(255, 120, 104, ${0.6 - pulse * 0.35})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, 5.4, 0, TAU);
      ctx.fillStyle = rival._config.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(4, 16, 18, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Joueur.
  if (player.alive) {
    const x = MCX + player.x * MSCALE;
    const y = MCY + player.z * MSCALE;
    const ringPulse = 0.5 + 0.5 * Math.sin(visualTime * 3.2);
    ctx.beginPath();
    ctx.arc(x, y, 8 + ringPulse * 5, 0, TAU);
    ctx.strokeStyle = `rgba(95, 245, 208, ${0.55 - ringPulse * 0.35})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(player.heading);
    ctx.beginPath();
    ctx.moveTo(0, 10.5);
    ctx.lineTo(-7, -6.5);
    ctx.lineTo(0, -3.2);
    ctx.lineTo(7, -6.5);
    ctx.closePath();
    ctx.fillStyle = '#9ffff0';
    ctx.shadowColor = '#5ff5d0';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#052422';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Vignette & bord.
  const edge = ctx.createRadialGradient(MCX, MCY, 90, MCX, MCY, 230);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(2, 10, 12, 0.55)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, MW, MH);
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, MW - 3, MH - 3);
}

/* ==========================================================================
   Boucle principale
   ========================================================================== */

const MAX_FRAME_DT = 0.4;      // rattrape les ralentissements sans boucle infinie
const MAX_SIM_STEP = 1 / 30;   // pas de simulation maximal (évite les traversées)
const MAX_SUBSTEPS = 12;

let lastTick = performance.now();
let started = false;

/* Résolution adaptative : si le rendu chute sous ~24 i/s, on baisse le pixel ratio. */
let perfAccum = 0;
let perfFrames = 0;
let perfCooldown = 0;
let perfGoodWindows = 0;

function applyRenderResolution() {
  renderer.setPixelRatio(adaptivePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

function adaptRenderResolution(elapsed) {
  if (document.hidden) {
    perfAccum = 0;
    perfFrames = 0;
    return;
  }
  if (perfCooldown > 0) {
    perfCooldown -= elapsed;
    return;
  }
  perfAccum += elapsed;
  perfFrames += 1;
  if (perfAccum < 1.4) return;

  const fps = perfFrames / perfAccum;
  perfAccum = 0;
  perfFrames = 0;

  if (fps < 24 && adaptivePixelRatio > MIN_PIXEL_RATIO + 0.001) {
    adaptivePixelRatio = Math.max(MIN_PIXEL_RATIO, adaptivePixelRatio * 0.8);
    applyRenderResolution();
    perfGoodWindows = 0;
    perfCooldown = 0.7;
  } else if (fps > 52 && adaptivePixelRatio < BASE_PIXEL_RATIO - 0.001) {
    perfGoodWindows += 1;
    if (perfGoodWindows >= 3) {
      adaptivePixelRatio = Math.min(BASE_PIXEL_RATIO, adaptivePixelRatio * 1.12);
      applyRenderResolution();
      perfGoodWindows = 0;
      perfCooldown = 1.2;
    }
  } else {
    perfGoodWindows = 0;
  }
}

/** Un pas de simulation, appelé plusieurs fois par image si le rendu est lent. */
function simulateStep(dt) {
  if (state === 'title') {
    titleTime += dt;
    updateTitlePlayer(dt);
    updateRivals(dt, false);
    food.update(dt, player, false);
    updateSnakeVisuals(dt);
  } else if (state === 'playing') {
    runTime += dt;
    if (player.alive) {
      updatePlayer(dt);
      updateRivals(dt, !pendingEnd);
      updateCombat(dt);
    } else {
      updateRivals(dt, false);
    }
    food.update(dt, player, player.alive && !pendingEnd);
    updateTimers(dt);
    updateSnakeVisuals(dt);
  } else {
    // Victoire ou défaite : la vallée continue de vivre en arrière-plan.
    updateIdlePlayer(dt);
    updateRivals(dt, false);
    food.update(dt, player, false);
    updateSnakeVisuals(dt);
  }
}

function frame() {
  window.requestAnimationFrame(frame);
  const now = performance.now();
  const elapsed = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  const rawDt = Math.min(elapsed, MAX_FRAME_DT);

  if (state === 'paused') {
    perfAccum = 0;
    perfFrames = 0;
    renderer.render(scene, camera);
    return;
  }

  adaptRenderResolution(elapsed);

  let simDt = rawDt;
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - elapsed);
    simDt = rawDt * 0.14;
  }
  visualTime += rawDt;

  world.update(rawDt);

  const steps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(simDt / MAX_SIM_STEP)));
  const stepDt = simDt / steps;
  for (let i = 0; i < steps; i += 1) simulateStep(stepDt);

  updateCamera(rawDt);
  effects.update(rawDt, camera, renderer);
  updateRivalTags();

  if (state === 'playing') {
    updateHud();
    miniTimer -= rawDt;
    if (miniTimer <= 0) {
      miniTimer = 0.055;
      drawMinimap();
    }
  } else if (state !== 'title') {
    updateHud();
  }

  renderer.render(scene, camera);
}

/* ==========================================================================
   Événements & initialisation
   ========================================================================== */

function showFatalError() {
  if (loadingError) loadingError.hidden = false;
  const text = loadingEl && loadingEl.querySelector('.loading-text');
  if (text) text.textContent = 'Échec de l\'éveil';
}

function onResize() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(adaptivePixelRatio);
  renderer.setSize(w, h, false);
}

function applySoundPreference() {
  audio.setEnabled(soundOn);
  document.body.classList.toggle('sound-muted', !soundOn);
  soundBtn.setAttribute('aria-pressed', String(!soundOn));
  soundBtn.setAttribute('aria-label', soundOn ? 'Couper le son' : 'Activer le son');
  writePref(SOUND_KEY, soundOn ? 1 : 0);
}

function startFromUserGesture() {
  audio.init();
  if (soundOn) audio.setEnabled(true);
  audio.click();
  startRun();
}

function bindEvents() {
  bindClick(playBtn, startFromUserGesture);
  bindClick(pauseBtn, togglePause);
  bindClick($('btn-resume'), togglePause);
  bindClick($('btn-restart'), () => {
    audio.click();
    startRun();
  });
  bindClick($('btn-quit'), () => {
    audio.click();
    enterTitle();
  });
  bindClick(endPrimary, () => {
    audio.init();
    audio.click();
    startRun();
  });
  bindClick(endSecondary, () => {
    audio.click();
    enterTitle();
  });
  bindClick(soundBtn, () => {
    soundOn = !soundOn;
    if (!audio.ctx) audio.init();
    applySoundPreference();
    if (soundOn) audio.click();
  });

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => window.setTimeout(onResize, 120));

  /* ---------- Clavier ---------- */
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      if (state === 'playing' || state === 'paused') event.preventDefault();
    }
    keys.add(code);
    if (event.repeat) return;

    if (state === 'playing') {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
        event.preventDefault();
        tryDash();
      } else if (code === 'Escape' || code === 'KeyP') {
        event.preventDefault();
        togglePause();
      }
    } else if (state === 'paused') {
      if (code === 'Escape' || code === 'KeyP' || code === 'Enter') {
        event.preventDefault();
        togglePause();
      }
    } else if (state === 'title') {
      if (code === 'Enter') {
        event.preventDefault();
        startFromUserGesture();
      }
    } else if (state === 'victory' || state === 'dead') {
      if (code === 'Enter') {
        event.preventDefault();
        audio.init();
        audio.click();
        startRun();
      } else if (code === 'Escape') {
        event.preventDefault();
        enterTitle();
      }
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    resetTouch();
    if (state === 'playing' && !pendingEnd) togglePause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing' && !pendingEnd) togglePause();
  });

  /* ---------- Souris : glisser pour braquer, clic droit pour l'élan ---------- */
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') {
      if (event.button === 0) {
        mouseDown = true;
        mouseX = event.clientX;
        mouseY = event.clientY;
        try { canvas.setPointerCapture(event.pointerId); } catch { /* ignoré */ }
      } else if (event.button === 2) {
        tryDash();
      }
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') {
      mouseX = event.clientX;
      mouseY = event.clientY;
    }
  });
  const endMouse = (event) => {
    if (event.pointerType === 'mouse') mouseDown = false;
  };
  canvas.addEventListener('pointerup', endMouse);
  canvas.addEventListener('pointercancel', endMouse);
  canvas.addEventListener('pointerleave', endMouse);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /* ---------- Joystick tactile ---------- */
  const updateJoystick = (event) => {
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const max = rect.width * 0.33;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    joyX = clamp(dx / max, -1, 1);
    joyY = clamp(dy / max, -1, 1);
  };
  const releaseJoystick = (event) => {
    if (joyPointer === null || (event && event.pointerId !== undefined && event.pointerId !== joyPointer)) return;
    joyPointer = null;
    joyX = 0;
    joyY = 0;
    joystickKnob.style.transform = '';
  };
  joystick.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state !== 'playing') return;
    joyPointer = event.pointerId;
    try { joystick.setPointerCapture(event.pointerId); } catch { /* ignoré */ }
    updateJoystick(event);
  });
  joystick.addEventListener('pointermove', (event) => {
    if (event.pointerId !== joyPointer) return;
    event.preventDefault();
    updateJoystick(event);
  });
  joystick.addEventListener('pointerup', releaseJoystick);
  joystick.addEventListener('pointercancel', releaseJoystick);
  joystick.addEventListener('lostpointercapture', releaseJoystick);

  /* ---------- Bouton Élan tactile ---------- */
  dashBtn.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state !== 'playing') return;
    dashPointer = event.pointerId;
    dashBtn.classList.add('active');
    try { dashBtn.setPointerCapture(event.pointerId); } catch { /* ignoré */ }
    tryDash();
  });
  const releaseDash = (event) => {
    if (dashPointer === null) return;
    if (event && event.pointerId !== undefined && event.pointerId !== dashPointer) return;
    dashPointer = null;
    dashBtn.classList.remove('active');
  };
  dashBtn.addEventListener('pointerup', releaseDash);
  dashBtn.addEventListener('pointercancel', releaseDash);
  dashBtn.addEventListener('lostpointercapture', releaseDash);
  dashBtn.addEventListener('contextmenu', (event) => event.preventDefault());
}

/* ==========================================================================
   API de diagnostic (utilisée pour les vérifications automatisées)
   ========================================================================== */

window.__serpentis = {
  get state() { return state; },
  get stats() {
    return {
      state,
      score: Math.round(score),
      kills,
      combo,
      runTime,
      health: Math.round(player.health * 10) / 10,
      maxHealth: player.maxHealth,
      segments: player.segmentCount,
      energy: Math.round(energy * 10) / 10,
      rank: rankFor(player.segmentCount).name,
      activeRivals: activeRivalList().length,
      pendingEnd: pendingEnd ? pendingEnd.type : null,
      best,
      quality,
    };
  },
  rivals() {
    return activeRivalList().map((r) => ({
      id: r.id, name: r._config.name, x: r.x, z: r.z, health: Math.round(r.health),
      mode: r.ai.mode, dashing: r.isDashing, dist: Math.hypot(r.x - player.x, r.z - player.z),
    }));
  },
  playerPos() {
    return { x: player.x, z: player.z, heading: player.heading };
  },
  orbPositions() {
    return food.orbs.filter((o) => o.active).map((o) => ({ x: o.x, z: o.z, kind: o.kind }));
  },
  meatPositions() {
    return food.meat.filter((m) => m.active).map((m) => ({ x: m.x, z: m.z, big: m.big }));
  },
  startRun,
  enterTitle,
  togglePause,
  tryDash,
  teleport(x, z, heading = player.heading) {
    player.placeAt(x, z, heading, 0.9);
    player.spawnGrace = 0.4;
  },
  setEnergy(value) { energy = clamp(value, 0, 100); },
  grantGrowth(amount = 2) { addGrowth(amount, true); },
  addScore(amount) { score += amount; },
  harmPlayer(amount) {
    if (state !== 'playing' || pendingEnd) return;
    player.takeDamage(amount);
    player.hitFlash = 1;
    flashDamage();
    audio.hurt();
    if (player.health <= 0) beginDeath();
    updateHud();
  },
  killRival(index = 0) {
    if (state !== 'playing' || pendingEnd) return false;
    const list = activeRivalList();
    const rival = list[clamp(index, 0, list.length - 1)];
    if (rival) {
      rival.takeDamage(rival.health + 10);
      onRivalKilled(rival);
      return true;
    }
    return false;
  },
  damageRival(index = 0, amount = 20, crit = false) {
    const list = activeRivalList();
    const rival = list[clamp(index, 0, list.length - 1)];
    if (!rival) return false;
    const seg = rival.nearestSegment(player.x, player.z, 2);
    playerBite(rival, { x: seg.x || rival.x, z: seg.z || rival.z });
    return true;
  },
  _debug: { renderer, scene, camera, world, player, food, effects },
};

function init() {
  applySoundPreference();
  titleBest.textContent = formatScore(best);
  bindEvents();
  enterTitle();

  // Premier rendu avant de lever l'écran de chargement.
  updateCamera(0.0001);
  renderer.render(scene, camera);
  loadingEl.classList.add('loaded');
  lastTick = performance.now();
  if (!started) {
    started = true;
    window.requestAnimationFrame(frame);
  }
}

try {
  init();
} catch (error) {
  console.error(error);
  showFatalError();
}
