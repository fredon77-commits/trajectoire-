// Une main qui tremble, un clavier, un lecteur d'écran : ce qui protège les gestes, au même endroit pour toute l'appli.

// --- double appui ---------------------------------------------------------------
// Le premier appui change l'écran, le second tombe sur ce qui vient d'arriver sous le doigt. On l'ignore, plus longtemps quand il supprime ou valide.
const PRES = 40, DELAI = 600, DELAI_SUITE = 700, DELAI_GRAVE = 1500, DELAI_MEME = 420;
const grave = (el) => /suppr|effacer|retirer|vider|confirmer-oui/.test(el.dataset.a) || /^(Supprimer|Retirer|Effacer)/.test(el.getAttribute("aria-label") || "") || el.matches(".danger, .rouge");
// « Je valide » et « Continuer » sont toujours au même endroit : la question suivante arrive sous le doigt une demi-seconde plus tard. On laisse le temps de la voir, pas plus : au-delà, le toucher est voulu.
const suite = (el) => /^(?:valider-etape|soldes-ok)$/.test(el.dataset.a);
// Le même bouton touché deux fois coup sur coup : une case cochée puis décochée, un écran sauté. Seuls les plus, les moins, les flèches et les chiffres d'un code se répètent exprès.
const expres = (el) => /-(?:plus|moins|pas|an|chiffre|gomme)$/.test(el.dataset.a);
const identite = (el) => JSON.stringify(Object.entries(el.dataset).filter(([k]) => k !== "k").sort());
let dernier = null;
/** Vrai si cet appui est le deuxième d'un double appui involontaire. Le clavier et les lecteurs d'écran (detail 0) ne tremblent pas. */
export function rebond(el, ev, t = Date.now()) {
  if (!ev.detail) return false;
  const d = dernier, moi = { a: el.dataset.a, qui: identite(el), x: ev.clientX, y: ev.clientY, t };
  if (d && d.qui === moi.qui && t - d.t < DELAI_MEME && !expres(el) && Math.hypot(d.x - moi.x, d.y - moi.y) < PRES) return true;
  if (d && d.qui !== moi.qui && Math.hypot(d.x - moi.x, d.y - moi.y) < PRES && t - d.t < (grave(el) ? DELAI_GRAVE : suite(el) ? DELAI_SUITE : d.a !== moi.a ? DELAI : 0)) return true;
  dernier = moi; return false;
}

// --- curseur et annonces ------------------------------------------------------------
/** Dit une phrase au lecteur d'écran, sans rien montrer. */
export function annoncer(t) {
  const z = document.getElementById("annonce"); if (!z) return;
  z.textContent = ""; setTimeout(() => { z.textContent = t; }, 60);
}
const perdu = () => { const a = document.activeElement; return !!a && (a === document.body || !a.isConnected); };
/** Le curseur reprend au titre de ce qui est affiché. Avec force : même s'il est encore quelque part (nouvel écran). */
export function recentrer({ force = false } = {}) {
  if (!force && !perdu()) return;
  const f = [...document.querySelectorAll(".voile:not(.sort)")].pop(), t = f ? f.querySelector("h2") : document.querySelector("#app h1") || document.querySelector("#app .h-titre"); if (!t) return;
  t.tabIndex = -1; t.focus({ preventScroll: true });
}
/** Après une suppression, la ligne touchée n'existe plus : le curseur va sur « Annuler ». */
export const versAnnuler = () => { if (perdu()) document.querySelector('#bulles [data-a="bulle-annuler"]')?.focus({ preventScroll: true }); };
/** « Annuler » reste tant qu'une personne au clavier est dessus. */
export const surAnnuler = () => !!document.querySelector('#bulles [data-a="bulle-annuler"]:focus-visible');

// --- flèches dans les choix -----------------------------------------------------------
document.addEventListener("keydown", (ev) => {
  const sens = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key], el = ev.target.closest?.('[role="radio"]'), g = el?.closest('[role="radiogroup"]'); if (!sens || !g) return;
  const L = [...g.querySelectorAll('[role="radio"]')].filter((x) => !x.disabled), i = L.indexOf(el), but = L[(i + sens + L.length) % L.length]; ev.preventDefault(); if (but === el) return;
  const rang = L.indexOf(but); but.focus(); but.click();
  setTimeout(() => { if (perdu()) [...document.querySelectorAll(`[role="radiogroup"][aria-label="${CSS.escape(g.getAttribute("aria-label") || "")}"] [role="radio"]`)][rang]?.focus(); }, 60);
});
