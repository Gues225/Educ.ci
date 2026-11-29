# Educ.ci

**Le sentier du savoir** — le programme scolaire ivoirien en jeu, du préscolaire au CM2, avec un conte du terroir à chaque obstacle franchi.

Ce dossier contient la spécification produit et les deux films de présentation.

## Contenu

| Fichier | Description |
|---|---|
| `SPEC.md` | Spécification produit complète (vision, personas, pédagogie, technique, économie, roadmap) |
| `out/01-pitch.mp4` | Film de présentation — 30 s, 1920×1080 |
| `out/02-conte-ep01.mp4` … `02-conte-ep05.mp4` | Les 5 épisodes du conte d'Ananzè — 30 s chacun, format réel de la récompense |
| `out/posters/*.png` | Images d'arrêt, utilisables comme vignettes de présentation |
| `motion/pitch.html` | Source de la scène du pitch |
| `motion/conte-ep01.html` | Source de l'épisode, gabarit réutilisable pour les 44 autres |
| `motion/render.mjs` | Rendu déterministe HTML → MP4 (Chromium + ffmpeg) |
| `motion/stills.mjs` | Extraction d'images fixes pour le contrôle qualité |
| `content/cp1/obstacle-01.json` … `obstacle-05.json` | MVP : 150 exercices du CP1 (5 obstacles × 5 épreuves × 6 exercices) |
| `app/` | Prototype MVP jouable (PWA hors-ligne, CP1 uniquement) : carte, exercices, récompenses, espace parent |
| `TEST-PROTOCOL.md` | Protocole de test utilisateur (20 enfants, 3 semaines, critères Go/No-Go) |

## Le concept en une phrase

L'enfant franchit des épreuves de 4 minutes ; un obstacle franchi (cinq épreuves) débloque un épisode de 30 secondes d'un conte ivoirien. Cinq épisodes par conte, un conte par année scolaire, neuf années : **45 épisodes**.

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

# contrôle qualité : images fixes à des instants précis
node stills.mjs conte-ep01.html ../out/stills/check 2.2,12.5,22.5,29.2
```

Chaque scène expose `window.seek(t)` : tout l'état visuel est calculé à partir du temps, sans transition CSS. Le rendu est donc reproductible image par image, ce qui permet de versionner l'animation comme du code.

## Produire un nouvel épisode (ou un nouveau conte)

1. Copier `motion/conte-ep01.html` (ou tout autre épisode).
2. Changer le titre, les cinq blocs de narration (balises `#n2` à `#n6`), le carton de fin et le badge.
3. Ajuster le décor : palette, silhouettes, personnage, tambour.
4. Rendre en 30 s.

Les cinq épisodes d'Ananzè (`conte-ep01.html` … `conte-ep05.html`) sont déjà produits et rendus (`out/02-conte-ep01.mp4` … `out/02-conte-ep05.mp4`).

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

## Prochaines étapes

Voir la section 12 de `SPEC.md`. En résumé : un palier (CP1), un conte, 150 exercices, français seulement, hors-ligne — puis test sur 20 enfants avant d'écrire une ligne de paiement.
