// Thème choisi précédemment (clair par défaut), appliqué avant l'affichage pour éviter un flash.
// ?theme=sombre ou ?theme=clair dans l'adresse force le mode (pratique pour partager ou tester).
// (Fichier séparé plutôt que script dans la page : la politique de sécurité interdit les scripts en ligne.)
(() => {
  const choix = new URLSearchParams(location.search).get('theme') || localStorage.getItem('musee-theme');
  if (choix === 'sombre') document.documentElement.dataset.theme = 'sombre';
})();
