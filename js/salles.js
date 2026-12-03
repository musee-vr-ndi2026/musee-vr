/*
 * Composant "salle" : génère une salle (sol, plafond, 4 murs, portes, lumière).
 *
 * Exemple :
 *   <a-entity position="0 0 -12"
 *     salle="largeur: 10; longueur: 12; hauteur: 4; portes: nord, est; sansMur: sud"></a-entity>
 *
 * Repères (vue de dessus) : nord = -Z, sud = +Z, est = +X, ouest = -X.
 * Le centre de la salle est à la position de l'entité, le sol à y = 0.
 */
AFRAME.registerComponent('salle', {
  schema: {
    largeur: { default: 10 },          // taille en X (mètres)
    longueur: { default: 12 },         // taille en Z (mètres)
    hauteur: { default: 4 },
    epaisseur: { default: 0.2 },       // épaisseur des murs
    couleurMur: { default: '#f2efe8' },
    couleurSol: { default: '#7a5c3e' },
    couleurPlafond: { default: '#fafafa' },
    portes: { type: 'array', default: [] },   // murs percés d'une porte : nord, sud, est, ouest
    sansMur: { type: 'array', default: [] },  // murs à ne pas construire (salle ouverte)
    largeurPorte: { default: 2.2 },
    hauteurPorte: { default: 2.8 },
    lumiere: { default: true }
  },

  init: function () {
    const d = this.data;
    const nettoyer = (liste) => liste.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    const portes = nettoyer(d.portes);
    const sansMur = nettoyer(d.sansMur);

    // Sol (classe "sol" : utilisée par la téléportation VR)
    this.ajouter('a-plane', {
      class: 'sol',
      rotation: '-90 0 0',
      width: d.largeur,
      height: d.longueur,
      material: `color: ${d.couleurSol}; roughness: 0.8`
    });

    // Plafond
    this.ajouter('a-plane', {
      position: `0 ${d.hauteur} 0`,
      rotation: '90 0 0',
      width: d.largeur,
      height: d.longueur,
      material: `color: ${d.couleurPlafond}; side: double`
    });

    // Murs : chaque mur est construit "à plat" le long de X puis tourné.
    const murs = {
      nord: { pos: `0 0 ${-d.longueur / 2}`, rot: 0, longueur: d.largeur + d.epaisseur },
      sud: { pos: `0 0 ${d.longueur / 2}`, rot: 180, longueur: d.largeur + d.epaisseur },
      est: { pos: `${d.largeur / 2} 0 0`, rot: -90, longueur: d.longueur + d.epaisseur },
      ouest: { pos: `${-d.largeur / 2} 0 0`, rot: 90, longueur: d.longueur + d.epaisseur }
    };

    Object.entries(murs).forEach(([nom, m]) => {
      if (sansMur.includes(nom)) return;
      const groupe = this.ajouter('a-entity', { position: m.pos, rotation: `0 ${m.rot} 0` });
      this.construireMur(groupe, m.longueur, portes.includes(nom));
    });

    // Lumière au centre de la salle
    if (d.lumiere) {
      this.ajouter('a-light', {
        type: 'point',
        position: `0 ${d.hauteur - 0.5} 0`,
        intensity: 0.6,
        distance: Math.max(d.largeur, d.longueur) * 1.5,
        decay: 1
      });
    }
  },

  // Construit un mur de longueur L centré en 0, avec éventuellement une porte au milieu.
  construireMur: function (parent, L, avecPorte) {
    const d = this.data;
    const mat = `color: ${d.couleurMur}; roughness: 0.9`;

    if (!avecPorte) {
      this.ajouter('a-box', {
        position: `0 ${d.hauteur / 2} 0`,
        width: L, height: d.hauteur, depth: d.epaisseur, material: mat
      }, parent);
      return;
    }

    const cote = (L - d.largeurPorte) / 2;               // longueur de chaque morceau de mur
    const decalage = d.largeurPorte / 2 + cote / 2;      // centre de chaque morceau
    [-decalage, decalage].forEach((x) => {
      this.ajouter('a-box', {
        position: `${x} ${d.hauteur / 2} 0`,
        width: cote, height: d.hauteur, depth: d.epaisseur, material: mat
      }, parent);
    });

    // Linteau au-dessus de la porte
    const hLinteau = d.hauteur - d.hauteurPorte;
    if (hLinteau > 0) {
      this.ajouter('a-box', {
        position: `0 ${d.hauteurPorte + hLinteau / 2} 0`,
        width: d.largeurPorte, height: hLinteau, depth: d.epaisseur, material: mat
      }, parent);
    }
  },

  // Petit utilitaire : crée un élément A-Frame avec ses attributs et l'ajoute.
  ajouter: function (tag, attributs, parent) {
    const el = document.createElement(tag);
    Object.entries(attributs).forEach(([k, v]) => el.setAttribute(k, v));
    (parent || this.el).appendChild(el);
    return el;
  }
});
