// Mieux ranger ce qui est déjà dans le mois : un transfert entre ses comptes ou un achat de placement n'est pas une dépense.
// On relit les lignes importées avec leur signature (date|montant|libellé). Rien n'est lu ailleurs que dans le mois.
import { classer, plat, retenable, retenir } from "./classement.js";
import { CATEGORIES } from "../contenu/marchands.js";
const HORS = new Set(["virement-interne", "epargne", "a-ignorer"]);
export const deSig = (sig) => { const p = String(sig ?? "").split("|"); return p.length < 3 || !/^\d{4}-\d\d-\d\d$/.test(p[0]) || !Number.isFinite(+p[1]) ? null : { date: p[0], montant: +p[1], libelle: p.slice(2).join("|").replace(/#\d+$/, "") }; };

/** Toutes les lignes importées du mois, avec l'endroit où elles sont rangées. */
export function importees(m) {
  const L = [], vus = new Set(), compteDe = new Map((m.releves || []).flatMap((r) => (r.ops || []).map((o) => [o.sig, r.compte])));
  const poser = (sig, ou) => { const o = deSig(sig); if (!o || vus.has(ou.id)) return; vus.add(ou.id); L.push({ ...o, id: ou.id, sig, compte: compteDe.get(sig) ?? null, ou }); };
  for (const d of m.depenses || []) for (const o of d.ops || []) if (o.sig) poser(o.sig, { id: o.id, quoi: "depense", d, o });
  for (const r of m.releves || []) for (const o of r.ops || []) { const x = o.ligne && o.montant > 0 && (m.revenus || []).find((y) => y.id === o.ligne && !y.repris); if (x) poser(o.sig, { id: o.id, quoi: "revenu", x }); }
  return L;
}
const VIDE = 5; // jours de suite sans relevé avant de le dire : une semaine calme n'est pas un trou
/** Les jours que les relevés importés ne montrent pas, compte par compte : [{ compte, trous: [[du, au]] }] (jours du mois). Un compte sans relevé n'y est pas : la personne le remplit à la main. */
export function manques(m, jour) {
  if (!m?.releves?.length || m.cle > jour.slice(0, 7)) return []; const [a, mo] = m.cle.split("-").map(Number), fin = m.cle === jour.slice(0, 7) ? +jour.slice(8) - 1 : new Date(a, mo, 0).getDate(), par = new Map();
  for (const r of m.releves) { const c = r.compte ?? m.comptes[0]?.id; if (r.du && r.au && m.comptes.some((x) => x.id === c)) (par.get(c) ?? par.set(c, []).get(c)).push([+r.du.slice(8), +r.au.slice(8)]); }
  return [...par].map(([compte, L]) => { const trous = []; let j = 1; for (const [du, au] of [...L.sort((x, y) => x[0] - y[0]), [fin + 1, fin + 1]]) { if (du - j >= VIDE) trous.push([j, du - 1]); j = Math.max(j, au + 1); } return { compte, trous }; }).filter((x) => x.trous.length);
}
const relire = (e, m, L) => classer(L, { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes, personnes: [...(e.personnes || []), { nom: e.prenom }], appris: e.appris });

/** Ce qui n'est pas à sa place : { groupes: [{ cle, vers, poste, L, total }], personnes: [{ cle, nom, L, total }] }. */
export function aRevoir(e, m) {
  const L = importees(m), groupes = new Map(), personnes = new Map(); if (!L.length) return { groupes: [], personnes: [] };
  const mettre = (M, k, x, o) => { const g = M.get(k) ?? M.set(k, { cle: k, ...x, L: [], total: 0 }).get(k); g.L.push(o); g.total += Math.abs(o.montant); };
  for (const o of relire(e, m, L)) {
    const { d, quoi } = o.ou; if (o.ou.o?.rembourse || o.ou.o?.garder) continue;
    if (HORS.has(o.genre)) { if (o.sur) mettre(groupes, o.genre, { vers: o.genre }, o); else if (quoi === "depense") mettre(personnes, o.cle, { nom: o.nom }, o); continue; }
    if (quoi !== "depense" || !d.fin || o.genre !== "depense" || o.montant > 0) continue;
    if (o.cat === "proches") { mettre(personnes, o.cle, { nom: o.nom }, o); continue; }
    if (!o.sur || !o.poste || o.poste === d.id) continue; const p = m.depenses.find((x) => x.id === o.poste) || m.depenses.find((x) => plat(x.nom) === plat(o.poste)); if (p === d) continue;
    const nom = p?.nom || o.poste; mettre(groupes, `depense|${plat(nom)}`, { vers: "depense", poste: nom, icone: p?.icone || Object.values(CATEGORIES).find((c) => c.nom === nom)?.icone || "tag" }, o);
  }
  const tri = (M) => [...M.values()].sort((a, b) => b.total - a.total); return { groupes: tri(groupes), personnes: tri(personnes) };
}

/** Sort des lignes de l'endroit où elles sont, et les met à leur place. vers : virement-interne, epargne, a-ignorer ou depense (avec un poste). */
export function deplacerVers(m, L, { vers, poste = null, icone = "tag", sorte = null }, { epargne = true, id = () => `r-${Math.random().toString(36).slice(2, 10)}` } = {}) {
  let cible = null; if (vers === "depense") { cible = m.depenses.find((d) => plat(d.nom) === plat(poste)); if (!cible) { cible = { id: id(), nom: String(poste).slice(0, 40), icone, budget: null, compte: L[0]?.ou.d?.compte ?? m.comptes[0]?.id ?? null, ops: [] }; const i = m.depenses.findIndex((d) => d.fin); if (i < 0) m.depenses.push(cible); else m.depenses.splice(i, 0, cible); } }
  for (const { ou, montant } of L) {
    if (ou.quoi === "revenu") { const x = m.revenus.find((y) => y.id === ou.x.id); if (!x) continue; x.montant = (x.montant || 0) - montant; if (x.montant <= 0) m.revenus = m.revenus.filter((y) => y !== x); for (const r of m.releves || []) for (const o of r.ops || []) if (o.id === ou.id) delete o.ligne; continue; }
    const d = m.depenses.find((x) => (x.ops || []).some((o) => o.id === ou.id)), o = d?.ops.find((y) => y.id === ou.id); if (!o || d === cible) continue; d.ops = d.ops.filter((y) => y !== o);
    if (cible) (cible.ops ??= []).push(o);
    else if (vers === "epargne" && epargne && o.montant > 0) (m.versements ??= []).push({ id: `v-${o.id}`, montant: o.montant, nom: o.note || "", date: o.date, sig: o.sig, ...(sorte ? { sorte } : {}), ...(o.inclus ? { inclus: true } : {}) });
  }
}

/** Les lignes du mois du même commerçant, ou de la même personne, qu'une dépense importée. */
export function pareilles(e, m, opId) { const R = relire(e, m, importees(m)), o = R.find((x) => x.ou.id === opId); return o ? { o, L: R.filter((x) => x.cle === o.cle && x.nature === o.nature && x.ou.quoi === "depense" && x.montant < 0) } : null; }

/** « Toujours comme ça » : retenu pour les prochains imports. D'une personne, on garde la réponse, jamais le nom. */
export function retenirPour(e, o, choix) { if (!retenable(o)) return false; e.appris = retenir(e.appris || { marchands: {}, formats: {} }, o, choix); return true; }
