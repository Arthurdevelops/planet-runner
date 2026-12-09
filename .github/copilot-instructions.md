# Instructions Copilot — Planet Runner

Jeu three.js (r186) en Vite + TypeScript strict. Projet destiné à grossir : privilégier une architecture scalable.

## Règle obligatoire : documentation de l'architecture

- `README.md` est la référence de l'architecture logicielle.
- **À chaque modification de l'architecture**, mettre à jour `README.md` dans le même changement :
  - sections concernées : principes, couches, arborescence, cycle d'une frame, flux d'événements, cycle de vie, conventions, recettes d'extension ;
  - **et** ajouter une entrée datée en haut de la section « Journal des changements d'architecture ».
- Sont considérés comme des changements d'architecture : un nouveau dossier ou une nouvelle couche, un nouveau service global dans `Game`, une nouvelle scène, un nouvel événement, un changement de l'ordre des systèmes, une nouvelle convention, un ajout de dépendance npm, un changement de build ou de configuration.

## Règles d'architecture (résumé ; détails dans le README)

- Les dépendances vont dans un seul sens : `main → app → scenes/ui → game → core/math/config`. `core/` n'importe jamais `game/`.
- Les scènes (`src/scenes/`) sont les racines de composition : elles instancient les objets, injectent les dépendances et ordonnent les `Updatable` (input → simulation → caméra → effets).
- Dépendre de petites interfaces plutôt que de classes concrètes.
- Communication transverse par `EventBus<GameEvents>` ; l'UI ne lit l'état qu'au travers des événements et exprime ses intentions par des événements `*-requested`.
- Touches clavier uniquement via `GAME_CONFIG.controls` et `KeyboardInput.onPress`.
- Tous les réglages vont dans `src/config/game.config.ts`.
- Tout ce qui alloue des listeners ou abonnements implémente `Disposable` ; les ressources GPU du graphe sont libérées par la scène via `disposeObject3D`.
- Aucune allocation dans les boucles `update()`.
- Imports inter-couches via l'alias `@/`.

## three.js

- Rester sur three.js r186 et suivre les skills de `.github/skills/threejs-*` (Timer plutôt que Clock, `setAnimationLoop`, `PCFShadowMap`, imports `three/addons/...`).

## Validation

- `npm run build` (type-check + build) doit passer.
- Vérifier visuellement avec `npm run dev`.
