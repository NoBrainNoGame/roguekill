# RogueKill

## Changelog (obligatoire à chaque push)

- Chaque push sur `main` ajoute une entrée en tête de `changelog.json` et augmente `version` dans `package.json` à la même valeur (patch pour un ajustement, minor pour une fonctionnalité).
- Une entrée : `version`, `date` (AAAA-MM-JJ), `fr` et `en` (mêmes nombres de lignes, phrases courtes, côté joueur).
- `store: <appVersionCode>` seulement si l'APK Android doit être republié (changement de `twa/`). Les joueurs Android dont la coque est plus ancienne sont envoyés vers le Play Store au lieu d'actualiser.
- `tests/changelog.test.ts` vérifie la cohérence.

## Délégation

- Les tâches de code bien délimitées (textes, sprites, UI isolée, mécanique au cahier des charges clair, tests) sont confiées à l'agent `coder` (Sonnet, `.claude/agents/coder.md`).
- Le modèle principal garde la conception, l'équilibrage, la revue des changements, le changelog et les pushs.
