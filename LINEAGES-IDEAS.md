# Idées de nouvelles lignées

> Les 8 lignées ci-dessous sont implémentées (version simplifiée décrite dans DESIGN.md). La Rouille a été recentrée sur les défenses et les soins pour ne pas doubler la Fracture d'Entropie.

Chaque lignée doit apporter **un mécanisme de plateau propre** (pas seulement des chiffres), **un atout de héros** qui rend la synergie évidente, 3 à 5 effets de cartes, 1 à 3 déclencheurs de reliques et un trait visuel pour le sprite du héros.

## Marée (eau, flux)
- **Mécanique** : les cases *Inondées*. Une unité sur une case inondée glisse d'une case de plus quand elle est poussée, et ses dégâts subis sont augmentés de 1.
- **Effets** : Vague (repousse en ligne tous les ennemis d'une rangée), Inonde (crée une flaque en zone), Ressac (attire tous les ennemis d'une case vers toi), Noyade (dégâts × nombre d'ennemis sur l'eau).
- **Atout** : tu ne glisses jamais ; tes poussées sur l'eau font +2 dégâts de collision.
- **Relique** : « Un ennemi entre dans l'eau : Brûlure retirée, +1 Fracture ».
- **Sprite** : gouttes et vagues sur la cape.

## Sève (plantes, croissance)
- **Mécanique** : les *Graines* plantées sur des cases vides. Chaque fin de tour, une graine pousse (1 → 2 → 3). À maturité elle éclot : ronces (dégâts autour), fruit (soin si tu marches dessus) ou liane (immobilise un ennemi un tour).
- **Effets** : Semer, Arroser (+1 croissance à toutes les graines), Récolter (fait éclore tout de suite), Racines (l'ennemi ne peut pas bouger au prochain tour).
- **Atout** : tes graines poussent deux fois plus vite au premier tour du combat.
- **Relique** : « Une graine éclot : +1 Armure ».
- **Sprite** : feuilles sur les épaules, lianes aux bras.

## Sang (pacte, sacrifice)
- **Mécanique** : la ressource *Sang* : certaines cartes coûtent des PV au lieu de l'énergie. Plus tu es blessé, plus elles frappent fort (seuils à 75 / 50 / 25 % PV).
- **Effets** : Saignée (coûte 4 PV, inflige 12), Hémorragie (statut : l'ennemi perd X PV à chaque mouvement), Transfusion (convertit ton Armure en PV), Rituel (pioche 2 par tranche de 10 PV manquants).
- **Atout** : chaque PV que tu perds pendant ton tour te donne +1 Armure (max 6 par tour).
- **Relique** : « Tu passes sous 50 % PV : +2 Énergie (1 fois par combat) ».
- **Sprite** : marques rouges, bandages.

## Tonnerre (chaînes, énergie)
- **Mécanique** : la *Charge électrique* : chaque carte Tonnerre jouée ajoute 1 charge ; à 3 charges, ton prochain sort se propage en chaîne aux ennemis adjacents à la cible.
- **Effets** : Arc électrique (rebondit sur X ennemis), Surtension (double tes charges), Paratonnerre (crée une case qui attire les éclairs ennemis), Décharge (consomme les charges : X dégâts par charge).
- **Atout** : tu commences chaque combat avec 1 charge, et tes chaînes ne touchent jamais tes alliés.
- **Relique** : « Une chaîne touche 3 ennemis ou plus : pioche 1 ».
- **Sprite** : crête électrique, yeux lumineux.

## Rouille (corrosion, armure)
- **Mécanique** : la *Corrosion* : un statut qui retire X Armure à l'ennemi chaque tour et l'empêche d'en gagner. Contre-mesure directe aux gardiens et aux boss à carapace.
- **Effets** : Acide (corrosion en zone), Dissolution (retire toute l'Armure ennemie et inflige ce montant), Oxyde (tes cartes d'Armure deviennent des dégâts contre les ennemis corrodés).
- **Atout** : les ennemis corrodés subissent +2 dégâts de tes attaques.
- **Relique** : « Un ennemi perd toute son Armure : Fracture 2 ».
- **Sprite** : plaques rouillées, coulures.

## Ombre (furtivité, position)
- **Mécanique** : le *Voile* pour le héros : tu peux devenir invisible ; les ennemis attaquent alors ta dernière position connue. Les attaques dans le dos depuis le voile infligent ×2.
- **Effets** : Disparaître, Leurre d'ombre (crée une silhouette qui attire les attaques), Coup de l'ombre (dégâts doublés si l'ennemi ne te voit pas), Fondu (échange avec ton ombre).
- **Atout** : chaque fois qu'un ennemi rate une attaque, tu gagnes 1 Énergie stockée.
- **Relique** : « Tu sors du Voile : +3 Puissance ».
- **Sprite** : silhouette à moitié transparente, capuche.

## Chœur (sons, rythme)
- **Mécanique** : le *Tempo* : jouer des cartes dans l'ordre de leur coût (0, 1, 2…) fait monter une jauge de Tempo ; chaque palier double l'effet suivant.
- **Effets** : Note (effet bonus si le coût suit le tempo), Crescendo (+1 tempo), Silence (étourdit tous les ennemis adjacents mais remet le tempo à zéro), Écho sonore (repousse tout en ligne).
- **Atout** : ton tempo ne retombe pas entre deux tours.
- **Relique** : « Tempo 4 atteint : soigne 5 ».
- **Sprite** : cornes en forme de pavillon, notes flottantes.

## Lune (cycle, phases)
- **Mécanique** : les *Phases* : chaque tour alterne Croissant / Plein / Décroissant / Nouvelle. Les cartes Lune ont un effet différent selon la phase actuelle.
- **Effets** : Marée lunaire (pousse en Plein, attire en Nouvelle), Éclat d'argent (dégâts ×2 en Plein), Éclipse (passe directement en Nouvelle : tous les ennemis perdent leur prochaine attaque à distance).
- **Atout** : tu choisis la phase de départ de chaque combat.
- **Relique** : « Pleine lune : +1 Énergie ».
- **Sprite** : croissant sur le front, halo pâle.

---

### Pistes transverses
- **Combinaisons de deux lignées** : un bonus caché quand un héros possède une paire précise. Exemples : Braise + Marée donne de la vapeur qui aveugle ; Sève + Braise fait brûler les ronces.
- **Lignées « maudites »** à débloquer par des exploits, avec un atout fort et une contrainte (par exemple Sang : pas de soin possible hors repos).
- **Lignée de boss** : chaque boss vaincu pour la première fois débloque un effet de lignée qui reprend sa mécanique (Carapace, Furie…).
