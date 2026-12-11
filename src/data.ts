// Données fictives de la maquette (Nantes). À remplacer par l'API de l'équipe back.

export type Mode = 'bus' | 'tram' | 'velo'

export type Line = {
  code: string
  mode: Mode
  color: string
  name: string
}

export const LINES: Record<string, Line> = {
  T1: { code: 'T1', mode: 'tram', color: '#1B8A3A', name: 'François Mitterrand ↔ Ranzay' },
  T2: { code: 'T2', mode: 'tram', color: '#D7263D', name: 'Orvault Grand Val ↔ Beaujoire' },
  T3: { code: 'T3', mode: 'tram', color: '#1D5FBF', name: 'Marcel Paul ↔ Neustrie' },
  C4: { code: 'C4', mode: 'bus', color: '#B54708', name: 'Gare Sud ↔ Ranzay' },
  C6: { code: 'C6', mode: 'bus', color: '#1B8A3A', name: 'Hermeland ↔ Chantrerie' },
  C9: { code: 'C9', mode: 'bus', color: '#7A3FC4', name: 'Beaujoire ↔ Bouguenais' },
  '75': { code: '75', mode: 'bus', color: '#475467', name: 'Chantrerie ↔ Carquefou' },
  V1: { code: 'V1', mode: 'velo', color: '#0E7490', name: 'Station Bicloo Commerce' },
  V2: { code: 'V2', mode: 'velo', color: '#0E7490', name: 'Station Bicloo Chantrerie' },
}

export type Stop = {
  id: string
  name: string
  lines: string[]
  distance: string
  directions: { label: string; line: string; times: number[] }[]
  lastDeparture: string
  problem?: string
}

export const STOPS: Stop[] = [
  {
    id: 'chantrerie',
    name: 'Chantrerie',
    lines: ['C6', 'C4'],
    distance: '450 m',
    directions: [
      { label: 'Vers Hermeland', line: 'C6', times: [5, 12, 19] },
      { label: 'Vers Chantrerie', line: 'C6', times: [2, 9, 16] },
    ],
    lastDeparture: '3h00',
    problem: 'Arrêt « Gare Sud » supprimé jusqu’au 20 décembre',
  },
  {
    id: 'cirque',
    name: 'Place du Cirque',
    lines: ['C1', 'C4', '23'],
    distance: '1,2 km',
    directions: [
      { label: 'Vers Gare Sud', line: 'C4', times: [4, 14, 24] },
      { label: 'Vers Ranzay', line: 'C4', times: [7, 17, 27] },
    ],
    lastDeparture: '0h45',
  },
  {
    id: 'commerce',
    name: 'Commerce',
    lines: ['T1', 'T2'],
    distance: '120 m',
    directions: [
      { label: 'Vers Ranzay', line: 'T1', times: [2, 9, 16] },
      { label: 'Vers Beaujoire', line: 'T2', times: [5, 12, 19] },
    ],
    lastDeparture: '1h30',
  },
]

export type LineTab = 'Favoris' | 'Tramway' | 'Vélo' | 'Bus'

export const NEARBY: Record<Exclude<LineTab, 'Favoris'>, { line: string; stop: string; stopId: string; distance: string }[]> = {
  Bus: [
    { line: 'C6', stop: 'Chantrerie', stopId: 'chantrerie', distance: '100 m' },
    { line: 'C4', stop: 'Facultés', stopId: 'cirque', distance: '1,2 km' },
    { line: 'C9', stop: 'Haluchère', stopId: 'cirque', distance: '2,3 km' },
    { line: '75', stop: 'Gachet', stopId: 'chantrerie', distance: '2,8 km' },
  ],
  Tramway: [
    { line: 'T1', stop: 'Commerce', stopId: 'commerce', distance: '120 m' },
    { line: 'T2', stop: 'Commerce', stopId: 'commerce', distance: '120 m' },
    { line: 'T3', stop: 'Bretagne', stopId: 'commerce', distance: '600 m' },
  ],
  Vélo: [
    { line: 'V1', stop: 'Commerce · 8 vélos', stopId: 'commerce', distance: '150 m' },
    { line: 'V2', stop: 'Chantrerie · 3 vélos', stopId: 'chantrerie', distance: '420 m' },
  ],
}

export type Issue = {
  id: string
  line: string
  title: string
  summary: string
  type: IssueType
  cause?: string
  info?: string
  impactedStop?: string
  until?: string
  reports?: number
}

export const ISSUE_TYPES = ['Ligne bloquée', 'Comportement dangereux', 'Retard', 'Accident', 'Obstacle'] as const
export type IssueType = (typeof ISSUE_TYPES)[number]

export const ISSUE_GROUPS: { title: string; issues: Issue[]; total?: number }[] = [
  {
    title: 'Problèmes sur mes favoris',
    issues: [
      {
        id: 'c6-deviation',
        line: 'C6',
        title: 'Chantrerie – Hermeland',
        summary: 'Ligne déviée · travaux',
        type: 'Ligne bloquée',
        cause: 'Travaux Nantes Centre',
        info: 'Passage par la rue de Strasbourg puis le cours des 50 Otages. Temps de trajet allongé d’environ 5 min.',
        impactedStop: 'Beaujoire',
        until: '20 déc.',
        reports: 12,
      },
      {
        id: 'c4-retard',
        line: 'C4',
        title: 'Gare Sud – Ranzay',
        summary: 'Retards signalés par 4 usagers',
        type: 'Retard',
        cause: 'Forte affluence',
        info: 'Retards de 5 à 10 min aux heures de pointe.',
        reports: 4,
      },
    ],
  },
  { title: 'Problèmes Bus', issues: [], total: 10 },
  {
    title: 'Problèmes Tramway',
    issues: [
      {
        id: 't1-ralenti',
        line: 'T1',
        title: 'Tramway 1',
        summary: 'Ralentissements Commerce',
        type: 'Obstacle',
        cause: 'Véhicule en panne sur la voie',
        info: 'Circulation ralentie entre Commerce et Hôtel Dieu.',
        reports: 7,
      },
    ],
  },
  { title: 'Problèmes arrêts vélo', issues: [], total: 25 },
]

export type Category = 'Loisirs' | 'Sport' | 'Culture' | 'Bars' | 'Balade'

export const CATEGORY_STYLE: Record<Category, { fg: string; bg: string }> = {
  Loisirs: { fg: '#2448C9', bg: '#E8EDFC' },
  Sport: { fg: '#0E7C66', bg: '#DDF3EC' },
  Culture: { fg: '#7A3FC4', bg: '#EFE7FA' },
  Bars: { fg: '#B54708', bg: '#FDEBD8' },
  Balade: { fg: '#1B8A3A', bg: '#E3F6EA' },
}

export type ActivityIcon = 'bowling' | 'key' | 'flag' | 'museum' | 'target' | 'snow' | 'wine' | 'trees' | 'film'

export type Activity = {
  id: string
  name: string
  category: Category
  address: string
  distanceKm: number
  travel: string
  icon: ActivityIcon
  tags: string[]
}

export const ACTIVITIES: Activity[] = [
  { id: 'bowling', name: 'Bowling de la Chantrerie', category: 'Loisirs', address: '198 avenue des Beaux-Arbres', distanceKm: 2.4, travel: '18 min en bus', icon: 'bowling', tags: ['groupe', 'sport'] },
  { id: 'musee', name: 'Musée d’arts', category: 'Culture', address: '10 rue Georges Clemenceau', distanceKm: 3.9, travel: '22 min en tram', icon: 'museum', tags: ['culture'] },
  { id: 'escape', name: 'Escape game', category: 'Loisirs', address: '12 rue Malicieuse', distanceKm: 1.5, travel: '11 min en bus', icon: 'key', tags: ['groupe'] },
  { id: 'lu', name: 'Le Lieu Unique', category: 'Bars', address: 'Quai Ferdinand-Favre', distanceKm: 2.9, travel: '16 min en tram', icon: 'wine', tags: ['bars'] },
  { id: 'versailles', name: 'Île de Versailles', category: 'Balade', address: 'Quai de Versailles', distanceKm: 3.4, travel: '20 min en tram', icon: 'trees', tags: ['balade'] },
  { id: 'karting', name: 'Karting', category: 'Sport', address: '46 rue des Femmes', distanceKm: 3.2, travel: '19 min en bus', icon: 'flag', tags: ['sport', 'groupe'] },
  { id: 'laser', name: 'Laser game', category: 'Loisirs', address: '5 rue de la Garde', distanceKm: 4.2, travel: '24 min en bus', icon: 'target', tags: ['groupe', 'sport'] },
  { id: 'patinoire', name: 'Patinoire', category: 'Sport', address: 'Boulevard du Petit Port', distanceKm: 4.5, travel: '25 min en tram', icon: 'snow', tags: ['sport'] },
  { id: 'cinema', name: 'Cinéma Katorza', category: 'Culture', address: '3 rue Corneille', distanceKm: 3.6, travel: '21 min en tram', icon: 'film', tags: ['culture'] },
]

export const WHEEL_DEFAULT = ['karting', 'bowling', 'escape', 'musee', 'lu', 'versailles', 'laser', 'cinema']
export const WHEEL_SUGGESTIONS = ['patinoire']
export const DAILY_SPINS = 5

export const FILTER_OPTIONS = [
  'Activités en groupe',
  'Musées / culture',
  'Sortir dans des bars',
  'Activités sportives',
  'Balade',
  'Faire les magasins',
  'Inclure les activités déjà faites',
] as const

export type Itinerary = {
  id: string
  duration: number
  depart: string
  arrive: string
  segments: string[]
  note: string
}

export const ITINERARIES: Itinerary[] = [
  { id: 'it1', duration: 47, depart: '10:55', arrive: '11:42', segments: ['C6', 'T2'], note: 'Départ 10:58 · Commerce · 3 min à pied' },
  { id: 'it2', duration: 52, depart: '11:01', arrive: '11:53', segments: ['C6', 'T2'], note: 'Départ 11:04 · Commerce · 3 min à pied' },
  { id: 'it3', duration: 58, depart: '11:05', arrive: '12:03', segments: ['C4', 'T2'], note: 'Départ 11:09 · Place du Cirque · 6 min à pied' },
]

export const SEARCH_HISTORY = [
  { title: 'IMT Atlantique', sub: '4 rue Alfred Kastler, 44300 Nantes' },
  { title: 'Chantrerie', sub: '44300 Nantes' },
  { title: 'Place du Cirque', sub: '44000 Nantes' },
]

export const LEADERBOARD = [
  { rank: 1, name: 'TramFan', kg: 400 },
  { rank: 2, name: 'Maëlle_K', kg: 398 },
  { rank: 3, name: 'Jules.B', kg: 350 },
  { rank: 4, name: 'Nina.R', kg: 332 },
  { rank: 5, name: 'Bus_lover', kg: 300 },
  { rank: 6, name: 'Tom44', kg: 297 },
  { rank: 357, name: 'Moi', kg: 200, me: true },
  { rank: 358, name: 'Arthur_N', kg: 197 },
]

export const REPORT_TYPES = [
  { id: 'retard', label: 'Retard' },
  { id: 'accident', label: 'Accident' },
  { id: 'bloquee', label: 'Ligne bloquée' },
  { id: 'obstacle', label: 'Obstacle' },
  { id: 'danger', label: 'Comportement dangereux' },
  { id: 'affluence', label: 'Affluence' },
  { id: 'panne', label: 'Panne' },
  { id: 'proprete', label: 'Propreté' },
  { id: 'autre', label: 'Autre' },
] as const

export const REPORT_LINES = [
  { group: 'Votre trajet en cours', line: 'C6', dir: 'vers Chantrerie' },
  { group: 'À proximité', line: 'T2', dir: 'vers Beaujoire' },
  { group: 'À proximité', line: '75', dir: 'vers Carquefou' },
  { group: 'Vos favoris', line: 'C4', dir: 'vers Ranzay' },
]
