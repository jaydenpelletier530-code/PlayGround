import { getCard, getNumberCandidates, searchBriefsByName } from './api.js';
import { OCR_STOPWORDS } from './data.js';
import { featuredCards, normalizeCard } from './store.js';

const TESSERACT_BASE = new URL('../vendor/tesseract/', import.meta.url).href;

let tesseractScriptPromise = null;
let workerPromise = null;
let ocrLogger = null;
const candidateHashCache = new Map();

export function setOcrLogger(fn) {
  ocrLogger = typeof fn === 'function' ? fn : null;
}

function loadTesseractScript() {
  if (window.Tesseract) return Promise.resolve();
  if (!tesseractScriptPromise) {
    tesseractScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${TESSERACT_BASE}tesseract.min.js`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        tesseractScriptPromise = null;
        reject(new Error('Impossible de charger le moteur de lecture'));
      };
      document.head.appendChild(script);
    });
  }
  return tesseractScriptPromise;
}

async function getWorker() {
  await loadTesseractScript();
  if (!workerPromise) {
    workerPromise = window.Tesseract.createWorker('fra', 1, {
      workerPath: `${TESSERACT_BASE}worker.min.js`,
      corePath: TESSERACT_BASE,
      langPath: `${TESSERACT_BASE}lang`,
      workerBlobURL: false,
      gzip: true,
      logger: message => { if (ocrLogger && message?.status) ocrLogger(message); },
      errorHandler: error => console.warn('[OCR]', error),
    }).catch(error => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

/** Précharge le moteur OCR en arrière-plan (sans bloquer l'interface). */
export function warmUpOcr() {
  if (navigator.onLine === false) return;
  const run = () => getWorker().catch(() => {});
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3500 });
  else setTimeout(run, 1800);
}

/* ------------------------------------------------------------------ */
/*  Traitement d'image                                                  */
/* ------------------------------------------------------------------ */

async function blobToBitmap(blob) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      try { return await createImageBitmap(blob); } catch { /* fallback ci-dessous */ }
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Détecte la carte sur un fond uni (photo posée sur une table, par exemple).
 * Retourne des coordonnées normalisées ; en cas de doute, garde l'image entière.
 */
function detectCardBounds(bitmap) {
  const full = { x: 0, y: 0, w: 1, h: 1 };
  try {
    const W = 180;
    const H = Math.max(1, Math.round((bitmap.height / bitmap.width) * W));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, W, H);
    const { data } = ctx.getImageData(0, 0, W, H);
    const idx = (x, y) => (y * W + x) * 4;

    // Un visuel de carte officiel (fond transparent) remplit déjà toute l'image.
    const corners = [idx(0, 0), idx(W - 1, 0), idx(0, H - 1), idx(W - 1, H - 1)];
    if (corners.filter(i => data[i + 3] < 16).length >= 3) return full;

    const rs = [], gs = [], bs = [];
    const border = 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (x >= border && x < W - border && y >= border && y < H - border) continue;
        const i = idx(x, y);
        if (data[i + 3] < 32) continue;
        rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]);
      }
    }
    if (rs.length < 12) return full;
    const bg = [median(rs), median(gs), median(bs)];
    const dist = (i) => Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]);

    // Uniformité du fond : s'il est déjà très chargé (photo complexe), on ne recadre pas.
    let noisy = 0;
    for (let k = 0; k < rs.length; k += 7) {
      const i = idx(((k * 13) % (W - 2 * border)) + border, k % 2 === 0 ? border : H - 1 - border);
      if (data[i + 3] >= 32 && dist(i) > 70) noisy++;
    }
    if (noisy / Math.ceil(rs.length / 7) > 0.55) return full;

    const fg = new Uint8Array(W * H);
    let fgCount = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = idx(x, y);
        if (data[i + 3] > 40 && dist(i) > 40) { fg[y * W + x] = 1; fgCount++; }
      }
    }
    const ratio = fgCount / (W * H);
    if (ratio < 0.06 || ratio > 0.965) return full;

    const colCount = new Uint16Array(W);
    const rowCount = new Uint16Array(H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (fg[y * W + x]) { colCount[x]++; rowCount[y]++; }
      }
    }
    const colThr = Math.max(3, H * 0.16);
    const rowThr = Math.max(3, W * 0.16);
    let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1;
    while (x0 < W && colCount[x0] < colThr) x0++;
    while (x1 > x0 && colCount[x1] < colThr) x1--;
    while (y0 < H && rowCount[y0] < rowThr) y0++;
    while (y1 > y0 && rowCount[y1] < rowThr) y1--;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const area = (bw * bh) / (W * H);
    const aspect = bw / bh;
    if (area < 0.16 || area > 0.955 || aspect < 0.5 || aspect > 1.05) return full;

    const padX = Math.round(W * 0.012), padY = Math.round(H * 0.012);
    x0 = clamp(x0 - padX, 0, W - 1);
    y0 = clamp(y0 - padY, 0, H - 1);
    x1 = clamp(x1 + padX, 0, W - 1);
    y1 = clamp(y1 + padY, 0, H - 1);
    return { x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H };
  } catch {
    return full;
  }
}

function cropToCanvas(source, norm, { outWidth = 900, gray = false, maxHeight = 1200 } = {}) {
  const sw = source.width, sh = source.height;
  const sx = clamp(norm.x, 0, 1) * sw;
  const sy = clamp(norm.y, 0, 1) * sh;
  const cw = Math.max(1, Math.min(sw - sx, norm.w * sw));
  const ch = Math.max(1, Math.min(sh - sy, norm.h * sh));
  let W = Math.round(outWidth);
  let H = Math.round((W * ch) / cw);
  if (H > maxHeight) { H = maxHeight; W = Math.round((H * cw) / ch); }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, W, H);
  if (gray) enhanceGray(canvas);
  return canvas;
}

function enhanceGray(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  const hist = new Uint32Array(256);
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = v;
    hist[v]++;
  }
  let lo = 0, hi = 255, acc = 0;
  const lowCut = n * 0.025, highCut = n * 0.985;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= lowCut) { lo = i; break; } }
  acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= highCut) { hi = i; break; } }
  const span = Math.max(24, hi - lo);
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const stretched = ((i - lo) / span) * 255;
    lut[i] = clamp((stretched - 128) * 1.16 + 128, 0, 255);
  }
  for (let i = 0; i < d.length; i += 4) {
    const v = lut[d[i]];
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

/* ------------------------------------------------------------------ */
/*  Empreinte visuelle (dHash 256 + vHash 256 = 512 bits)               */
/* ------------------------------------------------------------------ */

function drawHashGray(source, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return gray;
}

function computeHash(source) {
  const bytes = new Uint8Array(64);
  let bit = 0;
  const hGray = drawHashGray(source, 17, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (hGray[y * 17 + x] > hGray[y * 17 + x + 1]) bytes[bit >> 3] |= 1 << (bit & 7);
      bit++;
    }
  }
  const vGray = drawHashGray(source, 16, 17);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (vGray[y * 16 + x] > vGray[(y + 1) * 16 + x]) bytes[bit >> 3] |= 1 << (bit & 7);
      bit++;
    }
  }
  return bytes;
}

const POPCOUNT = new Uint8Array(256);
for (let i = 0; i < 256; i++) POPCOUNT[i] = (i & 1) + POPCOUNT[i >> 1];

function hamming(a, b) {
  let dist = 0;
  for (let i = 0; i < 64; i++) dist += POPCOUNT[a[i] ^ b[i]];
  return dist;
}

async function fetchCandidateHash(brief) {
  if (candidateHashCache.has(brief.id)) return candidateHashCache.get(brief.id);
  // Les visuels TCG Pocket ne renvoient pas d'en-tête CORS : on les classe par le nom.
  if (String(brief.image || '').includes('/tcgp/')) {
    candidateHashCache.set(brief.id, Promise.resolve(null));
    return null;
  }
  const promise = (async () => {
    try {
      const response = await fetch(`${brief.image}/low.webp`, { signal: AbortSignal.timeout(9000) });
      if (!response.ok) return null;
      const blob = await response.blob();
      const bitmap = await blobToBitmap(blob);
      const hash = computeHash(bitmap);
      if (bitmap.close) bitmap.close();
      return hash;
    } catch {
      return null;
    }
  })();
  candidateHashCache.set(brief.id, promise);
  return promise;
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function runner() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  return results;
}

/* ------------------------------------------------------------------ */
/*  Lecture OCR & analyse du texte                                      */
/* ------------------------------------------------------------------ */

async function recognize(worker, canvas, psm = '6') {
  try {
    await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(canvas);
    return String(data?.text || '');
  } catch (error) {
    console.warn('[OCR recognize]', error);
    return '';
  }
}

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Similarité entre un nom de carte et un texte OCR bruité :
 * distance d'édition minimale entre le nom et n'importe quelle sous-chaîne du texte.
 */
export function substringSimilarity(target, text) {
  if (!target || !text) return 0;
  if (text.includes(target)) return 1;
  const n = target.length;
  const m = Math.min(text.length, 700);
  let prev = new Uint16Array(m + 1);
  let curr = new Uint16Array(m + 1);
  for (let i = 1; i <= n; i++) {
    curr[0] = i;
    const tc = target.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const cost = tc === text.charCodeAt(j - 1) ? 0 : 1;
      const a = prev[j - 1] + cost;
      const b = prev[j] + 1;
      const c = curr[j - 1] + 1;
      curr[j] = a < b ? (a < c ? a : c) : (b < c ? b : c);
    }
    [prev, curr] = [curr, prev];
  }
  let best = n;
  for (let j = 0; j <= m; j++) if (prev[j] < best) best = prev[j];
  return clamp(1 - best / n, 0, 1);
}

function nameSimilarity(cardName, topText, fullText = '') {
  const target = normalizeText(cardName);
  if (!target) return 0;
  const top = normalizeText(topText).slice(0, 700);
  const full = normalizeText(`${topText} ${fullText}`).slice(0, 900);
  const a = substringSimilarity(target, top);
  const b = full ? substringSimilarity(target, full) * 0.94 : 0;
  return Math.max(a, b);
}

export function extractNumber(text) {
  const src = String(text || '');
  const mapDigit = { O: '0', o: '0', Q: '0', l: '1', I: '1', i: '1', '|': '1', '!': '1', S: '5', s: '5', B: '8', Z: '2', z: '2' };
  const toDigits = token => [...token].map(ch => (/\d/.test(ch) ? ch : mapDigit[ch] ?? '')).join('');
  const regex = /([0-9OoQlIi|!SsBZz]{1,4})\s*[/\\]\s*([0-9OoQlIi|!SsBZz]{2,4})/g;
  let match;
  while ((match = regex.exec(src)) !== null) {
    const numStr = toDigits(match[1]);
    const totalStr = toDigits(match[2]);
    if (numStr.length < 1 || totalStr.length < 2 || totalStr.length > 3) continue;
    const num = parseInt(numStr, 10);
    const total = parseInt(totalStr, 10);
    if (!Number.isFinite(num) || !Number.isFinite(total)) continue;
    if (num < 1 || num > 400 || total < 10 || total > 400 || num > total + 90) continue;
    return { num: String(num), total: String(total), raw: `${numStr}/${totalStr}` };
  }
  return null;
}

export function parseGradeInfo(text) {
  const src = String(text || '');
  const compMatch = src.match(/\b(PSA|BGS|CGC|SGC|TAG)\b/i);
  if (!compMatch) return null;
  const company = compMatch[1].toUpperCase();
  const after = src.slice(compMatch.index, compMatch.index + 90);
  let grade = null;
  const keyword = after.match(/\b(?:GEM\s*(?:MT|MINT)|PRISTINE|MINT)\s*\+?\s*(10(?:\.0)?|9\.5|9(?:\.0)?|8\.5|8(?:\.0)?|7(?:\.0)?)\b/i);
  if (keyword) grade = keyword[1].replace('.0', '');
  if (!grade) {
    const direct = after.slice(company.length).match(/\b(10(?:\.0)?|9\.5|9(?:\.0)?|8\.5|8(?:\.0)?|7(?:\.0)?)\b/);
    if (direct) grade = direct[1].replace('.0', '');
  }
  if (!grade) grade = '10';
  return { company, grade };
}

export function extractQueryTokens(text) {
  const seen = new Set();
  const tokens = [];
  const raw = String(text || '').split(/[^A-Za-zÀ-ÿ0-9-]+/);
  for (const token of raw) {
    const clean = token.replace(/^[-]+|[-]+$/g, '');
    if (clean.length < 4 || clean.length > 22) continue;
    if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9-]*$/.test(clean)) continue;
    const norm = normalizeText(clean);
    if (norm.length < 4 || OCR_STOPWORDS.has(norm)) continue;
    if (seen.has(norm)) continue;
    seen.add(norm);
    tokens.push(clean);
    if (tokens.length >= 5) break;
  }
  return tokens;
}

/* ------------------------------------------------------------------ */
/*  Classement des candidats                                            */
/* ------------------------------------------------------------------ */

function rankByNameOnly(briefs, topText, fullText) {
  return briefs
    .map((brief, index) => {
      const sim = nameSimilarity(brief.name, topText, fullText);
      return { brief, nameSim: sim, visScore: null, dist: null, score: sim, index };
    })
    .filter(item => item.score > 0.32)
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

async function rankWithVisual(briefs, hashSource, topText, fullText, onProgress) {
  let targetHash;
  try { targetHash = computeHash(hashSource); } catch { targetHash = null; }
  if (!targetHash) return rankByNameOnly(briefs, topText, fullText);
  const pool = briefs.slice(0, 190);
  let done = 0;
  const results = await mapLimit(pool, 14, async (brief, index) => {
    const hash = await fetchCandidateHash(brief);
    done++;
    if (onProgress && (done === 1 || done === pool.length || done % 20 === 0)) onProgress(done, pool.length);
    const nameSim = nameSimilarity(brief.name, topText, fullText);
    if (!hash) return { brief, nameSim, visScore: null, dist: null, score: nameSim * 0.55, index };
    const dist = hamming(targetHash, hash);
    const visScore = clamp(1 - dist / 185, 0, 1);
    const score = visScore * 0.82 + nameSim * 0.18;
    return { brief, nameSim, visScore, dist, score, index };
  });
  return results.sort((a, b) => b.score - a.score || a.index - b.index);
}

async function gatherCandidatesByNames(tokens) {
  const map = new Map();
  for (const token of tokens.slice(0, 4)) {
    try {
      const briefs = await searchBriefsByName(token);
      for (const brief of briefs) {
        if (!brief.image || !brief.id || map.has(brief.id)) continue;
        map.set(brief.id, brief);
        if (map.size >= 72) break;
      }
    } catch { /* on tente le jeton suivant */ }
    if (map.size >= 72) break;
  }
  return [...map.values()];
}

async function fetchCandidateDetails(ranked, { max = 4 } = {}) {
  const top = ranked.slice(0, max);
  const settled = await Promise.allSettled(top.map(entry => getCard(entry.brief.id)));
  const candidates = [];
  settled.forEach((result, i) => {
    if (result.status !== 'fulfilled') return;
    const entry = top[i];
    candidates.push({
      card: result.value,
      score: entry.score,
      dist: entry.dist ?? null,
      nameSim: entry.nameSim ?? 0,
      visScore: entry.visScore ?? null,
    });
  });
  return candidates;
}

function computeConfidence(top, second, hasNumber, usedVisual) {
  const gap = top && second ? Math.max(0, top.score - second.score) : 0.25;
  let base;
  if (usedVisual) {
    base = 0.46 + top.score * 0.46 + Math.min(gap, 0.45) * 0.4;
    if (top.dist !== null && top.dist <= 55) base += 0.06;
    if (top.dist !== null && top.dist >= 130) base -= 0.08;
  } else {
    base = (hasNumber ? 0.56 : 0.46) + top.score * 0.42 + Math.min(gap, 0.3) * 0.3;
  }
  return Math.round(clamp(base, 0.42, 0.98) * 100);
}

/* ------------------------------------------------------------------ */
/*  Point d'entrée : scan d'une photo                                   */
/* ------------------------------------------------------------------ */

/**
 * @param {Blob} blob photo de la carte (brute ou gradée)
 * @param {{mode?: 'raw'|'graded', onStep?: Function}} options
 */
export async function scanCard(blob, { mode = 'raw', onStep = () => {} } = {}) {
  let bitmap;
  try {
    bitmap = await blobToBitmap(blob);
  } catch {
    return { success: false, reason: 'image', text: '', hint: '', tokens: [] };
  }

  const report = (step, detail) => { try { onStep(step, detail); } catch { /* ignore */ } };
  let topText = '';
  let fullText = '';
  let labelText = '';
  let gradeInfo = null;
  let numberInfo = null;
  let hashSource = null;
  let tokens = [];

  try {
    report('detect');
    let worker;
    if (mode === 'raw') {
      const bounds = detectCardBounds(bitmap);
      const cardCanvas = cropToCanvas(bitmap, bounds, { outWidth: 920, maxHeight: 1360 });
      hashSource = cardCanvas;
      report('read');
      worker = await getWorker();
      const topCanvas = cropToCanvas(cardCanvas, { x: 0.01, y: 0.025, w: 0.98, h: 0.185 }, { outWidth: 1400, gray: true, maxHeight: 460 });
      const bottomCanvas = cropToCanvas(cardCanvas, { x: 0, y: 0.82, w: 1, h: 0.18 }, { outWidth: 1400, gray: true, maxHeight: 420 });
      topText = await recognize(worker, topCanvas, '6');
      const bottomText = await recognize(worker, bottomCanvas, '6');
      numberInfo = extractNumber(bottomText);
      if (!numberInfo) {
        const cornerCanvas = cropToCanvas(cardCanvas, { x: 0.52, y: 0.82, w: 0.48, h: 0.18 }, { outWidth: 1200, gray: true, maxHeight: 420 });
        const cornerText = await recognize(worker, cornerCanvas, '6');
        numberInfo = extractNumber(cornerText);
        fullText = `${bottomText} ${cornerText}`;
      } else {
        fullText = bottomText;
      }
    } else {
      report('read');
      worker = await getWorker();
      // Une carte gradée = une labellisation en haut du boîtier : on lit toute la largeur du haut.
      const labelCanvas = cropToCanvas(bitmap, { x: 0, y: 0.0, w: 1, h: 0.3 }, { outWidth: 1500, gray: true, maxHeight: 560 });
      labelText = await recognize(worker, labelCanvas, '6');
      topText = labelText;
      fullText = labelText;
      gradeInfo = parseGradeInfo(labelText);
      numberInfo = extractNumber(labelText);
      if (!numberInfo) {
        const lowerLabel = cropToCanvas(bitmap, { x: 0, y: 0.04, w: 1, h: 0.2 }, { outWidth: 1500, gray: true, maxHeight: 420 });
        const retry = await recognize(worker, lowerLabel, '6');
        if (parseGradeInfo(retry) && !gradeInfo) gradeInfo = parseGradeInfo(retry);
        if (extractNumber(retry) && !numberInfo) numberInfo = extractNumber(retry);
        fullText += ` ${retry}`;
      }
    }

    tokens = extractQueryTokens(topText);
  } catch (error) {
    console.warn('[scan] préparation', error);
    return { success: false, reason: 'ocr', text: '', hint: '', tokens: [] };
  } finally {
    if (bitmap && bitmap.close) { try { bitmap.close(); } catch { /* ignore */ } }
  }

  report('match');
  let ranked = [];

  // 1) Le numéro imprimé (044/185) est le signal le plus fiable : on compare visuellement
  //    toutes les cartes du catalogue qui portent ce numéro.
  if (numberInfo) {
    try {
      const briefs = await getNumberCandidates(numberInfo.num);
      if (briefs.length) {
        if (hashSource && mode === 'raw') {
          ranked = await rankWithVisual(briefs, hashSource, topText, fullText, (done, total) => report('compare', { done, total }));
        } else {
          ranked = rankByNameOnly(briefs, topText, fullText);
        }
      }
    } catch { /* on passe à la recherche par nom */ }
  }

  // 2) Pas de numéro exploitable : recherche par mots du titre + classement visuel / flou.
  if (!ranked.length) {
    const candidateBriefs = await gatherCandidatesByNames(tokens);
    if (candidateBriefs.length) {
      if (hashSource && mode === 'raw') {
        ranked = await rankWithVisual(candidateBriefs, hashSource, topText, fullText, (done, total) => report('compare', { done, total }));
      } else {
        ranked = rankByNameOnly(candidateBriefs, topText, fullText);
      }
    }
  }

  // 3) Filet de sécurité hors ligne : la sélection locale.
  if (!ranked.length && topText) {
    const localBriefs = featuredCards.map(card => ({ id: card.id, localId: card.localId, name: card.name, image: card.imageBase }));
    const localRanked = rankByNameOnly(localBriefs, topText, fullText).filter(entry => entry.score > 0.45);
    if (localRanked.length) ranked = localRanked;
  }

  ranked = ranked.filter(entry => entry.brief.image);
  if (!ranked.length) {
    return {
      success: false,
      reason: 'no_match',
      text: `${topText}\n${fullText}`.trim(),
      hint: tokens[0] || '',
      tokens,
      number: numberInfo,
      gradeInfo,
    };
  }

  report('price');
  const candidates = await fetchCandidateDetails(ranked, { max: 4 });
  if (!candidates.length) {
    return {
      success: false,
      reason: 'network',
      text: `${topText}\n${fullText}`.trim(),
      hint: tokens[0] || '',
      tokens,
      number: numberInfo,
      gradeInfo,
    };
  }

  const usedVisual = mode === 'raw' && Boolean(hashSource) && ranked[0].visScore !== null && ranked[0].visScore !== undefined;
  const top = ranked[0];
  const second = ranked[1] || null;
  const confidence = computeConfidence(top, second, Boolean(numberInfo), usedVisual);
  const hint = tokens[0] || candidates[0].card.name;

  report('done');
  return {
    success: true,
    card: candidates[0].card,
    candidates,
    confidence,
    matchedBy: usedVisual ? (numberInfo ? 'number+visual' : 'name+visual') : 'name',
    number: numberInfo,
    gradeInfo,
    tokens,
    hint,
    text: `${topText}\n${fullText}`.trim(),
    ocrDebug: { topText, fullText, labelText },
  };
}

/** Recharge une carte du catalogue pour un exemple de démonstration. */
export async function sampleResult(cardId) {
  const card = await getCard(cardId);
  const sameName = featuredCards
    .filter(c => c.id !== card.id && (c.name.split(' ')[0] === card.name.split(' ')[0] || c.name === card.name) && c.hasImage)
    .slice(0, 3)
    .map((c, i) => ({ card: c, score: 0.8 - i * 0.1, dist: null, nameSim: 0.9, visScore: null }));
  return {
    success: true,
    card,
    candidates: [{ card, score: 0.95, dist: null, nameSim: 1, visScore: null }, ...sameName],
    confidence: 98,
    matchedBy: 'sample',
    gradeInfo: null,
    hint: card.name,
    tokens: card.name.split(/\s+/),
  };
}

/** Recherche pour le panneau « Ce n'est pas la bonne carte ? ». */
export async function searchCatalog(query, limit = 10) {
  const { searchCards } = await import('./api.js');
  return searchCards(query, { limit });
}

export function fallbackCardFromRaw(raw) {
  return normalizeCard(raw);
}
