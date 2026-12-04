/*
 * Composant "ajuster-modele" : met un modèle .glb à la bonne taille, quelle que soit son échelle d'origine.
 *
 *   <a-entity gltf-model="url(...)" ajuster-modele="taille: 0.8"></a-entity>
 *
 * - taille : dimension voulue (mètres) de la plus grande mesure du modèle (ou de sa largeur avec mode: horizontal)
 * - Le modèle est centré horizontalement et posé sur y = 0 (le dessus du socle).
 */
AFRAME.registerComponent('ajuster-modele', {
  schema: {
    taille: { default: 1 },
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

    racine.scale.setScalar(echelle);
    racine.position.set(-centre.x * echelle, -boite.min.y * echelle, -centre.z * echelle);
    this.el.emit('modele-ajuste', { hauteur: taille.y * echelle });
  }
});
