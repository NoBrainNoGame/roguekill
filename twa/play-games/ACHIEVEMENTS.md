# Succès Google Play : fiche d'import

Dans l'ordre d'affichage conseillé. Icônes : `icons/<fichier>.png` (512×512). Total : **1 535 points** (2 000 max, reste 465 points soit 93 futurs succès à 5 pts).

Après création dans la Play Console : Services de jeux Play > Configuration > Succès > « Obtenir les ressources », puis coller les ID dans `twa/app/src/main/res/values/games-ids.xml` (une chaîne `ach_…` par succès, et `game_services_project_id`).

## Barème des points

Google Play impose un plafond strict de **2 000 points** par jeu (400 succès max, multiples de 5, minimum 5 points par succès). Les points sont définis dans `scripts/play-achievements.mjs` (`pointsOf`) selon 4 paliers :

| Palier | Nb | Critères | Exemples |
|---|---:|---|---|
| **5 pts** | 153 | Découverte, paliers courants, et **toutes les séries par unité** (lignée, gardien, ulti, effet, événement) pour ne pas saturer le plafond lors des ajouts futurs. | Premier sang, Acte II/III, Champion / Maître / Souverain / Ultime d'une lignée, Trophée d'un gardien, effet X, rencontre d'événement. |
| **10 pts** | 48 | Jalons de progression majeurs, gros cumuls et **défis sérieux** (victoire avec contrainte simple ou gros exploit de combat). | Remporter une run, atteindre l'acte IV, 1 000 tués, 10 victoires, 250 ultis, 20 événements, gagner sans joker / consommable / bazar / halte / mutation / mutation néfaste, acte ou gardien sans perdre de PV, série de 3 victoires. |
| **15 pts** | 14 | **Défis d'endgame et hauts faits exigeants** : Souverain du Vide, contraintes sur l'acte IV, défis de maîtrise extrêmes ou longs cumuls de collection. | Vaincre le Souverain du Vide, Acte IV sans joker / sans mutation néfaste / mono-lignée, Acte III sans perdre de PV, gagner avec 5+ mutations néfastes / ≤ 8 cartes / 1 PV, profondeur 5+, 100 runs, 25 victoires, 5 000 tués, Bestiaire complet. |
| **20 pts** | 4 | **Exploits ultimes** (sommet du jeu, cumul de contraintes ou complétion totale). | Profondeur 8, Pureté absolue (sans joker ni consommable ni mutation), Souverain du Vide en profondeur 5+, Arbre complet (gagner avec toutes les lignées). |

**Règle pour tout nouveau succès** :
- Par défaut, un nouveau succès de série (nouvelle lignée, nouveau gardien, effet, événement) vaut **5 pts**.
- N'attribuer **10 / 15 / 20 pts** qu'à des défis uniques ou des méta-succès transverses, en gardant une marge confortable sous le plafond des 2 000 points.

## Liste complète

| # | ID jeu | Ressource Android | Nom FR | Description FR | Nom EN | Description EN | Points | Icône |
|---|---|---|---|---|---|---|---|---|
| 1 | `family:collision` | `ach_family_collision` | Reliques de Collision | Tuer un ennemi par collision. | Collision relics | Kill an enemy with a collision. | 5 | `family_collision.png` |
| 2 | `family:discord` | `ach_family_discord` | Reliques de Discorde | Faire tuer un ennemi par un autre. | Discord relics | Make an enemy kill another. | 5 | `family_discord.png` |
| 3 | `door:rift` | `ach_door_rift` | Trous de ver | Précipiter 3 ennemis dans le vide en une run. | Wormholes | Hurl 3 enemies into the void in one run. | 5 | `door_rift.png` |
| 4 | `event:more` | `ach_event_more` | Nouveaux événements | Utiliser 3 consommables en une run. | New events | Use 3 consumables in one run. | 5 | `event_more.png` |
| 5 | `feat:firstblood` | `ach_feat_firstblood` | Premier sang | Tuer un ennemi. | First blood | Kill an enemy. | 5 | `feat_firstblood.png` |
| 6 | `feat:butcher` | `ach_feat_butcher` | Boucher du vide | Tuer 50 ennemis en une run. | Void butcher | Kill 50 enemies in one run. | 5 | `feat_butcher.png` |
| 7 | `feat:massacre` | `ach_feat_massacre` | Hécatombe | Tuer 100 ennemis en une run. | Hecatomb | Kill 100 enemies in one run. | 10 | `feat_massacre.png` |
| 8 | `feat:hunter` | `ach_feat_hunter` | Chasseur d'élites | Vaincre 3 élites en une run. | Elite hunter | Defeat 3 elites in one run. | 5 | `feat_hunter.png` |
| 9 | `feat:guardian` | `ach_feat_guardian` | Briseur de gardiens | Vaincre un gardien. | Guardian breaker | Defeat a guardian. | 5 | `feat_guardian.png` |
| 10 | `feat:third` | `ach_feat_third` | Troisième cercle | Atteindre l'acte 3. | Third circle | Reach act 3. | 5 | `feat_third.png` |
| 11 | `feat:victory` | `ach_feat_victory` | Au-delà du voile | Remporter une run. | Beyond the veil | Win a run. | 10 | `feat_victory.png` |
| 12 | `feat:untouched` | `ach_feat_untouched` | Intouchable | Gagner 5 combats sans perdre de PV en une run. | Untouchable | Win 5 fights without losing HP in one run. | 10 | `feat_untouched.png` |
| 13 | `feat:frenzy` | `ach_feat_frenzy` | Frénésie | Jouer 6 cartes en un seul tour. | Frenzy | Play 6 cards in a single turn. | 5 | `feat_frenzy.png` |
| 14 | `feat:trance` | `ach_feat_trance` | Transe | Jouer 9 cartes en un seul tour. | Trance | Play 9 cards in a single turn. | 10 | `feat_trance.png` |
| 15 | `feat:abyss` | `ach_feat_abyss` | Gouffre affamé | Précipiter 10 ennemis dans le vide en une run. | Hungry chasm | Hurl 10 enemies into the void in one run. | 10 | `feat_abyss.png` |
| 16 | `feat:ram` | `ach_feat_ram` | Bélier | Tuer 8 ennemis par collision en une run. | Battering ram | Kill 8 enemies with collisions in one run. | 10 | `feat_ram.png` |
| 17 | `feat:puppeteer` | `ach_feat_puppeteer` | Marionnettiste | Faire tuer 5 ennemis par d'autres en une run. | Puppeteer | Make enemies kill 5 others in one run. | 10 | `feat_puppeteer.png` |
| 18 | `feat:hoarder` | `ach_feat_hoarder` | Thésauriseur | Posséder 300 or. | Hoarder | Hold 300 gold. | 5 | `feat_hoarder.png` |
| 19 | `feat:collector` | `ach_feat_collector` | Reliquaire | Posséder 10 reliques. | Reliquary | Hold 10 relics. | 5 | `feat_collector.png` |
| 20 | `feat:alchemist` | `ach_feat_alchemist` | Alchimiste | Utiliser 8 consommables en une run. | Alchemist | Use 8 consumables in one run. | 5 | `feat_alchemist.png` |
| 21 | `feat:ascetic` | `ach_feat_ascetic` | Ascète | Gagner une run avec 12 cartes ou moins. | Ascetic | Win a run with 12 cards or fewer. | 10 | `feat_ascetic.png` |
| 22 | `feat:edge` | `ach_feat_edge` | Sur le fil | Gagner une run avec 5 PV ou moins. | On the edge | Win a run with 5 HP or less. | 10 | `feat_edge.png` |
| 23 | `feat:sober` | `ach_feat_sober` | Sobriété | Gagner une run sans utiliser de consommable. | Sobriety | Win a run without using a consumable. | 10 | `feat_sober.png` |
| 24 | `feat:pure` | `ach_feat_pure` | Sang pur | Gagner une run avec une seule lignée. | Pure blood | Win a run with a single lineage. | 10 | `feat_pure.png` |
| 25 | `feat:deep` | `ach_feat_deep` | Abysse | Gagner une run en profondeur 3 ou plus. | Abyss | Win a run at depth 3 or more. | 10 | `feat_deep.png` |
| 26 | `feat:veteran` | `ach_feat_veteran` | Vétéran | Terminer 25 runs. | Veteran | Finish 25 runs. | 10 | `feat_veteran.png` |
| 27 | `feat:exterminator` | `ach_feat_exterminator` | Exterminateur | Tuer 1000 ennemis au total. | Exterminator | Kill 1000 enemies in total. | 10 | `feat_exterminator.png` |
| 28 | `feat:act2` | `ach_feat_act2` | Second souffle | Atteindre l'acte 2. | Second wind | Reach act 2. | 5 | `feat_act2.png` |
| 29 | `feat:act4` | `ach_feat_act4` | Au-delà du trône | Atteindre l'acte IV. | Beyond the throne | Reach act IV. | 10 | `feat_act4.png` |
| 30 | `feat:sovereign` | `ach_feat_sovereign` | Régicide | Vaincre le Souverain du Vide. | Regicide | Defeat the Void Sovereign. | 15 | `feat_sovereign.png` |
| 31 | `feat:kills150` | `ach_feat_kills150` | Apocalypse | Tuer 150 ennemis en une run. | Apocalypse | Kill 150 enemies in one run. | 10 | `feat_kills150.png` |
| 32 | `feat:kills250` | `ach_feat_kills250` | Extinction | Tuer 250 ennemis en une run. | Extinction | Kill 250 enemies in one run. | 15 | `feat_kills250.png` |
| 33 | `feat:boss3` | `ach_feat_boss3` | Tueur de gardiens | Vaincre 3 gardiens en une run. | Guardian slayer | Defeat 3 guardians in one run. | 5 | `feat_boss3.png` |
| 34 | `feat:boss5` | `ach_feat_boss5` | Fossoyeur de gardiens | Vaincre 5 gardiens en une run. | Guardian gravedigger | Defeat 5 guardians in one run. | 10 | `feat_boss5.png` |
| 35 | `feat:elite6` | `ach_feat_elite6` | Traqueur | Vaincre 6 élites en une run. | Tracker | Defeat 6 elites in one run. | 5 | `feat_elite6.png` |
| 36 | `feat:elite10` | `ach_feat_elite10` | Fléau des élites | Vaincre 10 élites en une run. | Bane of elites | Defeat 10 elites in one run. | 10 | `feat_elite10.png` |
| 37 | `feat:flawless10` | `ach_feat_flawless10` | Fantôme | Gagner 10 combats sans perdre de PV en une run. | Ghost | Win 10 fights without losing HP in one run. | 10 | `feat_flawless10.png` |
| 38 | `feat:cards12` | `ach_feat_cards12` | Tempête de cartes | Jouer 12 cartes en un seul tour. | Card storm | Play 12 cards in a single turn. | 10 | `feat_cards12.png` |
| 39 | `feat:void20` | `ach_feat_void20` | Horizon des événements | Précipiter 20 ennemis dans le vide en une run. | Event horizon | Hurl 20 enemies into the void in one run. | 10 | `feat_void20.png` |
| 40 | `feat:ram15` | `ach_feat_ram15` | Boulet de canon | Tuer 15 ennemis par collision en une run. | Cannonball | Kill 15 enemies with collisions in one run. | 10 | `feat_ram15.png` |
| 41 | `feat:puppet10` | `ach_feat_puppet10` | Grand marionnettiste | Faire tuer 10 ennemis par d'autres en une run. | Grand puppeteer | Make enemies kill 10 others in one run. | 10 | `feat_puppet10.png` |
| 42 | `feat:gold600` | `ach_feat_gold600` | Trésor de guerre | Posséder 600 or. | War chest | Hold 600 gold. | 5 | `feat_gold600.png` |
| 43 | `feat:gold1000` | `ach_feat_gold1000` | Dragon | Posséder 1000 or. | Dragon | Hold 1000 gold. | 10 | `feat_gold1000.png` |
| 44 | `feat:passives15` | `ach_feat_passives15` | Musée | Posséder 15 passifs. | Museum | Hold 15 passives. | 5 | `feat_passives15.png` |
| 45 | `feat:passives20` | `ach_feat_passives20` | Arche | Posséder 20 passifs. | Ark | Hold 20 passives. | 10 | `feat_passives20.png` |
| 46 | `feat:alchemist15` | `ach_feat_alchemist15` | Distillateur | Utiliser 15 consommables en une run. | Distiller | Use 15 consumables in one run. | 10 | `feat_alchemist15.png` |
| 47 | `feat:deck40` | `ach_feat_deck40` | Bibliothèque | Avoir 40 cartes dans son deck. | Library | Have 40 cards in your deck. | 5 | `feat_deck40.png` |
| 48 | `feat:minimal` | `ach_feat_minimal` | Minimaliste | Gagner une run avec 8 cartes ou moins. | Minimalist | Win a run with 8 cards or fewer. | 15 | `feat_minimal.png` |
| 49 | `feat:pristine` | `ach_feat_pristine` | Sans une rayure | Gagner une run avec tous tes PV. | Not a scratch | Win a run at full HP. | 10 | `feat_pristine.png` |
| 50 | `feat:thread` | `ach_feat_thread` | Un seul fil | Gagner une run avec 1 PV. | A single thread | Win a run with 1 HP. | 15 | `feat_thread.png` |
| 51 | `feat:hull80` | `ach_feat_hull80` | Coque blindée | Atteindre 80 PV max. | Armored hull | Reach 80 max HP. | 5 | `feat_hull80.png` |
| 52 | `feat:hull120` | `ach_feat_hull120` | Forteresse volante | Atteindre 120 PV max. | Flying fortress | Reach 120 max HP. | 10 | `feat_hull120.png` |
| 53 | `feat:dmg2000` | `ach_feat_dmg2000` | Artillerie lourde | Infliger 2000 dégâts en une run. | Heavy artillery | Deal 2000 damage in one run. | 5 | `feat_dmg2000.png` |
| 54 | `feat:dmg5000` | `ach_feat_dmg5000` | Supernova | Infliger 5000 dégâts en une run. | Supernova | Deal 5000 damage in one run. | 10 | `feat_dmg5000.png` |
| 55 | `feat:soak` | `ach_feat_soak` | Punching-ball | Encaisser 300 dégâts en une run et gagner. | Punching bag | Take 300 damage in one run and win. | 10 | `feat_soak.png` |
| 56 | `feat:fights20` | `ach_feat_fights20` | Briscard | Gagner 20 combats en une run. | Old hand | Win 20 fights in one run. | 5 | `feat_fights20.png` |
| 57 | `feat:fights30` | `ach_feat_fights30` | Légende du front | Gagner 30 combats en une run. | Front-line legend | Win 30 fights in one run. | 10 | `feat_fights30.png` |
| 58 | `feat:marathon` | `ach_feat_marathon` | Marathon | Jouer 400 tours en une run. | Marathon | Play 400 turns in one run. | 10 | `feat_marathon.png` |
| 59 | `feat:duo` | `ach_feat_duo` | Duo | Gagner une run avec exactement 2 lignées. | Duo | Win a run with exactly 2 lineages. | 5 | `feat_duo.png` |
| 60 | `feat:trio` | `ach_feat_trio` | Trinité | Gagner une run avec 3 lignées. | Trinity | Win a run with 3 lineages. | 5 | `feat_trio.png` |
| 61 | `feat:depth5` | `ach_feat_depth5` | Fosse abyssale | Gagner une run en profondeur 5 ou plus. | Abyssal trench | Win a run at depth 5 or more. | 15 | `feat_depth5.png` |
| 62 | `feat:depth8` | `ach_feat_depth8` | Fond du gouffre | Gagner une run en profondeur 8. | Rock bottom | Win a run at depth 8. | 20 | `feat_depth8.png` |
| 63 | `feat:runs10` | `ach_feat_runs10` | Habitué | Terminer 10 runs. | Regular | Finish 10 runs. | 5 | `feat_runs10.png` |
| 64 | `feat:runs100` | `ach_feat_runs100` | Obsédé | Terminer 100 runs. | Obsessed | Finish 100 runs. | 15 | `feat_runs100.png` |
| 65 | `feat:wins5` | `ach_feat_wins5` | Conquérant | Remporter 5 runs. | Conqueror | Win 5 runs. | 10 | `feat_wins5.png` |
| 66 | `feat:wins10` | `ach_feat_wins10` | Empereur | Remporter 10 runs. | Emperor | Win 10 runs. | 10 | `feat_wins10.png` |
| 67 | `feat:wins25` | `ach_feat_wins25` | Mythe vivant | Remporter 25 runs. | Living myth | Win 25 runs. | 15 | `feat_wins25.png` |
| 68 | `feat:kills250total` | `ach_feat_kills250total` | Nettoyeur | Tuer 250 ennemis au total. | Cleaner | Kill 250 enemies in total. | 5 | `feat_kills250total.png` |
| 69 | `feat:kills5000` | `ach_feat_kills5000` | Génocide galactique | Tuer 5000 ennemis au total. | Galactic purge | Kill 5000 enemies in total. | 15 | `feat_kills5000.png` |
| 70 | `feat:allguardians` | `ach_feat_allguardians` | Bestiaire complet | Vaincre chaque type de gardien au moins une fois. | Complete bestiary | Defeat every kind of guardian at least once. | 15 | `feat_allguardians.png` |
| 71 | `feat:win:gravitics` | `ach_feat_win_gravitics` | Champion Gravitique | Remporter une run avec la lignée Gravitique. | Gravitics champion | Win a run with the Gravitics lineage. | 5 | `feat_win_gravitics.png` |
| 72 | `feat:win:plasma` | `ach_feat_win_plasma` | Champion Plasma | Remporter une run avec la lignée Plasma. | Plasma champion | Win a run with the Plasma lineage. | 5 | `feat_win_plasma.png` |
| 73 | `feat:win:refraction` | `ach_feat_win_refraction` | Champion Réfraction | Remporter une run avec la lignée Réfraction. | Refraction champion | Win a run with the Refraction lineage. | 5 | `feat_win_refraction.png` |
| 74 | `feat:win:fission` | `ach_feat_win_fission` | Champion Fission | Remporter une run avec la lignée Fission. | Fission champion | Win a run with the Fission lineage. | 5 | `feat_win_fission.png` |
| 75 | `feat:win:chrono` | `ach_feat_win_chrono` | Champion Chrono | Remporter une run avec la lignée Chrono. | Chrono champion | Win a run with the Chrono lineage. | 5 | `feat_win_chrono.png` |
| 76 | `feat:win:psionics` | `ach_feat_win_psionics` | Champion Psionique | Remporter une run avec la lignée Psionique. | Psionics champion | Win a run with the Psionics lineage. | 5 | `feat_win_psionics.png` |
| 77 | `feat:win:predation` | `ach_feat_win_predation` | Champion Prédation | Remporter une run avec la lignée Prédation. | Predation champion | Win a run with the Predation lineage. | 5 | `feat_win_predation.png` |
| 78 | `feat:win:robotics` | `ach_feat_win_robotics` | Champion Robotique | Remporter une run avec la lignée Robotique. | Robotics champion | Win a run with the Robotics lineage. | 5 | `feat_win_robotics.png` |
| 79 | `feat:win:hydraulics` | `ach_feat_win_hydraulics` | Champion Hydraulique | Remporter une run avec la lignée Hydraulique. | Hydraulics champion | Win a run with the Hydraulics lineage. | 5 | `feat_win_hydraulics.png` |
| 80 | `feat:win:biotech` | `ach_feat_win_biotech` | Champion Biotech | Remporter une run avec la lignée Biotech. | Biotech champion | Win a run with the Biotech lineage. | 5 | `feat_win_biotech.png` |
| 81 | `feat:win:hemotech` | `ach_feat_win_hemotech` | Champion Hémotech | Remporter une run avec la lignée Hémotech. | Hemotech champion | Win a run with the Hemotech lineage. | 5 | `feat_win_hemotech.png` |
| 82 | `feat:win:ionics` | `ach_feat_win_ionics` | Champion Ionique | Remporter une run avec la lignée Ionique. | Ionics champion | Win a run with the Ionics lineage. | 5 | `feat_win_ionics.png` |
| 83 | `feat:win:nanites` | `ach_feat_win_nanites` | Champion Nanites | Remporter une run avec la lignée Nanites. | Nanites champion | Win a run with the Nanites lineage. | 5 | `feat_win_nanites.png` |
| 84 | `feat:win:stealth` | `ach_feat_win_stealth` | Champion Furtivité | Remporter une run avec la lignée Furtivité. | Stealth champion | Win a run with the Stealth lineage. | 5 | `feat_win_stealth.png` |
| 85 | `feat:win:frequency` | `ach_feat_win_frequency` | Champion Fréquence | Remporter une run avec la lignée Fréquence. | Frequency champion | Win a run with the Frequency lineage. | 5 | `feat_win_frequency.png` |
| 86 | `feat:win:terraforming` | `ach_feat_win_terraforming` | Champion Terraformation | Remporter une run avec la lignée Terraformation. | Terraforming champion | Win a run with the Terraforming lineage. | 5 | `feat_win_terraforming.png` |
| 87 | `feat:win:quantum` | `ach_feat_win_quantum` | Champion Quantique | Remporter une run avec la lignée Quantique. | Quantum champion | Win a run with the Quantum lineage. | 5 | `feat_win_quantum.png` |
| 88 | `feat:win:ballistics` | `ach_feat_win_ballistics` | Champion Balistique | Remporter une run avec la lignée Balistique. | Ballistics champion | Win a run with the Ballistics lineage. | 5 | `feat_win_ballistics.png` |
| 89 | `feat:win:photonics` | `ach_feat_win_photonics` | Champion Photonique | Remporter une run avec la lignée Photonique. | Photonics champion | Win a run with the Photonics lineage. | 5 | `feat_win_photonics.png` |
| 90 | `feat:win:tectonics` | `ach_feat_win_tectonics` | Champion Tectonique | Remporter une run avec la lignée Tectonique. | Tectonics champion | Win a run with the Tectonics lineage. | 5 | `feat_win_tectonics.png` |
| 91 | `feat:win:cryogenics` | `ach_feat_win_cryogenics` | Champion Cryogénie | Remporter une run avec la lignée Cryogénie. | Cryogenics champion | Win a run with the Cryogenics lineage. | 5 | `feat_win_cryogenics.png` |
| 92 | `feat:guardian:cores` | `ach_feat_guardian_cores` | Trophée : Noyaux | Vaincre le gardien Noyaux. | Trophy: Cores | Defeat the Cores guardian. | 5 | `feat_guardian_cores.png` |
| 93 | `feat:guardian:mirror` | `ach_feat_guardian_mirror` | Trophée : Miroir | Vaincre le gardien Miroir. | Trophy: Mirror | Defeat the Mirror guardian. | 5 | `feat_guardian_mirror.png` |
| 94 | `feat:guardian:back` | `ach_feat_guardian_back` | Trophée : Carapace frontale | Vaincre le gardien Carapace frontale. | Trophy: Front carapace | Defeat the Front carapace guardian. | 5 | `feat_guardian_back.png` |
| 95 | `feat:guardian:cataclysm` | `ach_feat_guardian_cataclysm` | Trophée : Cataclysme | Vaincre le gardien Cataclysme. | Trophy: Cataclysm | Defeat the Cataclysm guardian. | 5 | `feat_guardian_cataclysm.png` |
| 96 | `feat:guardian:devourer` | `ach_feat_guardian_devourer` | Trophée : Dévoreur | Vaincre le gardien Dévoreur. | Trophy: Devourer | Defeat the Devourer guardian. | 5 | `feat_guardian_devourer.png` |
| 97 | `feat:guardian:clockmaker` | `ach_feat_guardian_clockmaker` | Trophée : Horloger | Vaincre le gardien Horloger. | Trophy: Clockmaker | Defeat the Clockmaker guardian. | 5 | `feat_guardian_clockmaker.png` |
| 98 | `feat:guardian:swarm` | `ach_feat_guardian_swarm` | Trophée : Nuée | Vaincre le gardien Nuée. | Trophy: Swarm | Defeat the Swarm guardian. | 5 | `feat_guardian_swarm.png` |
| 99 | `feat:guardian:runekeeper` | `ach_feat_guardian_runekeeper` | Trophée : Gardien des runes | Vaincre le gardien Gardien des runes. | Trophy: Runekeeper | Defeat the Runekeeper guardian. | 5 | `feat_guardian_runekeeper.png` |
| 100 | `feat:guardian:tyrant` | `ach_feat_guardian_tyrant` | Trophée : Tyran des lignées | Vaincre le gardien Tyran des lignées. | Trophy: Tyrant | Defeat the Tyrant guardian. | 5 | `feat_guardian_tyrant.png` |
| 101 | `feat:guardian:collector` | `ach_feat_guardian_collector` | Trophée : Collectionneur | Vaincre le gardien Collectionneur. | Trophy: Collector | Defeat the Collector guardian. | 5 | `feat_guardian_collector.png` |
| 102 | `feat:guardian:lighthouse` | `ach_feat_guardian_lighthouse` | Trophée : Phare | Vaincre le gardien Phare. | Trophy: Lighthouse | Defeat the Lighthouse guardian. | 5 | `feat_guardian_lighthouse.png` |
| 103 | `feat:guardian:twins` | `ach_feat_guardian_twins` | Trophée : Jumeaux | Vaincre le gardien Jumeaux. | Trophy: Twins | Defeat the Twins guardian. | 5 | `feat_guardian_twins.png` |
| 104 | `feat:guardian:abyss` | `ach_feat_guardian_abyss` | Trophée : Abîme | Vaincre le gardien Abîme. | Trophy: Abyss | Defeat the Abyss guardian. | 5 | `feat_guardian_abyss.png` |
| 105 | `feat:act3:gravitics` | `ach_feat_act3_gravitics` | Maître Gravitique | Finir l'acte III avec la lignée Gravitique. La refaire ouvre l'acte IV. | Gravitics master | Finish act III with the Gravitics lineage. Doing it again opens act IV. | 5 | `feat_act3_gravitics.png` |
| 106 | `feat:act3:plasma` | `ach_feat_act3_plasma` | Maître Plasma | Finir l'acte III avec la lignée Plasma. La refaire ouvre l'acte IV. | Plasma master | Finish act III with the Plasma lineage. Doing it again opens act IV. | 5 | `feat_act3_plasma.png` |
| 107 | `feat:act3:refraction` | `ach_feat_act3_refraction` | Maître Réfraction | Finir l'acte III avec la lignée Réfraction. La refaire ouvre l'acte IV. | Refraction master | Finish act III with the Refraction lineage. Doing it again opens act IV. | 5 | `feat_act3_refraction.png` |
| 108 | `feat:act3:fission` | `ach_feat_act3_fission` | Maître Fission | Finir l'acte III avec la lignée Fission. La refaire ouvre l'acte IV. | Fission master | Finish act III with the Fission lineage. Doing it again opens act IV. | 5 | `feat_act3_fission.png` |
| 109 | `feat:act3:chrono` | `ach_feat_act3_chrono` | Maître Chrono | Finir l'acte III avec la lignée Chrono. La refaire ouvre l'acte IV. | Chrono master | Finish act III with the Chrono lineage. Doing it again opens act IV. | 5 | `feat_act3_chrono.png` |
| 110 | `feat:act3:psionics` | `ach_feat_act3_psionics` | Maître Psionique | Finir l'acte III avec la lignée Psionique. La refaire ouvre l'acte IV. | Psionics master | Finish act III with the Psionics lineage. Doing it again opens act IV. | 5 | `feat_act3_psionics.png` |
| 111 | `feat:act3:predation` | `ach_feat_act3_predation` | Maître Prédation | Finir l'acte III avec la lignée Prédation. La refaire ouvre l'acte IV. | Predation master | Finish act III with the Predation lineage. Doing it again opens act IV. | 5 | `feat_act3_predation.png` |
| 112 | `feat:act3:robotics` | `ach_feat_act3_robotics` | Maître Robotique | Finir l'acte III avec la lignée Robotique. La refaire ouvre l'acte IV. | Robotics master | Finish act III with the Robotics lineage. Doing it again opens act IV. | 5 | `feat_act3_robotics.png` |
| 113 | `feat:act3:hydraulics` | `ach_feat_act3_hydraulics` | Maître Hydraulique | Finir l'acte III avec la lignée Hydraulique. La refaire ouvre l'acte IV. | Hydraulics master | Finish act III with the Hydraulics lineage. Doing it again opens act IV. | 5 | `feat_act3_hydraulics.png` |
| 114 | `feat:act3:biotech` | `ach_feat_act3_biotech` | Maître Biotech | Finir l'acte III avec la lignée Biotech. La refaire ouvre l'acte IV. | Biotech master | Finish act III with the Biotech lineage. Doing it again opens act IV. | 5 | `feat_act3_biotech.png` |
| 115 | `feat:act3:hemotech` | `ach_feat_act3_hemotech` | Maître Hémotech | Finir l'acte III avec la lignée Hémotech. La refaire ouvre l'acte IV. | Hemotech master | Finish act III with the Hemotech lineage. Doing it again opens act IV. | 5 | `feat_act3_hemotech.png` |
| 116 | `feat:act3:ionics` | `ach_feat_act3_ionics` | Maître Ionique | Finir l'acte III avec la lignée Ionique. La refaire ouvre l'acte IV. | Ionics master | Finish act III with the Ionics lineage. Doing it again opens act IV. | 5 | `feat_act3_ionics.png` |
| 117 | `feat:act3:nanites` | `ach_feat_act3_nanites` | Maître Nanites | Finir l'acte III avec la lignée Nanites. La refaire ouvre l'acte IV. | Nanites master | Finish act III with the Nanites lineage. Doing it again opens act IV. | 5 | `feat_act3_nanites.png` |
| 118 | `feat:act3:stealth` | `ach_feat_act3_stealth` | Maître Furtivité | Finir l'acte III avec la lignée Furtivité. La refaire ouvre l'acte IV. | Stealth master | Finish act III with the Stealth lineage. Doing it again opens act IV. | 5 | `feat_act3_stealth.png` |
| 119 | `feat:act3:frequency` | `ach_feat_act3_frequency` | Maître Fréquence | Finir l'acte III avec la lignée Fréquence. La refaire ouvre l'acte IV. | Frequency master | Finish act III with the Frequency lineage. Doing it again opens act IV. | 5 | `feat_act3_frequency.png` |
| 120 | `feat:act3:terraforming` | `ach_feat_act3_terraforming` | Maître Terraformation | Finir l'acte III avec la lignée Terraformation. La refaire ouvre l'acte IV. | Terraforming master | Finish act III with the Terraforming lineage. Doing it again opens act IV. | 5 | `feat_act3_terraforming.png` |
| 121 | `feat:act3:quantum` | `ach_feat_act3_quantum` | Maître Quantique | Finir l'acte III avec la lignée Quantique. La refaire ouvre l'acte IV. | Quantum master | Finish act III with the Quantum lineage. Doing it again opens act IV. | 5 | `feat_act3_quantum.png` |
| 122 | `feat:act3:ballistics` | `ach_feat_act3_ballistics` | Maître Balistique | Finir l'acte III avec la lignée Balistique. La refaire ouvre l'acte IV. | Ballistics master | Finish act III with the Ballistics lineage. Doing it again opens act IV. | 5 | `feat_act3_ballistics.png` |
| 123 | `feat:act3:photonics` | `ach_feat_act3_photonics` | Maître Photonique | Finir l'acte III avec la lignée Photonique. La refaire ouvre l'acte IV. | Photonics master | Finish act III with the Photonics lineage. Doing it again opens act IV. | 5 | `feat_act3_photonics.png` |
| 124 | `feat:act3:tectonics` | `ach_feat_act3_tectonics` | Maître Tectonique | Finir l'acte III avec la lignée Tectonique. La refaire ouvre l'acte IV. | Tectonics master | Finish act III with the Tectonics lineage. Doing it again opens act IV. | 5 | `feat_act3_tectonics.png` |
| 125 | `feat:act3:cryogenics` | `ach_feat_act3_cryogenics` | Maître Cryogénie | Finir l'acte III avec la lignée Cryogénie. La refaire ouvre l'acte IV. | Cryogenics master | Finish act III with the Cryogenics lineage. Doing it again opens act IV. | 5 | `feat_act3_cryogenics.png` |
| 126 | `feat:act:nohit` | `ach_feat_act_nohit` | Acte immaculé | Finir un acte sans perdre de PV en combat. | Immaculate act | Finish an act without losing HP in combat. | 10 | `feat_act_nohit.png` |
| 127 | `feat:act3:nohit` | `ach_feat_act3_nohit` | Intangible | Finir l'acte III sans perdre de PV en combat. | Intangible | Finish act III without losing HP in combat. | 15 | `feat_act3_nohit.png` |
| 128 | `feat:act:nojoker` | `ach_feat_act_nojoker` | Sans filet | Finir un acte sans utiliser de joker. | No safety net | Finish an act without using a joker. | 5 | `feat_act_nojoker.png` |
| 129 | `feat:win:nojoker` | `ach_feat_win_nojoker` | Une seule prise | Gagner une run sans utiliser de joker. | One take | Win a run without using a joker. | 10 | `feat_win_nojoker.png` |
| 130 | `feat:act4:nojoker` | `ach_feat_act4_nojoker` | Funambule du vide | Vaincre le Souverain du Vide sans utiliser un seul joker de toute la run. | Void tightrope walker | Defeat the Void Sovereign without using a single joker all run. | 15 | `feat_act4_nojoker.png` |
| 131 | `feat:act2:nobane` | `ach_feat_act2_nobane` | Coque saine | Finir l'acte II sans avoir subi de mutation néfaste. | Sound hull | Finish act II without suffering a harmful mutation. | 5 | `feat_act2_nobane.png` |
| 132 | `feat:win:nobane` | `ach_feat_win_nobane` | Incorruptible | Gagner une run sans subir de mutation néfaste. | Incorruptible | Win a run without suffering a harmful mutation. | 10 | `feat_win_nobane.png` |
| 133 | `feat:act4:nobane` | `ach_feat_act4_nobane` | Âme de cristal | Vaincre le Souverain du Vide sans subir de mutation néfaste de toute la run. | Crystal soul | Defeat the Void Sovereign without suffering a harmful mutation all run. | 15 | `feat_act4_nobane.png` |
| 134 | `feat:act2:nomutation` | `ach_feat_act2_nomutation` | Génome stable | Finir l'acte II sans la moindre mutation. | Stable genome | Finish act II without any mutation. | 5 | `feat_act2_nomutation.png` |
| 135 | `feat:win:nomutation` | `ach_feat_win_nomutation` | Modèle d'usine | Gagner une run sans la moindre mutation. | Factory model | Win a run without any mutation. | 10 | `feat_win_nomutation.png` |
| 136 | `feat:win:banes5` | `ach_feat_win_banes5` | Monstre de foire | Gagner une run avec 5 mutations néfastes ou plus. | Freak show | Win a run with 5 harmful mutations or more. | 15 | `feat_win_banes5.png` |
| 137 | `feat:win:purity` | `ach_feat_win_purity` | Pureté absolue | Gagner une run sans joker ni consommable ni mutation. | Absolute purity | Win a run with no joker and no consumable and no mutation. | 20 | `feat_win_purity.png` |
| 138 | `feat:boss:nohit` | `ach_feat_boss_nohit` | Danse avec le gardien | Vaincre un gardien sans perdre de PV pendant le combat. | Dance with the guardian | Defeat a guardian without losing HP during the fight. | 10 | `feat_boss_nohit.png` |
| 139 | `feat:boss:fast` | `ach_feat_boss_fast` | Exécution sommaire | Vaincre un gardien en 3 tours ou moins. | Summary execution | Defeat a guardian in 3 turns or fewer. | 10 | `feat_boss_fast.png` |
| 140 | `feat:blitz` | `ach_feat_blitz` | Guerre éclair | Gagner un combat en un seul tour. | Blitzkrieg | Win a fight in a single turn. | 5 | `feat_blitz.png` |
| 141 | `feat:burst4` | `ach_feat_burst4` | Quadruplé | Tuer 4 ennemis en un seul tour. | Four of a kind | Kill 4 enemies in a single turn. | 5 | `feat_burst4.png` |
| 142 | `feat:burst6` | `ach_feat_burst6` | Nettoyage par le vide | Tuer 6 ennemis en un seul tour. | Clean sweep | Kill 6 enemies in a single turn. | 10 | `feat_burst6.png` |
| 143 | `feat:nuke150` | `ach_feat_nuke150` | Surpuissance | Infliger 150 dégâts en un seul tour. | Overkill | Deal 150 damage in a single turn. | 5 | `feat_nuke150.png` |
| 144 | `feat:nuke400` | `ach_feat_nuke400` | Extinction de masse | Infliger 400 dégâts en un seul tour. | Mass extinction | Deal 400 damage in a single turn. | 10 | `feat_nuke400.png` |
| 145 | `feat:win:noshop` | `ach_feat_win_noshop` | Autarcie | Gagner une run sans entrer dans un bazar. | Self-sufficient | Win a run without entering a bazaar. | 10 | `feat_win_noshop.png` |
| 146 | `feat:win:norest` | `ach_feat_win_norest` | Insomnie | Gagner une run sans faire de halte. | Insomnia | Win a run without resting. | 10 | `feat_win_norest.png` |
| 147 | `feat:win:passives3` | `ach_feat_win_passives3` | Le strict minimum | Gagner une run avec 3 passifs ou moins. | Bare essentials | Win a run with 3 passives or fewer. | 10 | `feat_win_passives3.png` |
| 148 | `feat:streak3` | `ach_feat_streak3` | Série noire | Gagner 3 runs d'affilée. | Winning streak | Win 3 runs in a row. | 10 | `feat_streak3.png` |
| 149 | `feat:act4:solo` | `ach_feat_act4_solo` | Seul contre le vide | Vaincre le Souverain du Vide avec une seule lignée. | Alone against the void | Defeat the Void Sovereign with a single lineage. | 15 | `feat_act4_solo.png` |
| 150 | `feat:act4:depth5` | `ach_feat_act4_depth5` | Au plus profond du voile | Vaincre le Souverain du Vide en profondeur 5 ou plus. | Deepest beyond the veil | Defeat the Void Sovereign at depth 5 or more. | 20 | `feat_act4_depth5.png` |
| 151 | `feat:win:alllineages` | `ach_feat_win_alllineages` | Arbre complet | Remporter une run avec chacune des lignées. | Complete family tree | Win a run with every single lineage. | 20 | `feat_win_alllineages.png` |
| 152 | `feat:act4:gravitics` | `ach_feat_act4_gravitics` | Souverain Gravitique | Finir l'acte IV avec la lignée Gravitique. | Gravitics sovereign | Finish act IV with the Gravitics lineage. | 5 | `feat_act4_gravitics.png` |
| 153 | `feat:act4:plasma` | `ach_feat_act4_plasma` | Souverain Plasma | Finir l'acte IV avec la lignée Plasma. | Plasma sovereign | Finish act IV with the Plasma lineage. | 5 | `feat_act4_plasma.png` |
| 154 | `feat:act4:refraction` | `ach_feat_act4_refraction` | Souverain Réfraction | Finir l'acte IV avec la lignée Réfraction. | Refraction sovereign | Finish act IV with the Refraction lineage. | 5 | `feat_act4_refraction.png` |
| 155 | `feat:act4:fission` | `ach_feat_act4_fission` | Souverain Fission | Finir l'acte IV avec la lignée Fission. | Fission sovereign | Finish act IV with the Fission lineage. | 5 | `feat_act4_fission.png` |
| 156 | `feat:act4:chrono` | `ach_feat_act4_chrono` | Souverain Chrono | Finir l'acte IV avec la lignée Chrono. | Chrono sovereign | Finish act IV with the Chrono lineage. | 5 | `feat_act4_chrono.png` |
| 157 | `feat:act4:psionics` | `ach_feat_act4_psionics` | Souverain Psionique | Finir l'acte IV avec la lignée Psionique. | Psionics sovereign | Finish act IV with the Psionics lineage. | 5 | `feat_act4_psionics.png` |
| 158 | `feat:act4:predation` | `ach_feat_act4_predation` | Souverain Prédation | Finir l'acte IV avec la lignée Prédation. | Predation sovereign | Finish act IV with the Predation lineage. | 5 | `feat_act4_predation.png` |
| 159 | `feat:act4:robotics` | `ach_feat_act4_robotics` | Souverain Robotique | Finir l'acte IV avec la lignée Robotique. | Robotics sovereign | Finish act IV with the Robotics lineage. | 5 | `feat_act4_robotics.png` |
| 160 | `feat:act4:hydraulics` | `ach_feat_act4_hydraulics` | Souverain Hydraulique | Finir l'acte IV avec la lignée Hydraulique. | Hydraulics sovereign | Finish act IV with the Hydraulics lineage. | 5 | `feat_act4_hydraulics.png` |
| 161 | `feat:act4:biotech` | `ach_feat_act4_biotech` | Souverain Biotech | Finir l'acte IV avec la lignée Biotech. | Biotech sovereign | Finish act IV with the Biotech lineage. | 5 | `feat_act4_biotech.png` |
| 162 | `feat:act4:hemotech` | `ach_feat_act4_hemotech` | Souverain Hémotech | Finir l'acte IV avec la lignée Hémotech. | Hemotech sovereign | Finish act IV with the Hemotech lineage. | 5 | `feat_act4_hemotech.png` |
| 163 | `feat:act4:ionics` | `ach_feat_act4_ionics` | Souverain Ionique | Finir l'acte IV avec la lignée Ionique. | Ionics sovereign | Finish act IV with the Ionics lineage. | 5 | `feat_act4_ionics.png` |
| 164 | `feat:act4:nanites` | `ach_feat_act4_nanites` | Souverain Nanites | Finir l'acte IV avec la lignée Nanites. | Nanites sovereign | Finish act IV with the Nanites lineage. | 5 | `feat_act4_nanites.png` |
| 165 | `feat:act4:stealth` | `ach_feat_act4_stealth` | Souverain Furtivité | Finir l'acte IV avec la lignée Furtivité. | Stealth sovereign | Finish act IV with the Stealth lineage. | 5 | `feat_act4_stealth.png` |
| 166 | `feat:act4:frequency` | `ach_feat_act4_frequency` | Souverain Fréquence | Finir l'acte IV avec la lignée Fréquence. | Frequency sovereign | Finish act IV with the Frequency lineage. | 5 | `feat_act4_frequency.png` |
| 167 | `feat:act4:terraforming` | `ach_feat_act4_terraforming` | Souverain Terraformation | Finir l'acte IV avec la lignée Terraformation. | Terraforming sovereign | Finish act IV with the Terraforming lineage. | 5 | `feat_act4_terraforming.png` |
| 168 | `feat:act4:quantum` | `ach_feat_act4_quantum` | Souverain Quantique | Finir l'acte IV avec la lignée Quantique. | Quantum sovereign | Finish act IV with the Quantum lineage. | 5 | `feat_act4_quantum.png` |
| 169 | `feat:act4:ballistics` | `ach_feat_act4_ballistics` | Souverain Balistique | Finir l'acte IV avec la lignée Balistique. | Ballistics sovereign | Finish act IV with the Ballistics lineage. | 5 | `feat_act4_ballistics.png` |
| 170 | `feat:act4:photonics` | `ach_feat_act4_photonics` | Souverain Photonique | Finir l'acte IV avec la lignée Photonique. | Photonics sovereign | Finish act IV with the Photonics lineage. | 5 | `feat_act4_photonics.png` |
| 171 | `feat:act4:tectonics` | `ach_feat_act4_tectonics` | Souverain Tectonique | Finir l'acte IV avec la lignée Tectonique. | Tectonics sovereign | Finish act IV with the Tectonics lineage. | 5 | `feat_act4_tectonics.png` |
| 172 | `feat:act4:cryogenics` | `ach_feat_act4_cryogenics` | Souverain Cryogénie | Finir l'acte IV avec la lignée Cryogénie. | Cryogenics sovereign | Finish act IV with the Cryogenics lineage. | 5 | `feat_act4_cryogenics.png` |
| 173 | `feat:ulti:gravitics` | `ach_feat_ulti_gravitics` | Gravitique ultime | Lancer 20 fois l'ulti « Singularité » de la lignée Gravitique. | Ultimate Gravitics | Cast the Gravitics lineage ulti "Singularity" 20 times. | 5 | `feat_ulti_gravitics.png` |
| 174 | `feat:ulti:plasma` | `ach_feat_ulti_plasma` | Plasma ultime | Lancer 20 fois l'ulti « Nova solaire » de la lignée Plasma. | Ultimate Plasma | Cast the Plasma lineage ulti "Solar nova" 20 times. | 5 | `feat_ulti_plasma.png` |
| 175 | `feat:ulti:refraction` | `ach_feat_ulti_refraction` | Réfraction ultime | Lancer 20 fois l'ulti « Prisme total » de la lignée Réfraction. | Ultimate Refraction | Cast the Refraction lineage ulti "Total prism" 20 times. | 5 | `feat_ulti_refraction.png` |
| 176 | `feat:ulti:fission` | `ach_feat_ulti_fission` | Fission ultime | Lancer 20 fois l'ulti « Réaction en chaîne » de la lignée Fission. | Ultimate Fission | Cast the Fission lineage ulti "Chain reaction" 20 times. | 5 | `feat_ulti_fission.png` |
| 177 | `feat:ulti:chrono` | `ach_feat_ulti_chrono` | Chrono ultime | Lancer 20 fois l'ulti « Arrêt du temps » de la lignée Chrono. | Ultimate Chrono | Cast the Chrono lineage ulti "Time stop" 20 times. | 5 | `feat_ulti_chrono.png` |
| 178 | `feat:ulti:psionics` | `ach_feat_ulti_psionics` | Psionique ultime | Lancer 20 fois l'ulti « Domination » de la lignée Psionique. | Ultimate Psionics | Cast the Psionics lineage ulti "Domination" 20 times. | 5 | `feat_ulti_psionics.png` |
| 179 | `feat:ulti:predation` | `ach_feat_ulti_predation` | Prédation ultime | Lancer 20 fois l'ulti « Curée » de la lignée Prédation. | Ultimate Predation | Cast the Predation lineage ulti "Feeding frenzy" 20 times. | 5 | `feat_ulti_predation.png` |
| 180 | `feat:ulti:robotics` | `ach_feat_ulti_robotics` | Robotique ultime | Lancer 20 fois l'ulti « Protocole essaim » de la lignée Robotique. | Ultimate Robotics | Cast the Robotics lineage ulti "Swarm protocol" 20 times. | 5 | `feat_ulti_robotics.png` |
| 181 | `feat:ulti:hydraulics` | `ach_feat_ulti_hydraulics` | Hydraulique ultime | Lancer 20 fois l'ulti « Raz-de-marée » de la lignée Hydraulique. | Ultimate Hydraulics | Cast the Hydraulics lineage ulti "Tidal wave" 20 times. | 5 | `feat_ulti_hydraulics.png` |
| 182 | `feat:ulti:biotech` | `ach_feat_ulti_biotech` | Biotech ultime | Lancer 20 fois l'ulti « Floraison » de la lignée Biotech. | Ultimate Biotech | Cast the Biotech lineage ulti "Bloom" 20 times. | 5 | `feat_ulti_biotech.png` |
| 183 | `feat:ulti:hemotech` | `ach_feat_ulti_hemotech` | Hémotech ultime | Lancer 20 fois l'ulti « Hémorragie » de la lignée Hémotech. | Ultimate Hemotech | Cast the Hemotech lineage ulti "Hemorrhage" 20 times. | 5 | `feat_ulti_hemotech.png` |
| 184 | `feat:ulti:ionics` | `ach_feat_ulti_ionics` | Ionique ultime | Lancer 20 fois l'ulti « Tempête ionique » de la lignée Ionique. | Ultimate Ionics | Cast the Ionics lineage ulti "Ion storm" 20 times. | 5 | `feat_ulti_ionics.png` |
| 185 | `feat:ulti:nanites` | `ach_feat_ulti_nanites` | Nanites ultime | Lancer 20 fois l'ulti « Gelée grise » de la lignée Nanites. | Ultimate Nanites | Cast the Nanites lineage ulti "Grey goo" 20 times. | 5 | `feat_ulti_nanites.png` |
| 186 | `feat:ulti:stealth` | `ach_feat_ulti_stealth` | Furtivité ultime | Lancer 20 fois l'ulti « Assassinat » de la lignée Furtivité. | Ultimate Stealth | Cast the Stealth lineage ulti "Assassination" 20 times. | 5 | `feat_ulti_stealth.png` |
| 187 | `feat:ulti:frequency` | `ach_feat_ulti_frequency` | Fréquence ultime | Lancer 20 fois l'ulti « Larsen » de la lignée Fréquence. | Ultimate Frequency | Cast the Frequency lineage ulti "Feedback" 20 times. | 5 | `feat_ulti_frequency.png` |
| 188 | `feat:ulti:terraforming` | `ach_feat_ulti_terraforming` | Terraformation ultime | Lancer 20 fois l'ulti « Cataclysme planétaire » de la lignée Terraformation. | Ultimate Terraforming | Cast the Terraforming lineage ulti "Planetary cataclysm" 20 times. | 5 | `feat_ulti_terraforming.png` |
| 189 | `feat:ulti:quantum` | `ach_feat_ulti_quantum` | Quantique ultime | Lancer 20 fois l'ulti « Effondrement » de la lignée Quantique. | Ultimate Quantum | Cast the Quantum lineage ulti "Collapse" 20 times. | 5 | `feat_ulti_quantum.png` |
| 190 | `feat:ulti:ballistics` | `ach_feat_ulti_ballistics` | Balistique ultime | Lancer 20 fois l'ulti « Barrage orbital » de la lignée Balistique. | Ultimate Ballistics | Cast the Ballistics lineage ulti "Orbital barrage" 20 times. | 5 | `feat_ulti_ballistics.png` |
| 191 | `feat:ulti:photonics` | `ach_feat_ulti_photonics` | Photonique ultime | Lancer 20 fois l'ulti « Supernova » de la lignée Photonique. | Ultimate Photonics | Cast the Photonics lineage ulti "Supernova" 20 times. | 5 | `feat_ulti_photonics.png` |
| 192 | `feat:ulti:tectonics` | `ach_feat_ulti_tectonics` | Tectonique ultime | Lancer 20 fois l'ulti « Faille continentale » de la lignée Tectonique. | Ultimate Tectonics | Cast the Tectonics lineage ulti "Continental rift" 20 times. | 5 | `feat_ulti_tectonics.png` |
| 193 | `feat:ulti:cryogenics` | `ach_feat_ulti_cryogenics` | Cryogénie ultime | Lancer 20 fois l'ulti « Ère glaciaire » de la lignée Cryogénie. | Ultimate Cryogenics | Cast the Cryogenics lineage ulti "Ice age" 20 times. | 5 | `feat_ulti_cryogenics.png` |
| 194 | `feat:ultis250` | `ach_feat_ultis250` | Feu d'artifice | Lancer 250 ultis au total. | Fireworks | Cast 250 ultis in total. | 10 | `feat_ultis250.png` |
| 195 | `feat:fx:push` | `ach_feat_fx_push` | Videur du vide | Jouer 200 cartes avec l'effet Repousse. | Void bouncer | Play 200 cards with the Push effect. | 5 | `feat_fx_push.png` |
| 196 | `feat:fx:pull` | `ach_feat_fx_pull` | Viens par ici | Jouer 100 cartes avec l'effet Attire. | Get over here | Play 100 cards with the Pull effect. | 5 | `feat_fx_pull.png` |
| 197 | `feat:fx:burn` | `ach_feat_fx_burn` | Pyromane | Jouer 200 cartes avec l'effet Brûlure. | Pyromaniac | Play 200 cards with the Burn effect. | 5 | `feat_fx_burn.png` |
| 198 | `feat:fx:fracture` | `ach_feat_fx_fracture` | Casseur d'atomes | Jouer 200 cartes avec l'effet Fracture. | Atom smasher | Play 200 cards with the Fracture effect. | 5 | `feat_fx_fracture.png` |
| 199 | `feat:fx:bleed` | `ach_feat_fx_bleed` | Sangsue | Jouer 150 cartes avec l'effet Saignement. | Leech | Play 150 cards with the Bleed effect. | 5 | `feat_fx_bleed.png` |
| 200 | `feat:fx:chill` | `ach_feat_fx_chill` | Blizzard | Jouer 300 cartes avec l'effet Givre. | Blizzard | Play 300 cards with the Frost effect. | 5 | `feat_fx_chill.png` |
| 201 | `feat:fx:acid` | `ach_feat_fx_acid` | Rouille | Jouer 200 cartes avec l'effet Corrosion. | Rust | Play 200 cards with the Corrode effect. | 5 | `feat_fx_acid.png` |
| 202 | `feat:fx:stun` | `ach_feat_fx_stun` | Anesthésiste | Jouer 150 cartes avec l'effet Étourdit. | Anesthetist | Play 150 cards with the Stun effect. | 5 | `feat_fx_stun.png` |
| 203 | `feat:fx:summon` | `ach_feat_fx_summon` | Chef de chantier | Jouer 200 cartes avec l'effet Invoque. | Foreman | Play 200 cards with the Summon effect. | 5 | `feat_fx_summon.png` |
| 204 | `feat:fx:photon` | `ach_feat_fx_photon` | Opticien | Jouer 100 cartes avec l'effet Rayon. | Optician | Play 100 cards with the Beam effect. | 5 | `feat_fx_photon.png` |
| 205 | `feat:fx:planet` | `ach_feat_fx_planet` | Démiurge | Jouer 100 cartes avec l'effet Planète. | Demiurge | Play 100 cards with the Planet effect. | 5 | `feat_fx_planet.png` |
| 206 | `feat:fx:antimatter` | `ach_feat_fx_antimatter` | Annihilation | Jouer 40 cartes avec l'effet Antimatière. | Annihilation | Play 40 cards with the Antimatter effect. | 5 | `feat_fx_antimatter.png` |
| 207 | `feat:event:altar` | `ach_feat_event_altar` | Dévot du monolithe | Rencontrer 3 fois un monolithe. | Monolith devotee | Encounter a monolith 3 times. | 5 | `feat_event_altar.png` |
| 208 | `feat:event:pool` | `ach_feat_event_pool` | Curiste | Rencontrer 3 fois une cuve. | Spa regular | Encounter a vat 3 times. | 5 | `feat_event_pool.png` |
| 209 | `feat:event:hermit` | `ach_feat_event_hermit` | Confident de l'IA | Rencontrer 3 fois l'IA déchue. | Confidant of the AI | Encounter the Fallen AI 3 times. | 5 | `feat_event_hermit.png` |
| 210 | `feat:event:merchant` | `ach_feat_event_merchant` | Client fidèle | Rencontrer 3 fois un contrebandier. | Loyal customer | Encounter a smuggler 3 times. | 5 | `feat_event_merchant.png` |
| 211 | `feat:event:dice` | `ach_feat_event_dice` | Joueur invétéré | Rencontrer 3 fois un parieur. | Inveterate gambler | Encounter a gambler 3 times. | 5 | `feat_event_dice.png` |
| 212 | `feat:event:oracle` | `ach_feat_event_oracle` | Consultation | Rencontrer 3 fois l'IA oracle. | Consultation | Encounter the oracle AI 3 times. | 5 | `feat_event_oracle.png` |
| 213 | `feat:event:surgeon` | `ach_feat_event_surgeon` | Dossier médical | Rencontrer 3 fois le Médidroïde. | Medical record | Encounter the Med-Droid 3 times. | 5 | `feat_event_surgeon.png` |
| 214 | `feat:event:engraver` | `ach_feat_event_engraver` | Apprenti graveur | Rencontrer 3 fois l'atelier du graveur. | Engraver's apprentice | Encounter the engraver's workshop 3 times. | 5 | `feat_event_engraver.png` |
| 215 | `feat:event:rift` | `ach_feat_event_rift` | Spéléologue | Rencontrer 5 fois un trou de ver instable. | Spelunker | Encounter an unstable wormhole 5 times. | 5 | `feat_event_rift.png` |
| 216 | `feat:event:throne` | `ach_feat_event_throne` | Prétendant au trône | Rencontrer 3 fois le trône du Souverain. | Pretender to the throne | Encounter the Sovereign's throne 3 times. | 5 | `feat_event_throne.png` |
| 217 | `feat:event:arcade` | `ach_feat_event_arcade` | Rat d'arcade | Rencontrer 10 bornes d'arcade. | Arcade rat | Encounter 10 arcade events. | 5 | `feat_event_arcade.png` |
| 218 | `feat:events10` | `ach_feat_events10` | Curieux | Rencontrer 10 événements différents. | Curious | Encounter 10 different events. | 5 | `feat_events10.png` |
| 219 | `feat:events20` | `ach_feat_events20` | Cartographe de l'étrange | Rencontrer 20 événements différents. | Cartographer of the strange | Encounter 20 different events. | 10 | `feat_events20.png` |
