/*
 * Démarrage de la visite VR : logique de la page vr.html, sortie du HTML pour
 * permettre une Content-Security-Policy stricte (script-src sans 'unsafe-inline').
 */
(() => {
  // Cache l'aide pendant la VR
  const scene = document.querySelector('a-scene');
  if (scene) {
    scene.addEventListener('enter-vr', () => document.body.classList.add('en-vr'));
    scene.addEventListener('exit-vr', () => document.body.classList.remove('en-vr'));
  }

  // Pour tester vite un endroit précis : vr.html?pos=0,-3&rot=180 (x,z en mètres, rotation en degrés)
  const params = new URLSearchParams(location.search);
  const rig = document.querySelector('#rig');
  if (rig && params.has('pos')) {
    const [x, z] = params.get('pos').split(',').map(Number);
    rig.setAttribute('position', `${x || 0} 0 ${z || 0}`);
  }
  if (rig && params.has('rot')) {
    rig.setAttribute('rotation', `0 ${Number(params.get('rot')) || 0} 0`);
  }
})();
