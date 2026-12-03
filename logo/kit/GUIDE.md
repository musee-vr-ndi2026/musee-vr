# Musée 2046 — Guide d'utilisation du logo

## 1. Le logo
- **Idée** : des portes en enfilade. Avancer dans le musée, c'est avancer dans le temps, jusqu'à la lumière du fond.
- **Couleur** : **noir seul** (`#141414`), ou **blanc** sur fond sombre. Pas d'autre couleur.
- **Versions** :

| Version | Fichier | Quand l'utiliser |
|---|---|---|
| Horizontal (principal) | `svg/logo-horizontal.svg` | en-tête du site, documents, diapos |
| Empilé | `svg/logo-empile.svg` | écran d'accueil, affiche, espace carré |
| Symbole seul | `svg/symbole.svg` | avatar, portail VR, décor |
| Symbole petit | `svg/symbole-petit.svg` | **sous 32 px** (favicon, onglet) : traits épaissis |
| Mot seul | `svg/mot-symbole.svg` | quand le symbole est déjà visible à côté |

Chaque fichier existe en `-black` (noir pur `#000`, pour l'impression) et en `-white` (fonds sombres).
Les PNG transparents (1600 px de large) sont dans `png/`.

## 2. Zone de protection
Laisser autour du logo un espace vide au moins égal à **la largeur de l'arche intérieure** (la « lumière » du fond).
Cette zone grandit avec le logo.

## 3. Tailles minimales
| Version | Écran |
|---|---|
| Horizontal | 120 px de large |
| Empilé | 64 px de large |
| Symbole | 32 px ; en dessous, prendre `symbole-petit.svg` (jusqu'à 16 px) |

## 4. Fonds autorisés
- Noir sur blanc, blanc cassé (`#f6f5f2`) ou gris clair.
- Blanc sur noir (`#141414`) ou sur fond sombre.
- Sur une photo ou la scène VR : version blanche sur une zone calme et sombre.

## 5. Typographie
- Le texte du logo est dessiné (tracés) à partir de **Jost** : « MUSÉE » en Medium (500), « 2046 » en Light (300).
  Ne jamais le retaper au clavier.
- Jost est sous licence libre SIL OFL 1.1 (`source/Jost-OFL.txt`) : l'utilisation dans un logo est autorisée.
- Pour le site : titres et texte peuvent rester ceux du site 2D (serif pour les titres, sans-serif système).

## 6. À ne pas faire
Ne pas étirer, écraser ou faire pivoter · ne pas ajouter de couleur, dégradé, ombre ou contour · ne pas changer
l'écart ni les proportions entre le symbole et le texte · ne pas poser le logo sur un fond chargé · ne pas retaper le texte.

## 7. Intégration web
Copier le contenu de `web/` à la racine du site, puis coller dans le `<head>` le code de `web/head-snippet.html`.
Sur GitHub Pages, le site est dans un sous-dossier (`/musee-vr/`) : retirer le `/` au début des chemins
(`href="favicon.ico"` au lieu de `href="/favicon.ico"`), dans le snippet comme dans `site.webmanifest`.

## 8. Fichiers
- `source/` : fichiers maîtres (à modifier en priorité) et licence de la police.
- `svg/`, `png/` : versions prêtes à l'emploi.
- `web/` : favicon (.ico, .svg, PNG 16/32/48), icône Apple, icônes 192/512, manifeste.
- `presentation/` : planche de présentation avec mises en situation (`planche.html`, `planche.png`).
