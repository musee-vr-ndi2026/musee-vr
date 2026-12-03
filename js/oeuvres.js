/*
 * Composant "charger-oeuvres" : lit data/oeuvres.json et accroche chaque œuvre au mur,
 * avec un cadre, un cartel (titre + auteur) et un panneau d'infos qui s'ouvre au clic.
 *
 * Champs d'une œuvre dans le JSON :
 *   id, titre, auteur, annee, image, description, salle,
 *   position "x y z", rotation "x y z", largeur (mètres)
 * Si l'image est absente ou introuvable, un tableau provisoire est dessiné à la place.
 *
 * Les textes sont dessinés dans un <canvas> : les accents s'affichent correctement,
 * y compris dans le casque VR.
 */
AFRAME.registerComponent('charger-oeuvres', {
  schema: {
    src: { default: 'data/oeuvres.json' }
  },

  init: function () {
    fetch(this.data.src)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((liste) => liste.forEach((o) => this.creerOeuvre(o)))
      .catch((e) => console.error(`[oeuvres] Impossible de charger ${this.data.src} :`, e));
  },

  creerOeuvre: function (o) {
    const largeur = o.largeur || 1;

    const groupe = document.createElement('a-entity');
    groupe.setAttribute('id', `oeuvre-${o.id}`);
    groupe.setAttribute('position', o.position || '0 1.6 0');
    groupe.setAttribute('rotation', o.rotation || '0 0 0');
    this.el.appendChild(groupe);

    chargerImage(o.image)
      .catch(() => tableauProvisoire(o))
      .then((source) => {
        const ratio = (source.naturalHeight || source.height) / (source.naturalWidth || source.width);
        const hauteur = largeur * ratio;

        // Cadre
        const cadre = creer('a-box', {
          width: largeur + 0.12, height: hauteur + 0.12, depth: 0.05,
          position: '0 0 0.025',
          material: 'color: #3b2a1a; roughness: 0.6; metalness: 0.2'
        }, groupe);

        // Toile (cliquable)
        const toile = creer('a-plane', {
          class: 'cliquable',
          width: largeur, height: hauteur,
          position: '0 0 0.052',
          material: 'shader: flat; color: #ffffff'
        }, groupe);
        appliquerTexture(toile, source);

        // Cartel sous le tableau
        const cartel = creer('a-plane', {
          width: 0.6, height: 0.2,
          position: `${largeur / 2 - 0.3} ${-hauteur / 2 - 0.25} 0.01`,
          material: 'shader: flat; color: #ffffff'
        }, groupe);
        appliquerTexture(cartel, dessinerCartel(o));

        // Panneau d'infos (caché par défaut, s'ouvre au clic)
        const panneau = creer('a-plane', {
          class: 'cliquable',
          width: 1.2, height: 0.9,
          position: `0 -0.1 0.7`,
          visible: false,
          material: 'shader: flat; color: #ffffff; transparent: true; opacity: 0.97'
        }, groupe);
        appliquerTexture(panneau, dessinerPanneau(o));

        const basculer = () => {
          const visible = !panneau.getAttribute('visible');
          panneau.setAttribute('visible', visible);
          // Un panneau caché ne doit pas intercepter les clics
          panneau.classList.toggle('cliquable', visible);
          rafraichirRaycasters(this.el.sceneEl);
        };
        toile.addEventListener('click', basculer);
        panneau.addEventListener('click', basculer);
        panneau.classList.remove('cliquable');

        // Petit effet au survol
        toile.addEventListener('mouseenter', () => cadre.setAttribute('scale', '1.03 1.03 1'));
        toile.addEventListener('mouseleave', () => cadre.setAttribute('scale', '1 1 1'));

        rafraichirRaycasters(this.el.sceneEl);
      });
  }
});

/* ---------- Utilitaires ---------- */

function creer(tag, attributs, parent) {
  const el = document.createElement(tag);
  Object.entries(attributs).forEach(([k, v]) => el.setAttribute(k, v));
  parent.appendChild(el);
  return el;
}

function chargerImage(url) {
  return new Promise((ok, ko) => {
    if (!url) return ko(new Error('pas d\'image'));
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => {
      console.warn(`[oeuvres] Image introuvable : ${url} (tableau provisoire affiché)`);
      ko(new Error(url));
    };
    img.src = url;
  });
}

// Met une image ou un canvas comme texture d'un a-plane.
function appliquerTexture(el, source) {
  const poser = () => {
    const mesh = el.getObject3D('mesh');
    const tex = new THREE.Texture(source);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    mesh.material.map = tex;
    mesh.material.needsUpdate = true;
  };
  if (el.hasLoaded && el.getObject3D('mesh')) poser();
  else el.addEventListener('loaded', poser, { once: true });
}

// Les raycasters ne voient que les objets présents au départ : on les rafraîchit.
function rafraichirRaycasters(scene) {
  scene.querySelectorAll('[raycaster]').forEach((r) => {
    const rc = r.components.raycaster;
    if (rc) rc.refreshObjects();
  });
}

// Retourne à la ligne un texte dans un canvas. Renvoie la position y suivante.
function ecrire(ctx, texte, x, y, largeurMax, interligne) {
  const mots = String(texte || '').split(/\s+/);
  let ligne = '';
  mots.forEach((mot) => {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ctx.measureText(essai).width > largeurMax && ligne) {
      ctx.fillText(ligne, x, y);
      ligne = mot;
      y += interligne;
    } else {
      ligne = essai;
    }
  });
  if (ligne) {
    ctx.fillText(ligne, x, y);
    y += interligne;
  }
  return y;
}

function dessinerCartel(o) {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#1d1d1d';
  ctx.font = 'bold 42px Georgia, serif';
  ecrire(ctx, o.titre, 24, 64, 552, 46);
  ctx.font = '32px Georgia, serif';
  ctx.fillStyle = '#555';
  ctx.fillText([o.auteur, o.annee].filter(Boolean).join(', '), 24, 170);
  return c;
}

function dessinerPanneau(o) {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 900;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14161c';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#d4a94f';
  ctx.fillRect(0, 0, c.width, 12);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Georgia, serif';
  let y = ecrire(ctx, o.titre, 60, 120, 1080, 72);
  ctx.fillStyle = '#d4a94f';
  ctx.font = 'italic 42px Georgia, serif';
  y = ecrire(ctx, [o.auteur, o.annee].filter(Boolean).join(' · '), 60, y + 10, 1080, 50);
  ctx.fillStyle = '#e6e6e6';
  ctx.font = '36px Arial, sans-serif';
  ecrire(ctx, o.description, 60, y + 40, 1080, 50);

  ctx.fillStyle = '#888';
  ctx.font = '28px Arial, sans-serif';
  ctx.fillText('Cliquer pour fermer', 60, 860);
  return c;
}

// Tableau généré quand l'image manque : couleur dérivée de l'id + titre.
function tableauProvisoire(o) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  const ctx = c.getContext('2d');
  let h = 0;
  for (const ch of String(o.id || o.titre)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, `hsl(${h}, 55%, 45%)`);
  g.addColorStop(1, `hsl(${(h + 60) % 360}, 55%, 25%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'left';
  const y = ecrire(ctx, o.titre, 60, 420, 648, 74);
  ctx.font = '36px Arial, sans-serif';
  ctx.fillText('(image à ajouter)', 60, y + 30);
  return c;
}
