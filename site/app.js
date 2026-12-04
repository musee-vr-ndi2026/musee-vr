/*
 * Musée 2046 — site 2D (page d'accueil). La visite VR est dans vr.html.
 * Données : data/periodes.json et data/technologies.json (les mêmes que la visite VR).
 * Animations : GSAP + ScrollTrigger + Lenis. Sans ces bibliothèques (ou avec « réduire les animations »),
 * le site reste entièrement lisible, simplement sans effets.
 */
const DEBUT = 2026;
const FIN = 2046;
// ?capture : page statique et hauteurs fixes, pour faire des captures d'écran de toute la page
const CAPTURE = new URLSearchParams(location.search).has('capture');
if (CAPTURE) document.documentElement.classList.add('capture');
const ANIME = !CAPTURE && window.gsap && window.ScrollTrigger && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sources d'une fiche : seulement des liens https (jamais javascript:, data:…)
const sourcesSures = (sources) => (Array.isArray(sources) ? sources : [])
  .filter((s) => s && typeof s.url === 'string' && /^https:\/\//i.test(s.url));

const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let lenis = null;

Promise.all([
  fetch('data/periodes.json').then((r) => r.json()),
  fetch('data/technologies.json').then((r) => r.json())
]).then(([periodes, techs]) => {
  construireCarrousel(periodes);
  construireVague(periodes, techs);
  construireEtapes(periodes, techs);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fiche]');
    if (b) ouvrirFiche(techs.find((t) => t.id === b.dataset.fiche), periodes);
  });
  if (ANIME) animer();
  else {
    // Sans animation : valeurs finales directement
    document.querySelectorAll('.chiffres strong').forEach((el) => { el.textContent = el.dataset.cible; });
  }
  // Lien direct vers une section (ex. index.html#chronologie) : le contenu est généré après le chargement,
  // il faut donc refaire le saut une fois la page construite.
  if (location.hash) {
    requestAnimationFrame(() => {
      const cible = document.querySelector(location.hash);
      if (!cible) return;
      if (ANIME) ScrollTrigger.refresh();
      window.scrollTo(0, cible.getBoundingClientRect().top + scrollY);
    });
  }
}).catch((e) => console.error('[musée] Données introuvables (lancer un serveur local) :', e));

// ================= Construction =================

// Carrousel d'ouverture : une diapositive par salle, avec une grande image.
// Image : champ "image" dans data/periodes.json (sinon un cadre « image à mettre »).
function construireCarrousel(periodes) {
  const diapos = document.getElementById('diapos');
  const total = String(periodes.length).padStart(2, '0');
  document.getElementById('total').textContent = total;
  diapos.innerHTML = periodes.map((p) => `
    <article class="diapo" aria-label="Salle ${p.numero} : ${p.debut} à ${p.fin}">
      ${p.image
        ? `<div class="diapo-image" style="background-image:url('${echapper(p.image)}')"></div>`
        : `<div class="diapo-image vide"><span>Image à mettre · salle ${p.debut}–${p.fin}</span></div>`}
            <div class="diapo-texte">
        <span class="numero">Salle ${String(p.numero).padStart(2, '0')} / ${total}</span>
        <h1><span>${p.debut}</span> <span class="tiret">—</span> <span>${p.fin}</span></h1>
        <p class="titre">${p.actif ? echapper(p.titre) : 'Salle en préparation'}</p>
      </div>
    </article>`).join('');

  let actuelle = -1;
  const aller = (i) => {
    const n = (i + periodes.length) % periodes.length;
    if (n === actuelle) return;
    actuelle = n;
    [...diapos.children].forEach((d, j) => d.classList.toggle('active', j === n));
    document.getElementById('position').textContent = String(n + 1).padStart(2, '0');
    if (ANIME) {
      gsap.fromTo(diapos.children[n].querySelectorAll('h1 span'), { yPercent: 110 },
        { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.15 });
    }
  };
  document.getElementById('precedente').addEventListener('click', () => aller(actuelle - 1));
  document.getElementById('suivante').addEventListener('click', () => aller(actuelle + 1));
  document.getElementById('salles').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') aller(actuelle - 1);
    if (e.key === 'ArrowRight') aller(actuelle + 1);
  });
  aller(0);
}

function construireVague(periodes, techs) {
  const L = 1000, H = 170, m = 20;
  const x = (a) => m + ((a - DEBUT) / (FIN - DEBUT)) * (L - 2 * m);
  const y = (xx) => 90 + 24 * Math.sin(xx / 70) + 9 * Math.sin(xx / 23);
  let d = '';
  for (let xx = 0; xx <= L; xx += 4) d += `${xx ? 'L' : 'M'}${xx},${y(xx).toFixed(1)}`;

  const zones = periodes.map((p) => `<line x1="${x(p.debut)}" x2="${x(p.debut)}" y1="18" y2="150" stroke="rgba(255,255,255,.12)"/>
    <text class="zone-texte" x="${x(p.debut) + 6}" y="28">${p.debut}–${p.fin}</text>`).join('');
  const annees = [];
  for (let a = DEBUT; a <= FIN; a += 2) annees.push(`<text class="annee" x="${x(a)}" y="168">${a}</text>`);
  const parAnnee = {};
  const points = techs.map((t) => {
    const n = (parAnnee[t.horizon] = (parAnnee[t.horizon] || 0) + 1) - 1;
    const px = x(t.horizon) + n * 15 - 7;
    return `<circle class="point" data-fiche="${echapper(t.id)}" cx="${px}" cy="${y(px)}" r="7"><title>${echapper(t.nom)} · ${t.horizon}</title></circle>`;
  }).join('');
  const futurs = periodes.filter((p) => !p.actif).map((p) => {
    const px = x((p.debut + p.fin + 1) / 2);
    return `<circle class="point futur" cx="${px}" cy="${y(px)}" r="7"><title>${p.debut}–${p.fin} : salle en préparation</title></circle>`;
  }).join('');

  document.getElementById('vague').innerHTML = `<svg viewBox="0 0 ${L} ${H + 6}" role="img" aria-label="Frise des technologies de 2026 à 2046">
    ${zones}<path class="courbe" id="courbe" d="${d}"/>${annees.join('')}${futurs}${points}</svg>`;
}

function construireEtapes(periodes, techs) {
  const etapes = [...techs].sort((a, b) => a.horizon - b.horizon).map((t) => ({ annee: t.horizon, t }));
  periodes.filter((p) => !p.actif).forEach((p) => etapes.push({ annee: p.debut, p }));
  etapes.sort((a, b) => a.annee - b.annee);

  document.getElementById('etapes').innerHTML = etapes.map((e) => e.t
    ? `<li class="etape" data-annee="${e.annee}">
        <div class="meta">${e.annee} · ${echapper(e.t.domaine)}</div>
        <h3>${echapper(e.t.nom)}</h3>
        <p>${echapper(e.t.accroche)}</p>
        <button class="pilule" data-fiche="${echapper(e.t.id)}">Lire la fiche</button>
      </li>`
    : `<li class="etape futur" data-annee="${e.annee}">
        <div class="meta">${e.p.debut} → ${e.p.fin}</div>
        <h3>Salle en préparation</h3>
        <p>Les technologies de cette période arrivent bientôt.</p>
      </li>`).join('');
}

// ================= Animations =================

function animer() {
  gsap.registerPlugin(ScrollTrigger);

  // Défilement fluide (ordinateur uniquement, comme sur le site de référence)
  if (window.Lenis && innerWidth > 767) {
    lenis = new Lenis({ duration: 1.2, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const cible = document.querySelector(a.getAttribute('href'));
      if (cible) { e.preventDefault(); lenis.scrollTo(cible, { offset: -20 }); }
    }));
  }

  // En-tête : se cache en descendant, revient en remontant
  const entete = document.getElementById('entete');
  let dernier = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (s) => {
      const y = s.scroll();
      entete.classList.toggle('cache', y > dernier && y > 200);
      entete.classList.toggle('fond', y > 40);
      dernier = y;
    }
  });

  // Ouverture : les lignes montent, l'année défile de 2026 à 2046
  gsap.from('.ouverture-bas', { opacity: 0, y: 20, duration: 1, delay: 0.4 });

  // Manifeste : chaque mot s'allume au fil du défilement
  const p = document.querySelector('.revele');
  p.innerHTML = p.textContent.trim().split(/\s+/).map((m) => `<span class="mot">${echapper(m)}</span>`).join(' ');
  gsap.to('.revele .mot', {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.manifeste', start: 'top 70%', end: 'bottom 60%', scrub: 1 }
  });

  // Chiffres qui comptent
  document.querySelectorAll('.chiffres strong').forEach((el) => {
    const o = { v: 0 };
    gsap.to(o, {
      v: Number(el.dataset.cible), duration: 1.6, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
      onUpdate: () => { el.textContent = Math.round(o.v); }
    });
  });

  // Titres en masque à l'arrivée
  document.querySelectorAll('.titre-section, .donation h2').forEach((t) => {
    gsap.from(t.querySelectorAll('span'), {
      yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: t, start: 'top 85%' }
    });
  });

  // Frise : la courbe se dessine, les points apparaissent
  const courbe = document.getElementById('courbe');
  const long = courbe.getTotalLength();
  gsap.set(courbe, { strokeDasharray: long, strokeDashoffset: long });
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.vague', start: 'top 80%', end: 'bottom 45%', scrub: 1 } });
  tl.to(courbe, { strokeDashoffset: 0, ease: 'none' })
    .from('.vague .point', { scale: 0, transformOrigin: 'center', stagger: 0.05, ease: 'back.out(3)' }, 0.3);

  // Ligne du temps : le trait se remplit, l'année collante suit l'étape en cours
  gsap.to('#trait', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.ligne-temps', start: 'top 60%', end: 'bottom 60%', scrub: true } });
  const annee = document.getElementById('annee-courante');
  document.querySelectorAll('.etape').forEach((e) => {
    gsap.from(e.children, { opacity: 0, y: 40, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 80%' } });
    ScrollTrigger.create({
      trigger: e, start: 'top 60%', end: 'bottom 60%',
      onToggle: (s) => {
        e.classList.toggle('active', s.isActive);
        if (s.isActive && annee.textContent !== e.dataset.annee) {
          gsap.fromTo(annee, { yPercent: 30, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
          annee.textContent = e.dataset.annee;
        }
      }
    });
  });

  // Grand nom du musée qui monte en pied de page
  gsap.from('.pied-marque', { yPercent: 60, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.pied', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  // À propos
  gsap.from(['.grand-texte', '.petit-texte'], { y: 50, opacity: 0, duration: 1.1, stagger: 0.15, ease: 'expo.out', scrollTrigger: { trigger: '.a-propos-grille', start: 'top 80%' } });
  gsap.fromTo('.apercu img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.apercu', start: 'top bottom', end: 'bottom top', scrub: true } });

}

// ================= Fiche et donation =================

function ouvrirFiche(t, periodes) {
  if (!t) return;
  const p = periodes.find((q) => q.numero === t.salle);
  document.getElementById('fiche-contenu').innerHTML = `<div class="fiche-contenu">
    <div class="meta">Horizon ${echapper(t.horizon)} · ${echapper(t.domaine)}</div>
    <h3>${echapper(t.nom)}</h3>
    <p class="accroche">${echapper(t.accroche)}</p>
    <p>${echapper(t.description)}</p>
    <div class="enjeux">
      <div class="plus"><strong>Ce que ça apporte</strong>${echapper(t.plus)}</div>
      <div class="moins"><strong>Ce que ça pose comme problèmes</strong>${echapper(t.moins)}</div>
    </div>
    ${sourcesSures(t.sources).length ? `<p>Sources : ${sourcesSures(t.sources).map((s) => `<a href="${echapper(s.url)}" target="_blank" rel="noopener noreferrer">${echapper(s.titre)}</a>`).join(', ')}</p>` : ''}
    ${t.provisoire ? '<p class="provisoire">Texte provisoire, sources à ajouter.</p>' : ''}
    ${p && p.actif ? '<a class="pilule pilule-pleine" href="vr.html?pos=0,-1">La voir en VR ↗</a>' : ''}
  </div>`;
  const d = document.getElementById('fiche');
  d.showModal();
  if (lenis) lenis.stop();
  d.addEventListener('close', () => lenis && lenis.start(), { once: true });
  if (ANIME) gsap.from(d, { y: 40, opacity: 0, duration: 0.5, ease: 'power3.out' });
}

document.querySelectorAll('dialog .fermer').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
// Bascule clair / sombre (mémorisée dans le navigateur)
const boutonTheme = document.getElementById('theme');
const majTheme = () => {
  const sombre = document.documentElement.dataset.theme === 'sombre';
  boutonTheme.setAttribute('aria-label', sombre ? 'Passer en mode clair' : 'Passer en mode sombre');
};
boutonTheme.addEventListener('click', () => {
  const sombre = document.documentElement.dataset.theme !== 'sombre';
  if (sombre) document.documentElement.dataset.theme = 'sombre';
  else delete document.documentElement.dataset.theme;
  localStorage.setItem('musee-theme', sombre ? 'sombre' : 'clair');
  majTheme();
});
majTheme();

document.getElementById('bouton-don').addEventListener('click', () => { document.getElementById('note-don').hidden = false; });
