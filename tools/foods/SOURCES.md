# Sources de la base d'aliments (`data/aliments.json`)

Les fichiers bruts (plus de 20 Mo) ne sont **pas versionnés**. Pour refaire l'extraction à l'identique :

1. Télécharger les sources officielles :
   - **Fichier canadien sur les éléments nutritifs (FCÉN)**, Santé Canada : fichiers CSV de la base complète, page « Fichier canadien sur les éléments nutritifs (FCÉN) » de canada.ca (édition à jour : mises à jour jusqu'en 2026). Droit d'auteur : voir les « Directives entourant le droit d'auteur » du guide de structure du FCÉN.
   - **Table de composition des aliments FAO/INFOODS pour l'Afrique de l'Ouest (WAFCT 2019)** : `WAFCT_2019.xlsx` (site de la FAO, page Food Composition). **Licence : usage non commercial seulement** (copie, redistribution et adaptation permises à des fins non commerciales ; un usage commercial demande une autorisation de la FAO). Voir `docs/RISQUES.md` (R10).
2. Lancer :
   ```
   python3 -I tools/foods/build_foods.py --cnf DOSSIER_CSV_FCEN --wafct WAFCT_2019.xlsx --out data/aliments.json
   ```
3. Vérifier que les empreintes SHA-256 des fichiers correspondent à celles ci-dessous (aussi enregistrées dans `meta.sources` du JSON). Si elles diffèrent, c'est une nouvelle édition : la noter dans `CHANGELOG.md`.

## Fichiers utilisés pour la version actuelle

| Fichier | Source | SHA-256 (début) |
|---|---|---|
| `food_name.csv` | CNF | `ee75a3208e8b79ee…` |
| `nutrient_amount.csv` | CNF | `c53803c72faadbde…` |
| `measure_weight_conversion.csv` | CNF | `9d41fac4ba1471fd…` |
| `measure_name.csv` | CNF | `429cf2e8d4bbd2b7…` |
| `49267542-WAFCT_2019.xlsx` | FAO | `bca8e44f7a41fdd5…` |

## Règles de construction

- On garde **tous** les aliments, sauf les exclusions écrites dans `build_foods.py` (`CNF_EXCLUDED_GROUPS` : aliments pour bébés).
- Valeurs pour 100 g de partie comestible : énergie (kcal), protéines, lipides, glucides, fibres, fer.
- FAO : une valeur entre crochets dans la table est « estimée » ; elle est gardée et marquée (`estimes`).
- Mesures maison (tasse, pièce, tranche) : conversions en grammes du FCÉN (type 6).
- Noms courants absents des tables (macabo, ndolé, whey…) : `synonymes.json`, jamais en renommant un aliment.
- Aliments absents des deux tables : ajoutés seulement depuis une **source publiée et citée** (`ajouts.json`, identifiant `lit:`) : safou (FAO/USDA 1968), okok (PROTA, d'après Leung et al. 1968). Sinon saisie de l'étiquette. Restent sans valeur : fromage blanc 0 % (équivalent le plus proche : fromage cottage), whey isolée (la poudre protéinée de lactosérum du FCÉN, ou l'étiquette de la marque).
