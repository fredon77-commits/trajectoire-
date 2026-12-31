// L'année d'impôt d'un foyer : ce qu'il a gagné, ce que ça coûte, et les cases de la déclaration avec les montants déjà notés sur le site.
// Une estimation. Ce qui manque reste null et dit quoi donner : jamais un chiffre inventé. Les montants sont en centimes, sauf dans le calcul du barème (impot-revenu.js, en euros).
//
// anneesVues(jour) -> [écoulée, en cours, à venir]. etatAnnee(annee, jour) : où en est sa déclaration.
// placementsDe(E, foyer, annee) -> dividendes, intérêts, ventes, crypto, contrats, loyers de l'année, d'après les mouvements notés.
// anneeImpot(E, foyer, annee) -> { calcul, tranche, lignes, avis, source, total, deja, reste, manque, deux }. casesDe(E, foyer, annee, X) -> les cases.
import { classeDe, opsDe, aParts, jourDe, clePortefeuille } from "./mouvements.js";
import { gainsVentes } from "./fiche.js";
import { impotTitres, impotLoyers, loueVide, ventesBiens, contratPour } from "./effets.js";
import { loyersDe, partsDe } from "./rapporte.js";
import { regimeDe } from "./net.js";
import { compteur, SEUIL } from "./fiscal-crypto.js";
import { profilDe, foyers, foyerFiscal } from "./profil.js";
import { separer, entier } from "./a-deux.js";
import { impotRevenu, aSonCompte } from "./impot-revenu.js";
import { revenusDe, gensPour } from "./revenus-impot.js";
import { rachatsAssurance, abattementAssurance } from "./impot-contrat.js";
import { anneesPleines } from "./impot-vente.js";
import { FISCAL } from "../contenu/taux.js";
import { revenuDe, CREDITS, METIERS } from "../contenu/fiscalite.js";
import { somme } from "./budget.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), pc = (x, t) => Math.round((x * t) / 100), T = (k) => FISCAL[k].valeur, premier = (E) => E.personnes?.[0]?.id || "";
export const anneesVues = (jour = jourDe()) => { const a = +jour.slice(0, 4); return [a - 1, a, a + 1]; };
/** faite : la campagne est passée. ouverte : c'est le printemps. avant : elle arrive. */
export function etatAnnee(annee, jour = jourDe()) { const p = annee + 1, d = jour.slice(5); return +jour.slice(0, 4) > p || (+jour.slice(0, 4) === p && d > "06-10") ? "faite" : +jour.slice(0, 4) === p && d >= "04-08" ? "ouverte" : "avant"; }

// --- les placements et les loyers --------------------------------------------------------------------------------------
const OBLIGATIONS = new Set(["obligations", "obligations-non-cotees", "monetaire"]), PIERRE = new Set(["locatif", "parking", "commerce", "terrain", "secondaire"]);
const seulDe = (E, foyer) => (foyers(E).length > 1 && foyer.gens.length === 1 ? foyer.gens[0] : null);
/** Ce que l'année a rapporté, rangé comme sur la déclaration. Tout est brut, en centimes. */
export function placementsDe(E, foyer, annee, { jour = jourDe(), cours = null } = {}) {
  const F = foyers(E, annee); E = separer(E, (a, b) => F.some((f) => (f.tous || f.gens).includes(a) && (f.tous || f.gens).includes(b)));
  const an = String(annee), un = premier(E), A = E.actifs.filter((a) => !classeDe(a).dette && (foyer.tous || foyer.gens).includes(a.qui || un)), X = { dividendes: 0, interets: 0, participatifs: 0, logement: 0, retenu: 0, scpi: 0, autres: [], contrats: [], meubles: 0, tourisme: 0, estime: false, aDire: [] };
  for (const a of A) {
    const c = classeDe(a), r = regimeDe({ a, c, groupe: c.groupe }), O = opsDe(a).filter((o) => o.d?.startsWith(an)); if (!O.length) continue;
    for (const o of O) {
      const m = o.montant || 0; if (o.t === "revenu") {
        if (r === "titres") X[OBLIGATIONS.has(a.classe) ? "interets" : "dividendes"] += m; else if (r === "pret") X[a.classe === "crowdlending" ? "participatifs" : "interets"] += m; else if (r === "interets") X.interets += m; else if (r === "logement") X.logement += m;
        else if (r === "parts") X.scpi += m; else if (["crypto", "inconnu"].includes(r)) X.autres.push({ actif: a.id, nom: a.nom || c.nom, montant: m }); if (["titres", "pret", "interets"].includes(r)) X.retenu += nb(o.impot) || 0;
      } else if (o.t === "vente" && ["pea", "assurance", "per"].includes(r)) {
        const l = (o.lie || []).find((y) => y.t === "contrat"); if (!l && !c.contrat) continue; const k = contratPour(E, { portefeuille: clePortefeuille(a, un) }), G = gainsVentes(opsDe(a), aParts(a))[o.id], gain = l ? Math.max(0, m + l.verse) : nb(G) === null ? null : Math.max(0, G), ans = anneesPleines(k?.ouverture, o.d), mur = ans === null ? k?.mur ?? null : ans >= (r === "pea" ? T("peaDuree") : 8);
        X.contrats.push({ genre: r, actif: a.id, cle: k?.cle || "", nom: a.nom, d: o.d, montant: m, gain, mur, tranche: k?.tranche ?? null });
      }
    }
  }
  const L = (foyer.tous || foyer.gens).map((q) => impotTitres(E, annee, q)); X.gains = somme(L, (x) => x.gains); X.sans = L.flatMap((x) => x.sans); X.ventes = somme(L, (x) => x.ventes);
  const k = compteur(E, { annee, qui: seulDe(E, foyer), jour, cours }); X.crypto = { ventes: k.total, etat: k.etat, gain: k.estimation ? k.estimation.gain : 0, impot: k.etat === "depasse" ? k.estimation?.impot ?? null : 0, manque: k.estimation?.manque || [] };
  // Les loyers : ceux notés, et ceux qui manquent si un rythme est connu, comme les salaires comptés sur l'année. aDire : un logement dont on ne sait pas s'il est loué vide ou meublé.
  const plus = new Map(); for (const a of A) if (PIERRE.has(a.classe)) {
    const { notes, reste } = loyersDe(a, annee); if (!(notes + reste)) continue; if (reste) X.estime = true; if (!a.loue && ["locatif", "secondaire"].includes(a.classe)) X.aDire.push(entier(a.id));
    if (a.loue === "meuble") X.meubles += notes + reste; else if (a.loue === "tourisme") X.tourisme += notes + reste; else if (loueVide(a)) plus.set(a.qui || un, (plus.get(a.qui || un) || 0) + reste);
  }
  for (const a of A) if (regimeDe({ a, c: classeDe(a), groupe: classeDe(a).groupe }) === "parts") { const { reste } = partsDe(a, annee); if (reste) { X.scpi += reste; X.estime = true; X.scpiEstime = true; } }
  X.loyers = (foyer.tous || foyer.gens).map((q) => ({ qui: q, ...impotLoyers(E, annee, q, plus.get(q) || 0) })).filter((y) => y.loyers);
  // Un seul régime pour tout le foyer : avec un logement loué vide, les SCPI entrent dans les 15 000 € du micro-foncier. Des SCPI seules sont au réel.
  X.micro = X.loyers.length > 0 && somme(X.loyers, (l) => l.loyers) + X.scpi <= T("microFoncier").plafond * 100; if (!X.micro) X.loyers = X.loyers.map((l) => (l.reel ? l : { ...l, reel: true, impot: l.charges === null ? null : pc(Math.max(0, l.loyers - l.charges), T("prelevementsSociauxReduits")) })); X.biens = ventesBiens(E, annee).biens.filter((b) => A.some((a) => a.id === b.actif)); X.vide = !X.dividendes && !X.interets && !X.participatifs && !X.logement && !X.scpi && !X.contrats.length && !X.ventes && !X.crypto.ventes && !X.loyers.length && !X.meubles && !X.tourisme && !X.biens.length && !X.autres.length; return X;
}

// --- l'impôt de l'année -----------------------------------------------------------------------------------------------------
const plus = (E, foyer, annee, quoi) => (Array.isArray(E.fiscal?.plus) ? E.fiscal.plus : []).filter((x) => x && x.annee === annee && x.quoi === quoi && foyer.gens.includes(x.qui || premier(E)) && nb(x.montant) !== null);
/** Ce que la personne ajoute à une année : { annee, qui, quoi, montant }. quoi : per (versements à déduire), garde, domicile, pertes (d'avant), frais… null efface. À appeler dans maj(). */
export function noterPlus(E, { annee, qui, quoi, montant }) { const q = qui || premier(E), F = E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}, L = (Array.isArray(F.plus) ? F.plus : []).filter((x) => !(x.annee === annee && x.quoi === quoi && (x.qui || premier(E)) === q)); E.fiscal = { ...F, plus: nb(montant) !== null && montant >= 0 ? [...L, { annee, qui: q, quoi, montant: Math.round(montant) }] : L }; }
export const plusDe = (E, foyer, annee, quoi) => { const L = plus(E, foyer, annee, quoi); return L.length ? somme(L, (x) => x.montant) : null; };
/** Avant 2026, les dividendes et intérêts retenus par la banque payaient 17,2 % de prélèvements sociaux : 30 % en tout. */
export const tauxRevenus = (annee) => (annee < 2026 ? T("impotForfaitaire") + T("prelevementsSociauxReduits") : T("pfu"));
/** Les enfants gardés, à charge d'abord, puis en garde alternée. n : combien ont moins de 6 ans, un seul si la personne ne l'a pas dit. -> { pleins, moities } */
export const gardes = (F, n) => { const pleins = Math.min(n || 1, F.enfants), moities = Math.min((n || 1) - pleins, F.alternes); return pleins + moities ? { pleins, moities } : { pleins: 1, moities: 0 }; };
/** La moitié des dépenses de garde et d'emploi à domicile, dans la limite du nombre d'enfants gardés. */
export const creditsDe = (F, garde, domicile, n = null) => { const g = gardes(F, n), max = (g.pleins * CREDITS.garde + g.moities * CREDITS.gardeAlternee) * 100, dom = Math.min(CREDITS.domicileMax, CREDITS.domicile + CREDITS.parEnfant * (F.enfants + F.alternes / 2)) * 100; return Math.round(((Math.min(garde || 0, max) + Math.min(domicile || 0, dom)) * CREDITS.taux) / 100); };
const MEUBLES = { meubles: { abattement: 50 }, tourisme: { abattement: 30 } };

// Revenus de 2026 : la limite des 10 % sur les pensions tombe à 1 000 €, sauf pour les foyers qui avaient déjà une pension en 2025 et n'ont pas eu d'impôt cette année-là. true, false, ou null quand 2025 n'est pas connu.
function ancienneLimite(E, foyer, annee, R) {
  const B = revenuDe(annee).pensions; if (annee !== 2026 || !B.ancien || somme(R.gens, (g) => g.pensions || 0) * B.taux <= B.maximum * 1e4) return false; const A = revenusDe(E, foyer, 2025); if (!A.connu) return null;
  return A.gens.some((g) => g.pensions > 0) && impotRevenu({ annee: 2025, foyer: foyerFiscal(E, foyer, 2025), gens: gensPour(profilDe(E, 2025), A.gens) }).impot === 0;
}
export function anneeImpot(E, foyer, annee, { jour = jourDe(), cours = null } = {}) {
  const P = profilDe(E, annee), F = foyerFiscal(E, foyer, annee), R = revenusDe(E, foyer, annee), X = placementsDe(E, foyer, annee, { jour, cours }), lignes = [], manque = [], retenue = E.fiscal?.source === true, S18 = T("prelevementsSociaux"), S17 = T("prelevementsSociauxReduits");
  const ajouter = (id, nom, montant, note, quand, o = {}) => { lignes.push({ id, nom, montant: montant === null ? null : Math.round(montant), note, quand, ...o }); };
  // Ce qui s'ajoute aux salaires dans le barème : loyers après abattement ou charges, SCPI, part déduite d'un PER.
  const vides = X.loyers.map((l) => (l.charges === null ? null : Math.max(0, l.loyers - l.charges))), foncier = X.micro ? pc(somme(X.loyers, (l) => l.loyers) + X.scpi, 100 - T("microFoncier").abattement) : vides.some((v) => v === null) ? null : somme(vides, (v) => v) + X.scpi, meuble = somme(["meubles", "tourisme"], (k) => pc(X[k], 100 - MEUBLES[k].abattement)), pers = X.contrats.filter((c) => c.genre === "per"), perCapital = somme(pers, (c) => c.montant - (c.gain || 0));
  if (foncier === null) manque.push({ quoi: "charges", an: annee, qui: X.loyers.find((l) => l.reel && l.charges === null).qui });
  const autres = ((foncier || 0) + meuble + perCapital) / 100, garde = plusDe(E, foyer, annee, "garde"), domicile = plusDe(E, foyer, annee, "domicile"), per = plusDe(E, foyer, annee, "per"), credits = creditsDe(F, garde, domicile, plusDe(E, foyer, annee, "gardes")) / 100, ancien = ancienneLimite(E, foyer, annee, R), bareme = { annee, foyer: F, gens: gensPour(P, R.gens), deductions: (per || 0) / 100, ancien: ancien === true };
  const calcul = R.connu ? impotRevenu({ ...bareme, autres, credits }) : null; if (!R.connu) manque.unshift({ quoi: "revenus", gens: R.sans });
  if (calcul) ajouter("revenu", autres ? "Sur tes revenus et tes loyers" : "Sur tes revenus", calcul.impot * 100, "", "avis"); else ajouter("revenu", "Sur tes revenus", null, R.sans.length < R.gens.length ? "Il manque un des deux revenus." : "Il me manque tes revenus de l’année.", "avis");
  const verses = somme(bareme.gens.filter((g) => g.compte), (g) => aSonCompte(g.compte, annee).verse); if (verses) ajouter("libere", "Versement libératoire de ton activité", verses * 100, "Payé avec tes cotisations.", "source");
  if (foncier) ajouter("loyers", "Prélèvements sociaux sur tes loyers", pc(foncier, S17), `${S17} %`.replace(".", ","), "avis"); if (meuble) ajouter("meuble", "Prélèvements sociaux sur tes locations meublées", pc(meuble, S18), `${S18} %`.replace(".", ","), "avis");
  // Titres : les pertes de l'année et celles d'avant réduisent les gains, jamais les dividendes.
  const pertes = plusDe(E, foyer, annee, "pertes") || 0, gains = X.gains > 0 ? Math.max(0, X.gains - pertes) : X.gains;
  if (X.ventes) { if (X.sans.length) { ajouter("gains", "Tes ventes de titres", null, "Il manque un prix d’achat.", "avis", { actif: X.sans[0] }); manque.push({ quoi: "cout", actif: X.sans[0] }); } else ajouter("gains", gains < 0 ? "Tes ventes de titres, à perte" : "Tes ventes de titres", pc(Math.max(0, gains), T("pfu")), gains > 0 ? `${T("pfu")} % du gain`.replace(".", ",") : gains < 0 ? "Rien à payer. La perte se garde dix ans." : "Tes pertes d’avant couvrent ce gain.", "avis"); }
  if (X.crypto.ventes) { ajouter("crypto", "Tes ventes de crypto", X.crypto.impot, X.crypto.impot === null ? "Il manque une information." : X.crypto.etat === "depasse" ? "31,4 % du gain" : "Sous le seuil de l’année.", "avis"); if (X.crypto.impot === null) manque.push({ quoi: "ventes", an: annee }); }
  const rev = X.dividendes + X.interets, tr = X.retenu || retenue ? tauxRevenus(annee) : T("pfu"), duRev = pc(rev, tr);
  if (rev) ajouter("coupons", X.dividendes && X.interets ? "Dividendes et intérêts" : X.dividendes ? "Tes dividendes" : "Tes intérêts", duRev, `${String(tr).replace(".", ",")} %${X.retenu && !retenue ? `, dont une partie déjà retenue` : ""}`, retenue ? "source" : "avis", { retenu: retenue ? duRev : Math.min(duRev, X.retenu) });
  if (X.participatifs) ajouter("prets", "Tes prêts à des entreprises", pc(X.participatifs, tr), "", retenue ? "source" : "avis"); if (X.logement) ajouter("pel", "Intérêts de PEL ou de CEL", pc(X.logement, T("assuranceVieAvant8Ans")), "En général retenu par la banque.", "source");
  // Les sorties de contrats. L'assureur ou la banque retient en général l'impôt au passage.
  const av = X.contrats.filter((c) => c.genre === "assurance"), peas = X.contrats.filter((c) => c.genre === "pea"), flou = X.contrats.filter((c) => c.gain === null || (c.genre !== "per" && c.mur === null)); for (const c of flou) manque.push({ quoi: "contrat", cle: c.cle, actif: c.actif });
  const net = av.filter((c) => !flou.includes(c)); if (av.length) ajouter("av", "Tes retraits d’assurance vie", net.length < av.length ? null : somme(rachatsAssurance(net.map((c) => ({ gain: c.gain, euros: 0, mur: c.mur, part75: 1 })), abattementAssurance(foyer.couple)), (y) => y.impot + y.sociaux), "En général retenu au retrait.", "source");
  if (peas.length) { const jeunes = peas.filter((c) => c.mur === false); ajouter("pea", "Tes retraits de PEA", peas.some((c) => flou.includes(c)) ? null : somme(peas, (c) => pc(c.gain, c.mur ? S18 : T("pfu"))), jeunes.length ? "Avant 5 ans : à payer avec ton avis." : "Prélèvements sociaux, retenus au retrait.", jeunes.length ? "avis" : "source"); }
  if (pers.length) ajouter("per", "Les gains sortis de ton PER", pers.some((c) => flou.includes(c)) ? null : somme(pers, (c) => pc(c.gain, T("pfu"))), "La part de tes versements est comptée avec tes revenus.", "source");
  const dit = (q) => lignes.filter((l) => l.quand === q), avis = somme(dit("avis"), (l) => (l.montant || 0) - (l.retenu || 0)), source = somme(dit("source"), (l) => l.montant || 0) + somme(dit("avis"), (l) => l.retenu || 0), credit = Math.round(credits * 100), deja = R.gens.some((g) => nb(g.retenu) !== null) ? somme(R.gens, (g) => g.retenu || 0) : null;
  return { annee, foyer, profil: P, revenus: R, placements: X, calcul, autres: Math.round(autres * 100), ancien, bareme: revenuDe(annee), tranche: calcul?.tranche ?? null, lignes, manque, credits: credit, avis: Math.max(0, avis), source, total: Math.max(0, avis) + source, deja, reste: deja === null || !calcul ? null : avis - credit - deja, deux: calcul && X.dividendes + X.interets + Math.max(0, gains) > 0 && !X.sans.length ? deuxFacons(bareme, autres, { dividendes: X.dividendes / 100, interets: X.interets / 100, gains: Math.max(0, gains) / 100 }, tr) : null, gains, pertes };
}
/** Les mêmes dividendes, intérêts et gains, au taux fixe puis au barème, avec le calcul complet du foyer. En euros. Le site montre les deux, sans choisir. */
export function deuxFacons(b, autres, { dividendes, interets, gains }, taux = T("pfu")) {
  const sociaux = ((dividendes + interets) * (taux - T("impotForfaitaire")) + gains * T("prelevementsSociaux")) / 100, base = Math.max(0, dividendes * (1 - T("abattementDividendes") / 100) + interets + gains - (dividendes + interets) * 0.068);
  const sans = impotRevenu({ ...b, autres }).impot, avec = impotRevenu({ ...b, autres: autres + base }).impot; return { fixe: Math.round(((dividendes + interets + gains) * T("impotForfaitaire")) / 100 + sociaux), bareme: Math.round(avec - sans + sociaux) };
}

// --- les cases ------------------------------------------------------------------------------------------------------------------
const OU = { paie: "le cumul « net imposable » de ton bulletin de décembre", caisse: "l’attestation fiscale de ta caisse de retraite", banque: "le document fiscal de ta banque ou de ton courtier", assureur: "le relevé fiscal de ton assureur", plateforme: "l’historique de ta plateforme", loyers: "tes quittances ou le relevé de ton agence", per: "l’attestation de ton PER", garde: "l’attestation de Pajemploi, de la crèche ou de l’assistante maternelle", domicile: "l’attestation du Cesu ou de l’entreprise", scpi: "le bordereau fiscal de ta SCPI", urssaf: "l’attestation fiscale de ton compte Urssaf", comptable: "ta déclaration de résultat, souvent faite par ton comptable" };
/** Les cases de la déclaration, dans l'ordre des pages. montant null : à recopier ou à compléter. etat : "note" | "environ" | "copier" | "manque". */
export function casesDe(E, foyer, annee, Y) {
  const X = Y.placements, L = [], col = (a, b, i) => (i ? b : a), qui = (g) => (foyer.gens.length > 1 ? g.qui : null), ajouter = (c, form, nom, montant, ou, o = {}) => L.push({ c, form, nom, montant: nb(montant), ou: OU[ou] || ou || "", etat: nb(montant) === null ? o.etat || "copier" : o.etat || "note", ...o });
  const F = foyerFiscal(E, foyer, annee), sit = "ta situation";
  if (F.isole && F.enfants + F.alternes && !Y.profil.joint && F.situation !== "veuf") ajouter("T", "2042", "Parent isolé", null, sit, { etat: "note", dit: "à cocher", plus: "Pour une personne qui vit seule avec ses enfants, sans être en couple. Elle ne se coche pas toute seule." });
  if (F.enfants) ajouter("F", "2042", F.enfants > 1 ? "Enfants à charge" : "Enfant à charge", null, sit, { etat: "note", dit: String(F.enfants), plus: "Le nombre d’enfants de moins de 18 ans, avec leur année de naissance." }); if (F.alternes) ajouter("H", "2042", F.alternes > 1 ? "Enfants en garde alternée" : "Enfant en garde alternée", null, sit, { etat: "note", dit: String(F.alternes), plus: "Chaque parent les déclare dans cette case." });
  Y.revenus.gens.forEach((g, i) => {
    const etat = g.source === "note" ? "note" : g.source ? "environ" : "manque"; if (nb(g.salaires) || !g.source) ajouter(col("1AJ", "1BJ", i), "2042", "Salaires", g.source ? g.salaires : null, "paie", { etat, qui: qui(g), plus: "Ne retire pas les 10 % toi-même : c’est automatique. Une allocation chômage va en " + col("1AP", "1BP", i) + "." });
    if (nb(g.frais) > 0) ajouter(col("1AK", "1BK", i), "2042", "Frais réels", g.frais, "tes justificatifs, à garder", { qui: qui(g) }); if (nb(g.pensions)) ajouter(col("1AS", "1BS", i), "2042", "Retraites", g.pensions, "caisse", { etat, qui: qui(g) });
    if (nb(g.ca) > 0) { const r = g.regime || "micro", M = METIERS[g.metier] || METIERS.services; ajouter(M.cases[r][i ? 1 : 0], "2042 C PRO", r === "reel" ? "Bénéfice de ton activité" : "Chiffre d’affaires de ton activité", g.ca, r === "reel" ? "comptable" : "urssaf", { etat, qui: qui(g), plus: r === "reel" ? "Le bénéfice, charges et cotisations déjà retirées." : r === "libere" ? "Au versement libératoire, seulement cette case. Dans la case ordinaire, tu paierais deux fois." : `Tout ce que tu as encaissé : l’abattement de ${M.abattement} % est automatique.` }); }
  });
  const banque = X.dividendes || X.interets || X.participatifs, dehors = E.fiscal?.source === false && !X.retenu, d2047 = dehors ? " Ta banque ne retient rien : si elle est à l’étranger, le formulaire 2047 se remplit d’abord." : ""; if (X.dividendes) ajouter("2DC", dehors ? "2042 et 2047" : "2042", "Dividendes", X.dividendes, "banque", { plus: `Le montant brut, avant tout impôt retenu.${d2047}` }); if (X.interets) ajouter("2TR", dehors ? "2042 et 2047" : "2042", "Intérêts", X.interets, "banque", { plus: "Le montant brut. Livret A, LDDS et LEP ne s’y mettent jamais." }); if (X.participatifs) ajouter("2TT", "2042", "Intérêts de prêts à des entreprises", X.participatifs, "banque");
  if (banque && !dehors) for (const [c, nom] of [["2CK", "Impôt déjà retenu par ta banque"], ["2BH", "Revenus déjà soumis aux prélèvements sociaux"], ["2CG", "Autres revenus déjà soumis aux prélèvements sociaux"]]) ajouter(c, "2042", nom, null, "banque", { plus: c === "2CK" ? "Vide alors que ta banque a retenu 12,8 % ? Tu paierais deux fois." : "Souvent déjà remplie. Elle évite de payer deux fois." });
  const C = X.contrats, S = (g, m) => C.filter((c) => c.genre === g && c.mur === m && c.gain !== null), G = (Z) => (Z.length ? somme(Z, (c) => c.gain) : 0), vieux = G(S("assurance", true)), jeune = G(S("assurance", false)), pea5 = G(S("pea", false)), per = C.filter((c) => c.genre === "per" && c.gain !== null);
  if (vieux) ajouter("2VV", "2042", "Assurance vie de plus de 8 ans", vieux, "assureur", { plus: "Seulement les gains, pas tout le retrait. L’abattement est automatique. Pour ce que tu avais versé avant le 27 septembre 2017, c’est la case 2CH." }); if (jeune) ajouter("2ZZ", "2042", "Assurance vie de moins de 8 ans", jeune, "assureur", { plus: "Seulement les gains, pas tout le retrait." });
  if (per.length) { ajouter("1AI", "2042", "Sortie du PER, tes versements", somme(per, (c) => c.montant - c.gain), "per"); ajouter("2TZ", "2042", "Sortie du PER, les gains", G(per), "per"); }
  if (X.ventes) { if (X.sans.length) ajouter("3VG", "2042 C", "Gain sur tes ventes de titres", null, "banque", { etat: "manque", actif: X.sans[0] }); else if (Y.gains >= 0) ajouter("3VG", "2042 C", "Gain sur tes ventes de titres", Y.gains, "banque", { plus: Y.pertes ? "Tes pertes d’avant sont déjà retirées." : "Les gains moins les pertes de l’année." }); else ajouter("3VH", "2042 C", "Perte sur tes ventes de titres", -Y.gains, "banque", { plus: "À noter même sans impôt : elle réduira tes gains pendant dix ans." }); }
  if (pea5) ajouter("3VT", "2042 C", "PEA fermé avant 5 ans", pea5, "banque");
  if (X.crypto.ventes) { const k = X.crypto; if (k.etat !== "depasse") ajouter("2086", "2086", "Ventes de crypto sous le seuil", k.ventes, "plateforme", { plus: `Rien à payer jusqu’à ${SEUIL / 100} € de ventes dans l’année, mais le formulaire se joint quand même.` }); else if (k.gain === null) ajouter("3AN", "2042 C", "Gain sur tes ventes de crypto", null, "plateforme", { etat: "manque", ventes: true }); else ajouter(k.gain >= 0 ? "3AN" : "3BN", "2042 C", k.gain >= 0 ? "Gain sur tes ventes de crypto" : "Perte sur tes ventes de crypto", Math.abs(k.gain), "plateforme", { plus: "En ligne, cette case se remplit depuis le formulaire 2086." }); }
  const deja = X.estime ? { etat: "environ", selon: "ton loyer" } : {}, vides = somme(X.loyers, (l) => l.loyers), reel = !X.micro && (vides || X.scpi); if (X.micro) ajouter("4BE", "2042", X.scpi ? "Loyers vides et revenus de SCPI" : "Loyers d’une location vide", vides + X.scpi, "loyers", { ...deja, plus: `Les loyers bruts : l’abattement de 30 % est automatique.${X.scpi ? " Pour tes SCPI, prends le revenu brut écrit sur leur bordereau fiscal." : ""}` }); if (reel) ajouter("4BA", "2042 et 2044", X.scpi && !vides ? "Revenus de tes SCPI" : "Revenus de tes locations", null, X.scpi ? "scpi" : "loyers", { plus: "Le résultat vient du formulaire 2044 : loyers, moins charges et intérêts du crédit." });
  if (X.meubles) ajouter("5NI", "2042 C PRO", "Loyers d’une location meublée", X.meubles, "loyers", { ...deja, plus: "Les loyers bruts, charges comprises : l’abattement de 50 % est automatique." }); if (X.tourisme) ajouter("5NH", "2042 C PRO", "Location de courte durée, non classée", X.tourisme, "loyers", { ...deja, plus: "Les loyers bruts, frais de plateforme compris : l’abattement de 30 % est automatique." });
  if (X.biens.some((b) => ["locatif", "parking", "commerce", "terrain", "secondaire", "scpi", "sci"].includes(E.actifs.find((a) => a.id === b.actif)?.classe))) ajouter("3VZ", "2042 C", "Vente d’un bien immobilier", null, "la déclaration 2048 remise par ton notaire", { plus: "L’impôt est déjà payé chez le notaire. Ce montant compte seulement dans ton revenu de référence." });
  foyer.gens.forEach((q, i) => { const v = plusDe(E, { gens: [q] }, annee, "per"); if (v) ajouter(col("6NS", "6NT", i), "2042", "Versements sur un PER", v, "per", { qui: foyer.gens.length > 1 ? q : null, plus: "Dans la limite du plafond écrit sur ton avis d’impôt." }); });
  const garde = plusDe(E, foyer, annee, "garde"), dom = plusDe(E, foyer, annee, "domicile"); if (garde) { const g = gardes(F, plusDe(E, foyer, annee, "gardes")), N = [...["7GA", "7GB", "7GC"].slice(0, g.pleins), ...["7GE", "7GF", "7GG"].slice(0, g.moities)]; N.forEach((c, i) => ajouter(c, "2042 RICI", N.length > 1 ? `Garde, enfant ${i + 1}` : "Garde d’un enfant de moins de 6 ans", Math.round(garde / N.length), "garde", { ...(N.length > 1 ? { etat: "environ", partage: true } : {}), plus: `Les aides de la CAF déjà retirées.${N.length > 1 ? " J’ai partagé le total en parts égales : écris pour chaque enfant ce que tu as payé pour lui." : ""}` })); } if (dom) ajouter("7DB", "2042 RICI", "Emploi à domicile", dom, "domicile", { plus: "Ménage, jardinage, soutien scolaire, garde à la maison." });
  if (E.fiscal?.etranger === true) ajouter("8UU", "2042 et 3916", "Compte ouvert à l’étranger", null, "tes relevés : un compte étranger a un IBAN qui ne commence pas par FR", { plus: "Une case à cocher, et un formulaire 3916 par compte, même vide." }); return L;
}
