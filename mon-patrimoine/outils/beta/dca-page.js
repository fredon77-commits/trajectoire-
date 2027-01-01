// Le DCA de sa page « Mon patrimoine », recopié pour le propriétaire de la page d'essai, à sa demande : chaque portefeuille avec son vrai nom, chaque support, chaque montant, ce qui est déjà versé.
// Les données sont dans la base privée de la page (depart/dca, règle « owner » : lui seul), jamais dans un fichier. La copie se fait une fois par version préparée ; ce qu'il y avait avant reste dans la baguette.
import { E, maj, photo, id, enDemo, noterPatrimoine, moisNom, deMois } from "../../app/js/etat.js";
import { eur, agir, rendre, dire, nav, pluriel, vibrer } from "../../app/js/ui.js";
import { remplacer, degelerDca } from "../../app/js/calculs/dca.js";
import { nommerPf } from "../../app/js/calculs/mouvements.js";
import { cleLieu, lieuDe } from "../../app/js/calculs/lieux-dca.js";
import { classeSupport, pocheDe } from "../../app/js/calculs/patrimoine.js";
import { somme } from "../../app/js/calculs/budget.js";
import { versQuotidien } from "../../app/js/ecrans/comptes-mois.js";
import { ENVELOPPES } from "../../app/js/contenu/classes.js";
import { garder } from "../../app/js/services/versions.js";
import { sources } from "../../app/js/services/cours.js";
import { fiche } from "./pont.js";
import { etatPartage } from "./partage.js";

const MOIS = /^\d{4}-\d{2}$/, texte = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n), sou = (v) => Number.isInteger(v) && v >= 0 && v <= 1e8;
// Sa règle de virements : { charges: [comptes], reserve: { compte: centimes }, payeurs: { compte: [i] }, faits: { mois: [{ de, vers, montant }] } } ou null.
function lireRegle(v) {
  const ids = (L) => (Array.isArray(L) ? L : []).filter((x) => typeof x === "string" && /^[\w-]{1,40}$/.test(x)), charges = ids(v?.charges); if (!charges.length) return null;
  return { charges, reserve: Object.fromEntries(Object.entries(v.reserve || {}).filter(([c, x]) => charges.includes(c) && sou(x) && x > 0)), payeurs: Object.fromEntries(Object.entries(v.payeurs || {}).map(([c, L]) => [c, ids(L)])), faits: Object.fromEntries(Object.entries(v.faits || {}).filter(([k, L]) => MOIS.test(k) && Array.isArray(L)).map(([k, L]) => [k, L.filter((x) => ids([x?.de, x?.vers]).length === 2 && sou(x.montant) && x.montant > 0).map(({ de, vers, montant }) => ({ de, vers, montant }))])) };
}
/** Garde ce qui a la bonne forme : { le, mois, pf: [{ nom, enveloppe, chez, qui, lignes: [{ i, nom, vers, montants: { mois: centimes }, verse: Set(mois) }] }], noms: [{ enveloppe, chez, qui, nom }] } ou null. */
export function lireDca(d) {
  const mois = (Array.isArray(d?.mois) ? d.mois : []).filter((k) => MOIS.test(k)).sort(), lieu = (g) => ({ nom: texte(g?.nom, 40), enveloppe: ENVELOPPES.some((e) => e.id === g?.enveloppe) ? g.enveloppe : null, chez: texte(g?.chez, 40), qui: texte(g?.qui, 30) }), vus = new Set();
  const pf = (Array.isArray(d?.pf) ? d.pf : []).map((g) => ({ ...lieu(g), lignes: (Array.isArray(g?.lignes) ? g.lignes : []).filter((x) => x && typeof x.i === "string" && /^[a-z0-9]{1,20}$/.test(x.i) && !vus.has(x.i) && texte(x.nom, 60) && vus.add(x.i)).map((x) => ({ i: x.i, nom: texte(x.nom, 60), vers: texte(x.vers, 20), montants: Object.fromEntries(Object.entries(x.montants || {}).filter(([k, v]) => mois.includes(k) && sou(v))), verse: new Set((Array.isArray(x.verse) ? x.verse : []).filter((k) => mois.includes(k))) })) })).filter((g) => g.nom && g.enveloppe && g.lignes.length);
  return mois.length && pf.length ? { le: texte(d.le, 40), mois, pf, noms: (Array.isArray(d.noms) ? d.noms : []).map(lieu).filter((x) => x.nom && x.enveloppe), virements: lireRegle(d.virements) } : null;
}
// Une coche posée avant que le mois commence dit « c'est prévu », pas « c'est parti » : elle ne compte pas comme un versement.
const davance = (D, k) => D.le.slice(0, 7) >= k;
const lignesDe = (D, k, e) => D.pf.flatMap((g) => { const qui = e.personnes.find((p) => p.nom.toLowerCase() === g.qui.toLowerCase())?.id || e.personnes[0]?.id || ""; return g.lignes.filter((x) => k in x.montants).map((x) => ({ neuf: `mp-${x.i}-${k}`, nom: x.nom, enveloppe: g.enveloppe, plateforme: g.chez, ...(e.personnes.length > 1 && qui ? { qui } : {}), ...(e.actifs.some((a) => a.id === x.vers) ? { vers: x.vers, classe: e.actifs.find((a) => a.id === x.vers).classe } : {}), montant: x.montants[k], verse: x.verse.has(k) && davance(D, k), etat: "neuf", pf: g.nom })); });
/** Sa règle : quels comptes paient les charges, d'où part chaque placement, les dépenses sur les comptes du quotidien, et les virements déjà faits, gelés. Un compte inconnu ne casse rien : la règle attend. */
export function poserRegle(e, D, cle) {
  const V = D.virements, m = e.mois[cle]; if (!V || !m || !V.charges.every((c) => m.comptes.some((x) => x.id === c))) return false;
  e.virements = { charges: V.charges, reserve: V.reserve }; const vers = m.comptes.filter((c) => !V.charges.includes(c.id)).map((c) => c.id), S = new Set(V.charges);
  for (const [c, L] of Object.entries(V.payeurs)) if (m.comptes.some((x) => x.id === c)) for (const l of [...(m.plan?.lignes || []), ...(m.plan?.garde || [])]) if (L.some((i) => l.id === `mp-${i}-${cle}`)) l.compte = c;
  for (const k of Object.keys(e.mois)) if (k >= cle) e.mois[k] = versQuotidien(e.mois[k], S, vers);
  for (const [k, L] of Object.entries(V.faits)) { const a = e.mois[k]; if (!a || a.virementsGeles) continue; const F = L.map((x, i) => ({ id: `mp-vir-${k}-${i}`, ...x, inclus: true })); a.virementsFaits = [...(a.virementsFaits || []), ...F]; a.virementsGeles = { le: D.le.slice(0, 10), ids: F.map((x) => x.id) }; }
  return true;
}
/** Écrit le DCA dans e. Le dernier mois remplace le sien ; un mois d'avant se note seulement s'il n'y avait rien : c'est la colonne « le mois dernier ». Rend { cle, total, pf, supports, faits } ou null. */
export function copier(e, D) {
  const cle = D.mois.at(-1), m = e.mois[cle]; if (!m) return null; const L = lignesDe(D, cle, e), premier = e.personnes[0]?.id || "";
  m.plan = remplacer(e, m, m.plan, L, { id });
  for (const k of D.mois.slice(0, -1)) { const a = e.mois[k]; if (!a || (a.plan?.lignes?.length && !a.plan.copie)) continue; const T = lignesDe(D, k, e).filter((x) => x.montant > 0).map(({ neuf, verse, etat, pf, ...x }) => { const l = { ...x, id: neuf, fait: verse, actif: null, fixe: true }; return { ...l, poche: pocheDe(classeSupport(l), l.nom) || null }; }); if (T.length) a.plan = { rythme: "mois", montant: somme(T, (l) => l.montant), lignes: T, ecrit: true, perso: true, valide: true, pas: 2, copie: true }; }
  for (const x of L) nommerPf(e, cleLieu(lieuDe(x, e.actifs), premier), x.pf);
  for (const x of D.noms) nommerPf(e, cleLieu({ enveloppe: x.enveloppe, plateforme: x.chez, qui: e.personnes.find((p) => p.nom.toLowerCase() === x.qui.toLowerCase())?.id || premier }, premier), x.nom);
  poserRegle(e, D, cle);
  return { cle, total: somme(L, (x) => x.montant), pf: new Set(L.map((x) => x.pf)).size, supports: L.length, faits: L.filter((x) => x.verse && x.montant > 0).length };
}

const S = { D: null, partage: false }, fait = () => E.vus?.dcaCopie === S.D?.le;
const pret = () => S.D && !enDemo() && E.parcours === "patrimoine" && !!E.mois[S.D.mois.at(-1)];
/** Recopie, garde la version d'avant et propose d'annuler. */
export function recopier() {
  if (!pret()) return null; const r = photo(); let R; if (etatPartage.m) etatPartage.geste = true; // sa copie part aussi sur ses autres appareils
  maj(() => { R = copier(E, S.D); E.vus = { ...E.vus, dcaCopie: S.D.le }; noterPatrimoine(); }); const revient = garder(r, { quoi: "DCA recopié de « Mon patrimoine »", cle: R.cle });
  vibrer(); rendre(); dire(`Ton DCA de « Mon patrimoine » est là : ${pluriel(R.pf, "portefeuille")}, ${pluriel(R.supports, "support")}, ${eur(R.total)}`, { annuler: revient }); return R;
}
agir({ "dca-recopier": () => { recopier(); } });
sources.push({ id: "dca", icone: "repeat", nom: "DCA de « Mon patrimoine »", action: "dca-recopier", detail: () => (pret() ? `${fait() ? "Recopié. Touche pour recopier à nouveau" : "Prêt à recopier"} : ${moisNom(S.D.mois.at(-1))}` : null) });
// Seulement quand ses appareils sont d'accord entre eux, l'écran libre, et une seule fois.
const libre = () => document.visibilityState === "visible" && !nav.feuilles.length && !["importer", "baguette", "scan", "finary", "intro", "accord"].includes(nav.page) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") && (!S.partage || etatPartage.etat === "ok");
/** Les versements déjà recopiés avec une coche posée d'avance redeviennent « à faire », une seule fois. Une coche posée depuis, dans le mois, porte sa date : elle reste. Un DCA que la personne n’a pas validé elle-même revient au premier pas, rien de gelé : elle choisit, elle gèle, elle répartit. Ses lignes et leurs montants ne changent pas. Rend le nombre de lignes. */
export function decocherAvance(e, D) {
  const k = D.mois.at(-1), m = e.mois[k]; if (davance(D, k) || !m?.plan || e.vus?.dcaCoches === D.le) return 0; const X = new Set(m.plan.lignes.filter((l) => l.fait && l.id.startsWith("mp-") && m.versements.some((v) => v.id === l.id && !v.date)).map((l) => l.id)); e.vus = { ...e.vus, dcaCoches: D.le }; if (!X.size) return 0;
  m.plan = { ...m.plan, lignes: m.plan.lignes.map((l) => { if (!X.has(l.id)) return l; const { fait: _, ...r } = l; return { ...r, fait: false }; }) }; m.versements = m.versements.filter((v) => !X.has(v.id)); if (!m.plan.valide) m.plan = degelerDca(m).plan; return X.size;
}
function corrigerAvance() {
  if (!pret() || !libre() || E.vus?.dcaCoches === S.D.le) return; const r = photo(); let n = 0; if (etatPartage.m) etatPartage.geste = true; maj(() => { n = decocherAvance(E, S.D); }); if (!n) return;
  const revient = garder(r, { quoi: "DCA coché d’avance remis à faire", cle: S.D.mois.at(-1) }); rendre(); dire(`Ton DCA ${deMois(S.D.mois.at(-1))} était coché et gelé d’avance. Il repart de zéro : tu choisis, tu gèles, tu répartis`, { annuler: revient });
}
export function tenter() { if (!S.D) return true; if (fait()) { if (davance(S.D, S.D.mois.at(-1)) || E.vus?.dcaCoches === S.D.le) return true; corrigerAvance(); return E.vus?.dcaCoches === S.D.le; } if (!pret() || !libre()) return false; recopier(); return true; }
/** partage : ses appareils se répondent, on attend alors d'avoir leur dernière version. */
export async function brancherDca(partage = false) { S.partage = partage; S.D = lireDca(await fiche("depart/dca")); return !!S.D; }
export const etatDca = S;
