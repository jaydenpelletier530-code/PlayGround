import { GRADING, MODE_COPY } from './data.js';
import { icon } from './icons.js';
import {
  cardSubtitle, esc, estimateGraded, fmtDateLong, fmtEUR, fmtPct, fmtSignedEUR,
  hashString, itemKey, itemValue, modeBadge, rawTrendPct, store,
} from './store.js';

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

export function effectiveCard(ctx) {
  const card = ctx.card || null;
  const company = ctx.mode === 'graded' ? (GRADING[ctx.company] ? ctx.company : 'PSA') : null;
  const grade = company
    ? (GRADING[company].grades.some(g => g.value === String(ctx.grade)) ? String(ctx.grade) : GRADING[company].grades[0].value)
    : null;
  const estimate = card && company ? estimateGraded(card.rawPrice, company, grade) : null;
  const value = card ? (ctx.mode === 'graded' ? estimate.value : card.rawPrice) : 0;
  const key = card ? itemKey(card.id, ctx.mode, company, grade) : null;
  const existing = key ? store.find(key) : null;
  return { card, company, grade, estimate, value, key, existing, conf: company ? GRADING[company] : null };
}

function trendPill(card) {
  const pct = rawTrendPct(card);
  if (pct === null) return '';
  const dir = pct < 0 ? 'down' : 'up';
  return `<span class="delta-pill ${dir}">${icon(pct < 0 ? 'arrowDownRight' : 'arrowUpRight', 12)} ${fmtPct(pct)}</span>`;
}

export function priceLabelFor(card, value) {
  if (!card) return '—';
  if (!(card.rawPrice > 0)) return 'Prix non coté';
  return fmtEUR(value, value >= 1000);
}

/* ------------------------------------------------------------------ */
/*  Scan result — visuel                                                */
/* ------------------------------------------------------------------ */

function resultVisualHTML(ctx) {
  const card = ctx.card;
  const photo = ctx.previewUrl || (card ? card.imageUrl : './assets/icons/card-placeholder.svg');
  const bg = card ? card.imageUrl : photo;
  const matchLabel = card
    ? (ctx.confidence !== null && ctx.confidence !== undefined
      ? `Correspondance ${ctx.confidence} %`
      : 'Carte choisie manuellement')
    : 'Photo analysée';
  const source = ctx.source === 'camera' ? 'Capture caméra' : ctx.source === 'sample' ? 'Exemple' : ctx.source === 'market' ? 'Catalogue' : 'Votre photo';
  const check = card && (ctx.confidence === null || ctx.confidence >= 70);
  return `
    <div class="sheet-visual">
      <img class="sheet-bg" src="${esc(bg)}" alt="" aria-hidden="true">
      <span class="sheet-glow" aria-hidden="true"></span>
      <span class="sheet-source-tag">${source}</span>
      ${card ? `<img class="sheet-photo" src="${esc(photo)}" data-fallback="${esc(card.imageUrl)}" alt="Photo de la carte ${esc(card.name)}">` : `<div class="sheet-failed-art">${icon('scan', 42)}<span>Analyse terminée</span></div>`}
      <span class="sheet-match">${check ? `<span class="match-check">${icon('check', 12, '', 3)}</span>` : icon('search', 15)} ${matchLabel}</span>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Scan result — recherche manuelle                                    */
/* ------------------------------------------------------------------ */

export function manualResultsHTML(ctx) {
  if (ctx.manualLoading) {
    return `<div class="manual-state">${icon('loader', 18, 'spin')} Recherche dans le catalogue…</div>`;
  }
  if (ctx.manualError) {
    return `<div class="manual-state error">${icon('wifiOff', 17)} ${esc(ctx.manualError)}</div>`;
  }
  if (ctx.manualResults && ctx.manualResults.length) {
    return ctx.manualResults.map(card => `
      <button type="button" class="manual-result" data-action="manual-pick" data-id="${esc(card.id)}">
        <span class="manual-thumb tone-${hashString(card.id) % 5}"><img src="${esc(card.thumbUrl)}" data-fallback="${esc(card.imageUrl)}" alt=""></span>
        <span class="manual-info"><b>${esc(card.name)}</b><small>${esc(cardSubtitle(card))} · ${esc(card.rarity)}</small></span>
        <span class="manual-price">${card.rawPrice > 0 ? fmtEUR(card.rawPrice, card.rawPrice >= 1000) : '—'}</span>
      </button>`).join('');
  }
  if (ctx.manualSearched) {
    return `
      <div class="manual-state">${icon('search', 17)} Aucune carte trouvée pour « ${esc(ctx.manualQuery)} ».</div>
      <div class="manual-hint">${icon('info', 14)}<span>Essayez le nom seul (sans « ex », « VMAX »…) ou vérifiez l’orthographe. Le catalogue couvre les cartes françaises et internationales.</span></div>`;
  }
  return `
    <div class="manual-hint">${icon('info', 14)}<span>Tapez le nom de la carte (ex. « Dracaufeu », « Pikachu VMAX », « Mew ») puis choisissez-la dans la liste.</span></div>`;
}

function manualPanelHTML(ctx) {
  const hasCard = Boolean(ctx.card);
  const title = ctx.scanFailure ? 'On n’a pas reconnu cette carte.' : 'Ce n’est pas la bonne carte ?';
  const text = ctx.scanFailure
    ? (ctx.failureText || 'Pas de souci : cherchez-la à la main, sa cote s’affichera comme pour un scan réussi.')
    : 'Recherchez-la par son nom dans le catalogue : on récupère sa cote et vous pouvez l’ajouter.';
  return `
    <div class="manual-panel">
      <div class="manual-head">
        <p class="sheet-eyebrow">Recherche manuelle</p>
        <h2 id="sheetTitle">${title}</h2>
        <p>${esc(text)}</p>
      </div>
      <label class="manual-search">
        ${icon('search', 19)}
        <input id="manualSearch" type="search" placeholder="Nom de la carte…" value="${esc(ctx.manualQuery || '')}" aria-label="Rechercher une carte par nom" autocomplete="off" enterkeyhint="search">
      </label>
      <div class="manual-results" id="manualResults">${manualResultsHTML(ctx)}</div>
      ${hasCard ? `<button type="button" class="manual-back" data-action="manual-back">${icon('arrowLeft', 14)} Revenir au résultat du scan</button>` : `<p class="manual-hint">${icon('shield', 14)}<span>Astuce : pour un scan automatisé réussi, posez la carte à plat, bien éclairée, sans reflet.</span></p>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Scan result — fiche                                                 */
/* ------------------------------------------------------------------ */

function gradingControlsHTML(ctx, eff) {
  if (ctx.mode !== 'graded') return '';
  const conf = eff.conf;
  return `
    <div class="grading-controls">
      <div class="control-row">
        <span class="control-label">Société de gradation</span>
        <div class="chip-row">
          ${Object.entries(GRADING).map(([key, c]) => `
            <button type="button" class="company-chip ${key === eff.company ? 'active' : ''}" data-action="sheet-company" data-company="${key}" aria-pressed="${key === eff.company}">
              <span class="grade-dot" style="--grade-color:${c.color}"></span>${c.label}
            </button>`).join('')}
        </div>
      </div>
      <div class="control-row">
        <span class="control-label">Note du boîtier</span>
        <div class="chip-row">
          ${conf.grades.map(g => `
            <button type="button" class="grade-chip ${g.value === eff.grade ? 'active' : ''}" data-action="sheet-grade" data-grade="${g.value}" aria-pressed="${g.value === eff.grade}">
              <b>${g.value}</b><small>${esc(g.label)}</small>
            </button>`).join('')}
        </div>
      </div>
    </div>`;
}

function resultBodyHTML(ctx, eff) {
  const card = eff.card;
  const graded = ctx.mode === 'graded';
  const value = eff.value;
  const pct = rawTrendPct(card);
  const rawValue = card.rawPrice;
  const candidates = (ctx.candidates || []).filter(c => c.id !== card.id).slice(0, 3);
  const conf = ctx.confidence;
  const confPill = conf !== null && conf !== undefined
    ? `<span class="conf-pill ${conf < 70 ? 'low' : ''}">${icon(conf >= 70 ? 'sparkles' : 'info', 11)} ${conf} % de correspondance</span>`
    : (ctx.manualPick ? `<span class="conf-pill low">${icon('check', 11)} Choix manuel</span>` : '');

  let priceBlock;
  if (graded) {
    const est = eff.estimate;
    priceBlock = `
      <div class="sheet-price is-graded" id="sheetPrice">
        <div class="price-main">
          <span class="price-kicker">${icon('gem', 13)} Estimation ${esc(est.label)}</span>
          <div class="price-big" id="sheetPriceValue">${priceLabelFor(card, value)}</div>
          <div class="price-range" id="sheetPriceRange">Fourchette ${fmtEUR(est.low, est.low >= 1000)} – ${fmtEUR(est.high, est.high >= 1000)} · ${est.gradeLabel}${rawValue > 0 ? ` · multiplicateur ×${est.mult.toFixed(2).replace('.', ',')}` : ''}</div>
        </div>
        <div class="price-side">
          <span class="side-label">Cote brute de référence</span>
          <span class="side-raw">${priceLabelFor(card, rawValue)}</span>
          ${trendPill(card) || '<span class="price-source">Cardmarket · EUR</span>'}
        </div>
      </div>`;
  } else {
    const meta = card.priceMeta || {};
    const low = meta.low, avg30 = meta.avg30, avg1 = meta.avg1;
    const rangeBits = [];
    if (low) rangeBits.push(`Plus bas ${fmtEUR(low, low >= 1000)}`);
    if (avg30) rangeBits.push(`Moy. 30 j ${fmtEUR(avg30, avg30 >= 1000)}`);
    if (avg1) rangeBits.push(`Dernier ${fmtEUR(avg1, avg1 >= 1000)}`);
    priceBlock = `
      <div class="sheet-price" id="sheetPrice">
        <div class="price-main">
          <span class="price-kicker">${icon('tag', 13)} Cote brute · Cardmarket</span>
          <div class="price-big" id="sheetPriceValue">${priceLabelFor(card, value)}</div>
          <div class="price-range">${rangeBits.length ? rangeBits.join(' · ') : 'Cote indicative, faute de transactions récentes.'}</div>
        </div>
        <div class="price-side">
          ${pct !== null ? `${trendPill(card)}<span class="side-label">tendance 30 jours</span>` : '<span class="side-label">Cote brute</span>'}
          <span class="price-source">${esc(meta.source || 'Cardmarket')} · EUR</span>
        </div>
      </div>`;
  }

  const existing = eff.existing;
  const addLabel = existing
    ? `${icon('plus', 18)} Ajouter un exemplaire${existing.quantity > 1 ? ` (déjà ×${existing.quantity})` : ''}`
    : `${icon('plus', 18)} Ajouter à ma collection${card.rawPrice > 0 ? ` · ${fmtEUR(value, value >= 1000)}` : ''}`;

  const rawLow = card.priceMeta?.low;
  const metaLine = [cardSubtitle(card), card.rarity, rawLow ? `plus bas ${fmtEUR(rawLow, rawLow >= 1000)}` : ''].filter(Boolean).join(' · ');

  return `
    <div class="result-panel">
      <div class="sheet-head">
        <div class="sheet-eyebrow">
          <span>${ctx.source === 'sample' ? 'Exemple de démo' : ctx.source === 'market' ? 'Carte du catalogue' : 'Carte reconnue'}</span>
          ${confPill}
        </div>
        <h2 class="sheet-title" id="sheetTitle">${esc(card.name)}</h2>
        <p class="sheet-meta">${esc(metaLine)}</p>
        ${candidates.length ? `
          <div class="candidate-strip">
            <span class="candidate-label">Pas tout à fait ?</span>
            ${candidates.map(c => `
              <button type="button" class="candidate-chip" data-action="sheet-candidate" data-id="${esc(c.id)}" title="Choisir ${esc(c.name)} — ${esc(c.set.name)}">
                <img src="${esc(c.thumbUrl)}" data-fallback="${esc(c.imageUrl)}" alt="">${esc(c.name)}
              </button>`).join('')}
          </div>` : ''}
      </div>

      <div class="mini-mode" role="radiogroup" aria-label="Type de carte">
        <button type="button" class="mini-mode-btn ${!graded ? 'active' : ''}" role="radio" aria-checked="${!graded}" data-action="sheet-mode" data-mode="raw">${icon('image', 14)} ${MODE_COPY.raw.label}</button>
        <button type="button" class="mini-mode-btn ${graded ? 'active' : ''}" role="radio" aria-checked="${graded}" data-action="sheet-mode" data-mode="graded">${icon('gem', 14)} ${MODE_COPY.graded.label}</button>
      </div>

      ${priceBlock}
      ${gradingControlsHTML(ctx, eff)}

      <div class="field-row">
        <label class="field">
          <span class="field-label">Prix d’achat <span>facultatif</span></span>
          <span class="field-box"><span class="currency">€</span><input type="number" inputmode="decimal" min="0" step="0.01" placeholder="0,00" value="${ctx.purchase ?? ''}" data-sheet-field="purchase" aria-label="Prix d’achat en euros"></span>
        </label>
        ${graded ? `
          <label class="field">
            <span class="field-label">N° de certification <span>facultatif</span></span>
            <span class="field-box">${icon('shield', 16)}<input type="text" inputmode="text" maxlength="16" placeholder="Ex. 81234567" value="${esc(ctx.cert || '')}" data-sheet-field="cert" aria-label="Numéro de certification"></span>
          </label>` : `
          <div class="field sheet-tip-field">
            <span class="field-label">Cote</span>
            <span class="sheet-tip">${rawValue > 0 ? `Mise à jour ${fmtDateLong(card.priceMeta?.updated || '').toLowerCase()}` : 'Aucune cote disponible'}</span>
          </div>`}
      </div>

      <button type="button" class="btn btn-primary btn-lg btn-block sheet-add" data-action="sheet-add" id="sheetAdd">${addLabel}</button>
      <div class="sheet-foot">
        <button type="button" class="link-btn" data-action="sheet-manual">${icon('search', 14)} Ce n’est pas la bonne carte ?</button>
        <span class="safe-note">${icon('shield', 12)} Photo analysée sur votre appareil</span>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Overlay — résultat de scan                                          */
/* ------------------------------------------------------------------ */

export function resultOverlayHTML(ctx) {
  const eff = effectiveCard(ctx);
  const searching = Boolean(ctx.manual) || !ctx.card;
  return `
    <div class="overlay" data-overlay="result" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
      <div class="sheet-modal ${searching ? 'is-manual' : ''}">
        <button type="button" class="icon-btn sheet-close" data-action="close-overlay" aria-label="Fermer la fenêtre">${icon('x', 19)}</button>
        ${resultVisualHTML(ctx)}
        <div class="sheet-body">
          ${ctx.card && !ctx.manual ? resultBodyHTML(ctx, eff) : manualPanelHTML(ctx)}
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Fiche carte (collection)                                            */
/* ------------------------------------------------------------------ */

export function buildChart(card) {
  const meta = card.priceMeta || {};
  let values = [meta.avg30, meta.avg7, meta.trend, meta.avg1].map(v => (Number(v) > 0 ? Number(v) : null));
  if (values.every(v => v === null)) {
    values = [card.rawPrice, card.rawPrice].map(v => (Number(v) > 0 ? Number(v) : null));
  }
  const known = values.filter(v => v !== null);
  if (!known.length) return null;
  let last = known[0];
  values = values.map(v => { if (v === null) return last; last = v; return v; });
  const W = 360, H = 92, padX = 8, padTop = 12, padBottom = 14;
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(max - min, max * 0.08, 0.5);
  const pts = values.map((v, i) => {
    const x = padX + (i / Math.max(1, values.length - 1)) * (W - padX * 2);
    const y = padTop + (1 - (v - min) / span) * (H - padTop - padBottom);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]} ${H - padBottom} L${pts[0][0]} ${H - padBottom} Z`;
  const lastPt = pts[pts.length - 1];
  const labels = ['−30 j', '−7 j', 'Auj.', 'Dernier'];
  return `
    <div class="chart-card">
      <div class="chart-head"><h4>Tendance de la cote brute</h4><span>Cardmarket · EUR</span></div>
      <svg class="price-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de la cote sur 30 jours : ${fmtEUR(values[0], values[0] >= 1000)} à ${fmtEUR(values[values.length - 1], values[values.length - 1] >= 1000)}">
        <defs>
          <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#FFCF33" stop-opacity=".42"/>
            <stop offset="1" stop-color="#FFCF33" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${H - padBottom}" x2="${W - padX}" y2="${H - padBottom}" stroke="#E6E0D4" stroke-width="1" stroke-dasharray="3 4"/>
        <path d="${area}" fill="url(#chartFill)"/>
        <path d="${line}" fill="none" stroke="#10182B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts.map(([x, y], i) => i === pts.length - 1
          ? `<circle cx="${x}" cy="${y}" r="5" fill="#FFCF33" stroke="#10182B" stroke-width="2.4"/>`
          : `<circle cx="${x}" cy="${y}" r="2.6" fill="#10182B"/>`).join('')}
        <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="10" fill="none" stroke="#FFCF33" stroke-width="1.5" opacity=".6"/>
      </svg>
      <div class="chart-labels">${labels.map(l => `<span>${l}</span>`).join('')}</div>
    </div>`;
}

function detailEstimateHTML(item, card) {
  const graded = item.mode === 'graded';
  const company = graded ? (GRADING[item.grading?.company] ? item.grading.company : 'PSA') : 'PSA';
  const conf = GRADING[company];
  const activeGrade = graded ? String(item.grading?.grade || conf.grades[0].value) : null;
  return `
    <div class="est-block">
      <div class="est-head">
        <h4>${graded ? `Estimations ${conf.label} par note` : `Et si vous la gradiez ? · ${conf.label}`}</h4>
        <span>${graded ? 'Estimation indicative' : 'Estimation automatique'}</span>
      </div>
      <div class="est-grid">
        ${conf.grades.map(g => {
          const est = estimateGraded(card.rawPrice, company, g.value);
          return `<div class="est-cell ${g.value === activeGrade ? 'active' : ''}"><span>${conf.label} ${g.value}</span><b>${card.rawPrice > 0 ? fmtEUR(est.value, est.value >= 1000) : '—'}</b></div>`;
        }).join('')}
      </div>
    </div>`;
}

export function detailOverlayHTML(key) {
  const item = store.find(key);
  if (!item) return '';
  const card = item.card;
  const graded = item.mode === 'graded';
  const conf = graded ? (GRADING[item.grading?.company] || GRADING.PSA) : null;
  const value = itemValue(item);
  const qty = item.quantity || 1;
  const buy = item.purchasePrice;
  const gain = buy !== null && buy !== undefined ? value - buy : null;
  const rawMeta = card.priceMeta || {};
  const pct = rawTrendPct(card);
  const chart = buildChart(card);
  const badge = graded
    ? `<span class="badge badge-graded"><span class="grade-dot" style="background:${conf.color}"></span>${esc(modeBadge(item))}</span>`
    : `<span class="badge badge-raw">Brute</span>`;
  const updated = rawMeta.updated ? `Cote du ${fmtDateLong(rawMeta.updated).toLowerCase()}` : 'Cote indicative';

  return `
    <div class="overlay" data-overlay="detail" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
      <div class="detail-modal">
        <button type="button" class="icon-btn detail-close" data-action="close-overlay" aria-label="Fermer la fiche">${icon('x', 19)}</button>
        <div class="detail-visual tone-${hashString(card.id) % 5}">
          ${badge}
          <img src="${esc(card.imageUrl)}" data-fallback="${esc(card.thumbUrl)}" alt="${esc(card.name)}">
        </div>
        <div class="detail-body">
          <p class="detail-eyebrow">${graded ? `${esc(conf.long)} · gradée` : 'Carte brute · non gradée'}</p>
          <h2 class="detail-title" id="detailTitle">${esc(card.name)}</h2>
          <p class="detail-sub"><b>${esc(card.set.name)}</b> · ${esc(card.localId)}/${card.set.official || card.set.total || '—'} · ${esc(card.rarity)}</p>

          <div class="detail-price-grid ${graded ? '' : 'single'}">
            <div class="detail-price-card ${graded ? 'dark' : ''}">
              <span class="dp-kicker">${icon(graded ? 'gem' : 'tag', 12)} ${graded ? `Estimation ${esc(conf.label)} ${esc(item.grading?.grade || '')}` : 'Cote brute · Cardmarket'}</span>
              <div class="dp-value">${card.rawPrice > 0 || graded ? fmtEUR(value, value >= 1000) : '—'}</div>
              <div class="dp-sub">
                ${pct !== null ? `<span class="delta-pill ${pct < 0 ? 'down' : 'up'}">${icon(pct < 0 ? 'arrowDownRight' : 'arrowUpRight', 11)} ${fmtPct(pct)}</span>` : ''}
                <span>${graded ? `fourchette ${fmtEUR(item.gradingEstimate?.low || 0, (item.gradingEstimate?.low || 0) >= 1000)} – ${fmtEUR(item.gradingEstimate?.high || 0, (item.gradingEstimate?.high || 0) >= 1000)}` : `${esc(updated)}`}</span>
              </div>
            </div>
            ${graded ? `
              <div class="detail-price-card">
                <span class="dp-kicker">${icon('tag', 12)} Cote brute de référence</span>
                <div class="dp-value">${card.rawPrice > 0 ? fmtEUR(card.rawPrice, card.rawPrice >= 1000) : '—'}</div>
                <div class="dp-sub"><span>${esc(updated)}</span></div>
              </div>` : ''}
          </div>

          ${chart || ''}
          ${card.rawPrice > 0 ? detailEstimateHTML(item, card) : ''}

          <div class="owned-panel">
            <div class="owned-head">
              <span class="owned-title">${icon('circleCheck', 17)} Dans ma collection${graded && item.grading?.cert ? ` · cert. ${esc(item.grading.cert)}` : ''}</span>
              <span class="qty-stepper" role="group" aria-label="Quantité possédée">
                <button type="button" data-action="detail-dec" aria-label="Retirer un exemplaire">${icon('minus', 15)}</button>
                <b aria-live="polite">${qty}</b>
                <button type="button" data-action="detail-inc" aria-label="Ajouter un exemplaire">${icon('plus', 15)}</button>
              </span>
            </div>
            <div class="owned-grid">
              <label class="field">
                <span class="field-label">Prix d’achat <span>par carte</span></span>
                <span class="field-box"><span class="currency">€</span><input type="number" inputmode="decimal" min="0" step="0.01" placeholder="Non renseigné" value="${buy ?? ''}" data-detail-field="purchase" aria-label="Prix d’achat par carte"></span>
              </label>
              ${gain !== null ? `<div class="owned-gain ${gain < 0 ? 'down' : ''}">${icon(gain < 0 ? 'arrowDownRight' : 'arrowUpRight', 14)}<span><small>Plus-value par carte</small><b>${fmtSignedEUR(gain)}${buy > 0 ? ` · ${fmtPct((gain / buy) * 100)}` : ''}</b></span></div>` : ''}
              <button type="button" class="btn btn-danger-soft" data-action="detail-remove">${icon('trash', 15)} Retirer</button>
            </div>
          </div>

          <p class="detail-note">${icon('info', 13)} ${graded ? 'L’estimation gradée est calculée à partir de la cote brute et de la note ; elle reste indicative.' : 'La cote brute provient de Cardmarket via TCGdex.'} Dernière actualisation : ${esc(updated)}.</p>
        </div>
      </div>
    </div>`;
}
