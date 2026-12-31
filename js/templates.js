import { FEATURED_ORDER, GRADING, MODE_COPY, SCAN_SAMPLES } from './data.js';
import { icon, logoSvg } from './icons.js';
import {
  cardSubtitle, collectionStats, esc, featuredCards, fmtEUR, fmtPct, fmtSignedEUR,
  hashString, itemValue, modeBadge, rawTrendPct, relativeTime, store,
} from './store.js';

/* ---------- Navigation ---------- */
export function sidebarHTML(state, stats) {
  const tip = state.mode === 'graded'
    ? 'Cadrez le haut du boîtier : on lit la société, la note, puis on estime la cote gradée.'
    : 'Posez la carte sur un fond uni, bien éclairée. Le numéro en bas à droite fait le reste.';
  const nav = (view, ico, label, badge) => `
    <button type="button" class="nav-btn ${state.view === view ? 'active' : ''}" data-action="nav" data-view="${view}" ${state.view === view ? 'aria-current="page"' : ''}>
      ${icon(ico, 20)}<span>${label}</span>${badge !== null ? `<span class="nav-count">${badge}</span>` : ''}
    </button>`;
  return `
    <button type="button" class="brand" data-action="nav" data-view="scanner" aria-label="Pokéfolio — retour au scanner">
      ${logoSvg(42)}
      <span><span class="brand-name">Pokéfolio</span><span class="brand-tag">Carte en main</span></span>
    </button>
    <p class="nav-label">Votre espace</p>
    ${nav('scanner', 'scan', 'Scanner', null)}
    ${nav('collection', 'layers', 'Ma collection', stats.totalCards)}
    ${nav('marche', 'chart', 'Marché', null)}
    <div class="sidebar-spacer"></div>
    <div class="sidebar-mini">
      <div><small>Valeur estimée</small><b>${fmtEUR(stats.totalValue, true)}</b></div>
      <span class="mini-dot">${icon('wallet', 17)}</span>
    </div>
    <div class="sidebar-tip">
      <div class="sidebar-tip-head">${icon('sparkles', 14)} Astuce scan</div>
      <p>${tip}</p>
    </div>
    <div class="sidebar-foot">${icon('shield', 13)} Photos analysées sur votre appareil</div>`;
}

export function mobileTopbarHTML(stats) {
  return `
    <button type="button" class="mobile-brand" data-action="nav" data-view="scanner" aria-label="Pokéfolio — scanner">
      ${logoSvg(34)}
      <span><b>Pokéfolio</b><small>Carte en main</small></span>
    </button>
    <button type="button" class="mobile-value" data-action="nav" data-view="collection" aria-label="Valeur de ma collection : ${fmtEUR(stats.totalValue, true)}">
      ${icon('wallet', 15)} ${fmtEUR(stats.totalValue, true)}
    </button>`;
}

export function mobileNavHTML(active) {
  const tab = (view, ico, label) => `
    <button type="button" class="mobile-nav-btn ${active === view ? 'active' : ''}" data-action="nav" data-view="${view}" ${active === view ? 'aria-current="page"' : ''}>
      <span class="mobile-nav-ico">${icon(ico, 20)}</span><span>${label}</span>
    </button>`;
  return `${tab('scanner', 'scan', 'Scanner')}${tab('collection', 'layers', 'Collection')}${tab('marche', 'chart', 'Marché')}`;
}

function modeSwitchHTML(mode) {
  return `
    <div class="mode-switch" role="radiogroup" aria-label="Type de carte à scanner">
      <button type="button" class="mode-btn ${mode === 'raw' ? 'active' : ''}" role="radio" aria-checked="${mode === 'raw'}" data-action="set-mode" data-mode="raw">
        <span class="mode-ico">${icon('image', 18)}</span>
        <span><b>Carte brute</b><small>Cote Cardmarket</small></span>
      </button>
      <button type="button" class="mode-btn ${mode === 'graded' ? 'active' : ''}" role="radio" aria-checked="${mode === 'graded'}" data-action="set-mode" data-mode="graded">
        <span class="mode-ico">${icon('gem', 18)}</span>
        <span><b>Carte gradée</b><small>PSA · BGS · CGC…</small></span>
      </button>
    </div>`;
}

/* ---------- Scanner view ---------- */
function cornersHTML() {
  return '<span class="stage-corner tl"></span><span class="stage-corner tr"></span><span class="stage-corner bl"></span><span class="stage-corner br"></span>';
}

function stageIdleHTML(mode) {
  return `
    <div class="scan-stage stage-clickable" role="button" tabindex="0" data-action="pick-file" aria-label="Importer une photo de carte Pokémon">
      <div class="idle-scene" aria-hidden="true">
        <div class="idle-card left"><img src="./assets/cards/sv03.5-199.webp" alt=""></div>
        <div class="idle-card right"><img src="./assets/cards/sv03.5-006.webp" alt=""></div>
        <div class="idle-card center"><img src="./assets/cards/swsh4-44.webp" alt=""></div>
      </div>
      <div class="scan-beam" aria-hidden="true"></div>
      ${cornersHTML()}
      <div class="stage-chip">${mode === 'graded' ? 'Cadrez le boîtier gradé' : 'Cadrez la carte'}</div>
      <div class="stage-drop">${icon('imagePlus', 15)} Glissez une photo ou cliquez ici</div>
    </div>`;
}

function stageCameraHTML(s) {
  const starting = s.status === 'starting';
  return `
    <div class="scan-stage is-live" aria-label="Vue de la caméra">
      <video id="cameraVideo" class="camera-video" autoplay muted playsinline></video>
      <div class="camera-hud-shade"></div>
      <div class="scan-beam" aria-hidden="true"></div>
      ${cornersHTML()}
      <div class="stage-chip"><span class="live-dot"></span>${starting ? 'Connexion…' : 'Caméra active'}</div>
      <div class="camera-hint ${s.hint ? 'warn' : ''}" id="cameraHint">${esc(s.hint || (starting ? 'Autorisez l’accès à la caméra…' : 'Remplissez le cadre, on s’occupe du reste'))}</div>
    </div>`;
}

function analyzingTitle(mode, stepIndex) {
  const raw = ['Détection de la carte', 'Lecture de la carte', 'Recherche dans le catalogue', 'Récupération de la cote'];
  const graded = ['Détection du boîtier', 'Lecture de la labellisation', 'Recherche de la carte', 'Récupération de la cote'];
  return (mode === 'graded' ? graded : raw)[stepIndex] || raw[0];
}

function stepLabels(mode) {
  return mode === 'graded'
    ? ['Détection du boîtier', 'Lecture de la labellisation', 'Recherche de la carte', 'Récupération de la cote']
    : ['Détection de la carte', 'Lecture du nom et du numéro', 'Comparaison avec le catalogue', 'Récupération de la cote'];
}

function stageAnalyzingHTML(s, mode) {
  const stepIndex = { detect: 0, read: 1, match: 2, compare: 2, price: 3, done: 4 }[s.step] ?? 0;
  const labels = stepLabels(mode);
  const preview = s.preview || '';
  return `
    <div class="scan-stage is-analyzing" aria-label="Analyse de la photo">
      <div class="analyzing-overlay" role="status" aria-live="polite">
        ${preview ? `<img class="analyzing-bg" src="${esc(preview)}" alt="">` : ''}
        <div class="analyzing-inner">
          <div class="analyzer-ring">${preview ? `<img class="analyzing-thumb" src="${esc(preview)}" alt="">` : icon('scan', 30)}</div>
          <p class="analyzing-kicker">Analyse en cours</p>
          <h3 class="analyzing-title"><span id="analyzingTitle">${analyzingTitle(mode, stepIndex)}</span><span class="title-dots" aria-hidden="true"></span></h3>
          <ul class="analyze-steps">
            ${labels.map((label, i) => `<li class="${i < stepIndex ? 'done' : i === stepIndex ? 'active' : ''}" data-step-index="${i}"><span class="step-dot">${icon('check', 11, '', 3)}</span><span class="step-label">${label}</span></li>`).join('')}
          </ul>
        </div>
      </div>
    </div>`;
}

function sideStackHTML() {
  const stats = collectionStats();
  const recent = [...store.items].sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt)).slice(0, 4);
  const stack = [];
  for (const item of recent) {
    if (!stack.some(c => c.id === item.card.id)) stack.push(item.card);
    if (stack.length === 3) break;
  }
  const gotoCollection = `<button type="button" class="btn btn-dark snap-btn" data-action="nav" data-view="collection">Voir ma collection ${icon('arrowRight', 17)}</button>`;
  let snap;
  if (!stats.totalCards) {
    snap = `
      <div class="snap-card no-stack">
        <div class="snap-top"><span class="snap-label">${icon('layers', 14)} Votre collection</span><span class="snap-local">${icon('shield', 11)} Locale</span></div>
        <div class="snap-main"><div class="snap-caption">Valeur estimée</div><div class="snap-value">0 €</div><div class="snap-delta">Votre première carte lancera le compteur.</div></div>
        <div class="snap-stats"><div><b>0</b><span>carte</span></div><div><b>0</b><span>brute</span></div><div><b>0</b><span>gradée</span></div></div>
        ${gotoCollection}
      </div>`;
  } else {
    const gain = stats.gain;
    const gainHTML = stats.pricedInvested && gain !== null
      ? `<span class="delta-pill ${gain < 0 ? 'down' : ''}">${icon(gain < 0 ? 'arrowDownRight' : 'arrowUpRight', 12)} ${fmtSignedEUR(gain)}</span><span>depuis l’achat</span>`
      : `<span>Suivez votre plus-value en ajoutant un prix d’achat.</span>`;
    snap = `
      <div class="snap-card ${stack.length ? '' : 'no-stack'}">
        <div class="snap-top"><span class="snap-label">${icon('layers', 14)} Votre collection</span><span class="snap-local">${icon('shield', 11)} Locale</span></div>
        ${stack.length ? `<div class="snap-stack" aria-hidden="true">${stack.map(card => `<img src="${esc(card.thumbUrl)}" data-fallback="${esc(card.imageUrl)}" alt="">`).join('')}</div>` : ''}
        <div class="snap-main">
          <div class="snap-caption">Valeur estimée</div>
          <div class="snap-value">${fmtEUR(stats.totalValue, true)}</div>
          <div class="snap-delta">${gainHTML}</div>
        </div>
        <div class="snap-stats">
          <div><b>${stats.totalCards}</b><span>carte${stats.totalCards > 1 ? 's' : ''}</span></div>
          <div><b>${stats.rawCards}</b><span>brute${stats.rawCards > 1 ? 's' : ''}</span></div>
          <div><b>${stats.gradedCards}</b><span>gradée${stats.gradedCards > 1 ? 's' : ''}</span></div>
        </div>
        ${gotoCollection}
      </div>`;
  }

  const recentHTML = recent.length
    ? recent.map(item => {
        const value = itemValue(item);
        return `
          <button type="button" class="recent-item" data-action="open-detail" data-key="${esc(item.key)}" aria-label="Voir ${esc(item.card.name)}">
            <span class="recent-thumb tone-${hashString(item.card.id) % 5}"><img src="${esc(item.card.thumbUrl)}" data-fallback="${esc(item.card.imageUrl)}" alt=""></span>
            <span class="recent-info">
              <span class="recent-name">${esc(item.card.name)}</span>
              <span class="recent-meta">${esc(modeBadge(item))} · ${esc(relativeTime(item.addedAt))}</span>
            </span>
            <span class="recent-value"><b>${fmtEUR(value, value >= 1000)}</b><small>${item.mode === 'graded' ? 'estimé' : 'cote brute'}</small></span>
          </button>`;
      }).join('')
    : `<p class="recent-empty">Vos prochaines trouvailles apparaîtront ici, avec leur cote.</p>`;

  return `
    ${snap}
    <div class="recent-card">
      <div class="recent-head"><h3>Derniers ajouts</h3><button type="button" class="link-btn" data-action="nav" data-view="collection">Tout voir ${icon('chevronRight', 13)}</button></div>
      <div class="recent-list">${recentHTML}</div>
    </div>
    <div class="trust-row">
      <div class="trust-item">${icon('shield', 16)} Photos traitées sur votre appareil</div>
      <div class="trust-item">${icon('refresh', 15)} Cotes Cardmarket en direct</div>
    </div>`;
}

export function scannerViewHTML(state) {
  const s = state.scanner;
  const isCamera = s.status === 'camera' || s.status === 'starting';
  const isAnalyzing = s.status === 'analyzing';
  const mode = state.mode;
  const stage = isAnalyzing ? stageAnalyzingHTML(s, mode) : isCamera ? stageCameraHTML(s) : stageIdleHTML(mode);

  let controls = '';
  if (isAnalyzing) {
    controls = `<div class="auto-note">${icon('shield', 14)} Analyse locale — votre photo reste sur cet appareil.</div>`;
  } else if (isCamera) {
    const starting = s.status === 'starting';
    controls = `
      <div class="camera-controls">
        <button type="button" class="btn btn-ghost-dark btn-lg btn-stop" data-action="stop-camera">${icon('x', 17)} Arrêter</button>
        <button type="button" class="btn btn-primary btn-lg btn-capture" data-action="capture" ${starting ? 'disabled' : ''}>${starting ? icon('loader', 18, 'spin') : icon('camera', 18)} ${starting ? 'Initialisation…' : 'Capturer maintenant'}</button>
      </div>
      <div class="auto-note">${icon('zap', 14)} Scan automatique activé — pas besoin d’appuyer.</div>`;
  } else {
    controls = `
      <div class="scan-actions">
        <button type="button" class="btn btn-primary btn-lg" data-action="start-camera">${icon('camera', 19)} Ouvrir la caméra</button>
        <button type="button" class="btn btn-ghost-dark btn-lg" data-action="pick-file">${icon('upload', 18)} Importer une photo</button>
      </div>`;
  }

  const cameraError = s.error
    ? `<div class="camera-error" role="alert">${icon('circleAlert', 18)}<div><b>Caméra indisponible.</b> ${esc(s.error)}</div></div>`
    : '';
  const samples = !isCamera && !isAnalyzing
    ? `<div class="sample-row"><span>Essayer avec un exemple :</span>${SCAN_SAMPLES.map(sample => `<button type="button" class="sample-chip" data-action="sample" data-sample="${sample.id}"><img src="${sample.image}" alt="">${sample.label}</button>`).join('')}</div>`
    : '';

  return `
    <section class="view view-scanner" aria-labelledby="scannerTitle">
      <div class="page-head">
        <div>
          <p class="eyebrow"><span class="dot"></span> Scanner · 1 geste</p>
          <h1 class="page-title" id="scannerTitle">Visez. Scannez. <span class="hl">C’est ajouté.</span></h1>
          <p class="lede">Une photo suffit : on reconnaît la carte, on récupère sa cote et elle rejoint votre collection. Brute ou gradée, même combat.</p>
        </div>
        <div class="head-side">
          ${modeSwitchHTML(mode)}
          <p class="mode-hint">${icon(mode === 'graded' ? 'gem' : 'zap', 13)} ${MODE_COPY[mode].hint}</p>
        </div>
      </div>
      <div class="scanner-grid">
        <div class="scan-panel ${isCamera ? 'is-camera' : ''}" id="scanPanel">
          <div class="scan-panel-top">
            <span class="express-pill">${icon('zap', 13)} Scan express</span>
            <span class="top-note">${mode === 'graded' ? 'Boîtier + labellisation' : '1 photo = 1 carte'}</span>
          </div>
          ${stage}
          ${controls}
          ${cameraError}
          ${samples}
        </div>
        <aside class="side-stack" aria-label="Résumé de votre collection">
          ${sideStackHTML()}
        </aside>
      </div>
    </section>`;
}

/* ---------- Collection view ---------- */
function sortCollection(items, sort) {
  const list = [...items];
  if (sort === 'value') list.sort((a, b) => itemValue(b) * (b.quantity || 1) - itemValue(a) * (a.quantity || 1));
  else if (sort === 'name') list.sort((a, b) => a.card.name.localeCompare(b.card.name, 'fr'));
  else list.sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
  return list;
}

export function visibleCollection(state) {
  const { filter, query, sort } = state.filters;
  const q = query.trim().toLocaleLowerCase('fr');
  const items = store.items.filter(item => {
    if (filter === 'raw' && item.mode !== 'raw') return false;
    if (filter === 'graded' && item.mode !== 'graded') return false;
    if (!q) return true;
    const haystack = `${item.card.name} ${item.card.set.name} ${item.card.localId} ${item.mode === 'graded' ? modeBadge(item) : 'brute'}`.toLocaleLowerCase('fr');
    return haystack.includes(q);
  });
  return sortCollection(items, sort);
}

export function collectionCountQty(items) {
  return items.reduce((sum, item) => sum + (item.quantity || 1), 0);
}

function statsHTML(stats) {
  const gain = stats.gain;
  const gainPct = stats.gainPct;
  const heroSub = stats.pricedInvested && gain !== null
    ? `<span class="delta-pill ${gain < 0 ? 'down' : 'up'}">${icon(gain < 0 ? 'arrowDownRight' : 'arrowUpRight', 13)} ${fmtSignedEUR(gain)}</span><span>depuis l’achat</span>`
    : `<span>Ajoutez un prix d’achat pour suivre votre plus-value.</span>`;
  return `
    <div class="stats-grid">
      <div class="stat-card hero">
        <div class="stat-top"><span class="stat-label">Valeur estimée</span><span class="stat-ico">${icon('trending', 17)}</span></div>
        <div class="stat-value">${fmtEUR(stats.totalValue, true)}</div>
        <div class="stat-sub">${heroSub}</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Cartes</span><span class="stat-ico">${icon('layers', 17)}</span></div>
        <div class="stat-value">${stats.totalCards}</div>
        <div class="stat-sub">${stats.rawCards} brute${stats.rawCards > 1 ? 's' : ''} · ${stats.gradedCards} gradée${stats.gradedCards > 1 ? 's' : ''}</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Investi</span><span class="stat-ico">${icon('wallet', 17)}</span></div>
        <div class="stat-value">${stats.pricedInvested ? fmtEUR(stats.invested, true) : '—'}</div>
        <div class="stat-sub">${stats.pricedInvested ? `Sur ${stats.investedItems} carte${stats.investedItems > 1 ? 's' : ''} avec prix d’achat` : 'Aucun prix d’achat renseigné'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Plus-value</span><span class="stat-ico">${icon('chart', 17)}</span></div>
        <div class="stat-value ${gain !== null && gain < 0 ? 'neg' : ''}">${gain !== null ? fmtSignedEUR(gain) : '—'}</div>
        <div class="stat-sub">${gainPct !== null ? `<span class="${gainPct >= 0 ? 'up' : 'down'}">${fmtPct(gainPct)}</span> latente` : 'Ajoutez un prix d’achat pour la calculer'}</div>
      </div>
    </div>`;
}

function collectionCardHTML(item) {
  const c = item.card;
  const graded = item.mode === 'graded';
  const conf = graded ? GRADING[item.grading?.company] || GRADING.PSA : null;
  const value = itemValue(item);
  const buy = item.purchasePrice;
  const gain = buy !== null && buy !== undefined ? value - buy : null;
  const qty = item.quantity || 1;
  const badge = graded
    ? `<span class="badge badge-graded"><span class="grade-dot" style="background:${conf.color}"></span>${esc(modeBadge(item))}</span>`
    : `<span class="badge badge-raw">Brute</span>`;
  const gainHTML = gain !== null
    ? `<span class="gain-chip ${gain < 0 ? 'down' : gain > 0 ? '' : 'neutral'}" title="Plus-value latente par rapport au prix d’achat">${icon(gain < 0 ? 'arrowDownRight' : 'arrowUpRight', 11)} ${fmtSignedEUR(gain)}</span>`
    : `<span class="gain-chip neutral">${graded ? 'Estimation' : 'Cote brute'}</span>`;
  return `
    <button type="button" class="poke-card" data-action="open-detail" data-key="${esc(item.key)}" aria-label="${esc(c.name)}, ${esc(modeBadge(item))}, ${fmtEUR(value, value >= 1000)}">
      <div class="poke-card-media tone-${hashString(c.id) % 5}">
        <span class="poke-card-badges">${badge}</span>
        ${qty > 1 ? `<span class="poke-card-qty">×${qty}</span>` : ''}
        <img src="${esc(c.thumbUrl)}" data-fallback="${esc(c.imageUrl)}" alt="" loading="lazy" decoding="async">
      </div>
      <div class="poke-card-info">
        <div class="poke-title-row"><span class="poke-name">${esc(c.name)}</span><span class="poke-price">${fmtEUR(value, value >= 1000)}</span></div>
        <p class="poke-meta">${esc(c.set.name)} · ${esc(c.localId)}/${c.set.official || c.set.total || '—'}</p>
        <div class="poke-foot">
          <span class="type-tag" ${graded ? `style="--grade-color:${conf.color}"` : ''}><span class="grade-dot"></span>${graded ? 'Gradée' : 'Brute'}</span>
          ${gainHTML}
        </div>
      </div>
    </button>`;
}

export function collectionResultsHTML(state) {
  const items = visibleCollection(state);
  if (!items.length) {
    if (!store.items.length) {
      return `
        <div class="empty-state">
          <div class="empty-art" aria-hidden="true"><span class="ghost-card left"></span><span class="ghost-card right"></span><span class="ghost-card center">${icon('plus', 24)}</span></div>
          <h3>Votre collection n’attend que vous.</h3>
          <p>Scannez votre première carte : en quelques secondes, elle rejoint votre collection avec sa cote brute ou gradée.</p>
          <button type="button" class="btn btn-primary btn-lg" data-action="nav" data-view="scanner">${icon('scan', 18)} Scanner ma première carte</button>
        </div>`;
    }
    return `
      <div class="empty-state">
        <div class="empty-art" aria-hidden="true"><span class="ghost-card left"></span><span class="ghost-card right"></span><span class="ghost-card center">${icon('search', 24)}</span></div>
        <h3>Aucune carte ne correspond.</h3>
        <p>Essayez un autre filtre ou une recherche plus courte.</p>
        <button type="button" class="btn btn-ghost" data-action="collection-reset">Réinitialiser les filtres</button>
      </div>`;
  }
  const hasSeed = Object.keys(SEED_KEYS).some(key => store.items.some(item => item.key === key));
  return `
    <div class="poke-grid">${items.map(collectionCardHTML).join('')}</div>
    ${hasSeed ? `<p class="seed-note">${icon('info', 14)} Collection d’exemple incluse : retirez ses cartes depuis leur fiche pour partir de zéro.</p>` : ''}`;
}

const SEED_KEYS = {
  'base1-4|graded|BGS|8.5': true,
  'sv03.5-151|raw': true,
  'swsh4-44|graded|PSA|10': true,
  'sv03.5-006|raw': true,
};

export function collectionCountLabel(state) {
  const n = collectionCountQty(visibleCollection(state));
  return `<b>${n}</b> carte${n > 1 ? 's' : ''} affichée${n > 1 ? 's' : ''}`;
}

export function collectionViewHTML(state) {
  const stats = collectionStats();
  const { filter, query, sort } = state.filters;
  const tab = (value, label, count) => `<button type="button" class="filter-tab ${filter === value ? 'active' : ''}" data-action="collection-filter" data-filter="${value}">${label}<span class="tab-count">${count}</span></button>`;
  return `
    <section class="view view-collection" aria-labelledby="collectionTitle">
      <div class="page-head">
        <div>
          <p class="eyebrow"><span class="dot"></span> Ma collection</p>
          <h1 class="page-title" id="collectionTitle">Votre trésor, <span class="hl">bien rangé.</span></h1>
          <p class="lede">Toutes vos cartes au même endroit, avec leur cote à jour. Brutes, gradées, achetées ou trouvées : chaque pépite compte.</p>
        </div>
        <div class="head-side">
          <button type="button" class="btn btn-primary btn-lg" data-action="nav" data-view="scanner">${icon('scan', 18)} Scanner une carte</button>
        </div>
      </div>
      ${statsHTML(stats)}
      <div class="collection-toolbar">
        <div class="filter-tabs" role="tablist" aria-label="Filtrer la collection">
          ${tab('all', 'Toutes', stats.totalCards)}
          ${tab('raw', 'Brutes', stats.rawCards)}
          ${tab('graded', 'Gradées', stats.gradedCards)}
        </div>
        <div class="toolbar-right">
          <label class="search-field">${icon('search', 17)}<input id="collectionSearch" type="search" placeholder="Rechercher une carte…" value="${esc(query)}" aria-label="Rechercher dans ma collection" autocomplete="off"></label>
          <label class="select-field">
            <select id="collectionSort" aria-label="Trier la collection">
              <option value="recent" ${sort === 'recent' ? 'selected' : ''}>Ajouts récents</option>
              <option value="value" ${sort === 'value' ? 'selected' : ''}>Valeur décroissante</option>
              <option value="name" ${sort === 'name' ? 'selected' : ''}>Nom A → Z</option>
            </select>${icon('chevronDown', 15)}
          </label>
          <span class="result-count" id="collectionCount">${collectionCountLabel(state)}</span>
        </div>
      </div>
      <div id="collectionResults">${collectionResultsHTML(state)}</div>
    </section>`;
}

/* ---------- Marché view ---------- */
function trendChipHTML(card) {
  const pct = rawTrendPct(card);
  if (pct === null) return '<span class="trend-chip flat">30 j : —</span>';
  if (Math.abs(pct) < 0.05) return '<span class="trend-chip flat">stable</span>';
  return `<span class="trend-chip ${pct < 0 ? 'down' : ''}">${icon(pct < 0 ? 'arrowDownRight' : 'arrowUpRight', 11)} ${fmtPct(pct)}</span>`;
}

export function ownedQuantity(cardId) {
  return store.items.filter(item => item.card.id === cardId).reduce((sum, item) => sum + (item.quantity || 1), 0);
}

function marketCardHTML(card) {
  const owned = ownedQuantity(card.id);
  const value = card.rawPrice;
  return `
    <article class="market-card ${owned ? 'is-owned' : ''}">
      <button type="button" class="market-main" data-action="open-market" data-id="${esc(card.id)}" aria-label="Voir la cote de ${esc(card.name)}">
        <div class="poke-card-media tone-${hashString(card.id) % 5}">
          ${owned ? `<span class="badge badge-soft media-badge">Déjà ×${owned}</span>` : ''}
          <img src="${esc(card.thumbUrl)}" data-fallback="${esc(card.imageUrl)}" alt="" loading="lazy" decoding="async">
        </div>
        <div class="market-info">
          <div class="market-name-row"><span class="market-name">${esc(card.name)}</span><span class="market-price">${value > 0 ? fmtEUR(value, value >= 1000) : '—'}</span></div>
          <div class="market-sub"><span class="market-meta">${esc(card.set.name)} · ${esc(card.localId)}/${card.set.official || '—'}</span>${trendChipHTML(card)}</div>
        </div>
      </button>
      <button type="button" class="market-add" data-action="add-card" data-id="${esc(card.id)}">${icon('plus', 15)} ${owned ? 'Ajouter un exemplaire' : 'Ajouter à ma collection'}</button>
    </article>`;
}

function skeletonGridHTML(count = 8) {
  return `<div class="market-grid">${Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true"><div class="skeleton skeleton-media"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div><div class="skeleton skeleton-btn"></div></div>`).join('')}</div>`;
}

export function marketResultsHTML(market) {
  const loading = market.loading;
  const isSearch = market.mode === 'search';
  const heading = isSearch ? (loading ? `Recherche pour « ${esc(market.query)} »` : market.error ? 'Le marché ne répond pas' : `Résultats pour « ${esc(market.query)} »`) : 'Sélection du moment';
  const sub = isSearch
    ? (loading ? 'On parcourt le catalogue et on récupère les cotes…' : market.error ? 'Vérifiez votre connexion puis réessayez.' : `${market.results.length} carte${market.results.length > 1 ? 's' : ''} trouvée${market.results.length > 1 ? 's' : ''} · cotes Cardmarket en euros`)
    : 'Des classiques et des pépites récentes, avec leur cote Cardmarket.';
  const side = loading
    ? `<span class="market-loading-note">${icon('loader', 14, 'spin')} Recherche en cours…</span>`
    : isSearch && !market.error ? `<span>${market.results.length} résultat${market.results.length > 1 ? 's' : ''}</span>` : `<span>${icon('refresh', 13)} Cotes en direct</span>`;

  let body;
  if (loading) {
    body = skeletonGridHTML();
  } else if (market.error) {
    body = `<div class="market-error">${icon('wifiOff', 18)}<span>${esc(market.error)}</span><button type="button" class="btn btn-white" data-action="market-retry">${icon('refresh', 15)} Réessayer</button></div>`;
  } else if (!market.results.length) {
    body = `
      <div class="empty-state">
        <div class="empty-art" aria-hidden="true"><span class="ghost-card left"></span><span class="ghost-card right"></span><span class="ghost-card center">${icon('search', 24)}</span></div>
        <h3>Aucune carte trouvée.</h3>
        <p>Vérifiez l’orthographe ou essayez un nom plus court, par exemple « Dracaufeu » ou « Pikachu ».</p>
        <button type="button" class="btn btn-ghost" data-action="market-clear">${icon('x', 16)} Effacer la recherche</button>
      </div>`;
  } else {
    body = `<div class="market-grid">${market.results.map(marketCardHTML).join('')}</div>`;
  }

  return `
    <div class="market-section-head">
      <div><h2 id="marketHeading">${heading}</h2><p>${sub}</p></div>
      <div class="market-section-side">${side}</div>
    </div>
    ${body}
    <p class="market-disclaimer">${icon('info', 14)} Cotes brutes fournies par Cardmarket via TCGdex, en euros et à titre indicatif. Les estimations de cartes gradées sont calculées automatiquement et ne remplacent pas une vente réelle.</p>`;
}

export function marketViewHTML(state) {
  const market = state.market;
  const suggestions = ['Pikachu VMAX', 'Dracaufeu-ex', 'Mew-ex', 'Noctali-ex'];
  return `
    <section class="view view-market" aria-labelledby="marketTitle">
      <div class="page-head market-head">
        <div>
          <p class="eyebrow"><span class="dot"></span> Marché</p>
          <h1 class="page-title" id="marketTitle">La cote, <span class="hl">sans jargon.</span></h1>
          <p class="lede">Cherchez une carte, comparez les prix et ajoutez-la à votre collection en un tap. Les cotes brutes viennent de Cardmarket ; les estimations gradées sont calculées pour vous.</p>
        </div>
        <div class="head-side"><span class="market-badge"><span class="live-dot"></span>Cotes Cardmarket · EUR</span></div>
      </div>
      <form class="market-search" data-form="market-search" role="search" autocomplete="off">
        <div class="market-search-box">
          ${icon('search', 22)}
          <input id="marketSearch" type="search" placeholder="Dracaufeu, Pikachu VMAX, Mew-ex…" value="${esc(market.input || '')}" aria-label="Rechercher une carte sur le marché" enterkeyhint="search">
          <button type="button" class="market-search-clear" id="marketClear" data-action="market-clear" aria-label="Effacer la recherche" ${market.input ? '' : 'hidden'}>${icon('x', 16)}</button>
          <button type="submit" class="btn btn-primary market-search-btn">${icon('search', 17)}<span class="btn-label">Chercher</span></button>
        </div>
        <div class="market-suggestions"><span>Essayez :</span>${suggestions.map(q => `<button type="button" class="suggestion-chip" data-action="market-suggest" data-query="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      </form>
      <div id="marketResults" aria-live="polite">${marketResultsHTML(market)}</div>
    </section>`;
}
