/*
 * Composant "exposition" : un socle + une maquette + un cartel + un panneau d'infos.
 * Le panneau s'affiche quand on s'approche, ou reste affiché si on clique/vise la maquette.
 *
 * Créé par musee.js, qui fournit avant l'ajout à la scène :
 *   el.tech   = la fiche de data/technologies.json
 *   el.config = { centre, orientation, panneau: { position, rotation, largeur }, rayon, accent }
 */
AFRAME.registerComponent('exposition', {
  init: function () {
    const t = this.el.tech;
    const c = this.el.config;
    const ajouter = (tag, attributs, parent) => {
      const e = document.createElement(tag);
      Object.entries(attributs).forEach(([k, v]) => e.setAttribute(k, v));
      (parent || this.el).appendChild(e);
      return e;
    };

    // Socle (podium rond pour la pièce maîtresse)
    const hSocle = c.centre ? 0.4 : 1.0;
    if (c.centre) {
      ajouter('a-cylinder', { radius: 0.95, height: hSocle, position: `0 ${hSocle / 2} 0`, 'segments-radial': 48,
        material: 'color: #e4e4e6; roughness: 0.6' });
      ajouter('a-torus', { radius: 0.95, 'radius-tubular': 0.012, 'segments-tubular': 64, rotation: '90 0 0', position: `0 ${hSocle} 0`,
        material: `color: ${c.accent}; emissive: ${c.accent}; emissiveIntensity: 1` });
    } else {
      ajouter('a-box', { width: 0.5, depth: 0.5, height: hSocle, position: `0 ${hSocle / 2} 0`,
        material: 'color: #f4f4f4; roughness: 0.7' });
      ajouter('a-box', { width: 0.52, depth: 0.52, height: 0.015, position: `0 ${hSocle} 0`,
        material: `color: ${c.accent}; emissive: ${c.accent}; emissiveIntensity: 0.9` });
    }

    // Maquette
    const maquette = document.createElement('a-entity');
    maquette.setAttribute('position', `0 ${hSocle + (c.centre ? 0.27 : 0.24)} 0`);
    maquette.classList.add('cliquable');
    if (t.saisissable !== false) maquette.classList.add('saisissable');
    (Maquettes[t.maquette] || Maquettes.hologramme)(maquette, c.accent);
    maquette.setAttribute('maquette', { tourne: !c.centre });
    this.el.appendChild(maquette);

    // Cartel sur la face du socle tournée vers l'allée
    const a = (c.orientation * Math.PI) / 180;
    const avance = c.centre ? 0.97 : 0.256;
    const cartel = ajouter('a-plane', {
      width: 0.45, height: 0.14,
      position: `${Math.sin(a) * avance} ${c.centre ? 0.2 : 0.8} ${Math.cos(a) * avance}`,
      rotation: `0 ${c.orientation} 0`,
      material: 'shader: flat; transparent: true'
    });
    Texte.appliquer(cartel, Texte.cartel(t, c.accent));

    // Panneau d'infos
    const largeur = c.panneau.largeur || 1.4;
    this.panneau = ajouter('a-plane', {
      width: largeur, height: largeur * 0.75,
      position: c.panneau.position, rotation: c.panneau.rotation,
      material: 'shader: flat; transparent: true; side: double',
      visible: false
    });
    this.visible = false;
    Texte.appliquer(this.panneau, Texte.panneau(t, c.accent));

    // Clic (souris) ou gâchette (laser) sur la maquette : épingle le panneau
    this.epingle = false;
    maquette.addEventListener('click', () => {
      this.epingle = !this.epingle;
      this.afficher(this.epingle || this.proche);
    });
    // Prendre la maquette en main ouvre aussi le panneau
    maquette.addEventListener('maquette-saisie', () => { this.enMain = true; });
    maquette.addEventListener('maquette-relachee', () => { this.enMain = false; });

    this.camera = null;
    this.proche = false;
    this.dernier = 0;
    this.pCam = new THREE.Vector3();
    this.pSocle = new THREE.Vector3();
  },

  tick: function (t) {
    if (t - this.dernier < 150) return;
    this.dernier = t;
    this.camera = this.camera || this.el.sceneEl.camera;
    if (!this.camera) return;
    this.camera.getWorldPosition(this.pCam);
    this.el.object3D.getWorldPosition(this.pSocle);
    const d = Math.hypot(this.pCam.x - this.pSocle.x, this.pCam.z - this.pSocle.z);
    this.proche = d < this.el.config.rayon;
    this.afficher(this.proche || this.epingle || this.enMain);
  },

  afficher: function (visible) {
    if (this.visible === visible) return;
    this.visible = visible;
    this.panneau.setAttribute('visible', visible);
  }
});
