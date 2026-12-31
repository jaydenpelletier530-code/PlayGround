import { API_BASE } from './data.js';
import { featuredById, featuredCards, normalizeCard } from './store.js';

const detailCache = new Map();
const numberCache = new Map();
const nameCache = new Map();

const FEATURED_FALLBACK = Object.fromEntries(featuredCards.map(card => [card.id, card]));

async function fetchJson(url, { timeout = 14000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getCard(id, { fresh = false } = {}) {
  if (!fresh && detailCache.has(id)) return detailCache.get(id);
  try {
    const raw = await fetchJson(`${API_BASE}/cards/${encodeURIComponent(id)}`);
    if (!raw || !raw.id) throw new Error('Carte introuvable');
    const card = normalizeCard(raw);
    detailCache.set(id, card);
    return card;
  } catch (error) {
    if (FEATURED_FALLBACK[id]) return FEATURED_FALLBACK[id];
    throw error;
  }
}

export async function getNumberCandidates(num) {
  const key = String(num);
  if (numberCache.has(key)) return numberCache.get(key);
  const raw = await fetchJson(`${API_BASE}/cards?localId=${encodeURIComponent(key)}`);
  const list = Array.isArray(raw) ? raw : [];
  const filtered = list.filter(card => card && card.image && parseInt(card.localId, 10) === Number(num));
  numberCache.set(key, filtered);
  return filtered;
}

export async function searchBriefsByName(query) {
  const q = String(query || '').trim().toLocaleLowerCase('fr');
  if (!q) return [];
  if (nameCache.has(q)) return nameCache.get(q);
  const raw = await fetchJson(`${API_BASE}/cards?name=${encodeURIComponent(q)}`);
  const list = Array.isArray(raw) ? raw.filter(card => card && card.id) : [];
  nameCache.set(q, list);
  return list;
}

function matchScore(brief, query) {
  const name = String(brief.name || '').toLocaleLowerCase('fr');
  const q = query.toLocaleLowerCase('fr');
  if (name === q) return 3;
  if (name.startsWith(q)) return 2;
  if (name.includes(q)) return 1;
  return 0;
}

/**
 * Recherche catalogue : renvoie des cartes complètes (avec cote) pour l'affichage.
 */
export async function searchCards(query, { limit = 12 } = {}) {
  const q = String(query || '').trim();
  if (!q) return featuredCards.slice(0, limit);
  try {
    const briefs = await searchBriefsByName(q);
    const seen = new Set();
    const ranked = briefs
      .filter(b => b.image && b.id && !seen.has(b.id) && seen.add(b.id))
      .map((b, index) => ({ b, index, score: matchScore(b, q) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, limit)
      .map(entry => entry.b);
    if (!ranked.length) return [];
    const settled = await Promise.allSettled(ranked.map(brief => getCard(brief.id)));
    const cards = settled.filter(result => result.status === 'fulfilled').map(result => result.value);
    if (cards.length) return cards;
    return [];
  } catch (error) {
    // Hors ligne : on peut au moins retrouver la sélection locale.
    const local = featuredCards.filter(card => card.name.toLocaleLowerCase('fr').includes(q.toLocaleLowerCase('fr')));
    if (local.length) return local.slice(0, limit);
    throw error;
  }
}

export function peekCachedCard(id) {
  return detailCache.get(id) || FEATURED_FALLBACK[id] || null;
}

export function clearApiCaches() {
  detailCache.clear();
  numberCache.clear();
  nameCache.clear();
}
