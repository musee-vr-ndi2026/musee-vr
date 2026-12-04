/*
 * Composant "salle-musee" : construit une salle du musée selon la DA (salles blanches, bandeau gris à mi-hauteur,
 * puits de lumière au plafond, socles blancs à dessus anthracite cerclés au sol, podium central à gradins)
 * et y place les objets 3D d'après le plan (data/vr/salleN.json).
 *
 *   <a-entity salle-musee="src: data/vr/salle1.json; hall: true" position="0 0 0"></a-entity>
 *
 * Repère : l'entrée de la salle est au sud (z = 0 de l'entité), la salle s'étend vers le nord (-z).
 * Les fiches des objets viennent de data/objets.json (le même catalogue que le site et le guide Alfred).
 */
(function () {
  const COULEURS = {
    mur: '#f1f0ed',
    bandeau: '#d9d7d2',
    filet: '#9a9790',
    sol: '#efede8',
    plafond: '#f7f6f3',
    socle: '#ebe9e4',
    dessus: '#4a4845',
    cercle: '#8f8c86',
    pot: '#4f4d4a',
    feuille: '#5b6156'
  };
  const EPAISSEUR = 0.2;
  const HAUT_BANDEAU = 2.1;
  const LARGEUR_PORTE = 2.2;
  const HAUTEUR_PORTE = 3;

  // Textures discrètes, générées (aucun fichier à charger) : un peu de matière sans surcharger
  const TEXTURES = {};
  function bruit(ctx, l, h, force) {
    const img = ctx.getImageData(0, 0, l, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * force;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }
  function textureSol() {
    if (TEXTURES.sol) return TEXTURES.sol;
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#efede8'; ctx.fillRect(0, 0, 512, 512);
    bruit(ctx, 512, 512, 7);
    ctx.fillStyle = '#d9d5cd';                       // joints de grandes dalles (2 × 2 par motif)
    [0, 256].forEach((v) => { ctx.fillRect(v, 0, 2, 512); ctx.fillRect(0, v, 512, 2); });
    return (TEXTURES.sol = c);
  }
  function textureEnduit(couleur) {
    if (TEXTURES[couleur]) return TEXTURES[couleur];
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = couleur; ctx.fillRect(0, 0, 256, 256);
    bruit(ctx, 256, 256, 5);
    return (TEXTURES[couleur] = c);
  }
  // Applique une texture répétée sur un élément (la couleur de base est dans la texture)
  function texturer(el, source, rx, ry) {
    const poser = () => {
      const mesh = el.getObject3D('mesh');
      if (!mesh) return;
      const t = new THREE.CanvasTexture(source);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 4;
      mesh.material.map = t;
      mesh.material.color.set('#ffffff');
      mesh.material.needsUpdate = true;
    };
    if (el.hasLoaded && el.getObject3D('mesh')) poser(); else el.addEventListener('loaded', poser, { once: true });
  }

  function creer(parent, tag, attributs) {
    const el = document.createElement(tag);
    Object.entries(attributs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  }

  const identifiant = (nom) => nom.replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64);

  // Mur construit à plat le long de X (face intérieure vers +z), puis tourné. Bandeau gris, plinthe et filet côté
  // intérieur ; avecPorte : ouverture centrale de LARGEUR_PORTE × HAUTEUR_PORTE.
  function murMusee(parent, position, rotation, longueur, H, avecPorte) {
    const g = creer(parent, 'a-entity', { position, rotation: `0 ${rotation} 0` });
    const segments = avecPorte
      ? [[-(longueur + LARGEUR_PORTE) / 4, (longueur - LARGEUR_PORTE) / 2], [(longueur + LARGEUR_PORTE) / 4, (longueur - LARGEUR_PORTE) / 2]]
      : [[0, longueur]];
    segments.forEach(([x, l]) => {
      const mur = creer(g, 'a-box', { position: `${x} ${H / 2} 0`, width: l, height: H, depth: EPAISSEUR,
        material: `color: ${COULEURS.mur}; roughness: 0.95` });
      texturer(mur, textureEnduit(COULEURS.mur), l / 3, H / 3);
      const bandeau = creer(g, 'a-plane', { position: `${x} ${HAUT_BANDEAU / 2} ${EPAISSEUR / 2 + 0.005}`, width: l, height: HAUT_BANDEAU,
        material: `color: ${COULEURS.bandeau}; roughness: 0.95` });
      texturer(bandeau, textureEnduit(COULEURS.bandeau), l / 3, HAUT_BANDEAU / 3);
      // Plinthe anthracite au pied du mur
      creer(g, 'a-box', { position: `${x} 0.05 ${EPAISSEUR / 2 + 0.012}`, width: l, height: 0.1, depth: 0.02,
        material: 'color: #6a6762; roughness: 0.7' });
      creer(g, 'a-plane', { position: `${x} ${HAUT_BANDEAU} ${EPAISSEUR / 2 + 0.007}`, width: l, height: 0.025,
        material: `shader: flat; color: ${COULEURS.filet}` });
    });
    if (avecPorte) {
      const h = H - HAUTEUR_PORTE;
      creer(g, 'a-box', { position: `0 ${HAUTEUR_PORTE + h / 2} 0`, width: LARGEUR_PORTE, height: h, depth: EPAISSEUR,
        material: `color: ${COULEURS.mur}; roughness: 0.95` });
    }
  }

  AFRAME.registerComponent('salle-musee', {
    schema: {
      src: { type: 'string' },
      objets: { default: 'data/objets.json' },
      hall: { default: false }
    },

    init: function () {
      Promise.all([
        fetch(this.data.src).then((r) => r.json()),
        fetch(this.data.objets).then((r) => r.json())
      ]).then(([salle, catalogue]) => {
        this.salle = salle;
        this.catalogue = catalogue;
        this.construire();
      }).catch((e) => console.error('[salle-musee] Chargement impossible :', e));
    },

    construire: function () {
      const s = this.salle;
      const W = s.largeur, D = s.profondeur, H = s.hauteur;
      // Toute la salle est décalée vers le nord : l'entrée (mur sud) est à z = 0
      const racine = creer(this.el, 'a-entity', { position: `0 0 ${-D / 2}` });
      this.racine = racine;

      // Sol (classe "sol" : sert à la téléportation) et plafond
      const sol = creer(racine, 'a-plane', { class: 'sol', rotation: '-90 0 0', width: W, height: D,
        material: `color: ${COULEURS.sol}; roughness: 0.9` });
      texturer(sol, textureSol(), W / 2.4, D / 2.4);  // grandes dalles de 1,2 m
      creer(racine, 'a-plane', { position: `0 ${H} 0`, rotation: '90 0 0', width: W, height: D,
        material: `color: ${COULEURS.plafond}; side: double` });
      this.puitsDeLumiere(racine, W, D, H);

      // Murs : sud avec la porte d'entrée, nord avec une porte si la visite continue (porteNord), est et ouest pleins
      this.mur(racine, `0 0 ${-D / 2}`, 0, W + EPAISSEUR, H, !!s.porteNord);
      this.mur(racine, `0 0 ${D / 2}`, 180, W + EPAISSEUR, H, true);
      this.mur(racine, `${W / 2} 0 0`, -90, D + EPAISSEUR, H, false);
      this.mur(racine, `${-W / 2} 0 0`, 90, D + EPAISSEUR, H, false);

      // Motif mural de la salle (Énergie : ondes, Informatique et IA : circuits), sur la moitié droite du mur nord
      // (à droite de la porte s'il y en a une) et sur le mur est
      const MOTIFS = { ondes: Texte.ondes, circuits: Texte.circuits, battements: Texte.battements, orbites: Texte.orbites, feuilles: Texte.feuilles };
      if (MOTIFS[s.motif]) {
        const textureMotif = MOTIFS[s.motif](2048, 512);
        const motif = (pos, rot, largeur) => {
          const p = creer(racine, 'a-plane', { position: pos, rotation: rot, width: largeur, height: largeur / 4,
            material: 'shader: flat; transparent: true; opacity: 0.9' });
          Texte.appliquer(p, textureMotif);
        };
        const debut = s.porteNord ? LARGEUR_PORTE / 2 + 0.4 : 0.15;   // le motif ne passe pas au-dessus de la porte
        const largeurNord = Math.min(W / 2 - 0.15 - debut, 8);
        if (s.motifNord !== false) motif(`${debut + largeurNord / 2} 2.45 ${-D / 2 + EPAISSEUR / 2 + 0.01}`, '0 0 0', largeurNord);
        motif(`${W / 2 - EPAISSEUR / 2 - 0.01} 2.45 0`, '0 -90 0', D - 0.6);
      }

      // Allée d'entrée : bande grise au sol avec une ligne pointillée, de la porte vers le centre de la salle
      if (s.allee) this.allee(racine, s.allee, D);

      // Suite de la visite au nord : couloir vers la salle suivante, ou voile « prochainement »
      if (s.porteNord === 'voile') this.voile(racine, D, s.voile, s.voileTitre);
      else if (s.porteNord && s.couloirNord) this.couloir(racine, D, H, s.couloirNord);

      // Objets et plantes
      s.objets.forEach((o) => this.objet(racine, o));
      (s.plantes || []).forEach((p) => this.plante(racine, p));

      // Inscription au-dessus de la porte d'entrée (côté hall ou couloir), et hall d'accueil pour la première salle
      this.inscription();
      if (this.data.hall) this.hall(W, D, H);
    },

    // Bande grise au sol (allée d'entrée), qui part de la porte
    allee: function (parent, a, D) {
      const z = D / 2 - a.longueur / 2;
      creer(parent, 'a-plane', { position: `0 0.004 ${z}`, rotation: '-90 0 0', width: a.largeur, height: a.longueur,
        material: 'shader: flat; color: #e2dfd8' });
      [-1, 1].forEach((c) => creer(parent, 'a-plane', { position: `${c * a.largeur / 2} 0.005 ${z}`, rotation: '-90 0 0',
        width: 0.03, height: a.longueur, material: 'shader: flat; color: #bdb9b1' }));
      for (let t = 0.25; t < a.longueur - 0.2; t += 0.55) {
        creer(parent, 'a-plane', { position: `0 0.005 ${D / 2 - t - 0.15}`, rotation: '-90 0 0', width: 0.05, height: 0.3,
          material: 'shader: flat; color: #8f8c86' });
      }
    },

    // Couloir entre la porte nord et la salle suivante (même DA : murs blancs, bandeau gris, sol en dalles)
    couloir: function (parent, D, H, longueur) {
      const Wc = LARGEUR_PORTE + 1.2;
      const z = -D / 2 - longueur / 2;
      const sol = creer(parent, 'a-plane', { class: 'sol', position: `0 0 ${z}`, rotation: '-90 0 0', width: Wc, height: longueur + EPAISSEUR,
        material: `color: ${COULEURS.sol}; roughness: 0.9` });
      texturer(sol, textureSol(), Wc / 2.4, longueur / 2.4);
      creer(parent, 'a-plane', { position: `0 ${H} ${z}`, rotation: '90 0 0', width: Wc, height: longueur + EPAISSEUR,
        material: `color: ${COULEURS.plafond}; side: double` });
      this.mur(parent, `${Wc / 2} 0 ${z}`, -90, longueur, H, false);
      this.mur(parent, `${-Wc / 2} 0 ${z}`, 90, longueur, H, false);
      // Un puits de lumière au milieu du couloir
      creer(parent, 'a-plane', { position: `0 ${H - 0.02} ${z}`, rotation: '90 0 0', width: Wc - 1, height: longueur * 0.5,
        material: 'shader: flat; color: #ffffff; side: double' });
    },

    // Porte nord fermée par un voile clair : la suite de la visite est en préparation
    voile: function (parent, D, texte, titre) {
      const z = -D / 2 - EPAISSEUR / 2 + 0.02;
      creer(parent, 'a-plane', { position: `0 ${HAUTEUR_PORTE / 2} ${z}`, width: LARGEUR_PORTE, height: HAUTEUR_PORTE,
        material: 'shader: flat; color: #f7f6f3; opacity: 0.92; transparent: true' });
      const p = creer(parent, 'a-plane', { position: `0 1.55 ${z + 0.01}`, width: 1.9, height: 1.07,
        material: 'shader: flat; transparent: true' });
      Texte.appliquer(p, Texte.blocClair(titre || 'Prochainement', [texte || 'La suite de la visite est en préparation.']));
    },

    // Inscription au-dessus de la porte d'entrée, côté extérieur : « SALLE 02 · 2030 — 2033 / Informatique et IA »
    inscription: function () {
      const s = this.salle;
      const insc = creer(this.el, 'a-plane', { position: `0 ${HAUTEUR_PORTE + 0.6} ${EPAISSEUR / 2 + 0.01}`, width: 3.6, height: 0.9,
        material: 'shader: flat; transparent: true' });
      Texte.appliquer(insc, Texte.inscription(`SALLE ${String(s.numero).padStart(2, '0')} · ${s.debut} — ${s.fin}`, s.theme));
    },

    mur: function (parent, position, rotation, longueur, H, avecPorte) { murMusee(parent, position, rotation, longueur, H, avecPorte); },
    // Trois puits de lumière rectangulaires au plafond (comme sur les images de la DA)
    puitsDeLumiere: function (parent, W, D, H) {
      [-W / 3.2, 0, W / 3.2].forEach((x) => {
        // Cadre fin gris clair + surface lumineuse, à fleur du plafond
        creer(parent, 'a-plane', { position: `${x} ${H - 0.01} ${-D / 6}`, rotation: '90 0 0', width: 2.7, height: 2.1,
          material: 'shader: flat; color: #dedcd7; side: double' });
        creer(parent, 'a-plane', { position: `${x} ${H - 0.02} ${-D / 6}`, rotation: '90 0 0', width: 2.5, height: 1.9,
          material: 'shader: flat; color: #ffffff; side: double' });
      });
    },

    // Un objet du musée : son support (socle, podium, estrade, sol ou suspension), son modèle et sa fiche
    objet: function (parent, o) {
      const fiche = this.catalogue.find((c) => c.numero === o.numero);
      const groupe = creer(parent, 'a-entity', { position: `${o.x} 0 ${o.z}` });
      let hauteurPose = 0;

      if (o.support === 'socle') {
        const h = o.hauteurSocle || 0.85;          // socle bas possible (ex. rover, télescope)
        creer(groupe, 'a-cylinder', { radius: o.rayon, height: h, position: `0 ${h / 2} 0`, 'segments-radial': 40,
          material: `color: ${COULEURS.socle}; roughness: 0.8` });
        creer(groupe, 'a-cylinder', { radius: o.rayon + 0.03, height: 0.06, position: `0 ${h + 0.03} 0`, 'segments-radial': 40,
          material: `color: ${COULEURS.dessus}; roughness: 0.6` });
        this.cercle(groupe, o.rayon + 0.35);
        hauteurPose = h + 0.06;
      } else if (o.support === 'podium') {
        // Podium à gradins + anneau au sol
        creer(groupe, 'a-cylinder', { radius: o.rayon + 0.35, height: 0.2, position: '0 0.1 0', 'segments-radial': 64,
          material: `color: ${COULEURS.socle}; roughness: 0.8` });
        creer(groupe, 'a-cylinder', { radius: o.rayon, height: 0.2, position: '0 0.3 0', 'segments-radial': 64,
          material: `color: ${COULEURS.socle}; roughness: 0.8` });
        this.cercle(groupe, o.rayon + 0.75);
        hauteurPose = 0.4;
      } else if (o.support === 'estrade') {
        const h = 0.55;
        creer(groupe, 'a-box', { width: o.largeurSupport, depth: o.profondeurSupport, height: h, position: `0 ${h / 2} 0`,
          material: `color: ${COULEURS.socle}; roughness: 0.8` });
        creer(groupe, 'a-box', { width: o.largeurSupport + 0.04, depth: o.profondeurSupport + 0.04, height: 0.06, position: `0 ${h + 0.03} 0`,
          material: `color: ${COULEURS.dessus}; roughness: 0.6` });
        hauteurPose = h + 0.06;
      } else if (o.support === 'sol') {
        hauteurPose = 0.005;
        if (o.cercle) this.cercle(groupe, o.cercle);
      } else if (o.support === 'plateau') {
        // Plateau bas posé au sol (carré clair à bord anthracite), pour les petits objets « au sol »
        const c = o.cote || 1.5;
        creer(groupe, 'a-box', { width: c, depth: c, height: 0.1, position: '0 0.05 0',
          material: `color: ${COULEURS.dessus}; roughness: 0.6` });
        creer(groupe, 'a-box', { width: c - 0.08, depth: c - 0.08, height: 0.012, position: '0 0.106 0',
          material: 'color: #e6dccb; roughness: 0.85' });
        hauteurPose = 0.112;
      } else if (o.support === 'suspendu') {
        hauteurPose = o.hauteurAccroche;
        // Deux câbles fins jusqu'au plafond
        const H = this.salle.hauteur;
        [-0.35, 0.35].forEach((dx) => creer(groupe, 'a-cylinder', {
          radius: 0.006, height: H - hauteurPose - 0.6, position: `${dx} ${(H + hauteurPose + 0.6) / 2} 0`,
          material: 'color: #555' }));
      }

      // Le modèle : dans un conteneur (qui peut être saisi), lui-même dans un pivot (rotation propre au modèle)
      // « flotte » : l'objet est présenté en lévitation au-dessus de son support (ex. nanorobot)
      const conteneur = creer(groupe, 'a-entity', { position: `0 ${hauteurPose + (o.flotte || 0)} 0`, class: 'cliquable' });
      const pivot = creer(conteneur, 'a-entity', { rotation: `0 ${o.rotation || 0} 0` });
      creer(pivot, 'a-entity', {
        'gltf-model': `url(${o.modele})`,
        'ajuster-modele': `taille: ${o.taille}${o.masquer ? `; masquer: ${o.masquer.join(', ')}` : ''}`
      });
      if (o.saisissable) {
        conteneur.classList.add('saisissable');
        conteneur.setAttribute('maquette', 'tourne: false');
      }

      // Zone de découverte : où le visiteur se place pour observer l'objet ; pupitre à côté, avec cartel et fiche
      if (fiche) this.zoneDecouverte(parent, o, fiche, conteneur);
    },

    // Demi-largeur occupée par un objet et son support (pour garder de l'espace autour)
    encombrement: function (o) {
      if (o.support === 'socle') return o.rayon + 0.35;
      if (o.support === 'podium') return o.rayon + 0.75;
      if (o.support === 'estrade') return Math.max(o.largeurSupport, o.profondeurSupport) / 2;
      if (o.support === 'plateau') return (o.cote || 1.5) / 2;
      if (o.support === 'sol' && o.cercle) return o.cercle;
      if (o.support === 'suspendu') return 0.9;
      return o.taille / 2;
    },

    zoneDecouverte: function (parent, o, fiche, cible) {
      const rayonObjet = this.encombrement(o);
      // Point d'observation : imposé dans le plan, sinon devant l'objet, du côté du centre de la salle
      let zx, zz;
      if (o.zone) { zx = o.zone.x; zz = o.zone.z; } else {
        const d = Math.hypot(o.x, o.z) || 1;
        zx = o.x - (o.x / d) * (rayonObjet + 1.0);
        zz = o.z - (o.z / d) * (rayonObjet + 1.0);
      }
      // Regard du visiteur (de la zone vers l'objet)
      let fx = o.x - zx, fz = o.z - zz;
      const n = Math.hypot(fx, fz);
      if (n < 0.01) { fx = 0; fz = -1; } else { fx /= n; fz /= n; }

      // Marque au sol de la zone (sauf quand on marche sur l'objet lui-même : route, dalles)
      if (!(o.zone && o.zone.sur)) {
        creer(parent, 'a-circle', { position: `${zx} 0.006 ${zz}`, rotation: '-90 0 0', radius: 0.55, 'segments': 48,
          material: 'shader: flat; color: #e3e0d9' });
        creer(parent, 'a-ring', { position: `${zx} 0.007 ${zz}`, rotation: '-90 0 0', 'radius-inner': 0.54, 'radius-outer': 0.56,
          'segments-theta': 48, material: `shader: flat; color: ${COULEURS.cercle}` });
      }

      // Pupitre : dans l'axe, devant l'objet, tourné face au visiteur.
      // Il affiche un petit cartel (N° + nom) et, quand on est dans la zone, la fiche complète.
      let px, pz;
      if (o.zone && o.zone.sur) {
        // Objet sur lequel on marche (route, dalles) : pupitre au bord nord de l'objet, face au sud
        px = o.x; pz = o.z - (o.taille / 2 + 0.45);
      } else if (o.support === 'plateau') {
        // Objet bas posé au sol : pupitre au bord du plateau, côté visiteur, pour que la fiche ne cache pas l'objet
        const r = this.encombrement(o) + 0.15;
        px = o.x - fx * r; pz = o.z - fz * r;
      } else {
        px = zx + fx * 0.65; pz = zz + fz * 0.65;
      }
      const face = (Math.atan2(zx - px, zz - pz) * 180) / Math.PI;
      const pupitre = creer(parent, 'a-entity', { position: `${px} 0 ${pz}`, rotation: `0 ${face} 0` });
      creer(pupitre, 'a-cylinder', { radius: 0.025, height: 0.92, position: '0 0.46 0', material: `color: ${COULEURS.dessus}` });
      creer(pupitre, 'a-cylinder', { radius: 0.16, height: 0.02, position: '0 0.01 0', material: `color: ${COULEURS.dessus}` });
      const pente = creer(pupitre, 'a-entity', { position: '0 0.95 0', rotation: '-35 0 0' });
      const cartel = creer(pente, 'a-plane', { position: '0 0 0.01', width: 0.56, height: 0.21,
        material: 'shader: flat; transparent: true' });
      Texte.appliquer(cartel, Texte.cartelClair(fiche));
      const panneau = creer(pente, 'a-plane', { position: '0 0.12 0.012', width: 0.92, height: 0.575,
        material: 'shader: flat; transparent: true; side: double', visible: false });
      Texte.appliquer(panneau, Texte.fiche(fiche, this.salle));

      // Dans la zone (ou au clic / à la gâchette sur l'objet) : le cartel laisse place à la fiche complète
      const zone = creer(parent, 'a-entity', { position: `${zx} 0 ${zz}` });
      zone.ficheEnAttente = { panneau, cible, cartel };
      zone.setAttribute('fiche-proche', { rayon: (o.zone && o.zone.sur) ? Math.max(1.2, o.taille / 2 + 0.2) : 1.1 });
    },

    // Cercle fin au sol autour d'un socle
    cercle: function (parent, rayon) {
      creer(parent, 'a-ring', { rotation: '-90 0 0', position: '0 0.004 0', 'radius-inner': rayon - 0.012, 'radius-outer': rayon,
        'segments-theta': 64, material: `shader: flat; color: ${COULEURS.cercle}` });
    },

    // Plante décorative stylisée (pot anthracite, feuilles gris-vert)
    plante: function (parent, p) {
      const g = creer(parent, 'a-entity', { position: `${p.x} 0 ${p.z}`, scale: `${p.taille} ${p.taille} ${p.taille}` });
      creer(g, 'a-cylinder', { radius: 0.17, 'radius-bottom': 0.13, height: 0.32, position: '0 0.16 0', 'segments-radial': 20,
        material: `color: ${COULEURS.pot}; roughness: 0.7` });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 360;
        creer(g, 'a-sphere', { radius: 0.12, position: `${0.1 * Math.cos(a)} ${0.5 + (i % 3) * 0.08} ${0.1 * Math.sin(a)}`,
          scale: '0.55 1.6 0.2', rotation: `${20 + (i % 2) * 15} ${-a} 0`, 'segments-width': 10, 'segments-height': 8,
          material: `color: ${COULEURS.feuille}; roughness: 0.8` });
      }
    },

    // Hall d'entrée au sud de la salle : panneaux d'accueil et inscription de la salle
    hall: function (W, D, H) {
      const hall = creer(this.el, 'a-entity', { position: '0 0 3.5' });
      const Wh = 9, Dh = 7;
      creer(hall, 'a-plane', { class: 'sol', rotation: '-90 0 0', width: Wh, height: Dh,
        material: `color: ${COULEURS.sol}; roughness: 0.9` });
      creer(hall, 'a-plane', { position: `0 ${H} 0`, rotation: '90 0 0', width: Wh, height: Dh,
        material: `color: ${COULEURS.plafond}; side: double` });
      this.mur(hall, `0 0 ${Dh / 2}`, 180, Wh + EPAISSEUR, H, false);
      this.mur(hall, `${Wh / 2} 0 0`, -90, Dh, H, false);
      this.mur(hall, `${-Wh / 2} 0 0`, 90, Dh, H, false);
      // Mur nord du hall : de part et d'autre de la porte de la salle (le mur sud de la salle sert de fond)
      const cote = (Wh - W) / 2;
      if (cote > 0) [-(W + cote) / 2, (W + cote) / 2].forEach((x) => {
        creer(hall, 'a-box', { position: `${x} ${H / 2} ${-Dh / 2}`, width: cote, height: H, depth: EPAISSEUR,
          material: `color: ${COULEURS.mur}` });
      });

      // Panneaux d'accueil de part et d'autre de la porte
      const accueil = creer(this.el, 'a-plane', { position: `-2.85 1.75 ${EPAISSEUR / 2 + 0.01}`, width: 2.8, height: 1.575,
        material: 'shader: flat; transparent: true' });
      Texte.appliquer(accueil, Texte.blocClair('Musée 2046', [
        'Cinq salles, cinquante objets : de ce qui existe déjà à ce que l\'on imagine pour 2046.',
        '• Avancez vers la porte pour entrer dans la salle Énergie.'
      ]));
      const aide = creer(this.el, 'a-plane', { position: `2.85 1.75 ${EPAISSEUR / 2 + 0.01}`, width: 2.8, height: 1.575,
        material: 'shader: flat; transparent: true' });
      Texte.appliquer(aide, Texte.blocClair('Commandes', [
        '• Joystick vers l\'avant : se téléporter',
        '• Joystick gauche / droite : tourner',
        '• Bouton latéral ou pincement : saisir un petit objet',
        '• Approchez-vous d\'un objet pour lire sa fiche',
        '• PC : ZQSD + souris, clic sur un objet'
      ]));
    }
  });

  /*
   * Composant "vestibule-musee" : pièce de passage entre une salle et les deux salles suivantes (plan général :
   * salle 02 → salles 03 Santé à gauche et 04 Espace à droite). Origine = bord sud (mur nord de la salle précédente),
   * la pièce s'étend vers le nord sur « profondeur ». Les murs sont construits seulement là où il n'y a pas déjà une salle.
   *   salles : centres (x) des salles déjà construites au nord ; attente : centre (x) d'une salle pas encore faite,
   *   remplacée par une porte voilée « Prochainement » et son inscription.
   */
  AFRAME.registerComponent('vestibule-musee', {
    schema: {
      largeur: { default: 23 },
      profondeur: { default: 5 },
      hauteur: { default: 5 },
      largeurSalle: { default: 18 },       // largeur intérieure des salles (mur sud de la salle précédente compris)
      salles: { type: 'array', default: [] },
      sallesSud: { type: 'array', default: ['0'] },   // centres (x) des salles d'où l'on vient (mur sud)
      attente: { type: 'number', default: NaN },
      titreAttente: { default: '' },
      themeAttente: { default: '' }
    },
    init: function () {
      const d = this.data, L = d.largeur, P = d.profondeur, H = d.hauteur;
      const demiSalle = (d.largeurSalle + EPAISSEUR) / 2;
      const el = this.el;

      const sol = creer(el, 'a-plane', { class: 'sol', position: `0 0 ${-P / 2}`, rotation: '-90 0 0', width: L, height: P,
        material: `color: ${COULEURS.sol}; roughness: 0.9` });
      texturer(sol, textureSol(), L / 2.4, P / 2.4);
      creer(el, 'a-plane', { position: `0 ${H} ${-P / 2}`, rotation: '90 0 0', width: L, height: P,
        material: `color: ${COULEURS.plafond}; side: double` });
      [-L / 3, 0, L / 3].forEach((x) => creer(el, 'a-plane', { position: `${x} ${H - 0.02} ${-P / 2}`, rotation: '90 0 0',
        width: 2.5, height: P * 0.45, material: 'shader: flat; color: #ffffff; side: double' }));

      // Morceaux de mur sur [a, b] privé des intervalles occupés par des salles
      const morceaux = (occupes) => {
        let libres = [[-L / 2, L / 2]];
        occupes.forEach(([a, b]) => {
          libres = libres.flatMap(([x0, x1]) => [[x0, Math.min(x1, a)], [Math.max(x0, b), x1]]).filter(([x0, x1]) => x1 - x0 > 0.01);
        });
        return libres;
      };
      // Sud : les salles d'où l'on vient ; nord : les salles déjà construites
      morceaux(d.sallesSud.map(Number).map((x) => [x - demiSalle, x + demiSalle])).forEach(([a, b]) => murMusee(el, `${(a + b) / 2} 0 0`, 180, b - a, H, false));
      const salles = d.salles.map(Number);
      morceaux(salles.map((x) => [x - demiSalle, x + demiSalle])).forEach(([a, b]) => murMusee(el, `${(a + b) / 2} 0 ${-P}`, 0, b - a, H, false));
      murMusee(el, `${L / 2} 0 ${-P / 2}`, -90, P, H, false);
      murMusee(el, `${-L / 2} 0 ${-P / 2}`, 90, P, H, false);

      // Salle pas encore construite : porte voilée + inscription au-dessus
      if (!Number.isNaN(d.attente)) {
        const z = -P + EPAISSEUR / 2 + 0.012;
        creer(el, 'a-plane', { position: `${d.attente} ${HAUTEUR_PORTE / 2} ${z}`, width: LARGEUR_PORTE, height: HAUTEUR_PORTE,
          material: 'shader: flat; color: #f7f6f3' });
        const p = creer(el, 'a-plane', { position: `${d.attente} 1.55 ${z + 0.01}`, width: 1.9, height: 1.07,
          material: 'shader: flat; transparent: true' });
        Texte.appliquer(p, Texte.blocClair('Prochainement', ['Cette salle est en préparation.']));
        const insc = creer(el, 'a-plane', { position: `${d.attente} ${HAUTEUR_PORTE + 0.6} ${z + 0.01}`, width: 3.6, height: 0.9,
          material: 'shader: flat; transparent: true' });
        Texte.appliquer(insc, Texte.inscription(d.titreAttente, d.themeAttente));
      }
    }
  });

  /*
   * Composant "fiche-proche" : affiche la fiche d'un objet quand le visiteur s'approche,
   * ou la garde ouverte après un clic (souris) / une gâchette (laser) sur l'objet.
   */
  AFRAME.registerComponent('fiche-proche', {
    schema: { rayon: { default: 1.9 } },
    init: function () {
      this.panneau = null;
      this.epingle = false;
      this.visible = false;
      this.dernier = 0;
      this.pCam = new THREE.Vector3();
      this.pObjet = new THREE.Vector3();
      if (this.el.ficheEnAttente) {
        const f = this.el.ficheEnAttente;
        this.lier(f.panneau, f.cible, f.cartel);
      }
    },
    lier: function (panneau, cible, cartel) {
      this.panneau = panneau;
      this.cartel = cartel || null;
      cible.addEventListener('click', () => { this.epingle = !this.epingle; });
    },
    tick: function (t) {
      if (!this.panneau || t - this.dernier < 150) return;
      this.dernier = t;
      const camera = this.el.sceneEl.camera;
      if (!camera) return;
      camera.getWorldPosition(this.pCam);
      this.el.object3D.getWorldPosition(this.pObjet);
      const proche = Math.hypot(this.pCam.x - this.pObjet.x, this.pCam.z - this.pObjet.z) < this.data.rayon;
      const voir = proche || this.epingle;
      if (voir !== this.visible) {
        this.visible = voir;
        this.panneau.setAttribute('visible', voir);
        if (this.cartel) this.cartel.setAttribute('visible', !voir);
      }
    }
  });
})();
