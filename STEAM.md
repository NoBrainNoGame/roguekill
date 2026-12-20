# Publication Steam

L'application desktop dans `desktop/` embarque le build standalone de RogueKill dans **Electron** (Windows, macOS, Linux) avec intégration optionnelle de **Steamworks** (`steamworks.js`) pour débloquer automatiquement les **215 succès Steam**.

- Si `desktop/steam_appid.txt` vaut `0` (ou si Steam n'est pas lancé), le jeu démarre normalement **sans DRM** (pratique pour itch.io et le dev local).
- Dès qu'un AppID Steam valide est renseigné dans `desktop/steam_appid.txt`, `desktop/steam.cjs` initialise Steamworks, active l'overlay Steam et synchronise `G.meta.unlocked` vers les succès Steam (`ach_<id>`).

## 1. Prérequis côté compte Steamworks (à faire sur partner.steamgames.com)

1. Créer un compte **Steamworks Partner** (vérification d'identité, coordonnées bancaires, formulaire fiscal W-8BEN pour la France).
2. Payer les frais **Steam Direct** (100 $ par jeu, remboursés après 1 000 $ de revenus nets) → tu reçois ton **AppID** (et tes **DepotIDs**, en général `AppID + 1`, `+ 2`, `+ 3`).
3. **Délai obligatoire** : la page magasin Steam doit être publique en **« Bientôt disponible »** au moins **14 jours** avant la sortie, et Valve valide séparément la page magasin et le build (compter 3 à 5 jours ouvrés).

## 2. Configurer l'AppID dans le dépôt

1. Remplacer `0` dans `desktop/steam_appid.txt` par ton véritable **AppID Steam** (pour tester avant publication, l'AppID de test Valve est `480`, *Spacewar*).
2. Mettre à jour `AppID` et les `DepotID` dans :
   - `desktop/steam/app_build.vdf`
   - `desktop/steam/depot_win.vdf`
   - `desktop/steam/depot_mac.vdf`
   - `desktop/steam/depot_linux.vdf`

## 3. Générer et importer les 215 succès Steam

```bash
npm run steam:achievements
```

Génère dans `release/steam-achievements/` :
- **430 icônes 256×256 PNG** (`icons/ach_*.png` en couleur pour l'état débloqué + `icons/ach_*_locked.png` assombries/monochromes pour l'état verrouillé).
- `achievements.json` : table complète des 215 succès (`apiName`, titres et descriptions FR + EN, chemins des icônes).
- `achievements_loc.vdf` : fichier de localisation Steamworks (anglais + français).

Les noms d'API (`ach_<id>`, ex. `ach_feat_win_purity`) sont strictement identiques à ceux utilisés par `desktop/steam.cjs` et `twa/app/src/main/res/values/games-ids.xml`.

Dans **Steamworks > Modifier les paramètres Steamworks > Statistiques et succès > Succès** :
- Créer chaque succès avec le `apiName` exact de `achievements.json` (et ses deux icônes 256×256), puis importer la localisation FR/EN.
- Cliquer sur **Publier** dans l'onglet *Publier* de Steamworks pour activer les succès.

## 4. Configurer Steam Cloud (sauvegardes synchronisées)

RogueKill sauvegarde la progression (`localStorage` + `IndexedDB`) dans le dossier `userData` d'Electron :

| OS | Chemin racine Steam Auto-Cloud | Sous-dossiers / motifs |
|---|---|---|
| Windows | `WinAppDataRoaming` | `RogueKill/Local Storage/leveldb/*` et `RogueKill/IndexedDB/*` |
| macOS | `MacAppSupport` | `RogueKill/Local Storage/leveldb/*` et `RogueKill/IndexedDB/*` |
| Linux | `LinuxXdgConfigHome` | `RogueKill/Local Storage/leveldb/*` et `RogueKill/IndexedDB/*` |

Dans **Steamworks > Application > Steam Cloud**, activer Steam Cloud (quota 10 Mo suffit largement) et déclarer ces 3 règles Auto-Cloud (cocher *Récursif*).

## 5. Construire les binaires Windows / macOS / Linux

Comme `steamworks.js` embarque une bibliothèque native par OS (`steam_api64.dll`, `libsteam_api.dylib`, `libsteam_api.so`), il faut construire chaque plateforme sur son OS natif :

- **Via GitHub Actions (recommandé)** : lancer **Actions > Desktop & Itch.io Builds > Run workflow** en passant ton `steam_app_id`. Le workflow compile nativement Windows, macOS et Linux et met les builds en artefacts.
- **Localement** (pour l'OS courant) :
  ```bash
  npm run build:desktop -- --target=pack:dir   # dossier non compressé pour SteamPipe
  ```

## 6. Envoyer le build sur Steam (SteamPipe)

1. Télécharger le **Steamworks SDK** depuis Steamworks Partner (contient `steamcmd`).
2. Copier les dossiers non compressés (`win-unpacked/`, `mac-arm64/`, `linux-unpacked/`) dans `release/desktop/`.
3. Lancer l'upload :
   ```bash
   steamcmd +login <ton-compte-steamworks> +run_app_build "$(pwd)/desktop/steam/app_build.vdf" +quit
   ```
4. Dans **Steamworks > SteamPipe > Builds**, assigner le build à la branche `default` (ou `beta` pour tester) et publier.
5. Dans **Steamworks > Installation > Général**, définir les options de lancement :
   - Windows : `RogueKill.exe`
   - macOS : `RogueKill.app/Contents/MacOS/RogueKill`
   - Linux : `roguekill` (ou `RogueKill.AppImage`)

## 7. Checklist page magasin Steam

Visuels obligatoires (format paysage / capsules Steam — à préparer à partir du pixel art du jeu) :
- **Header Capsule** : `920 × 430` px
- **Small Capsule** : `462 × 174` px
- **Main Capsule** : `1232 × 706` px
- **Vertical Capsule** : `748 × 896` px
- **Library Capsule** : `600 × 900` px
- **Library Header** : `920 × 430` px
- **Library Hero** : `3840 × 1240` px + **Library Logo** (PNG transparent)
- **Captures d'écran** : au moins **5 captures** en `1920 × 1080` px (16:9 — en plein écran `F11` dans l'app Electron, le plateau est centré sur fond sombre `#07070b`).
- **Tarif** : 0,99 € / 1,99 € (ou gratuit — Steam autorise aussi les jeux payants à petit prix).
- **Raccourcis desktop inclus** : `F11` ou `Alt+Entrée` bascule en plein écran.
