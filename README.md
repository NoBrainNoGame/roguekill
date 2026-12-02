# ROGUEKILL

Roguelike deckbuilder tactique sur grille hexagonale, pensé pour le mobile (portrait, une main). Univers cosmique, pixel art 1-bit + une couleur d'accent, tout est généré procéduralement : cartes, ennemis et leur IA, héros, reliques, mutations, consommables, événements, terrain, sprites et noms (FR/EN).

Jouer : https://roguekill.nobrainnogame.ghom.fr

## Règles en bref

- 3 énergie par tour, 5 cartes piochées, 1 déplacement gratuit d'une case.
- Les intentions ennemies sont visibles (cases hachurées + dégâts). Pousse les ennemis dans les gouffres, contre des obstacles ou dans les tirs de leurs alliés.
- Une seule réinitialisation de tour par combat.
- Appui long sur n'importe quoi pour lire sa règle. Pas de tutoriel.
- Aucune progression de puissance entre les runs : seuls des déblocages de variété, obtenus par des exploits.

Le design complet issu du grilling est dans [DESIGN.md](DESIGN.md).

## Développement

```bash
npm install
npm run dev      # serveur Vite (accessible sur le réseau local pour tester sur téléphone)
npm test         # tests de logique + simulation de runs complètes par un bot
npm run build    # typecheck + build PWA dans dist/
```

Ajouter `?debug` à l'URL expose `window.__rk` (état) et `window.__rkx` (navigation entre scènes, logique) pour les tests automatisés.

## Stack

TypeScript, [@ghom/booyah](https://github.com/GhomKrosmonaute/booyah) (scènes, state machine, animations en chips), PixiJS 8, Vite, vite-plugin-pwa. Logique de jeu pure dans `src/game` et `src/gen`, rendu dans `src/scenes`, `src/ui`, `src/gfx`.

## Licence

© 2026 Camille Abella (Ghom). Distribué sous licence [GNU GPL v3](LICENSE) ou ultérieure.
