/*
 * Texte dessiné dans un <canvas> puis plaqué sur un plan A-Frame.
 * (Les polices de <a-text> ne gèrent pas bien les accents ; le canvas, si.)
 */
window.Texte = (function () {
  function canvas(l, h) {
    const c = document.createElement('canvas');
    c.width = l; c.height = h;
    return c;
  }

  // Écrit un texte avec retour à la ligne. Renvoie le y suivant.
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
    if (ligne) { ctx.fillText(ligne, x, y); y += interligne; }
    return y;
  }

  function fond(ctx, c, couleur, rayon) {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.roundRect(0, 0, c.width, c.height, rayon);
    ctx.fill();
  }

  // Plaque un canvas comme texture d'un a-plane (attend que le plan soit prêt).
  function appliquer(el, source) {
    const poser = () => {
      const mesh = el.getObject3D('mesh');
      const tex = new THREE.CanvasTexture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mesh.material.map = tex;
      mesh.material.transparent = true;
      mesh.material.needsUpdate = true;
    };
    if (el.hasLoaded && el.getObject3D('mesh')) poser();
    else el.addEventListener('loaded', poser, { once: true });
  }

  // ---------- Gabarits ----------

  function panneau(t, accent) {
    const c = canvas(1024, 768);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(12, 14, 18, 0.92)', 36);
    ctx.fillStyle = accent;
    ctx.fillRect(56, 56, 6, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 54px system-ui, sans-serif';
    let y = ecrire(ctx, t.nom, 88, 100, 860, 60);
    ctx.fillStyle = accent;
    ctx.font = '400 32px system-ui, sans-serif';
    ctx.fillText([t.horizon && `Horizon ${t.horizon}`, t.domaine].filter(Boolean).join('  ·  '), 88, y + 4);
    y += 70;

    ctx.fillStyle = '#d9dde3';
    ctx.font = 'italic 34px system-ui, sans-serif';
    y = ecrire(ctx, t.accroche, 56, y, 912, 44) + 14;
    ctx.fillStyle = '#c4c9d1';
    ctx.font = '30px system-ui, sans-serif';
    y = ecrire(ctx, t.description, 56, y, 912, 40) + 18;

    if (t.plus) {
      ctx.fillStyle = '#8fd6a0';
      y = ecrire(ctx, `+  ${t.plus}`, 56, y, 912, 40);
    }
    if (t.moins) {
      ctx.fillStyle = '#f0a58f';
      ecrire(ctx, `–  ${t.moins}`, 56, y + 4, 912, 40);
    }
    if (t.provisoire) {
      ctx.fillStyle = '#7d838c';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('Texte provisoire, à sourcer', 56, 730);
    }
    return c;
  }

  function cartel(t, accent) {
    const c = canvas(512, 160);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(12, 14, 18, 0.9)', 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 38px system-ui, sans-serif';
    ecrire(ctx, t.nom, 28, 62, 456, 42);
    ctx.fillStyle = accent;
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(String(t.horizon || ''), 28, 140);
    return c;
  }

  // Bloc libre : titre + lignes de texte.
  function bloc(titre, lignes, accent, l, h) {
    const c = canvas(l || 1024, h || 576);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(12, 14, 18, 0.9)', 36);
    ctx.fillStyle = accent;
    ctx.fillRect(56, 60, 6, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 60px system-ui, sans-serif';
    let y = ecrire(ctx, titre, 88, 116, c.width - 140, 66) + 20;
    ctx.font = '34px system-ui, sans-serif';
    lignes.forEach((ligne) => {
      ctx.fillStyle = ligne.startsWith('•') ? '#c4c9d1' : '#e6e9ee';
      y = ecrire(ctx, ligne, 56, y, c.width - 112, 46) + 10;
    });
    return c;
  }

  function annee(texte, couleur) {
    const c = canvas(256, 96);
    const ctx = c.getContext('2d');
    ctx.fillStyle = couleur;
    ctx.font = '600 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(texte, 128, 74);
    return c;
  }

  return { canvas, ecrire, appliquer, panneau, cartel, bloc, annee };
})();
