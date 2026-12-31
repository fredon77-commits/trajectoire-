// Un paiement ne compte qu'une fois : une charge notée à la main, et la ligne qui la paie, lue dans un relevé ou notée en dépense. Dans les deux sens, à l'ajout de la charge comme à l'import.
import { E, M, maj, photo, auj } from "../etat.js";
import { h, ico, eur, agir, bouton, dire, vibrer, dateCourte, pluriel } from "../ui.js";
import { doubles, fondre, relire } from "../calculs/arbre.js";
import { retenable, retenir } from "../calculs/classement.js";
import { dejaDit, oublier } from "../calculs/baguette.js";
import { accorderLies } from "../calculs/rembourser.js";

export const paires = (m) => (m ? doubles(m).filter((p) => !dejaDit(E, p.cle)) : []);
/** Réunit une charge et sa ligne. La charge garde son nom, prend le vrai montant et le vrai jour, et le marchand est retenu : au prochain relevé, il ira droit dans la charge. À appeler dans maj. */
function reunir(k, p) {
  const m = E.mois[k], o = p.l.sig ? relire(E, m, [p.l]).get(p.l.id) : null, R = fondre(m, p); if (!R) return null; accorderLies(E, k, p.l.id);
  const c = m.charges.find((x) => x.id === p.c.id); if (c && p.l.sig) c.vuLe = p.l.date; if (o && retenable(o)) E.appris = retenir(E.appris || { marchands: {}, formats: {} }, o, { genre: "charge", nom: p.c.nom }); return { cle: p.cle, nom: p.c.nom, date: p.l.date, montant: p.l.montant };
}
/** Réunit tout ce qui est sûr et lu dans un relevé. À appeler dans maj. cles : les mois touchés. Rend ce qui a été réuni. */
export function unirSurs(cles = [E.courant]) {
  const F = []; for (const k of cles) for (let i = 0; i < 40; i++) { const p = paires(E.mois[k]).find((x) => x.sur && x.l.sig), r = p && reunir(k, p); if (!r) break; F.push(r); } return F;
}
export const ditUnis = (F) => (F.length === 1 ? `« ${F[0].nom} » était déjà dans tes dépenses, payé le ${dateCourte(F[0].date)} : je ne le compte qu’une fois.` : `${F.length} charges étaient déjà dans tes dépenses. Je ne les compte qu’une fois.`);
/** Après l'ajout ou la correction d'une charge. Rend vrai si quelque chose a été réuni, et l'a dit. */
export function apresCharge() {
  if (!paires(M()).some((p) => p.sur && p.l.sig)) return false; const ici = photo(); let F = []; maj(() => { F = unirSurs(); }); if (!F.length) return false;
  // « Annuler » rend la charge telle qu'écrite et garde les deux : la personne vient de dire que ce n'est pas le même paiement.
  dire(ditUnis(F), { annuler: () => { const refaire = ici(); maj(() => { for (const f of F) oublier(E, { cle: f.cle }, auj()); }); return refaire; }, mot: "Non, garder les deux" }); return true;
}
/** Un doute, ou un double plus ancien : une question, une seule à la fois. */
export function cartePayee(m) {
  const P = paires(m), p = P[0]; if (!p) return ""; const pareil = !p.ecart;
  return `<div class="carte constat" data-k="payee">${ico("receipt", 22)}<div><b>« ${h(p.c.nom)} » : le même paiement ?</b><p>${eur(p.c.montant)} dans tes charges${p.c.jour ? `, le ${p.c.jour}` : ""}. Et « ${h(p.l.nom)} », ${pareil ? "le même montant" : eur(-p.l.montant)}, dans tes dépenses le ${dateCourte(p.l.date).replace(/\.$/, "")}. Si c’est la même chose, je n’en compte qu’un.${P.length > 1 ? ` Encore ${pluriel(P.length - 1, "autre")} après.` : ""}</p><div class="duo">${bouton("Oui, un seul", "paye-oui", { icone: "check", d: { v: p.cle } })}${bouton("Non, deux paiements", "paye-non", { cl: "creux", d: { v: p.cle } })}</div></div></div>`;
}
agir({
  "paye-oui": (d) => { const p = paires(M()).find((x) => x.cle === d.v); if (!p) return; const r = photo(); let f = null; maj(() => { f = reunir(E.courant, p); }); if (!f) return; vibrer([10, 30, 14]); dire(`« ${f.nom} » ne compte plus qu’une fois`, { annuler: r }); },
  "paye-non": (d) => { const r = photo(); maj(() => oublier(E, { cle: d.v }, auj())); vibrer(8); dire("Bien noté : ce sont deux paiements", { annuler: r }); },
});
