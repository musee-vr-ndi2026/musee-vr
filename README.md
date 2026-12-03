# musee-vr

Musée virtuel en VR – Nuit de l'Info 2026

**Site en ligne :** https://musee-vr-ndi2026.github.io/musee-vr/

- **Site 2D** (page d'accueil) : `index.html` + `site/` (modes clair et sombre). Animations : GSAP, ScrollTrigger, Lenis.
- **Visite 3D / VR** : `vr.html` (bouton « Visite 3D / VR » du site). Fonctionne sur PC (ZQSD + souris),
  téléphone et casque VR (bouton « VR » en bas à droite). Fait avec [A-Frame](https://aframe.io) (WebXR).
- Les deux lisent les mêmes données : `data/periodes.json` et `data/technologies.json`.
- Logo et icônes : `logo/kit/` (voir `logo/kit/GUIDE.md`).

## Lancer en local

Ouvrir `index.html` en double-cliquant ne marche pas (le navigateur bloque le JSON).
Dans le dossier du projet :

```
python -m http.server 8000
```

puis ouvrir http://localhost:8000

Pour tester la VR sans casque : extension Chrome **Immersive Web Emulator**.

## Qui touche à quoi

| Fichier | Rôle | Responsable |
|---|---|---|
| `index.html` | scène, joueur, VR, assemblage | Dev 1 |
| `js/salles.js` | composant `salle` (murs, portes, lumière) | Dev 2 |
| `js/oeuvres.js` | composant `charger-oeuvres` (cadres, cartels, panneaux) | Dev 3 |
| `data/oeuvres.json` | la liste des œuvres | Personne 4 |
| `assets/images/` | images des œuvres (jpg, 1024 px max) | Personne 4 |
| `css/style.css` | interface | Personne 5 |

## Ajouter une œuvre

1. Mettre l'image dans `assets/images/` (domaine public, **1024 px max**, < 500 Ko).
2. Ajouter un bloc dans `data/oeuvres.json` :

```json
{
  "id": "mon-oeuvre",
  "titre": "Titre",
  "auteur": "Artiste",
  "annee": "1900",
  "image": "assets/images/mon-oeuvre.jpg",
  "description": "Texte affiché quand on clique.",
  "salle": 1,
  "position": "-4.85 1.7 0",
  "rotation": "0 90 0",
  "largeur": 1.2
}
```

Repères pour accrocher au mur (salle 1, centrée en 0,0,0, 10 m × 12 m) :

| Mur | position | rotation |
|---|---|---|
| ouest (gauche) | `-4.85 1.7 z` | `0 90 0` |
| est (droite) | `4.85 1.7 z` | `0 -90 0` |
| sud (derrière l'entrée) | `x 1.7 5.85` | `0 180 0` |

Salle 2 : même chose avec `z` décalé de -12 (mur du fond : `x 1.8 -17.85`, rotation `0 0 0`).

Sans image, un tableau provisoire coloré s'affiche : pratique pour placer les œuvres avant d'avoir les fichiers.

## Ajouter une salle

```html
<a-entity position="0 0 -24"
  salle="largeur: 10; longueur: 12; hauteur: 4; sansMur: sud"></a-entity>
```

Options : `portes` (nord, sud, est, ouest), `sansMur`, `couleurMur`, `couleurSol`, `hauteur`…

## Règles Git

- `git pull` avant de commencer, petits commits, `git push` souvent.
- Chacun reste dans ses fichiers.
