// Le scan : relire la page ouverte, le mois ou le patrimoine, et vérifier que tout concorde. Module pur : il propose, il n'écrit que dans corriger, à appeler dans maj().
//
// scannerMois(E, m, { jour, bilan, eur }) et scannerPatrimoine(E, { jour, catalogue, total, eur }) -> { vus, L: [trouvaille], points: [{ id, nom, dit, n }] }
//   trouvaille : la même forme que celles de la baguette (calculs/baguette.js), plus point (la vérification d'où elle vient) et action : [geste, données, texte] quand la réponse se donne sur un autre écran.
//   points : tout ce qui a été vérifié, avec le nombre de choses à voir. 0 : rien à redire.
//   bilan : le résultat de bilanDe(m). soldes : { compte: ce qu'il y a dessus aujourd'hui }. total : ce que la page Patrimoine affiche. eur : de quoi écrire un montant.
// corriger(E, ou, cle, choisies, { id, jour, epargne, catalogue }) : choisies = [{ t, v }] -> { n: choses changées, soldes: un solde est à revoir }.
import { ausculterMois, ausculterPatrimoine, appliquer, dejaDit, oublier } from "./baguette.js";
import { arreterSuite, comptesDe, mettreBudget, partsDe, suivreLigne } from "./budget.js";
import { deSig, manques } from "./ranger.js";
import { doubles, fondre as fondreLigne } from "./arbre.js";
import { plat } from "./classement.js";
import { nomCompte } from "./demande-ia.js";
import { accorderLies } from "./rembourser.js";
import { semblable } from "./semblables.js";
import { classeDe, etatDe, retirerOp } from "./mouvements.js";
import { plafondDe } from "./plafonds.js";

const ecart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, vu = dejaDit, somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0), euros = (c) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
const MOIS = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."], leJour = (d) => `${+d.slice(8, 10) === 1 ? "1er" : +d.slice(8, 10)} ${MOIS[+d.slice(5, 7) - 1]}`, entre = (a, b) => (a === b ? `le ${leJour(a)}` : a.slice(0, 7) === b.slice(0, 7) ? `du ${leJour(a).split(" ")[0]} au ${leJour(b)}` : `du ${leJour(a)} au ${leJour(b)}`);
const NON = (texte) => ({ v: "non", texte });

// --- les relevés du mois ----------------------------------------------------------------------------------------------
const compteDe = (m, r) => r.compte ?? m.comptes[0]?.id ?? null;
// Où une ligne de relevé est comptée : "depense", "versement", "charges", "revenus", ou null si elle est mise à part.
function rangement(m) {
  const O = new Set(m.depenses.flatMap((d) => (d.ops || []).map((o) => o.id))), V = new Set((m.versements || []).map((v) => v.id)), C = new Set(m.charges.map((x) => x.id)), R = new Set(m.revenus.map((x) => x.id));
  return (o) => (O.has(o.id) ? "depense" : V.has(`v-${o.id}`) ? "versement" : C.has(o.ligne) ? "charges" : R.has(o.ligne) ? "revenus" : null);
}
const mots = (s) => plat(s).split(" ").filter((x) => x.length > 3 && !/^\d+$/.test(x));
const memeNom = (a, b) => { const x = plat(a), y = plat(b); return x === y || (!!x && !!y && (x.includes(y) || y.includes(x))) || semblable(a, b) === "meme" || mots(a).some((k) => mots(b).includes(k)); };
// Les lignes de b qui sont aussi dans a : le même jour, le même montant, le même nom. Une ligne ne sert qu'une fois.
function communes(a, b) {
  const libres = new Map(), P = []; for (const o of a.ops) { const s = deSig(o.sig); if (s) { const k = `${s.date}|${s.montant}`; (libres.get(k) ?? libres.set(k, []).get(k)).push({ o, s }); } }
  for (const o of b.ops) { const s = deSig(o.sig), L = s && libres.get(`${s.date}|${s.montant}`), i = L ? L.findIndex((x) => memeNom(x.s.libelle, s.libelle)) : -1; if (i >= 0) P.push({ a: L.splice(i, 1)[0].o, b: o, s }); }
  return P;
}
const ligneDe = (s) => ({ nom: s.libelle, date: s.date, montant: Math.abs(s.montant) });

function releves(E, m, ou, ajouter) {
  const R = (m.releves || []).filter((r) => r.ops?.length), C = new Map(m.comptes.map((c) => [c.id, nomCompte(E, c)])), dit = (r) => C.get(compteDe(m, r)) || "ton compte";
  for (const [i, x] of R.entries()) for (const y of R.slice(i + 1)) {
    const [a, b] = y.ops.length > x.ops.length ? [y, x] : [x, y], T = communes(a, b), C2 = T.filter((p) => ou(p.a) && ou(p.b)); if (!C2.length) continue;
    const meme = compteDe(m, a) === compteDe(m, b), tout = T.length >= 3 && T.length >= b.ops.length * 0.8, P = tout ? T : C2, D = P.map((p) => p.s.date).sort(), n = P.length, total = somme(P, (p) => Math.abs(p.s.montant));
    const geste = { t: "releve", a: a.id, b: b.id, ops: { [a.id]: P.map((p) => p.a.id), [b.id]: P.map((p) => p.b.id) } }, base = { cle: `releve:${a.id},${b.id}${tout ? "" : `:${P.map((p) => p.b.id).join(",")}`}`, point: tout || meme ? "releve" : "double", montant: total, lignes: P.map((p) => ligneDe(p.s)), geste };
    if (meme) ajouter({ ...base, nom: n > 1 ? `${n} lignes lues deux fois` : P[0].s.libelle, de: dit(a), dit: `${n > 1 ? "Elles sont" : "Elle est"} dans deux relevés du même compte : même jour, même montant, même nom. ${n > 1 ? "Je les compte" : "Je la compte"} deux fois.`, choix: [{ v: "oui", texte: "Ne compter qu’une fois" }, NON("Les deux sont justes")] });
    else ajouter({ ...base, nom: tout ? `Un relevé compté deux fois` : n > 1 ? `${n} lignes identiques` : P[0].s.libelle, de: "", dit: tout ? `Les mêmes ${n} lignes, ${entre(D[0], D.at(-1))}, sont sur « ${dit(a)} » et sur « ${dit(b)} ». Elles sont à quel compte ?${a.ops.length > n ? ` Le relevé de « ${dit(a)} » a aussi d’autres lignes : c’est sans doute le sien.` : ""}` : `${n > 1 ? "Elles sont" : "Elle est"} sur « ${dit(a)} » et sur « ${dit(b)} », ${n > 1 ? "aux mêmes jours et aux mêmes montants" : "le même jour, au même montant"}. ${n > 1 ? "Elles sont" : "Elle est"} à quel compte ?`, choix: [{ v: a.id, texte: dit(a) }, { v: b.id, texte: dit(b) }, NON("Les deux sont justes")] });
  }
}
// L'argent passé d'un compte à l'autre : parti ici, arrivé là, le même montant à trois jours près. Compté en dépense ou en revenu, il fausse les deux.
const VIREMENT = /\b(?:virements?|vir|virt|transferts?|transfer|versements?|alimentation|recharge|top ?up|instantane)\b/;
function transferts(E, m, ou, ajouter) {
  const T = (m.releves || []).flatMap((r) => r.ops.map((o) => ({ r, o, s: deSig(o.sig), c: compteDe(m, r), ou: ou(o) }))).filter((x) => x.s), pris = new Set(), C = new Map(m.comptes.map((c) => [c.id, nomCompte(E, c)]));
  for (const a of T) if (a.s.montant < 0 && [null, "depense", "charges"].includes(a.ou)) for (const b of T) {
    if (pris.has(a.o) || pris.has(b.o) || b.s.montant !== -a.s.montant || b.c === a.c || ![null, "revenus"].includes(b.ou) || (!a.ou && !b.ou) || ecart(a.s.date, b.s.date) > 3 || !(VIREMENT.test(plat(a.s.libelle)) || VIREMENT.test(plat(b.s.libelle)))) continue; pris.add(a.o); pris.add(b.o);
    ajouter({ cle: `transfert:${a.o.id},${b.o.id}`, point: "transfert", nom: `De « ${C.get(a.c) || "ton compte"} » à « ${C.get(b.c) || "ton compte"} »`, de: "", dit: `${a.ou && b.ou ? "Compté en dépense d’un côté, en revenu de l’autre" : a.ou ? "Compté en dépense" : "Compté en revenu"}. C’est ton argent qui change de compte ?`, montant: b.s.montant, lignes: [ligneDe(a.s), ligneDe(b.s)], choix: [{ v: "oui", texte: "Oui, ne pas le compter" }, NON("Non, laisser")], geste: { t: "transfert", T: [[a.r.id, a.o.id], [b.r.id, b.o.id]] } });
  }
}

// --- le mois ------------------------------------------------------------------------------------------------------------
const POINT = [[/^double:/, "double"], [/^(?:charge|revenu|deux|reunis|cote):/, "ecrit"], [/^(?:qui:|mois:virement-interne)/, "transfert"], [/^compte:/, "compte"], [/^/, "place"]], VIEUX = 10;
// Une phrase ne finit pas par deux points de suite, même après « déc. ».
const propre = (t) => ({ ...t, dit: (t.dit || "").replace(/\.\.(?=\s|$)/g, ".").replace(/…\./g, "…") });
export function scannerMois(E, m, { jour, bilan = null, soldes = null, eur = euros } = {}) {
  const L = [], ajouter = (t) => { if (!vu(E, t.cle)) L.push({ sur: false, choix: null, lignes: [], dit: "", de: "", vers: "", montant: 0, scan: true, ...t }); }, base = ausculterMois(E, m); if (!m) return { vus: 0, L, points: [] };
  for (const t of base.L) L.push({ ...t, point: POINT.find(([r]) => r.test(t.cle))[1] });
  const ou = rangement(m), traces = (m.releves || []).flatMap((r) => r.ops || []), lues = new Set(traces.map((o) => o.ligne).filter(Boolean)), ici = m.cle === jour.slice(0, 7) && !!m.genere; releves(E, m, ou, ajouter); transferts(E, m, ou, ajouter);
  // Le même compte écrit deux fois : son argent compte double.
  const premier = E.personnes?.[0]?.id; for (const [i, a] of m.comptes.entries()) for (const b of m.comptes.slice(i + 1)) {
    if (!plat(a.nom) || plat(a.nom) !== plat(b.nom) || (a.personne ?? premier) !== (b.personne ?? premier) || (a.fin4 && b.fin4 && a.fin4 !== b.fin4)) continue; const x = a.solde ?? null, y = b.solde ?? null, un = x === y || x === null || y === null;
    ajouter({ cle: `jumeaux:${a.id},${b.id}`, point: "compte", nom: nomCompte(E, a), dit: `Ce compte est écrit deux fois.${x && y ? " Son argent est compté deux fois." : ""}`, montant: y || x || 0, choix: un ? [{ v: x === null ? "b" : "a", texte: "N’en garder qu’un" }, NON("Ce sont deux comptes")] : [{ v: "a", texte: `Un seul, avec ${eur(x)}` }, { v: "b", texte: `Un seul, avec ${eur(y)}` }, NON("Ce sont deux comptes")], geste: { t: "fondre", de: b.id, vers: a.id } });
  }
  // La même dépense prévue deux fois, puis une charge aussi notée dans les dépenses.
  for (const [i, a] of m.depenses.entries()) for (const b of m.depenses.slice(i + 1)) if (plat(a.nom) && !a.fin && !b.fin && (plat(a.nom) === plat(b.nom) || (semblable(a.nom, b.nom) === "meme" && (a.budget || a.ops?.length) && (b.budget || b.ops?.length)))) ajouter({ cle: `postes2:${a.id},${b.id}`, point: "ecrit", nom: a.nom, de: "Mes dépenses", dit: `${plat(a.nom) === plat(b.nom) ? "Écrit deux fois." : `Ressemble à « ${b.nom} », ${eur(b.budget || 0)} prévus.`} Je peux les réunir${(a.budget || b.budget) ? `, avec un budget de ${eur(Math.max(a.budget || 0, b.budget || 0))}` : ""}.`, montant: Math.min(a.budget || 0, b.budget || 0), choix: [{ v: "oui", texte: "Les réunir" }, NON("Garder les deux")], geste: { t: "reunir", de: b.id, vers: a.id } });
  // Une charge notée à la main, et la ligne qui la paie : le même calcul que partout (arbre.js, doubles).
  const pris = new Set(); for (const p of doubles(m)) { pris.add(p.l.id); ajouter({ cle: p.cle, point: "double", nom: p.c.nom, de: `Charges fixes, et ${p.l.d?.nom || "lignes du relevé"}`, dit: `${p.ecart ? `${eur(p.c.montant)} dans tes charges, ${eur(-p.l.montant)} dans tes dépenses.` : "Le même montant est dans tes charges et dans tes dépenses."} C’est le même paiement ?`, montant: -p.l.montant, lignes: [{ nom: p.l.nom, date: p.l.date || null, montant: -p.l.montant }], choix: [{ v: "oui", texte: "Oui, n’en compter qu’un" }, NON("Non, garder les deux")], geste: { t: "payee", cle: p.cle } }); }
  for (const c of m.charges) if (c.montant > 0) for (const d of m.depenses) for (const o of d.ops || []) if (o.montant === c.montant && !pris.has(o.id) && !(o.sig && lues.has(c.id)) && !o.rembourse && (semblable(c.nom, o.note || d.nom) === "meme" || (plat(o.note).length > 3 && plat(c.nom).length > 3 && (plat(o.note).includes(plat(c.nom)) || plat(c.nom).includes(plat(o.note))))) && (!c.jour || !o.date || Math.abs(+o.date.slice(8) - c.jour) <= 5)) { pris.add(o.id); ajouter({ cle: `payee:${c.id},${o.id}`, point: "double", nom: c.nom, de: `Charges fixes, et ${d.nom}`, dit: "Le même montant est dans tes charges et dans tes dépenses. C’est le même paiement ?", montant: o.montant, lignes: [{ nom: o.note || d.nom, date: o.date || null, montant: o.montant }], choix: [{ v: "oui", texte: "Oui, garder la charge" }, NON("Non, garder les deux")], geste: { t: "op", id: o.id } }); }
  // De l'argent mis de côté, noté à la main puis lu dans le relevé.
  if (E.parcours !== "budget") { const V = m.versements || []; for (const [i, a] of V.entries()) for (const b of V.slice(i + 1)) if (a.montant === b.montant && a.montant > 0 && !a.sig !== !b.sig && a.nom && b.nom && semblable(a.nom, b.nom) && (!a.date || !b.date || ecart(a.date, b.date) <= 5)) { const main = a.sig ? b : a; ajouter({ cle: `versement:${a.id},${b.id}`, point: "double", nom: main.nom, de: "Mis de côté", dit: "Noté à la main, et aussi lu dans ton relevé. C’est le même versement ?", montant: a.montant, choix: [{ v: "oui", texte: "Oui, n’en garder qu’un" }, NON("Non, garder les deux")], geste: { t: "versement", id: main.id } }); } }
  // Un zéro de trop, ou une virgule oubliée : dix ou cent fois le mois d'avant.
  const avant = E.mois[Object.keys(E.mois).filter((k) => k < m.cle && E.mois[k].genere).sort().at(-1)]; if (avant) for (const l of ["charges", "revenus", "depenses"]) for (const x of m[l]) {
    if (lues.has(x.id) || x.prevu || x.partDe || x.tous || x.unefois || x.prorata) continue; const val = (y) => (l === "depenses" ? y.budget : y.montant), memes = avant[l].filter((y) => y.id === x.id || plat(y.nom) === plat(x.nom)), y = memes.length === 1 ? memes[0] : null, a = y && val(y), v = val(x); if (!(a > 0) || !(v > 0) || y.prorata || y.prevu || y.tous) continue;
    if ([10, 100, 0.1, 0.01].some((k) => Math.abs(v / (a * k) - 1) < 0.005)) ajouter({ cle: `zero:${l}:${x.id}:${v}`, point: "montant", nom: x.nom, de: { charges: "Charges fixes", revenus: "Revenus", depenses: "Dépenses prévues" }[l], dit: `${eur(a)} le mois d’avant, ${eur(v)} ce mois-ci. ${v > a ? "Un zéro de trop ?" : "Il manque un zéro ?"}`, montant: v, choix: [{ v: "oui", texte: `Remettre ${eur(a)}` }, NON(`${eur(v)}, c’est juste`)], geste: { t: "montant", liste: l, id: x.id, v: a } });
  }
  // Les soldes : manquants, différents du relevé, ou trop vieux.
  if (ici) {
    const ages = []; for (const c of m.comptes) {
      if (c.solde == null) { ajouter({ cle: `sans:${c.id}:${m.cle}`, point: "solde", nom: nomCompte(E, c), de: "Mes comptes", dit: "Son solde n’est pas noté : son argent n’est pas compté.", action: ["etape", { v: "comptes" }, "Noter le solde"] }); continue; }
      const R = (m.releves || []).filter((r) => compteDe(m, r) === c.id), der = R.filter((r) => Number.isFinite(r.solde) && r.soldeAu).sort((x, y) => (x.soldeAu < y.soldeAu ? 1 : -1))[0], lu = R.map((r) => r.au || "").sort().at(-1) || "";
      if (der && c.soldeLe === der.soldeAu && c.solde !== der.solde) ajouter({ cle: `ecart:${c.id}:${der.id}:${c.solde}`, point: "solde", nom: nomCompte(E, c), de: "Mes comptes", dit: `Ton relevé dit ${eur(der.solde)} le ${leJour(der.soldeAu)}, et tu as noté ${eur(c.solde)}.`, montant: Math.abs(c.solde - der.solde), choix: [{ v: "oui", texte: `Mettre ${eur(der.solde)}` }, NON(`Garder ${eur(c.solde)}`)], geste: { t: "solde", id: c.id, solde: der.solde } });
      else if (c.soldeLe && (ecart(c.soldeLe, jour) > VIEUX || lu > c.soldeLe)) ages.push(c);
    }
    if (ages.length) ajouter({ cle: `vieux:${ages.map((c) => `${c.id}@${c.soldeLe}`).join(",")}`, point: "solde", nom: ages.length > 1 ? `${ages.length} soldes à mettre à jour` : nomCompte(E, ages[0]), de: "Mes comptes", dit: `${ages.slice(0, 4).map((c) => `${ages.length > 1 ? `« ${nomCompte(E, c)} »` : "Son solde"} date du ${leJour(c.soldeLe)}`).join(", ")}. Regarde ta banque et recopie ${ages.length > 1 ? "les nouveaux" : "le nouveau"}.`, action: ["soldes", {}, "Mettre à jour"] });
  }
  // Un compte sous zéro n'est pas une erreur de saisie, mais personne ne doit lire « tout concorde » à découvert.
  if (m.genere && m.cle >= jour.slice(0, 7) && m.comptes.every((c) => c.solde != null)) for (const c of bilan?.parCompte || []) { const x = m.comptes.find((y) => y.id === c.id), la = soldes?.[c.id]; if (!x || !((la ?? 0) < 0 || c.apres < 0)) continue; ajouter({ cle: `rouge:${c.id}:${m.cle}:${(la ?? 0) < 0 ? "ici" : "fin"}`, point: "rouge", nom: nomCompte(E, x), de: "Mes comptes", dit: (la ?? 0) < 0 ? `Il serait à découvert de ${eur(-la)} aujourd’hui${c.apres < 0 ? `, et de ${eur(-c.apres)} à la fin du mois` : ""}.` : `Il finirait le mois à découvert de ${eur(-c.apres)}.`, montant: Math.max(-(la ?? 0), -c.apres), action: ["aller", { v: "mois", racine: 1 }, "Voir quoi faire"] }); }
  const T = manques(m, jour); if (T.length) ajouter({ cle: `trous:${T.map((x) => `${x.compte}=${x.trous.map((t) => t.join("-")).join("+")}`).join(",")}`, point: "jours", nom: "Des jours sans relevé", dit: `${T.map(({ compte, trous }) => `« ${nomCompte(E, m.comptes.find((c) => c.id === compte))} » : ${trous.map(([a, b]) => entre(`${m.cle}-${String(a).padStart(2, "0")}`, `${m.cle}-${String(b).padStart(2, "0")}`)).join(", ")}`).join(". ")}. S’il s’est passé quelque chose ces jours-là, il manque des lignes.`, action: ["importer", {}, "Ajouter un relevé"] });
  const faux = bilan?.parCompte?.length ? Math.round(somme(bilan.parCompte, (c) => c.apres) - bilan.finApres) : 0; if (Math.abs(faux) > 1) ajouter({ cle: `total:${m.cle}:${faux}`, point: "total", nom: "Le total ne tombe pas juste", dit: `Compte par compte, il y a ${eur(Math.abs(faux))} d’écart avec ta fin de mois. Ce n’est pas ta faute : écris-nous, on regarde.`, montant: Math.abs(faux), action: ["contact", {}, "Nous écrire"] });
  const comptees = traces.filter((o) => ou(o)).length, aPart = traces.length - comptees;
  return { vus: base.vus + traces.filter((o) => ou(o) !== "depense").length, L: trier(L).map(propre), points: compter(L, [
    traces.length && ["releve", "Relevés comptés une seule fois", `${traces.length} ligne${traces.length > 1 ? "s" : ""} lue${traces.length > 1 ? "s" : ""}${aPart ? `, ${comptees} comptée${comptees > 1 ? "s" : ""}, ${aPart} mise${aPart > 1 ? "s" : ""} à part` : ", toutes comptées"}`], traces.length && ["jours", "Jours couverts par tes relevés"],
    ["double", "Dépenses sans doublon"], ["compte", "Comptes sans doublon"], ["ecrit", "Charges, revenus et budgets écrits une seule fois"], m.comptes.length > 1 && ["transfert", "Transferts entre tes comptes mis à part"], ["place", "Dépenses dans la bonne catégorie"],
    avant && ["montant", "Montants proches du mois d’avant"], ici && ["solde", "Soldes à jour"], m.genere && m.cle >= jour.slice(0, 7) && bilan?.parCompte?.length && ["rouge", "Aucun compte à découvert"], bilan?.parCompte?.length && ["total", "Fin de mois juste", "Tes comptes, revenus, charges et dépenses donnent bien ce chiffre"],
  ]) };
}
const trier = (L) => L.sort((a, b) => !!a.action - !!b.action || (b.geste?.t === "releve") - (a.geste?.t === "releve") || b.sur - a.sur || b.montant - a.montant);
const compter = (L, P) => P.filter(Boolean).map(([id, nom, dit = ""]) => ({ id, nom, dit, n: L.filter((t) => t.point === id).length }));

// --- le patrimoine ---------------------------------------------------------------------------------------------------------
const VIEILLE = 45, POINT_P = [[/^classe:/, "famille"], [/^env:/, "endroit"], [/^/, "double"]];
export function scannerPatrimoine(E, { jour, catalogue = null, total = null, eur = euros } = {}) {
  const L = [], A = E.actifs || [], ajouter = (t) => { if (!vu(E, t.cle)) L.push({ sur: false, choix: null, lignes: [], dit: "", de: "", vers: "", montant: 0, scan: true, ...t }); }, base = ausculterPatrimoine(E, { catalogue }), premier = E.personnes?.[0]?.id || "", copies = new Set(base.L.filter((t) => t.geste.t === "copie").map((t) => t.geste.id));
  for (const t of base.L) L.push({ ...t, point: POINT_P.find(([r]) => r.test(t.cle))[1] }); const vus = new Set(), sans = [], vieilles = [], P = A.map((a) => ({ a, c: classeDe(a), p: etatDe(a) }));
  for (const { a, c, p } of P) {
    const nom = a.nom || c.nom, voir = (cle, point, dit, texte = "Vérifier") => ajouter({ cle, point, nom, de: c.nom, dit, montant: p.valeur, action: ["actif", { v: a.id }, texte] });
    // Le plafond : les intérêts peuvent le faire dépasser, jamais un versement.
    const f = plafondDe(a, A, premier), k = f && `${a.classe}|${a.qui || premier}`; if (f && !vus.has(k) && !copies.has(a.id)) { vus.add(k); const n = f.dedans + f.autres; if (n > f.legal * 1.02) voir(`plafond:${k}:${n}`, "plafond", `${eur(n)} ${f.sur === "solde" ? "dessus" : "versés"}${f.autres ? ", en comptant tes autres lignes," : ""} pour un plafond de ${eur(f.legal)}. ${f.sur === "solde" ? "Seuls les intérêts peuvent le dépasser." : "On ne peut pas verser plus."}`); }
    // Un prix d'achat sans rapport avec le prix du jour : souvent une virgule. Une crypto, elle, a pu tout faire.
    if (p.parts && p.q > 0 && p.pru > 0 && p.prix > 0 && c.groupe !== "crypto" && (p.prix / p.pru > 50 || p.prix / p.pru < 0.02)) voir(`prix:${a.id}:${Math.round(p.pru)}:${Math.round(p.prix)}`, "prix", `Achetée ${eur(p.pru)} l’unité, elle vaudrait ${eur(p.prix)}. Une virgule mal placée ?`);
    // Le même mouvement noté deux fois sur la même ligne.
    const O = (a.ops || []).filter((o) => !o.initial && o.d); for (const [i, x] of O.entries()) for (const y of O.slice(i + 1)) if (x.t === y.t && x.d === y.d && (x.montant ?? null) === (y.montant ?? null) && (x.q ?? null) === (y.q ?? null) && (x.montant || x.q)) ajouter({ cle: `mouvement:${a.id}:${x.id},${y.id}`, point: "double", nom, de: { achat: "Achat", vente: "Vente", revenu: "Argent reçu", frais: "Frais" }[x.t] || "Mouvement", dit: `Noté deux fois le ${leJour(x.d)}, avec le même montant. C’est le même ?`, montant: x.montant || 0, choix: [{ v: "oui", texte: "Oui, n’en garder qu’un" }, NON("Non, garder les deux")], geste: { t: "mouvement", id: a.id, op: y.id } });
    if (p.inconnue) sans.push(nom); else if (a.maj && !c.dette && p.valeur > 0 && !["immobilier", "objets", "biens"].includes(c.groupe) && ecart(a.maj, jour) > VIEILLE) vieilles.push(a);
  }
  if (sans.length) ajouter({ cle: `sans:${sans.length}:${jour.slice(0, 7)}`, point: "jour", nom: sans.length > 1 ? `${sans.length} lignes sans valeur` : sans[0], dit: `${sans.length > 1 ? `${sans.slice(0, 3).map((n) => `« ${n} »`).join(", ")}${sans.length > 3 ? "…" : ""} ne sont pas comptées` : "Elle n’est pas comptée"} dans ton total.`, action: ["actualiser", {}, "Compléter"] });
  if (vieilles.length) ajouter({ cle: `ages:${vieilles.length}:${jour.slice(0, 7)}`, point: "jour", nom: vieilles.length > 1 ? `${vieilles.length} montants anciens` : vieilles[0].nom, dit: `${vieilles.length > 1 ? "Pas mis à jour" : "Pas mise à jour"} depuis plus d’un mois et demi${vieilles.length > 1 ? ` : ${vieilles.slice(0, 3).map((a) => `« ${a.nom} »`).join(", ")}${vieilles.length > 3 ? "…" : ""}` : ""}.`, action: ["actualiser", {}, "Actualiser"] });
  const juste = somme(P, ({ c, p }) => (c.dette ? -p.valeur : p.valeur)), faux = total === null ? 0 : Math.round(total - juste); if (Math.abs(faux) > 1) ajouter({ cle: `totalp:${faux}`, point: "total", nom: "Le total ne tombe pas juste", dit: `Ligne par ligne, il y a ${eur(Math.abs(faux))} d’écart avec ton total. Ce n’est pas ta faute : écris-nous, on regarde.`, montant: Math.abs(faux), action: ["contact", {}, "Nous écrire"] });
  return { vus: A.length, L: trier(L).map(propre), points: compter(L, [["double", "Lignes sans doublon"], ["famille", "Lignes dans la bonne famille"], ["endroit", "Lignes dans le bon compte"], ["plafond", "Plafonds respectés"], ["prix", "Prix d’achat vraisemblables"], ["jour", "Montants à jour"], total !== null && ["total", "Total qui tombe juste", "La somme de tes lignes donne ton total"]]) };
}

// --- corriger ---------------------------------------------------------------------------------------------------------------
// Une ligne de relevé ne compte plus. entiere : elle quitte aussi le relevé ; sinon elle y reste, mise à part. Ce que la personne avait noté elle-même ne bouge pas.
function sortir(E, cle, idR, idO, entiere, nees) {
  let m = E.mois[cle]; const r = m.releves?.find((x) => x.id === idR), o = r?.ops.find((x) => x.id === idO); if (!o) return false; const c = compteDe(m, r);
  m.depenses = m.depenses.map((d) => ((d.ops || []).some((x) => x.id === idO) ? { ...d, ops: d.ops.filter((x) => x.id !== idO) } : d)).filter((d) => !(d.id.startsWith("d-") && nees.has(d.id.slice(2)) && !d.ops?.length && !(d.budget > 0) && !d.fin)); m.versements = (m.versements || []).filter((v) => v.id !== `v-${idO}`);
  for (const l of ["charges", "revenus"]) {
    const x = m[l].find((y) => y.id === o.ligne); if (!x) continue; const reste = m.releves.flatMap((y) => y.ops.filter((z) => z !== o && z.ligne === x.id).map(() => compteDe(m, y)));
    if (reste.length) m[l] = m[l].map((y) => (y === x ? { ...x, montant: Math.max(0, x.montant - Math.abs(o.montant)), ...(x.compte === c && !reste.includes(c) ? { compte: reste[0] } : {}) } : y));
    else if (/^[crp]-/.test(x.id) && nees.has(x.id.slice(2))) { arreterSuite(E.mois, cle, l, x.id); m = E.mois[cle]; m[l] = m[l].filter((y) => y.id !== x.id); }
  }
  m.releves = m.releves.map((y) => (y.id !== idR ? y : { ...y, ops: entiere ? y.ops.filter((z) => z.id !== idO) : y.ops.map((z) => { if (z.id !== idO) return z; const { ligne, ...reste } = z; return reste; }) })).filter((y) => y.ops.length); accorderLies(E, cle, idO); return true;
}
// Deux comptes n'en font plus qu'un : tout ce qui était sur l'un passe sur l'autre.
function fondre(m, de, vers, solde) {
  const A = m.comptes.find((c) => c.id === vers), B = m.comptes.find((c) => c.id === de); if (!B) return m; const r = (c) => (c === de ? vers : c), ligne = (x) => (x.compte === de ? { ...x, compte: vers } : x), L = (x) => (x || []).map(ligne);
  return { ...m, comptes: A ? m.comptes.filter((c) => c !== B).map((c) => (c === A ? { ...B, ...A, ...(solde === "b" ? { solde: B.solde, soldeLe: B.soldeLe } : {}) } : c)) : m.comptes.map((c) => (c === B ? { ...c, id: vers } : c)), charges: L(m.charges), revenus: L(m.revenus), versements: L(m.versements), ...(m.dort ? { dort: { charges: L(m.dort.charges), revenus: L(m.dort.revenus) } } : {}), ...(m.releves ? { releves: L(m.releves) } : {}),
    depenses: m.depenses.map((d) => { const C = comptesDe(d); if (!C.includes(de) && !(d.ops || []).some((o) => o.compte === de)) return d; const P = partsDe(d), N = {}; for (const c of C) N[r(c)] = (N[r(c)] || 0) + (P[c] || 0); const K = Object.keys(N), { comptes, parts, ...x } = d; return { ...x, compte: r(C[0]), ...(K.length > 1 ? { comptes: K, parts: N } : {}), ops: L(d.ops) }; }), virementsFaits: (m.virementsFaits || []).map((v) => ({ ...v, de: r(v.de), vers: r(v.vers) })).filter((v) => v.de !== v.vers) };
}
export function corriger(E, ou, cle, choisies, { id, jour, epargne = true, catalogue = null } = {}) {
  let n = 0, soldes = false; const siennes = [], m = () => E.mois[cle], nees = new Set((m()?.releves || []).flatMap((r) => r.ops.map((o) => o.id)));
  for (const { t, v } of choisies) {
    if (!t.scan) { siennes.push({ t, v }); continue; } if (t.action || !v) continue; if (v === "non") { oublier(E, t, jour); continue; } const g = t.geste;
    if (g.t === "releve") { const part = v === g.b ? g.a : g.b, r = m().releves.find((x) => x.id === part), c = r && m().comptes.find((x) => x.id === compteDe(m(), r)); if (r && Number.isFinite(r.solde) && c?.solde === r.solde && v !== "oui") soldes = true; if (g.ops[part].filter((o) => sortir(E, cle, part, o, true, nees)).length) n++; }
    else if (g.t === "transfert") { if (g.T.filter(([r, o]) => sortir(E, cle, r, o, false, nees)).length) n++; }
    else if (g.t === "fondre") { for (const k of Object.keys(E.mois)) E.mois[k] = fondre(E.mois[k], g.de, g.vers, v); n++; }
    else if (g.t === "reunir") { const a = m().depenses.find((d) => d.id === g.vers), b = m().depenses.find((d) => d.id === g.de); if (!a || !b) continue; const plusieurs = m().comptes.length > 1, { neuf, ...x } = mettreBudget(a, Math.max(a.budget || 0, b.budget || 0) || null); m().depenses = m().depenses.filter((d) => d !== b).map((d) => (d === a ? { ...x, ops: [...(a.ops || []), ...(b.ops || []).map((o) => (plusieurs && !o.compte && b.compte ? { ...o, compte: b.compte } : o))] } : d)); for (const r of m().releves || []) for (const o of r.ops) if (o.ligne === b.id) o.ligne = a.id; n++; }
    else if (g.t === "payee") { const p = doubles(m()).find((x) => x.cle === g.cle); if (p && fondreLigne(m(), p)) { accorderLies(E, cle, p.l.id); n++; } }
    else if (g.t === "op") { m().depenses = m().depenses.map((d) => ({ ...d, ops: (d.ops || []).filter((o) => o.id !== g.id) })); accorderLies(E, cle, g.id); n++; }
    else if (g.t === "versement") { m().versements = m().versements.filter((x) => x.id !== g.id); n++; }
    else if (g.t === "montant") { const x = m()[g.liste].find((y) => y.id === g.id); if (!x) continue; const y = g.liste === "depenses" ? mettreBudget(x, g.v) : { ...x, montant: g.v }; m()[g.liste] = m()[g.liste].map((z) => (z === x ? y : z)); if (g.liste !== "depenses") suivreLigne(E.mois, cle, g.liste, x, y); n++; }
    else if (g.t === "solde") { m().comptes = m().comptes.map((c) => (c.id === g.id ? { ...c, solde: g.solde } : c)); n++; }
    else if (g.t === "mouvement") { const i = E.actifs.findIndex((a) => a.id === g.id), r = i >= 0 ? retirerOp(E.actifs[i], g.op) : null; if (r?.ok) { E.actifs[i] = r.a; n++; } }
  }
  // Le mois a bougé : la baguette relit, et ne corrige que ce qui est encore à corriger.
  if (siennes.length) { const L = new Map((ou === "patrimoine" ? ausculterPatrimoine(E, { catalogue }) : ausculterMois(E, m())).L.map((t) => [t.cle, t])); n += appliquer(E, cle, siennes.map(({ t, v }) => ({ t: L.get(t.cle), v })).filter((x) => x.t), { id, jour, epargne }); }
  return { n, soldes };
}
