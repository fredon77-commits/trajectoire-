// L'argent mis de côté se voit à deux endroits : dans le mois (il quitte le compte) et sur le livret (il y arrive). Les deux bougent toujours ensemble.
// suivreMisDeCote(E, avant, jour) passe après chaque changement (etat.js, maj). Dans l'autre sens, la fiche du livret écrit déjà dans le mois (effets.js, noterMois).
//   Un virement lu dans un relevé monte le livret qu'il nomme, s'il n'y en a qu'un. Au moindre doute, rien : « Sur quel livret ? » le demande sur la ligne (ecrans/mois.js).
//   Trace sur le livret : { t: "releve", cle, liste, id }. Supprimer l'opération du livret laisse alors le mois tel quel : le relevé a vu l'argent partir.
import { plat } from "./classement.js";
import { aParts, ajouterOp, classeDe, retirerOp, valoriser } from "./mouvements.js";

const LISTES = ["versements", "revenus"], NOMS = [["livret-jeune", /\blivret jeune\b/], ["livret-a", /\blivret a\b/], ["ldds", /\bldds?\b|developpement durable/], ["lep", /\blep\b|epargne populaire/], ["cel", /\bcel\b|compte epargne logement/], ["pel", /\bpel\b|plan epargne logement/]];
const SORTES = new Set([...NOMS.map(([c]) => c), "livret-bancaire"]), jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
// Un virement de ou vers l'épargne qui vient d'un relevé.
const lu = (l, x) => x.montant > 0 && (l === "versements" ? !!x.sig && !x.ligne : !!x.repris && String(x.id).startsWith("p-"));
const dateDe = (cle, x) => x.date || (x.jour ? `${cle}-${String(x.jour).padStart(2, "0")}` : null);
/** Les livrets qui peuvent recevoir ou rendre cet argent. Une ligne lue ailleurs (version privée) se met à jour toute seule. */
export const livrets = (E) => (E.parcours === "patrimoine" ? (E.actifs || []).filter((a) => SORTES.has(a.classe) && !aParts(a) && !a.lien) : []);
/** Le seul livret que nomme cette ligne, ou null. */
export function livretDit(E, nom) {
  const p = plat(nom), sorte = NOMS.find(([, r]) => r.test(p))?.[0], dit = (t) => plat(t).split(" ").filter((w) => w.length > 2).some((w) => new RegExp(`\\b${w}\\b`).test(p));
  let L = livrets(E).filter((a) => (sorte ? a.classe === sorte : plat(a.nom).length > 3 && p.includes(plat(a.nom)))); if (L.length > 1) { const Q = L.filter((a) => { const q = (E.personnes || []).find((y) => y.id === a.qui); return q && dit(q.nom); }); if (Q.length) L = Q; } return L.length === 1 ? L[0] : null;
}
const traces = (E) => (E.actifs || []).flatMap((a) => (a.ops || []).flatMap((o) => (o.lie || []).filter((l) => LISTES.includes(l.liste) && ["mois", "releve"].includes(l.t)).map((l) => ({ actif: a.id, op: o.id, l }))));
// Un livret lu ailleurs suit tout seul. Noté d'abord ici, le mouvement se défait ici aussi, tant que cette lecture redit le montant d'avant : ensuite, elle le connaît déjà.
const encoreLa = (a, l) => l.vu !== undefined && (a.lien.vu?.valeur ?? null) === l.vu;
const cleDe = (cle, l, id) => `${cle} ${l} ${id}`;
/** Avant un changement : ce qui est déjà dans les mois, et ce qui est relié à un placement. */
export function photoMis(E) { const s = new Map(); if (E?.parcours === "patrimoine") { for (const [cle, m] of Object.entries(E.mois || {})) for (const l of LISTES) for (const x of m[l] || []) if (l === "versements" || x.repris) s.set(cleDe(cle, l, x.id), x.montant); s.traces = traces(E); } return s; }
const remettre = (E, a) => { E.actifs = E.actifs.map((y) => (y.id === a.id ? a : y)); };
/** Met une ligne du relevé sur un livret. Déjà notée à la main sur ce livret, au même montant et à trois jours près : on relie, on n'ajoute rien. À appeler dans maj(). */
export function relierMis(E, { cle, liste, id, actif }, jour) {
  const x = E.mois[cle]?.[liste]?.find((y) => y.id === id), a = E.actifs.find((y) => y.id === actif), d = x && dateDe(cle, x); if (!a || !d || d > jour) return false;
  const lien = { t: "releve", cle, liste, id, ...(a.lien ? { vu: a.lien.vu?.valeur ?? null } : {}) }, t = liste === "versements" ? "achat" : "vente", deja = (a.ops || []).find((o) => o.t === t && !o.initial && o.montant === x.montant && o.d && jours(o.d, d) <= 3 && !o.lie?.some((l) => ["mois", "releve"].includes(l.t)));
  if (deja) { remettre(E, { ...a, ops: a.ops.map((o) => (o === deja ? { ...o, lie: [...(o.lie || []), lien] } : o)) }); return true; }
  const n = `rel-${String(id).replace(/[^\w.:-]/g, "").slice(0, 50)}`; if (a.ops?.some((o) => o.id === n)) return true; const r = ajouterOp(a, { id: n, d, t, montant: x.montant }, { jour }); if (!r.ok) return false;
  remettre(E, { ...r.a, ops: r.a.ops.map((o) => (o.id === n ? { ...o, lie: [lien] } : o)) }); return true;
}
/** Une ligne du relevé qui n'est reliée à rien, alors qu'un livret pourrait la recevoir. */
export function sansLivret(E, cle, liste, x) { if (!lu(liste, x) || x.ailleurs || !livrets(E).length) return false; return !traces(E).some(({ l }) => l.cle === cle && l.liste === liste && l.id === x.id) && /\b(?:livrets?|ldds?|lep|cel|pel|epargne)\b/.test(plat(x.nom)); }
/** L'argent noté « mis de côté » à la main et qui n'est encore sur aucun livret du patrimoine. -> { L, net, des } ou null. Un livret lu ailleurs (version privée) suit déjà tout seul : rien à demander. */
export function sansPlace(E, jour) {
  if (E?.parcours !== "patrimoine" || (E.actifs || []).some((a) => SORTES.has(a.classe) && a.lien)) return null;
  const pris = new Set(traces(E).map(({ l }) => cleDe(l.cle, l.liste, l.id))), L = [];
  // Un versement coché dans le DCA est déjà arrivé sur son support : le compter ici ferait deux fois le même argent.
  const coches = new Set((E.actifs || []).flatMap((a) => (a.ops || []).map((o) => o.id)));
  for (const [cle, m] of Object.entries(E.mois || {})) for (const liste of LISTES) for (const x of m[liste] || []) {
    if (!(x.montant > 0) || (liste === "versements" && (coches.has(`v${x.id}`) || m.plan?.lignes?.some((l) => l.id === x.id))) || x.sig || x.ailleurs || x.ligne || x.sorte || pris.has(cleDe(cle, liste, x.id)) || (liste === "revenus" && (!x.repris || String(x.id).startsWith("p-")))) continue;
    const d = dateDe(cle, x); if (d && d <= jour) L.push({ cle, liste, id: x.id, d, v: liste === "versements" ? x.montant : -x.montant });
  }
  const net = L.reduce((t, x) => t + x.v, 0); return net > 0 ? { L: L.sort((a, b) => a.d.localeCompare(b.d)), net, des: L.reduce((d, x) => (x.d < d ? x.d : d), jour) } : null;
}
/** Range cet argent : sur un livret déjà là (« actif »), ou sur un nouveau (« neuf ») qui vaut « valeur » aujourd'hui. Sans l'un ni l'autre, il est ailleurs, et on n'en parle plus. À appeler dans maj(). */
export function placerMis(E, { actif, neuf, valeur }, jour) {
  const P = sansPlace(E, jour); if (!P) return; const laisser = (x) => { const y = E.mois[x.cle][x.liste].find((z) => z.id === x.id); if (y) y.ailleurs = true; };
  if (neuf) { const relie = valeur >= P.net; E.actifs = [...E.actifs, { ...neuf, valeur: relie ? valeur - P.net : valeur, maj: relie ? P.des : jour }]; if (!relie) return P.L.forEach(laisser); }
  const n = neuf?.id ?? actif, vu = neuf ? "" : E.actifs.find((y) => y.id === n)?.maj || ""; // un montant recopié après coup contient déjà ce virement
  for (const x of P.L) if (!n || (vu && x.d < vu) || !relierMis(E, { cle: x.cle, liste: x.liste, id: x.id, actif: n }, jour)) laisser(x);
  if (neuf) { const a = E.actifs.find((y) => y.id === n); remettre(E, valoriser(a, valeur, jour)); }
}
export function suivreMisDeCote(E, avant, jour) {
  if (E?.parcours !== "patrimoine" || !avant.traces) return;
  // Supprimé ou changé dans le mois : le livret suit. Un placement en parts garde son histoire : on ne sait pas si l'achat a eu lieu.
  for (const { actif, op, l } of avant.traces) {
    const a = E.actifs.find((y) => y.id === actif), o = a?.ops?.find((y) => y.id === op), k = cleDe(l.cle, l.liste, l.id); if (!o || !E.mois[l.cle] || !avant.has(k) || aParts(a) || (a.lien && !encoreLa(a, l)) || !classeDe(a).financier) continue;
    const x = (E.mois[l.cle][l.liste] || []).find((y) => y.id === l.id), v = x ? x.montant : 0; if (x && v === avant.get(k)) continue; if (x && avant.get(k) !== o.montant) continue;
    const r = retirerOp(a, op); if (!r.ok) continue; if (!(v > 0)) { remettre(E, r.a); continue; } const n = ajouterOp(r.a, { id: op, d: o.d, t: o.t, montant: v }, { jour }); if (n.ok) remettre(E, { ...n.a, ops: n.a.ops.map((y) => (y.id === op ? { ...y, lie: o.lie } : y)) });
  }
  // Lu dans un relevé à l'instant : le livret nommé monte ou descend, sauf si son montant a été recopié depuis.
  for (const [cle, m] of Object.entries(E.mois)) for (const liste of LISTES) for (const x of m[liste] || []) if (lu(liste, x) && !avant.has(cleDe(cle, liste, x.id)) && !traces(E).some(({ l }) => l.cle === cle && l.liste === liste && l.id === x.id)) { const a = livretDit(E, x.nom); if (a) relierMis(E, { cle, liste, id: x.id, actif: a.id }, jour); }
}
/** Le mouvement de placement derrière cette ligne du mois : { a, op, seul }, ou null. seul : retirer la ligne du mois ne suffit pas à le défaire (parts, ou montant lu ailleurs), il se retire de son côté. */
export const mouvementDe = (E, cle, liste, id) => { const t = E.parcours === "patrimoine" && traces(E).find(({ l }) => l.cle === cle && l.liste === liste && l.id === id), a = t && E.actifs.find((x) => x.id === t.actif); return a ? { a, op: a.ops.find((o) => o.id === t.op), seul: aParts(a) || (!!a.lien && t.l.vu === undefined) } : null; };
/** Le placement où cet argent est arrivé, ou d'où il vient, ou null. */
export const placeDe = (E, cle, liste, id) => mouvementDe(E, cle, liste, id)?.a ?? null;
/** La ligne d'un relevé, déjà passée sur le compte, que cette opération du livret raconte une deuxième fois. m : le mois. */
export function dejaAuReleve(E, m, liste, montant, d) { const pris = new Set(traces(E).filter(({ l }) => l.cle === m.cle && l.liste === liste).map(({ l }) => l.id)); return (m[liste] || []).find((x) => lu(liste, x) && x.montant === montant && !pris.has(x.id) && dateDe(m.cle, x) && jours(dateDe(m.cle, x), d) <= 3) || null; }
