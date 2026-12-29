@.claude/conventions.md

# Le front 14-18

## Description

Décors de BD : un front de 3 km sur 2,4 km en 3D, dessiné en noir et blanc et exporté en PNG 1 bit à 300 dpi. Application sœur de `paris-1871`, dont vient le graveur. Village et lignes inventés.

- **Production** : https://supershivas.github.io/front-14-18/
- **Catégorie** : secondaire (choix par défaut, à confirmer par Jérôme).
- **Cible** : mobile et bureau.

## Stack

Vanilla JS (modules ES), aucun build. three.js 0.170.0 dans `vendor/`. GitHub Pages par GitHub Actions, à chaque push sur `main`. Données dans `localStorage` (`front-14-18`).

## Structure

- `js/terrain.js` : relief, cratères, tranchées, routes, tout par formule. `sol(x, z)` en un point, `grille` pour une tuile : les deux doivent donner la même hauteur.
- `js/champ.js` : place tout selon la saison, le moment et le tirage ; range par cases de 50 m.
- `js/objets.js` (`OBJETS`, `A_POSER`) et `js/kit.js` : les objets, bâtis une fois en volume (`out.mesh`), une fois en traits.
- `js/soldats.js` : les hommes ; `POSES` dit où sont les mains et les pieds.
- `js/gravure.js` : scène, finesses selon la distance, barbelés (`out.fil` : jamais deux fils trop serrés), relevé, contours (`lisieres`), herbe (`semer`).
- `js/valeurs.js` : la carte de gris. `js/tailles.js` : hachures et aplats ; `MAINS` : eau-forte, feutre pinceau, marqueur, ligne claire ; `PASSE` et `SENS` règlent le pinceau et le marqueur, d'après les croquis de lescarnets.fr (`carnet` : bords blancs et bancs de touches ; pinceau : Lompoul, lac Rose, pont Faidherbe ; marqueur : le camtar, discussion de bord de mer). `js/meteo.js` : le temps. `js/equipe.js`, `js/ouvrier.js` : calcul réparti.
- `js/plan.js` : la carte vue de dessus. `js/app.js` : la page ; `v.rendu` à faux : esquisse seule, jamais de planche.
- Copies à ne pas éditer : `design-tokens.json`, `css/mobile.css`, `js/app-update.js`, `.claude/conventions.md`.

Matières (`kind`) : 1 mur, 2 vitre ou trou noir, 3 toit, 4 sol, 5 eau, 6 bois, 8 à 10 hommes, 11 feuillage, 12 fumée, 13 acier, 14 toile et sacs, 15 terre projetée (sans contour). Unité : 1 = 5 cm. Français au sud (z positif), Allemands au nord.

## Données

Export JSON : `schemaVersion: 1`, réglages, `cast` (hommes ; `pose` = rang dans `POSES`), `objets`, `gone`, `vues` (cadrages). **Ajouter les nouvelles poses à la fin de `POSES`** : le rang est enregistré.

## Vérifications

Charger en 375 et 1280 px, dessiner un point de vue dans les quatre mains, poser quelqu'un, exporter. Après un changement de `version.json` : `node scripts/stamp-version.mjs`.

## Exceptions aux conventions

- L'interface est toujours sombre (table de travail autour de la planche blanche).
- Une version existe aussi en artefact Claude : `synchro()` et `window.claude` ne servent que là.
