/*
 * Composant "musee" : construit tout le parcours à partir de data/periodes.json et data/technologies.json.
 *
 * Plan (vue de dessus, nord = -Z) :
 *   Accueil : de z = +8 à z = 0
 *   Période n : salle de 10 m × 12 m, de z = -12(n-1) à z = -12n
 *   Une frise lumineuse court au sol sur l'axe x = 0, avec les années.
 * Seules les périodes "actif": true sont construites.
 */
(function () {
  const LARGEUR = 10;
  const LONGUEUR = 12;
  const HAUTEUR = 4;
  const ACCUEIL = 8;

  // Emplacements dans une salle (coordonnées locales, centre de la salle = 0,0,0)
  const EMPLACEMENTS = {
    'gauche-1': { x: -3, z: 3, orientation: 90 },
    'gauche-2': { x: -3, z: -3, orientation: 90 },
    'droite-1': { x: 3, z: 3, orientation: -90 },
    'droite-2': { x: 3, z: -3, orientation: -90 },
    centre: { x: 0, z: 0, orientation: 0, centre: true }
  };

  function ajouter(parent, tag, attributs) {
    const el = document.createElement(tag);
    Object.entries(attributs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  }

  function charger(url) {
    return fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} : HTTP ${r.status}`);
      return r.json();
    });
  }

  AFRAME.registerComponent('musee', {
    schema: {
      periodes: { default: 'data/periodes.json' },
      technologies: { default: 'data/technologies.json' }
    },

    init: function () {
      Promise.all([charger(this.data.periodes), charger(this.data.technologies)])
        .then(([periodes, techs]) => this.construire(periodes, techs))
        .catch((e) => console.error('[musee] Chargement impossible :', e));
    },

    construire: function (periodes, techs) {
      const actives = periodes.filter((p) => p.actif);
      this.accueil(actives[0] || periodes[0]);
      actives.forEach((p) => {
        const suivante = periodes.find((q) => q.numero === p.numero + 1);
        this.salle(p, techs.filter((t) => t.salle === p.numero), suivante);
      });
      this.frise(actives);
    },

    // ---------- Accueil ----------
    accueil: function (premiere) {
      const accent = premiere.accent;
      const z = ACCUEIL / 2;
      ajouter(this.el, 'a-entity', {
        position: `0 0 ${z}`,
        salle: `largeur: ${LARGEUR}; longueur: ${ACCUEIL}; hauteur: ${HAUTEUR}; portes: nord; lumiere: false; couleurMur: #f1f1ef; couleurSol: #9a9a98`
      });

      // Deux grands panneaux de part et d'autre de la porte, sur le mur nord (côté accueil)
      const zMur = 0.11;
      const titre = ajouter(this.el, 'a-plane', {
        width: 3.2, height: 1.8, position: `-3 1.9 ${zMur}`, material: 'shader: flat; transparent: true'
      });
      Texte.appliquer(titre, Texte.bloc('Musée 2046', [
        'Les technologies de demain, de 2026 à 2046.',
        'Avancez vers la porte : chaque pas vous emmène plus loin dans le futur.',
        '• Prototype — contenus provisoires'
      ], accent));

      const aide = ajouter(this.el, 'a-plane', {
        width: 3.2, height: 1.8, position: `3 1.9 ${zMur}`, material: 'shader: flat; transparent: true'
      });
      Texte.appliquer(aide, Texte.bloc('Commandes', [
        '• Joystick vers l\'avant : se téléporter',
        '• Joystick gauche / droite : tourner',
        '• Bouton latéral ou pincement : saisir une maquette',
        '• Gâchette sur une maquette : garder les infos ouvertes',
        '• PC : ZQSD + souris, clic sur une maquette'
      ], accent));

      // Socle d'essai pour apprendre à saisir
      this.exposition(this.el, {
        id: 'essai', nom: 'Essayez de me saisir', horizon: '',
        domaine: 'Mode d\'emploi',
        accroche: 'Approchez la main et serrez le bouton latéral, ou pincez avec le pouce et l\'index.',
        description: 'Lâchez : l\'objet revient tout seul sur son socle. Toutes les maquettes du musée fonctionnent ainsi.',
        maquette: 'essai'
      }, {
        x: 2.2, z: 3.6, orientation: -90,
        panneau: { position: '0 1.75 -0.45', rotation: '0 0 0', largeur: 1.0 }
      }, accent);

      this.portail(0, premiere.debut, accent, null);
    },

    // ---------- Salle d'une période ----------
    salle: function (p, techs, suivante) {
      const zCentre = -LONGUEUR / 2 - LONGUEUR * (p.numero - 1);
      const salle = ajouter(this.el, 'a-entity', {
        id: `periode-${p.numero}`,
        position: `0 0 ${zCentre}`,
        salle: `largeur: ${LARGEUR}; longueur: ${LONGUEUR}; hauteur: ${HAUTEUR}; sansMur: sud; portes: nord; lumiere: false;` +
          ` couleurMur: ${p.couleurMur || '#eeeeec'}; couleurSol: ${p.couleurSol || '#8a8a88'}`
      });

      techs.forEach((t) => {
        const e = EMPLACEMENTS[t.emplacement];
        if (!e) return console.warn(`[musee] Emplacement inconnu pour ${t.id} : ${t.emplacement}`);
        let panneau;
        if (e.centre) panneau = { position: '0 2.45 0.2', rotation: '0 0 0', largeur: 1.5 };
        else {
          // Panneau accroché au mur derrière le socle
          const versMur = e.x < 0 ? -1 : 1;
          panneau = { position: `${versMur * (LARGEUR / 2 - 0.11 - Math.abs(e.x))} 1.7 0`, rotation: `0 ${-versMur * 90} 0` };
        }
        this.exposition(salle, t, Object.assign({}, e, { panneau }), p.accent);
      });

      // Porte vers la période suivante : fermée tant qu'elle n'est pas construite
      const zPorte = -LONGUEUR * p.numero;
      if (suivante) this.portail(zPorte, suivante.debut, suivante.accent, suivante.actif ? null : suivante);
    },

    exposition: function (parent, tech, e, accent) {
      const el = document.createElement('a-entity');
      el.setAttribute('position', `${e.x} 0 ${e.z}`);
      el.tech = tech;
      el.config = {
        centre: !!e.centre,
        orientation: e.orientation,
        panneau: e.panneau,
        rayon: e.centre ? 2.6 : 1.8,
        accent
      };
      el.setAttribute('exposition', '');
      parent.appendChild(el);
    },

    // ---------- Portail temporel (cadre lumineux + année) ----------
    portail: function (z, annee, accent, fermee) {
      const g = ajouter(this.el, 'a-entity', { position: `0 0 ${z}` });
      const neon = `color: ${accent}; emissive: ${accent}; emissiveIntensity: 1.2`;
      [-1.15, 1.15].forEach((x) => ajouter(g, 'a-box', { width: 0.06, height: 2.85, depth: 0.24, position: `${x} 1.425 0`, material: neon }));
      ajouter(g, 'a-box', { width: 2.36, height: 0.06, depth: 0.24, position: '0 2.83 0', material: neon });

      const label = ajouter(g, 'a-plane', { width: 1.0, height: 0.375, position: '0 3.3 0.111', material: 'shader: flat; transparent: true' });
      Texte.appliquer(label, Texte.annee(String(annee), accent));

      if (fermee) {
        const voile = ajouter(g, 'a-plane', { width: 2.2, height: 2.8, position: '0 1.4 0', material: 'shader: flat; transparent: true; side: double' });
        Texte.appliquer(voile, Texte.bloc(`${fermee.debut} → ${fermee.fin}`, ['Salle en construction.', '• Prochainement'], accent, 512, 652));
      }
    },

    // ---------- Frise au sol ----------
    frise: function (actives) {
      if (!actives.length) return;
      const derniere = actives[actives.length - 1];
      const zDebut = ACCUEIL - 0.6;
      const zFin = -LONGUEUR * derniere.numero + 0.3;
      const longueur = zDebut - zFin;
      const accent = actives[0].accent;

      ajouter(this.el, 'a-plane', {
        width: 0.06, height: longueur, rotation: '-90 0 0', position: `0 0.004 ${zFin + longueur / 2}`,
        material: `shader: flat; color: ${accent}`
      });

      actives.forEach((p) => {
        const n = p.fin - p.debut + 1;
        const zSalle = -LONGUEUR / 2 - LONGUEUR * (p.numero - 1);
        for (let i = 0; i < n; i++) {
          // Répartis de +4,5 à -4,5 m autour du centre de la salle
          const z = zSalle + 4.5 - (9 * i) / Math.max(1, n - 1);
          ajouter(this.el, 'a-plane', { width: 0.5, height: 0.03, rotation: '-90 0 0', position: `0 0.005 ${z}`,
            material: `shader: flat; color: ${p.accent}` });
          const txt = ajouter(this.el, 'a-plane', { width: 0.6, height: 0.225, rotation: '-90 0 0', position: `0.62 0.005 ${z}`,
            material: 'shader: flat; transparent: true' });
          Texte.appliquer(txt, Texte.annee(String(p.debut + i), p.accent));
        }
      });
    }
  });
})();
