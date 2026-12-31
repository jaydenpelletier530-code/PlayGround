import { FEATURED_ORDER, GRADING } from './data.js';
import { icon } from './icons.js';
import { getCard, searchCards } from './api.js';
import {
  collectionStats, esc, featuredById, featuredCards, fmtEUR, fmtSignedEUR,
  itemKey, itemValue, modeBadge, store,
} from './store.js';
import {
  sampleResult, scanCard, setOcrLogger, warmUpOcr,
} from './scanner.js';
import {
  collectionCountLabel, collectionResultsHTML, collectionViewHTML, marketResultsHTML,
  marketViewHTML, mobileNavHTML, mobileTopbarHTML, scannerViewHTML, sidebarHTML,
  visibleCollection,
} from './templates.js';
import {
  detailOverlayHTML, effectiveCard, manualResultsHTML, resultOverlayHTML,
} from './sheets.js';

/* ------------------------------------------------------------------ */
/*  État                                                                */
/* ------------------------------------------------------------------ */

const VIEWS = new Set(['scanner', 'collection', 'marche']);
const initialView = VIEWS.has(location.hash.replace('#', '')) ? location.hash.replace('#', '') : 'scanner';

function initialScanner() {
  return { status: 'idle', step: null, preview: null, error: '', hint: '' };
}

function featuredMarketCards() {
  return FEATURED_ORDER.map(id => featuredById[id]).filter(Boolean);
}

const state = {
  view: initialView,
  mode: 'raw',
  scanner: initialScanner(),
  filters: { filter: 'all', query: '', sort: 'recent' },
  market: {
    input: '',
    query: '',
    mode: 'featured',
    loading: false,
    results: featuredMarketCards(),
    error: '',
  },
  overlay: null,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let scanSeq = 0;
let pendingPreviewUrl = null;
let manualSeq = 0;
let manualTimer = null;
let marketSeq = 0;
let marketTimer = null;
let lastOverlayFocus = null;
const toastActions = new Map();
let toastSeq = 0;

/* ------------------------------------------------------------------ */
/*  Rendu                                                               */
/* ------------------------------------------------------------------ */

function currentStats() {
  return collectionStats();
}

function renderChrome() {
  const stats = currentStats();
  $('#sidebar').innerHTML = sidebarHTML(state, stats);
  $('#mobileTopbar').innerHTML = mobileTopbarHTML(stats);
  $('#mobileNav').innerHTML = mobileNavHTML(state.view);
}

function renderMain() {
  const root = $('#viewRoot');
  if (state.view === 'scanner') root.innerHTML = scannerViewHTML(state);
  else if (state.view === 'collection') root.innerHTML = collectionViewHTML(state);
  else root.innerHTML = marketViewHTML(state);
  const titles = {
    scanner: 'Pokéfolio — Scannez. Collectionnez. Suivez la cote.',
    collection: 'Ma collection — Pokéfolio',
    marche: 'Marché & cotes — Pokéfolio',
  };
  document.title = titles[state.view] || titles.scanner;
}

function renderOverlay() {
  const root = $('#overlayRoot');
  if (!state.overlay) {
    root.innerHTML = '';
    document.body.classList.remove('overlay-open');
    return;
  }
  root.innerHTML = state.overlay.type === 'detail'
    ? detailOverlayHTML(state.overlay.key)
    : resultOverlayHTML(state.overlay);
  if (!root.innerHTML) {
    state.overlay = null;
    document.body.classList.remove('overlay-open');
    return;
  }
  document.body.classList.add('overlay-open');
}

function renderAll() {
  renderChrome();
  renderMain();
  renderOverlay();
}

/* ------------------------------------------------------------------ */
/*  Toasts                                                              */
/* ------------------------------------------------------------------ */

function toast(message, { tone = 'success', actionLabel = '', onAction = null, timeout = 4600 } = {}) {
  const root = $('#toastRoot');
  if (!root) return;
  const id = ++toastSeq;
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  const ico = tone === 'error' ? 'circleAlert' : tone === 'info' ? 'info' : 'check';
  el.innerHTML = `
    <span class="toast-ico">${icon(ico, 14, '', 2.6)}</span>
    <span class="toast-msg">${esc(message)}</span>
    ${actionLabel ? `<button type="button" class="toast-action" data-toast-action="${id}">${esc(actionLabel)}</button>` : ''}
    <button type="button" class="toast-close" data-toast-close="${id}" aria-label="Fermer la notification">${icon('x', 15)}</button>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstElementChild.remove();
  const dismiss = () => {
    toastActions.delete(id);
    if (!el.isConnected || el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 240);
  };
  if (onAction) toastActions.set(id, () => { dismiss(); onAction(); });
  el.querySelector('[data-toast-close]')?.addEventListener('click', dismiss);
  setTimeout(dismiss, timeout);
}

/* ------------------------------------------------------------------ */
/*  Navigation                                                          */
/* ------------------------------------------------------------------ */

function revokeUrl(url) {
  if (url && String(url).startsWith('blob:')) {
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  }
}

function closeOverlay({ restoreFocus = true } = {}) {
  if (!state.overlay) return;
  if (state.overlay.type === 'result') revokeUrl(state.overlay.previewUrl);
  state.overlay = null;
  renderOverlay();
  if (restoreFocus && lastOverlayFocus && document.contains(lastOverlayFocus)) {
    try { lastOverlayFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
  }
  lastOverlayFocus = null;
}

function activateView(view) {
  if (!VIEWS.has(view)) return;
  if (state.scanner.status === 'camera' || state.scanner.status === 'starting') stopCamera();
  if (state.scanner.status === 'analyzing') {
    scanSeq++;
    revokeUrl(pendingPreviewUrl);
    pendingPreviewUrl = null;
    state.scanner = initialScanner();
  }
  if (state.overlay) closeOverlay({ restoreFocus: false });
  state.view = view;
  if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
  renderChrome();
  renderMain();
  window.scrollTo({ top: 0, behavior: 'auto' });
  const main = $('#mainView');
  if (main) { main.focus({ preventScroll: true }); }
}

/* ------------------------------------------------------------------ */
/*  Résultat de scan : ouverture & interactions                         */
/* ------------------------------------------------------------------ */

function defaultSheetState() {
  return {
    type: 'result', card: null, candidates: [], confidence: null, matchedBy: '',
    source: 'file', previewUrl: null, scanHint: '', scanTokens: [], scanFailure: false, failureText: '',
    mode: state.mode === 'graded' ? 'graded' : 'raw',
    company: 'PSA', grade: '10', cert: '', purchase: '',
    manual: false, manualQuery: '', manualResults: [], manualSearched: false,
    manualLoading: false, manualError: '', manualPick: false, manualSeq: 0,
  };
}

function openResult(data, { previewUrl = null, source = 'file', mode = state.mode, scanHint = '', scanTokens = [], scanFailure = false, failureText = '' } = {}) {
  if (state.overlay) closeOverlay({ restoreFocus: false });
  if (!state.overlay) lastOverlayFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const candidates = (data.candidates || [])
    .map(entry => entry.card || entry)
    .filter(Boolean);
  const ctx = defaultSheetState();
  Object.assign(ctx, {
    card: data.card || null,
    candidates,
    confidence: data.confidence ?? null,
    matchedBy: data.matchedBy || '',
    source,
    previewUrl,
    mode: mode === 'graded' ? 'graded' : 'raw',
    scanHint,
    scanTokens,
    scanFailure: scanFailure || !data.card,
    failureText,
    manual: scanFailure || !data.card,
    manualQuery: scanFailure ? (scanHint || '') : '',
  });
  if (mode === 'graded' && data.gradeInfo) {
    if (GRADING[data.gradeInfo.company]) ctx.company = data.gradeInfo.company;
    const conf = GRADING[ctx.company];
    if (conf.grades.some(g => g.value === String(data.gradeInfo.grade))) ctx.grade = String(data.gradeInfo.grade);
  }
  state.overlay = ctx;
  renderOverlay();
  requestAnimationFrame(() => {
    const focusTarget = ctx.manual ? $('#manualSearch') : $('.sheet-close');
    focusTarget?.focus({ preventScroll: true });
  });
  if (ctx.manual && ctx.manualQuery.trim().length >= 3) scheduleManualSearch(ctx.manualQuery, 120);
}

function openDetail(key, trigger = null) {
  if (!store.find(key)) return;
  if (state.overlay) closeOverlay({ restoreFocus: false });
  lastOverlayFocus = trigger || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  state.overlay = { type: 'detail', key };
  renderOverlay();
  requestAnimationFrame(() => $('.detail-close')?.focus({ preventScroll: true }));
}

function openMarketCard(card) {
  if (!card) return;
  openResult(
    { card, candidates: [], confidence: null, matchedBy: 'market' },
    { previewUrl: card.imageUrl, source: 'market', mode: 'raw' },
  );
}

/* ---------- Recherche manuelle ---------- */

function updateManualResults() {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  const box = $('#manualResults');
  if (box) box.innerHTML = manualResultsHTML(ctx);
}

function scheduleManualSearch(query, delay = 380) {
  clearTimeout(manualTimer);
  const run = () => runManualSearch(query);
  if (delay <= 0) run();
  else manualTimer = setTimeout(run, delay);
}

async function runManualSearch(rawQuery) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  const q = String(rawQuery || '').trim();
  const seq = ++manualSeq;
  ctx.manualQuery = rawQuery;
  if (q.length < 2) {
    ctx.manualLoading = false;
    ctx.manualSearched = false;
    ctx.manualError = '';
    ctx.manualResults = [];
    updateManualResults();
    return;
  }
  ctx.manualLoading = true;
  ctx.manualError = '';
  ctx.manualSearched = false;
  updateManualResults();
  try {
    const results = await searchCards(q, { limit: 9 });
    if (state.overlay !== ctx || seq !== manualSeq) return;
    ctx.manualResults = results;
    ctx.manualSearched = true;
    ctx.manualLoading = false;
  } catch (error) {
    if (state.overlay !== ctx || seq !== manualSeq) return;
    ctx.manualLoading = false;
    ctx.manualSearched = false;
    ctx.manualResults = [];
    ctx.manualError = navigator.onLine === false
      ? 'Vous semblez hors ligne. Reconnectez-vous pour rechercher une carte.'
      : 'Le catalogue ne répond pas pour le moment. Réessayez dans un instant.';
  }
  updateManualResults();
}

async function pickManualCard(id) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  ctx.manualLoading = true;
  updateManualResults();
  try {
    const card = await getCard(id, { fresh: true });
    if (state.overlay !== ctx) return;
    ctx.card = card;
    ctx.candidates = [];
    ctx.confidence = null;
    ctx.manual = false;
    ctx.manualLoading = false;
    ctx.manualPick = true;
    ctx.manualError = '';
    ctx.scanFailure = false;
    // Le visuel garde la photo scannée ; à défaut, on affiche la carte du catalogue.
    if (!ctx.previewUrl) ctx.previewUrl = card.imageUrl;
    renderOverlay();
    requestAnimationFrame(() => $('#sheetAdd')?.focus({ preventScroll: true }));
  } catch {
    if (state.overlay !== ctx) return;
    ctx.manualLoading = false;
    ctx.manualError = 'Impossible de charger cette carte. Vérifiez votre connexion.';
    updateManualResults();
  }
}

function openManualPanel() {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  ctx.manual = true;
  ctx.manualPick = false;
  ctx.manualSearched = false;
  ctx.manualError = '';
  ctx.manualResults = [];
  ctx.manualLoading = false;
  if (!ctx.manualQuery) {
    ctx.manualQuery = ctx.scanHint || '';
  }
  renderOverlay();
  requestAnimationFrame(() => {
    const input = $('#manualSearch');
    input?.focus({ preventScroll: true });
    input?.select?.();
  });
  if (ctx.manualQuery.trim().length >= 3) scheduleManualSearch(ctx.manualQuery, 150);
}

/* ---------- Fiche résultat ---------- */

function setSheetMode(mode) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  ctx.mode = mode === 'graded' ? 'graded' : 'raw';
  renderOverlay();
  requestAnimationFrame(() => {
    const btn = $(`.mini-mode-btn[data-mode="${ctx.mode}"]`);
    btn?.focus({ preventScroll: true });
  });
}

function setSheetCompany(company) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result' || !GRADING[company]) return;
  ctx.company = company;
  if (!GRADING[company].grades.some(g => g.value === String(ctx.grade))) {
    ctx.grade = GRADING[company].grades[0].value;
  }
  renderOverlay();
}

function setSheetGrade(grade) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  const conf = GRADING[ctx.company] || GRADING.PSA;
  if (!conf.grades.some(g => g.value === String(grade))) return;
  ctx.grade = String(grade);
  renderOverlay();
  requestAnimationFrame(() => {
    const btn = $(`.grade-chip[data-grade="${grade}"]`);
    btn?.focus({ preventScroll: true });
  });
}

async function pickCandidate(id) {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  try {
    const card = await getCard(id, { fresh: true });
    if (state.overlay !== ctx) return;
    ctx.card = card;
    ctx.confidence = null;
    ctx.manualPick = true;
    ctx.manualSearched = false;
    ctx.manual = false;
    renderOverlay();
    requestAnimationFrame(() => $('#sheetAdd')?.focus({ preventScroll: true }));
  } catch {
    toast('Impossible de charger cette carte. Vérifiez votre connexion.', { tone: 'error' });
  }
}

function addFromSheet() {
  const ctx = state.overlay;
  if (!ctx || ctx.type !== 'result') return;
  const eff = effectiveCard(ctx);
  if (!eff.card) return;
  const options = {
    mode: ctx.mode,
    purchasePrice: ctx.purchase,
  };
  if (ctx.mode === 'graded') {
    options.company = eff.company;
    options.grade = eff.grade;
    options.cert = ctx.cert;
  }
  const { item, merged } = store.add(eff.card, options);
  const value = itemValue(item);
  const label = ctx.mode === 'graded' ? `${eff.company.label || eff.conf.label} ${eff.grade}` : 'brute';
  closeOverlay({ restoreFocus: false });
  renderChrome();
  renderMain();
  toast(
    merged
      ? `${item.card.name} (${label}) · exemplaire ajouté${item.quantity > 1 ? ` ×${item.quantity}` : ''}`
      : `${item.card.name} ajoutée à votre collection · ${fmtEUR(value, value >= 1000)}`,
    { actionLabel: 'Voir', onAction: () => activateView('collection') },
  );
}

/* ---------- Fiche carte (collection) ---------- */

function detailKey() {
  const ctx = state.overlay;
  return ctx && ctx.type === 'detail' ? ctx.key : null;
}

function refreshAfterCollectionChange() {
  renderChrome();
  if (state.view === 'collection') renderMain();
  else if (state.view === 'scanner') renderMain();
}

function detailIncrement() {
  const key = detailKey();
  if (!key) return;
  store.increment(key);
  renderOverlay();
  refreshAfterCollectionChange();
}

function detailDecrement() {
  const key = detailKey();
  if (!key) return;
  const item = store.find(key);
  if (!item) return;
  const stillThere = store.decrement(key);
  if (!stillThere) {
    state.overlay = null;
    renderOverlay();
    refreshAfterCollectionChange();
    toast(`${item.card.name} retirée de la collection.`, {
      tone: 'info', actionLabel: 'Annuler',
      onAction: () => { store.items.unshift(item); store.save(); renderChrome(); renderMain(); },
    });
    return;
  }
  renderOverlay();
  refreshAfterCollectionChange();
}

function detailRemove() {
  const key = detailKey();
  if (!key) return;
  const item = store.find(key);
  if (!item) return;
  store.remove(key);
  state.overlay = null;
  renderOverlay();
  refreshAfterCollectionChange();
  toast(`${item.card.name} retirée de la collection.`, {
    tone: 'info', actionLabel: 'Annuler',
    onAction: () => { store.items.unshift(item); store.save(); renderChrome(); renderMain(); },
  });
}

function detailSetPurchase(value) {
  const key = detailKey();
  if (!key) return;
  store.setPurchase(key, value);
}

/* ------------------------------------------------------------------ */
/*  Scan : photo importée, glisser-déposer, presse-papiers              */
/* ------------------------------------------------------------------ */

const STEP_INDEX = { detect: 0, read: 1, match: 2, compare: 2, price: 3, done: 4 };
const STEP_LABELS = {
  raw: ['Détection de la carte', 'Lecture du nom et du numéro', 'Comparaison avec le catalogue', 'Récupération de la cote'],
  graded: ['Détection du boîtier', 'Lecture de la labellisation', 'Recherche de la carte', 'Récupération de la cote'],
};

function updateAnalyzingStep(step) {
  const mode = state.mode;
  const idx = STEP_INDEX[step] ?? 0;
  const labels = STEP_LABELS[mode] || STEP_LABELS.raw;
  const list = $$('.analyze-steps li');
  list.forEach((li, i) => {
    li.classList.toggle('done', i < idx);
    li.classList.toggle('active', i === idx);
  });
  const title = $('#analyzingTitle');
  if (title) title.textContent = labels[idx] || labels[0];
}

function failureCopy(result, mode) {
  if (result.reason === 'image') return 'Cette image n’a pas pu être lue. Essayez un JPG ou un PNG plus léger.';
  if (result.reason === 'ocr') return 'La lecture automatique a échoué. Recherchez la carte par son nom ci-dessous.';
  if (result.reason === 'network') return 'La carte a peut-être été reconnue, mais le catalogue est injoignable. Réessayez ou cherchez-la par son nom.';
  if (result.reason === 'no_match') {
    return mode === 'graded'
      ? 'La labellisation n’a pas donné de correspondance sûre. Cherchez la carte par son nom ci-dessous.'
      : 'Le nom ou le numéro n’a pas permis d’identifier la carte avec certitude. Cherchez-la par son nom ci-dessous.';
  }
  return 'La carte n’a pas pu être identifiée automatiquement. Cherchez-la par son nom ci-dessous.';
}

async function analyzeBlob(blob, { source, previewUrl, hint = '', tokens = [], gradeInfo = null }) {
  const seq = ++scanSeq;
  const mode = state.mode;
  state.scanner = { status: 'analyzing', step: 'detect', preview: previewUrl, error: '', hint: '' };
  renderMain();
  requestAnimationFrame(() => $('#scanPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));

  let result;
  try {
    result = await scanCard(blob, {
      mode,
      onStep: step => { if (seq === scanSeq) updateAnalyzingStep(step); },
    });
  } catch (error) {
    console.warn('[scan]', error);
    result = { success: false, reason: 'ocr', text: '', hint, tokens };
  }
  if (seq !== scanSeq) return;
  pendingPreviewUrl = null;
  state.scanner = initialScanner();
  if (result.success) {
    renderMain();
    openResult(result, {
      previewUrl, source, mode,
      scanHint: result.hint || hint,
      scanTokens: result.tokens || tokens,
    });
  } else {
    renderMain();
    openResult(result, {
      previewUrl, source, mode,
      scanHint: result.hint || hint,
      scanTokens: result.tokens || tokens,
      scanFailure: true,
      failureText: failureCopy(result, mode),
    });
  }
}

function processFile(file) {
  if (!file) return;
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '')) {
    toast('Choisissez une image (JPG, PNG ou WebP).', { tone: 'error' });
    return;
  }
  if (file.size > 30 * 1024 * 1024) {
    toast('Image trop lourde (30 Mo maximum).', { tone: 'error' });
    return;
  }
  if (state.view !== 'scanner') {
    activateView('scanner');
  }
  if (state.overlay) closeOverlay({ restoreFocus: false });
  if (state.scanner.status === 'camera' || state.scanner.status === 'starting') stopCamera();
  revokeUrl(pendingPreviewUrl);
  pendingPreviewUrl = URL.createObjectURL(file);
  analyzeBlob(file, { source: 'file', previewUrl: pendingPreviewUrl });
}

/* ------------------------------------------------------------------ */
/*  Scan : caméra & capture automatique                                 */
/* ------------------------------------------------------------------ */

let cameraStream = null;
let cameraTimer = null;
let cameraToken = 0;
let autoStable = 0;
let lastSignature = null;

function stopTracks(stream) {
  if (!stream) return;
  try { stream.getTracks().forEach(track => track.stop()); } catch { /* ignore */ }
}

function stopCamera() {
  cameraToken++;
  clearInterval(cameraTimer);
  cameraTimer = null;
  stopTracks(cameraStream);
  cameraStream = null;
  autoStable = 0;
  lastSignature = null;
}

function cameraErrorMessage(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
    return 'Accès refusé. Autorisez la caméra dans les réglages du navigateur, ou importez une photo.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'Aucune caméra détectée sur cet appareil. Importez une photo de votre carte.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'La caméra est déjà utilisée par une autre application.';
  }
  return 'Impossible de démarrer la caméra. Vérifiez les autorisations, ou importez une photo.';
}

function attachVideo() {
  const video = $('#cameraVideo');
  if (!video || !cameraStream) return false;
  video.srcObject = cameraStream;
  video.muted = true;
  video.playsInline = true;
  video.play().catch(() => {});
  return true;
}

async function startCamera() {
  if (state.scanner.status === 'camera' || state.scanner.status === 'starting') return;
  if (!navigator.mediaDevices?.getUserMedia) {
    state.scanner = { ...initialScanner(), error: 'La caméra n’est pas disponible dans ce navigateur. Importez une photo de votre carte.' };
    renderMain();
    return;
  }
  const token = ++cameraToken;
  stopTracks(cameraStream);
  cameraStream = null;
  state.scanner = { status: 'starting', step: null, preview: null, error: '', hint: '' };
  renderMain();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
    if (token !== cameraToken || state.view !== 'scanner') {
      stopTracks(stream);
      return;
    }
    cameraStream = stream;
    state.scanner = { status: 'camera', step: null, preview: null, error: '', hint: '' };
    renderMain();
    if (!attachVideo()) {
      stopCamera();
      state.scanner = { ...initialScanner(), error: 'Flux caméra illisible. Importez une photo de votre carte.' };
      renderMain();
      return;
    }
    autoStable = 0;
    lastSignature = null;
    try { await $('#cameraVideo')?.play(); } catch { /* autoplay muted */ }
    clearInterval(cameraTimer);
    cameraTimer = setInterval(autoScanTick, 620);
  } catch (error) {
    if (token !== cameraToken) return;
    stopCamera();
    state.scanner = { ...initialScanner(), error: cameraErrorMessage(error) };
    renderMain();
  }
}

function setCameraHint(text, warn = false) {
  const el = $('#cameraHint');
  if (!el) return;
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('warn', warn);
}

function frameMetrics(video) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 72;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const W = canvas.width, H = canvas.height;
  const gray = new Float32Array(W * H);
  let sum = 0;
  for (let p = 0, i = 0; i < data.length; i += 4, p++) {
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = g; sum += g;
  }
  const mean = sum / gray.length;
  let variance = 0;
  for (let p = 0; p < gray.length; p++) variance += (gray[p] - mean) ** 2;
  const contrast = Math.sqrt(variance / gray.length);

  let edges = 0, total = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      const gx = Math.abs(gray[p + 1] - gray[p - 1]);
      const gy = Math.abs(gray[p + W] - gray[p - W]);
      if (gx + gy > 34) edges++;
      total++;
    }
  }
  const edgeRatio = total ? edges / total : 0;

  // Centre de l'image : la carte doit y apporter du détail.
  let cEdges = 0, cTotal = 0;
  for (let y = Math.floor(H * 0.18); y < Math.floor(H * 0.82); y++) {
    for (let x = Math.floor(W * 0.18); x < Math.floor(W * 0.82); x++) {
      const p = y * W + x;
      const gx = Math.abs(gray[p + 1] - gray[p - 1]);
      const gy = Math.abs(gray[p + W] - gray[p - W]);
      if (gx + gy > 34) cEdges++;
      cTotal++;
    }
  }
  const centerEdges = cTotal ? cEdges / cTotal : 0;

  // Signature 16×12 pour la stabilité de la scène.
  const sig = new Float32Array(16 * 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 16; x++) {
      const sx = Math.floor((x / 16) * W), sy = Math.floor((y / 12) * H);
      sig[y * 16 + x] = gray[sy * W + sx];
    }
  }
  return { mean, contrast, edgeRatio, centerEdges, sig };
}

function signatureDiff(a, b) {
  if (!a || !b) return 999;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
  return diff / a.length;
}

function autoScanTick() {
  if (state.scanner.status !== 'camera') return;
  const video = $('#cameraVideo');
  if (!video || video.readyState < 2 || !video.videoWidth) return;
  let m;
  try { m = frameMetrics(video); } catch { return; }
  const diff = signatureDiff(m.sig, lastSignature);
  lastSignature = m.sig;
  const hasCard = m.mean > 34 && m.mean < 232 && m.contrast > 16 && m.centerEdges > 0.055 && m.edgeRatio > 0.035;
  if (!hasCard) {
    autoStable = 0;
    setCameraHint('Placez la carte dans le cadre, bien éclairée');
    return;
  }
  if (diff < 9) autoStable++;
  else autoStable = Math.max(0, autoStable - 1);
  if (autoStable < 3) {
    setCameraHint('Carte détectée — ne bougez plus…');
    return;
  }
  setCameraHint('Carte stable — capture !');
  captureFromVideo('auto');
}

function captureFromVideo(source = 'manual') {
  const video = $('#cameraVideo');
  if (!video || video.readyState < 2 || !video.videoWidth) {
    toast('La caméra n’est pas encore prête. Patientez une seconde.', { tone: 'info' });
    return;
  }
  if (state.scanner.status !== 'camera') return;
  const maxW = 1600;
  const scale = Math.min(1, maxW / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const mode = state.mode;
  stopCamera();
  canvas.toBlob(blob => {
    if (!blob) {
      state.scanner = { ...initialScanner(), error: 'La capture a échoué. Réessayez ou importez une photo.' };
      renderMain();
      return;
    }
    const previewUrl = URL.createObjectURL(blob);
    revokeUrl(pendingPreviewUrl);
    pendingPreviewUrl = previewUrl;
    analyzeBlob(blob, { source: 'camera', previewUrl });
  }, 'image/jpeg', 0.92);
  void mode;
}

/* ------------------------------------------------------------------ */
/*  Collection                                                          */
/* ------------------------------------------------------------------ */

function updateCollectionResults() {
  const items = visibleCollection(state);
  const results = $('#collectionResults');
  if (results) results.innerHTML = collectionResultsHTML(state);
  const count = $('#collectionCount');
  if (count) count.innerHTML = collectionCountLabel(state);
  void items;
}

function setCollectionFilter(filter) {
  state.filters.filter = filter;
  renderMain();
  requestAnimationFrame(() => $(`.filter-tab[data-filter="${filter}"]`)?.focus({ preventScroll: true }));
}

/* ------------------------------------------------------------------ */
/*  Marché                                                              */
/* ------------------------------------------------------------------ */

function updateMarketResults() {
  const box = $('#marketResults');
  if (box) box.innerHTML = marketResultsHTML(state.market);
  const clear = $('#marketClear');
  if (clear) clear.hidden = !state.market.input;
}

function resetMarketResults() {
  marketSeq++;
  state.market.mode = 'featured';
  state.market.query = '';
  state.market.loading = false;
  state.market.error = '';
  state.market.results = featuredMarketCards();
  updateMarketResults();
}

async function performMarketSearch(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) {
    state.market.input = '';
    const input = $('#marketSearch');
    if (input) input.value = '';
    resetMarketResults();
    return;
  }
  const seq = ++marketSeq;
  state.market.input = q;
  const input = $('#marketSearch');
  if (input && input.value !== q) input.value = q;
  state.market.query = q;
  state.market.mode = 'search';
  state.market.loading = true;
  state.market.error = '';
  state.market.results = [];
  updateMarketResults();
  try {
    const results = await searchCards(q, { limit: 20 });
    if (seq !== marketSeq) return;
    state.market.results = results;
    state.market.loading = false;
    state.market.error = '';
  } catch {
    if (seq !== marketSeq) return;
    state.market.results = [];
    state.market.loading = false;
    state.market.error = navigator.onLine === false
      ? 'Vous semblez hors ligne. Reconnectez-vous pour consulter les cotes.'
      : 'Impossible de récupérer les cotes pour le moment. Vérifiez votre connexion puis réessayez.';
  }
  updateMarketResults();
}

async function addCardFromMarket(id, trigger = null) {
  try {
    const card = state.market.results.find(c => c.id === id) || await getCard(id);
    const { item, merged } = store.add(card, { mode: 'raw' });
    const owned = store.items.filter(i => i.card.id === id).reduce((sum, i) => sum + (i.quantity || 1), 0);
    renderChrome();
    if (state.view === 'collection') renderMain();
    else {
      // Met à jour les badges « Déjà ×n » sans voler le focus ni perdre la recherche.
      $$('.market-card').forEach(el => {
        const btn = el.querySelector('.market-main');
        if (btn?.dataset.id !== id) return;
        el.classList.add('is-owned');
        const media = el.querySelector('.poke-card-media');
        let badge = media?.querySelector('.media-badge');
        if (media && !badge) {
          badge = document.createElement('span');
          badge.className = 'badge badge-soft media-badge';
          media.prepend(badge);
        }
        if (badge) badge.textContent = `Déjà ×${owned}`;
        const addBtn = el.querySelector('.market-add');
        if (addBtn) addBtn.innerHTML = `${icon('plus', 15)} Ajouter un exemplaire`;
      });
    }
    toast(
      merged ? `${item.card.name} · nouvel exemplaire ajouté (×${owned})` : `${item.card.name} ajoutée à votre collection · ${fmtEUR(card.rawPrice, card.rawPrice >= 1000)}`,
      { actionLabel: 'Voir', onAction: () => activateView('collection') },
    );
    if (trigger) trigger.blur?.();
  } catch {
    toast('Impossible de récupérer cette carte. Vérifiez votre connexion.', { tone: 'error' });
  }
}

/* ------------------------------------------------------------------ */
/*  Événements                                                          */
/* ------------------------------------------------------------------ */

document.addEventListener('click', event => {
  const toastBtn = event.target.closest('[data-toast-action]');
  if (toastBtn) {
    const id = Number(toastBtn.dataset.toastAction);
    const action = toastActions.get(id);
    if (action) action();
    return;
  }
  const toastClosest = event.target.closest('.toast');
  if (toastClosest && !event.target.closest('[data-toast-action]')) {
    // un clic sur le fond d'un toast ne fait rien ; seul le bouton fermer agit.
    event.stopPropagation();
    return;
  }

  // Fermer une superposition en cliquant sur le fond.
  if (event.target.classList?.contains('overlay')) {
    closeOverlay();
    return;
  }
  // Un clic sur le fond du scan (rôle bouton) déclenche l'import.
  if (event.target.closest('.scan-stage.stage-clickable')) {
    // géré par l'action ci-dessous
  }

  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  switch (action) {
    case 'nav':
      activateView(el.dataset.view);
      break;
    case 'set-mode':
      if (state.scanner.status === 'camera' || state.scanner.status === 'starting') {
        stopCamera();
        state.scanner = initialScanner();
      }
      state.mode = el.dataset.mode === 'graded' ? 'graded' : 'raw';
      renderMain();
      break;
    case 'pick-file':
      $('#fileInput')?.click();
      break;
    case 'start-camera':
      startCamera();
      break;
    case 'stop-camera':
      stopCamera();
      state.scanner = initialScanner();
      renderMain();
      break;
    case 'capture':
      captureFromVideo('manual');
      break;
    case 'sample':
      handleSample(el.dataset.sample);
      break;
    case 'collection-filter':
      setCollectionFilter(el.dataset.filter);
      break;
    case 'collection-reset':
      state.filters = { filter: 'all', query: '', sort: 'recent' };
      renderMain();
      break;
    case 'market-suggest':
      state.market.input = el.dataset.query || '';
      {
        const input = $('#marketSearch');
        if (input) input.value = state.market.input;
      }
      performMarketSearch(state.market.input);
      break;
    case 'market-clear':
      state.market.input = '';
      {
        const input = $('#marketSearch');
        if (input) { input.value = ''; input.focus({ preventScroll: true }); }
      }
      resetMarketResults();
      break;
    case 'market-retry':
      performMarketSearch(state.market.query || state.market.input);
      break;
    case 'add-card':
      event.preventDefault();
      addCardFromMarket(el.dataset.id, el);
      break;
    case 'open-market': {
      const card = state.market.results.find(c => c.id === el.dataset.id) || featuredById[el.dataset.id];
      if (card) openMarketCard(card);
      break;
    }
    case 'open-detail':
      openDetail(el.dataset.key, el);
      break;
    case 'close-overlay':
      closeOverlay();
      break;
    case 'sheet-mode':
      setSheetMode(el.dataset.mode);
      break;
    case 'sheet-company':
      setSheetCompany(el.dataset.company);
      break;
    case 'sheet-grade':
      setSheetGrade(el.dataset.grade);
      break;
    case 'sheet-candidate':
      pickCandidate(el.dataset.id);
      break;
    case 'sheet-add':
      addFromSheet();
      break;
    case 'sheet-manual':
      openManualPanel();
      break;
    case 'manual-back':
      if (state.overlay?.type === 'result' && state.overlay.card) {
        state.overlay.manual = false;
        renderOverlay();
        requestAnimationFrame(() => $('.sheet-close')?.focus({ preventScroll: true }));
      }
      break;
    case 'manual-pick':
      pickManualCard(el.dataset.id);
      break;
    case 'detail-inc':
      detailIncrement();
      break;
    case 'detail-dec':
      detailDecrement();
      break;
    case 'detail-remove':
      detailRemove();
      break;
    default:
      break;
  }
});

/* ---------- Saisies & formulaires ---------- */

document.addEventListener('input', event => {
  const t = event.target;
  if (!(t instanceof HTMLElement)) return;

  if (t.id === 'collectionSearch') {
    state.filters.query = t.value;
    updateCollectionResults();
    return;
  }
  if (t.id === 'marketSearch') {
    state.market.input = t.value;
    const clear = $('#marketClear');
    if (clear) clear.hidden = !t.value;
    clearTimeout(marketTimer);
    const q = t.value.trim();
    if (!q) {
      marketTimer = setTimeout(() => {
        if (state.market.input.trim() === '') resetMarketResults();
      }, 260);
    } else if (q.length >= 2) {
      marketTimer = setTimeout(() => {
        if (state.market.input.trim() === q) performMarketSearch(q);
      }, 460);
    }
    return;
  }
  if (t.id === 'manualSearch') {
    const ctx = state.overlay;
    if (!ctx || ctx.type !== 'result') return;
    ctx.manualQuery = t.value;
    scheduleManualSearch(t.value, 360);
    return;
  }
  if (t.dataset.sheetField === 'purchase' && state.overlay?.type === 'result') {
    state.overlay.purchase = t.value;
    return;
  }
  if (t.dataset.sheetField === 'cert' && state.overlay?.type === 'result') {
    state.overlay.cert = t.value;
    return;
  }
  if (t.dataset.detailField === 'purchase') {
    detailSetPurchase(t.value);
  }
});

document.addEventListener('change', event => {
  const t = event.target;
  if (!(t instanceof HTMLElement)) return;
  if (t.id === 'collectionSort') {
    state.filters.sort = t.value;
    updateCollectionResults();
    return;
  }
  if (t.dataset.detailField === 'purchase') {
    detailSetPurchase(t.value);
    renderOverlay();
    refreshAfterCollectionChange();
  }
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.dataset.form === 'market-search') {
    event.preventDefault();
    clearTimeout(marketTimer);
    const input = $('#marketSearch');
    const q = (input?.value || state.market.input || '').trim();
    performMarketSearch(q);
  }
});

document.addEventListener('keydown', event => {
  // Accessibilité : les scènes cliquables (rôle bouton) répondent à Entrée/Espace.
  if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLElement && event.target.matches('[role="button"][data-action]')) {
    event.preventDefault();
    event.target.click();
    return;
  }
  if (event.key === 'Escape') {
    if (state.overlay) {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (state.scanner.status === 'camera' || state.scanner.status === 'starting') {
      stopCamera();
      state.scanner = initialScanner();
      renderMain();
    }
    return;
  }
  // Piège à focus dans la superposition.
  if (event.key === 'Tab' && state.overlay) {
    const root = $('#overlayRoot');
    const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', root)
      .filter(el => !el.disabled && !el.hidden && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }
});

/* ---------- Glisser-déposer & presse-papiers ---------- */

function canAcceptDrop() {
  return state.view === 'scanner' && (state.scanner.status === 'idle');
}

document.addEventListener('dragover', event => {
  if (!event.dataTransfer || ![...event.dataTransfer.types].includes('Files')) return;
  // Toujours empêcher le navigateur d'ouvrir le fichier déposé à la place de l'app.
  event.preventDefault();
  if (!canAcceptDrop()) return;
  event.dataTransfer.dropEffect = 'copy';
  $('.scan-stage')?.classList.add('drop-active');
});

document.addEventListener('dragleave', event => {
  if (event.relatedTarget === null) $('.scan-stage')?.classList.remove('drop-active');
});

document.addEventListener('drop', event => {
  const files = event.dataTransfer?.files;
  if (!files || !files.length) return;
  event.preventDefault();
  $('.scan-stage')?.classList.remove('drop-active');
  if (!canAcceptDrop()) return;
  const file = [...files].find(f => /^image\//.test(f.type)) || files[0];
  processFile(file);
});

document.addEventListener('paste', event => {
  if (state.overlay) return;
  if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
  const items = event.clipboardData?.items;
  if (!items) return;
  const fileItem = [...items].find(item => item.kind === 'file' && item.type.startsWith('image/'));
  if (!fileItem) return;
  const file = fileItem.getAsFile();
  if (!file) return;
  event.preventDefault();
  if (state.view !== 'scanner') activateView('scanner');
  processFile(file);
});

/* ---------- Fichier & exemples ---------- */

$('#fileInput')?.addEventListener('change', event => {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (file) processFile(file);
});

async function handleSample(cardId) {
  try {
    const data = await sampleResult(cardId);
    openResult(data, {
      previewUrl: data.card.imageUrl,
      source: 'sample',
      mode: state.mode,
      scanHint: data.card.name,
    });
  } catch (error) {
    openResult({ success: false, reason: 'network', hint: '' }, {
      source: 'sample', mode: state.mode, scanFailure: true,
      failureText: 'L’exemple n’a pas pu être chargé. Vérifiez votre connexion, ou importez votre propre photo.',
    });
  }
}

/* ---------- Images : repli automatique ---------- */

document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.dataset.fallback && img.src !== img.dataset.fallback) {
    const fallback = img.dataset.fallback;
    img.removeAttribute('data-fallback');
    img.src = fallback;
  } else if (img.dataset.failed !== '1' && !img.src.includes('card-placeholder')) {
    img.dataset.failed = '1';
    img.src = './assets/icons/card-placeholder.svg';
  }
}, true);

/* ---------- Réseau ---------- */

window.addEventListener('hashchange', () => {
  const view = location.hash.replace('#', '');
  if (VIEWS.has(view) && view !== state.view) activateView(view);
});

window.addEventListener('offline', () => {
  toast('Vous êtes hors ligne : les scans et la collection restent disponibles, les cotes se mettront à jour au retour.', { tone: 'info', timeout: 5200 });
});

window.addEventListener('beforeunload', () => {
  revokeUrl(pendingPreviewUrl);
  stopTracks(cameraStream);
});

/* ---------- Démarrage ---------- */

function boot() {
  store.init();
  if (location.hash !== `#${state.view}`) history.replaceState(null, '', `#${state.view}`);
  renderAll();
  setOcrLogger(() => {});

  // Précharge le moteur OCR quand l'appareil et le réseau le permettent.
  const warm = () => { if (navigator.onLine !== false) warmUpOcr(); };
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 4500 });
  else setTimeout(warm, 3000);
}

boot();
