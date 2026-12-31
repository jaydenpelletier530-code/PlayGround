import { FEATURED_CARDS } from './cards-data.js';
import { GRADE_FLOOR_FACTOR, GRADING, TIER_BOOST } from './data.js';

const STORAGE_KEY = 'pokefolio.collection.v1';
const PLACEHOLDER = './assets/icons/card-placeholder.svg';

const LOCAL_IMAGES = Object.fromEntries(
  ['swsh4-44', 'sv03.5-006', 'sv03.5-151', 'sv03.5-199', 'base1-4', 'sv04.5-217', 'sv03.5-197', 'sv08.5-161']
    .map(id => [id, `./assets/cards/${id}.webp`]),
);

export const featuredCards = FEATURED_CARDS.map(normalizeCard);
export const featuredById = Object.fromEntries(featuredCards.map(card => [card.id, card]));

function positive(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function normalizeCard(raw) {
  const cm = raw.pricing?.cardmarket || {};
  const tp = raw.pricing?.tcgplayer || {};
  const tpMarket = positive(tp.marketPrice) ?? positive(tp.holofoil?.marketPrice) ?? positive(tp.normal?.marketPrice);
  const trend = positive(cm.trend) ?? positive(cm['trend-holo']) ?? positive(cm.avg) ?? positive(cm.avg30) ?? (tpMarket ? Math.round(tpMarket * 0.92 * 100) / 100 : 0);
  const local = LOCAL_IMAGES[raw.id] || null;
  const base = raw.image || '';
  const set = raw.set || {};
  const official = positive(set.cardCount?.official) ?? positive(set.cardCount?.total) ?? 0;
  return {
    id: raw.id,
    name: raw.name || 'Carte sans nom',
    localId: String(raw.localId ?? ''),
    rarity: raw.rarity || 'Sans rareté',
    category: raw.category || 'Carte',
    illustrator: raw.illustrator || '',
    imageBase: base,
    imageUrl: local || (base ? `${base}/high.webp` : PLACEHOLDER),
    thumbUrl: local || (base ? `${base}/low.webp` : PLACEHOLDER),
    imageFallback: base ? `${base}/low.webp` : PLACEHOLDER,
    hasImage: Boolean(base),
    set: {
      id: set.id || '',
      name: set.name || 'Série inconnue',
      abbr: set.abbreviation || String(set.id || '').toUpperCase(),
      releaseDate: set.releaseDate || '',
      official,
      total: positive(set.cardCount?.total) ?? official,
    },
    pricing: { cardmarket: cm, tcgplayer: tp },
    rawPrice: trend,
    priceMeta: {
      trend: positive(cm.trend) ?? positive(cm['trend-holo']) ?? positive(cm.avg) ?? positive(cm.avg30) ?? trend,
      avg: positive(cm.avg),
      low: positive(cm.low),
      avg1: positive(cm.avg1),
      avg7: positive(cm.avg7),
      avg30: positive(cm.avg30) ?? positive(cm['avg30-holo']),
      updated: cm.updated || tp.updated || '',
      source: positive(cm.trend) || positive(cm.avg) ? 'Cardmarket' : tpMarket ? 'TCGplayer (converti)' : 'TCGdex',
    },
  };
}

export function slimCard(card) {
  return {
    id: card.id,
    name: card.name,
    localId: card.localId,
    rarity: card.rarity,
    category: card.category,
    illustrator: card.illustrator,
    imageBase: card.imageBase,
    imageUrl: card.imageUrl,
    thumbUrl: card.thumbUrl,
    imageFallback: card.imageFallback,
    hasImage: card.hasImage,
    set: card.set,
    pricing: card.pricing,
    rawPrice: card.rawPrice,
    priceMeta: card.priceMeta,
  };
}

function niceRound(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value < 20) return Math.round(value * 2) / 2;
  if (value < 100) return Math.round(value);
  if (value < 1000) return Math.round(value / 5) * 5;
  return Math.round(value / 10) * 10;
}

/**
 * Estimation gradée transparente : cote brute × multiplicateur de note × palier de prix,
 * avec un plancher de marché pour les cartes à faible valeur.
 */
export function estimateGraded(raw, company, gradeValue) {
  const conf = GRADING[company] || GRADING.PSA;
  const grade = conf.grades.find(g => g.value === String(gradeValue)) || conf.grades[0];
  const rawValue = Math.max(0, Number(raw) || 0);
  if (rawValue <= 0) {
    return { value: 0, low: 0, high: 0, mult: grade.mult, label: `${conf.label} ${grade.value}`, company: conf.label, grade: grade.value, gradeLabel: grade.label, raw: 0 };
  }
  const tier = TIER_BOOST.find(t => rawValue < t.max) || TIER_BOOST[TIER_BOOST.length - 1];
  const floor = conf.floor * (GRADE_FLOOR_FACTOR[grade.value] ?? 0.3);
  const value = niceRound(Math.max(rawValue * grade.mult * tier.boost, floor));
  const low = niceRound(Math.max(floor * 0.8, value * 0.78));
  const high = niceRound(value * 1.28);
  return { value, low, high, mult: grade.mult * tier.boost, label: `${conf.label} ${grade.value}`, company: conf.label, grade: grade.value, gradeLabel: grade.label, raw: rawValue };
}

export function itemValue(item) {
  if (item.mode === 'graded') return item.gradingEstimate?.value || 0;
  return item.rawPrice || 0;
}

export function itemKey(cardId, mode, company, grade) {
  return mode === 'graded' ? `${cardId}|graded|${company}|${grade}` : `${cardId}|raw`;
}

export function makeItem(card, options = {}) {
  const mode = options.mode === 'graded' ? 'graded' : 'raw';
  const company = mode === 'graded' ? (GRADING[options.company] ? options.company : 'PSA') : null;
  const allowedGrades = company ? GRADING[company].grades : [];
  const grade = mode === 'graded'
    ? String(options.grade ?? allowedGrades[0].value)
    : null;
  const purchaseRaw = options.purchasePrice;
  const purchasePrice = purchaseRaw === '' || purchaseRaw === null || purchaseRaw === undefined || !Number.isFinite(Number(purchaseRaw)) || Number(purchaseRaw) < 0
    ? null
    : Math.round(Number(purchaseRaw) * 100) / 100;
  return {
    key: itemKey(card.id, mode, company, grade),
    card: slimCard(card),
    mode,
    grading: mode === 'graded' ? { company, grade, cert: String(options.cert || '').replace(/[^\w-]/g, '').slice(0, 16) } : null,
    gradingEstimate: mode === 'graded' ? estimateGraded(card.rawPrice, company, grade) : null,
    rawPrice: card.rawPrice,
    priceMeta: card.priceMeta,
    purchasePrice,
    quantity: 1,
    addedAt: options.addedAt || new Date().toISOString(),
  };
}

export function seedCollection() {
  const now = Date.now();
  const seeds = [
    ['base1-4', { mode: 'graded', company: 'BGS', grade: '8.5', purchasePrice: 190, addedAt: new Date(now - 1000 * 60 * 60 * 52).toISOString() }],
    ['sv03.5-151', { mode: 'raw', purchasePrice: 7.9, addedAt: new Date(now - 1000 * 60 * 60 * 26).toISOString() }],
    ['swsh4-44', { mode: 'graded', company: 'PSA', grade: '10', purchasePrice: 42, addedAt: new Date(now - 1000 * 60 * 60 * 5).toISOString() }],
    ['sv03.5-006', { mode: 'raw', purchasePrice: 5.5, addedAt: new Date(now - 1000 * 60 * 38).toISOString() }],
  ];
  return seeds.map(([id, options]) => makeItem(featuredById[id], options));
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter(item => item && item.key && item.card).map(item => ({
        ...item,
        gradingEstimate: item.mode === 'graded' ? estimateGraded(item.rawPrice, item.grading?.company || 'PSA', item.grading?.grade || '10') : null,
      }));
    }
  } catch {
    // Stockage indisponible (navigation privée, quota) : la collection reste en mémoire.
  }
  return null;
}

function saveToStorage(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // On continue avec la collection en mémoire.
  }
}

export const store = {
  items: loadFromStorage() ?? seedCollection(),
  seededAtBoot: false,

  init() {
    if (!loadFromStorage()) {
      this.seededAtBoot = true;
      saveToStorage(this.items);
    }
  },

  save() {
    saveToStorage(this.items);
  },

  add(card, options = {}) {
    const candidate = makeItem(card, options);
    const existing = this.items.find(item => item.key === candidate.key);
    if (existing) {
      const oldQty = existing.quantity || 1;
      existing.quantity = oldQty + 1;
      existing.addedAt = new Date().toISOString();
      if (candidate.purchasePrice !== null) {
        existing.purchasePrice = existing.purchasePrice === null
          ? candidate.purchasePrice
          : Math.round(((existing.purchasePrice * oldQty + candidate.purchasePrice) / (oldQty + 1)) * 100) / 100;
      }
      if (candidate.grading?.cert && !existing.grading.cert) existing.grading.cert = candidate.grading.cert;
      this.save();
      return { item: existing, merged: true };
    }
    this.items.unshift(candidate);
    this.save();
    return { item: candidate, merged: false };
  },

  remove(key) {
    this.items = this.items.filter(item => item.key !== key);
    this.save();
  },

  increment(key) {
    const item = this.items.find(i => i.key === key);
    if (!item) return;
    item.quantity = Math.min(99, (item.quantity || 1) + 1);
    this.save();
  },

  decrement(key) {
    const item = this.items.find(i => i.key === key);
    if (!item) return false;
    if ((item.quantity || 1) <= 1) {
      this.remove(key);
      return false;
    }
    item.quantity -= 1;
    this.save();
    return true;
  },

  setPurchase(key, value) {
    const item = this.items.find(i => i.key === key);
    if (!item) return;
    const n = Number(String(value).replace(',', '.'));
    item.purchasePrice = value === '' || !Number.isFinite(n) || n < 0 ? null : Math.round(n * 100) / 100;
    this.save();
  },

  replaceCard(updatedCard) {
    let changed = false;
    for (const item of this.items) {
      if (item.card.id !== updatedCard.id) continue;
      changed = true;
      const quantity = item.quantity || 1;
      item.card = { ...slimCard(updatedCard), imageUrl: item.card.imageUrl || updatedCard.imageUrl, thumbUrl: item.card.thumbUrl || updatedCard.thumbUrl };
      item.rawPrice = updatedCard.rawPrice;
      item.priceMeta = updatedCard.priceMeta;
      if (item.mode === 'graded') item.gradingEstimate = estimateGraded(updatedCard.rawPrice, item.grading?.company || 'PSA', item.grading?.grade || '10');
      item.quantity = quantity;
    }
    if (changed) this.save();
    return changed;
  },

  find(key) {
    return this.items.find(item => item.key === key) || null;
  },
};

export function collectionStats(items = store.items) {
  let totalValue = 0;
  let invested = 0;
  let investedItems = 0;
  let totalCards = 0;
  let rawCards = 0;
  let gradedCards = 0;
  for (const item of items) {
    const qty = item.quantity || 1;
    totalCards += qty;
    totalValue += itemValue(item) * qty;
    if (item.mode === 'graded') gradedCards += qty;
    else rawCards += qty;
    if (item.purchasePrice !== null && item.purchasePrice !== undefined) {
      invested += item.purchasePrice * qty;
      investedItems += qty;
    }
  }
  const pricedInvested = investedItems > 0;
  const gain = pricedInvested ? totalValue - invested : null;
  const gainPct = pricedInvested && invested > 0 ? (gain / invested) * 100 : null;
  return { totalValue, invested, investedItems, pricedInvested, gain, gainPct, totalCards, rawCards, gradedCards, unique: items.length };
}

/* ---------- Formatage ---------- */

const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtEUR(value, compact = false) {
  const n = Number(value) || 0;
  const useZero = compact || Math.abs(n) >= 1000;
  return useZero ? eur0.format(n) : eur2.format(n);
}

export function fmtSignedEUR(value) {
  const n = Number(value) || 0;
  const abs = fmtEUR(Math.abs(n), Math.abs(n) >= 1000);
  return `${n >= 0 ? '+' : '−'}${abs}`;
}

export function fmtPct(value) {
  const n = Number(value) || 0;
  return `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1).replace('.', ',')} %`;
}

export function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(d);
}

export function fmtDateLong(iso) {
  if (!iso) return 'Date inconnue';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date inconnue';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

export function relativeTime(iso) {
  const d = new Date(iso).getTime();
  if (!Number.isFinite(d)) return '';
  const diff = Date.now() - d;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  if (j < 7) return `il y a ${j} j`;
  return fmtDateShort(iso);
}

export function modeBadge(item) {
  if (item.mode === 'graded') {
    const c = item.grading?.company || 'PSA';
    const g = item.grading?.grade || '10';
    return `${c} ${g}`;
  }
  return 'Brute';
}

export function rawTrendPct(card) {
  const meta = card.priceMeta || {};
  if (!meta.avg30 || !meta.trend) return null;
  return ((meta.trend - meta.avg30) / meta.avg30) * 100;
}

export function priceLabel(card) {
  return card.rawPrice > 0 ? fmtEUR(card.rawPrice, card.rawPrice >= 1000) : '—';
}

export function cardSubtitle(card) {
  const total = card.set.official || card.set.total || '';
  const num = card.localId && total ? `${card.localId}/${total}` : card.localId;
  return `${card.set.name} · ${num}`;
}

export function hashString(value) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
