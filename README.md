# Planet Runner

Jeu three.js : un personnage court sur une petite planète sphérique et se pilote à la souris. Il se dirige vers le point de la planète situé sous le curseur et ramasse des gemmes. Les gemmes servent à acheter des objets (feu de camp, tente, chaise de camping) que le personnage porte dans ses bras puis pose sur la planète.

Le personnage a 100 points de vie. Des loups errent sur la planète et attaquent s'il s'approche trop : ils s'accroupissent puis bondissent (s'éloigner pendant l'accroupissement esquive la morsure). Dormir dans une tente posée rend toute la santé ; à 0 PV, le personnage s'évanouit sur place et se réveille avec une partie de sa santé.

## Commandes

| Touche | Action |
|---|---|
| Souris | Le personnage court vers le curseur, y compris quand il porte un objet |
| `S` | Ouvrir ou fermer la boutique |
| `I` | Ouvrir ou fermer l'inventaire |
| `1` `2` `3` | Acheter ou prendre en main l'objet correspondant dans le panneau ouvert |
| `E` | Poser l'objet tenu devant le personnage (anneau rouge si la place est prise) |
| `R` | Ranger l'objet tenu dans l'inventaire |
| `F` | Dormir dans une tente toute proche (santé au maximum) |
| `Échap` | Fermer le panneau ouvert |

Les touches se règlent dans `GAME_CONFIG.controls`. Une barre discrète en bas de l'écran rappelle les actions disponibles selon le contexte.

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
5. **Communication découplée par événements typés** : le gameplay émet des événements, l'état et l'UI y réagissent. L'UI ne lit jamais directement l'état interne d'une entité. Dans l'autre sens, l'UI exprime une intention par un événement `*-requested` ; le jeu la valide et répond par un événement d'état.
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
  ui --> config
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
| `app/` | tout ce qui est en dessous | `Game` : crée et possède les services de longue durée (Engine, EventBus, entrées, états, boutique, Overlay) et choisit la scène active. |
| `scenes/` | `game`, `core`, `config` | Une classe par écran ou niveau : assemble le monde, câble les dépendances et définit l'ordre des systèmes. |
| `ui/` | `game/events`, `game/items/catalog` (données statiques), `core`, `config` | Overlays HTML/CSS : l'état arrive uniquement par les événements, les actions repartent en événements `*-requested`. |
| `game/` | `core`, `math`, `config` | Tout le domaine du jeu, sans connaissance du DOM ni de la scène active. |
| `core/` | `three` uniquement | Moteur : renderer, boucle, resize, bus d'événements, input, utilitaires de dispose. |
| `math/` | `three` uniquement | Fonctions géométriques pures (sphère, tangentes…). |
| `config/` | rien | Constantes de réglage typées. |

### Arborescence

```
src/
├── main.ts                         # point d'entrée : new Game(...).start() + HMR dispose
├── app/
│   └── Game.ts                     # racine applicative : Engine, EventBus, entrées, WalletState, InventoryState, HealthState, Shop, Overlay
├── config/
│   └── game.config.ts              # GAME_CONFIG : tous les paramètres réglables (dont touches, prix, pose)
├── core/                           # moteur générique (indépendant du jeu)
│   ├── Engine.ts                   # WebGLRenderer (sortie half-float), Timer, setAnimationLoop, resize, scène active + ses effets
│   ├── EventBus.ts                 # pub/sub typé : on / off / emit / clear
│   ├── GameScene.ts                # interface d'une scène (scene, camera, effects?, update, resize, dispose)
│   ├── types.ts                    # FrameContext, Updatable, Disposable
│   ├── input/
│   │   ├── PointerInput.ts         # pointeur en coordonnées NDC + état actif
│   │   └── KeyboardInput.ts        # appuis de touches discrets → handlers (onPress), par key ou code
│   └── utils/
│       └── dispose.ts              # disposeObject3D : libère géométries/matériaux/textures d'un sous-arbre
├── math/
│   └── sphere.ts                   # placeOnSphere, projectOnTangent, randomDirectionAwayFrom, walkOnSphere, turnTowards, pushOutOfCircle(s)
├── game/                           # domaine du jeu
│   ├── events/
│   │   └── GameEvents.ts           # catalogue des événements (nom → payload)
│   ├── state/
│   │   ├── WalletState.ts          # solde de gemmes : gagnées au ramassage, dépensées en boutique
│   │   ├── InventoryState.ts       # objets possédés (sac) + objet tenu en main
│   │   └── HealthState.ts          # points de vie : "player:hit" → dégâts, "sleep:finished" → soin, "player:fainted" à 0
│   ├── items/
│   │   ├── catalog.ts              # ItemId, ITEMS, ITEM_IDS : textes + réglages (prix, emprise, échelle portée)
│   │   └── models.ts               # modèles procéduraux des objets (feu de camp animé, tente, chaise)
│   ├── shop/
│   │   └── Shop.ts                 # "shop:purchase-requested" → paie (Wallet) → livre (Inventory)
│   ├── entities/
│   │   ├── player/
│   │   │   ├── Player.ts           # déplacement sur la sphère, collisions, carry(), sleep()/wake(), takeHit() (recul)
│   │   │   └── CharacterRig.ts     # figurine en pâte à modeler procédurale + course / portage / allongé / sursaut
│   │   ├── wolves/
│   │   │   ├── WolfPack.ts         # apparition loin du joueur, séparation, morsure → "player:hit"
│   │   │   ├── Wolf.ts             # IA : errance → poursuite → accroupi → bond → récupération
│   │   │   └── WolfRig.ts          # loup en pâte à modeler (pièces partagées par la meute) + trot et poses d'attaque
│   │   └── collectibles/
│   │       └── GemField.ts         # gemmes, ramassage → "gem:collected"
│   ├── world/
│   │   ├── planet/
│   │   │   ├── Planet.ts           # sol, rayon, obstacles (dont ceux ajoutés en jeu : addObstacle)
│   │   │   └── props.ts            # arbres en boules et galets (InstancedMesh + couleurs par instance)
│   │   └── environment/
│   │       ├── Lighting.ts         # ciel + soleil qui suit le joueur (ombres douces)
│   │       └── Starfield.ts        # ciel étoilé (Points)
│   ├── rendering/                  # direction artistique « pâte à modeler »
│   │   ├── clayMaterial.ts         # createClayMaterial : MeshPhysicalMaterial (sheen) + relief procédural (bosses, empreintes)
│   │   └── ambientOcclusion.ts     # createAmbientOcclusion : GTAOPass configuré
│   ├── camera/
│   │   └── FollowCamera.ts         # caméra 3ᵉ personne stable sur sphère
│   └── systems/
│       ├── PointerTargeting.ts     # contrôleur souris : raycast → Player.setDestination + marqueur
│       ├── ItemPlacement.ts        # objet en main, aperçu d'emprise au sol, pose (E) / rangement (R)
│       └── Sleep.ts                # sommeil : tente proche (F) ou évanouissement → "sleep:started" / "sleep:finished"
├── scenes/
│   └── PlanetScene.ts              # niveau « planète » : composition + ordre des systèmes
├── ui/
│   ├── Overlay.ts                  # racine de composition de l'UI : widgets, raccourcis S/I/Échap/1-3, un panneau à la fois
│   ├── Hud.ts                      # compteur de gemmes, abonné à "wallet:changed"
│   ├── HealthBar.ts                # barre de vie, abonnée à "health:changed"
│   ├── ScreenEffects.ts            # flash rouge des morsures + écran de nuit pendant le sommeil
│   ├── ActionBar.ts                # barre d'aide contextuelle (touches disponibles)
│   ├── Toast.ts                    # message de retour bref (achat, pose impossible)
│   ├── dom.ts                      # helpers DOM : el, icon, keycap
│   ├── icons.ts                    # icônes SVG inline + couleurs d'accent des objets
│   └── panels/
│       ├── Panel.ts                # panneau latéral de base (en-tête, liste, pied, ouverture)
│       ├── ShopPanel.ts            # boutique → "shop:purchase-requested"
│       └── InventoryPanel.ts       # inventaire → "inventory:take-requested"
└── styles/
    └── main.css                    # #viewport (canvas), #ui (overlay click-through), HUD, barre d'actions, panneaux
```

### Cycle d'une frame

```mermaid
sequenceDiagram
  participant E as Engine
  participant S as PlanetScene
  participant T as PointerTargeting
  participant P as Player
  participant I as ItemPlacement
  participant W as WolfPack
  participant Z as Sleep
  participant C as FollowCamera
  participant G as GemField
  participant L as Lighting
  E->>E: timer.update(), dt clampé (config.engine.maxDelta)
  E->>S: update(frame)
  S->>T: update → raycast pointeur → player.setDestination()
  S->>P: update → rotation + déplacement sur grand cercle, collisions, animation
  S->>I: update → animation des objets, aperçu d'emprise devant le joueur → emit("placement:changed") si besoin
  S->>W: update → séparation, IA de chaque loup, morsure → player.takeHit() + emit("player:hit")
  S->>Z: update → fin du sommeil en cours, ou proximité d'une tente → emit("sleep:changed") si besoin
  S->>C: update → suit position + lastMove du joueur
  S->>G: update → bobbing, ramassage → emit("gem:collected")
  S->>L: update → recentre le soleil et son frustum d'ombre
  E->>E: renderer.render(scene, camera) → effets de la scène (GTAO) → tone mapping
```

L'ordre est défini en un seul endroit, le tableau `systems` de [PlanetScene.ts](src/scenes/PlanetScene.ts). Il suit toujours la séquence **input → simulation → caméra → effets**. `ItemPlacement` vient juste après `Player` : l'aperçu de pose utilise la position de la frame courante. `WolfPack` et `Sleep` suivent : les loups chassent la position à jour du joueur, et `Sleep` teste la proximité des tentes après tous les déplacements.

Les appuis clavier ne passent pas par la boucle : `KeyboardInput` appelle directement les handlers enregistrés avec `onPress` (raccourcis UI dans `Overlay`, pose/rangement dans `ItemPlacement`, sommeil dans `Sleep`).

### Flux d'événements

```mermaid
graph LR
  GemField -- "gem:collected" --> WalletState
  WalletState -- "wallet:changed" --> Hud
  WalletState -- "wallet:changed" --> ShopPanel
  ShopPanel -- "shop:purchase-requested" --> Shop
  Shop -- "trySpend()" --> WalletState
  Shop -- "add()" --> InventoryState
  Shop -- "item:purchased" --> ShopPanel
  Shop -- "item:purchased" --> Toast
  InventoryPanel -- "inventory:take-requested" --> InventoryState
  InventoryState -- "inventory:changed" --> InventoryPanel
  InventoryState -- "inventory:changed" --> ActionBar
  InventoryState -- "inventory:changed" --> ItemPlacement
  ItemPlacement -- "stow() / consumeHeld()" --> InventoryState
  ItemPlacement -- "placement:changed" --> ActionBar
  ItemPlacement -- "placement:blocked" --> Toast
  ItemPlacement -- "item:placed (tente)" --> Sleep
  WolfPack -- "player:hit" --> HealthState
  WolfPack -- "player:hit" --> ScreenEffects
  HealthState -- "health:changed" --> HealthBar
  HealthState -- "player:fainted" --> Sleep
  Sleep -- "sleep:changed" --> ActionBar
  Sleep -- "sleep:started" --> ScreenEffects
  Sleep -- "sleep:finished" --> HealthState
  Sleep -- "sleep:finished" --> ScreenEffects
  Sleep -- "sleep:finished" --> Toast
```

`item:placed` sert à `Sleep` pour connaître les tentes posées. Les flèches `trySpend()`, `add()`, `stow()` et `consumeHeld()` sont des appels directs à travers de petites interfaces (`Wallet`, `ItemReceiver`, `HeldItemStore`), pas des événements.

Les événements sont déclarés dans [GameEvents.ts](src/game/events/GameEvents.ts). `EventBus<GameEvents>` vérifie au type-check le nom de chaque événement et le type de son payload. Les événements `*-requested` sont des intentions émises par l'UI ; les autres décrivent un état ou un fait accompli.

**Santé et sommeil** : `HealthState` (dans `Game`) est la source de vérité des PV et applique les règles de soin (tente : santé au maximum ; évanouissement : `GAME_CONFIG.health.faintRecovery`). `Sleep` décide quand le joueur dort et le signale par événements ; il endort le personnage via la petite interface `Sleeper` (`sleep(hidden)` / `wake()`). Les loups dépendent de l'interface `Prey` : ils ignorent une proie endormie, puis la laissent tranquille `calmDuration` secondes après son réveil. Le recul à la morsure est un appel direct (`Prey.takeHit`), les dégâts passent par `player:hit`.

**Objet en main** : `InventoryState.held` est la source de vérité. `ItemPlacement` s'y synchronise via `inventory:changed` et construit le modèle porté (`Player.carry`). À la pose, ce même modèle est transféré dans le monde (pas de reconstruction), enregistré comme obstacle (`Planet.addObstacle`), puis `consumeHeld()` est appelé.

### Cycle de vie et mémoire

- `Engine.setScene(next)` appelle `dispose()` sur la scène précédente avant d'activer la suivante.
- Une scène peut exposer des passes de post-processing dans `effects`. `Engine.setScene` les installe via `renderer.setEffects()` (le renderer les redimensionne lui-même) et les retire avant de disposer la scène ; la scène appelle `dispose()` sur ses passes.
- Une scène libère **tout son graphe** d'un coup avec `disposeObject3D(scene)`. Chaque ressource partagée n'est libérée qu'une fois. Les entités n'ont donc pas à disposer elles-mêmes leurs géométries ou matériaux.
- Les entités qui créent des ressources **hors du graphe** (listeners, abonnements, workers, audio) implémentent `Disposable`, et leur scène les libère dans son `dispose()` (tableau `disposables` de `PlanetScene`, par exemple `ItemPlacement` et `Sleep`).
- Un modèle retiré du graphe en cours de partie (objet tenu puis rangé) est libéré tout de suite avec `disposeObject3D` par son propriétaire. Pour cela, chaque appel à `createItemModel` crée ses propres géométries et matériaux.
- L'inventaire, le portefeuille et la santé vivent dans `Game` et survivent donc à un changement de scène. Une nouvelle scène relit `inventory.held` à sa construction.
- `Game.dispose()` détruit tout (renderer, contexte WebGL, listeners, états, Overlay). En dev, il est appelé à chaque HMR via `import.meta.hot.dispose`, ce qui évite d'empiler des canvas.

### Conventions de code

- Imports : utiliser l'alias `@/` (`@/core/...`, `@/game/...`) entre couches, et des chemins relatifs à l'intérieur d'un même module.
- Pas d'allocation dans `update()` : réutiliser des vecteurs ou quaternions stockés en champs `private readonly`.
- Déplacement sur la sphère : passer par les helpers de `math/sphere.ts` (`walkOnSphere`, `turnTowards`, `pushOutOfCircles`) plutôt que de réécrire la logique dans chaque entité.
- Entités répétées composées de plusieurs meshes (loups) : géométries et matériaux créés une fois et partagés entre les instances (`createWolfParts`).
- three.js r186 : `THREE.Timer` (et non `Clock`), `renderer.setAnimationLoop`, `PCFShadowMap`, imports `three/addons/...`.
- Direction artistique : tout objet visible du monde utilise `createClayMaterial` (ombrage lisse, pas de `flatShading`) ; les couleurs viennent de `GAME_CONFIG`.
- `InstancedMesh` pour les objets répétés, avec `computeBoundingSphere()` après le placement des instances.
- Une classe par fichier, nommée comme le fichier (`PascalCase.ts`). Les modules de fonctions utilisent le `camelCase.ts`.
- Intentions de l'UI : événement nommé `<domaine>:<action>-requested` (ex. `shop:purchase-requested`), traité par un service ou un état de `game/`, jamais par l'UI elle-même.
- Touches : jamais codées en dur, toujours lues depuis `GAME_CONFIG.controls` (affichage compris, via `keycap`). Les touches de lettre utilisent `KeyboardEvent.key`, qui suit la disposition du clavier ; les chiffres utilisent `KeyboardEvent.code` (`Digit1`…) pour fonctionner sans Maj en AZERTY.
- UI : icônes en SVG inline dans `ui/icons.ts` (pas d'asset à charger). Un panneau étend `Panel` et c'est `Overlay` qui gère son ouverture.

### Recettes d'extension

| Besoin | Où et comment |
|---|---|
| Nouvelle entité (ennemi, PNJ…) | `game/entities/<famille>/` : classe qui expose un `object` (Object3D) et implémente `Updatable`. L'instancier dans la scène et l'ajouter à `systems`. Pour un groupe d'ennemis, suivre `wolves/` : un gestionnaire `Updatable` (`WolfPack`) qui possède les instances et émet les événements. |
| Nouvelle source de dégâts ou de soin | Émettre `player:hit { damage, from }` (dégâts) ; pour un soin, ajouter un événement traité par `HealthState`. Ne jamais modifier les PV ailleurs. |
| Nouveau système (IA, physique, spawner…) | `game/systems/` : implémente `Updatable` et reçoit ses dépendances par le constructeur sous forme d'interfaces. L'insérer dans `systems` au bon endroit, et dans `disposables` s'il s'abonne à quelque chose. |
| Nouvel événement | Ajouter une entrée dans `GameEvents`, puis `events.emit(...)` côté producteur et `events.on(...)` côté consommateur (garder la fonction de désabonnement pour `dispose`). |
| Nouvel état global (vies, inventaire…) | `game/state/` : classe qui écoute ou émet des événements, créée dans `Game`. |
| Nouvel objet achetable | Ajouter son prix, son emprise et son échelle portée dans `GAME_CONFIG.items`, ses textes dans `TEXTS` de `game/items/catalog.ts`, son modèle dans `BUILDERS` de `game/items/models.ts`, ainsi que son icône et sa couleur dans `ui/icons.ts`. Le type `ItemId` impose de compléter chaque table. |
| Nouvel écran ou niveau (menu, game over…) | `scenes/` : implémenter `GameScene`, puis `engine.setScene(new MaScene(deps))` depuis `Game`. |
| Nouveau widget UI | `ui/` : classe `Disposable` montée dans `#ui`, pilotée par les événements et instanciée par `Overlay`. Ajouter `pointer-events: auto` si elle est cliquable. Pour un nouveau panneau, étendre `Panel` et le brancher dans `Overlay`. |
| Nouveau réglage | Ajouter la valeur dans `GAME_CONFIG`, à injecter en paramètre de constructeur avec cette valeur par défaut (`config = GAME_CONFIG.x`). |
| Nouvelle source d'input (clavier, manette) | `core/input/` : classe `Disposable` qui expose un état (`PointerInput`) ou des callbacks (`KeyboardInput.onPress`), créée dans `Game` et passée aux scènes ainsi qu'à `Overlay`. |
| Nouvelle touche | Ajouter l'entrée dans `GAME_CONFIG.controls`, puis `keyboard.onPress(controls.x, …)` dans le système ou l'UI concernés (conserver le désabonnement) et l'afficher dans `ActionBar`. |
| Nouvel effet de post-processing | `game/rendering/` : fonction qui crée la passe à partir de la config. L'ajouter aux tableaux `effects` et `disposables` de la scène. Pas d'`OutputPass` : le renderer applique le tone mapping après les effets. |
| Nouveau matériau ou objet du monde | Utiliser `createClayMaterial({ color, ... })` pour rester cohérent avec la direction artistique. |

### Skills three.js

Les guides de référence se trouvent dans [.github/skills/](.github/skills/) : fundamentals, geometry, materials, lighting, textures, loaders, animation, interaction, shaders, postprocessing, performance, asset-pipeline, react-three-fiber. Les consulter avant de toucher au domaine concerné.

---

## Journal des changements d'architecture

> Chaque modification de l'architecture (nouvelle couche, dossier, service global, convention, changement de flux ou de cycle de vie) est consignée ici, de la plus récente à la plus ancienne.

### 2026-12-10 — Santé, loups et sommeil
- Nouveau service global dans `Game` : `HealthState` (PV, soins, évanouissement).
- Nouveau dossier `game/entities/wolves/` (`WolfPack`, `Wolf`, `WolfRig`) et nouveau système `game/systems/Sleep.ts`.
- Ordre des systèmes : `WolfPack` puis `Sleep` sont insérés entre `ItemPlacement` et `FollowCamera` ; `Sleep` rejoint les `disposables` de `PlanetScene`.
- Nouveaux événements : `player:hit`, `health:changed`, `player:fainted`, `sleep:changed`, `sleep:started`, `sleep:finished` (type `SleepReason`). `item:placed` a désormais un abonné (`Sleep`).
- `math/sphere.ts` gagne `walkOnSphere`, `turnTowards`, `pushOutOfCircle(s)` et le type `Circle`, partagés par `Player` et `Wolf`.
- `Player` : `asleep`, `sleep(hidden)`, `wake()`, `takeHit(from)` (recul) ; `CharacterRig` : pose allongée et sursaut.
- Nouveaux widgets UI : `HealthBar`, `ScreenEffects` ; `ActionBar` affiche « Dormir » près d'une tente, `Toast` annonce le réveil.
- Nouveaux réglages dans `GAME_CONFIG` : `health`, `wolves`, `sleep`, `controls.sleep`, `player.knockback*`.

### 2026-12-10 — Optimisation de la fluidité
- `Engine` adapte la résolution : le pixel ratio (plafonné à `engine.maxPixelRatio`) baisse par paliers jusqu'à `engine.minPixelRatio` tant que la moyenne passe sous `engine.minFps`. Il ne remonte jamais.
- Le GTAO est calculé à `ambientOcclusion.resolutionScale` de l'écran (passe G-buffer comprise), avec moins d'échantillons AO et de débruitage.
- Ombres en 1024² (flou conservé en divisant `shadowRadius` par deux) ; sphères du feuillage, galets et troncs allégés en segments.

### 2026-12-10 — Direction artistique « pâte à modeler »
- Nouveau dossier `game/rendering/` : `createClayMaterial` (relief procédural injecté via `onBeforeCompile`, sans UV ni texture) et `createAmbientOcclusion` (GTAO).
- `GameScene.effects?` : une scène peut fournir ses passes de post-processing ; `Engine` les installe via `renderer.setEffects()` (sans `EffectComposer`).
- `Engine` crée le renderer avec `outputBufferType: HalfFloatType` (prérequis de `setEffects`) ; le tone mapping est appliqué après les effets.
- Ombres adoucies (`shadow.radius`), arbres, rochers, gemmes et personnage remodelés en formes arrondies.
- Nouveaux réglages dans `GAME_CONFIG` : `clay`, `character`, `ambientOcclusion`, couleurs de `planet`, `lighting` et `gems`.

### 2026-12-09 — Boutique, inventaire et pose d'objets
- Nouveaux dossiers `game/items/` (catalogue statique et modèles procéduraux), `game/shop/` (service `Shop`) et `ui/panels/` (`Panel`, `ShopPanel`, `InventoryPanel`).
- `ScoreState` est remplacé par `WalletState`, car le solde de gemmes peut maintenant diminuer. L'événement `score:changed` devient `wallet:changed { gems }`.
- Nouveaux services globaux dans `Game` : `KeyboardInput` (core), `InventoryState`, `Shop`, ainsi que `Overlay`, qui remplace l'instanciation directe de `Hud`.
- Nouveau système `ItemPlacement`, inséré entre `Player` et `FollowCamera` dans l'ordre des systèmes. `PlanetScene` gagne un tableau `disposables`.
- Nouveaux événements : `shop:purchase-requested`, `item:purchased`, `inventory:take-requested`, `inventory:changed`, `placement:changed`, `placement:blocked`, `item:placed`.
- Nouvelle convention : l'UI émet des intentions `*-requested` et peut importer `config` et `game/items/catalog` (données statiques uniquement).
- `Planet.obstacles` est désormais en lecture seule et s'enrichit via `addObstacle` (objets posés). `PlanetSceneDeps.input` est renommé `pointer`.
- Nouvelles sections de config : `controls`, `items`, `placement`.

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
