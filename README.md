# Planet Runner

Jeu three.js : un personnage court sur une petite planète sphérique et se pilote à la souris. Il se dirige vers le point de la planète situé sous le curseur et ramasse des gemmes.

## Démarrage

```bash
npm install
npm run dev       # serveur de dev → http://localhost:5173
npm run build     # type-check (tsc) + build de production dans dist/
npm run preview   # sert le build de production
```

## Stack

| Outil | Version | Rôle |
|---|---|---|
| [three.js](https://threejs.org) | r186 (`~0.186`) | Rendu 3D (WebGLRenderer). Version volontairement alignée sur les skills de `.github/skills/` |
| TypeScript | 7 | Typage strict (`strict`, `noUnused*`) |
| Vite | 8 | Dev server, HMR, build ; alias `@/` résolu via `resolve.tsconfigPaths` |

> ⚠️ Ne pas monter three.js de version sans relire les skills `threejs-*` : ils ciblent r186.

---

## Architecture

### Principes

1. **Couches à dépendance unidirectionnelle** : une couche n'importe que des couches situées en dessous d'elle (voir le diagramme).
2. **Le moteur ne connaît pas le jeu** : `core/` est générique et réutilisable, il ne contient aucune règle métier.
3. **Une scène = une racine de composition** : c'est la scène qui instancie les objets, injecte leurs dépendances et fixe l'ordre de mise à jour. Les objets ne vont pas chercher eux-mêmes leurs dépendances.
4. **Dépendre de petites interfaces plutôt que de classes concrètes**, par exemple `SurfaceFollowTarget`, `Steerable`, `LightingAnchor`. La caméra peut ainsi suivre n'importe quel objet qui expose `position` et `lastMove`, pas seulement `Player`.
5. **Communication découplée par événements typés** : le gameplay émet des événements, l'état et l'UI y réagissent. L'UI ne lit jamais directement l'état interne d'une entité.
6. **Aucune valeur de réglage dans la logique** : vitesses, tailles, quantités, couleurs de base… sont regroupées dans `config/game.config.ts`.
7. **Cycle de vie explicite** : tout ce qui alloue des ressources (GPU, listeners DOM, abonnements) implémente `Disposable`.

### Couches

```mermaid
graph TD
  main[main.ts<br/>bootstrap] --> app
  app[app/<br/>Game : services globaux] --> scenes
  app --> ui
  scenes[scenes/<br/>racines de composition] --> game
  ui[ui/<br/>overlay DOM] --> game
  game[game/<br/>domaine : entités, monde, systèmes, état, événements] --> core
  game --> math
  game --> config
  core[core/<br/>moteur générique]
  math[math/<br/>fonctions pures]
  config[config/<br/>constantes]
```

| Couche | Peut importer | Responsabilité |
|---|---|---|
| `main.ts` | `app` | Monte le jeu dans le DOM et gère le cleanup HMR. Rien d'autre. |
| `app/` | tout ce qui est en dessous | `Game` : crée et possède les services de longue durée (Engine, EventBus, Input, état, HUD) et choisit la scène active. |
| `scenes/` | `game`, `core`, `config` | Une classe par écran ou niveau : assemble le monde, câble les dépendances et définit l'ordre des systèmes. |
| `ui/` | `game/events`, `core` | Overlays HTML/CSS pilotés uniquement par les événements. |
| `game/` | `core`, `math`, `config` | Tout le domaine du jeu, sans connaissance du DOM ni de la scène active. |
| `core/` | `three` uniquement | Moteur : renderer, boucle, resize, bus d'événements, input, utilitaires de dispose. |
| `math/` | `three` uniquement | Fonctions géométriques pures (sphère, tangentes…). |
| `config/` | rien | Constantes de réglage typées. |

### Arborescence

```
src/
├── main.ts                         # point d'entrée : new Game(...).start() + HMR dispose
├── app/
│   └── Game.ts                     # racine applicative : Engine, EventBus, PointerInput, ScoreState, Hud
├── config/
│   └── game.config.ts              # GAME_CONFIG : tous les paramètres réglables
├── core/                           # moteur générique (indépendant du jeu)
│   ├── Engine.ts                   # WebGLRenderer, Timer, setAnimationLoop, resize, scène active
│   ├── EventBus.ts                 # pub/sub typé : on / off / emit / clear
│   ├── GameScene.ts                # interface d'une scène (scene, camera, update, resize, dispose)
│   ├── types.ts                    # FrameContext, Updatable, Disposable
│   ├── input/
│   │   └── PointerInput.ts         # pointeur en coordonnées NDC + état actif
│   └── utils/
│       └── dispose.ts              # disposeObject3D : libère géométries/matériaux/textures d'un sous-arbre
├── math/
│   └── sphere.ts                   # placeOnSphere, projectOnTangent, randomDirectionAwayFrom
├── game/                           # domaine du jeu
│   ├── events/
│   │   └── GameEvents.ts           # catalogue des événements (nom → payload)
│   ├── state/
│   │   └── ScoreState.ts           # score de la session
│   ├── entities/
│   │   ├── player/
│   │   │   ├── Player.ts           # déplacement sur la sphère, collisions
│   │   │   └── CharacterRig.ts     # modèle procédural + animation de course
│   │   └── collectibles/
│   │       └── GemField.ts         # gemmes, ramassage → "gem:collected"
│   ├── world/
│   │   ├── planet/
│   │   │   ├── Planet.ts           # sol, rayon, obstacles
│   │   │   └── props.ts            # arbres et rochers (InstancedMesh)
│   │   └── environment/
│   │       ├── Lighting.ts         # ciel + soleil qui suit le joueur (ombres nettes)
│   │       └── Starfield.ts        # ciel étoilé (Points)
│   ├── camera/
│   │   └── FollowCamera.ts         # caméra 3ᵉ personne stable sur sphère
│   └── systems/
│       └── PointerTargeting.ts     # contrôleur souris : raycast → Player.setDestination + marqueur
├── scenes/
│   └── PlanetScene.ts              # niveau « planète » : composition + ordre des systèmes
├── ui/
│   └── Hud.ts                      # score + aide, abonné à "score:changed"
└── styles/
    └── main.css                    # #viewport (canvas), #ui (overlay click-through), .hud
```

### Cycle d'une frame

```mermaid
sequenceDiagram
  participant E as Engine
  participant S as PlanetScene
  participant T as PointerTargeting
  participant P as Player
  participant C as FollowCamera
  participant G as GemField
  participant L as Lighting
  E->>E: timer.update(), dt clampé (config.engine.maxDelta)
  E->>S: update(frame)
  S->>T: update → raycast pointeur → player.setDestination()
  S->>P: update → rotation + déplacement sur grand cercle, collisions, animation
  S->>C: update → suit position + lastMove du joueur
  S->>G: update → bobbing, ramassage → emit("gem:collected")
  S->>L: update → recentre le soleil et son frustum d'ombre
  E->>E: renderer.render(scene, camera)
```

L'ordre est défini en un seul endroit, le tableau `systems` de [PlanetScene.ts](src/scenes/PlanetScene.ts). Il suit toujours la séquence **input → simulation → caméra → effets**.

### Flux d'événements

```mermaid
graph LR
  GemField -- "gem:collected" --> ScoreState
  ScoreState -- "score:changed" --> Hud
```

Les événements sont déclarés dans [GameEvents.ts](src/game/events/GameEvents.ts). `EventBus<GameEvents>` vérifie au type-check le nom de chaque événement et le type de son payload.

### Cycle de vie et mémoire

- `Engine.setScene(next)` appelle `dispose()` sur la scène précédente avant d'activer la suivante.
- Une scène libère **tout son graphe** d'un coup avec `disposeObject3D(scene)`. Chaque ressource partagée n'est libérée qu'une fois. Les entités n'ont donc pas à disposer elles-mêmes leurs géométries ou matériaux.
- Les entités qui créent des ressources **hors du graphe** (listeners, abonnements, workers, audio) implémentent `Disposable`, et leur scène les libère dans son `dispose()`.
- `Game.dispose()` détruit tout (renderer, contexte WebGL, listeners, HUD). En dev, il est appelé à chaque HMR via `import.meta.hot.dispose`, ce qui évite d'empiler des canvas.

### Conventions de code

- Imports : utiliser l'alias `@/` (`@/core/...`, `@/game/...`) entre couches, et des chemins relatifs à l'intérieur d'un même module.
- Pas d'allocation dans `update()` : réutiliser des vecteurs ou quaternions stockés en champs `private readonly`.
- three.js r186 : `THREE.Timer` (et non `Clock`), `renderer.setAnimationLoop`, `PCFShadowMap`, imports `three/addons/...`.
- `InstancedMesh` pour les objets répétés, avec `computeBoundingSphere()` après le placement des instances.
- Une classe par fichier, nommée comme le fichier (`PascalCase.ts`). Les modules de fonctions utilisent le `camelCase.ts`.

### Recettes d'extension

| Besoin | Où et comment |
|---|---|
| Nouvelle entité (ennemi, PNJ…) | `game/entities/<famille>/` : classe qui expose un `object` (Object3D) et implémente `Updatable`. L'instancier dans la scène et l'ajouter à `systems`. |
| Nouveau système (IA, physique, spawner…) | `game/systems/` : implémente `Updatable` et reçoit ses dépendances par le constructeur sous forme d'interfaces. L'insérer dans `systems` au bon endroit. |
| Nouvel événement | Ajouter une entrée dans `GameEvents`, puis `events.emit(...)` côté producteur et `events.on(...)` côté consommateur (garder la fonction de désabonnement pour `dispose`). |
| Nouvel état global (vies, inventaire…) | `game/state/` : classe qui écoute ou émet des événements, créée dans `Game`. |
| Nouvel écran ou niveau (menu, game over…) | `scenes/` : implémenter `GameScene`, puis `engine.setScene(new MaScene(deps))` depuis `Game`. |
| Nouveau widget UI | `ui/` : classe `Disposable` montée dans `#ui` et pilotée par les événements. Ajouter `pointer-events: auto` si elle est cliquable. |
| Nouveau réglage | Ajouter la valeur dans `GAME_CONFIG`, à injecter en paramètre de constructeur avec cette valeur par défaut (`config = GAME_CONFIG.x`). |
| Nouvelle source d'input (clavier, manette) | `core/input/` : classe `Disposable` qui expose un état, créée dans `Game` et passée aux scènes. |

### Skills three.js

Les guides de référence se trouvent dans [.github/skills/](.github/skills/) : fundamentals, geometry, materials, lighting, textures, loaders, animation, interaction, shaders, postprocessing, performance, asset-pipeline, react-three-fiber. Les consulter avant de toucher au domaine concerné.

---

## Journal des changements d'architecture

> Chaque modification de l'architecture (nouvelle couche, dossier, service global, convention, changement de flux ou de cycle de vie) est consignée ici, de la plus récente à la plus ancienne.

### 2026-12-09 — Passage à une architecture en couches
- Découpage en couches `core / math / config / game / scenes / ui / app` avec des dépendances unidirectionnelles.
- `Engine` générique : renderer, boucle, resize, gestion de la scène active.
- Interface `GameScene` et `PlanetScene` comme racine de composition, avec un ordre des systèmes explicite.
- `EventBus` typé et catalogue `GameEvents` ; le score (`ScoreState`) et le HUD sont découplés via les événements.
- `PointerInput` (core) séparé de `PointerTargeting` (gameplay) : le `Player` ne lit plus l'input directement et reçoit sa destination via `setDestination`.
- `Player` scindé en logique de mouvement (`Player`) et visuel animé (`CharacterRig`).
- Configuration centralisée dans `GAME_CONFIG`.
- Gestion du cycle de vie : `Disposable`, `disposeObject3D`, cleanup HMR.
- Alias d'import `@/` (`tsconfig.paths` + `resolve.tsconfigPaths` de Vite).

### 2026-12-09 — Prototype initial
- Projet Vite + TypeScript + three.js r186, code à plat dans `src/` (main, player, planet, gems, followCamera, sphere).
