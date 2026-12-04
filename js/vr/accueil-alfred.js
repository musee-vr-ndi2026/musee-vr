/*
 * Composant "accueil-alfred" : un hall d'entrée chaleureux, avec Alfred qui accueille le visiteur.
 * Fichier autonome : il ne modifie pas les autres composants, il AJOUTE des choses dans le hall.
 *
 * Dans vr.html :
 *   <script src="js/vr/accueil-alfred.js"></script>        (après texte.js)
 *   <a-entity accueil-alfred></a-entity>                    (dans la scène)
 *
 * - assets/alfred/accueil.glb : tapis, comptoir, lampadaires, plantes, banc, lambris (fait dans Blender :
 *   blender/accueil.py), placé tel quel à l'origine (le hall va de z = 0 à z = 7).
 * - assets/alfred/alfred.glb : Alfred (blender/alfred.py). Il flotte au-dessus du comptoir, se tourne vers
 *   le visiteur et lui parle dans une bulle. Clic / gâchette sur Alfred : il dit la phrase suivante.
 * - Pas de vraie lumière (trop coûteux sur le Quest) : des halos dessinés au sol et sur les murs.
 */
(function () {
  const COMPTOIR = { x: 2.45, z: 2.8 };          // le même que dans blender/accueil.py
  const LAMPES = [[-3.85, 6.3], [3.85, 6.3], [-3.85, 2.3]];
  const PHRASES = [
    'Bonsoir, et bienvenue au Musée 2046 ! Je suis Alfred, votre majordome pour cette visite.',
    'Cinq salles vous attendent, de l\'Énergie aux Transports. La porte de la première est juste devant vous.',
    'Approchez-vous d\'un objet pour lire sa fiche. Et si une question vous vient, je ne suis jamais loin.',
    'Prenez votre temps : le futur, lui, ne s\'en va pas.'
  ];

  function creer(parent, tag, attributs) {
    const el = document.createElement(tag);
    Object.entries(attributs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  }

  // Halo de lumière chaude (dégradé radial transparent)
  function halo() {
    const c = Texte.canvas(256, 256);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 196, 120, 0.55)');
    g.addColorStop(0.5, 'rgba(255, 190, 110, 0.2)');
    g.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return c;
  }

  // Bulle de dialogue dans le style du logo : blanche, contour noir, petite queue en bas
  function bulle(texte) {
    const c = Texte.canvas(1024, 400);
    const ctx = c.getContext('2d');
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#141414';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(10, 10, 1004, 300, 60);
    ctx.fill(); ctx.stroke();
    // queue vers Alfred (en bas à droite)
    ctx.beginPath();
    ctx.moveTo(760, 304); ctx.lineTo(820, 390); ctx.lineTo(860, 304);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(764, 296, 92, 16);
    ctx.fillStyle = '#9c4a33';
    ctx.font = '600 34px system-ui, sans-serif';
    ctx.fillText('Alfred', 60, 76);
    ctx.fillStyle = '#141414';
    ctx.font = '40px system-ui, sans-serif';
    Texte.ecrire(ctx, texte, 60, 136, 904, 52);
    return c;
  }

  // Texture prête à l'emploi (créée une seule fois, réutilisée ensuite : pas d'à-coup)
  function texture(cv) {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function plaquer(el, tex) {
    const go = () => {
      const m = el.getObject3D('mesh').material;
      const premiere = !m.map;
      m.map = tex;
      m.transparent = true;
      if (premiere) m.needsUpdate = true;     // seulement la 1re fois (sinon recompilation inutile)
    };
    if (el.hasLoaded && el.getObject3D('mesh')) go();
    else el.addEventListener('loaded', go, { once: true });
  }

  AFRAME.registerComponent('accueil-alfred', {
    init: function () {
      const el = this.el;

      // Mobilier (Blender)
      creer(el, 'a-entity', { 'gltf-model': 'url(assets/alfred/accueil.glb)' });

      // Halos chauds sous et derrière les lampadaires (une seule texture partagée par les 6 halos)
      const texHalo = texture(halo());
      LAMPES.forEach(([x, z]) => {
        const sol = creer(el, 'a-plane', { position: `${x} 0.02 ${z}`, rotation: '-90 0 0', width: 2.6, height: 2.6,
          material: 'shader: flat; transparent: true; depthWrite: false' });
        plaquer(sol, texHalo);
        const mur = creer(el, 'a-plane', { position: `${x < 0 ? -4.37 : 4.37} 1.75 ${z}`, rotation: `0 ${x < 0 ? 90 : -90} 0`,
          width: 2.2, height: 2.2, material: 'shader: flat; transparent: true; depthWrite: false' });
        plaquer(mur, texHalo);
      });

      // Alfred, au-dessus du comptoir
      this.pivot = creer(el, 'a-entity', { position: `${COMPTOIR.x} 1.62 ${COMPTOIR.z}` });
      this.alfred = creer(this.pivot, 'a-entity', { 'gltf-model': 'url(assets/alfred/alfred.glb)', scale: '1.15 1.15 1.15' });
      // Zone cliquable invisible autour d'Alfred (souris ou laser)
      const zone = creer(this.pivot, 'a-sphere', { radius: 0.32, class: 'cliquable',
        material: 'transparent: true; opacity: 0; depthWrite: false' });
      zone.addEventListener('click', () => this.parler(this.phrase + 1));
      zone.addEventListener('mouseenter', () => { this.survol = true; });
      zone.addEventListener('mouseleave', () => { this.survol = false; });

      // Bulle de dialogue, au-dessus et un peu à gauche d'Alfred (côté allée)
      this.bulle = creer(this.pivot, 'a-plane', { position: '-0.25 0.98 0', width: 1.3, height: 0.508,
        material: 'shader: flat; transparent: true; side: double' });
      // Les 4 bulles sont dessinées d'avance : changer de phrase ne coûte presque rien
      this.textures = PHRASES.map((p) => texture(bulle(p)));
      this.phrase = -1;
      this.salue = false;
      this.parler(0);
      this.bulle.object3D.visible = false;

      this.pCam = new THREE.Vector3();
      this.pAlf = new THREE.Vector3();
    },

    parler: function (n) {
      this.phrase = n % PHRASES.length;
      plaquer(this.bulle, this.textures[this.phrase]);
      this.bulle.object3D.visible = true;
    },

    tick: function (t, dt) {
      const camera = this.el.sceneEl.camera;
      if (!camera) return;
      camera.getWorldPosition(this.pCam);
      this.pivot.object3D.getWorldPosition(this.pAlf);
      const dx = this.pCam.x - this.pAlf.x;
      const dz = this.pCam.z - this.pAlf.z;

      // Alfred flotte doucement et se tourne vers le visiteur (en douceur)
      const vise = Math.atan2(dx, dz);
      const rot = this.pivot.object3D.rotation;
      let ecart = vise - rot.y;
      ecart = Math.atan2(Math.sin(ecart), Math.cos(ecart));
      rot.y += ecart * Math.min(1, (dt || 16) / 400);
      this.alfred.object3D.position.y = Math.sin(t / 900) * 0.04;
      this.alfred.object3D.rotation.z = Math.sin(t / 1300) * 0.05;
      const s = this.survol ? 1.25 : 1.15;
      this.alfred.object3D.scale.setScalar(THREE.MathUtils.lerp(this.alfred.object3D.scale.x, s, 0.15));

      // La bulle apparaît quand on est dans le hall (à moins de 6 m)
      const proche = Math.hypot(dx, dz) < 6;
      if (proche !== this.salue) {
        this.salue = proche;
        this.bulle.object3D.visible = proche;
        if (proche && this.phrase !== 0) this.parler(0);
      }
    }
  });
})();
