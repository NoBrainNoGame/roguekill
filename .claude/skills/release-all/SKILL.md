---
name: release-all
description: Publier une nouvelle version de RogueKill sur toutes les plateformes (Web/Vercel, Google Play, itch.io, Steam) et vérifier la cohérence des succès et versions.
---

# Release multi-plateformes RogueKill

Utiliser cette procédure à chaque nouvelle version du jeu. Avant de publier, lancer `npm run release:check` pour vérifier la cohérence des versions, des succès et des artefacts.

## 1. Préparer la version (obligatoire)

1. Mettre à jour `version` dans `package.json` (patch pour un ajustement, minor pour une fonctionnalité).
2. Ajouter l'entrée correspondante en tête de `changelog.json` (`version`, `date` `AAAA-MM-JJ`, `fr` et `en` avec le même nombre de lignes).
   - Ajouter `"store": <appVersionCode>` **uniquement** si l'APK/AAB Android doit être republié (changement dans `twa/`).
3. Vérifier les tests et la cohérence :
   ```bash
   npm test
   npm run release:check
   ```

## 2. Synchroniser les succès (si lignées, gardiens, ultis, effets ou événements ont changé)

- **Source de vérité** : `UNLOCKS` (`src/game/meta.ts` + `src/game/feats.ts`), généré dynamiquement depuis `ALL_ASPECTS` (20 lignées → 215 succès actifs).
- **Barème Google Play** (plafond 2 000 pts, multiples de 5) : voir `twa/play-games/ACHIEVEMENTS.md` et `scripts/play-achievements.mjs` (`pointsOf`).
  - `5 pts` : découverte, paliers courants et séries par unité (lignée, gardien, ulti, effet, événement).
  - `10 / 15 / 20 pts` : jalons majeurs, défis exigeants et complétion totale.
- **Google Play** :
  ```bash
  node scripts/play-achievements.mjs en-US twa/play-games/import.zip
  ```
  Importer le ZIP dans Play Console > Services de jeux Play > Succès, puis reporter les IDs `ach_*` dans `twa/app/src/main/res/values/games-ids.xml`. Les succès déjà publiés et retirés du jeu doivent être **archivés** dans la Play Console (ils ne peuvent pas être supprimés).
- **Steam** :
  ```bash
  npm run steam:achievements
  ```
  Génère `release/steam-achievements/` (icônes 256×256 débloquées/verrouillées + `achievements.json` + `achievements_loc.vdf`).

## 3. Empaqueter toutes les plateformes

```bash
npm run pack:all
# options utiles : --current-os, --skip-desktop, --skip-android, --skip-steam, --skip-web, --dry-run
```

Produit dans `release/` :
- `release/roguekill-html5.zip` (build standalone itch.io HTML5 + sync `desktop/web`)
- `release/steam-achievements/` (215 succès + 430 icônes + JSON + VDF)
- `release/desktop/` (builds Electron `mac`, `win`, `linux` selon l'OS hôte)
- `twa/app/build/outputs/bundle/release/app-release.aab` (si `twa/android.keystore` et Java sont présents)
- `release/manifest.json` (bilan horodaté)

Pour générer les **3 OS desktop nativement** (Windows `.exe`, macOS `.dmg`/`.zip`, Linux `.AppImage`/`.tar.gz`) avec ou sans `steamworks.js`, lancer le workflow GitHub Actions `.github/workflows/release-desktop.yml` (`steam_app_id = 0` pour itch.io DRM-free, ou l'AppID Steam pour SteamPipe).

## 4. Publier sur chaque plateforme

### A. Web (Vercel) — automatique
```bash
git push origin main
```
Vercel déploie automatiquement `https://roguekill.nobrainnogame.ghom.fr`. La TWA Android en profite aussitôt sans republier l'APK (sauf changement dans `twa/`).

### B. itch.io (`ghomkrosmonaute/roguekill`)
- **Via `butler`** (recommandé, voir `ITCH.md`) :
  ```bash
  V=$(node -p "require('./package.json').version")
  butler push release/roguekill-html5.zip ghomkrosmonaute/roguekill:html5 --userversion "$V"
  # Optionnel (builds desktop téléchargeables) :
  butler push release/desktop/win-unpacked ghomkrosmonaute/roguekill:windows --userversion "$V"
  butler push release/desktop/mac-arm64/RogueKill.app ghomkrosmonaute/roguekill:mac --userversion "$V"
  butler push release/desktop/linux-unpacked ghomkrosmonaute/roguekill:linux --userversion "$V"
  ```
- **Manuellement** : `https://itch.io/game/edit/5685917` → remplacer `roguekill-html5.zip` (cocher *played in browser* + *mobile friendly*), vérifier la cover `store/itch-cover-630x500.png` et cliquer **Save**.

### C. Steam (SteamPipe, voir `STEAM.md`)
1. Vérifier que `desktop/steam_appid.txt` et `desktop/steam/*.vdf` contiennent le vrai `AppID` / `DepotIDs`.
2. Copier `win-unpacked/`, `mac-arm64/`, `linux-unpacked/` dans `release/desktop/`.
3. Uploader :
   ```bash
   steamcmd +login <compte-steamworks> +run_app_build "$(pwd)/desktop/steam/app_build.vdf" +quit
   ```
4. Dans Steamworks > SteamPipe > Builds, assigner le build à `beta` (test) puis `default` (public).

### D. Google Play (Android TWA, voir `STORE.md`)
Uniquement si `twa/` a changé (ex. nouveaux `games-ids.xml`, manifest TWA, code natif) :
1. Augmenter `appVersionCode` / `appVersionName` / `startUrl` (`/?twa=<N>`) dans `twa/twa-manifest.json` et `twa/app/build.gradle`.
2. Construire le bundle avec la machine qui détient `twa/android.keystore` :
   ```bash
   cd twa && ./gradlew bundleRelease   # ou bubblewrap build
   ```
3. Envoyer le `.aab` dans Play Console (test interne/fermé puis production).
4. Une fois la nouvelle coque disponible sur le Play Store, ajouter `"store": <N>` dans l'entrée correspondante de `changelog.json`.

## 5. Checklist post-publication

- [ ] `https://roguekill.nobrainnogame.ghom.fr` affiche la nouvelle version (coin bas-droite).
- [ ] itch.io HTML5 se lance dans le navigateur et sur mobile.
- [ ] Steam (si publié) : launch + succès testés avec l'AppID actif.
- [ ] Google Play (si `twa/` modifié) : publication validée + `"store": <N>` renseigné.
- [ ] `release/` reste non versionné (`.gitignore`).
