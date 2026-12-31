export const API_BASE = 'https://api.tcgdex.net/v2/fr';
export const APP_NAME = 'Pokéfolio';

export const GRADING = {
  PSA: {
    label: 'PSA',
    long: 'Professional Sports Authenticator',
    color: '#C9202F',
    floor: 20,
    grades: [
      { value: '10', label: 'Gem Mint', mult: 4.2 },
      { value: '9', label: 'Mint', mult: 1.45 },
      { value: '8', label: 'NM-MT', mult: 1.12 },
      { value: '7', label: 'Near Mint', mult: 0.95 },
      { value: '6', label: 'EX-MT', mult: 0.8 },
    ],
  },
  BGS: {
    label: 'BGS',
    long: 'Beckett Grading Services',
    color: '#3157C8',
    floor: 18,
    grades: [
      { value: '10', label: 'Pristine', mult: 5.2 },
      { value: '9.5', label: 'Gem Mint', mult: 2.35 },
      { value: '9', label: 'Mint', mult: 1.5 },
      { value: '8.5', label: 'NM-MT+', mult: 1.22 },
      { value: '8', label: 'NM-MT', mult: 1.05 },
    ],
  },
  CGC: {
    label: 'CGC',
    long: 'Certified Guaranty Company',
    color: '#0B8F7C',
    floor: 16,
    grades: [
      { value: '10', label: 'Gem Mint', mult: 3.8 },
      { value: '9.5', label: 'Mint+', mult: 1.95 },
      { value: '9', label: 'Mint', mult: 1.35 },
      { value: '8.5', label: 'NM-MT+', mult: 1.12 },
      { value: '8', label: 'NM-MT', mult: 1 },
    ],
  },
  SGC: {
    label: 'SGC',
    long: 'Sportscard Guaranty',
    color: '#6D3AD6',
    floor: 15,
    grades: [
      { value: '10', label: 'Gem Mint', mult: 3.5 },
      { value: '9.5', label: 'Mint+', mult: 1.85 },
      { value: '9', label: 'Mint', mult: 1.28 },
      { value: '8.5', label: 'NM-MT+', mult: 1.08 },
      { value: '8', label: 'NM-MT', mult: 0.98 },
    ],
  },
  TAG: {
    label: 'TAG',
    long: 'TAG Grading',
    color: '#1A2233',
    floor: 14,
    grades: [
      { value: '10', label: 'Pristine 10', mult: 3.3 },
      { value: '9.5', label: 'Gem Mint', mult: 1.7 },
      { value: '9', label: 'Mint', mult: 1.2 },
      { value: '8.5', label: 'NM-MT+', mult: 1.05 },
      { value: '8', label: 'NM-MT', mult: 0.95 },
    ],
  },
};

export const GRADE_FLOOR_FACTOR = {
  '10': 1,
  '9.5': 0.75,
  '9': 0.5,
  '8.5': 0.36,
  '8': 0.28,
  '7': 0.22,
  '6': 0.18,
};

export const TIER_BOOST = [
  { max: 2, boost: 1.9 },
  { max: 15, boost: 1.55 },
  { max: 80, boost: 1.18 },
  { max: 250, boost: 1.06 },
  { max: Infinity, boost: 1 },
];

export const MODE_COPY = {
  raw: {
    label: 'Carte brute',
    short: 'Brute',
    hint: 'La cote Cardmarket s’affiche automatiquement.',
    stepLabel: 'la cote brute',
  },
  graded: {
    label: 'Carte gradée',
    short: 'Gradée',
    hint: 'Choisissez la société et la note : l’estimation gradée s’ajoute au prix brut.',
    stepLabel: 'l’estimation gradée',
  },
};

export const SCAN_SAMPLES = [
  { id: 'swsh4-44', label: 'Pikachu VMAX', image: './assets/cards/swsh4-44.webp' },
  { id: 'sv03.5-199', label: 'Dracaufeu-ex', image: './assets/cards/sv03.5-199.webp' },
];

export const FEATURED_ORDER = [
  'swsh4-44',
  'sv03.5-006',
  'sv03.5-199',
  'sv03.5-151',
  'base1-4',
  'sv04.5-217',
  'sv03.5-197',
  'sv08.5-161',
];

// Mots trop fréquents dans le texte OCR pour servir de requête de recherche.
export const OCR_STOPWORDS = new Set([
  'evolution', 'pokemon', 'attaque', 'attaquez', 'votre', 'votre', 'cette', 'dans', 'pour', 'vous',
  'avec', 'les', 'des', 'une', 'que', 'qui', 'sur', 'pas', 'est', 'sont', 'mais', 'plus', 'par',
  'ses', 'son', 'sa', 'au', 'aux', 'du', 'de', 'la', 'le', 'et', 'en', 'un', 'il', 'elle', 'on',
  'peut', 'être', 'etre', 'tout', 'tous', 'toute', 'toutes', 'carte', 'cartes', 'degats', 'dégâts',
  'energie', 'énergie', 'faiblesse', 'resistance', 'résistance', 'retraite', 'regle', 'règle',
  'niveau', 'base', 'stage', 'basic', 'mint', 'gem', 'pristine', 'grading', 'cert', 'certification',
  'illust', 'illus', 'illu', 'nintendo', 'creatures', 'game', 'freak', 'wizards', 'the', 'and', 'with',
  'this', 'that', 'from', 'your', 'during', 'turn', 'card', 'cards', 'attack', 'energy', 'weakness',
  'resistance', 'retreat', 'rule', 'evolves', 'place', 'pokemon', 'trainer', 'item', 'supporter',
  'stadium', 'tool', 'basic', 'stage', 'hp', 'vol', 'niv', 'no', 'x2', 'x4',
]);
