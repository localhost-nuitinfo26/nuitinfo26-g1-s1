/**
 * Two languages (fr, en) without an i18n library: one small dictionary and a
 * store read through useSyncExternalStore. The choice is saved in localStorage.
 */
import { useSyncExternalStore } from 'react';
import type { L10n } from './data';

export type Lang = 'fr' | 'en';
const KEY = 'h2046.lang';
const subs = new Set<() => void>();

function read(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    /* storage may be blocked */
  }
  return navigator.language?.toLowerCase().startsWith('fr') === false ? 'en' : 'fr';
}

let current: Lang = read();
document.documentElement.lang = current;

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage may be blocked */
  }
  subs.forEach((s) => s());
}

export const getLang = () => current;

export function useLang(): Lang {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    getLang,
    getLang,
  );
}

/** Pick the right string from a content object. */
export const pick = (v: L10n, lang: Lang) => v[lang] ?? v.fr;

const dict = {
  skip: { fr: 'Aller au contenu', en: 'Skip to content' },
  navHome: { fr: 'Salles', en: 'Rooms' },
  nav3d: { fr: 'Musée', en: 'Museum' },
  navAura: { fr: 'AURA', en: 'AURA' },
  navInventor: { fr: 'Inventeur', en: 'Inventor' },
  language: { fr: 'English', en: 'Français' },
  heroKicker: { fr: 'Musée numérique · 2046', en: 'Digital museum · 2046' },
  heroTitle: { fr: "Les grandes idées qui ont changé l'humanité", en: 'The big ideas that changed humanity' },
  heroText: {
    fr: "Huit salles, cinquante-sept inventions. Un musée immersif pensé pour tourner sur n'importe quel appareil : grandes idées, petite empreinte.",
    en: 'Eight rooms, fifty-seven inventions. An immersive museum built to run on any device: big ideas, small footprint.',
  },
  heroCta3d: { fr: 'Explorer le musée', en: 'Explore the museum' },
  heroCtaAura: { fr: 'Demander à AURA', en: 'Ask AURA' },
  rooms: { fr: 'Les salles', en: 'The rooms' },
  exhibits: { fr: 'œuvres', en: 'exhibits' },
  loading: { fr: 'Chargement…', en: 'Loading…' },
  loadError: { fr: 'Impossible de charger ce contenu.', en: 'Could not load this content.' },
  retry: { fr: 'Réessayer', en: 'Retry' },
  back: { fr: '← Toutes les salles', en: '← All rooms' },
  readMore: { fr: 'Lire la suite', en: 'Read more' },
  askAura: { fr: 'Demander à AURA', en: 'Ask AURA' },
  notFoundTitle: { fr: 'Salle introuvable', en: 'Room not found' },
  notFoundText: { fr: "Cette porte ne mène nulle part… pour l'instant.", en: 'This door leads nowhere… for now.' },
  home: { fr: "Retour à l'accueil", en: 'Back home' },
  footer: { fr: 'Nuit de l’Info 2026 · Big Ideas. Small Footprint. Maximum Performance.', en: 'Nuit de l’Info 2026 · Big Ideas. Small Footprint. Maximum Performance.' },
  m3dTitle: { fr: 'Le musée', en: 'The museum' },
  m3dText: {
    fr: 'Survolez un pilier pour le découvrir, cliquez pour entrer dans la salle. La scène se met en pause quand l’onglet est caché.',
    en: 'Hover a pillar to discover it, click to enter the room. The scene pauses when the tab is hidden.',
  },
  m3dFallback: {
    fr: 'La 3D est désactivée (animations réduites ou WebGL indisponible). Voici les salles :',
    en: '3D is off (reduced motion or no WebGL). Here are the rooms:',
  },
  m3dEnable: { fr: 'Activer la 3D quand même', en: 'Enable 3D anyway' },
  auraTitle: { fr: 'AURA, votre guide', en: 'AURA, your guide' },
  auraIntro: {
    fr: 'Bonjour, je suis AURA. Posez-moi une question sur les inventions du musée : énergie, santé, océans, villes, espace, esprit, robots ou agriculture.',
    en: 'Hello, I am AURA. Ask me about the museum’s inventions: energy, health, oceans, cities, space, mind, robots or farming.',
  },
  auraPlaceholder: { fr: 'Ex. : comment fonctionne le réacteur de poche ?', en: 'E.g. how does the pocket reactor work?' },
  auraSend: { fr: 'Envoyer', en: 'Send' },
  auraThinking: { fr: 'AURA réfléchit…', en: 'AURA is thinking…' },
  auraNoMatch: {
    fr: "Je n'ai rien trouvé à ce sujet dans le musée. Essayez un thème : énergie, santé, océans, villes, espace, robots, agriculture…",
    en: 'I found nothing about that in the museum. Try a theme: energy, health, oceans, cities, space, robots, farming…',
  },
  auraSources: { fr: 'Voir dans le musée :', en: 'See in the museum:' },
  auraFallback: { fr: '(serveur indisponible, réponse locale)', en: '(server unavailable, local answer)' },
  auraClear: { fr: 'Effacer', en: 'Clear' },
  invTitle: { fr: "L'Inventeur", en: 'The Inventor' },
  invText: {
    fr: 'Combinez un domaine, un défi et une contrainte : imaginez l’invention qui pourrait entrer au musée en 2046.',
    en: 'Combine a field, a challenge and a constraint: imagine the invention that could join the museum in 2046.',
  },
  invField: { fr: 'Domaine', en: 'Field' },
  invChallenge: { fr: 'Défi', en: 'Challenge' },
  invConstraint: { fr: 'Contrainte', en: 'Constraint' },
  invGo: { fr: 'Inventer', en: 'Invent' },
  invAgain: { fr: 'Autre idée', en: 'Another idea' },
  invCopy: { fr: 'Copier', en: 'Copy' },
  invCopied: { fr: 'Copié !', en: 'Copied!' },
  invSaved: { fr: 'Mes inventions', en: 'My inventions' },
  invSave: { fr: 'Garder', en: 'Keep' },
  invImpact: { fr: 'Impact estimé', en: 'Estimated impact' },
  invProblem: { fr: 'Le problème', en: 'The problem' },
  invHow: { fr: 'Comment ça marche', en: 'How it works' },
  invImpactTitle: { fr: 'Ce que ça change', en: 'What it changes' },
  invRisk: { fr: 'Le revers', en: 'The catch' },
  invDownload: { fr: 'Télécharger la carte', en: 'Download the card' },
  invEmpty: {
    fr: 'Choisissez vos trois ingrédients, puis cliquez sur « Inventer ».',
    en: 'Pick your three ingredients, then click “Invent”.',
  },

  navTour: { fr: 'Visite', en: 'Tour' },
  navQuiz: { fr: 'Quiz', en: 'Quiz' },
  navTime: { fr: 'Temps', en: 'Time' },
  tmTitle: { fr: 'Machine temporelle', en: 'Time machine' },
  tmText: {
    fr: 'Faites glisser le temps de 2026 à 2046 et regardez le monde se transformer, invention après invention.',
    en: 'Slide time from 2026 to 2046 and watch the world transform, one invention at a time.',
  },
  tmPlay: { fr: '▶ Lancer le voyage', en: '▶ Start the journey' },
  tmPause: { fr: '⏸ Pause', en: '⏸ Pause' },
  tmSlider: { fr: 'Année', en: 'Year' },
  tmUnlocked: { fr: 'inventions', en: 'inventions' },
  tmStart: {
    fr: 'Aujourd’hui. Smog, plastique, champs épuisés… mais rien n’est encore écrit.',
    en: 'Today. Smog, plastic, exhausted fields… but nothing is written yet.',
  },
  tmNew: { fr: 'Nouveau cette année :', en: 'New this year:' },
  tlPause: { fr: '⏸ Arrêter le défilement', en: '⏸ Stop scrolling' },
  tlPlay: { fr: '▶ Défilement automatique', en: '▶ Auto-scroll' },
  tmLabels: { fr: '🏷 Étiquettes', en: '🏷 Labels' },
  tmAll: { fr: 'Tous les changements depuis 2026', en: 'Every change since 2026' },
  tmSeen: { fr: 'Visible dans la scène', en: 'Visible in the scene' },
  tmNone: { fr: 'Pas de nouvelle invention cette année : le monde se prépare.', en: 'No new invention this year: the world is getting ready.' },
  tmMetrics: {
    fr: 'Indicateurs imaginaires du musée, calculés à partir des inventions déjà apparues.',
    en: 'The museum’s imaginary indicators, computed from the inventions that already exist.',
  },
  wayTime: { fr: 'Faites glisser vingt ans et regardez le monde changer.', en: 'Slide through twenty years and watch the world change.' },
  heroCtaTour: { fr: '▶ Commencer la visite guidée', en: '▶ Start the guided tour' },
  timelineTitle: { fr: 'La frise 2030 → 2046', en: 'The 2030 → 2046 timeline' },
  timelineText: { fr: 'Cinquante-sept inventions, année après année. Cliquez pour les découvrir.', en: 'Fifty-seven inventions, year after year. Click to discover them.' },
  waysTitle: { fr: 'Quatre façons de visiter', en: 'Four ways to visit' },
  wayTour: { fr: 'AURA vous raconte les huit salles, à voix haute.', en: 'AURA tells you the story of the eight rooms, out loud.' },
  wayInventor: { fr: 'Imaginez votre propre invention de 2046 et repartez avec sa carte.', en: 'Imagine your own 2046 invention and take its card home.' },
  wayQuiz: { fr: 'Six questions pour gagner votre certificat de visiteur du futur.', en: 'Six questions to earn your visitor-from-the-future certificate.' },

  tourTitle: { fr: 'Visite guidée', en: 'Guided tour' },
  tourText: { fr: 'AURA vous fait traverser les huit salles. Écoutez, ou avancez à votre rythme.', en: 'AURA walks you through the eight rooms. Listen, or go at your own pace.' },
  tourPrev: { fr: '← Précédent', en: '← Previous' },
  tourNext: { fr: 'Suivant →', en: 'Next →' },
  tourListen: { fr: '🔊 Écouter', en: '🔊 Listen' },
  tourPause: { fr: '⏸ Pause', en: '⏸ Pause' },
  tourAuto: { fr: 'Enchaîner automatiquement', en: 'Play continuously' },
  tourRoomIntro: { fr: 'Salle', en: 'Room' },
  tourKeys: { fr: 'Astuce : flèches ← → du clavier, Espace pour écouter.', en: 'Tip: ← → arrow keys, Space to listen.' },
  tourNoVoice: { fr: 'Votre navigateur ne lit pas à voix haute : le texte reste affiché.', en: 'Your browser cannot read aloud: the text stays on screen.' },
  tourEndTitle: { fr: 'Fin de la visite', en: 'End of the tour' },
  tourEndText: {
    fr: 'Vous avez traversé huit salles et vingt ans d’inventions. Et vous, qu’allez-vous inventer ?',
    en: 'You crossed eight rooms and twenty years of inventions. What will you invent?',
  },
  tourRestart: { fr: 'Recommencer', en: 'Start again' },

  auraTry: { fr: 'Essayez :', en: 'Try:' },
  auraMic: { fr: '🎤 Parler', en: '🎤 Speak' },
  auraListening: { fr: 'Je vous écoute…', en: 'Listening…' },
  auraSpeak: { fr: 'Écouter', en: 'Listen' },

  quizTitle: { fr: 'Prêt pour 2046 ?', en: 'Ready for 2046?' },
  quizText: {
    fr: 'Six questions sur le musée, différentes à chaque partie. À la fin : votre certificat de visiteur du futur.',
    en: 'Six questions about the museum, different every game. At the end: your visitor-from-the-future certificate.',
  },
  quizStart: { fr: 'Commencer', en: 'Start' },
  quizQuestion: { fr: 'Question', en: 'Question' },
  quizRight: { fr: 'Bonne réponse !', en: 'Correct!' },
  quizWrong: { fr: 'Pas tout à fait. La bonne réponse :', en: 'Not quite. The right answer:' },
  quizNext: { fr: 'Question suivante →', en: 'Next question →' },
  quizFinish: { fr: 'Voir mon résultat', en: 'See my result' },
  quizScore: { fr: 'Votre score', en: 'Your score' },
  quizName: { fr: 'Votre prénom, pour le certificat', en: 'Your first name, for the certificate' },
  quizCert: { fr: 'Télécharger mon certificat', en: 'Download my certificate' },
  quizAgain: { fr: 'Rejouer', en: 'Play again' },
  quizSee: { fr: 'Voir l’œuvre', en: 'See the exhibit' },
} satisfies Record<string, L10n>;

export type Key = keyof typeof dict;

export function useT() {
  const lang = useLang();
  return (k: Key) => dict[k][lang];
}
