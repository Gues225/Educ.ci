# Educ.ci — Protocole de test utilisateur (Étape 3)

**Objectif :** valider la boucle de motivation (épreuves → épisode → fragment) sur 20 enfants CP1, avant d'écrire une ligne de paiement.

**Critère de succès (spec §12.1) :** rétention J14 > 40 % ET au moins 10 enfants ayant terminé le conte sans relance d'un adulte.

---

## 1. Recrutement

- **Cible :** 20 enfants en CP1 (6-7 ans), niveau de lecture débutant à intermédiaire.
- **Profil :** mix genre, mix école publique / privée, mix quartiers (urbain + péri-urbain).
- **Inclusion :** enfant sait tenir une tablette/telephone, parent disponible 15 min/jour pendant 3 semaines.
- **Exclusion :** enfant déjà en difficulté lourde de lecture (pour ne pas confondre l'outil avec un rattrapage), enfant avec trouble non diagnostiqué.
- **Consentement :** formulaire parent signé (anonymisation des données, droit de retrait à tout moment).

## 2. Matériel

- 1 tablette ou téléphone Android par enfant (prêt ou appareil familial), avec l'app installée (PWA, hors-ligne).
- Les 5 épisodes d'Ananzè (`out/02-conte-ep0{1..5}.mp4`) embarqués.
- 1 guide parent (1 page) : « 15 minutes par jour, sans bataille, laissez l'enfant choisir ».
- Carnet d'observation parent (papier ou formulaire en ligne).

### Contrôle avant remise (10 minutes, sur l'appareil de l'enfant)

1. Ouvrir `https://educci.vercel.app` dans Chrome, puis « Ajouter à l'écran d'accueil ».
2. **Audio au haut-parleur** : couper le casque, lancer l'épreuve 1.1, toucher 🔊, entendre la syllabe. Vérifier le volume média (pas seulement sonnerie).
3. **Hors-ligne** : activer le mode avion, rouvrir l'app depuis l'icône, rejouer un exercice et un épisode déjà vus.
4. **Progression** : réussir une épreuve (au moins 4 bonnes réponses sur 6), vérifier l'étoile, revenir à la carte, recharger l'app : l'étoile doit rester. Vérifier aussi qu'une épreuve ratée (moins de 4/6) affiche « Presque ! » et ne débloque pas la suivante.
5. **Espace parent** : vérifier les totaux, puis exporter le JSON (il servira de référence pour le jour 21).

Si un point échoue, noter le modèle d'appareil et la version d'Android avant de remettre l'appareil.

## 3. Déroulement (3 semaines)

### Semaine 0 — Installation (jour 0)
- Visite à domicile ou à l'école : installation de l'app, démo de 5 min à l'enfant et au parent.
- Épisode 1 offert immédiatement (pic émotionnel, spec §5.2).
- Remise du guide parent et du carnet d'observation.

### Semaines 1 à 3 — Usage autonome
- L'enfant joue seul, 15 min/jour, le soir ou le mercredi.
- Le parent observe sans intervenir, note dans le carnet :
  - Durée de la session.
  - Humeur de l'enfant (😊 😐 😞).
  - A-t-il fallu relancer ? (oui/non, combien de fois)
  - A-t-il regardé l'épisode ? (oui/non, jusqu'au bout ?)
  - Commentaire libre.

### Jour 14 — Point intermédiaire
- Appel téléphonique au parent (5 min) : premier bilan, blocages, questions.
- Vérification technique : l'app fonctionne-t-elle encore hors-ligne ?

### Jour 21 — Bilan final
- Visite ou appel : questionnaire parent (10 questions) + entretien enfant (5 min, adapté à l'âge).
- Récupération des données techniques (export local de l'app).

## 4. Métriques collectées

### Quantitatives (automatiques, depuis l'app)

| Métrique | Source | Cible |
|---|---|---|
| Rétention J14 | Connexion à l'app au jour 14 | > 40 % |
| Complétion du conte | Épisode 5 débloqué | ≥ 10 enfants |
| Étoiles moyennes par épreuve | Stockage local | ≥ 2.0 / 3 |
| Temps moyen par épreuve | Timestamps | 3-5 min |
| Taux de réussite par exercice | Résultats | > 70 % |
| Nombre de relances parent | Carnet | ≤ 1 par session en moyenne |
| Sessions par semaine | Timestamps | ≥ 3 |

### Qualitatives (carnet + entretien)

- L'enfant demande-t-il à jouer spontanément ?
- Le parent perçoit-il une amélioration de la motivation ?
- L'épisode est-il regardé jusqu'au bout ?
- Le fragment (image + phrase) est-il consulté ?
- Points de friction : compréhension des consignes, taille des boutons, audio.

## 5. Tableau de bord de suivi (hebdomadaire)

Chaque vendredi, synthèse anonymisée :
- Nombre d'enfants actifs cette semaine.
- Obstacles franchis (cumul).
- Épisodes débloqués (cumul).
- Problèmes techniques signalés.
- Décision : continuer / ajuster / arrêter.

## 6. Grille d'observation parent (à remplir chaque session)

```
Date : ___/___/___   Durée : ___ min   Humeur : 😊 / 😐 / 😞
Relance nécessaire ? Oui / Non (combien : ___)
Épisode regardé ? Oui / Non (jusqu'au bout ? Oui / Non)
Commentaire libre : ___________________________________________
```

## 7. Entretien final enfant (5 min, adapté à l'âge)

1. Tu as aimé jouer ? (oui/non/pourquoi)
2. Quelle partie tu as préférée ? (exercices / épisode / carte)
3. Tu as compris l'histoire d'Ananzè ? (oui/non, raconte)
4. Tu veux continuer à jouer ? (oui/non)
5. Si tu pouvais changer une chose ? (ouvert)

## 8. Critères de décision (fin de l'étape 3)

| Résultat | Décision |
|---|---|
| Rétention J14 > 40 % ET ≥ 10 enfants ont fini le conte | ✅ Passer à l'étape 4 (paiement + autres paliers) |
| Rétention J14 entre 25 et 40 % | ⚠️ Itérer sur la boucle (fragments ? durée ?) puis re-tester sur 10 enfants |
| Rétention J14 < 25 % | ❌ Revoir le concept de fond (motivation, format) |
| ≥ 10 enfants ont fini mais rétention faible | ⚠️ Le conte attire mais les exercices rebutent → revoir le moteur |
| Problèmes techniques majeurs (> 3 enfants bloqués) | ❌ Corriger avant tout |

## 9. Contrôle automatisé avant la vague de test

Sur un poste de développement (Chromium installé) :

```bash
node tools/validate.mjs    # contenu, réponses, audio, livrables
node motion/e2e.mjs        # 150 exercices, 5 récompenses, audio, hors-ligne, mobile 390x844
node motion/qa-fixes.mjs   # seuil 4/6, échec sans étoile, libellés audio, clavier, cibles, quota
node motion/regressions.mjs # double validation, appariement, Recommencer, carte 320 px
node motion/shots.mjs      # captures de contrôle dans out/stills/
```

`motion/e2e.mjs` doit afficher `SUCCÈS — parcours complet validé` : 150 exercices, 25 épreuves, 75 étoiles, 5 vidéos, 0 erreur console, audio et mode hors-ligne opérationnels. `motion/qa-fixes.mjs` doit afficher `OK — correctifs d'audit vérifiés` et `motion/regressions.mjs` `OK — non-régression des bugs P1/P2 vérifiée`.

## 10. Livrables de l'étape 3

- [ ] 20 enfants recrutés et consentements signés
- [ ] App installée et fonctionnelle hors-ligne sur tous les appareils
- [ ] Carnets d'observation collectés (3 semaines)
- [ ] Données techniques exportées
- [ ] Entretiens finaux réalisés
- [ ] Rapport de synthèse (1 page) avec décision Go/No-Go

---

*Protocole rédigé le 29/11/2026. À ajuster selon le contexte terrain (école vs domicile).*
