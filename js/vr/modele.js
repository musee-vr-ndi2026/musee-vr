/*
 * Composant "ajuster-modele" : met un modèle .glb à la bonne taille, quelle que soit son échelle d'origine.
 *
 *   <a-entity gltf-model="url(...)" ajuster-modele="taille: 0.8"></a-entity>
 *
 * - taille : dimension voulue (mètres) de la plus grande mesure du modèle (ou de sa largeur avec mode: horizontal)
 * - Le modèle est centré horizontalement et posé sur y = 0 (le dessus du socle).
 */
// Carte de reflets partagée : petite pièce claire (murs blanc cassé, sol plus foncé, trois panneaux lumineux au plafond)
let REFLET = null;
function refletMusee(renderer) {
  if (REFLET || !renderer) return REFLET;
  const piece = new THREE.Scene();
  const boite = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 10),
    new THREE.MeshBasicMaterial({ color: 0xd8d6d0, side: THREE.BackSide }));
  boite.position.y = 2.5;
  piece.add(boite);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0x8f8c86 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = 0.01;
  piece.add(sol);
  [-3, 0, 3].forEach((x) => {
    const panneau = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panneau.material.color.multiplyScalar(3);         // plus lumineux que le blanc : de vrais reflets brillants
    panneau.rotation.x = Math.PI / 2; panneau.position.set(x, 4.98, 0);
    piece.add(panneau);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  REFLET = pmrem.fromScene(piece, 0.02).texture;
  pmrem.dispose();
  return REFLET;
}

AFRAME.registerComponent('ajuster-modele', {
  schema: {
    taille: { default: 1 },
    masquer: { type: 'array', default: [] },     // pièces du modèle à retirer (ex. un grand sol livré avec l'objet)
    mode: { default: 'max', oneOf: ['max', 'horizontal', 'hauteur'] }
  },

  init: function () {
    this.ajuster = this.ajuster.bind(this);
    this.el.addEventListener('model-loaded', this.ajuster);
  },

  remove: function () {
    this.el.removeEventListener('model-loaded', this.ajuster);
  },

  ajuster: function () {
    const racine = this.el.getObject3D('mesh');
    if (!racine) return;
    // Retire les pièces demandées (noms comparés sans ponctuation : « Sol.001 » devient « Sol001 » au chargement)
    if (this.data.masquer.length) {
      const nettoyer = (n) => (n || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
      const cibles = this.data.masquer.map(nettoyer);
      const aRetirer = [];
      racine.traverse((o) => { if (cibles.includes(nettoyer(o.name))) aRetirer.push(o); });
      aRetirer.forEach((o) => o.parent && o.parent.remove(o));
    }

    racine.position.set(0, 0, 0);
    racine.scale.set(1, 1, 1);
    racine.updateMatrixWorld(true);

    // Boîte englobante exacte dans le repère du modèle (géométries + transformations internes)
    const inverse = new THREE.Matrix4().copy(racine.matrixWorld).invert();
    const relatif = new THREE.Matrix4();
    const boite = new THREE.Box3();
    const morceau = new THREE.Box3();
    racine.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      relatif.multiplyMatrices(inverse, o.matrixWorld);
      morceau.copy(o.geometry.boundingBox).applyMatrix4(relatif);
      boite.union(morceau);
    });
    if (boite.isEmpty()) return;

    const taille = boite.getSize(new THREE.Vector3());
    const centre = boite.getCenter(new THREE.Vector3());
    const reference = this.data.mode === 'hauteur' ? taille.y
      : this.data.mode === 'horizontal' ? Math.max(taille.x, taille.z)
        : Math.max(taille.x, taille.y, taille.z);
    const echelle = this.data.taille / reference;

    // Reflets : sans environnement, les métaux (or, acier, cuivre…) rendent presque noir.
    // On leur donne le reflet d'une salle blanche à puits de lumière, calculé une seule fois pour tous les modèles.
    const env = refletMusee(this.el.sceneEl.renderer);
    if (env) racine.traverse((o) => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (m && 'envMap' in m && !m.envMap) { m.envMap = env; m.envMapIntensity = 0.9; m.needsUpdate = true; }
      });
    });

    racine.scale.setScalar(echelle);
    racine.position.set(-centre.x * echelle, -boite.min.y * echelle, -centre.z * echelle);
    this.el.emit('modele-ajuste', { hauteur: taille.y * echelle });
  }
});
