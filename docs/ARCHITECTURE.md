# Architecture — OliWeight

## Vue d'ensemble

```
            ┌──────────────── Téléphone de la personne ────────────────┐
            │  PWA OliWeight (HTML/CSS/JS, hors ligne, service worker)  │
            │  localStorage : oliweight.v2 (données) · oliweight.sync   │
            │  IndexedDB : photos                                       │
            └───────────────┬───────────────────────────────▲──────────┘
                            │ HTTPS, clé limitée à 1 repo   │ code de l'app
                            ▼                               │
            Repo PRIVÉ de la personne               GitHub Pages
            data/oliweight.json (écrit)             gbac4.github.io/Oliweigth/       ← main
            menus/cycle.json (lu)                   gbac4.github.io/oliweigth-beta   ← beta
            photos/, feedback/
```

Pas de serveur à nous : GitHub sert le code (Pages) et stocke les données (un repo privé par personne).

## Environnements

| Environnement | Source | Adresse | Données |
|---|---|---|---|
| Production | branche `main` du repo `Oliweigth` | **https://gbac4.github.io/Oliweigth/** (O majuscule, « th ») | réelles (repos privés) |
| Bêta | branche `beta` → repo `oliweigth-beta` (workflow `beta.yml`) | gbac4.github.io/oliweigth-beta | **fictives** uniquement |
| Local / CI | branche de PR | serveur de test Playwright | fixtures `tests/fixtures/` |

**Orthographe (source d'erreur, 2026-12-14)** : le repo du code s'appelle `Oliweigth` (O majuscule, « th ») et l'adresse de l'app suit ce nom ; `gbac4.github.io/oliweigth/` en minuscules renvoie une erreur 404. Les repos de données s'écrivent `oliweight-<code>` (minuscules, « ht »). Toujours copier-coller les adresses, ne jamais les retaper. Renommer le repo changerait l'adresse de l'app pour toutes les testeuses : à faire seulement au passage à la version serveur.

Sur la bêta, les clés de stockage, les photos et les caches sont renommés à la construction (`oliweight-beta.*`) pour ne jamais toucher aux données de l'app normale, qui est sur le même domaine.

## Code

Scripts classiques chargés dans l'ordre de `index.html`, sans bundler : chaque fichier expose ses fonctions aux suivants. ESLint (`tools/lint.mjs`) vérifie qu'aucun nom n'est déclaré deux fois.

| Fichier | Rôle |
|---|---|
| `js/diag.js` | journal d'erreurs (chargé en premier) |
| `js/config.js` | version, clés de stockage, repas de base, options |
| `js/cycle.js` | cycle de menus intégré |
| `js/util.js` | dates, formats, échappement HTML, toast |
| `js/store.js` | stockage, reprise des anciennes versions, correctifs de données (`PATCHES`) |
| `js/rules.js` | règles santé (objectif, allaitement, plancher) |
| `js/energy.js` | budget calorique (équations de 2023), portions, rééquilibrage |
| `js/montee.js` | passage par étapes aux équations de 2023 pour les profils déjà en place |
| `js/passe.js` | budget et nombre de repas gardés pour chaque jour noté |
| `js/kcal.js` | calories du jour, zone, repas complets |
| `js/foods.js` · `js/pantry.js` | table des aliments, ingrédients absents |
| `js/recipes.js` · `js/creator.js` | banque de recettes, rotation, « Créer ma recette » |
| `js/menus.js` | semaines à venir, liste de courses |
| `js/today.js` · `js/progress.js` · `js/weights.js` | écrans |
| `js/settings.js` · `js/profile.js` · `js/feedback.js` | réglages, profil, avis |
| `js/sync.js` | synchronisation GitHub |
| `js/app.js` | événements et démarrage |
| `sw.js` | cache hors ligne et mises à jour : la page et ses scripts viennent du même cache (même version) ; une nouvelle version s'installe en arrière-plan avec des fichiers pris sur le serveur, puis l'app se recharge une fois (`reloadForUpdate`, jamais pendant une saisie) |

## Principes

- **Calculs séparés de l'affichage**, couverts par des tests (`tests/`).
- **Une mise à jour ne supprime jamais de données** : les changements de structure passent par `PATCHES`, appliqués une fois et tracés dans `meta.patches`.
- **Légèreté** : 500 lignes au plus par fichier ; la future base d'aliments n'est jamais embarquée entière.
- Décisions et leurs raisons : `docs/DECISIONS.md`.
