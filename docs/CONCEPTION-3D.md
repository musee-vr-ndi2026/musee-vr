> **Mise à jour 2026-12-03** : parcours étendu jusqu'en **2046** (5 périodes). Couleurs et textures : provisoires,
> à reconfirmer. Les contenus seront recherchés (Perplexity) puis sourcés.

# Conception de la version 3D / VR — « Musée 2046 »

> Document de conception (proposition v1, 2026-12-03). Tout est discutable : les points à trancher par l'équipe
> sont marqués **[À VALIDER]**.

## 1. L'idée

**Le visiteur avance dans le temps en marchant.** Il entre dans le musée en 2026 et sort en 2046.
Chaque salle correspond à une période. **Le musée lui-même vieillit vers le futur** : au début, c'est une galerie
classique, blanche et chaleureuse. Plus on avance, plus l'architecture devient futuriste : sombre, des lignes
lumineuses, des hologrammes.

- **Fil conducteur au sol** : une frise lumineuse continue, graduée par années, relie toutes les salles.
  Le visiteur sait toujours « en quelle année il est ».
- **Portes temporelles** entre les salles : un portail lumineux, avec l'année affichée au-dessus.
- **Exposition** : chaque technologie est posée sur un **socle**, avec un objet 3D ou un hologramme qui tourne et
  un **panneau d'infos** qui s'ouvre quand on s'approche ou quand on vise avec la manette.
- **Fin du parcours** : une salle « Et nous ? » sur les impacts (énergie, éthique, sobriété numérique). Elle donne
  du recul au lieu de faire seulement la vitrine.

## 2. Plan du musée (vue de dessus, nord = -Z)

```
                 z = -66  ┌──────────────────────┐
                          │   6. ET NOUS ?        │  baie vitrée sur l'espace / la Terre
                          │   (bilan, impacts)    │
                 z = -60  └─────────┤ 2046 ├─────┘  ← porte temporelle
                          ┌──────────────────────┐
                          │   5. 2042 → 2046      │  noir, hologrammes
                          │  ◇   ◇   ★   ◇   ◇   │
                 z = -48  └─────────┤ 2042 ├─────┘
                          ┌──────────────────────┐
                          │   4. 2038 → 2041      │  très sombre, hologrammes
                          │  ◇   ◇   ★   ◇   ◇   │
                 z = -36  └─────────┤ 2038 ├─────┘
                          ┌──────────────────────┐
                          │   3. 2034 → 2037      │  sombre, néons
                          │  ◇   ◇   ★   ◇   ◇   │
                 z = -24  └─────────┤ 2034 ├─────┘
                          ┌──────────────────────┐
                          │   2. 2030 → 2033      │  métal, lumière froide
                          │  ◇   ◇   ★   ◇   ◇   │
                 z = -12  └─────────┤ 2030 ├─────┘
                          ┌──────────────────────┐
                          │   1. 2026 → 2029      │  galerie blanche (proche du prototype)
                          │  ◇   ◇   ★   ◇   ◇   │
                 z =   0  └─────────┤ 2026 ├─────┘
                          ┌──────────────────────┐
                          │   0. ACCUEIL          │  point de départ, consignes, titre
                 z = +8   └──────────────────────┘
      ◇ = socle (4 par salle, 2 de chaque côté)    ★ = pièce maîtresse au centre
      ═══ frise lumineuse au sol tout le long de l'axe x = 0
```

- Salles de **10 m × 12 m**, hauteur 4 m, alignées sur l'axe Z. C'est le composant `salle` du prototype, qu'on garde.
- Parcours **linéaire** : impossible de se perdre en VR, et le récit chronologique reste clair.
- Total : 5 salles × (4 socles + 1 pièce maîtresse) = **25 technologies**. On peut descendre à 12 si on manque de temps.

## 3. Ambiance par salle

| Salle | Période | Murs / sol | Lumière | Présentation des objets |
|---|---|---|---|---|
| 0 Accueil | — | blanc cassé | chaude | titre 3D, consignes |
| 1 | 2026-2029 | blanc, parquet | chaude | objets « réels » sur socles blancs |
| 2 | 2030-2033 | gris béton, métal | froide | socles métal, vitrines en verre |
| 3 | 2034-2037 | gris foncé, lignes néon | bleutée | objets + halo lumineux |
| 4 | 2038-2041 | très sombre | néons violets | objets + hologrammes |
| 5 | 2042-2046 | noir, sol réfléchissant | néons cyan / violet | **hologrammes** (transparents, scintillants) |
| 5 Et nous ? | — | ouvert, baie vitrée | ciel étoilé | panneaux de réflexion |

## 4. Contenu proposé (à sourcer) **[À VALIDER]**

Les années sont des **horizons indicatifs** tirés des feuilles de route publiques. Chaque fiche devra citer
au moins une source.

**Salle 1 — 2026 → 2029 : l'IA sort de l'écran**
- Agents IA autonomes (assistants qui agissent à notre place)
- Lunettes de réalité augmentée grand public
- Robots humanoïdes dans les usines et entrepôts
- Batteries sodium-ion (sans lithium)
- ★ Robotaxi : voiture autonome sans conducteur

**Salle 2 — 2030 → 2033 : calcul et corps augmentés**
- Ordinateur quantique avec correction d'erreurs
- Réseaux 6G
- Interfaces cerveau-machine médicales
- Viande et protéines cultivées en laboratoire
- ★ Retour humain sur la Lune / base lunaire (programme Artemis)

**Salle 3 — 2034 → 2037 : la planète réparée ?**
- Organes et tissus bio-imprimés en 3D
- Robots domestiques polyvalents
- Avion à hydrogène
- Capture directe du CO₂ dans l'air à grande échelle
- ★ Jumeau numérique de la Terre (simulation du climat)

**Salles 4 et 5 — 2038 → 2046 : les grands paris** (à répartir entre les deux salles)
- Réacteur à fusion nucléaire (ITER, premiers plasmas D-T visés vers 2039)
- Nanorobots médicaux
- IA scientifique qui fait des découvertes
- Transport ultra-rapide (hyperloop ou équivalent)
- ★ Premiers humains vers Mars

**Salle 5 — Et nous ?** : consommation énergétique du numérique, données personnelles, emploi, inégalités
d'accès. 3 ou 4 panneaux, et éventuellement un vote (« quelle technologie voulez-vous vraiment ? »).

## 5. Interactions VR (Meta Quest)

| Action | Quest (manettes) | PC | Mobile |
|---|---|---|---|
| Se déplacer | téléportation (joystick gauche) | ZQSD / flèches | glisser |
| Tourner | rotation par crans de 45° (joystick droit) | souris | gyroscope |
| Infos d'une techno | viser + gâchette **ou** s'approcher à moins de 1,5 m | clic | toucher |
| Faire tourner l'objet | saisir (grip) **[option]** | — | — |
| Audio-guide | bouton sur le panneau **[option]** | clic | toucher |

**Confort** : pas de déplacement fluide imposé, rotation par crans, rien qui bouge brusquement autour du visiteur,
hauteur des yeux correcte (utiliser la position réelle du casque), texte lisible à 1,5 m (lettres d'au moins 3 cm).

## 6. Modélisation : règles pour tenir 72 images/s sur le Quest

- **Format** : glTF binaire (`.glb`), compressé (Draco ou meshopt). Viser **moins de 2 Mo par modèle** et
  **moins de 25 Mo** pour tout le musée.
- **Polygones** : moins de **10 000 triangles par objet** et moins de **200 000 visibles** en même temps.
- **Textures** : 1024 px maximum (512 px pour les petits objets), au format KTX2 si possible.
- **Appels de dessin** : moins d'une centaine visibles à la fois. Fusionner les murs et éléments fixes.
- **Lumières** : une lumière ambiante + une lumière hémisphérique, **et pas une lumière ponctuelle par salle**.
  Le prototype en crée une par salle, ce qui coûte cher sur le Quest. Pour l'ambiance, utiliser des matériaux
  émissifs (néons) et de l'éclairage précalculé dans Blender.
- **Ombres** : désactivées (ou précalculées dans les textures).
- **Sources de modèles** : modèles faits dans Blender par l'équipe, ou banques libres (Poly Pizza, Kenney en CC0,
  Sketchfab en CC-BY). **Noter auteur et licence de chaque modèle** dans `assets/models/CREDITS.md`.
- **Plan B sans modèle** : un hologramme « procédural » fait de primitives A-Frame (anneaux, sphères, fil de fer
  cyan transparent qui tourne). Ça reste joli, même sans fichier 3D.

## 7. Structure du code

On garde **A-Frame 1.7** (WebXR, rien à installer, fonctionne sur le Quest via GitHub Pages).

```
index.html                 point d'entrée → choix 2D / 3D (plus tard)
visite-3d.html             la scène VR (ex-index.html du prototype)
data/
  technologies.json        LE contenu (partagé avec la version 2D)
  salles.json              périodes, couleurs, ambiance de chaque salle
js/
  salle.js                 murs, sol, plafond, portes (existant, allégé)
  musee.js                 lit salles.json et construit tout le parcours
  socle.js                 socle + modèle/hologramme + étiquette
  panneau-info.js          panneau d'infos (dessiné dans un canvas, gère les accents)
  hologramme.js            effet hologramme (transparence, scintillement, rotation)
  porte-temporelle.js      portail + année affichée
  frise.js                 frise lumineuse au sol
  proximite.js             ouvre le panneau quand on s'approche
assets/
  models/  *.glb  +  CREDITS.md
  images/  vignettes (servent aussi à la version 2D)
  audio/   ambiance par salle, audio-guide (option)
```

### Format d'une technologie (`data/technologies.json`)

```json
{
  "id": "fusion-iter",
  "nom": "Réacteur à fusion nucléaire",
  "horizon": 2039,
  "salle": 4,
  "domaine": "énergie",
  "accroche": "Reproduire l'énergie du Soleil sur Terre.",
  "description": "Texte de 3 à 5 phrases, lisible en VR.",
  "enjeux": { "plus": "Énergie abondante, peu de déchets longue durée.", "moins": "Coût énorme, délais incertains." },
  "sources": [{ "titre": "ITER — calendrier", "url": "https://www.iter.org/" }],
  "presentation": { "type": "modele", "fichier": "assets/models/tokamak.glb", "echelle": 0.6 },
  "emplacement": "centre",
  "vignette": "assets/images/fusion-iter.jpg"
}
```

- `presentation.type` vaut `modele` (fichier .glb), `hologramme` (procédural) ou `image`. Si le fichier manque,
  on bascule automatiquement sur l'hologramme : le musée n'est jamais cassé.
- `emplacement` vaut `gauche-1`, `gauche-2`, `droite-1`, `droite-2` ou `centre`. **Plus besoin de taper des
  coordonnées à la main** : les positions sont calculées à partir de la salle.
- La version 2D lit **le même fichier** : on n'écrit le contenu qu'une fois.

## 8. Plan de travail (nuit du 3 au 4 décembre) **[À VALIDER]**

| Étape | Contenu | Résultat attendu |
|---|---|---|
| 1. Maquette grise | salles alignées, frise, portes, socles vides | on peut traverser tout le musée dans le casque |
| 2. Données | `technologies.json` avec 12 à 20 fiches (même provisoires) | les socles se remplissent tout seuls |
| 3. Interactions | panneau au clic, ouverture à l'approche, rotation par crans | utilisable au Quest |
| 4. Ambiance | couleurs par salle, néons, hologrammes, sons | l'effet « voyage dans le temps » |
| 5. Modèles | remplacer les hologrammes par des .glb quand on en a | plus de réalisme |
| 6. Test Quest + optimisation | mesurer les images/s, alléger | 72 images/s stables |
| 7. Gel | plus de nouveautés, corrections, README, crédits | rendu propre |

**Règle d'or** : chaque étape doit laisser un musée **fonctionnel et poussé sur GitHub**. Si on manque de temps,
on s'arrête à n'importe quelle étape avec quelque chose de présentable.
