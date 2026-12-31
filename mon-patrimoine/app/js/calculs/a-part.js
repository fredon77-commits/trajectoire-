// Un compte mis à part : celui d'une activité, d'une association. Son solde reste sous les yeux, il n'entre dans aucun calcul. Ses lignes le suivent, et reviennent avec lui.
import { comptesDe, retirerComptes } from "./budget.js";

const liste = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object" && y.id) : []);
export const aPart = (E) => liste(E.aPart);

/** À appeler dans maj(). depuis : le premier mois touché, les mois d'avant gardent leur histoire. neuf : l'identifiant du compte courant à créer quand il ne reste plus rien. */
export function mettreAPart(E, id, { depuis, jour, neuf }) {
  const cles = Object.keys(E.mois).filter((k) => k >= depuis && E.mois[k].comptes.some((c) => c.id === id)).sort(), c = (E.mois[depuis] || E.mois[cles[0]])?.comptes.find((x) => x.id === id); if (!c) return false; const avec = {};
  for (const k of cles) {
    const m = E.mois[k], a = (x) => x.compte === id, seul = (d) => comptesDe(d).length === 1 && comptesDe(d)[0] === id, V = (m.virementsFaits || []).filter((v) => v.de === id || v.vers === id), suivi = {};
    for (const [l, f] of [["charges", a], ["revenus", a], ["depenses", seul]]) if (m[l].some(f)) suivi[l] = m[l].filter(f); if (V.length) suivi.virementsFaits = V; if (Object.keys(suivi).length) avec[k] = suivi;
    const comptes = m.comptes.length > 1 ? m.comptes : [...m.comptes, { id: neuf, personne: c.personne, nom: "Compte courant", solde: null }];
    // L'argent déjà passé d'un compte à l'autre est dans les soldes : il devient une rentrée ou une charge de la maison, déjà comptée.
    const ligne = (v, nom, compte) => ({ id: `ap-${v.id}`, nom, montant: v.montant, compte, etat: "inclus", unefois: true });
    E.mois[k] = retirerComptes({
      ...m, comptes, charges: [...m.charges.filter((x) => !a(x)), ...V.filter((v) => v.vers === id).map((v) => ligne(v, `Versé sur ${c.nom || "mon compte à part"}`, v.de))],
      revenus: [...m.revenus.filter((x) => !a(x)), ...V.filter((v) => v.de === id).map((v) => ligne(v, `Versé par ${c.nom || "mon compte à part"}`, v.vers))], depenses: m.depenses.filter((d) => !seul(d)),
    }, [id]);
  }
  E.aPart = [...aPart(E).filter((x) => x.id !== id), { id, nom: c.nom || "Compte", personne: c.personne, solde: Number.isFinite(c.solde) ? c.solde : null, soldeLe: c.soldeLe || (Number.isFinite(c.solde) ? jour : null), ...(Number.isFinite(c.solde) ? { sorti: c.solde } : {}), avec }]; return true;
}
/** Le compte revient dans le mois et les suivants, avec ses lignes. */
export function remettreAuMois(E, id, depuis) {
  const x = aPart(E).find((y) => y.id === id); if (!x) return false; const { avec = {}, sorti, bouge, ...c } = x, dedans = (y) => (bouge && y.etat === "passe" ? { ...y, etat: "inclus" } : y); // solde repris depuis : ce qui était passé est déjà dedans
  for (const k of Object.keys(E.mois).filter((y) => y >= depuis)) {
    const m = E.mois[k], S = avec[k] || {}, pris = (l) => new Set(m[l].map((y) => y.id)), revenir = (l) => { const P = pris(l); return liste(S[l]).filter((y) => !P.has(y.id)).map(dedans); };
    if (m.comptes.some((y) => y.id === id)) continue; const V = liste(S.virementsFaits), faits = new Set(V.map((v) => `ap-${v.id}`));
    E.mois[k] = { ...m, comptes: [...m.comptes, { id, personne: c.personne, nom: c.nom, solde: k === depuis ? c.solde : null, ...(k === depuis && c.soldeLe ? { soldeLe: c.soldeLe } : {}) }],
      charges: [...m.charges.filter((y) => !faits.has(y.id)), ...revenir("charges")], revenus: [...m.revenus.filter((y) => !faits.has(y.id)), ...revenir("revenus")], depenses: [...m.depenses, ...revenir("depenses")], virementsFaits: [...(m.virementsFaits || []), ...V.map((v) => (bouge && !v.inclus ? { ...v, inclus: true, vu: id } : v))] };
  }
  E.aPart = aPart(E).filter((y) => y.id !== id); if (!E.aPart.length) delete E.aPart; return true;
}
