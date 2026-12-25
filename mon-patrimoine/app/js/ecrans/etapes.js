import { E, M, maj, photo, id, auj, moisNom, deMois, moisReel, parcours, compteNom, estimationDe, bilanDe } from "../etat.js";
import { manquePour, etapesDe, somme, depense, estPassee, marquer, etonnant, garderOps, leJour, decaler, comptesDe, partsDe, mettreComptes, mettreBudget, mettrePart, ajouterCompte, retirerComptes, secours, renommerPoste, rangerPostes, dansLaSuite, suivreLigne, estimer, entame, resteDe, mettreReste, partagerReste, etapesRemplies, validerEtapes, soldeNote, virementsVus } from "../calculs/budget.js";
import { classeDe } from "../calculs/mouvements.js";
import { rebaser, oublierQuestion, h, ico, eur, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, pastille, lire, dire, secouer, ouvrir, fermer, feuille, champ, segments, inter, calme, pluriel, dateCourte, confirmer } from "../ui.js";
import { parle } from "../pepite.js";
import { IDEES, nomIcone } from "../contenu/classes.js";

export const INFO = {
  comptes: { nom: "Mes comptes", icone: "wallet", teinte: 1, phrase: "Combien il y a sur chaque compte courant, là, maintenant ? Regarde ta banque et recopie." },
  charges: { nom: "Mes charges fixes", icone: "receipt", teinte: 7, phrase: "Tout ce qui part tout seul chaque mois. Touche une idée pour l’ajouter, puis mets le montant." },
  depenses: { nom: "Mes dépenses prévues", icone: "shopping-cart", teinte: 2, phrase: "Combien tu penses dépenser ce mois-ci ? Une estimation suffit, tu pourras ajuster." },
  revenus: { nom: "Mes revenus", icone: "banknote", teinte: 3, phrase: "Tout ce qui rentre ce mois-ci. Précise si c’est déjà arrivé sur ton compte." },
  matelas: { nom: "Mon matelas", icone: "shield", teinte: 4, phrase: "La somme sous laquelle tu ne veux pas descendre en fin de mois. Ton filet de sécurité." },
};
export const estOk = (e, m = M()) => !!m.etapes[e] && !manquePour(e, m);
export const toutVert = (m = M()) => etapesDe(parcours()).every((e) => estOk(e, m));
export const resume = (e, m = M()) => ({
  comptes: () => `${pluriel(m.comptes.length, "compte")} · ${eur(somme(m.comptes, (c) => c.solde))}`,
  charges: () => (m.charges.length ? `${pluriel(m.charges.length, "charge")} · ${eur(somme(m.charges, (c) => c.montant))}` : "Aucune charge"),
  depenses: () => (m.depenses.length ? `${pluriel(m.depenses.length, "poste")} · ${entame(m) ? "encore " : ""}${eur(somme(m.depenses, (d) => montre("depenses", d, m)))}` : "Aucune dépense"),
  revenus: () => (m.revenus.length ? `${pluriel(m.revenus.length, "revenu")} · ${eur(somme(m.revenus, (c) => c.montant))}` : "Aucun revenu"),
  matelas: () => (m.matelas === null ? "À choisir" : m.matelas ? `Jamais moins de ${eur(m.matelas)}` : "Pas de matelas"),
})[e]();

// --- déjà rempli, pas encore validé -----------------------------------------------
// Ce qui a été dicté, importé ou repris se voit tout de suite, et se valide en une fois. Un montant étonnant, ou des dépenses reprises d'une fin de mois, se regardent d'abord.
const doute = (m) => (e) => (["charges", "depenses", "revenus"].includes(e) && m[e].some((x) => surprise(e, x, m))) || (e === "depenses" && !!E.mois[m.reprise]?.partiel);
export const remplies = (m = M()) => etapesRemplies(m, parcours(), doute(m));
const garnie = (e, m) => (e === "matelas" ? m.matelas !== null : m[e].some((x) => Number.isFinite(e === "comptes" ? x.solde : valeur(e, x))));
/** Où en est une étape, pour l'accueil : { ok, pleine, mot (l'étiquette), dit (ce qu'elle contient, ou null) }. */
export function avancement(e, m = M()) {
  if (estOk(e, m)) return { ok: true, pleine: false, mot: "", dit: resume(e, m) };
  const manque = manquePour(e, m), pleine = remplies(m).includes(e), la = garnie(e, m);
  return { ok: false, pleine, mot: pleine ? "À valider" : la ? (manque ? "À compléter" : "À vérifier") : "À renseigner", dit: la ? `${resume(e, m)}${manque ? `, ${manque}` : ""}` : null };
}
/** Valide d'un coup les étapes déjà remplies, sans les ouvrir. Rend { faites: [étapes passées au vert], restent: [{ etape, manque }] }, « manque » vide si l'étape est seulement à ouvrir. */
export function validerRemplies() {
  const m = M(), faites = m ? remplies(m) : []; if (faites.length) maj(() => { E.mois[m.cle] = validerEtapes(m, faites); });
  return { faites, restent: m ? etapesDe(parcours()).filter((e) => !estOk(e)).map((etape) => ({ etape, manque: manquePour(etape, M()) })) : [] };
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
/** { comptes, charges, revenus } : pour chaque liste, { x: { nom, montant, qui… }, y: la ligne du mois à remplir, ou null pour une nouvelle }. Vide hors du parcours Patrimoine et une fois le mois généré. */
export function duPatrimoine(m = M()) {
  const R = { comptes: [], charges: [], revenus: [] }; if (parcours() !== "patrimoine" || !m || m.genere || m.apres || m.cle < moisReel()) return R;
  const un = E.personnes.find((p) => !p.commun)?.id, qui = (a) => (E.personnes.some((p) => p.id === a.qui) ? a.qui : un);
  // Le solde d'aujourd'hui ne vaut que pour le mois en cours.
  if (m.cle === moisReel()) {
    const libres = [...m.comptes], prendre = (f) => { const i = libres.findIndex(f); return i < 0 ? null : libres.splice(i, 1)[0]; }, P = E.actifs.filter((a) => a.classe === "compte-courant" && Number.isFinite(a.valeur)).map((a) => ({ nom: a.nom, montant: a.valeur, qui: qui(a), le: /^\d{4}-\d\d-\d\d$/.test(a.maj) ? a.maj : null }));
    if (m.comptes.some((c) => c.solde === null)) {
      const suite = P.filter((x) => { const y = prendre((c) => c.personne === x.qui && sans(c.nom) === sans(x.nom)) || prendre((c) => sans(c.nom) === sans(x.nom)); if (y && y.solde === null) R.comptes.push({ x, y }); return !y; });
      for (const x of suite) { const y = prendre((c) => c.personne === x.qui && c.solde === null && /^compte( courant| \d+)?$/i.test(c.nom.trim())); R.comptes.push({ x, y }); }
    }
  }
  const ajouter = (l, L, lignes) => { const { neuves, vides } = relier(L, lignes); R[l].push(...vides, ...neuves.map((x) => ({ x, y: null }))); };
  const D = E.actifs.filter((a) => classeDe(a).dette && a.mensualite > 0 && a.valeur !== 0).map((a) => ({ nom: a.nom, montant: Math.round(a.mensualite), qui: qui(a), icone: classeDe(a).icone, sorte: sorte(sans(`${a.classe} ${a.nom}`)) })); ajouter("charges", D, m.charges.filter((c) => credit(sans(c.nom)) || D.some((x) => sans(x.nom) === sans(c.nom))));
  const biens = E.actifs.filter((a) => LOUES.includes(a.classe)).map((a) => ({ a, o: (a.ops || []).filter((o) => o.t === "revenu" && o.montant > 0 && recent(o.d)).sort((x, y) => (x.d < y.d ? 1 : -1))[0] })).filter((x) => x.o || x.a.loyer > 0); // sans loyer noté, celui écrit sur la fiche du bien
  ajouter("revenus", biens.map(({ a, o }) => ({ nom: biens.length > 1 ? `Loyer ${a.nom}`.slice(0, 40) : "Loyer perçu", montant: Math.round(o ? o.montant : a.loyer), qui: qui(a), icone: "key-round", le: o?.d || null, sorte: "loyer" })), m.revenus.filter((r) => /loyer/.test(sans(r.nom)) || biens.some(({ a }) => sans(r.nom).includes(sans(a.nom)))));
  return R;
}
// Un solde recopié aujourd'hui contient déjà ce qui était passé avant : on ne le compte pas une deuxième fois.
const dejaDedans = (m, compte) => { for (const x of [...m.charges, ...m.revenus]) if (x.compte === compte && x.etat === "passe") x.etat = "inclus"; for (const v of m.versements || []) if (v.compte === compte && !v.inclus && v.date && v.date <= auj()) v.inclus = true; };
const TITRES = { comptes: ["solde", "soldes"], charges: ["mensualité", "mensualités"], revenus: ["loyer", "loyers"] };
export function reprendreBandeau(m = M(), l) {
  const R = duPatrimoine(m), K = (l ? [l] : ["comptes", "charges", "revenus"]).filter((k) => R[k]?.length); if (!K.length) return "";
  const quoi = K.map((k) => (R[k].length > 1 ? `${R[k].length} ${TITRES[k][1]}` : `un ${TITRES[k][0]}`.replace("un mens", "une mens"))), dit = K.flatMap((k) => R[k].map(({ x }) => `${h(x.nom)} ${eur(x.montant)}${x.le && x.le !== auj() ? ` (${k === "revenus" ? "reçu" : "vu"} le ${dateCourte(x.le)})` : ""}`));
  return `<button class="bandeau" data-a="reprendre"${l ? ` data-v="${l}"` : ""}>${pastille("landmark", 5, 40)}<span><b>Reprendre ${quoi.length > 1 ? `${quoi.slice(0, -1).join(", ")} et ${quoi.at(-1)}` : quoi[0]} de ton patrimoine</b><small>${dit.join(", ")}. Tu vérifies ensuite.</small></span>${ico("chevron-right", 20)}</button>`;
}
function reprendre(l) {
  const m = M(), R = duPatrimoine(m), K = (l ? [l] : ["comptes", "charges", "revenus"]).filter((k) => R[k].length); if (!K.length) return;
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
const comptesDepenses = (m = M()) => { const j = E.personnes.find((p) => p.commun); return m.depenses.length && !melange(m) ? comptesDe(m.depenses[0]) : [(m.comptes.find((c) => c.personne === j?.id) || m.comptes[0])?.id ?? null]; };
const etatNeuf = (l, m = M()) => (m.apres ? "passe" : l === "revenus" ? null : "avenir");
const ligneVide = (l, x, ou) => { const m = M(), base = { id: id(), ...x }; return l === "depenses" ? mettreComptes({ ...base, budget: null, ops: [] }, ou ? [ou] : comptesDepenses(m)) : { ...base, compte: ou || compteActif(), montant: null, etat: etatNeuf(l, m) }; };
// Les postes dans l'ordre choisi, celui de secours toujours à la fin.
const postes = (m) => [...m.depenses.filter((d) => !d.fin), ...m.depenses.filter((d) => d.fin)];
const dernierJour = (cle) => { const [a, x] = cle.split("-").map(Number); return new Date(a, x, 0).getDate(); };
// Un mois déjà passé se raconte au passé.
export const auPasse = (m, e) => ({ comptes: `Combien il y avait sur chaque compte au début du mois ? Regarde ton relevé ${deMois(m.cle)}.`, charges: "Tout ce qui est parti tout seul ce mois-là.", depenses: `Combien tu as dépensé ce mois-là ? Une estimation suffit.`, revenus: "Tout ce qui est rentré ce mois-là." })[e];
const debutDe = (m) => `Tes soldes du début ${deMois(m.cle)}`; // le mois n'a pas commencé : ce ne sont pas les soldes d'aujourd'hui
export const avantDebut = (m, e) => (e === "comptes" && m.cle > moisReel() && !m.genere ? `${debutDe(m)}, même à peu près` : null);
function bulle(m, e) {
  const repris = m.reprise && !m.etapes[e];
  if (m.apres && !m.genere && e !== "matelas") return auPasse(m, e);
  if (e === "comptes" && m.cle > moisReel() && !m.genere) return `${debutDe(m)} ? Si tu ne les connais pas encore, ${depart(m) ? "pars d’une estimation" : "mets-les à peu près : tu les corrigeras le moment venu"}.`;
  if (e === "depenses" && entame(m)) return `Combien tu penses encore dépenser d’ici le ${dernierJour(m.cle)} ? Ce que tu as déjà payé est déjà sorti de ton solde.`;
  if (e === "depenses" && repris && E.mois[m.reprise]?.partiel) return `Tes montants ${deMois(m.reprise)} étaient pour une fin de mois. Cette fois, mets-les pour le mois entier.`;
  if (e === "revenus" && repris) return `J’ai repris tes revenus ${deMois(m.reprise)}. Vérifie les montants, et dis-moi ce qui est déjà arrivé.`;
  return repris && ["charges", "depenses"].includes(e) ? `J’ai repris tes lignes ${deMois(m.reprise)}. Vérifie, change ce qui a bougé, et valide.` : INFO[e].phrase;
}
// Un montant loin de l'habitude : on demande, on ne bloque pas. « Oui » le garde pour de bon.
const ideeDe = (l, nom) => { const s = sans((nom || "").trim()); return IDEES[l].find(([n]) => s === sans(n) || s === sans(n.split(/[,(]/)[0].trim())); };
const valeur = (l, x) => (l === "depenses" ? x.budget : x.montant);
const partager = (d, liste, m = M()) => (entame(m) ? partagerReste : mettreComptes)(d, liste);
// Ce que la personne lit et tape : le montant de la ligne. En cours de mois, une dépense dit ce qu'il reste à dépenser, et le budget garde aussi ce qui est déjà payé.
const montre = (l, x, m = M(), ou) => (l !== "depenses" ? x.montant : entame(m) ? resteDe(x, ou) : ou && x.budget !== null ? partsDe(x)[ou] : x.budget);
const poser = (d, v, m = M()) => (entame(m) ? mettreReste(d, v) : mettreBudget(d, v)), poserPart = (d, c, v, m = M()) => (entame(m) && comptesDe(d).length > 1 ? mettreReste(d, v, c) : entame(m) ? mettreReste(d, v) : mettrePart(d, c, v));
export function surprise(l, x, m = M()) {
  const v = valeur(l, x), av = E.mois[m.reprise], p = l === "depenses" && av?.partiel ? null : av?.[l].find((y) => y.id === x.id);
  return x.sur !== v && etonnant(montre(l, x, m), { repere: ideeDe(l, x.nom)?.[2], avant: p && valeur(l, p) });
}

export function etape() {
  const m = M(), e = nav.p.v, i = INFO[e], L = etapesDe(parcours()), manque = manquePour(e, m), ok = estOk(e, m) || S.valide;
  return `<section class="page-etape" data-k="etape-${e}"><div class="fil" aria-hidden="true">${L.map((x) => `<i class="${estOk(x, m) ? "ok" : ""} ${x === e ? "ici" : ""}"></i>`).join("")}</div>
  <div class="titre-etape">${pastille(i.icone, i.teinte, 52)}<div><small>Étape ${L.indexOf(e) + 1} sur ${L.length} · ${moisNom(m.cle)}</small><h1>${i.nom}</h1></div></div>
  ${parle(bulle(m, e))}
  ${reprendreBandeau(m, ["comptes", "charges", "revenus"].includes(e) ? e : "rien")}${{ comptes, charges, depenses, revenus, matelas }[e](m)}
  <div class="collant"><button class="btn large valide ${ok ? "ok" : manque ? "" : "pret"}" data-a="valider-etape" data-v="${e}">${ico(manque ? "pencil" : "check", 22)}<span>${ok ? "OK, tout est renseigné" : manque || "Je valide cette étape"}</span></button></div></section>`;
}

// --- comptes ----------------------------------------------------------------
// Une fois le mois généré, un solde se change par « Mettre à jour mes soldes » : ce qui est déjà passé n'est pas compté deux fois.
const fige = (c, m) => m.genere && c.solde !== null && !(Date.now() - c.neuf < 6e5); // un compte tout juste ajouté reste modifiable ici dix minutes
const ligneCompte = (c, m, seul) => `<div class="ligne compte ${c.solde === null ? "vide" : ""} ${c.estime ? "estime" : ""}" data-k="${c.id}">${texte("compte-nom", c.nom, { ph: "Nom du compte", max: 30, d: { v: c.id } })}${seul ? `<button class="rond sobre" data-a="compte-suppr" data-v="${c.id}" aria-label="Supprimer ${h(c.nom)}">${ico("trash-2", 18)}</button>` : ""}${fige(c, m) ? `<button class="solde-fige" data-a="soldes" aria-label="Mettre à jour le solde de ${h(c.nom)}">${eur(soldeNote(m, c))}${ico("refresh-cw", 16)}</button>` : `<button class="signe ${c.solde < 0 ? "on" : ""}" data-a="compte-signe" data-v="${c.id}" aria-label="Compte à découvert" aria-pressed="${c.solde < 0}">${ico("diff", 18)}</button>${montant("compte-solde", c.solde, { d: { v: c.id }, ph: "Solde", nom: `Solde de ${c.nom}` })}`}${c.estime ? `<small class="etiq">estimation</small>` : ""}</div>`;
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
// Un mois à venir peut partir de ce qu'il restera à la fin du mois d'avant. L'étiquette reste tant que les vrais soldes ne sont pas saisis.
function depart(m) {
  const av = E.mois[decaler(m.cle, -1)], deja = m.comptes.some((c) => c.estime); if (!av?.genere || m.genere || m.cle <= moisReel()) return "";
  const gel = bilanDe(av).gelReste, X = estimationDe(av), L = m.comptes.filter((c) => c.id in X), t = somme(L, (c) => X[c.id]), nom = moisNom(av.cle); if (!L.length || (deja && L.every((c) => !c.estime || c.solde === X[c.id]))) return "";
  return `<button class="bandeau" data-a="estimer">${pastille("sparkles", 4, 40)}<span><b>${deja ? `${nom[0].toUpperCase() + nom.slice(1)} a bougé : mettre à jour` : `Partir de ce qu’il restera fin ${nom}`}</b><small>Estimation : ${eur(t)}${m.comptes.length > 1 ? " en tout" : ""}${gel > 0 ? `, dont ${eur(gel)} gelés` : ""}. Tu mettras les vrais soldes le moment venu.</small></span>${ico("chevron-right", 20)}</button>`;
}
function comptes(m) {
  const solo = E.personnes.length === 1, orphelins = m.comptes.filter((c) => !E.personnes.some((p) => p.id === c.personne));
  return `${depart(m)}${E.personnes.map((p) => {
    const L = m.comptes.filter((c) => c.personne === p.id);
    return `<div class="carte personne" data-k="p${p.id}"><div class="p-tete"><span class="avatar a${p.couleur}">${p.commun ? ico("users", 20) : h((p.nom || "?")[0].toUpperCase())}</span>${texte("personne-nom", p.nom, { ph: "Prénom", max: 24, d: { v: p.id } })}${solo ? "" : `<button class="rond sobre" data-a="personne-suppr" data-v="${p.id}" aria-label="Supprimer ${h(p.nom)}">${ico("trash-2", 18)}</button>`}</div>
    <div class="compteur"><span>Comptes courants</span><div><button class="rond" data-a="compte-moins" data-v="${p.id}" aria-label="Un compte de moins" ${L.length < 2 ? "disabled" : ""}>${ico("minus", 18)}</button><b>${L.length}</b><button class="rond" data-a="compte-plus" data-v="${p.id}" aria-label="Un compte de plus">${ico("plus", 18)}</button></div></div>
    ${L.map((c) => ligneCompte(c, m)).join("")}</div>`;
  }).join("")}
  ${orphelins.length ? `<div class="carte personne" data-k="orphelins"><div class="p-tete"><b>Autres comptes</b></div>${orphelins.map((c) => ligneCompte(c, m, true)).join("")}</div>` : ""}
  <div class="duo">${bouton("Personne", "personne-plus", { cl: "creux", icone: "user-plus" })}${E.personnes.some((p) => p.commun) ? "" : bouton("Compte commun", "commun-plus", { cl: "creux", icone: "users" })}</div>
  <div class="total"><span>Total sur mes comptes</span><b data-n="${somme(m.comptes, (c) => c.solde)}"></b></div><p class="aide">${m.genere ? `${ico("refresh-cw", 16)} Touche un solde pour recopier celui de ta banque.` : `${ico("diff", 16)} Compte à découvert ? Touche ce bouton à côté du montant.`}</p>`;
}

// --- charges, dépenses, revenus --------------------------------------------
// Dès deux comptes, un volet par compte : son nom, son total, et ses lignes quand il est ouvert.
const MOTS = { charges: "charge", depenses: "dépense", revenus: "revenu" }, UN = { charges: "une charge", depenses: "une dépense", revenus: "un revenu" };
const lignesDe = (l, m, c) => (l === "depenses" ? postes(m).filter((d) => comptesDe(d).includes(c)) : m[l].filter((x) => x.compte === c));
const volets = (l, m, corps) => { const a = compteActif(); return `<div class="volets">${m.comptes.map(({ id: c }) => { const on = c === a && !S.plie, L = lignesDe(l, m, c), t = somme(L, (x) => montre(l, x, m, c)); return `<div class="carte volet ${on ? "on" : ""}" data-k="v-${c}"><button class="v-tete" data-a="volet" data-v="${c}" aria-expanded="${on}"><span><b>${h(compteNom(c, m))}</b><small>${L.length ? pluriel(L.length, MOTS[l]) : "rien pour l’instant"}</small></span><em>${eur(t)}</em>${ico("chevron-down", 20)}</button>${on ? `<div class="v-corps">${corps(L, c)}</div>` : ""}</div>`; }).join("")}</div>`; };
const ajout = (l, ou) => `<button class="ajout" data-a="ajout" data-l="${l}" data-ou="${ou}">${ico("plus", 18)} Ajouter ${UN[l]}</button>`;
const deplier = (c) => { S.compte = c; S.plie = false; S.vus.add(c); };
// Une charge ou un revenu peut exister sur chaque compte ; un poste de dépense est unique, on lui ajoute des comptes.
const idees = (l, m, ou) => {
  const deja = new Set(m[l].filter((x) => m.comptes.length < 2 || (l === "depenses" ? !ou || comptesDe(x).includes(ou) : x.compte === ou)).map((x) => sans(x.nom)));
  const L = [...(l === "depenses" && ou ? postes(m).map((d) => [d.nom, d.icone || "tag"]) : []), ...IDEES[l]].filter(([n], i, T) => !deja.has(sans(n)) && T.findIndex(([x]) => sans(x) === sans(n)) === i);
  const neuve = `<button class="puce neuve" data-k="+" data-a="ligne-neuve" data-l="${l}"${ou ? ` data-ou="${ou}"` : ""}>${ico("plus", 18)}${l === "depenses" ? "Créer ma catégorie" : "Autre chose"}</button>`;
  return `<div class="idees">${l === "depenses" ? neuve : ""}${L.map(([n, i]) => `<button class="puce" data-k="${h(n)}" data-a="idee" data-l="${l}" data-n="${h(n)}" data-i="${i}"${ou ? ` data-ou="${ou}"` : ""}>${ico(i, 18)}${h(n)}</button>`).join("")}${l === "depenses" ? "" : neuve}</div>`;
};
const rang = (l, x, i, { plus = "", sous = "", ou } = {}) => {
  const v = montre(l, x, M(), ou), nom = h(x.nom);
  return `<div class="l-bloc" data-k="${x.id}"><div class="ligne ${v === null ? "vide" : ""}">${pastille(x.icone || "package", i, 40)}<button class="l-nom" data-a="ligne-ouvrir" data-l="${l}" data-v="${x.id}"><b>${nom}</b>${plus ? `<span class="mini-etat">${plus}</span>` : ""}</button>${montant("ligne-montant", v, { d: { l, v: x.id, pos: 1, ou }, ph: "?", nom: x.nom })}<button class="rond sobre" data-a="ligne-suppr" data-l="${l}" data-v="${x.id}"${ou ? ` data-ou="${ou}"` : ""} aria-label="Supprimer ${nom}">${ico("x", 18)}</button></div>${sous}
  ${!ou && surprise(l, x) ? `<div class="etonne"><span>${eur(v)} pour « ${nom} », c’est bien ça ?</span><button data-a="montant-sur" data-l="${l}" data-v="${x.id}">Oui</button></div>` : ""}</div>`;
};
const quand = (x) => [leJour(x.jour), x.unefois ? "ce mois-ci seulement" : ""].filter(Boolean).join(" · ");

function charges(m) {
  const multi = m.comptes.length > 1, jour = new Date().getDate(), tout = !m.genere && m.cle === moisReel() && jour > 5 && !m.charges.some(estPassee) && m.charges.some((c) => c.montant); S.vus.add(compteActif());
  const passee = (c) => { const ok = estPassee(c); return `<div class="l-sous">${m.apres && !m.genere ? "" : `<button class="bascule ${ok ? "on" : ""}" data-a="charge-etat" data-v="${c.id}" role="switch" aria-checked="${ok}" aria-label="${h(c.nom)}, déjà passée"><span>${ico(ok ? "check" : "clock", 15)}${ok ? "déjà passée" : "à venir"}</span></button>`}<small>${quand(c)}</small></div>`; };
  const corps = (L, ou) => `${L.length ? `<div class="${ou ? "" : "carte "}liste">${L.map((c) => rang("charges", c, 7, { sous: passee(c) })).join("")}</div>` : ou ? "" : `<p class="vide-texte">Rien pour l’instant sur ton compte.</p>`}${ou ? ajout("charges", ou) : `<h3>Ajouter en un geste</h3>${idees("charges", m)}`}`;
  return `${tout ? `<button class="bandeau" data-a="charges-passees">${pastille("check-check", 3, 40)}<span><b>On est le ${jour} : tout est déjà passé ?</b><small>Touche ici${multi ? ", pour tous tes comptes" : ""}. Tu corriges ensuite ligne par ligne.</small></span>${ico("chevron-right", 20)}</button>` : m.charges.length && !m.apres ? `<p class="aide">${ico("hand", 16)} Déjà sortie de ton compte ? Touche « à venir » sous la charge.</p>` : ""}
  ${multi ? volets("charges", m, corps) : corps(m.charges)}
  <div class="total"><span>Total de mes charges</span><b data-n="${somme(m.charges, (c) => c.montant)}"></b></div>`;
}
function depenses(m) {
  const multi = m.comptes.length > 1, vue = multi ? S.vue : "poste", L = postes(m), divers = melange(m), C = comptesDepenses(m), deja = (d) => (entame(m) && depense(d) > 0 ? `déjà ${eur(depense(d))} payés` : ""), noms = (L, k) => (L.length > 1 ? `${L.length} comptes` : h(compteNom(L[0], m))) + (k || "");
  const parPoste = () => `${multi && L.length ? `<button class="vers" data-a="depenses-comptes">${pastille("wallet", 1, 40)}<span><small>Payées depuis</small><b>${divers ? "réglé poste par poste" : C.length === m.comptes.length ? "tous mes comptes" : C.map((c) => h(compteNom(c, m))).join(" et ")}</b></span>${ico("chevron-right", 20)}</button>` : ""}
  ${L.length ? `<div class="carte liste">${L.map((d) => { const n = comptesDe(d); return rang("depenses", d, 2, { plus: [multi && (divers || n.length > 1) ? noms(n) : "", deja(d), quand(d)].filter(Boolean).join(" · ") }); }).join("")}</div>` : `<p class="vide-texte">Aucun poste pour l’instant.</p>`}
  ${zero()}${gerer}<h2 class="h3">Ajouter un poste</h2>${idees("depenses", m)}`;
  const corps = (L, ou) => `${L.length ? `<div class="liste">${L.map((d) => { const n = comptesDe(d).length, v = montre("depenses", d, m); return rang("depenses", d, 2, { ou, plus: [n > 1 ? (v ? `${eur(v)} sur ${n} comptes` : `sur ${n} comptes`) : "", deja(d), quand(d)].filter(Boolean).join(" · ") }); }).join("")}</div>` : ""}${ajout("depenses", ou)}`;
  const zero = () => (m.depenses.some((d) => d.budget === null) ? bouton("Mettre 0 € aux postes vides", "depenses-zero", { cl: "creux", icone: "check-check" }) : ""), gerer = bouton("Gérer mes catégories", "categories", { cl: "creux", icone: "layers" });
  return `${multi ? segments("depenses-vue", [["poste", "Par poste"], ["compte", "Par compte"]], vue, { nom: "Voir mes dépenses" }) : ""}
  ${vue === "poste" ? parPoste() : `${volets("depenses", m, corps)}${zero()}${gerer}`}
  <div class="total"><span>${entame(m) ? `Total d’ici le ${dernierJour(m.cle)}` : "Total prévu"}</span><b data-n="${somme(m.depenses, (d) => montre("depenses", d, m))}"></b></div>`;
}
function revenus(m) {
  const multi = m.comptes.length > 1, n = m.revenus.filter((r) => !r.etat).length;
  const corps = (L, ou) => `${L.map((r) => `<div class="${ou ? "" : "carte "}revenu ${r.etat ? "" : "a-dire"}" data-k="${r.id}">${rang("revenus", r, 3, { plus: quand(r) })}${m.apres && !m.genere ? "" : segments("revenu-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], r.etat ? (estPassee(r) ? "1" : "0") : "", { d: { v: r.id }, nom: `${r.nom} : arrivé ou pas encore` })}</div>`).join("") || (ou ? "" : `<p class="vide-texte">Rien pour l’instant.</p>`)}${ou ? ajout("revenus", ou) : `<h3>Ajouter en un geste</h3>${idees("revenus", m)}`}`;
  return `${n > 1 ? `<div class="l-tous"><div class="duo">${bouton("Tout est arrivé", "revenus-tous", { cl: "creux", icone: "check-check", d: { o: 1 } })}${bouton("Rien n’est arrivé", "revenus-tous", { cl: "creux", icone: "clock" })}</div>${multi ? `<p class="aide">Pour les ${n} revenus à confirmer, sur tous tes comptes.</p>` : ""}</div>` : ""}
  ${multi ? volets("revenus", m, corps) : corps(m.revenus)}
  ${m.revenus.some((r) => r.etat === "inclus") ? `<p class="aide">${ico("info", 16)} « Déjà sur mon compte » : il est dans ton solde, je ne le compte pas deux fois.</p>` : ""}
  <div class="total"><span>Total de mes revenus</span><b data-n="${somme(m.revenus, (c) => c.montant)}"></b></div>`;
}

// --- comptes qui paient -----------------------------------------------------------
// Une ligne par compte : on coche, et dès deux comptes chacun a sa part.
const cocherComptes = (a, m, L, parts) => `<div class="champ"><span class="et et-l">${parts ? "Payé depuis" : "Mes comptes"}${m.comptes.length > 2 && L.length < m.comptes.length ? `<button class="lien" data-a="${a}" data-v="*">Tous</button>` : ""}</span><div class="liste parts">${m.comptes.map(({ id: c }) => { const on = L.includes(c); return `<div class="part" data-k="${c}"><button class="${on ? "ok" : ""}" data-a="${a}" data-v="${c}" role="checkbox" aria-checked="${on}"><span class="case">${ico("check", 16)}</span><b>${h(compteNom(c, m))}</b></button>${parts && on && L.length > 1 ? montant("f-part", parts[c], { d: { v: c, pos: 1 }, nom: `Part de ${compteNom(c, m)}` }) : ""}</div>`; }).join("")}</div></div>`;
const bascule = (L, c, m) => (c === "*" ? m.comptes.map((x) => x.id) : L.includes(c) ? L.filter((x) => x !== c) : [...L, c]);
const P = { L: [] };
const comptesFeuille = () => { const m = M(); return feuille("Dépenses payées depuis", `<p class="doux">Choisis un ou plusieurs comptes. Avec plusieurs, chaque budget est partagé à parts égales, et tu ajustes ensuite poste par poste.</p>${cocherComptes("dc", m, P.L)}`, { pied: bouton(`Appliquer à mes ${pluriel(m.depenses.length, "poste")}`, "dc-ok", { icone: "check" }) }); };
const ajoutFeuille = (l, ou) => { const m = M(); return feuille(`Ajouter ${UN[l]}`, `<p class="doux">Sur « ${h(compteNom(ou, m))} ».</p>${idees(l, m, ou)}`); };

// --- catégories ---------------------------------------------------------------------
const ICONES = [...new Set([...IDEES.depenses, ...IDEES.charges].map((x) => x[1]).concat("package", "tag", "coffee", "book-open", "music", "dumbbell", "wine", "wrench", "store", "bike", "graduation-cap"))];
const choisirIcone = (a, actuelle, v) => `<div class="choix-ico rail" role="group" aria-label="Choisir une icône">${ICONES.map((i) => `<button class="${i === actuelle ? "on" : ""}" data-a="${a}" data-o="${i}"${v ? ` data-v="${v}"` : ""} aria-pressed="${i === actuelle}" aria-label="${nomIcone(i)}">${ico(i, 22)}</button>`).join("")}</div>`;
const K = { icone: null };
function catsFeuille() {
  const m = M(), L = postes(m), fixe = secours(m), n = L.filter((d) => d !== fixe).length;
  return feuille("Mes catégories", `<p class="doux">Tes changements valent pour ${moisNom(m.cle)} et les mois suivants.</p><div class="liste">${L.map((d, i) => { const nom = h(d.nom), garde = d === fixe; return `<div class="cat" data-k="${d.id}"><div class="cat-l"><button data-a="cat-icone" data-v="${d.id}" aria-expanded="${K.icone === d.id}" aria-label="Changer l’icône de ${nom}">${pastille(d.icone || "tag", 2, 44)}</button>${texte("cat-nom", d.nom, { max: 40, d: { v: d.id, c: "cat-fin" }, nom: "Nom de la catégorie" })}${garde ? "" : `<button class="rond sobre monter" data-a="cat-ordre" data-v="${d.id}" data-o="-1" aria-label="Monter ${nom}" ${i ? "" : "disabled"}>${ico("chevron-down", 18)}</button><button class="rond sobre" data-a="cat-ordre" data-v="${d.id}" data-o="1" aria-label="Descendre ${nom}" ${i < n - 1 ? "" : "disabled"}>${ico("chevron-down", 18)}</button><button class="rond sobre" data-a="ligne-suppr" data-l="depenses" data-v="${d.id}" aria-label="Supprimer ${nom}">${ico("trash-2", 18)}</button>`}</div>${garde ? `<small>Poste de secours : il range ce qui n’a pas de place.</small>` : ""}${K.icone === d.id ? choisirIcone("cat-ico", d.icone, d.id) : ""}</div>`; }).join("")}</div>`, { pied: bouton("Créer ma catégorie", "ligne-neuve", { icone: "plus", d: { l: "depenses" } }) });
}

// --- matelas ------------------------------------------------------------------
function matelas(m) {
  const v = m.matelas ?? 0, haut = Math.max(100000, Math.ceil(v / 50000) * 50000);
  return `<div class="carte matelas"><div class="filet" style="--n:${Math.min(1, v / 60000).toFixed(2)}"><svg viewBox="0 0 220 120" aria-hidden="true"><path d="M16 26v84M204 26v84" stroke="#4D6A76" stroke-width="8" stroke-linecap="round" class="poteau"/><g class="toile"><path d="M16 40Q110 112 204 40" fill="none" stroke="#1A86A6" stroke-width="7" stroke-linecap="round"/><path d="M42 57l20 18M72 74l20 11M178 57l-20 18M148 74l-20 11M110 88v0" stroke="#1A86A6" stroke-width="4" stroke-linecap="round" opacity=".45"/></g><g class="saute"><circle cx="110" cy="42" r="25" fill="#E3A229"/><circle cx="110" cy="42" r="20" fill="#FBCB5C"/><path d="M118 34a11 11 0 1 0 0 16M96 39h14M96 45h14" stroke="#B87708" stroke-width="3.500" fill="none" stroke-linecap="round"/></g></svg></div>
  <div class="centre">${montant("matelas", m.matelas, { gros: true, ph: "0", nom: "Matelas de fin de mois" })}</div>
  <input type="range" min="0" max="${haut}" step="1000" value="${v}" data-i="matelas-curseur" data-c="matelas-pose" aria-label="Matelas de fin de mois" style="--p:${(v / haut) * 100}%">
  <div class="puces centre">${[10000, 20000, 30000, 50000].map((x) => `<button class="puce ${m.matelas === x ? "on" : ""}" data-a="matelas-mettre" data-v="${x}">${eur(x, { clair: true })}</button>`).join("")}</div></div>
  <p class="vide-texte">${m.matelas === null ? "Choisis un montant. 200 € est un bon point de départ." : m.matelas === 0 ? "Sans matelas, le moindre imprévu te met à découvert. À toi de voir." : `Ton but : finir le mois avec au moins <b>${eur(m.matelas)}</b>. Je te dirai ce que tu peux mettre de côté au-dessus.`}</p>`;
}

// --- fiche d'une ligne ----------------------------------------------------------
const F = {};
function ligneFeuille() {
  const m = M(), { l, x, neuve } = F, mots = { charges: ["Nouvelle charge", "Loyer, mutuelle…"], depenses: ["Créer ma catégorie", "Loisirs, cadeaux…"], revenus: ["Nouveau revenu", "Salaire, prime…"] }[l], la = l === "charges" ? "la" : "le", apres = m.apres && !m.genere;
  return feuille(neuve ? mots[0] : h(x.nom || "Ligne"), `<div class="champ"><span class="et">Nom et icône</span><div class="cat-l"><button data-a="f-icone" aria-expanded="${!!F.ico}" aria-label="Changer l’icône">${pastille(x.icone || "tag", { charges: 7, depenses: 2, revenus: 3 }[l], 50)}</button>${texte("f-nom", x.nom, { ph: mots[1], max: 40, focus: neuve, nom: "Nom" })}</div>${F.ico ? choisirIcone("f-ico", x.icone) : ""}</div>${champ(l !== "depenses" ? "Montant" : entame(m) ? `Montant d’ici le ${dernierJour(m.cle)}` : "Montant prévu ce mois-ci", montant("f-montant", montre(l, x, m), { gros: true, d: { pos: 1 } }))}
  ${m.comptes.length < 2 ? "" : l === "depenses" ? cocherComptes("f-comptes", m, comptesDe(x), entame(m) ? Object.fromEntries(comptesDe(x).map((c) => [c, resteDe(x, c)])) : partsDe(x)) : `<div class="champ"><span class="et">Compte</span><div class="puces">${m.comptes.map((c) => `<button class="puce ${x.compte === c.id ? "on" : ""}" data-a="f-compte" data-v="${c.id}" aria-pressed="${x.compte === c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>`}
  ${l === "charges" && !apres ? inter("f-etat", estPassee(x), "Déjà passée", { aide: m.genere ? "" : "Elle est déjà déduite du solde que tu as saisi.", d: { o: estPassee(x) ? 0 : 1 } }) : ""}
  ${l === "revenus" && !apres ? segments("f-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], x.etat ? (estPassee(x) ? "1" : "0") : "", { nom: "Arrivé ou pas encore" }) : ""}
  ${l !== "depenses" && m.genere && estPassee(x) ? inter("f-dedans", x.etat === "inclus", "Mon solde en tient déjà compte", { aide: `Active si c’était passé avant de recopier ton solde de ${eur(somme(m.comptes, (c) => c.solde))}.` }) : ""}
  ${l !== "depenses" ? `<div class="f-jour"><span class="et">Quel jour du mois ?</span>${texte("f-jour", F.jour, { ph: "Facultatif", max: 2, type: "tel", nom: "Jour du mois, facultatif" })}</div>` : ""}
  ${inter("f-unefois", x.unefois, "Seulement ce mois-ci", { aide: `Je ne ${la} reprendrai pas le mois prochain.` })}`,
  { pied: bouton(neuve ? "Ajouter" : "Enregistrer", "f-ok", { d: {} }) + (neuve || x.fin ? "" : bouton("Supprimer", "f-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
const SUR = {
  sur: () => ({ ligne: F.neuve ? null : F.x.id, liste: F.l }),
  relire: () => { if (F.neuve) return; const y = M()[F.l].find((z) => z.id === F.x.id); if (!y) return void fermer("ligne"); if (String(F.jour) === String(F.source.jour ?? "")) F.jour = y.jour ?? ""; F.x = rebaser(F.source, F.x, y); F.source = { ...y }; F.base = null; },
};
export function ligneNeuve(l, ou) { fermer("ajout"); Object.assign(F, { l, neuve: true, jour: "", ico: l === "depenses", choisie: false, base: null, x: ligneVide(l, { nom: "", icone: { charges: "receipt", depenses: "tag", revenus: "banknote" }[l] }, ou) }); ouvrir("ligne", ligneFeuille, SUR); }
export function ligneOuvrir(l, v) { const x = M()[l].find((y) => y.id === v); if (!x) return; Object.assign(F, { l, neuve: false, jour: x.jour ?? "", ico: false, base: null, x: { ...x }, source: { ...x } }); ouvrir("ligne", ligneFeuille, SUR); }
// Supprimer un poste vaut aussi pour les mois suivants, et ses dépenses notées ne disparaissent pas sans prévenir.
export function ligneSuppr(l, v, quoi, vers) {
  const m = M(), x = m[l].find((y) => y.id === v); if (!x) return;
  if (l === "depenses" && x === secours(m)) return dire("C’est ton poste de secours, il range ce qui n’a pas de place. Tu peux le renommer ou le mettre à 0 €.", { ton: "non" });
  if (l === "depenses" && x.ops?.length && !quoi) { P.vers = secours(m)?.id ?? null; return ouvrir("poste-suppr", () => posteSuppr(v), { petite: true }); }
  const r = photo(), suite = Object.keys(E.mois).some((k) => k > m.cle && E.mois[k][l].some((y) => y.id === v)); fermer("poste-suppr"); fermer("env"); let suivis = 0;
  maj(() => {
    if (l !== "depenses") { m[l] = m[l].filter((y) => y.id !== v); suivis = suivreLigne(E.mois, m.cle, l, x, null).length; return; }
    const neuf = id(); if (quoi === "tout") x.ops = []; dansLaSuite(E.mois, m.cle, (y) => garderOps(y, v, neuf, vers));
  });
  dire(quoi === "garder" ? `Supprimé : ${x.nom}, dépenses rangées` : `Supprimé : ${x.nom}${(suite && l === "depenses") || suivis ? ", aussi pour les mois suivants" : ""}`, { annuler: r });
}
function posteSuppr(v) {
  const m = M(), x = m.depenses.find((d) => d.id === v); if (!x) return feuille("Poste supprimé", "");
  const L = postes(m).filter((d) => d !== x), vers = L.find((d) => d.id === P.vers);
  return feuille(`Supprimer « ${h(x.nom)} » ?`, `<p class="doux">Tu y as noté ${pluriel(x.ops.length, "dépense")}, ${eur(depense(x))} en tout. Où les ranger ?</p><div class="puces">${L.map((d) => `<button class="puce ${d === vers ? "on" : ""}" data-a="poste-vers" data-v="${d.id}" aria-pressed="${d === vers}">${ico(d.icone || "tag", 18)}${h(d.nom)}</button>`).join("") || `<p class="aide">Je crée « Autres dépenses » pour les garder.</p>`}</div>`, { pied: bouton("Les ranger et supprimer le poste", "poste-suppr", { d: { v, o: "garder" }, icone: "check" }) + bouton("Tout supprimer", "poste-suppr", { cl: "creux rouge", d: { v, o: "tout" }, icone: "trash-2" }) });
}
// Un poste nouveau rejoint aussi les mois suivants déjà préparés, sauf s'il ne sert qu'une fois.
const semer = (x) => dansLaSuite(E.mois, M().cle, (y) => (y.cle === E.courant ? { ...y, depenses: [...y.depenses, x] } : x.unefois ? y : { ...y, depenses: [...y.depenses, { ...mettreComptes(x, comptesDe(x).filter((c) => y.comptes.some((z) => z.id === c))), ops: [], budget: x.budget ?? (y.genere ? 0 : null) }] }));
const changer = (v, f) => { const m = M(); m.depenses = m.depenses.map((d) => (d.id === v ? f(d) : d)); };

const trouver = (l, v) => M()[l].find((y) => y.id === v);
const dit = (l, si, passee) => maj(() => { const m = M(); m[l] = m[l].map((x) => (si(x) ? marquer(m, x, passee) : x)); });
// Amène à la première ligne à compléter, même si elle est sur un autre compte.
function versTrou(m, e) {
  const L = Array.isArray(m[e]) ? m[e] : [], t = L.find((x) => (e === "comptes" ? x.solde : valeur(e, x)) == null), x = t || (e === "revenus" && L.find((r) => !r.etat)); if (!x) return;
  if (m.comptes.length > 1 && (["charges", "revenus"].includes(e) || (e === "depenses" && S.vue === "compte" && !comptesDe(x).includes(compteActif())))) { deplier(e === "depenses" ? comptesDe(x)[0] : x.compte); rendre(); }
  setTimeout(() => { const el = document.querySelector(`main [data-k="${x.id}"]`); if (t) el?.querySelector("input[data-euro]")?.focus(); else { el?.scrollIntoView({ block: "center", behavior: calme() ? "instant" : "smooth" }); secouer(el); el?.querySelector('[role="radio"]')?.focus({ preventScroll: true }); dire(`« ${x.nom} » : déjà sur ton compte, ou pas encore ?`); } }, 60);
}
// Une étape vide se valide seulement si la personne le dit : un doigt qui insiste ne doit pas la sauter.
const RIEN = { charges: ["Aucune charge ce mois-ci ?", "Loyer, électricité, téléphone, assurance… Tu n’en as noté aucune, et ton reste de fin de mois n’en tiendra pas compte.", "Oui, aucune charge"], depenses: ["Aucune dépense prévue ?", "Courses, essence, sorties… Sans budget, ton reste de fin de mois n’en tiendra pas compte.", "Oui, aucune dépense"], revenus: ["Aucun revenu ce mois-ci ?", "Salaire, pension, aide… Tu n’en as noté aucun.", "Oui, aucun revenu"] };
const noteAvant = (nom, neuf, vieux, r) => dire(E.reglages.discret ? `${nom} : montant modifié` : `${nom} : ${neuf === null ? "vide" : eur(neuf)} au lieu de ${eur(vieux)}`, { annuler: r });
// Un montant déjà rempli qu'on change ici s'enregistre tout seul : on dit l'ancien, et « Annuler » le rend.
const SURVEILLES = 'main input[data-i="ligne-montant"], main input[data-i="compte-solde"], main input[data-i="matelas"]', enCours = (el) => lire(E.reglages.discret ? el.dataset.vrai : el.value, +el.dataset.euro || 0);
let avantFrappe = null;
document.addEventListener("focusin", ({ target: el }) => { avantFrappe = el.matches?.(SURVEILLES) ? { el, v: enCours(el), r: photo() } : null; });
document.addEventListener("focusout", ({ target: el }) => {
  const a = avantFrappe; if (a?.el !== el || !el.isConnected) return; avantFrappe = null; const v = enCours(el);
  if (a.v && !Number.isNaN(v) && Math.abs(v ?? 0) !== Math.abs(a.v)) setTimeout(() => noteAvant(el.getAttribute("aria-label"), v === null ? null : Math.abs(v), a.v, a.r), 0);
});
function valider(el) {
  const m = M(), ici = nav.p.v;
  oublierQuestion(); S.valide = true; maj(() => { E.mois[m.cle] = validerEtapes(m, [ici]); }); vibrer([12, 40, 24]); pluie(16, el);
  setTimeout(() => {
    S.valide = false; if (nav.page !== "etape" || nav.p.v !== ici) return;
    const suite = !m.genere && etapesDe(parcours()).find((x) => !estOk(x));
    if (suite) { nav.p = { v: suite }; nav.sens = "avant"; rendre(); scrollTo({ top: 0, behavior: "instant" }); } else retour() || aller("mois", {}, { racine: true });
  }, calme() ? 250 : 450);
}
const lu = (el, f) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) f(v); };

agir({
  etape: (d, el) => {
    const m = M(); if (!m) { dire("Choisis d’abord ton parcours."); return aller("choix", {}, { racine: true }); } if (d.v !== "comptes" && !estOk("comptes", m)) { if (!manquePour("comptes", m)) { aller("etape", { v: "comptes" }); return dire("Tes comptes sont remplis : il reste à les valider."); } secouer(el); return dire("Commence par tes comptes, le reste en découle.", { ton: "non" }); }
    S.valide = false; aller("etape", { v: d.v });
  },
  "valider-etape": (d, el) => {
    if (S.valide) return;
    const m = M(), e = nav.p.v, manque = manquePour(e, m);
    if (manque) { secouer(el); return versTrou(m, e); }
    // Chaque compte mérite un coup d'œil avant de valider ses charges.
    if (e === "charges" && !m.etapes.charges && !m.reprise) { const vides = m.comptes.filter((c) => !S.vus.has(c.id) && !m.charges.some((x) => x.compte === c.id)); if (vides.length) { vides.forEach((c) => S.vus.add(c.id)); deplier(vides[0].id); rendre(); vibrer(); dire(`Et sur ${vides.length > 1 ? `tes ${vides.length} autres comptes` : `« ${compteNom(vides[0].id)} »`}, il y a des charges ? Sinon, valide.`, { ton: "demande" }); return; } }
    if (RIEN[e] && !m[e].length && !m.etapes[e]) { const [titre, texte, oui] = RIEN[e]; return confirmer({ titre, texte, oui, ton: "plein" }, () => valider(el)); }
    valider(el);
  },
  reprendre: (d) => reprendre(d.v),
  "valider-remplies": (d, el) => { const r = photo(), { faites, restent } = validerRemplies(); if (!faites.length) return; vibrer([12, 40, 24]); pluie(16, el); const n = faites.length; dire(`${pluriel(n, "étape")} validée${n > 1 ? "s" : ""}${restent.length ? `, encore ${restent.length}` : ", tout est vert"}`, { annuler: r }); },
  "personne-nom": (d, el) => maj(() => { E.personnes.find((p) => p.id === d.v).nom = el.value.slice(0, 24); }),
  "personne-plus": () => maj(() => { const p = id(); E.personnes.push({ id: p, nom: "", couleur: (E.personnes.length % 6) + 1 }); M().comptes.push(compteNeuf(p, "Compte courant")); setTimeout(() => [...document.querySelectorAll(".personne .p-tete input")].pop()?.focus(), 60); }),
  "commun-plus": () => maj(() => { const p = id(); const c = compteNeuf(p, "Compte joint"), m = M(); E.personnes.push({ id: p, nom: "Commun", couleur: 5, commun: true }); m.comptes.push(c); m.depenses = m.depenses.map((d) => (d.budget === null && !d.ops?.length ? mettreComptes(d, [c.id]) : d)); }),
  "personne-suppr": (d) => { const r = photo(), p = E.personnes.find((x) => x.id === d.v); maj(() => { E.personnes = E.personnes.filter((x) => x.id !== d.v); E.actifs.forEach((a) => { if (a.qui === d.v) delete a.qui; }); for (const m of Object.values(E.mois)) if (m === M() || !m.genere) E.mois[m.cle] = retirerComptes(m, m.comptes.filter((c) => c.personne === d.v).map((c) => c.id)); else for (const c of m.comptes) if (c.personne === d.v && p.nom) c.de = p.nom; }); /* un mois déjà vécu garde son prénom */ dire(`Supprimé : ${p.nom || "cette personne"}, lignes déplacées`, { annuler: r }); },
  "compte-plus": (d) => maj(() => { const n = M().comptes.filter((c) => c.personne === d.v).length; if (n < 12) M().comptes.push(compteNeuf(d.v, nomDeCompte(d.v, `Compte ${n + 1}`))); }),
  "compte-moins": (d) => { const L = M().comptes.filter((c) => c.personne === d.v); if (L.length < 2) return; const vide = L.filter((c) => c.solde === null).pop(); if (vide) return maj(() => sansCompte(vide.id)); ouvrir("compte-suppr", () => feuille("Quel compte supprimer ?", `<div class="liste-liens">${L.map((c) => bouton(h(c.nom || "Compte"), "compte-suppr", { cl: "creux", icone: "trash-2", d: { v: c.id } })).join("")}</div><p class="aide">Ses lignes passent sur tes autres comptes.</p>`)); },
  "compte-suppr": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c) return; if (M().comptes.length < 2) return dire("Garde au moins un compte.", { ton: "non" }); const r = photo(); fermer("compte-suppr"); maj(() => sansCompte(c.id)); dire(`Supprimé : ${c.nom || "ce compte"}`, { annuler: r }); },
  "compte-nom": (d, el) => maj(() => { trouver("comptes", d.v).nom = el.value.slice(0, 30); }),
  "compte-solde": (d, el) => lu(el, (v) => maj(() => { const c = trouver("comptes", d.v); if (c.solde !== v) delete c.estime; c.solde = v; if (v === null || M().apres) delete c.soldeLe; else { c.soldeLe = auj(); M().virementsFaits = virementsVus(M(), c.id); if (!M().genere) dejaDedans(M(), c.id); } })),
  estimer: () => { const m = M(), r = photo(); vibrer(); maj(() => { E.mois[m.cle] = estimer(m, estimationDe(E.mois[decaler(m.cle, -1)])); }); dire("Soldes estimés", { annuler: r }); },
  "compte-signe": (d) => maj(() => { const c = trouver("comptes", d.v); if (c.solde) c.solde = -c.solde; else dire("Écris d’abord le montant du découvert."); }),
  volet: (d) => { if (d.v === compteActif() && !S.plie) S.plie = true; else deplier(d.v); rendre(); },
  "depenses-vue": (d) => { S.vue = d.o; S.plie = false; rendre(); },
  idee: (d) => {
    vibrer(8); const m = M(), deja = d.l === "depenses" && m.depenses.find((x) => sans(x.nom) === sans(d.n)), x = deja || ligneVide(d.l, { nom: d.n, icone: d.i }, d.ou);
    if (["Prime", "Remboursement", "Vente d’occasion"].includes(d.n)) x.unefois = true;
    maj(() => { if (deja) changer(x.id, (y) => (d.ou ? ajouterCompte(y, d.ou) : y)); else if (d.l === "depenses") semer(x); else m[d.l].push(x); }); fermer("ajout");
    setTimeout(() => document.querySelector(`main [data-k="${x.id}"] input[data-euro]`)?.focus(), d.ou ? 260 : 60);
  },
  ajout: (d) => ouvrir("ajout", () => ajoutFeuille(d.l, d.ou)),
  "ligne-neuve": (d) => ligneNeuve(d.l, d.ou),
  "ligne-ouvrir": (d) => ligneOuvrir(d.l, d.v),
  "ligne-suppr": (d) => {
    const x = trouver(d.l, d.v); if (!d.ou || comptesDe(x).length < 2) return ligneSuppr(d.l, d.v);
    const r = photo(); maj(() => changer(d.v, (y) => mettreComptes(poserPart(y, d.ou, 0), comptesDe(y).filter((c) => c !== d.ou)))); dire(`« ${x.nom} » ne passe plus par ce compte`, { annuler: r }); // les autres gardent leur part
  },
  "ligne-montant": (d, el) => lu(el, (v) => maj(() => {
    v = v === null ? null : Math.abs(v); if (d.l !== "depenses") { const x = trouver(d.l, d.v), la = S.suivi?.id === x.id && S.suivi.lu === x.montant ? S.suivi.v : x.montant; if (v !== null) suivreLigne(E.mois, M().cle, d.l, { ...x, montant: la }, { ...x, montant: v }); S.suivi = { id: x.id, lu: v, v: v ?? la }; x.montant = v; return; } if (d.ou) return changer(d.v, (y) => poserPart(y, d.ou, v));
    changer(d.v, (y) => { if (S.base?.id !== y.id || S.base.parts !== y.parts) S.base = { id: y.id, poids: y.parts, budget: y.budget }; const z = poser({ ...y, parts: S.base.poids, budget: S.base.budget }, v); S.base.parts = z.parts; return z; }); // le partage d’avant la frappe sert de repère
  })),
  "depenses-zero": () => maj(() => { const m = M(); m.depenses = m.depenses.map((d) => (d.budget === null ? poser(d, 0) : d)); }),
  "depenses-comptes": () => { P.L = melange(M()) ? [] : [...comptesDepenses()]; ouvrir("comptes-dep", comptesFeuille); },
  dc: (d) => { P.L = bascule(P.L, d.v, M()); vibrer(8); rendre(); },
  "dc-ok": (d, el) => { if (!P.L.length) { secouer(el); return dire("Choisis au moins un compte.", { ton: "non" }); } const r = photo(), m = M(), n = P.L.length; vibrer(); maj(() => { m.depenses = m.depenses.map((x) => partager(x, P.L)); }); fermer("comptes-dep"); dire(n > 1 ? `Dépenses partagées sur ${n} comptes` : `Dépenses payées depuis « ${compteNom(P.L[0])} »`, { annuler: r }); },
  categories: () => { K.icone = null; ouvrir("cats", catsFeuille); },
  "cat-icone": (d) => { K.icone = K.icone === d.v ? null : d.v; rendre(); },
  "cat-ico": (d) => { vibrer(8); K.icone = null; maj(() => { const nom = trouver("depenses", d.v).nom; dansLaSuite(E.mois, E.courant, (m) => renommerPoste(m, d.v, { nom, icone: d.o })); }); },
  "cat-nom": (d, el) => { const nom = el.value.trim().slice(0, 40); if (nom) maj(() => { const { icone } = trouver("depenses", d.v); dansLaSuite(E.mois, E.courant, (m) => renommerPoste(m, d.v, { nom, icone })); }); },
  "cat-fin": () => rendre(), // un nom laissé vide reprend l'ancien
  "cat-ordre": (d) => { const L = postes(M()).map((x) => x.id), i = L.indexOf(d.v), j = i + +d.o; if (!L[j]) return; [L[i], L[j]] = [L[j], L[i]]; vibrer(8); maj(() => dansLaSuite(E.mois, E.courant, (m) => rangerPostes(m, L))); },
  "montant-sur": (d) => maj(() => { const x = trouver(d.l, d.v); x.sur = valeur(d.l, x); }),
  "revenu-etat": (d) => { vibrer(8); dit("revenus", (x) => x.id === d.v, d.o === "1"); },
  "revenus-tous": (d) => { const r = photo(), n = M().revenus.filter((x) => !x.etat).length; vibrer(); dit("revenus", (x) => !x.etat, !!d.o); dire(d.o ? `${n} revenus arrivés` : `${n} revenus à venir`, { annuler: r }); },
  "charge-etat": (d) => { vibrer(8); dit("charges", (x) => x.id === d.v, !estPassee(trouver("charges", d.v))); },
  "charges-passees": () => { const r = photo(), j = new Date().getDate(), si = (x) => !estPassee(x) && (!x.jour || x.jour <= j), n = M().charges.filter(si).length; vibrer(); dit("charges", si, true); dire(`${pluriel(n, "charge")} déjà passée${n > 1 ? "s" : ""}`, { annuler: r }); },
  matelas: (d, el) => lu(el, (v) => maj(() => { M().matelas = v === null ? null : Math.abs(v); })),
  "matelas-curseur": (d, el) => { S.glisse ??= { v: M().matelas, r: photo() }; maj(() => { M().matelas = +el.value; }); },
  "matelas-pose": () => { const g = S.glisse, v = M().matelas; S.glisse = null; if (g?.v && g.v !== v) noteAvant("Matelas", v, g.v, g.r); },
  "matelas-mettre": (d) => { const v = M().matelas, r = photo(); vibrer(); maj(() => { M().matelas = +d.v; }); if (v && v !== +d.v) noteAvant("Matelas", +d.v, v, r); },
  "f-nom": (d, el) => { F.x.nom = el.value; const i = F.neuve && !F.choisie && ideeDe(F.l, el.value)?.[1]; if (i && i !== F.x.icone) { F.x.icone = i; rendre(); } },
  "f-icone": () => { F.ico = !F.ico; rendre(); }, "f-ico": (d) => { F.x.icone = d.o; F.choisie = true; vibrer(8); rendre(); },
  "f-montant": (d, el) => lu(el, (v) => { v = v === null ? null : Math.abs(v); if (F.l !== "depenses") { F.x.montant = v; return; } const z = poser((F.base ??= F.x), v); F.x = { ...F.x, budget: z.budget, ...(z.parts ? { parts: z.parts } : {}) }; if (comptesDe(F.x).length > 1) rendre(); }),
  "f-comptes": (d) => { const L = bascule(comptesDe(F.x), d.v, M()); if (!L.length) return dire("Garde au moins un compte."); F.x = partager(F.x, L); F.base = null; vibrer(8); rendre(); },
  "f-part": (d, el) => lu(el, (v) => { F.x = poserPart(F.x, d.v, v === null ? null : Math.abs(v)); F.base = null; rendre(); }),
  "poste-vers": (d) => { P.vers = d.v; rendre(); },
  "f-compte": (d) => { F.x.compte = d.v; rendre(); }, "f-etat": (d) => { F.x = marquer(M(), F.x, d.o === "1"); rendre(); }, "f-dedans": () => { F.x.etat = F.x.etat === "inclus" ? "passe" : "inclus"; rendre(); },
  "f-jour": (d, el) => { F.jour = el.value; }, "poste-suppr": (d) => ligneSuppr("depenses", d.v, d.o, P.vers),
  "f-unefois": () => { F.x.unefois = !F.x.unefois; rendre(); },
  "f-ok": (d, el) => {
    const x = { ...F.x, nom: F.x.nom.trim() }, non = (t) => { secouer(el); dire(t, { ton: "non" }); }, j = String(F.jour).trim(); if (!x.nom) return non("Donne-lui un nom.");
    // Mois déjà généré : une ligne incomplète fausserait le reste affiché.
    if (M().genere && valeur(F.l, x) == null) return non("Mets un montant. 0 € si tu ne sais pas encore.");
    if (M().genere && F.l === "revenus" && !x.etat) return non("Dis-moi s’il est déjà arrivé.");
    if (j && !(/^\d+$/.test(j) && +j >= 1 && +j <= 31)) return non("Le jour va de 1 à 31."); if (j) x.jour = +j; else delete x.jour;
    const m = M(), dep = F.l === "depenses", jumeau = dep && F.neuve && m.depenses.find((y) => sans(y.nom) === sans(x.nom));
    const r = photo(); let suivis = []; maj(() => {
      const L = m[F.l], i = L.findIndex((y) => y.id === x.id); if (!dep) suivis = suivreLigne(E.mois, m.cle, F.l, i >= 0 ? L[i] : null, x);
      if (jumeau) changer(jumeau.id, (y) => Object.entries(partsDe(x)).reduce((z, [c, v]) => { const a = ajouterCompte(z, c); return v ? mettrePart(a, c, partsDe(a)[c] + v) : a; }, y.budget === null && x.budget !== null ? poser(y, 0) : y)); // déjà là : on le complète au lieu d'en créer un double
      else if (i >= 0) { L[i] = { ...x, ...(L[i].ops ? { ops: L[i].ops } : {}) }; if (dep) dansLaSuite(E.mois, m.cle, (y) => renommerPoste(y, x.id, x)); }
      else if (dep) semer(x); else L.push(x);
    }); vibrer(); fermer("ligne"); if (jumeau) dire(`« ${jumeau.nom} » existait déjà : je l’ai complété.`); else if (suivis.length) dire(suivis.length > 1 ? "C’est noté, les mois déjà préparés suivent" : `C’est noté, ${moisNom(suivis[0])} suit aussi`, { annuler: r });
  },
  "f-suppr": () => { fermer("ligne"); ligneSuppr(F.l, F.x.id); },
});
const sansCompte = (c) => { E.mois[E.courant] = retirerComptes(M(), [c]); };
