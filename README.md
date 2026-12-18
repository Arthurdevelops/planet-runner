# Planet Runner

Jeu three.js : un personnage court sur une petite planète sphérique et se pilote à la souris. Il se dirige vers le point de la planète situé sous le curseur et ramasse des gemmes. Les gemmes servent à acheter, chez la marchande de provisions, les objets de première nécessité (feu de camp, tente, chaise de camping) que le personnage porte dans ses bras puis pose sur la planète.

**Marchande de provisions et consommables** : sur la planète natale, une marchande ambulante au chapeau de paille, au sac plein de fioles et une potion à la main (pièce verte au-dessus de la tête) vend les objets à poser et les consommables. Comme le marchand d'armes, elle se promène, s'arrête quand le joueur approche, et `T` ouvre son étal tout près d'elle (si les deux marchands sont à portée, `T` ouvre l'étal du dernier rencontré). Les consommables s'empilent dans le sac et se boivent d'un clic dans l'inventaire (section « Consommables ») :
- **Potion de soin** (4 gemmes) : rend 50 points de vie (refusée si la santé est déjà au maximum) ;
- **Potion de magie** (4 gemmes) : rend 50 points de magie (refusée si la magie est pleine) ;
- **Potion de métamorphose** (10 gemmes) : ouvre une fenêtre avec la figurine du personnage et tous les choix de la création (silhouette, peau, coiffure, pilosité, yeux, habits de base, bouton « Aléatoire ») ; la potion n'est bue qu'au clic sur « Boire la potion » (fermer la fenêtre la garde). La planète est alors reconstruite autour du nouveau personnage, à l'endroit où il se trouvait (les ennemis, gemmes et butins au sol réapparaissent), et la partie est sauvegardée ;
- **Potion d'oubli** (15 orbes) : rend tous les points de caractéristique dépensés, à répartir de nouveau (refusée si aucun point n'est dépensé).

**Filtres** : les étals des marchands et l'inventaire ont une barre de filtres : rareté (tous les objets en ont une désormais), type (armes, coiffes, armures, capes, consommables, objets ; plus sorts et ressources dans l'inventaire) et élément (Terre, Agilité, Chance, Intelligence : l'élément d'une arme, ou les caractéristiques qu'un élément de tenue augmente ; les sorts ont l'Intelligence), ainsi qu'un tri par type, rareté ou élément. Dans un étal, le tri regroupe aussi les objets sous un titre par groupe ; dans l'inventaire, il ordonne les tuiles de chaque section. Les touches `1` à `9` suivent l'ordre affiché. « Réinitialiser » remet tous les filtres.

**Écran de démarrage** : au lancement, le jeu montre la liste des personnages de ce navigateur, le dernier joué en premier. Chaque carte affiche le nom, le niveau, la planète où il se trouve, la date de la dernière partie et trois pastilles de couleur (peau, cheveux, haut). Le personnage sélectionné tourne en 3D sur un petit socle, et on peut le faire pivoter en le glissant à la souris. « Jouer » (ou `Entrée`, ou un double-clic) reprend sa partie. Le ✕ d'une carte supprime le personnage et sa partie après un second clic de confirmation. « Nouvelle partie » ouvre la création d'un personnage : un nom, puis la silhouette (masculine ou féminine : épaules plus fines, cils et joues roses), la couleur de peau (six teintes), la coiffure (rasé, courts, en pétard, carré, queue de cheval, longs, chignon) et sa couleur, la pilosité (aucune, moustache, bouc, barbe), la couleur des yeux, et les habits de base (t-shirt, tunique ceinturée ou robe), avec la couleur du haut et du bas. La figurine se met à jour à chaque choix, et le bouton « Aléatoire » tire un look au hasard. « Commencer l'aventure » lance une nouvelle partie, sauvegardée tout de suite. Sans aucun personnage, l'écran s'ouvre directement sur la création. En jeu, « Changer de personnage » dans le menu pause sauvegarde puis ramène à cet écran. Une coiffe portée cache le haut des cheveux, mais une queue de cheval, des cheveux longs ou un carré dépassent dessous.

Sur la planète natale se dresse un énorme portail de pierre, gravé de runes, autour d'un vortex tourbillonnant. Il mène à Morgrath, une planète sordide et inquiétante : sol sombre, arbres morts, champignons luminescents, brume rouge sang, musique en mineur. Des orcs (lents, massue cloutée, très résistants, coups puissants après une longue préparation) et des gobelins (petits, rapides, fragiles, dague rouillée) y rôdent à la place des loups, ainsi que des créatures bien plus dangereuses : des wargs (loups géants noirs aux yeux rouges, presque aussi rapides que le joueur, qui bondissent de loin), un seigneur de guerre orc (casque à cornes, grande hache, très résistant et presque insensible aux coups), un troll des cavernes (énorme, armé d'un arbre déraciné, très lent mais dévastateur) et un golem de pierre (blocs de roche tenus par des runes luisantes, le plus lent et le plus résistant : il ne s'interrompt jamais quand on le frappe, il faut esquiver son coup des deux poings qui ébranle le sol). Vaincus, ils lâchent des gemmes. Il suffit de marcher dans le portail : le personnage est aspiré en tournoyant, l'écran se voile, puis il ressort à côté d'une petite faille temporelle sur Morgrath. La faille, en lévitation et entourée de débris figés dans le temps, ramène de la même façon sur la planète natale. Chaque planète garde son état (objets posés, arbres) tant que la partie dure, et il faut sortir du passage avant de pouvoir le reprendre.

Un second portail de pierre, doré et aux runes ambrées, se dresse lui aussi sur la planète natale : il mène à Valdrak, la planète-titan, trois fois plus grande que les deux autres. Il reste éteint (pas de vortex) tant que le personnage n'a pas atteint le niveau 5 ; y entrer avant affiche « Le portail vers Valdrak… s'ouvre au niveau 5 ». Sur Valdrak (herbes dorées, arbres d'automne, champignons couleur braise, soleil de fin d'après-midi), tous les monstres déjà rencontrés rôdent : loups, wargs, gobelins, orcs, seigneurs de guerre, trolls et golems. Une faille ramène à la planète natale. Loin du point d'arrivée, une colonne de lumière dorée visible de partout signale l'arène : un sol de sable entouré de piliers de pierre, avec quatre entrées gardées par des braseros. Là attend le boss final, **Gorrak le Titan**, un chef de guerre orc géant au casque doré et à la grande hache. Dès qu'il engage le combat, sa barre de vie s'affiche en haut de l'écran avec son nom. Il ne recule jamais sous les coups et un étourdissement ne le gêne qu'un instant. Ses coups de hache font 45 points de dégâts : trois coups suffisent à abattre un personnage à 130 PV. Il s'annonce en levant sa hache, et il faut s'écarter. Un coup sur trois est une frappe au sol : un cercle rouge se remplit autour de lui pendant un peu plus d'une seconde, puis une onde de choc frappe tout ce qui s'y trouve (40 dégâts), quel que soit le côté où il regarde : il faut sortir du cercle. À 70 % puis à 35 % de sa vie, il appelle des renforts (deux gobelins et un orc). Sous 40 %, il entre en rage : barre rouge, déplacements plus rapides et frappes plus vives. Il ne quitte pas son arène : si le personnage en sort, il le laisse partir, retourne au centre et regagne peu à peu sa vie. Il est pensé pour le niveau 20 : avec une tenue moyenne et l'épée, le combat dure environ deux minutes sans droit à l'erreur ; avec la meilleure tenue (environ 205 PV) et une arme lourde, il faut environ une minute et il encaisse cinq coups. Vaincu, il lâche un gros butin (30 à 40 gemmes, 25 à 35 orbes et des ressources rares et épiques) et 500 points d'expérience. Il revient dans son arène quatre minutes plus tard.

Le personnage a 100 points de vie. La planète natale est paisible : les loups errent sur Valdrak et attaquent si le personnage s'approche trop : ils s'accroupissent puis bondissent (s'éloigner pendant l'accroupissement esquive la morsure). Dormir dans une tente posée rend toute la santé ; à 0 PV, le personnage s'évanouit sur place et se réveille avec une partie de sa santé.

Les armes sont vendues par un marchand d'armes ambulant : un PNJ au chapeau et au sac rempli de lances, repérable de loin à la pièce d'or qui tourne au-dessus de sa tête. Il se promène sur la planète, s'arrête et se tourne vers le joueur quand celui-ci approche ; tout près de lui, `T` ouvre son étal, rangé par rayons (armes, coiffes, armures, capes). Chaque arme et chaque élément de tenue ne s'achète qu'une fois. Chaque arme a un élément, la caractéristique qui augmente ses dégâts (Terre, Agilité, Chance ou Intelligence). Il est affiché par une pastille à son symbole et à sa couleur, en bas à droite de l'icône de l'arme, dans l'étal (qui l'écrit aussi en toutes lettres), dans l'inventaire et sur les emplacements d'arme de la silhouette. Survoler la pastille rappelle à quoi elle sert.

Le personnage a une arme principale et une arme secondaire. La première arme achetée devient l'arme principale et la deuxième l'arme secondaire (une troisième attend dans le sac). L'arme active est dans la main droite, l'autre est portée en travers du dos, et les deux se croisent en X quand les mains sont occupées. `Q` ou la molette de la souris fait passer de l'une à l'autre : la main va chercher l'arme par-dessus l'épaule, avec un bruit de dégainage. Porter un objet à poser range l'arme dans le dos, et elle revient en main une fois l'objet posé. `R` range l'arme dans le dos. Dans l'inventaire, les boutons « Principale » et « Secondaire » de chaque arme la placent dans l'emplacement voulu (et intervertissent les deux armes si besoin). Quand la lance est au sol, on peut quand même passer à l'autre arme, et la lance ramassée retourne à sa place.

Le marchand fabrique aussi des éléments de tenue, visibles sur le personnage, avec les ressources lâchées par les monstres (voir « Ressources et rareté » plus bas). Chaque élément a une rareté, signalée par sa couleur : commun (gris), peu commun (vert), rare (bleu) ou épique (violet). Coiffes : bonnet à pompon, capuche de loup, chapeau de sorcier étoilé, casque à cornes de gobelin, casque de guerrier à cornes, heaume à défenses d'orc, couronne dorée sertie de gemmes, couronne runique. Armures : gilet de fourrure, tunique de rôdeur, brigandine en poil d'orc, robe de mage, armure de guerrier, cuirasse moussue de troll, armure du seigneur de guerre. Dos : cape en peau de loup, cape de héros, cape de warg, étendard de guerre, cape à l'œil de warg, ailes de pierre runique. Plus l'élément est rare, plus il donne de vie et de points de caractéristique. Sur l'étal, chaque recette affiche, pour chaque ressource, combien le joueur en possède sur combien il en faut. Un élément fabriqué est porté tout de suite si son emplacement (tête, torse, dos) est libre. L'inventaire (`I`) s'ouvre en grande fenêtre : à gauche, la silhouette du personnage porte sa tenue, entourée de ses emplacements (coiffe, armure, cape, arme principale, arme secondaire et sort), chacun montrant ce qui y est équipé ou « Vide » ; dessous, le bonus de la tenue (vie et caractéristiques). À droite, tout ce que le joueur possède, en tuiles rangées par section (armes, tenues, sorts, objets, ressources), les éléments équipés cochés. Un clic sur une tuile l'équipe (arme dégainée, tenue portée ou retirée, sort mis dans l'emplacement) ; un clic sur un emplacement retire la tenue, dégaine l'arme ou change de sort. On peut aussi glisser une arme sur l'emplacement principal ou secondaire (les deux armes s'échangent si besoin), ou une tenue sur son emplacement.

La lance (15 gemmes) se lance en maintenant le clic gauche ou `Espace` : le personnage arme son bras et une jauge de force se remplit (pleine en un peu plus d'une seconde). Au relâchement, la lance part le long du regard du personnage, d'autant plus loin (d'environ 10 à 30 unités) et d'autant plus fort (de 1 à 4 points de dégâts, un loup en a 4) que la jauge était remplie. Elle vole en ligne presque droite, transperce tous les loups sur son passage (chacun une fois), puis se plante dans le sol. Un arbre ou un objet posé l'arrête net. Une fois lancée, elle n'est plus dans la main ; un anneau doré pulse à son pied, et il suffit de marcher dessus pour la récupérer (dans la main si elle est libre, sinon dans le sac) et la relancer.

L'arc (12 gemmes) tire des flèches à l'infini : maintenir le clic gauche ou `Espace` lève l'arc et bande la corde (la jauge de force se remplit en moins d'une seconde), relâcher décoche. La flèche part vite, presque en ligne droite (d'environ 17 à 35 unités selon la charge), et s'arrête dans le premier ennemi touché (de 1 à 3 points de dégâts). Un arbre ou un objet posé l'arrête et elle s'y plante ; sinon elle se fiche dans le sol. Dans les deux cas, elle disparaît au bout de quelques secondes.

L'épée (10 gemmes) permet de combattre les loups. Les coups s'enchaînent en combo : taille, revers, puis un coup final tiré au hasard (coup vertical sauté avec onde de choc, ou attaque tournoyante à 360°), chacun avec sa traînée lumineuse, ses étincelles et une secousse de caméra. Un loup touché recule et interrompt son attaque ; vaincu, il bascule sur le flanc, disparaît dans un nuage de fumée et lâche des peaux de loup à ramasser, parfois un croc. Un nouveau loup réapparaît ailleurs après quelques secondes.

**Ressources et rareté** : chaque monstre peut lâcher des ressources, plus ou moins rares. Loup : peau de loup (toujours, commune) et croc de loup (peu commun). Gobelin : oreille (commune) et corne de gobelin (peu commune). Orc : poil d'orc (peu commun) et défense d'orc (rare). Warg : crinière (peu commune) et œil de warg (rare). Seigneur de guerre : bannière déchirée (rare) et insigne du seigneur (épique). Troll : mousse (rare) et cœur de troll (épique). Golem : éclat de rune (rare) et cœur de golem (épique). Seule la peau de loup tombe à coup sûr : les autres ont chacune leur chance (de 65 % pour une oreille de gobelin à 5 % pour un cœur), que chaque point de Chance augmente de 1 %. Au sol, une ressource peu commune ou plus rare se repère de loin à sa colonne de lumière, verte, bleue ou violette, plus haute quand la ressource est plus rare. Ramassée, elle s'affiche à droite de l'écran dans sa couleur (« +2 Cornes de gobelin »), avec un son plus cristallin pour les rares. L'inventaire les liste dans sa section « Ressources ». Un élément de tenue d'une rareté demande au moins une ressource de cette rareté : un élément épique, une ressource épique.

Chaque monstre tué (loups compris) lâche aussi des orbes de monstre, une perle violette luisante entourée d'un tourbillon : d'autant plus que le monstre est fort (1 pour un loup ou un gobelin, jusqu'à 6 pour un golem). Les orbes sont une troisième monnaie, comptée dans le HUD, avec laquelle le marchand d'armes vend sept armes de plus :
- **Hache de guerre** (12 orbes) : lente et lourde, elle enchaîne deux attaques tournoyantes puis un coup vertical, plus forts et plus longs que ceux de l'épée.
- **Marteau runique** (20 orbes) : un revers puis un coup vertical dont les runes libèrent une onde de choc (environ 3 unités) qui blesse et assomme les ennemis autour, même le golem, qui restent sur place avec des étoiles qui tournent au-dessus de la tête.
- **Lame de givre** (16 orbes) : une épée de glace ; chaque coup ralentit l'ennemi touché (vitesse, préparation et récupération réduites de moitié pendant 2,5 s), signalé par des cristaux de glace à ses pieds et des éclats bleutés.
- **Dagues jumelles** (10 orbes) : une dague dans chaque main, un combo éclair de cinq petits coups.
- **Bâton de mage** (18 orbes) : faible au corps à corps, mais tant qu'il est en main les sorts coûtent 40 % de magie en moins et frappent 1,5 fois plus fort (boule de feu et soin) ; l'emplacement de sort s'illumine et affiche le coût réduit.
- **Arbalète** (14 orbes) : se tend plus vite que l'arc et tire des carreaux plus rapides et plus forts qui traversent jusqu'à trois ennemis.
- **Chakram** (15 orbes) : un appui le lance, sans charge ; il file droit devant en tournoyant, tranche tous les ennemis sur son passage, fait demi-tour au bout de sa portée (ou sur un obstacle), les tranche à nouveau au retour et revient tout seul dans la main.

Le personnage a une barre de magie (100 points), sous sa barre de vie. Elle se remplit lentement avec le temps, et d'un coup à chaque monstre tué (de 6 pour un gobelin à 30 pour un golem). L'emplacement de sort, en bas à gauche de l'écran, contient le sort prêt à lancer : clic droit ou `C` le lance et consomme sa magie, `G` (ou un clic sur l'emplacement) passe au sort suivant. Le personnage lance le sort de sa main libre, qui s'illumine. Deux sorts existent :
- **Boule de feu** (20 de magie) : le bras se tend et une boule de feu part droit devant, en semant des braises ; elle explose sur le premier ennemi touché, sur un arbre ou un objet posé, ou au bout de sa portée (environ 22 unités), et brûle tous les ennemis dans un rayon d'environ 2 unités (4 points de dégâts : un loup d'un coup, un orc en trois).
- **Soin** (30 de magie) : la main se lève, une lueur verte monte autour du personnage et rend 35 points de vie. Il ne se lance pas quand la santé est déjà au maximum.

Sans assez de magie, le sort ne part pas (message « Pas assez de magie »). Après chaque sort, un court temps de recharge s'affiche sur l'emplacement.

La partie se sauvegarde depuis le menu pause (`Échap`, « Sauvegarder la partie ») dans le navigateur (`localStorage`). Chaque personnage a son propre emplacement, écrasé à chaque sauvegarde. Choisir un personnage sur l'écran de démarrage reprend sa dernière sauvegarde : gemmes, orbes, ressources, magie restante et sort dans l'emplacement, objets possédés et objet porté, armes principale et secondaire (et celle en main), tenue portée, santé, position du personnage, objets posés, et la planète elle-même. Les arbres et les rochers sont tirés au hasard à partir d'une graine enregistrée avec la partie, donc la même graine redonne exactement la même planète. Une lance plantée dans le sol revient à sa place (main ou dos). La sauvegarde retient aussi la planète où se trouve le personnage et l'état de chaque planète visitée. Les ennemis, les gemmes, le butin au sol et le marchand ne sont pas sauvegardés : ils réapparaissent ailleurs. Sans sauvegarde, une nouvelle planète est tirée à chaque lancement (et Morgrath à la première visite). La partie unique des versions précédentes devient un personnage nommé « Aventurier », avec le look par défaut. Les sauvegardes de l'ancien format (une seule planète) sont reprises sur la planète natale. Dans les sauvegardes antérieures aux armes principale et secondaire, les armes possédées remplissent les deux emplacements. Les sauvegardes antérieures à la magie reprennent sans orbe, la magie pleine et la boule de feu dans l'emplacement. Dans les sauvegardes antérieures aux ressources, les peaux deviennent des peaux de loup.

## Commandes

| Touche | Action |
|---|---|
| Souris | Le personnage court vers le curseur, y compris quand il porte un objet (il reste immobile tant qu'un panneau est ouvert : inventaire, personnage, étal d'un marchand, métamorphose) |
| `X` (maintenu) | Rester sur place : tant que la touche est enfoncée, le personnage ne fait plus que se tourner vers le curseur (pour viser) ; il repart dès qu'elle est relâchée. Le bouton de la barre d'actions fonctionne de même (maintenir le clic) |
| `I` | Ouvrir ou fermer l'inventaire |
| `T` | Ouvrir ou fermer l'étal du marchand à côté du personnage : marchand d'armes ou marchande de provisions (le dernier rencontré si les deux sont proches) |
| `1` à `9` | Acheter, prendre en main, porter, retirer ou boire l'objet correspondant dans le panneau ouvert, dans l'ordre affiché (les suivants se cliquent) |
| `Q` / molette | Passer de l'arme principale à l'arme secondaire, et inversement ; avec un objet dans les bras, le ranger et reprendre l'arme |
| `E` | Poser l'objet tenu devant le personnage (anneau rouge si la place est prise) |
| `R` | Ranger l'objet tenu dans l'inventaire, ou l'arme tenue dans le dos |
| `F` | Dormir dans une tente toute proche (santé au maximum) |
| Clic gauche / `Espace` | Frapper avec l'arme de mêlée tenue en main (épée, hache, marteau, lame de givre, dagues, bâton ; appuis répétés = combo) ; avec la lance, maintenir pour charger le lancer, relâcher pour lancer ; avec l'arc ou l'arbalète, maintenir pour bander, relâcher pour tirer ; avec le chakram, appuyer pour le lancer |
| Clic droit / `C` | Lancer le sort de l'emplacement de sort (boule de feu ou soin) |
| `G` | Changer de sort (aussi en cliquant sur l'emplacement de sort) |
| `V` | Changer de vue : rapprochée (par défaut) ou éloignée (toute la planète) |
| `M` | Couper ou remettre la musique (aussi depuis le menu pause) |
| `Échap` | Fermer le panneau ouvert ; sans panneau ouvert, mettre en pause ou reprendre (le menu pause permet aussi de sauvegarder la partie) |
| `⌘ I` (macOS) / `Ctrl I` | Afficher ou masquer le panneau de performances (IPS, temps par image, CPU, rendu, mémoire) |

Les touches se règlent dans `GAME_CONFIG.controls`. Une barre discrète en bas de l'écran rappelle les actions disponibles selon le contexte.

Une musique d'ambiance douce démarre au premier clic ou à la première touche (les navigateurs interdisent le son avant une interaction). Elle est composée en direct (accords et notes de piano tirées au hasard), sans fichier audio.

Les actions ont leurs bruitages, eux aussi synthétisés en direct : souffle de l'épée (un par coup du combo), choc au sol, impact sur un loup, lance qu'on arme, jauge pleine, sifflement du lancer, lance qui se plante (ou bute contre un arbre), ramassage ; corde de l'arc qui grince, claque au tir, flèche qui se plante ; arme dégainée du dos ; froissement d'étoffe quand on change de tenue ; loups qui aboient en repérant le joueur, grondent en s'accroupissant, grognent en bondissant, mordent, glapissent sous les coups et gémissent en mourant ; marchand qui salue et baragouine quand on ouvre son étal, pièces à l'achat ; gemmes et ressources ramassées. Rien n'est joué mécaniquement : un loup n'aboie ni ne gronde à chaque attaque, chaque loup a sa voix et la repose après un cri, un son entendu souvent se fait plus rare, et chaque son varie légèrement d'une fois à l'autre. Les sons sont placés autour du joueur (plus faibles, étouffés et décalés à gauche ou à droite selon la distance et la direction). Au loin, un loup hurle parfois, et un autre lui répond. Sur Morgrath, les orcs rugissent, ahanent en levant leur massue, beuglent en frappant et grommellent un chant de guerre ; les gobelins ricanent, sifflent, glapissent en se jetant sur le joueur et gloussent au loin. Les wargs parlent comme les loups, le seigneur de guerre et le troll comme les orcs, en plus grave ; le golem gronde comme un éboulement, fait crisser la pierre en levant les poings, ébranle le sol en frappant, se fissure sous les coups et s'écroule dans un fracas de cailloux. La boule de feu part dans un souffle crépitant et explose ; le soin monte en carillon ; un sort refusé s'éteint dans un petit pschitt, et changer de sort tourne une page. Les orbes ramassées tintent comme du verre. Le chakram vrombit en partant et claque en revenant dans la main, l'onde du marteau runique résonne en montant, et la lame de givre fait crépiter la glace. Le portail aspire dans un souffle grave et montant, et l'arrivée scintille.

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
| [three.js](https://threejs.org) | r186 (`~0.186`) | Rendu 3D (WebGLRenderer). Version volontairement alignée sur les skills de `.claude/skills/` |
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
| `main.ts` | `app`, `ui/start` | Monte l'écran de démarrage puis le jeu du personnage choisi, et gère le cleanup HMR. Rien d'autre. |
| `app/` | tout ce qui est en dessous | `Game` : crée et possède les services de longue durée (Engine, EventBus, entrées, états, service d'achat, consommables, musique, bruitages, Overlay), choisit la scène active et applique la pause. |
| `scenes/` | `game`, `core`, `config` | Une classe par écran ou niveau : assemble le monde, câble les dépendances et définit l'ordre des systèmes. |
| `ui/` | `game/events`, `game/items/catalog`, `game/magic/spells` et `game/character/stats` (données statiques), `core`, `config` | Overlays HTML/CSS : l'état arrive uniquement par les événements, les actions repartent en événements `*-requested`. Exception : `ui/start` (l'écran de démarrage, avant tout jeu) lit le `SaveRoster` de `app` et montre la figurine avec `CharacterRig` et `game/character/appearance`. |
| `game/` | `core`, `math`, `config` | Tout le domaine du jeu, sans connaissance du DOM ni de la scène active. |
| `core/` | `three` uniquement | Moteur : renderer, boucle, resize, bus d'événements, input, utilitaires de dispose. |
| `math/` | `three` uniquement | Fonctions géométriques pures (sphère, tangentes…). |
| `config/` | rien | Constantes de réglage typées. |

### Arborescence

```
src/
├── main.ts                         # point d'entrée : écran de démarrage (StartScreen) → new Game(mounts, personnage, roster, onQuit).start() → retour à l'écran sur "quit:requested" ; HMR dispose
├── app/
│   ├── Game.ts                     # racine applicative : Engine, EventBus, entrées, WalletState, InventoryState, HealthState, MagicState, CharacterState, Shop, Consumables, AmbientMusic, SoundEffects, Overlay ; planètes visitées et voyage ("travel:requested" → nouvelle PlanetScene → "world:changed") ; pause ("pause:requested") ; sauvegarde ("save:requested" → "save:finished") et reprise au lancement ; déblocage audio au premier geste
│   └── SaveRoster.ts               # les personnages du navigateur (liste d'ids + une sauvegarde par personnage dans le localStorage) : list(), createId(), load() (validé par parseSave), save(), remove() ; reprise de l'emplacement unique des anciennes versions
├── config/
│   └── game.config.ts              # GAME_CONFIG : tous les paramètres réglables (dont touches, prix, pose)
├── core/                           # moteur générique (indépendant du jeu)
│   ├── Engine.ts                   # WebGLRenderer (sortie half-float), Timer, setAnimationLoop (start / stop), resize, scène active + ses effets, mesures de perf (PerformanceSource)
│   ├── EventBus.ts                 # pub/sub typé : on / off / has / emit / clear
│   ├── PerformanceMonitor.ts       # PerformanceMonitor (historique des temps de frame, sans allocation), PerformanceReport, PerformanceSource
│   ├── GameScene.ts                # interface d'une scène (scene, camera, effects?, update, resize, dispose)
│   ├── types.ts                    # FrameContext, Updatable, Disposable
│   ├── input/
│   │   ├── PointerInput.ts         # pointeur en coordonnées NDC + état actif + clics (onPress) et relâchements (onRelease, pointeur capturé) + clic droit (onSecondaryPress, menu contextuel désactivé) + molette (onWheel, en pixels)
│   │   └── KeyboardInput.ts        # appuis de touches discrets → handlers (onPress), par key ou code, et leurs relâchements (onRelease) ; raccourcis Cmd/Ctrl+touche (onShortcut) ; lock(touches) / unlock()
│   └── utils/
│       └── dispose.ts              # disposeObject3D : libère géométries/matériaux/textures d'un sous-arbre
├── math/
│   ├── sphere.ts                   # placeOnSphere, projectOnTangent, randomDirection, randomDirectionAwayFrom, walkOnSphere, turnTowards, pushOutOfCircle(s)
│   ├── random.ts                   # Random, createRandom(seed) (générateur reproductible mulberry32), randomSeed, randFloat
│   └── easing.ts                   # courbes d'animation (easeOutCubic, easeInOutCubic, easeOutBack, easeOutBounce)
├── game/                           # domaine du jeu
│   ├── events/
│   │   └── GameEvents.ts           # catalogue des événements (nom → payload) ; PanelId, WorldId, EnemyKind, EnemyAction, EnemyHitCause, Currency, SpellFailure
│   ├── state/
│   │   ├── WalletState.ts          # soldes de chaque monnaie (gemmes, orbes) et ressource : gagnés au ramassage, dépensés chez les marchands (trySpend(cost) : tout ou rien)
│   │   ├── InventoryState.ts       # objets possédés (sac) + objet porté + armes principale / secondaire (active, dégainée ou non) + tenue portée + objets « au sol » (lance lancée) : held (dérivé), take / assign / switchWeapon / stow / wear, releaseHeld() / retrieve() ; "inventory:changed", "outfit:changed", "weapon:drawn"
│   │   ├── HealthState.ts          # points de vie : "player:hit" → dégâts, "sleep:finished" / "player:healed" → soin, "player:fainted" à 0 ; maximum suivant la tenue ("character:changed" maxHealth)
│   │   ├── CharacterState.ts       # niveau, expérience ("enemy:hit" killed → enemies.*.xp), points de caractéristique ("stats:spend-requested"), bonus de la tenue ("outfit:changed" : vie, points, perks des bottes) ; "character:changed", "character:leveled-up" ; implémente CombatPower (multiplicateur de dégâts par arme — élément × `power` — et des sorts, vitesse d'attaque) et Perks (vitesse de course, régénération de magie, ramassage)
│   │   └── MagicState.ts           # magie et emplacement de sort : regenerate(dt), gain à chaque ennemi tué ("enemy:hit" killed), trySpend, equip / cycle ("spell:equip-requested") ; "mana:changed" (à chaque point entier), "spell:changed"
│   ├── character/
│   │   ├── appearance.ts           # apparence d'un personnage (Appearance : silhouette, peau, coiffure et couleur, pilosité, yeux, habits de base et couleurs), Profile (nom + apparence), libellés, DEFAULT_APPEARANCE, randomAppearance, lookOf (→ CharacterLook de la figurine), parseAppearance / parseProfile
│   │   └── stats.ts                # caractéristiques (StatId, STAT_IDS : terre, agilité, chance, intelligence), SPELL_STAT, perks (PerkId, PERK_IDS), interfaces CombatPower et Perks, statMultiplier, xpToNext, pointsAtLevel
│   ├── save/
│   │   └── SaveData.ts             # format versionné de la sauvegarde (SaveData : planète courante + WorldSave de chaque planète, InventorySave, MagicSave, CharacterSave, PlacedItemSave, SAVE_VERSION) + parseSave (validation, reprise des formats 1 et 2, orbes, magie et niveau 1 par défaut)
│   ├── items/
│   │   ├── catalog.ts              # ItemId (PlaceableId, WeaponId, CosmeticId, ConsumableId, WeaponOfAttack), ITEMS (prix et monnaie, rareté), ITEM_IDS, isPlaceable / isWeapon / isCosmetic / isConsumable / isUnique / hasAttack ; catégories (categoryOf, CATEGORY_LABELS) ; WeaponSlot, Loadout, CosmeticSlot, Outfit ; vendorOf / VENDORS / VENDOR_ITEMS (marchand d'armes ou de provisions)
│   │   ├── models.ts               # modèles procéduraux des objets (feu de camp animé, tente, chaise, épée, lance + SPEAR_TIP, arc et arbalète à corde tendue (ItemModel.draw) + flèche createArrow / ARROW_LENGTH, carreau BOLT_SCALE)
│   │   ├── weaponModels.ts         # modèles des armes à orbes (WEAPON_BUILDERS : hache, marteau runique, lame de givre, dagues jumelles avec leur seconde lame ItemModel.offhand, bâton de mage, chakram + CHAKRAM_CENTER)
│   │   ├── resources.ts            # raretés (Rarity, RARITY_LABELS, RARITY_COLORS), ressources (ResourceId, RESOURCES), WalletEntry (monnaie ou ressource), Cost (prix, recette ou butin)
│   │   └── outfitModels.ts         # modèles des éléments de tenue (OUTFIT_BUILDERS), chacun dans le repère de son emplacement sur le personnage (tête, torse, dos)
│   ├── magic/
│   │   ├── spells.ts               # SpellId, CastGesture, SPELL_IDS, SPELLS (textes, coût, recharge), isSpellId, nextSpell
│   │   ├── Spellcasting.ts         # système : recharge de la magie, lancer (clic droit / C) → trySpend → "spell:cast" ou "spell:failed", geste (Caster.cast), sort déclenché à `release` : boule de feu (FireballLauncher) ou soin ("player:healed") ; changement de sort (G)
│   │   ├── Fireballs.ts            # pool de boules de feu : vol en ligne droite à hauteur fixe, explosion sur un ennemi (BlastTarget.touches), un obstacle ou en bout de portée → BlastTarget.blast + secousse + "fireball:exploded"
│   │   └── MagicEffects.ts         # braises des boules de feu, explosion (braises, fumée, anneau de feu), lueur du soin (étincelles montantes, anneau vert) ; pools Particles additifs
│   ├── shop/
│   │   └── Shop.ts                 # "shop:purchase-requested" → paie (Wallet) → livre (Inventory) ; une arme ou une tenue ne se vend qu'une fois ; chaque objet seulement près de son marchand ("merchant:changed" { vendor })
│   ├── consumables/
│   │   └── Consumables.ts          # "item:use-requested" → effet du consommable (soin "player:healed", magie, oubli CharacterState.resetStats, métamorphose "appearance:edit-started" puis "appearance:change-requested" → Looks.reshape) → "item:used" ou "item:use-failed"
│   ├── audio/
│   │   ├── AmbientMusic.ts         # musique d'ambiance générée (Web Audio) : nappes d'accords (propres à chaque planète, "world:changed") + mélodie clairsemée + échos ; son coupé ("sound:changed") → contexte audio suspendu
│   │   ├── SoundEffects.ts         # bruitages (Web Audio, son propre contexte) : SoundPlayer.play(son, volume, pan, étouffement, hauteur) ; suspendu en pause, son coupé ("sound:changed") et après quelques secondes de silence
│   │   ├── SoundDirector.ts        # système de la scène : événements → bruitages, avec règles (chance, recharge, lassitude), cris de chaque espèce d'ennemi, voix et repos de chaque ennemi, réponse aux hurlements, passages, placement autour de l'auditeur
│   │   └── sounds.ts               # SoundId, recettes procédurales SOUNDS (couches d'oscillateurs et de bruit filtré, variations aléatoires)
│   ├── entities/
│   │   ├── player/
│   │   │   ├── Player.ts           # déplacement sur la sphère, collisions, ancrage (setAnchored), carry(), wield()/unwield()/swing()/aim(move)/hurl()/lower(), dress()/sheathe()/drawWeapon(), sleep()/wake(), takeHit() (recul), warp() (aspiré par un passage)
│   │   │   ├── characterFeatures.ts # modelFeatures : cheveux (le haut caché sous une coiffe), pilosité, silhouette féminine (cils, joues), manches et coupe des habits de base (tunique, robe)
│   │   │   └── CharacterRig.ts     # figurine en pâte à modeler (palette CharacterPalette, ou CharacterLook complet pour le joueur, accessoires attach(), tenue dress() dans des emplacements tête / torse / dos, armes en travers du dos sheathe()) + course / portage / allongé / sursaut / garde, coups d'épée, lancer, tir à l'arc (main gauche qui tend la corde), dégainage ; cape qui flotte avec la course
│   │   ├── merchant/
│   │   │   └── Merchant.ts         # marchand ambulant d'un Vendor (armes ou provisions, GAME_CONFIG.merchants) : CharacterRig + chapeau, sac de lances ou de fioles, objet en main, pièce tournante ; errance, accueil du joueur, "merchant:changed" { vendor, canTrade }
│   │   ├── enemies/
│   │   │   ├── Horde.ts            # tous les ennemis d'une planète (effectif par espèce) : apparition, séparation, attaque → "player:hit", actions audibles → "enemy:acted", strike() / pierce() / blast() → "enemy:hit", touches() (contact d'une boule de feu), mort → "enemy:killed" (butin), réapparition
│   │   │   ├── Enemy.ts            # IA commune (EnemySettings) : errance (cris) → poursuite → préparation → attaque → récupération ; touché → recul (sauf espèces imperturbables : hurtDuration 0) ; étourdi (stun) ou glacé (chill : tout au ralenti) avec leurs marqueurs (StatusMarkers) ; mort ; update() renvoie un EnemyCue ; interfaces Prey, EnemyTerrain, EnemyRig
│   │   │   ├── statusMarkers.ts    # marqueurs d'état partagés par la horde : cristaux de glace aux pieds, étoiles au-dessus de la tête
│   │   │   ├── species.ts          # Species : réglages, butin et fabrique de rigs de chaque espèce (pièces partagées), createSpecies(kind)
│   │   │   ├── WolfRig.ts          # loup ou warg en pâte à modeler (pièces partagées, échelle, crinière hérissée du warg) + trot, poses d'attaque, flash blanc, chute sur le flanc
│   │   │   ├── GreenskinRig.ts     # orc, gobelin, seigneur de guerre ou troll en pâte à modeler (un rig, quatre gabarits) : yeux luisants, défenses, oreilles, casque à cornes, massue, dague, grande hache ou arbre déraciné ; course, armé, frappe, flash, chute sur le dos
│   │   │   └── GolemRig.ts         # golem de pierre (blocs bosselés, runes luisantes : yeux, cœur, marques des avant-bras) : marche lourde, deux poings levés puis abattus, s'agenouille et se disloque à la mort
│   │   └── collectibles/
│   │       ├── GemField.ts         # gemmes, ramassage → "gem:collected" ; createGemGeometry / createGemMaterial
│   │       ├── LootDrops.ts        # butin lâché sur "enemy:killed" (gemmes, orbes, ressources) : vol, atterrissage, aimant, colonne de lumière selon la rareté, ramassage → "gem:collected" / "orb:collected" / "resource:collected"
│   │       └── resourceModels.ts   # modèles des ressources au sol, un par forme (peau, croc, corne, œil, cœur...), et fromTemplate (copies partageant géométries et matériaux)
│   ├── world/
│   │   ├── planet/
│   │   │   ├── Planet.ts           # sol, rayon, obstacles (dont ceux ajoutés en jeu : addObstacle) ; apparence PlanetLook ; décor tiré de la graine `seed`, clairières (Clearing) laissées libres
│   │   │   └── props.ts            # arbres en boules ou arbres morts, galets, champignons luminescents (InstancedMesh + couleurs par instance), placés avec la source de hasard reçue, hors des clairières
│   │   ├── gateway/
│   │   │   ├── Gateway.ts          # passage vers une autre planète : entrée à pied → aspiration ("travel:started", Traveler.warp) → "travel:requested" ; receive() à l'arrivée ; scellé sous son niveau minimal (Progress → "gateway:locked") ; gatewayClearing
│   │   │   └── gatewayModels.ts    # modèles : grands portails de pierre (portal, titan doré ; vortex en shader, runes, piliers-obstacles) et petite faille temporelle (déchirure en shader tournée vers la caméra, débris en orbite) ; setOpen (éteint quand scellé)
│   │   ├── lore/
│   │   │   └── LoreStone.ts        # Stèle des Anciens (planète natale) : immense roche moussue, tablette aux runes gravées (CanvasTexture), cristal flottant ; obstacle ; "lore:changed" { canRead } au pied ; loreStoneClearing
│   │   ├── arena/
│   │   │   └── Arena.ts            # arène du boss : sol de sable, piliers-obstacles, braseros, colonne de lumière ; cercle rouge des frappes au sol ("boss:telegraphed") et onde de choc ("boss:slammed") ; arenaClearing
│   │   └── environment/
│   │       ├── Lighting.ts         # ciel + soleil qui suit le joueur (ombres douces), couleurs de la planète (LightingPalette)
│   │       └── Starfield.ts        # ciel étoilé (Points), teinté selon la planète
│   ├── rendering/                  # direction artistique « pâte à modeler »
│   │   ├── shapes.ts               # formes partagées : curvedHorn (cornes, défenses, crocs)
│   │   ├── clayMaterial.ts         # createClayMaterial : MeshPhysicalMaterial (sheen) + relief procédural (bosses, empreintes)
│   │   ├── ambientOcclusion.ts     # createAmbientOcclusion : GTAOPass configuré (maillages transparents exclus)
│   │   └── Particles.ts            # pool de particules sur un InstancedMesh (gravité vers le centre de la planète)
│   ├── combat/
│   │   ├── moves.ts                # SwingMove, AimMove (lancer, tir), ArmMove (coups + lancer + tir + dégainage), SWING_PHASES (préparation / frappe / retour), comboMove(combo, étape), types Strike, Pierce, Blast et HitEffects (stun, chill ; effets d'élément daze, bleed, crit, mana)
│   │   ├── melee.ts                # profils des armes de mêlée (MELEE par type, MeleeProfile : combo, dégâts, portée, vitesse, traînée, onde de choc, givre, focus magique et son écho, seconde lame) ; meleeProfile(id) (profil du type + surcharge `melee` de l'arme), spellFocus(held)
│   │   ├── elements.ts             # weaponEffects(id) : effets des coups d'une arme (givre du type + effet de son élément, de la force de sa rareté), calculés une fois
│   │   ├── SwordCombat.ts          # arme de mêlée en main (et sa jumelle dans la main gauche), entrée d'attaque (clic / Espace), combo du profil de l'arme, impact → StrikeTarget.strike() (avec givre), onde de choc du marteau → StrikeTarget.blast() (étourdit)
│   │   ├── SpearThrow.ts           # arme de jet en main, charge du lancer ("weapon:charge-changed"), lancer, vol en arc → PierceTarget.pierce(), arrêt sur obstacle, plantée au sol, ramassage
│   │   ├── BowShot.ts              # arc ou arbalète en main (réglages SHOOTERS), charge du tir ("weapon:charge-changed", corde tendue), tir, flèches ou carreaux en vol (un pool par arme) → PierceTarget.pierce() jusqu'à `pierces` ennemis, plantés dans un obstacle ou le sol puis effacés
│   │   ├── ChakramThrow.ts         # chakram en main, lancer sans charge, vol aller (portée ou obstacle) puis retour vers le joueur → PierceTarget.pierce() à l'aller et au retour, rattrapé → retrieve() ("chakram:thrown", "chakram:caught")
│   │   ├── SwordTrail.ts           # traînée de lame (anneau + shader qui révèle l'arc balayé)
│   │   └── CombatEffects.ts        # traînées, étincelles ("enemy:hit", éclats de glace si l'ennemi est glacé), fumée ("enemy:killed"), onde de choc (coup vertical, onde runique teintée et plus large, coup du golem : "enemy:acted"), poussière d'atterrissage (thud)
│   ├── camera/
│   │   └── FollowCamera.ts         # caméra 3ᵉ personne stable sur sphère + secousses (addTrauma) ; vues rapprochée / éloignée (V) avec portée du brouillard
│   └── systems/
│       ├── PointerTargeting.ts     # contrôleur souris : raycast → Player.setDestination + marqueur ; ancrage tant que X est maintenu ("anchor:requested" → "anchor:changed"), immobile pendant qu'un panneau est ouvert ("panel:changed")
│       ├── ItemPlacement.ts        # objet en main, aperçu d'emprise au sol, pose (E) / rangement (R) ; snapshot() / restore() des objets posés
│       ├── Gear.ts                 # tenue portée ("outfit:changed") et armes en travers du dos ("inventory:changed", façon de pendre SLUNG : flip, offset, turn, tilt) sur le personnage, dégainage ("weapon:drawn"), changement d'arme (Q, molette avec seuil et recharge)
│       └── Sleep.ts                # sommeil : tente proche (F) ou évanouissement → "sleep:started" / "sleep:finished" ; tentes apprises par "item:placed" ou addTent()
├── scenes/
│   └── PlanetScene.ts              # niveau « planète » (WorldId) : composition + ordre des systèmes ; reprend un WorldSave (graine, joueur, objets posés) ou accueille le joueur par le passage (arrival), et produit un WorldSave (snapshot)
├── ui/
│   ├── Overlay.ts                  # racine de composition de l'UI : widgets (dont ManaBar et SpellSlot), raccourcis I/P/T/X (maintenu)/M/Échap/chiffres 1 à 9/⌘I, un panneau à la fois ("panel:changed { panel }"), étal du marchand seulement à côté de lui, Échap sans panneau → "pause:requested"
│   ├── PauseMenu.ts                # écran de pause (« Reprendre », « Sauvegarder la partie » → "save:requested", son → "sound:toggle-requested", plein écran, « Commandes du jeu » : récapitulatif des touches, « Changer de personnage » → "quit:requested"), abonné à "pause:changed", "sound:changed" et "save:finished" (heure ou échec de la sauvegarde)
│   ├── ScreenButtons.ts            # boutons ronds en haut à droite : couper le son ("sound:toggle-requested", "sound:changed") et plein écran
│   ├── fullscreen.ts               # API plein écran du navigateur : canGoFullscreen, isFullscreen, toggleFullscreen, onFullscreenChange
│   ├── controlsHelp.ts             # récapitulatif de toutes les commandes (touches de GAME_CONFIG.controls, souris, chiffres) par groupe : createControlsHelp
│   ├── PerformancePanel.ts         # panneau de debug ⌘I / Ctrl+I : IPS, graphe des temps de frame, CPU, compteurs de rendu, mémoire
│   ├── Hud.ts                      # compteurs de gemmes et d'orbes, abonnés à "wallet:changed"
│   ├── LootFeed.ts                 # ressources ramassées ("resource:collected"), une ligne par ressource dans la couleur de sa rareté
│   ├── BossBar.ts                  # barre de vie du boss en haut de l'écran (nom, rage), abonnée à "boss:changed"
│   ├── HealthBar.ts                # barre de vie, abonnée à "health:changed"
│   ├── ManaBar.ts                  # barre de magie sous la barre de vie, abonnée à "mana:changed"
│   ├── LevelBar.ts                 # niveau et barre d'expérience sous la barre de magie, points à répartir (touche P), flash au passage de niveau ("character:changed", "character:leveled-up")
│   ├── statTexts.ts                # libellés des caractéristiques (STAT_LABELS), armes qu'elles renforcent (statTargets), bonus d'une tenue (itemBonus), élément d'une arme (weaponElement, elementHint)
│   ├── elementBadge.ts             # markElement : pastille de l'élément d'une arme dans le coin de son icône
│   ├── itemDetails.ts              # ce que donne un objet (dégâts d'une arme selon les caractéristiques, bonus d'une tenue, effet d'une potion) et contenu des infobulles (itemTip, spellTip, resourceTip)
│   ├── ItemTooltip.ts              # infobulle au-dessus d'un élément survolé ou focalisé d'un panneau (inventaire, étal), reconstruite à chaque affichage
│   ├── start/
│   │   ├── StartScreen.ts          # écran titre de jeu vidéo (ciel, planète et lune en CSS, logo, « appuie sur une touche ») → menu principal au clavier ou à la souris (Continuer, Personnages, Nouvelle partie) → liste des personnages (jouer, supprimer) ou création (nom + AppearanceForm) ; figurine sur scène avec plaque de nom
│   │   ├── AppearanceForm.ts       # tous les choix d'apparence (styles et nuanciers), partagé par la création et la potion de métamorphose
│   │   └── CharacterPreview.ts     # figurine du personnage qui tourne sur un socle, dans son propre petit WebGLRenderer (glisser pour la tourner)
│   ├── SpellSlot.ts                # emplacement de sort (bas gauche) : sort, coût, touches, magie insuffisante, recharge ("spell:changed", "mana:changed", "spell:cast") ; clic → "spell:equip-requested"
│   ├── ScreenEffects.ts            # flash rouge des coups + écran de nuit pendant le sommeil + voile de traversée ("travel:started" → "world:changed")
│   ├── ActionBar.ts                # barre d'aide contextuelle (touches disponibles, « Frapper », « Maintenir pour lancer » ou « Maintenir pour tirer », « Changer d'arme » avec deux armes, « Dormir », « Marchand d'armes ») ; bouton « Maintenir pour rester sur place » (appui maintenu)
│   ├── ThrowGauge.ts               # jauge de force d'un lancer ou d'un tir, abonnée à "weapon:charge-changed"
│   ├── Toast.ts                    # message de retour bref (achat selon le type d'objet, pose impossible, ennemi vaincu, sort refusé, arrivée sur une planète, niveau atteint)
│   ├── dom.ts                      # helpers DOM : el, icon, keycap, shortcutKeycaps
│   ├── icons.ts                    # icônes SVG inline (objets, monnaies CURRENCY_ICONS, sorts SPELL_ICONS, magie, clic droit) + couleurs d'accent des objets et des sorts
│   └── panels/
│       ├── Panel.ts                # panneau de base : latéral, ou grande fenêtre centrée (`wide`) ; en-tête, liste, pied, ouverture ; DIGIT_KEYS (touches 1 à 9)
│       ├── ItemFilter.ts           # barre de filtres (rareté, type, élément) et tri ; Filterable, filterableItem, elementsOf
│       ├── LorePanel.ts            # ce que dit la Stèle des Anciens (grande fenêtre, touche T à son pied) : niveaux, caractéristiques, consommables, habitants, portails ; chiffres lus dans GAME_CONFIG
│       ├── AppearancePanel.ts      # potion de métamorphose (grande fenêtre) : figurine (CharacterPreview, seulement ouverte) + AppearanceForm → "appearance:change-requested"
│       ├── ShopPanel.ts            # étal d'un marchand (armes ou provisions), grande fenêtre comme l'inventaire : tuiles filtrées à gauche, fiche de l'objet choisi à droite (bonus, coût ligne par ligne) → "shop:purchase-requested" (armes et tenues possédées affichées « Possédé »)
│       ├── InventoryPanel.ts       # inventaire en grande fenêtre : à gauche la silhouette du personnage et ses emplacements (coiffe, armure, cape, armes principale et secondaire, sort ; clic → retirer / dégainer / changer de sort, glisser-déposer d'une arme ou d'une tenue) et le bonus de la tenue ; à droite des tuiles par section (armes, tenues, sorts, objets, ressources), clic → équiper
│       └── CharacterPanel.ts       # fiche du personnage (P) : niveau, expérience, vie max, les quatre caractéristiques (réparties + équipement, bonus de dégâts) ; +1 (clic ou chiffre), +5, Tout → "stats:spend-requested"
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
  participant V as Gateway
  participant O as LoreStone
  participant I as ItemPlacement
  participant Q as Gear
  participant K as SwordCombat
  participant J as SpearThrow
  participant B as BowShot
  participant H as ChakramThrow
  participant N as Spellcasting
  participant F as Fireballs
  participant W as Horde
  participant M as Merchant
  participant Z as Sleep
  participant C as FollowCamera
  participant G as GemField
  participant R as LootDrops
  participant X as CombatEffects
  participant Y as MagicEffects
  participant A as SoundDirector
  participant L as Lighting
  E->>E: timer.update(), dt clampé (config.engine.maxDelta)
  E->>S: update(frame)
  S->>T: update → raycast pointeur → player.setDestination() (aucune destination si un panneau est ouvert)
  S->>P: update → rotation + déplacement sur grand cercle, collisions, animation
  S->>V: update → entrée du joueur → emit("travel:started"), aspiration (player.placeAt / warp) → emit("travel:requested") ; sortie après une arrivée ; animation du vortex ou de la faille
  S->>O: update (planète natale) → cristal et runes animés, proximité du joueur → emit("lore:changed") si besoin
  S->>I: update → animation des objets, aperçu d'emprise devant le joueur → emit("placement:changed") si besoin
  S->>Q: update → recharge de la molette
  S->>K: update → avancée du coup en cours, impact → horde.strike() + secousse caméra
  S->>J: update → charge en cours → emit("weapon:charge-changed"), lancer en cours (lâcher à SWING_PHASES.hit), vol de la lance → horde.pierce(), atterrissage, ramassage
  S->>B: update → charge en cours (corde tendue) → emit("weapon:charge-changed"), tir en cours (flèche décochée à SWING_PHASES.hit), vol des flèches → horde.pierce(), flèches plantées → emit("arrow:landed"), effacement
  S->>H: update → lancer en cours (lâcher à SWING_PHASES.hit), vol aller puis retour du chakram → horde.pierce(), rattrapé → inventory.retrieve() + emit("chakram:caught")
  S->>N: update → recharge de la magie (MagicState.regenerate), geste en cours → sort déclenché à `release` (boule de feu lancée, ou emit("player:healed"))
  S->>F: update → vol des boules de feu, contact (horde.touches), obstacle ou portée → horde.blast() + emit("fireball:exploded")
  S->>W: update → séparation, IA de chaque ennemi, attaque → player.takeHit() + emit("player:hit"), retrait des ennemis morts → emit("enemy:killed"), réapparitions
  S->>M: update (chaque marchand de la planète) → errance ou accueil du joueur → emit("merchant:changed") si besoin
  S->>Z: update → fin du sommeil en cours, ou proximité d'une tente → emit("sleep:changed") si besoin
  S->>C: update → vue active (cadrage + brouillard amortis), suit position + lastMove du joueur
  S->>G: update → bobbing, ramassage → emit("gem:collected")
  S->>R: update → vol / aimant du butin, ramassage → emit("resource:collected" / "gem:collected" / "orb:collected")
  S->>X: update → traînées, particules, ondes de choc
  S->>Y: update → braises, fumée, étincelles du soin, anneaux
  S->>A: update → horloge des règles sonores, orientation de l'auditeur (droite de la caméra), réponse différée à un hurlement
  S->>L: update → recentre le soleil et son frustum d'ombre
  E->>E: renderer.render(scene, camera) → effets de la scène (GTAO) → tone mapping
```

L'ordre est défini en un seul endroit, le tableau `systems` de [PlanetScene.ts](src/scenes/PlanetScene.ts). Il suit toujours la séquence **input → simulation → caméra → effets**. `Gateway` vient juste après `Player` : il teste l'entrée avec la position de la frame courante et, pendant l'aspiration, a le dernier mot sur la position du joueur. `ItemPlacement` suit : l'aperçu de pose utilise la position de la frame courante. `Gear` ne fait qu'écouler la recharge de la molette : la tenue et les armes du dos suivent les événements. `SwordCombat`, `SpearThrow`, `BowShot`, `ChakramThrow`, `Spellcasting` puis `Fireballs` viennent ensuite, avant `Horde` : un coup, une lance, une flèche, le chakram ou une boule de feu touche les ennemis à leur position de la frame précédente et les ennemis réagissent (recul, mort) dans la même frame. `Spellcasting` précède `Fireballs` : une boule de feu lancée vole dès sa première frame. `Horde`, `Merchant` (s'il y en a un sur la planète) et `Sleep` suivent : les ennemis chassent la position à jour du joueur, et `Sleep` teste la proximité des tentes après tous les déplacements. `CombatEffects` et `MagicEffects` passent après la caméra et les ramassages, pour animer les effets émis pendant la frame. `SoundDirector` joue les sons au moment où les événements arrivent ; sa mise à jour, en fin de frame, n'avance que son horloge et lit l'orientation de la caméra (celle de la frame précédente, l'écart est inaudible).

Les appuis clavier ne passent pas par la boucle : `KeyboardInput` appelle directement les handlers enregistrés avec `onPress` (raccourcis UI dans `Overlay`, pose/rangement dans `ItemPlacement`, changement d'arme dans `Gear`, sommeil dans `Sleep`, attaque dans `SwordCombat`, `SpearThrow` et `BowShot`, sort et changement de sort dans `Spellcasting`, changement de vue dans `FollowCamera`). De même, `PointerInput.onPress` signale les clics gauches à `SwordCombat`, `SpearThrow`, `BowShot` et `ChakramThrow` ; chacun ignore l'appui si l'arme en main n'est pas la sienne. `PointerInput.onSecondaryPress` signale les clics droits à `Spellcasting` (y compris pendant un clic gauche maintenu). `SpearThrow` et `BowShot` écoutent aussi les relâchements (`onRelease` du clavier et du pointeur) pour lancer la lance ou décocher la flèche. `PointerInput.onWheel` signale la molette à `Gear`.

**Mesures de performance** : `Engine` chronomètre chaque frame (`scene.update` d'un côté, `renderer.render` de l'autre) et les range dans le `PerformanceMonitor`, qui garde un historique circulaire des dernières frames sans allocation. `renderer.info.autoReset` est désactivé et remis à zéro une fois par frame avant le rendu, pour que les compteurs (appels de dessin, triangles) couvrent toute la frame, passes GTAO comprises. `Engine` implémente `PerformanceSource` : `PerformancePanel` l'interroge via `readPerformance(report)`, uniquement quand il est ouvert et à intervalle régulier (`performancePanel.refreshInterval`). C'est la seule exception à la règle « l'UI lit l'état par événements » : un outil de debug n'a pas à faire passer un flux continu de mesures par le bus.

### Flux d'événements

```mermaid
graph LR
  GemField -- "gem:collected" --> WalletState
  LootDrops -- "resource:collected / gem:collected / orb:collected" --> WalletState
  LootDrops -- "resource:collected" --> LootFeed
  WalletState -- "wallet:changed" --> Hud
  WalletState -- "wallet:changed" --> ShopPanel
  InventoryState -- "inventory:changed" --> ShopPanel
  InventoryState -- "inventory:changed" --> SwordCombat
  InventoryState -- "inventory:changed" --> SpearThrow
  InventoryState -- "inventory:changed" --> BowShot
  InventoryState -- "inventory:changed / outfit:changed" --> Gear
  InventoryState -- "weapon:drawn" --> Gear
  InventoryState -- "weapon:drawn / outfit:changed" --> SoundDirector
  Gear -- "switchWeapon()" --> InventoryState
  InventoryPanel -- "loadout:assign-requested / outfit:wear-requested" --> InventoryState
  InventoryState -- "outfit:changed" --> InventoryPanel
  BowShot -- "pierce()" --> Horde
  BowShot -- "weapon:charge-changed" --> ThrowGauge
  BowShot -- "weapon:charge-changed / bow:shot / arrow:landed" --> SoundDirector
  SwordCombat -- "strike()" --> Horde
  SpearThrow -- "pierce()" --> Horde
  ChakramThrow -- "pierce()" --> Horde
  ChakramThrow -- "releaseHeld() / retrieve()" --> InventoryState
  ChakramThrow -- "chakram:thrown / chakram:caught" --> SoundDirector
  SwordCombat -- "blast() (onde runique)" --> Horde
  Spellcasting -- "spell:focus-changed" --> SpellSlot
  SpearThrow -- "releaseHeld() / retrieve()" --> InventoryState
  Merchant -- "merchant:changed" --> Shop
  Merchant -- "merchant:changed" --> Overlay
  Merchant -- "merchant:changed" --> ActionBar
  LoreStone -- "lore:changed" --> Overlay
  LoreStone -- "lore:changed" --> ActionBar
  Horde -- "enemy:hit" --> CombatEffects
  Horde -- "enemy:hit" --> Toast
  Horde -- "enemy:killed" --> LootDrops
  Horde -- "enemy:killed" --> CombatEffects
  ShopPanel -- "shop:purchase-requested" --> Shop
  InventoryPanel -- "item:use-requested" --> Consumables
  Consumables -- "consume()" --> InventoryState
  Consumables -- "player:healed" --> HealthState
  Consumables -- "gain()" --> MagicState
  Consumables -- "resetStats()" --> CharacterState
  Consumables -- "appearance:edit-started" --> Overlay
  AppearancePanel -- "appearance:change-requested" --> Consumables
  Consumables -- "Looks.reshape()" --> Game
  Game -- "appearance:changed" --> AppearancePanel
  Consumables -- "item:used / item:use-failed" --> Toast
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
  Spellcasting -- "regenerate() / trySpend() / cycle()" --> MagicState
  Spellcasting -- "launch()" --> Fireballs
  Fireballs -- "touches() / blast()" --> Horde
  Spellcasting -- "player:healed" --> HealthState
  Spellcasting -- "spell:cast" --> SpellSlot
  Spellcasting -- "spell:failed" --> Toast
  Spellcasting -- "spell:cast / spell:failed" --> SoundDirector
  Fireballs -- "fireball:exploded" --> SoundDirector
  Horde -- "enemy:hit (killed)" --> MagicState
  Horde -- "enemy:hit (killed)" --> CharacterState
  InventoryState -- "outfit:changed" --> CharacterState
  CharacterPanel -- "stats:spend-requested" --> CharacterState
  CharacterState -- "character:changed (maxHealth)" --> HealthState
  CharacterState -- "character:changed" --> LevelBar
  CharacterState -- "character:changed" --> CharacterPanel
  CharacterState -- "character:leveled-up" --> Toast
  CharacterState -- "character:leveled-up" --> SoundDirector
  SwordCombat -- "weapon() (CombatPower)" --> CharacterState
  MagicState -- "mana:changed" --> ManaBar
  MagicState -- "mana:changed / spell:changed" --> SpellSlot
  MagicState -- "spell:changed" --> SoundDirector
  SpellSlot -- "spell:equip-requested" --> MagicState
  Horde -- "player:hit" --> HealthState
  Horde -- "player:hit" --> ScreenEffects
  HealthState -- "health:changed" --> HealthBar
  HealthState -- "player:fainted" --> Sleep
  Sleep -- "sleep:changed" --> ActionBar
  Sleep -- "sleep:started" --> ScreenEffects
  Sleep -- "sleep:finished" --> HealthState
  Sleep -- "sleep:finished" --> ScreenEffects
  Sleep -- "sleep:finished" --> Toast
  Overlay -- "pause:requested" --> Game
  PauseMenu -- "pause:requested" --> Game
  Game -- "pause:changed" --> Overlay
  Game -- "pause:changed" --> PauseMenu
  Game -- "pause:changed" --> AmbientMusic
  Overlay -- "sound:toggle-requested" --> Game
  PauseMenu -- "sound:toggle-requested" --> Game
  ScreenButtons -- "sound:toggle-requested" --> Game
  Game -- "sound:changed" --> AmbientMusic
  Game -- "sound:changed" --> SoundEffects
  Game -- "sound:changed" --> PauseMenu
  Game -- "sound:changed" --> ScreenButtons
  PauseMenu -- "save:requested" --> Game
  Game -- "save:finished" --> PauseMenu
  SpearThrow -- "weapon:charge-changed" --> ThrowGauge
  SpearThrow -- "weapon:charge-changed / spear:thrown / spear:landed / spear:retrieved" --> SoundDirector
  SwordCombat -- "sword:swung / sword:slammed" --> SoundDirector
  Horde -- "enemy:acted / enemy:hit / enemy:killed / player:hit" --> SoundDirector
  Merchant -- "merchant:changed" --> SoundDirector
  Overlay -- "panel:changed" --> SoundDirector
  Shop -- "item:purchased" --> SoundDirector
  GemField -- "gem:collected" --> SoundDirector
  LootDrops -- "resource:collected / gem:collected / orb:collected" --> SoundDirector
  Gateway -- "travel:started" --> ScreenEffects
  Gateway -- "travel:started" --> SoundDirector
  Gateway -- "travel:requested" --> Game
  Game -- "world:changed" --> AmbientMusic
  Game -- "world:changed" --> ScreenEffects
  Game -- "world:changed" --> Toast
  Game -- "world:changed" --> SoundDirector
  SoundDirector -- "play()" --> SoundEffects
  Game -- "pause:changed" --> SoundEffects
  Overlay -- "anchor:requested" --> PointerTargeting
  ActionBar -- "anchor:requested" --> PointerTargeting
  PointerTargeting -- "anchor:changed" --> ActionBar
  Overlay -- "panel:changed" --> PointerTargeting
```

`item:placed` sert à `Sleep` pour connaître les tentes posées. Les flèches `trySpend()`, `add()`, `stow()`, `consumeHeld()`, `switchWeapon()`, `releaseHeld()`, `retrieve()`, `strike()`, `pierce()`, `touches()`, `blast()`, `launch()`, `regenerate()`, `trySpend()`, `cycle()` et `play()` sont des appels directs à travers de petites interfaces (`Wallet`, `ItemReceiver`, `HeldItemStore`, `GearStore`, `ThrownItemStore`, `StrikeTarget`, `PierceTarget`, `BlastTarget`, `FireballLauncher`, `SpellStore`, `SoundPlayer`), pas des événements.

Les événements sont déclarés dans [GameEvents.ts](src/game/events/GameEvents.ts). `EventBus<GameEvents>` vérifie au type-check le nom de chaque événement et le type de son payload. Les événements `*-requested` sont des intentions émises par l'UI ; les autres décrivent un état ou un fait accompli.

**Santé et sommeil** : `HealthState` (dans `Game`) est la source de vérité des PV et applique les règles de soin (tente : santé au maximum ; évanouissement : `GAME_CONFIG.health.faintRecovery`). `Sleep` décide quand le joueur dort et le signale par événements ; il endort le personnage via la petite interface `Sleeper` (`sleep(hidden)` / `wake()`). Les ennemis dépendent de l'interface `Prey` : ils ignorent une proie endormie (ou en train de traverser un passage), puis la laissent tranquille `calmDuration` secondes après son réveil ou son arrivée. Le recul au coup est un appel direct (`Prey.takeHit`), les dégâts passent par `player:hit { damage, from, by }`.

**Armes à orbes** : les armes de mêlée partagent `SwordCombat` et les coups de l'épée (`sword.moves`, poses `SWINGS`, traînées `SHAPES`) ; chacune a un profil dans `GAME_CONFIG.melee` (`MELEE` dans `combat/melee.ts`) : son combo (les coups de chaque étape, tirés au hasard quand il y en a plusieurs), un facteur de dégâts, une portée en plus, une vitesse (qui divise la durée des coups) et la couleur de sa traînée. Les atouts sont optionnels : `slam` (au coup vertical, `SwordCombat` appelle `StrikeTarget.blast` avec un `stun`, `CombatEffects.slam` dessine une onde plus large et teintée, `sword:slammed { runic }` fait résonner les runes), `chill` (chaque `Strike` porte ses `effects`), `focus` (lu par `Spellcasting` via `spellFocus(held)` à chaque `inventory:changed` : coût et puissance des sorts, publiés par `spell:focus-changed` pour `SpellSlot`) et `offhand` (le modèle expose `ItemModel.offhand`, une seconde lame enfant du modèle tant qu'il pend dans le dos, que `Swordsman.wield(object, offhand)` met dans la main gauche ; `CharacterRig.unwield` la retire avec l'arme et `SwordCombat` libère les deux). Les effets des coups (`HitEffects`) passent par `Enemy.strike(damage, from, effects)` : `stun` met l'ennemi dans l'état `hurt` pour cette durée, même une espèce imperturbable, sans qu'un coup ordinaire n'écourte l'étourdissement ; `chill` ralentit son déplacement, son animation et ses minuteries (préparation comprise). Les marqueurs (`StatusMarkers` : cristaux de glace, étoiles) sont construits par `Horde` à partir de pièces partagées (`statusMarkers.ts`), placés dans chaque ennemi (les étoiles juste au-dessus de sa boîte englobante) et affichés selon son état ; `enemy:hit` porte `status` (`chilled` ou `stunned`) pour les éclats bleutés de `CombatEffects` et le crépitement de `SoundDirector`. `BowShot` prend ses réglages dans `SHOOTERS` (`bow`, `crossbow`), avec un pool de projectiles par arme ; `pierces` dit combien d'ennemis une flèche ou un carreau traverse. `ChakramThrow` gère l'attaque `"return"` : lancer immédiat (`Thrower.aim` puis `hurl`), modèle passé au monde à `SWING_PHASES.hit` et noté « au sol » (`releaseHeld`), vol à hauteur fixe à plat (anneau dans le plan XY du modèle, centre à `CHAKRAM_CENTER` au-dessus de la poignée), aller en ligne droite puis retour en visant la position du joueur à chaque frame, ensemble `struck` vidé au demi-tour, et `retrieve` au rattrapage (ou à la libération de la scène).

**Combat à l'épée** : les objets du catalogue sont de type `placeable` (portés à deux bras puis posés, gérés par `ItemPlacement`), `weapon` (tenus dans la main droite) ou `cosmetic` (portés sur le personnage, voir « Armes et tenue ») ; armes et tenues ne s'achètent qu'une fois (`isUnique`). Chaque arme est d'un type (`type`, `WeaponType` = clés de `GAME_CONFIG.weaponTypes`) qui fixe son modèle, ses coups et son `attack` ; plusieurs armes partagent un type avec d'autres éléments (`stat`), une teinte (`tint`, appliquée au modèle du type par `createItemModel`, avec une lueur pour une arme légendaire) et un multiplicateur de dégâts (`power`). Les tables par arme (`MELEE`, `SHOOTERS`, `SLUNG`, modèles, icônes) sont indexées par type (`typeWithAttack`). L'`attack` du type choisit son système : `"swing"` → `SwordCombat`, `"throw"` → `SpearThrow`, `"shoot"` → `BowShot`. Chacun construit le modèle de son arme et le confie au joueur (`wield`), puis le retire avec `unwield(object)`, qui ne vide la main que si elle tient encore ce modèle : l'ordre dans lequel les deux systèmes reçoivent `inventory:changed` n'a donc pas d'importance. À chaque attaque, il lance le coup suivant du combo (`comboMove`) côté personnage (`Swordsman.swing`, qui anime la pose et donne un élan vers l'avant) et côté effets (`SwingFeedback.swing`, qui dessine la traînée). À l'instant d'impact (`SWING_PHASES.hit`), il appelle `StrikeTarget.strike` (`Horde`), qui applique les dégâts et émet `enemy:hit`. Pose du personnage, traînée et gameplay partagent la même chronologie `SWING_PHASES` : la tête de la traînée suit la lame. Un ennemi vaincu joue son animation de mort, puis `Horde` le retire et émet `enemy:killed { kind, position, loot }` ; `LootDrops` fait jaillir le butin (peaux pour un loup, gemmes pour un orc ou un gobelin).

**Lance** : un appui sur l'attaque arme le bras (`Thrower.aim("throw", …)` : `CharacterRig.windUp` joue la préparation de la pose `throw` puis la tient) et lance la charge ; `SpearThrow` émet `weapon:charge-changed { weapon, charge }` (0 à 1, `spear.chargeDuration`) à chaque frame où elle monte, et `ThrowGauge` l'affiche. Au relâchement, la puissance est figée et `Thrower.hurl` (`followThrough`) joue la suite du lancer depuis là où en était le bras ; `charge: null` cache la jauge. La vitesse, l'élan vertical et les dégâts de la lance sont interpolés entre les paires `[min, max]` de `GAME_CONFIG.spear`. `KeyboardInput` ne distribue un relâchement que pour un appui distribué, même pendant la pause, et relâche tout à la perte du focus ; `PointerInput` capture le pointeur à l'appui, pour recevoir le relâchement au-dessus de l'UI ou hors de la fenêtre. Endormi pendant la charge, ou arme changée, le lancer est annulé (`Thrower.lower`). `SpearThrow` lâche la lance à `SWING_PHASES.hit`. Le modèle tenu passe alors de la main au monde (pas de reconstruction) et l'inventaire le note « au sol » (`InventoryState.releaseHeld`) : la lance reste possédée, donc ni rachetable ni perdue. En vol, le point sous la pointe suit un grand cercle (`walkOnSphere`) avec une altitude balistique ; à chaque frame, `Horde.pierce` frappe les ennemis à portée qui ne sont pas encore dans l'ensemble `struck` du lancer. Un obstacle de la planète l'arrête et la fait tomber à son pied. Plantée, elle est ramassée quand le joueur marche dessus : le modèle est libéré et `InventoryState.retrieve` la remet à sa place, dans la main si c'est l'arme active et que les mains sont libres (ce qui reconstruit un modèle tenu), sinon dans le dos (`Gear`). Si la scène est libérée pendant que la lance est au sol, `SpearThrow.dispose` la rend à l'inventaire.

**Arc** : `BowShot` suit le même schéma que la lance, sans objet « au sol » : `Thrower.aim("shoot", …)` lève l'arc (pose `shoot` : bras droit tendu, arc vertical, main gauche qui tend la corde grâce au champ `pull` de la pose) et tient la préparation pendant la charge ; le modèle de l'arc expose `ItemModel.draw(pull, nocked)`, qui recule le point d'encoche, plie la corde et montre la flèche encochée. Au relâchement, la flèche part à `SWING_PHASES.hit` (`bow:shot { power }`). Les flèches sont un pool de `bow.maxArrows` modèles créés une fois (la plus ancienne est réutilisée quand toutes sont sorties). En vol, chaque flèche suit un grand cercle avec une altitude balistique, comme la lance, et appelle `Horde.pierce` avec son propre ensemble `struck` ; au premier ennemi touché, elle disparaît. Un obstacle la plante sur place, le sol aussi (`arrow:landed { blocked }`) ; elle rétrécit et disparaît après `bow.stuckDuration`. `weapon:charge-changed` porte l'arme : `SoundDirector` fait grincer la corde de l'arc ou armer le bras pour la lance.

**Armes et tenue** : `InventoryState` est la source de vérité. Les armes et les tenues possédées valent 1 dans `counts`. Le `Loadout` (`[principale, secondaire]`, type `WeaponSlot` 0 ou 1) désigne deux des armes possédées, une troisième reste au sac. `active` désigne l'arme active, `drawn` dit si elle doit être en main (faux après `R`). L'objet en main `held` est dérivé : l'objet porté s'il y en a un, sinon l'arme active si elle est dégainée et pas au sol. Les systèmes d'arme (`SwordCombat`, `SpearThrow`, `BowShot`) continuent de ne regarder que `held`. Les règles :
- `add` place une nouvelle arme dans le premier emplacement libre et enfile une tenue si son emplacement est libre.
- `take` dégaine une arme (et range l'objet porté), en la mettant dans l'emplacement actif si elle n'était pas équipée.
- `assign` (`loadout:assign-requested`) met une arme dans un emplacement et intervertit les deux armes si besoin.
- `switchWeapon` (appelé par `Gear` sur `Q` ou la molette) passe à l'autre arme ; avec un objet dans les bras, elle le range et reprend l'arme active.
- `stow` range l'objet porté, sinon remet l'arme dans le dos.
- `wear` (`outfit:wear-requested`) porte ou retire un élément de tenue.

Quand une arme arrive en main depuis le dos (changement, ou mains libérées), `InventoryState` émet `weapon:drawn` : `Gear` fait jouer au personnage le geste `draw` (la main passe par-dessus l'épaule) et `SoundDirector` le bruit de dégainage. Ce n'est pas le cas pour une lance ramassée au sol. `outfit:changed { outfit }` est émis à part. `Gear` (système de la scène) construit les modèles de la tenue (`createItemModel`, dont les constructeurs sont dans `outfitModels.ts`) et les confie au personnage (`Outfitted.dress`, emplacements tête, torse et dos de `CharacterRig`). Il pend aussi en travers du dos, croisées, les armes de l'équipement qui ne sont ni en main ni au sol (`Outfitted.sheathe`, table `SLUNG` : sens et décalage de chaque arme). Il ne reconstruit que ce qui a changé. Une cape écarte un peu les armes du dos, et `CharacterRig` la fait pivoter selon la vitesse de course. La molette passe par `PointerInput.onWheel` : `Gear` cumule le défilement jusqu'à `loadout.wheelThreshold`, puis l'ignore pendant `loadout.switchCooldown` (un pavé tactile continue de défiler après le geste). Le personnage endormi ne change pas d'arme.

**Marchands** : `vendorOf` (catalogue) range chaque objet chez un vendeur (`Vendor`, une clé de `GAME_CONFIG.merchants`) : les objets à poser et les consommables chez la marchande de provisions, les armes et les tenues chez le marchand d'armes. Chaque planète liste ses marchands (`worlds.*.merchants`) et `PlanetScene` crée un `Merchant` par vendeur. `ShopPanel` affiche les objets d'un vendeur (`VENDOR_ITEMS`) sous une barre `ItemFilter`, regroupés selon le tri (par catégorie par défaut : `categoryOf`, `CATEGORY_LABELS`), en tuiles dans une grande fenêtre (`wide`) comme l'inventaire ; un clic sélectionne un objet et affiche sa fiche à droite (élément, puissance et effet d'une arme, bonus d'une tenue, coût ligne par ligne avec ce qui est possédé et qui lâche chaque ressource, bouton Acheter / Fabriquer) ; un double-clic achète, et seules les neuf premières tuiles ont une touche (qui achète aussi). `Overlay` crée un `ShopPanel` par vendeur (`PanelId` = `Vendor` | `inventory` | `character` | `appearance` | `lore`). Tous émettent le même `shop:purchase-requested` et `Shop` reste le seul service d'achat. `Merchant` émet `merchant:changed { vendor, canTrade }` quand le joueur entre ou sort de sa portée : `Overlay` tient la liste des marchands à portée, `T` ouvre l'étal du dernier rencontré, et il se referme quand le joueur s'éloigne ; `ActionBar` affiche l'action avec le nom du marchand ; `Shop` refuse un achat hors de portée de son marchand. Chaque marchand réutilise `CharacterRig` avec sa propre palette (`CharacterPalette`) et des accessoires attachés au corps (`attach`).

**Consommables** : `kind: "consumable"` (catalogue `ConsumableItem`, `ConsumableId`, `effect`) ; ils s'empilent dans le sac (`isUnique` faux) et ne se prennent pas en main. `InventoryPanel` émet `item:use-requested` ; `Consumables` (service de `Game`, comme `Shop`) vérifie que l'effet sert à quelque chose, puis consomme (`InventoryState.consume`) et applique l'effet, ou répond `item:use-failed`. La métamorphose passe par l'UI : `appearance:edit-started` ouvre `AppearancePanel`, qui demande `appearance:change-requested` ; la potion n'est consommée qu'à ce moment, puis `Consumables` appelle `Looks.reshape` (implémenté par `Game`, propriétaire du profil). `Game` met à jour le profil, émet `appearance:changed` (aussi au démarrage, pour que l'UI connaisse l'apparence), puis, après la frame en cours, reconstruit la scène de la planète courante à partir de son `snapshot()` (comme un voyage, sans portail) et sauvegarde.

**Rester sur place et panneaux** : l'ancrage dure tant que `X` est enfoncé. `Overlay` émet `anchor:requested { anchored: true }` à l'appui (`KeyboardInput.onPress`) et `{ anchored: false }` au relâchement (`onRelease`, distribué même pendant la pause et à la perte du focus, donc l'ancre ne reste jamais bloquée). Le bouton de la barre d'actions fait de même à l'appui et au relâchement du clic (pointeur capturé). `PointerTargeting`, le contrôleur souris, applique l'ancrage, le transmet au joueur (`Steerable.setAnchored`) et répond par `anchor:changed`, qu'affiche `ActionBar`. Ancré, `Player` continue de se tourner vers le curseur (pour viser un lancer) mais n'avance plus, et l'épée ne donne plus d'élan. `Overlay` émet `panel:changed { panel }` (`PanelId` ou `null`) à chaque changement de panneau : tant qu'un panneau est ouvert, `PointerTargeting` ne donne plus de destination au joueur et l'ancre, donc le personnage ne bouge plus du tout ; `SoundDirector` fait parler le marchand quand son étal s'ouvre.

**Magie** : `MagicState` (dans `Game`, il survit aux changements de planète) est la source de vérité de la magie et de l'emplacement de sort. La magie se recharge de `mana.regen` par seconde : `Spellcasting`, système de la scène, appelle `MagicState.regenerate(dt)` à chaque frame (donc pas pendant la pause ni entre deux scènes). Chaque ennemi tué la remonte de `enemies.*.mana` : `MagicState` écoute `enemy:hit` avec `killed`, au moment du coup fatal (le butin, lui, attend la fin de l'animation de mort). Pour ne pas envoyer un événement par frame, `mana:changed` n'est émis que quand la partie entière change (et à chaque gain ou dépense), avec un payload réutilisé ; la transition CSS de `ManaBar` lisse la barre. Un appui sur `controls.cast` ou un clic droit lance le sort de l'emplacement (`SpellStore.equipped`) : `Spellcasting` refuse (`spell:failed { reason }`) un soin à santé pleine (petite interface `Vitals`, lue sur `HealthState`) ou un sort trop cher, ignore l'appui pendant la recharge (`spells.*.cooldown`) ou hors d'action, et sinon dépense la magie tout de suite et émet `spell:cast { spell, cooldown }` (son, recharge affichée par `SpellSlot`). Le personnage joue le geste du sort de sa main gauche (`Caster.cast(gesture, duration, color)` → `CharacterRig.cast` : bras tendu pour la boule de feu, levé pour le soin, main lumineuse), qui l'emporte sur tout ce que fait le bras gauche. Le sort part à `release` du geste : `Fireballs.launch` (un pool de `maxFireballs` boules créées une fois, la plus ancienne réutilisée), ou `player:healed { amount }`, traité par `HealthState`, et la lueur de `MagicEffects.heal`. Une boule de feu vole le long d'un grand cercle à hauteur fixe et explose au contact d'un ennemi (`BlastTarget.touches`), d'un obstacle ou en bout de portée : `Horde.blast` frappe tous les ennemis dans `blastRadius` (`enemy:hit` avec `cause: "blast"`), `MagicEffects.burst` dessine l'explosion et `fireball:exploded` la fait entendre. `controls.switchSpell` (`MagicState.cycle`) ou un clic sur `SpellSlot` (`spell:equip-requested`) passe au sort suivant (`spell:changed`). Les braises, les étincelles et les anneaux sont additifs et transparents : la passe GTAO les ignore.

**Ennemis** : toutes les espèces partagent l'IA d'`Enemy` ; seuls leurs réglages (`GAME_CONFIG.enemies`) et leur rig changent. Les wargs sont des `WolfRig` agrandis (`scale`) avec une crinière hérissée ; le seigneur de guerre et le troll sont deux gabarits de plus de `GreenskinRig` (proportions `BUILDS`, poses `POSES`, armes `WEAPONS`, casque à cornes du seigneur) ; le golem a son propre rig (`GolemRig`), fait de blocs bosselés (`createBoulder` : une sphère déformée par quelques ondes fixes, sommets fusionnés pour garder un ombrage lisse). Une espèce dont `hurtDuration` vaut 0 (le golem) est imperturbable : un coup ne l'interrompt pas (pas d'état `hurt`, pas d'arrêt), il la fait seulement passer en chasse si elle errait. `CombatEffects` dessine une onde de choc quand un golem frappe. Côté son, la table `VOICES` de `SoundDirector` donne à chaque espèce une hauteur de voix moyenne : les wargs reprennent les cris des loups et les seigneurs de guerre et trolls ceux des orcs, plus graves.

**Monnaies et ressources** : `WalletState` tient un solde par `WalletEntry` : chaque `Currency` (`gems`, `orbs`) et chaque `ResourceId` (`GAME_CONFIG.resources`) ; `wallet:changed` transporte tous les soldes. Chaque objet a un coût (`ITEMS[id].cost`, type `Cost`) : un prix dans une monnaie (`price`, en gemmes par défaut, `currency` sinon) ou, pour une tenue, sa recette (`recipe`). `Shop` dépense ce coût en entier ou rien (`Wallet.trySpend(cost)`) ; `ShopPanel` affiche le prix sur chaque tuile (une barre de progression pour une recette) et, dans la fiche, chaque entrée du coût avec son icône et sa couleur (`WALLET_ICONS`, `WALLET_COLORS`), les ressources en « possédées/nécessaires », et, en en-tête, le solde de chaque monnaie acceptée par le vendeur. Un ennemi tué lâche son butin sûr (`enemies.*.loot`), plus chaque ressource de `enemies.*.drops` dont le tirage réussit : `Horde` le tire avec `Fortune.dropChance` (implémenté par `CharacterState`), qui augmente la chance de `progression.dropChancePerLuck` par point de Chance. Ajouter une ressource : son entrée dans `GAME_CONFIG.resources` (rareté, forme, couleur), ses textes dans `TEXTS` de `game/items/resources.ts`, et sa chance dans les `drops` d'un ennemi ; une nouvelle forme demande son modèle dans `resourceModels.ts` et son icône dans `SHAPE_ICONS` de `ui/icons.ts`.

**Pause** : `Échap` ferme d'abord le panneau ouvert ; sans panneau, `Overlay` émet `pause:requested`. `Game` arrête alors la boucle (`Engine.stop()` : ni update ni rendu, donc ni CPU ni GPU consommés, la dernière image reste affichée) et verrouille le clavier sur les seules touches de pause et de musique (`KeyboardInput.lock`), pour qu'aucune action de jeu ne s'exécute hors de la boucle. Le fond de `PauseMenu` intercepte les clics destinés au canvas. À la reprise, `Engine.start()` réinitialise le `Timer` : le temps passé en pause n'est pas simulé. Pendant la pause, un redimensionnement redessine l'image figée, et la musique continue à volume réduit (`music.pausedVolume`).

**Musique** : `AmbientMusic` vit dans `Game` (elle survit aux changements de scène). Elle compose en continu avec la Web Audio API : un ordonnanceur sur minuterie (pas un `Updatable`, pour continuer pendant la pause) programme les notes environ 1,5 s à l'avance sur l'horloge audio. Les navigateurs exigent un geste avant de jouer du son : `Game` appelle `music.unlock()` à chaque `pointerdown` / `keydown` (sans effet une fois la musique lancée). Coupée, elle s'éteint en fondu puis suspend le contexte audio : plus aucun calcul audio.

**Bruitages** : la production et la décision sont séparées. `SoundEffects` (service de `Game`, son propre `AudioContext` ; muet, comme la musique, quand le son est coupé) synthétise un son à la demande (`SoundPlayer.play(son, volume, pan, étouffement, hauteur)`) à partir des recettes de `sounds.ts` : des couches d'oscillateurs et de bruit filtré, enveloppées, avec des tirages au hasard qui font varier chaque son. Chaque son passe par son propre passe-bas (distance), panoramique et volume, puis par un compresseur commun ; une source silencieuse calée sur l'horloge audio signale sa fin et le débranche. Le contexte est suspendu pendant la pause (les sons se figent avec le jeu) et après `sounds.idleSuspend` secondes de silence : le silence ne coûte pas de CPU. `SoundDirector` (système de la scène, `Updatable` et `Disposable`) écoute les événements du jeu et décide : chaque cue de `GAME_CONFIG.sounds.cues` a une chance d'être joué, une recharge et une lassitude (chaque lecture divise les chances suivantes ; l'effet s'estompe de moitié toutes les `fatigueHalfLife` secondes). Les ennemis exposent leurs actions audibles (`Enemy.update` renvoie un `EnemyCue`, `Horde` émet `enemy:acted { kind, id, action }`) ; les tables `CALLS`, `CRIES` et `IMPACTS` de `SoundDirector` donnent le son de chaque espèce pour chaque action, chaque cri de douleur et chaque coup reçu par le joueur. Chaque ennemi a une hauteur de voix tirée de son `id` (unique sur la planète) et se tait `voiceRest` secondes après un cri, donc un loup qui gronde en s'accroupissant ne grogne presque jamais en bondissant. Un hurlement de loup peut recevoir une réponse lointaine (étouffée, d'un côté au hasard). Les sons sont placés par rapport à l'auditeur (`Listener`, le joueur) : volume divisé par deux à `reach`, passe-bas qui se ferme jusqu'à `muffleDistance`, panoramique selon la droite de la caméra ; un son trop faible n'est pas joué et ne compte pas dans les règles. Les événements à position (`enemy:hit`, `sword:slammed`…) transportent leur position ; `sword:slammed` et `spear:landed` / `spear:retrieved` réutilisent leur payload (pas d'allocation dans `update`).

**Vues de caméra** : `FollowCamera` parcourt `GAME_CONFIG.camera.views` (`close`, `far`) avec `controls.view`. Chaque vue fixe hauteur, recul, anticipation et portée du brouillard ; ces valeurs sont amorties (`viewSmoothing`) puis appliquées à la caméra et au `THREE.Fog` de la scène (interface `ViewFog`). Les ombres restent centrées sur le joueur dans les deux vues.

**Planètes et passages** : `GAME_CONFIG.worlds` décrit chaque planète (`WorldId`) : apparence (`PlanetLook` : sol, arbres ronds ou morts, rochers, champignons luminescents), lumière (`LightingPalette`), étoiles, nombre de gemmes, effectif de chaque espèce d'ennemi (`Horde`), présence du marchand, accords de la musique, taille (`radius`, `detail` du maillage du sol), ses passages (`gateways` : `portal`, `titan` ou `rift`, angle depuis le point d'apparition, cap `heading` autour de lui, destination, niveau minimal `minLevel`) et son arène éventuelle (`arena`). `PlanetScene` construit la planète demandée. Le `Gateway` se place à l'angle voulu, face au point d'apparition, et la planète laisse une clairière autour (`gatewayClearing`, connue avant la construction de la planète) : les props tirés dans une clairière sont abandonnés sans changer la suite des tirages, donc une graine existante garde le même décor ailleurs. Les piliers du portail deviennent des obstacles (`Planet.addObstacle`). Quand le joueur entre dans le cœur du passage (et qu'il en est sorti au moins une fois : pas de renvoi immédiat à l'arrivée ni après le chargement d'une partie sauvegardée dans l'embrasure), `Gateway` émet `travel:started { destination, duration }` (voile de `ScreenEffects`, son), puis attire le joueur vers le centre et le fait rétrécir en tournoyant (`Traveler.warp`, qui le met hors d'action : `Player.asleep`). À la fin, il émet `travel:requested`. `Game` reporte le changement de scène après la frame en cours (`queueMicrotask` : on ne libère pas une scène pendant que ses systèmes tournent), garde l'état de la planète quittée (`PlanetScene.snapshot`, en mémoire dans `Game.worlds`), crée la scène de la destination avec `arrival` (la planète quittée : le `Gateway` qui y mène pose le joueur devant lui et l'en fait sortir avec `receive`), puis émet `world:changed { world, arrived }` (musique, voile levé, message d'accueil, son). `world:changed` est aussi émis au lancement (`arrived: false`). La lueur des passages (vortex, faille, particules) est faite de matériaux transparents en mélange additif : la passe GTAO ignore tous les maillages transparents.

**Objet en main** : `InventoryState.held` est la source de vérité (dérivée de l'objet porté et de l'arme dégainée, voir « Armes et tenue »). `ItemPlacement` s'y synchronise via `inventory:changed` et construit le modèle porté (`Player.carry`). À la pose, ce même modèle est transféré dans le monde (pas de reconstruction), enregistré comme obstacle (`Planet.addObstacle`), puis `consumeHeld()` est appelé.

### Cycle de vie et mémoire

- `Engine.setScene(next)` appelle `dispose()` sur la scène précédente avant d'activer la suivante.
- Une scène peut exposer des passes de post-processing dans `effects`. `Engine.setScene` les installe via `renderer.setEffects()` (le renderer les redimensionne lui-même) et les retire avant de disposer la scène ; la scène appelle `dispose()` sur ses passes.
- Une scène libère **tout son graphe** d'un coup avec `disposeObject3D(scene)`. Chaque ressource partagée n'est libérée qu'une fois. Les entités n'ont donc pas à disposer elles-mêmes leurs géométries ou matériaux.
- Les entités qui créent des ressources **hors du graphe** (listeners, abonnements, workers, audio) implémentent `Disposable`, et leur scène les libère dans son `dispose()` (tableau `disposables` de `PlanetScene`, par exemple `ItemPlacement`, `Sleep` et `FollowCamera`).
- `AmbientMusic` (dans `Game`) ferme son `AudioContext` et arrête ses minuteries dans `dispose()`. Chaque voix se déconnecte du graphe audio à la fin de sa note (`onended`).
- `SoundEffects` (dans `Game`) ferme son `AudioContext` dans `dispose()` ; chaque son se débranche à sa fin (source témoin `onended`). `SoundDirector` se désabonne avec la scène ; une réponse de hurlement en attente est abandonnée.
- Les ennemis morts et le butin ramassé sont retirés du graphe sans être libérés : leurs géométries et matériaux sont partagés. `Horde` (via `Species.dispose`) et `LootDrops` libèrent ces ressources partagées dans leur `dispose()`, car aucune instance n'est peut-être dans le graphe à ce moment-là.
- Un modèle retiré du graphe en cours de partie (objet tenu puis rangé, épée rangée, lance ramassée, élément de tenue retiré, arme qui quitte le dos) est libéré tout de suite avec `disposeObject3D` par son propriétaire. Pour cela, chaque appel à `createItemModel` crée ses propres géométries et matériaux. Les flèches de `BowShot` ne sont jamais libérées en cours de partie : elles sont réutilisées, et partent avec le graphe de la scène.
- L'inventaire, le portefeuille, la santé et la magie vivent dans `Game` et survivent donc à un changement de scène (un voyage entre planètes en est un). La nouvelle scène est construite avant que `Engine.setScene` libère l'ancienne : ses systèmes sont déjà abonnés quand l'ancienne rend la lance à l'inventaire. Une nouvelle scène relit `inventory.held` (et, pour `Gear`, l'équipement et la tenue) à sa construction. À la libération d'une scène, une lance restée au sol est rendue à l'inventaire (`SpearThrow.dispose`) et `Merchant.dispose` émet `merchant:changed { canTrade: false }` si un échange était possible.
- `Game.dispose()` détruit tout (renderer, contexte WebGL, listeners, états, Overlay). En dev, il est appelé à chaque HMR via `import.meta.hot.dispose`, ce qui évite d'empiler des canvas.

### Conventions de code

- Imports : utiliser l'alias `@/` (`@/core/...`, `@/game/...`) entre couches, et des chemins relatifs à l'intérieur d'un même module.
- Pas d'allocation dans `update()` : réutiliser des vecteurs ou quaternions stockés en champs `private readonly`.
- Animations procédurales : courbes d'easing dans `math/easing.ts` ; les effets ponctuels nombreux (étincelles, fumée) passent par un pool `Particles` (un seul `InstancedMesh`), jamais par des meshes créés à la volée.
- Déplacement sur la sphère : passer par les helpers de `math/sphere.ts` (`walkOnSphere`, `turnTowards`, `pushOutOfCircles`) plutôt que de réécrire la logique dans chaque entité.
- Entités répétées composées de plusieurs meshes (ennemis) : géométries et matériaux créés une fois par espèce et partagés entre les instances (`createWolfParts`, `createGreenskinParts`, réunis dans `species.ts`).
- three.js r186 : `THREE.Timer` (et non `Clock`), `renderer.setAnimationLoop`, `PCFShadowMap`, imports `three/addons/...`.
- Direction artistique : tout objet visible du monde utilise `createClayMaterial` (ombrage lisse, pas de `flatShading`) ; les couleurs viennent de `GAME_CONFIG`.
- `InstancedMesh` pour les objets répétés, avec `computeBoundingSphere()` après le placement des instances.
- Une classe par fichier, nommée comme le fichier (`PascalCase.ts`). Les modules de fonctions utilisent le `camelCase.ts`.
- Intentions de l'UI : événement nommé `<domaine>:<action>-requested` (ex. `shop:purchase-requested`), traité par un service ou un état de `game/`, jamais par l'UI elle-même.
- Touches : jamais codées en dur, toujours lues depuis `GAME_CONFIG.controls` (affichage compris, via `keycap`). Les touches de lettre utilisent `KeyboardEvent.key`, qui suit la disposition du clavier ; les chiffres et `Space` utilisent `KeyboardEvent.code` (`Digit1`…) pour fonctionner sans Maj en AZERTY.
- UI : icônes en SVG inline dans `ui/icons.ts` (pas d'asset à charger). Un panneau étend `Panel` et c'est `Overlay` qui gère son ouverture.

### Recettes d'extension

| Besoin | Où et comment |
|---|---|
| Nouvelle entité (ennemi, PNJ…) | `game/entities/<famille>/` : classe qui expose un `object` (Object3D) et implémente `Updatable`. L'instancier dans la scène et l'ajouter à `systems`. Pour un nouvel ennemi, voir « Nouvelle espèce d'ennemi ». Pour un PNJ humanoïde, suivre `merchant/` : `CharacterRig` avec une palette de `GAME_CONFIG` et des accessoires (`attach`), proximité signalée par un événement `<pnj>:changed`. |
| Nouvelle source de dégâts ou de soin | Émettre `player:hit { damage, from }` (dégâts) ou `player:healed { amount }` (soin), traités par `HealthState`. Ne jamais modifier les PV ailleurs. |
| Nouveau sort | Ajouter ses réglages dans `GAME_CONFIG.spells` (coût, recharge, durée du geste, `release`, et ce qui lui est propre), ses textes dans `TEXTS` de `game/magic/spells.ts`, son geste et la couleur de la main dans `GESTURES` de `game/magic/Spellcasting.ts` (nouveau geste : `CastGesture` et `CAST_ARM` de `CharacterRig`), son effet dans `Spellcasting.release` (et ses visuels dans `MagicEffects`), son icône et sa couleur dans `SPELL_ICONS` / `SPELL_ACCENTS` de `ui/icons.ts` et son son dans le handler `spell:cast` de `SoundDirector`. Le type `SpellId` impose de compléter chaque table. L'ordre des clés de `GAME_CONFIG.spells` est l'ordre du changement de sort. |
| Nouveau système (IA, physique, spawner…) | `game/systems/` : implémente `Updatable` et reçoit ses dépendances par le constructeur sous forme d'interfaces. L'insérer dans `systems` au bon endroit, et dans `disposables` s'il s'abonne à quelque chose. |
| Nouvel événement | Ajouter une entrée dans `GameEvents`, puis `events.emit(...)` côté producteur et `events.on(...)` côté consommateur (garder la fonction de désabonnement pour `dispose`). |
| Nouvel état global (vies, inventaire…) | `game/state/` : classe qui écoute ou émet des événements, créée dans `Game`. S'il doit survivre à un rechargement, voir « Nouvelle donnée sauvegardée ». |
| Nouvelle donnée sauvegardée | Ajouter le champ dans `SaveData` (ou `WorldSave` pour ce qui vit dans la scène : il y en a un par planète visitée) et sa validation dans `parseSave` (ou `parseWorld`), l'écrire dans `Game.save` (ou `PlanetScene.snapshot`) et le relire dans `Game.restore` (ou le constructeur de `PlanetScene`). Si les anciennes sauvegardes ne peuvent plus être lues, incrémenter `SAVE_VERSION` : elles seront ignorées. Tout tirage au hasard qui façonne la planète passe par le `Random` issu de la graine, sinon elle change au rechargement. |
| Nouvel objet achetable | Ajouter son entrée dans `GAME_CONFIG.items`, avec sa `rarity` (`kind: "placeable"` avec prix, emprise et échelle portée, vendu par la marchande de provisions ; `kind: "consumable"` avec son `effect`, son `amount` éventuel et la `color` de sa fiole, vendu par la marchande de provisions (un nouvel effet se traite dans `Consumables.use` et ses textes dans `USES` de `ui/Toast.ts`) ; `kind: "weapon"` avec son prix et son `attack` ; ou `kind: "cosmetic"` avec sa `rarity`, sa recette `recipe` (ressources, dont au moins une de sa rareté), son `slot`, sa vie `health` et ses points `stats` ; les deux derniers sont vendus par le marchand ; `currency: "orbs"` pour un prix en orbes), ses textes dans `TEXTS` de `game/items/catalog.ts`, son modèle dans `BUILDERS` de `game/items/models.ts` (ou `WEAPON_BUILDERS` de `weaponModels.ts`, `OUTFIT_BUILDERS` de `outfitModels.ts`), ainsi que son icône et sa couleur dans `ui/icons.ts`. Pour un nouveau type d'arme, l'ajouter à `GAME_CONFIG.weaponTypes` (avec son `attack`), son modèle dans `WEAPON_TYPE_BUILDERS` de `models.ts`, son icône et sa couleur dans `ICONS` / `ACCENTS` de `ui/icons.ts` et sa façon de pendre dans le dos dans `SLUNG` de `game/systems/Gear.ts`. Le type `ItemId` impose de compléter chaque table. |
| Nouvel élément de tenue | `kind: "cosmetic"` et `slot` (`head`, `torso`, `back`, `feet`) dans `GAME_CONFIG.items`, ses couleurs dans `GAME_CONFIG.cosmetics`, son modèle dans `OUTFIT_BUILDERS` de `game/items/outfitModels.ts`, construit dans le repère de son emplacement (voir l'en-tête du fichier : centre de la tête, repère du corps, haut des épaules). Pour un nouvel emplacement (mains…), l'ajouter à `COSMETIC_SLOTS` (catalogue), à `outfitSockets` de `CharacterRig`, à `worn` de `Gear`, à `CATEGORY_LABELS`, et à `DOLL_SLOTS` / `DOLL_LABELS` / `PLACEHOLDERS` / `FILTER_TYPES` d'`InventoryPanel` (avec sa place dans la grille `.doll` de `main.css`). |
| Nouveau coup d'épée | Ajouter ses réglages dans `GAME_CONFIG.sword.moves` (durée, dégâts, portée, arc, élan, couleur), sa pose dans `SWINGS` de `CharacterRig.ts`, sa traînée dans `SHAPES` de `combat/SwordTrail.ts`, et sa place dans les combos des armes qui l'utilisent (`GAME_CONFIG.melee`). Le type `SwingMove` impose de compléter chaque table. |
| Nouvelle monnaie | Ajouter la clé à `Currency` (`GameEvents.ts`) et au solde initial de `WalletState`, la source qui l'émet (pour un butin d'ennemi : `loot` des espèces, `rollLoot` de `Horde`, `COLLECTED`, modèle et altitude dans `LootDrops`), son compteur dans `COUNTERS` de `ui/Hud.ts`, son icône dans `CURRENCY_ICONS`, son nom dans `CURRENCY_NAMES` de `ShopPanel` et sa lecture (avec une valeur par défaut) dans `parseSave`. Un objet se paie dans cette monnaie avec `currency` dans `GAME_CONFIG.items`. |
| Nouvelle espèce d'ennemi | Ajouter ses réglages dans `GAME_CONFIG.enemies` (mêmes champs d'IA que les autres, `loot` avec ses orbes, `mana` rendue au joueur, `xp` gagnée, couleurs du rig ; `hurtDuration: 0` pour une espèce imperturbable), un rig qui implémente `EnemyRig` (dans `game/entities/enemies/`, pièces partagées par l'espèce ; une variante d'une espèce existante peut n'être qu'un gabarit de plus de `GreenskinRig` ou une échelle de `WolfRig`) et sa fabrique dans `FACTORIES` de `species.ts`, puis ses sons dans `CALLS`, `CRIES`, `IMPACTS` et `VOICES` de `SoundDirector` et son message de victoire dans `VICTORIES` de `ui/Toast.ts`. Le type `EnemyKind` impose de compléter chaque table. La placer sur une planète via `worlds.*.enemies`. |
| Nouvelle cible frappable (hors ennemis) | Exposer `strike(strike: Strike): number` et `pierce(pierce: Pierce): number` (voir `Horde`) et le passer à `SwordCombat` comme `StrikeTarget` et à `SpearThrow` comme `PierceTarget` (ou composer plusieurs cibles derrière ces interfaces). |
| Nouvelle planète | Ajouter son entrée dans `GAME_CONFIG.worlds` (apparence, lumière, ennemis, marchand, accords, passage et destination), puis ses textes dans `ARRIVALS` de `ui/Toast.ts` et `JOURNEYS` de `ui/ScreenEffects.ts`. Le type `WorldId` impose de compléter ces tables. Chaque planète a un seul passage ; pour en relier plusieurs, faire de `gateway` une liste et créer un `Gateway` par entrée dans `PlanetScene`. |
| Nouvelle arme d'un type existant | Une entrée `kind: "weapon"` dans `GAME_CONFIG.items` avec son `type`, son élément `stat`, sa `rarity` (qui fixe sa puissance et la force de l'effet de son élément), son prix, sa teinte `tint` (et, pour une légendaire, son effet propre : `melee`, `volley`, `recall` ou `bounces`), et ses textes dans `TEXTS` de `game/items/catalog.ts` : modèle, coups, icône et façon de pendre dans le dos viennent du type. |
| Nouvelle paire de bottes (ou perk) | `kind: "cosmetic"`, `slot: "feet"` et ses `perks` (`moveSpeed`, `attackSpeed`, `manaRegen`, `pickup`) dans `GAME_CONFIG.items`, ses couleurs dans `GAME_CONFIG.cosmetics`, son modèle (une botte droite, que `CharacterRig` reflète sur le pied gauche) dans `OUTFIT_BUILDERS` et son icône dans `ui/icons.ts`. Un nouveau perk : l'ajouter à `PERK_IDS` / `zeroPerks` (`stats.ts`), à `perks.max`, à `PERK_LABELS` / `PERK_ICONS` / `PERK_ACCENTS`, et le lire par `Perks.perk(id)` dans le système concerné. |
| Nouvelle arme de jet | `attack: "throw"` dans `GAME_CONFIG.items` : `SpearThrow` la prend en charge (réglages de vol dans `GAME_CONFIG.spear`, à scinder par arme le jour où il y en a plusieurs). Son modèle doit avoir sa pointe sur +Y, à `SPEAR_TIP` de l'origine. |
| Nouvelle arme de mêlée | `attack: "swing"` dans `GAME_CONFIG.items` et son profil dans `GAME_CONFIG.melee` (combo, dégâts, portée, vitesse, traînée, atouts `slam` / `chill` / `focus` / `offhand`), ses couleurs dans `GAME_CONFIG.weaponLooks` et son modèle dans `WEAPON_BUILDERS` de `game/items/weaponModels.ts` (lame dans le plan XY, le long de +Y). Le type `MeleeWeaponId` impose de compléter `GAME_CONFIG.melee`. |
| Nouvelle arme à distance | `attack: "shoot"` dans `GAME_CONFIG.items` : `BowShot` la prend en charge avec ses propres réglages (une section comme `GAME_CONFIG.crossbow`, ajoutée à `SHOOTERS` et aux pools de `BowShot`) ; son modèle peut exposer `draw(pull, nocked)`. Pour un tout autre mode d'attaque, ajouter une valeur d'`attack`, un système dans `game/combat/` qui s'équipe sur `held` (voir `BowShot`), sa pose dans `SWINGS` de `CharacterRig` (type `AimMove` ou `ArmMove`) et son libellé dans `ATTACK_LABELS` d'`ActionBar`. |
| Nouveau marchand | Ajouter son entrée dans `GAME_CONFIG.merchants` (nom, position de départ, palette, sac, objet en main, voix) et l'ajouter aux `merchants` des planètes où il se promène ; sa règle dans `vendorOf` (catalogue) et un `ShopPanel` avec ce `vendor` dans `Overlay` (le type `PanelId` l'impose). |
| Nouvel écran ou niveau (menu, game over…) | `scenes/` : implémenter `GameScene`, puis `engine.setScene(new MaScene(deps))` depuis `Game`. |
| Nouveau widget UI | `ui/` : classe `Disposable` montée dans `#ui`, pilotée par les événements et instanciée par `Overlay`. Ajouter `pointer-events: auto` si elle est cliquable. Pour un nouveau panneau, étendre `Panel` et le brancher dans `Overlay`. |
| Nouveau réglage | Ajouter la valeur dans `GAME_CONFIG`, à injecter en paramètre de constructeur avec cette valeur par défaut (`config = GAME_CONFIG.x`). |
| Nouvelle vue de caméra | Ajouter une entrée dans `GAME_CONFIG.camera.views` (hauteur, recul, anticipation, brouillard) : `V` la parcourt dans l'ordre des clés. |
| Nouveau bruitage | Ajouter son cue (volume et règles) dans `GAME_CONFIG.sounds.cues` et sa recette dans `SOUNDS` de `game/audio/sounds.ts` (le type `SoundId` impose de compléter la table), puis le déclencher dans `SoundDirector` depuis un événement (`this.cue(id, position)`). Pour une créature, passer par une voix qui se repose comme `wolfCall`. |
| Nouveau morceau d'ambiance | Changer `GAME_CONFIG.music.chords` (accords en notes MIDI), le tempo (`step`) ou la densité (`noteChance`, `restChance`). Pour jouer un fichier audio à la place, le lire en streaming avec un `<audio loop>` plutôt que de le décoder en entier dans un `AudioBuffer`. |
| Nouvelle source d'input (clavier, manette) | `core/input/` : classe `Disposable` qui expose un état (`PointerInput`) ou des callbacks (`KeyboardInput.onPress`), créée dans `Game` et passée aux scènes ainsi qu'à `Overlay`. |
| Nouvelle touche | Ajouter l'entrée dans `GAME_CONFIG.controls`, puis `keyboard.onPress(controls.x, …)` dans le système ou l'UI concernés (conserver le désabonnement) et l'afficher dans `ActionBar`, ainsi que dans le récapitulatif de `ui/controlsHelp.ts` (`CONTROL_LABELS` et `GROUPS`, le type l'impose). Pour un raccourci Cmd/Ctrl+touche (outils, debug), utiliser `keyboard.onShortcut` : il bloque l'action du navigateur uniquement pour les raccourcis liés. |
| Nouvelle mesure de performance | Ajouter le champ dans `PerformanceReport` (et `createPerformanceReport`), le remplir dans `Engine.readPerformance` ou `PerformanceMonitor`, puis ajouter sa ligne dans une section de `PerformancePanel`. |
| Nouvel effet de post-processing | `game/rendering/` : fonction qui crée la passe à partir de la config. L'ajouter aux tableaux `effects` et `disposables` de la scène. Pas d'`OutputPass` : le renderer applique le tone mapping après les effets. |
| Nouveau matériau ou objet du monde | Utiliser `createClayMaterial({ color, ... })` pour rester cohérent avec la direction artistique. |

### Skills three.js

Les guides de référence se trouvent dans [.claude/skills/](.claude/skills/) : fundamentals, geometry, materials, lighting, textures, loaders, animation, interaction, shaders, postprocessing, performance, asset-pipeline, react-three-fiber. Les consulter avant de toucher au domaine concerné.

---

## Journal des changements d'architecture

> Chaque modification de l'architecture (nouvelle couche, dossier, service global, convention, changement de flux ou de cycle de vie) est consignée ici, de la plus récente à la plus ancienne.

### 2026-12-18 — Écran titre et Stèle des Anciens

- `ui/start/StartScreen` devient un écran titre de jeu vidéo en quatre étapes (`title` → `menu` → `roster` / `create`, posées sur `data-view` de la racine pour le CSS) : décor animé purement CSS (étoiles, nébuleuse, planète natale, anneau et lune), logo, invite « appuie sur une touche », menu principal navigable au clavier (↑ ↓, Entrée, Échap) avec « Continuer » (dernier personnage joué), plaque de nom sous la figurine.
- Nouveau dossier `game/world/lore/` : `LoreStone` (système `Updatable`, `Disposable`, inséré après les passages et l'arène), placé par la nouvelle clé `GAME_CONFIG.worlds.*.loreStone` (`{ angle, heading }` ou `null`) et réglé par la nouvelle section `GAME_CONFIG.loreStone`. Sa roche est un obstacle (`Planet.addObstacle`) et la planète laisse une clairière autour (`loreStoneClearing`).
- Nouvel événement `lore:changed { canRead }` (émis par `LoreStone`, écouté par `Overlay` et `ActionBar`) ; nouveau `PanelId` `"lore"` et nouveau panneau `ui/panels/LorePanel`. La touche `controls.trade` ouvre l'étal du marchand à portée, sinon la stèle.

### 2026-12-14 — Rareté des armes, effets d'élément et effets légendaires

- `GAME_CONFIG.rarities` gagne `weaponPower` (multiplicateur de dégâts, devenu `ITEMS[id].power`) et `effect` (force de l'effet d'élément, 0 pour une arme commune). Nouvelle section `GAME_CONFIG.elements` : Terre étourdit (`daze`), Agilité fait saigner (`bleed`), Chance porte des coups critiques (`crit`), Intelligence rend de la magie (`mana`). Rééquilibrage : arc `[1.2, 4]`, hache 1.25, marteau 1.3, dagues 0.7.
- Nouveau module `game/combat/elements.ts` (`weaponEffects(id)`). `HitEffects` gagne `daze`, `bleed`, `crit`, `mana` ; `Pierce` gagne `effects` (flèches, lances, chakrams). `Horde` tire ces effets dans un seul point d'entrée (`hit`) pour `strike`, `pierce` et `blast`. `Enemy` gagne `bleed(amount, duration)` et `bleedOut(dt)`, appelé par `Horde.update` (qui émet `enemy:hit` de cause `"bleed"` quand la plaie tue).
- `enemy:hit` gagne `critical` et `mana` ; `EnemyHitCause` gagne `"bleed"`, `EnemyStatus` gagne `"bleeding"`. `MagicState` rend `mana` à chaque coup ; `CombatEffects` (étincelles dorées ou rouges) et `SoundDirector` (impact lourd) marquent les coups critiques.
- Effets légendaires portés par l'arme : `melee` surcharge le profil du type (`meleeProfile`, onde de choc de l'Épée du Titan, focus `echo` du Bâton de l'Archimage lu par `Spellcasting`), `volley` (`BowShot` tire en éventail), `recall` (`SpearThrow` ramène la lance posée), `bounces` / `bounceRange` (`ChakramThrow` rebondit vers l'ennemi le plus proche grâce à `Horde.nearest`, nouvelle interface `BounceTarget`).
- `statTexts.weaponEffect(id)` affiche l'effet d'une arme dans la boutique et l'infobulle de l'inventaire.

### 2026-12-13 — Armes légendaires, types d'arme et bottes

- Nouvelle rareté `legendary` (orange) dans `GAME_CONFIG.rarities` / `RARITY_LABELS`.
- Nouvelle section `GAME_CONFIG.weaponTypes` (type → `attack`) : chaque arme de `items` a un `type` (`WeaponType`) et son élément `stat`, et peut avoir `tint` et `power`. `progression.weaponStats` et `WEAPON_STATS` disparaissent (l'élément est lu dans `ITEMS[id].stat`). `WeaponOfAttack` devient `TypeOfAttack` (sur les types) ; `hasAttack` ne fait plus que tester, `typeWithAttack` rend le type. `MELEE`, `SHOOTERS`, `SLUNG`, les modèles et les icônes sont indexés par type ; `createItemModel` teinte le modèle du type (et fait luire une arme légendaire). Douze nouvelles armes (variantes d'élément et cinq légendaires).
- Nouvel emplacement de tenue `feet` (bottes) : socle `feet` sur le pied droit de `CharacterRig`, la botte reflétée sur le pied gauche et les chaussures de base masquées ; place « Bottes » dans le paper doll.
- Nouvelle notion de perk (`PerkId` : `moveSpeed`, `attackSpeed`, `manaRegen`, `pickup`), portée par `items.*.perks` des tenues et plafonnée par `GAME_CONFIG.perks.max`. `CharacterState` les additionne, les publie dans `character:changed { perks }` et implémente la nouvelle interface `Perks`, passée par `PlanetSceneDeps.perks` à `Player` (vitesse de course), `Spellcasting` (régénération de magie) et `LootDrops` (rayon de l'aimant). `CombatPower` gagne `attackSpeed()` : `SwordCombat` divise la durée des coups, `BowShot`, `SpearThrow` et `ChakramThrow` accélèrent leurs charges et tirs.

### 2026-12-13 — Marchande de provisions, consommables et filtres

- La boutique (`S`, `controls.shop`, `PanelId` `"shop"`) disparaît : ses objets sont vendus par un nouveau PNJ, la marchande de provisions. `Vendor` devient `"weapons" | "provisions"`, les clés de la nouvelle section `GAME_CONFIG.merchants` (apparence de chaque marchand) ; `GAME_CONFIG.merchant` ne garde que les réglages de déplacement communs. `worlds.*.merchant` (booléen) devient `worlds.*.merchants` (liste de vendeurs) ; `PlanetScene` crée un `Merchant(…, vendor)` par vendeur.
- `merchant:changed` porte le `vendor` ; `Shop`, `Overlay` et `ActionBar` tiennent la liste des marchands à portée.
- Nouveau type d'objet `consumable` (potions de soin, de magie, de métamorphose et d'oubli) et nouveau service `game/consumables/Consumables.ts`, créé par `Game`. Nouveaux événements `item:use-requested`, `item:used`, `item:use-failed`, `appearance:edit-started`, `appearance:change-requested`, `appearance:changed`. `InventoryState.consume`, `CharacterState.spent` / `resetStats`.
- `Game` possède désormais le profil (mutable) : une métamorphose reconstruit la scène de la planète courante depuis son snapshot, puis sauvegarde.
- Tous les objets ont une `rarity`. UI : `ItemFilter` (filtres rareté / type / élément + tri) dans `ShopPanel` et `InventoryPanel` ; formulaire d'apparence extrait dans `ui/start/AppearanceForm.ts`, partagé par `StartScreen` et le nouveau `AppearancePanel` ; `PanelOptions.shortcut` devient facultatif.
- Nouveau bruitage `potion` ; chaque marchand a sa voix (`merchants.*.voice`).

### 2026-12-13 — Écran de démarrage, personnages et création

- Plusieurs personnages par navigateur : `app/SaveRoster.ts` remplace `SaveSlot` (liste d'ids sous `GAME_CONFIG.save.rosterKey`, une sauvegarde par personnage sous `slotPrefix` + id ; l'ancienne clé `storageKey` est importée une fois). `SAVE_VERSION` passe à 4 : `SaveData` gagne `profile` (nom et apparence) et `savedAt` ; les versions 1 à 3 sont relues avec le profil par défaut.
- `main.ts` n'instancie plus `Game` directement : il affiche `ui/start/StartScreen` (avec `CharacterPreview`, un petit renderer three.js à lui, libéré en quittant l'écran), puis crée `Game(mounts, { id, profile }, roster, onQuit)`. Nouvel événement `quit:requested` (menu pause) : `Game` sauvegarde, puis `onQuit` libère le jeu entier (`Game.dispose`, déjà utilisé par le HMR) et réaffiche l'écran. Une nouvelle partie est sauvegardée dès son lancement. Dans `Game`, l'état de progression s'appelle désormais `progression` (`character` désigne le personnage joué).
- Nouveau module `game/character/appearance.ts` et réglages `GAME_CONFIG.appearance` (palettes, longueur du nom). `CharacterRig` accepte un `CharacterLook` complet (le joueur), modelé par `characterFeatures.ts` ; le marchand garde sa `CharacterPalette`. `Player` et `PlanetSceneDeps` reçoivent le `look`.
- UI : `markElement` (`ui/elementBadge.ts`) pose l'élément d'une arme sur ses icônes (étal, tuiles et emplacements d'arme de l'inventaire) ; `weaponElement` / `elementHint` dans `statTexts.ts`.

### 2026-12-13 — Planète-titan, arène et boss final

- `GAME_CONFIG.worlds.*` : `radius` et `detail` par planète (`PlanetLook`) ; `gateway` devient `gateways` (liste, avec `heading` et `minLevel`) ; nouvelle clé `arena`. `GAME_CONFIG.planet` ne garde que les réglages communs ; les clairières en radians (point d'apparition, passages) sont réduites sur une planète plus grande pour garder la même largeur au sol. Nouvelle planète `giant` (Valdrak, rayon 60) ; la planète natale n'a plus d'ennemis.
- `Gateway` : direction depuis `angle` et `heading`, nouvelle dépendance `Progress` (niveau du personnage, implémenté par `CharacterState.level`) : sous `minLevel`, le passage est éteint (`GatewayModel.setOpen`) et émet `gateway:locked`. Nouveau type de passage `titan` (le portail aux couleurs dorées). `gatewayClearing(settings, radius)`.
- `PlanetSceneDeps.arrival` devient la planète d'où vient le joueur (`WorldId | null`) : il ressort du passage qui y mène. Nouvelle dépendance `progress`.
- Nouveau module `game/world/arena/Arena.ts` (système `Updatable`, `Disposable`) : décor de l'arène, obstacles (`Planet.addObstacle`), clairière (`arenaClearing`), dessin des frappes au sol du boss.
- Boss : nouvelle espèce `warchief` (gabarit de plus de `GreenskinRig`), réglages `GAME_CONFIG.boss`. `Enemy` accepte des `BossTraits` (laisse autour du centre de l'arène, régénération hors combat, résistance aux étourdissements, frappe au sol tous les `slam.every` coups : cue `slam`, rage sous un seuil) et expose `healthRatio`, `engaged`, `enraged`, `isSlamming`. `Horde` reçoit l'arène (`BossArena`), fait apparaître le boss en son centre, applique la frappe au sol, appelle les renforts (non remplacés une fois tués) et émet `boss:changed`, `boss:telegraphed`, `boss:slammed`, `boss:summoned`.
- UI : nouvelle `BossBar` ; messages du passage scellé, des renforts, de l'arrivée sur Valdrak et de la victoire sur le boss ; sons de la frappe au sol et des renforts.

### 2026-12-13 — Inventaire en silhouette
- `Panel` gagne l'option `wide` (classe `panel--wide`) : grande fenêtre centrée au lieu du panneau latéral.
- `InventoryPanel` réécrit en deux colonnes : silhouette et emplacements d'équipement (tenue, armes, sort) à gauche, tuiles par section à droite. Il écoute en plus `spell:changed` (sort équipé), `character:changed` (bonus de la tenue) et émet `spell:equip-requested`. Glisser-déposer HTML5 des armes et des tenues vers leurs emplacements (`loadout:assign-requested`, `outfit:wear-requested`). Tirer une arme d'une tuile ne ferme plus le panneau ; prendre un objet à poser le ferme toujours.

### 2026-12-13 — Ressources, rareté et tenues fabriquées
- Nouveau module `game/items/resources.ts` : `Rarity` (`GAME_CONFIG.rarities` : couleur et hauteur de la colonne de lumière), `ResourceId` / `RESOURCES` (`GAME_CONFIG.resources` : rareté, forme, couleur), `WalletEntry` (monnaie ou ressource) et `Cost`. `Currency` perd `pelts` : la peau de loup devient la ressource `wolfPelt`.
- `Balances` couvre toutes les `WalletEntry` ; `WalletState.trySpend(cost)` dépense un coût entier ou rien. Les objets ont un `cost` (prix ou recette) à la place de `price` / `currency` ; les tenues gagnent `rarity` et `recipe`, et ne se paient plus qu'en ressources.
- Ennemis : `enemies.*.loot` accepte les ressources, nouveaux `enemies.*.drops` (chance par ressource). Nouvelle interface `Fortune` (`CharacterState`), passée à `Horde` par `PlanetSceneDeps.fortune` ; réglage `progression.dropChancePerLuck`. `enemy:killed { loot }` porte un `Cost`.
- Événement `pelt:collected` remplacé par `resource:collected { resource, position }` (`WalletState`, `SoundDirector`, `LootFeed`).
- `LootDrops` : un modèle par ressource (nouveau `resourceModels.ts`) et colonnes de lumière par rareté. Nouveau `rendering/shapes.ts` (`curvedHorn`). Douze nouvelles tenues dans `outfitModels.ts`.
- UI : `Hud` ne compte plus que gemmes et orbes ; nouveau widget `LootFeed` ; `ShopPanel` affiche rareté et recettes ; `InventoryPanel` gagne la section « Ressources » ; les tuiles de tenue prennent la couleur de leur rareté (`ITEM_ACCENTS`).
- Sauvegarde : le portefeuille enregistre chaque ressource ; `parseSave` convertit l'ancien solde `pelts` en `wolfPelt` (format inchangé, `SAVE_VERSION` reste à 3).

### 2026-12-13 — Son coupé partout, plein écran, récapitulatif des commandes
- `music:toggle-requested` / `music:changed` deviennent `sound:toggle-requested` / `sound:changed` : `Game` garde l'état « son coupé » (comme la pause) et le publie ; `AmbientMusic` et `SoundEffects` s'y abonnent (les bruitages en cours sont coupés aussitôt, contexte suspendu). `controls.music` devient `controls.sound` (toujours `M`, laissé passer pendant la pause).
- Nouveau widget `ui/ScreenButtons.ts` (créé par `Overlay`, en haut à droite) : son et plein écran. Nouveau module `ui/fullscreen.ts` (API plein écran, la page entière : canvas et UI).
- `PauseMenu` gagne « Plein écran » et « Commandes du jeu » : seconde vue de la carte, construite par le nouveau `ui/controlsHelp.ts` (`CONTROL_LABELS` typé sur `GAME_CONFIG.controls` : toute nouvelle touche doit y recevoir son libellé et sa place dans `GROUPS`).

### 2026-12-13 — Niveaux et caractéristiques
- Nouveau dossier `game/character/` (`stats.ts` : `StatId`, `WEAPON_STATS`, `SPELL_STAT`, interface `CombatPower`, courbe d'expérience) et nouvel état global `game/state/CharacterState.ts` (créé dans `Game`, sauvegardé : `CharacterSave` dans `SaveData`, lu avec niveau 1 par défaut, sans changer `SAVE_VERSION`). `Game.start()` publie l'état du personnage d'une nouvelle partie ; à la reprise, le personnage est restauré avant l'inventaire, lui-même avant la santé (la tenue fixe la vie max).
- `PlanetSceneDeps` gagne `power` (`CombatPower`), transmis à `SwordCombat`, `SpearThrow`, `BowShot`, `ChakramThrow` et `Spellcasting` : les dégâts (et le soin) sont multipliés par `1 + points × progression.damagePerPoint` de la caractéristique de l'arme (ou de l'intelligence pour les sorts) au moment du coup ou du lancer.
- Nouveaux événements `character:changed`, `character:leveled-up`, `stats:spend-requested` ; `PanelId` gagne `"character"`. `HealthState` suit le maximum publié par `character:changed` (`max` n'est plus constant).
- Les tenues (`CosmeticItem`) portent `health` et `stats` dans `GAME_CONFIG.items` ; affichés par `ShopPanel` et `InventoryPanel` (`ui/statTexts.ts`).
- Nouveaux widgets `ui/LevelBar.ts` et `ui/panels/CharacterPanel.ts` (créés par `Overlay`, touche `controls.character`), icônes `STAT_ICONS` / `STAT_ACCENTS`. Le HUD des monnaies descend sous la barre d'expérience.
- Nouveaux réglages : section `progression`, `enemies.*.xp`, `controls.character`.

### 2026-12-10 — Armes à orbes
- Sept nouvelles armes vendues en orbes par le marchand : `battleAxe`, `runeHammer`, `frostBlade`, `twinDaggers`, `mageStaff` (`attack: "swing"`), `crossbow` (`"shoot"`) et `chakram` (nouvelle attaque `"return"`).
- Nouveau module `game/combat/melee.ts` (`MELEE`, `MeleeProfile`, `spellFocus`) et nouvelle section `GAME_CONFIG.melee` : `SwordCombat` joue le combo, la vitesse, les dégâts et la portée de chaque arme ; `comboMove(combo, step)` remplace l'ancien combo codé en dur. `StrikeTarget` gagne `blast` (onde du marteau runique).
- Nouveaux types `HitEffects` (`stun`, `chill`) dans `moves.ts` : `Strike.effects`, `Blast.effects` ; `Enemy.strike(damage, from, effects)`. Nouveau `game/entities/enemies/statusMarkers.ts` (`StatusMarkers` créés par `Horde`, nouveau paramètre du constructeur d'`Enemy`). `enemy:hit` gagne `status` (`EnemyStatus`) ; `sword:slammed` gagne `runic`.
- `BowShot` : réglages par arme (`SHOOTERS` : `bow`, nouvelle section `GAME_CONFIG.crossbow`), un pool par arme, `pierces` (aussi ajouté à `bow`). Modèle de l'arbalète dans `models.ts` (`BOLT_SCALE`) ; `createArrow` reçoit des couleurs (`ArrowLook`).
- Nouveau système `game/combat/ChakramThrow.ts`, inséré dans `systems` après `BowShot` et dans les `disposables` ; nouvelle section `GAME_CONFIG.chakram`. Nouveaux événements `chakram:thrown`, `chakram:caught`.
- Nouveau module `game/items/weaponModels.ts` (`WEAPON_BUILDERS`, `CHAKRAM_CENTER`), couleurs dans `GAME_CONFIG.weaponLooks`. `ItemModel.offhand` (seconde lame) ; `Swordsman.wield(object, offhand)`, `Player.wield` et `CharacterRig.wield` gagnent la main gauche (`offhandSocket`).
- `Spellcasting` reçoit l'objet en main (`HeldItemSource`) pour le focus magique du bâton ; nouvel événement `spell:focus-changed` (affiché par `SpellSlot`) ; `FireballLauncher.launch` reçoit une puissance.
- `hasAttack` devient générique (`WeaponOfAttack<A>`). `Gear.SLUNG` gagne `tilt`. `CombatEffects.slam(position, radius, color)`.
- Nouveaux réglages : `items.*` des armes à orbes, `melee`, `crossbow`, `chakram`, `weaponLooks`, `status`, `bow.pierces`, cues `chakramThrow`, `chakramCatch`, `runeBurst`, `frost`.

### 2026-12-10 — Nouveaux ennemis, orbes de monstre et magie
- Nouvelles espèces sur Morgrath : `warg`, `warlord`, `troll`, `golem` (`GAME_CONFIG.enemies`). `WolfRig` gagne une échelle et la crinière du warg (`WolfKind`, `createWolfParts(kind)`) ; `GreenskinRig` passe à quatre gabarits (`warlord`, `troll` ; table `WEAPONS`, casque et cornes) ; nouveau `GolemRig`. `Enemy.strike` : une espèce à `hurtDuration` 0 n'est pas interrompue. `species.ts` : fabriques par famille, `disposeParts`.
- Nouvelle monnaie `orbs` (orbes de monstre), lâchée par chaque espèce (`loot.orbs`) ; `LootDrops` gagne son modèle, nouvel événement `orb:collected`. `ShopPanel` déduit ses monnaies de `CURRENCY_NAMES`.
- Nouveau dossier `game/magic/` (`spells.ts`, `Spellcasting`, `Fireballs`, `MagicEffects`) et nouvel état global `game/state/MagicState.ts` (créé dans `Game`). `Spellcasting` et `Fireballs` sont insérés dans `systems` après `BowShot` et avant `Horde`, `MagicEffects` après `CombatEffects` ; `Spellcasting` rejoint les `disposables`. `PlanetSceneDeps` gagne `health` (`Vitals`) et `magic` (`SpellStore`). Nouvelles interfaces `Caster` (implémentée par `Player.cast`), `SpellStore`, `Vitals`, `FireballLauncher`, `HealFeedback`, `BlastTarget` (implémentée par `Horde` : `touches`, `blast`), `FireballFeedback` ; type `Blast` dans `combat/moves.ts`. `CharacterRig.cast` (geste de la main gauche, `CastGesture`).
- `core/input/PointerInput.onSecondaryPress` : clic droit (y compris pendant un clic gauche maintenu) ; le menu contextuel du canvas est désactivé.
- Nouveaux événements : `orb:collected`, `player:healed`, `mana:changed`, `spell:changed`, `spell:equip-requested` (émis par `SpellSlot`), `spell:cast`, `spell:failed`, `fireball:exploded`. `EnemyHitCause` gagne `blast` ; `Currency` gagne `orbs`.
- UI : `ManaBar`, `SpellSlot` (montés par `Overlay`), compteur d'orbes dans `Hud`, messages de `Toast` (sorts refusés, nouvelles victoires). L'UI peut lire `game/magic/spells` (données statiques).
- `SoundDirector` : table `VOICES` (hauteur de voix par espèce), sons du golem, de la magie et des orbes. `CombatEffects` : onde de choc du coup de golem.
- Sauvegarde : `SaveData.magic` (`MagicSave` : magie restante, sort de l'emplacement) et `wallet.orbs` ; une sauvegarde qui ne les a pas reprend sans orbe, magie pleine et premier sort (`SAVE_VERSION` inchangée).
- Nouveaux réglages : `mana`, `spells`, `enemies.*.mana`, `enemies.*.loot.orbs`, `loot.altitude.orbs` et couleurs des orbes, `controls.cast` (`C`), `controls.switchSpell` (`G`), cues `rumble`, `grind`, `quake`, `crack`, `crumble`, `fireballCast`, `fireballBlast`, `healCast`, `fizzle`, `spellSwitch`, `orb`.

### 2026-12-10 — Tenues, arc, armes principale et secondaire
- Catalogue : nouveau type d'objet `cosmetic` (`CosmeticId`, `slot` : `CosmeticSlot` = `head` | `torso` | `back`) et nouvelle attaque `"shoot"` (arc). Chaque objet a une monnaie (`currency`, en gemmes par défaut). Nouveaux : `isCosmetic`, `isUnique`, `categoryOf` / `CATEGORY_LABELS`, `WeaponSlot` / `WEAPON_SLOTS` / `Loadout`, `COSMETIC_SLOTS` / `Outfit`. Le marchand vend tout ce qui n'est pas un objet à poser.
- `InventoryState` gère l'objet porté, l'équipement (arme principale, arme secondaire, arme active, dégainée ou non) et la tenue. `held` devient dérivé. Nouvelles méthodes `assign`, `switchWeapon`, `wear`, `isAway` ; `stow` remet l'arme dans le dos ; `retrieve` remet une arme à sa place dans l'équipement.
- Nouveaux événements : `loadout:assign-requested`, `outfit:wear-requested` (émis par `InventoryPanel`), `outfit:changed`, `weapon:drawn`, `bow:shot`, `arrow:landed`. `inventory:changed` gagne `weapons` et `active`. `spear:charge-changed` devient `weapon:charge-changed { weapon, charge }` (lance et arc).
- Nouveau système `game/systems/Gear.ts` (tenue et armes du dos sur le personnage, dégainage, changement d'arme au clavier et à la molette), inséré dans `systems` après `ItemPlacement` et dans les `disposables`. Nouvelles interfaces `Outfitted` (implémentée par `Player` : `dress`, `sheathe`, `drawWeapon`) et `GearStore` ; `PlanetSceneDeps.inventory` devient `HeldItemStore & ThrownItemStore & GearStore`.
- Nouveau système `game/combat/BowShot.ts` (arc, pool de flèches), inséré après `SpearThrow` et dans les `disposables`. `Thrower.aim(move, duration)` reçoit le mouvement (`AimMove` : `throw` | `shoot`) ; `ArmMove` gagne `shoot` et `draw`. `ItemModel.draw(pull, nocked)` (corde de l'arc), `createArrow` / `ARROW_LENGTH`.
- Nouveau module `game/items/outfitModels.ts` (modèles des tenues, `OUTFIT_BUILDERS`, intégrés à `BUILDERS`). `CharacterRig` : emplacements de tenue (`dress`), armes en travers du dos (`sheathe`), poses `shoot` (champ `pull` : main gauche qui tend la corde) et `draw`, cape qui flotte.
- `core/input/PointerInput.onWheel` : défilement de la molette sur le canvas, en pixels, sans le pincement (Ctrl).
- UI : `ShopPanel` regroupe par catégorie, affiche les prix et soldes de chaque monnaie (`CURRENCY_ICONS`) ; `InventoryPanel` en sections (armes avec boutons Principale / Secondaire, tenue, sac) ; liste des panneaux qui défile ; touches numériques limitées à 1–9 (`DIGIT_KEYS`) ; `ActionBar` affiche « Changer d'arme » et « Maintenir pour tirer » ; `Toast` adapte le message d'achat au type d'objet.
- Sauvegarde : `SAVE_VERSION` passe à 3. `InventorySave` devient `{ counts, carried, weapons, active, drawn, outfit }` ; `parseSave` reprend les versions 1 et 2 (armes possédées réparties dans l'équipement).
- Nouveaux réglages : `bow`, `loadout`, `cosmetics`, `controls.switchWeapon`, `items.bow` et les tenues, cues `chargeReady` (ex-`spearReady`), `bowDraw`, `bowShot`, `arrowLand`, `weaponDraw`, `dress`.

### 2026-12-10 — Portail interplanétaire, Morgrath, orcs et gobelins
- Plusieurs planètes : nouvelle section `GAME_CONFIG.worlds` (type `WorldId`), qui remplace `world.background` et reprend les couleurs de `planet`, `lighting`, `stars` et les accords de `music`. `Planet` reçoit une apparence (`PlanetLook`) et des clairières (`Clearing`) ; `props.ts` gagne les arbres morts et les champignons luminescents ; `Lighting` reçoit une `LightingPalette` et `createStarfield` une couleur.
- Nouveau dossier `game/world/gateway/` : `Gateway` (système `Updatable`, inséré dans `systems` juste après `Player`) et `gatewayModels.ts` (portail et faille, shaders additifs). Nouvelle interface `Traveler`, implémentée par `Player` (`warp`, et `asleep` vrai pendant la traversée).
- `Game` gère les planètes : `Game.worlds` (état de chaque planète visitée), changement de scène sur `travel:requested`, reporté après la frame (`queueMicrotask`). `PlanetSceneDeps` gagne `world` et `arrival`. Le marchand n'existe que sur les planètes qui le prévoient.
- Ennemis génériques : `game/entities/wolves/` devient `game/entities/enemies/` : `Wolf` → `Enemy` (IA commune, `EnemyRig`), `WolfPack` → `Horde` (plusieurs espèces), nouveaux `species.ts` et `GreenskinRig.ts` (orcs et gobelins). `GAME_CONFIG.wolves` devient `GAME_CONFIG.enemies.{wolf, orc, goblin}` (`peltDrop` → `loot`, `howlChance` → `callChance`).
- `PeltDrops` devient `LootDrops` (peaux et gemmes) ; `GAME_CONFIG.pelts` devient `GAME_CONFIG.loot`. `GemField` exporte `createGemGeometry` / `createGemMaterial` et reçoit son nombre de gemmes.
- Événements : `wolf:hit` / `wolf:killed` / `wolf:acted` deviennent `enemy:hit` / `enemy:killed { loot }` / `enemy:acted` (avec `kind` : `EnemyKind`) ; `WolfAction` → `EnemyAction`, `WolfHitCause` → `EnemyHitCause` ; `player:hit` gagne `by`. Nouveaux : `travel:started`, `travel:requested`, `world:changed`.
- `AmbientMusic` change d'accords sur `world:changed` ; `ScreenEffects` gagne le voile de traversée ; `Toast` annonce l'arrivée ; `SoundDirector` gagne les tables `CALLS` / `CRIES` / `IMPACTS` et les sons des passages (`sounds.wolfVoiceRest` → `voiceRest`).
- Sauvegarde : `SAVE_VERSION` passe à 2 (`world` : planète courante, `worlds` : un `WorldSave` par planète) ; `parseSave` reprend les sauvegardes de version 1 sur la planète natale.
- La passe GTAO ignore les maillages transparents (lueurs, traînées, anneaux, passages).
- Nouveaux réglages : `worlds`, `gateways`, `enemies`, `loot`, cues de sons des orcs, gobelins et passages.

### 2026-12-10 — Sauvegarde de la partie
- Nouveau dossier `game/save/` (`SaveData.ts` : format versionné et `parseSave`) et nouveau service `app/SaveSlot.ts` (emplacement unique dans le `localStorage`, clé `GAME_CONFIG.save.storageKey`). Le stockage reste dans `app/` : `game/` ne touche pas au navigateur.
- `Game.start()` charge la sauvegarde, restaure les états (`WalletState`, `InventoryState`, `HealthState` : nouvelles méthodes `snapshot()` / `restore()`) **avant** de créer la scène, puis passe `PlanetSceneDeps.saved` (`WorldSave | null`). L'UI existe déjà à ce moment-là et reçoit les événements `*:changed` de la restauration.
- La planète devient reproductible : `Planet` reçoit une graine (`seed`) et `createTrees` / `createRocks` une source `Random` (`math/random.ts`). `randomDirectionAwayFrom` accepte une source de hasard (par défaut `Math.random`).
- `PlanetScene` replace le joueur (`Player.placeAt`) avant de construire la caméra, les loups et le marchand, puis repose les objets sans animation ni `item:placed` (`ItemPlacement.restore`, `Sleep.addTent`). `PlanetScene.snapshot()` produit le `WorldSave`.
- Nouveaux événements : `save:requested` (émis par `PauseMenu`), `save:finished { saved }` (écouté par `PauseMenu`).

### 2026-12-10 — Bruitages dynamiques, rester sur place en maintenant X
- Nouveau service global dans `Game` : `SoundEffects` (`game/audio/SoundEffects.ts`, son propre `AudioContext`, débloqué au premier geste comme la musique, suspendu en pause et après un silence), passé à `PlanetScene` (`PlanetSceneDeps.sounds`, interface `SoundPlayer`). Recettes procédurales dans `game/audio/sounds.ts` (`SoundId`, `SOUNDS`).
- Nouveau système `game/audio/SoundDirector.ts` (événements → sons, règles chance / recharge / lassitude, voix des loups, placement autour de l'auditeur), inséré dans `systems` après `CombatEffects` et dans les `disposables`.
- Nouveaux événements : `wolf:acted { id, action }` (`WolfAction`), `sword:swung`, `sword:slammed`, `spear:thrown`, `spear:landed`, `spear:retrieved`. `wolf:hit` gagne `cause` (`WolfHitCause`). `Wolf` reçoit un `id` et `update()` renvoie un `WolfCue` (au lieu d'un booléen de morsure).
- `anchor:toggle-requested` devient `anchor:requested { anchored }` : l'ancrage dure tant que `X` (ou le bouton de la barre d'actions) est maintenu. `panel:changed { open }` devient `panel:changed { panel }` (`PanelId`), émis à chaque changement de panneau ; `Overlay` range ses panneaux par `PanelId`.
- Nouveaux réglages dans `GAME_CONFIG` : `sounds`, `wolves.howlChance`.

### 2026-12-10 — Lancer chargé, rester sur place
- `KeyboardInput.onRelease` et `PointerInput.onRelease` : relâchement d'une touche ou du clic gauche (pointeur capturé à l'appui ; clavier relâché en bloc sur `blur`).
- `SpearThrow` charge le lancer tant que l'attaque est maintenue ; nouvel événement `spear:charge-changed { charge }` et nouveau widget `ui/ThrowGauge.ts` (créé par `Overlay`). `Thrower` remplace `hurl(duration)` par `aim(duration)` / `hurl()` / `lower()` ; `CharacterRig` gagne `windUp` / `followThrough` / `lower`.
- `PointerTargeting` devient `Disposable` (rejoint les `disposables` de `PlanetScene`) et reçoit le bus d'événements : ancrage (`anchor:toggle-requested` → `anchor:changed`) et immobilité pendant qu'un panneau est ouvert (`panel:changed`, émis par `Overlay`). `Steerable` gagne `setAnchored`, implémenté par `Player`.
- `ActionBar` contient un premier élément cliquable (bouton « Rester sur place »).
- `GAME_CONFIG` : `spear.speed`, `spear.lift` et `spear.damage` deviennent des paires `[min, max]` ; nouveaux `spear.chargeDuration` et `controls.anchor`. Lance plus épaisse (modèle et lances du sac du marchand).

### 2026-12-10 — Marchand d'armes et lance
- Nouveau dossier `game/entities/merchant/` : `Merchant` (PNJ errant, `Updatable` et `Disposable`), inséré dans `systems` après `WolfPack` et dans les `disposables` de `PlanetScene`.
- Nouveau système `game/combat/SpearThrow.ts` (lance : lancer, vol, transpercement, ramassage), inséré entre `SwordCombat` et `WolfPack` et dans les `disposables`. Nouvelles interfaces `Thrower`, `PierceTarget`, `LandingFeedback`, `ThrownItemStore`, `ThrowTerrain` ; `PlanetSceneDeps.inventory` devient `HeldItemStore & ThrownItemStore`.
- Catalogue : nouvel objet `spear` ; les armes ont un `attack` (`"swing"` | `"throw"`, `hasAttack`) ; nouvelle notion de vendeur (`Vendor`, `vendorOf`, `VENDOR_ITEMS`) : toutes les armes sont vendues par le marchand, la boutique ne garde que les objets de première nécessité.
- `InventoryState` : objets « au sol » (`releaseHeld`, `retrieve`), comptés par `owns` ; `inventory:changed` transporte `away`.
- Nouvel événement `merchant:changed { canTrade }` (émis par `Merchant`, écouté par `Shop`, `Overlay`, `ActionBar`). `Shop` refuse les armes hors de portée du marchand.
- `ShopPanel` est paramétré par un vendeur (`ShopPanelOptions`) ; `Overlay` en crée deux (boutique, étal du marchand sur `controls.trade`).
- `CharacterRig` : palette paramétrable (`CharacterPalette`), `attach` (accessoires), pose `throw`, `wield(object)` + `unwield(object)` à la place de `wield(null)` ; `Player` gagne `unwield` et `hurl`. `moves.ts` gagne `ArmMove` et `Pierce` ; `WolfPack.pierce` ; `CombatEffects.thud`.
- Nouveaux réglages dans `GAME_CONFIG` : `spear`, `merchant`, `controls.trade`, `items.*.attack`, `items.spear`.

### 2026-12-10 — Musique d'ambiance et vue éloignée
- Nouveau dossier `game/audio/` : `AmbientMusic`, nouveau service global dans `Game` (Web Audio, sans fichier). `Game` débloque l'audio sur `pointerdown` / `keydown`.
- Nouveaux événements : `music:toggle-requested` (émis par `Overlay` sur `M` et par `PauseMenu`), `music:changed` (écouté par `PauseMenu`). `pause:changed` a un nouvel abonné (`AmbientMusic`, qui baisse le volume).
- `FollowCamera` devient `Disposable` (touche `V`) et reçoit le brouillard de la scène (`ViewFog`) ; elle rejoint les `disposables` de `PlanetScene`.
- `GAME_CONFIG` : `camera.height` / `distance` / `lookAhead` et `world.fogNear` / `fogFar` sont remplacés par `camera.views` (+ `camera.viewSmoothing`) ; nouveaux `music`, `controls.view`, `controls.music`. Pendant la pause, le clavier laisse passer `M` en plus d'`Échap`.

### 2026-12-10 — Pause (Échap)
- `Game` gère la pause : il s'abonne à `pause:requested`, arrête ou relance la boucle et émet `pause:changed`.
- `Engine.start()` / `stop()` deviennent idempotents et servent à la pause ; `start()` réinitialise le `Timer`. À l'arrêt, un resize redessine l'image figée.
- `KeyboardInput.lock(touches)` / `unlock()` : seules les touches autorisées sont distribuées pendant le verrouillage (les raccourcis `onShortcut`, comme ⌘I, restent actifs).
- Nouveaux événements : `pause:requested` (émis par `Overlay` et `PauseMenu`), `pause:changed` (écouté par `Overlay` et `PauseMenu`).
- Nouveau widget `ui/PauseMenu.ts`, monté en dernier par `Overlay`. `controls.close` (`Échap`) ferme le panneau ouvert, sinon bascule la pause ; `ActionBar` l'affiche toujours (« Pause » ou « Fermer »).

### 2026-12-10 — Panneau de performances
- Nouveau module `core/PerformanceMonitor.ts` : `PerformanceMonitor` (historique circulaire des temps de frame, de logique et de rendu, compteur de gels), `PerformanceReport` (rempli sur place) et l'interface `PerformanceSource`.
- `Engine` implémente `PerformanceSource` (`readPerformance`) : il chronomètre `scene.update` et `renderer.render`, et remet `renderer.info` à zéro une fois par frame (`autoReset = false`), pour des compteurs qui incluent les passes de post-processing.
- `KeyboardInput.onShortcut` : raccourcis Cmd (macOS) ou Ctrl + touche, `preventDefault` uniquement sur les raccourcis liés ; Maj et Alt restent au navigateur (outils de développement). `EventBus.has` est ajouté pour ce test.
- Nouveau widget `ui/PerformancePanel.ts`, créé par `Overlay`, qui reçoit désormais une `PerformanceSource` (`Game` lui passe l'`Engine`). Exception assumée à la lecture par événements : le panneau interroge le moteur, uniquement quand il est ouvert.
- Nouveaux réglages dans `GAME_CONFIG` : `controls.performance`, `performancePanel`.

### 2026-12-10 — Épée, combat et peaux de loup
- Nouveau dossier `game/combat/` : `SwordCombat` (système), `CombatEffects` (système d'effets), `SwordTrail`, `moves.ts` (`SwingMove`, `SWING_PHASES`, `comboMove`, `Strike`).
- Nouveaux modules : `game/rendering/Particles.ts` (pool instancié), `game/entities/collectibles/PeltDrops.ts`, `math/easing.ts` (`easeOutBack` y est déplacé depuis `ItemPlacement`).
- Ordre des systèmes : `SwordCombat` entre `ItemPlacement` et `WolfPack` ; `PeltDrops` et `CombatEffects` entre `GemField` et `Lighting`. `SwordCombat`, `CombatEffects`, `WolfPack` et `PeltDrops` rejoignent les `disposables` de `PlanetScene`.
- Catalogue : les objets ont un `kind` (`placeable` | `weapon`) ; `ItemDefinition` devient une union discriminée (`PlaceableItem`, `WeaponItem`), avec `isPlaceable` / `isWeapon`. `ItemPlacement` ignore les armes ; `Shop` refuse d'acheter une arme déjà possédée (`ItemReceiver.owns`).
- `WalletState` devient multi-monnaie (`Currency` = `gems` | `pelts`) : `earn(currency, n)`, `trySpend(currency, n)`, et `wallet:changed` transporte `{ gems, pelts }`.
- Nouveaux événements : `wolf:hit`, `wolf:killed`, `pelt:collected`. `inventory:changed` a deux nouveaux abonnés (`ShopPanel`, `SwordCombat`).
- `PointerInput.onPress` (clic gauche) ; `FollowCamera.addTrauma` (secousses) ; `Player.wield` / `swing` ; `Wolf.strike` ; `WolfPack.strike` et réapparition des loups.
- `CharacterRig` : les membres sont nommés du point de vue du personnage (sa droite est en -X) ; main droite porte-arme et poses de combat.
- Nouveaux réglages dans `GAME_CONFIG` : `sword`, `pelts`, `controls.attack`, `items.*.kind`, `wolves.health` / `hurtDuration` / `knockback*` / `flashDuration` / `dyingDuration` / `respawnDelay` / `peltDrop`, `camera.shake*`.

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
