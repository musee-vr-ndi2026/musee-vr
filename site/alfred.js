/*
 * Alfred — le majordome du Musée 2046 : bulle fixe en bas de l'écran + fenêtre de discussion.
 *
 * Les réponses viennent du guide IA de l'équipe (Netlify Function /api/guide, RAG + NVIDIA).
 * La clé de l'IA reste sur le serveur : le site n'en contient aucune.
 * Les réponses sont affichées en texte brut (textContent), jamais interprétées comme du HTML.
 */
(() => {
  const bouton = document.querySelector('alfred-bouton');
  const fenetre = document.getElementById('alfred-chat');
  const messages = document.getElementById('alfred-messages');
  const formulaire = document.getElementById('alfred-form');
  const champ = document.getElementById('alfred-question');
  const fermer = document.getElementById('alfred-fermer');
  const statut = document.getElementById('alfred-statut');
  if (!bouton || !fenetre) return;

  const historique = [];
  let occupe = false;

  // ---------- Thème : Alfred suit le mode clair / sombre du site ----------
  const majTheme = () => {
    const sombre = document.documentElement.dataset.theme === 'sombre';
    bouton.setAttribute('theme', sombre ? 'sombre' : 'clair');
    bouton.style.setProperty('--alfred-fond', sombre ? '#2e2d2a' : '#ffffff');
    bouton.style.setProperty('--alfred-encre', sombre ? '#f1efea' : '#141414');
  };
  new MutationObserver(majTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  majTheme();

  // ---------- Ouverture / fermeture ----------
  const estOuvert = () => fenetre.classList.contains('ouvert');

  function ouvrir() {
    fenetre.hidden = false;
    requestAnimationFrame(() => fenetre.classList.add('ouvert'));
    bouton.setAttribute('ouvert', '');
    if (!historique.length) dire('alfred', 'Bonjour, et bienvenue au Musée 2046. Je suis Alfred, votre majordome pour la visite. Une technologie, une année entre 2026 et 2046, la réalité virtuelle : que puis-je faire pour vous ?');
    setTimeout(() => champ.focus(), 150);
  }

  function refermer() {
    fenetre.classList.remove('ouvert');
    bouton.removeAttribute('ouvert');
    // Cacher la fenêtre une fois l'animation de fermeture terminée
    setTimeout(() => { if (!estOuvert()) fenetre.hidden = true; }, 220);
    bouton.focus();
  }

  bouton.addEventListener('alfred:ouvrir', () => (estOuvert() ? refermer() : ouvrir()));
  fermer.addEventListener('click', refermer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && estOuvert()) refermer(); });

  // ---------- Messages ----------
  function dire(role, texte, anime) {
    historique.push({ role, texte });
    const m = document.createElement('div');
    m.className = `alfred-msg alfred-msg-${role}${anime ? ' arrive' : ''}`;
    m.textContent = texte;
    messages.appendChild(m);
    messages.scrollTop = messages.scrollHeight;
    return m;
  }

  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = champ.value.trim();
    if (!question || occupe) return;
    champ.value = '';
    dire('visiteur', question);

    occupe = true;
    // Bulle de réflexion pendant qu'Alfred prépare sa réponse
    const reflexion = document.createElement('div');
    reflexion.className = 'alfred-msg alfred-msg-alfred alfred-reflexion';
    reflexion.setAttribute('aria-label', 'Alfred réfléchit');
    reflexion.innerHTML = '<i></i><i></i><i></i>';
    messages.appendChild(reflexion);
    messages.scrollTop = messages.scrollHeight;
    statut.textContent = 'Réfléchit…';
    const debut = performance.now();
    try {
      const reponse = await window.Alfred.repondre(historique.slice());
      // Laisse la bulle de réflexion visible un court instant, même si la réponse est immédiate
      const reste = 700 - (performance.now() - debut);
      if (reste > 0) await new Promise((ok) => setTimeout(ok, reste));
      reflexion.remove();
      dire('alfred', reponse, true);
    } catch (err) {
      console.error('[Alfred]', err);
      reflexion.remove();
      dire('alfred', 'Toutes mes excuses, un léger contretemps m\'empêche de vous répondre. Auriez-vous l\'amabilité de reformuler ?', true);
    } finally {
      statut.textContent = 'Majordome du musée';
      occupe = false;
      champ.focus();
    }
  });

  // ---------- Appel au guide IA ----------
  const API_GUIDE = 'https://musee-vr.netlify.app/api/guide';
  const DELAI_MAX = 28000;          // au-delà, on abandonne (le serveur coupe à 30 s)
  const PAUSE_ENTRE_QUESTIONS = 3000; // évite les rafales : chaque question consomme du quota
  let derniereQuestion = 0;
  const INDISPONIBLE = 'Le guide n\'est pas disponible pour le moment.';

  async function repondreAvecLeGuide(historiqueMessages) {
    const question = historiqueMessages[historiqueMessages.length - 1].texte.trim().slice(0, 500);
    if (question.length < 2) return 'Pourriez-vous préciser votre question ?';

    // Petite pause imposée entre deux questions
    const attente = PAUSE_ENTRE_QUESTIONS - (Date.now() - derniereQuestion);
    if (attente > 0) await new Promise((ok) => setTimeout(ok, attente));
    derniereQuestion = Date.now();

    let r;
    try {
      r = await fetch(API_GUIDE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, persona: 'alfred' }),
        signal: AbortSignal.timeout(DELAI_MAX),
        credentials: 'omit',
        referrerPolicy: 'strict-origin-when-cross-origin'
      });
    } catch (e) {
      return e.name === 'TimeoutError'
        ? 'Je suis navré, la réponse se fait attendre. Pourriez-vous reposer votre question dans un instant ?'
        : INDISPONIBLE;
    }
    let donnees = {};
    try { donnees = await r.json(); } catch { /* réponse illisible */ }
    if (r.status === 429) return 'Beaucoup de questions en peu de temps : accordez-moi quelques secondes, je vous prie.';
    if (!r.ok) return typeof donnees.detail === 'string' ? donnees.detail.slice(0, 300) : INDISPONIBLE;
    const reponse = typeof donnees.reponse === 'string' ? donnees.reponse.trim() : '';
    return reponse ? reponse.slice(0, 2000) : INDISPONIBLE;
  }

  // Lien direct vers la discussion : …/#alfred
  if (location.hash === '#alfred') ouvrir();

  window.Alfred = { repondre: repondreAvecLeGuide, ouvrir, fermer: refermer };
})();
