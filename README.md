# Educ.ci

**Le sentier du savoir** — le programme scolaire ivoirien en jeu, du préscolaire au CM2, avec un conte du terroir à chaque obstacle franchi.

Démo en ligne : **https://educci.vercel.app**

## Contenu

| Fichier | Description |
|---|---|
| `SPEC.md` | Spécification produit complète (vision, personas, pédagogie, technique, économie, roadmap) |
| `app/` | MVP jouable (PWA hors-ligne, CP1) : carte, 150 exercices, récompenses, carnet, espace parent |
| `content/cp1/obstacle-01.json` … `obstacle-05.json` | Source des 150 exercices (5 obstacles × 5 épreuves × 6 exercices) |
| `tools/build-data.mjs` | Génère `app/data.js` depuis `content/cp1/` |
| `tools/validate.mjs` | Contrôle d'intégrité (contenu, data, livrables, audio, service worker) |
| `tools/gen-audio.mjs` + `tools/sapi.ps1` | Génère les 47 clips audio fr-FR (SAPI → MP3) et `app/audio-map.js` |
| `out/01-pitch.mp4` | Film de présentation — 30 s, 1920×1080 |
| `out/02-conte-ep01.mp4` … `02-conte-ep05.mp4` | Les 5 épisodes du conte d'Ananzè — 30 s chacun |
| `out/posters/*.png` | Images d'arrêt, utilisables comme vignettes |
| `motion/pitch.html`, `motion/conte-ep01..05.html` | Sources des films (état visuel calculé par `window.seek(t)`) |
| `motion/render.mjs` | Rendu déterministe HTML → MP4 (Chromium + ffmpeg) |
| `motion/stills.mjs` | Extraction d'images fixes pour le contrôle qualité |
| `motion/icons.mjs` | Génère les icônes PWA 192/512 |
| `motion/e2e.mjs` | Parcours automatisé des 150 exercices, hors-ligne inclus |
| `motion/shots.mjs` | Captures d'écran de contrôle (mobile 390×844) |
| `TEST-PROTOCOL.md` | Protocole de test utilisateur (20 enfants, 3 semaines, critères Go/No-Go) |

## L'application

- 9 villages sur la carte (PS → CM2) ; seul **CP1** est jouable dans le MVP.
- 5 obstacles × 5 épreuves × 6 exercices = **150 exercices**, 7 types (QCM audio, QCM texte, appariement, glisser-déposer, saisie courte, comptage, tracé).
- Une épreuve réussie donne 1 à 3 étoiles ; un obstacle franchi (les 5 épreuves) débloque un **épisode du conte d'Ananzè** et ajoute une image + une phrase au **carnet**.
- **Audio réel** : 47 clips MP3 fr-FR précachés (consignes, syllabes, mots, phrases), avec la synthèse vocale du navigateur en secours.
- **Hors-ligne** : service worker `educ-core-v4` (app, données, audio, polices système) + cache média pour les vidéos.
- **Sans compte, sans publicité** : progression en `localStorage` (`educ_state_v1`), export JSON et réinitialisation dans l'espace parent.
- Interface tactile : cibles ≥ 48 px, contraste AA, `prefers-reduced-motion`, libellés audio explicites.

### Lancer en local

```bash
# servir la racine du dépôt (les vidéos sont dans out/)
npx.cmd http-server . -p 8080 -c-1
# puis ouvrir http://localhost:8080/app/
```

Un simple double-clic sur `app/index.html` fonctionne pour la carte et les exercices, mais le service worker et les vidéos exigent un serveur HTTP.

## Outils de contenu et de contrôle

```bash
node tools/build-data.mjs     # content/cp1/*.json → app/data.js
node tools/validate.mjs       # 150 exercices, IDs, réponses, livrables, audio, SW
node tools/gen-audio.mjs      # régénère app/audio/*.mp3 + app/audio-map.js (Windows, SAPI fr-FR)
node motion/e2e.mjs           # joue les 150 exercices, vérifie étoiles, vidéos, audio, hors-ligne
node motion/shots.mjs         # captures out/stills/01-carte.png … 07-parent.png
```

`motion/e2e.mjs` et `motion/shots.mjs` utilisent Playwright installé dans `motion/node_modules`.

## Régénérer les vidéos

Prérequis : Node 20+, `ffmpeg` dans le PATH, un Chromium Playwright installé.

```bash
cd motion

# les deux films
node render.mjs pitch.html      ../out/01-pitch.mp4       30 30 1920 1080
node render.mjs conte-ep01.html ../out/02-conte-ep01.mp4  30 30 1920 1080
node render.mjs conte-ep02.html ../out/02-conte-ep02.mp4  30 30 1920 1080
node render.mjs conte-ep03.html ../out/02-conte-ep03.mp4  30 30 1920 1080
node render.mjs conte-ep04.html ../out/02-conte-ep04.mp4  30 30 1920 1080
node render.mjs conte-ep05.html ../out/02-conte-ep05.mp4  30 30 1920 1080

# posters (instant 12,5 s)
node stills.mjs conte-ep01.html ../out/posters/02-conte-ep01 12.5

# icônes PWA
node icons.mjs
```

Chaque scène expose `window.seek(t)` : tout l'état visuel est calculé à partir du temps, sans transition CSS. Le rendu est donc reproductible image par image, ce qui permet de versionner l'animation comme du code.

## Le concept en une phrase

L'enfant franchit des épreuves de 4 minutes ; un obstacle franchi (cinq épreuves) débloque un épisode de 30 secondes d'un conte ivoirien. Cinq épisodes par conte, un conte par année scolaire, neuf années : **45 épisodes**.

## Produire un nouvel épisode (ou un nouveau conte)

1. Copier `motion/conte-ep01.html` (ou tout autre épisode).
2. Changer le titre, les cinq blocs de narration (balises `#n2` à `#n6`), le carton de fin et le badge.
3. Ajuster le décor : palette, silhouettes, personnage, tambour.
4. Rendre en 30 s.

Le gabarit impose déjà le format : un carton de titre de cinq secondes, puis cinq beats de narration de cinq secondes — le dernier porte le carton de fin qui annonce l'épisode suivant. Texte toujours dans la moitié haute, caméra en travelling avant lent.

## Charte express

| | |
|---|---|
| Crème | `#F6EEE0` |
| Encre | `#17120F` |
| Terracotta | `#BE4326` |
| Orange soleil | `#F2A03D` |
| Vert forêt | `#104E42` |
| Indigo wax | `#16305C` |
| Or | `#E3B23C` |

Titres : Arial Black. Narration : Georgia italique. Interface : Segoe UI / Inter.

## Limites connues du MVP

- L'exercice de tracé est validé au clic, sans reconnaissance du geste.
- Les vidéos sont mises en cache au premier visionnage (les 5 épisodes + le pitch restent légers, ~2,5 Mo chacun).
- Un seul profil enfant par appareil ; pas de synchronisation entre appareils.

## Prochaines étapes

Voir la section 12 de `SPEC.md`. En résumé : valider la boucle de motivation sur 20 enfants (`TEST-PROTOCOL.md`) avant d'écrire une ligne de paiement, puis ouvrir CP2 et la deuxième langue.
