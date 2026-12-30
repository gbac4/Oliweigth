# Journal des versions

Format : une entrée par version publiée sur GitHub Pages. La version s'affiche dans Réglages, tout en bas.

## 3.30.2 — 2026-12-29 (jours passés)
- Un jour déjà noté garde son budget et son nombre de repas : ses calories ne changent plus quand le budget change.
- Jours notés avant la montée du budget : l’app reprend l’ancien budget.
- Progrès compare chaque jour à son propre budget.

## 3.30.1 — 2026-12-29 (calories des menus)
- L’écran Menus montre les calories des portions de la personne, comme Aujourd’hui, pour toutes les semaines. Avant, il montrait la recette de base : le total ne suivait pas le budget.
- Avec 3 ou 4 repas, les repas non prévus ne comptent plus dans le total du jour.

## 3.30.0 — 2026-12-29 (besoins mieux calculés)
- Le budget utilise les équations de 2023 des National Academies, reprises par Santé Canada, pour les femmes et les hommes. L’ancien calcul comptait trop peu l’énergie d’une journée, surtout pour les personnes peu actives.
- Profils déjà en place : le budget monte de 150 kcal par semaine au maximum, pas d’un coup. La montée s’arrête si le poids dépasse de plus de 1 kg celui du départ.
- Le budget reste le même si les pesées montrent qu’il est déjà juste (perte plus lente que prévu, budget déjà baissé, poids stable voulu et tenu).
- Nouvelles inscriptions : nouvelles équations dès le départ.
- Limite connue : avec 3 repas et un budget élevé, les portions sont plafonnées (× 1,6) et les menus restent sous le budget.

## 3.29.1 — 2026-12-29 (question retirée)
- « Personnes à la maison » n’est plus demandé : la réponse ne changeait rien dans l’app. Les réponses déjà données sont gardées.

## 3.29.0 — 2026-12-29 (lait tiré)
- Le lait tiré compte comme le lait donné au sein. Avant, une maman qui donne son lait tiré au biberon pouvait choisir « surtout le biberon » et recevoir +135 kcal au lieu de +540.
- Question plus claire : « Quel lait boit ton bébé ? » (mon lait, au sein ou tiré, ou lait en poudre). « J’allaite » devient « J’allaite ou je tire mon lait ».
- Les personnes en allaitement mixte vérifient leur réponse une seule fois.

## 3.28.0 — 2026-12-28 (kg ou livres, cm ou pieds et pouces)
- Unités au choix dans l’inscription, Mon profil, Pesée et Réglages. Pesées, objectif, graphique et alertes suivent l’unité choisie. Les aliments restent en grammes.
- Les données restent en kg et en cm : changer d’unité ne modifie jamais une valeur. Le résumé pour Bertrand et l’export CSV restent en kg.
- L’équivalent s’affiche sous la case (« 187 kg = 412 lb »).
- Si la valeur semble tapée dans la mauvaise unité, l’app demande « en kg ou en livres ? », sans bloquer ni commenter.

## 3.27.1 — 2026-12-28 (droits d’auteur)
- Mention « © 2026 Bertrand Guehoada. Tous droits réservés. » : fichier LICENSE, README et bas des Réglages.

## 3.27.0 — 2026-12-28 (inscription par pages)
- Bienvenue, puis 7 pages au plus : toi, ton corps, grossesse et bébé, ta santé, ton objectif, tes goûts, ta cuisine. À la fin, « C’est prêt » montre le budget et les sources.
- Une page sans objet est sautée : pas de page bébé pour un homme, pas d’objectif pendant la grossesse ou avec une maladie à faire suivre.
- Étape en cours affichée, bouton Retour (aussi celui du téléphone), réponses gardées si l’app se ferme.
- « Plus tard » sur Tes goûts et Ta cuisine seulement, avec un rappel à partir du lendemain.
- L’accueil dit où vont les réponses, y compris avec la synchronisation.

## 3.26.0 — 2026-12-28 (sécurité santé)
- Antécédents de troubles alimentaires : menus et recettes seulement. Ni calories, ni poids, ni objectif, ni rappel de pesée. Les données déjà notées sont gardées.
- Maladie des reins, ou diabète avec médicaments (ou sans réponse) : poids stable jusqu’à l’accord du médecin ou de la diététiste, à indiquer dans le profil.
- Après un accouchement : aucune perte visée jusqu’à la fin du mois suivant, avec ou sans allaitement.
- Mois de l’accouchement au lieu de « 0 à 6 mois / 7 mois et plus » : les calories du lait suivent l’âge du bébé toutes seules, avec un message.
- Profils existants : l’ancienne réponse est gardée, le mois est demandé une seule fois.
- Contrôle automatique du code avant chaque envoi (tools/avant-envoi.sh).

## 3.25.0 — 2026-12-28 (allaitement : calories du lait et sources)
- Budget en allaitement : l’énergie du lait est comptée avec les tables de 2023, +540 kcal par jour de 0 à 6 mois (avant : +330) et +380 à partir de 7 mois (avant : +400). Avant, la perte pouvait dépasser le rythme prévu.
- Allaitement mixte : 3 choix (surtout le sein, moitié-moitié, surtout le biberon) au lieu d’un seul. « Partiel » devient « surtout le sein » et compte 75 % du supplément au lieu de 50 %.
- Un message annonce une seule fois l’ancien et le nouveau budget aux personnes concernées.
- Réglages : nouvelle page « D’où viennent nos chiffres », qui distingue les sources publiées et les choix de l’app.

## 3.24.0 — 2026-12-28 (sécurité : poids visé et perte trop rapide)
- Poids visé : l’app refuse un poids trop bas pour la taille (IMC sous 18,5) et propose le minimum sain en un geste, à l’inscription, dans Mon profil et dans Réglages. La taille est maintenant demandée.
- Profils existants : un message invite à corriger un poids visé trop bas ou à indiquer sa taille. En attendant, l’app ne vise jamais moins que le minimum sain ; à ce poids, le budget ne prévoit plus de perte.
- Taille écrite en mètres (« 1,65 ») : l’app demande des centimètres au lieu de l’accepter.
- Allaitement : nouveau message plus doux dès 3 semaines de suivi si la perte dépasse 0,5 kg par semaine, soit environ 2 kg par mois (limite de l’Institute of Medicine). L’alerte forte au-dessus de 1 kg par semaine ne change pas.
- Réglages : le message « poids cible refusé » n’est plus caché par « Réglages enregistrés ».

## 3.23.1 — 2026-12-27 (revue sur petit téléphone, 320 px)
- Aujourd’hui : le bouton « Sauté » dépassait de la carte et ne pouvait pas être touché ; les 4 boutons passent sur 2 lignes. Le nom du plat et les calories ne sont plus coupés.
- « Extras » et « Aliment absent ? » : le champ des calories ne faisait que 26 px de large, impossible d’y écrire.
- Progrès : sans poids cible, l’app comptait 0 kg comme objectif (« objectif 0,0 kg », date probable et étapes fausses jusqu’à −40 kg). Elle demande maintenant d’indiquer le poids cible.
- Créer ma recette : menus déroulants plus hauts. Cases à cocher au vert de l’app. Zones à toucher plus grandes (« +3 » dans Courses, volets). « Limite manuelle ci-dessus » (elle est au-dessus du message, pas en dessous).

## 3.23.0 — 2026-12-27 (nouveau style, étape 5 : glisser entre les écrans)
- Glisser le doigt vers la gauche ou la droite passe à l’écran suivant ou précédent, dans l’ordre de la barre du bas. L’écran change quand on lève le doigt, avec une courte animation (aucune si le téléphone demande de réduire les mouvements).
- Dans une page de Réglages, glisser vers la droite ramène à la liste.
- Le geste est ignoré près des bords de l’écran, dans les zones qui défilent de côté et quand le clavier est ouvert. Le jour se change toujours avec ‹ ›, et Menus / Courses / Recettes au toucher.

## 3.22.0 — 2026-12-27 (banque, lot 3 : eru et taro sauce jaune)
- 3 nouveaux plats camerounais tirés des fiches, avec leur photo : eru au bœuf et water fufu (732 kcal), eru au bœuf et fufu de tapioca (732), taro et sauce jaune au bœuf (646). Calories recalculées ingrédient par ingrédient (les fiches affichent 600) ; l’app ajuste ensuite les portions au budget de chaque personne.
- Le kanwa compte maintenant pour « Riche en sel ».

## 3.21.0 — 2026-12-27 (nouveau style, étape 4 : message de la pesée)
- Pesée : un message apparaît juste sous la pesée, seulement quand le poids monte. Une hausse simple : « +0,5 kg en une semaine. Ça arrive (eau, sel, cycle) : regarde la tendance sur 3 à 4 semaines. » Trois hausses de suite, sur au moins 2 semaines : « 3 pesées en hausse. On regarde ensemble ? » avec un bouton pour copier le suivi. Deux kilos ou plus en 8 jours au plus : l’app ne rassure pas, elle demande de se repeser et dit quand appeler un médecin.
- Aucun message quand le poids baisse ou reste stable, pendant une grossesse ou une pause, ni si la dernière pesée a plus de 7 jours.

## 3.20.0 — 2026-12-27 (nouveau style, étape 3 : noms des plats et Courses)
- Renommer un plat : « Renommer ce plat » (crayon) dans un repas ouvert d’Aujourd’hui, dans Menus et dans la fiche d’une recette. Le nouveau nom s’affiche partout (Aujourd’hui, Menus, Courses, Recettes, rappels) et reste d’une semaine à l’autre, même avec de nouveaux menus. Le nom d’origine reste écrit en petit dessous, avec « Remettre le nom d’origine ». Seul le nom change : la recette, les portions et les calories restent les mêmes, et l’app reconnaît toujours le plat (indispensables, plats à assembler, cuissons longues, photo). La recherche des recettes trouve aussi le surnom. Le résumé envoyé à Bertrand liste les surnoms avec leur nom d’origine.
- Menus : « Modifier le texte » devient « Modifier les détails » (le nom se change avec « Renommer ce plat », qui vaut pour toutes les semaines).
- Courses : sous chaque article, le nom des plats qui l’utilisent au lieu des codes (P1, D2…) ; au-delà de 2 plats, « +3 » montre la liste complète sans cocher l’article. Une carte par rayon, un rond à cocher comme dans Aujourd’hui, et « Pas cette semaine » en petit lien à droite (toujours facile à toucher).

## 3.19.2 — 2026-12-27 (Alarmes du soir sur Android)
- Réglages › Alarmes du soir : sur Android, les boutons ne faisaient rien d’utile (ils téléchargeaient un fichier agenda que l’app Google Agenda ne sait pas ouvrir). Ils ouvrent maintenant Google Agenda sur un nouvel événement déjà rempli : titre, heure choisie dans OliWeight, 10 minutes, tous les jours. Il reste à choisir la notification « Au début de l’événement » et à toucher « Enregistrer » ; la page le dit en 3 étapes. Sur iPhone, rien ne change : le fichier s’ouvre dans le Calendrier d’Apple.
- Lien de secours « Télécharger le fichier » pour les autres agendas (Samsung Calendrier, Outlook).
- Les boutons affichent l’heure (« · 20 h ») ; la page rappelle de ne pas recréer un rappel déjà fait, et de le recréer si l’heure change dans OliWeight.
- Textes neutres dans l’agenda (« OliWeight — cuisine fermée · eau ou tisane sans sucre ») : un agenda peut être partagé, donc plus rien sur l’allaitement ni la faim.

## 3.19.1 — 2026-12-27 (nouveau style, étape 2 : Réglages et Synchronisation ; mises à jour fiables)
- Correctif des mises à jour : à la première ouverture après une mise à jour, le téléphone prenait la nouvelle page avec les anciens scripts gardés en cache (dans la bêta 3.19.0, les lignes de Réglages ne répondaient plus jusqu’à la 2e ouverture). Si deux versions sortaient à moins de 10 minutes d’intervalle, il pouvait même rester sur les anciens scripts. Maintenant, la page et ses scripts viennent toujours de la même version ; la nouvelle version s’installe en arrière-plan avec des fichiers pris sur le serveur, puis l’app se recharge une seule fois (jamais pendant une saisie), revient sur le même écran et affiche « OliWeight est à jour (version …) ». Les mises à jour sont aussi cherchées quand on revient dans l’app depuis les apps récentes (au plus toutes les 30 minutes).
- Réglages devient une liste en 4 groupes : Mon profil, Objectifs et rappels, Suivi et avis, Mes données. Sous chaque ligne, l’essentiel (« Frida · 32 ans · Viser 60 kg », « Pesée le jeudi · cuisine fermée à 21 h · eau 2 000 ml », « Connectée · dernier envoi aujourd’hui à 9 h 12 »). Toucher une ligne ouvre sa page ; « ‹ Réglages » ou le bouton Retour du téléphone ramène à la liste.
- Synchronisation connectée : plus de champs à l’écran. On voit « Connectée », l’espace privé, le dernier envoi et la dernière vérification des menus, avec « Synchroniser maintenant » et « Changer la clé » (les champs reviennent seulement à ce moment-là).
- Synchronisation en panne (rien n’est passé depuis 3 jours) : une alerte dit ce qui se passe et quoi faire. Clé expirée : demander une nouvelle clé à Bertrand, la coller, « Enregistrer et tester » (seul le champ de la clé s’affiche). Sans connexion, espace introuvable : les étapes changent selon le cas. Un bandeau « Réparer » apparaît aussi sur Aujourd’hui.
- Le rappel « Pas de sauvegarde depuis plus de 7 jours » ne s’affiche plus quand la synchronisation est active : le suivi part déjà tout seul. Le texte en bas de Réglages le dit aussi.
- Aujourd’hui : après « + Eau », un message montre le total (« 0,5 L sur 2 L aujourd’hui », « Objectif d’eau atteint ») avec « Annuler » pour un appui de trop. Même chose pour « + Tétée ». L’eau s’affiche au centilitre près (0,75 L au lieu de 0,8 L), le même chiffre dans le cercle, le volet et le message.
- Plus d’émojis dans les pages de Réglages.

## 3.18.0 — 2026-12-27 (nouveau style, étape 1 : Aujourd’hui, Menus, Recettes)
- Nouvelles couleurs : fond ivoire, cartes blanches, vert sauge pour l’information, vert forêt pour les actions, sable pour ce qui demande ton attention. Police du téléphone, grands titres plus légers, titres de section en petites étiquettes vertes. Le mode sombre suit.
- Icônes au trait dans la barre du bas et dans les bandeaux d’Aujourd’hui (plus d’émojis). La Pesée garde sa balance, dessinée au trait. Boutons arrondis.
- Aujourd’hui : chaque repas a sa vignette (ta photo, sinon celle de la banque, sinon une icône neutre). Le rond à gauche se coche d’un point vert. « Puis-je manger ça ? », « Extras », « Eau, pas et sommeil »… forment une seule liste.
- Menus : chaque jour s’affiche en une ligne (vignette, jour et date, plat du souper, calories). Dans un jour ouvert, chaque plat a son nom en clair, sans code ; la grande photo reste dans Aujourd’hui et Recettes, pour une liste plus légère.
- Recettes : recherche arrondie, filtres en pastilles (Moment, Cuisine, Budget, Préparation), petite case fine pour « compatibles avec mon profil », vignette sur chaque recette. Le titre de l’écran suit l’onglet (Menus, Courses, Recettes).
- Sur tablette ou ordinateur, l’app reste une colonne centrée de la largeur d’un téléphone.

## 3.17.1 — 2026-12-26 (cases « Santé » plus fines)
- Profil et premier lancement : les cases « Santé » étaient énormes (la règle des champs de texte les étirait sur toute la puce, la case au-dessus du texte). Elles deviennent des puces fines : petit rond à gauche du texte ; touché, un point vert apparaît dans le rond et le contour de la puce passe au vert. On peut toujours en cocher plusieurs. Même style pour « Pourquoi partiel ? ».

## 3.17.0 — 2026-12-26 (banque, lot 2 : recettes et photos de la testeuse 1)
- 14 nouvelles recettes tirées des fiches de la testeuse 1, visibles par toutes. Petits-déjeuners : pancakes brownie protéinés (396 kcal), tartines cottage, avocat et petits fruits (487), crêpes protéinées Flourish aux œufs (415). Collations : gâteau skyr et fruits rouges (202), brownie fondant protéiné (195, avec la version 5 parts à préparer d’avance), moelleux au cacao et fruits rouges (229), œufs durs, banane et yogourt grec (248), mini-crêpes banane et œuf (175). Dîners et soupers : koki et plantain mûr bouilli (567), garba (tilapia grillé, attiéké et crudités, 587), saumon épicé, riz et légumes sautés (406), saumon rôti au four, pommes de terre et légumes (443), gésiers de poulet aux épinards et pomme de terre au four (470), bœuf haché, patate douce rôtie et sauce yogourt (433).
- Calories recalculées ingrédient par ingrédient (Fichier canadien sur les éléments nutritifs) à partir des quantités des fiches ; comme pour tous les plats, l’app ajuste ensuite les portions au budget de chaque personne.
- Photos des plats : chaque nouvelle recette a sa photo (sauf les gésiers), et 4 recettes déjà dans l’app aussi (omelette aux légumes, salade + sardines + œuf, tartines avocat-œuf, yaourt grec et petits fruits). Environ 40 Ko par photo, téléchargée seulement quand on l’affiche, puis gardée pour le mode hors ligne. Une photo prise par la personne passe toujours en premier.
- Repères : la farine de blé compte maintenant pour « Gluten » et le cube d’assaisonnement pour « Riche en sel ».

## 3.16.0 — 2026-12-14 (répéter un plat ou une journée)
- Menus : « Répéter ce plat… » sur chaque plat et « Répéter cette journée… » sur chaque jour. On coche les jours de la semaine (les jours passés et les repas notés sont grisés), on lit le résumé, on valide. « Annuler la répétition » remet les plats d’origine.
- Même portion chaque jour pour un plat répété (boîtes identiques) : les autres repas du jour s’ajustent. Le total prévu reste sous l’objectif de chaque jour.
- « Ma semaine type » prévient sans bloquer ; une journée entière répétée 2 semaines de suite fait proposer de varier.
- Conservation (Santé Canada : 3 à 4 jours au réfrigérateur) : la veille et le jour du premier repas, Aujourd’hui affiche les quantités totales à cuisiner et les portions à congeler ; la veille d’une portion congelée, un rappel pour la sortir. Les salades et plats aux œufs sont « à assembler le jour même » (docs/CONSERVATION.md).
- Les jours répétés forment un bloc : « Pas cette semaine » les adapte d’un seul coup ; un jour changé à la main sort seul du bloc.

## Documentation — 2026-12-14
- Adresse de l'app corrigée dans la documentation : `https://gbac4.github.io/Oliweigth/` (O majuscule, « th »). L'adresse en minuscules renvoie une erreur 404 ; elle était dans le courriel d'accueil envoyé à une nouvelle testeuse.
- Nouveau modèle `docs/ACCUEIL-testeuse.md` (courriel d'accueil, adresse correcte), relié à la procédure « Ajouter un testeur » du RUNBOOK.

## 3.15.0 — 2026-12-13 (porc)
- 4 plats au porc dans la banque, tous au filet ou à la longe maigre (pas de côtes, de poitrine ni de charcuterie), cuits à 71 °C à cœur : filet grillé, quinoa et légumes rôtis (475 kcal) ; filet grillé, plantain vapeur et salade (450) ; porc au four sauce tomate + riz (486) ; porc au four sauce oignons + riz (490).
- Correctif « Ma semaine type » : avec « environ 1 fois par mois », un plat cuisiné pour 2 jours comptait comme 1 seul repas et pouvait donner 2 repas de porc dans la semaine. Il compte maintenant 2. (Le défaut ne se voyait pas : il n'y avait aucun plat au porc.)
- Le porc reste limité par « Ma semaine type » (1 fois par semaine au plus par défaut) et exclu pour les personnes qui ont « porc » dans leur profil.

## 3.14.0 — 2026-12-12 (la semaine s'adapte aux courses)
- Liste de courses : bouton « Pas cette semaine » sur chaque ingrédient. Les repas à venir qui en ont besoin sont remplacés, après un résumé à valider. « Je l’aurai finalement » remet les plats d’origine.
- Un plat change seulement si un ingrédient indispensable manque (liste plat par plat dans docs/INDISPENSABLES.md) : sans céleri, la sauce gombo reste.
- Remplacement, dans l’ordre : une variante du même plat (thon → sardine, manioc → plantain), sinon un plat de la banque de la même famille (poisson → poisson) et de la même cuisine (ndolé → okok), pas déjà dans la semaine. Aucun plat inventé.
- Jamais touchés : les jours passés et les repas déjà notés. Un plat cuisiné pour 2 jours change sur les 2 jours. Si un minimum de « Ma semaine type » n’est plus atteint, l’app prévient sans bloquer.
- Du vendredi au dimanche, un bandeau propose de préparer les courses de la semaine prochaine.
- Liste de courses : un même ingrédient écrit de plusieurs façons n’a plus qu’une ligne (concombre/concombres, riz/riz basmati, thon au naturel/thon pâle en conserve…).
- Recettes : les plats du lot 1 ont maintenant leur cuisine (camerounaise, canadienne, du monde) pour les filtres.

## 3.13.0 — 2026-12-06 (gombo en sauce, menus refaits)
- « Poulet grillé, gombo sauté + pommes de terre » retiré : le gombo se mange en sauce, avec de la viande ou des crevettes et du couscous de maïs. Remplacé par « Sauce gombo aux crevettes + couscous de maïs » (499 kcal) et « Sauce gombo au bœuf maigre + couscous de maïs » (498 kcal), y compris dans la semaine en cours et les semaines prévues, sauf si le plat avait été modifié.
- Menus refaits une fois pour tout le monde à partir de lundi prochain, pour intégrer les nouvelles recettes. La semaine en cours ne change pas. Les personnes qui suivaient un cycle importé passent aux menus créés par l'app. Les changements faits à la main dans les semaines à venir sont remplacés.

## 3.12.5 — 2026-12-02 (whey en grammes)
- « Whey + fruit » : « 1 dose » remplacé par « 1 mesure de 30 g (environ 120 kcal) dans 250 ml d’eau + 1 fruit moyen ». Les doses varient de 22 à 44 g selon les marques : la portion est maintenant vérifiable. Dans du lait : +105 kcal à noter en extra. Total compté inchangé (200 kcal). Mis à jour aussi dans la semaine en cours et les semaines prévues.

## 3.12.4 — 2026-12-02 (sécurité : perte trop rapide en allaitement)
- Nouvelle alerte en tête de l'écran Aujourd'hui : en allaitement, dès 14 jours de suivi, si la tendance des 2 dernières semaines dépasse 1 kg par semaine (le double du maximum de 0,5 kg), l'app le dit, rappelle que le lait peut baisser, conseille un médecin ou une consultante en lactation et propose +150 kcal par jour (« Oui » ou « Plus tard », rappel 7 jours après). Au maximum d'ajustement (+300), seul le conseil professionnel reste.
- Pourquoi : la vérification habituelle ignore les 14 premiers jours puis attend 21 jours de pesées ; une perte trop rapide n'était signalée qu'après environ 5 semaines (cas réel observé chez une testeuse).

## 3.12.3 — 2026-12-02 (portions sous la limite)
- Correctif : le total prévu du jour pouvait dépasser la limite (ex. 1 980 prévues pour 1 940) alors que la personne suivait exactement les portions. Le facteur de portion était arrondi au 0,05 le plus proche, parfois vers le haut, et ignoré entre 0,95 et 1,05. Il est maintenant toujours arrondi vers le bas : le prévu reste sous l'objectif du jour.

## 3.12.2 — 2026-12-01 (robustesse au démarrage)
- Une mise à jour des données qui échoue n'empêche plus l'app de s'afficher : l'erreur va dans le diagnostic et la mise à jour est retentée au lancement suivant.
- **Correctif urgent** : en v3.12.0, la mise à jour « banque, lot 1 » plantait chez les utilisatrices réelles (plats cherchés au mauvais endroit) et l'écran Aujourd'hui restait vide. Elle lit maintenant les plats par défaut et vérifie que chacun existe.

## 3.12.0 — 2026-11-30 (banque de recettes, lot 1)
- 13 plats ajoutés à la banque commune, d'après les cartes de recettes de la testeuse 1 (quantités écrites, calories recalculées avec la base d'aliments) : porridge protéiné aux bleuets ; poivron farci au thon ou à la sardine, pomme rôtie façon crumble, verrine thon-concombre, boisson lattée protéinée (15 saveurs dans une seule fiche) ; poulet grillé riz basmati salade, salade composée au poulet, mets de pistache et bobolo, ndolé (plantain ou manioc), nkui poulet couscous de maïs, sauce gombo aux crevettes.
- Sauce gombo au bœuf (S-C) remplacée par la version mesurée de la carte (120 g de bœuf, 120 g de couscous, 1 c. à thé d'huile : 498 kcal), sauf si la personne l'avait modifiée.
- Tout le monde voit ces plats dans Recettes ; ils entrent dans les menus créés par l'app (semaines à venir).
- Réglages : « Passer aux menus créés par l'app » pour les personnes qui suivent un cycle importé. La semaine en cours, l'historique et les notes ne changent pas.
- Allergies : les écrevisses comptent comme crustacés, la noisette comme noix, les croûtons et craquelins comme gluten, le skyr et le yogourt comme produits laitiers ; la boisson de soya et la noix de coco ne sont plus prises pour du lait ou des noix.

## 3.11.0 — 2026-11-29 (🧮 Puis-je manger ça ?)
- Aujourd'hui › « 🧮 Puis-je manger ça ? » : chercher un ou plusieurs aliments dans la base officielle (Santé Canada + FAO), régler la quantité en grammes ou en mesure maison (1 tasse, 1 morceau…), voir les calories et les protéines.
- Verdict : en extra, ça rentre ou « +X kcal au-dessus » ; meilleur moment = le repas restant le plus proche. Jamais à la place d'un repas principal si c'est moins de la moitié de ses calories ; une collation n'est remplacée que par quelque chose de taille proche (+150 kcal au plus).
- Actions : « Ajouter en extra » (le détail des aliments est gardé) ou « À la place du souper » (repas noté « Remplacé » avec les calories calculées).
- Rappel du poids attendu : cru avant cuisson, sec, ou cuit dans l'assiette.
- Aliment absent : saisie des kcal pour 100 g de l'étiquette (900 au plus).

## 3.10.0 — 2026-11-29 (base d'aliments officielle)
- Nouvelle base d'aliments `data/aliments.json` : 5 894 aliments du Fichier canadien sur les éléments nutritifs (Santé Canada) et 1 028 de la table FAO d'Afrique de l'Ouest 2019, avec calories, protéines, lipides, glucides, fibres et fer pour 100 g, et 15 983 mesures maison (tasse, pièce, tranche). Chargée seulement à la première recherche (≈ 250 Ko compressé), gardée hors ligne.
- Aucun aliment écarté par oubli : tout est gardé sauf les aliments pour bébés (règle écrite). Synonymes courants : macabo → chou caraïbe, ndolé → vernonie, steak → bifteck de bœuf, whey → lactosérum…
- Safou (Dacryodes edulis, 263 kcal/100 g, FAO/USDA 1968) et okok (Gnetum, 103 kcal/100 g, PROTA) ajoutés depuis des sources publiées et citées ; « whey » renvoie à la poudre protéinée (78 g de protéines/100 g), pas à la poudre de lactosérum.
- Recherche classée : l'aliment simple avant les plats qui le contiennent, les abats et les produits aromatisés seulement s'ils sont demandés.
- Construction reproductible : `tools/foods/build_foods.py`, sources et empreintes dans `tools/foods/SOURCES.md`. Pas encore d'écran : la calculatrice (étape suivante) s'en servira.

## 3.9.0 — 2026-11-26 (changer les menus de la semaine)
- Menus : « Changer de plat » sur chaque repas des jours à venir (semaine en cours et suivantes) : plats équivalents ou « Mes recettes ». Les calories, l'écran Aujourd'hui et la liste de courses suivent. Avec la cuisine pour 2 jours, le jour voisin qui a le même plat change aussi. Demande d'un testeur.
- Aujourd'hui : « Pas aujourd'hui ? Échanger avec un autre jour » : le repas est échangé avec celui d'un jour suivant de la semaine (pas pour un « je n'aime pas », pour un « pas envie aujourd'hui »).
- La modification libre du texte d'un repas reste possible, repliée, avec l'avertissement « les calories ne changent pas ».
- « Annuler les échanges » retire aussi les changements de plat. Jours passés et repas déjà notés : verrouillés.

## 3.8.0 — 2026-11-25 (Ma semaine type)
- Menus › « 🍽️ Ma semaine type » : pour chaque famille (volaille, bœuf, porc, poisson, fruits de mer, légumineuses, œuf), un minimum et un maximum de dîners et soupers par semaine, ou « ≈ 1 fois par mois ». Valeurs conseillées : poisson 2 à 3, volaille 4 au plus, bœuf 2 au plus, porc 1 au plus, fruits de mer 2 au plus, œuf 2 au plus, légumineuses au moins 2. Demande des 4 testeurs (trop de poisson, de sardines et de poulet).
- Le générateur de menus respecte ces règles (menus créés depuis la banque) ; enregistrer refait les menus à partir de lundi prochain. Un cycle publié n'est pas modifié.
- Compteur « Repas principaux de la semaine » en haut des menus, avec ✓ ou ⚠ selon les règles.
- Règles impossibles refusées avec une explication ; conseil quand la cuisine pour 2 jours rend des minimums impairs impossibles.

## Non publié (outillage)
- Le site n'était plus publié depuis la fusion de #43 : 1 200 fichiers d'outillage (`tools/node_modules`) avaient été versionnés par erreur et faisaient planter la construction de GitHub Pages. Fichiers retirés, `.nojekyll` ajouté (le site est servi tel quel, sans transformation), et la CI bloque désormais ce cas.

## 3.7.2 — 2026-11-22 (corrections)
- Bas de l'écran Aujourd'hui : la phrase sur l'allaitement ne s'affiche plus que si le profil allaite (retour d'une testeuse qui n'allaite pas).
- Ajouts rapides (+ Huile, + Sucre/miel…) : chaque ajout se retire seul en le touchant. Avant, seul « Annuler le dernier » existait : pour retirer le premier, il fallait tout défaire.

## 3.7.1 — 2026-11-20 (outillage)
- Contrôle du code (ESLint) dans la CI : une PR est bloquée si un nom est déclaré deux fois dans deux fichiers (comme `SLOT_MOMENT`) ou si un nom est mal tapé. Outil hors de l'app (`tools/`), rien de plus à télécharger sur le téléphone.
- Réglages › « 🩺 Un problème ? » : l'app garde ses 20 dernières erreurs techniques (version, écran, fichier et ligne, message). Le bouton « Copier le diagnostic » les copie pour les envoyer à Bertrand. Aucun poids, repas ni profil dedans.

## 3.7.0 — 2026-11-19
- « Mes recettes » en remplacement (#40) : dans « Changer de plat », une rubrique « Mes recettes » propose toujours ses recettes du même moment, compatibles avec son profil (allergies, santé, refus). Avant, le filtre « calories proches » les cachait presque toujours.
- Choix de la portion : « portion ajustée » aux calories du repas prévu (le total du jour ne bouge pas), ou ½, 1, 1 ½ ou 2 parts de sa marmite (accompagnement habituel compté une fois).
- Rééquilibrage, dans l'ordre : sous 100 kcal d'écart, rien ; s'il reste une collation, l'app propose de la sauter ou de la réduire de moitié (en allaitement, seulement la réduire) ; puis les repas principaux pas encore notés sont allégés de 15 % au plus ; puis étalement sur les 3 jours suivants (100 kcal par jour au plus, jamais sous le minimum) ; le reste est affiché comme non compensé. Jamais de repas principal sauté, jamais de repas déjà noté modifié.
- Retrait du bouton de démonstration « Partir du kpwem standard » dans « Créer ma recette ».
- Correction des étiquettes de plats : un plat au bœuf était étiqueté « œuf », une salade avec de la laitue « produits laitiers ». Une personne qui refusait les œufs ou le lait ne voyait plus ces plats.

## 3.6.1 — 2026-11-19 (outillage)
- Version bêta (#38) : la branche `beta` est publiée sur https://gbac4.github.io/oliweigth-beta/ pour tester avant de mettre en ligne. Données séparées de l'app normale, bandeau « BÊTA ».
- Correction : le service worker ne supprime plus que ses propres caches (avant, il effaçait aussi ceux d'une autre app du même domaine).

## 3.6.0 — 2026-11-19
- Menus (#36) : les semaines sont maintenant créées automatiquement, avec toujours 3 semaines prêtes à l'avance. Avant, les menus étaient créés une seule fois pour 5 semaines, puis la dernière semaine se répétait à l'infini.
- Rotation avec historique : le plat le moins récemment servi passe en premier ; un plat servi dans les 3 dernières semaines (durée réglable) passe après tous les autres ; deux plats principaux de suite n'ont pas la même protéine ; les plats aimés restent favorisés à égalité. La cuisine pour 2 jours reste une répétition voulue. Les allergies et restrictions sont toujours exclues.
- Banque élargie : 6 petits-déjeuners (gruau aux pommes, bouillie de maïs à l'arachide, tartines avocat-œuf, plantain et œufs à la tomate, bol yaourt-avoine, haricots sur pain complet) et 7 collations. Avant : 6 petits-déjeuners et 5 collations, une collation revenait tous les 2 à 3 jours.
- Le cycle publié à la main (première utilisatrice) n'est pas touché.

## 3.5.0 — 2026-11-17
- Objectif (#34), première question du profil : « Perdre du poids » ou « Stabiliser mon poids ». Les profils existants restent sur « Perdre ».
- Stabiliser : budget = tes besoins (sans déficit), zone de ±100 kcal, fourchette de ±1 kg autour de ton poids de référence (affichée dans Progrès). Bandeau si le poids sort de la fourchette ; ajustement proposé (±100 kcal) si la tendance sur 4 semaines dépasse ±0,25 kg par semaine.
- Poids visé atteint en mode « Perdre » : l'app propose de passer en « Stabiliser » (ou de continuer à perdre).

## 3.4.5 — 2026-11-17
- iPhone (#32) : l'app restait sur un jour passé après une pause (« dimanche 15 » affiché le 17). Au retour après plus de 30 minutes ou un autre jour, elle revient toujours à aujourd'hui. Bouton « Aujourd'hui » quand on regarde un autre jour.
- Budget au minimum (#32) : quand le calcul tombe au minimum sûr, la limite était égale au minimum (1 500 / 1 500, zone vide). La limite est maintenant au moins minimum + 150 kcal, avec un message : objectif trop rapide et rythme réaliste en kg par semaine (ou, si les besoins sont sous le minimum, la perte viendra de l'activité).

## 3.4.4 — 2026-11-16
- Correction (#30) : les calories des ingrédients étaient mal reconnues. « Œufs » (avec Œ majuscule) comptait comme un légume (≈ 20 kcal) : retirer les œufs de l'omelette n'enlevait que ≈ 32 kcal au lieu de ≈ 150. « Bœuf » était pris pour des œufs (140 au lieu de 240), « laitue » pour du lait, « maison » pour du maïs. Un aliment refusé écrit « oeufs » bloque maintenant aussi les plats écrits « Œufs ».

## 3.4.3 — 2026-11-14
- Quantités recalculées (#27) : quand la portion du jour n'est pas ×1, le texte du repas affiche directement les quantités ajustées (g et ml au 5 g, tasses et cuillères au ¼, pièces entières). Arrondi vers le bas pour ne pas dépasser, au plus proche si le budget est déjà au minimum ; une tasse suivie de ses grammes suit les grammes. Le menu d'origine reste affiché en petit.
- Correction : le total « prévu » du jour déduit maintenant les ingrédients retirés ou remplacés, même avant de cocher le repas.

## 3.4.2 — 2026-11-13
- Recette maison (#25) : alerte « valeur inhabituelle » à l'enregistrement pour repérer une faute de frappe ou d'unité (moins de 0,4 ou plus de 3,5 kcal par gramme cuit, marmite cuite plus légère que la moitié des ingrédients, part de moins de 100 ou plus de 1 500 kcal). Rien n'est bloqué ni modifié : « Enregistrer quand même ». Un plat riche comme le kpwem ne déclenche rien.

## 3.4.1 — 2026-11-13
- Refaire mes menus (#23) : après un changement de profil (cuisine pour 2 jours, goûts, budget…), un bouton refait les menus à partir du lundi suivant. La semaine en cours et ses courses ne changent pas. Proposé seulement pour les menus créés par l'app, pas pour un cycle publié.

## 3.4.0 — 2026-11-13
- Calories personnalisées (#21), calculées dans le téléphone sans IA : Mifflin-St Jeor (poids de la dernière pesée, taille, âge, sexe) × activité + allaitement (+330 kcal de 0 à 6 mois, +400 ensuite, moitié si partiel) − déficit pour la perte visée (plafonné à 25 % et à 500 kcal en allaitement), jamais sous le minimum. Le détail du calcul s'affiche dans Réglages.
- Ajustement selon la balance : après au moins 3 semaines de pesées (hors 2 premières semaines), l'app compare la perte réelle à la perte visée et propose −100 kcal (trop lent) ou +150 kcal (trop rapide). La personne accepte ou non ; prochaine vérification 3 semaines plus tard.
- Nombre de repas : 3, 4 ou 5 au profil, et changement pour un seul jour dans « Ma journée ». Le total du jour est conservé : les portions des repas gardés sont mises à l'échelle (×0,6 à ×1,6).
- Profil : sexe, âge du bébé, allaitement exclusif ou partiel, repas par jour. Les questions d'allaitement et de grossesse n'apparaissent que pour une femme.
- Correction : sans réponse, l'app ne suppose plus que la personne allaite (le minimum passait à 1 800 kcal pour tout le monde).

## 3.3.0 — 2026-11-13
- Créer ma recette (#19) : dans Menus › Recettes, on entre les ingrédients comme on les met dans la marmite (en grammes ou en unités pratiques : paquet, boîte, c. à soupe…), avec la valeur d'étiquette si on l'a, puis le poids de la marmite cuite ou le nombre de parts. Table d'ingrédients pour 100 g (Santé Canada, FAO), y compris feuilles de manioc, crème de palme, hareng fumé, écrevisses. La recette va dans la banque et se synchronise.
- Calculateur de portion : la recette ne change pas, la portion s'adapte au budget du moment (petit-déjeuner 25 %, dîner et souper 30 %, collation 7,5 %). Deux options avec l'accompagnement choisi : riche en sauce ou riche en féculent, en grammes, en tasses et en fraction de marmite. Modèle « kpwem standard » prêt à ajuster.

## 3.2.0 — 2026-11-13
- Ingrédient absent (#17) : toucher un ingrédient → « Sans » (ses calories sont retirées) ou « Remplacé par… » (équivalent de la même famille, différence de calories). L'anneau, le repas, le résumé et l'analyse utilisent le total ajusté ; l'ingrédient part dans les Manquants. Changer de plat entier devient une option repliée.

## 3.1.0 — 2026-11-13
- Ingrédients manquants (#15) : sur chaque repas, toucher un ingrédient « Je ne l'ai pas » l'ajoute aux Manquants des courses et propose jusqu'à 3 plats équivalents sans cet ingrédient.
- Garde-manger : « J'en ai » / « À acheter » ; les produits de base restent cochés d'une semaine à l'autre, les produits frais repartent à zéro. La liste envoyée ne contient que ce qui est à acheter, manquants en premier.

## 3.0.0 — 2026-11-12
- Nouvelle interface « Aujourd'hui » (propositions A + B) : anneau des calories compact, boutons rapides (+ Eau, + Extra, + Tétée), repas en fil horaire avec coche d'un geste, prochain repas mis en avant, détails dépliables, « Cuisine fermée » à 21 h ; extras, eau, allaitement et humeur repliés.
- Nouveau tableau « Progrès » (proposition C) : 4 indicateurs (poids, rythme, jours complets, date probable), poids avec légende, calories, repas respectés en cases, détails repliés.

## 2.11.0 — 2026-11-12
- Règles selon la situation (#5) : fin d'allaitement (carte Tétées et alerte masquées, plancher 1 500 kcal, perte max 1 % du poids/semaine) ; grossesse ou maladie : mode pause sans déficit.
- Exclusions santé dans la banque et les équivalents : hypertension et reins (sel), diabète (sucres ajoutés), maladie cœliaque (gluten) ; anémie : plats riches en fer favorisés.
- Bandeau « Profil modifié : menus à réviser », effacé à la réception de nouveaux menus.

## 2.10.0 — 2026-11-12
- « Donner mon avis » dans Réglages : note 1-5, écran concerné, commentaire, capture facultative ; envoyé dans le repo privé (feedback/), gardé en attente si hors ligne (#6).

## 2.9.0 — 2026-11-12
- Changer un repas pour un plat équivalent de la banque : même moment, calories à ±15 %, compatible avec le profil (#4). Les crêpes Flourish et les épinards aux crevettes restent proposés.
- La liste de courses de la semaine en cours suit les plats changés.

## 2.8.0 — 2026-11-12
- Banque de recettes (onglet Menus → Recettes) : moment, cuisine, budget, temps, calories, étiquettes (gluten, arachide, poisson, lait…), recherche, filtre « compatible avec mon profil » (#3).
- Nouvelle personne : 5 semaines de menus proposées depuis la banque selon son profil (allergies, refus, maladie cœliaque, goûts, budget, temps, cuisine pour 2 jours).

## 2.7.0 — 2026-11-12
- Profil modifiable dans Réglages (santé, allaitement, grossesse, allergies, goûts, budget, temps, foyer) (#2).
- Écran de premier lancement pour une nouvelle personne ; réservé aux 18 ans et plus ; conseils de validation médicale selon la situation.
- Profil inclus dans le résumé de la semaine.

## 2.6.1 — 2026-11-12
- Valeurs par défaut neutres : un nouveau téléphone n'a plus de poids de départ ni de poids cible pré-remplis (#7).

## 2.6.0 — 2026-11-12
- Remise au propre : `index.html` découpé en `css/app.css` et 13 modules dans `js/` (même comportement).
- Tests automatisés dans `tests/` (17 tests Playwright sur écran mobile) et exécution à chaque pull request (GitHub Actions).
- Correction : l'avertissement « repo PUBLIC » disparaissait aussitôt affiché.
- Documentation : README, CHANGELOG, registre des décisions.

## 2.5.1 — 2026-11-12
- Photo d'un plat similaire (même protéine, même féculent, ≥ 80 % des autres ingrédients).

## 2.5.0 — 2026-11-12
- Photos des plats (appareil photo, 640 px, IndexedDB, envoi dans le repo privé).
- Ajouts rapides sur un repas (huile, féculent, protéine, fruit, sucre).
- Extras hors menu avec 14 aliments chiffrés + saisie libre.

## 2.4.0 — 2026-11-11
- Anneau des calories du jour (mangées / limite, minimum 1 800 kcal) et barres sur 7 jours.
- Limite de calories réglable (plancher 1 800 pendant l'allaitement).

## 2.3.0 — 2026-11-11
- Calories estimées par repas et par jour ; options de remplacement par repas (crêpes Flourish, épinards aux crevettes).
- Menus semaines 2 à 5 révisés (portions augmentées : journées entre 1 800 et 2 090 kcal).

## 2.2.0 — 2026-11-10
- Cycle de 4 semaines de menus, échanges de jours (bloc, jour, souper, dîner), liste de courses par semaine.
- Synchronisation avec le repo GitHub privé (suivi, menus), refus des repos publics.

## 2.1.x — 2026-11-10
- Quantités en tasses et grammes, poids cible, date probable, historique incluant le poids de départ, menus de la semaine suivante, alarme « cuisine fermée » 21 h.

## 2.0.x — 2026-11-09
- Reprise de ZEN sous le nom OliWeight ; migration des données v1 ; liste de courses ; bilan de semaine ; tendance du poids ; résumé complet ; changement de jour automatique ; pouding de chia.
