// ===========================================================================
// MINECRAFT — La Légende de Steve aux Yeux Blancs
// Main runtime: boot, renderer, player, survival, creatures, NPC, story & UI.
// ===========================================================================
import * as THREE from '../vendor/three.module.js';
import { createAtlas, TILE_INDEX, TILE, ATLAS_COLS } from './textures.js';
import { createMobTextures, createIcons, createHeroFace, createFireTexture } from './pixart.js';
import {
  VoxelWorld, BLOCK, BLOCK_NAMES, W, D, H, WATER_LEVEL,
  CAMP_X, CAMP_Z, CAMP_Y, SPAWN, NPC_HOME, PORTAL,
  isSolidId, isReplaceable, isCross, isUnbreakable
} from './world.js';
import { MOB_INFO, EntityKit, Particles, makePickupMesh, createHand, makeSteve, makeGlowTexture } from './entities.js';
import { AudioEngine } from './audio.js';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const angleLerp = (a, b, t) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * clamp(t, 0, 1); };
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmtClock = (mins) => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
const fmtPlay = (sec) => { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${String(s).padStart(2, '0')}`; };
const ease = (t) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const SAVE_KEY = 'blockveil_save_v2';
const MUTE_KEY = 'blockveil_muted';
const DAY_LENGTH = 300;                 // real seconds for a full 24h cycle
const MIN_PER_SEC = 1440 / DAY_LENGTH;
const MENU_MINUTES = 372;               // 06:12 — golden morning for the menu diorama
const HALF_W = 0.3, HEIGHT = 1.8, EYE = 1.62;
const REACH = 5.3;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const CAMPFIRE = { x: 60.4, y: 12, z: 59.2 };
const PORTAL_CENTER = { x: (PORTAL.ix1 + PORTAL.ix2 + 1) / 2, y: (PORTAL.baseY + PORTAL.topY) / 2, z: PORTAL.z + 0.55 };

const CHAPTER_META = [null,
  { roman: 'CHAPITRE I', title: 'Le Réveil', bsub: 'Steve aux Yeux Blancs vous observe depuis la clairière.' },
  { roman: 'CHAPITRE II', title: 'Premiers Outils', bsub: 'Récoltez 4 bois et taillez des planches.' },
  { roman: 'CHAPITRE III', title: 'La Forge du Gardien', bsub: 'Rapportez 3 pierres à Steve pour forger des outils.' },
  { roman: 'CHAPITRE IV', title: 'Les Ombres de la Nuit', bsub: 'Réunissez 8 éclats d’Aube.' },
  { roman: 'CHAPITRE V', title: 'Le Portail de l’Aube', bsub: 'Rallumez le Portail de l’Aube.' }
];

const SLOT_DEFS = [
  { id: 'sword', label: 'Épée', stack: false },
  { id: 'pick', label: 'Pioche', stack: false },
  { id: 'dirt', label: 'Terre', stack: true, invKey: 'dirt', icon: 'dirt', block: BLOCK.DIRT },
  { id: 'stone', label: 'Pierre', stack: true, invKey: 'stone', icon: 'stone', block: BLOCK.STONE },
  { id: 'planks', label: 'Planches', stack: true, invKey: 'planks', icon: 'planks', block: BLOCK.PLANKS },
  { id: 'torch', label: 'Torche', stack: true, invKey: 'torch', icon: 'torch', block: BLOCK.TORCH },
  { id: 'meat', label: 'Viande', stack: true, invKey: 'meat', icon: 'meat' },
  { id: 'shard', label: 'Éclat d’Aube', stack: true, special: 'shards', icon: 'shard' },
  { id: 'wool', label: 'Laine', stack: true, invKey: 'wool', icon: 'wool', block: BLOCK.WOOL }
];

const INITIAL_ANIMALS = [
  ['sheep', 49, 65], ['sheep', 67, 67], ['sheep', 51, 52], ['sheep', 69, 58], ['sheep', 45, 70],
  ['cow', 68, 62], ['cow', 48, 57], ['cow', 70, 50], ['cow', 44, 63],
  ['chicken', 55, 68], ['chicken', 61, 68], ['chicken', 64, 66], ['chicken', 53, 62], ['chicken', 66, 56], ['chicken', 58, 70]
];

const BLOCK_PARTICLES = {
  [BLOCK.GRASS]: [0x63a83f, 0x805a3c, 0x6fb647], [BLOCK.DIRT]: [0x805a3c, 0x6d4a30, 0x916948],
  [BLOCK.STONE]: [0x8b8e93, 0x7b7e84, 0x9b9ea3], [BLOCK.COBBLE]: [0x8d9096, 0x6e7076, 0x989ba0],
  [BLOCK.LOG]: [0x6d4d2e, 0x8b6742, 0x4f351f], [BLOCK.LEAVES]: [0x2f7c35, 0x3b8f41, 0x56ab54],
  [BLOCK.SAND]: [0xddca91, 0xd1bc7f, 0xead9a5], [BLOCK.PLANKS]: [0xb98b55, 0xc39560, 0x75512e],
  [BLOCK.WOOL]: [0xeceae1, 0xd5d1c2, 0xfcfbf6], [BLOCK.TORCH]: [0xffb43a, 0x8a5a2a, 0xffe27a],
  [BLOCK.TALLGRASS]: [0x4d9738, 0x64ad46, 0x3e812e], [BLOCK.FLOWER_RED]: [0xd9413b, 0x3f8a34, 0xffd75e],
  [BLOCK.FLOWER_YELLOW]: [0xf3c63f, 0x3f8a34, 0xffee80], [BLOCK.PATH]: [0x9b7d53, 0x8d7047, 0xaa8c61],
  [BLOCK.AUBE]: [0x61ecdf, 0xe7b84e, 0x1a2637], [BLOCK.PORTAL]: [0x7ce8f4, 0xffffff, 0x2d8fce]
};
const HARDNESS = {
  [BLOCK.LOG]: 0.85, [BLOCK.LEAVES]: 0.22, [BLOCK.STONE]: 1.25, [BLOCK.COBBLE]: 1.5,
  [BLOCK.DIRT]: 0.45, [BLOCK.GRASS]: 0.5, [BLOCK.SAND]: 0.45, [BLOCK.PLANKS]: 0.65,
  [BLOCK.WOOL]: 0.55, [BLOCK.PATH]: 0.45, [BLOCK.TORCH]: 0.04, [BLOCK.TALLGRASS]: 0.04,
  [BLOCK.FLOWER_RED]: 0.04, [BLOCK.FLOWER_YELLOW]: 0.04
};

const DEATH_TEXT = {
  zombie: 'Un zombie vous a terrassé sous la lune. Mais Steve aux Yeux Blancs veille : il vous ramènera près du feu.',
  skeleton: 'Les flèches du squelette ont eu raison de vous. Steve aux Yeux Blancs vous ramènera près du feu.',
  creeper: 'Un creeper a explosé à vos côtés. La clairière se souviendra du bruit… Steve vous ramènera près du feu.',
  fall: 'La chute fut trop haute. Steve aux Yeux Blancs vous ramènera près du feu.',
  unknown: 'La nuit était plus forte. Mais Steve aux Yeux Blancs veille : il vous ramènera près du feu.'
};

// ---------------------------------------------------------------------------
// Global runtime handles
// ---------------------------------------------------------------------------
let app, canvas, renderer, scene, camera, clockInfo, atlas, T, icons, world, kit, particles, hand, audio, hemi, sunLight;
let npc = null, npcMarker = null;
let isTouch = false, muted = false, hasSave = false, helpReturn = null, saveDirty = false;
let elapsed = 0, cosmT = 0, lastFrame = 0, playStart = 0, hintDelayUntil = 0, touchHintTimer = 0;
let targetBlock = null, targetMob = null, lastTargetKey = '', lastBlockLabel = '', lastMobLabel = '';
let miningProgress = 0, attackCooldown = 0, placeRepeat = 0, mineSoundTimer = 0, questTimer = 0, saveTimer = 0;
let winTimer = 0, winShown = false, pauseOpenedAt = 0, resetArmed = false, resetArmTimer = null;
let bannerTimer = null, hintRefreshAt = 0, lastMinuteInt = -1, dlg = null, suppressUnloadSave = false;
let attackHeld = false, wasPointerLocked = false, wasNight = false, hostileSpawnTimer = 0, animalSpawnTimer = 10;
let spawnSequences = 0, mobSeq = 0;
const keys = new Set();
const joy = { id: null, x: 0, y: 0, active: false };
const input = { jumpHeld: false, jumpBuf: 0, placeHeld: false };
let lookTouchId = null, lastTouchX = 0, lastTouchY = 0;

const mobs = [], pickups = [], gibs = [], arrows = [], flashes = [];
let torchPool = [], torchRefresh = 0, lastTorchKey = '';
let waterMat, cloudsMat, cloudGroup, stars, starsMat, fireflies, fireflyMat, fireflyBase = [];
let sunGroup, moonGroup, highlight, campfireFlame, campfireLight, fireGlowLight, portalLight, portalBeacon, portalSwirlT = 0;
let handLight = null, sky = null;

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _sunDir = new THREE.Vector3(), _moonDir = new THREE.Vector3();
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const COL = {
  day: new THREE.Color(0x7cc7ef), night: new THREE.Color(0x091428), dusk: new THREE.Color(0xef8c5e), dawn: new THREE.Color(0xf4ae7c),
  fogDay: new THREE.Color(0x9fd3ec), fogNight: new THREE.Color(0x0c1930), white: new THREE.Color(0xffffff), cloudNight: new THREE.Color(0x56628e),
  sun: new THREE.Color(0xfff0b8), moon: new THREE.Color(0xcfe0ff), hemiNight: new THREE.Color(0x354870), hemiDay: new THREE.Color(0xe3f4ff),
  groundDay: new THREE.Color(0x5c7048), groundNight: new THREE.Color(0x151c2b)
};

const player = {
  pos: new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z), vel: new THREE.Vector3(), yaw: 0, pitch: -0.05, roll: 0,
  onGround: true, inWater: false, headInWater: false, sprinting: false, movingGround: false, bob: 0,
  fallY: SPAWN.y, invuln: 0, hurtFlash: 0, shake: 0, coyote: 0
};

// ---------------------------------------------------------------------------
// Persistent state
// ---------------------------------------------------------------------------
function defaultState() {
  return {
    chapter: 1, won: false, portalActive: false, hp: 20,
    inv: { dirt: 0, stone: 0, planks: 0, torch: 0, meat: 0, wool: 0 },
    wood: 0, woodGathered: 0, planksCrafted: 0,
    shards: 0, shardsCollected: 0, toolTier: 'wood',
    slot: 0, kills: 0, day: 1, minutes: 450, playtime: 0,
    stats: { passiveKills: 0, hostileKills: 0, blocksMined: 0, crafted: 0 },
    gibs: []
  };
}
let state = defaultState();

function normalizeLoadedState(s) {
  const base = defaultState();
  if (!s || typeof s !== 'object') return base;
  Object.assign(base, s);
  base.inv = Object.assign({ dirt: 0, stone: 0, planks: 0, torch: 0, meat: 0, wool: 0 }, s.inv || {});
  base.stats = Object.assign({ passiveKills: 0, hostileKills: 0, blocksMined: 0, crafted: 0 }, s.stats || {});
  base.gibs = Array.isArray(s.gibs) ? s.gibs.filter((g) => g && g.kind && g.part && Number.isFinite(g.x)).map((g) => ({
    kind: String(g.kind), part: String(g.part), x: +g.x, y: +g.y || 12, z: +g.z,
    ry: +g.ry || 0, rx: +g.rx || 0, rz: +g.rz || 0, day: Math.max(1, g.day | 0 || 1)
  })).slice(-420) : [];
  base.chapter = clamp(base.chapter | 0, 1, 5);
  base.slot = clamp(base.slot | 0, 0, 8);
  base.hp = clamp(Number(base.hp) || 20, 1, 20);
  base.day = Math.max(1, base.day | 0);
  base.minutes = ((Number(base.minutes) || 450) % 1440 + 1440) % 1440;
  base.toolTier = base.toolTier === 'stone' ? 'stone' : 'wood';
  base.shards = clamp(base.shards | 0, 0, 8);
  base.shardsCollected = clamp(Math.max(base.shardsCollected | 0, base.shards), 0, 8);
  for (const k of ['dirt', 'stone', 'planks', 'torch', 'meat', 'wool']) base.inv[k] = Math.max(0, base.inv[k] | 0);
  base.wood = Math.max(0, base.wood | 0);
  base.woodGathered = Math.max(0, base.woodGathered | 0);
  base.planksCrafted = Math.max(0, base.planksCrafted | 0);
  base.kills = Math.max(0, base.kills | 0);
  base.playtime = Math.max(0, Number(base.playtime) || 0);
  base.won = !!base.won; base.portalActive = !!base.portalActive;
  if (base.chapter === 2 && base.woodGathered >= 4 && base.planksCrafted >= 1) base.chapter = 3;
  if (base.chapter === 4 && base.shards >= 8) base.chapter = 5;
  if (base.won) base.chapter = 5;
  return base;
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== 2 || !d.state) return null;
    return d;
  } catch { return null; }
}

function saveNow() {
  if (!world || state.mode === 'loading') return;
  try {
    const payload = {
      v: 2, savedAt: Date.now(), state,
      player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch },
      modified: [...world.modified.entries()].map(([k, id]) => { const [x, y, z] = k.split(',').map(Number); return { x, y, z, id }; })
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    saveDirty = false;
  } catch { /* storage may be unavailable (private mode) */ }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Time of day
// ---------------------------------------------------------------------------
function skyInfo(min) {
  min = ((min % 1440) + 1440) % 1440;
  const sunrise = 330, sunset = 1170;
  let theta;
  if (min >= sunrise && min <= sunset) theta = ((min - sunrise) / (sunset - sunrise)) * Math.PI;
  else {
    const nm = min > sunset ? min - sunset : min + 1440 - sunset;
    theta = Math.PI + (nm / (1440 - (sunset - sunrise))) * Math.PI;
  }
  const elev = Math.sin(theta);
  const dayF = smoothstep(-0.10, 0.24, elev);
  const nightF = 1 - smoothstep(-0.16, 0.10, elev);
  const night = elev < -0.03;
  let phase = 'Nuit', phaseCls = 'night';
  if (min >= 300 && min < 420) { phase = 'Aube'; phaseCls = 'dusk'; }
  else if (min >= 420 && min < 720) { phase = 'Matin'; phaseCls = ''; }
  else if (min >= 720 && min < 1050) { phase = 'Après-midi'; phaseCls = ''; }
  else if (min >= 1050 && min < 1230) {
    if (night) { phase = 'Nuit'; phaseCls = 'night'; }
    else { phase = 'Crépuscule'; phaseCls = 'dusk'; }
  }
  return { theta, elev, dayF, nightF, night, clock: fmtClock(min), phase, phaseCls, minutes: min };
}

// ---------------------------------------------------------------------------
// Quest helpers
// ---------------------------------------------------------------------------
function questInfo() {
  const ch = state.chapter;
  if (ch === 1) return { title: 'Le Réveil', objective: 'Parlez à Steve aux Yeux Blancs.', progress: 0, hint: 'Il vous attend près du feu de camp.' };
  if (ch === 2) {
    const w = Math.min(4, state.woodGathered), p = state.planksCrafted > 0 ? 4 : 0;
    return {
      title: 'Premiers Outils',
      objective: `Récoltez 4 bois (${w}/4) et taillez des planches avec C.`,
      progress: (w + p) / 8,
      hint: state.planksCrafted > 0 ? 'Rapportez vos planches… puis trouvez de la pierre.' : 'Frappez les arbres avec le clic gauche, puis appuyez sur C.'
    };
  }
  if (ch === 3) {
    const st = Math.min(3, state.inv.stone);
    return {
      title: 'La Forge du Gardien',
      objective: `Rapportez 3 pierres à Steve aux Yeux Blancs (${st}/3).`,
      progress: st / 3,
      hint: st >= 3 ? 'Steve peut forger vos outils : parlez-lui avec E.' : 'Minez les rochers autour du camp avec votre pioche.'
    };
  }
  if (ch === 4) {
    return {
      title: 'Les Ombres de la Nuit',
      objective: `Récoltez 8 éclats d’Aube (${Math.min(8, state.shards)}/8).`,
      progress: Math.min(8, state.shards) / 8,
      hint: 'Les créatures nocturnes en laissent tomber. Restez près de Steve.'
    };
  }
  return {
    title: 'Le Portail de l’Aube',
    objective: state.won ? 'L’Aube éternelle brille sur la clairière.' : 'Rallumez le Portail de l’Aube avec 8 éclats.',
    progress: state.won ? 1 : 0,
    hint: state.won ? 'Le monde est à vous : explorez, bâtissez, survivez.' : 'Approchez-vous du portail derrière le camp et appuyez sur E.'
  };
}

let lastQuestSignature = '';
function updateQuestUI() {
  const q = questInfo();
  const sig = `${state.chapter}|${q.objective}|${Math.round(q.progress * 100)}|${q.hint}`;
  if (sig === lastQuestSignature) return;
  lastQuestSignature = sig;
  $('quest-chapter').textContent = CHAPTER_META[state.chapter].roman;
  $('quest-step').textContent = `${state.chapter} / 5`;
  $('quest-title').textContent = q.title;
  $('quest-objective').textContent = q.objective;
  $('quest-bar').style.width = `${Math.round(clamp(q.progress, 0, 1) * 100)}%`;
  $('quest-hint').textContent = q.hint;
}

function advanceChapter(n, subOverride = '') {
  if (n <= state.chapter) return;
  state.chapter = Math.min(5, n);
  const meta = CHAPTER_META[state.chapter];
  showBanner(meta.roman, meta.title, subOverride || meta.bsub, { duration: 4200 });
  audio.play('quest');
  updateQuestUI();
  saveNow();
}

function checkQuest() {
  if (state.chapter === 2 && state.woodGathered >= 4 && state.planksCrafted >= 1) advanceChapter(3);
  else if (state.chapter === 4 && state.shards >= 8) advanceChapter(5);
  updateQuestUI();
}

// ---------------------------------------------------------------------------
// Banners, toasts, modals (DOM)
// ---------------------------------------------------------------------------
function showBanner(kicker, title, sub, opts = {}) {
  const el = $('banner');
  el.classList.remove('night', 'dawn', 'win', 'show');
  if (opts.tone) el.classList.add(opts.tone);
  $('banner-kicker').textContent = kicker;
  $('banner-title').textContent = title;
  $('banner-sub').textContent = sub || '';
  // force reflow so the transition restarts when banners overlap
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), opts.duration || 4200);
}

function toast(html, tone = '') {
  const stack = $('toast-stack');
  if (!stack) return;
  while (stack.children.length >= 4) stack.removeChild(stack.firstChild);
  const el = document.createElement('div');
  el.className = 'toast' + (tone ? ' ' + tone : '');
  el.innerHTML = html;
  stack.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3400);
}

function showLayer(id) { const el = $(id); if (el) el.classList.remove('hidden'); }
function hideLayer(id) { const el = $(id); if (el) el.classList.add('hidden'); }

function openStory() { showLayer('story-modal'); audio.play('click'); }
function closeStory() { hideLayer('story-modal'); }
function openHelp(returnTo = null) {
  helpReturn = returnTo;
  if (returnTo === 'pause') hideLayer('pause-modal');
  showLayer('help-modal');
  audio.play('click');
}
function closeHelp() {
  hideLayer('help-modal');
  if (helpReturn === 'pause' && state.mode === 'paused') showLayer('pause-modal');
  helpReturn = null;
  audio.play('click');
}

// ---------------------------------------------------------------------------
// Extra runtime handles and DOM builders
// ---------------------------------------------------------------------------
let hotbarEls = [], heartEls = [], compassEls = [], compassWidth = 360;
let sunMesh = null, moonMesh = null, starField = null, cloudMat = null, waterMesh = null;
let campfireGroup = null, campfireFlames = [], portalSwirl = null;
let pendingSave = null, lastPromptSig = '', uiSlow = 0, lastHandTier = '', handSwing = 0;

function fatal(message) {
  const el = $('fatal');
  if (!el) return;
  el.textContent = 'Impossible de lancer le monde.\n\n' + message + '\n\nEssayez un navigateur récent avec WebGL 2 activé.';
  el.classList.remove('hidden');
  const loading = $('loading');
  if (loading) loading.classList.add('fade-out');
}

function setLoading(p, text) {
  const fill = $('loading-fill'), step = $('loading-step');
  if (fill) fill.style.width = Math.round(p * 100) + '%';
  if (step && text) step.textContent = text;
}
const nextTick = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

function slotIcon(def) {
  if (def.id === 'sword') return state.toolTier === 'stone' ? icons.swordStone : icons.swordWood;
  if (def.id === 'pick') return state.toolTier === 'stone' ? icons.pickStone : icons.pickWood;
  return def.icon ? icons[def.icon] : '';
}
function slotCount(def) {
  if (def.special === 'shards') return state.shards;
  if (def.invKey) return state.inv[def.invKey] || 0;
  return -1;
}
function slotLabel(def, n) {
  if (def.id === 'sword') return `Épée en ${state.toolTier === 'stone' ? 'pierre' : 'bois'}`;
  if (def.id === 'pick') return `Pioche en ${state.toolTier === 'stone' ? 'pierre' : 'bois'}`;
  return n > 0 ? `${def.label} ×${n}` : def.label;
}

function buildUI() {
  // Portraits & resource icons (all procedural pixel-art)
  const face = createHeroFace(true);
  $('menu-face').src = face; $('ally-face').src = face; $('dialogue-face').src = face;
  $('res-wood-icon').src = icons.log;
  $('res-shard-icon').src = icons.shard;
  document.documentElement.style.setProperty('--heart', `url("${icons.heart}")`);

  // Hearts
  const hearts = $('hearts');
  hearts.innerHTML = '';
  heartEls = [];
  for (let i = 0; i < 10; i++) {
    const h = document.createElement('span'); h.className = 'heart';
    const fill = document.createElement('i'); h.appendChild(fill); hearts.appendChild(h);
    heartEls.push({ root: h, fill });
  }

  // Hotbar
  const bar = $('hotbar');
  bar.innerHTML = '';
  hotbarEls = [];
  SLOT_DEFS.forEach((def, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'slot'; b.dataset.slot = String(i);
    b.setAttribute('aria-label', `${def.label} (${i + 1})`);
    b.innerHTML = `<img alt="" draggable="false"><span class="slot-key">${i + 1}</span><span class="slot-count"></span>`;
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (state.mode === 'playing' || state.mode === 'paused') selectSlot(i);
    });
    bar.appendChild(b);
    hotbarEls.push({ btn: b, img: b.querySelector('img'), count: b.querySelector('.slot-count') });
  });

  // Compass strip
  const strip = $('compass-strip');
  strip.innerHTML = '';
  compassEls = [];
  const addCompass = (bearing, cls, html) => {
    const el = document.createElement('div');
    el.className = 'c-item ' + cls; el.innerHTML = html;
    strip.appendChild(el); compassEls.push({ el, bearing, portal: cls.includes('portal') });
  };
  ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((label, i) => {
    const cardinal = label.length === 1;
    addCompass(i * 45, cardinal ? 'cardinal' : 'mid', cardinal ? label : label);
  });
  for (let a = 0; a < 360; a += 15) {
    if (a % 45 === 0) continue;
    addCompass(a, 'tick', '<i></i>');
  }
  addCompass(0, 'portal', '<i></i><span>PORTAIL</span>');
  compassWidth = 360;
}

function refreshHearts() {
  const hp = clamp(state.hp, 0, 20);
  for (let i = 0; i < heartEls.length; i++) {
    const v = clamp(hp - i * 2, 0, 2) / 2;
    const h = heartEls[i];
    h.fill.style.width = Math.round(v * 100) + '%';
    h.root.classList.toggle('full', v >= 0.999);
    h.root.classList.toggle('half', v > 0 && v < 0.999);
  }
  const num = $('health-num');
  if (num) num.textContent = `${Math.max(0, Math.ceil(hp))} / 20`;
}

function refreshHotbar() {
  SLOT_DEFS.forEach((def, i) => {
    const el = hotbarEls[i]; if (!el) return;
    const n = slotCount(def);
    const sel = state.slot === i;
    el.btn.classList.toggle('selected', sel);
    const src = slotIcon(def);
    if (el.img.getAttribute('src') !== src) el.img.src = src;
    el.btn.classList.toggle('empty', n === 0);
    if (n >= 0) {
      el.count.textContent = String(n);
      el.count.style.display = '';
      el.count.classList.toggle('zero', n === 0);
    } else {
      el.count.textContent = ''; el.count.style.display = 'none';
    }
    if (sel) $('selected-name').textContent = slotLabel(def, n);
  });
  const pick = SLOT_DEFS[state.slot];
  $('selected-name').textContent = slotLabel(pick, slotCount(pick));
}

function refreshHUD() {
  refreshHearts();
  refreshHotbar();
  $('res-wood').textContent = String(state.wood);
  $('res-shards').textContent = String(Math.min(8, state.shards));
  $('res-gibs').textContent = String(state.gibs.length);
}

function selectSlot(i) {
  const n = ((i % SLOT_DEFS.length) + SLOT_DEFS.length) % SLOT_DEFS.length;
  if (state.slot === n) return;
  state.slot = n;
  if (hand) hand.setItem(state.slot, state.toolTier);
  lastHandTier = state.slot + '|' + state.toolTier;
  audio.play('click');
  refreshHotbar();
}

function updateClockUI(info) {
  $('day-label').textContent = `Jour ${state.day}`;
  $('clock-label').textContent = info.clock;
  const icon = $('time-icon'), pill = $('phase-pill');
  icon.className = 'time-icon ' + (info.night ? 'moon' : 'sun');
  pill.className = 'phase-pill ' + info.phaseCls;
  pill.textContent = info.phase;
}

// ---------------------------------------------------------------------------
// Renderer, scene, lights, sky & decorative world dressing
// ---------------------------------------------------------------------------
function makeCloudMaterial() {
  return new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.84, emissive: 0x333c4e, emissiveIntensity: 0.5 });
}

function buildWaterMesh() {
  const pos = [], idx = [];
  const y = WATER_LEVEL - 0.12;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const top = world.getBlock(x, WATER_LEVEL - 1, z);
    if (top !== BLOCK.WATER) continue;
    const b = pos.length / 3;
    pos.push(x, y, z, x, y, z + 1, x + 1, y, z + 1, x + 1, y, z);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  waterMat = new THREE.MeshPhongMaterial({
    color: 0x3b9fdc, transparent: true, opacity: 0.7, shininess: 95, specular: 0xaee9ff,
    depthWrite: false, side: THREE.DoubleSide
  });
  waterMesh = new THREE.Mesh(g, waterMat);
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);
}

function buildSky() {
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe6a0, fog: false, toneMapped: false });
  sunMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), sunMat);
  sunMesh.rotation.set(0.6, 0.7, 0.25);
  scene.add(sunMesh);

  const moonMat = new THREE.MeshBasicMaterial({ color: 0xdbe8ff, fog: false, toneMapped: false });
  moonMesh = new THREE.Mesh(new THREE.BoxGeometry(7.5, 7.5, 7.5), moonMat);
  moonMesh.rotation.set(0.3, 0.5, 0.4);
  scene.add(moonMesh);

  // Stars on a large sphere around the camera
  const N = 620, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, y = Math.random() * 0.95 - 0.05, r = Math.sqrt(Math.max(0, 1 - y * y)) * 195;
    sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = y * 185, sp[i * 3 + 2] = Math.sin(a) * r;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starsMat = new THREE.PointsMaterial({ color: 0xe8f2ff, size: 1.25, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
  starField = new THREE.Points(sg, starsMat); starField.frustumCulled = false; scene.add(starField);

  // Voxel clouds
  cloudMat = makeCloudMaterial();
  cloudGroup = new THREE.Group(); scene.add(cloudGroup);
  const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 15; i++) {
    const c = new THREE.Group();
    const parts = 3 + ((Math.random() * 3) | 0);
    for (let j = 0; j < parts; j++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.scale.set(rand(7, 15), rand(2.4, 4), rand(4, 8));
      m.position.set(j * 5 - parts * 2 + rand(-2, 2), rand(-0.6, 0.6), rand(-3, 3));
      c.add(m);
    }
    c.position.set(rand(-45, 175), rand(49, 62), rand(-40, 170));
    cloudGroup.add(c);
  }

  // Fireflies drifting around the clearing
  const F = 44, fp = new Float32Array(F * 3);
  fireflyBase = [];
  for (let i = 0; i < F; i++) {
    const a = Math.random() * Math.PI * 2, rr = 4 + Math.random() * 18;
    const x = CAMP_X + Math.cos(a) * rr, z = CAMP_Z + Math.sin(a) * rr;
    const y = Math.max(world.walkY(x, z), 11.5) + 0.7 + Math.random() * 2.3;
    fp[i * 3] = x; fp[i * 3 + 1] = y; fp[i * 3 + 2] = z;
    fireflyBase.push({ x, y, z, ph: Math.random() * 6.28, sp: rand(0.4, 1.1) });
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fireflyMat = new THREE.PointsMaterial({ color: 0xd9ff88, size: 0.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  fireflies = new THREE.Points(fg, fireflyMat); fireflies.frustumCulled = false; scene.add(fireflies);
}

function buildCampfire() {
  campfireGroup = new THREE.Group();
  campfireGroup.position.set(CAMPFIRE.x, CAMPFIRE.y, CAMPFIRE.z);
  scene.add(campfireGroup);

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8a8c8f });
  const stoneGeo = new THREE.BoxGeometry(0.32, 0.2, 0.28);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.Mesh(stoneGeo, stoneMat);
    s.position.set(Math.cos(a) * 0.58, 0.1, Math.sin(a) * 0.58);
    s.rotation.y = -a + rand(-0.3, 0.3); s.scale.set(rand(0.8, 1.2), rand(0.8, 1.1), rand(0.85, 1.15));
    s.castShadow = true; campfireGroup.add(s);
  }
  const logMat = new THREE.MeshLambertMaterial({ color: 0x5f3d24, emissive: 0x2a1206, emissiveIntensity: 0.5 });
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.95), logMat);
    log.position.set(Math.cos(i * 1.57) * 0.18, 0.27, Math.sin(i * 1.57) * 0.18);
    log.rotation.set(0.42, i * 1.57, 0); log.castShadow = true; campfireGroup.add(log);
  }
  const fireTex = createFireTexture();
  const flameMat = new THREE.MeshBasicMaterial({ map: fireTex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  campfireFlames = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.35), flameMat);
    f.position.y = 0.92; f.rotation.y = i * Math.PI / 3;
    f.userData.baseRot = f.rotation.y;
    campfireGroup.add(f); campfireFlames.push(f);
  }
  campfireLight = new THREE.PointLight(0xff9b3d, 42, 22, 2);
  campfireLight.position.set(0, 1.05, 0);
  campfireGroup.add(campfireLight);
  fireGlowLight = new THREE.PointLight(0xff6a1b, 9, 28, 2);
  fireGlowLight.position.set(0, 1.7, 0);
  campfireGroup.add(fireGlowLight);
}

function buildPortalFx() {
  const center = new THREE.Vector3(PORTAL_CENTER.x, PORTAL_CENTER.y, PORTAL_CENTER.z);
  portalLight = new THREE.PointLight(0x6ff2ff, 0, 24, 2);
  portalLight.position.set(center.x, center.y + 0.2, center.z + 1.3);
  scene.add(portalLight);

  const swirlTex = T.portalSwirl.clone();
  swirlTex.needsUpdate = true;
  portalSwirl = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 2.96),
    new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })
  );
  portalSwirl.position.set(center.x, center.y, PORTAL.z + 0.57);
  portalSwirl.visible = false;
  scene.add(portalSwirl);

  const bg = new THREE.CylinderGeometry(1.5, 1.0, 38, 18, 1, true);
  portalBeacon = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({
    color: 0x7defff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, fog: false, toneMapped: false
  }));
  portalBeacon.position.set(center.x, center.y + 19.5, center.z + 0.2);
  portalBeacon.visible = false;
  scene.add(portalBeacon);
}

function initRenderer() {
  canvas = $('scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = COL.day.clone();
  scene.fog = new THREE.Fog(COL.fogDay.clone(), 34, 104);

  camera = new THREE.PerspectiveCamera(70, window.innerWidth / Math.max(1, window.innerHeight), 0.045, 420);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  hemi = new THREE.HemisphereLight(COL.hemiDay.clone(), COL.groundDay.clone(), 1.25);
  scene.add(hemi);

  sunLight = new THREE.DirectionalLight(0xfff1d2, 2.7);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 135;
  sunLight.shadow.camera.left = -34; sunLight.shadow.camera.right = 34;
  sunLight.shadow.camera.top = 34; sunLight.shadow.camera.bottom = -34;
  sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight); scene.add(sunLight.target);

  handLight = new THREE.PointLight(0xffe7c2, 2.2, 6.5, 2);
  handLight.position.set(0.15, 0.2, -0.2);
  camera.add(handLight);

  highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
    new THREE.LineBasicMaterial({ color: 0x10140e, transparent: true, opacity: 0.8 })
  );
  highlight.visible = false; highlight.renderOrder = 4;
  scene.add(highlight);
}

function onResize() {
  if (!renderer || !camera) return;
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  compassWidth = $('compass') ? $('compass').clientWidth || 360 : 360;
}

// ---------------------------------------------------------------------------
// Sky, lighting, torches and ambient effects
// ---------------------------------------------------------------------------
const WATER_DAY = new THREE.Color(0x3b9fdc), WATER_NIGHT = new THREE.Color(0x173c66);
const _focus = new THREE.Vector3(), _menuFocus = new THREE.Vector3(CAMP_X, 14.2, 58.5);
const _sunColorDusk = new THREE.Color(0xffb56b);
let torchLightLevels = [0, 0, 0, 0, 0, 0, 0];

function createTorchPool() {
  torchPool = [];
  lastTorchKey = '';
  for (let i = 0; i < 7; i++) {
    const l = new THREE.PointLight(0xffb45a, 0, 10, 2);
    l.position.set(0, -100, 0); scene.add(l); torchPool.push(l);
  }
}

function updateEnvironment(dt, minutes, t) {
  const info = skyInfo(minutes);
  const theta = info.theta, elev = info.elev;
  _sunDir.set(Math.cos(theta) * 0.86, Math.sin(theta), 0.38).normalize();
  _moonDir.copy(_sunDir).multiplyScalar(-1);

  const dayF = info.dayF, nightF = info.nightF;
  const duskF = clamp(1 - Math.abs(elev) * 3.4, 0, 1);

  // Sky, horizon fog and hemisphere fill
  _c1.copy(COL.night).lerp(COL.day, dayF).lerp(COL.dusk, duskF * 0.48);
  scene.background.copy(_c1);
  _c1.copy(COL.fogNight).lerp(COL.fogDay, dayF).lerp(COL.dusk, duskF * 0.34);
  scene.fog.color.copy(_c1);
  hemi.color.copy(COL.hemiNight).lerp(COL.hemiDay, dayF).lerp(COL.dusk, duskF * 0.22);
  hemi.groundColor.copy(COL.groundNight).lerp(COL.groundDay, dayF);
  hemi.intensity = lerp(0.86, 1.34, dayF);

  // One shadow-casting directional light plays both sun and moon
  const sunI = smoothstep(-0.075, 0.17, elev);
  const moonI = smoothstep(-0.025, -0.16, elev);
  const focus = (state.mode === 'menu' || state.mode === 'loading') ? _menuFocus : player.pos;
  _focus.copy(focus);
  if (sunI >= moonI) {
    _c2.copy(COL.sun).lerp(_sunColorDusk, clamp(duskF * 0.85, 0, 0.8));
    sunLight.color.copy(_c2);
    sunLight.intensity = sunI * 3.05;
    _v1.copy(_sunDir);
  } else {
    sunLight.color.copy(COL.moon);
    sunLight.intensity = moonI * 0.95;
    _v1.copy(_moonDir);
  }
  sunLight.target.position.copy(_focus);
  sunLight.position.copy(_focus).addScaledVector(_v1, 64);
  sunLight.target.updateMatrixWorld();

  // Sun & moon cubes
  sunMesh.position.copy(camera.position).addScaledVector(_sunDir, 188);
  sunMesh.lookAt(camera.position);
  sunMesh.visible = true;
  moonMesh.position.copy(camera.position).addScaledVector(_moonDir, 188);
  moonMesh.lookAt(camera.position);
  moonMesh.visible = true;

  // Stars
  starsMat.opacity = nightF * 0.92;
  starField.visible = nightF > 0.015;
  starField.position.copy(camera.position);

  // Clouds
  cloudMat.color.copy(COL.cloudNight).lerp(COL.white, 0.2 + dayF * 0.74);
  for (const c of cloudGroup.children) {
    c.position.x += dt * 1.05;
    if (c.position.x > 180) c.position.x = -48;
  }

  // Fireflies
  if (fireflies) {
    fireflies.visible = nightF > 0.02;
    fireflyMat.opacity = Math.min(1, nightF * 1.15);
    if (fireflies.visible) {
      const arr = fireflies.geometry.attributes.position.array;
      for (let i = 0; i < fireflyBase.length; i++) {
        const b = fireflyBase[i], k = t * b.sp + b.ph;
        arr[i * 3] = b.x + Math.sin(k) * 0.8;
        arr[i * 3 + 1] = b.y + Math.sin(k * 1.7) * 0.35;
        arr[i * 3 + 2] = b.z + Math.cos(k * 0.8) * 0.8;
      }
      fireflies.geometry.attributes.position.needsUpdate = true;
    }
  }

  // Water shimmer
  if (waterMat) {
    waterMat.color.copy(WATER_NIGHT).lerp(WATER_DAY, dayF);
    waterMat.opacity = 0.68 + Math.sin(t * 1.35) * 0.025;
    waterMat.specular.setHex(dayF > 0.4 ? 0xaee9ff : 0x6fa8d8);
  }

  // Torch point-light pool (nearest seven torches around the action)
  torchRefresh -= dt;
  const torchStrength = 10 + nightF * 22 + (1 - dayF) * 4;
  if (torchRefresh <= 0) {
    torchRefresh = 0.22;
    const lights = world.getLights();
    const fx = _focus.x, fz = _focus.z;
    lights.sort((a, b) => ((a.x - fx) ** 2 + (a.z - fz) ** 2) - ((b.x - fx) ** 2 + (b.z - fz) ** 2));
    const n = Math.min(torchPool.length, lights.length);
    for (let i = 0; i < torchPool.length; i++) {
      if (i < n) {
        const src = lights[i];
        torchPool[i].position.set(src.x + 0.5, src.y + 0.72, src.z + 0.5);
        torchLightLevels[i] = 1 - (Math.min(n, 7) ? i / 14 : 0);
      } else {
        torchLightLevels[i] = 0;
        torchPool[i].position.set(0, -100, 0);
      }
    }
  }
  for (let i = 0; i < torchPool.length; i++) {
    const flick = 0.9 + Math.sin(t * 9.1 + i * 2.3) * 0.07 + Math.sin(t * 17.3 + i) * 0.035;
    torchPool[i].intensity = torchLightLevels[i] * torchStrength * flick;
  }
}

function updateAmbientFX(dt, t, info) {
  // Campfire flames & flickering light
  for (let i = 0; i < campfireFlames.length; i++) {
    const f = campfireFlames[i];
    const k = 1 + Math.sin(t * 8.5 + i * 2.1) * 0.1;
    f.scale.set(0.9 + Math.sin(t * 5.2 + i) * 0.08, k, 1);
    f.rotation.y = f.userData.baseRot + Math.sin(t * 2.7 + i * 1.7) * 0.16;
  }
  const nightF = info ? info.nightF : 0;
  campfireLight.intensity = 36 + nightF * 16 + Math.sin(t * 12.7) * 4.2 + Math.sin(t * 23.1) * 2.2;
  fireGlowLight.intensity = 7 + nightF * 6 + Math.sin(t * 6.3) * 1.4;

  // Portal
  const active = state.portalActive;
  portalSwirl.visible = active; portalBeacon.visible = active;
  if (active) {
    portalSwirlT += dt;
    portalSwirl.rotation.z = Math.sin(t * 0.9) * 0.035;
    portalSwirl.material.opacity = 0.38 + Math.sin(t * 2.8) * 0.12;
    portalSwirl.scale.set(1 + Math.sin(t * 3.1) * 0.015, 1 + Math.sin(t * 2.3) * 0.01, 1);
    portalLight.intensity = 36 + Math.sin(t * 4.2) * 7;
    portalBeacon.material.opacity = 0.13 + Math.sin(t * 1.9) * 0.035;
    portalBeacon.rotation.y = t * 0.25;
    portalBeacon.scale.set(1 + Math.sin(t * 1.3) * 0.06, 1, 1 + Math.sin(t * 1.3) * 0.06);
  } else {
    portalLight.intensity = 0;
  }
  if (handLight) handLight.intensity = 2.0 + nightF * 1.4;
}

// ---------------------------------------------------------------------------
// Input wiring (keyboard, mouse, pointer lock, touch controls)
// ---------------------------------------------------------------------------
let mouseDrag = null, lastClickHint = '';

const lockedNow = () => document.pointerLockElement === canvas;
function requestPointerLock() {
  if (isTouch || state.mode !== 'playing' || lockedNow()) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch { /* pointer lock can be refused outside a user gesture */ }
}
function releasePointerLock() {
  if (lockedNow()) { try { document.exitPointerLock(); } catch { /* ignore */ } }
}
function lookBy(dx, dy) {
  if (state.mode !== 'playing') return;
  player.yaw -= dx * 0.00225;
  player.pitch = clamp(player.pitch - dy * 0.00215, -1.5, 1.5);
}
function toggleMute() {
  setMuted(!muted);
  if (!muted) audio.play('click');
  toast(muted ? 'Son <b>coupé</b>' : 'Son <b>rétabli</b>');
}
function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
  if (audio) audio.setMuted(muted);
  const btn = $('btn-mute'); if (btn) btn.classList.toggle('muted', muted);
}

function endJoy() {
  joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
  const knob = $('joy-knob'); if (knob) knob.style.transform = 'translate(0px,0px)';
}

function setupInput() {
  // ---- Keyboard ------------------------------------------------------------
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'KeyM' && !e.repeat) { toggleMute(); return; }
    const helpOpen = !$('help-modal').classList.contains('hidden');
    const storyOpen = !$('story-modal').classList.contains('hidden');

    if (code === 'Escape') {
      if (helpOpen) { e.preventDefault(); closeHelp(); return; }
      if (storyOpen) { e.preventDefault(); closeStory(); return; }
      if (state.mode === 'playing') { e.preventDefault(); openPause(); return; }
      if (state.mode === 'paused') { e.preventDefault(); resumeGame(); return; }
      return;
    }
    if (state.mode === 'dialogue') {
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') {
        e.preventDefault(); if (!e.repeat) advanceDialogue();
      }
      return;
    }
    if (state.mode !== 'playing') return;
    if (code === 'KeyE') { e.preventDefault(); if (!e.repeat) doInteract(); return; }
    if (code === 'KeyC') { e.preventDefault(); if (!e.repeat) craftPlanks(); return; }
    if (code === 'Space') {
      e.preventDefault();
      if (!e.repeat) { input.jumpHeld = true; input.jumpBuf = 0.15; }
      keys.add(code); return;
    }
    if (code.startsWith('Digit')) {
      const n = parseInt(code.slice(5), 10);
      if (n >= 1 && n <= 9) { if (!e.repeat) selectSlot(n - 1); return; }
    }
    keys.add(code);
    if (code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') input.jumpHeld = false;
  });
  window.addEventListener('blur', () => {
    keys.clear(); attackHeld = false; input.jumpHeld = false; mouseDrag = null; endJoy();
  });

  // ---- Mouse & pointer lock ------------------------------------------------
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (state.mode !== 'playing' || isTouch) return;
    if (e.button === 0) {
      if (!lockedNow()) { requestPointerLock(); mouseDrag = { x: e.clientX, y: e.clientY }; }
      attackHeld = true;
    } else if (e.button === 2) {
      e.preventDefault();
      useSlot();
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) { attackHeld = false; mouseDrag = null; }
  });
  window.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    if (lockedNow()) lookBy(e.movementX || 0, e.movementY || 0);
    else if (mouseDrag && (e.buttons & 1)) {
      lookBy(e.clientX - mouseDrag.x, e.clientY - mouseDrag.y);
      mouseDrag.x = e.clientX; mouseDrag.y = e.clientY;
    }
  });
  document.addEventListener('pointerlockchange', () => {
    const locked = lockedNow();
    if (locked) { wasPointerLocked = true; }
    else if (wasPointerLocked) {
      wasPointerLocked = false;
      attackHeld = false;
      if (state.mode === 'playing') openPause();
    }
  });
  document.addEventListener('pointerlockerror', () => { wasPointerLocked = false; });
  window.addEventListener('wheel', (e) => {
    if (state.mode !== 'playing') return;
    e.preventDefault();
    selectSlot(state.slot + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  // ---- Touch: look on the canvas ------------------------------------------
  canvas.addEventListener('touchstart', (e) => {
    if (state.mode !== 'playing' || lookTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId = t.identifier; lastTouchX = t.clientX; lastTouchY = t.clientY;
    $('touch-look-hint')?.classList.add('hide');
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (state.mode !== 'playing' || lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== lookTouchId) continue;
      lookBy((t.clientX - lastTouchX) * 2.15, (t.clientY - lastTouchY) * 2.15);
      lastTouchX = t.clientX; lastTouchY = t.clientY;
      e.preventDefault(); break;
    }
  }, { passive: false });
  const endLook = (e) => {
    for (const t of e.changedTouches) if (t.identifier === lookTouchId) { lookTouchId = null; break; }
  };
  canvas.addEventListener('touchend', endLook);
  canvas.addEventListener('touchcancel', endLook);

  // ---- Touch: joystick -----------------------------------------------------
  const joyZone = $('joy-zone'), joyBase = $('joy-base'), joyKnob = $('joy-knob');
  const joyMove = (e) => {
    const r = joyBase.getBoundingClientRect();
    const max = Math.max(30, r.width * 0.34);
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    joy.x = dx / max; joy.y = -dy / max;
    joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  joyZone.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    e.preventDefault(); e.stopPropagation();
    joy.id = e.pointerId; joy.active = true;
    try { joyZone.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    joyMove(e);
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    e.preventDefault(); joyMove(e);
  });
  const joyEnd = (e) => { if (e.pointerId === joy.id) endJoy(); };
  joyZone.addEventListener('pointerup', joyEnd);
  joyZone.addEventListener('pointercancel', joyEnd);
  joyZone.addEventListener('lostpointercapture', joyEnd);

  // ---- Touch: action buttons ----------------------------------------------
  const bindBtn = (id, down, up) => {
    const el = $(id); if (!el) return;
    const press = (e) => {
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      el.classList.add('down'); down();
    };
    const release = (e) => {
      if (e) { e.preventDefault(); }
      el.classList.remove('down'); if (up) up();
    };
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', () => { el.classList.remove('down'); if (up) up(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  bindBtn('t-attack', () => { attackHeld = true; }, () => { attackHeld = false; });
  bindBtn('t-jump', () => { input.jumpHeld = true; input.jumpBuf = 0.15; }, () => { input.jumpHeld = false; });
  bindBtn('t-place', () => { useSlot(); }, null);
  bindBtn('t-interact', () => { doInteract(); }, null);

  // Prevent pinch/scroll gestures from hijacking the game surface
  $('hud').addEventListener('touchmove', (e) => {
    if (!e.target.closest('#joy-zone') && !e.target.closest('#touch-actions')) e.preventDefault();
  }, { passive: false });
}

// ---------------------------------------------------------------------------
// Player physics & camera
// ---------------------------------------------------------------------------
const _wishF = new THREE.Vector3(), _wishR = new THREE.Vector3(), _wish = new THREE.Vector3();

function updatePlayer(dt, info) {
  player.invuln = Math.max(0, player.invuln - dt);
  attackCooldown = Math.max(0, attackCooldown - dt);
  player.shake = Math.max(0, player.shake - dt * 2.3);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  input.jumpBuf = Math.max(0, input.jumpBuf - dt);

  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) ix -= 1;
  ix += joy.x; iz += joy.y;
  const il = Math.hypot(ix, iz);
  if (il > 1) { ix /= il; iz /= il; }

  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  const wx = fx * iz + rx * ix, wz = fz * iz + rz * ix;

  const feetWater = world.blockAt(player.pos.x, player.pos.y + 0.12, player.pos.z) === BLOCK.WATER;
  const bodyWater = world.blockAt(player.pos.x, player.pos.y + 0.55, player.pos.z) === BLOCK.WATER;
  const headWater = world.blockAt(player.pos.x, player.pos.y + EYE, player.pos.z) === BLOCK.WATER;
  const inWater = feetWater || bodyWater;
  const wasInWater = player.inWater;
  player.inWater = inWater; player.headInWater = headWater;
  if (inWater && !wasInWater) audio.play('splash');
  $('water-overlay').classList.toggle('on', headWater);

  // Fresh water resets fall height
  if (inWater) player.fallY = player.pos.y;

  const movingInput = il > 0.08;
  const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || (isTouch && il > 0.92)) && iz > 0.15 && !player.inWater;
  player.sprinting = sprint;
  const maxSpeed = player.inWater ? 2.7 : sprint ? 5.9 : 4.35;
  const targetVx = wx * maxSpeed, targetVz = wz * maxSpeed;
  const accel = (player.onGround || player.inWater) ? 13 : 4.5;
  const k = Math.min(1, accel * dt);
  player.vel.x += (targetVx - player.vel.x) * k;
  player.vel.z += (targetVz - player.vel.z) * k;

  // Jump / swim
  player.coyote = player.onGround ? 0.1 : Math.max(0, player.coyote - dt);
  if (input.jumpBuf > 0 && (player.coyote > 0 || player.inWater)) {
    if (player.inWater) player.vel.y = Math.max(player.vel.y, 3.6);
    else { player.vel.y = 7.7; player.onGround = false; player.coyote = 0; }
    input.jumpBuf = 0;
  }
  if (player.inWater) {
    const targetVy = input.jumpHeld ? 3.3 : -1.25;
    player.vel.y += (targetVy - player.vel.y) * Math.min(1, 4.2 * dt);
  } else {
    player.vel.y -= 25.5 * dt;
    if (player.vel.y < -36) player.vel.y = -36;
  }

  const r = HALF_W, h = HEIGHT;
  const tryAxis = (dx, dz) => {
    if (dx === 0 && dz === 0) return;
    const nx = player.pos.x + dx, nz = player.pos.z + dz;
    const hits = (px, py, pz) => world.collides(px - r, py + 0.001, pz - r, px + r, py + h - 0.001, pz + r);
    if (!hits(nx, player.pos.y, nz)) { player.pos.x = nx; player.pos.z = nz; return; }
    // Auto-step over a single block (helpful on the rolling meadow)
    if (player.onGround || player.inWater) {
      for (const lift of [1.01, 0.56]) {
        const sy = player.pos.y + lift;
        if (!hits(nx, sy, nz)) {
          player.pos.x = nx; player.pos.z = nz; player.pos.y = sy;
          if (player.vel.y < 0) player.vel.y = 0;
          return;
        }
      }
    }
    if (dx !== 0) player.vel.x = 0;
    if (dz !== 0) player.vel.z = 0;
  };
  tryAxis(player.vel.x * dt, 0);
  tryAxis(0, player.vel.z * dt);

  // Vertical integration
  const ny = player.pos.y + player.vel.y * dt;
  const bodyNow = (py) => world.collides(player.pos.x - r, py, player.pos.z - r, player.pos.x + r, py + h, player.pos.z + r);
  if (bodyNow(ny)) {
    if (player.vel.y <= 0) {
      const landY = Math.floor(ny) + 1;
      if (!inWater && player.fallY - landY > 3.3) {
        const dmg = Math.min(14, Math.ceil((player.fallY - landY - 3.0) * 1.6));
        damagePlayer(dmg, 'fall');
        if (state.mode !== 'playing') return;
      } else if (!inWater && player.fallY - landY > 1.2) {
        audio.play('fall');
      }
      player.pos.y = landY; player.vel.y = 0; player.onGround = true; player.fallY = player.pos.y;
    } else {
      // bumped head: stay beneath the ceiling
      player.vel.y = 0;
    }
  } else {
    player.pos.y = ny;
    player.onGround = false;
    if (player.pos.y > player.fallY) player.fallY = player.pos.y;
  }

  // Fall protection / safety net
  if (player.pos.y < -8) {
    player.pos.set(SPAWN.x, SPAWN.y, SPAWN.z); player.vel.set(0, 0, 0); player.fallY = SPAWN.y;
    damagePlayer(4, 'fall');
    if (state.mode !== 'playing') return;
  }

  // Head bob & body state
  const hs = Math.hypot(player.vel.x, player.vel.z);
  player.movingGround = player.onGround && hs > 0.55;
  if (player.movingGround) player.bob += dt * (sprint ? 12.5 : 9.2);
  else player.bob += dt * 1.4;

  // Hand animation state
  hand.state.moving = player.movingGround;
  hand.state.walkPhase = player.bob;
  hand.state.mining = false;
  hand.state.swing = Math.max(0, hand.state.swing);

  // Apply camera transform
  const bobAmt = player.movingGround ? Math.min(1, hs / 4.3) : 0;
  const bobY = Math.abs(Math.sin(player.bob)) * 0.048 * bobAmt;
  const bobX = Math.sin(player.bob * 0.5) * 0.026 * bobAmt;
  const shake = player.shake;
  const shx = shake > 0 ? Math.sin(elapsed * 71) * shake * 0.045 : 0;
  const shy = shake > 0 ? Math.cos(elapsed * 63) * shake * 0.05 : 0;
  camera.position.set(
    player.pos.x + rx * bobX + shx,
    player.pos.y + EYE + bobY + shy,
    player.pos.z + rz * bobX
  );
  const roll = -ix * 0.012 * bobAmt + (shake > 0 ? Math.sin(elapsed * 55) * shake * 0.025 : 0);
  camera.rotation.set(player.pitch + (shake > 0 ? Math.sin(elapsed * 47) * shake * 0.02 : 0), player.yaw, roll, 'YXZ');
  const wantFov = state.mode === 'menu' ? 56 : (sprint ? 75.5 : 71);
  const nextFov = camera.fov + (wantFov - camera.fov) * Math.min(1, dt * 7);
  if (Math.abs(nextFov - camera.fov) > 0.005) { camera.fov = nextFov; camera.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------------------
// Targeting, mining, attacks & item use
// ---------------------------------------------------------------------------
function rayMobHit(origin, dir, mob) {
  const pad = 0.14;
  const minX = mob.pos.x - mob.radius - pad, maxX = mob.pos.x + mob.radius + pad;
  const minY = mob.pos.y - 0.05, maxY = mob.pos.y + mob.height * 0.94 + pad * 0.4;
  const minZ = mob.pos.z - mob.radius - pad, maxZ = mob.pos.z + mob.radius + pad;
  let tmin = 0, tmax = REACH + 0.5;
  const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
  const mn = [minX, minY, minZ], mx = [maxX, maxY, maxZ];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-7) { if (o[a] < mn[a] || o[a] > mx[a]) return null; continue; }
    let t1 = (mn[a] - o[a]) / d[a], t2 = (mx[a] - o[a]) / d[a];
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

function blockBurst(x, y, z, id, count = 9, speed = 3) {
  const cols = BLOCK_PARTICLES[id] || [0xa7a7a7];
  particles.burst(x + 0.5, y + 0.55, z + 0.5, cols, count, speed, {
    size: 0.1, life: 0.65, gravity: 16, up: 0.55, spread: 0.55, floor: y + 0.03
  });
}

function damagePlayer(amount, source, dir = null) {
  if (state.mode !== 'playing' || player.invuln > 0 || amount <= 0) return;
  player.invuln = 0.62;
  state.hp = Math.max(0, state.hp - amount);
  player.hurtFlash = 0.55; player.shake = Math.max(player.shake, 0.55);
  if (dir) {
    const len = Math.hypot(dir.x, dir.z) || 1;
    player.vel.x += (dir.x / len) * 5.0;
    player.vel.z += (dir.z / len) * 5.0;
    player.vel.y = Math.max(player.vel.y, 3.1);
    player.onGround = false;
    if (player.pos.y > player.fallY) player.fallY = player.pos.y;
  }
  audio.play('hurt');
  const overlay = $('damage-overlay');
  overlay.classList.remove('hit'); void overlay.offsetWidth; overlay.classList.add('hit');
  refreshHearts();
  if (state.hp <= 0) die(source);
}

function handleBlockBroken(hit) {
  const { x, y, z, id } = hit;
  if (isUnbreakable(id)) return;
  if (!world.setBlock(x, y, z, BLOCK.AIR, true)) return;
  state.stats.blocksMined++;
  blockBurst(x, y, z, id, 14, 3.6);
  audio.play('break');
  saveDirty = true;
  let changed = false;
  if (id === BLOCK.LOG) {
    state.wood++; state.woodGathered++;
    toast(state.chapter === 2 ? `<b>Bois +1</b> · ${Math.min(4, state.woodGathered)}/4 récoltés` : '<b>Bois +1</b>');
    changed = true;
  } else if (id === BLOCK.GRASS || id === BLOCK.DIRT || id === BLOCK.PATH) {
    state.inv.dirt++; changed = true;
  } else if (id === BLOCK.STONE || id === BLOCK.COBBLE) {
    state.inv.stone++; changed = true;
  } else if (id === BLOCK.PLANKS) {
    state.inv.planks++; changed = true;
  } else if (id === BLOCK.WOOL) {
    state.inv.wool++; changed = true;
  } else if (id === BLOCK.TORCH) {
    state.inv.torch++; changed = true;
  } else if (id === BLOCK.LEAVES && Math.random() < 0.24) {
    state.inv.planks++; changed = true;
  }
  if (changed) refreshHUD();
  checkQuest();
  updateQuestUI();
}

function normalMineFactor(id) {
  const pick = state.toolTier === 'stone';
  if (id === BLOCK.STONE || id === BLOCK.COBBLE) return pick ? 1.25 : 0.74;
  if (id === BLOCK.LOG) return pick ? 1.12 : 1.0;
  return 1.0;
}

function updateTargets(dt) {
  if (!camera) return;
  _v1.set(0, 0, -1).applyEuler(camera.rotation).normalize();
  const origin = camera.position;
  const blockHit = world.raycast(origin, _v1, REACH);
  const blockDist = blockHit ? blockHit.dist : REACH + 1;

  let bestMob = null, bestDist = Infinity;
  for (const mob of mobs) {
    if (mob.dead || mob.hp <= 0) continue;
    const t = rayMobHit(origin, _v1, mob);
    if (t !== null && t < bestDist) { bestDist = t; bestMob = mob; }
  }
  if (bestMob && bestDist > blockDist + 0.05) bestMob = null;

  targetBlock = blockHit;
  targetMob = bestMob;

  // Block outline
  if (blockHit && !bestMob) {
    highlight.visible = true;
    highlight.position.set(blockHit.x + 0.5, blockHit.y + 0.5, blockHit.z + 0.5);
  } else highlight.visible = false;

  // HUD: targeted creature
  const mobBox = $('target-mob');
  if (bestMob) {
    if (lastMobLabel !== bestMob.kind + '|' + bestMob.info.name) {
      lastMobLabel = bestMob.kind + '|' + bestMob.info.name;
      $('target-mob-name').textContent = bestMob.info.name;
      mobBox.classList.toggle('hostile', bestMob.category === 'hostile');
      mobBox.classList.toggle('passive', bestMob.category !== 'hostile');
    }
    $('target-mob-fill').style.width = Math.max(0, Math.min(100, (bestMob.hp / bestMob.maxHp) * 100)) + '%';
    mobBox.classList.remove('hidden');
  } else if (lastMobLabel !== '') {
    lastMobLabel = ''; mobBox.classList.add('hidden');
  }

  // HUD: targeted block
  const blkBox = $('target-block');
  if (blockHit && !bestMob) {
    const label = BLOCK_NAMES[blockHit.id] + (isUnbreakable(blockHit.id) ? ' · indestructible' : '');
    if (lastBlockLabel !== label) { lastBlockLabel = label; $('target-block-name').textContent = label; }
    blkBox.classList.remove('hidden');
  } else if (lastBlockLabel !== '') {
    lastBlockLabel = ''; blkBox.classList.add('hidden');
  }

  const key = blockHit ? `${blockHit.x},${blockHit.y},${blockHit.z},${blockHit.id}` : '';
  if (key !== lastTargetKey) { lastTargetKey = key; miningProgress = 0; }
  const bar = $('mining-bar'), fill = $('mining-fill');
  let miningNow = false;
  let progressToShow = 0;

  if (attackHeld && bestMob) {
    attackMob(bestMob);
  } else if (attackHeld && blockHit && !isUnbreakable(blockHit.id) && HARDNESS[blockHit.id] !== undefined) {
    miningNow = true;
    miningProgress += dt * normalMineFactor(blockHit.id) / HARDNESS[blockHit.id];
    progressToShow = clamp(miningProgress, 0, 1);
    hand.state.swing = Math.max(hand.state.swing, 0.28);
    mineSoundTimer -= dt;
    if (mineSoundTimer <= 0) {
      mineSoundTimer = 0.24;
      if (audio.ctx && !muted) audio.noise(0.035, { vol: 0.055, filter: 1500 + Math.random() * 500, type: 'bandpass' });
      blockBurst(blockHit.x, blockHit.y, blockHit.z, blockHit.id, 2, 1.6);
    }
    if (miningProgress >= 1) {
      handleBlockBroken(blockHit);
      miningProgress = 0; progressToShow = 0; miningNow = false; lastTargetKey = '';
    }
  } else {
    miningProgress = 0;
  }
  hand.state.mining = miningNow;
  if (miningNow && progressToShow > 0.01) {
    bar.classList.add('show'); fill.style.width = (progressToShow * 100).toFixed(1) + '%';
  } else {
    bar.classList.remove('show'); fill.style.width = '0%';
  }
}

function attackMob(mob) {
  if (!mob || mob.dead || attackCooldown > 0) return;
  const def = SLOT_DEFS[state.slot];
  const tier = state.toolTier === 'stone';
  let dmg = 2;
  let cd = 0.55;
  if (def.id === 'sword') { dmg = tier ? 6 : 4; cd = 0.42; }
  else if (def.id === 'pick') { dmg = tier ? 4 : 3; cd = 0.5; }
  attackCooldown = cd;
  hand.state.swing = 1;
  audio.play('hit');
  damageMob(mob, dmg, { x: player.pos.x, z: player.pos.z, by: 'player' });
}

function craftPlanks() {
  if (state.mode !== 'playing') return;
  if (state.wood <= 0) {
    toast('Il vous faut du <b>bois</b> : frappez un arbre avec le clic gauche.', 'warn');
    return;
  }
  state.wood -= 1;
  state.inv.planks += 4;
  state.planksCrafted += 1;
  state.stats.crafted++;
  hand.state.swing = 1;
  audio.play('place'); audio.play('pickup');
  toast('<b>4 planches</b> taillées dans un bois.');
  refreshHUD(); checkQuest(); updateQuestUI();
  saveDirty = true;
}

function useSlot() {
  if (state.mode !== 'playing') return;
  const def = SLOT_DEFS[state.slot];
  if (def.id === 'meat') {
    if (state.inv.meat <= 0) { toast('Aucune viande dans le sac.', 'warn'); return; }
    if (state.hp >= 19.95) { toast('Vous êtes déjà en pleine santé.'); return; }
    state.inv.meat--;
    state.hp = Math.min(20, state.hp + 5);
    audio.play('eat');
    hand.state.swing = 1;
    toast('<b>Viande rôtie</b> · +5 cœurs');
    refreshHUD(); saveDirty = true;
    return;
  }
  if (def.id === 'shard') {
    toast('Portez les éclats au <b>Portail de l’Aube</b>, derrière le camp.');
    return;
  }
  if (def.id === 'sword' || def.id === 'pick') { hand.state.swing = 1; return; }
  const have = slotCount(def);
  if (have <= 0) { toast(`${def.label} : stock épuisé.`, 'warn'); return; }
  if (!targetBlock) { toast('Visez un bloc pour construire.', 'warn'); return; }
  let bx = targetBlock.x, by = targetBlock.y, bz = targetBlock.z;
  if (!isReplaceable(targetBlock.id)) { bx += targetBlock.nx; by += targetBlock.ny; bz += targetBlock.nz; }
  if (!world.inBounds(bx, by, bz)) { toast('Impossible de construire ici.', 'warn'); return; }
  const existing = world.getBlock(bx, by, bz);
  if (!isReplaceable(existing)) { toast('Il n’y a pas de place ici.', 'warn'); return; }
  const blockId = def.block;
  if (blockId === BLOCK.TORCH && !isSolidId(world.getBlock(bx, by - 1, bz))) {
    toast('Une torche doit être posée sur un bloc solide.', 'warn'); return;
  }
  if (blockId !== BLOCK.TORCH) {
    const r = HALF_W, eps = 0.002;
    const overlapX = bx + 1 > player.pos.x - r + eps && bx < player.pos.x + r - eps;
    const overlapZ = bz + 1 > player.pos.z - r + eps && bz < player.pos.z + r - eps;
    const overlapY = by + 1 > player.pos.y + eps && by < player.pos.y + HEIGHT - eps;
    if (overlapX && overlapZ && overlapY) { toast('Vous ne pouvez pas poser un bloc sur vous.', 'warn'); return; }
  }
  if (!world.setBlock(bx, by, bz, blockId, true)) return;
  state.inv[def.invKey] = Math.max(0, state.inv[def.invKey] - 1);
  hand.state.swing = 1;
  audio.play('place');
  blockBurst(bx, by, bz, blockId, 4, 1.8);
  saveDirty = true;
  refreshHUD();
}

function cancelActionsUI() {
  highlight.visible = false;
  $('mining-bar').classList.remove('show');
  $('target-mob').classList.add('hidden');
  $('target-block').classList.add('hidden');
  $('interact-prompt').classList.add('hidden');
  $('npc-tag').classList.add('hidden');
  $('click-hint').classList.add('hidden');
  input.jumpBuf = 0; attackHeld = false; hand.state.mining = false;
  lastMobLabel = ''; lastBlockLabel = ''; lastPromptSig = '';
}

// ---------------------------------------------------------------------------
// Creatures: spawning, physics, damage, pickups and persistent body parts
// ---------------------------------------------------------------------------
function disposeSimple(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && m.dispose) m.dispose();
  });
}

function clearTransientEntities() {
  for (const m of mobs) kit.removeMob(m);
  mobs.length = 0;
  for (const p of pickups) { if (p.mesh) { scene.remove(p.mesh); disposeSimple(p.mesh); } }
  pickups.length = 0;
  for (const g of gibs) { if (g.mesh) { scene.remove(g.mesh); disposeSimple(g.mesh); } }
  gibs.length = 0;
  for (const a of arrows) { if (a.mesh) { scene.remove(a.mesh); disposeSimple(a.mesh); } }
  arrows.length = 0;
  particles.clear();
}

function stepBody(ent, vx, vz, dt, radius, height) {
  const sx = ent.pos.x, sz = ent.pos.z, y0 = ent.pos.y;
  if (!ent.vel) ent.vel = new THREE.Vector3();
  ent.vel.x = vx; ent.vel.z = vz;
  const free = (x, y, z) => !world.collides(x - radius, y + 0.001, z - radius, x + radius, y + height, z + radius);

  const nx = ent.pos.x + vx * dt;
  if (free(nx, y0, ent.pos.z)) ent.pos.x = nx;
  else if (ent.onGround) {
    const sy = y0 + 1.01;
    if (free(nx, sy, ent.pos.z)) { ent.pos.x = nx; ent.pos.y = sy; }
  }
  const nz = ent.pos.z + vz * dt;
  if (free(ent.pos.x, ent.pos.y, nz)) ent.pos.z = nz;
  else if (ent.onGround) {
    const sy = ent.pos.y + 1.01;
    if (free(ent.pos.x, sy, nz)) { ent.pos.z = nz; ent.pos.y = sy; }
  }

  const inW = world.blockAt(ent.pos.x, ent.pos.y + 0.42, ent.pos.z) === BLOCK.WATER;
  if (inW) ent.vel.y = Math.min(2.3, ent.vel.y + 33 * dt);
  else ent.vel.y -= 26 * dt;

  const ny = ent.pos.y + ent.vel.y * dt;
  if (!free(ent.pos.x, ny, ent.pos.z)) {
    if (ent.vel.y <= 0) {
      ent.pos.y = Math.floor(ny) + 1; ent.vel.y = 0; ent.onGround = true;
    } else {
      ent.vel.y = 0;
    }
  } else {
    ent.pos.y = ny; ent.onGround = false;
  }
  return Math.hypot(ent.pos.x - sx, ent.pos.z - sz);
}

function addMob(kind, x, y, z, home = null) {
  const mob = kit.createMob(kind, x, y, z, home || { x, z });
  mob.onGround = true; mob.knockX = 0; mob.knockZ = 0; mob.knockT = 0; mob.aggro = 0;
  mob.voiceTimer = rand(4, 13); mob.burnTimer = 0; mob.fuse = 0; mob.fusing = false;
  mob.strafeDir = Math.random() < 0.5 ? -1 : 1; mob.strafeTimer = rand(0.8, 2);
  mob.thinkTimer = rand(0.1, 0.4); mob.attackCd = rand(0.4, 1.1);
  mobs.push(mob);
  return mob;
}

function spawnPassiveAnimals() {
  for (const [kind, x, z] of INITIAL_ANIMALS) {
    const spot = world.findOpenSpot(x, z, 3);
    addMob(kind, spot.x, spot.y, spot.z, { x: spot.x, z: spot.z });
  }
}

function spawnRandomAnimal() {
  for (let tries = 0; tries < 14; tries++) {
    const a = Math.random() * Math.PI * 2, rr = rand(13, 27);
    const px = CAMP_X + Math.cos(a) * rr, pz = CAMP_Z + Math.sin(a) * rr;
    if (px < 5 || px > W - 6 || pz < 5 || pz > D - 6) continue;
    const spot = world.findOpenSpot(px, pz, 2);
    if (spot.y <= WATER_LEVEL) continue;
    if (world.blockAt(spot.x, spot.y, spot.z) !== BLOCK.AIR) continue;
    if (mobs.some((m) => dist2D(m.pos, spot) < 3)) continue;
    const kind = pick(['sheep', 'sheep', 'cow', 'cow', 'chicken', 'chicken']);
    const mob = addMob(kind, spot.x, spot.y, spot.z, { x: spot.x, z: spot.z });
    mob.yaw = Math.random() * Math.PI * 2;
    particles.burst(spot.x, spot.y + 0.4, spot.z, [0xf7f2e2, 0xcfe6b2], 8, 1.6, { size: 0.08, life: 0.5, gravity: 3 });
    return mob;
  }
  return null;
}

function findHostileSpot(minR, maxR) {
  const cx = player.pos.x, cz = player.pos.z;
  const refX = state.mode === 'playing' ? cx : CAMP_X, refZ = state.mode === 'playing' ? cz : CAMP_Z;
  for (let tries = 0; tries < 22; tries++) {
    const a = Math.random() * Math.PI * 2, rr = rand(minR, maxR);
    let px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
    if (state.mode !== 'playing') { px = CAMP_X + Math.cos(a) * rr; pz = CAMP_Z + Math.sin(a) * rr; }
    if (px < 5 || px > W - 6 || pz < 5 || pz > D - 6) continue;
    const spot = world.findOpenSpot(px, pz, 3);
    if (spot.y <= WATER_LEVEL) continue;
    if (world.blockAt(spot.x, spot.y, spot.z) !== BLOCK.AIR) continue;
    if (dist2D(spot, { x: refX, z: refZ }) < Math.max(7, minR - 3)) continue;
    if (Math.hypot(spot.x - CAMP_X, spot.z - CAMP_Z) < 6.5) continue;
    if (mobs.some((m) => dist2D(m.pos, spot) < 1.6)) continue;
    return spot;
  }
  return null;
}

function spawnHostile(force = false) {
  const hostiles = mobs.filter((m) => m.category === 'hostile' && !m.dead).length;
  if (!force && hostiles >= 8) return null;
  const spot = findHostileSpot(force ? 11 : 13, force ? 20 : 25);
  if (!spot) return null;
  const kind = pick(['zombie', 'zombie', 'zombie', 'skeleton', 'skeleton', 'creeper', 'creeper']);
  const mob = addMob(kind, spot.x, spot.y, spot.z, { x: spot.x, z: spot.z });
  mob.yaw = Math.atan2(CAMP_X - spot.x, CAMP_Z - spot.z);
  particles.burst(spot.x, spot.y + 0.25, spot.z, kind === 'creeper' ? [0x7cbf63, 0x243c26] : kind === 'skeleton' ? [0xe4e0d2, 0x777777] : [0x7da36c, 0x2c3526], 12, 1.8, { size: 0.1, life: 0.7, gravity: -1, up: 0.2 });
  return mob;
}

// ---- Pickups --------------------------------------------------------------
function spawnPickup(kind, value, x, y, z) {
  const mesh = makePickupMesh(kind, T);
  const gy = world.walkY(x, z);
  mesh.position.set(x, Math.max(y, gy + 0.55), z);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  scene.add(mesh);
  const p = {
    kind, value, mesh, pos: mesh.position,
    vel: new THREE.Vector3(rand(-1.7, 1.7), rand(2.2, 3.8), rand(-1.7, 1.7)),
    age: 0, spin: rand(0.8, 2.2), settle: gy + 0.42, dead: false
  };
  pickups.push(p);
  return p;
}

function collectPickup(p) {
  if (p.dead) return;
  p.dead = true;
  scene.remove(p.mesh); disposeSimple(p.mesh);
  let msg = '';
  if (p.kind === 'meat') { state.inv.meat += p.value; msg = `<b>Viande +${p.value}</b> · clic droit pour manger`; }
  else if (p.kind === 'wool') { state.inv.wool += p.value; msg = `<b>Laine +${p.value}</b>`; }
  else if (p.kind === 'shard') {
    const before = state.shards;
    state.shards = Math.min(8, state.shards + p.value);
    const got = state.shards - before;
    state.shardsCollected = Math.min(8, Math.max(state.shardsCollected, state.shards));
    if (got > 0) { msg = `<b>Éclat d’Aube +${got}</b> · ${state.shards}/8`; audio.play('pickup'); }
    else msg = 'Vous portez déjà <b>8 éclats d’Aube</b>.';
  }
  if (msg) toast(msg, p.kind === 'shard' ? 'shard' : '');
  audio.play('pickup');
  if (p.kind === 'shard') particles.burst(player.pos.x, player.pos.y + 1.0, player.pos.z, [0x9bf4fb, 0xffffff, 0x3ec8e6], 9, 2.2, { size: 0.08, life: 0.5, gravity: 2 });
  refreshHUD(); checkQuest(); updateQuestUI();
  saveDirty = true;
}

function updatePickups(dt, t) {
  for (const p of pickups) {
    if (p.dead) continue;
    p.age += dt;
    const dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z;
    const dy = (player.pos.y + 0.85) - p.pos.y;
    const d = Math.hypot(dx, dz);
    if (p.age > 0.28 && d < 3.0 && Math.abs(dy) < 2.8 && state.mode === 'playing') {
      const pull = 4.5 + (1 - Math.min(1, d / 3.0)) * 8;
      const full = Math.hypot(dx, dy, dz) || 0.001;
      p.pos.x += (dx / full) * pull * dt; p.pos.y += (dy / full) * pull * dt; p.pos.z += (dz / full) * pull * dt;
      if (full < 0.62) collectPickup(p);
    } else {
      p.vel.y -= 14 * dt;
      p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
      const cx = clamp(p.pos.x, 2, W - 2), cz = clamp(p.pos.z, 2, D - 2);
      if (cx !== p.pos.x) { p.pos.x = cx; p.vel.x *= -0.4; }
      if (cz !== p.pos.z) { p.pos.z = cz; p.vel.z *= -0.4; }
      const gy = world.walkY(p.pos.x, p.pos.z);
      p.settle = gy + 0.42;
      if (p.pos.y < p.settle) {
        p.pos.y = p.settle;
        if (p.vel.y < -1.3) p.vel.y = -p.vel.y * 0.32; else p.vel.y = 0;
        p.vel.x *= 0.62; p.vel.z *= 0.62;
      }
    }
    p.mesh.rotation.y += dt * p.spin;
    const glow = p.mesh.userData.glow;
    if (glow) glow.lookAt(camera.position);
  }
  for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].dead) pickups.splice(i, 1);
}

// ---- Persistent gibs ------------------------------------------------------
function addGibObject(g, size) {
  const mesh = kit.gibMesh(g.kind, g.part);
  const dims = size || mesh.userData.gibSize || [0.3, 0.3, 0.3];
  mesh.position.set(g.x, g.y + dims[1] * 0.5 + 0.015, g.z);
  mesh.rotation.set(g.rx || 0, g.ry || 0, g.rz || 0);
  mesh.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  scene.add(mesh);
  const obj = { mesh, data: g, dims };
  gibs.push(obj);
  return obj;
}

function addGibEntry(kind, part, x, z) {
  const gx = clamp(x, 2.5, W - 2.5), gz = clamp(z, 2.5, D - 2.5);
  const gy = world.walkY(gx, gz);
  const g = {
    kind, part, x: +gx.toFixed(3), y: gy, z: +gz.toFixed(3),
    ry: +(Math.random() * Math.PI * 2).toFixed(3), rx: +(rand(-1.1, 1.1)).toFixed(3), rz: +(rand(-1.1, 1.1)).toFixed(3),
    day: state.day
  };
  state.gibs.push(g);
  // Keep the scene bounded only in pathological cases (hundreds of carcasses)
  while (state.gibs.length > 420) {
    const old = state.gibs.shift();
    const idx = gibs.findIndex((o) => o.data === old);
    if (idx >= 0) { scene.remove(gibs[idx].mesh); disposeSimple(gibs[idx].mesh); gibs.splice(idx, 1); }
  }
  addGibObject(g);
  return g;
}

function spawnGibsAt(kind, pos, count = null) {
  const parts = kit.gibParts(kind);
  const n = Math.min(parts.length, count == null ? parts.length : count);
  for (let i = 0; i < n; i++) {
    const part = parts[i];
    const a = (i / n) * Math.PI * 2 + rand(-0.35, 0.35);
    const dist = i === 0 ? 0.25 : rand(0.55, 1.65);
    addGibEntry(kind, part, pos.x + Math.cos(a) * dist, pos.z + Math.sin(a) * dist);
  }
  refreshHUD();
}

function spawnPersistentGibs() {
  for (const g of state.gibs) addGibObject(g);
}

// ---- Damage & death of creatures -----------------------------------------
function mobBurst(mob, count = 12) {
  const cols = {
    sheep: [0xf2efe6, 0xd8d2c4, 0xc9a890], cow: [0x6b4c3b, 0xede7db, 0x3f2c22], chicken: [0xf5f3ea, 0xe2c44e, 0xd8d5ca],
    zombie: [0x5e8b4a, 0x2d8a88, 0x486f38], skeleton: [0xd9d6c9, 0xbab6a8, 0x7b6a55], creeper: [0x51a83f, 0x2f7427, 0x9bd17f]
  }[mob.kind] || [0xffffff];
  particles.burst(mob.pos.x, mob.pos.y + mob.height * 0.55, mob.pos.z, cols, count, 3.0, { size: 0.11, life: 0.65, gravity: 14, up: 0.5, spread: 0.5 });
}

function damageMob(mob, dmg, src = null) {
  if (!mob || mob.dead) return;
  mob.hp -= dmg;
  mob.hurt = 0.24;
  if (src) {
    const dx = mob.pos.x - src.x, dz = mob.pos.z - src.z, len = Math.hypot(dx, dz) || 1;
    if (mob.category === 'passive') {
      mob.ai = 'flee'; mob.flee = 4.8; mob.fleeX = dx / len; mob.fleeZ = dz / len;
    } else {
      mob.knockX = dx / len; mob.knockZ = dz / len; mob.knockT = 0.2;
      if (src.by === 'player') { mob.target = player; mob.aggro = 7; }
    }
  }
  mobBurst(mob, 5);
  if (mob.hp <= 0) handleMobDeath(mob);
}

function handleMobDeath(mob, opts = {}) {
  if (mob.dead) return;
  mob.dead = true;
  kit.removeMob(mob);
  const idx = mobs.indexOf(mob);
  if (idx >= 0) mobs.splice(idx, 1);
  if (npc && npc.target === mob) npc.target = null;
  mobBurst(mob, opts.burn ? 8 : 18);

  if (opts.burn) {
    particles.burst(mob.pos.x, mob.pos.y + mob.height * 0.5, mob.pos.z, [0xff9a3d, 0xffcf6a, 0x6b6b6b], 14, 2.4, { size: 0.12, life: 0.7, gravity: -1.5, up: 0.5 });
    return;
  }

  state.kills++;
  if (mob.category === 'passive') state.stats.passiveKills++;
  else state.stats.hostileKills++;

  // Body parts stay in the world for days (and in the save file)
  spawnGibsAt(mob.kind, mob.pos, mob.category === 'passive' ? null : 4);

  if (mob.category === 'passive') {
    const meat = MOB_INFO[mob.kind].meat || 1;
    for (let i = 0; i < meat; i++) spawnPickup('meat', 1, mob.pos.x, mob.pos.y + 0.8, mob.pos.z);
    if (mob.kind === 'sheep') spawnPickup('wool', 1, mob.pos.x, mob.pos.y + 0.8, mob.pos.z);
    toast(`<b>${mob.info.name}</b> terrassé · sa dépouille reste au sol.`);
  } else {
    const shards = mob.info.shards || 1;
    for (let i = 0; i < shards; i++) spawnPickup('shard', 1, mob.pos.x, mob.pos.y + 0.8, mob.pos.z);
    toast(`<b>${mob.info.name}</b> vaincu · ${shards} éclat${shards > 1 ? 's' : ''} d’Aube au sol`, 'shard');
  }
  refreshHUD(); updateQuestUI(); checkQuest();
  saveDirty = true;
}

function explodeCreeper(mob) {
  if (mob.dead) return;
  const cx = mob.pos.x, cy = mob.pos.y + 0.85, cz = mob.pos.z;
  const d = Math.hypot(player.pos.x - cx, player.pos.z - cz, player.pos.y + 0.9 - cy);
  if (state.mode === 'playing' && d < 4.6) {
    const dmg = Math.max(2, Math.round((1 - d / 4.6) * 7 + 1));
    damagePlayer(dmg, 'creeper', { x: player.pos.x - cx, z: player.pos.z - cz });
  }
  player.shake = Math.max(player.shake, clamp(1 - d / 9, 0, 0.85));
  audio.play('explode');
  particles.burst(cx, cy, cz, [0xffffff, 0xffd27a, 0xff8c2a, 0x6b6b6b, 0x3b3b3b], 60, 9.5, { size: 0.19, life: 0.95, gravity: 10, up: 0.45, spread: 0.8 });
  particles.burst(cx, cy, cz, [0x2f7427, 0x51a83f], 18, 6.5, { size: 0.12, life: 0.8, gravity: 16, up: 0.5, spread: 0.6 });
  // Localised crater: plants and player-built cubes above the terrain, never the portal or bedrock
  const fy = Math.floor(mob.pos.y - 0.05);
  for (let dy = 0; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
    const rr = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (rr > 2.3 || Math.random() > 0.5) continue;
    const bx = Math.floor(cx) + dx, by = fy + dy, bz = Math.floor(cz) + dz;
    if (!world.inBounds(bx, by, bz)) continue;
    if (by < world.baseH[bz * W + bx]) continue;
    const id = world.getBlock(bx, by, bz);
    if (id === BLOCK.AIR || id === BLOCK.WATER || id === BLOCK.AUBE || id === BLOCK.PORTAL || id === BLOCK.BEDROCK) continue;
    world.setBlock(bx, by, bz, BLOCK.AIR, true);
  }
  handleMobDeath(mob);
}

// ---------------------------------------------------------------------------
// Steve aux Yeux Blancs — the guide who guards the camp
// ---------------------------------------------------------------------------
function createNPC() {
  const model = makeSteve(T, true);
  model.root.position.set(NPC_HOME.x, NPC_HOME.y, NPC_HOME.z);
  scene.add(model.root);
  npc = {
    kind: 'npc', root: model.root, body: model.body, anim: model.anim,
    pos: new THREE.Vector3(NPC_HOME.x, NPC_HOME.y, NPC_HOME.z), vel: new THREE.Vector3(),
    yaw: 0.42, radius: 0.32, height: 1.82, onGround: true, moving: false, sprinting: false,
    walkPhase: 0, attackAnim: 0, talk: false, target: null, attackCd: 0, hurt: 0,
    thinkTimer: 0, home: { x: NPC_HOME.x, z: NPC_HOME.z }, hurtBlink: 0
  };
  npcMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.17, 0),
    new THREE.MeshBasicMaterial({ color: 0xc8fbff, transparent: true, opacity: 0.9, toneMapped: false, fog: false })
  );
  npcMarker.scale.set(0.78, 1.3, 0.78);
  scene.add(npcMarker);
}

function resetNPC() {
  if (!npc) return;
  npc.pos.set(NPC_HOME.x, NPC_HOME.y, NPC_HOME.z);
  npc.vel.set(0, 0, 0);
  npc.yaw = 0.42; npc.moving = false; npc.sprinting = false; npc.attackAnim = 0;
  npc.talk = false; npc.target = null; npc.attackCd = 0; npc.onGround = true;
  npc.root.position.copy(npc.pos);
  if (npcMarker) npcMarker.position.set(npc.pos.x, npc.pos.y + 2.55, npc.pos.z);
}

function npcHurtFlash() {
  if (!npc) return;
  npc.hurtBlink = 0.25;
  player.shake = Math.max(player.shake, 0.12);
}

function updateNPC(dt, t) {
  if (!npc) return;
  npc.attackAnim = Math.max(0, npc.attackAnim - dt * 2.8);
  npc.attackCd = Math.max(0, npc.attackCd - dt);
  npc.hurtBlink = Math.max(0, npc.hurtBlink - dt);
  npc.thinkTimer -= dt;

  if (npc.target && (npc.target.dead || npc.target.hp <= 0 || dist2D(npc.target.pos, npc.pos) > 17)) npc.target = null;
  if (npc.thinkTimer <= 0) {
    npc.thinkTimer = 0.28;
    let best = null, bestD = 15.5;
    for (const mob of mobs) {
      if (mob.dead || mob.category !== 'hostile') continue;
      const d = dist2D(mob.pos, npc.pos);
      const dc = Math.hypot(mob.pos.x - CAMP_X, mob.pos.z - CAMP_Z);
      if ((d < 13 || dc < 15) && d < bestD) { best = mob; bestD = d; }
    }
    npc.target = best;
  }

  let vx = 0, vz = 0, faceYaw = null, speed = 0;
  const target = npc.target;
  if (target) {
    const dx = target.pos.x - npc.pos.x, dz = target.pos.z - npc.pos.z;
    const d = Math.hypot(dx, dz) || 0.001;
    faceYaw = Math.atan2(dx, dz);
    if (d > 1.9) { speed = 3.15; vx = dx / d * speed; vz = dz / d * speed; }
    if (d < 2.35 && Math.abs(target.pos.y - npc.pos.y) < 2.2 && npc.attackCd <= 0) {
      npc.attackCd = 0.64; npc.attackAnim = 1;
      audio.play('hit');
      particles.burst(target.pos.x, target.pos.y + 1.05, target.pos.z, [0xbff7fa, 0x6ff2ff, 0xffffff], 9, 2.8, { size: 0.09, life: 0.42, gravity: 3, up: 0.4 });
      damageMob(target, state.toolTier === 'stone' ? 6 : 5, { x: npc.pos.x, z: npc.pos.z, by: 'npc' });
      if (target.dead) npc.target = null;
    }
  } else {
    const hx = npc.home.x - npc.pos.x, hz = npc.home.z - npc.pos.z;
    const hd = Math.hypot(hx, hz);
    if (hd > 0.75) { speed = 1.85; vx = hx / hd * speed; vz = hz / hd * speed; faceYaw = Math.atan2(hx, hz); }
    else if (dist2D(npc.pos, player.pos) < 7.5) { faceYaw = Math.atan2(player.pos.x - npc.pos.x, player.pos.z - npc.pos.z); }
    else if (Math.abs(npc.pos.x - npc.home.x) + Math.abs(npc.pos.z - npc.home.z) < 0.8) { faceYaw = 0.42; }
  }

  const moved = stepBody(npc, vx, vz, dt, 0.3, 1.82);
  npc.moving = moved > dt * 0.35;
  npc.sprinting = !!target && speed > 2.5 && npc.moving;
  if (npc.moving && speed > 0) npc.yaw = angleLerp(npc.yaw, Math.atan2(vx, vz), 1 - Math.exp(-dt * 10));
  else if (faceYaw !== null) npc.yaw = angleLerp(npc.yaw, faceYaw, 1 - Math.exp(-dt * 6));

  if (npc.talk) npc.moving = false;
  kit.updateSteveAnim(npc, dt, t);
  if (npcMarker) {
    npcMarker.visible = !npc.talk;
    npcMarker.position.set(npc.pos.x, npc.pos.y + 2.58 + Math.sin(t * 2.1) * 0.07, npc.pos.z);
    npcMarker.rotation.y = t * 1.5;
  }
  $('ally-status').textContent = npc.talk ? 'vous parle' : npc.target ? 'combat les Ombres !' : state.portalActive ? 'contemple l’Aube' : (skyInfo(state.minutes).night ? 'veille sur le camp' : 'vous accompagne');
}

function updateIdleActors(dt, t) {
  for (const mob of mobs) {
    mob.moving = false;
    kit.updateMobAnim(mob, dt, t);
  }
  if (npc) {
    npc.moving = false; npc.attackAnim = Math.max(0, npc.attackAnim - dt * 2.6);
    kit.updateSteveAnim(npc, dt, t);
    if (npcMarker) {
      npcMarker.visible = !npc.talk;
      npcMarker.position.set(npc.pos.x, npc.pos.y + 2.58 + Math.sin(t * 2.1) * 0.07, npc.pos.z);
      npcMarker.rotation.y = t * 1.5;
    }
  }
}

// ---------------------------------------------------------------------------
// Arrows, creature AI and nightly spawning
// ---------------------------------------------------------------------------
const _zAxis = new THREE.Vector3(0, 0, 1);
const _arrowDir = new THREE.Vector3();

function shootArrow(mob, target) {
  const ox = mob.pos.x, oy = mob.pos.y + 1.42, oz = mob.pos.z;
  const fwdX = Math.sin(mob.yaw), fwdZ = Math.cos(mob.yaw);
  const sx = ox + fwdX * 0.45, sy = oy, sz = oz + fwdZ * 0.45;
  const ax = target.pos.x, ay = target.pos.y + 1.2, az = target.pos.z;
  const dist = Math.hypot(ax - sx, ay - sy, az - sz);
  const speed = 16.5, time = dist / speed;
  const lead = target.vel ? time * 0.35 : 0;
  const vx = (ax + (target.vel ? target.vel.x * lead : 0) - sx) / time;
  const vz = (az + (target.vel ? target.vel.z * lead : 0) - sz) / time;
  const vy = (ay - sy) / time + 0.5 * 4.4 * time;

  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.72), new THREE.MeshBasicMaterial({ color: 0xe9e2cf, toneMapped: false, fog: false }));
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.18), new THREE.MeshBasicMaterial({ color: 0x9beff7, toneMapped: false, fog: false }));
  tip.position.z = 0.4; g.add(shaft, tip);
  g.position.set(sx, sy, sz);
  _arrowDir.set(vx, vy, vz).normalize();
  g.quaternion.setFromUnitVectors(_zAxis, _arrowDir);
  scene.add(g);
  arrows.push({ mesh: g, pos: g.position, vel: new THREE.Vector3(vx, vy, vz), life: 5.0, damage: 3.2, dead: false });
  audio.play('bow');
}

function killArrow(a) {
  if (a.dead) return;
  a.dead = true;
  scene.remove(a.mesh); disposeSimple(a.mesh);
}

function updateArrows(dt) {
  for (const a of arrows) {
    if (a.dead) continue;
    a.life -= dt;
    if (a.life <= 0) { killArrow(a); continue; }
    a.vel.y -= 4.4 * dt;
    const px = a.pos.x, py = a.pos.y, pz = a.pos.z;
    a.pos.addScaledVector(a.vel, dt);
    _arrowDir.copy(a.vel).normalize();
    a.mesh.quaternion.setFromUnitVectors(_zAxis, _arrowDir);

    if (world.solidAt(a.pos.x, a.pos.y, a.pos.z)) {
      particles.spawn({ x: px, y: py, z: pz, vx: -a.vel.x * 0.08, vy: 0.6, vz: -a.vel.z * 0.08, life: 0.35, size: 0.07, color: 0xd8d2c2, gravity: 8, floor: null });
      killArrow(a); continue;
    }
    if (state.mode === 'playing') {
      const dx = a.pos.x - player.pos.x, dz = a.pos.z - player.pos.z;
      const pyc = player.pos.y + 1.05;
      if (Math.hypot(dx, dz) < 0.52 && a.pos.y > player.pos.y - 0.15 && a.pos.y < player.pos.y + 1.95) {
        if (player.invuln <= 0) {
          damagePlayer(a.damage, 'skeleton', { x: a.vel.x, z: a.vel.z });
        }
        killArrow(a);
      }
    }
  }
  for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].dead) arrows.splice(i, 1);
}

function updatePassive(mob, dt, t, idx) {
  const info = mob.info;
  if (mob.timer === undefined) mob.timer = rand(0.6, 2);
  mob.timer -= dt;

  let vx = 0, vz = 0, speed = 0;
  const homeDist = Math.hypot(mob.pos.x - mob.home.x, mob.pos.z - mob.home.z);
  if (mob.flee > 0) {
    mob.flee -= dt;
    mob.ai = 'flee';
    let fx = mob.fleeX || 0, fz = mob.fleeZ || 0;
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    speed = 2.75; vx = fx * speed; vz = fz * speed;
    if (mob.flee <= 0) { mob.ai = homeDist > 6 ? 'return' : 'idle'; mob.timer = rand(0.8, 1.8); }
  } else {
    if (homeDist > 8.4) { mob.ai = 'return'; mob.timer = Math.max(mob.timer, 0.5); }
    if (mob.timer <= 0) {
      if (mob.ai === 'return') { mob.ai = 'idle'; mob.timer = rand(1, 2.4); }
      else if (mob.ai === 'wander') {
        mob.ai = Math.random() < 0.45 ? 'graze' : 'idle';
        mob.timer = rand(1.5, 4.2);
      } else {
        const r = Math.random();
        if (r < 0.56) {
          mob.ai = 'wander'; mob.wanderA = Math.random() * Math.PI * 2; mob.timer = rand(1.7, 3.8);
        } else if (r < 0.82) {
          mob.ai = 'graze'; mob.timer = rand(1.8, 4.6);
        } else {
          mob.ai = 'idle'; mob.timer = rand(1.2, 3.4);
        }
      }
    }
    if (mob.ai === 'return') {
      const dx = mob.home.x - mob.pos.x, dz = mob.home.z - mob.pos.z, d = Math.hypot(dx, dz) || 1;
      speed = 1.55; vx = dx / d * speed; vz = dz / d * speed;
      if (d < 0.7) { mob.ai = 'idle'; mob.timer = rand(0.8, 2.0); vx = 0; vz = 0; }
    } else if (mob.ai === 'wander') {
      const ax = Math.sin(mob.wanderA), az = Math.cos(mob.wanderA);
      const nx = mob.pos.x + ax * 1.8, nz = mob.pos.z + az * 1.8;
      const bad = nx < 4 || nx > W - 5 || nz < 4 || nz > D - 5 || world.wetAt(nx, nz) || world.wetAt(mob.pos.x, mob.pos.z) ||
        Math.hypot(nx - mob.home.x, nz - mob.home.z) > 9.2;
      if (bad) { mob.wanderA += Math.PI * (0.65 + Math.random() * 0.7); mob.timer = Math.min(mob.timer, 0.4); }
      else { speed = 0.82 * info.speed; vx = ax * speed; vz = az * speed; }
    }
  }

  const moved = stepBody(mob, vx, vz, dt, mob.radius, mob.height);
  mob.moving = moved > dt * 0.22;
  if (mob.moving) mob.yaw = angleLerp(mob.yaw, Math.atan2(vx, vz), 1 - Math.exp(-dt * 7));
  else if (mob.ai === 'flee' || speed > 0) {
    // stuck against a trunk or boulder — turn around and pick another path
    mob.wanderA = Math.random() * Math.PI * 2; mob.timer = Math.min(mob.timer, 0.5);
  }

  // Occasional farmyard voices
  mob.voiceTimer -= dt;
  if (mob.voiceTimer <= 0) {
    mob.voiceTimer = rand(8, 19);
    if (dist2D(mob.pos, player.pos) < 17) audio.play(mob.kind);
  }
  kit.updateMobAnim(mob, dt, t);
}

function updateHostile(mob, dt, t, info) {
  mob.attackCd = Math.max(0, mob.attackCd - dt);
  const radius = mob.radius, height = mob.height;

  // Daylight / victory: the Shadows smoulder and vanish at dawn
  if (!info.night || state.portalActive) {
    mob.burnTimer += dt; mob.fusing = false; mob.fuse = 0; mob.moving = false; mob.target = null;
    stepBody(mob, 0, 0, dt, radius, height);
    if (Math.random() < dt * 9) {
      particles.spawn({
        x: mob.pos.x + rand(-0.35, 0.35), y: mob.pos.y + rand(0.5, height), z: mob.pos.z + rand(-0.35, 0.35),
        vx: rand(-0.25, 0.25), vy: rand(1.2, 2.4), vz: rand(-0.25, 0.25), life: 0.6, size: 0.13,
        color: Math.random() < 0.5 ? 0xff9a2e : 0xffd36b, gravity: -1.5, drag: 0.4, spin: 3
      });
    }
    const limit = mob.kind === 'creeper' ? 4.5 : 2.35;
    if (mob.burnTimer > limit) { handleMobDeath(mob, { burn: true }); return; }
    kit.updateMobAnim(mob, dt, t);
    return;
  }
  mob.burnTimer = 0;

  // Choose / keep a victim
  mob.thinkTimer -= dt;
  if (mob.thinkTimer <= 0 || !mob.target || mob.target.dead || dist2D(mob.pos, mob.target.pos) > 18) {
    mob.thinkTimer = 0.4 + Math.random() * 0.25;
    const dp = state.mode === 'playing' ? dist2D(mob.pos, player.pos) : Infinity;
    const dn = npc ? dist2D(mob.pos, npc.pos) : Infinity;
    const tp = dp < 15.5 ? dp : Infinity;
    const tn = dn < 13 ? dn + 1.2 : Infinity;
    mob.target = tn < tp ? npc : (tp < Infinity ? player : null);
  }
  const target = mob.target;

  let vx = 0, vz = 0, speed = 0, faceYaw = null;
  if (mob.knockT > 0) {
    mob.knockT -= dt;
    vx = mob.knockX * 5.2; vz = mob.knockZ * 5.2;
    stepBody(mob, vx, vz, dt, radius, height);
    mob.moving = false;
    kit.updateMobAnim(mob, dt, t);
    return;
  }
  if (!target) {
    stepBody(mob, 0, 0, dt, radius, height);
    mob.moving = false;
    kit.updateMobAnim(mob, dt, t);
    return;
  }

  const dx = target.pos.x - mob.pos.x, dz = target.pos.z - mob.pos.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const ux = dx / dist, uz = dz / dist;
  const dy = target.pos.y - mob.pos.y;
  faceYaw = Math.atan2(dx, dz);

  if (mob.kind === 'zombie') {
    if (dist > 1.35) { speed = 2.0; vx = ux * speed; vz = uz * speed; }
    if (dist < 1.48 && Math.abs(dy) < 2.0 && mob.attackCd <= 0) {
      mob.attackCd = 1.08;
      if (target === player) damagePlayer(3, 'zombie', { x: dx, z: dz });
      else if (target === npc) npcHurtFlash();
      audio.play('zombie');
    }
  } else if (mob.kind === 'skeleton') {
    if (dist > 8.4) { speed = 2.05; vx = ux * speed; vz = uz * speed; }
    else if (dist < 4.2) { speed = 1.55; vx = -ux * speed; vz = -uz * speed; }
    else {
      mob.strafeTimer -= dt;
      if (mob.strafeTimer <= 0) { mob.strafeTimer = rand(0.9, 2.1); mob.strafeDir *= -1; }
      speed = 0.95; vx = -uz * mob.strafeDir * speed; vz = ux * mob.strafeDir * speed;
    }
    if (dist < 16 && dist > 1.5 && Math.abs(dy) < 4 && mob.attackCd <= 0) {
      shootArrow(mob, target);
      mob.attackCd = 2.15 + Math.random() * 0.7;
    }
  } else if (mob.kind === 'creeper') {
    if (mob.fusing) {
      mob.fuse += dt; mob.moving = false;
      if (dist > 5.2 || Math.abs(dy) > 3.2) { mob.fusing = false; mob.fuse = 0; }
      else if (mob.fuse >= 1.5) { explodeCreeper(mob); return; }
    } else if (dist < 2.35 && Math.abs(dy) < 2.4) {
      mob.fusing = true; mob.fuse = 0; mob.moving = false;
      audio.play('creeper');
      particles.burst(mob.pos.x, mob.pos.y + 1.3, mob.pos.z, [0x9bd17f, 0xffffff], 5, 1.5, { size: 0.07, life: 0.35, gravity: -0.5 });
    } else {
      speed = 1.9; vx = ux * speed; vz = uz * speed;
    }
  }

  // While fusing the creeper stands its ground; otherwise step forward
  if (mob.kind === 'creeper' && mob.fusing) { vx = 0; vz = 0; }
  const moved = stepBody(mob, vx, vz, dt, radius, height);
  mob.moving = moved > dt * 0.3 && !(mob.kind === 'creeper' && mob.fusing);
  mob.yaw = angleLerp(mob.yaw, faceYaw, 1 - Math.exp(-dt * 9));

  mob.voiceTimer -= dt;
  if (mob.voiceTimer <= 0) {
    mob.voiceTimer = rand(5.5, 12);
    if (dist2D(mob.pos, player.pos) < 16) {
      if (mob.kind !== 'creeper' || Math.random() < 0.45) audio.play(mob.kind);
    }
  }
  kit.updateMobAnim(mob, dt, t);
}

function updateMobs(dt, t, info) {
  const snapshot = mobs.slice();
  for (const mob of snapshot) {
    if (mob.dead) continue;
    if (mob.category === 'passive') updatePassive(mob, dt, t);
    else updateHostile(mob, dt, t, info);
    if (state.mode !== 'playing') break;
  }
}

function updateSpawning(dt, info) {
  if (info.night && !state.portalActive) {
    hostileSpawnTimer -= dt;
    if (hostileSpawnTimer <= 0) {
      hostileSpawnTimer = rand(2.9, 4.8);
      spawnHostile(false);
    }
  } else {
    animalSpawnTimer -= dt;
    if (animalSpawnTimer <= 0) {
      animalSpawnTimer = rand(18, 30);
      if (!state.portalActive) {
        const passive = mobs.filter((m) => m.category === 'passive').length;
        if (passive < 15) spawnRandomAnimal();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Steve's dialogue, interaction prompts and the portal
// ---------------------------------------------------------------------------
function dialogueForChapter() {
  const c = state.chapter;
  if (state.portalActive) {
    const lines = [
      'Regarde-la… L’Aube éternelle. Le portail respire, et la prairie se souvient enfin de la lumière.',
      'Tu as traversé la nuit sans perdre ce qui te rend humain. Moi, je n’ai fait que garder le feu allumé.',
      'Le monde des mille milliards de blocs est à toi : bâtis, explore, veille sur les animaux. Et si les Ombres reviennent… tu sais où me trouver.'
    ];
    return { lines, onEnd: () => { state.hp = 20; refreshHUD(); toast('Steve veille sur vous : <b>santé restaurée</b>.'); } };
  }
  if (c === 1) {
    return {
      lines: [
        'Te voilà enfin réveillé… Je commençais à croire que la nuit t’avait gardé pour elle.',
        'Je suis Steve. Enfin… ce qu’il reste de lui quand la lune se lève. Mes yeux ? Un éclat de l’Aube, la lumière que nous devons rallumer.',
        'Écoute-moi bien : le Portail de l’Aube, derrière le camp, est éteint. S’il ne brille pas avant la prochaine lune noire, les Ombres dévoreront la prairie.',
        'Commence par le bois. Frappe les arbres avec le clic gauche, taille des planches avec C, et je te forgerai des outils. Reste près de moi : je te couvre.'
      ],
      onEnd: () => {
        if (state.chapter === 1) {
          advanceChapter(2, 'Récoltez 4 bois, puis taillez des planches avec C.');
          toast('<b>Objectif :</b> 4 bois, puis <b>C</b> pour tailler des planches.');
        }
      }
    };
  }
  if (c === 2) {
    if (state.woodGathered < 4) {
      return {
        lines: [
          'Les arbres autour de la clairière sont généreux. Vise leur tronc et maintiens le clic gauche jusqu’à ce qu’il cède.',
          `Il te faut encore ${4 - state.woodGathered} bois. Ensuite, appuie sur C pour tailler un bois en quatre planches.`
        ],
        onEnd: () => updateQuestUI()
      };
    }
    if (state.planksCrafted < 1) {
      return {
        lines: [
          'Quatre bois ! Bien joué. Maintenant, appuie sur C : chaque bois taillé devient quatre planches.',
          'Avec ces planches, nous pourrons nous fabriquer de vrais outils. La pierre attend autour du camp.'
        ],
        onEnd: () => { checkQuest(); updateQuestUI(); }
      };
    }
    return {
      lines: ['Les planches sont prêtes. Il nous manque de la pierre : les rochers autour du camp en regorgent.'],
      onEnd: () => { checkQuest(); updateQuestUI(); }
    };
  }
  if (c === 3) {
    if (state.inv.stone >= 3) {
      return {
        lines: [
          'Trois belles pierres ! Donne-les-moi…',
          'Voilà. Une épée et une pioche forgées dans la pierre. Elles frappent plus fort et percent la roche sans trembler.',
          'La nuit tombera bientôt. Les Ombres laissent derrière elles des éclats d’Aube : il nous en faut huit pour rallumer le portail.'
        ],
        onEnd: () => {
          if (state.chapter !== 3 || state.inv.stone < 3) return;
          state.inv.stone -= 3;
          state.toolTier = 'stone';
          state.stats.crafted++;
          hand.setItem(state.slot, state.toolTier);
          advanceChapter(4, 'Steve a forgé une épée et une pioche en pierre. Réunissez 8 éclats d’Aube.');
          audio.play('levelup');
          toast('<b>Épée & pioche en pierre</b> forgées par Steve !');
          refreshHUD();
        }
      };
    }
    return {
      lines: [
        `Il me faut trois pierres pour forger tes outils. Tu en as ${state.inv.stone} pour l’instant.`,
        'Frappe les rochers gris autour du camp avec ta pioche : maintiens le clic gauche. Chaque pierre tombera dans ton sac.'
      ],
      onEnd: () => updateQuestUI()
    };
  }
  if (c === 4) {
    const n = Math.min(8, state.shards);
    return {
      lines: [
        `Les créatures de la nuit laissent tomber des éclats d’Aube. Tu en as ${n} sur 8.`,
        'Les zombies et les squelettes en portent un ; les creepers en portent deux. Approche-toi des éclats au sol pour les ramasser.',
        n >= 8 ? 'Huit éclats ! Le portail n’attend plus que toi.' : 'Tiens jusqu’à l’aube, soigne-toi avec la viande, et reste près de mon épée.'
      ],
      onEnd: () => { checkQuest(); updateQuestUI(); state.hp = Math.min(20, state.hp + 2); refreshHUD(); }
    };
  }
  // Chapter 5 — the portal is waiting
  const n = Math.min(8, state.shards);
  return {
    lines: [
      n >= 8
        ? 'Tu les as ! Huit éclats d’Aube. Cours au portail, derrière le camp, et approche-toi de la pierre de lumière.'
        : `Le portail est juste derrière moi, mais il lui manque ${8 - n} éclat${8 - n > 1 ? 's' : ''} d’Aube.`,
      'Quand tu seras devant, appuie sur E. Les éclats feront le reste : la lumière chassera les Ombres, pour toujours.'
    ],
    onEnd: () => { checkQuest(); updateQuestUI(); }
  };
}

function renderDialogue() {
  if (!dlg) return;
  const line = dlg.lines[dlg.idx] || '';
  $('dialogue-text').textContent = line;
  $('dialogue-dots').innerHTML = dlg.lines.map((_, i) =>
    `<i class="${i < dlg.idx ? 'done' : i === dlg.idx ? 'active' : ''}"></i>`).join('');
  $('dialogue-next').textContent = dlg.idx >= dlg.lines.length - 1 ? 'Terminer ✓' : 'Suivant →';
}

function startDialogue() {
  if (!npc || state.mode !== 'playing') return;
  releasePointerLock();
  cancelActionsUI(); keys.clear(); endJoy(); attackHeld = false;
  const dx = npc.pos.x - player.pos.x, dz = npc.pos.z - player.pos.z;
  player.yaw = Math.atan2(-dx, -dz); player.pitch = -0.035;
  const data = dialogueForChapter();
  dlg = { lines: data.lines, idx: 0, onEnd: data.onEnd || null };
  npc.talk = true; state.mode = 'dialogue';
  showLayer('dialogue');
  renderDialogue();
  audio.play('talk');
}

function advanceDialogue() {
  if (!dlg || state.mode !== 'dialogue') return;
  audio.play('click');
  if (dlg.idx < dlg.lines.length - 1) {
    dlg.idx++; renderDialogue(); audio.play('talk');
  } else endDialogue();
}

function endDialogue() {
  const cb = dlg ? dlg.onEnd : null;
  dlg = null;
  hideLayer('dialogue');
  if (npc) npc.talk = false;
  state.mode = 'playing';
  cancelActionsUI();
  lastMinuteInt = -1;
  if (cb) cb();
  saveDirty = true;
  if (state.mode === 'playing') requestPointerLock();
}

function nearNPC() {
  return !!npc && Math.hypot(player.pos.x - npc.pos.x, player.pos.z - npc.pos.z) < 3.9 && Math.abs(player.pos.y - npc.pos.y) < 2.6;
}
function nearPortal() {
  return Math.hypot(player.pos.x - PORTAL_CENTER.x, player.pos.z - PORTAL_CENTER.z) < 5.0 && Math.abs(player.pos.y - 13.5) < 4.2;
}

function updateInteractPrompt() {
  const prompt = $('interact-prompt');
  if (state.mode !== 'playing') {
    if (lastPromptSig !== '') { prompt.classList.add('hidden'); lastPromptSig = ''; }
    return;
  }
  let sig = '', text = '', dim = false;
  if (nearNPC()) { sig = 'npc'; text = 'Parler à Steve aux Yeux Blancs'; }
  else if (nearPortal()) {
    if (state.portalActive) { sig = 'portal-on'; text = 'Le Portail de l’Aube brille'; dim = true; }
    else if (state.chapter >= 5 && state.shards >= 8) { sig = 'portal-ready'; text = 'Rallumer le Portail de l’Aube'; }
    else { sig = 'portal-locked|' + Math.min(8, state.shards); text = `Portail endormi · ${Math.min(8, state.shards)}/8 éclats`; dim = true; }
  }
  if (!sig) {
    if (lastPromptSig !== '') { prompt.classList.add('hidden'); lastPromptSig = ''; }
    return;
  }
  if (sig !== lastPromptSig) {
    lastPromptSig = sig;
    $('interact-text').textContent = text;
    prompt.classList.toggle('dim', dim);
    prompt.classList.remove('hidden');
  }
}

function doInteract() {
  if (state.mode === 'dialogue') { advanceDialogue(); return; }
  if (state.mode !== 'playing') return;
  if (nearNPC()) { startDialogue(); return; }
  if (nearPortal()) {
    if (state.portalActive) { toast('Le Portail de l’Aube brille déjà de mille feux.'); return; }
    if (state.chapter < 5) { toast('<b>Le portail est endormi.</b> Steve saura vous guider.', 'warn'); return; }
    if (state.shards < 8) {
      toast(`<b>Il manque ${8 - state.shards} éclat${8 - state.shards > 1 ? 's' : ''} d’Aube.</b>`, 'warn');
      return;
    }
    activatePortal();
  }
}

function activatePortal() {
  if (state.portalActive) return;
  state.shards = Math.max(0, state.shards - 8);
  state.portalActive = true; state.won = true; state.chapter = 5; state.hp = 20;
  state.minutes = 450;
  world.activatePortal();
  // Enter a dedicated cutscene mode before dropping pointer lock so the
  // pointerlockchange handler does not mistake this for a manual pause.
  state.mode = 'winning';
  releasePointerLock();
  cancelActionsUI(); attackHeld = false; keys.clear(); endJoy();
  const dawn = $('dawn-overlay');
  dawn.classList.remove('flash'); void dawn.offsetWidth; dawn.classList.add('flash');
  player.shake = 0.2;
  const cx = PORTAL_CENTER.x, cy = PORTAL_CENTER.y, cz = PORTAL_CENTER.z;
  particles.burst(cx, cy, cz, [0x9bf4fb, 0xffffff, 0xffe08a, 0x6ff2ff], 90, 7.5, { size: 0.17, life: 1.5, gravity: -1.2, up: 0.6, spread: 1.4 });
  // The Shadows dissolve in the newborn light
  for (const mob of mobs.slice()) {
    if (mob.category === 'hostile') handleMobDeath(mob, { burn: true });
  }
  audio.play('portal');
  showBanner('L’AUBE SE LÈVE', 'Le Portail de l’Aube est rallumé', 'Les Ombres refluent. Steve vous regarde en souriant.', { tone: 'win', duration: 4400 });
  winTimer = 2.9; winShown = false;
  updateQuestUI(); refreshHUD(); checkQuest(); saveNow();
}

function showWin() {
  if (winShown) return;
  if (state.mode !== 'playing' && state.mode !== 'winning') return;
  winShown = true;
  state.mode = 'won';
  releasePointerLock(); cancelActionsUI(); keys.clear(); endJoy(); attackHeld = false;
  if (npc) npc.talk = false;
  $('win-days').textContent = String(state.day);
  $('win-kills').textContent = String(state.kills);
  $('win-gibs').textContent = String(state.gibs.length);
  $('win-time').textContent = fmtPlay(state.playtime);
  showLayer('win-modal');
  audio.play('win');
  saveNow();
}

// ---------------------------------------------------------------------------
// Defeat & respawn
// ---------------------------------------------------------------------------
function die(source) {
  if (state.mode !== 'playing') return;
  state.hp = 0; state.mode = 'dead';
  releasePointerLock(); cancelActionsUI(); keys.clear(); endJoy(); attackHeld = false;
  $('death-cause').textContent = DEATH_TEXT[source] || DEATH_TEXT.unknown;
  $('death-day').textContent = String(state.day);
  showLayer('death-modal');
  audio.play('fall');
  refreshHUD();
  saveDirty = true;
}

function respawnPlayer() {
  if (state.mode !== 'dead') return;
  state.hp = 20;
  player.pos.set(SPAWN.x, SPAWN.y, SPAWN.z); player.vel.set(0, 0, 0);
  player.yaw = 0; player.pitch = -0.05; player.fallY = SPAWN.y; player.onGround = true;
  player.invuln = 2.6; player.shake = 0; player.inWater = false; player.headInWater = false;
  $('water-overlay').classList.remove('on');
  // Push the night back so the camp is safe on return
  for (const mob of mobs.slice()) {
    if (mob.category !== 'hostile') continue;
    if (dist2D(mob.pos, { x: CAMP_X, z: CAMP_Z }) < 16 || dist2D(mob.pos, { x: SPAWN.x, z: SPAWN.z }) < 20) handleMobDeath(mob, { burn: true });
    else { mob.target = null; mob.aggro = 0; }
  }
  hideLayer('death-modal');
  state.mode = 'playing';
  lastMinuteInt = -1;
  cancelActionsUI(); refreshHUD(); updateQuestUI();
  audio.init(); audio.play('levelup');
  toast('Steve vous a ramené près du feu. <b>+20 cœurs</b>');
  saveNow();
  requestPointerLock();
}

// ---------------------------------------------------------------------------
// Pause menu
// ---------------------------------------------------------------------------
function resetPauseButton() {
  resetArmed = false; clearTimeout(resetArmTimer);
  const b = $('pause-reset'); if (!b) return;
  b.textContent = 'RECOMMENCER LE MONDE';
  b.classList.remove('armed');
}
function fillPauseStats() {
  $('pause-days').textContent = String(state.day);
  $('pause-gibs').textContent = String(state.gibs.length);
  let ageTxt = '—';
  if (state.gibs.length) {
    let oldest = Infinity;
    for (const g of state.gibs) oldest = Math.min(oldest, g.day || state.day);
    const age = Math.max(0, state.day - oldest);
    ageTxt = age === 0 ? 'aujourd’hui' : `il y a ${age} jour${age > 1 ? 's' : ''}`;
  }
  $('pause-gib-age').textContent = ageTxt;
  $('pause-kills').textContent = String(state.kills);
  const q = questInfo();
  $('pause-quest-title').textContent = `${CHAPTER_META[state.chapter].roman} — ${q.title}`;
  $('pause-quest-obj').textContent = q.objective;
}
function openPause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused'; pauseOpenedAt = performance.now();
  releasePointerLock(); cancelActionsUI(); keys.clear(); endJoy(); attackHeld = false;
  resetPauseButton(); fillPauseStats();
  showLayer('pause-modal');
  audio.play('click');
  saveNow();
}
function resumeGame() {
  if (state.mode !== 'paused') return;
  hideLayer('pause-modal'); hideLayer('help-modal');
  resetPauseButton();
  state.mode = 'playing';
  lastMinuteInt = -1;
  audio.init();
  requestPointerLock();
}
function handlePauseReset() {
  if (state.mode !== 'paused') return;
  if (!resetArmed) {
    resetArmed = true;
    const b = $('pause-reset');
    b.textContent = 'CONFIRMER ? TOUT EFFACER';
    b.classList.add('armed');
    clearTimeout(resetArmTimer);
    resetArmTimer = setTimeout(resetPauseButton, 3600);
    audio.play('click');
  } else {
    clearTimeout(resetArmTimer);
    suppressUnloadSave = true;
    clearSave();
    location.reload();
  }
}

// ---------------------------------------------------------------------------
// Compass, clock flow and post-victory exploration
// ---------------------------------------------------------------------------
function updateCompass() {
  if (!compassEls.length) return;
  const cw = $('compass') ? $('compass').clientWidth : 0;
  if (cw > 0) compassWidth = cw;
  const heading = ((-player.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const pdx = PORTAL_CENTER.x - player.pos.x, pdz = PORTAL_CENTER.z - player.pos.z;
  const portalBearing = ((Math.atan2(pdx, -pdz) * 180 / Math.PI) % 360 + 360) % 360;
  const scale = compassWidth / 180;
  for (const item of compassEls) {
    const bearing = item.portal ? portalBearing : item.bearing;
    const diff = ((bearing - heading + 540) % 360) - 180;
    const x = compassWidth / 2 + diff * scale;
    item.el.style.transform = `translateX(${x.toFixed(1)}px) translateX(-50%)`;
    const fade = 1 - smoothstep(56, 88, Math.abs(diff));
    item.el.style.opacity = String(fade < 0.02 ? 0 : fade);
  }
}

let clockWarnDay = 0;
function onNightfall() {
  if (state.portalActive) return;
  showBanner('LA NUIT TOMBE', 'Les Ombres s’éveillent', 'Zombies, squelettes et creepers rôdent autour du camp. Restez près de Steve.', { tone: 'night', duration: 5200 });
  hostileSpawnTimer = Math.min(hostileSpawnTimer, 1.1);
  audio.play('zombie');
}
function onDawn() {
  if (state.portalActive) {
    showBanner('L’AUBE SE LÈVE', `Jour ${state.day}`, 'La lumière du portail veille sur la prairie.', { tone: 'dawn', duration: 4200 });
  } else {
    showBanner('L’AUBE SE LÈVE', `Jour ${state.day}`, 'Les morts-vivants brûlent sous les premiers rayons du soleil.', { tone: 'dawn', duration: 4600 });
  }
}

function minuteTick(info) {
  updateClockUI(info);
  // The sun is going down: warn once per day shortly before nightfall.
  if (!info.night && info.minutes >= 1110 && info.minutes < 1170 && clockWarnDay !== state.day) {
    clockWarnDay = state.day;
    if (!state.portalActive) toast('<b>Le soleil décline.</b> La nuit tombe dans un instant : rentrez au camp.', 'warn');
  }
  saveDirty = true;
}

function advanceClock(dt) {
  const before = state.minutes;
  state.minutes += dt * MIN_PER_SEC;
  if (state.minutes >= 1440) {
    state.minutes -= 1440;
    state.day++;
    clockWarnDay = 0;
    toast(`<b>Jour ${state.day}</b> · la lune est haute.`);
    saveDirty = true;
  }
  return before;
}

function continueAfterWin() {
  if (state.mode !== 'won') return;
  hideLayer('win-modal');
  state.mode = 'playing';
  app.dataset.mode = 'playing';
  winTimer = 0; winShown = true; lastMinuteInt = -1; lastQuestSignature = '';
  cancelActionsUI();
  audio.init(); audio.play('click');
  updateQuestUI(); refreshHUD();
  toast('Le monde est à vous : <b>explorez, bâtissez, survivez</b>.');
  if (!isTouch) requestPointerLock();
}

// ---------------------------------------------------------------------------
// Playing update
// ---------------------------------------------------------------------------
function updatePlaying(dt) {
  state.playtime += dt;
  advanceClock(dt);
  const info = skyInfo(state.minutes);
  if (info.night) {
    if (!wasNight) { wasNight = true; onNightfall(); }
  } else if (wasNight) {
    wasNight = false; onDawn();
  }
  audio.setNight(info.night);

  updatePlayer(dt, info);
  if (state.mode !== 'playing') { saveDirty = true; return; }

  if (lastHandTier !== state.slot + '|' + state.toolTier) {
    hand.setItem(state.slot, state.toolTier);
    lastHandTier = state.slot + '|' + state.toolTier;
    refreshHotbar();
  }

  updateEnvironment(dt, state.minutes, elapsed);
  updateAmbientFX(dt, elapsed, info);
  updateTargets(dt);
  if (state.mode !== 'playing') { saveDirty = true; return; }

  updateMobs(dt, elapsed, info);
  if (state.mode !== 'playing') { saveDirty = true; return; }
  updateNPC(dt, elapsed);
  updateArrows(dt);
  if (state.mode !== 'playing') return;
  updatePickups(dt, elapsed);
  updateSpawning(dt, info);
  updateInteractPrompt();
  particles.update(dt);
  hand.update(dt, elapsed);
  updateCompass();

  // Pointer-lock hint for desktop players
  const hint = $('click-hint');
  const wantHint = !isTouch && !lockedNow() && performance.now() > hintDelayUntil;
  if (wantHint !== (!hint.classList.contains('hidden'))) hint.classList.toggle('hidden', !wantHint);

  // Per-minute bookkeeping
  const minuteInt = Math.floor(state.minutes);
  if (minuteInt !== lastMinuteInt) {
    lastMinuteInt = minuteInt;
    minuteTick(info);
  }

  // Portal victory cutscene timer
  if (winTimer > 0) {
    winTimer -= dt;
    if (winTimer <= 0 && !winShown) {
      if (state.mode === 'playing') showWin();
      return;
    }
  }

  audio.update();

  // Autosave (dirty state quickly, everything at least every 25 s)
  saveTimer += dt;
  if ((saveDirty && saveTimer > 5) || saveTimer > 25) saveNow();
}

function updateMenuScene(dt, t) {
  // Slow cinematic orbit around the camp clearing for the main menu diorama
  const a = t * 0.075;
  camera.position.set(
    CAMP_X - 1.2 + Math.sin(a) * 3.9,
    16.5 + Math.sin(t * 0.13) * 0.35,
    CAMP_Z + 19.8 + Math.cos(a * 0.8) * 1.6
  );
  camera.lookAt(CAMP_X + 2.1, 13.5, CAMP_Z - 3.6);
  if (Math.abs(camera.fov - 53) > 0.01) { camera.fov = 53; camera.updateProjectionMatrix(); }
  const info = skyInfo(MENU_MINUTES);
  updateEnvironment(dt, MENU_MINUTES, t);
  updateAmbientFX(dt, t, info);
  updateIdleActors(dt, t);
  particles.update(dt);
  audio.update();
}

// ---------------------------------------------------------------------------
// Session lifecycle: new game, resume, reset
// ---------------------------------------------------------------------------
function rebuildWorldFromScratch() {
  world.modified.clear();
  world.treePositions.length = 0;
  world.reserved.clear();
  world.generate();
  world.buildAll();
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); waterMesh.material.dispose(); waterMesh = null; }
  buildWaterMesh();
  createTorchPool();
}

function startNewAdventure() {
  const needsRebuild = world.modified.size > 0 || state.portalActive || state.won;
  state = defaultState();
  clearTransientEntities();
  if (needsRebuild) rebuildWorldFromScratch();
  resetNPC();
  spawnPassiveAnimals();
  player.pos.set(SPAWN.x, SPAWN.y, SPAWN.z);
  player.vel.set(0, 0, 0);
  player.yaw = 0; player.pitch = -0.06;
  player.onGround = true; player.fallY = SPAWN.y;
  player.invuln = 0; player.shake = 0; player.hurtFlash = 0;
  player.inWater = false; player.headInWater = false;
  $('water-overlay').classList.remove('on');
  wasNight = false; clockWarnDay = 0;
}

function enterPlayingUI(kind) {
  state.mode = 'playing';
  app.dataset.mode = 'playing';
  showLayer('hud');
  $('hud').setAttribute('aria-hidden', 'false');
  hand.group.visible = true;
  hand.setItem(state.slot, state.toolTier);
  lastHandTier = state.slot + '|' + state.toolTier;
  keys.clear(); attackHeld = false; input.jumpHeld = false; input.jumpBuf = 0; input.placeHeld = false;
  mouseDrag = null; endJoy();
  cancelActionsUI();
  hintDelayUntil = performance.now() + 900;
  lastMinuteInt = -1; lastQuestSignature = ''; lastPromptSig = '';
  lastMobLabel = ''; lastBlockLabel = ''; lastTargetKey = '';
  winTimer = 0; winShown = false; saveTimer = 0; saveDirty = false;
  hostileSpawnTimer = rand(1.4, 2.8);
  animalSpawnTimer = rand(15, 26);
  const info = skyInfo(state.minutes);
  wasNight = info.night;
  if (info.minutes >= 1110 && info.minutes < 1170) clockWarnDay = state.day;
  audio.setNight(wasNight);
  updateQuestUI(); refreshHUD(); updateClockUI(info); updateCompass();
  const meta = CHAPTER_META[state.chapter];
  if (kind === 'resume') {
    showBanner(`JOUR ${state.day} · ${info.phase.toUpperCase()}`, meta.title, meta.bsub, { duration: 4200 });
    if (state.won || state.portalActive) toast('Le <b>Portail de l’Aube</b> brille toujours. Le monde est à vous.');
    else if (state.chapter >= 4) toast('Steve vous attend au camp : <b>8 éclats d’Aube</b> pour rallumer le portail.');
    audio.play('click');
  } else {
    showBanner('JOUR 1 · LE RÉVEIL', meta.title, 'Steve aux Yeux Blancs vous attend près du feu de camp.', { duration: 4800 });
    const firstTip = !isTouch
      ? 'Approchez-vous de <b>Steve aux Yeux Blancs</b> et appuyez sur <b>E</b> pour lui parler.'
      : 'Approchez-vous de <b>Steve aux Yeux Blancs</b> et touchez <b>Parler</b>.';
    setTimeout(() => { if (state.mode === 'playing' && state.chapter === 1) toast(firstTip); }, 2800);
    audio.play('quest');
  }
  if (!isTouch) requestPointerLock();
}

function beginSession(resumeSaved) {
  if (!renderer || !world || !kit) return;
  audio.init();
  hideLayer('menu'); hideLayer('story-modal'); hideLayer('help-modal');
  let resumed = false;
  if (resumeSaved && pendingSave) {
    resumed = true;
    pendingSave = null;
    player.vel.set(0, 0, 0);
    player.fallY = player.pos.y;
    player.onGround = true;
    // Any loose pickups/arrows from the diorama are discarded on resume.
    for (const p of pickups) { if (p.mesh) { scene.remove(p.mesh); disposeSimple(p.mesh); } }
    pickups.length = 0;
    for (const a of arrows) { if (a.mesh) { scene.remove(a.mesh); disposeSimple(a.mesh); } }
    arrows.length = 0;
    resetNPC();
  } else {
    pendingSave = null;
    startNewAdventure();
  }
  enterPlayingUI(resumed ? 'resume' : 'new');
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer) return;
  let rawDt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (!Number.isFinite(rawDt) || rawDt < 0) rawDt = 0.016;
  const dt = clamp(rawDt, 0.0001, 0.05);
  elapsed += dt;
  const mode = state.mode;
  if (mode === 'loading') return;
  if (app.dataset.mode !== mode) app.dataset.mode = mode;

  if (mode === 'menu') {
    updateMenuScene(dt, elapsed);
    renderer.render(scene, camera);
    return;
  }

  if (mode === 'playing') {
    updatePlaying(dt);
  } else {
    // Frozen world modes keep their ambience alive, but time stands still.
    const info = skyInfo(state.minutes);
    updateEnvironment(0, state.minutes, elapsed);
    updateAmbientFX(0, elapsed, info);
    if (mode === 'dialogue') {
      updateIdleActors(dt, elapsed);
      hand.state.mining = false;
      hand.update(dt, elapsed);
    } else if (mode === 'dead' || mode === 'won' || mode === 'winning') {
      updateIdleActors(dt, elapsed);
      hand.state.mining = false;
      hand.update(dt, elapsed);
    }
    particles.update(mode === 'paused' ? 0 : dt);
    if (mode === 'winning' && winTimer > 0) {
      winTimer -= dt;
      if (winTimer <= 0 && !winShown) showWin();
    }
    audio.update();
  }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// Boot, menu wiring and loading sequence
// ---------------------------------------------------------------------------
function updateMenuButton() {
  const label = document.querySelector('#btn-play .play-label');
  const note = $('continue-note');
  const storyPlay = $('story-play');
  if (storyPlay) storyPlay.textContent = pendingSave ? 'REPRENDRE L’AVENTURE' : 'COMMENCER L’AVENTURE';
  if (pendingSave) {
    if (label) label.textContent = `REPRENDRE — JOUR ${state.day}`;
    if (note) {
      const meta = CHAPTER_META[state.chapter];
      note.innerHTML = `<b>Sauvegarde locale</b> · Jour ${state.day} · ${meta.roman} — ${meta.title}${state.portalActive ? ' · <b>Portail rallumé</b>' : ''}`;
      note.classList.remove('hidden');
    }
  } else {
    if (label) label.textContent = 'JOUER — MODE SURVIE';
    if (note) note.classList.add('hidden');
  }
}

function setupUI() {
  $('btn-play').addEventListener('click', () => { audio.init(); beginSession(!!pendingSave); });
  $('btn-story').addEventListener('click', () => { audio.init(); audio.play('click'); openStory(); });
  $('btn-help').addEventListener('click', () => { audio.init(); audio.play('click'); openHelp('menu'); });
  $('story-play').addEventListener('click', () => { audio.init(); closeStory(); beginSession(!!pendingSave); });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-close');
    if (id === 'help-modal') closeHelp(); else if (id === 'story-modal') closeStory();
  }));
  $('dialogue-next').addEventListener('click', advanceDialogue);
  $('btn-mute').addEventListener('click', () => { audio.init(); toggleMute(); });
  $('btn-pause').addEventListener('click', openPause);
  $('pause-resume').addEventListener('click', resumeGame);
  $('pause-help').addEventListener('click', () => openHelp('pause'));
  $('pause-reset').addEventListener('click', handlePauseReset);
  $('death-respawn').addEventListener('click', respawnPlayer);
  $('win-continue').addEventListener('click', continueAfterWin);
  $('win-new').addEventListener('click', () => { clearSave(); location.reload(); });

  // Click on the dimmed backdrop closes the story / help cards
  for (const id of ['story-modal', 'help-modal']) {
    const layer = $(id);
    layer.addEventListener('mousedown', (e) => {
      if (e.target !== layer) return;
      if (id === 'help-modal') closeHelp(); else closeStory();
    });
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 180));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => onResize()).catch(() => {});
  window.addEventListener('touchstart', () => {
    if (isTouch) return;
    isTouch = true; document.body.classList.add('is-touch'); onResize();
  }, { passive: true, once: true });

  // Persist progress when leaving the page or switching tabs
  window.addEventListener('pagehide', () => {
    if (suppressUnloadSave) return;
    if (state.mode === 'playing' || state.mode === 'paused') saveNow();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') openPause();
  });
}

function revealMenu() {
  state.mode = 'menu';
  app.dataset.mode = 'menu';
  hand.group.visible = false;
  updateMenuButton();
  updateMenuScene(0, elapsed);
  renderer.render(scene, camera);
  showLayer('menu');
  const loading = $('loading');
  if (loading) {
    loading.classList.add('fade-out');
    setTimeout(() => loading.classList.add('hidden'), 750);
  }
}

async function init() {
  app = $('app');
  state.mode = 'loading';
  app.dataset.mode = 'loading';
  try {
    isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    if (isTouch) document.body.classList.add('is-touch');
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

    setLoading(0.05, 'Ouverture des portes du monde…');
    await nextTick();
    atlas = createAtlas();
    T = createMobTextures();
    icons = createIcons(atlas);
    buildUI();
    setMuted(muted);
    setLoading(0.14, 'Forgé des textures en pixel-art…');
    await nextTick();

    initRenderer();
    setLoading(0.22, 'Sculpture des mille milliards de blocs…');
    await nextTick();

    pendingSave = readSave();
    if (pendingSave) state = normalizeLoadedState(pendingSave.state);
    state.mode = 'loading';
    world = new VoxelWorld(scene, atlas);
    if (pendingSave) {
      world.applyModified(pendingSave.modified);
      if (pendingSave.state && (pendingSave.state.portalActive || pendingSave.state.won)) world.buildPortalFrame(true);
    }
    const totalChunks = world.CX * world.CZ;
    for (let i = 0; i < totalChunks; i++) {
      world.buildChunk(i);
      if (i % 4 === 3 || i === totalChunks - 1) {
        setLoading(0.24 + 0.54 * ((i + 1) / totalChunks),
          i < 20 ? 'Pose des collines et des forêts…' : i < 46 ? 'Éveil de la clairière…' : 'Derniers coups de pioche…');
        await nextTick();
      }
    }

    setLoading(0.82, 'Allumage du feu de camp…');
    await nextTick();
    buildWaterMesh();
    buildSky();
    buildCampfire();
    buildPortalFx();
    createTorchPool();
    kit = new EntityKit(scene, atlas, T);
    particles = new Particles(scene, 420);
    hand = createHand(scene, camera, atlas, T);
    hand.group.visible = false;
    audio = new AudioEngine();
    setMuted(muted);

    setLoading(0.9, 'Éveil de Steve aux Yeux Blancs…');
    await nextTick();
    createNPC();
    spawnPersistentGibs();
    spawnPassiveAnimals();
    setupInput();
    setupUI();

    // Restore the saved player position (fallback to spawn when invalid)
    if (pendingSave && pendingSave.player) {
      const p = pendingSave.player;
      if (Number.isFinite(p.x) && Number.isFinite(p.z)) {
        player.pos.set(
          clamp(p.x, 2, W - 2),
          Number.isFinite(p.y) ? clamp(p.y, 1, H + 4) : SPAWN.y,
          clamp(p.z, 2, D - 2)
        );
        if (Number.isFinite(p.yaw)) player.yaw = p.yaw;
        if (Number.isFinite(p.pitch)) player.pitch = clamp(p.pitch, -1.5, 1.5);
        player.fallY = player.pos.y;
      }
    }
    if (world.collides(player.pos.x - HALF_W, player.pos.y + 0.02, player.pos.z - HALF_W,
      player.pos.x + HALF_W, player.pos.y + HEIGHT - 0.02, player.pos.z + HALF_W)) {
      player.pos.set(SPAWN.x, SPAWN.y, SPAWN.z);
      player.yaw = 0; player.pitch = -0.06; player.fallY = SPAWN.y;
    }

    setLoading(0.97, 'Derniers préparatifs…');
    lastQuestSignature = '';
    updateQuestUI();
    refreshHUD();
    updateClockUI(skyInfo(state.minutes));
    updateCompass();
    await nextTick();
    setLoading(1, 'Bienvenue dans le monde des mille milliards de blocs.');

    revealMenu();
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    fatal(err && err.message ? err.message : String(err));
  }
}

init();
