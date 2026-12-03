/*
 * Saisie des maquettes, avec les manettes (bouton latéral « grip ») ou avec les mains nues (pincement).
 *
 *   <a-entity hand-controls="hand: left" saisie></a-entity>          manette
 *   <a-entity hand-tracking-controls="hand: left" saisie></a-entity> main suivie par le Quest
 *
 * Les objets saisissables portent la classe "saisissable" et le composant "maquette".
 * Quand on lâche un objet, il revient tout seul sur son socle (pas de physique, on est dans un musée).
 */
AFRAME.registerComponent('saisie', {
  schema: {
    portee: { default: 0.08 } // marge autour de l'objet pour l'attraper (m)
  },

  init: function () {
    this.objet = null;
    this.mode = null;
    this.point = new THREE.Vector3();
    this.decalage = new THREE.Vector3();
    this.boite = new THREE.Box3();
    this.centre = new THREE.Vector3();
    this.taille = new THREE.Vector3();

    const el = this.el;
    el.addEventListener('gripdown', () => this.prendre('manette', el.object3D.getWorldPosition(this.point)));
    el.addEventListener('gripup', () => this.lacher());
    el.addEventListener('pinchstarted', () => {
      const p = this.pointPincement();
      if (p) this.prendre('main', p);
    });
    el.addEventListener('pinchended', () => this.lacher());
  },

  // Milieu entre le bout du pouce et le bout de l'index, en coordonnées monde.
  pointPincement: function () {
    const mains = this.el.components['hand-tracking-controls'];
    if (!mains || !mains.bones) return null; // modèle de main pas encore chargé
    const pouce = mains.getBone('thumb-tip');
    const index = mains.getBone('index-finger-tip');
    if (!pouce || !index) return null;
    pouce.getWorldPosition(this.point);
    index.getWorldPosition(this.centre);
    return this.point.add(this.centre).multiplyScalar(0.5);
  },

  // Cherche l'objet saisissable le plus proche du point donné.
  prendre: function (mode, point) {
    if (this.objet) return;
    let meilleur = null;
    let meilleureDistance = Infinity;
    this.el.sceneEl.querySelectorAll('.saisissable').forEach((cible) => {
      this.boite.setFromObject(cible.object3D);
      if (this.boite.isEmpty()) return;
      this.boite.getCenter(this.centre);
      this.boite.getSize(this.taille);
      const rayon = Math.max(this.taille.x, this.taille.y, this.taille.z) / 2;
      const d = point.distanceTo(this.centre) - rayon;
      if (d < this.data.portee && d < meilleureDistance) {
        meilleur = cible;
        meilleureDistance = d;
      }
    });
    if (!meilleur) return;

    const maquette = meilleur.components.maquette;
    maquette.saisir(this);
    this.objet = meilleur;
    this.mode = mode;

    if (mode === 'manette') {
      // L'objet suit la manette (position et rotation).
      this.el.object3D.attach(meilleur.object3D);
    } else {
      // Main nue : l'objet suit le point de pincement.
      this.el.sceneEl.object3D.attach(meilleur.object3D);
      meilleur.object3D.getWorldPosition(this.decalage).sub(point);
    }
    this.vibrer();
  },

  tick: function () {
    if (!this.objet || this.mode !== 'main') return;
    const p = this.pointPincement();
    if (p) this.objet.object3D.position.copy(p).add(this.decalage);
  },

  lacher: function () {
    if (!this.objet) return;
    const objet = this.objet;
    this.objet = null;
    objet.components.maquette.relacher(this);
  },

  // Appelé quand l'autre main reprend l'objet.
  oublier: function () {
    this.objet = null;
  },

  vibrer: function () {
    const tc = this.el.components['tracked-controls'];
    const gamepad = tc && tc.controller && tc.controller.gamepad;
    const retour = gamepad && gamepad.hapticActuators && gamepad.hapticActuators[0];
    if (retour && retour.pulse) retour.pulse(0.4, 40);
  }
});

/*
 * Maquette posée sur un socle : tourne doucement, peut être saisie, revient à sa place quand on la lâche.
 */
AFRAME.registerComponent('maquette', {
  schema: {
    tourne: { default: true },
    vitesse: { default: 20 } // degrés par seconde
  },

  init: function () {
    this.angle = 0;
    this.tenuePar = null;
    this.retour = false;
    this.parentOrigine = null;
    this.positionOrigine = new THREE.Vector3();
    this.cible = new THREE.Quaternion();
    this.euler = new THREE.Euler();
  },

  saisir: function (main) {
    if (!this.parentOrigine) {
      this.parentOrigine = this.el.object3D.parent;
      this.positionOrigine.copy(this.el.object3D.position);
    }
    if (this.tenuePar && this.tenuePar !== main) this.tenuePar.oublier();
    this.tenuePar = main;
    this.retour = false;
    this.el.emit('maquette-saisie');
  },

  relacher: function (main) {
    if (this.tenuePar !== main) return;
    this.tenuePar = null;
    this.parentOrigine.attach(this.el.object3D);
    this.retour = true;
    this.el.emit('maquette-relachee');
  },

  tick: function (t, dt) {
    if (this.tenuePar || !dt) return;
    const o = this.el.object3D;
    if (this.data.tourne) this.angle += (this.data.vitesse * dt / 1000) * Math.PI / 180;
    this.cible.setFromEuler(this.euler.set(0, this.angle, 0));

    if (this.retour) {
      const k = Math.min(1, dt / 120);
      o.position.lerp(this.positionOrigine, k);
      o.quaternion.slerp(this.cible, k);
      if (o.position.distanceTo(this.positionOrigine) < 0.002) {
        o.position.copy(this.positionOrigine);
        this.retour = false;
      }
    } else {
      o.quaternion.copy(this.cible);
    }
  }
});
