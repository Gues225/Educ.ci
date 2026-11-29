# Educ.ci — Spécification produit

**Le sentier du savoir**
Plateforme d'apprentissage gamifiée pour le primaire ivoirien, du préscolaire au CM2, bilingue français / anglais.

| | |
|---|---|
| Version du document | 1.0 |
| Date | 28 novembre 2026 |
| Statut | Spécification de travail — à valider par un comité pédagogique |
| Portée | Vision, produit, pédagogie, technique, économie, feuille de route |
| Hors portée | Code de production, plan marketing détaillé, statuts juridiques |

> **Note de lecture.** Les chiffres de marché et les éléments de politique éducative sont volontairement laissés en `[à sourcer]` : ils doivent être vérifiés auprès du MENA et d'une étude terrain avant d'être publiés. Les choix de conception, eux, sont tranchés.

---

## 1. Résumé exécutif

Educ.ci transforme le programme scolaire ivoirien en **sentier** : l'enfant franchit des obstacles courts, et chaque obstacle franchi débloque **un épisode de 30 secondes d'un conte du terroir**. Un conte complet = 5 épisodes = 5 obstacles. Neuf paliers, de la petite section au CM2, donc neuf contes et quarante-cinq épisodes.

Trois convictions portent le produit :

1. **La motivation est le goulot d'étranglement, pas l'accès au contenu.** Le programme existe, les manuels existent. Ce qui manque, c'est une raison de s'asseoir quinze minutes de plus.
2. **La récompense doit être culturellement désirable.** Une série de contes ivoiriens animés vaut mieux qu'un badge générique : elle donne à l'enfant une raison de revenir *et* à ses parents une raison d'être fiers.
3. **Le hors-ligne n'est pas une option.** Une application qui exige une connexion permanente exclut une partie de sa cible dès le premier écran.

Le produit se vend **au parent**, pas à l'enfant, et s'utilise **par l'enfant**. Cette asymétrie structure toute l'interface : l'enfant voit un sentier et des contes, le parent voit une progression et une facture.

---

## 2. Problème

### 2.1 Ce que vivent les familles

Le soir, après le travail, un parent ouvre le cahier de son enfant. Il ne sait pas toujours quoi faire : le programme a changé depuis son époque, la leçon du jour n'est pas claire, et la séance se termine en tension. L'enfant, lui, a passé la journée assis ; ce qu'on lui propose le soir ressemble à une punition.

Côté école, l'enseignant de cours préparatoire gère une classe hétérogène avec peu de matériel individualisé. Les élèves qui décrochent décrochent tôt : la lecture non maîtrisée en fin de CP1 est un point de bascule documenté dans la littérature sur l'apprentissage de la lecture `[à sourcer]`.

### 2.2 Les quatre frictions

| Friction | Effet observé | Réponse Educ.ci |
|---|---|---|
| **Ennui** | L'enfant évite le travail supplémentaire | Format jeu, sessions de 4 minutes, progression visible |
| **Manque de repères du parent** | Le parent ne peut pas aider | Espace parent : ce qui est acquis, ce qui bloque, quoi faire |
| **Coût des données** | Les apps vidéo sont abandonnées | Packs hors-ligne de 30–60 Mo, mode audio seul |
| **Barrière de langue** | Le français scolaire n'est pas la langue de la maison | Interface et langue d'apprentissage réglées séparément |

### 2.3 Ce que le produit n'est pas

- Pas un réseau social, pas de chat, pas de classement public entre enfants.
- Pas un remplacement de l'enseignant ni du programme officiel.
- Pas une application de « soutien scolaire » avec des professeurs en visio.
- Pas un catalogue de vidéos : les contes ne se regardent pas librement, ils se **méritent**.

---

## 3. Utilisateurs

### 3.1 Persona principal — l'enfant (5 à 11 ans)

| | |
|---|---|
| Contexte | Android d'entrée de gamme partagé ou personnel, connexion intermittente |
| Autonomie | Lit peu ou pas en dessous du CE1 : l'interface doit fonctionner à l'icône et à la voix |
| Session type | 8 à 15 minutes, le soir ou le mercredi |
| Motivation | Voir la suite du conte, remplir la carte, débloquer le totem |
| Peur | Se tromper devant quelqu'un, être noté |

**Job to be done :** *« Quand je dois réviser, je veux que ça ressemble à un jeu, pour ne pas avoir l'impression de travailler. »*

### 3.2 Persona secondaire — le parent

| | |
|---|---|
| Profil | 28–45 ans, urbain ou périurbain, revenu modeste à moyen |
| Rapport à l'école | Forte aspiration, faible confiance en sa capacité à aider |
| Décision d'achat | Arbitre entre plusieurs dépenses ; sensible au bouche-à-oreille et à l'enseignant |
| Attente | Savoir si l'enfant progresse réellement, sans surveiller chaque minute |

**Job to be done :** *« Quand mon enfant travaille seul, je veux une preuve de progrès, pour ne pas culpabiliser de ne pas être derrière lui. »*

### 3.3 Persona tertiaire — l'enseignant (V2)

Prescripteur et futur acheteur en établissement. Ne pas le traiter comme un utilisateur de la V1, mais **le consulter dès la conception** : c'est lui qui valide la crédibilité pédagogique et qui recommandera l'app aux parents.

### 3.4 Anti-persona

- Foyer sans smartphone Android ni tablette.
- Enfant hors du système ivoirien (le contenu est aligné sur un programme national précis).
- Utilisateur cherchant des cours particuliers en direct.

---

## 4. Proposition de valeur

**Pour l'enfant :** « Ton programme devient un sentier. Chaque obstacle franchi, c'est un épisode de ton conte. »

**Pour le parent :** « Quinze minutes par jour, sans bataille, et vous voyez exactement ce que votre enfant maîtrise. »

**La phrase de vente :** *Le programme ivoirien, en jeu, du CP1 au CM2 — et un conte du terroir à la clé.*

---

## 5. Le produit

### 5.1 Vocabulaire du produit

À figer dès maintenant : ces mots reviennent partout, dans le code comme dans le marketing.

| Terme | Définition | Équivalent technique |
|---|---|---|
| **Palier** | Une année scolaire (PS, MS, GS, CP1, CP2, CE1, CE2, CM1, CM2) | `stage` |
| **Obstacle** | Un bloc de compétences à franchir (5 par palier) | `chapter` |
| **Épreuve** | Une session de jeu de 3 à 5 minutes | `challenge` |
| **Exercice** | Une question ou une manipulation | `item` |
| **Conte** | L'histoire d'un palier, en 5 épisodes | `tale` |
| **Épisode** | Une vidéo de 30 secondes | `episode` |
| **Totem** | L'avatar animal de l'enfant, qui évolue | `totem` |

### 5.2 Le Sentier — structure de progression

```
Palier (année)
 └── Obstacle 1 ──► Épisode 1 du conte
      ├── Épreuve 1.1
      ├── Épreuve 1.2
      ├── Épreuve 1.3
      ├── Épreuve 1.4
      └── Épreuve 1.5  ← « grande épreuve » : mélange les acquis
 └── Obstacle 2 ──► Épisode 2
 ...
 └── Obstacle 5 ──► Épisode 5 (fin du conte) + totem évolué
```

**Règles de déblocage**

- Une épreuve se débloque quand la précédente est franchie (≥ 2 étoiles sur 3).
- Un obstacle se franchit quand ses 5 épreuves sont franchies.
- L'épisode se débloque **immédiatement** à la fin de l'obstacle, en lecture plein écran — c'est le pic émotionnel, il ne doit pas être différé par un écran de paiement.
- **Entre deux épisodes, la récompense ne disparaît pas :** chaque épreuve franchie donne un *fragment* — une image du conte et une phrase de narration, ajoutées à un carnet. L'enfant voit le conte se construire avant de le voir en entier. C'est ce qui tient la motivation sur les cinq épreuves d'un obstacle.
- Un obstacle peut être rejoué à volonté ; l'épisode n'est débloqué qu'une fois mais reste consultable dans la « Bibliothèque des contes ».

**Ce qui rend la progression lisible :** une carte unique, verticale ou sinueuse, avec neuf villages. L'enfant voit toujours où il est, ce qui l'attend, et ce qu'il a déjà traversé.

### 5.3 Les Épreuves — le moteur d'exercices

**Format :** 5 à 8 exercices par épreuve, 3 à 5 minutes, une seule compétence dominante par épreuve.

**Typologie d'exercices (V1)**

| Type | Description | Âge cible |
|---|---|---|
| `qcm_audio` | Écouter, choisir parmi 3–4 propositions | PS → CE1 |
| `qcm_texte` | Lire, choisir | CP1 → CM2 |
| `appariement` | Relier deux colonnes (son ↔ lettre, mot ↔ image) | CP1 → CE1 |
| `glisser_deposer` | Ordonner des syllabes, compléter une opération | CP1 → CM2 |
| `saisie_courte` | Réponse numérique ou mot | CE1 → CM2 |
| `comptage` | Dénombrer des objets affichés | PS → CP1 |
| `trace` | Tracer une lettre ou un chiffre au doigt | PS → CP1 |

**Moteur de difficulté**

Chaque compétence porte un niveau de maîtrise estimé (0–100) mis à jour après chaque exercice :

```
maîtrise' = maîtrise + k × (résultat − maîtrise)
```

avec `k` plus élevé en début d'apprentissage, plus faible ensuite, et un bonus de rapidité plafonné. L'algorithme exact est détaillé en annexe technique ; le point important est qu'**il ne pénalise jamais durablement une erreur** : une erreur fait baisser la maîtrise, jamais bloquer.

**Feedback**

- Bonne réponse : validation immédiate, son court, jamais de fanfare excessive.
- Mauvaise réponse : on montre *pourquoi*, avec un indice visuel ou audio. Deuxième essai autorisé. L'échec n'est pas un écran rouge, c'est un « essaie encore ».
- Fin d'épreuve : étoiles, puis retour à la carte.

**Étoiles**

| Étoile | Condition |
|---|---|
| 1 | Épreuve terminée |
| 2 | ≥ 70 % de réussite |
| 3 | ≥ 90 % de réussite **et** aucun indice utilisé |

### 5.4 La Récompense — les contes du terroir

**Le principe.** Chaque palier possède son conte, une histoire ivoirienne courte, instructive, découpée en cinq épisodes de 30 secondes. L'épisode est la récompense : il n'apparaît qu'après l'effort, et il se termine toujours sur une accroche.

**Contraintes éditoriales dures**

1. **30 secondes exactement.** C'est un format, pas un ordre de grandeur. Au-delà, la production dérape et l'attention de l'enfant décroche.
2. **Une seule idée par épisode.** Un épisode = un événement.
3. **Cliffhanger obligatoire.** Chaque épisode se termine sur une question ou une promesse.
4. **Une morale, jamais formulée comme une morale.** Elle se déduit de l'histoire ; l'expliciter tue le plaisir.
5. **Ancrage local vérifiable.** Un lieu, un fleuve, un animal, un instrument, un plat — un élément réel de Côte d'Ivoire par épisode.
6. **Aucune violence graphique, aucune moquerie d'un groupe.**

**Le gabarit en six temps (à l'intérieur de chaque épisode)**

C'est exactement la structure du fichier `motion/conte-ep01.html` : cinq secondes par case.

| Temps | Rôle | Exemple (Ananzè, ép. 1) |
|---|---|---|
| 0–5 s | Carton d'ouverture | Conte, palier, « Épisode 1 · Le départ » |
| 5–10 s | Situation | « Au bord du Bandama vivait Ananzè, l'araignée aux huit pattes. » |
| 10–15 s | Complication | « Elle avait faim. Une faim qui ne se remplissait jamais. » |
| 15–20 s | Piège | « Alors elle tissait des pièges, et souriait à ceux qui tombaient dedans. » |
| 20–25 s | Bascule | « Un jour, on parla d'un tambour d'or, gardé par le génie de la forêt. » |
| 25–30 s | Promesse + carton de fin | « Ananzè partit. Ses huit pattes ne tremblaient pas. » puis « Épisode 2 · La rivière qui parle » |

**Catalogue V1 (9 contes)**

| Palier | Conte | Compétence fil rouge |
|---|---|---|
| PS | *Le petit caméléon qui changeait de couleur* | Couleurs, formes, écoute |
| MS | *Les sept graines de Kolia* | Compter jusqu'à 10, rythme |
| GS | *Le tambour qui appelait la pluie* | Sons, syllabes, traces |
| CP1 | *Ananzè et le tambour d'or* | Lecture des premières syllabes |
| CP2 | *La tortue qui portait sa maison* | Phrases courtes, addition |
| CE1 | *Le chasseur et l'oiseau qui savait compter* | Nombres, compréhension |
| CE2 | *La fille du fleuve Bandama* | Récit, unités de mesure |
| CM1 | *Le marché de Bouaké* | Problèmes, monnaie, proportions |
| CM2 | *Le fils du forgeron* | Textes longs, CEPE |

> Les contes doivent être **collectés** (conteurs, bibliographie, traditions orales) et non inventés de toutes pièces. Chaque conte est crédité à sa source, avec accord écrit du conteur quand la version est vivante.

**Économie de production.** 45 épisodes × 30 s = 22 min 30 s de film. C'est peu en durée, beaucoup en nombre de plans. Le levier est un **système de motion design réutilisable** (section 7) : un gabarit, une bibliothèque de personnages et de décors, une palette unique. Objectif : 3 semaines pour un conte complet à partir du deuxième.

### 5.5 Le mode bilingue

C'est la partie la plus mal comprise des produits éducatifs, donc celle qui doit être spécifiée le plus précisément.

**Deux réglages indépendants, pas un seul.**

| Réglage | Valeur | Effet |
|---|---|---|
| `uiLocale` | `fr` \| `en` | Langue des boutons, menus, consignes de navigation |
| `contentLocale` | `fr` \| `en` | Langue des exercices et des contes |

Cela produit quatre combinaisons utiles :

1. **FR + FR** — l'élève francophone standard.
2. **FR + EN** — un francophone qui apprend l'anglais, sans perdre ses repères d'interface.
3. **EN + EN** — l'élève anglophone.
4. **EN + FR** — un anglophone qui apprend le français.

**Conséquence majeure : on ne traduit pas les exercices de lecture.**

Un exercice de lecture en français porte sur les correspondances graphème-phonème du français (`ou`, `an`, `oi`…). En anglais, la progression est différente (`satpin`, mots CVC, digrammes `sh`, `ch`, `th`…). Traduire « Les syllabes » en « Syllables » donne un exercice **pédagogiquement faux**.

Donc :

| Domaine | Traitement |
|---|---|
| Mathématiques | Contenu partagé, seule la consigne est localisée |
| Lecture / écriture | **Deux banques distinctes**, deux progressions distinctes |
| Contes | Doublage et sous-titres dans les deux langues, même histoire |
| Interface | Un seul jeu de chaînes, deux locales |

**Ce qui est traduit vs. ce qui est réécrit**

- *Traduit* : navigation, consignes génériques, espace parent, noms des paliers.
- *Réécrit* : tout exercice de langue, tout exercice dont la difficulté dépend de la langue.
- *Doublé* : les contes (voix FR et voix EN), avec sous-titres dans les deux langues, activables.

**Accessibilité linguistique.** L'interface enfant en dessous du CE1 est **audio-first** : chaque consigne est jouée, l'écrit est un renfort. Cela sert aussi les enfants dont le français n'est pas la langue maternelle.

**V3 (hors périmètre V1).** Une troisième langue d'appui (baoulé, dioula, bété, sénoufo) en audio pour les consignes du préscolaire. Fort impact potentiel, coût de production élevé, à valider par un pilote.

### 5.6 L'espace parent

Accessible par un code à 4 chiffres (pas par un compte séparé — le parent n'a pas envie d'un mot de passe de plus).

**Trois écrans, pas plus.**

1. **Cette semaine** — temps d'usage, épreuves franchies, compétence la plus travaillée, compétence qui bloque.
2. **Le carnet** — une liste de compétences par matière, avec un état simple : *acquis / en cours / à revoir*.
3. **Réglages** — langues, téléchargement hors-ligne, limite de temps quotidienne, abonnement.

**Principes**

- Aucune donnée nominative inutile. Pas de photo, pas de géolocalisation, pas de contacts.
- Pas de notification culpabilisante. Une seule notification par jour maximum, à l'heure choisie par le parent.
- Le parent peut **suspendre** l'accès aux contes pour privilégier le travail, mais l'interface le déconseille explicitement : la récompense est le moteur.

---

## 6. Modèle pédagogique

### 6.1 Alignement

Le contenu est organisé par **compétences**, pas par chapitres de manuel. Chaque compétence est rattachée à un attendu de fin d'année du programme officiel ivoirien (programmes éducatifs et guides d'exécution du MENA) `[à sourcer : version en vigueur]`.

L'approche retenue est cohérente avec l'APC : on évalue ce que l'enfant **sait faire**, pas ce qu'il **sait réciter**.

### 6.2 Structure d'une compétence

```json
{
  "id": "fr.cp1.lecture.syllabes_cv",
  "stage": "CP1",
  "subject": "lecture",
  "label": { "fr": "Lire les syllabes consonne-voyelle", "en": "Read consonant-vowel syllables" },
  "prerequisites": ["fr.cp1.lecture.sons_simples"],
  "masteryTarget": 80,
  "itemBank": "bank.fr.cp1.syllabes_cv@3"
}
```

### 6.3 Répétition espacée

Une compétence acquise n'est pas acquise pour toujours. Le moteur réinjecte les compétences anciennes dans les épreuves suivantes selon un intervalle croissant (1, 3, 7, 21 jours), à hauteur de 20 % des exercices. Cela évite le classique « il savait en janvier, il ne sait plus en juin ».

### 6.4 Validation par les enseignants

Aucune compétence n'entre en production sans :

1. Une fiche de spécification (attendu, prérequis, exemples d'items, erreurs typiques).
2. La relecture de deux enseignants du niveau concerné.
3. Un test sur 20 enfants réels, avec mesure du taux de réussite et du temps.

Un comité de 5 enseignants (un par cycle) est constitué dès le MVP. Il est rémunéré, pas bénévole.

---

## 7. Design et motion design

### 7.1 Identité

Le produit doit ressembler à la Côte d'Ivoire sans tomber dans le cliché « wax + masque + tam-tam ». La direction retenue : **textile et terre**, formes franches, aplats, aucune ombre portée décorative.

**Palette**

| Rôle | Hex | Usage |
|---|---|---|
| Crème | `#F6EEE0` | Fond principal |
| Encre | `#17120F` | Texte, contours |
| Terracotta | `#BE4326` | Accent chaud, actions |
| Orange soleil | `#F2A03D` | Progression, énergie |
| Vert forêt | `#104E42` | Nature, réussite |
| Indigo wax | `#16305C` | Nuit, contes |
| Or | `#E3B23C` | Récompense, étoiles |

**Typographie**

- Titres : `Arial Black` (ou une grotesque lourde sous licence en V2).
- Narration : `Georgia` italique — la voix du conteur.
- Interface : `Segoe UI` / `Inter`.

**Motifs.** Un treillis de losanges très discret en fond, et une frise de triangles pour les transitions. Deux motifs suffisent ; au-delà, on décore au lieu de raconter.

### 7.2 Le gabarit d'épisode de 30 secondes

Chaque épisode est produit à partir d'un **même fichier de scène**, avec des variables :

```
scène = {
  palier, numero_episode, titre,
  decor: "nuit_foret" | "fleuve" | "marche" | "village",
  personnage: "ananzè" | "tortue" | "cameleon" | ...,
  beats: [ {t: 0, texte: "..."}, ... ]   // 5 beats
}
```

**Contraintes de rendu**

- 1920 × 1080, 30 images/seconde, H.264, `yuv420p`, `+faststart`.
- Aucune transition par fondu au noir entre deux épisodes : on enchaîne.
- Le texte narratif est **toujours** dans la moitié haute, pour rester lisible sur un téléphone en paysage comme en portrait recadré.
- Version verticale 1080 × 1920 dérivée du même fichier, pour le partage social par les parents.

**Budget de production par épisode**

| Poste | Charge |
|---|---|
| Écriture + validation pédagogique | 0,5 j |
| Découpage et storyboard | 0,5 j |
| Animation (gabarit existant) | 1 j |
| Voix FR + EN | 0,5 j |
| Sous-titres + contrôle qualité | 0,25 j |
| **Total** | **≈ 2,75 j/épisode** |

Soit environ **14 jours** pour un conte de 5 épisodes, une fois la bibliothèque d'assets constituée.

### 7.3 Livrables motion joints à cette spec

| Fichier | Rôle |
|---|---|
| `out/01-pitch.mp4` | Film de présentation 30 s — problème, produit, récompense, bilinguisme |
| `out/02-conte-ep01.mp4` | Épisode 1 du conte du CP1, format réel de la récompense |
| `motion/pitch.html` | Source de la scène, modifiable |
| `motion/conte-ep01.html` | Source de l'épisode, gabarit réutilisable |
| `motion/render.mjs` | Rendu déterministe HTML → MP4 |

Les deux films sont générés **en code**, image par image : la même source produit un MP4 reproductible, versionnable et modifiable sans logiciel de montage. C'est ce qui rend le passage à 45 épisodes soutenable.

---

## 8. Architecture technique

### 8.1 Contraintes non négociables

1. **Hors-ligne d'abord.** L'application doit fonctionner sans réseau pendant au moins 7 jours après un téléchargement.
2. **Poids maîtrisé.** Un palier complet ≤ 60 Mo, vidéos incluses.
3. **Android d'entrée de gamme.** Cible : appareil à 2 Go de RAM, Android 8+.
4. **Aucune dépendance à un service tiers critique** pour l'usage quotidien.

### 8.2 Vue d'ensemble

```
┌──────────────────────────────────────────────┐
│  Client PWA (React + Vite) + wrapper Android │
│  ┌────────────┐  ┌───────────┐  ┌──────────┐ │
│  │ Moteur      │  │ Lecture   │  │ Sync     │ │
│  │ d'épreuves  │  │ hors-ligne│  │ (queue)  │ │
│  └────────────┘  └───────────┘  └──────────┘ │
│  IndexedDB : items, réponses, maîtrise, packs │
└───────────────────┬──────────────────────────┘
                    │ HTTPS (différé, idempotent)
┌───────────────────▼──────────────────────────┐
│  API (Node / Fastify)                        │
│  Auth · Progression · Paiement · Contenus    │
└───────────────────┬──────────────────────────┘
        ┌───────────┴───────────┐
        ▼                       ▼
   Postgres                CDN vidéo + packs
   (Supabase)              (Cloudflare R2)
```

### 8.3 Choix techniques

| Brique | Choix | Justification |
|---|---|---|
| Client | PWA React + Vite, wrapper TWA pour le Play Store | Un seul code, installable, mise à jour instantanée |
| Stockage local | IndexedDB (Dexie) | Requêtes par compétence, volume important |
| Service worker | Workbox, stratégie *cache-first* sur les packs | Fonctionnement hors-ligne réel |
| Vidéo | H.264 480p, ~400 kbps, préchargée par palier | Qualité suffisante sur petit écran, poids faible |
| Backend | Fastify + Postgres (Supabase managé) | Coût maîtrisé, temps de mise sur le marché |
| Paiement | Orange Money, MTN MoMo, Wave, Moov via agrégateur | Couverture réelle du marché ivoirien |
| Analytics | Événements agrégés, sans identifiant publicitaire | Conformité et confiance des parents |

### 8.4 Synchronisation

Chaque action produit un événement local immuable (`attempt`, `challenge_completed`, `episode_watched`) écrit dans une file. La file est poussée par lots quand le réseau revient, avec une clé d'idempotence par événement. Le serveur ne fait jamais autorité sur l'état local : il **réconcilie**.

Cas limite à traiter explicitement : deux appareils pour un même enfant (téléphone du père, tablette de la maison). Fusion par `max(maîtrise)` et `union(épisodes vus)` — jamais par écrasement.

### 8.5 Sécurité et vie privée

- Aucun compte enfant avec e-mail. Un profil local + un code parent.
- Données collectées : prénom (facultatif), niveau, réponses aux exercices. Rien d'autre.
- Pas de publicité, pas de SDK de tracking tiers, pas de partage de données.
- Conformité à la loi ivoirienne sur la protection des données à caractère personnel `[à vérifier : référence exacte]` et, si distribution hors CI, RGPD.
- Les contes sont protégés par accord écrit avec les ayants droit ; les assets ne sont pas extractibles en clair.

---

## 9. Modèle de contenu

### 9.1 Manifeste de pack

```json
{
  "packId": "ci.cp1.fr.v1",
  "stage": "CP1",
  "contentLocale": "fr",
  "version": 1,
  "sizeBytes": 48200000,
  "checksum": "sha256:...",
  "tale": {
    "id": "ananzè-tambour-or",
    "title": "Ananzè et le tambour d'or",
    "episodes": [
      { "n": 1, "video": "ep01.mp4", "poster": "ep01.jpg", "subs": ["fr", "en"], "duration": 30 },
      { "n": 2, "video": "ep02.mp4", "poster": "ep02.jpg", "subs": ["fr", "en"], "duration": 30 }
    ]
  },
  "chapters": [
    {
      "n": 1,
      "competencies": ["fr.cp1.lecture.sons_simples"],
      "challenges": ["ch.cp1.01", "ch.cp1.02", "ch.cp1.03", "ch.cp1.04", "ch.cp1.05"],
      "rewardEpisode": 1
    }
  ]
}
```

### 9.2 Item d'exercice

```json
{
  "id": "it.cp1.lect.0042",
  "competency": "fr.cp1.lecture.syllabes_cv",
  "type": "qcm_audio",
  "difficulty": 2,
  "prompt": { "fr": "Touche la syllabe que tu entends.", "en": "Tap the syllable you hear." },
  "audio": { "fr": "mi.mp3", "en": "mee.mp3" },
  "options": ["MA", "MI", "MO"],
  "answer": 1,
  "hints": [{ "type": "visual", "asset": "hint.mi.svg" }],
  "tags": ["syllabe", "consonne-voyelle"]
}
```

### 9.3 Règles d'édition

- Un item ne contient **jamais** deux compétences.
- Un item de lecture ne se traduit pas : il se réécrit.
- Toute banque d'items est versionnée ; un changement de version invalide le cache côté client.
- Les distracteurs sont construits sur des **erreurs réelles** observées en classe, pas au hasard.

---

## 10. Modèle économique

### 10.1 Offre

| Offre | Prix | Contenu |
|---|---|---|
| **Découverte** | Gratuit | 1 palier, 1 conte complet (5 épisodes), 1 langue |
| **Famille** | 2 500 FCFA/mois ou 20 000 FCFA/an | Tous les paliers, deux langues, hors-ligne, jusqu'à 3 enfants |
| **Palier à l'unité** | 1 500 FCFA | Un palier, à vie — pour les revenus irréguliers |
| **École** (V2) | Sur devis | Licences classe, tableau de bord enseignant |

Le paiement à l'unité n'est pas un détail : il capte les foyers qui ne s'engageront jamais sur un abonnement, et il sert de produit d'appel.

### 10.2 Unit economics (hypothèses à valider en pilote)

| Poste | Hypothèse |
|---|---|
| Coût de production d'un conte | 14 j × 2 personnes |
| Coût CDN par enfant actif / mois | ~150 Mo → `[à chiffrer]` |
| Coût support / enfant | faible, support par WhatsApp |
| Panier moyen visé | 2 000 FCFA/mois |
| Objectif de conversion gratuit → payant | 8 % à 12 % |

### 10.3 Acquisition

1. **L'enseignant comme relais.** Un kit gratuit par classe, une fiche à envoyer aux parents.
2. **Le conte comme contenu social.** Les parents partagent la version verticale d'un épisode ; chaque partage porte une invitation.
3. **Les groupes WhatsApp de parents.** Canal dominant en Côte d'Ivoire, à traiter sérieusement, pas comme un détail.
4. **Les radios et les conteurs.** Un conte lu à l'antenne, l'application citée.

---

## 11. Indicateurs

### 11.1 Produit

| Indicateur | Définition | Cible V1 |
|---|---|---|
| Activation | % d'enfants terminant la 1ʳᵉ épreuve le jour de l'installation | > 55 % |
| Rétention J7 | Enfant actif 7 jours après | > 30 % |
| Rétention J30 | Enfant actif 30 jours après | > 15 % |
| Épreuves / semaine / enfant actif | Volume d'usage | ≥ 4 |
| Complétion de conte | % d'enfants ayant vu les 5 épisodes d'un conte | > 20 % |
| Temps médian de session | | 6–12 min |

### 11.2 Pédagogie

| Indicateur | Définition |
|---|---|
| Progression de maîtrise | Δ de maîtrise par compétence sur 4 semaines |
| Compétences bloquantes | Compétences où > 40 % des enfants échouent 3 fois |
| Effet de la récompense | Épreuves/semaine avec vs. sans conte disponible |

### 11.3 Technique

- Taux de sessions hors-ligne réussies (> 95 %).
- Poids moyen téléchargé par enfant.
- Taux d'échec de synchronisation (< 1 %).

---

## 12. Périmètre et feuille de route

### 12.1 MVP (M0 → M2) — « prouver la boucle »

**Dans le périmètre**

- Un seul palier : **CP1** — l'année où la lecture se joue, et donc celle où un entraînement quotidien change le plus de choses. C'est aussi le palier du conte de démonstration joint à cette spec.
- Un conte complet, 5 épisodes de 30 s.
- 5 obstacles × 5 épreuves × 6 exercices = **150 exercices**.
- Français uniquement (interface + contenu).
- Hors-ligne complet sur un seul palier.
- Espace parent en lecture seule.

**Hors du périmètre**

- Paiement.
- Anglais.
- Comptes multi-enfants.
- Tableau de bord enseignant.
- Autres paliers.

**Critère de succès du MVP :** 20 enfants testés pendant 3 semaines, rétention J14 > 40 %, et au moins 10 enfants ayant terminé le conte sans relance d'un adulte.

### 12.2 V1 (M3 → M6) — « vendre »

- Paliers CP1, CP2, CE1, CE2.
- Contes 1 à 4.
- Bilingue FR/EN complet (interface + contes doublés + banque de lecture anglaise).
- Paiement mobile money, offre Famille et Palier à l'unité.
- Mode audio-first pour le préscolaire.
- Version verticale des épisodes pour le partage.

### 12.3 V2 (M7 → M12) — « couvrir »

- Les 9 paliers, 9 contes, 45 épisodes.
- Espace école et licences classe.
- Tableau de bord enseignant.
- Révision espacée complète.

### 12.4 V3 (au-delà)

- Langues nationales en appui audio (pilote baoulé / dioula).
- Mode « deux enfants sur un appareil ».
- Impression de fiches à partir des erreurs observées.
- Partenariats MENA / ONG pour la distribution en zone rurale.

---

## 13. Risques et parades

| Risque | Probabilité | Impact | Parade |
|---|---|---|---|
| **Production vidéo sous-estimée** (45 épisodes) | Élevée | Élevé | Gabarit motion réutilisable ; 1 conte = 1 gabarit ; ne jamais lancer un palier sans son conte prêt |
| **Contenu pédagogiquement faux** | Moyenne | Très élevé | Comité d'enseignants rémunéré ; test sur enfants avant publication ; aucune compétence sans relecture |
| **Droits sur les contes** | Moyenne | Élevé | Contes du domaine public ou collectage avec accord écrit ; crédit systématique |
| **Coût des données pour les familles** | Élevée | Élevé | Packs ≤ 60 Mo, vidéo 480p, mode audio seul, téléchargement en Wi-Fi uniquement par défaut |
| **Confiance des parents** | Moyenne | Élevé | Zéro publicité, zéro chat, zéro donnée revendue ; espace parent transparent |
| **Abandon après la première semaine** | Élevée | Élevé | Récompense tangible dès la 1ʳᵉ épreuve (fragment du conte), épisode complet à la fin du 1ᵉʳ obstacle |
| **Fragmentation Android** | Moyenne | Moyen | Test sur 10 appareils réels d'entrée de gamme dès le MVP |
| **Dépendance à un seul canal d'acquisition** | Moyenne | Moyen | Trois canaux dès la V1 : enseignants, WhatsApp, radio |

---

## 14. Décisions ouvertes

Ces points ne sont **pas** tranchés par cette spec et doivent l'être avant la V1 :

1. **Le premier épisode est-il offert dès l'installation ?** (Recommandation : oui, en intégralité après le premier obstacle — soit environ 20 minutes de jeu. Les fragments couvrent l'attente, mais il faut mesurer si c'est trop long.)
2. **Faut-il un mode « classe » gratuit pour les enseignants dès le MVP ?** (Recommandation : oui, sous forme de kit PDF + accès démo.)
3. **Quel agrégateur de paiement mobile money ?** (À comparer sur les frais et la couverture Wave / Orange / MTN / Moov.)
4. **Le totem est-il un animal unique par enfant ou une collection ?** (Recommandation : une collection — la collection crée plus de retour que l'identité.)
5. **Les contes sont-ils aussi accessibles en podcast audio ?** (Piste forte pour les familles sans smartphone récent.)

---

## 15. Annexe — checklist de lancement d'un palier

- [ ] Conte collecté, accord écrit signé, crédits rédigés
- [ ] 5 épisodes écrits et validés pédagogiquement
- [ ] 5 épisodes animés, doublés FR et EN, sous-titrés
- [ ] 5 obstacles spécifiés, prérequis vérifiés
- [ ] 150 items rédigés, relus par 2 enseignants
- [ ] Test sur 20 enfants, taux de réussite dans la cible
- [ ] Pack généré, checksum vérifié, poids < 60 Mo
- [ ] Parcours testé hors-ligne sur 3 appareils réels
- [ ] Fiche parent rédigée (ce que l'enfant va apprendre)
- [ ] Kit enseignant rédigé

---

*Document rédigé comme support de travail. Toute mise en production exige la validation du comité pédagogique et la vérification des références marquées `[à sourcer]`.*
