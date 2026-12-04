/*
 * <alfred-bouton> — bouton flottant d'Alfred, le guide IA du Musée 2046.
 * (Copie du kit logo/guide-ia/alfred, adaptée au site : aucune animation en continu, pas d'ombre.)
 *
 * Utilisation :
 *   <script src="alfred-bouton.js" defer></script>
 *   <alfred-bouton></alfred-bouton>
 *
 *   document.querySelector('alfred-bouton')
 *     .addEventListener('alfred:ouvrir', () => { ... ouvrir le chat ... });
 *
 * Attributs (tous facultatifs) :
 *   texte="Une question ?"   étiquette affichée à côté du bouton ; texte="" pour la masquer
 *   theme="clair|sombre|auto" clair par défaut ; « auto » suit le thème clair/sombre du système
 *   position="droite|gauche" coin de l'écran (bas droite par défaut)
 *   statique                 bouton placé dans le flux de la page au lieu d'être fixé à l'écran
 *   ouvert                   à poser/retirer par le site quand le chat est ouvert (met à jour aria-expanded)
 *
 * Variables CSS (sur la balise ou un parent) :
 *   --alfred-taille (64px), --alfred-marge (24px), --alfred-encre (#141414), --alfred-fond (#ffffff)
 *
 * Événement émis au clic ou à la touche Entrée/Espace : « alfred:ouvrir » (bubbles, composed).
 */
(() => {
  if (customElements.get('alfred-bouton')) return;

  const SVG = `
<svg viewBox="0 4 256 256" aria-hidden="true" focusable="false">
  <path class="alf-bulle" d="M44 190V114A84 84 0 0 1 212 114V190H100L60 226V190Z"/>
  <path class="alf-cheveux" d="M36 106C20 108 16 126 26 134C14 142 20 160 34 158C30 170 40 178 52 172V106ZM220 106C236 108 240 126 230 134C242 142 236 160 222 158C226 170 216 178 204 172V106Z"/>
  <path class="alf-sourcils" d="M76 98C86 84 104 82 116 90L112 98C102 92 88 94 78 106ZM180 98C170 84 152 82 140 90L144 98C154 92 168 94 178 106Z"/>
  <path class="alf-lunettes" d="M84 120H118A17 17 0 0 1 84 120M138 120H172A17 17 0 0 1 138 120M118 122Q128 118 138 122"/>
  <path class="alf-nez" d="M126 126Q132 136 124 140"/>
  <path class="alf-moustache" d="M128 144C108 140 88 148 82 172C92 164 104 164 114 168L128 158L142 168C152 164 164 164 174 172C168 148 148 140 128 144Z"/>
  <path class="alf-noeud" d="M100 208L128 220L156 208V234L128 222L100 234Z"/>
</svg>`;

  const CSS = `
:host {
  --t: var(--alfred-taille, 64px);
  --m: var(--alfred-marge, 24px);
  --encre: var(--alfred-encre, #141414);
  --fond: var(--alfred-fond, #ffffff);
  position: fixed; right: var(--m); bottom: var(--m); z-index: 1000;
  display: flex; align-items: center; gap: 12px; flex-direction: row-reverse;
  font: 500 14px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
}
:host([position="gauche"]) { right: auto; left: var(--m); flex-direction: row; }
:host([statique]) { position: static; display: inline-flex; }
:host([theme="sombre"]) { --encre: var(--alfred-encre, #ffffff); --fond: var(--alfred-fond, #141414); }
@media (prefers-color-scheme: dark) {
  :host([theme="auto"]) { --encre: var(--alfred-encre, #ffffff); --fond: var(--alfred-fond, #141414); }
}

button {
  width: var(--t); height: var(--t); padding: calc(var(--t) * .14);
  border: 0; border-radius: 50%; cursor: pointer;
  background: var(--fond); color: var(--encre);
  box-shadow: 0 0 0 1px rgb(127 127 127 / .28);
  transition: transform .2s ease;
  -webkit-tap-highlight-color: transparent;
}
button:hover { transform: translateY(-2px); }
button:active { transform: translateY(0) scale(.96); }
button:focus-visible { outline: 3px solid var(--encre); outline-offset: 3px; }
svg { display: block; width: 100%; height: 100%; overflow: visible; }

.alf-bulle { fill: var(--fond); stroke: currentColor; stroke-width: 16; stroke-linejoin: round; }
.alf-cheveux, .alf-sourcils, .alf-moustache, .alf-noeud { fill: currentColor; }
.alf-lunettes, .alf-nez { fill: none; stroke: currentColor; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
.alf-sourcils, .alf-moustache, .alf-noeud { transform-box: fill-box; transform-origin: 50% 50%; }


/* Survol / focus : sourcils levés, moustache qui frétille, nœud qui se redresse. */
.alf-sourcils { transition: transform .18s ease; }
button:hover .alf-sourcils, button:focus-visible .alf-sourcils { transform: translateY(-9px); }
button:hover .alf-moustache, button:focus-visible .alf-moustache { animation: fretille .5s ease-in-out 2; }
button:hover .alf-noeud, button:focus-visible .alf-noeud { animation: noeud .5s ease-in-out; }
@keyframes fretille { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-5deg); } 75% { transform: rotate(5deg); } }
@keyframes noeud { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-8deg); } }

.etiquette {
  background: var(--encre); color: var(--fond);
  padding: 9px 14px; border-radius: 999px; white-space: nowrap;
  opacity: 0; transform: translateX(6px); pointer-events: none;
  transition: opacity .2s ease, transform .2s ease;
}
:host([position="gauche"]) .etiquette { transform: translateX(-6px); }
:host(:hover) .etiquette, :host(:focus-within) .etiquette, :host(.accueil) .etiquette { opacity: 1; transform: none; }
.etiquette:empty { display: none; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}`;

  class AlfredBouton extends HTMLElement {
    static get observedAttributes() { return ['texte', 'ouvert']; }

    constructor() {
      super();
      const racine = this.attachShadow({ mode: 'open' });
      racine.innerHTML = `<style>${CSS}</style>
        <button type="button" part="bouton" aria-label="Poser une question à Alfred, le guide du musée"
                aria-haspopup="dialog" aria-expanded="false">${SVG}</button>
        <span class="etiquette" part="etiquette" aria-hidden="true"></span>`;
      this._bouton = racine.querySelector('button');
      this._etiquette = racine.querySelector('.etiquette');
      this._bouton.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('alfred:ouvrir', { bubbles: true, composed: true }));
      });
    }

    connectedCallback() {
      this._majTexte();
      // L'étiquette s'affiche quelques secondes à l'arrivée sur la page, puis seulement au survol.
      if (!this.hasAttribute('statique') && this.getAttribute('texte') !== '') {
        this.classList.add('accueil');
        this._minuteur = setTimeout(() => this.classList.remove('accueil'), 4000);
      }
    }

    disconnectedCallback() { clearTimeout(this._minuteur); }

    attributeChangedCallback(nom) {
      if (nom === 'texte') this._majTexte();
      if (nom === 'ouvert') this._bouton.setAttribute('aria-expanded', String(this.hasAttribute('ouvert')));
    }

    _majTexte() {
      const t = this.getAttribute('texte');
      this._etiquette.textContent = t === null ? 'Une question ?' : t;
    }

    /** Donne le focus au bouton (utile pour le rendre quand le chat se ferme). */
    focus() { this._bouton.focus(); }
  }

  customElements.define('alfred-bouton', AlfredBouton);
})();
