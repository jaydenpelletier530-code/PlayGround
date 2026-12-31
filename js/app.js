/* Pokémon TCG Pocket — Set de Base · 1ʳᵉ Édition
   Application fan-made : ouverture de boosters, collection et classeur. */
(() => {
  'use strict';

  const SET = window.POKEMON_SET;
  const CARDS = window.POKEMON_CARDS;
  if (!SET || !Array.isArray(CARDS) || !CARDS.length) return;

  const STORAGE_KEY = 'tcg-pocket-base1-v1';
  const byId = new Map(CARDS.map((c) => [c.id, c]));
  const ALL_IDS = CARDS.map((c) => c.id);
  const HOLO_IDS = CARDS.filter((c) => c.rarity === 'holo').map((c) => c.id);
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const ARTWORKS = {
    charizard: {
      name: 'Dracaufeu', img: 'assets/packs/pack-charizard.webp',
      colors: ['#ffd166', '#ffe7b0', '#ff9f68', '#ff7a59', '#ffffff']
    },
    blastoise: {
      name: 'Tortank', img: 'assets/packs/pack-blastoise.webp',
      colors: ['#8fe0ff', '#c8f0ff', '#4aa6ff', '#6f8cff', '#ffffff']
    },
    venusaur: {
      name: 'Florizarre', img: 'assets/packs/pack-venusaur.webp',
      colors: ['#b9f2c9', '#e2ffe9', '#58d68d', '#8fd66b', '#ffffff']
    }
  };

  const TYPE_COLORS = {
    Feu: '#ff6f4f', Eau: '#4aa6ff', Plante: '#54c97c', 'Électrique': '#f6c945',
    Psy: '#c07bff', Combat: '#e0784f', Incolore: '#c9d0e0',
    'Obscurité': '#5c6b86', 'Métal': '#a9b7c6', 'Fée': '#ff8ccf'
  };
  const RARITY_PIP = { common: 'common', uncommon: 'uncommon', rare: 'rare', holo: 'holo', energy: 'energy' };
  const RARITY_LABEL = { common: 'Commune', uncommon: 'Peu commune', rare: 'Rare', holo: 'Rare Holo', energy: 'Énergie de base' };

  const POOLS = {
    common: CARDS.filter((c) => c.rarity === 'common'),
    uncommon: CARDS.filter((c) => c.rarity === 'uncommon'),
    rare: CARDS.filter((c) => c.rarity === 'rare'),
    energy: CARDS.filter((c) => c.rarity === 'energy')
  };

  const SVG = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor" stroke="none"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l9 16H3l9-16z"/><path d="M12 10v4.2"/><circle cx="12" cy="17" r=".8" fill="currentColor" stroke="none"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="16" rx="2.4"/><path d="M9 9h6M9 13h6M9 17h3"/></svg>'
  };

  /* ── Utilitaires ── */
  const $id = (id) => document.getElementById(id);
  const rnd = (max) => Math.floor(Math.random() * max);
  const pad2 = (n) => String(n).padStart(2, '0');
  const clampInt = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(n)));
  };
  const escapeHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
  const normalize = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const takeRandom = (arr, n) => shuffle(arr).slice(0, n);
  const typeColor = (type) => TYPE_COLORS[type] || '#c9d0e0';

  /* ── État & sauvegarde ── */
  function createBox(number) {
    const slots = shuffle(Array.from({ length: SET.boxSize }, (_, i) => i)).slice(0, SET.holosPerBox).sort((a, b) => a - b);
    const deck = shuffle(HOLO_IDS).slice(0, SET.holosPerBox);
    return { number, opened: 0, holoSlots: slots, holoDeck: deck, results: [] };
  }

  function defaultState() {
    return {
      version: 1,
      collection: {},
      box: createBox(1),
      boxesCompleted: 0,
      totalPacks: 0,
      recent: [],
      artwork: 'charizard',
      muted: false
    };
  }

  function sanitizeBox(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!Array.isArray(raw.holoSlots) || !Array.isArray(raw.holoDeck) || !Array.isArray(raw.results)) return null;
    const opened = clampInt(raw.opened, 0, SET.boxSize, -1);
    if (opened < 0) return null;
    const holoSlots = [...new Set(raw.holoSlots.filter((n) => Number.isInteger(n) && n >= 0 && n < SET.boxSize))].sort((a, b) => a - b);
    const holoDeck = raw.holoDeck.filter((id) => typeof id === 'number' && HOLO_IDS.includes(id));
    if (holoSlots.length !== SET.holosPerBox || holoDeck.length !== SET.holosPerBox) return null;
    if (raw.results.length < opened) return null;
    const results = raw.results.slice(0, opened).map((v) => (typeof v === 'number' && byId.has(v) ? v : null));
    return {
      number: clampInt(raw.number, 1, 99999, 1),
      opened, holoSlots, holoDeck, results
    };
  }

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return base;
      const collection = {};
      if (p.collection && typeof p.collection === 'object') {
        for (const [k, v] of Object.entries(p.collection)) {
          const id = Number(k);
          const n = Number(v);
          if (byId.has(id) && Number.isFinite(n) && n > 0) collection[id] = Math.min(999, Math.floor(n));
        }
      }
      const box = sanitizeBox(p.box) || createBox(1);
      return {
        version: 1,
        collection,
        box,
        boxesCompleted: clampInt(p.boxesCompleted, 0, 99999, 0),
        totalPacks: clampInt(p.totalPacks, 0, 999999, 0),
        recent: Array.isArray(p.recent) ? p.recent.filter((id) => byId.has(id)).slice(0, 16) : [],
        artwork: ARTWORKS[p.artwork] ? p.artwork : 'charizard',
        muted: !!p.muted
      };
    } catch (err) {
      return base;
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) { /* stockage indisponible : la partie reste en mémoire */ }
  }

  function uniqueCount() {
    let n = 0;
    for (const id of ALL_IDS) if ((state.collection[id] || 0) > 0) n++;
    return n;
  }
  function totalOwnedCount() {
    let total = 0;
    for (const id of ALL_IDS) total += state.collection[id] || 0;
    return total;
  }
  function holoUniqueCount() {
    let n = 0;
    for (const id of HOLO_IDS) if ((state.collection[id] || 0) > 0) n++;
    return n;
  }
  function holoPullsCount() {
    let n = 0;
    for (const id of HOLO_IDS) n += state.collection[id] || 0;
    return n;
  }
  function boxHolosFound() {
    return state.box.results.filter((v) => v != null).length;
  }

  /* ── Références DOM ── */
  const els = {
    ambient: $id('ambient'),
    body: document.body,
    viewHome: $id('view-home'),
    viewCollection: $id('view-collection'),
    navLinks: [...document.querySelectorAll('.nav-link[data-nav]')],
    mnavBtns: [...document.querySelectorAll('.mnav-btn[data-nav]')],
    navCollectionCount: $id('nav-collection-count'),
    mnavCollectionCount: $id('mnav-collection-count'),
    soundToggle: $id('sound-toggle'),
    infoBtn: $id('info-btn'),
    topOpenBtn: $id('top-open-btn'),
    topOpenLabel: $id('top-open-label'),
    openPackBtn: $id('open-pack-btn'),
    ctaTitle: $id('cta-title'),
    ctaSub: $id('cta-sub'),
    heroRemaining: $id('hero-remaining'),
    heroFound: $id('hero-found'),
    heroHolos: $id('hero-holos'),
    heroStage: $id('hero-stage'),
    stageStars: $id('stage-stars'),
    heroPack: $id('hero-pack'),
    heroPackImg: $id('hero-pack-img'),
    heroPackName: $id('hero-pack-name'),
    sealChip: document.querySelector('.seal-chip'),
    sealLabel: $id('seal-label'),
    packOptions: $id('pack-options'),
    boxDots: $id('box-dots'),
    boxOpened: $id('box-opened'),
    boxHolos: $id('box-holos'),
    boxRemaining: $id('box-remaining'),
    boxNote: $id('box-note'),
    newBoxBtn: $id('new-box-btn'),
    newBoxLabel: $id('new-box-label'),
    recentStrip: $id('recent-strip'),
    colRing: $id('col-ring'),
    colPct: $id('col-pct'),
    colOwnedUnique: $id('col-owned-unique'),
    colProgressNote: $id('col-progress-note'),
    colProgressFill: $id('col-progress-fill'),
    statPacks: $id('stat-packs'),
    statPacksSub: $id('stat-packs-sub'),
    statCards: $id('stat-cards'),
    statCardsSub: $id('stat-cards-sub'),
    statHolos: $id('stat-holos'),
    statHolosSub: $id('stat-holos-sub'),
    statPct: $id('stat-pct'),
    statPctSub: $id('stat-pct-sub'),
    binderSearch: $id('binder-search'),
    filterChips: $id('filter-chips'),
    chipAll: $id('chip-all'),
    chipOwned: $id('chip-owned'),
    chipMissing: $id('chip-missing'),
    binderCount: $id('binder-count'),
    binderGrid: $id('binder-grid'),
    binderEmpty: $id('binder-empty'),
    binderEmptyTitle: $id('binder-empty-title'),
    binderEmptyText: $id('binder-empty-text'),
    binderEmptyReset: $id('binder-empty-reset'),
    resetBtn: $id('reset-btn'),
    opening: $id('opening'),
    openingHeading: $id('opening-heading'),
    openingClose: $id('opening-close'),
    openingSteps: [...document.querySelectorAll('.ostep')],
    tearStage: $id('tear-stage'),
    tearArtName: $id('tear-art-name'),
    tearPack: $id('tear-pack'),
    tearTopImg: $id('tear-top-img'),
    tearBottomImg: $id('tear-bottom-img'),
    tearParticles: $id('tear-particles'),
    tearHint: $id('tear-hint'),
    revealStage: $id('reveal-stage'),
    revealSummary: $id('reveal-summary'),
    revealDeckWrap: $id('reveal-deck-wrap'),
    rareFlash: $id('rare-flash'),
    rareBurst: $id('rare-burst'),
    revealDeck: $id('reveal-deck'),
    rareCallout: $id('rare-callout'),
    revealTray: $id('reveal-tray'),
    revealAllBtn: $id('reveal-all-btn'),
    revealNextBtn: $id('reveal-next-btn'),
    revealNextLabel: $id('reveal-next-label'),
    revealCollectionBtn: $id('reveal-collection-btn'),
    openNextBtn: $id('open-next-btn'),
    openNextLabel: $id('open-next-label'),
    cardModal: $id('card-modal'),
    cmPrev: $id('cm-prev'),
    cmNext: $id('cm-next'),
    cmCard: $id('cm-card'),
    cmImg: $id('cm-img'),
    cmOwned: $id('cm-owned'),
    cmNum: $id('cm-num'),
    cmName: $id('cm-name'),
    cmSub: $id('cm-sub'),
    cmChips: $id('cm-chips'),
    cmMeta: $id('cm-meta'),
    cmDetails: $id('cm-details'),
    cmFlavor: $id('cm-flavor'),
    infoModal: $id('info-modal'),
    confirmModal: $id('confirm-modal'),
    confirmReset: $id('confirm-reset'),
    toastStack: $id('toast-stack')
  };

  const ui = {
    view: 'home',
    filter: 'all',
    query: '',
    binderList: ALL_IDS.slice(),
    modalList: ALL_IDS.slice(),
    modalCardId: null,
    opening: null,
    drag: null,
    suppressTearClick: false,
    swapTimer: 0
  };

  /* ── Son (WebAudio synthétisé) ── */
  const Sound = {
    ctx: null,
    master: null,
    ensure() {
      if (state.muted) return null;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.55;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (err) {
        return null;
      }
    },
    tone(freq, dur, opts = {}) {
      if (state.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const t0 = ctx.currentTime + (opts.delay || 0);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = opts.type || 'sine';
        osc.frequency.setValueAtTime(Math.max(20, freq), t0);
        if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
        const gain = opts.gain == null ? 0.045 : opts.gain;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.04);
      } catch (err) { /* silencieux */ }
    },
    noise(dur, opts = {}) {
      if (state.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const t0 = ctx.currentTime + (opts.delay || 0);
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = opts.type || 'bandpass';
        filter.frequency.setValueAtTime(opts.freq || 1400, t0);
        if (opts.to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t0 + dur);
        filter.Q.value = opts.q == null ? 0.8 : opts.q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain || 0.08), t0 + Math.min(0.03, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } catch (err) { /* silencieux */ }
    }
  };

  function playSound(name) {
    if (state.muted) return;
    switch (name) {
      case 'click':
        Sound.tone(640, 0.045, { type: 'triangle', gain: 0.022, to: 760 });
        break;
      case 'select':
        Sound.tone(660, 0.07, { type: 'sine', gain: 0.04 });
        Sound.tone(990, 0.09, { type: 'sine', gain: 0.03, delay: 0.06 });
        break;
      case 'open':
        Sound.noise(0.15, { gain: 0.07, type: 'highpass', freq: 1800 });
        Sound.tone(392, 0.14, { type: 'triangle', gain: 0.04, to: 784 });
        break;
      case 'tear':
        Sound.noise(0.55, { gain: 0.15, type: 'bandpass', freq: 1400, to: 3600, q: 0.6 });
        Sound.noise(0.25, { gain: 0.08, type: 'highpass', freq: 2600, delay: 0.1 });
        Sound.tone(240, 0.22, { type: 'sawtooth', gain: 0.022, to: 760, delay: 0.02 });
        break;
      case 'whoosh':
        Sound.noise(0.14, { gain: 0.04, type: 'bandpass', freq: 700, to: 2200, q: 1.4 });
        break;
      case 'flip':
        Sound.noise(0.06, { gain: 0.05, type: 'bandpass', freq: 1900, to: 900, q: 1.1 });
        Sound.tone(480, 0.07, { type: 'triangle', gain: 0.03, to: 680 });
        break;
      case 'energy':
        Sound.tone(880, 0.2, { type: 'sine', gain: 0.035 });
        Sound.tone(1320, 0.24, { type: 'sine', gain: 0.028, delay: 0.06 });
        break;
      case 'uncommon':
        Sound.noise(0.06, { gain: 0.045, type: 'bandpass', freq: 1800, to: 1000, q: 1.1 });
        Sound.tone(784, 0.12, { type: 'sine', gain: 0.04, delay: 0.04 });
        Sound.tone(1175, 0.16, { type: 'sine', gain: 0.028, delay: 0.1 });
        break;
      case 'rare':
        [523, 659, 784, 1047].forEach((f, i) => {
          Sound.tone(f, 0.32, { type: 'triangle', gain: 0.045, delay: i * 0.085 });
        });
        Sound.noise(0.35, { gain: 0.045, type: 'highpass', freq: 3200, delay: 0.12 });
        break;
      case 'holo':
        [523, 659, 784, 988, 1175, 1568, 2093].forEach((f, i) => {
          Sound.tone(f, 0.4, { type: 'triangle', gain: 0.05, delay: i * 0.08 });
          Sound.tone(f * 2, 0.25, { type: 'sine', gain: 0.014, delay: i * 0.08 + 0.03 });
        });
        Sound.noise(0.65, { gain: 0.06, type: 'highpass', freq: 4200, delay: 0.1 });
        Sound.tone(1318, 0.7, { type: 'sine', gain: 0.035, delay: 0.62 });
        break;
      case 'success':
        [659, 880, 1318].forEach((f, i) => Sound.tone(f, 0.24, { type: 'sine', gain: 0.04, delay: i * 0.07 }));
        break;
      default:
        break;
    }
  }

  function playCardSound(card, isLast) {
    if (card.rarity === 'holo') playSound('holo');
    else if (isLast) playSound('rare');
    else if (card.rarity === 'uncommon') playSound('uncommon');
    else if (card.rarity === 'energy') playSound('energy');
    else playSound('flip');
  }

  function syncMuteUI() {
    els.body.classList.toggle('is-muted', !!state.muted);
    const label = state.muted ? 'Activer le son' : 'Couper le son';
    els.soundToggle.setAttribute('aria-label', label);
    els.soundToggle.title = label;
  }

  /* ── Toasts ── */
  function showToast(message, variant = 'info') {
    const icons = { info: SVG.info, success: SVG.check, holo: SVG.spark, error: SVG.alert };
    const node = document.createElement('div');
    node.className = 'toast' + (variant && variant !== 'info' ? ' is-' + variant : '');
    node.setAttribute('role', 'status');
    node.innerHTML = (icons[variant] || SVG.info) + '<span>' + escapeHtml(message) + '</span>';
    els.toastStack.appendChild(node);
    while (els.toastStack.children.length > 3) els.toastStack.firstElementChild.remove();
    setTimeout(() => {
      node.classList.add('is-leaving');
      setTimeout(() => node.remove(), 320);
    }, 2900);
  }

  /* ── Rendu : accueil ── */
  function renderHero() {
    const art = ARTWORKS[state.artwork] || ARTWORKS.charizard;
    els.heroStage.dataset.art = state.artwork;
    if (els.heroPackImg.getAttribute('src') !== art.img) {
      els.heroPackImg.src = art.img;
      els.heroPackImg.alt = 'Booster Pokémon Set de Base Édition 1 — artwork ' + art.name;
    }
    els.heroPackName.textContent = art.name;
    els.heroPack.setAttribute('aria-label', 'Ouvrir le booster ' + art.name);
    els.packOptions.querySelectorAll('.pack-option').forEach((btn) => {
      const on = btn.dataset.art === state.artwork;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });

    const boxDone = state.box.opened >= SET.boxSize;
    const remaining = Math.max(0, SET.boxSize - state.box.opened);
    els.heroRemaining.textContent = remaining;
    els.heroFound.textContent = uniqueCount();
    els.heroHolos.textContent = boxHolosFound();

    if (boxDone) {
      els.ctaTitle.textContent = 'Ouvrir une nouvelle boîte';
      els.ctaSub.innerHTML = 'Boîte n°' + (state.box.number + 1) + ' · 36 boosters scellés';
      els.topOpenLabel.textContent = 'Nouvelle boîte';
      els.topOpenBtn.setAttribute('aria-label', 'Ouvrir une nouvelle boîte');
      els.topOpenBtn.title = 'Ouvrir une nouvelle boîte';
      els.sealLabel.textContent = 'Boîte n°' + state.box.number + ' terminée';
      els.sealChip.classList.add('is-empty');
    } else {
      els.ctaTitle.textContent = 'Ouvrir un booster';
      els.ctaSub.innerHTML = 'Booster n°<span id="next-pack-no">' + pad2(state.box.opened + 1) + '</span> · Scellé';
      els.topOpenLabel.textContent = 'Ouvrir un booster';
      els.topOpenBtn.setAttribute('aria-label', 'Ouvrir un booster');
      els.topOpenBtn.title = 'Ouvrir un booster';
      els.sealLabel.textContent = 'Scellé · Boîte n°' + state.box.number;
      els.sealChip.classList.remove('is-empty');
    }
  }

  function renderBoxPanel() {
    const box = state.box;
    const holos = boxHolosFound();
    const opened = box.opened;
    const remaining = Math.max(0, SET.boxSize - opened);
    const boxDone = opened >= SET.boxSize;
    let dots = '';
    for (let i = 0; i < SET.boxSize; i++) {
      const cls = ['box-dot'];
      const isOpened = i < opened;
      const res = isOpened && i < box.results.length ? box.results[i] : null;
      if (isOpened) cls.push('is-opened');
      if (res) cls.push('is-holo');
      if (i === opened && !boxDone) cls.push('is-next');
      const title = 'Booster ' + pad2(i + 1) + (isOpened ? (res ? ' · Rare Holo' : ' · ouvert') : '');
      dots += '<span class="' + cls.join(' ') + '" title="' + title + '"></span>';
    }
    els.boxDots.innerHTML = dots;
    els.boxDots.setAttribute('aria-label', opened + ' booster(s) ouvert(s) sur ' + SET.boxSize + ', ' + holos + ' rare(s) holo trouvée(s)');
    els.boxOpened.textContent = opened;
    els.boxHolos.textContent = holos;
    els.boxRemaining.textContent = remaining;

    if (opened === 0) {
      els.boxNote.textContent = 'Boîte n°' + box.number + ' · Les 12 holos sont réparties au hasard sur les 36 boosters.';
    } else if (boxDone) {
      els.boxNote.textContent = 'Boîte n°' + box.number + ' terminée · ' + holos + '/12 holos trouvées. Ouvre une nouvelle boîte pour continuer.';
    } else {
      els.boxNote.textContent = 'Boîte n°' + box.number + ' · ' + holos + '/12 holos trouvées · ' + remaining + ' booster' + (remaining > 1 ? 's restants' : ' restant') + '.';
    }
    els.newBoxBtn.hidden = !boxDone;
    els.newBoxLabel.textContent = 'Ouvrir une nouvelle boîte';
  }

  function renderRecent() {
    const ids = state.recent.slice(0, 8);
    if (!ids.length) {
      els.recentStrip.innerHTML =
        '<div class="recent-empty">' + SVG.empty +
        '<span>Aucune trouvaille pour l’instant.<br>Ouvre ton premier booster pour remplir la vitrine.</span></div>';
      return;
    }
    els.recentStrip.innerHTML = ids.map((id) => {
      const c = byId.get(id);
      if (!c) return '';
      return '<button class="recent-item rarity-' + c.rarity + '" type="button" data-card-id="' + c.id + '"' +
        ' title="' + escapeHtml(c.nameFr + ' — ' + c.rarityLabel) + '"' +
        ' aria-label="Voir ' + escapeHtml(c.nameFr + ', ' + c.rarityLabel) + '">' +
        '<img src="' + c.thumb + '" alt="" loading="lazy" draggable="false">' +
        '<span class="recent-item-name">' + escapeHtml(c.nameFr) + '</span></button>';
    }).join('');
  }

  /* ── Rendu : collection ── */
  function renderCollectionStats() {
    const unique = uniqueCount();
    const total = totalOwnedCount();
    const dup = Math.max(0, total - unique);
    const holoUnique = holoUniqueCount();
    const holoPulls = holoPullsCount();
    const pct = Math.min(100, (unique / SET.total) * 100);
    const missing = SET.total - unique;
    const box = state.box;

    els.colRing.style.setProperty('--p', pct.toFixed(1));
    els.colPct.textContent = Math.round(pct) + '%';
    els.colOwnedUnique.textContent = unique;
    els.colProgressFill.style.width = pct.toFixed(1) + '%';

    if (unique === 0) {
      els.colProgressNote.textContent = 'Ouvre ton premier booster pour démarrer ta collection.';
    } else if (unique >= SET.total) {
      els.colProgressNote.textContent = 'Classeur complet ! Les 102 cartes du Set de Base sont à toi.';
    } else if (holoUnique >= HOLO_IDS.length) {
      els.colProgressNote.textContent = 'Toutes les holos sont trouvées — encore ' + missing + ' carte' + (missing > 1 ? 's' : '') + ' à compléter.';
    } else {
      els.colProgressNote.textContent = 'Encore ' + missing + ' carte' + (missing > 1 ? 's' : '') + ' à trouver, dont ' + (HOLO_IDS.length - holoUnique) + ' holo' + (HOLO_IDS.length - holoUnique > 1 ? 's' : '') + '.';
    }

    els.statPacks.textContent = state.totalPacks;
    els.statPacksSub.textContent = box.opened >= SET.boxSize
      ? 'Boîte n°' + box.number + ' terminée'
      : (state.totalPacks === 0 ? 'Boîte n°' + box.number + ' prête à ouvrir' : 'Boîte n°' + box.number + ' en cours');
    els.statCards.textContent = total;
    els.statCardsSub.textContent = dup + ' doublon' + (dup > 1 ? 's' : '');
    els.statHolos.textContent = holoUnique;
    els.statHolosSub.textContent = holoPulls + ' tirage' + (holoPulls > 1 ? 's' : '') + ' holo';
    els.statPct.textContent = state.boxesCompleted;
    els.statPctSub.textContent = state.totalPacks + ' booster' + (state.totalPacks > 1 ? 's' : '') + ' ouvert' + (state.totalPacks > 1 ? 's' : '');

    const badge = unique + '/' + SET.total;
    els.navCollectionCount.textContent = badge;
    els.mnavCollectionCount.textContent = badge;
    els.chipAll.textContent = SET.total;
    els.chipOwned.textContent = unique;
    els.chipMissing.textContent = missing;
  }

  function getFilteredCards() {
    const q = normalize(ui.query).trim();
    const terms = q ? q.split(/\s+/) : [];
    return CARDS.filter((c) => {
      const owned = (state.collection[c.id] || 0) > 0;
      if (ui.filter === 'owned' && !owned) return false;
      if (ui.filter === 'missing' && owned) return false;
      if (ui.filter === 'holo' && c.rarity !== 'holo') return false;
      if (ui.filter === 'pokemon' && c.category !== 'Pokémon') return false;
      if (ui.filter === 'trainer' && c.category !== 'Dresseur') return false;
      if (ui.filter === 'energy' && c.category !== 'Énergie') return false;
      if (!terms.length) return true;
      const hay = normalize([
        c.nameFr, c.nameEn, c.number, String(c.id), c.rarityLabel, c.category,
        (c.types || []).join(' '), c.energyType || '', c.stage || '', c.illustrator || ''
      ].join(' '));
      return terms.every((t) => hay.includes(t));
    });
  }

  function renderBinder() {
    const list = getFilteredCards();
    ui.binderList = list.map((c) => c.id);
    els.filterChips.querySelectorAll('.chip').forEach((chip) => {
      const on = chip.dataset.filter === ui.filter;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderCollectionStats();

    const total = SET.total;
    const isDefault = ui.filter === 'all' && !ui.query.trim();
    els.binderCount.textContent = isDefault
      ? total + ' cartes'
      : list.length + ' carte' + (list.length > 1 ? 's' : '') + ' affichée' + (list.length > 1 ? 's' : '') + ' sur ' + total;

    if (!list.length) {
      els.binderGrid.innerHTML = '';
      els.binderGrid.hidden = true;
      els.binderEmpty.hidden = false;
      els.binderEmptyTitle.textContent = ui.query.trim() ? 'Aucune carte trouvée' : 'Aucune carte dans ce filtre';
      els.binderEmptyText.textContent = ui.query.trim()
        ? 'Aucun résultat pour « ' + ui.query.trim() + ' ». Essaie un autre nom, un numéro ou un type.'
        : 'Change de filtre pour continuer à explorer le classeur.';
      return;
    }

    els.binderEmpty.hidden = true;
    els.binderGrid.hidden = false;
    els.binderGrid.innerHTML = list.map((c, i) => {
      const count = state.collection[c.id] || 0;
      const owned = count > 0;
      const holo = c.rarity === 'holo';
      const cls = ['binder-card', 'rarity-' + c.rarity, owned ? 'is-owned' : 'is-missing'];
      if (holo) cls.push('is-holo');
      const aria = 'Voir ' + c.nameFr + ', ' + c.rarityLabel + ', ' +
        (owned ? 'possédée' + (count > 1 ? ' ×' + count : '') : 'manquante');
      const lock = owned ? '' : '<span class="binder-lock">' + SVG.lock + '<b>N° ' + c.number + '</b><span>Manquante</span></span>';
      const dupBadge = count > 1 ? '<span class="binder-dup">×' + count + '</span>' : '';
      const holoTag = holo && owned ? '<span class="binder-holo-tag">Holo</span>' : '';
      return '<button class="' + cls.join(' ') + '" type="button" data-card-id="' + c.id + '" style="--i:' + Math.min(i, 14) + '" aria-label="' + escapeHtml(aria) + '">' +
        '<span class="binder-card-inner">' +
        '<img src="' + c.thumb + '" alt="" loading="lazy" decoding="async" draggable="false">' +
        '<span class="binder-sheen"></span>' + lock + dupBadge + holoTag +
        '</span>' +
        '<span class="binder-meta"><b>' + c.number + '</b><span>' + escapeHtml(c.nameFr) + '</span></span>' +
        '</button>';
    }).join('');
  }

  function renderAll() {
    renderHero();
    renderBoxPanel();
    renderRecent();
    renderCollectionStats();
    renderBinder();
  }

  /* ── Verrouillage du scroll & modales ── */
  let modalReturnFocus = null;
  let overlayReturnFocus = null;

  function syncLock() {
    const modalOpen = !els.cardModal.hidden || !els.infoModal.hidden || !els.confirmModal.hidden;
    const overlayOpen = !els.opening.hidden;
    els.body.classList.toggle('is-locked', modalOpen || overlayOpen);
  }

  function openModal(modal) {
    if (!modal || !modal.hidden) return;
    modalReturnFocus = document.activeElement;
    modal.hidden = false;
    syncLock();
    const target = modal.querySelector('[data-autofocus]') || modal.querySelector('.modal-close, button:not([disabled])');
    if (target) { try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
  }

  function closeModal(modal) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    syncLock();
    const back = modalReturnFocus;
    modalReturnFocus = null;
    if (back && document.contains(back) && typeof back.focus === 'function') {
      try { back.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  function closeCardModal() {
    closeModal(els.cardModal);
    ui.modalCardId = null;
  }

  /* ── Détail de carte ── */
  function renderCardModal() {
    const c = byId.get(ui.modalCardId);
    if (!c) return;
    const count = state.collection[c.id] || 0;
    const owned = count > 0;

    if (els.cmImg.getAttribute('src') !== c.full) els.cmImg.src = c.full;
    els.cmImg.alt = 'Carte ' + c.nameFr;
    els.cmCard.className = 'cm-card' + (c.rarity === 'holo' ? ' is-holo' : '') + (c.rarity === 'rare' ? ' is-rare' : '');
    els.cmName.textContent = c.nameFr;
    els.cmNum.textContent = 'N° ' + c.number + ' / ' + SET.total;
    els.cmSub.textContent = c.nameEn + (c.category ? ' · ' + c.category : '');

    els.cmOwned.className = 'cm-owned ' + (owned ? 'is-owned' : 'is-missing');
    els.cmOwned.innerHTML = owned
      ? SVG.check + '<span>Dans la collection' + (count > 1 ? ' · ×' + count : '') + '</span>'
      : SVG.info + '<span>Pas encore trouvée</span>';

    const chips = [];
    chips.push('<span class="cm-chip cm-chip-' + c.rarity + '"><i class="pip pip-' + (RARITY_PIP[c.rarity] || 'common') + '"></i>' + escapeHtml(c.rarityLabel) + '</span>');
    chips.push('<span class="cm-chip">' + escapeHtml(c.category) + '</span>');
    (c.types || []).forEach((t) => {
      chips.push('<span class="cm-chip cm-chip-type"><i style="--type:' + typeColor(t) + '"></i>' + escapeHtml(t) + '</span>');
    });
    if (c.hp != null) chips.push('<span class="cm-chip">PV ' + c.hp + '</span>');
    if (c.stage) chips.push('<span class="cm-chip">' + escapeHtml(c.stage) + '</span>');
    if (c.energyType) chips.push('<span class="cm-chip">Énergie ' + escapeHtml(String(c.energyType).toLowerCase()) + '</span>');
    if (c.evolveFrom) chips.push('<span class="cm-chip">Évolue de ' + escapeHtml(c.evolveFrom) + '</span>');
    els.cmChips.innerHTML = chips.join('');

    const meta = [
      ['Numéro', 'N° ' + c.number + ' / ' + SET.total],
      ['Illustrateur', c.illustrator || '—'],
      ['Série', 'Set de Base · 1ʳᵉ Édition']
    ];
    els.cmMeta.innerHTML = meta.map((m) =>
      '<div class="cm-meta-item"><small>' + m[0] + '</small><b>' + escapeHtml(m[1]) + '</b></div>'
    ).join('');

    let details = '';
    (c.abilities || []).forEach((ab) => {
      details += '<div class="cm-block"><span class="cm-block-tag">' + escapeHtml(ab.type || 'Pouvoir') + '</span>' +
        '<h4>' + escapeHtml(ab.name || '') + '</h4>' +
        (ab.effect ? '<p>' + escapeHtml(ab.effect) + '</p>' : '') + '</div>';
    });
    (c.attacks || []).forEach((atk) => {
      const cost = (atk.cost || []).map((t) =>
        '<i style="--type:' + typeColor(t) + '" title="' + escapeHtml(t) + '"></i>'
      ).join('');
      details += '<div class="cm-block"><span class="cm-block-tag is-attack">Attaque</span>' +
        '<div class="cm-attack-head">' +
        (cost ? '<span class="cm-cost">' + cost + '</span>' : '') +
        '<b>' + escapeHtml(atk.name || '') + '</b>' +
        (atk.damage != null ? '<strong>' + escapeHtml(atk.damage) + '</strong>' : '') +
        '</div>' +
        (atk.effect ? '<p>' + escapeHtml(atk.effect) + '</p>' : '') + '</div>';
    });
    if (c.effect) {
      details += '<div class="cm-block"><span class="cm-block-tag">Effet</span><p>' + escapeHtml(c.effect) + '</p></div>';
    }
    if (Array.isArray(c.rules) && c.rules.length) {
      details += '<div class="cm-block"><span class="cm-block-tag">Règle</span>' +
        c.rules.map((r) => '<p>' + escapeHtml(r) + '</p>').join('') + '</div>';
    }
    if (!details) {
      details = '<div class="cm-block"><span class="cm-block-tag">Carte</span><p>' + escapeHtml(c.rarityLabel) + ' du Set de Base, ' + escapeHtml(c.category) + '.</p></div>';
    }
    els.cmDetails.innerHTML = details;
    els.cmFlavor.textContent = c.description || '';

    const multi = ui.modalList.length > 1;
    els.cmPrev.disabled = !multi;
    els.cmNext.disabled = !multi;
    const idx = ui.modalList.indexOf(c.id);
    const prevCard = multi ? byId.get(ui.modalList[(idx - 1 + ui.modalList.length) % ui.modalList.length]) : null;
    const nextCard = multi ? byId.get(ui.modalList[(idx + 1) % ui.modalList.length]) : null;
    els.cmPrev.setAttribute('aria-label', prevCard ? 'Carte précédente : ' + prevCard.nameFr : 'Carte précédente');
    els.cmNext.setAttribute('aria-label', nextCard ? 'Carte suivante : ' + nextCard.nameFr : 'Carte suivante');
  }

  function openCardModal(cardId, list) {
    const card = byId.get(cardId);
    if (!card) return;
    const source = Array.isArray(list) && list.length ? list : ALL_IDS;
    const cleaned = source.filter((id) => byId.has(id));
    ui.modalList = cleaned.includes(cardId) ? cleaned : ALL_IDS.slice();
    ui.modalCardId = cardId;
    renderCardModal();
    if (els.cardModal.hidden) openModal(els.cardModal);
  }

  function stepCard(dir) {
    if (els.cardModal.hidden || ui.modalList.length < 2 || !ui.modalCardId) return;
    const idx = ui.modalList.indexOf(ui.modalCardId);
    if (idx < 0) return;
    const next = (idx + dir + ui.modalList.length) % ui.modalList.length;
    ui.modalCardId = ui.modalList[next];
    renderCardModal();
    playSound('flip');
  }

  /* ── Navigation ── */
  function navigateTo(view, opts = {}) {
    const push = opts.push !== false;
    const target = view === 'collection' ? 'collection' : 'home';
    ui.view = target;
    els.viewHome.hidden = target !== 'home';
    els.viewCollection.hidden = target !== 'collection';
    els.navLinks.forEach((b) => b.classList.toggle('is-active', b.dataset.nav === target));
    els.mnavBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.nav === target));
    if (push) {
      const hash = target === 'collection' ? '#collection' : '#accueil';
      if (location.hash !== hash) {
        try { history.pushState({ view: target }, '', hash); } catch (err) { location.hash = hash; }
      }
    }
    if (target === 'collection') renderBinder();
    window.scrollTo(0, 0);
  }

  function applyRouteFromLocation() {
    navigateTo(location.hash === '#collection' ? 'collection' : 'home', { push: false });
  }

  function debounce(fn, ms) {
    let t = 0;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  /* ── Fond animé & étoiles ── */
  function initStageStars() {
    if (!els.stageStars) return;
    let html = '';
    for (let i = 0; i < 20; i++) {
      const x = 5 + Math.random() * 90;
      const y = 5 + Math.random() * 90;
      const s = 1.6 + Math.random() * 2.6;
      const dur = 3 + Math.random() * 4;
      const delay = Math.random() * 5;
      const c = Math.random() < 0.55 ? '#ffe4a3' : (Math.random() < 0.5 ? '#9fc2ff' : '#ffd1f4');
      html += '<span class="stage-star" style="left:' + x.toFixed(1) + '%;top:' + y.toFixed(1) + '%;--s:' + s.toFixed(1) +
        'px;--dur:' + dur.toFixed(1) + 's;--delay:' + delay.toFixed(1) + 's;--c:' + c + '"></span>';
    }
    els.stageStars.innerHTML = html;
  }

  function initAmbient() {
    const canvas = els.ambient;
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0, h = 0, raf = 0, parts = [];
    const colors = ['255, 205, 110', '150, 180, 255', '235, 240, 255', '140, 205, 255'];

    const makeParticles = () => {
      const count = Math.max(36, Math.min(90, Math.round((w * h) / 26000)));
      parts = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: 0.5 + Math.random() * 1.7,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -(0.02 + Math.random() * 0.13),
        tw: Math.random() * Math.PI * 2,
        ts: 0.004 + Math.random() * 0.014,
        base: 0.18 + Math.random() * 0.42,
        c: colors[rnd(colors.length)]
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        const a = p.base * (0.4 + 0.6 * Math.abs(Math.sin(p.tw)));
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + p.c + ',' + a.toFixed(3) + ')';
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const step = () => {
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.tw += p.ts;
        if (p.y < -6) { p.y = h + 6; p.x = Math.random() * w; }
        if (p.x < -6) p.x = w + 6;
        if (p.x > w + 6) p.x = -6;
      }
      draw();
      raf = requestAnimationFrame(step);
    };
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      makeParticles();
      draw();
    };
    resize();
    window.addEventListener('resize', debounce(resize, 160));
    if (reduceMotion) return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      else if (!raf) raf = requestAnimationFrame(step);
    });
    raf = requestAnimationFrame(step);
  }

  /* ── Ouverture de booster ── */
  function ensureOpenableBox() {
    if (state.box.opened < SET.boxSize) return false;
    state.box = createBox(state.box.number + 1);
    saveState();
    renderAll();
    showToast('Boîte n°' + state.box.number + ' entamée — 36 boosters scellés.', 'holo');
    return true;
  }

  function rollPack(box) {
    const idx = box.opened;
    const holoPos = box.holoSlots.indexOf(idx);
    const isHolo = holoPos !== -1;
    const commons = takeRandom(POOLS.common, 6);
    const uncommons = takeRandom(POOLS.uncommon, 3);
    const energy = takeRandom(POOLS.energy, 1);
    let rare;
    if (isHolo) {
      rare = byId.get(box.holoDeck[holoPos]) || takeRandom(POOLS.rare, 1)[0];
    } else {
      rare = takeRandom(POOLS.rare, 1)[0];
    }
    return { cards: [...commons, ...uncommons, ...energy, rare], isHolo };
  }

  function setOpeningSteps(step) {
    els.openingSteps.forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.toggle('is-active', n === step);
      el.classList.toggle('is-done', n < step);
    });
  }

  function startOpening() {
    ensureOpenableBox();
    const pack = rollPack(state.box);
    const art = ARTWORKS[state.artwork] || ARTWORKS.charizard;
    const op = {
      pack,
      results: [],
      revealed: new Array(pack.cards.length).fill(false),
      current: 0,
      phase: 'tear',
      busy: false,
      finished: false
    };
    ui.opening = op;
    ui.drag = null;
    ui.suppressTearClick = false;

    els.opening.dataset.art = state.artwork;
    els.openingHeading.textContent = 'Booster n°' + pad2(state.box.opened + 1);
    els.tearArtName.textContent = art.name;
    els.tearTopImg.src = art.img;
    els.tearBottomImg.src = art.img;
    els.tearPack.classList.remove('is-torn', 'is-dragging');
    els.tearPack.style.transform = '';
    els.tearPack.style.removeProperty('--pull');
    els.tearHint.classList.remove('is-hidden');
    els.tearParticles.innerHTML = '';

    els.tearStage.hidden = false;
    els.revealStage.hidden = true;
    els.opening.classList.remove('is-reveal');
    els.revealDeck.innerHTML = '';
    els.revealTray.innerHTML = '';
    els.rareCallout.className = 'rare-callout';
    els.rareCallout.innerHTML = '';
    els.rareCallout.removeAttribute('data-rarity');
    els.rareFlash.classList.remove('is-flashing');
    els.rareBurst.classList.remove('is-bursting');
    els.revealDeckWrap.classList.remove('is-holo-reveal');
    setOpeningSteps(1);

    els.revealSummary.textContent = '0 / ' + pack.cards.length + ' cartes révélées';
    els.revealAllBtn.hidden = false;
    els.revealAllBtn.disabled = false;
    els.revealNextBtn.hidden = false;
    els.revealNextBtn.disabled = false;
    els.revealNextLabel.textContent = 'Révéler la carte';
    els.revealCollectionBtn.hidden = true;
    els.openNextBtn.hidden = true;

    if (els.opening.hidden) {
      overlayReturnFocus = document.activeElement;
      els.opening.hidden = false;
    }
    syncLock();
    try { els.tearPack.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }

  function closeOpening() {
    if (!ui.opening && els.opening.hidden) return;
    ui.opening = null;
    ui.drag = null;
    els.opening.hidden = true;
    els.tearStage.hidden = false;
    els.revealStage.hidden = true;
    els.tearPack.classList.remove('is-torn', 'is-dragging');
    els.tearPack.style.transform = '';
    els.revealDeck.innerHTML = '';
    els.revealTray.innerHTML = '';
    els.tearParticles.innerHTML = '';
    syncLock();
    renderAll();
    const back = overlayReturnFocus;
    overlayReturnFocus = null;
    if (back && document.contains(back) && typeof back.focus === 'function') {
      try { back.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  function spawnTearParticles() {
    const art = ARTWORKS[state.artwork] || ARTWORKS.charizard;
    const wrap = els.tearParticles;
    wrap.innerHTML = '';
    for (let i = 0; i < 30; i++) {
      const p = document.createElement('span');
      p.className = 'tear-particle';
      const ang = Math.random() * Math.PI * 2;
      const dist = 55 + Math.random() * 175;
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist - 38;
      p.style.setProperty('--tx', dx.toFixed(0) + 'px');
      p.style.setProperty('--ty', dy.toFixed(0) + 'px');
      p.style.setProperty('--w', (3 + Math.random() * 5).toFixed(1) + 'px');
      p.style.setProperty('--h', (6 + Math.random() * 10).toFixed(1) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360).toFixed(0) + 'deg');
      p.style.setProperty('--sz', (0.6 + Math.random() * 0.7).toFixed(2));
      p.style.setProperty('--dur', (0.75 + Math.random() * 0.5).toFixed(2) + 's');
      p.style.setProperty('--delay', (Math.random() * 0.12).toFixed(2) + 's');
      p.style.setProperty('--c', art.colors[rnd(art.colors.length)]);
      wrap.appendChild(p);
    }
    setTimeout(() => { if (wrap === els.tearParticles) wrap.innerHTML = ''; }, 1700);
  }

  function commitPack(op) {
    const box = state.box;
    op.results = op.pack.cards.map((c) => {
      const prev = state.collection[c.id] || 0;
      state.collection[c.id] = prev + 1;
      return { isNew: prev === 0, count: prev + 1 };
    });
    for (const c of op.pack.cards) state.recent.unshift(c.id);
    state.recent = state.recent.slice(0, 16);
    const rare = op.pack.cards[op.pack.cards.length - 1];
    box.results.push(op.pack.isHolo ? rare.id : null);
    box.opened += 1;
    state.totalPacks += 1;
    if (box.opened >= SET.boxSize) state.boxesCompleted += 1;
    saveState();
    renderAll();
    if (box.opened >= SET.boxSize) {
      showToast('Boîte n°' + box.number + ' terminée · ' + boxHolosFound() + '/12 holos trouvées.', 'holo');
    }
  }

  function tearOpenPack() {
    const op = ui.opening;
    if (!op || op.phase !== 'tear') return;
    op.phase = 'tearing';
    ui.drag = null;
    els.tearPack.classList.remove('is-dragging');
    els.tearPack.style.transform = '';
    els.tearPack.style.removeProperty('--pull');
    els.tearPack.classList.add('is-torn');
    els.tearHint.classList.add('is-hidden');
    spawnTearParticles();
    playSound('tear');
    commitPack(op);
    const delay = reduceMotion ? 260 : 880;
    setTimeout(() => {
      if (ui.opening !== op) return;
      showRevealStage(op);
    }, delay);
  }

  function showRevealStage(op) {
    if (ui.opening !== op) return;
    op.phase = 'reveal';
    op.current = 0;
    op.revealed = new Array(op.pack.cards.length).fill(false);
    op.finished = false;
    op.busy = false;
    els.tearStage.hidden = true;
    els.revealStage.hidden = false;
    els.opening.classList.add('is-reveal');
    setOpeningSteps(2);
    buildRevealDeck(op);
    layoutReveal(op);
    updateRevealUI(op);
    try { els.revealNextBtn.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }

  function buildRevealDeck(op) {
    const cards = op.pack.cards;
    els.revealDeck.innerHTML = cards.map((c, i) => {
      const r = op.results[i];
      const badge = r
        ? (r.isNew ? '<span class="rcard-badge is-new">Nouvelle</span>' : '<span class="rcard-badge">Doublon ×' + r.count + '</span>')
        : '';
      const tag = RARITY_LABEL[c.rarity] || '';
      return '<article class="rcard rarity-' + c.rarity + '" data-index="' + i + '" aria-label="' + escapeHtml(c.nameFr) + '">' +
        '<div class="rcard-inner">' +
        '<div class="rcard-face rcard-back" aria-hidden="true">' +
        '<span class="rcard-back-emblem"></span>' +
        '<span class="rcard-back-title">Pokémon <em>TCG</em> Pocket</span>' +
        '<span class="rcard-back-sub">Set de Base · 1ʳᵉ Édition</span>' +
        '</div>' +
        '<div class="rcard-face rcard-front">' +
        '<img src="' + c.full + '" alt="' + escapeHtml(c.nameFr) + '" draggable="false" decoding="async">' +
        '<span class="holo-foil" aria-hidden="true"></span>' +
        '<span class="holo-glare" aria-hidden="true"></span>' +
        '<span class="rcard-tag">' + escapeHtml(tag) + '</span>' + badge +
        '</div>' +
        '</div>' +
        '</article>';
    }).join('');
    els.revealTray.innerHTML = cards.map((c) =>
      '<span class="tray-card rarity-' + c.rarity + '"><img src="' + c.thumb + '" alt="" draggable="false"></span>'
    ).join('');
  }

  function layoutReveal(op) {
    const nodes = [...els.revealDeck.children];
    nodes.forEach((node, i) => {
      const isCurrent = i === op.current;
      node.classList.toggle('is-current', isCurrent);
      node.classList.toggle('is-flipped', !!op.revealed[i]);
      node.classList.toggle('is-past', i < op.current);
      if (i < op.current) {
        node.style.zIndex = '1';
        return;
      }
      if (isCurrent) {
        node.style.zIndex = '30';
        node.style.setProperty('--dx', '0px');
        node.style.setProperty('--dy', '0px');
        node.style.setProperty('--rot', '0deg');
        node.style.setProperty('--sc', '1');
      } else {
        const depth = i - op.current;
        const capped = Math.min(depth, 6);
        node.style.zIndex = String(30 - capped);
        node.style.setProperty('--dx', (capped * 3) + 'px');
        node.style.setProperty('--dy', (capped * -3) + 'px');
        node.style.setProperty('--rot', ((depth % 2 ? 1 : -1) * Math.min(depth, 4) * 1.15).toFixed(2) + 'deg');
        node.style.setProperty('--sc', (1 - capped * 0.022).toFixed(3));
      }
    });
  }

  function showRareMoment(op, card, result) {
    const isHolo = card.rarity === 'holo';
    els.rareCallout.dataset.rarity = card.rarity;
    els.rareCallout.innerHTML =
      '<span class="rare-callout-rarity">' + (isHolo ? 'Rare Holo' : 'Rare') + '</span>' +
      '<strong>' + escapeHtml(card.nameFr) + '</strong>' +
      '<em class="' + (result && result.isNew ? 'is-new' : '') + '">' +
      (result && result.isNew ? 'Nouvelle carte !' : 'Doublon ×' + (result ? result.count : 1)) +
      '</em>';
    els.rareCallout.classList.remove('show');
    void els.rareCallout.offsetWidth;
    els.rareCallout.classList.add('show');
    if (isHolo) {
      els.revealDeckWrap.classList.add('is-holo-reveal');
      els.rareFlash.classList.remove('is-flashing');
      void els.rareFlash.offsetWidth;
      els.rareFlash.classList.add('is-flashing');
      els.rareBurst.classList.remove('is-bursting');
      void els.rareBurst.offsetWidth;
      els.rareBurst.classList.add('is-bursting');
    }
  }

  function flipCurrentCard(op) {
    const i = op.current;
    if (op.revealed[i]) return;
    op.revealed[i] = true;
    const node = els.revealDeck.children[i];
    if (node) node.classList.add('is-flipped');
    const tray = els.revealTray.children[i];
    if (tray) tray.classList.add('is-shown');
    const card = op.pack.cards[i];
    const last = i === op.pack.cards.length - 1;
    playCardSound(card, last);
    if (last) {
      op.finished = true;
      showRareMoment(op, card, op.results[i]);
    }
    layoutReveal(op);
    updateRevealUI(op);
  }

  function updateRevealUI(op) {
    const total = op.pack.cards.length;
    const revealedCount = op.revealed.filter(Boolean).length;
    els.revealSummary.textContent = revealedCount + ' / ' + total + ' cartes révélées';

    if (op.finished) {
      els.revealNextBtn.hidden = true;
      els.revealAllBtn.hidden = true;
      els.revealCollectionBtn.hidden = false;
      els.openNextBtn.hidden = false;
      els.openNextBtn.disabled = false;
      els.openNextLabel.textContent = state.box.opened >= SET.boxSize ? 'Ouvrir une nouvelle boîte' : 'Booster suivant';
      const active = document.activeElement;
      if (!active || active === document.body || els.revealStage.contains(active)) {
        try { els.openNextBtn.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
      }
      return;
    }

    els.revealCollectionBtn.hidden = true;
    els.openNextBtn.hidden = true;
    els.revealAllBtn.hidden = false;
    els.revealNextBtn.hidden = false;
    const curRevealed = !!op.revealed[op.current];
    els.revealNextLabel.textContent = curRevealed ? 'Carte suivante' : 'Révéler la carte';
    els.revealNextBtn.disabled = !!op.busy;
    els.revealAllBtn.disabled = !!op.busy;
  }

  function advanceReveal(op) {
    if (op.busy || op.finished) return;
    if (!op.revealed[op.current]) {
      flipCurrentCard(op);
      return;
    }
    if (op.current < op.pack.cards.length - 1) {
      op.current += 1;
      playSound('whoosh');
      layoutReveal(op);
      updateRevealUI(op);
    }
  }

  function handleNextReveal() {
    const op = ui.opening;
    if (!op || op.phase !== 'reveal' || op.busy || op.finished) return;
    advanceReveal(op);
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function revealAllCards() {
    const op = ui.opening;
    if (!op || op.phase !== 'reveal' || op.busy || op.finished) return;
    op.busy = true;
    updateRevealUI(op);
    const stepDelay = reduceMotion ? 70 : 220;
    const flipDelay = reduceMotion ? 100 : 310;
    while (ui.opening === op) {
      if (!op.revealed[op.current]) {
        flipCurrentCard(op);
        await wait(flipDelay);
        if (ui.opening !== op) return;
      }
      if (op.finished) break;
      if (op.current < op.pack.cards.length - 1) {
        op.current += 1;
        playSound('whoosh');
        layoutReveal(op);
        updateRevealUI(op);
        await wait(stepDelay);
        if (ui.opening !== op) return;
      } else {
        break;
      }
    }
    if (ui.opening !== op) return;
    op.busy = false;
    updateRevealUI(op);
  }

  function openNextPack() {
    if (!ui.opening) return;
    playSound('open');
    startOpening();
  }

  /* ── Actions globales ── */
  function setArtwork(artId) {
    if (!ARTWORKS[artId] || state.artwork === artId) return;
    state.artwork = artId;
    saveState();
    renderHero();
    playSound('select');
    els.heroPack.classList.remove('swap');
    void els.heroPack.offsetWidth;
    els.heroPack.classList.add('swap');
    clearTimeout(ui.swapTimer);
    ui.swapTimer = setTimeout(() => els.heroPack.classList.remove('swap'), 680);
  }

  function setMuted(muted) {
    state.muted = !!muted;
    saveState();
    syncMuteUI();
    if (!state.muted) {
      Sound.ensure();
      playSound('select');
    }
  }

  function resetBinderFilters() {
    ui.filter = 'all';
    ui.query = '';
    els.binderSearch.value = '';
    renderBinder();
  }

  function resetGame() {
    const keepMuted = state.muted;
    const keepArt = state.artwork;
    state = defaultState();
    state.muted = keepMuted;
    state.artwork = keepArt;
    ui.filter = 'all';
    ui.query = '';
    els.binderSearch.value = '';
    ui.modalCardId = null;
    saveState();
    closeModal(els.confirmModal);
    renderAll();
    playSound('success');
    showToast('Collection réinitialisée. Bonne chasse !', 'success');
  }

  /* ── Focus & clavier ── */
  function getTopDialog() {
    if (!els.confirmModal.hidden) return els.confirmModal;
    if (!els.infoModal.hidden) return els.infoModal;
    if (!els.cardModal.hidden) return els.cardModal;
    if (!els.opening.hidden) return els.opening;
    return null;
  }

  function trapFocus(e) {
    const container = getTopDialog();
    if (!container) return;
    const focusables = [...container.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])')]
      .filter((node) => !node.disabled && !node.hidden && node.offsetParent !== null && !node.closest('[hidden]'));
    if (!focusables.length) { e.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !container.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (active === last || !container.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  function bindEvents() {
    /* Navigation */
    document.querySelectorAll('[data-nav]').forEach((node) => {
      node.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(node.dataset.nav === 'collection' ? 'collection' : 'home');
      });
    });
    window.addEventListener('popstate', applyRouteFromLocation);
    window.addEventListener('hashchange', applyRouteFromLocation);

    /* Ouverture */
    [els.openPackBtn, els.heroPack, els.topOpenBtn, els.newBoxBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('open');
        startOpening();
      });
    });
    els.openingClose.addEventListener('click', closeOpening);

    /* Déchirer le booster : glisser vers le haut, taper ou clavier */
    els.tearPack.addEventListener('dragstart', (e) => e.preventDefault());
    els.tearPack.addEventListener('pointerdown', (e) => {
      const op = ui.opening;
      if (!op || op.phase !== 'tear') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      ui.drag = { id: e.pointerId, startY: e.clientY, dy: 0, moved: false };
      try { els.tearPack.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      els.tearPack.classList.add('is-dragging');
    });
    els.tearPack.addEventListener('pointermove', (e) => {
      const d = ui.drag;
      if (!d || e.pointerId !== d.id) return;
      const raw = e.clientY - d.startY;
      if (Math.abs(raw) > 7) d.moved = true;
      d.dy = Math.max(-250, Math.min(0, raw));
      const p = Math.min(1, Math.abs(d.dy) / 130);
      els.tearPack.style.transform = 'translate3d(0,' + d.dy.toFixed(1) + 'px,0) rotate(' +
        (-4 * p).toFixed(2) + 'deg) scale(' + (1 - p * 0.025).toFixed(3) + ')';
      els.tearPack.style.setProperty('--pull', p.toFixed(2));
      if (p > 0.05) els.tearHint.classList.add('is-hidden');
    });
    const endDrag = (e, cancelled) => {
      const d = ui.drag;
      if (!d || e.pointerId !== d.id) return;
      ui.drag = null;
      try { els.tearPack.releasePointerCapture(d.id); } catch (err) { /* ignore */ }
      els.tearPack.classList.remove('is-dragging');
      els.tearPack.style.transform = '';
      els.tearPack.style.removeProperty('--pull');
      if (cancelled) {
        ui.suppressTearClick = d.moved;
        if (ui.opening && ui.opening.phase === 'tear') els.tearHint.classList.remove('is-hidden');
        return;
      }
      ui.suppressTearClick = d.moved;
      if (!d.moved || -d.dy >= 105) tearOpenPack();
      else if (ui.opening && ui.opening.phase === 'tear') els.tearHint.classList.remove('is-hidden');
    };
    els.tearPack.addEventListener('pointerup', (e) => endDrag(e, false));
    els.tearPack.addEventListener('pointercancel', (e) => endDrag(e, true));
    els.tearPack.addEventListener('click', (e) => {
      if (ui.suppressTearClick) {
        ui.suppressTearClick = false;
        e.preventDefault();
        return;
      }
      const op = ui.opening;
      if (!op || op.phase !== 'tear') return;
      if (e.detail === 0) tearOpenPack();
    });

    /* Révélation */
    els.revealNextBtn.addEventListener('click', handleNextReveal);
    els.revealAllBtn.addEventListener('click', revealAllCards);
    els.openNextBtn.addEventListener('click', openNextPack);
    els.revealCollectionBtn.addEventListener('click', () => {
      closeOpening();
      navigateTo('collection');
    });
    els.revealDeck.addEventListener('click', (e) => {
      const node = e.target.closest('.rcard');
      if (!node) return;
      const op = ui.opening;
      if (!op || op.phase !== 'reveal' || op.busy || op.finished) return;
      if (Number(node.dataset.index) !== op.current) return;
      if (!op.revealed[op.current]) flipCurrentCard(op);
      else advanceReveal(op);
    });

    /* Artworks */
    els.packOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('.pack-option');
      if (btn) setArtwork(btn.dataset.art);
    });
    els.packOptions.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const keys = Object.keys(ARTWORKS);
      const idx = keys.indexOf(state.artwork);
      const dir = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      const next = keys[(idx + dir + keys.length) % keys.length];
      setArtwork(next);
      const target = els.packOptions.querySelector('[data-art="' + next + '"]');
      if (target) target.focus();
    });

    /* Vitrine récente */
    els.recentStrip.addEventListener('click', (e) => {
      const item = e.target.closest('[data-card-id]');
      if (!item) return;
      openCardModal(Number(item.dataset.cardId), ALL_IDS.slice());
    });

    /* Classeur */
    els.filterChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      ui.filter = chip.dataset.filter || 'all';
      renderBinder();
    });
    els.binderSearch.addEventListener('input', () => {
      ui.query = els.binderSearch.value;
      renderBinder();
    });
    els.binderEmptyReset.addEventListener('click', resetBinderFilters);
    els.binderGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.binder-card');
      if (!card) return;
      openCardModal(Number(card.dataset.cardId), ui.binderList.slice());
    });

    /* Modales */
    els.infoBtn.addEventListener('click', () => openModal(els.infoModal));
    els.cardModal.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close]');
      if (closeBtn) closeCardModal();
    });
    document.querySelectorAll('[data-close]').forEach((node) => {
      if (node.closest('#card-modal')) return;
      node.addEventListener('click', () => {
        const which = node.dataset.close;
        if (which === 'info') closeModal(els.infoModal);
        else if (which === 'confirm') closeModal(els.confirmModal);
      });
    });
    els.cmPrev.addEventListener('click', () => stepCard(-1));
    els.cmNext.addEventListener('click', () => stepCard(1));
    document.querySelectorAll('[data-card-step]').forEach((btn) => {
      btn.addEventListener('click', () => stepCard(Number(btn.dataset.cardStep)));
    });

    els.resetBtn.addEventListener('click', () => openModal(els.confirmModal));
    els.confirmReset.addEventListener('click', resetGame);
    els.soundToggle.addEventListener('click', () => setMuted(!state.muted));

    /* Clavier global */
    document.addEventListener('keydown', (e) => {
      const cardOpen = !els.cardModal.hidden;
      const infoOpen = !els.infoModal.hidden;
      const confirmOpen = !els.confirmModal.hidden;
      const openingOpen = !els.opening.hidden;
      if (e.key === 'Escape') {
        if (confirmOpen) { e.preventDefault(); closeModal(els.confirmModal); }
        else if (infoOpen) { e.preventDefault(); closeModal(els.infoModal); }
        else if (cardOpen) { e.preventDefault(); closeCardModal(); }
        else if (openingOpen) { e.preventDefault(); closeOpening(); }
        else if (document.activeElement === els.binderSearch && els.binderSearch.value) {
          e.preventDefault();
          els.binderSearch.value = '';
          ui.query = '';
          renderBinder();
        }
        return;
      }
      if (e.key === 'Tab') { trapFocus(e); return; }
      if (cardOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        stepCard(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (openingOpen && !cardOpen && !infoOpen && !confirmOpen) {
        const op = ui.opening;
        if (op && op.phase === 'reveal' && e.key === 'ArrowRight') {
          e.preventDefault();
          handleNextReveal();
        }
      }
    });

    /* Petit clic sonore sur les boutons d'interface */
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.closest('.opening') || btn.closest('.card-modal')) return;
      playSound('click');
    });

    /* Déverrouillage audio au premier geste */
    document.addEventListener('pointerdown', () => { Sound.ensure(); }, { passive: true });
  }

  function init() {
    syncMuteUI();
    initStageStars();
    initAmbient();
    bindEvents();
    renderAll();
    applyRouteFromLocation();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
