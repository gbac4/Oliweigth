# Références et choix de calcul — OliWeight

Chaque règle de l'app, sa valeur, d'où elle vient et où elle est appliquée dans le code.

- ✅ **Référence** : la valeur vient d'une publication publique reconnue.
- ⚠️ **Choix de l'app** : décision prise par nous (en s'inspirant de la pratique), **à faire valider par une diététiste**.

Toute modification d'une valeur ci-dessous passe par une PR qui met ce fichier à jour.

## 1. Budget calorique

| Règle | Valeur | Statut | Source | Code |
|---|---|---|---|---|
| Besoins de la journée | Équations 2023 selon sexe, âge, taille, poids et 4 niveaux d'activité (19 ans et plus) ; erreur moyenne 191 kcal (femmes), 266 (hommes) | ✅ ; ⚠️ à 18 ans | National Academies, *Dietary Reference Intakes for Energy* (2023), tableau S-3 ; Santé Canada, « Équations servant à estimer le besoin énergétique » | `energy.js` `dailyNeeds` |
| Passage aux équations de 2023 | +150 kcal par semaine au maximum, arrêt à +1 kg | ⚠️ | Choix de l'app : éviter un saut de portions | `montee.js` |
| Supplément d'allaitement | +540 kcal (0-6 mois), +380 (7 mois et +) : coût du lait | ✅ | National Academies, *Dietary Reference Intakes for Energy* (2023), chap. 5. La table retire 140 kcal puisées dans les réserves (0-6 mois) ; nous ne les retirons pas, car le déficit les compte déjà. Repère plus élevé : FAO/OMS/UNU 2004 (675 et 460 kcal). Aucune valeur au-delà de 12 mois dans la table : on garde 380 | `energy.js` `MILK_KCAL` |
| Allaitement mixte | 75 % (surtout mon lait), 50 %, 25 % (surtout du lait en poudre) du supplément ; le lait tiré compte comme le lait au sein | ✅ 75 % ; ⚠️ 50 et 25 % | Haisma et al., *Eur J Clin Nutr* 2003 : 603 g de lait/jour en allaitement partiel contre 806 en exclusif, soit 75 %. L'énergie suit la quantité de lait (FAO/OMS/UNU 2004) ; les parts de 50 et 25 % sont déclarées par la personne | `energy.js` `MILK_SHARE` |
| Énergie d'un kg perdu | 7 700 kcal | ✅ | Règle classique ; Hall (NIH) montre qu'elle surestime la perte à long terme, d'où l'ajustement du §3 | `energy.js` `KCAL_PER_KG` |
| Déficit maximal | 25 % des besoins, 500 kcal en allaitement (1 000 sinon) | ⚠️ | Prudence | `energy.js` |
| Grossesse | aucun déficit | ✅ | Santé Canada : la grossesse n'est pas une période de perte de poids | `rules.js` `isPaused` |

## 2. Limites de sécurité

| Règle | Valeur | Statut | Source | Code |
|---|---|---|---|---|
| Plancher en allaitement | 1 800 kcal/jour | ⚠️ | Repère courant en pratique, pas de seuil officiel | `config.js` `KCAL_MIN` |
| Plancher hors allaitement | 1 500 kcal/jour | ⚠️ | Plus prudent que le repère courant (1 200 femmes / 1 500 hommes) | `rules.js` `kcalMin` |
| Perte maximale en allaitement | 0,5 kg/semaine | ⚠️ | S'appuie sur des études où ce rythme n'a pas nui à la croissance du bébé (Lovelady et al., *NEJM* 2000) | `rules.js` `maxLoss` |
| Perte maximale hors allaitement | 1 % du poids, au plus 1 kg/semaine | ⚠️ | Repère courant (0,5 à 1 kg/semaine) | `rules.js` `maxLoss` |
| Poids visé minimum | IMC de 18,5 | ✅ | Seuil d'insuffisance pondérale (OMS ; Santé Canada, lignes directrices pour la classification du poids chez les adultes, 2003). Limite : ce classement n'est pas prévu pour les femmes enceintes ou qui allaitent ; ici il sert seulement de plancher à l'objectif | `rules.js` `healthyMin` |
| Troubles alimentaires | Ni calories ni poids affichés | ⚠️ choix de prudence | *Journal of Eating Disorders* 2024 (s40337-024-01069-x) : suivi du poids et des calories associé au risque, sens du lien non établi | `sante.js` |
| Diabète avec médicaments | Poids stable jusqu'à l'accord d'un professionnel | ⚠️ choix de prudence | Diabète Québec, *Hypoglycémie* : repas sauté ou retardé, médicaments qui stimulent l'insuline ; Diabète Canada, lignes directrices 2018, hypoglycémie | `sante.js` |
| Maladie des reins | Poids stable jusqu'à l'accord d'un professionnel | ⚠️ choix de prudence | NIDDK : diététiste spécialisée ; *American Family Physician*, mars 2025 | `sante.js` |
| Repos après l'accouchement | Jusqu'à la fin du mois suivant | ⚠️ choix de prudence | Lovelady 2000 : programme commencé à 4 semaines ; Institute of Medicine 1991 : après le premier mois | `sante.js` `recentBirth` |
| Zone tolérée au-dessus du budget | +150 kcal | ⚠️ | Choix d'affichage | `kcal.js` `ZONE_MIN` |
| Calories de la marche | non ajoutées au budget | ⚠️ | Les montres surestiment la dépense (Shcherbina et al., 2017) | — |

## 3. Ajustements selon les pesées

| Règle | Valeur | Statut | Code |
|---|---|---|---|
| Tendance | régression sur 28 jours, au moins 3 pesées sur 21 jours | ⚠️ | `energy.js` `weightTrend` |
| Pas d'ajustement | −100 kcal (perte trop lente) / +150 (trop rapide) ; ±100 en stabilisation | ⚠️ | `energy.js` `kcalSuggestion` |
| Fréquence et cumul | au plus toutes les 3 semaines, total ±300 kcal, toujours validé par la personne | ⚠️ | `energy.js` `ADJ_MAX` |
| Perte trop rapide en allaitement | dès 14 jours, tendance sur 14 jours > 1 kg/semaine → alerte + proposition de +150 kcal/jour (rappel après 7 jours) | ⚠️ | `alertes.js` |
| Perte un peu rapide en allaitement | > 0,5 kg/semaine, soit environ 2 kg/mois → message doux + même proposition. Dès 21 jours, 1re semaine ignorée, tendance sur 14 à 21 jours ; silence 3 semaines après un ajustement | ✅ seuil ; ⚠️ durées | `alertes.js` `SOFT_BF_LOSS`. Source du seuil : Institute of Medicine, *Nutrition During Lactation* (1991), chap. 5 : plus de 2 kg/mois après le 1er mois est déconseillé ; soutenu par Lovelady et al., *NEJM* 2000 (essai de 40 femmes en surpoids, 0,5 kg/semaine, 10 semaines) |
| Stabiliser | fourchette ±1 kg ; réaction si la tendance dépasse ±0,25 kg/semaine | ⚠️ | `energy.js`, `rules.js` |

## 4. Repas et portions

| Règle | Valeur | Statut | Code |
|---|---|---|---|
| Répartition par repas (4 repas) | petit-déj. 25 %, collation 10 %, dîner 35 %, souper 30 % | ⚠️ | `energy.js` `SLOT_SHARES` |
| Mise à l'échelle des portions | facteur 0,6 à 1,6, arrondi vers le bas | ⚠️ | `energy.js` `portionFactor`, `scaleText` |
| Plat plus riche choisi | collation réduite d'abord, puis repas suivants −15 % au plus, puis étalé sur 3 jours (100 kcal/jour au plus) ; jamais de repas principal sauté | ⚠️ | `energy.js` `computeRebalance` |
| Protéines (prévu) | 1,3 g/kg en allaitement | ✅ | ANREF (Institute of Medicine) | à venir |
| Protéines hors allaitement (prévu) | 1,0 à 1,2 g/kg | ⚠️ | Au-dessus de l'ANREF (0,8 g/kg), choix pour une période de perte de poids | à venir |

## 4 bis. Ma semaine type (valeurs conseillées, modifiables par la personne)

| Règle | Valeur | Statut | Source | Code |
|---|---|---|---|---|
| Poisson | 2 à 3 repas/semaine | ✅ | Santé Canada : au moins 2 portions de poisson par semaine ; en grossesse et allaitement, choisir des poissons pauvres en mercure | `semaine.js` `SEMAINE_DEFAUT` |
| Légumineuses | au moins 2 repas/semaine | ⚠️ | Dans l'esprit du Guide alimentaire canadien (protéines végétales plus souvent) ; nombre choisi par nous | `semaine.js` |
| Viande rouge (bœuf 2, porc 1 au plus) | 3 repas/semaine au plus | ⚠️ | Repères de santé publique qui conseillent de limiter la viande rouge ; seuil choisi par nous | `semaine.js` |
| Volaille, fruits de mer, œuf | 4, 2, 2 au plus | ⚠️ | Variété (retour des testeurs) | `semaine.js` |

## 5. Valeurs des aliments

| Règle | Statut | Source | Code |
|---|---|---|---|
| Table des aliments pour 100 g | ✅ | Fichier canadien sur les éléments nutritifs (Santé Canada) ; table FAO/INFOODS d'Afrique de l'Ouest 2019 (`data/aliments.json`, 6 922 aliments, construction : `tools/foods/`) | `aliments.js`, `foods.js` `FOODS` |
| Attiéké cuit | ⚠️ | 180 kcal/100 g, valeur retenue au milieu des analyses d'attiéké vendu en Côte d'Ivoire (130 à 205 kcal/100 g selon l'humidité : Yéboué et al., *J. Appl. Biosci.* 2017 ; études de l'attiéké et du garba). Absent du Fichier canadien et de la table FAO d'Afrique de l'Ouest | `config.js` (B13) |
| Water fufu cuit, fufu de tapioca cuit | ⚠️ | 142 kcal/100 g. Water fufu : valeur nigériane « Cassava, white, fermented, sieved, cooked » (70 % d’eau), reprise par fitnigerian.com ; la FAO donne 165 pour la pâte non cuite. Tapioca : 40 g de tapioca sec (FCÉN, 358 kcal/100 g) pour 100 g de pâte cuite = 143 | `config.js` (B18, B19) |
| Calories des plats de la banque | ⚠️ | **Estimations par plat**, pas encore calculées ingrédient par ingrédient (prévu : phase 1, étape 2) | `config.js`, `pantry.js` |
| Ajouts rapides et extras | ⚠️ | Valeurs fixes arrondies ; l'auto-surveillance compte plus que la précision (Burke et al., 2011) | `config.js` `ADDS` |

## 6. Allergies et restrictions

| Règle | Statut | Remarque | Code |
|---|---|---|---|
| Exclusion des plats par mots-clés (arachide, œuf, lait, gluten…) | ⚠️ | Reconnaissance de mots dans le nom et les ingrédients : un ingrédient caché ou mal écrit peut passer. **Ne remplace pas la lecture des étiquettes.** | `recipes.js` `ALLERGY_WORDS`, `TAGS` |

## À faire valider par une diététiste (par ordre de priorité)

1. Planchers : 1 800 kcal en allaitement, 1 500 kcal sinon.
2. Pertes maximales, et seuil de l'alerte forte en allaitement (1 kg/semaine, sans source officielle) : 0,5 kg/semaine en allaitement ; 1 %, au plus 1 kg, sinon.
3. Déficit maximal (25 %, 500 kcal en allaitement) et allaitement partiel compté à moitié.
4. Ajustements selon les pesées : pas de −100 / +150, toutes les 3 semaines, ±300 au total.
5. Rééquilibrage d'un plat plus riche (collation, −15 %, étalement sur 3 jours).
6. Répartition des calories par repas et limites des portions (0,6 à 1,6).
7. Objectif de protéines hors allaitement (1,0 à 1,2 g/kg).
8. Facteurs d'activité et façon de poser la question à la personne.
9. Limites de la détection des allergies et formulation de l'avertissement.

Résultat de la validation : noté dans `docs/DECISIONS.md` (date, professionnelle, valeurs confirmées ou modifiées).
