# Publication Google Play

L'app Android est une **Trusted Web Activity** (TWA) générée avec Bubblewrap : elle ouvre `https://roguekill.nobrainnogame.ghom.fr` en plein écran, sans barre d'adresse. Chaque push sur `main` met donc à jour le jeu sans republier l'APK.

## À compléter avant publication

- [ ] `public/legal/legal.html` : remplacer `CONTACT_EMAIL` et compléter l'identité légale (nom ou raison sociale, SIRET si micro-entreprise, adresse). Obligatoire pour vendre une app.
- [ ] `public/.well-known/assetlinks.json` : remplacer les deux empreintes SHA-256 (voir étape 3).
- [ ] Décider du sort de la version web gratuite (voir « Version web » plus bas).

## 1. Générer le projet Android

```bash
npm i -g @bubblewrap/cli
cd twa
bubblewrap init --manifest https://roguekill.nobrainnogame.ghom.fr/manifest.webmanifest
# accepter les valeurs de twa-manifest.json (package fr.ghom.roguekill), créer la clé d'upload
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
| Catégorie | Jeux > Stratégie |
| Contact | e-mail public obligatoire |
| Confidentialité | https://roguekill.nobrainnogame.ghom.fr/legal/privacy.html |

**Description courte (FR, 80 car.)** : Roguelike deckbuilder tactique sur grille hexagonale, 100 % procédural.

**Description longue (FR)** :
> Pousse, attire et piège tes ennemis sur une grille hexagonale. Construis ton deck au fil d'une ascension procédurale : cartes, ennemis, héros, reliques, boss et même la musique sont générés à chaque partie. 20 lignées à combiner, des réactions en chaîne, des automates à faire monter de niveau, et aucune progression de puissance entre les parties : seulement plus de variété. Pensé pour jouer à une main, en portrait. Sans publicité, sans achat intégré, sans collecte de données.

**Short description (EN)**: Tactical hex-grid roguelike deckbuilder, fully procedural.

**Visuels requis** : icône 512×512 (`public/icons/icon-512.png`), image de présentation 1024×500, au moins 2 captures téléphone (portrait).

## 5. Questionnaires

- **Sécurité des données** : aucune donnée collectée, aucune donnée partagée. Le chiffrement en transit est assuré (HTTPS).
- **Classification du contenu (IARC)** : violence fantastique légère (monstres pixel art, pas de sang réaliste), pas d'interaction entre joueurs, pas d'achat intégré, pas de pub. Attendu : PEGI 7 / Everyone 10+.
- **Public cible** : 13 ans et plus (évite le programme « Familles »).
- **Publicités** : non. **Accès à l'app** : aucun identifiant nécessaire.

## Version web

Le jeu reste jouable gratuitement sur le web à la même adresse. Une TWA ne peut pas l'empêcher. Options : l'assumer (l'achat finance le développement), ou plus tard restreindre le web à une démo en détectant le lancement depuis l'app (`document.referrer` commence par `android-app://fr.ghom.roguekill`).

## Pages légales

`public/legal/` : `privacy.html`, `terms.html`, `legal.html`, `credits.html`. Accessibles en jeu via Menu > Crédits & légal.
