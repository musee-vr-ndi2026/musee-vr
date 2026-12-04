// Carrousel « À propos » : image de présentation puis vidéo (sans son).
(function () {
  const racine = document.getElementById('apercu');
  if (!racine) return;
  const diapos = [...racine.querySelectorAll('.apercu-diapo')];
  const pos = document.getElementById('apercu-pos');
  const video = racine.querySelector('video');
  let i = 0;
  function montrer(n) {
    i = (n + diapos.length) % diapos.length;
    diapos.forEach((d, k) => { d.hidden = k !== i; d.classList.toggle('actif', k === i); });
    pos.textContent = String(i + 1).padStart(2, '0');
    if (video) {
      if (diapos[i].contains(video)) { video.muted = true; video.play().catch(() => {}); }
      else video.pause();
    }
  }
  document.getElementById('apercu-prec').addEventListener('click', () => montrer(i - 1));
  document.getElementById('apercu-suiv').addEventListener('click', () => montrer(i + 1));
})();
