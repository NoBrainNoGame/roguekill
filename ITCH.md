# Publication Itch.io

RogueKill peut être distribué sur **itch.io** à la fois en **HTML5 jouable directement dans le navigateur** et en **applications desktop téléchargeables** (Windows, macOS, Linux, sans DRM).

## 1. Construire les paquets

Tout empaqueter d'un coup (HTML5, succès Steam, desktop Mac/Win/Linux et Android si configuré) :

```bash
npm run pack:all
# options : --current-os, --skip-desktop, --skip-android, --skip-steam, --skip-web, --dry-run
```

### Version HTML5 (navigateur)

```bash
npm run build:itch
```

Produit `release/roguekill-html5.zip` (~600 Ko) compilé en mode standalone (`VITE_STANDALONE=1`, chemins relatifs `./`, sans Service Worker ni appels `/api/`), prêt à téléverser tel quel sur itch.io.

### Versions desktop téléchargeables (Windows / macOS / Linux)

Sur ta machine (pour l'OS courant) :

```bash
npm run build:desktop -- --target=pack:mac    # sur macOS (.dmg + .zip)
npm run build:desktop -- --target=pack:win    # sur Windows (.exe + .zip)
npm run build:desktop -- --target=pack:linux  # sur Linux (.AppImage + .tar.gz)
```

Pour générer les **3 plateformes d'un coup** (et le ZIP HTML5) sans avoir les 3 OS sous la main, lance le workflow GitHub Actions **Desktop & Itch.io Builds** (`.github/workflows/release-desktop.yml`) depuis l'onglet *Actions* de GitHub (`steam_app_id = 0` pour des builds 100 % DRM-free), puis télécharge les 4 artefacts.

## 2. Créer la page sur itch.io

1. Créer un compte développeur sur [itch.io](https://itch.io) et configurer les paiements (*Settings > Seller > Payout mode*, Stripe ou PayPal) pour pouvoir vendre le jeu.
2. **Dashboard > Create new project** :
   - **Title** : `RogueKill`
   - **Project URL** : `roguekill`
   - **Short description / Tagline** : `Tactical hex-grid roguelike deckbuilder, 100% procedural.`
   - **Classification** : `Games`
   - **Kind of project** : `HTML` (permet de proposer à la fois le jeu dans le navigateur ET les téléchargements Windows/Mac/Linux sur la même fiche)
   - **Pricing** : `Paid` — **1,00 $** (ou **1,00 €** ; tu peux aussi activer *No payments* / *Donate* si tu veux le laisser en prix libre).
3. **Uploads** :
   - `release/roguekill-html5.zip` → cocher **« This file will be played in the browser »** et **« Mobile friendly »**.
   - Les archives desktop (`.zip` / `.exe` / `.dmg` / `.AppImage`) → cocher Windows / macOS / Linux respectivement.
4. **Embed options (HTML5)** :
   - **Viewport dimensions** : `480 × 800` (format portrait, le jeu s'adapte aussi au plein écran).
   - Cocher **Fullscreen button**, **Mobile friendly**, **Automatically start on page load** (optionnel).
5. **Visuels** (déjà prêts dans `store/`) :
   - **Cover image** (630×500 recommandé) : recadrer `store/feature-graphic.png` ou utiliser `public/icons/icon-512.png`.
   - **Screenshots** : `store/screenshot-1-title.png` à `store/screenshot-4-doors.png`.
6. **Genre & tags** : `Card Game` / `Strategy`, tags : `roguelike`, `deckbuilding`, `hex-grid`, `procedural`, `turn-based`, `pixel-art`, `singleplayer`, `tactical`.

## 3. Descriptions prêtes à copier

**FR** :
> Pousse, attire et piège tes ennemis sur une grille hexagonale. Construis ton deck au fil d'une ascension procédurale : cartes, ennemis, héros, passifs, gardiens et même la musique sont générés à chaque partie. 20 lignées à combiner, des réactions en chaîne, des automates à faire monter de niveau, 215 exploits à débloquer, et aucune progression de puissance entre les parties : seulement plus de variété. Sans publicité, sans achat intégré, sans collecte de données.

**EN** :
> Push, pull, and trap enemies on a hex grid. Build your deck through a fully procedural ascent: cards, enemies, heroes, passives, guardians, and even the music are generated every run. 20 lineages to combine, chain reactions, levelable automata, 215 feats to unlock, and zero meta-power creep — only more variety. No ads, no microtransactions, no data collection.

## 4. Mises à jour rapides en ligne de commande (`butler`)

Une fois la page créée, installe [butler](https://itch.io/docs/butler/) (`brew install --cask itch` ou téléchargement direct), connecte-toi (`butler login`), puis publie chaque mise à jour :

```bash
npm run build:itch
butler push release/roguekill-html5.zip <ton-pseudo>/roguekill:html5 --userversion $(node -p "require('./package.json').version")
# Optionnel pour les builds desktop :
butler push release/desktop/win-unpacked <ton-pseudo>/roguekill:windows --userversion $(node -p "require('./package.json').version")
butler push release/desktop/mac-arm64/RogueKill.app <ton-pseudo>/roguekill:mac --userversion $(node -p "require('./package.json').version")
butler push release/desktop/linux-unpacked <ton-pseudo>/roguekill:linux --userversion $(node -p "require('./package.json').version")
```
