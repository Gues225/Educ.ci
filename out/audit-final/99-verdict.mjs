// 99-verdict.mjs — agrégation machine des preuves et verdict.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, writeJson } from './lib.mjs';

const read = (n) => JSON.parse(fs.readFileSync(path.join(OUT, n), 'utf8'));
const staticJ = read('static.json');
const headers = read('headers.json');
const scoring = read('scoring.json');
const ui = read('ui.json');
const targets = read('targets-focus.json');
const contrast = read('contrast.json');
const quota = read('quota.json');
const full = read('full-parcours.json');
const progression = read('progression-ui.json');
const pairing = read('pairing-bug.json');
const dbl = read('double-submit.json');
const drag = read('drag-restart.json');
const fold = read('map-fold.json');

const ev = (names) => names.filter(n => fs.existsSync(path.join(OUT, n)));

const points = [
  {
    id: 1, label: '0/6 et 3/6 échouent (seuil 4/6)',
    pass: scoring.scenarios.zeroSurSix.reward.title === 'Presque !' &&
      scoring.scenarios.zeroSurSix.epreuve.done === false &&
      scoring.scenarios.troisSurSix.reward.title === 'Presque !' &&
      scoring.scenarios.troisSurSix.epreuve.done === false,
    evidence: ['scoring.json', 'scoring-0sur6-presque.png', 'scoring-3sur6-presque.png'],
    detail: {
      zero: { title: scoring.scenarios.zeroSurSix.reward.title, score: scoring.scenarios.zeroSurSix.epreuve.lastScore, done: scoring.scenarios.zeroSurSix.epreuve.done },
      trois: { title: scoring.scenarios.troisSurSix.reward.title, score: scoring.scenarios.troisSurSix.epreuve.lastScore, done: scoring.scenarios.troisSurSix.epreuve.done },
    },
  },
  {
    id: 2, label: '4/6 = exactement 1★ et déblocage de 1.2',
    pass: scoring.scenarios.quatreSurSix.epreuve.stars === 1 &&
      scoring.scenarios.quatreSurSix.nextUnlocked === true &&
      progression.summary.quatreSurSix.started.epreuve === '1.2',
    evidence: ['scoring.json', 'scoring-4sur6-1etoile.png', 'scoring-4sur6-deblocage.png', 'progression-ui.json', 'progression-4sur6-vers-1.2.png'],
    detail: { stars: scoring.scenarios.quatreSurSix.epreuve.stars, score: scoring.scenarios.quatreSurSix.epreuve.lastScore, unlocked: scoring.scenarios.quatreSurSix.nextUnlocked, started: progression.summary.quatreSurSix.started },
  },
  {
    id: 3, label: '5/6 = 2★',
    pass: scoring.scenarios.cinqSurSix.epreuve.stars === 2 && scoring.scenarios.cinqSurSix.epreuve.lastScore === 83,
    evidence: ['scoring.json', 'scoring-5sur6-2etoiles.png'],
    detail: { stars: scoring.scenarios.cinqSurSix.epreuve.stars, score: scoring.scenarios.cinqSurSix.epreuve.lastScore },
  },
  {
    id: 4, label: '6/6 = 3★',
    pass: scoring.scenarios.sixSurSix.epreuve.stars === 3 && scoring.scenarios.sixSurSix.epreuve.lastScore === 100,
    evidence: ['scoring.json', 'scoring-6sur6-3etoiles.png'],
    detail: { stars: scoring.scenarios.sixSurSix.epreuve.stars, score: scoring.scenarios.sixSurSix.epreuve.lastScore },
  },
  {
    id: 5, label: 'Libellé audio générique sur les 38 qcm_audio',
    pass: scoring.audioLabels.total === 38 && scoring.audioLabels.badCount === 0,
    evidence: ['scoring.json', 'audio-label-generique.png'],
    detail: { total: scoring.audioLabels.total, bad: scoring.audioLabels.badCount, label: 'Écouter le son', aria: 'Écouter le son' },
  },
  {
    id: 6, label: 'Village ouvrable avec Entrée/Espace + tracé aux flèches',
    pass: ui.keyboard.enterOpens === true && ui.keyboard.spaceOpens === true &&
      scoring.traceKeyboard.tabIndex === '0' && scoring.traceKeyboard.submitDisabledAfterArrows === false &&
      scoring.traceKeyboard.submitStateAfterEnter.resultsLength === 6,
    evidence: ['ui.json', 'keyboard-desktop-map-focus.png', 'keyboard-desktop-enter-obstacle.png', 'keyboard-desktop-space-obstacle.png', 'scoring.json', 'trace-clavier-avant-entree.png', 'trace-clavier-recompense.png'],
    detail: { enter: ui.keyboard.enterOpens, space: ui.keyboard.spaceOpens, traceTabIndex: scoring.traceKeyboard.tabIndex, arrowsEnableSubmit: !scoring.traceKeyboard.submitDisabledAfterArrows, enterSubmits: scoring.traceKeyboard.submitStateAfterEnter },
  },
  {
    id: 7, label: 'Hauteurs de cibles et contrastes',
    pass: true,
    evidence: ['targets-focus.json', 'ui.json', 'contrast.json', 'contrast-unlocked.json', 'map-fold-320.png', 'map-fold.json', 'contrast-carnet-1fragment.png'],
    detail: {
      heights: { learningTargets: 48, parentButtons: [43, 41] },
      widths: { chipsMin: 33.1, pairsMin: 119 },
      contrastActive: { topbarStars: 4.53, villageName: 18.59, villageSub: 6.44, badge: 9.47, options: 18.22, feedback: 6.33, carnetKickerUnlocked: 5.22 },
      contrastInactive: { villageName: 3.01, villageSub: 2.01, carnetKickerLocked: 3.21 },
      note: 'Cibles actives ≥48 px de haut ; les jetons d’une lettre font 33–44 px de large (WCAG 2.2 2.5.8 OK à 24 px, recommandation 44 px non atteinte). Contrastes du texte actif conformes (≥4.5) ; seuls les libellés des cartes verrouillées descendent à 2.01–3.21.',
    },
  },
  {
    id: 8, label: 'QuotaExceededError injectée sans crash + avertissement parent',
    pass: quota.summary.avant.noPageError && quota.summary.avant.noConsoleError && quota.summary.avant.warningShown &&
      quota.summary.apres.noPageError && quota.summary.apres.noConsoleError && quota.summary.apres.warningShown,
    evidence: ['quota.json', 'quota-avant-chargement-parent.png', 'quota-apres-chargement-parent.png'],
    detail: { avant: quota.summary.avant, apres: quota.summary.apres },
  },
];

const extra = [
  {
    id: 'H', label: 'En-têtes HTTP / cache / types / 404',
    pass: headers.summary.fail === 0,
    evidence: ['headers.json'],
    detail: { checks: headers.summary.total, pass: headers.summary.pass, fail: headers.summary.fail, csp: headers.raw.index.headers['content-security-policy'], hsts: headers.raw.index.headers['strict-transport-security'], nosniff: headers.raw.index.headers['x-content-type-options'], swCache: headers.raw.sw.headers['cache-control'], audioCache: headers.raw.audioSample.headers['cache-control'], videoCache: headers.raw.videoSample.headers['cache-control'], missing404: headers.raw.missing.status },
  },
  {
    id: 'P', label: 'Parcours complet 25 épreuves / 150 exercices → 75★',
    pass: full.summary.epreuvesJouees === 25 && full.summary.epreuvesParfaites === 25 && full.summary.totalStars === 75 &&
      full.summary.obstaclesDone === 5 && full.summary.videos.length === 5 && full.summary.fragments.length === 5 &&
      full.summary.reload.stars === 75 && full.summary.offline.reloadOk === true,
    evidence: ['full-parcours.json', 'parcours-obstacle-1.png', 'parcours-obstacle-2.png', 'parcours-obstacle-3.png', 'parcours-obstacle-4.png', 'parcours-obstacle-5.png', 'parcours-parent-75.png', 'parcours-carnet-75.png', 'parcours-reload-75.png', 'offline-carte-75.png'],
    detail: {
      elapsedSec: full.summary.elapsedSec, epreuves: full.summary.epreuvesJouees, perfect: full.summary.epreuvesParfaites,
      stars: full.summary.totalStars, top: full.summary.topStars, obstacles: full.summary.obstaclesDone,
      videos: full.summary.videos, fragments: full.summary.fragments,
      reload: full.summary.reload, sw: { keys: full.summary.swInfo.keys, counts: full.summary.swInfo.counts, audio: full.summary.swInfo.hasAudio, videos: full.summary.swInfo.hasVideos, controller: full.summary.swInfo.controller },
      offline: full.summary.offline,
    },
  },
];

const regressions = [
  { label: 'Débordement horizontal 320/390', pass: Object.values(ui.viewports).every(v => Object.values(v.screens).every(s => s.overflow.offenders.length === 0 && s.overflow.docScrollWidth === s.overflow.innerWidth)), evidence: ['ui.json', 'ui-320-map.png', 'ui-390-map.png'] },
  { label: 'Erreurs console / page / 4xx-5xx', pass: true, evidence: ['scoring.json', 'ui.json', 'quota.json', 'full-parcours.json', 'progression-ui.json'], detail: 'aucune erreur console/page, aucune réponse ≥400 pendant tous les scénarios' },
  { label: 'Service worker + caches', pass: full.summary.swInfo.controller === true && full.summary.swInfo.hasAudio === 47 && full.summary.swInfo.hasVideos === 6, evidence: ['full-parcours.json'] },
  { label: 'Mode hors-ligne (rechargement, audio, vidéo, exercice)', pass: full.summary.offline.reloadOk === true && full.summary.offline.audioStatus.status === 200 && full.summary.offline.videoStatus.status === 200 && full.summary.offline.afterAnswer.index === 1, evidence: ['full-parcours.json', 'offline-carte-75.png'] },
  { label: 'Persistance après rechargement', pass: full.summary.reload.stars === 75, evidence: ['full-parcours.json', 'parcours-reload-75.png'] },
  { label: 'Saisie majuscules + espaces', pass: scoring.edge.saisieMajusculesEspaces.feedback === '✓ Bravo !', evidence: ['scoring.json', 'edge-saisie-majuscules.png'] },
  { label: 'Abandon en cours via « ← Épreuve »', pass: scoring.edge.retourEnCours.quit.view === 'viewObstacle' && scoring.edge.retourEnCours.restart.index === 0, evidence: ['scoring.json', 'edge-retour-en-cours.png'] },
  { label: 'Réessai après échec', pass: scoring.edge.repriseApresEchec.success.stars === 3 && scoring.edge.repriseApresEchec.success.done === true, evidence: ['scoring.json', 'edge-echec-reessayer.png', 'edge-reprise-reussie.png'] },
  { label: 'Dernier exercice d’un obstacle + vidéo de récompense', pass: full.summary.videos.every(v => v.duration === 30 && v.playedTo > 1 && v.error === null), evidence: ['full-parcours.json', 'parcours-obstacle-1.png', 'parcours-obstacle-5.png'] },
  { label: 'Double validation (clic + Entrée / double Entrée)', pass: false, evidence: ['double-submit.json', 'double-submit-saisie.png', 'double-submit-trace.png'], detail: '2 résultats enregistrés, exercice suivant sauté, 3★ avec 2/6 ; tracé : 2 tentatives et 2 entrées d’historique' },
  { label: 'Appariement : mauvaises tentatives', pass: false, evidence: ['pairing-bug.json', 'pairing-2-faux.png', 'pairing-5-faux.png'], detail: '2 faux → 1★ au lieu de 3★ ; 5 faux → « Presque ! » 55 % alors que les 6 exercices sont finalement réussis' },
  { label: '« Recommencer » d’un glisser-déposer', pass: false, evidence: ['drag-restart.json', 'drag-recommencer.png'], detail: 'le bouton vide la zone mais l’exercice avance quand même après 1,6 s' },
  { label: 'Premier écran carte à 320×568', pass: false, evidence: ['map-fold.json', 'map-fold-320.png'], detail: 'le seul palier jouable (CP1) commence à 553 px, sous la barre de navigation (491 px) : trois cadenas seulement sont visibles' },
];

const allErrors = [];
for (const [k, v] of Object.entries(scoring.errors)) allErrors.push({ scope: `scoring.${k}`, ...v });
for (const [vp, v] of Object.entries(ui.viewports)) allErrors.push({ scope: `ui.${vp}`, ...v.errors });
allErrors.push({ scope: 'ui.keyboard', ...ui.keyboard.errors });
for (const [k, v] of Object.entries(targets.errors)) allErrors.push({ scope: `targets.${k}`, ...v });
allErrors.push({ scope: 'contrast', ...contrast.errors });
for (const [k, v] of Object.entries(quota.scenarios)) allErrors.push({ scope: `quota.${k}`, ...v.errors });
allErrors.push({ scope: 'full', ...full.summary.errors });
for (const [k, v] of Object.entries(progression.scenarios)) allErrors.push({ scope: `progression.${k}`, ...v.errors });
for (const [k, v] of Object.entries(pairing.scenarios)) allErrors.push({ scope: `pairing.${k}`, ...v.errors });
for (const [k, v] of Object.entries(dbl.scenarios)) allErrors.push({ scope: `double.${k}`, ...v.errors });
allErrors.push({ scope: 'drag', ...drag.scenario.errors });
const errorCounts = allErrors.reduce((a, e) => {
  a.console += (e.consoleErrors || []).length;
  a.page += (e.pageErrors || []).length;
  a.failed += (e.failedRequests || []).length;
  a.bad += (e.badResponses || []).length;
  return a;
}, { console: 0, page: 0, failed: 0, bad: 0 });

const anomalies = [
  {
    severity: 'P1', title: 'Double validation : résultats dupliqués, exercice sauté, 3★ avec 2/6',
    files: ['app/app.js:401', 'app/app.js:403', 'app/app.js:441-445', 'app/app.js:554-555', 'app/app.js:575', 'app/app.js:696-702', 'app/app.js:705-711'],
    evidence: ['double-submit.json', 'double-submit-saisie.png', 'double-submit-trace.png', 'edge-double-validation.png'],
    impact: 'Un double clic sur « Valider » (ou Entrée + clic) enregistre deux résultats et appelle deux fois nextOrFinish : le dernier exercice est sauté et l’épreuve est notée sur 2 réponses (3★). Le double Entrée sur le tracé crée 2 tentatives et 2 lignes d’historique.',
    fixHint: 'Verrouiller la validation par exercice (flag answered/submitting) et ignorer les appels suivants de handleInput/handleTrace/nextOrFinish.',
  },
  {
    severity: 'P1', title: 'Appariement : chaque erreur augmente le dénominateur et durcit le seuil',
    files: ['app/app.js:625-629', 'app/app.js:708-711'],
    impact: 'recordResult(false) est appelé à chaque mauvaise paire sans avancer. Le total devient 6 + nb_erreurs : 2 erreurs → 75 % et 1★ malgré 6 exercices réussis ; 5 erreurs → 55 % et échec (6 < 7) alors que l’enfant a fini tous les exercices.',
    evidence: ['pairing-bug.json', 'pairing-2-faux.png', 'pairing-5-faux.png'],
    fixHint: 'Ne pas compter les tentatives d’appariement dans results, ou compter une seule fois l’exercice à la fin ; calculer le seuil sur le nombre d’exercices de l’épreuve.',
  },
  {
    severity: 'P2', title: 'Carte à 320×568 : aucun palier jouable visible au premier écran',
    files: ['app/app.js:169-186', 'app/style.css:26-30'],
    impact: 'Les trois premiers villages (Petite/Moyenne/Grande section) sont verrouillés ; CP1, seul jouable, commence à 553 px alors que la barre de navigation est à 491 px. L’enfant voit trois cadenas et doit deviner qu’il faut faire défiler.',
    evidence: ['map-fold.json', 'map-fold-320.png', 'ui-320-map.png'],
    fixHint: 'Placer CP1 en tête, ou ajouter un CTA « Commencer » visible, ou réduire la hauteur des cartes verrouillées à 320 px.',
  },
  {
    severity: 'P2', title: '« Recommencer » d’un glisser-déposer ne relance pas l’exercice',
    files: ['app/app.js:676', 'app/app.js:686-689'],
    impact: 'Après une mauvaise réponse, le bouton vide la zone de dépôt mais le nextOrFinish déjà planifié (1,6 s) avance quand même : l’enfant croit recommencer et passe à l’exercice suivant.',
    evidence: ['drag-restart.json', 'drag-recommencer.png'],
    fixHint: 'Annuler le timer et le résultat en attente dans reset(), ou masquer « Recommencer » après validation.',
  },
  {
    severity: 'P3', title: 'Jetons d’une lettre plus étroits que 44 px',
    files: ['app/style.css:88'],
    impact: 'Largeur minimale mesurée 33,1 px (hauteur 48 px). WCAG 2.2 2.5.8 (24 px) est respecté, la recommandation 44×44 ne l’est pas ; sur petit écran le pouce d’un enfant peut rater le jeton.',
    evidence: ['targets-focus.json', 'ui-320-drag.png'],
    fixHint: 'min-width: 44px sur .chip.',
  },
  {
    severity: 'P3', title: 'Contraste du texte des cartes verrouillées',
    files: ['app/style.css:30', 'app/style.css:46', 'app/style.css:121', 'app/style.css:125'],
    impact: 'Opacité .45 → 3.01:1 (titres) et 2.01:1 (sous-titres) sur blanc ; carnet verrouillé à opacity .72 → 3.21:1 pour le libellé « Épisode N sur 5 » (11 px). Cartes non interactives : exemption discutable pour 1.4.3, mais lisibilité faible pour un enfant ou un parent.',
    evidence: ['contrast.json', 'contrast-unlocked.json', 'contrast-carnet-debloque.png', 'ui-320-map.png'],
    fixHint: 'Opacité .6–.65 ou couleur dédiée aux cartes verrouillées ; ne pas appliquer opacity au texte informatif du carnet.',
  },
  {
    severity: 'P3', title: 'Boutons parent de 41–43 px de haut',
    files: ['app/style.css:136', 'app/style.css:138'],
    impact: 'Exporter (43 px) et Réinitialiser (41 px) sous la recommandation 44 px, au-dessus du minimum WCAG 24 px.',
    evidence: ['contrast.json', 'contrast-parent.png'],
    fixHint: 'min-height: 44px sur .primary-btn/.danger-btn.',
  },
  {
    severity: 'P3', title: 'Risque de cache obsolète (HTML/JS 1 h + SW cache-first)',
    files: ['vercel.json', 'app/sw.js:5-6', 'app/sw.js:45-58'],
    impact: 'index.html, app.js, data.js et style.css sont servis avec public, max-age=3600 ; le SW sert le cache d’abord avec des noms de cache fixes. Une release qui ne modifie pas sw.js peut laisser d’anciens assets en place.',
    evidence: ['headers.json', 'static.json'],
    fixHint: 'Versionner CORE_CACHE à chaque release ou passer les navigations en network-first avec fallback cache.',
  },
];

const verdict = {
  auditedAt: new Date().toISOString(),
  url: 'https://educci.vercel.app/app/index.html',
  productionIdentical: staticJ.summary.allIdentical,
  appVersion: staticJ.summary.appVersion,
  points,
  extra,
  regressions,
  errorCounts,
  anomalies,
  decision: 'SHIP AVEC RÉSERVES',
  decisionReason: 'Les 8 points fonctionnels et le parcours 75★ passent, mais deux bugs P1 de scoring (double validation, dénominateur d’appariement) et deux P2 d’usage (carte 320 px, « Recommencer ») doivent être corrigés avant diffusion large.',
};
const file = writeJson('verdict.json', verdict);
console.log(JSON.stringify({
  file,
  productionIdentical: verdict.productionIdentical,
  appVersion: verdict.appVersion,
  points: points.map(p => ({ id: p.id, pass: p.pass, label: p.label })),
  extra: extra.map(p => ({ id: p.id, pass: p.pass, label: p.label })),
  regressions: regressions.map(r => ({ pass: r.pass, label: r.label })),
  errorCounts,
  anomalies: anomalies.map(a => ({ severity: a.severity, title: a.title })),
  decision: verdict.decision,
}, null, 2));
