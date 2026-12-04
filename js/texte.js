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


  // ---------- Gabarits clairs (DA du musée : blanc cassé, texte noir, serif) ----------
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const SANS = 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
  const STATUTS = {
    'existant': 'Existe déjà',
    'prototype ou en développement': 'En développement',
    'scénario futur': 'Scénario futur'
  };

  // Fiche d'un objet : numéro, nom, salle, description, statut
  function fiche(o, salle) {
    const c = canvas(1024, 640);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(250, 249, 246, 0.97)', 28);
    ctx.strokeStyle = '#d8d5cf'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(1.5, 1.5, c.width - 3, c.height - 3, 27); ctx.stroke();

    ctx.fillStyle = '#6b6b6b';
    ctx.font = `500 30px ${SANS}`;
    const meta = [`N° ${o.numero}`, salle ? `SALLE ${String(salle.numero).padStart(2, '0')} · ${salle.theme.toUpperCase()}` : '',
      salle ? `${salle.debut} — ${salle.fin}` : ''].filter(Boolean).join('   ·   ');
    ctx.fillText(meta, 60, 84);

    ctx.fillStyle = '#141414';
    ctx.font = `400 70px ${SERIF}`;
    let y = ecrire(ctx, o.nom, 60, 170, 904, 76) + 16;

    ctx.fillStyle = '#3d3d3d';
    ctx.font = `40px ${SANS}`;
    y = ecrire(ctx, o.description, 60, y, 904, 52) + 28;

    const statut = STATUTS[o.statut] || o.statut || '';
    if (statut) {
      ctx.font = `600 28px ${SANS}`;
      const l = ctx.measureText(statut.toUpperCase()).width + 44;
      ctx.fillStyle = '#141414';
      ctx.beginPath(); ctx.roundRect(60, Math.min(y, 560), l, 54, 27); ctx.fill();
      ctx.fillStyle = '#f6f5f2';
      ctx.fillText(statut.toUpperCase(), 82, Math.min(y, 560) + 37);
    }
    return c;
  }

  // Petit cartel du pupitre : numéro + nom
  function cartelClair(o) {
    const c = canvas(768, 288);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(250, 249, 246, 0.98)', 18);
    ctx.fillStyle = '#6b6b6b';
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText(`N° ${o.numero}`, 40, 66);
    ctx.fillStyle = '#141414';
    ctx.font = `400 52px ${SERIF}`;
    ecrire(ctx, o.nom, 40, 140, 690, 58);
    return c;
  }

  // Panneau d'accueil clair : titre serif + lignes
  function blocClair(titre, lignes, l, h) {
    const c = canvas(l || 1024, h || 576);
    const ctx = c.getContext('2d');
    fond(ctx, c, 'rgba(250, 249, 246, 0.97)', 28);
    ctx.fillStyle = '#141414';
    ctx.font = `400 64px ${SERIF}`;
    let y = ecrire(ctx, titre, 60, 118, c.width - 120, 70) + 22;
    ctx.font = `32px ${SANS}`;
    lignes.forEach((ligne) => {
      ctx.fillStyle = ligne.startsWith('•') ? '#5f5f5f' : '#3d3d3d';
      y = ecrire(ctx, ligne, 60, y, c.width - 120, 44) + 8;
    });
    return c;
  }

  // Grande inscription de salle (au-dessus d'une porte)
  function inscription(haut, bas) {
    const c = canvas(1024, 256);
    const ctx = c.getContext('2d');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5f5f5f';
    ctx.font = `500 44px ${SANS}`;
    ctx.fillText(haut, 512, 70);
    ctx.fillStyle = '#141414';
    let taille = 110;                                  // réduit la police si le nom de salle est long
    ctx.font = `600 ${taille}px ${SERIF}`;
    while (ctx.measureText(bas).width > 980 && taille > 50) { taille -= 4; ctx.font = `600 ${taille}px ${SERIF}`; }
    ctx.fillText(bas, 512, 200);
    return c;
  }

  // Motif mural : lignes ondulées fines (salle Énergie)
  function ondes(l, h) {
    const c = canvas(l || 2048, h || 512);
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(90, 90, 90, 0.55)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      ctx.beginPath();
      for (let x = 0; x <= c.width; x += 8) {
        const t = x / c.width;
        const amp = (0.18 + 0.32 * Math.sin(Math.PI * t)) * c.height * (0.35 + 0.65 * Math.abs(Math.sin(k * 0.7 + 1)));
        const yy = c.height / 2 + amp * Math.sin(t * Math.PI * 6 + k * 0.35) * 0.9;
        if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
      }
      ctx.stroke();
    }
    return c;
  }

  // Motif mural : pistes de circuit imprimé (salle Informatique et IA) — traits fins horizontaux, coudes à 45°,
  // pastilles aux extrémités. Tirage pseudo-aléatoire fixe : le motif est le même à chaque visite.
  function circuits(l, h) {
    const c = canvas(l || 2048, h || 512);
    const ctx = c.getContext('2d');
    let graine = 7;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
    ctx.strokeStyle = 'rgba(90, 90, 90, 0.55)';
    ctx.fillStyle = 'rgba(90, 90, 90, 0.55)';
    ctx.lineWidth = 2;
    const pas = c.height / 18;
    for (let k = 1; k < 18; k++) {
      let x = hasard() * c.width * 0.25, y = k * pas;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.moveTo(x, y);
      const fin = c.width * (0.6 + hasard() * 0.4);
      while (x < fin) {
        x += 60 + hasard() * 260; ctx.lineTo(x, y);
        const d = (hasard() < 0.5 ? -1 : 1) * pas * (hasard() < 0.5 ? 1 : 2);
        if (y + d > pas * 0.5 && y + d < c.height - pas * 0.5) { x += Math.abs(d); y += d; ctx.lineTo(x, y); }
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

  // Motif mural : tracé d'électrocardiogramme (salle Santé) — une ligne fine, des battements réguliers
  // d'amplitude variable (P, QRS, T), comme sur l'image de la salle.
  function battements(l, h) {
    const c = canvas(l || 2048, h || 512);
    const ctx = c.getContext('2d');
    const y0 = c.height * 0.62;
    const amplitudes = [0.75, 0.55, 0.95, 0.6, 0.85, 0.5, 0.7];
    ctx.strokeStyle = 'rgba(70, 70, 70, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, y0);
    const periode = c.width / amplitudes.length;
    amplitudes.forEach((a, i) => {
      const x = i * periode + periode * 0.3;
      const H = c.height * 0.55 * a;
      ctx.lineTo(x, y0);
      ctx.quadraticCurveTo(x + 22, y0 - 26, x + 44, y0);          // onde P
      ctx.lineTo(x + 64, y0);
      ctx.lineTo(x + 74, y0 + 22);                                 // Q
      ctx.lineTo(x + 90, y0 - H);                                  // R
      ctx.lineTo(x + 106, y0 + 40);                                // S
      ctx.lineTo(x + 118, y0);
      ctx.lineTo(x + 150, y0);
      ctx.quadraticCurveTo(x + 185, y0 - 55 * a, x + 220, y0);    // onde T
    });
    ctx.lineTo(c.width, y0);
    ctx.stroke();
    return c;
  }

  // Motif mural : orbites (salle Espace) — ellipses concentriques fines autour de deux « astres », quelques petites
  // planètes posées sur les trajectoires, comme sur l'image de la salle.
  function orbites(l, h) {
    const c = canvas(l || 2048, h || 512);
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(80, 80, 90, 0.5)';
    ctx.fillStyle = 'rgba(80, 80, 90, 0.6)';
    ctx.lineWidth = 2;
    [[c.width * 0.3, c.height * 0.55, 0.15], [c.width * 0.74, c.height * 0.5, -0.25]].forEach(([cx, cy, inclinaison]) => {
      for (let k = 1; k <= 5; k++) {
        const rx = 60 + k * 68, ry = 28 + k * 40;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, inclinaison * k * 0.5, 0, Math.PI * 2); ctx.stroke();
        const a = k * 1.3;                                       // une petite planète sur certaines orbites
        if (k % 2) {
          const px = cx + rx * Math.cos(a) * Math.cos(inclinaison * k * 0.5) - ry * Math.sin(a) * Math.sin(inclinaison * k * 0.5);
          const py = cy + rx * Math.cos(a) * Math.sin(inclinaison * k * 0.5) + ry * Math.sin(a) * Math.cos(inclinaison * k * 0.5);
          ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    });
    return c;
  }

  // Motif mural : souffle de vent et feuilles (salle Transport et environnement) — longues lignes fluides
  // et quelques feuilles dessinées au trait, comme sur l'image de la salle.
  function feuilles(l, h) {
    const c = canvas(l || 2048, h || 512);
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(80, 85, 75, 0.5)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 9; k++) {
      const y0 = c.height * (0.2 + k * 0.075);
      ctx.beginPath();
      for (let x = 0; x <= c.width; x += 8) {
        const t = x / c.width;
        const y = y0 + Math.sin(t * Math.PI * 2.2 + k * 0.5) * c.height * 0.12 * (0.5 + t);
        if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    const feuille = (x, y, taille, angle) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(taille * 0.5, -taille * 0.45, taille, 0);
      ctx.quadraticCurveTo(taille * 0.5, taille * 0.45, 0, 0);
      ctx.moveTo(0, 0); ctx.lineTo(taille * 0.9, 0);             // nervure
      ctx.stroke(); ctx.restore();
    };
    [[0.18, 0.3, 70, -0.5], [0.33, 0.7, 55, 0.4], [0.5, 0.25, 80, -0.2], [0.64, 0.65, 60, 0.6],
      [0.78, 0.35, 75, -0.7], [0.9, 0.72, 50, 0.3]].forEach(([x, y, t, a]) => feuille(x * c.width, y * c.height, t, a));
    return c;
  }

  return { canvas, ecrire, appliquer, panneau, cartel, bloc, annee, fiche, cartelClair, blocClair, inscription, ondes, circuits, battements, orbites, feuilles };
})();
