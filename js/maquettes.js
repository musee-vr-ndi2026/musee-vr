/*
 * Maquettes provisoires construites avec des formes simples (pas besoin de fichier .glb).
 * Chaque fonction remplit un groupe centré sur l'origine, d'environ 30 cm (sauf la pièce maîtresse).
 * On les remplacera par de vrais modèles 3D quand on les aura.
 */
window.Maquettes = (function () {
  function f(parent, tag, attributs) {
    const el = document.createElement(tag);
    Object.entries(attributs).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  }
  const holo = (c, opacite) =>
    `color: ${c}; emissive: ${c}; emissiveIntensity: 0.8; transparent: true; opacity: ${opacite || 0.6}`;

  return {
    // Repli quand aucune maquette n'existe : hologramme générique.
    hologramme(g, accent) {
      f(g, 'a-icosahedron', { radius: 0.13, material: `${holo(accent)}; wireframe: true` });
      f(g, 'a-sphere', { radius: 0.05, 'segments-width': 12, 'segments-height': 8, material: holo(accent, 0.9) });
    },

    'agents-ia'(g, accent) {
      f(g, 'a-icosahedron', { radius: 0.12, detail: 1, material: `${holo(accent, 0.7)}; wireframe: true` });
      f(g, 'a-sphere', { radius: 0.045, 'segments-width': 12, 'segments-height': 8, material: holo('#ffffff', 0.95) });
      f(g, 'a-torus', { radius: 0.17, 'radius-tubular': 0.004, 'segments-tubular': 48, rotation: '70 0 0', material: holo(accent, 0.8),
        animation: 'property: rotation; to: 70 360 0; loop: true; dur: 6000; easing: linear' });
      f(g, 'a-torus', { radius: 0.2, 'radius-tubular': 0.004, 'segments-tubular': 48, rotation: '110 40 0', material: holo(accent, 0.5),
        animation: 'property: rotation; to: 110 400 360; loop: true; dur: 9000; easing: linear' });
    },

    'lunettes-ra'(g, accent) {
      const monture = 'color: #1d1f24; roughness: 0.4; metalness: 0.3';
      [-0.065, 0.065].forEach((x) => {
        f(g, 'a-torus', { position: `${x} 0 0`, radius: 0.05, 'radius-tubular': 0.006, 'segments-tubular': 32, material: monture });
        f(g, 'a-circle', { position: `${x} 0 0.001`, radius: 0.048, material: `${holo(accent, 0.35)}; side: double` });
      });
      f(g, 'a-box', { width: 0.03, height: 0.008, depth: 0.008, position: '0 0.012 0', material: monture });
      [-0.118, 0.118].forEach((x) => {
        f(g, 'a-box', { width: 0.008, height: 0.01, depth: 0.15, position: `${x} 0.01 -0.075`, material: monture });
      });
      // Petit affichage virtuel qui flotte devant le verre droit
      f(g, 'a-plane', { width: 0.06, height: 0.035, position: '0.065 0.07 0.04', material: `${holo(accent, 0.7)}; side: double`,
        animation: 'property: position; to: 0.065 0.085 0.04; dir: alternate; loop: true; dur: 1500; easing: easeInOutSine' });
    },

    'robot-humanoide'(g) {
      const corps = 'color: #e8e8ea; roughness: 0.5; metalness: 0.2';
      const joint = 'color: #2a2d33; roughness: 0.6';
      f(g, 'a-box', { width: 0.11, height: 0.13, depth: 0.06, position: '0 0.04 0', material: corps });
      f(g, 'a-box', { width: 0.07, height: 0.07, depth: 0.07, position: '0 0.15 0', material: corps });
      f(g, 'a-plane', { width: 0.05, height: 0.015, position: '0 0.155 0.036', material: 'color: #4fc3f7; emissive: #4fc3f7; emissiveIntensity: 1' });
      [-0.075, 0.075].forEach((x) => {
        f(g, 'a-cylinder', { radius: 0.015, height: 0.13, position: `${x} 0.03 0`, material: joint });
        f(g, 'a-cylinder', { radius: 0.018, height: 0.16, position: `${x / 2.5} -0.11 0`, material: corps });
      });
    },

    'batterie-sodium'(g, accent) {
      f(g, 'a-cylinder', { radius: 0.06, height: 0.2, 'segments-radial': 24, material: 'color: #23262c; roughness: 0.4; metalness: 0.4' });
      f(g, 'a-cylinder', { radius: 0.061, height: 0.07, 'segments-radial': 24, position: '0 0.03 0', material: `color: ${accent}; roughness: 0.4` });
      f(g, 'a-cylinder', { radius: 0.02, height: 0.015, 'segments-radial': 16, position: '0 0.107 0', material: 'color: #c9ccd1; metalness: 0.8; roughness: 0.3' });
      // Atomes de sodium en orbite
      const orbite = f(g, 'a-entity', { animation: 'property: rotation; to: 0 360 0; loop: true; dur: 5000; easing: linear' });
      [0, 120, 240].forEach((a) => {
        const r = (a * Math.PI) / 180;
        f(orbite, 'a-sphere', { radius: 0.012, 'segments-width': 8, 'segments-height': 6,
          position: `${Math.cos(r) * 0.11} ${0.02 * Math.sin(r * 2)} ${Math.sin(r) * 0.11}`, material: holo('#ffd54f', 0.9) });
      });
    },

    robotaxi(g, accent) {
      const carrosserie = 'color: #f2f2f2; roughness: 0.35; metalness: 0.3';
      const vitre = 'color: #1b2230; roughness: 0.1; metalness: 0.6';
      f(g, 'a-box', { width: 0.62, height: 0.2, depth: 1.4, position: '0 0 0', material: carrosserie });
      f(g, 'a-box', { width: 0.56, height: 0.17, depth: 0.75, position: '0 0.18 -0.05', material: vitre });
      f(g, 'a-box', { width: 0.6, height: 0.01, depth: 0.04, position: '0 0.02 0.701', material: `color: ${accent}; emissive: ${accent}; emissiveIntensity: 1` });
      // Lidar sur le toit
      f(g, 'a-cylinder', { radius: 0.06, height: 0.07, position: '0 0.3 -0.05', material: 'color: #2a2d33; roughness: 0.5' });
      f(g, 'a-cylinder', { radius: 0.062, height: 0.015, position: '0 0.31 -0.05', material: `color: ${accent}; emissive: ${accent}; emissiveIntensity: 1`,
        animation: 'property: rotation; to: 0 360 0; loop: true; dur: 1200; easing: linear' });
      [[-0.32, 0.45], [0.32, 0.45], [-0.32, -0.45], [0.32, -0.45]].forEach(([x, z]) => {
        f(g, 'a-cylinder', { radius: 0.11, height: 0.07, rotation: '0 0 90', position: `${x} -0.1 ${z}`, material: 'color: #1a1a1a; roughness: 0.9' });
      });
    },

    essai(g, accent) {
      f(g, 'a-torus-knot', { radius: 0.07, 'radius-tubular': 0.018, p: 2, q: 3, 'segments-tubular': 64,
        material: `color: ${accent}; emissive: ${accent}; emissiveIntensity: 0.3; roughness: 0.3; metalness: 0.5` });
    }
  };
})();
