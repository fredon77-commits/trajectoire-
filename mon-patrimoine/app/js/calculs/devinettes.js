// « Devine tes chiffres » : de petites questions dont la réponse est dans ses propres mois. Rien d'inventé : une question qui ne se pose pas vraiment ne sort pas.
// Chaque question : { id, cle, q, choix: [textes], bon: numéro de la bonne, dit: ce que ça veut dire, lecon: la leçon qui va avec }. Le même jour, les mêmes questions dans le même ordre.
// cle : le mois et la question, « 2026-11.premier ». Une fois répondue, elle ne revient plus pour ce mois.
import { endroits, enUnAn, habitudes, plusGros, postesDuMois, surCent } from "./tendances.js";
import { somme } from "./budget.js";

const graine = (s) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 100003, 7);
/** Un mélange toujours pareil pour un même mot : la page peut se redessiner sans que les réponses bougent. */
function melanger(L, mot) { const R = [...L]; let g = graine(mot); for (let i = R.length - 1; i > 0; i--) { g = (g * 7919 + 13) % 100003; const j = g % (i + 1); [R[i], R[j]] = [R[j], R[i]]; } return R; }
// Un faux nombre se distingue au premier coup d'œil : il s'écarte d'au moins un tiers, et s'arrondit comme le vrai.
const pasPour = (v) => (v >= 200000 ? 10000 : v >= 50000 ? 5000 : v >= 10000 ? 1000 : v >= 2000 ? 500 : 100), arrondi = (v, pas) => Math.max(pas, Math.round(v / pas) * pas);
const sommes = (v, mot) => { const pas = pasPour(v), F = [[0.45, 1.6], [0.6, 1.9], [0.35, 0.65], [1.4, 1.9]][graine(mot) % 4]; return [arrondi(v, pas), ...F.map((f) => arrondi(v * f, pas))]; };
const nombres = (n, mot, max = Infinity) => { const F = [[0.5, 1.6], [1.5, 2], [0.4, 0.7]][graine(mot) % 3]; const L = F.map((f) => Math.round(n * f)); return [n, ...L.map((x, i) => (x === n || x > max ? Math.max(0, n - 3 * (i + 1)) : x))]; };

/** La leçon d'une minute qui va avec chaque question. */
const LECON = { premier: "frugal", achats: "noter", sans: "deux-jours", semaine: "par-jour", charges: "charges", an: "abonnements", gros: "usage", tendance: "noter", endroit: "courses", mystere: "abonnements", nuit: "charges", fixes: "charges", abos: "abonnements", passage: "courses", prochaine: "dates", part: "panier", lourd: "patrimoine", monte: "risque", recu: "interets", credit: "patrimoine" };
// Ces questions parlent d'aujourd'hui, pas du dernier mois fini : elles reviennent au plus une fois par mois.
// Et celles-là ne changent presque pas d'un mois à l'autre : une fois par an suffit.
const PAR_AN = new Set(["nuit", "fixes", "abos"]);
const AUJOURDHUI = new Set(["prochaine", "part", "lourd", "monte", "recu", "credit"]);
const LOYER = /\bloyer\b|\bcr[ée]dit (?:immo|maison|appart|logement|habitation)/i;
/** o : { eur, pluriel, nomMois(cle), jours: ["lundi", …] } pour écrire les phrases. Les noms des postes passent par o.h.
 *  Facultatifs : o.fixes, ses charges fixes sur un an ; o.biens, au parcours Patrimoine (voir desBiens) ; o.charges, les charges du dernier mois fini [{ nom, montant }] ; o.abos, { parMois, parAn } ; o.avenir, les charges qui doivent encore partir ce mois-ci [{ nom, montant, jour }], dans l'ordre. */
export function devinettes(L, jour, o) {
  const x = [...L].reverse().find((y) => y.entier && !y.encours) || L.at(-1), Q = [], { eur, pluriel, nomMois, jours, h } = o;
  const poser = (id, q, L0, texte, dit) => { const C = [...new Set(L0.map(texte))]; if (C.length < 2) return; const R = melanger(C, jour + id); Q.push({ id, cle: `${PAR_AN.has(id) ? `${jour.slice(0, 4)}-00` : AUJOURDHUI.has(id) ? jour.slice(0, 7) : x.cle}.${id}`, q, choix: R, bon: R.indexOf(C[0]), dit, lecon: LECON[id] }); };
  if (o.biens) desBiens(o.biens, jour, o, poser); const loyer = desCharges(o, jour, poser); if (!x || !x.entier || x.achats.length < 5) return melanger(Q, jour);
  const mois = nomMois(x.cle), P = postesDuMois(L, x), total = somme(P, (p) => p.v);
  // La première catégorie doit dépasser nettement la deuxième, sinon la question n'a pas une seule réponse.
  if (P.length >= 3 && P[0].v >= P[1].v * 1.15) poser("premier", `Quelle catégorie t’a coûté le plus en ${mois} ?`, P.slice(0, 3), (p) => h(p.nom), `${h(P[0].nom)} : ${eur(P[0].v)}, soit ${Math.round((P[0].v / total) * 100)} € sur 100 € dépensés.`);
  const H = habitudes([x]);
  if (H) {
    poser("achats", `Combien d’achats as-tu notés en ${mois} ?`, nombres(H.n, `${jour}achats`), (n) => String(n), `${H.n} achats, pour ${eur(H.moyen)} en moyenne chacun.`);
    if (H.sans !== null && !H.lu && H.suivis >= 14) poser("sans", `Entre le ${H.du === 1 ? "1er" : H.du} et le ${H.au} ${mois}, combien de jours sans dépense notée ?`, nombres(H.sans, `${jour}sans`, H.suivis), (n) => String(n), H.sans ? `${pluriel(H.sans, "jour")} sur ${H.suivis}. Ces jours-là, rien n’est noté.` : "Aucun : tu as noté au moins une dépense chaque jour.");
  }
  const S = habitudes(L.slice(-3));
  if (S?.semaine && !S.lu) { const R = S.semaine.map((s, i) => ({ v: s.v, i })).sort((a, b) => b.v - a.v); if (R[0].v >= R[1].v * 1.15) poser("semaine", "Quel jour de la semaine te coûte le plus ?", [R[0].i, R[2].i, R[5].i], (i) => `Le ${jours[i]}`, `Le ${jours[R[0].i]}. Le savoir aide à prévoir ce jour-là.`); }
  const c = surCent(x);
  if (c && c.charges >= 10 && c.charges <= 90) poser("charges", `En ${mois}, sur 100 € entrés, combien pour tes charges fixes ?`, [c.charges, ...[-18, 17].map((d) => Math.max(3, c.charges + d))], (n) => `${n} €`, `${c.charges} €. Une charge baissée une fois, c’est de l’argent en plus tous les mois.`);
  const U = enUnAn(L), u = U.length ? U[graine(jour) % Math.min(3, U.length)] : null;
  if (u && u.an >= 12000) poser("an", `« ${h(u.nom)} » : combien en un an${u.vrai ? "" : ", à ce rythme"} ?`, sommes(u.an, `${jour}an`), (v) => eur(v, { rond: true }), `${u.vrai ? "Ce que tu as vraiment dépensé sur 12 mois." : `Environ ${eur(u.mois, { rond: true })} par mois, 12 fois.`} Petite ou grosse, une dépense se juge mieux sur un an.`);
  const G = plusGros(x, 1)[0];
  if (G && G.v >= 2000) poser("gros", `Ton plus gros achat de ${mois}, c’était combien ?`, sommes(G.v, `${jour}gros`), (v) => eur(v, { rond: true }), `${eur(G.v)}${G.nom !== G.poste ? `, « ${h(G.nom)} »` : `, dans « ${h(G.poste)} »`}.`);
  const d = P.filter((p) => p.d !== null && p.sur >= 2 && Math.abs(p.d) >= Math.max(1500, p.moyenne * 0.2))[0];
  if (d) poser("tendance", `En ${mois}, « ${h(d.nom)} » a coûté plus ou moins que d’habitude ?`, d.d > 0 ? ["Plus", "Moins"] : ["Moins", "Plus"], (t) => t, `${eur(Math.abs(d.d), { rond: true })} de ${d.d > 0 ? "plus" : "moins"} : ${eur(d.v, { rond: true })}, contre ${eur(d.moyenne, { rond: true })} d’habitude.`);
  const T = endroits(L), t = T.L[0];
  if (t && t.n >= 4) poser("endroit", `Combien de fois es-tu passé chez « ${h(t.nom)} » en ${T.mois > 1 ? `${T.mois} mois` : mois} ?`, nombres(t.n, `${jour}endroit`), (n) => String(n), `${t.n} fois, pour ${eur(t.v, { rond: true })} en tout. Souvent, ce qui compte, c’est ce qui revient.`);
  const C0 = P.find((p) => p.n >= 4 && /course|supermarch|aliment/i.test(p.nom)), A = o.abos;
  if (C0) poser("passage", `Un passage en « ${h(C0.nom)} », c’est combien en moyenne, en ${mois} ?`, sommes(C0.v / C0.n, `${jour}passage`), (v) => eur(v, { rond: true }), `${eur(C0.v / C0.n)} : ${eur(C0.v)} en ${C0.n} fois.`);
  // « Le chiffre mystère » : le montant est donné, il faut trouver à quoi il correspond. Les autres montants doivent être loin, sinon deux réponses seraient justes.
  if (A && A.parAn >= 6000) { const autres = [loyer && ["Ton loyer ou ton crédit, un mois", loyer.montant], C0 && [`« ${h(C0.nom)} », en ${mois}`, C0.v], ["Toutes tes charges fixes, un mois", x.charges]].filter((y) => y && y[1] > 0 && Math.abs(y[1] - A.parAn) > A.parAn * 0.2); if (autres.length >= 2) poser("mystere", `${eur(A.parAn, { rond: true })}. C’est quoi, chez toi ?`, ["Tes abonnements, sur un an", ...autres.slice(0, 2).map((y) => y[0])], (t) => t, `${eur(A.parMois)} par mois, douze fois. On les oublie parce qu’ils partent tout seuls.`); }
  return melanger(Q, jour);
}
/** Les questions sur ses charges : elles se posent dès le premier mois, sans aucune dépense notée. Rend la ligne du logement, ou undefined. */
function desCharges(o, jour, poser) {
  const { eur, h } = o, rond = (v) => eur(v, { rond: true }), loyer = (o.charges || []).filter((y) => y.montant >= 10000 && LOYER.test(y.nom)).sort((a, b) => b.montant - a.montant)[0], V = o.avenir || [], A = o.abos;
  if (loyer) poser("nuit", "Dormir chez toi, ça revient à combien la nuit ?", sommes(loyer.montant / 30, `${jour}nuit`), rond, `${rond(loyer.montant / 30)} : « ${h(loyer.nom)} », ${eur(loyer.montant)}, divisé par 30 nuits.`);
  if (o.fixes >= 60000) poser("fixes", "Toutes tes charges fixes, en un an, ça fait combien ?", sommes(o.fixes, `${jour}fixes`), rond, `${rond(o.fixes)}, soit ${rond(o.fixes / 12)} par mois. Une charge baissée une fois, c’est de l’argent en plus tous les mois.`);
  if (A && A.parAn >= 6000) poser("abos", "Tes abonnements, en un an, ça fait combien ?", sommes(A.parAn, `${jour}abos`), rond, `${rond(A.parAn)}, soit ${rond(A.parAn / 12)} par mois.`);
  if (V.length >= 3 && V[0].jour < V[1].jour && new Set(V.slice(0, 3).map((y) => y.nom)).size === 3) poser("prochaine", "Quelle charge part la prochaine ?", V.slice(0, 3), (y) => h(y.nom), `« ${h(V[0].nom)} », ${eur(V[0].montant)}, le ${V[0].jour === 1 ? "1er" : V[0].jour}.`);
  return loyer;
}
/** Les questions sur ce que la personne possède. B : { F: [{ nom, v }] ses familles, de la plus grosse à la plus petite, total, dette, P: [{ nom, v }] ses placements, M: [{ nom, p }] leur gain en % depuis l'achat, recu: ce qui a été versé en 12 mois }.
 *  Elles constatent, elles ne disent jamais s'il faut acheter, vendre ou changer quelque chose. */
function desBiens(B, jour, { eur, h }, poser) {
  const rond = (v) => eur(v, { rond: true }), net = (A, k) => A.length >= 3 && A[0][k] >= A[1][k] * 1.15, f = B.F.length > 1 ? B.F[graine(jour) % Math.min(3, B.F.length)] : null, part = f && Math.round((f.v / B.total) * 100);
  if (f && part >= 8 && part <= 92) poser("part", `Sur 100 € que tu possèdes, combien sont dans « ${h(f.nom)} » ?`, [part, ...[-22, 19].map((d) => Math.min(97, Math.max(2, part + d)))], (n) => `${n} €`, `${part} € : ${rond(f.v)}, sur ${rond(B.total)} en tout.`);
  if (net(B.P, "v") && new Set(B.P.slice(0, 3).map((p) => p.nom)).size === 3) poser("lourd", "Ton plus gros placement, c’est lequel ?", B.P.slice(0, 3), (p) => h(p.nom), `« ${h(B.P[0].nom)} », ${rond(B.P[0].v)} aujourd’hui.`);
  if (B.M.length >= 3 && B.M[0].p >= 1 && B.M[0].p - B.M[1].p >= 1 && new Set([0, 1, B.M.length - 1].map((i) => B.M[i].nom)).size === 3) poser("monte", "Quelle ligne a le plus monté depuis que tu l’as ?", [B.M[0], B.M[1], B.M.at(-1)], (m) => h(m.nom), `« ${h(B.M[0].nom)} », +${String(Math.round(B.M[0].p * 10) / 10).replace(".", ",")} %. C’est le passé : ça ne dit rien de demain.`);
  if (B.recu >= 2000) poser("recu", "Depuis un an, ton argent t’a versé combien ?", sommes(B.recu, `${jour}recu`), rond, `${rond(B.recu)} notés sur 12 mois : loyers, dividendes, intérêts.`);
  if (B.dette > 0 && B.total > B.dette) { const reste = Math.round(((B.total - B.dette) / B.total) * 100); if (reste >= 5 && reste <= 95) poser("credit", "Sur 100 € de biens, combien sont vraiment à toi, une fois tes crédits retirés ?", [reste, ...[-20, 18].map((d) => Math.min(98, Math.max(2, reste + d)))], (n) => `${n} €`, `${reste} € : ${rond(B.total)} de biens, moins ${rond(B.dette)} de crédits. Chaque mensualité fait monter ce chiffre.`); }
}
/** La question du jour : la première qui n'a pas encore eu de réponse, ou null. vues : { cle: 1 si c'était juste, 0 sinon }. */
export const duJour = (L, jour, o, vues = {}) => devinettes(L, jour, o).find((q) => !(q.cle in vues)) || null;

/** Ce qui se garde : la question d'aujourd'hui, la réponse, et les questions déjà vues. Une sauvegarde abîmée se relit sans casse. */
export const devineVide = () => ({ jour: null, id: null, rep: null, vues: {} });
export function relireDevine(x) {
  const ok = (k) => /^\d{4}-\d\d\.[a-z]{2,20}$/.test(k), d = x && typeof x === "object" ? x : {}, V = d.vues && typeof d.vues === "object" ? d.vues : {};
  return { jour: /^\d{4}-\d\d-\d\d$/.test(d.jour) ? d.jour : null, id: typeof d.id === "string" && ok(d.id) ? d.id : null, rep: Number.isInteger(d.rep) && d.rep >= 0 && d.rep < 3 ? d.rep : null, vues: Object.fromEntries(Object.entries(V).filter(([k]) => ok(k)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-60).map(([k, v]) => [k, v ? 1 : 0])) };
}
