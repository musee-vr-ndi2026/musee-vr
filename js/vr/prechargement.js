/*
 * Préchargement et fluidité de la visite VR — fichier autonome, il ne change rien au contenu.
 *
 * Dans vr.html, juste après le script d'A-Frame (avant les autres composants) :
 *   <script src="js/vr/prechargement.js"></script>
 *
 * 1. Cache mémoire : chaque modèle .glb n'est téléchargé qu'une fois (THREE.Cache).
 * 2. Écran de chargement : la visite ne s'affiche que quand TOUS les modèles sont chargés.
 * 3. Préparation de la carte graphique : shaders compilés et textures envoyées AVANT d'entrer,
 *    sinon le premier regard vers un objet provoque un à-coup.
 * 4. Pendant la visite : les salles à plus de DISTANCE_PIECE mètres et les modèles à plus de
 *    DISTANCE_MAX mètres ne sont pas dessinés (ils sont derrière les murs) — le casque dessine
 *    plusieurs fois moins de choses.
 */
(function () {
  const DISTANCE_MAX = 22;      // mètres : au-delà, un modèle n'est pas dessiné
  const DISTANCE_PIECE = 12;    // mètres : une salle plus loin que ça (derrière les murs) n'est pas dessinée
  const DELAI_MAX = 45000;      // ms : on entre quand même si un modèle ne répond pas
  THREE.Cache.enabled = true;

  // ---------- Écran de chargement ----------
  const css = document.createElement('style');
  css.textContent = `
    #prechargement { position: fixed; inset: 0; z-index: 99999; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 18px; background: #e9e7e2; color: #141414;
      font: 500 17px system-ui, -apple-system, "Segoe UI", sans-serif; transition: opacity .6s ease; }
    #prechargement.fini { opacity: 0; pointer-events: none; }
    #prechargement .titre { font: 400 34px "Iowan Old Style", Palatino, Georgia, serif; }
    #prechargement .barre { width: min(320px, 70vw); height: 4px; background: #d4d1ca; border-radius: 4px; overflow: hidden; }
    #prechargement .barre i { display: block; height: 100%; width: 0; background: #141414; transition: width .3s ease; }
    #prechargement .detail { font-size: 14px; color: #6b6b6b; }`;
  document.head.appendChild(css);

  const ecran = document.createElement('div');
  ecran.id = 'prechargement';
  ecran.setAttribute('role', 'status');
  ecran.innerHTML = '<div class="titre">Musée 2046</div><div class="barre"><i></i></div>' +
    '<div class="detail">Alfred prépare la visite…</div>';
  const poser = () => document.body.prepend(ecran);
  if (document.body) poser(); else document.addEventListener('DOMContentLoaded', poser);
  const barre = () => ecran.querySelector('.barre i');
  const detail = () => ecran.querySelector('.detail');

  // ---------- Suivi des modèles ----------
  const modeles = new Set();     // entités [gltf-model]
  const prets = new Set();
  let fini = false;

  function majProgression() {
    const total = Math.max(modeles.size, 1);
    barre().style.width = `${Math.round((prets.size / total) * 100)}%`;
    detail().textContent = `Alfred prépare la visite… ${prets.size} / ${modeles.size} objets`;
  }

  function suivre(el) {
    if (modeles.has(el)) return;
    modeles.add(el);
    const ok = () => { prets.add(el); majProgression(); verifier(); };
    if (el.getObject3D('mesh')) ok();
    else {
      el.addEventListener('model-loaded', ok, { once: true });
      el.addEventListener('model-error', ok, { once: true });   // on ne bloque pas la visite pour un modèle cassé
    }
    majProgression();
  }

  let verifTimer = null;
  function verifier() {
    // On attend un court instant : les salles créent leurs modèles en plusieurs fois
    clearTimeout(verifTimer);
    verifTimer = setTimeout(() => {
      if (!fini && mainsPretes && modeles.size && prets.size >= modeles.size) terminer();
    }, 700);
  }

  // ---------- Moins d'appels de dessin : les pièces d'un modèle qui partagent un matériau ne font plus qu'une ----------
  // Ex. un modèle livré en 40 petites pièces grises = 40 dessins par image ; fusionnées = 1. Même apparence.
  function fusionnerModele(el) {
    const racine = el.getObject3D('mesh');
    const utils = THREE.BufferGeometryUtils;
    if (!racine || !utils || !utils.mergeGeometries) return 0;
    let anime = false;
    racine.traverse((o) => { if (o.isSkinnedMesh || (o.geometry && Object.keys(o.geometry.morphAttributes || {}).length)) anime = true; });
    if (anime || (racine.animations && racine.animations.length)) return 0;

    racine.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(racine.matrixWorld).invert();
    const visibleDansModele = (o) => { for (let p = o; p && p !== racine; p = p.parent) if (!p.visible) return false; return true; };
    const groupes = new Map();
    racine.traverse((o) => {
      if (!o.isMesh || o === racine || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
      const m = o.material;
      if (!m || m.transparent || !visibleDansModele(o)) return;          // transparents : on garde leur ordre de tri
      const relatif = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
      if (relatif.determinant() <= 0) return;                            // pièces retournées (miroir) : on n'y touche pas
      const cle = [m.uuid, Object.keys(o.geometry.attributes).sort().join(','), !!o.geometry.index,
        o.renderOrder, o.castShadow, o.receiveShadow].join('|');
      if (!groupes.has(cle)) groupes.set(cle, []);
      groupes.get(cle).push({ o, relatif });
    });

    let retires = 0;
    groupes.forEach((liste) => {
      if (liste.length < 2) return;
      const geos = liste.map(({ o, relatif }) => o.geometry.clone().applyMatrix4(relatif));
      const fusion = utils.mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!fusion) return;
      const premier = liste[0].o;
      const mesh = new THREE.Mesh(fusion, premier.material);
      mesh.name = 'fusion-' + premier.material.name;
      mesh.renderOrder = premier.renderOrder;
      mesh.castShadow = premier.castShadow;
      mesh.receiveShadow = premier.receiveShadow;
      racine.add(mesh);                                                   // la racine porte déjà échelle et position du modèle
      liste.forEach(({ o }) => { o.parent.remove(o); retires++; });
      retires--;
    });
    return retires;
  }

  // ---------- Moins de calcul par image : ce qui ne bouge jamais n'est plus recalculé ----------
  // Les murs, socles, panneaux et pièces des modèles gardent leur place : on fige leur matrice.
  // Ce qui bouge reste libre : le joueur, les manettes, Alfred et les maquettes qu'on peut saisir.
  function figerDecor(scene) {
    const racines = scene.querySelectorAll('[salle-musee], [vestibule-musee]');
    let figes = 0;
    racines.forEach((piece) => {
      piece.object3D.traverse((o) => {
        if (o.el && o.el.components && o.el.components.maquette && o.el.object3D === o) return; // maquette saisissable
        o.updateMatrix();
        o.matrixAutoUpdate = false;
        figes++;
      });
    });
    // La scène elle-même ne bouge pas : sinon elle forcerait chaque image le recalcul de tout le reste
    scene.object3D.updateMatrix();
    scene.object3D.matrixAutoUpdate = false;
    scene.object3D.updateMatrixWorld(true);
    return figes;
  }
  // Sécurité : si un composant déplace plus tard une entité figée (position/rotation/scale), on la libère
  ['position', 'rotation', 'scale'].forEach((nom) => {
    const comp = AFRAME.components[nom];
    if (!comp) return;
    const update = comp.Component.prototype.update;
    comp.Component.prototype.update = function () {
      this.el.object3D.matrixAutoUpdate = true;
      return update.apply(this, arguments);
    };
  });

  // ---------- Préparation de la carte graphique, puis entrée ----------
  function preparerGPU(scene) {
    const renderer = scene.renderer;
    const camera = scene.camera;
    if (!renderer || !camera) return;
    try {
      // Textures envoyées à la carte graphique maintenant (et pas au premier regard)
      scene.object3D.traverse((o) => {
        if (!o.material) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'envMap']
            .forEach((k) => { if (m[k] && m[k].isTexture) renderer.initTexture(m[k]); });
        });
      });
      // Shaders compilés pour TOUS les objets, y compris les cachés (fiches, panneaux) :
      // three.js ne compile que le visible, donc on montre tout le temps de la compilation
      const caches = [];
      scene.object3D.traverse((o) => { if (!o.visible) { caches.push(o); o.visible = true; } });
      mainsChargees.forEach((m) => scene.object3D.add(m));     // mains du Quest : compilées puis retirées
      renderer.compile(scene.object3D, camera);
      mainsChargees.forEach((m) => scene.object3D.remove(m));
      caches.forEach((o) => { o.visible = false; });
    } catch (e) {
      console.warn('[prechargement] préparation incomplète :', e);
    }
  }

  function terminer() {
    if (fini) return;
    fini = true;
    const scene = document.querySelector('a-scene');
    detail().textContent = 'Dernières retouches…';
    barre().style.width = '100%';
    // Deux images d'attente pour que l'écran se mette à jour, puis préparation
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        let fusionnes = 0;
        modeles.forEach((el) => { fusionnes += fusionnerModele(el); });
        const figes = figerDecor(scene);
        console.info(`[prechargement] ${fusionnes} pièces de modèles fusionnées, ${figes} objets figés`);
      } catch (e) {
        console.warn('[prechargement] optimisation partielle :', e);
      }
      preparerGPU(scene);
      scene.setAttribute('distance-dessin', '');
      ecran.classList.add('fini');
      setTimeout(() => ecran.remove(), 800);
    }));
  }

  // ---------- Mains du Quest (suivi des mains) : A-Frame ne les télécharge qu'à la 1re détection ----------
  // On les charge dès maintenant (cache) et on les prépare pour la carte graphique avec le reste.
  const MAINS = ['https://cdn.aframe.io/controllers/oculus-hands/v4/left.glb',
    'https://cdn.aframe.io/controllers/oculus-hands/v4/right.glb'];
  let mainsPretes = false;
  const mainsChargees = [];
  function prechargerMains() {
    if (!THREE.GLTFLoader) { mainsPretes = true; return; }
    const loader = new THREE.GLTFLoader();
    let restant = MAINS.length;
    const fin = () => { if (--restant === 0) { mainsPretes = true; verifier(); } };
    MAINS.forEach((url) => loader.load(url, (g) => { mainsChargees.push(g.scene); fin(); }, undefined, fin));
  }

  // ---------- Démarrage : on repère tous les modèles, même ceux créés plus tard ----------
  function demarrer() {
    const scene = document.querySelector('a-scene');
    if (!scene) return;
    prechargerMains();
    scene.querySelectorAll('[gltf-model]').forEach(suivre);
    new MutationObserver((changes) => {
      changes.forEach((c) => c.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.hasAttribute('gltf-model')) suivre(n);
        n.querySelectorAll && n.querySelectorAll('[gltf-model]').forEach(suivre);
      }));
    }).observe(scene, { childList: true, subtree: true });
    // Sécurité : on entre quand même après DELAI_MAX
    setTimeout(terminer, DELAI_MAX);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();

  // ---------- Pendant la visite : ne pas dessiner les modèles lointains ----------
  AFRAME.registerComponent('distance-dessin', {
    init: function () {
      this.pCam = new THREE.Vector3();
      this.pObj = new THREE.Vector3();
      this.dernier = 0;
      // Pièces entières (salles, vestibules, hall d'Alfred) : leur boîte englobante, calculée une fois
      this.pieces = [...this.el.querySelectorAll('[salle-musee], [vestibule-musee], [accueil-alfred]')]
        .map((el) => ({ el, boite: new THREE.Box3().setFromObject(el.object3D) }))
        .filter((p) => !p.boite.isEmpty());
    },
    tick: function (t) {
      if (t - this.dernier < 250) return;      // 4 fois par seconde suffit
      this.dernier = t;
      const camera = this.el.camera;
      if (!camera) return;
      camera.getWorldPosition(this.pCam);
      // Une pièce n'est dessinée que si on est à moins de DISTANCE_PIECE mètres de ses murs
      this.pieces.forEach((p) => {
        const voir = p.boite.distanceToPoint(this.pCam) < DISTANCE_PIECE;
        if (p.el.object3D.visible !== voir) p.el.object3D.visible = voir;
      });
      modeles.forEach((el) => {
        const mesh = el.getObject3D('mesh');
        if (!mesh) return;
        el.object3D.getWorldPosition(this.pObj);
        const voir = this.pObj.distanceTo(this.pCam) < DISTANCE_MAX;
        if (mesh.visible !== voir) mesh.visible = voir;
      });
    }
  });
})();
