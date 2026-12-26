# ROGUEKILL — Design doc

Roguelike deckbuilder tactique sur grille hexagonale, pensé pour mobile (portrait, une main), univers cosmique/weird, pixel art 1-bit + une couleur d'accent. Tout ce qui compose une run est généré procéduralement depuis une seed.

Jeu : https://roguekill.nobrainnogame.ghom.fr

## Décisions issues du grilling

| Sujet | Décision |
|---|---|
| Plateau | Grille hex (pointy-top), 7 colonnes × 9 rangées, forme organique générée |
| Contrôle | Un seul héros |
| Run | 15-25 min, 3 actes |
| Univers | Cosmique / weird |
| Procédural | Cartes (effets composés), ennemis + IA, art pixel (sprites, icônes, tuiles), héros, reliques, mutations, consommables, événements, terrain, noms |
| Économie de tour | 3 énergie / tour + 1 déplacement gratuit d'une case |
| Deck | Petit deck serré : 8 au départ, 20 maximum |
| Synergies | 8 aspects (mots-clés) communs + 2 aspects biaisés par héros |
| Méta | Uniquement des déblocages de variété (horizontaux), obtenus par des exploits, jamais de puissance permanente |
| Structure | Choix de portes (2-3 par étape) |
| Difficulté | Impitoyable dès le début |
| Information | Intentions ennemies visibles (cases menacées), sauf ennemis « weird » (Voilé, Mirage) |
| Input | Tap carte → tap case, ou drag carte sur la case |
| Undo | Une seule réinitialisation de tour par combat |
| Orientation | Portrait, une main |
| App | Sauvegarde auto permanente, PWA hors-ligne, vibrations |
| Positionnel | Pousser/attirer, terrain procédural, ligne de vue, orientation (ennemis Blindés seulement) |
| Héros | Un héros généré révélé par une roulette élément par élément, relançable à volonté |
| Objets | Reliques, consommables, mutations (bonus + malus) |
| Objectif de combat | Tuer tous les ennemis |
| Esthétique | 1-bit + accent (l'accent change à chaque acte) |
| Audio | SFX synthétisés + drone ambiant (WebAudio) |
| Langues | FR + EN |
| Onboarding | Aucun. Appui long sur n'importe quoi pour lire sa règle |
| PV | Persistants entre les combats, soins rares |
| Weird | L'UI glitche légèrement quand la corruption monte, sans jamais mentir |
| Stack | TypeScript + @ghom/booyah (chips, state machines, tweens) + PixiJS 8, Vite |
| Hébergement | Vercel, domaine roguekill.nobrainnogame.ghom.fr |

## Boucle de combat

1. Début du tour joueur : pioche jusqu'à 5 cartes en main (seules les cartes manquantes), énergie = 3, armure remise à 0, déplacement gratuit disponible.
2. Le joueur joue des cartes et/ou se déplace d'une case gratuitement. Glisser une carte le long de la main la range ailleurs (les autres glissent pour lui faire de la place).
3. Fin du tour : les cartes non jouées restent en main (les copies Spectrales disparaissent), les statuts du héros s'écoulent.
4. Phase ennemie : chaque ennemi, dans l'ordre affiché, exécute l'intention annoncée. Puis tous bougent et annoncent leur prochaine intention.

Les intentions directionnelles sont **relatives à l'ennemi** : si tu le pousses, son attaque se déplace avec lui et peut toucher un autre ennemi (tir ami). Les intentions de zone visent une case absolue. Les malédictions suivent le héros (inesquivables, mais bloquables).

### Règles de position
- **Réajustement** : tous les 3 déplacements du héros (seuil isolé dans `retargetEvery()`, `src/game/balance.ts`, pour le faire dépendre d'un facteur à définir) (gratuits ou cartes de mouvement, compteur conservé d'un tour à l'autre), les ennemis réorientent leurs attaques annoncées sur ta nouvelle position, sans bouger. Le HUD montre les déplacements gratuits restants et une jauge du prochain réajustement.

- **Pousser / attirer** : direction depuis le héros (ou depuis le centre d'une zone).
- **Collision** : une unité poussée contre un obstacle, un bord ou une autre unité subit 2 dégâts (l'autre unité aussi). Un cristal percuté se brise.
- **Trou noir** : une unité sans antigravité poussée dedans meurt. Le héros y perd 10 PV et reste sur sa case.
- **Ligne de vue** : rochers, cristaux et unités bloquent les tirs.
- **Blindé** : un ennemi blindé fait face à sa cible ; les dégâts reçus de face (3 directions avant) sont divisés par deux.

### Terrain

Sol, Gouffre, Rocher (indestructible), Cristal (1 PV, créé par des cartes), Faille (paire de téléporteurs), Brasier (brûlure 2 en fin de tour), Sanctuaire (pioche +1 si le héros y commence son tour).

## Les 21 lignées (aspects)

| Aspect | Identité | Débloqué |
|---|---|---|
| Vide | Pousser, attirer, gouffres | Départ |
| Braise | Feu qui se propage : Brûlure, Brasiers (un ennemi poussé dessus prend feu), Contagion (un mort en feu transmet sa Brûlure), Attiser, Combustion (consomme la Brûlure en dégâts) | Départ |
| Cristal | Armure, dégâts = armure, cristaux explosifs : 6 PV, bloquent tirs et passages, ciblables par tes attaques, brisés net par une collision ; en se brisant, éclats de 4 aux ennemis adjacents ; cartes qui les font tous détoner. Un ennemi emmuré attaque le cristal qui le bloque. | Départ |
| Faille | Espace : paires de portails (toute unité qui entre ressort par l'autre), sauts avec Impact à l'arrivée, échange, charge | Départ |
| Entropie | Réactions en chaîne : Fracture de zone, frappes multiples, Désintégration (un mort fracturé explose sur ses voisins) | Départ |
| Écho | Jouer deux fois : Répliques (copies Spectrales à 0 qui disparaissent en fin de tour), Rejouer la carte précédente, Chaîne | Exploit |
| Œil | Manipulation : Emprise (l'ennemi attaque ses alliés, intentions recalculées tout de suite), pioche, énergie, étourdissement, Démasque | Exploit |
| Faim | Grandir en dévorant : Festin (+1 dégât à toutes tes attaques par ennemi tué, pour le combat), Exécution (tue sous X PV, Armure ignorée), payer en PV ou Corruption | Exploit |
| Forge | Automates invoqués qui agissent seuls en fin de tour | Départ |

Chaque carte est assemblée depuis un gabarit d'aspect (forme de ciblage + effets), dimensionnée par un budget (coût × rareté), puis nommée par un générateur bilingue.

Ciblages : soi, adjacent, ligne (projectile), portée (avec ligne de vue), arc (3 cases), rayon (perce), nova (tout autour), case (zone), saut (téléportation), charge.

Une carte ou potion dont tous les effets visent des ennemis (dégâts, statuts, poussée…) ne peut être jouée que sur une zone qui contient au moins un ennemi (ou un automate pour les poussées) ; sinon elle est grisée. Les cartes mixtes (terrain, Armure, pioche…) restent jouables partout. Une potion n'est consommée que si elle a vraiment été utilisée.

Lisibilité des synergies : une carte qui alimente une relique porte un losange (et le nombre de reliques) ; la sélectionner encadre ces reliques ; l'appui long les liste avec leur progression. Les reliques « toutes les N fois » affichent leur compteur (en couleur quand la prochaine les déclenche). Quand une relique se déclenche, elle grossit, émet un anneau et un libellé de son effet, et envoie une traînée vers le héros si elle le cible ; plusieurs déclenchements d'une même action affichent « SYNERGIE ×N ». Les cartes Spectrales comptent comme épuisées (jouées ou disparues en fin de tour).

Chaque aspect a une mécanique qui laisse une trace (terrain, statut qui se propage, copies, ennemis retournés, puissance qui grandit) et des reliques qui s'y branchent (Contagion, Désintégration, Faille traversée, carte Spectrale jouée, Emprise, Festin).

### Noms et fusions (plan « 20 lignées »)
Noms affichés : Portail (ex-Faille ; le terrain, l’effet, les portes de la carte et l’événement « Portail instable » aussi), Gravité (ex-Vide), Bastion (ex-Cristal ; atout : cristaux +1 PV par tour et seulement la moitié de l'Armure perdue entre deux tours), Fêlure (ex-Entropie), Ménagerie (ex-Forge), Emprise (ex-Œil ; l'effet de contrôle s'appelle désormais Envoûtement), Avidité (ex-Faim), Tempo (ex-Chœur). Les identifiants internes ne changent pas.
Effets absorbés : Rempart (Bastion, garde l'Armure un tour), Bombe (Braise, explose après 2 tours, toi compris), Piège (Ombre, invisible, 6 dégâts + enracine), Pot-de-vin (Avidité, 20 éclats : la cible passe son tour), Colère (Sang, +3 à chaque utilisation), Mot soignant (Sève, soigne toi et tes alliés), Proie (Emprise, +X à chaque coup reçu).
Nouvelles lignées : **Séisme** (zones : Onde de choc, Rayon sismique, Secousse qui fracture, Réplique qui blesse autour de la zone ; atout Épicentre : +1 dégât par ennemi dans la zone, ou +1 Puissance par ennemi si la carte de zone n’inflige pas de dégâts), **Hasard** (pile ou face ×2 / ÷2, Fortune, Roue, Pièce truquée ; atout : un pile ou face perdu relancé par tour), **Visée** (Tir précis +1 par case, Flèche perçante, Tir de recul ; atout : +1 par case au-delà de 3), **Rune** (runes de feu, d'eau, de terre, d'air ; les 4 dans un tour = Quintessence, 5 dégâts à tous et pioche 1 ; atout : 3 suffisent).

### Les 8 lignées ajoutées
- **Marée** : cases d'Eau (+1 dégât par coup, glissade d'une case de plus quand on est poussé). Inondation, Noyade (×2 sur l'eau), Ressac (attire tout le monde), Vague. Atout Houle : l'eau ne te gêne pas, collisions sur l'eau +2.
- **Sève** : Graines qui poussent à chaque fin de tour et éclosent au 3e cran (4 dégâts autour, soin si adjacent). Semis, Arrosage, Récolte, Racines (immobilise). Atout Floraison : graines à moitié poussées, éclosion soigne 5.
- **Sang** : Saignée (coûte des PV), Saignement (PV perdus à chaque déplacement), Frénésie (+1 par 5 PV manquants), Transfusion (Armure → PV). Atout Pacte : chaque PV perdu pendant ton tour donne 1 Armure (6 max).
- **Tonnerre** : Charges (+1 par carte Tonnerre ; à 3, Surcharge : 4 dégâts aux voisins des cibles). Arc électrique, Charge statique, Survoltage, Décharge. Atout Orage : 2 Charges au départ, puis +1 Charge par tour.
- **Rouille** : Corrosion (retire l'Armure, plus d'Armure ni de soin pendant X tours), Dissolution (Armure retirée ×2 en dégâts). Atout Oxyde : l'Armure retirée aux ennemis te revient.
- **Ombre** : Voile (les ennemis visent ta dernière position connue), Pas de l'ombre, Embuscade (×2 sous le Voile). Atout Furtivité : +3 aux attaques sous le Voile.
- **Chœur** : Tempo (+1 si la carte coûte au moins autant que la précédente, sinon 0). Résonance, Accord, Crescendo, Silence. Atout : le Tempo ne retombe pas entre les tours.
- **Lune** : quatre phases, une par tour. Argent (×2 pleine lune), Garde lunaire (×2 nouvelle lune), Marée lunaire (pousse ou attire), Éclipse (annule tirs et malédictions). Atout Lunaison : combat à la pleine lune.

## Automates (aspect Forge)

Alliés invoqués sur une case libre (portée 2), maximum 4 (le plus ancien disparaît). Ils agissent seuls à la fin du tour du joueur, avant les ennemis, bloquent les cases, peuvent être poussés, tomber dans le vide ou être détruits. Les attaques du héros ne les blessent pas, mais ses poussées les déplacent.

- **Tourelle** : tire sur l'ennemi le plus proche en ligne de vue (portée 4).
- **Grappin** : attire vers lui l'ennemi aligné le plus proche (portée 5).
- **Répulseur** : blesse et repousse les ennemis adjacents.
- **Égide** : donne de l'Armure au héros et aux automates proches.
- **Soigneur** : soigne le héros s'il est proche.
- **Drone** : avance vers l'ennemi le plus proche et le frappe.
- **Leurre** : les ennemis le ciblent en priorité à la place du héros.

Cartes de soutien : Surcharge (les automates agissent tout de suite) et Réparation. Reliques : bonus à l'invocation, +1 à l'effet des automates, leurre ou tourelle en début de combat, Armure ou Puissance par automate en jeu.

## Statuts

Armure, Brûlure (dégâts en fin de tour, -1), Fracture (+1 dégât par cumul sur chaque coup, -1 par tour), Étourdi (saute sa prochaine action).

## Difficulté

Réglages centralisés dans `src/game/balance.ts`. Mesurée avec un bot qui joue gloutonnement et esquive les cases menacées (`npm test`) : environ 25-30 % des runs battent le premier boss, ~2 % atteignent l'acte 3, aucune victoire. Un humain qui exploite poussées et synergies fait nettement mieux.

- Brutes à **frappe large** (3 cases en arc) : on ne l'esquive pas en se décalant, il faut reculer.
- **Rage du vide** : à partir du tour 6, toutes les intentions ennemies gagnent +1 dégât par tour.
- PV du héros 38-48, repos 25 %, soin après boss 20 %.
- **Menace** : chaque relique au-delà de la relique de départ donne +6 % PV à tous les ennemis, et toutes les 3 reliques, élites et boss gagnent un trait supplémentaire (max +2). Plus on farme les élites, plus la suite se durcit : le joueur règle lui-même sa difficulté. Affichée sur l'écran des portes et dans l'onglet Vaisseau.

## Ressources et synergies

Tout ce que le joueur n'utilise pas, ou qui se produit sur le plateau, peut alimenter une relique.

- **Puissance** : bonus ajouté à la prochaine carte qui inflige des dégâts ou donne de l'Armure (sur chaque coup). Se cumule.
- **Énergie stockée** / **pioche bonus** : reportées au tour suivant.
- **Conversions de fin de tour** : Énergie, déplacements gratuits et cartes restées en main → Armure, soin, Puissance, Énergie future, pioche future, dégâts, Fracture.
- **Armure restante** en début de tour : conservée en partie ou convertie en Puissance.
- **Déclencheurs** : début/fin de combat et de tour, carte d'un aspect, N-ième carte du tour, carte à 0, carte épuisée, remélange de la pioche, déplacement, poussée, collision, terrain modifié, cristal brisé, chute dans le vide, tick de Brûlure, étourdissement, illusion dissipée, mort d'un ennemi, dégâts subis, soin reçu, consommable utilisé.
- **Effets proportionnels** à : Énergie/déplacements/cartes inutilisés, Armure restante, Corruption, PV manquants, éclats possédés, ennemis en vie. **Conditions** : PV au max, PV sous la moitié.
- **Bonus permanents** : frappe de dos (l'orientation des ennemis devient visible), rage à PV bas, force tirée de la Corruption.
- **Cartes de Puissance** (Écho, Cristal, Faim, neutre) pour construire autour.
- **Pioche ciblée** « Pioche N [mot-clé] » : cherche dans la pioche puis la défausse une carte portant ce mot-clé (effet, ciblage, aspect, type, « à 0 », Épuisable), sinon pioche normalement. Le mot-clé est choisi d'après le deck au moment où la carte est proposée.

## Audit tactique des lignées

Règles : chaque lignée doit (1) avoir un vrai jeu de plateau (position, terrain, zone, distance ou déplacement forcé), (2) synergiser avec au moins 5 autres lignées via des **crochets partagés** du plateau, jamais via une mécanique propre à une autre lignée, et (3) rester complète seule : aucune carte d'une lignée n'exige un élément d'une autre.

Crochets partagés : **déplacement forcé** (poussée, attraction, rotation), **regroupement**, **terrain** (gouffre, brasier, cristal, eau, graine, piège, bombe, portail), **amplificateurs de coups** (Fracture, Proie, eau +1), **ennemis immobiles** (racines, étourdissement), **Armure du héros**, **morts**, **nombre de cartes jouées**.

Ajouts de l'audit :
- **Tempo** — *Valse* : les ennemis au contact tournent d'une case autour du héros (collisions, gouffres, brasiers, pièges), puis subissent X + Tempo.
- **Tonnerre** — *Aimant* : attire les ennemis à 2-3 cases vers un point puis le frappe ; l'Arc électrique se propage à tous les ennemis dans l'eau si la cible y est.
- **Hasard** — *Ricochet* (rebondit d'ennemi en ennemi sur pile) et *Coup de dés* (repousse 1, ou 3 sur pile).
- **Avidité** — *Traque* : dégâts doublés sur une cible sans autre ennemi au contact.
- **Écho** — *Reflux* : retour à la case de début de tour (fonce, frappe, reviens).
- **Rune** — le feu embrase le sol sous la cible, l'eau inonde sa case, la terre enracine les ennemis au contact.
- **Rouille** — un ennemi corrodé subit double dégâts de collision ; nouvelle carte Corrosion + poussée.
- **Sang** — le Saignement se déclenche aussi quand l'ennemi est déplacé de force.

| Lignée | Jeu de plateau | Synergies (≥ 5) |
|---|---|---|
| Gravité | poussées, gouffres, collisions | Braise, Bastion, Portail, Marée, Ombre, Sang, Rouille, Séisme |
| Braise | brasiers, bombes, Brûlure | Gravité, Marée, Tempo, Hasard, Lune, Sève, Rune, Séisme |
| Bastion | cristaux, Armure | Gravité, Rouille, Sang, Lune, Hasard, Rune, Tempo |
| Portail | portails, blink, échange | Gravité, Ombre, Visée, Écho, Séisme, Avidité |
| Fêlure | Fracture, chaînes | Séisme, Tonnerre, Visée, Hasard, Écho, Avidité, Marée |
| Écho | copies, Reflux | Portail, Ombre, Visée, Tonnerre, Rune, Hasard, Tempo |
| Emprise | Proie, étourdir, envoûter | Visée, Séisme, Tonnerre, Fêlure, Hasard, Braise, Sève |
| Avidité | Traque, Exécution, Festin | Gravité, Portail, Tempo, Hasard, Marée, Fêlure, Sang |
| Ménagerie | automates = obstacles | Gravité, Sève, Ombre, Bastion, Tempo, Rouille |
| Marée | eau, glisse, Ressac | Gravité, Tonnerre, Rune, Séisme, Fêlure, Sève, Lune |
| Sève | graines, racines | Gravité, Tonnerre, Braise, Ombre, Séisme, Visée, Rune |
| Sang | Saignement au déplacement | Gravité, Marée, Tempo, Hasard, Lune, Avidité, Bastion |
| Tonnerre | Aimant, sauts, eau | Gravité, Marée, Séisme, Fêlure, Emprise, Sève, Braise |
| Rouille | Corrosion, collisions ×2 | Gravité, Marée, Tempo, Hasard, Séisme, Bastion, Avidité |
| Ombre | Voile, pièges | Portail, Écho, Gravité, Tempo, Ménagerie, Sève |
| Tempo | jauge de timing, Valse | Gravité, Braise, Ombre, Bastion, Sang, Rouille, Écho |
| Lune | Marée lunaire, phases | Gravité, Braise, Ombre, Sang, Rouille, Bastion |
| Hasard | Ricochet, Coup de dés | Gravité, Braise, Ombre, Sang, Rouille, Fêlure, Emprise |
| Visée | distance, perçant | Gravité, Portail, Emprise, Fêlure, Marée, Sève |
| Rune | terrain élémentaire | Braise, Marée, Tonnerre, Sève, Gravité, Bastion |
| Séisme | zones | Gravité, Tonnerre, Fêlure, Braise, Sève, Emprise, Marée |

## Dimension synergie

- **Réactions élémentaires** (`src/game/reactions.ts`, `combat.ts`) : Électrocution (électricité + eau), Vapeur (feu + eau, aussi déclenchée par les ennemis en feu qui entrent dans l'eau ou les bombes incendiaires sur l'eau), Feu de broussaille (graine + feu), Prisme (électricité + cristal), Cautérisation (Brûlure + Saignement), Effondrement (Fracture + Corrosion), Mine (piège + bombe), Verre en fusion (cristal + brasier), Mangrove (racines + eau), Traqueur (Voile + Proie).
- **Codex des réactions** : chaque réaction est découverte à sa première apparition (`react:<id>` dans les débloqués) et listée dans le Codex (glossaire), x/10.
- **Chaîne** : chaque mécanique différente déclenchée pendant ton tour compte (poussée, collision, chute, brasier, piège, saignement, mort, désintégration, contagion, cristal, éclosion, réaction). 3 → +1 Puissance, 5 → pioche 1, 7 → +1 Énergie au prochain tour.
- **Harmonie / Dévotion** : 3 lignées différentes dans un tour → pioche 1 + 3 Armure ; 3 cartes d'une même lignée → +2 Puissance.
- **Atouts doubles** (`src/game/hybrid.ts`) : pour chaque paire de lignées du héros, Élan (déplaceur + lignée à statut : chaque ennemi déplacé de force reçoit ce statut), Alliage (deux lignées à statut : le premier applique aussi le second) ou Accord (sinon : une carte de chaque lignée dans le tour → 4 Armure + 1 Puissance).
- **Cartes multi-lignées** : 2 ou 3 lignées fusionnées, effets de chacune.
- **Reliques passerelles** : déclencheurs « ennemi déplacé de force » et « réaction », effet « statut à cet ennemi ».
- **Indicateurs** : badge sous les cartes proposées (réaction possible avec ton deck, multi-lignée, autre lignée) ; pendant le ciblage, la réaction prévue s'affiche dans le bandeau de la carte.
- **Récompenses** : 50 % neutre ; sinon 70 % ta lignée, 15 % une autre lignée, 15 % multi-lignée.

## Butin, inventaire et craft

- **Butin** : chaque ennemi tué peut lâcher une ressource selon sa nature (Os des brutes et chargeurs, Ferraille des tireurs et gardiens, Cendre des bombardiers et pyromanes, Ichor des sorciers et invocateurs, Poussière stellaire des unités en antigravité et des rôdeurs). Sbires 35 %, ennemis 75 %, élites et boss toujours (×2 et ×3). Les élites ont 35 % de lâcher un objet clé, les boss lâchent toujours un Sceau du gardien.
- **Inventaire** (onglet « Sac » du Vaisseau, icône de sac dans l'en-tête) : objets clés et ressources.
- **Table de craft** (dans le Sac, hors combat) : Clé rouillée, Lanterne sourde, Fiole vide, Masque d'os, Boussole brisée, Cœur d'ichor, Dé pipé, Burin d'os.
- **Événements profonds** : chaque événement a un choix supplémentaire qui demande un objet clé (grisé avec « Requiert : … » sinon). Certains objets sont consommés (clé, fiole, cœur, sceau), d'autres restent (lanterne, masque, boussole, dé, burin).
- **Effets liés** : Butin +X (les ennemis tués par la carte lâchent X ressources de plus), Récupération X (gagne X ressources), Arsenal X (X dégâts +2 par objet clé), relique « Besace » (+1 ressource sur chaque butin).
- **Atelier du graveur** : composer sa propre carte en 5 étapes (lignée, effet principal, ciblage, effet secondaire, coût), avec l'aperçu de la carte qui change à chaque choix. 30 éclats pour une carte rare ; avec le Burin d'os, une carte épique gratuite.

## Boss énigmes

Chaque gardien a une **énigme** tirée parmi quatre, affichée dans sa présentation et son panneau. Foncer et taper ne suffit jamais : il faut trouver l'une des deux stratégies.

| Énigme | Règle | Stratégies | Attaque de zone |
|---|---|---|---|
| Noyaux | invulnérable tant qu'un des 3 Noyaux tient ; chaque Noyau brisé l'étourdit (même Tenace) et lui retire 15 % de ses PV | aller briser les Noyaux dispersés · se placer derrière un Noyau pour que ses Rayons le détruisent (double dégâts aux Noyaux) | Rayons : 3 lignes depuis le boss |
| Miroir | un tour sur deux, Reflet : tes coups directs te reviennent ; sinon +50 % | dégâts indirects pendant le Reflet (zones ciblées, statuts, collisions, terrain, invocations) · tout garder pour les tours ouverts | Onde : anneau à 2-3 cases |
| Carapace frontale | immunisé de face, ×2 pile dans le dos, ½ en indirect ; se tourne vers sa cible | le contourner (déplacements, portails, échange) · le détourner avec un leurre ou un clone | Souffle : cône de 3 cases devant lui |
| Cataclysme | compte à rebours de 3 tours puis dégâts énormes hors des 3 Sanctuaires, qui changent ensuite de place | rejoindre un Sanctuaire à temps · lui infliger 15 % de ses PV en un tour pour briser sa concentration (compte remis à 3 + étourdi) | le Cataclysme lui-même |

| Dévoreur | Mâchoires très puissantes sur les 6 cases autour de lui ; avale jusqu'à 4 cases du bord par tour (marquées un tour avant), les plus loin de lui et les plus près du héros, jusqu'à ce qu'il en reste une | rester à distance tout en évitant les cases marquées · pousser ses alliés sur les cases qui vont tomber | Mâchoires (anneau) |
| Horloger | tous les 3 tours, récupère les PV perdus pendant les 2 tours précédents | tout garder pour le tour du rembobinage | Souffle |
| Nuée | 4 fragments ; si un meurt sans les autres dans le même tour, les survivants grossissent de 50 % | les regrouper et frapper en zone | — |
| Gardien des runes | sa Sentence couvre une zone autour du héros chaque tour ; les glyphes (Sanctuaires) absorbent une attaque | aller de glyphe en glyphe | Sentence (zone de rayon 2) |
| Tyran des lignées | la lignée la plus jouée du combat coûte +1 | varier ses lignées | Rayons |
| Collectionneur | vole une relique (ou un objet clé) au début du combat, rendue s'il meurt avant la fin du tour 6 | tout miser sur la vitesse | Onde |
| Phare | deux faisceaux opposés qui tournent d'un cran par tour et rebondissent sur les cristaux et l'eau | rester hors de la lumière | Faisceau |
| Jumeaux | deux gardiens à PV partagés ; celui frappé pendant ton tour n'attaque pas au suivant | choisir qui neutraliser | — |

Les attaques de zone tombent un tour sur deux, puis à chaque tour en phase 2, en plus des attaques de ses comportements. L'acte 1 tire parmi Noyaux, Miroir, Carapace frontale, Dévoreur, Phare, Jumeaux et Collectionneur.

## Ennemis

- **Gardiens (boss)** : Carapace (Armure à chaque fin de tour ennemi, 4/6/8 selon l'acte), Tenace (après un étourdissement, immunisé 3 tours), se rattrape au bord du vide (collision ×2 au lieu de tomber), phase 2 sous 50 % PV (+2 attaques, 2 renforts), Furie quand il est seul (+1 attaque par tour, cumulatif).

Chaque run génère un bestiaire par acte (espèces récurrentes, donc apprenables). Une espèce = comportement + traits + stats + sprite + nom.

Comportements (14) : Cogneur (frappe large), Tireur (ligne), Bombardier (zone différée), Chargeur (fonce et pousse), Envoûteur (malédiction qui suit le héros), Pondeuse (invoque), Gardien (protège), Kamikaze (explose en mourant), Harponneur (attire vers lui), Bousculeur (repousse de 2), Sangsue (vol de vie), Clignoteur (se téléporte au contact), Incendiaire (zone de feu + brasiers), Guérisseur (soigne ses alliés). Chaque acte tire 6 espèces dans des familles variées (mêlée, distance, artillerie, soutien), sans doublon.

Traits : Blindé, Voilé (intention cachée tant que le héros n'est pas adjacent ou qu'on ne la révèle pas), Antigravité (ignore trous noirs, brasiers et eau), Mirage (une copie est une illusion), Défense rapprochée, Lourd (impoussable), Rapide, Explosif, Régénération, Scissipare (se divise en larves), Enragé (+3 sous la moitié des PV), Brûlant (laisse des brasiers).

Boss : un par acte, deux actions par tour, change de phase à 50 % PV.

## Run

- **Événements à pari** : Joueur de dés, Coffre suintant, Forge instable, Oracle, Nid palpitant, Pèlerin blessé ; chaque choix affiche ses chances.
- **Noms et sprites dérivés des effets** (`src/gen/naming.ts`, `src/gfx/effectIcons.ts`) : icône de carte = silhouette de l'effet principal + marques des effets secondaires + texture de la lignée ; relique = cadre du déclencheur + symbole de l'effet ; fiole selon l'effet ; le héros mélange les traits de toutes ses lignées.
- **Deck** : 20 cartes maximum ; annuler un remplacement laisse la carte de récompense disponible (ou rembourse l'achat).

- Un héros généré (nom, sprite, PV, 2 aspects, passif, consommable, deck de départ), révélé élément par élément façon roulette, avec relance illimitée.
- 3 actes × 6 étapes + boss. À chaque étape, 2-3 portes (certaines voilées) : Combat, Élite, Repos, Bazar, Événement, Trésor.
- Récompenses : 1 carte parmi 3 (ou passer), éclats (monnaie), reliques sur élites/boss/trésors.
- Repos : soigner 30 %, améliorer une carte, ou retirer une carte.
- Corruption : monte via la Faim et les mutations ; tous les 10 points, une mutation néfaste. Pilote l'intensité des glitchs.

## Journal

Chaque run tient un journal (400 entrées max, sauvegardé avec la run) : départ, portes, ennemis rencontrés, victoires (tours, PV perdus), récompenses, achats, repos, améliorations et retraits, événements et choix, mutations, changement d'acte, et la cause de la mort. Consultable en pleine partie via l'onglet Journal du Vaisseau, et depuis l'écran de fin (« Lire le journal »).

Journal du combat : chaque combat note tour par tour qui inflige combien de dégâts à qui (avec l'Armure absorbée et les PV restants), les soins, l'Armure, les statuts, les cartes jouées, les reliques déclenchées, les morts, invocations, étourdissements, Emprise, Exécution et la Rage du vide. Les dernières lignes s'affichent sous le plateau (touche pour tout lire) ; il reste consultable depuis l'onglet Journal du Vaisseau (dernier combat après une victoire) et depuis l'écran de fin.

## Méta : lignées, Révélations, Profondeurs, Panthéon

Le jeu commence volontairement simple et s'enrichit en jouant (`src/game/unlocks.ts`, `src/game/depth.ts`).

- **Lignées** (nom affiché des « aspects » : Vide, Braise, Cristal…) : un nouveau joueur n'en a aucune et joue un héros neutre. Elles s'éveillent en cumulant des ennemis vaincus, toutes runs confondues : Vide 5, Braise 14, Cristal 25, Faille 37, Entropie 52, Forge 67, Écho 84, Œil 102, Faim 121, puis Marée, Sève, Sang, Tonnerre, Rouille, Ombre, Chœur, Lune (141 à 304 victimes). Les effets d'une lignée (paquets de révélations et trophées) ne peuvent être révélés qu'une fois cette lignée éveillée.
- **Atout de lignée** (assez fort pour orienter le deck) : Vide : poussées et attractions +1 case, ne tombe jamais. Braise : la Brûlure des ennemis inflige +1 par tour, immunité à la Brûlure et aux Brasiers. Cristal : tes cristaux gagnent 1 PV à la fin de chacun de tes tours. Faille : +1 déplacement par tour. Entropie : la Fracture des ennemis ne diminue plus. Forge : automates actifs dès leur invocation, +1 puissance. Écho : la 3e carte de chaque tour se répète (Spectrale). Œil : étourdissements de 2 tours, ennemis Voilés révélés. Faim : +1 Festin par ennemi tué.
- **Cristaux** : 6 PV ; en éclatant ils libèrent une puissance égale à leurs PV avant le choc. Trois sortes : dégâts (aux ennemis adjacents), soin (la moitié, pour toi), armure (autant d'Armure).
- **Assemblage procédural à chaque run** : il n'existe plus de modèles de cartes fixes (sauf Frappe, Garde, Pas). Un catalogue de 45 effets individuels (effets principaux avec leurs ciblages possibles, effets secondaires) est assemblé au lancement de chaque run en modèles inédits, pour le neutre et chaque lignée éveillée (`composeTemplates`, `src/gen/cards.ts`). Les reliques combinent un déclencheur débloqué et un effet compatible, valorisés selon la fréquence du déclencheur (`composeRelic`). Les espèces ennemies peuvent combiner deux comportements et tirent leurs traits parmi tous les traits débloqués. On ne débloque que des effets individuels (`fx:*`, déclencheurs `relic:*`, comportements, traits, terrains).
- **Révélations (effets)** : points gagnés à chaque run (+1 salle, +2 élite, +3 gardien, +6 victoire, +2 par Profondeur en cas de victoire). 21 paliers dans l'ordre : paquets de cartes et de déclencheurs de reliques, puis ennemis avancés avec leurs traits, puis terrains Brasier, Faille, Sanctuaire.
- **Trophées de victoire** (6) : chaque victoire révèle le prochain trophée dont les lignées sont éveillées, avec des effets introuvables autrement : Écho + Cristal (Rejouer, reliques d'illusion), Faim + Forge (Exécution, Surcharge, remélange), Vide + Œil (Gouffre, reliques d'échelle), Entropie + Faille (Décomposition : Fracture à tous), Forge (Calibrage : +puissance aux automates), Braise + Cristal (Fournaise : double la Brûlure).
- **Effets neutres à révéler** : Affaiblit X (réduit l'attaque annoncée), Épines X (riposte jusqu'au prochain tour), Pille X (éclats par ennemi touché).
- **Profondeurs** : chaque victoire ouvre la profondeur suivante (8 max), choisie sur l'écran du héros, effets cumulés : élites ×2, repos 15 %, ennemis +10 % PV, +1 trait pour élites et gardiens, le Cœur du Vide (gardien à 3 comportements) à l'acte 3, mutation néfaste au départ, Rage dès le tour 4, attaques ennemies +1.
- **Panthéon** : chaque héros vainqueur y est gravé (aspects, profondeur, seed, deck final, reliques). Le bouton Héritage lance une run avec ses aspects et son passif.
- **Exploits** : déblocages par haut fait (familles de reliques, portes Faille, événements, héros à trois aspects).
- **Dépendances** (`src/game/synergy.ts`) : une carte qui a besoin d'une autre n'est jamais proposée sans sa source dans le deck ; les reliques préfèrent un déclencheur que le deck peut nourrir.
- **Écran Révélations** (titre et après chaque run) : onglets Progrès, Contenu, Glossaire (aussi via le menu en jeu), Exploits, Panthéon. Après chaque run : points gagnés, aspects éveillés, profondeur ouverte, entrée au Panthéon, trophée et paliers révélés.

## Technique

- `src/engine` : intégration booyah ↔ Pixi, RNG seedé, hex, input (tap / appui long / drag), audio, sauvegarde, i18n.
- `src/gen` : tous les générateurs (purs, déterministes).
- `src/game` : logique pure (combat, run, méta), testée avec Vitest.
- `src/scenes` + `src/ui` : vues booyah/Pixi.
- Garde-fou d'inactivité (script inline dans `index.html`, indépendant du bundle) : après 2 min sans aucune entrée, une fenêtre « Un problème avec le jeu ? » propose d'actualiser (désinscrit le service worker et vide ses caches si en ligne, puis recharge). La sauvegarde automatique est conservée.

## Boss archetypes in the meta progression
- Each boss defeated records its archetype (mech) in the run; at the end of the run, `meta.bossWins[mech]` is incremented.
- Insight: +6 the first time an archetype is ever defeated, +2 for each later win. Shown in the end-of-run breakdown.
- Codex → Progress lists the 12 archetypes with their win count (tap for the description).

## Combat loot screen
- The chest skin follows the combat kind: plain wooden crate (normal), banded accent chest (elite), large crowned chest with gems, sparkles and a stronger burst (boss).
- After a won combat, before the rewards: list of slain enemies (by species, count) and recovered items, above a closed chest.
- Tapping the chest or Continue: anticipation (squash, rattling lid, rainbow light leaking from the seam), burst (rainbow shader on, flash, lid flips open showing its inside, squash-and-stretch, spark burst), rainbow god rays and a bloom rising from the chest mouth with drifting motes, then a zoom into the bloom that whites out and fades into the rewards screen (rainbow kept through the roll).
- Treasure rooms use the same chest screen (plain crate for a common relic, elite chest for a rare one).

## Craft prompt
- Whenever a map screen settles (no roll running, no overlay) and a key item becomes craftable, a modal shows the item, its recipe and owned amounts, with "Craft" and "Keep the resources".
- Each item prompts once while it stays craftable (`run.craftAck`); it prompts again only after dropping below the recipe and reaching it again.

## Musical scale per act

Each act has a root (A, G, E) and a default scale (natural minor, Phrygian, Phrygian dominant). From the menu, a piano screen lets the player pick any of 15 heptatonic scales per act. Every melodic part (background, combat, chests, jingles, outros, act sting) is expressed in scale degrees or remapped degree by degree from the default scale, so the whole act follows the choice. The choice is stored in the settings.

## Automaton tuning (levels)

At the end of the player's turn, every automaton next to the hero gains one level (max 3). Each level gives +1 power, +25% max HP (at least 1; current HP rises by the same amount, no heal) and a kind-specific bonus (coil: +1 Arc on its Chain lightning, turret: +1 range, repulsor/golem: push 1 further, aegis/mender/totem: +1 radius, drone/salamander: +1 move, clone: hits a second enemy, shade: strikes twice, bramble/spring: reach 2 cells, singularity: +1 pull range, grapple: +1 range). The level shows as stars in the unit inspector.

## Diagonal aiming

Shot and beam cards can aim on the 6 half-directions between hex axes. A diagonal only contains the cells exactly on it (one every 2 cells of distance), never a zigzag.

## Downbeat (timing gauge reset)

Every time the timing gauge fills (3 moves, 4 with Cadence), the board pulses before enemies re-aim:
- **Stellar mines** (summoned by Minelayer enemies on the cell they leave; mechanism units with 3 HP, defused by killing them) explode: 5 damage on their cell and around, hero included.
- **Pulsars** (terrain, obstacle) fire a double beam (two opposite diagonals, range 3, 4 damage) at the end of the player turn; each Timeout turns it to the next diagonal, and the zone is always shown.
- **Stars** (terrain, obstacle): Charges gained next to one are doubled, Pyres touching one burn twice as hard, and each downbeat gives 1 Charge when adjacent.
- One move before the reset, the cells that will be hit light up.
- Relics can use the `pulse` trigger; Lighthouse (+1 beam notch), Cataclysm (countdown -1) and Tyrant (re-evaluates its target lineage) react too.

Terrain names follow a cosmic theme: Chasm -> Black hole, Portal -> Wormhole, Rock -> Planet.
