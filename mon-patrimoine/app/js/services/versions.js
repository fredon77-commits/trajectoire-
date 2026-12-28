// Les versions d'avant : ce que la baguette ou un import a changé, gardé sur l'appareil pour pouvoir revenir en arrière, même après avoir fermé le site.
// Seul ce qui a changé est gardé, dans la même étagère que le reste : chiffré si la personne a un mot de passe, effacé avec le reste.
//
// garder(retour, { quoi, cle, base }) : à appeler juste après maj(). retour : la fonction rendue par photo(). quoi : ce qui a été fait. cle : le mois concerné. base : ce mois tel qu'il était préparé, s'il vient d'être créé. Rend de quoi annuler, qui tient la liste à jour.
// versions() -> [{ n, quand, quoi, cle, L: [{ l, cle, id, neuf, vide }] }], la plus récente d'abord. L : les lignes ajoutées ou changées ; vide : ce compte n'avait pas de solde avant.
// apresRetour(n) -> les données telles qu'elles seraient après ce retour, sans rien changer. revenirA(n) -> de quoi remettre, ou null.
import { E, enDemo, revenir } from "../etat.js";
import { defaire, elaguer } from "../calculs/surete.js";
import { etagere } from "./coffre.js";

const CLE = "mon-patrimoine:versions", MAX = 5, LS = () => etagere(globalThis.localStorage), memeChose = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lire = () => { try { const L = JSON.parse(LS().getItem(CLE) || "[]"); return Array.isArray(L) ? L.filter((v) => v && v.avant && v.apres && Number.isFinite(v.quand) && Array.isArray(v.L)) : []; } catch { return []; } };
const ecrire = (L) => { for (let n = L.length; n >= 0; n--) try { LS().setItem(CLE, JSON.stringify(L.slice(0, n))); return true; } catch { /* mémoire pleine : les plus anciennes partent */ } return false; };
const enlever = (n) => ecrire(lire().filter((v) => v.n !== n)), poser = (v) => ecrire([v, ...lire().filter((x) => x.n !== v.n)].sort((a, b) => b.n - a.n).slice(0, MAX));
// Annuler retire la version de la liste, remettre la fait revenir, et ainsi de suite.
const suivre = (f, v, la) => () => { const g = f(); if (typeof g !== "function") return g; if (la) enlever(v.n); else poser(v); return suivre(g, v, !la); };

function lignes(avant, apres, base) {
  const L = [], voir = (l, cle, A, P) => { const vieux = new Map((A || []).map((x) => [x.id, x])); for (const x of P || []) { const y = vieux.get(x.id); if (!y || !memeChose(y, x)) L.push({ l, cle, id: x.id, neuf: !y, ...(l === "comptes" && y && y.solde == null && x.solde != null ? { vide: true } : {}) }); } };
  for (const cle of Object.keys(apres.mois || {}).sort()) { const a = avant.mois?.[cle], p = apres.mois[cle]; if (memeChose(a, p)) continue; if (!a && Object.keys(avant.mois || {}).length) { L.push({ l: "mois", cle, id: cle, neuf: true }); if (base?.cle !== cle) continue; } const av = a || (base?.cle === cle ? base : null); for (const l of ["comptes", "revenus", "charges", "depenses"]) voir(l, cle, av?.[l], p[l]); if (av && p.matelas != null && p.matelas !== av.matelas) L.push({ l: "matelas", cle, id: "matelas", neuf: av.matelas == null }); if (av && p.plan && !memeChose(av.plan, p.plan)) L.push({ l: "plan", cle, id: "plan", neuf: !av.plan }); }
  voir("actifs", null, avant.actifs, apres.actifs); return L;
}
// Ce qui a quitté le site entre deux états : une charge retirée de trois mois ne compte qu'une fois.
function partis(avant, apres) {
  const S = new Set(), ids = (L) => new Set((L || []).map((x) => x.id)); for (const cle of Object.keys(apres.mois || {})) { const a = avant.mois?.[cle]; if (!a) continue; for (const l of ["comptes", "revenus", "charges", "depenses"]) { const la = ids(apres.mois[cle][l]); for (const x of a[l] || []) if (!la.has(x.id)) S.add(`${l}|${x.id}`); } }
  const la = ids(apres.actifs); for (const x of avant.actifs || []) if (!la.has(x.id)) S.add(`actifs|${x.id}`); return S.size;
}
export function garder(retour, { quoi, cle = null, base = null }) {
  const P = enDemo() ? null : retour?.paire?.(); if (!P || memeChose(...P)) return retour; const [avant, apres] = elaguer(...P), deja = lire();
  const v = { n: Math.max(0, ...deja.map((x) => x.n || 0)) + 1, quand: Date.now(), quoi, cle, L: lignes(...P, base).slice(0, 200), ...(partis(...P) ? { moins: partis(...P) } : {}), avant, apres }; ecrire([v, ...deja].slice(0, MAX)); return suivre(retour, v, true);
}
export const versions = () => (enDemo() ? [] : lire().map(({ avant, apres, ...v }) => v));
export const apresRetour = (n) => { const v = enDemo() ? null : lire().find((x) => x.n === n); return v ? defaire(v.avant, v.apres, JSON.parse(JSON.stringify(E))) : null; };
export function revenirA(n) { const v = enDemo() ? null : lire().find((x) => x.n === n); return v ? suivre(() => revenir(v.avant, v.apres), v, true)() : null; }
