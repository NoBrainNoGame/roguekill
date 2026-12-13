# Succès Google Play : fiche d'import

Dans l'ordre d'affichage conseillé. Icônes : `icons/<fichier>.png` (512×512). Total : 995 points (1000 max).

Après création dans la Play Console : Services de jeux Play > Configuration > Succès > « Obtenir les ressources », puis coller les ID dans `twa/app/src/main/res/values/games-ids.xml` (une chaîne `ach_…` par succès, et `game_services_project_id`).

| # | ID jeu | Ressource Android | Nom FR | Description FR | Nom EN | Description EN | Points | Icône |
|---|---|---|---|---|---|---|---|---|
| 1 | `family:collision` | `ach_family_collision` | Reliques de Collision | Tuer un ennemi par collision. | Collision relics | Kill an enemy with a collision. | 10 | `family_collision.png` |
| 2 | `family:discord` | `ach_family_discord` | Reliques de Discorde | Faire tuer un ennemi par un autre. | Discord relics | Make an enemy kill another. | 15 | `family_discord.png` |
| 3 | `door:rift` | `ach_door_rift` | Trous de ver | Précipiter 3 ennemis dans le vide en une run. | Wormholes | Hurl 3 enemies into the void in one run. | 20 | `door_rift.png` |
| 4 | `event:more` | `ach_event_more` | Nouveaux événements | Utiliser 3 consommables en une run. | New events | Use 3 consumables in one run. | 15 | `event_more.png` |
| 5 | `feat:firstblood` | `ach_feat_firstblood` | Premier sang | Tuer un ennemi. | First blood | Kill an enemy. | 5 | `feat_firstblood.png` |
| 6 | `feat:butcher` | `ach_feat_butcher` | Boucher du vide | Tuer 50 ennemis en une run. | Void butcher | Kill 50 enemies in one run. | 30 | `feat_butcher.png` |
| 7 | `feat:massacre` | `ach_feat_massacre` | Hécatombe | Tuer 100 ennemis en une run. | Hecatomb | Kill 100 enemies in one run. | 50 | `feat_massacre.png` |
| 8 | `feat:hunter` | `ach_feat_hunter` | Chasseur d'élites | Vaincre 3 élites en une run. | Elite hunter | Defeat 3 elites in one run. | 25 | `feat_hunter.png` |
| 9 | `feat:guardian` | `ach_feat_guardian` | Briseur de gardiens | Vaincre un gardien. | Guardian breaker | Defeat a guardian. | 25 | `feat_guardian.png` |
| 10 | `feat:third` | `ach_feat_third` | Troisième cercle | Atteindre l'acte 3. | Third circle | Reach act 3. | 35 | `feat_third.png` |
| 11 | `feat:victory` | `ach_feat_victory` | Au-delà du voile | Remporter une run. | Beyond the veil | Win a run. | 65 | `feat_victory.png` |
| 12 | `feat:untouched` | `ach_feat_untouched` | Intouchable | Gagner 5 combats sans perdre de PV en une run. | Untouchable | Win 5 fights without losing HP in one run. | 50 | `feat_untouched.png` |
| 13 | `feat:frenzy` | `ach_feat_frenzy` | Frénésie | Jouer 6 cartes en un seul tour. | Frenzy | Play 6 cards in a single turn. | 25 | `feat_frenzy.png` |
| 14 | `feat:trance` | `ach_feat_trance` | Transe | Jouer 9 cartes en un seul tour. | Trance | Play 9 cards in a single turn. | 45 | `feat_trance.png` |
| 15 | `feat:abyss` | `ach_feat_abyss` | Gouffre affamé | Précipiter 10 ennemis dans le vide en une run. | Hungry chasm | Hurl 10 enemies into the void in one run. | 45 | `feat_abyss.png` |
| 16 | `feat:ram` | `ach_feat_ram` | Bélier | Tuer 8 ennemis par collision en une run. | Battering ram | Kill 8 enemies with collisions in one run. | 40 | `feat_ram.png` |
| 17 | `feat:puppeteer` | `ach_feat_puppeteer` | Marionnettiste | Faire tuer 5 ennemis par d'autres en une run. | Puppeteer | Make enemies kill 5 others in one run. | 40 | `feat_puppeteer.png` |
| 18 | `feat:hoarder` | `ach_feat_hoarder` | Thésauriseur | Posséder 300 or. | Hoarder | Hold 300 gold. | 25 | `feat_hoarder.png` |
| 19 | `feat:collector` | `ach_feat_collector` | Reliquaire | Posséder 10 reliques. | Reliquary | Hold 10 relics. | 30 | `feat_collector.png` |
| 20 | `feat:alchemist` | `ach_feat_alchemist` | Alchimiste | Utiliser 8 consommables en une run. | Alchemist | Use 8 consumables in one run. | 30 | `feat_alchemist.png` |
| 21 | `feat:ascetic` | `ach_feat_ascetic` | Ascète | Gagner une run avec 12 cartes ou moins. | Ascetic | Win a run with 12 cards or fewer. | 60 | `feat_ascetic.png` |
| 22 | `feat:edge` | `ach_feat_edge` | Sur le fil | Gagner une run avec 5 PV ou moins. | On the edge | Win a run with 5 HP or less. | 55 | `feat_edge.png` |
| 23 | `feat:sober` | `ach_feat_sober` | Sobriété | Gagner une run sans utiliser de consommable. | Sobriety | Win a run without using a consumable. | 50 | `feat_sober.png` |
| 24 | `feat:pure` | `ach_feat_pure` | Sang pur | Gagner une run avec une seule lignée. | Pure blood | Win a run with a single lineage. | 50 | `feat_pure.png` |
| 25 | `feat:deep` | `ach_feat_deep` | Abysse | Gagner une run en profondeur 3 ou plus. | Abyss | Win a run at depth 3 or more. | 70 | `feat_deep.png` |
| 26 | `feat:veteran` | `ach_feat_veteran` | Vétéran | Terminer 25 runs. | Veteran | Finish 25 runs. | 35 | `feat_veteran.png` |
| 27 | `feat:exterminator` | `ach_feat_exterminator` | Exterminateur | Tuer 1000 ennemis au total. | Exterminator | Kill 1000 enemies in total. | 50 | `feat_exterminator.png` |
