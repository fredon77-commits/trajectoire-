import { carteAPart } from "./a-part.js";
import { baguetteDe } from "./avec-ia.js";
import "../calculs/sections-ia.js";
import { E, M, maj, photo, id, auj, moisNom, deMois, moisReel, parcours, compteNom, bilanDe, soldesDuJourDe } from "../etat.js";
import { mouvementDe } from "../calculs/mis-de-cote.js"; import { comptesDuJour } from "../calculs/possede.js";
import { borner, compteDepuis, prevuEn, prevus, sansSuite, jourReel, passeLundi, manquePour, pagesDe, pageDe, dansPage, manqueSur, somme, depense, depenseVue, prevuVu, partsVues, poserBudget, luAuMois, mettrePartMois, partagerMois, budgetDuMois, finDeMoisSeule, joursDuPartiel, estPassee, marquer, dejaComptee, chargesEnRetard, rangerRetards, revenusEnRetard, reporterRevenus, etonnant, garderOps, leJour, decaler, comptesDe, partsDe, mettreComptes, mettrePart, partager as partFixe, recevoirPartie, recevoirTout, ajouterCompte, retirerComptes, secours, renommerPoste, rangerPostes, dansLaSuite, suivreLigne, entame, resteDe, mettreReste, partagerReste, etapesRemplies, validerEtapes, soldeNote, virementsVus, dejaDedans } from "../calculs/budget.js";
import { changerDort, dormeurs, endormir, prochainMois, quitte, rythmeDit, tombe, tour } from "../calculs/rythme.js";
import { classeDe } from "../calculs/mouvements.js";
import { rebaser, oublierQuestion, taire, h, ico, eur, agir, bouton, aller, faire, retour, rendre, pluie, vibrer, nav, montant, texte, pastille, lire, dire, secouer, ouvrir, fermer, feuille, champ, segments, inter, calme, pluriel, dateCourte, confirmer, lireSolde, rangAnnuler } from "../ui.js";
import { blocPaye, detailPrix, ditAvance, lienPaye, lienRevoir, pilulePaye } from "./tard.js"; import { parle } from "../pepite.js";
import { IDEES, nomIcone } from "../contenu/classes.js";
import { loyerDe, prochainLoyer } from "../calculs/rapporte.js";

import { dejaCouvert } from "../calculs/semblables.js"; import { dejaDit, oublier } from "../calculs/baguette.js"; import { apresCharge, cartePayee } from "./meme-paiement.js"; import { cadranSeul, datee, fCharge } from "./fraicheur.js"; import { porteTraite } from "./traite.js";
export const INFO = {
  comptes: { nom: "Mes comptes", court: "Comptes", icone: "wallet", teinte: 1, liste: "Ce que tu as à la banque aujourd’hui", phrase: "Combien il y a sur chaque compte courant, là, maintenant ? Regarde ta banque et recopie. Ensuite, dis-moi ce qui rentre." },
  charges: { nom: "Mes charges fixes", court: "Charges", icone: "receipt", teinte: 7, liste: "Loyer, box, assurances", phrase: "Tout ce qui part tout seul, chaque mois ou de temps en temps. Touche une idée pour l’ajouter, puis mets le montant." },
  depenses: { nom: "Mes dépenses prévues", court: "Dépenses", icone: "shopping-cart", teinte: 2, liste: "Courses, restaurant, essence", phrase: "Combien tu penses dépenser ce mois-ci ? À peu près suffit, tu pourras ajuster." },
  revenus: { nom: "Ce qui rentre ce mois-ci", icone: "banknote", teinte: 3, phrase: "Salaire, pension, aides… Précise si c’est déjà arrivé sur ton compte. Rien d’autre à venir ? Laisse vide." }, // sur la page de « Mes comptes »
  matelas: { nom: "Mon matelas", court: "Matelas", icone: "shield", teinte: 4, liste: "Ce que tu veux toujours garder", phrase: "La somme sous laquelle tu ne veux pas descendre en fin de mois. Ton filet de sécurité." },
};
export const estOk = (page, m = M()) => dansPage(page).every((e) => !!m.etapes[e] && !manquePour(e, m));
export const toutVert = (m = M()) => pagesDe(parcours()).every((e) => estOk(e, m));
/** La première étape qui reste à faire, comme on la dit : « tes charges », « ton matelas ». Null si tout est vert. */
export const resteAFaire = (m = M()) => { const e = pagesDe(parcours()).find((x) => !estOk(x, m)); return e ? { etape: e, dit: { comptes: "tes comptes", charges: "tes charges", depenses: "tes dépenses", matelas: "ton matelas" }[e] } : null; };
const attendus = (m) => (m.apres ? 0 : somme(m.revenus.filter((r) => !estPassee(r)), (r) => r.montant));
export const resume = (e, m = M()) => ({
  comptes: () => `${pluriel(m.comptes.length, "compte")} · ${eur(somme(m.comptes, (c) => c.solde))}${attendus(m) ? ` + ${eur(attendus(m))} à venir` : ""}`,
  charges: () => (m.charges.length ? `${pluriel(m.charges.length, "charge")} · ${eur(somme(m.charges, quitte))}` : "Aucune charge"),
  depenses: () => (m.depenses.length ? `${pluriel((m.depenses.every((d) => d.budget !== null) && m.depenses.filter((d) => montre("depenses", d, m) > 0).length) || m.depenses.length, "catégorie")} · ${entame(m) ? `encore ${eur(somme(m.depenses, (d) => resteDe(d)))}` : eur(somme(m.depenses, (d) => montre("depenses", d, m)))}` : "Aucune dépense"),
  matelas: () => (m.matelas === null ? "À choisir" : m.matelas ? `Jamais moins de ${eur(m.matelas)}` : "Pas de matelas"),
})[e]();

// --- déjà rempli, pas encore validé -----------------------------------------------
// Ce qui a été dicté, importé ou repris se voit tout de suite, et se valide en une fois. Un montant étonnant, ou des dépenses reprises d'une fin de mois, se regardent d'abord.
const doute = (m) => (e) => (["charges", "depenses", "revenus"].includes(e) && m[e].some((x) => surprise(e, x, m) || jumelle(e, x, m))) || (e === "depenses" && finDeMoisSeule(E.mois[m.reprise])) || (e === "charges" && enAttente(m).length > 0) || (e === "revenus" && enChemin(m).length > 0);
export const remplies = (m = M()) => { const R = etapesRemplies(m, parcours(), doute(m)), prete = (e) => R.includes(e) || (!!m.etapes[e] && !manquePour(e, m)); return pagesDe(parcours()).filter((p) => !estOk(p, m) && dansPage(p).every(prete)); };
/** Tout est là, il ne manque plus aucune étape : ce mois peut se générer tout de suite. */
export const toutPret = (m) => { const R = remplies(m); return pagesDe(parcours()).every((e) => estOk(e, m) || R.includes(e)) && !sorties(m).length; };
const garnie = (e, m) => (e === "matelas" ? m.matelas !== null : m[e].some((x) => Number.isFinite(e === "comptes" ? x.solde : valeur(e, x))));
/** Où en est une étape, pour l'accueil : { ok, pleine, mot (l'étiquette), dit (ce qu'elle contient, ou null) }. */
export function avancement(e, m = M()) {
  if (estOk(e, m)) return { ok: true, pleine: false, mot: "", dit: resume(e, m) };
  const manque = manqueSur(e, m) || (e === "comptes" && !m.revenus.length && !m.etapes.revenus ? "note ce qui rentre" : ""), pleine = remplies(m).includes(e), la = garnie(e, m);
  const flou = !manque && !pleine && ["charges", "depenses", "revenus"].includes(e) ? m[e].find((x) => surprise(e, x, m) || jumelle(e, x, m)) : null;
  return { ok: false, pleine, mot: pleine ? "À valider" : la ? (manque ? "À compléter" : "À vérifier") : "À renseigner", dit: la ? `${resume(e, m)}${manque ? `, ${manque}` : flou ? `. Regarde « ${h(flou.nom)} »` : ""}` : null };
}
/** Des charges déjà passées, d'après la date, mais jamais cochées : la question se pose avant de valider. */
export const sorties = (m) => { const j = new Date().getDate(); return !m.genere && m.cle === moisReel() && j > 5 && !m.charges.some(estPassee) && remplies(m).includes("charges") ? m.charges.filter((c) => c.montant && (!c.jour || c.jour <= j)) : []; };
/** Les postes restés sans montant quand d'autres en ont un : il ne manque plus qu'un mot. */
export const sansBudget = (m) => (m.depenses.some((d) => d.budget > 0 || d.ops?.length) ? m.depenses.filter((d) => d.budget === null && !d.ops?.length) : []);
/** Valide d'un coup les étapes déjà remplies, sans les ouvrir. Rend { faites: [étapes passées au vert], restent: [{ etape, manque }] }, « manque » vide si l'étape est seulement à ouvrir. */
export function validerRemplies() {
  const m = M(), faites = m ? remplies(m) : []; if (faites.length) maj(() => { E.mois[m.cle] = validerEtapes(m, faites.flatMap(dansPage)); });
  return { faites, restent: m ? pagesDe(parcours()).filter((e) => !estOk(e)).map((etape) => ({ etape, manque: manqueSur(etape, M()) })) : [] };
}

// --- repris du patrimoine -----------------------------------------------------------
// Ce que Patrimoine sait déjà et que le mois n'a pas encore : soldes des comptes courants, mensualités des crédits, derniers loyers notés. Rien n'est repris sans un geste, aucun jour n'est deviné.
const proche = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.02, sorte = (s) => (/immo|maison|appart|logement|habitat/.test(s) ? "immo" : /auto|voiture|\bloa\b|\blld\b|leasing/.test(s) ? "auto" : /etudi/.test(s) ? "etudiant" : /conso|renouvelable|revolving/.test(s) ? "conso" : /loyer/.test(s) ? "loyer" : ""), credit = (s) => /\bcredit|\bpret\b|\bemprunt|\bloa\b|\blld\b|leasing|mensualite/.test(s) && !/assurance/.test(s);
// Relie chaque ligne du patrimoine à une ligne du mois : même nom, sinon même montant, sinon même sorte. Rend ce qui n'a pas trouvé, et les lignes vides à remplir.
function relier(L, lignes) {
  const libres = [...lignes], neuves = [], vides = [], prendre = (f) => { const i = libres.findIndex(f); return i < 0 ? null : libres.splice(i, 1)[0]; };
  if (L.length > 1 && lignes.some((y) => y.montant && proche(y.montant, somme(L, (x) => x.montant)))) return { neuves, vides }; // tout est déjà là, en une seule ligne
  const reste = L.filter((x) => { const y = prendre((z) => sans(z.nom) === sans(x.nom)) || prendre((z) => z.montant && proche(z.montant, x.montant)); if (y && !y.montant) vides.push({ x, y }); return !y; });
  for (const x of reste) { const y = prendre((z) => x.sorte && sorte(sans(z.nom)) === x.sorte); if (!y) neuves.push(x); else if (!y.montant) vides.push({ x, y }); }
  return { neuves, vides };
}
const LOUES = ["locatif", "parking", "commerce", "secondaire", "terrain", "foret"], recent = (d) => typeof d === "string" && d <= auj() && Date.parse(auj()) - Date.parse(d) <= 62 * 864e5;
// Un solde noté il y a plus d'une semaine ne dit plus ce qu'il y a sur le compte : on ne le propose pas.
const soldeFrais = (d) => !d || Date.parse(auj()) - Date.parse(d) <= 7 * 864e5;
/** { comptes, charges, revenus } : pour chaque liste, { x: { nom, montant, qui… }, y: la ligne du mois à remplir, ou null pour une nouvelle }. Vide hors du parcours Patrimoine et une fois le mois généré. */
export function duPatrimoine(m = M()) {
  const R = { comptes: [], charges: [], revenus: [] }; if (parcours() !== "patrimoine" || !m || m.genere || m.apres || m.cle < moisReel()) return R;
  const un = E.personnes.find((p) => !p.commun)?.id, qui = (a) => (E.personnes.some((p) => p.id === a.qui) ? a.qui : un);
  // Le solde d'aujourd'hui ne vaut que pour le mois en cours.
  if (m.cle === moisReel()) {
    const libres = [...m.comptes], prendre = (f) => { const i = libres.findIndex(f); return i < 0 ? null : libres.splice(i, 1)[0]; }, P = E.actifs.filter((a) => a.classe === "compte-courant" && Number.isFinite(a.valeur) && soldeFrais(a.maj)).map((a) => ({ nom: a.nom, montant: a.valeur, qui: qui(a), le: /^\d{4}-\d\d-\d\d$/.test(a.maj) ? a.maj : null }));
    if (m.comptes.some((c) => c.solde === null)) {
      const suite = P.filter((x) => { const y = prendre((c) => c.personne === x.qui && sans(c.nom) === sans(x.nom)) || prendre((c) => sans(c.nom) === sans(x.nom)); if (y && y.solde === null) R.comptes.push({ x, y }); return !y; });
      for (const x of suite) { const y = prendre((c) => c.personne === x.qui && c.solde === null && /^compte( courant| \d+)?$/i.test(c.nom.trim())); R.comptes.push({ x, y }); }
    }
  }
  const ajouter = (l, L, lignes) => { const { neuves, vides } = relier(L, lignes); R[l].push(...vides, ...neuves.map((x) => ({ x, y: null }))); };
  const D = E.actifs.filter((a) => classeDe(a).dette && a.mensualite > 0 && a.valeur !== 0).map((a) => ({ nom: a.nom, montant: Math.round(a.mensualite), qui: qui(a), icone: classeDe(a).icone, sorte: sorte(sans(`${a.classe} ${a.nom}`)) })); ajouter("charges", D, m.charges.filter((c) => credit(sans(c.nom)) || D.some((x) => sans(x.nom) === sans(c.nom))));
  const F = E.actifs.filter((a) => LOUES.includes(a.classe) && a.charges > 0 && a.valeur !== 0).map((a) => ({ nom: `Charges ${a.nom}`.slice(0, 40), montant: Math.round(a.charges), qui: qui(a), icone: classeDe(a).icone, sorte: `bien:${a.id}`, bien: sans(a.nom) }));
  ajouter("charges", F, m.charges.filter((c) => /\b(?:copropriete|copro|syndic)\b/.test(sans(c.nom)) || F.some((x) => sans(c.nom).includes(x.bien) || (!credit(sans(c.nom)) && c.montant === x.montant))));
  const biens = E.actifs.filter((a) => LOUES.includes(a.classe)).map((a) => ({ a, o: (a.ops || []).filter((o) => o.t === "revenu" && o.montant > 0 && recent(o.d)).sort((x, y) => (x.d < y.d ? 1 : -1))[0] })).filter((x) => (x.o || x.a.loyer > 0) && (!(loyerDe(x.a)?.mois > 1) || (prochainLoyer(x.a) || "9") <= m.cle)); // sans loyer noté, celui écrit sur la fiche du bien. Un loyer qui tombe tous les quatre mois ne se propose que le mois où il est attendu
  ajouter("revenus", biens.map(({ a, o }) => ({ nom: biens.length > 1 ? `Loyer ${a.nom}`.slice(0, 40) : "Loyer perçu", montant: Math.round(loyerDe(a)?.mois > 1 ? loyerDe(a).montant : o ? o.montant : a.loyer), qui: qui(a), icone: "key-round", le: o?.d || null, sorte: "loyer" })), m.revenus.filter((r) => /loyer/.test(sans(r.nom)) || biens.some(({ a }) => sans(r.nom).includes(sans(a.nom)))));
  return R;
}
// Un solde recopié aujourd'hui contient déjà ce qui était passé avant : on ne le compte pas une deuxième fois.
const dejaVu = (m, compte) => Object.assign(m, dejaDedans(m, compte, auj()));
const TITRES = { comptes: ["solde", "soldes"], charges: ["mensualité", "mensualités"], revenus: ["loyer", "loyers"] };
export function reprendreBandeau(m = M(), l) {
  const R = duPatrimoine(m), K = (l ? dansPage(l) : ["comptes", "charges", "revenus"]).filter((k) => R[k]?.length); if (!K.length) return "";
  const quoi = K.map((k) => { const T = k === "charges" && R[k].some(({ x }) => x.bien) ? ["charge", "charges"] : TITRES[k]; return R[k].length > 1 ? `${R[k].length} ${T[1]}` : `un ${T[0]}`.replace(/un (mens|char)/, "une $1"); }), dit = K.flatMap((k) => R[k].map(({ x }) => `${h(x.nom)} ${eur(x.montant)}${x.le && x.le !== auj() ? ` (${k === "revenus" ? "reçu" : "vu"} le ${dateCourte(x.le)})` : ""}`));
  return `<button class="bandeau" data-a="reprendre"${l ? ` data-v="${l}"` : ""}>${pastille("landmark", 5, 40)}<span><b>Reprendre ${quoi.length > 1 ? `${quoi.slice(0, -1).join(", ")} et ${quoi.at(-1)}` : quoi[0]} de ton patrimoine</b><small>${dit.join(", ")}. Tu vérifies ensuite.</small></span>${ico("chevron-right", 20)}</button>`;
}
function reprendre(l) {
  const m = M(), R = duPatrimoine(m), K = (l ? dansPage(l) : ["comptes", "charges", "revenus"]).filter((k) => R[k].length); if (!K.length) return;
  const r = photo(), chez = (q) => (m.comptes.find((c) => c.personne === q) || m.comptes[0])?.id ?? null; vibrer();
  maj(() => {
    for (const { x, y } of K.includes("comptes") ? R.comptes : []) { let c = y; if (!c) m.comptes.push((c = { id: id(), personne: x.qui, nom: x.nom.slice(0, 30), solde: null })); else if (/^compte( courant| \d+)?$/i.test(c.nom.trim())) c.nom = x.nom.slice(0, 30); c.solde = x.montant; m.virementsFaits = virementsVus(m, c.id); delete c.estime; if (x.le) c.soldeLe = x.le; else delete c.soldeLe; }
    for (const k of ["charges", "revenus"]) for (const { x, y } of K.includes(k) ? R[k] : []) if (y) trouver(k, y.id).montant = x.montant; else m[k].push({ id: id(), nom: x.nom.slice(0, 40), icone: x.icone, compte: chez(x.qui), montant: x.montant, etat: etatNeuf(k, m) });
  });
  dire("Repris de ton patrimoine, à vérifier", { annuler: r });
}

const S = { compte: null, vus: new Set(), valide: false, vue: "poste", plie: false, base: null };
const compteActif = () => { const m = M(); if (!m.comptes.some((c) => c.id === S.compte)) S.compte = m.comptes[0]?.id ?? null; return S.compte; };
const sans = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Comptes d'un nouveau poste : ceux que les autres partagent déjà, sinon le compte commun, sinon le premier.
const melange = (m) => new Set(m.depenses.map((d) => [...comptesDe(d)].sort().join())).size > 1;
/** Une catégorie écrite en notant une dépense : celle du même nom si elle existe déjà, sinon une neuve, avec 0 € prévu. null tant que le nom est vide. */
export const categorieDite = (nom, m, id) => { const n = nom.trim(); return n ? m.depenses.find((d) => sans(d.nom) === sans(n)) || { ...ligneVide("depenses", { id, nom: n, icone: ideeDe("depenses", n)?.[1] || "tag" }), budget: m.genere ? 0 : null } : null; };
/** Des noms tout prêts, sans ceux qu'elle a déjà. */
export const categoriesEnPlus = (m) => IDEES.depenses.filter(([n]) => !m.depenses.some((d) => sans(d.nom) === sans(n))).slice(0, 6);
const comptesDepenses = (m = M()) => { const j = E.personnes.find((p) => p.commun); return m.depenses.length && !melange(m) ? comptesDe(m.depenses[0]) : [(m.comptes.find((c) => c.personne === j?.id) || m.comptes[0])?.id ?? null]; };
const etatNeuf = (l, m = M()) => (m.apres ? "passe" : l === "revenus" ? null : "avenir");
const ligneVide = (l, x, ou) => { const m = M(), base = { id: id(), ...x }; return l === "depenses" ? mettreComptes({ ...base, budget: null, ops: [] }, ou ? [ou] : comptesDepenses(m)) : { ...base, compte: ou || compteActif(), montant: null, etat: etatNeuf(l, m) }; };
// Les postes dans l'ordre choisi, celui de secours toujours à la fin.
const postes = (m) => [...m.depenses.filter((d) => !d.fin), ...m.depenses.filter((d) => d.fin)];
const dernierJour = (cle) => { const [a, x] = cle.split("-").map(Number); return new Date(a, x, 0).getDate(); };
// Un mois déjà passé se raconte au passé.
export const auPasse = (m, e) => ({ comptes: `Combien il y avait sur chaque compte au début du mois ? Regarde ton relevé ${deMois(m.cle)}.`, charges: "Tout ce qui est parti tout seul ce mois-là.", depenses: `Combien tu as dépensé ce mois-là ? Une estimation suffit.`, revenus: "Tout ce qui est rentré ce mois-là." })[e];
const debutDe = (m) => `Tes soldes du début ${deMois(m.cle)}`; // le mois n'a pas commencé : ce ne sont pas les soldes d'aujourd'hui
export const avantDebut = (m, e) => (e === "comptes" && m.cle > moisReel() && !m.genere && !(depart(m) && !S.plusieurs) ? `${debutDe(m)}, même à peu près` : null);
function bulle(m, e) {
  const repris = m.reprise && !m.etapes[e];
  if (m.apres && !m.genere && e !== "matelas") return auPasse(m, e);
  if (e === "comptes" && m.cle > moisReel() && !m.genere) return `${debutDe(m)} ? ${depart(m) ? "Tu les recopieras le moment venu. En attendant, prépare le reste." : "Si tu ne les connais pas encore, mets-les à peu près : tu les corrigeras le moment venu."}`;
  if (e === "comptes" && unSeul(m)) return "Ouvre ta banque et recopie le montant. Ensuite, dis-moi ce qui rentre.";
  if (e === "charges" && !m.genere && !m.charges.length && E.vus.essai?.part > 0) return `${INFO.charges.phrase} Tu m’as dit que ${eur(E.vus.essai.part)} doivent encore partir, charges et dépenses ensemble : détaille-les ici, puis à l’étape d’après.`;
  if (e === "depenses" && entier(m)) return `Combien tu dépenses en un mois entier ? Je n’en garde que la part qui reste d’ici le ${dernierJour(m.cle)}.`;
  if (e === "depenses" && entame(m)) return `Combien tu penses encore dépenser d’ici le ${dernierJour(m.cle)} ? Ce que tu as déjà payé est déjà sorti de ton solde.`;
  if (e === "depenses" && repris && finDeMoisSeule(E.mois[m.reprise])) { const n = joursDuPartiel(E.mois[m.reprise]); return n ? `Tes montants ${deMois(m.reprise)} étaient pour ${pluriel(n, "jour")}. Je les ai mis au même rythme pour le mois entier : corrige-les si besoin.` : `Tes montants ${deMois(m.reprise)} étaient pour une fin de mois. Cette fois, mets-les pour le mois entier.`; }
  if (m.apres && m.importe && (e === "revenus" || e === "charges") && m[e].length) return `Ces lignes viennent de ton relevé ${deMois(m.cle)}. Vérifie, change ce qui ne va pas, et valide.`;
  if (e === "revenus") return repris && m.revenus.length ? `J’ai repris tes revenus ${deMois(m.reprise)}. Vérifie les montants, et dis-moi ce qui est déjà arrivé sur ton compte.` : INFO.revenus.phrase;
  return repris && ["charges", "depenses"].includes(e) ? `J’ai repris tes lignes ${deMois(m.reprise)}. Vérifie, change ce qui a bougé, et valide.` : INFO[e].phrase;
}
// Un montant loin de l'habitude : on demande, on ne bloque pas. « Oui » le garde pour de bon.
const ideeDe = (l, nom) => { const s = sans((nom || "").trim()); return IDEES[l].find(([n]) => s === sans(n) || s === sans(n.split(/[,(]/)[0].trim())); };
const valeur = (l, x) => (l === "depenses" ? x.budget : x.montant);
const partager = (d, liste, m = M()) => (entame(m) ? partagerReste : mettreComptes)(d, liste);
// Ce que la personne lit et tape : le montant de la ligne. En cours de mois, une dépense dit ce qu'il reste à dépenser, et le budget garde aussi ce qui est déjà payé.
// Une fois le mois lancé, c'est le budget du mois entier, celui de « 310 € dépensés sur 500 € » : le même chiffre se lit et se corrige.
// « Tout le mois » : la personne tape 320 € par mois, et je n'en garde que la part des jours qui restent.
const entier = (m) => S.entier && entame(m);
const montre = (l, x, m = M(), ou) => (l !== "depenses" ? x.montant : entame(m) && !entier(m) ? resteDe(x, ou) : entier(m) && !ou && Number.isFinite(x.mois) ? x.mois : x.budget === null ? null : ou ? partsVues(x)[ou] : prevuVu(x));
const poser = (d, v, m = M()) => (entier(m) ? budgetDuMois(m, d, v) : entame(m) ? mettreReste(d, v) : poserBudget(d, v)), poserPart = (d, c, v, m = M()) => (entier(m) && comptesDe(d).length < 2 ? budgetDuMois(m, d, v) : entame(m) && comptesDe(d).length > 1 ? mettreReste(d, v, c) : entame(m) ? mettreReste(d, v) : luAuMois(d) ? mettrePartMois(d, c, v) : mettrePart(d, c, v));
// Un salaire ou un loyer de l'année tapé à la place du mois : le douzième est proposé, s'il est plausible. Une taxe annuelle, elle, se paie en une fois : on ne la découpe pas.
const parAn12 = (l, x, m = M()) => { if (l === "depenses" || x.tous || x.unefois || PARFOIS.test(sans(x.nom))) return 0; const d = Math.round(x.montant / 12), rep = ideeDe(l, x.nom)?.[2]; return rep && !etonnant(d, { repere: rep }) ? d : 0; };
/** La même ligne écrite deux fois : même nom, même montant, même compte. Dit sur la deuxième, tout de suite. Rend la première, ou null. */
export const jumelle = (l, x, m = M()) => (l === "depenses" || !(x.montant > 0) ? null : m[l].slice(0, m[l].indexOf(x)).find((y) => y.montant === x.montant && y.compte === x.compte && (y.jour ?? null) === (x.jour ?? y.jour ?? null) && sans(y.nom) === sans(x.nom) && !dejaDit(E, `deuxfois:${y.id},${x.id}`)) || null);
export function surprise(l, x, m = M()) {
  const v = valeur(l, x), av = E.mois[m.reprise], p = l === "depenses" && av?.partiel ? null : av?.[l].find((y) => y.id === x.id);
  return !x.retour && x.sur !== v && etonnant(montre(l, x, m), { repere: ideeDe(l, x.nom)?.[2], avant: p && valeur(l, p) });
}

export function etape() {
  const m = M(), e = pageDe(nav.p.v), i = INFO[e], L = pagesDe(parcours()), tot = e === "comptes" && !!depart(m) && !S.plusieurs, manque = tot ? "" : manqueSur(e, m), ok = estOk(e, m) || S.valide, reste0 = e === "depenses" && !!manque && m.depenses.some((d) => d.budget !== null), R = ilReste(e, m);
  return `<section class="page-etape" data-k="etape-${e}"><nav class="fil" aria-label="Les étapes du mois">${L.map((x) => `<button class="${estOk(x, m) ? "ok" : ""} ${x === e ? "ici" : ""}" data-k="fil-${x}" data-a="etape-voir" data-v="${x}"${x === e ? ' aria-current="step"' : ""} aria-label="${INFO[x].nom}${estOk(x, m) ? ", validé" : ""}"><i></i><span>${estOk(x, m) ? ico("check", 14) : ""}${INFO[x].court}</span></button>`).join("")}</nav>
  <div class="titre-etape">${pastille(i.icone, i.teinte, 52)}<div><small>Étape ${L.indexOf(e) + 1} sur ${L.length} · ${moisNom(m.cle)}</small><h1>${i.nom}</h1></div>${e === "charges" && !m.reprise && !m.genere ? baguetteDe(e) : ""}</div>
  ${parle(bulle(m, e))}
  ${reprendreBandeau(m, ["comptes", "charges"].includes(e) ? e : "rien")}${{ comptes: (x) => comptes(x) + rentrees(x), charges, depenses, matelas }[e](m)}
  <div class="collant${R ? " avec-reste" : ""}">${R}${tot ? `<button class="btn large valide pret" data-a="etape" data-v="charges">${ico("chevron-right", 22)}<span>Préparer mes charges</span></button></div></section>` : `<button class="btn large valide ${ok ? "ok" : manque && !reste0 ? "" : "pret"}" data-a="valider-etape" data-v="${e}">${ico(manque && !reste0 ? "pencil" : "check", 22)}<span>${ok ? "OK, tout est renseigné" : reste0 ? "Valider, les autres à 0 €" : e === "depenses" && manque ? "Mets au moins un montant" : manque || "Je valide cette étape"}</span></button></div></section>`}`;
}
// Le résultat se voit pendant qu'on remplit, sans attendre la fin : le même calcul que la fin du mois affichée ensuite.
function ilReste(e, m) {
  if (!["charges", "depenses"].includes(e) || m.apres || m.cle < moisReel() || !m.comptes.length || m.comptes.some((c) => !Number.isFinite(c.solde)) || (!m.charges.some((x) => x.montant) && !m.depenses.some((d) => d.budget))) return "";
  const v = bilanDe(m).finApres, avant = !m.depenses.some((d) => d.budget > 0);
  return `<p class="il-reste ${v < 0 ? "moins" : ""}" aria-live="polite">${v < 0 ? "Il te manquerait" : "Il te resterait"} <b data-n="${Math.abs(v)}"></b> ${avant ? "avant tes dépenses" : "à la fin du mois"}</p>`;
}

// --- comptes ----------------------------------------------------------------
// Une fois le mois généré, un solde se change par « Mettre à jour mes soldes » : ce qui est déjà passé n'est pas compté deux fois.
// À découvert : le bouton reste allumé tant qu'on ne l'éteint pas, même sans montant ou quand on en tape un autre.
// Le signe vaut pour ce mois : un découvert de novembre ne met pas de moins devant le solde de décembre.
const MOINS = {}, cleMoins = (c) => `${M().cle}|${c.id}`, rouge = (c) => MOINS[cleMoins(c)] ?? c.solde < 0;
const fige = (c, m) => m.genere && c.solde !== null && !(Date.now() - c.neuf < 6e5); // un compte tout juste ajouté reste modifiable ici dix minutes
// Le solde noté, et ce qu'il devrait être aujourd'hui avec ce qui a été noté depuis : le même chiffre que sur Bilan et Patrimoine.
const ceJour = (c, m) => { if (m.cle !== moisReel() || c.soldeLe?.slice(0, 7) !== m.cle) return null; const x = comptesDuJour(E, auj()).find((y) => y.id === c.id); return x && Number.isFinite(x.solde) && Math.abs(x.solde - soldeNote(m, c)) >= 100 ? x.solde : null; };
const ligneCompte = (c, m, seul) => `<div class="ligne compte ${c.solde === null ? "vide" : ""}" data-k="${c.id}">${texte("compte-nom", c.nom, { ph: "Nom du compte", max: 30, d: { v: c.id } })}${seul ? `<button class="rond sobre" data-a="compte-oter" data-v="${c.id}" aria-label="Supprimer ${h(c.nom)}">${ico("trash-2", 18)}</button>` : ""}${fige(c, m) ? `<button class="solde-fige" data-a="compte-corriger" data-v="${h(c.id)}" aria-label="Modifier le solde de ${h(c.nom)}">${eur(soldeNote(m, c))}${ico("pencil", 16)}</button>` : `<button class="signe ${rouge(c) ? "on" : ""}" data-a="compte-signe" data-v="${c.id}" aria-label="Solde en moins" aria-pressed="${rouge(c)}">${ico("diff", 18)}</button>${montant("compte-solde", c.solde === null ? null : Math.abs(c.solde), { d: { v: c.id }, ph: "Solde", nom: `Solde de ${c.nom}`, moins: rouge(c) })}`}${c.estime ? `<small class="etiq">estimation</small>` : ""}${fige(c, m) && ceJour(c, m) !== null ? `<small class="etiq">noté ${leJour(+c.soldeLe.slice(8))}. Avec la suite, environ ${eur(ceJour(c, m))}</small>` : ""}${reprendreSolde(c, m)}</div>`;
// Deux comptes d'une même personne ne portent jamais le même nom, sinon on ne sait plus lequel choisir ailleurs.
export function nomDeCompte(personne, nom, sauf) {
  const pris = new Set(M().comptes.filter((c) => c.personne === personne && c.id !== sauf).map((c) => sans(c.nom).trim())); if (!pris.has(sans(nom).trim())) return nom;
  const base = nom.trim().replace(/ \d+$/, "").slice(0, 26); let n = 2; while (pris.has(sans(`${base} ${n}`))) n++; return `${base} ${n}`;
}
document.addEventListener("focusout", ({ target: el }) => {
  if (el.dataset?.i !== "compte-nom" || !el.isConnected) return; const c = M()?.comptes.find((x) => x.id === el.dataset.v), nom = c?.nom.trim() && nomDeCompte(c.personne, c.nom, c.id);
  if (nom && nom !== c.nom) { maj(() => { c.nom = nom; }); dire(`Tu as déjà un compte de ce nom : j’appelle celui-ci « ${nom} ».`); }
});
const compteNeuf = (personne, nom) => ({ id: id(), personne, nom, solde: null, ...(M().genere ? { neuf: Date.now() } : {}) });
// Un mois à venir n'a pas encore de solde : ses charges et ses dépenses se préparent, le solde se recopie le moment venu.
const depart = (m) => (m.genere || m.cle <= moisReel() || !E.mois[decaler(m.cle, -1)]?.genere || m.comptes.every((c) => Number.isFinite(c.solde)) ? "" : `<button class="bandeau" data-a="etape" data-v="charges">${pastille("calendar-days", 4, 40)}<span><b>${moisNom(m.cle)[0].toUpperCase()}${moisNom(m.cle).slice(1)} n’a pas encore commencé</b><small>Prépare tes charges et tes dépenses. Tu reviendras ici le 1er, recopier tes soldes.</small></span>${ico("chevron-right", 20)}</button>`);
// Une personne, un compte : une seule question. Le reste (plusieurs comptes, plusieurs personnes) s'ouvre d'un toucher, et reste ouvert dès qu'il sert.
const unSeul = (m) => !m.genere && !m.apres && m.cle === moisReel() && !S.plusieurs && E.personnes.length === 1 && m.comptes.length === 1 && m.comptes[0].personne === E.personnes[0].id && /^compte courant$/i.test(m.comptes[0].nom.trim());
// Un compte pro mélange l'argent de l'activité et celui du foyer : la fin de mois et l'épargne conseillée en sortiraient fausses.
const PRO = /\bpro\b|professionnel|auto-?entreprise|micro-?entreprise|\b(?:sasu|eurl|sarl)\b/i;
const comptePro = (m) => { const c = m.comptes.find((x) => PRO.test(x.nom || "") && !E.vus.pro?.[x.id]); return c ? `<div class="carte constat" data-k="compte-pro">${ico("info", 22)}<div><b>« ${h(c.nom)} » : un compte de ton activité ?</b><p>Ici, on compte l’argent de la maison. Avec ce compte, ta fin de mois paraîtrait plus riche qu’elle ne l’est. À part, son solde reste sous tes yeux, sans être compté. Note plutôt ce que tu te verses, dans tes rentrées d’argent.</p><div class="duo">${bouton("Le mettre à part", "apart-mettre", { d: { v: c.id }, cl: "creux", large: false })}${bouton("Le garder", "compte-pro", { d: { v: c.id }, cl: "creux", large: false })}</div></div></div>` : ""; };
const unCompte = (c) => `<div class="carte un-compte" data-k="un-${c.id}"><b class="uc-q">Combien tu as sur ton compte, aujourd’hui ?</b>${montant("compte-solde", c.solde === null ? null : Math.abs(c.solde), { d: { v: c.id }, gros: true, ph: "?", nom: "Solde de ton compte", moins: rouge(c) })}${c.estime ? `<small class="etiq">estimation</small>` : ""}${reprendreSolde(c, M())}<button class="puce ${rouge(c) ? "on" : ""}" data-a="compte-signe" data-v="${c.id}" aria-pressed="${rouge(c)}">${ico("diff", 18)}Je suis à découvert</button></div><button class="lien centre" data-a="comptes-plusieurs">J’ai plusieurs comptes, ou on est plusieurs</button>`;
// Le solde que le site connaît déjà, quand il a trois jours au plus : celui d'un relevé qu'il vient de lire, ou celui noté la veille. Un toucher le reprend, personne ne le retape.
function soldeConnu(c, m) {
  if (c.solde !== null || m.genere || m.apres || m.cle !== moisReel()) return null; const p = E.mois[decaler(m.cle, -1)], y = p?.comptes.find((x) => x.id === c.id); if (!y) return null;
  const R = (p.releves || []).filter((r) => Number.isFinite(r.solde) && r.soldeAu && (r.compte === c.id || p.comptes.length < 2)).sort((a, b) => (a.soldeAu < b.soldeAu ? -1 : 1)).at(-1), x = R && !(y.soldeLe > R.soldeAu) ? { v: R.solde, le: R.soldeAu, lu: true } : Number.isFinite(y.solde) && y.soldeLe ? { v: y.solde, le: y.soldeLe } : null;
  return x && (Date.parse(auj()) - Date.parse(x.le)) / 864e5 <= 3 ? x : null;
}
const reprendreSolde = (c, m) => { const x = soldeConnu(c, m); return x ? `<button class="lien uc-lu" data-k="lu-${c.id}" data-a="compte-reprendre" data-v="${h(c.id)}">${ico("check", 18)} ${eur(x.v)} ${x.lu ? "sur ton relevé du" : "noté le"} ${+x.le.slice(8)} ${moisNom(x.le.slice(0, 7))} : toujours bon</button>` : ""; };
// Mois lancé : les soldes notés vieillissent. Le total du jour d'abord, celui des soldes notés ensuite, sinon deux pages donnent deux totaux.
function totalComptes(m) {
  const T = somme(m.comptes, (c) => c.solde), J = m.genere && m.cle === moisReel() ? somme(Object.values(soldesDuJourDe(m)), (x) => x) : null, autre = J !== null && Number.isFinite(J) && Math.abs(J - T) >= 100;
  return `<div class="total"><span>${autre ? "Aujourd’hui, à peu près" : "Total sur mes comptes"}</span><b data-n="${autre ? J : T}"></b></div>${autre ? `<p class="aide" data-k="total-note">${ico("info", 16)} <span>${eur(T)} quand tu as noté tes soldes. Depuis, j’ai compté ce qui est parti et arrivé.</span></p>` : ""}`;
}
function comptes(m) {
  if (unSeul(m)) return unCompte(m.comptes[0]) + carteAPart();
  // Avant le 1er, rien à noter ici : une phrase et la suite. Celui qui veut quand même poser ses soldes l'ouvre.
  if (depart(m) && !S.plusieurs) return `${depart(m)}<button class="lien centre" data-a="comptes-plusieurs">Noter mes soldes quand même, à peu près</button>`;
  const solo = E.personnes.length === 1, orphelins = m.comptes.filter((c) => !E.personnes.some((p) => p.id === c.personne));
  return `${depart(m)}${E.personnes.map((p) => {
    const L = m.comptes.filter((c) => c.personne === p.id);
    return `<div class="carte personne" data-k="p${p.id}"><div class="p-tete"><span class="avatar a${p.couleur}">${p.commun ? ico("users", 20) : h((p.nom || "?")[0].toUpperCase())}</span>${texte("personne-nom", p.nom, { ph: "Prénom", max: 24, d: { v: p.id } })}${solo ? "" : `<button class="rond sobre" data-a="personne-suppr" data-v="${p.id}" aria-label="Supprimer ${h(p.nom)}">${ico("trash-2", 18)}</button>`}</div>
    <div class="compteur"><span>${p.commun ? "Comptes en commun" : solo ? "Mes comptes" : "Comptes courants"}</span><div><button class="rond" data-a="compte-moins" data-v="${p.id}" aria-label="Un compte de moins" ${L.length < 2 ? "disabled" : ""}>${ico("minus", 18)}</button><b>${L.length}</b><button class="rond" data-a="compte-plus" data-v="${p.id}" aria-label="Un compte de plus">${ico("plus", 18)}</button></div></div>
    ${L.map((c) => ligneCompte(c, m)).join("")}</div>`;
  }).join("")}${comptePro(m)}${carteAPart()}
  ${orphelins.length ? `<div class="carte personne" data-k="orphelins"><div class="p-tete"><b>Autres comptes</b></div>${orphelins.map((c) => ligneCompte(c, m, true)).join("")}</div>` : ""}
  <div class="duo">${bouton("Une autre personne", "personne-plus", { cl: "creux", icone: "user-plus" })}${E.personnes.some((p) => p.commun) ? "" : bouton("Un compte commun", "commun-plus", { cl: "creux", icone: "users" })}</div>
  ${enUnTotal(m) ? "" : `${totalComptes(m)}`}<p class="aide">${m.genere ? `${ico("refresh-cw", 16)} Touche un solde pour recopier celui de ta banque.` : `${ico("diff", 16)} Solde en moins ? Touche ce bouton à côté du montant.`}</p>`;
}

// --- charges, dépenses, revenus --------------------------------------------
// Dès deux comptes, un volet par compte : son nom, son total, et ses lignes quand il est ouvert.
const MOTS = { charges: "charge", depenses: "dépense", revenus: "revenu" }, UN = { charges: "une charge", depenses: "une dépense", revenus: "un revenu" };
const lignesDe = (l, m, c) => (l === "depenses" ? postes(m).filter((d) => comptesDe(d).includes(c)) : m[l].filter((x) => x.compte === c));
const volets = (l, m, corps) => { const a = compteActif(); return `<div class="volets">${m.comptes.map(({ id: c }) => { const on = c === a && !S.plie, L = lignesDe(l, m, c), t = somme(L, (x) => (l === "charges" ? quitte(x) : montre(l, x, m, c))); return `<div class="carte volet ${on ? "on" : ""}" data-k="v-${c}"><button class="v-tete" data-a="volet" data-v="${c}" aria-expanded="${on}"><span><b>${h(compteNom(c, m))}</b><small>${L.length ? pluriel(L.length, MOTS[l]) : "rien pour l’instant"}</small></span><em>${eur(t)}</em>${ico("chevron-down", 20)}</button>${on ? `<div class="v-corps">${corps(L, c)}</div>` : ""}</div>`; }).join("")}</div>`; };
const ajout = (l, ou) => `<button class="ajout" data-a="ajout" data-l="${l}" data-ou="${ou}">${ico("plus", 18)} Ajouter ${UN[l]}</button>`;
const deplier = (c) => { S.compte = c; S.plie = false; S.vus.add(c); };
// Une charge ou un revenu peut exister sur chaque compte ; un poste de dépense est unique, on lui ajoute des comptes.
const idees = (l, m, ou) => {
  const deja = new Set(m[l].filter((x) => m.comptes.length < 2 || (l === "depenses" ? !ou || comptesDe(x).includes(ou) : x.compte === ou)).map((x) => sans(x.nom)));
  const noms = m[l].filter((x) => !x.fin && (l !== "revenus" || !ou || x.compte === ou)).map((x) => x.nom); // « Tel » est déjà « Téléphone ». Un couple a deux salaires, un par compte.
  const L = [...(l === "depenses" && ou ? postes(m).map((d) => [d.nom, d.icone || "tag"]) : []), ...IDEES[l]].filter(([n], i, T) => !deja.has(sans(n)) && !(IDEES[l].some(([y]) => y === n) && dejaCouvert(n, noms)) && T.findIndex(([x]) => sans(x) === sans(n)) === i);
  const neuve = `<button class="puce neuve" data-k="+" data-a="ligne-neuve" data-l="${l}"${ou ? ` data-ou="${ou}"` : ""}>${ico("plus", 18)}${l === "depenses" ? "Créer ma catégorie" : "Autre chose"}</button>`;
  // Deux retraites, deux salaires : la puce déjà prise laisse sa place à la suivante.
  if (l === "revenus") for (const [n, autre] of [["Retraite", "Autre retraite"], ["Salaire", "Autre salaire"]]) { const i = IDEES.revenus.findIndex(([x]) => x === n); if (i >= 0 && !L.some(([x]) => x === n) && noms.length && !deja.has(sans(autre)) && noms.some((x) => new RegExp(`\\b${sans(n)}\\b`).test(sans(x)))) L.unshift([autre, IDEES.revenus[i][1]]); }
  return `<div class="idees">${l === "depenses" ? neuve : ""}${L.map(([n, i]) => `<button class="puce" data-k="${h(n)}" data-a="idee" data-l="${l}" data-n="${h(n)}" data-i="${i}"${ou ? ` data-ou="${ou}"` : ""}>${ico(i, 18)}${h(n)}</button>`).join("")}${l === "depenses" ? "" : neuve}</div>`;
};
// Sous un poste, ses dépenses (relevé compris) : on les lit sur place et on en change le poste d’un toucher.
const deplies = new Set();
const detail = (d, ou) => {
  const L = (d.ops || []).filter((o) => !ou || (o.compte ?? d.compte) === ou).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return `<div class="poste-detail" id="detail-${d.id}${ou || ""}" data-k="detail">${L.length ? `<p class="aide">${pluriel(L.length, "dépense")}, ${eur(somme(L, (o) => o.montant))}. Reste appuyé sur une dépense pour la glisser ailleurs, ou touche-la.</p><div class="liste">${L.map((o) => `<div class="ligne-info" data-k="${o.id}"><button class="l-op" data-a="op-ouvrir" data-v="${o.id}" data-e="${d.id}"${o.rembourse ? "" : ` data-prise="${o.id}"`}><span>${h(o.note || d.nom)}<small>${o.date ? dateCourte(o.date) : ""}</small></span><b class="${o.montant < 0 ? "plus" : ""}">${o.montant < 0 ? eur(-o.montant, { signe: true }) : eur(o.montant)}</b>${ico("chevron-right", 18)}</button></div>`).join("")}</div>` : `<p class="aide">Aucune dépense rangée ici pour ce mois.</p>`}<button class="lien" data-a="ligne-ouvrir" data-l="depenses" data-v="${d.id}">Modifier cette catégorie</button></div>`;
};
const rang = (l, x, i, { plus = "", sous = "", ou } = {}) => {
  const poste = l === "depenses", ouvert = poste && deplies.has(`${x.id}|${ou || ""}`);
  const v = montre(l, x, M(), ou), nom = h(x.nom), age = l === "charges" ? fCharge(l, x) : null, vieille = age?.etat === "frais" ? null : age;
  return `<div class="l-bloc" data-k="${x.id}"><div class="ligne ${v === null ? "vide" : ""}">${pastille(x.icone || "package", i, 40)}<button class="l-nom" ${poste ? `data-a="poste-deplier" data-v="${x.id}" data-o="${ou || ""}" aria-expanded="${ouvert}"` : `data-a="ligne-ouvrir" data-l="${l}" data-v="${x.id}"`}><b>${nom}${age?.etat === "frais" ? ` ${cadranSeul(age)}` : ""}${poste ? ` ${ico(ouvert ? "chevron-down" : "chevron-right", 16)}` : `<span class="cr">${ico("pencil", 14)}</span>`}</b>${plus || vieille ? `<span class="mini-etat">${datee(vieille)}${plus}</span>` : ""}</button>${montant("ligne-montant", v, { d: { l, v: x.id, pos: 1, ou }, ph: "?", nom: x.nom })}<button class="rond sobre" data-a="ligne-suppr" data-l="${l}" data-v="${x.id}"${ou ? ` data-ou="${ou}"` : ""} aria-label="Supprimer ${nom}">${ico("x", 18)}</button></div>${sous}${ouvert ? detail(x, ou) : ""}
  ${jumelle(l, x) ? `<div class="etonne deux" data-k="deux"><span>« ${nom} » est écrit deux fois, ${eur(v)} à chaque fois.</span><button data-a="deux-un" data-l="${l}" data-v="${x.id}">En garder un</button><button data-a="deux-deux" data-l="${l}" data-v="${x.id}">C’est juste</button></div>` : ""}${x.fois === 2 && x.montant === 2 * x.habituel ? `<div class="etonne deux" data-k="fois"><span>Prélevé deux fois ce mois-ci, ${eur(x.habituel)} à chaque fois. C’est normal ?</span><button data-a="fois-un" data-l="${l}" data-v="${x.id}">Juste ce mois-ci</button><button data-a="fois-deux" data-l="${l}" data-v="${x.id}">Tous les mois</button></div>` : ""}${!ou && surprise(l, x) ? `<div class="etonne"><span>${eur(v)} pour « ${nom} », c’est bien ça ?</span><button data-a="montant-sur" data-l="${l}" data-v="${x.id}">Oui</button></div>${parAn12(l, x) ? `<button class="lien" data-k="par-an" data-a="montant-an" data-l="${l}" data-v="${x.id}">C’est par an : mettre ${eur(parAn12(l, x))} par mois</button>` : ""}` : ""}</div>`;
};
const VIRE = /\bvirements?\b(?!.*\b(?:loyer|parents?|enfants?|ecole|avocat|syndic)\b)|\bcompte (?:joint|commun)\b/;
// Un montant qui n'est plus celui du mois d'avant : il vaut pour la suite, ou pour ce mois-ci seulement (un rappel de pension, une facture de trois mois).
const dAvant = (l, x, m) => { const y = m.reprise && E.mois[m.reprise]?.[l].find((z) => z.id === x.id); return x.habituel ?? (y && !x.partDe ? (y.suite ? prevuEn(y, m.cle) : y.habituel ?? y.prevu ?? y.montant) : null); };
// Dans un mois passé, « tous les mois » touche aussi ceux d'après : on le dit, avec leur nom.
const apresAussi = (l, x, m) => { const K = x.habituel !== undefined || m.cle >= moisReel() ? [] : Object.keys(E.mois).filter((k) => k > m.cle && E.mois[k][l].some((z) => z.id === x.id && z.montant === x.montant && !z.unefois)).sort(); return !K.length ? "" : `<small>${K.length > 2 ? "Les mois suivants changent aussi" : `${((t) => t[0].toUpperCase() + t.slice(1))(K.map((k) => moisNom(k)).join(" et "))} change${K.length > 1 ? "nt" : ""} aussi`}.</small>`; };
// Une paye qui change d'un mois à l'autre : les derniers montants se voient, pour ne pas laisser celui du mois d'avant sans y penser.
const varie = (r, m) => { if (m.genere || m.apres || r.unefois || estPassee(r)) return ""; const L = Object.keys(E.mois).filter((k) => k < m.cle).sort().slice(-3).map((k) => [k, somme(E.mois[k].revenus.filter((z) => z.id === r.id), (z) => z.prevu ?? z.montant ?? 0)]).filter(([, v]) => v > 0), V = L.map(([, v]) => v), p = E.mois[m.reprise], recu = p && L.at(-1)?.[0] === p.cle ? somme(p.revenus.filter((z) => z.id === r.id || z.partDe === r.id), (z) => z.montant || 0) : 0; if (recu > 0 && Math.abs(recu - r.montant) >= 500 && p.revenus.some((z) => z.id === r.id && estPassee(z))) return `<p class="aide" data-k="varie">${ico("diff", 16)} <span>En ${moisNom(p.cle)}, tu as reçu ${eur(recu)}. Change le montant si ça vaut encore.</span></p>`; return L.length > 1 && Math.max(...V) - Math.min(...V) >= Math.max(...V) / 10 ? `<p class="aide" data-k="varie">${ico("diff", 16)} <span>${L.map(([k, v]) => `${eur(v)} en ${moisNom(k)}`).join(", ")}. Mets le montant de ce mois.</span></p>` : ""; };
const revient = (l, x, m) => { const v = dAvant(l, x, m); return x.unefois || x.avance || x.montant === null || !Number.isFinite(v) || (v === x.montant && x.habituel === undefined) || x.prevu !== undefined ? "" : `<div class="revient"><small>${eur(v)} d’habitude. ${eur(x.montant)} :</small>${segments("ligne-revient", [["mois", "tous les mois"], ["fois", "ce mois-ci"]], x.habituel === undefined ? "mois" : "fois", { d: { l, v: x.id }, nom: `${x.nom} : ce montant revient ou pas` })}${apresAussi(l, x, m)}</div>`; };
// Une taxe, une assurance annuelle : reprise chaque mois sans rien dire, elle fausse tout le reste. On demande une fois, sur place.
const PARFOIS = /\bannue\w*|\bpar an\b|\btaxes?\b|\bfonciere?s?\b|\btrimestr\w*|\bsemestr\w*|\bcontrole technique\b|\bvignette\b|\blicence\b|\bimpots?\b|\bassurance scolaire\b|\bcotisation\b|\bredevance\b|\bramonage\b|\bentretien (?:de la )?chaudiere\b/;
const RYTHMES = [["mois", "chaque mois"], ["3", "tous les 3 mois"], ["12", "une fois par an"], ["fois", "une seule fois"]], rythmeDe = (x) => (x.unefois ? "fois" : x.tous ? String(x.tous) : "mois");
const avecRythme = (x, o, cle) => { const { unefois, mensuel, tous, du, ...y } = x; return o === "fois" ? { ...y, unefois: true } : o === "mois" ? { ...y, mensuel: true } : { ...y, tous: +o, du: cle }; };
// « Une fois par an », d'accord, mais quel mois ? Sans la réponse, la taxe d'octobre serait comptée en septembre.
const quelMois = (x, m) => (x.tous && S.du === x.id ? `<div class="revient" data-k="quel-mois"><small>Elle part quel mois ?</small><div class="puces">${tour(x.tous, m.cle).map((k) => `<button class="puce ${k === m.cle && x.du === k ? "on" : ""}" data-a="ligne-du" data-v="${x.id}" data-o="${k}">${moisNom(k)}</button>`).join("")}</div></div>` : "");
const rythme = (x, m = M()) => quelMois(x, m) || (x.unefois || x.mensuel || x.tous || !(x.montant > 0) || !PARFOIS.test(sans(x.nom)) ? "" : `<div class="revient"><small>Elle revient quand ?</small><div class="puces">${RYTHMES.map(([v, t]) => `<button class="puce ${v === "mois" ? "on" : ""}" aria-pressed="${v === "mois"}" data-a="ligne-rythme" data-v="${x.id}" data-o="${v}">${t}</button>`).join("")}</div></div>`);
// Ce qui ne tombe pas ce mois-ci n'est pas perdu : on le montre, avec le mois où ça revient.
const enSommeil = (l, m) => { const L = dormeurs(m, l); return L.length ? `<details class="carte det" data-k="dort-${l}"><summary><span>Pas ce mois-ci (${L.length})</span></summary>${L.map((x) => `<div class="ligne-info" data-k="${x.id}"><span><b>${h(x.nom)}</b><small>${rythmeDit(x)}, prochaine fois en ${moisNom(prochainMois(x, m.cle))}</small></span><b>${eur(x.montant)}</b><button class="lien" data-a="dort-la" data-l="${l}" data-v="${x.id}">C’est ce mois-ci</button><button class="rond sobre" data-a="dort-suppr" data-l="${l}" data-v="${x.id}" aria-label="Supprimer ${h(x.nom)}">${ico("x", 18)}</button></div>`).join("")}</details>` : ""; };
const quand = (x) => [leJour(x.jour), x.unefois ? "ce mois-ci seulement" : rythmeDit(x), x.finit ? `jusqu’à ${moisNom(x.finit)}` : ""].filter(Boolean).join(" · ");

// Vue en retard à la fin du mois d'avant, une charge ne doit pas disparaître avec lui.
const enAttente = (m) => { const p = E.mois[m.reprise]; return !m.genere && !m.retardVu && p?.cle === decaler(m.cle, -1) ? chargesEnRetard(p) : []; };
function retards(m) {
  const p = E.mois[m.reprise], L = enAttente(m); if (!L.length) return ""; const n = L.length > 1, av = moisNom(p.cle), ici = moisNom(m.cle);
  return `<div class="carte constat" data-k="retards">${ico("clock", 22)}<div><b>${L.map((x) => `« ${h(x.nom)} »`).join(", ")} ${n ? "n’étaient pas passées" : "n’était pas passé"} en ${av}</b><p>${eur(somme(L, (x) => x.montant))}. Si ça doit encore partir, je l’ajoute à ${ici}, en plus de ${n ? "celles" : "celle"} de ce mois.</p><div class="duo">${bouton("Oui, ajoute", "retard-oui", { icone: "plus" })}${bouton("Non, c’est réglé", "retard-non", { cl: "creux" })}</div></div></div>`;
}
// Pareil pour l'argent qui devait rentrer et qu'on attend encore.
const enChemin = (m) => { const p = E.mois[m.reprise]; return !m.genere && !m.apres && !m.attenduVu && p?.cle === decaler(m.cle, -1) ? revenusEnRetard(p) : []; }, nomTard = (cle) => (x) => `${x.nom} (${moisNom(cle)})`.slice(0, 40);
// Un salaire revient, un cadeau promis non : sans le demander, 50 € attendus une fois seraient comptés deux fois.
const REVIENT = /\b(?:salaires?|paies?|payes?|traitement|retraites?|pensions?|reversion|alloc\w*|caf|apl|chomage|are|rsa|aah|bourse|loyers?|indemnites?|prime d activite)\b/, uneFois = (L, m) => L.filter((x) => !REVIENT.test(sans(x.nom)) && m.revenus.some((y) => y.id === x.id && !y.tous && !y.mensuel));
function chemin(m) {
  const L = enChemin(m); if (!L.length) return ""; const n = L.length > 1, av = moisNom(E.mois[m.reprise].cle), U = uneFois(L, m);
  return `<div class="carte constat" data-k="chemin">${ico("clock", 22)}<div><b>${L.map((x) => `« ${h(x.nom)} »`).join(", ")} : pas encore arrivé${n ? "s" : ""} en ${av}</b><p>${eur(somme(L, (x) => x.montant))}. Tu ${n ? "les" : "l’"}attends toujours ? ${U.length ? `Et ${U.map((x) => `« ${h(x.nom)} »`).join(", ")}, ça revient chaque mois ?` : `Je l’ajoute à ${moisNom(m.cle)}.`}</p>${U.length ? bouton("Oui, et chaque mois", "chemin-oui", { icone: "repeat", cl: "creux" }) : ""}<div class="duo">${U.length ? bouton("Oui, une seule fois", "chemin-oui", { icone: "check", d: { v: "une" } }) : bouton("Oui, ajoute", "chemin-oui", { icone: "plus" })}${bouton(n ? "Non, c’est arrivé" : "Non", "chemin-non", { cl: "creux" })}</div></div></div>`;
}
function charges(m) {
  const multi = m.comptes.length > 1, jour = new Date().getDate(), tout = !m.genere && m.cle === moisReel() && jour > 5 && !m.charges.some(estPassee) && m.charges.some((c) => c.montant); S.vus.add(compteActif());
  const passee = (c) => { const ok = estPassee(c); return `<div class="l-sous"><label class="part-le ${c.jour ? "" : "vide"}"><span>part le</span>${texte("charge-jour", c.jour ?? "", { ph: "?", max: 2, type: "tel", d: { v: c.id }, nom: `${c.nom} : jour du mois où ça part` })}</label>${m.apres && !m.genere ? "" : `<button class="bascule ${ok ? "on" : ""}" data-a="charge-etat" data-v="${c.id}" role="switch" aria-checked="${ok}" aria-label="${h(c.nom)}, c’est payé"><span>${ico(ok ? "check" : "circle", 15)}${ok ? "c’est payé" : c.jour && m.cle === moisReel() && passeLundi(m, c) && jourReel(m.cle, c.jour) >= jour ? "passe lundi" : c.jour > jour && m.cle === moisReel() ? "à venir" : "c’est payé ?"}</span></button>`}${c.unefois ? "<small>ce mois-ci seulement</small>" : c.tous ? `<small>${rythmeDit(c)}</small>` : ""}${m.apres && !m.genere ? "" : pilulePaye(c, m)}</div>${blocPaye(c, m)}`; };
  const seules = m.genere ? 0 : m.charges.filter((c) => c.auto).length, dates = m.charges.filter((c) => !c.jour).length;
  const corps = (L, ou) => `${L.length ? `<div class="${ou ? "" : "carte "}liste">${L.map((c) => rang("charges", c, 7, { sous: passee(c) + (multi && VIRE.test(sans(c.nom)) ? `<p class="aide">Un virement vers un autre de tes comptes ? Supprime cette ligne, sinon l’argent est compté deux fois.</p>` : "") + (rythme(c) || revient("charges", c, m)) })).join("")}</div>` : ou ? "" : `<p class="vide-texte">Rien pour l’instant sur ton compte.</p>`}${ou ? `${porteTraite("charges", ou)}${ajout("charges", ou)}` : `${porteTraite("charges")}<h3>Ajouter en un geste</h3>${idees("charges", m)}`}`;
  return `${retards(m)}${cartePayee(m)}${tout ? `<button class="bandeau" data-a="charges-passees">${pastille("check-check", 3, 40)}<span><b>On est le ${jour} : tout est déjà passé ?</b><small>Touche ici${multi ? ", pour tous tes comptes" : ""}. Tu corriges ensuite ligne par ligne.</small></span>${ico("chevron-right", 20)}</button>` : m.charges.length && !m.apres ? `<p class="aide" data-k="selon-date">${ico("calendar-days", 16)} ${seules ? `On est le ${jour} : ${seules > 1 ? `j’ai compté ${seules} charges comme déjà payées` : "j’ai compté 1 charge comme déjà payée"}. ${dates ? "Mets le jour où chacune part, je serai plus juste." : "Une erreur ? Touche « c’est payé »."}` : dates ? "Mets le jour où chaque charge part. Je saurai toute seule ce qui est déjà payé." : "Je sais quand chaque charge part : je les coche toute seule, le lendemain."}</p>` : ""}${multi ? `<p class="aide">${ico("arrow-left-right", 16)} Un virement entre tes comptes n’est pas une charge. Je te dirai quoi virer.</p>` : ""}
  ${multi ? volets("charges", m, corps) : corps(m.charges)}
  ${enSommeil("charges", m)}${retirees("charges", m)}
  <div class="total"><span>Total de mes charges</span><b data-n="${somme(m.charges, quitte)}"></b></div>${ditAvance(m)}`;
}
function depenses(m) {
  const multi = m.comptes.length > 1, vue = multi ? S.vue : "poste", L = postes(m), divers = melange(m), C = comptesDepenses(m), deja = (d) => { const x = depenseVue(d); if (x <= 0) return ""; if (entame(m) || !prevuVu(d)) return `déjà ${eur(x)} dépensés`; const r = prevuVu(d) - x, D = compteDepuis(d); return `déjà ${eur(x)} dépensés${D ? ` depuis le ${D.jour}` : ""}, ${r >= 0 ? `reste ${eur(r)}` : D && x <= D.mois ? "plus vite que prévu" : `${eur(-r)} de trop`}`; }, noms = (L, k) => (L.length > 1 ? `${L.length} comptes` : h(compteNom(L[0], m))) + (k || "");
  const parPoste = () => `${multi && L.length ? `<button class="vers" data-a="depenses-comptes">${pastille("wallet", 1, 40)}<span><small>Payées depuis</small><b>${divers ? "réglé catégorie par catégorie" : C.length === m.comptes.length ? "tous mes comptes" : C.map((c) => h(compteNom(c, m))).join(" et ")}</b></span>${ico("chevron-right", 20)}</button>` : ""}
  ${L.length ? `<div class="carte liste">${L.map((d) => { const n = comptesDe(d); return rang("depenses", d, 2, { plus: [multi && (divers || n.length > 1) ? noms(n) : "", entier(m) && compteDepuis(d) ? `${eur(resteDe(d))} d’ici le ${dernierJour(m.cle)}` : "", deja(d), quand(d)].filter(Boolean).join(" · ") }); }).join("")}</div>` : `<p class="vide-texte">Aucune catégorie pour l’instant.</p>`}
  ${zero()}${gerer}<h2 class="h3">Ajouter une catégorie</h2>${idees("depenses", m)}`;
  const corps = (L, ou) => `${L.length ? `<div class="liste">${L.map((d) => { const n = comptesDe(d).length, v = montre("depenses", d, m); return rang("depenses", d, 2, { ou, plus: [n > 1 ? (v ? `${eur(v)} sur ${n} comptes` : `sur ${n} comptes`) : "", deja(d), quand(d)].filter(Boolean).join(" · ") }); }).join("")}</div>` : ""}${ajout("depenses", ou)}`;
  const zero = () => (m.depenses.length && m.depenses.every((d) => d.budget === null) ? `<button class="lien centre" data-a="depenses-zero">Je ne prévois aucune dépense</button>` : ""), gerer = bouton("Gérer mes catégories", "categories", { cl: "creux", icone: "layers" });
  const duree = entame(m) && !multi ? segments("depenses-duree", [["reste", `D’ici le ${dernierJour(m.cle)}`], ["mois", "Tout le mois"]], S.entier ? "mois" : "reste", { nom: "Ces montants, c’est pour quand ?" }) : "";
  return `${duree}${multi ? segments("depenses-vue", [["poste", "Une seule liste"], ["compte", "Un budget par compte"]], vue, { nom: "Voir mes dépenses" }) : ""}
  ${vue === "poste" ? parPoste() : `${volets("depenses", m, corps)}${zero()}${gerer}`}${retirees("depenses", m)}
  <div class="total"><span>${entame(m) ? `Total d’ici le ${dernierJour(m.cle)}` : "Total prévu"}</span><b data-n="${somme(m.depenses, (d) => (entame(m) ? resteDe(d) : montre("depenses", d, m)))}"></b></div>`;
}
function revenus(m) {
  const multi = m.comptes.length > 1, n = m.revenus.filter((r) => !r.etat).length;
  const corps = (L, ou) => `${L.map((r) => `<div class="${ou ? "" : "carte "}revenu ${r.etat ? "" : "a-dire"}" data-k="${r.id}">${rang("revenus", r, 3, { plus: quand({ ...r, jour: null }) })}<div class="l-sous"><label class="part-le ${r.jour ? "" : "vide"}"><span>arrive le</span>${texte("revenu-jour", r.jour ?? "", { ph: "?", max: 2, type: "tel", d: { v: r.id }, nom: `${r.nom} : jour du mois où ça arrive` })}</label></div>${m.apres && !m.genere ? "" : segments("revenu-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], r.etat ? (estPassee(r) ? "1" : "0") : "", { d: { v: r.id }, nom: `${r.nom} : arrivé ou pas encore` })}${r.montant && !estPassee(r) && !m.apres && !m.genere ? `<button class="lien partie" data-a="recu-partie" data-v="${r.id}">J’en ai reçu une partie</button>` : ""}${revient("revenus", r, m)}${varie(r, m)}</div>`).join("") || (ou ? "" : `<p class="vide-texte">Rien pour l’instant.</p>`)}${ou ? ajout("revenus", ou) : `<h3>Ajouter en un geste</h3>${idees("revenus", m)}`}`;
  return `${n > 1 ? `<div class="l-tous"><div class="duo">${bouton("Tout est arrivé", "revenus-tous", { cl: "creux", icone: "check-check", d: { o: 1 } })}${bouton("Rien n’est arrivé", "revenus-tous", { cl: "creux", icone: "clock" })}</div>${multi ? `<p class="aide">Pour les ${n} revenus à confirmer, sur tous tes comptes.</p>` : ""}</div>` : ""}
  ${multi ? volets("revenus", m, corps) : corps(m.revenus)}
  ${enSommeil("revenus", m)}${retirees("revenus", m)}
  ${m.revenus.some((r) => r.etat === "inclus") ? `<p class="aide">${ico("info", 16)} « Déjà sur mon compte » : il est dans ton solde, je ne le compte pas deux fois.</p>` : ""}
  ${enUnTotal(m) ? "" : `<div class="total"><span>Total de mes revenus</span><b data-n="${somme(m.revenus, (c) => c.montant)}"></b></div>`}`;
}
// Le solde, puis ce qui rentre, sur une seule page : en deux étapes, la même paye semblait demandée deux fois. L'addition se voit en bas, au fur et à mesure.
const enUnTotal = (m) => !m.genere && !m.apres;
function rentrees(m) {
  const la = somme(m.comptes, (c) => c.solde), sans = m.comptes.filter((c) => !Number.isFinite(c.solde)).length, vient = attendus(m), plus = m.comptes.length > 1, ici = m.cle === moisReel();
  return `<div class="titre-bloc" data-k="rentrees"><h2>${m.apres ? "Ce qui est rentré ce mois-là" : ici ? INFO.revenus.nom : `Ce qui rentre en ${moisNom(m.cle)}`}</h2></div><p class="doux">${bulle(m, "revenus")}</p>
  ${chemin(m)}${revenus(m)}
  ${enUnTotal(m) ? `<div class="carte liste addition" data-k="addition"><div class="ligne-info"><span>Sur ${plus ? "mes comptes" : "mon compte"}${ici ? " aujourd’hui" : ""}</span><b class="${sans ? "doux" : ""}">${sans === m.comptes.length ? "à remplir" : `${eur(la)}${sans ? `, il en manque ${sans === 1 ? "un" : sans}` : ""}`}</b></div><div class="ligne-info"><span>Pas encore arrivé</span><b>${vient ? `+ ${eur(vient)}` : eur(0)}</b></div>${sans ? `<p class="aide">Mets ton solde, et je fais l’addition.</p>` : `<div class="ligne-info fort"><span>En tout, avant mes dépenses</span><b data-n="${la + vient}"></b></div>`}</div>` : ""}`;
}

// Une paye ou des ventes qui tombent en plusieurs fois : chaque versement s'ajoute, et le reste attendu diminue.
const RP = { v: null, montant: null };
function recuFeuille() {
  const r = M().revenus.find((x) => x.id === RP.v); if (!r) return feuille("Revenu supprimé", ""); const reste = (r.montant || 0) - (RP.montant || 0), deja = somme(M().revenus.filter((x) => x.partDe === r.id), (x) => x.montant);
  return feuille(`${h(r.nom)} : reçu en partie`, `${montant("recu-montant", RP.montant, { gros: true, focus: true, d: { pos: 1 }, nom: "Montant reçu" })}<p class="aide">${deja ? `Déjà reçu : ${eur(deja)}. ` : ""}${reste > 0 ? `J’attends encore ${eur(reste)}.` : `C’est tout ce que tu attendais${reste < 0 ? `, et ${eur(-reste)} de plus` : ""}.`}</p>`, { pied: bouton(reste > 0 && RP.montant ? "Enregistrer, j’attends le reste" : "Enregistrer", "recu-ok", { icone: "check" }) + (reste > 0 && RP.montant ? bouton("C’est tout, rien d’autre n’arrive", "recu-ok", { cl: "creux", d: { o: 1 } }) : "") });
}

// --- comptes qui paient -----------------------------------------------------------
// Une ligne par compte : on coche, et dès deux comptes chacun a sa part.
const cocherComptes = (a, m, L, parts) => `<div class="champ"><span class="et et-l">${parts ? "Payé depuis" : "Mes comptes"}${m.comptes.length > 2 && L.length < m.comptes.length ? `<button class="lien" data-a="${a}" data-v="*">Tous</button>` : ""}</span><div class="liste parts">${m.comptes.map(({ id: c }) => { const on = L.includes(c); return `<div class="part" data-k="${c}"><button class="${on ? "ok" : ""}" data-a="${a}" data-v="${c}" role="checkbox" aria-checked="${on}"><span class="case">${ico("check", 16)}</span><b>${h(compteNom(c, m))}</b></button>${parts && on && L.length > 1 ? montant("f-part", parts[c], { d: { v: c, pos: 1 }, nom: `Part de ${compteNom(c, m)}` }) : ""}</div>`; }).join("")}</div>${parts && L.length > 1 ? `<p class="aide">Partagé entre ${L.length} comptes. Un seul paie tout ? Décoche ${L.length > 2 ? "les autres" : "l’autre"}.</p>` : ""}</div>`;
const bascule = (L, c, m) => (c === "*" ? m.comptes.map((x) => x.id) : L.includes(c) ? L.filter((x) => x !== c) : [...L, c]);
const P = { L: [] };
const comptesFeuille = () => { const m = M(); return feuille("Dépenses payées depuis", `<p class="doux">Choisis un ou plusieurs comptes. Avec plusieurs, chaque budget est partagé à parts égales, et tu ajustes ensuite catégorie par catégorie.</p>${cocherComptes("dc", m, P.L)}`, { pied: bouton(`Appliquer à mes ${pluriel(m.depenses.length, "catégorie")}`, "dc-ok", { icone: "check" }) }); };
const ajoutFeuille = (l, ou) => { const m = M(); return feuille(`Ajouter ${UN[l]}`, `<p class="doux">Sur « ${h(compteNom(ou, m))} ».</p>${idees(l, m, ou)}`); };

// --- catégories ---------------------------------------------------------------------
const ICONES = [...new Set([...IDEES.depenses, ...IDEES.charges].map((x) => x[1]).concat("package", "tag", "coffee", "book-open", "music", "dumbbell", "wine", "wrench", "store", "bike", "graduation-cap"))];
const choisirIcone = (a, actuelle, v) => `<div class="choix-ico rail" role="group" aria-label="Choisir une icône">${ICONES.map((i) => `<button class="${i === actuelle ? "on" : ""}" data-a="${a}" data-o="${i}"${v ? ` data-v="${v}"` : ""} aria-pressed="${i === actuelle}" aria-label="${nomIcone(i)}">${ico(i, 22)}</button>`).join("")}</div>`;
const K = { icone: null };
function catsFeuille() {
  const m = M(), L = postes(m), fixe = secours(m), n = L.filter((d) => d !== fixe).length;
  return feuille("Mes catégories", `<p class="doux">Tes changements valent pour ${moisNom(m.cle)} et les mois suivants.</p><div class="liste">${L.map((d, i) => { const nom = h(d.nom), garde = d === fixe; return `<div class="cat" data-k="${d.id}"><div class="cat-l"><button data-a="cat-icone" data-v="${d.id}" aria-expanded="${K.icone === d.id}" aria-label="Changer l’icône de ${nom}">${pastille(d.icone || "tag", 2, 44)}</button>${texte("cat-nom", d.nom, { max: 40, d: { v: d.id, c: "cat-fin" }, nom: "Nom de la catégorie" })}${garde ? "" : `<button class="rond sobre monter" data-a="cat-ordre" data-v="${d.id}" data-o="-1" aria-label="Monter ${nom}" ${i ? "" : "disabled"}>${ico("chevron-down", 18)}</button><button class="rond sobre" data-a="cat-ordre" data-v="${d.id}" data-o="1" aria-label="Descendre ${nom}" ${i < n - 1 ? "" : "disabled"}>${ico("chevron-down", 18)}</button><button class="rond sobre" data-a="ligne-suppr" data-l="depenses" data-v="${d.id}" aria-label="Supprimer ${nom}">${ico("trash-2", 18)}</button>`}</div>${garde ? `<small>Catégorie de secours : elle range ce qui n’a pas de place.</small>` : ""}${K.icone === d.id ? choisirIcone("cat-ico", d.icone, d.id) : ""}</div>`; }).join("")}</div>`, { pied: bouton("Créer ma catégorie", "ligne-neuve", { icone: "plus", d: { l: "depenses" } }) });
}

// --- matelas ------------------------------------------------------------------
// Le point de départ suit le mois : proposer 200 € quand il en reste 155 n'aide personne.
const departDit = (m) => { const v = bilanDe(m).finApres, x = v >= 40000 ? 20000 : v >= 20000 ? 10000 : v >= 10000 ? 5000 : 0; return x ? `Choisis un montant. ${v < 40000 ? `Il te resterait à peu près ${eur(v, { rond: true })} : ` : ""}${eur(x)} est un bon point de départ.` : "Ton mois est déjà juste. Commence à 0 €, tu pourras l’augmenter plus tard."; };
function matelas(m) {
  const v = m.matelas ?? 0, haut = Math.max(100000, Math.ceil(v / 50000) * 50000);
  return `<div class="carte matelas"><div class="filet" style="--n:${Math.min(1, v / 60000).toFixed(2)}"><svg viewBox="0 0 220 120" aria-hidden="true"><path d="M16 26v84M204 26v84" stroke="#4D6A76" stroke-width="8" stroke-linecap="round" class="poteau"/><g class="toile"><path d="M16 40Q110 112 204 40" fill="none" stroke="#1A86A6" stroke-width="7" stroke-linecap="round"/><path d="M42 57l20 18M72 74l20 11M178 57l-20 18M148 74l-20 11M110 88v0" stroke="#1A86A6" stroke-width="4" stroke-linecap="round" opacity=".45"/></g><g class="saute"><circle cx="110" cy="42" r="25" fill="#E3A229"/><circle cx="110" cy="42" r="20" fill="#FBCB5C"/><path d="M118 34a11 11 0 1 0 0 16M96 39h14M96 45h14" stroke="#B87708" stroke-width="3.500" fill="none" stroke-linecap="round"/></g></svg></div>
  <div class="centre">${montant("matelas", m.matelas, { gros: true, ph: "0", nom: "Matelas de fin de mois" })}</div>
  <input type="range" min="0" max="${haut}" step="1000" value="${v}" data-i="matelas-curseur" data-c="matelas-pose" aria-label="Matelas de fin de mois" style="--p:${(v / haut) * 100}%">
  <div class="puces centre">${[10000, 20000, 30000, 50000].map((x) => `<button class="puce ${m.matelas === x ? "on" : ""}" data-a="matelas-mettre" data-v="${x}">${eur(x, { clair: true })}</button>`).join("")}</div></div>
  <p class="vide-texte">${m.matelas === null ? departDit(m) : m.matelas === 0 ? "Sans matelas, le moindre imprévu te met à découvert. À toi de voir." : `Ton but : finir le mois avec au moins <b>${eur(m.matelas)}</b>. Je te dirai ce que tu peux mettre de côté au-dessus.`}</p>`;
}

// --- fiche d'une ligne ----------------------------------------------------------
const F = {};
// Une ligne dite passée dans un mois déjà généré : le solde recopié la contient-il ? On ne demande que si rien ne permet de le savoir, et la réponse est obligatoire.
const jourTape = () => { const j = String(F.jour ?? "").trim(); return /^\d+$/.test(j) && +j >= 1 && +j <= 31 ? +j : undefined; };
function dedans(m) {
  const { l, x } = F; if (l === "depenses" || !m.genere || !estPassee(x)) return { demande: false, oui: null };
  const D = F.touche || F.neuve ? dejaComptee(m, { ...x, dedans: F.avait, jour: jourTape() }, { neuve: F.neuve }) : null; return { demande: D === null, oui: D ?? F.deja };
}
const motSolde = (m, x) => { const c = m.comptes.find((y) => y.id === x.compte) || m.comptes[0]; return `ton solde de ${eur(soldeNote(m, c))}${c.soldeLe ? `, noté ${c.soldeLe === auj() ? "aujourd’hui" : `le ${dateCourte(c.soldeLe)}`}` : ""}`; };
function dedansBloc(m) {
  const D = dedans(m), r = F.l === "revenus"; if (!D.demande) return "";
  return `<div class="champ deja" data-k="dedans"><span class="et">${r ? "Déjà compté dans" : "Déjà enlevé de"} ${motSolde(m, F.x)} ?</span>${segments("f-dedans", [["1", "Oui, déjà"], ["0", "Pas encore"]], D.oui === null ? "" : D.oui ? "1" : "0", { nom: "Mon solde compte déjà cette ligne" })}</div>`;
}
// Le même doute quand on touche « déjà payée ? » ou « Déjà sur mon compte » dans une liste.
const DJ = { l: null, v: null };
function dejaFeuille() {
  const m = M(), x = m[DJ.l]?.find((y) => y.id === DJ.v), r = DJ.l === "revenus"; if (!x) return feuille("Ligne supprimée", "");
  return feuille(h(x.nom), `<p class="doux">${r ? "Déjà compté dans" : "Déjà enlevé de"} ${motSolde(m, x)} ?</p><p class="aide">${ico("info", 16)} Ta réponse évite de compter la même somme deux fois.</p>`, { pied: bouton("Oui, déjà", "deja-ok", { icone: "check", d: { o: 1 } }) + bouton("Pas encore", "deja-ok", { cl: "creux", d: { o: 0 } }) });
}
function cocherLigne(l, v, oui) {
  const m = M(), x = trouver(l, v); if (!x || (x.etat && estPassee(x) === oui)) return; const D = oui ? dejaComptee(m, x) : undefined;
  if (D === null) { Object.assign(DJ, { l, v }); return ouvrir("deja", dejaFeuille, { petite: true }); } dit(l, (y) => y.id === v, oui, D, 1);
}
// Un prix qui changera plus tard : une promotion qui se termine, un nouveau contrat qui commence.
const prevu = (l, x) => { const L = prevus(x); return L.length ? `<div class="aide" data-k="prevu">${ico("calendar-clock", 16)} <span>${L.map((p) => `${eur(p.montant)} à partir de ${moisNom(p.des, { annee: true })}`).join(", puis ")}. <button class="lien" data-a="f-sans-suite" data-l="${l}" data-v="${x.id}">Annuler ce changement</button></span></div>` : ""; };
function ligneFeuille() {
  const m = M(), { l, x, neuve } = F, mots = { charges: ["Nouvelle charge", "Loyer, mutuelle…"], depenses: ["Créer ma catégorie", "Loisirs, cadeaux…"], revenus: ["Nouveau revenu", "Salaire, prime…"] }[l], la = l === "charges" ? "la" : "le", apres = m.apres && !m.genere;
  return feuille(neuve ? mots[0] : h(x.nom || "Ligne"), `<div class="champ"><span class="et">Nom et icône</span><div class="cat-l"><button data-a="f-icone" aria-expanded="${!!F.ico}" aria-label="Changer l’icône">${pastille(x.icone || "tag", { charges: 7, depenses: 2, revenus: 3 }[l], 50)}</button>${texte("f-nom", x.nom, { ph: mots[1], max: 40, focus: neuve, nom: "Nom" })}</div>${F.ico ? choisirIcone("f-ico", x.icone) : ""}</div>${champ(l !== "depenses" ? "Montant" : entame(m) ? `Montant d’ici le ${dernierJour(m.cle)}` : "Montant prévu ce mois-ci", montant("f-montant", montre(l, x, m), { gros: true, d: { pos: 1 } }))}
  ${m.comptes.length < 2 ? "" : l === "depenses" ? cocherComptes("f-comptes", m, comptesDe(x), entame(m) ? Object.fromEntries(comptesDe(x).map((c) => [c, resteDe(x, c)])) : partsVues(x)) : `<div class="champ"><span class="et">Compte</span><div class="puces">${m.comptes.map((c) => `<button class="puce ${x.compte === c.id ? "on" : ""}" data-a="f-compte" data-v="${c.id}" aria-pressed="${x.compte === c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>`}
  ${l !== "charges" || apres ? "" : x.avance ? lienPaye(x) : inter("f-etat", estPassee(x), "Déjà payée", { aide: m.genere ? "" : "Elle est déjà déduite du solde que tu as saisi.", d: { o: estPassee(x) ? 0 : 1 } }) + (neuve ? "" : lienPaye(x))}
  ${l === "revenus" && !apres ? segments("f-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], x.etat ? (estPassee(x) ? "1" : "0") : "", { nom: "Arrivé ou pas encore" }) : ""}
  ${x.avance ? "" : dedansBloc(m)}
  ${l !== "depenses" ? `<div class="f-jour"><span class="et">${l === "charges" ? "Quel jour ça part ?" : "Quel jour du mois ?"}</span>${texte("f-jour", F.jour, { ph: l === "charges" ? "Ex. 5" : "Facultatif", max: 2, type: "tel", nom: "Jour du mois, facultatif" })}</div>` : ""}
  ${l === "depenses" ? inter("f-unefois", x.unefois, "Seulement ce mois-ci", { aide: `Je ne ${la} reprendrai pas le mois prochain.` }) : `<div class="champ"><span class="et">${l === "charges" ? "Elle" : "Il"} revient quand ?</span><div class="puces">${(x.tous === 2 || x.tous === 6 ? [...RYTHMES, [String(x.tous), rythmeDit(x)]] : RYTHMES).map(([v, t]) => `<button class="puce ${rythmeDe(x) === v ? "on" : ""}" data-a="f-rythme" data-o="${v}" aria-pressed="${rythmeDe(x) === v}">${t}</button>`).join("")}</div>${x.tous ? `<label class="f-du"><span>La prochaine fois</span><select class="saisie" data-c="f-du" aria-label="La prochaine fois">${tour(x.tous, m.cle).map((k) => `<option value="${k}" ${tombe(x, k) ? "selected" : ""}>${moisNom(k, { annee: true })}</option>`).join("")}</select></label><p class="aide">Les autres mois, je ne ${la} compte pas.</p>` : ""}${l === "charges" && !neuve && rythmeDe(x) === "mois" ? `<label class="f-du" data-k="f-finit"><span>Dernier prélèvement</span><select class="saisie" data-c="f-finit" aria-label="Dernier prélèvement"><option value="">Pas de fin prévue</option>${Array.from({ length: 13 }, (_, i) => decaler(m.cle, i)).map((k) => `<option value="${k}" ${x.finit === k ? "selected" : ""}>${moisNom(k, { annee: true })}</option>`).join("")}</select></label>` : ""}</div>`}${neuve || l === "depenses" ? "" : prevu(l, x) + detailPrix(l, F.source)}${l === "charges" && !neuve ? lienRevoir(x.id) : ""}`,
  { pied: bouton(neuve ? "Ajouter" : "Enregistrer", "f-ok", { d: {} }) + (neuve || x.fin ? "" : bouton("Supprimer", "f-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
const SUR = {
  sur: () => ({ ligne: F.neuve ? null : F.x.id, liste: F.l }),
  relire: () => { if (F.neuve) return; const y = M()[F.l].find((z) => z.id === F.x.id); if (!y) return void fermer("ligne"); if (String(F.jour) === String(F.source.jour ?? "")) F.jour = y.jour ?? ""; F.x = rebaser(F.source, F.x, y); F.source = { ...y }; F.base = null; if (!F.touche) F.deja = estPassee(y) ? y.etat === "inclus" : null; },
};
export function ligneNeuve(l, ou) { fermer("ajout"); Object.assign(F, { l, neuve: true, touche: false, avait: undefined, deja: null, jour: "", ico: l === "depenses", choisie: false, base: null, x: ligneVide(l, { nom: "", icone: { charges: "receipt", depenses: "tag", revenus: "banknote" }[l] }, ou) }); ouvrir("ligne", ligneFeuille, SUR); }
export function ligneOuvrir(l, v) { const x = M()[l].find((y) => y.id === v); if (!x) return; Object.assign(F, { l, neuve: false, touche: false, avait: undefined, deja: estPassee(x) ? x.etat === "inclus" : null, jour: x.jour ?? "", ico: false, base: null, x: { ...x }, source: { ...x } }); ouvrir("ligne", ligneFeuille, SUR); }
// Une ligne supprimée par erreur se remet d'un toucher, sur la même page, tant que le site reste ouvert. « Annuler » ne dure que quelques secondes.
let OTEES = [];
const retirees = (l, m) => { const L = OTEES.filter((o) => o.l === l && o.cle === m.cle && !m[l].some((y) => y.id === o.x.id)); return L.length ? `<div class="otees" data-k="otees-${l}">${L.map((o) => `<div data-k="ote-${o.x.id}"><span>« ${h(o.x.nom)} »${o.x.montant || o.x.budget ? `, ${eur(o.x.montant || o.x.budget)},` : ""} supprimé</span><button class="lien" data-a="ligne-remettre" data-v="${o.x.id}">Remettre</button></div>`).join("")}</div>` : ""; };
// Supprimer un poste vaut aussi pour les mois suivants, et ses dépenses notées ne disparaissent pas sans prévenir.
export function ligneSuppr(l, v, quoi, vers) {
  const m = M(), x = m[l].find((y) => y.id === v); if (!x) return;
  const mv = l === "revenus" && mouvementDe(E, m.cle, l, v); if (mv && (mv.seul || !x.repris)) return faire("mv-oter", { v: mv.a.id, op: mv.op.id }); // une vente ou un dividende : l'argent et le mouvement partent ensemble
  if (l === "depenses" && x === secours(m)) return dire("C’est ta catégorie de secours, elle range ce qui n’a pas de place. Tu peux la renommer ou la mettre à 0 €.", { ton: "non" });
  if (l === "depenses" && x.ops?.length && !quoi) { P.vers = secours(m)?.id ?? null; return ouvrir("poste-suppr", () => posteSuppr(v), { petite: true }); }
  const r = photo(), suite = Object.keys(E.mois).some((k) => k > m.cle && E.mois[k][l].some((y) => y.id === v)); fermer("poste-suppr"); fermer("env"); let suivis = 0;
  if (!x.ops?.length) OTEES = [...OTEES.filter((o) => o.x.id !== v), { l, cle: m.cle, x: structuredClone(x), M: Object.keys(E.mois).filter((k) => k >= m.cle).flatMap((k) => E.mois[k][l].filter((y) => y.id === v).map((y) => [k, structuredClone(y)])) }].slice(-3);
  maj(() => {
    if (l !== "depenses") { m[l] = m[l].filter((y) => y.id !== v); suivis = suivreLigne(E.mois, m.cle, l, x, null).length; return; }
    const neuf = id(); if (quoi === "tout") x.ops = []; dansLaSuite(E.mois, m.cle, (y) => garderOps(y, v, neuf, vers));
  });
  dire(quoi === "garder" ? `Supprimé : ${x.nom}, dépenses rangées` : `Supprimé : ${x.nom}${(suite && l === "depenses") || suivis ? ", aussi pour les mois suivants" : ""}`, { annuler: r });
}
function posteSuppr(v) {
  const m = M(), x = m.depenses.find((d) => d.id === v); if (!x) return feuille("Catégorie supprimée", "");
  const L = postes(m).filter((d) => d !== x), vers = L.find((d) => d.id === P.vers);
  return feuille(`Supprimer « ${h(x.nom)} » ?`, `<p class="doux">Tu y as noté ${pluriel(x.ops.length, "dépense")}, ${eur(depense(x))} en tout. Où les ranger ?</p><div class="puces">${L.map((d) => `<button class="puce ${d === vers ? "on" : ""}" data-a="poste-vers" data-v="${d.id}" aria-pressed="${d === vers}">${ico(d.icone || "tag", 18)}${h(d.nom)}</button>`).join("") || `<p class="aide">Je crée « Autres dépenses » pour les garder.</p>`}</div>`, { pied: bouton("Les ranger et supprimer la catégorie", "poste-suppr", { d: { v, o: "garder" }, icone: "check" }) + bouton("Tout supprimer", "poste-suppr", { cl: "creux rouge", d: { v, o: "tout" }, icone: "trash-2" }) });
}
// Un poste nouveau rejoint aussi les mois suivants déjà préparés, sauf s'il ne sert qu'une fois.
const semer = (x) => dansLaSuite(E.mois, M().cle, (y) => (y.cle === E.courant ? { ...y, depenses: [...y.depenses, x] } : x.unefois ? y : { ...y, depenses: [...y.depenses, { ...mettreComptes(x, comptesDe(x).filter((c) => y.comptes.some((z) => z.id === c))), ops: [], budget: x.budget ?? (y.genere ? 0 : null) }] }));
const changer = (v, f) => { const m = M(); m.depenses = m.depenses.map((d) => (d.id === v ? f(d) : d)); };

const trouver = (l, v) => M()[l].find((y) => y.id === v);
const dit = (l, si, passee, solde, main) => maj(() => { const m = M(); m[l] = m[l].map((x) => (si(x) ? { ...marquer(m, x, passee, solde), ...(main && passee && l === "charges" ? { main: true } : {}) } : x)); }); // main : cochée une par une, à la main
// Amène à la première ligne à compléter, même si elle est sur un autre compte.
function versTrou(m, page) {
  const e = dansPage(page).find((x) => manquePour(x, m)) || page;
  const L = Array.isArray(m[e]) ? m[e] : [], t = L.find((x) => (e === "comptes" ? x.solde : valeur(e, x)) == null), x = t || (e === "revenus" && L.find((r) => !r.etat)); if (!x) return;
  if (m.comptes.length > 1 && (["charges", "revenus"].includes(e) || (e === "depenses" && S.vue === "compte" && !comptesDe(x).includes(compteActif())))) { deplier(e === "depenses" ? comptesDe(x)[0] : x.compte); rendre(); }
  setTimeout(() => { const el = document.querySelector(`main [data-k="${x.id}"]`); if (t) el?.querySelector("input[data-euro]")?.focus(); else { el?.scrollIntoView({ block: "center", behavior: calme() ? "instant" : "smooth" }); secouer(el); el?.querySelector('[role="radio"]')?.focus({ preventScroll: true }); dire(`« ${x.nom} » : déjà sur ton compte, ou pas encore ?`); } }, 60);
}
const versRentrees = () => setTimeout(() => document.querySelector('main [data-k="rentrees"]')?.scrollIntoView?.({ block: "start", behavior: "instant" }), 80); // la deuxième moitié de la page « Mes comptes »
// Une étape vide se valide seulement si la personne le dit : un doigt qui insiste ne doit pas la sauter.
const RIEN = { charges: ["Aucune charge ce mois-ci ?", "Loyer, électricité, téléphone, assurance… Tu n’en as noté aucune, et ton reste de fin de mois n’en tiendra pas compte.", "Oui, aucune charge"], depenses: ["Aucune dépense prévue ?", "Courses, essence, sorties… Sans budget, ton reste de fin de mois n’en tiendra pas compte.", "Oui, aucune dépense"], revenus: ["Rien d’autre n’arrive ce mois-ci ?", "Tu n’as noté aucun revenu. Si ta paye ou ta pension est déjà dans ton solde, c’est bon : je pars de ce que tu as sur tes comptes.", "Oui, rien d’autre"] };
const noteAvant = (nom, neuf, vieux, r) => dire(E.reglages.discret ? `${nom} : montant modifié` : `${nom} : ${neuf === null ? "vide" : eur(neuf)} au lieu de ${eur(vieux)}`, { annuler: r });
// Un montant déjà rempli qu'on change ici s'enregistre tout seul : on dit l'ancien, et « Annuler » le rend.
const SURVEILLES = 'main input[data-i="ligne-montant"], main input[data-i="compte-solde"], main input[data-i="matelas"]', enCours = (el) => lire(E.reglages.discret ? el.dataset.vrai : el.value, +el.dataset.euro || 0);
let avantFrappe = null;
document.addEventListener("focusin", ({ target: el }) => { avantFrappe = el.matches?.(SURVEILLES) ? { el, v: enCours(el), r: photo() } : null; });
document.addEventListener("focusout", ({ target: el }) => {
  const a = avantFrappe; if (a?.el !== el || !el.isConnected) return; avantFrappe = null; const v = enCours(el);
  // Le doigt est déjà sur autre chose, une suppression par exemple : c'est elle qu'« Annuler » doit rendre, pas ce montant.
  const rangAvant = rangAnnuler(); if (a.v && !Number.isNaN(v) && Math.abs(v ?? 0) !== Math.abs(a.v)) setTimeout(() => rangAnnuler() === rangAvant && noteAvant(el.getAttribute("aria-label"), v === null ? null : Math.abs(v), a.v, a.r), 0);
});
function valider(el) {
  const m = M(), ici = pageDe(nav.p.v);
  oublierQuestion(); S.valide = true; maj(() => { E.mois[m.cle] = validerEtapes(m, dansPage(ici)); }); vibrer([12, 40, 24]); pluie(16, el); if (ici === "charges") apresCharge();
  setTimeout(() => {
    S.valide = false; if (nav.page !== "etape" || pageDe(nav.p.v) !== ici) return;
    const suite = !m.genere && pagesDe(parcours()).find((x) => !estOk(x) && !(x === "comptes" && m.cle > moisReel() && manquePour(x, m))); // les soldes d'un mois à venir s'écrivent le 1er
    if (suite) { nav.p = { v: suite }; nav.sens = "avant"; rendre(); scrollTo({ top: 0, behavior: "instant" }); } else if (m.genere) retour() || aller("mois", {}, { racine: true }); else aller("mois", {}, { racine: true }); // tout est vert : la suite est sur l'accueil, pas dans l'étape d'où l'on vient
  }, calme() ? 250 : 450);
}
const lu = (el, f) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) f(v); };

agir({
  etape: (d, el) => {
    const m = M(); if (!m) { dire("Choisis d’abord ton parcours."); return aller("choix", {}, { racine: true }); } // chaque partie se consulte librement : ouvrir ne valide rien
    S.valide = false; if (el) taire(); aller("etape", { v: pageDe(d.v) }); // une bulle de la page d’avant cacherait le texte
    if (d.v === "revenus") versRentrees();
  },
  // D'une étape à l'autre, sans rien valider : on regarde, on revient. « Retour » ramène d'où l'on vient, pas à l'étape d'avant.
  "etape-voir": (d) => { if (pageDe(nav.p.v) === d.v) return; S.valide = false; aller("etape", { v: d.v }); nav.pile.pop(); vibrer(6); },
  "valider-etape": (d, el) => {
    if (S.valide) return;
    const m = M(), e = pageDe(nav.p.v), manque = manqueSur(e, m);
    if (e === "depenses" && manque && m.depenses.some((d) => d.budget !== null)) { const r = photo(), n = m.depenses.filter((d) => d.budget === null).length; maj(() => { m.depenses = m.depenses.map((d) => (d.budget === null ? poser(d, 0) : d)); }); valider(el); return dire(`${pluriel(n, "catégorie")} à 0 €, tu peux changer quand tu veux`, { annuler: r }); }
    if (manque) { secouer(el); return versTrou(m, e); }
    if (e === "charges" && enAttente(m).length) { const c = document.querySelector('[data-k="retards"]'); c?.scrollIntoView?.({ block: "center", behavior: calme() ? "auto" : "smooth" }); secouer(c || el); return dire(`« ${enAttente(m)[0].nom} » : ça doit encore partir, ou c’est réglé ?`, { ton: "demande" }); }
    if (dansPage(e).includes("revenus") && enChemin(m).length) { const c = document.querySelector('[data-k="chemin"]'); c?.scrollIntoView?.({ block: "center", behavior: calme() ? "auto" : "smooth" }); secouer(c || el); return dire(`« ${enChemin(m)[0].nom} » : tu l’attends toujours ?`, { ton: "demande" }); }
    // Chaque compte mérite un coup d'œil avant de valider ses charges.
    if (e === "charges" && !m.etapes.charges && !m.reprise) { const vides = m.comptes.filter((c) => !S.vus.has(c.id) && !m.charges.some((x) => x.compte === c.id)); if (vides.length) { vides.forEach((c) => S.vus.add(c.id)); deplier(vides[0].id); rendre(); vibrer(); dire(`Et sur ${vides.length > 1 ? `tes ${vides.length} autres comptes` : `« ${compteNom(vides[0].id)} »`}, il y a des charges ? Sinon, valide.`, { ton: "demande" }); return; } }
    const vide = dansPage(e).find((x) => RIEN[x] && !m[x].length && !m.etapes[x]);
    if (vide) { const [titre, texte, oui] = RIEN[vide]; return confirmer({ titre, texte, oui, ton: "plein", ...(vide === "revenus" ? { non: "Ajouter ce qui rentre", sinon: versRentrees } : {}) }, () => valider(el)); }
    valider(el);
  },
  reprendre: (d) => reprendre(d.v),
  "personne-nom": (d, el) => maj(() => { E.personnes.find((p) => p.id === d.v).nom = el.value.slice(0, 24); }),
  "personne-plus": () => maj(() => { const p = id(); E.personnes.push({ id: p, nom: "", couleur: (E.personnes.length % 6) + 1 }); M().comptes.push(compteNeuf(p, "Compte courant")); setTimeout(() => [...document.querySelectorAll(".personne .p-tete input")].pop()?.focus(), 60); }),
  "commun-plus": () => maj(() => { const p = id(); const c = compteNeuf(p, "Compte joint"), m = M(); E.personnes.push({ id: p, nom: "Commun", couleur: 5, commun: true }); m.comptes.push(c); m.depenses = m.depenses.map((d) => (d.budget === null && !d.ops?.length ? mettreComptes(d, [c.id]) : d)); }),
  "personne-suppr": (d) => { const r = photo(), p = E.personnes.find((x) => x.id === d.v); maj(() => { E.personnes = E.personnes.filter((x) => x.id !== d.v); E.actifs.forEach((a) => { if (a.qui === d.v) { if (a.avec) a.qui = a.avec.qui; else delete a.qui; delete a.avec; } else if (a.avec?.qui === d.v) delete a.avec; }); for (const m of Object.values(E.mois)) if (m === M() || !m.genere) E.mois[m.cle] = retirerComptes(m, m.comptes.filter((c) => c.personne === d.v).map((c) => c.id)); else for (const c of m.comptes) if (c.personne === d.v && p.nom) c.de = p.nom; }); /* un mois déjà vécu garde son prénom */ dire(`Supprimé : ${p.nom || "cette personne"}, lignes déplacées`, { annuler: r }); },
  "compte-plus": (d) => maj(() => { const n = M().comptes.filter((c) => c.personne === d.v).length; if (n < 12) M().comptes.push(compteNeuf(d.v, nomDeCompte(d.v, `Compte ${n + 1}`))); }),
  "compte-moins": (d) => { const L = M().comptes.filter((c) => c.personne === d.v); if (L.length < 2) return; const vide = L.filter((c) => c.solde === null).pop(); if (vide) return maj(() => sansCompte(vide.id)); ouvrir("compte-suppr", () => feuille("Quel compte supprimer ?", `<div class="liste-liens">${L.map((c) => bouton(`${h(c.nom || "Compte")}${c.solde ? `, ${eur(c.solde)}` : ""}`, "compte-oter", { cl: "creux", icone: "trash-2", d: { v: c.id } })).join("")}</div><p class="aide">Ses lignes passent sur tes autres comptes.</p>`)); },
  "compte-pro": (d) => { maj(() => { E.vus.pro = { ...E.vus.pro, [d.v]: true }; }); vibrer(6); }, "compte-oter": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c?.solde) return faire("compte-suppr", { v: d.v }); confirmer({ titre: `Supprimer « ${c.nom || "ce compte"} » ?`, texte: `Ses ${eur(c.solde)} ne seront plus comptés. Ses lignes passent sur tes autres comptes.`, oui: "Supprimer ce compte", non: "Le garder" }, () => faire("compte-suppr", { v: d.v })); },
  "compte-suppr": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c) return; if (M().comptes.length < 2) return dire("Garde au moins un compte.", { ton: "non" }); const r = photo(); fermer("compte-suppr"); maj(() => sansCompte(c.id)); dire(`Supprimé : ${c.nom || "ce compte"}`, { annuler: r }); },
  "compte-nom": (d, el) => maj(() => { trouver("comptes", d.v).nom = el.value.slice(0, 30); }),
  "compte-reprendre": (d) => { const c = trouver("comptes", d.v), x = c && soldeConnu(c, M()); if (!x) return; const r = photo(); maj(() => { const y = trouver("comptes", d.v); y.solde = x.v; y.soldeLe = auj(); delete MOINS[cleMoins(y)]; M().virementsFaits = virementsVus(M(), y.id); dejaVu(M(), y.id); }); vibrer(); dire(`Solde repris : ${eur(x.v)}`, { annuler: r }); },
  "compte-solde": (d, el) => lu(el, () => maj(() => { const c = trouver("comptes", d.v); const k = cleMoins(c), vide = !Number.isFinite(c.solde); MOINS[k] = rouge(c); const v = lireSolde(el, MOINS, k); c.solde = v; if (v === null || M().apres) delete c.soldeLe; else { c.soldeLe = auj(); M().virementsFaits = virementsVus(M(), c.id); if (!M().genere || vide) dejaVu(M(), c.id); } })),
  "comptes-plusieurs": () => { S.plusieurs = true; vibrer(8); rendre(); },
  "compte-signe": (d) => { vibrer(8); maj(() => { const c = trouver("comptes", d.v); MOINS[cleMoins(c)] = !rouge(c); if (c.solde) c.solde = -c.solde; }); },
  volet: (d) => { if (d.v === compteActif() && !S.plie) S.plie = true; else deplier(d.v); rendre(); },
  // Les montants déjà tapés restent les mêmes : c'est ce qu'ils veulent dire qui change.
  "depenses-duree": (d) => { const oui = d.o === "mois"; if (oui === !!S.entier) return; vibrer(8); const V = M().depenses.map((x) => montre("depenses", x)); S.entier = oui; maj(() => { const m = M(); m.depenses = m.depenses.map((x, i) => (V[i] === null ? x : poser(oui ? { ...x, budget: null } : x, V[i], m))); }); },
  "depenses-vue": (d) => { S.vue = d.o; S.plie = false; rendre(); },
  idee: (d) => {
    // Le revenu tapé sur la page d'accueil n'a pas encore de vrai nom : « Salaire » le nomme, au lieu d'en compter un deuxième.
    const sansNom = d.l === "revenus" && !["Prime", "Remboursement", "Vente d’occasion"].includes(d.n) && M().revenus.find((r) => r.essai && r.nom === "Revenu"); if (sansNom) { vibrer(8); maj(() => { Object.assign(sansNom, { nom: d.n, icone: d.i }); delete sansNom.essai; }); fermer("ajout"); return dire(`${d.n} : ${eur(sansNom.montant)}, le montant de ta page d’accueil`); }
    vibrer(8); const m = M(), deja = d.l === "depenses" && m.depenses.find((x) => sans(x.nom) === sans(d.n)), x = deja || ligneVide(d.l, { nom: d.n, icone: d.i }, d.ou);
    if (["Prime", "Remboursement", "Vente d’occasion"].includes(d.n)) x.unefois = true;
    // Deux « Salaire » dans le mois : « après Salaire, le 30 » ne dirait pas lequel.
    if (d.l === "revenus" && d.ou && m.revenus.some((y) => y.compte !== d.ou && sans(y.nom) === sans(d.n))) { const c = m.comptes.find((y) => y.id === d.ou), qui = E.personnes.find((y) => y.id === c?.personne)?.nom; x.nom = `${d.n} (${qui && m.comptes.filter((y) => y.personne === c.personne).length === 1 ? qui : compteNom(d.ou, m)})`.slice(0, 40); } // un seul compte : son prénom suffit
    maj(() => { if (deja) changer(x.id, (y) => (d.ou ? ajouterCompte(y, d.ou) : y)); else if (d.l === "depenses") semer(x); else m[d.l].push(x); }); fermer("ajout");
    setTimeout(() => document.querySelector(`main [data-k="${x.id}"] input[data-euro]`)?.focus(), d.ou ? 260 : 60);
  },
  ajout: (d) => ouvrir("ajout", () => ajoutFeuille(d.l, d.ou)),
  "ligne-neuve": (d) => ligneNeuve(d.l, d.ou),
  "ligne-ouvrir": (d) => ligneOuvrir(d.l, d.v),
  "poste-deplier": (d) => { const k = `${d.v}|${d.o || ""}`; if (!deplies.delete(k)) deplies.add(k); vibrer(8); rendre(); },
  "ligne-suppr": (d) => {
    const x = trouver(d.l, d.v); if (!d.ou || comptesDe(x).length < 2) return ligneSuppr(d.l, d.v);
    const r = photo(); maj(() => changer(d.v, (y) => mettreComptes(poserPart(y, d.ou, 0), comptesDe(y).filter((c) => c !== d.ou)))); dire(`« ${x.nom} » ne passe plus par ce compte`, { annuler: r }); // les autres gardent leur part
  },
  "ligne-remettre": (d) => { const o = OTEES.find((x) => x.x.id === d.v); if (!o) return rendre(); vibrer(); maj(() => { for (const [k, y] of o.M) if (E.mois[k] && !E.mois[k][o.l].some((z) => z.id === y.id)) E.mois[k] = { ...E.mois[k], [o.l]: [...E.mois[k][o.l], structuredClone(y)] }; }); OTEES = OTEES.filter((x) => x !== o); dire(`« ${o.x.nom} » est de retour`); },
  "ligne-montant": (d, el) => lu(el, (v) => maj(() => {
    v = v === null ? null : Math.abs(v); if (d.l !== "depenses") { const x = trouver(d.l, d.v), la = S.suivi?.id === x.id && S.suivi.lu === x.montant ? S.suivi.v : x.montant; const usuel = d.l === "revenus" && v === 0 && x.habituel === undefined && !x.unefois ? dAvant(d.l, x, M()) : null; if (usuel > 0) x.habituel = usuel; else if (v !== null && x.habituel === undefined) suivreLigne(E.mois, M().cle, d.l, { ...x, montant: la }, { ...x, montant: v }); S.suivi = { id: x.id, lu: v, v: v ?? la }; x.montant = v; return; } if (d.ou) return changer(d.v, (y) => poserPart(y, d.ou, v));
    changer(d.v, (y) => { if (S.base?.id !== y.id || S.base.parts !== y.parts) S.base = { id: y.id, poids: y.parts, budget: y.budget }; const z = poser({ ...y, parts: S.base.poids, budget: S.base.budget }, v); S.base.parts = z.parts; return z; }); // le partage d’avant la frappe sert de repère
  })),
  "depenses-zero": (x, el) => {
    const r = photo(); maj(() => { const m = M(); m.depenses = m.depenses.map((d) => (d.budget === null ? poser(d, 0) : d)); });
    if (x?.v !== "mois") return; const { restent } = sorties(M()).length ? { restent: [1] } : validerRemplies(); vibrer(); if (!restent.length) pluie(16, el); dire(restent.length ? "C’est noté : 0 € prévu" : "Tout est vert : touche Générer", { annuler: r });
  },
  "depenses-comptes": () => { P.L = melange(M()) ? [] : [...comptesDepenses()]; ouvrir("comptes-dep", comptesFeuille); },
  dc: (d) => { P.L = bascule(P.L, d.v, M()); vibrer(8); rendre(); },
  "dc-ok": (d, el) => { if (!P.L.length) { secouer(el); return dire("Choisis au moins un compte.", { ton: "non" }); } const r = photo(), m = M(), n = P.L.length; vibrer(); maj(() => { m.depenses = m.depenses.map((x) => partager(x, P.L)); }); fermer("comptes-dep"); dire(n > 1 ? `Dépenses partagées sur ${n} comptes` : `Dépenses payées depuis « ${compteNom(P.L[0])} »`, { annuler: r }); },
  categories: () => { K.icone = null; ouvrir("cats", catsFeuille); },
  "cat-icone": (d) => { K.icone = K.icone === d.v ? null : d.v; rendre(); },
  "cat-ico": (d) => { vibrer(8); K.icone = null; maj(() => { const nom = trouver("depenses", d.v).nom; dansLaSuite(E.mois, E.courant, (m) => renommerPoste(m, d.v, { nom, icone: d.o })); }); },
  "cat-nom": (d, el) => { const nom = el.value.trim().slice(0, 40); if (nom) maj(() => { const { icone } = trouver("depenses", d.v); dansLaSuite(E.mois, E.courant, (m) => renommerPoste(m, d.v, { nom, icone })); }); },
  "cat-fin": () => rendre(), // un nom laissé vide reprend l'ancien
  "cat-ordre": (d) => { const L = postes(M()).map((x) => x.id), i = L.indexOf(d.v), j = i + +d.o; if (!L[j]) return; [L[i], L[j]] = [L[j], L[i]]; vibrer(8); maj(() => dansLaSuite(E.mois, E.courant, (m) => rangerPostes(m, L))); },
  "ligne-revient": (d) => { vibrer(8); maj(() => { const x = trouver(d.l, d.v), v = dAvant(d.l, x, M()), a = { ...x, montant: x.montant }, b = { ...x, montant: v }; if (d.o === "fois") { x.habituel = v; suivreLigne(E.mois, M().cle, d.l, a, b); } else { delete x.habituel; suivreLigne(E.mois, M().cle, d.l, b, a); } }); },
  "recu-partie": (d) => { Object.assign(RP, { v: d.v, montant: null }); ouvrir("recu", recuFeuille, { petite: true }); },
  "recu-montant": (d, el) => lu(el, (v) => { RP.montant = v === null ? null : Math.abs(v); rendre(); }),
  "recu-ok": (d, el) => { if (!RP.montant) { secouer(el); return dire("Mets ce que tu as reçu.", { ton: "non" }); } const r = photo(); fermer("recu"); vibrer(); maj(() => { E.mois[E.courant] = (d.o ? recevoirTout : recevoirPartie)(M(), RP.v, RP.montant, id()); }); dire(d.o ? `${eur(RP.montant)} reçus : je n’attends rien de plus` : `${eur(RP.montant)} reçus, c’est noté`, { annuler: r }); },
  "montant-an": (d) => { const x = trouver(d.l, d.v), v = parAn12(d.l, x), r = photo(); if (!v) return; vibrer(12); maj(() => { trouver(d.l, d.v).montant = v; }); dire(`${x.nom} : ${eur(v)} par mois.`, { annuler: r }); },
  "fois-un": (d) => { const x = trouver(d.l, d.v), r = photo(); if (!x?.fois) return; maj(() => { delete x.fois; }); vibrer(8); dire(`${eur(x.habituel)} dès le mois prochain. Une erreur ? Ta banque peut te le rendre.`, { annuler: r }); },
  "fois-deux": (d) => { const x = trouver(d.l, d.v), r = photo(); if (!x?.fois) return; maj(() => { const a = { ...x, montant: x.habituel }; delete a.habituel; delete a.fois; delete x.fois; delete x.habituel; suivreLigne(E.mois, M().cle, d.l, a, x); }); vibrer(8); dire(`Noté : ${eur(x.montant)} tous les mois`, { annuler: r }); },
  "deux-un": (d) => { const x = trouver(d.l, d.v), r = photo(); if (!x || !jumelle(d.l, x)) return; maj(() => { M()[d.l] = M()[d.l].filter((y) => y.id !== x.id); }); vibrer([10, 30, 14]); dire(`« ${x.nom} » ne compte plus qu’une fois`, { annuler: r }); },
  "deux-deux": (d) => { const x = trouver(d.l, d.v), y = x && jumelle(d.l, x); if (!y) return; maj(() => oublier(E, { cle: `deuxfois:${y.id},${x.id}` }, auj())); vibrer(8); },
  "montant-sur": (d) => maj(() => { const x = trouver(d.l, d.v); x.sur = valeur(d.l, x); }),
  "revenu-etat": (d) => { vibrer(8); cocherLigne("revenus", d.v, d.o === "1"); },
  "deja-ok": (d) => { fermer("deja"); vibrer(); dit(DJ.l, (x) => x.id === DJ.v, true, d.o === "1", 1); if (DJ.l === "charges") faire("paye-apres", DJ); },
  "ligne-rythme": (d) => { vibrer(8); maj(() => { const m = M(), x = trouver("charges", d.v), y = avecRythme(x, d.o, m.cle); if (d.o !== "mois") suivreLigne(E.mois, m.cle, "charges", x, y); m.charges = m.charges.map((z) => (z.id === x.id ? y : z)); }); S.du = +d.o > 1 ? d.v : null; rendre(); },
  "ligne-du": (d) => {
    const m = M(), x = trouver("charges", d.v); if (!x?.tous) return; S.du = null; vibrer(8); if (d.o === m.cle) return rendre(); const r = photo(), { etat, main, auto, ...z } = { ...x, du: d.o };
    maj(() => { suivreLigne(E.mois, m.cle, "charges", x, { ...x, du: d.o }); E.mois[m.cle] = endormir({ ...m, charges: m.charges.filter((y) => y.id !== x.id) }, "charges", z); }); dire(`« ${x.nom} » : comptée en ${moisNom(d.o)}, pas ce mois-ci`, { annuler: r });
  },
  "retard-oui": () => { const r = photo(); let L = []; maj(() => { const m = M(), p = E.mois[m.reprise]; L = chargesEnRetard(p); m.charges = [...m.charges, ...L.map((x) => ({ id: id(), nom: `${x.nom} (${moisNom(p.cle)})`.slice(0, 40), icone: x.icone, montant: x.montant, compte: m.comptes.some((c) => c.id === x.compte) ? x.compte : m.comptes[0]?.id, etat: "avenir", unefois: true }))]; m.retardVu = 1; E.mois[p.cle] = rangerRetards(p, L, true); }); vibrer(); dire(L.length > 1 ? `${L.length} charges ajoutées` : "Charge ajoutée", { annuler: r }); },
  "chemin-oui": (d) => { const r = photo(); let n = 0; maj(() => { const m = M(), p = E.mois[m.reprise], L = revenusEnRetard(p), U = d.v === "une" ? uneFois(L, m) : []; n = L.length; [E.mois[p.cle], E.mois[m.cle]] = reporterRevenus(p, m, L, id, nomTard(p.cle)); if (U.length) E.mois[m.cle].revenus = E.mois[m.cle].revenus.filter((x) => !U.some((y) => y.id === x.id)); }); vibrer(); dire(n > 1 ? `${n} rentrées ajoutées` : "Rentrée ajoutée", { annuler: r }); },
  "chemin-non": () => { const r = photo(); maj(() => { M().attenduVu = 1; }); vibrer(8); dire("C’est noté", { annuler: r }); },
  "retard-non": () => { const r = photo(); maj(() => { const m = M(), p = E.mois[m.reprise]; E.mois[p.cle] = rangerRetards(p, enAttente(m), false); m.retardVu = 1; }); vibrer(8); dire("C’est noté : déjà payé", { annuler: r }); },
  "revenus-tous": (d) => { const r = photo(), n = M().revenus.filter((x) => !x.etat).length; vibrer(); dit("revenus", (x) => !x.etat, !!d.o); dire(d.o ? `${n} revenus arrivés` : `${n} revenus à venir`, { annuler: r }); },
  "revenu-jour": (d, el) => { const t = String(el.value).trim(), j = /^\d+$/.test(t) && +t >= 1 && +t <= 31 ? +t : null; if (t && j === null) return; maj(() => { const x = trouver("revenus", d.v), avant = { ...x }; if (j) x.jour = j; else delete x.jour; suivreLigne(E.mois, M().cle, "revenus", avant, x); }); },
  "charge-jour": (d, el) => { const t = String(el.value).trim(), j = /^\d+$/.test(t) && +t >= 1 && +t <= 31 ? +t : null; if (t && j === null) return; maj(() => { const x = trouver("charges", d.v), avant = { ...x }; if (j) x.jour = j; else delete x.jour; delete x.main; suivreLigne(E.mois, M().cle, "charges", avant, x); }); },
  "charge-etat": (d) => { vibrer(8); if (trouver("charges", d.v)?.avance && estPassee(trouver("charges", d.v))) return faire("paye-voir", d); cocherLigne("charges", d.v, !estPassee(trouver("charges", d.v))); faire("paye-apres", d); },
  "charges-passees": () => { const r = photo(), j = new Date().getDate(), si = (x) => !estPassee(x) && (!x.jour || x.jour <= j), n = M().charges.filter(si).length; vibrer(); dit("charges", si, true); dire(`${pluriel(n, "charge")} déjà payée${n > 1 ? "s" : ""}`, { annuler: r }); },
  matelas: (d, el) => lu(el, (v) => maj(() => { M().matelas = v === null ? null : Math.abs(v); })),
  "matelas-curseur": (d, el) => { S.glisse ??= { v: M().matelas, r: photo() }; maj(() => { M().matelas = +el.value; }); },
  "matelas-pose": () => { const g = S.glisse, v = M().matelas; S.glisse = null; if (g?.v && g.v !== v) noteAvant("Matelas", v, g.v, g.r); },
  "matelas-mettre": (d) => { const v = M().matelas, r = photo(); vibrer(); maj(() => { M().matelas = +d.v; }); if (v && v !== +d.v) noteAvant("Matelas", +d.v, v, r); },
  "f-nom": (d, el) => { F.x.nom = el.value; const i = F.neuve && !F.choisie && ideeDe(F.l, el.value)?.[1]; if (i && i !== F.x.icone) { F.x.icone = i; rendre(); } },
  "f-icone": () => { F.ico = !F.ico; rendre(); }, "f-ico": (d) => { F.x.icone = d.o; F.choisie = true; vibrer(8); rendre(); },
  "f-montant": (d, el) => lu(el, (v) => { v = v === null ? null : Math.abs(v); if (F.l !== "depenses") { F.x.montant = v; return; } const z = poser((F.base ??= F.x), v); const { mois, prorata, ...y } = F.x; F.x = { ...y, budget: z.budget, ...(z.parts ? { parts: z.parts } : {}), ...(Number.isFinite(z.mois) ? { mois: z.mois } : {}) }; if (comptesDe(F.x).length > 1) rendre(); }),
  "f-comptes": (d) => { const L = bascule(comptesDe(F.x), d.v, M()); if (!L.length) return dire("Garde au moins un compte."); F.x = partager(F.x, L); F.base = null; vibrer(8); rendre(); },
  "f-part": (d, el) => lu(el, (v) => { v = v === null ? null : Math.abs(v); F.x = entame(M()) ? poserPart(F.x, d.v, v) : luAuMois(F.x) ? partagerMois(F.x, d.v, v) : partFixe(F.x, d.v, v); F.base = null; rendre(); }),
  "poste-vers": (d) => { P.vers = d.v; rendre(); },
  "f-compte": (d) => { F.x.compte = d.v; rendre(); }, "f-etat": (d) => { const oui = d.o === "1"; if (F.x.etat && estPassee(F.x) === oui) return; if (oui) F.avait = F.x.dedans; F.touche = true; F.deja = null; F.x = marquer(M(), F.x, oui); vibrer(8); rendre(); }, "f-dedans": (d) => { vibrer(8); F.deja = d.o === "1"; rendre(); },
  "f-jour": (d, el) => { F.jour = el.value; rendre(); }, "poste-suppr": (d) => ligneSuppr("depenses", d.v, d.o, P.vers),
  "f-unefois": () => { F.x.unefois = !F.x.unefois; rendre(); }, "f-finit": (d, el) => { if (/^\d{4}-\d\d$/.test(el.value)) F.x.finit = el.value; else delete F.x.finit; vibrer(8); rendre(); }, "f-du": (d, el) => { if (!/^\d{4}-\d\d$/.test(el.value)) return; F.x.du = el.value; vibrer(8); rendre(); }, "f-rythme": (d) => { F.x = avecRythme(F.x, d.o, M().cle); vibrer(8); rendre(); },
  "dort-la": (d) => { const r = photo(), x = dormeurs(M(), d.l).find((y) => y.id === d.v); if (!x) return rendre(); vibrer(); maj(() => { const m = M(), z = { ...x, du: m.cle }, y = { ...changerDort(m, d.l, x.id, () => null) }; E.mois[m.cle] = { ...y, [d.l]: [...y[d.l], { ...z, etat: d.l === "revenus" ? null : "avenir" }] }; suivreLigne(E.mois, m.cle, d.l, x, z); }); dire(`« ${x.nom} » compte ce mois-ci`, { annuler: r }); },
  "dort-suppr": (d) => { const r = photo(), x = dormeurs(M(), d.l).find((y) => y.id === d.v); if (!x) return rendre(); maj(() => { for (const k of Object.keys(E.mois)) if (k >= M().cle) E.mois[k] = changerDort(E.mois[k], d.l, x.id, () => null); suivreLigne(E.mois, E.courant, d.l, x, null); }); dire(`Supprimé : ${x.nom}`, { annuler: r }); },
  "f-ok": (d, el) => {
    const x = { ...F.x, nom: F.x.nom.trim() }, non = (t) => { secouer(el); dire(t, { ton: "non" }); }, j = String(F.jour).trim(); if (!x.nom) return non("Donne-lui un nom.");
    // Mois déjà généré : une ligne incomplète fausserait le reste affiché.
    if (M().genere && valeur(F.l, x) == null) return non("Mets un montant. 0 € si tu ne sais pas encore.");
    if (M().genere && F.l === "revenus" && !x.etat) return non("Dis-moi s’il est déjà arrivé.");
    if (j && !(/^\d+$/.test(j) && +j >= 1 && +j <= 31)) return non("Le jour va de 1 à 31."); if (j) x.jour = +j; else delete x.jour; if (F.l === "charges" && F.touche && !estPassee(x)) x.main = true; // dite pas encore payée : la date ne la contredit pas
    const D = dedans(M()); if (D.demande && D.oui === null) { secouer(document.querySelector(".voile:not(.sort) .deja") || el); return dire(F.l === "revenus" ? "Dis-moi si ton solde le compte déjà." : "Dis-moi si ton solde la compte déjà.", { ton: "non" }); } if (D.oui !== null) x.etat = D.oui ? "inclus" : "passe";
    const m = M(), dep = F.l === "depenses", jumeau = dep && F.neuve && m.depenses.find((y) => sans(y.nom) === sans(x.nom)), attend = !dep && !!x.tous && !tombe(x, m.cle) && !estPassee(x);
    const r = photo(); let suivis = []; maj(() => {
      const L = m[F.l], i = L.findIndex((y) => y.id === x.id); if (!dep) suivis = suivreLigne(E.mois, m.cle, F.l, i >= 0 ? L[i] : null, x);
      if (jumeau) changer(jumeau.id, (y) => Object.entries(partsDe(x)).reduce((z, [c, v]) => { const a = ajouterCompte(z, c); return v ? mettrePart(a, c, partsDe(a)[c] + v) : a; }, y.budget === null && x.budget !== null ? poser(y, 0) : y)); // déjà là : on le complète au lieu d'en créer un double
      else if (i >= 0) { L[i] = { ...x, ...(L[i].ops ? { ops: L[i].ops } : {}) }; if (dep) dansLaSuite(E.mois, m.cle, (y) => renommerPoste(y, x.id, x)); }
      else if (dep) semer(x); else L.push(x);
      if (F.l === "charges" && !attend && !x.unefois && !x.tous && (x.finit || null) !== (F.source?.finit || null)) borner(E.mois, m.cle, x);
      if (attend) { const { etat, main, auto, ...z } = x; E.mois[m.cle] = endormir({ ...m, [F.l]: m[F.l].filter((y) => y.id !== x.id) }, F.l, z); }
    }); vibrer(); fermer("ligne"); if (attend) dire(`« ${x.nom} » : compté en ${moisNom(tour(x.tous, m.cle).find((k) => tombe(x, k)))}, pas ce mois-ci`, { annuler: r }); else if (jumeau) dire(`« ${jumeau.nom} » existait déjà : je l’ai complété.`); else if (suivis.length) dire(suivis.length > 1 ? "C’est noté, les mois déjà préparés suivent" : `C’est noté, ${moisNom(suivis[0])} suit aussi`, { annuler: r }); if (F.l === "charges" && !attend) apresCharge();
  },
  "f-sans-suite": (d) => { const r = photo(); maj(() => sansSuite(E.mois, M().cle, d.l, d.v)); if (F.x?.id === d.v) for (const y of [F.x, F.source]) delete y.suite; vibrer(8); rendre(); dire("Le prix ne changera pas tout seul", { annuler: r }); },
  "f-suppr": () => { fermer("ligne"); ligneSuppr(F.l, F.x.id); },
});
const sansCompte = (c) => { E.mois[E.courant] = retirerComptes(M(), [c]); };
