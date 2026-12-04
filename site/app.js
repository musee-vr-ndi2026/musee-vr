/*
 * Musée 2046 — site 2D (page d'accueil). La visite VR est dans vr.html.
 * Données : data/salles.json (les 5 salles : thème, années, image) et data/objets.json (les 50 objets de l'équipe).
 * Animations : GSAP + ScrollTrigger + Lenis. Sans ces bibliothèques (ou avec « réduire les animations »),
 * le site reste entièrement lisible, simplement sans effets.
 */
// ?capture : page statique et hauteurs fixes, pour faire des captures d'écran de toute la page
const CAPTURE = new URLSearchParams(location.search).has('capture');
if (CAPTURE) document.documentElement.classList.add('capture');
const ANIME = !CAPTURE && window.gsap && window.ScrollTrigger && !matchMedia('(prefers-reduced-motion: reduce)').matches;

const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Statut de chaque objet (catalogue de l'équipe), affiché dans sa fiche
const STATUTS = {
  'existant': { court: 'Existe déjà', texte: 'Cet objet existe déjà aujourd\'hui.' },
  'prototype ou en développement': { court: 'En développement', texte: 'C\'est un prototype, encore en développement.' },
  'scénario futur': { court: 'Scénario futur', texte: 'C\'est un scénario imaginé pour le futur : il n\'existe pas encore.' }
};
const statutDe = (o) => STATUTS[o.statut] || STATUTS['prototype ou en développement'];
const DEBUT = 2026;
const FIN = 2046;

// « Réacteur à fusion compact » -> « reacteur-a-fusion-compact » (même identifiant que le guide IA)
const identifiant = (nom) => nom.replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64);

let lenis = null;

Promise.all([
  fetch('data/salles.json').then((r) => r.json()),
  fetch('data/objets.json').then((r) => r.json())
]).then(([salles, objetsBruts]) => {
  const objets = objetsBruts.map((o) => ({ ...o, id: identifiant(o.nom) }));
  construireCarrousel(salles, objets);
  construireVague(salles, objets);
  construireEtapes(salles, objets);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fiche]');
    if (b) ouvrirFiche(objets.find((o) => o.id === b.dataset.fiche), salles);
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
// Une seule chronologie pour tout le site : chaque salle couvre une période (data/salles.json),
// dans l'ordre du temps. Le carrousel, la frise et le fil du temps suivent les mêmes années.

// Carrousel d'ouverture : une diapositive par salle, avec sa grande image et ses années.
function construireCarrousel(salles, objets) {
  const diapos = document.getElementById('diapos');
  const total = String(salles.length).padStart(2, '0');
  document.getElementById('total').textContent = total;
  diapos.innerHTML = salles.map((s) => `
    <article class="diapo" aria-label="Salle ${s.numero} : ${echapper(s.theme)}, ${s.debut} à ${s.fin}">
      ${s.image
        ? `<div class="diapo-image" role="img" aria-label="Salle ${s.numero}, ${echapper(s.theme)}" style="background-image:url('${echapper(s.image)}')"></div>`
        : `<div class="diapo-image vide"><span>Image à mettre · salle ${s.numero}</span></div>`}
      <div class="diapo-texte">
        <span class="numero">Salle ${String(s.numero).padStart(2, '0')} / ${total}</span>
        <h1><span>${s.debut}</span> <span class="tiret">—</span> <span>${s.fin}</span></h1>
        <p class="titre">${echapper(s.intro)}</p>
      </div>
    </article>`).join('');

  let actuelle = -1;
  const aller = (i) => {
    const n = (i + salles.length) % salles.length;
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
  // « Voir les technologies » : descend jusqu'à l'étape de la salle affichée
  document.getElementById('voir-objets').addEventListener('click', (e) => {
    const cible = document.getElementById(`etape-${salles[actuelle].numero}`);
    if (!cible) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(cible, { offset: -120 });
    else window.scrollTo({ top: cible.getBoundingClientRect().top + scrollY - 120, behavior: 'smooth' });
  });
  aller(0);
}

// Frise : les années 2026 → 2046, découpées en salles ; un point par objet, dans la période de sa salle
function construireVague(salles, objets) {
  const L = 1000, H = 170, m = 20;
  const x = (a) => m + ((a - DEBUT) / (FIN - DEBUT)) * (L - 2 * m);
  const y = (xx) => 90 + 24 * Math.sin(xx / 70) + 9 * Math.sin(xx / 23);
  let d = '';
  for (let xx = 0; xx <= L; xx += 4) d += `${xx ? 'L' : 'M'}${xx},${y(xx).toFixed(1)}`;

  let zones = '', points = '';
  salles.forEach((s, i) => {
    const x0 = x(s.debut);
    const x1 = i < salles.length - 1 ? x(salles[i + 1].debut) : x(FIN);
    zones += `<line x1="${x0}" x2="${x0}" y1="18" y2="150"/>
      <text class="zone-texte" x="${x0 + 6}" y="28">${echapper(s.theme.toUpperCase())}</text>`;
    const liste = objets.filter((o) => o.salle === s.theme);
    liste.forEach((o, j) => {
      const px = x0 + 10 + (j + 0.5) * ((x1 - x0 - 20) / liste.length);
      points += `<circle class="point" data-fiche="${echapper(o.id)}" cx="${px.toFixed(1)}" cy="${y(px).toFixed(1)}" r="5"><title>${echapper(o.nom)} · ${echapper(s.theme)}</title></circle>`;
    });
  });
  const annees = [];
  for (let a = DEBUT; a <= FIN; a += 2) annees.push(`<text class="annee" x="${x(a)}" y="168">${a}</text>`);
  document.getElementById('vague').innerHTML = `<svg viewBox="0 0 ${L} ${H + 6}" role="img" aria-label="Frise des salles et de leurs objets, de 2026 à 2046">
    ${zones}<path class="courbe" id="courbe" d="${d}"/>${annees.join('')}${points}</svg>`;
}

// Fil du temps : une étape par salle, dans l'ordre des années, avec ses objets en étiquettes compactes
function construireEtapes(salles, objets) {
  document.getElementById('etapes').innerHTML = salles.map((s) => {
    const liste = objets.filter((o) => o.salle === s.theme);
    return `<li class="etape" id="etape-${s.numero}" data-annee="${s.debut}">
      <div class="meta">${s.debut} — ${s.fin} · Salle ${String(s.numero).padStart(2, '0')}</div>
      <h3>${echapper(s.theme)}</h3>
      <p>${echapper(s.intro)}</p>
      <ul class="etiquettes">${liste.map((o) => `
        <li><button type="button" data-fiche="${echapper(o.id)}" title="${echapper(statutDe(o).court)}">${echapper(o.nom)}</button></li>`).join('')}
      </ul>
    </li>`;
  }).join('');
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

function ouvrirFiche(o, salles) {
  if (!o) return;
  const statut = statutDe(o);
  const salle = salles.find((s) => s.theme === o.salle);
  document.getElementById('fiche-contenu').innerHTML = `<div class="fiche-contenu">
    <div class="meta">${salle ? `Salle ${String(salle.numero).padStart(2, '0')} · ${salle.debut} — ${salle.fin} · ` : ''}${echapper(o.salle)}</div>
    <h3>${echapper(o.nom)}</h3>
    <p class="accroche">${echapper(o.description)}</p>
    <div class="enjeux"><div><strong>${echapper(statut.court)}</strong>${echapper(statut.texte)}</div></div>
    <a class="pilule pilule-pleine" href="vr.html">Visite 3D / VR ↗</a>
  </div>`;
  const d = document.getElementById('fiche');
  if (d.open) d.close();
  // GSAP mesure l'élément la 1re fois en le déplaçant un instant dans la page : fait sur une fiche
  // déjà ouverte, cela la sort du mode « modal » (elle part hors écran et la page semble bloquée).
  // On le laisse donc mesurer AVANT l'ouverture.
  if (ANIME) gsap.set(d, { y: 0, opacity: 1 });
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
