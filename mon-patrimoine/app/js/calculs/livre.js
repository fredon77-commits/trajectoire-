// Le livre de Pépite : ses petits outils, ce qui est lu, et quand il apparaît. Ici, que du calcul. Les textes sont dans contenu/livre.js, chargés seulement à l'ouverture.
/** Les chapitres de chaque côté, dans l'ordre. Connus sans charger les textes. */
export const CHAPITRES = {
  frugal: ["mots", "racines", "temps", "assez", "regarder", "gros", "gestes", "plaisir", "mains", "autres", "mal", "essai"],
  fire: ["lettres", "origine", "taux", "nombre", "quatre", "ordre", "fuites", "tailles", "secu", "revenus", "ou", "critiques", "apres", "cap"],
};
const TOUS = [...CHAPITRES.frugal, ...CHAPITRES.fire], JOUR = /^\d{4}-\d\d-\d\d$/, objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/** null tant que le livre n'est pas apparu, puis { le, lus: { chapitre: jour } }. */
export function relireLivre(x) { return objet(x) && JOUR.test(x.le) ? { le: x.le, lus: Object.fromEntries(Object.entries(objet(x.lus) ? x.lus : {}).filter(([k, d]) => TOUS.includes(k) && JOUR.test(d))) } : null; }
/** Il apparaît pour qui a activé ses deux mois offerts et se trouve dans le parcours Patrimoine. Une fois apparu, il reste. */
export const doitParaitre = (chemin, parcours) => !!chemin?.cadeau && !chemin.livre && parcours === "patrimoine";
export const lire = (livre, id, jour) => (livre && TOUS.includes(id) && !livre.lus[id] ? { ...livre, lus: { ...livre.lus, [id]: jour } } : livre);
/** Où en est un côté : { n, sur, suite } (suite : le premier chapitre pas encore lu). */
export const avance = (livre, cote) => { const L = CHAPITRES[cote], lus = livre?.lus || {}; return { n: L.filter((id) => lus[id]).length, sur: L.length, suite: L.find((id) => !lus[id]) || null }; };

// --- les trois petits outils ---
/** Le vrai salaire de l'heure, en centimes : { papier, vrai } ou null s'il manque quelque chose. net et frais en centimes, par mois. */
export function vraieHeure({ net, heures, frais = 0, plus = 0 }) {
  if (!(net > 0) || !(heures > 0)) return null; const reste = net - (frais || 0); return { papier: net / heures, vrai: Math.max(0, reste) / (heures + (plus || 0)) };
}
/** Ce que coûte un prix, en minutes de vie. */
export const enMinutes = (prix, heure) => (prix > 0 && heure > 0 ? Math.round((prix / heure) * 60) : null);
export const RENDEMENT = 0.05, FOIS = 25;
/** Combien d'années pour réunir FOIS fois ses dépenses en épargnant cette part (0 à 1) de son revenu net, en partant de zéro. Sans impôt ni frais. */
export function annees(part, { rendement = RENDEMENT, fois = FOIS } = {}) { if (!(part > 0)) return Infinity; if (part >= 1) return 0; return Math.log(1 + (fois * (1 - part) * rendement) / part) / Math.log(1 + rendement); }
export const RETRAITS = [4, 3.5, 3, 2.26];
/** La réserve à réunir pour ces dépenses (centimes par mois), selon la part retirée chaque année. Arrondie à la centaine d'euros. */
export const reserves = (parMois) => RETRAITS.map((r) => ({ part: r, fois: 100 / r, somme: Math.round((parMois * 12 * 100) / r / 1e4) * 1e4 }));

// --- la mise en page, la même pour l'écran et pour la liseuse ---
/** Les espaces qui ne doivent pas se couper : avant ; : ! ? » % €, après «, et dans les nombres. */
export const typo = (t) => t.replace(/ ([;:!?»%€])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0").replace(/(\d) (ans|mois|heures|°C|fois|kg)(?![a-zà-ÿ])/g, "$1\u00a0$2");
const T = (t) => typo(t);
// Le début de chaque ligne en gras, seulement quand toutes les lignes sont faites pareil.
function liste(L) { const n = L.map((x) => x.indexOf(" : ")), gras = n.every((i) => i > 0 && i < 34); return `<ul>${L.map((x, k) => `<li>${gras ? `<b>${T(x.slice(0, n[k]))}</b>${T(x.slice(n[k]))}` : T(x)}</li>`).join("")}</ul>`; }
/** Les blocs d'un chapitre en HTML bien formé. outil(nom) rend le petit outil, ou sa version à lire. */
export function mettreEnPage(corps, outil = () => "") {
  return corps.map((b) => typeof b === "string" ? `<p>${T(b)}</p>`
    : b.h ? `<h3>${T(b.h)}</h3>`
    : b.l ? liste(b.l)
    : b.t ? `<div class="lv-t"><table><thead><tr>${b.t.tete.map((x) => `<th>${T(x)}</th>`).join("")}</tr></thead><tbody>${b.t.rangs.map((r) => `<tr>${r.map((x) => `<td>${T(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : b.ex ? `<div class="lv-ex"><b>Exemple</b><p>${T(b.ex)}</p></div>`
    : b.info ? `<p class="lv-info">${T(b.info)}</p>`
    : b.toi ? `<div class="lv-toi"><b>À toi</b><p>${T(b.toi)}</p></div>`
    : b.o ? outil(b.o) : "").join("\n");
}
/** Le temps de lecture, en minutes. */
export const minutes = (corps) => { const mots = JSON.stringify(corps).split(/\s+/).length; return Math.max(1, Math.round(mots / 210)); };
