# Publication Google Play

L'app Android est une **Trusted Web Activity** (TWA) générée avec Bubblewrap : elle ouvre `https://roguekill.nobrainnogame.ghom.fr` en plein écran, sans barre d'adresse. Chaque push sur `main` met donc à jour le jeu sans republier l'APK.

## À compléter avant publication

- [ ] `public/.well-known/assetlinks.json` : remplacer les deux empreintes SHA-256 (voir étape 3).

## 1. Générer le projet Android

```bash
npm i -g @bubblewrap/cli
cd twa
bubblewrap init --manifest https://roguekill.nobrainnogame.ghom.fr/manifest.webmanifest
# accepter les valeurs de twa-manifest.json (package fr.nobrainnogame.roguekill), créer la clé d'upload
bubblewrap build          # produit app-release-bundle.aab et app-release-signed.apk
```

Ne jamais committer le keystore (ignoré par `twa/.gitignore`). Le sauvegarder hors du dépôt : le perdre empêche de publier des mises à jour.

## 2. Play Console

1. Compte développeur (25 $ une fois) avec vérification d'identité.
2. **Profil de paiement / compte marchand** : obligatoire pour une app payante.
3. Créer l'app : nom « RogueKill », jeu, **payante**.
4. Prix : 1,00 € (Play convertit pour les autres pays ; Google prélève 15 %).
5. Envoyer le `.aab` en test interne, puis production. Les nouveaux comptes personnels doivent faire un **test fermé de 14 jours avec au moins 12 testeurs** avant la production.

## 3. Lier le site à l'app (Digital Asset Links)

Dans Play Console > Intégrité de l'application > Signature d'application, copier l'empreinte SHA-256 de la **clé de signature d'app** et celle de la **clé d'importation**, les mettre dans `public/.well-known/assetlinks.json`, pousser, puis vérifier `https://roguekill.nobrainnogame.ghom.fr/.well-known/assetlinks.json`. Sans ça, l'app affiche une barre d'adresse Chrome.

## 4. Fiche Play Store

| Champ | Valeur |
|---|---|
| Titre | RogueKill |
| Développeur (nom affiché) | NoBrainNoGame |
| Catégorie | Jeux > Stratégie |
| Contact | camille.abella@proton.me |
| Confidentialité | https://roguekill.nobrainnogame.ghom.fr/legal/privacy.html |

**Description courte (FR, 80 car.)** : Roguelike deckbuilder tactique sur grille hexagonale, 100 % procédural.

**Description longue (FR)** :
> Pousse, attire et piège tes ennemis sur une grille hexagonale. Construis ton deck au fil d'une ascension procédurale : cartes, ennemis, héros, reliques, boss et même la musique sont générés à chaque partie. 20 lignées à combiner, des réactions en chaîne, des automates à faire monter de niveau, et aucune progression de puissance entre les parties : seulement plus de variété. Pensé pour jouer à une main, en portrait. Sans publicité, sans achat intégré, sans collecte de données. Le jeu est open source et jouable gratuitement sur le web : le prix est un soutien symbolique à son auteur.

**Short description (EN)**: Tactical hex-grid roguelike deckbuilder, fully procedural.

**Visuels requis** : icône 512×512 (`public/icons/icon-512.png`), image de présentation 1024×500, au moins 2 captures téléphone (portrait).

## 5. Questionnaires

- **Sécurité des données** : aucune donnée collectée, aucune donnée partagée. Le chiffrement en transit est assuré (HTTPS).
- **Classification du contenu (IARC)** : violence fantastique légère (monstres pixel art, pas de sang réaliste), pas d'interaction entre joueurs, pas d'achat intégré, pas de pub. Attendu : PEGI 7 / Everyone 10+.
- **Public cible** : 13 ans et plus (évite le programme « Familles »).
- **Publicités** : non. **Accès à l'app** : aucun identifiant nécessaire.

## Version web

Assumé : le jeu reste gratuit sur le web et le code est public sur GitHub. Le 1 € du Play Store est un soutien symbolique à l'auteur (indiqué dans les mentions légales et les conditions).

## Pages légales

`public/legal/` : `privacy.html`, `terms.html`, `legal.html`, `credits.html`. Accessibles en jeu via Menu > Crédits & légal.

## Mises à jour et changelog

- Le contenu du jeu est servi par le site : un push sur `main` met à jour l'app Android sans passer par le Play Store. L'alerte en jeu propose alors d'actualiser.
- `startUrl` vaut `/?twa=<appVersionCode>` : le jeu sait qu'il tourne dans l'app et connaît la version de sa coque. À chaque nouvel APK, augmenter `appVersionCode` et le nombre dans `startUrl`, puis ajouter `"store": <appVersionCode>` à l'entrée de `changelog.json` : l'alerte renverra alors les joueurs à l'ancienne coque vers le Play Store.

## Services de jeux Play (succès)

La coque Android contient du code natif (`twa/app/src/main/java/.../PlayGamesBridge.java`) : `twa/app/` est donc versionné. Ne pas relancer `bubblewrap update`, qui l'écraserait ; utiliser `bubblewrap build` ou `./gradlew bundleRelease`.

Fonctionnement : au lancement, la coque se connecte à Play Jeux (connexion automatique v2) et ouvre un canal `postMessage` vers la page (Chrome 115+, relation `use_as_origin` dans `assetlinks.json`). Le jeu (`src/engine/playgames.ts`) envoie la liste de ses déblocages ; la coque débloque les succès Play correspondants (`ach_<id>` dans `games-ids.xml`). L'onglet Exploits du Codex affiche un bouton « Google Play » qui ouvre l'écran natif des succès.

Configuration (Play Console) :

1. Services de jeux Play > Configuration et gestion > Configuration : créer le projet de jeu et le lier à l'app.
2. Ajouter des identifiants Android : package `fr.nobrainnogame.roguekill`, empreinte SHA-1 de la **clé de signature d'app** (Intégrité de l'application). Ajouter aussi celle de la clé d'importation pour tester un APK signé localement.
3. Succès : `node scripts/play-achievements.mjs <langue par défaut> [sortie.zip]` génère les icônes, complète `twa/play-games/ACHIEVEMENTS.md` et produit un ZIP avec tous les succès absents de `games-ids.xml`. Dans Succès > « Importer des succès », envoyer ce ZIP. Limites de Play : 400 succès et 2000 points par jeu, multiples de 5. Le barème d'attribution des points (paliers 5 / 10 / 15 / 20 pts et règle pour les ajouts futurs) est documenté dans `twa/play-games/ACHIEVEMENTS.md` et encodé dans `scripts/play-achievements.mjs` (`pointsOf`).
4. « Obtenir les ressources » et reporter `game_services_project_id` et les ID `ach_…` dans `twa/app/src/main/res/values/games-ids.xml`. Tant que l'ID de projet vaut `000000000000`, Play Jeux est désactivé.
5. Ajouter les comptes testeurs (Services de jeux Play > Testeurs), puis publier le projet de jeu.
6. Augmenter `appVersionCode` dans `twa/twa-manifest.json` et `twa/app/build.gradle`, construire, publier sur une piste de test.
