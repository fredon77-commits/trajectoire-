// Un geste sur le patrimoine, et tout ce qu'il entraîne : la ligne, l'argent, le mois, l'impôt à prévoir. Signature et clés : CONTRAT.md, « Effets en chaîne ».
// Le patrimoine net ne bouge que d'un gain, de frais ou d'un impôt : ce qui sort d'un endroit entre dans un autre. Ce qu'on ne sait pas se demande, jamais un chiffre inventé.
import { classeDe, aParts, etatDe, ajouterOp, retirerOp, modifierOp, chiffrerOp, fraisOp, valoriser, corrigerValeur, changerValeur, verserOuGagner, prixLoin, partRetrait, clePortefeuille, enveloppeDe, interetsDedans, opsDe, jourDe, dater, verser, remunere } from "./mouvements.js";
import { versePea, corrigerHisto } from "./patrimoine.js";
import { possede, comptesDuJour, apparier, soldeCompte, poserSolde, photoComptes, accorderComptes } from "./possede.js";
import { plafondDe } from "./plafonds.js"; import { caler, retenir } from "./courtier.js";
import { positions, cleRef } from "./performance.js";
import { compteur } from "./fiscal-crypto.js";
import { gainsVentes, partCapital, tauxDe } from "./fiche.js";
import { cleMois, depense, bilan, decaler, estPassee, finDuMois, prevuVu, sansApres, somme } from "./budget.js"; import { dcaGele } from "./dca.js";
import { prudent } from "./epargne.js"; import { dejaAuReleve } from "./mis-de-cote.js";
import { mensualitesCochees, suivreCredits, moisCompte } from "./credits.js";
import { FISCAL } from "../contenu/taux.js";
import { anneesPleines, venteImmo, venteParts, lotsRestants, venteObjet } from "./impot-vente.js"; import { retraitPea, rachatsAssurance, abattementAssurance, sortieSalariale } from "./impot-contrat.js"; import { profilDe } from "./profil.js";

const JOUR = 864e5, nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), net10 = (q) => +q.toFixed(10), copie = (x) => JSON.parse(JSON.stringify(x));
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const eur = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 }), leJour = (d) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`, ecart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / JOUR);
const deMois = (d) => { const n = new Date(`${d.slice(0, 7)}-15T12:00`).toLocaleDateString("fr-FR", { month: "long" }); return /^[ao]/.test(n) ? `d’${n}` : `de ${n}`; };
const LIQUIDE = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]), INTERNE = new Set(["pea", "cto", "assurance-vie", "per", "crypto", "retraite", "crowdfunding"]), FERMEES = ["pea", "assurance-vie", "per"];
const NOMS = { pea: "PEA", cto: "compte-titres", "assurance-vie": "assurance vie", per: "PER", crypto: "compte crypto", retraite: "épargne salariale", crowdfunding: "financement participatif" };
const premier = (E) => E.personnes?.[0]?.id || "", cleDe = (E, a) => clePortefeuille(a, premier(E)), part = (x, t) => Math.round((x * t) / 100), taux = (t) => `${String(t).replace(".", ",")} %`;
// interne : l'argent d'une vente reste d'abord sur la plateforme. entier : un contrat noté en un seul montant, en sortir de l'argent est un retrait.
const interne = (a) => classeDe(a).financier && (classeDe(a).groupe === "bourse" || INTERNE.has(enveloppeDe(a))), entier = (a) => !!classeDe(a).contrat, liquide = (a) => LIQUIDE.has(a.classe) && !a.ops?.length;
const arret = (o) => { throw { arret: o }; }, demander = (quoi, o = {}) => arret({ manque: [quoi], ...o }), refuser = (texte) => arret({ refus: texte });
const idNeuf = () => `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, trouver = (E, i) => E.actifs.find((a) => a.id === i), remplacer = (E, a) => (E.actifs[E.actifs.findIndex((x) => x.id === a.id)] = a);

export function simuler(E, geste, { jour = jourDe(), id = idNeuf, cours = null } = {}) {
  const ids = [], jouer = (F) => { // les identifiants tirés pendant l'essai servent aussi à l'enregistrement
    let n = 0; const avant = photoComptes(F, jour), C = { E: F, g: { ...geste }, jour, cours, id: () => { ids[n] ??= String(id()); return ids[n++]; }, alertes: [], suppose: [], facultatif: [], choix: [], V: { type: geste.type, argent: [], lignes: [] } };
    executer(C); accorderComptes(F, avant, jour); return C;
  };
  const vide = { ok: false, manque: [], refus: null, alertes: [], lignes: [], operation: null, suppose: [], facultatif: [], argent: null, argents: [], dernierPrix: null, possede: null, geste, appliquer: () => null }, F = copie(E); let C;
  try { C = jouer(F); } catch (e) { if (!e?.arret) throw e; return { ...vide, ...e.arret }; }
  const lignes = raconter(E, F, C); return { ...vide, ok: true, vente: venteDe(E, F, C, lignes), arrive: C.arrive ?? null, alertes: C.alertes, suppose: C.suppose, facultatif: [...new Set(C.facultatif)], argent: C.argent ?? null, argents: C.choix, operation: C.op, lignes, appliquer: (G) => { const { V } = jouer(G); return { actif: V.actif ?? null, op: V.op ?? null }; } };
}
const GESTES = { vente, achat, echange, revenu, frais, versement, retrait, prix, credit, supprimer, corriger };
function executer(C) {
  const { g, jour } = C, f = GESTES[g.type]; if (!f) refuser("Je ne connais pas ce geste.");
  for (const k of ["montant", "quantite", "prix"]) if (nb(g[k]) < 0) refuser("Un montant négatif ne se note pas ici."); if (g.part !== undefined && g.part !== null && !(g.part > 0 && g.part <= 1)) refuser("Cette part n’est pas possible.");
  if (nb(g.montant) !== null) g.montant = Math.round(g.montant); if (g.date && (!/^\d{4}-\d\d-\d\d$/.test(g.date) || g.date > jour)) refuser("Cette date n’est pas encore passée, ou elle n’existe pas."); C.d = g.date || jour; f(C);
}

// --- retrouver les choses ---------------------------------------------------------------------------------
function ligneDe(C, x = C.g.actif) {
  const { E } = C; if (!x || typeof x !== "object") return trouver(E, x) || demander("actif"); if (!x.classe) demander("actif");
  const a = { id: null, classe: x.classe, nom: String(x.nom || "").trim() || classeDe(x).nom, enveloppe: x.enveloppe || null, plateforme: x.plateforme || "", quantite: null, prix: null, prixAchat: null, valeur: null, cout: null, ...(x.qui ? { qui: x.qui } : {}), ...(x.ref ? { ref: x.ref } : {}) }, k = cleDe(E, a);
  const deja = E.actifs.find((y) => cleDe(E, y) === k && ((cleRef(y.ref) && cleRef(y.ref) === cleRef(a.ref)) || (y.classe === a.classe && plat(y.nom) === plat(a.nom)))); if (deja) return deja; // au même endroit, c'est la même ligne
  a.id = C.id(); C.V.neuve = a.id; E.actifs.push(a); return a;
}
const contratsDe = (E) => (Array.isArray(E.contrats) ? E.contrats : []).filter((c) => c && typeof c === "object"), contratDe = (E, cle) => contratsDe(E).find((c) => clePortefeuille({ classe: "autre", ...c }, premier(E)) === cle) || null;
// Le portefeuille noté en un seul montant : sa ligne dit déjà quand il a été ouvert et ce qui y a été versé. On ne le redemande pas.
const jourOk = (d) => (typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) ? d : null), ligneSeule = (E, k) => { const L = E.actifs.filter((a) => cleDe(E, a) === k && !classeDe(a).dette); return L.length === 1 && entier(L[0]) ? L[0] : null; }, ouvertLe = (a) => jourOk(a.ops?.length ? a.ops.find((o) => o.initial)?.d : a.depuis);
function contratOuvrir(C, a) { const { E } = C, k = cleDe(E, a); let c = contratDe(E, k); if (!c) { if (!Array.isArray(E.contrats)) E.contrats = []; E.contrats.push((c = { id: C.id(), enveloppe: enveloppeDe(a), plateforme: a.plateforme || "", qui: a.qui || premier(E) })); } return c; }
// Les espèces d'un portefeuille : ce qui attend chez le courtier. La ligne naît à la première vente.
const especesDe = (E, cle) => E.actifs.find((a) => a.classe === "especes-titres" && cleDe(E, a) === cle) || null;
function especesNeuves(C, a) { const x = { id: C.id(), classe: "especes-titres", nom: "Espèces en attente", enveloppe: enveloppeDe(a), plateforme: a.plateforme || "", quantite: null, prix: null, prixAchat: null, valeur: 0, cout: null, compte: true, ...(a.qui ? { qui: a.qui } : {}) }; C.E.actifs.push(x); return x; } // compte : le montant vient des mouvements, personne ne l’a recopié
function compteNeuf(C, qui) { const x = { id: C.id(), classe: "compte-courant", nom: "Compte courant", plateforme: "", quantite: null, prix: null, prixAchat: null, valeur: 0, cout: null, maj: C.d, compte: true, ...(qui ? { qui } : {}) }; C.E.actifs.push(x); return x; }

// Le mois où vit un compte : celui de son dernier solde connu (cle). Tant que le mois en cours n'est pas préparé, c'est le dernier mois rempli. Un mouvement d'un mois d'avant est déjà dans ses soldes : null.
const moisDuCompte = (E, src, d) => (src.compte && src.cle && src.cle <= d.slice(0, 7) && E.mois?.[src.cle]) || null;
// Les comptes bancaires possibles. Le même compte, noté dans le patrimoine et dans le mois, n'en fait qu'un : on le reconnaît à son nom, ou parce qu'il est seul.
function banques(E, jour) {
  const C = comptesDuJour(E, jour), lu = new Map(C.map((c) => [c.id, c])), cle = C.length ? Object.keys(E.mois).filter((k) => k <= jour.slice(0, 7) && E.mois[k]?.comptes?.length).sort().at(-1) : null, M = cle ? E.mois[cle].comptes : [], { paires } = apparier(E, C), pris = new Set(paires.values()), un = premier(E), gens = E.personnes || [], dire = (nom, q) => { const p = gens.length > 1 && gens.find((x) => x.id === q)?.nom; return p ? `${nom}, ${p}` : nom; };
  const L = E.actifs.filter((a) => a.classe === "compte-courant").map((a) => { const c = lu.get(paires.get(a.id)); return { id: a.id, nom: dire(a.nom, a.qui || un), solde: c ? soldeCompte(a, c, jour) : nb(a.valeur), actif: a.id, compte: c?.id ?? null, cle: c?.cle ?? null }; });
  return [...L, ...M.filter((c) => !pris.has(c.id)).map((c) => ({ id: c.id, nom: dire(c.nom, c.personne), solde: lu.get(c.id)?.solde ?? null, actif: null, compte: c.id, cle: lu.get(c.id)?.cle ?? cle }))];
}
// Sorti d'une assurance vie, d'un PER ou d'un fonds en euros, l'argent arrive sur le compte de la personne, pas sur des espèces chez l'assureur.
const versLaBanque = (a) => !aParts(a) && (["assurance-vie", "per", "retraite"].includes(enveloppeDe(a)) || a.classe === "fonds-euros");
// D'où vient l'argent (sens -1), ou où il va (sens 1) : { t: "courtier" | "banque" | "actif" | "neuf" | "rien" }. cle : le portefeuille, s'il garde ses espèces. sauf : la ligne elle-même.
// garder : une vente ou un retrait. Sans aucun compte connu, l'argent reçu ouvre une ligne « Compte courant » (neuf) : le total ne le perd jamais.
// epargne : une grosse somme en plus sur un crédit vient souvent d'un livret, on le propose.
function trouverArgent(C, { montant, ligne = null, sens, sauf = null, garder = false, epargne = false }) {
  const { E, g, jour, d } = C, cle = ligne && interne(ligne) ? cleDe(E, ligne) : null, B = banques(E, jour).filter((b) => !sauf || b.actif !== sauf), e = cle ? especesDe(E, cle) : null, plein = !!e && (e.valeur || 0) >= montant, memo = cle ? contratDe(E, cle)?.[sens > 0 ? "vente" : "achat"] : null, ici = { t: "courtier", cle, ligne }, R = epargne ? E.actifs.filter((a) => classeDe(a).groupe === "disponible" && !["compte-courant", "especes", "neobanque"].includes(a.classe) && !aParts(a) && (a.valeur || 0) >= montant).slice(0, 4) : [];
  const choix = (C.choix = [...(cle && (sens > 0 || e) ? [{ id: "courtier", nom: ligne.plateforme ? `Espèces chez ${ligne.plateforme}` : "Espèces du portefeuille", solde: e?.valeur || 0 }] : []), ...B.map(({ id, nom, solde }) => ({ id, nom, solde })), ...R.map((a) => ({ id: a.id, nom: a.nom, solde: a.valeur })), ...(garder && !cle && !B.length ? [{ id: "neuf", nom: "Compte courant", solde: 0 }] : [])]);
  const vers = (x) => { if (x === "courtier") return cle ? ici : null; if (x === "neuf") return garder ? { t: "neuf", qui: E.actifs.find((a) => a.id === (ligne?.id ?? sauf))?.qui } : null; const b = B.find((y) => y.id === x || y.compte === x); if (b) return { t: "banque", ...b }; const a = trouver(E, x); return a && a.id !== sauf && !classeDe(a).dette && !aParts(a) && classeDe(a).financier ? { t: "actif", actif: a.id } : null; };
  const suppose = (x) => { C.suppose.push("argent"); return x; };
  if (g.argent === "rien") return { t: "rien" }; if (g.argent && g.argent !== "compte") return vers(g.argent) || demander("argent", { argents: choix });
  if (!g.argent) {
    if (ecart(d, jour) > 31) { if (choix.length) C.alertes.push({ cle: "ancien", texte: "Cette opération est ancienne : je complète l’histoire, sans toucher à tes comptes d’aujourd’hui." }); return { t: "rien" }; }
    if (memo && (memo !== "courtier" || sens > 0 || plein)) { const x = vers(memo); if (x) return suppose(x); }
    if (cle && sens > 0 && !(B.length && versLaBanque(ligne))) return suppose(ici); if (garder && !B.length) return suppose(vers("neuf"));
  }
  const L = [...(plein && sens < 0 && !g.argent ? ["courtier"] : []), ...B.map((b) => b.id), ...R.map((a) => a.id)]; if (!L.length) return { t: "rien" };
  return L.length === 1 ? suppose(vers(L[0])) : demander("argent", { argents: choix.filter((c) => L.includes(c.id)) });
}
// Fait bouger l'argent de m centimes (signé). quoi, pour le mois : "epargne" (mis de côté), "repris" (repris sur l'épargne), "revenu" ou "charge". Rend des traces, pour pouvoir revenir en arrière.
function bouger(C, src, m, { nom, quoi }) {
  C.argent = ["courtier", "rien", "neuf"].includes(src.t) ? src.t : src.actif ?? src.compte;
  const { E, g, d, jour } = C, lie = [], ref = C.id(), mois = src.t === "banque" ? moisDuCompte(E, src, d) : null; if (src.t === "rien") { C.V.rien = true; return lie; }
  const e = src.t === "courtier" ? especesDe(E, src.cle) : null, neuf = src.t === "neuf" || (src.t === "courtier" && !e); let x = src.t === "courtier" ? e || especesNeuves(C, src.ligne) : src.t === "neuf" ? compteNeuf(C, src.qui) : src.actif ? trouver(E, src.actif) : null;
  if (x) {
    // Le même compte dans le mois : c'est là que l'argent bouge, la ligne suit (possede.js).
    // Le mois en cours n'est pas préparé : la ligne et le dernier mois rempli bougent ensemble.
    const auMois = mois && src.cle === jour.slice(0, 7); if (mois && !auMois && nb(src.solde) !== null) x.valeur = src.solde;
    if (nb(g.solde) !== null && LIQUIDE.has(x.classe)) { x = remplacer(E, { ...valoriser(x, g.solde, d), vu: d }); if (mois) poserSolde(E, src.compte, g.solde, jour, src.cle); } const ecrit = x.compte ? "" : x.vu || x.maj; C.V.argent.push(x.id);
    if (auMois) { if (m < 0 && (nb(src.solde) ?? 0) + m < 0 && nb(g.solde) === null) demander("solde", { argents: C.choix, possede: src.solde || 0, compte: { id: x.id, nom: x.nom } }); }
    else if (ecrit > d && LIQUIDE.has(x.classe)) C.alertes.push({ cle: "deja-compte", texte: `Tu as noté le montant de « ${x.nom} » le ${leJour(ecrit)}, après cette opération : elle y est déjà, je n’y touche pas.` });
    else if (m < 0 && (x.valeur || 0) + m < 0) demander("solde", { argents: C.choix, possede: x.valeur || 0, compte: { id: x.id, nom: x.nom } });
    else if (liquide(x)) { x.valeur = (x.valeur || 0) + m; lie.push({ t: "actif", id: x.id, m, le: jour, ...(neuf || C.garde?.has(x.id) ? { cree: true } : {}) }); }
    else { const i = C.id(), r = ajouterOp(x, { id: i, d, t: m > 0 ? "achat" : "vente", montant: Math.abs(m) }, { jour }); if (!r.ok) refuser(r.erreur); remplacer(E, r.a); lie.push({ t: "op", actif: x.id, op: i }); }
  }
  if (mois) lie.push(...noterMois(C, mois, src.compte, Math.abs(m), { ref, nom, quoi })); return lie;
}
// La même somme dans le mois. soldeLe : le jour où ce solde a été recopié ; plus tard que le mouvement, il le contient déjà.
function noterMois(C, m, compte, v, { ref, nom, quoi }) {
  const { d, E } = C, dehors = m.cle !== d.slice(0, 7), c = m.comptes.find((y) => y.id === compte), etat = nb(c?.solde) === null ? (m.genere ? "passe" : "inclus") : c.soldeLe > d ? "inclus" : "passe", cle = m.cle; C.V.mois = true;
  // Déjà lu sur un relevé : l'argent a quitté ce compte, ou y est revenu. On relie, on ne le compte pas une deuxième fois.
  const vers = { epargne: "versements", repris: "revenus" }[quoi], vu = vers && dejaAuReleve(E, m, vers, v, d); if (vu) { C.V.mois = false; C.alertes.push({ cle: "au-releve", texte: `Ce virement est déjà sur ton relevé du ${leJour(vu.date || `${cle}-${String(vu.jour).padStart(2, "0")}`)} : ton compte ne bouge pas une deuxième fois.` }); return [{ t: "releve", cle, liste: vers, id: vu.id }]; }
  if (quoi === "epargne") { m.versements.push({ id: ref, montant: v, date: d, nom, compte, ...(dehors ? { le: d } : {}), ...(etat === "inclus" ? { inclus: true } : {}) }); return [{ t: "mois", cle, liste: "versements", id: ref }]; }
  // Une ligne attendue ce mois-ci, du même montant et du même genre : elle est arrivée, on ne l'ajoute pas une deuxième fois.
  const liste = quoi === "charge" ? "charges" : "revenus", mots = plat(nom).split(" ").filter((w) => w.length > 3), genre = quoi === "charge" ? /credit|pret|emprunt|mensualite/ : C.V.genre, L = quoi === "repris" || dehors ? [] : m[liste].filter((y) => !y.repris && Math.abs((y.montant || 0) - v) <= Math.max(100, v * 0.02) && (mots.some((w) => plat(y.nom).split(" ").includes(w)) || genre?.test(plat(y.nom))));
  const attendu = L.find((y) => !estPassee(y)); if (attendu) { const avant = attendu.etat ?? null; attendu.etat = etat; return [{ t: "marque", cle, liste, id: attendu.id, avant }]; } if (L.length) return [];
  m[liste].push({ id: ref, nom, icone: quoi === "repris" ? "piggy-bank" : quoi === "charge" ? "receipt" : "banknote", montant: v, compte, jour: dehors ? +finDuMois(m.cle).slice(8) : +d.slice(8), etat, unefois: true, ...(dehors ? { le: d } : {}), ...(quoi === "repris" ? { repris: true } : {}) }); return [{ t: "mois", cle, liste, id: ref }];
}
// Garde sur le mouvement où l'argent est allé, et retient la réponse pour la prochaine fois.
function lier(C, a, idOp, lie, sens = 0) {
  const { E, g } = C, o = trouver(E, a.id)?.ops?.find((y) => y.id === idOp); if (o && lie.length) o.lie = [...(o.lie || []), ...lie]; if (a.id === C.V.actif) C.V.op ??= idOp;
  if (sens && interne(a) && g.argent && !["rien", "compte"].includes(g.argent) && !g.remplace) contratOuvrir(C, a)[sens > 0 ? "vente" : "achat"] = g.argent;
}

// --- quantité, prix, montant -----------------------------------------------------------------------------
// Le dernier prix connu à cette date, et s'il est assez frais pour servir sans demander.
function prixConnu(C, a) {
  const p = positions({ ...C.E, actifs: [a] }, { vue: "biens", cours: C.cours })[0], x = p?.points.filter(([d]) => d <= C.d).at(-1); if (!(x?.[1] > 0)) return null;
  return { prix: x[1], jour: x[0], frais: ecart(x[0], C.d) <= (classeDe(a).groupe === "crypto" ? 2 : 7) };
}
const enBref = (C, x, plus = {}) => ({ type: C.g.type, q: x.q ?? null, prix: x.prix ?? null, montant: x.montant ?? null, gain: null, prixDu: x.prixDu || null, date: C.d, ...plus });
function chiffrer(C, a, vente) {
  const { g } = C, e = etatDe(a), vierge = !aParts(a) && !a.valeur && !a.ops?.length;
  if (!aParts(a) && !(vierge && (nb(g.quantite) > 0 || nb(g.prix) > 0))) {
    let montant = nb(g.montant) ?? (g.part ? Math.round(e.valeur * g.part) : null); if (!montant) demander("montant");
    if (vente && classeDe(a).financier && montant > e.valeur) { if (montant <= e.valeur * 1.005) montant = e.valeur; else demander("depasse", { possede: e.valeur, operation: enBref(C, { montant }) }); }
    return { q: null, prix: null, montant, prixDu: null };
  }
  let q = g.part ? (g.part >= 1 ? e.q : net10(e.q * g.part)) : nb(g.quantite), prix = nb(g.prix), montant = nb(g.montant), prixDu = C.prixDu || null; const deduite = q === null;
  if ([q, prix, montant].filter((x) => x !== null).length < 2) {
    if (q === null && montant === null) demander(vente ? "quantite" : "montant"); const c = prixConnu(C, a), dernierPrix = c ? { prix: c.prix, jour: c.jour } : null; if (!c?.frais) demander("prix", { dernierPrix, possede: e.q || 0 }); prix = c.prix; prixDu = c.jour;
  }
  let cout = 0; ({ q, prix, montant, frais: cout } = chiffrerOp({ q, prix, montant }, [], vente)); if (deduite && q) q = +q.toFixed(8); if (!(q > 0)) demander("quantite");
  if (vente && (q > e.q || (deduite && q > e.q * 0.995))) { if (q <= e.q * 1.005) q = e.q; else demander("depasse", { possede: e.q || 0, operation: enBref(C, { q, prix, montant, prixDu }), dernierPrix: prixDu ? { prix, jour: prixDu } : null }); }
  if (cout > q * prix * 0.2) C.alertes.push({ cle: "frais", texte: `Avec cette quantité et ce prix, il y aurait ${eur(cout)} de frais.` });
  if (!prixDu && prixLoin(a, prix, C.d)) C.alertes.push({ cle: "prix-loin", texte: `Ce prix est très loin du dernier que je connais (${eur(Math.round(a.prix))} le ${leJour(a.maj)}). Je le garde pour cette opération, sans changer le prix de la ligne.` });
  return { q, prix, montant, prixDu };
}
function noter(C, a, t, x, plus = {}) { // écrit le mouvement sur la ligne
  const { E, g, d, jour } = C, i = C.meme || C.id(), deja = opsDe(a).some((o) => !o.initial && o.t === t && o.d === d && (o.src || null) === (plus.src || null) && (!o.nom || !plus.nom || plat(o.nom) === plat(plus.nom)) && (x.q ? Math.abs((o.q || 0) - x.q) < 1e-9 : o.montant === x.montant)); if (deja && !g.remplace) C.alertes.push({ cle: "doublon", texte: `Tu as déjà noté la même opération le ${leJour(d)} sur « ${a.nom} ». C’est bien une deuxième ?` });
  const r = ajouterOp(a, { id: i, d, t, q: x.q, prix: x.prix, montant: x.montant, ...plus }, { jour, prix: !x.prixDu }); if (!r.ok) refuser(r.erreur); C.meme = null; remplacer(E, r.a.maj ? r.a : { ...r.a, maj: d }); return i;
}
const gainPris = (E, a, i) => { const x = trouver(E, a.id); return gainsVentes(opsDe(x), aParts(x))[i] ?? null; };
const soldeMax = (E, a) => { const p = aParts(a) ? null : plafondDe(a, E.actifs, premier(E)); return p?.sur === "solde" ? p : null; }; // un livret est unique par personne : ses autres lignes comptent
function enDouble(C, a) {
  const { E } = C, e = enveloppeDe(a), k = cleDe(E, a); if (!["pea", "cto", "assurance-vie", "per"].includes(e) || entier(a) || a.classe === "especes-titres" || !E.actifs.some((x) => x.id !== a.id && entier(x) && x.valeur > 0 && cleDe(E, x) === k)) return;
  C.alertes.push({ cle: "global-et-detail", texte: `Ton ${NOMS[e]} est déjà noté en un seul montant : ajouter ses lignes compterait le même argent deux fois.` });
}

// --- les gestes ------------------------------------------------------------------------------------------------
function vente(C) {
  const { E, g } = C, a = ligneDe(C), c = classeDe(a); if (c.dette) refuser("Un crédit ne se vend pas : dis-moi ce que tu as remboursé."); if (!aParts(a) && (c.groupe === "disponible" || a.classe === "especes-titres" || entier(a))) return retrait(C);
  const crypto = c.groupe === "crypto", paye = crypto && g.contre === "paiement", x = chiffrer(C, a, true); C.V.actif = a.id; C.V.paye = paye;
  const src = paye ? { t: "rien" } : trouverArgent(C, { montant: x.montant, ligne: a, sens: 1, garder: true }), i = noter(C, a, "vente", x, { ...(crypto && ["paiement", "non"].includes(g.contre) ? { contre: g.contre } : {}), ...(g.globale ? { globale: g.globale } : {}), ...(x.q === null && nb(g.cout) !== null ? { cout: g.cout } : {}), ...(x.q === null && nb(g.reste) !== null ? { reste: g.reste } : {}) }), dehors = FERMEES.includes(enveloppeDe(a)) && ["banque", "actif", "neuf"].includes(src.t), trace = dehors ? impotRetrait(C, a, x.montant, x.montant) : [], recu = (C.sorti = dehors) ? arrivee(C, src, x.montant) : x.montant, lie = [...bouger(C, src, recu, { nom: `Vente ${a.nom}`, quoi: "repris" }), ...trace];
  if (FERMEES.includes(enveloppeDe(a))) { if (recu < x.montant) trouver(E, a.id).ops.find((y) => y.id === i).arrive = recu; } // vendu, et sorti de l'enveloppe d'un coup
  else { const du = impotDuBien(C, a, i, x.montant); if (du) C.impot = du; }
  C.note = i; lier(C, a, i, lie, 1); C.op = enBref(C, x, { type: "vente", gain: gainPris(E, a, i) });
}
// Tout ce qui n'est pas un titre : { montant, note }, ou undefined quand il n'y a rien à en dire. La fiche, le jour de la vente, et Pépite, des mois plus tard, disent la même chose.
function impotDuBien(C, a, i, montant) {
  const c = classeDe(a); if (c.groupe === "metaux" && !auTitres(a)) return { montant: part(montant, FISCAL.metauxTaxe.valeur), note: `Taxe de ${taux(FISCAL.metauxTaxe.valeur)} du prix de vente.` };
  if (a.classe === "residence") return { montant: 0, note: "La vente de ta résidence principale n’est pas imposée." }; if (c.groupe === "immobilier") return impotBien(C, a, i);
  if (["crowdfunding-immo", "crowdlending", "obligations-non-cotees"].includes(a.classe)) return { montant: 0, note: "L’argent prêté qui revient n’est pas taxé. Tes intérêts le sont quand ils te sont versés : en général, la plateforme retient déjà l’impôt." };
  if (["droits", "creance"].includes(a.classe) || c.groupe === "projets") return ["creance", "pret-proche"].includes(a.classe) ? undefined : { montant: null, note: "Je ne le calcule pas pour ce type de bien." }; // de l'argent prêté qui revient n'est pas un gain
  return c.groupe === "objets" ? impotObjet(C, a, i, montant) : undefined;
}
// Un or papier (certificat, fonds coté) est un titre, même rangé avec les métaux : l'impôt est sur le gain, pas sur le prix.
const auTitres = (a) => enveloppeDe(a) === "cto" || (a.classe === "or-papier" && enveloppeDe(a) === "metaux");
/** Les biens et objets vendus dans l'année, hors titres et crypto : [{ actif, nom, d, montant, impot: { montant, note } }], et les enveloppes où quelque chose a été vendu (PEA, assurance vie…). */
export function ventesBiens(E, annee) {
  const de = (a) => opsDe(a).filter((o) => o.t === "vente" && o.d?.startsWith(String(annee)) && o.montant > 0);
  const biens = E.actifs.flatMap((a) => (FERMEES.includes(enveloppeDe(a)) || classeDe(a).dette ? [] : de(a).map((o) => ({ actif: a.id, nom: a.nom || classeDe(a).nom, d: o.d, montant: o.montant, impot: impotDuBien({ E, d: o.d }, { ...a, ops: a.ops.filter((y) => y !== o) }, o.id, o.montant) })).filter((x) => x.impot))).sort((x, y) => (x.d < y.d ? 1 : -1));
  return { biens, enveloppes: [...new Set(E.actifs.filter((a) => FERMEES.includes(enveloppeDe(a)) && classeDe(a).financier && de(a).length).map((a) => NOMS[enveloppeDe(a)]))] };
}
const PRECIEUX = new Set(["montre", "bijoux", "art", "collection"]), MEUBLE = new Set(["vin", "moto", "bateau", "mode", "musique"]);
// Un objet : rien à payer jusqu'au seuil. Au-dessus, 6,5 % du prix pour un objet précieux, ou l'impôt sur le gain pour les autres, avec la date et le prix d'achat.
function impotObjet(C, a, i, montant) {
  const F = FISCAL.objetsSeuil, seuil = eur(F.valeur * 100); if (a.classe === "voiture") return { montant: 0, note: "La vente de ta voiture n’est pas imposée, sauf si c’est une voiture de collection." };
  if (montant <= F.valeur * 100) return { montant: 0, note: `Rien à payer jusqu’à ${seuil}.` }; if (["meubles", "materiel"].includes(a.classe)) return { montant: 0, note: "Un bien d’usage courant n’est pas imposé quand tu le revends." };
  const genre = PRECIEUX.has(a.classe) ? "precieux" : MEUBLE.has(a.classe) ? "meuble" : null, g = gainDuBien(C, a, i), ans = achatsDe(C, a).ans; if (!genre) return { montant: null, note: `Vendu plus de ${seuil} : il peut y avoir un impôt, selon l’objet.`, lien: F.source };
  const x = venteObjet({ prix: montant, achat: g === null ? null : montant - g, ans, genre }); if (x.impot === null) return { montant: null, note: `${SANS}ton prix et ta date d’achat.`, completer: { quoi: ["cout"] }, lien: F.source };
  return genre === "precieux" ? { montant: x.impot, note: `Taxe de 6,5 % du prix, retenue au moment de la vente.${x.reel !== null && x.reel < x.impot ? ` Avec une facture datée, l’impôt sur le gain donnerait ${eur(x.reel)}.` : ""}`, lien: F.source } : { montant: x.impot, note: x.impot ? "Sur ton gain, avec 5 % de moins par an après la deuxième année." : "Pas de gain imposable : rien à payer.", lien: F.source };
}
// Le gain d'un bien vendu, et ses achats. La même lecture pour un logement, des parts et un objet.
function gainDuBien(C, a, i) {
  const x = trouver(C.E, a.id), e = etatDe(x), entiere = !aParts(x) && !x.valeur, avant = entiere ? etatDe(a).encaisse : null; return aParts(x) || nb(opsDe(x).find((o) => o.id === i)?.cout) !== null ? gainPris(C.E, a, i) : entiere && e.mise !== null && e.encaisse !== null ? e.encaisse - (avant || 0) : null;
}
function achatsDe(C, a) { const L = opsDe(trouver(C.E, a.id)).filter((o) => o.t === "achat"), dates = L.map((o) => o.d).filter(Boolean).sort(); return { L, d: L.length && dates.length === L.length ? dates[0] : null, ans: L.length && dates.length === L.length ? anneesPleines(dates[0], C.d) : null }; }
// Un logement, un terrain ou des parts de SCPI. Sans gain, rien à payer. Avec un gain, l'impôt baisse avec les années.
function impotBien(C, a, i) {
  const x = trouver(C.E, a.id), F = FISCAL.plusValueImmobiliere.valeur, entiere = !aParts(x) && !x.valeur, gain = gainDuBien(C, a, i), societe = ["scpi", "sci"].includes(a.classe), o = opsDe(x).find((y) => y.id === i), prix = o?.montant || 0;
  if (["nue-propriete", "viager", "foret"].includes(a.classe)) return { montant: null, note: "Une règle à part : je ne la calcule pas. Demande-la à ton notaire." };
  if (gain === null) return aParts(x) || entiere ? { montant: null, note: `${SANS}ton prix d’achat.`, completer: { quoi: ["cout"] } } : { montant: null, note: `${SANS}le prix d’achat de la part vendue.` };
  if (gain <= 0) return { montant: 0, note: gain ? `Vendu ${eur(-gain)} de moins que ton prix d’achat : rien à payer.` : "Vendu au prix d’achat : rien à payer." }; if (["opci", "fractionne"].includes(a.classe)) return { montant: part(gain, FISCAL.pfu.valeur), note: `${taux(FISCAL.pfu.valeur)} de ton gain de ${eur(gain)}, comme des titres.` };
  const { ans } = achatsDe(C, a); if (ans === null) return { montant: null, note: `Tu gagnes ${eur(gain)}. ${SANS}ta date d’achat.${societe ? "" : " Ton notaire fait le calcul exact et retient l’impôt à la vente."}`, completer: { quoi: ["cout"] } }; if (ans >= F.exonerationSociaux) return { montant: 0, note: `Acheté il y a plus de ${F.exonerationSociaux} ans : le gain n’est plus imposé.` };
  const lots = societe && o?.q > 0 ? lotsRestants(opsDe(x).filter((y) => y.id !== i && !(y.t === "vente" && y.d > o.d))) : null, r = lots ? venteParts({ lots, prix, q: o.q, jour: C.d }) : venteImmo({ prix, achat: prix - gain, ans, societe, bati: a.classe !== "terrain" });
  if (r.petit) return { montant: 0, note: "Rien à payer pour une vente de 15 000 € ou moins." };
  return { montant: r.total, note: `Tu gagnes ${eur(gain)}, ${ans >= 6 ? `et l’impôt baisse avec tes ${ans} ans de détention` : "et l’impôt baisse à partir de la sixième année"}. ${societe ? "La société qui gère tes parts" : "Ton notaire"} fait le calcul exact${societe ? "." : `, avec tes vrais frais et travaux : ici, ${ans > 5 ? "les forfaits de 7,5 % et 15 %" : "le forfait de 7,5 % de frais"}.`}` };
}
// De l'argent venu d'ailleurs compte dans le total versé de l'enveloppe, s'il est connu.
function entree(C, a, src, m) {
  const { E, g } = C, e = enveloppeDe(a), lie = []; if (!FERMEES.includes(e) || src.t === "courtier") return lie; const v = nb(g.verse) ?? nb(contratDe(E, cleDe(E, a))?.verse);
  if (v !== null) { const x = contratOuvrir(C, a); x.verse = v + m; lie.push({ t: "contrat", id: x.id, verse: m }); }
  if (e === "pea" && a.classe !== "pea-pme") { // sans total noté, ce qu'ont coûté les lignes donne une idée
    const max = FISCAL.peaPlafond.valeur * 100, V = v !== null ? { verse: v + m } : versePea(E.actifs, E.contrats, a.qui || premier(E), premier(E)), place = Math.max(0, max - (V.verse - m)); if (V.verse > max) C.alertes.push({ cle: "plafond", place, texte: `${V.estime ? "D’après ce que tu as noté, tu" : "Tu"} ${place ? `peux encore verser ${eur(place)} sur ton PEA, pas ${eur(m)}` : "ne peux plus rien verser sur ton PEA"} : le plafond est de ${eur(max)} de versements.` });
  }
  if (g.ouverture) contratOuvrir(C, a).ouverture = g.ouverture; if (e !== "per") return lie;
  const tranche = nb(g.tranche) ?? nb(contratDe(E, cleDe(E, a))?.tranche); if (tranche !== null) C.economie = { montant: part(m, tranche), note: `Si tu déduis ce versement, avec une tranche à ${tranche} % et dans la limite de ton plafond.` }; else C.facultatif.push("tranche"); return lie;
}
function achat(C) {
  const a = ligneDe(C), c = classeDe(a); if (c.dette) refuser("Un crédit ne s’achète pas : ajoute-le avec ce qu’il reste à rembourser."); if (!aParts(a) && (c.groupe === "disponible" || a.classe === "especes-titres")) return versement(C);
  const x = chiffrer(C, a, false), neuve = C.V.neuve === a.id; C.V.actif = a.id; enDouble(C, a);
  const src = trouverArgent(C, { montant: x.montant, ligne: a, sens: -1 }), i = noter(C, a, "achat", x), lie = [...(neuve ? [{ t: "cree" }] : []), ...bouger(C, src, -x.montant, { nom: a.nom, quoi: c.financier ? "epargne" : "charge" }), ...entree(C, a, src, x.montant)]; lier(C, a, i, lie, -1); C.op = enBref(C, x, { type: "achat" });
}
// Le portefeuille visé, quand la personne parle de son PEA et pas d'une ligne : son montant global, ou ses espèces.
function visee(C, creer) {
  const { E, g } = C; if (!g.portefeuille) return ligneDe(C); const libre = typeof g.portefeuille === "object" ? { classe: "autre", ...g.portefeuille } : null, k = libre ? cleDe(E, libre) : g.portefeuille, L = E.actifs.filter((a) => cleDe(E, a) === k && !classeDe(a).dette); if (!L.length && !libre) demander("actif");
  return (L.length === 1 && entier(L[0]) && !aParts(L[0]) && L[0]) || especesDe(E, k) || (creer ? especesNeuves(C, L[0] || libre) : refuser("Il n’y a pas d’espèces en attente sur ce portefeuille : il faut d’abord noter une vente."));
}
function versement(C) {
  const { E } = C, a = visee(C, true), c = classeDe(a); if (c.dette) return credit(C); if (aParts(a) || (!c.financier && !a.valeur) || (nb(C.g.quantite) > 0 && !a.valeur)) { C.g.actif = a.id; return achat(C); } if (!c.financier) refuser("La valeur d’un bien s’estime : mets-la à jour dans sa fiche.");
  const x = chiffrer(C, a, false), P = soldeMax(E, a), max = P?.legal, neuve = C.V.neuve === a.id, quoi = { nom: a.nom, quoi: "epargne" }; C.V.actif = a.id; enDouble(C, a);
  if (P && x.montant > P.place) C.alertes.push({ cle: "plafond", place: P.place, texte: P.place ? `Le plafond est de ${eur(max)} : tu peux encore y mettre ${eur(P.place)}, pas ${eur(x.montant)}.` : `Ton ${P.nom} est déjà au plafond de ${eur(max)} : la banque refusera ce versement.` });
  const src = trouverArgent(C, { montant: x.montant, sens: -1, sauf: a.id }); C.op = enBref(C, x, { type: "versement" });
  if (liquide(a)) { a.valeur = (a.valeur || 0) + x.montant; a.maj ??= C.d; bouger(C, src, -x.montant, quoi); entree(C, a, src, x.montant); return; }
  const i = noter(C, a, "achat", x); lier(C, a, i, [...(neuve ? [{ t: "cree" }] : []), ...bouger(C, src, -x.montant, quoi), ...entree(C, a, src, x.montant)]);
}
function retrait(C) {
  const { E } = C, a = visee(C, false), c = classeDe(a); if (c.dette) refuser("On ne retire pas d’argent d’un crédit."); if (aParts(a) || !c.financier) { C.g.actif = a.id; return vente(C); }
  const x = chiffrer(C, a, true); C.V.actif = a.id; const src = trouverArgent(C, { montant: x.montant, sens: 1, sauf: a.id, garder: true }), trace = FERMEES.includes(enveloppeDe(a)) ? impotRetrait(C, a, x.montant) : SALARIALE.has(a.classe) ? impotSalarial(C, a, x.montant) : [], quoi = { nom: `Retrait ${a.nom}`, quoi: "repris" }, recu = arrivee(C, src, x.montant); C.op = enBref(C, x, { type: "retrait" });
  if (liquide(a)) { a.valeur -= x.montant; bouger(C, src, recu, quoi); return; } const i = noter(C, a, "vente", x, { arrive: recu, ...(nb(C.g.cout) !== null ? { cout: C.g.cout } : C.sortie && entier(a) && nb(etatDe(a).cout) !== null ? { cout: C.sortie.cout, pro: true } : {}) }); C.note = i; lier(C, a, i, [...bouger(C, src, recu, quoi), ...trace]); C.op.gain = gainPris(E, a, i);
}
// Ce qui arrive vraiment sur le compte : l'assureur, la banque ou le gestionnaire garde l'impôt au passage. La personne peut écrire la vraie somme (g.arrive).
function arrivee(C, src, m) {
  if (src.t === "rien") return m; const dit = nb(C.g.arrive), garde = dit !== null && dit <= m ? m - dit : Math.min(m, C.retenu || 0); C.garde_ = garde; C.arrive = m - garde;
  if (garde && C.impot) C.impot.note += dit !== null && dit <= m ? ` Tu as reçu ${eur(m - garde)} : ${eur(garde)} ont été gardés au passage.` : ` Je compte ${eur(garde)} gardés au moment du retrait, comme d’habitude${C.impot.montant !== null && garde > C.impot.montant ? " : la différence t’est rendue l’année d’après" : ""}.`; return m - garde;
}
const SALARIALE = new Set(["pee", "perco"]);
function impotSalarial(C, a, m) {
  const e = etatDe(a), y = nb(e.cout) === null ? null : sortieSalariale({ retrait: m, valeur: e.valeur, verse: e.cout }); if (!y) { C.impot = { montant: null, note: "Je ne peux pas le calculer : il me manque ce que tu y as versé.", completer: { quoi: ["cout"] } }; return []; }
  C.sortie = partRetrait(m, e.valeur, e.cout); C.retenu = y.sociaux; C.impot = { montant: y.sociaux, note: y.gain ? `Dans ce retrait, il y a ${eur(y.gain)} de gain : seulement les prélèvements sociaux.` : "Pas de gain dans ce retrait : rien à payer." }; return [];
}
/** Les gains déjà sortis des assurances vie dans l'année, pour l'abattement : les retraits notés sur les lignes, et ceux que seul le contrat a gardés. */
export function rachatsDe(E, annee, gens = null) {
  const an = String(annee), un = premier(E), vus = new Set(); let t = 0;
  for (const a of E.actifs) if (enveloppeDe(a) === "assurance-vie" && !classeDe(a).dette && (!gens || gens.includes(a.qui || un))) { const G = a.ops?.length ? gainsVentes(opsDe(a), aParts(a)) : {}; for (const o of a.ops || []) { const l = o.lie?.find((y) => y.t === "contrat"); if (l?.retrait) vus.add(l.retrait); if (o.t === "vente" && o.d?.startsWith(an) && (l || entier(a))) t += Math.max(0, l ? (o.montant || 0) + l.verse : nb(G[o.id]) ?? 0); } }
  for (const c of contratsDe(E)) if (c.enveloppe === "assurance-vie" && (!gens || gens.includes(c.qui || un))) for (const r of Array.isArray(c.retraits) ? c.retraits : []) if (!vus.has(r.id) && r.d?.startsWith(an)) t += nb(r.gain) || 0; return t;
}
// Ce que coûte l'argent sorti d'un PEA, d'une assurance vie ou d'un PER. Il faut la date d'ouverture et le total versé : sans eux, aucun chiffre. deja : ce que la vente vient de retirer des lignes.
function impotRetrait(C, a, m, deja = 0) {
  const { E, g, d } = C, k = cleDe(E, a), e = enveloppeDe(a), L = E.actifs.filter((x) => cleDe(E, x) === k && !classeDe(x).dette), c = contratDe(E, k), valeur = somme(L, (x) => etatDe(x).valeur) + deja, dire = (montant, note, quoi) => { C.impot = { montant, note, ...(quoi ? { completer: { quoi } } : {}) }; return []; };
  const verse = nb(g.verse) ?? nb(c?.verse) ?? (!deja && L.length && L.every((x) => !aParts(x) && nb(etatDe(x).cout) !== null) ? somme(L, (x) => etatDe(x).cout) : null), seule = ligneSeule(E, k), ouverture = g.ouverture || c?.ouverture || (seule && ouvertLe(seule)) || null, ans = ouverture ? (Date.parse(d) - Date.parse(ouverture)) / (365.25 * JOUR) : null, tranche = nb(g.tranche) ?? nb(c?.tranche);
  const S = deja ? null : partRetrait(m, valeur, verse); C.sortie = S; // la part de gain du retrait : la même que celle notée sur la ligne
  const mur = ans !== null ? ans >= (e === "pea" ? FISCAL.peaDuree.valeur : 8) : typeof c?.mur === "boolean" && !g.ouverture ? c.mur : null, jeune = e === "pea" && mur === false; if (jeune) C.alertes.push({ cle: "pea-jeune", texte: "Ton PEA a moins de 5 ans : en sortir de l’argent peut le fermer. Vérifie avec ton courtier avant." });
  const F = [mur === null && e !== "per" && ["ouverture", `la date d’ouverture ${e === "pea" ? "du PEA" : "du contrat"}`], verse === null && ["verse", "le total que tu y as versé"], e === "per" && tranche === null && ["tranche", "ta tranche d’impôt"]].filter(Boolean); if (F.length) { C.facultatif.push(...F.map(([q]) => q)); return dire(null, `Je ne peux pas le calculer : il me manque ${F.map(([, t]) => t).join(" et ")}.`, F.map(([q]) => q)); }
  const P = S || partRetrait(m, valeur, verse) || { cout: m, gain: 0 }, gain = Math.max(0, P.gain), tete = `Dans ce retrait, il y a ${eur(gain)} de gain`, euros = valeur > 0 ? Math.min(gain, Math.round((somme(L.filter((y) => y.classe === "fonds-euros"), (y) => Math.max(0, etatDe(y).latent || 0)) * m) / valeur)) : 0, x = contratOuvrir(C, a), r = { id: C.id(), d, montant: m, gain };
  if (jeune) { const y = retraitPea({ retrait: m, valeur, verse, mur: false }); dire(y.impot + y.sociaux, `Avant ${FISCAL.peaDuree.valeur} ans, un retrait ferme le plan : tout son gain, ${eur(y.taxe)}, est taxé à ${taux(FISCAL.pfu.valeur)}. Il existe des exceptions, comme un licenciement.`); }
  else if (e === "pea") dire((C.retenu = retraitPea({ retrait: m, valeur, verse, mur: true }).sociaux), `${tete}. Ton PEA a plus de 5 ans : seulement les prélèvements sociaux.`);
  else if (e === "per") C.retenu = part(gain, FISCAL.pfu.valeur), dire(part(m - gain, tranche) + part(gain, FISCAL.pfu.valeur), `${tete}. Le reste est taxé à ta tranche de ${tranche} %, si tu l’avais déduit.`);
  else if (!mur) { const [y] = rachatsAssurance([{ gain, euros, mur: false }], 0); dire((C.retenu = y.impot + y.sociaux), `${tete}. Le contrat a moins de 8 ans.`); }
  else { // après 8 ans, un abattement par an, commun à tous les contrats du foyer
    const T = FISCAL.assuranceVieApres8Ans.valeur, foyer = nb(g.foyer) ?? nb(c?.foyer) ?? (profilDe(E).situation ? (profilDe(E).joint ? 2 : 1) : null), pris = rachatsDe(E, d.slice(0, 4)), libre = Math.max(0, abattementAssurance(foyer === 2) - pris), taxe = Math.max(0, gain - libre);
    const qui = a.qui || premier(E), autres = somme(contratsDe(E).filter((y) => y !== c && y.enveloppe === "assurance-vie" && (y.qui || premier(E)) === qui), (y) => nb(y.verse) || 0), [y] = rachatsAssurance([{ gain, euros, mur: true, part75: Math.min(1, (T.jusqua * 100) / Math.max(1, verse + autres)) }], libre), trop = verse + autres > T.jusqua * 100;
    if (!foyer && taxe) C.facultatif.push("foyer"); if (g.foyer) x.foyer = g.foyer; C.abattement = [libre, libre - gain + taxe]; C.retenu = y.sociaux + part(gain, T.taux); // l’assureur prend 7,5 % sans regarder l’abattement
    dire(y.impot + y.sociaux, `${tete}. ${taxe ? `${eur(taxe)} dépassent l’abattement de l’année${foyer === 2 ? " d’un couple" : foyer ? "" : ", compté pour une personne seule"}.${trop ? ` Au-delà de ${eur(T.jusqua * 100)} versés, une partie du gain est à ${taux(T.audela)}.` : ""}` : "Il tient dans l’abattement de l’année : restent les prélèvements sociaux."}`, !foyer && taxe ? ["foyer"] : null);
  }
  x.verse = Math.max(0, verse - P.cout); if (ouverture) x.ouverture = ouverture; if (e === "per") x.tranche = tranche; if (e === "assurance-vie") x.retraits = [...(x.retraits || []), r]; return [{ t: "contrat", id: x.id, verse: x.verse - verse, retrait: r.id }];
}
function echange(C) {
  const { E, g } = C, a = ligneDe(C); if (!g.contre || g.contre === a.id) demander("contre"); const x = chiffrer(C, a, true), b = ligneDe(C, g.contre), neuve = C.V.neuve === b.id, parts = aParts(b) || (!b.valeur && classeDe(b).saisie === "quantite"); C.V.actif = a.id; C.V.contre = b.id; if (classeDe(b).dette) refuser("On n’échange pas contre un crédit.");
  let q = parts ? nb(g.recu) : null, prixDu = null; if (parts && !(q > 0)) { const c = prixConnu(C, b); if (!c?.frais) demander("recu", { operation: enBref(C, x), dernierPrix: c ? { prix: c.prix, jour: c.jour } : null }); q = +(x.montant / c.prix).toFixed(8); prixDu = c.jour; }
  const i = noter(C, a, "vente", x, { contre: "echange", ...(g.globale ? { globale: g.globale } : {}) }), j = noter(C, b, "achat", { q, prix: null, montant: x.montant, prixDu }, { contre: "echange" });
  lier(C, a, i, [{ t: "op", actif: b.id, op: j }]); lier(C, b, j, [...(neuve ? [{ t: "cree" }] : []), { t: "op", actif: a.id, op: i }]); C.op = enBref(C, x, { type: "echange", gain: gainPris(E, a, i), recu: q });
}
// Un revenu garde ce qu'on en sait : la SCPI d'un contrat (src), son nom, le nombre de parts, l'impôt déjà retenu.
const DITS = ["src", "nom", "parts", "impot"];
function revenu(C) {
  const { g } = C, a = ligneDe(C), c = classeDe(a), dedans = interetsDedans(a), loyer = c.groupe === "immobilier" && !["scpi", "opci"].includes(a.classe); if (c.dette) refuser("Un crédit ne rapporte rien."); if (LIQUIDE.has(a.classe)) refuser("Un revenu arrivé sur un compte se note dans ton mois."); if (!(g.montant > 0)) demander("montant");
  if (nb(g.impot) >= g.montant) refuser("L’impôt retenu est plus grand que le dividende."); const x = { montant: g.montant }, touche = g.montant - (nb(g.impot) > 0 ? g.impot : 0), neuve = C.V.neuve === a.id, src = dedans ? null : trouverArgent(C, { montant: touche, ligne: a, sens: 1 }); C.V.actif = a.id; C.V.genre = loyer ? /\bloyers?\b/ : /\b(dividendes?|coupons?)\b/;
  const i = noter(C, a, "revenu", x, Object.fromEntries(DITS.filter((k) => g[k]).map((k) => [k, g[k]]))); C.note = i; lier(C, a, i, [...(neuve ? [{ t: "cree" }] : []), ...(src ? bouger(C, src, touche, { nom: g.nom ? `Dividende ${g.nom}` : `${loyer ? "Loyer" : remunere(a) ? "Intérêts" : "Revenu"} ${a.nom}`, quoi: "revenu" }) : [])]); C.V.op ??= i; C.op = enBref(C, x, { type: "revenu" });
}
function frais(C) { // pris dans le contrat, sinon sur les espèces du portefeuille, sinon sur le compte choisi
  const { E, g } = C, a = ligneDe(C), c = classeDe(a); if (c.dette) refuser("Les frais d’un crédit se notent dans tes charges."); if (!(g.montant > 0)) demander("montant"); const x = { montant: g.montant }, dedans = !aParts(a) && c.financier; C.V.actif = a.id;
  const e = interne(a) ? especesDe(E, cleDe(E, a)) : null; if (!dedans && !g.argent && interne(a)) g.argent = (e?.valeur || 0) >= g.montant ? "courtier" : "rien"; const src = dedans ? null : trouverArgent(C, { montant: g.montant, ligne: a, sens: -1 });
  const i = noter(C, a, "frais", x); if (src) lier(C, a, i, bouger(C, src, -g.montant, { nom: `Frais ${a.nom}`, quoi: "charge" })); C.V.op ??= i; C.op = enBref(C, x, { type: "frais" });
}
// Le même titre, dans deux enveloppes, a le même prix.
// Sans code pour les reconnaître, deux « Or » peuvent être une pièce et un gramme : des prix trop loin l'un de l'autre ne se partagent pas.
const memeUnite = (a, x) => ["bitcoin", "ethereum"].includes(a.classe) || !(a.prix > 0 && x.prix > 0) || Math.max(a.prix, x.prix) / Math.min(a.prix, x.prix) < 2;
export const jumelles = (E, a) => E.actifs.filter((x) => x === a || (aParts(x) && etatDe(x).q > 0 && (cleRef(a.ref) && cleRef(x.ref) ? cleRef(a.ref) === cleRef(x.ref) : x.classe === a.classe && plat(x.nom) === plat(a.nom) && memeUnite(a, x))));
// Le dernier montant était une erreur de frappe : on réécrit l'histoire, sans gain ni perte.
function corrige(E, a, v, d) { const y = corrigerValeur(a, v, d); remplacer(E, y.a); corrigerHisto(E, y.des, y.dif); }
function prix(C) {
  const { E, g, d } = C, a = ligneDe(C), e = etatDe(a); C.V.actif = a.id;
  if (aParts(a)) {
    const p = nb(g.prix) ?? (nb(g.montant) !== null && e.q > 0 ? g.montant / e.q : null); if (!(p > 0)) demander("prix"); if (a.prix > 0 && Math.abs(p / a.prix - 1) > 0.6) C.alertes.push({ cle: "prix-loin", texte: `C’est bien ${p > a.prix ? "plus haut" : "plus bas"} que le dernier prix (${eur(Math.round(a.prix))}${a.maj ? ` le ${leJour(a.maj)}` : ""}). C’est le prix d’une seule part ?` });
    for (const x of jumelles(E, a)) { C.V.lignes.push(x.id); if (g.quoi === "erreur") { corrige(E, x, p, d); remplacer(E, retenir(x, trouver(E, x.id), d)); continue; } if (!x.maj || d >= x.maj) remplacer(E, caler(x, p, d)); else x.suivi = [...(x.suivi || []).filter(([j]) => j !== d), [d, p]].sort((m, n) => (m[0] < n[0] ? -1 : 1)); }
    C.op = enBref(C, { prix: p }); return;
  }
  const v = nb(g.montant) ?? nb(g.prix); if (v === null) demander("montant"); if (a.maj && d < a.maj) refuser(`Un montant plus récent est déjà noté, le ${leJour(a.maj)}.`); if (g.quoi === "erreur") { corrige(E, a, v, d); C.op = enBref(C, { montant: Math.round(v) }, { quoi: "erreur" }); return; }
  const juge = classeDe(a).dette ? "gain" : g.quoi || verserOuGagner(a, v, d); if (juge === "demander") demander("quoi", { dif: Math.round(v) - (a.valeur || 0) });
  const r = changerValeur(a, v, juge, C.id(), d); if (!r.ok) refuser(r.erreur); remplacer(E, { ...r.a, bon: d }); C.op = enBref(C, { montant: Math.round(v) }, { quoi: juge });
}
// Une mensualité paie d'abord les intérêts. anticipe : tout rembourse le capital. reste : le nouveau reste dû, lu chez la banque.
function credit(C) {
  const { g } = C, a = ligneDe(C); if (!classeDe(a).dette) refuser("Cette ligne n’est pas un crédit."); const du = a.valeur || 0, paye = nb(g.montant) ?? nb(a.mensualite), reste = nb(g.reste); C.V.actif = a.id; if (!du) refuser("Ce crédit est déjà remboursé."); if (!(paye > 0)) demander("montant");
  if (!g.anticipe && moisCompte(a, C.d.slice(0, 7))) refuser(`La mensualité ${deMois(C.d)} est déjà comptée. Pour une somme en plus, choisis « Une somme en plus ».`);
  if (g.anticipe && paye > du * 1.005) demander("depasse", { possede: du }); if (reste > du) refuser("Ce reste à payer est plus grand que le précédent.");
  const p = g.anticipe ? { interets: 0, reste: Math.max(0, du - paye) } : reste !== null ? { interets: Math.max(0, paye - (du - reste)), reste } : partCapital(du, paye, tauxDe(g.taux ?? a.taux, a), nb(g.assurance) ?? nb(a.assurance) ?? 0) || (C.auPlus = true, { interets: 0, reste: Math.max(0, du - paye) }); if (nb(g.taux) !== null) a.taux = g.taux;
  const sorti = p.reste ? paye : Math.min(paye, du + p.interets), src = trouverArgent(C, { montant: sorti, sens: -1, epargne: !!g.anticipe }); a.valeur = p.reste; a.maj = C.d; const cle = C.d.slice(0, 7), id = `${cle}-${C.id()}`;
  a.paye = [...(a.paye || []), { id, cle, capital: du - p.reste, ...(g.anticipe ? { plus: true } : { main: true }) }].slice(-36); bouger(C, src, -sorti, { nom: a.nom, quoi: g.anticipe ? "epargne" : "charge" });
  if (!p.reste) C.alertes.push({ cle: "credit-fini", texte: "Ce crédit est fini, bravo. Pense à retirer sa mensualité de tes charges." }); C.interets = p.interets;
  if (C.auPlus) C.alertes.push({ cle: "au-plus", texte: "Je ne connais pas le taux : je compte toute la somme en remboursement. Tu as donc remboursé au plus ce montant. Le vrai reste à payer est sur ton échéancier." }); C.op = enBref(C, { montant: sorti }, { interets: p.interets, capital: du - p.reste });
}

// --- revenir en arrière ---------------------------------------------------------------------------------------
function delier(C, l, vus) {
  const { E, V } = C, m = l.cle && E.mois?.[l.cle];
  if (l.t === "op") enlever(C, l.actif, l.op, vus);
  else if (l.t === "actif") {
    const x = trouver(E, l.id); if (!x) return; V.argent.push(x.id); if (x.vu > l.le) return void C.alertes.push({ cle: "deja-compte", texte: `Tu as réécrit le montant de « ${x.nom} » depuis : je ne le change pas.` });
    x.valeur = Math.max(0, (x.valeur || 0) - l.m); if (l.cree && !x.valeur) { if (C.g.type === "corriger") (C.garde ??= new Set()).add(x.id); else E.actifs = E.actifs.filter((y) => y !== x); }
  } else if (l.t === "mois" && m) { m[l.liste] = m[l.liste].filter((x) => x.id !== l.id); V.mois = true; }
  else if (l.t === "marque" && m) { const x = m[l.liste].find((y) => y.id === l.id); if (x) { x.etat = l.avant; V.mois = true; } }
  else if (l.t === "contrat") { const c = contratsDe(E).find((y) => y.id === l.id); if (!c) return; if (nb(c.verse) !== null) c.verse = Math.max(0, c.verse - l.verse); if (l.retrait) c.retraits = (c.retraits || []).filter((r) => r.id !== l.retrait); }
}
function enlever(C, idActif, idOp, vus = new Set()) {
  const { E, g } = C, o = trouver(E, idActif)?.ops?.find((x) => x.id === idOp); if (!o || vus.has(idOp)) return; vus.add(idOp); for (const l of o.lie || []) delier(C, l, vus);
  const r = retirerOp(trouver(E, idActif), idOp, { suite: g.type === "corriger" }); if (!r.ok) refuser(r.erreur); remplacer(E, r.a);
  if (o.lie?.some((l) => l.t === "cree") && !r.a.ops?.length && g.type !== "corriger") E.actifs = E.actifs.filter((x) => x.id !== idActif);
}
const mouvement = (C) => { const a = ligneDe(C), o = a.ops?.find((x) => x.id === C.g.op); if (!o) refuser("Ce mouvement n’existe plus."); C.V.actif = a.id; return [a, o]; };
function supprimer(C) { const [a, o] = mouvement(C); C.V.rien = !o.lie?.length && o.t !== "revenu"; C.d = o.d || C.jour; enlever(C, a.id, o.id); C.op = enBref(C, o); }
// Corriger, c'est retirer puis renoter : ce que la personne n'a pas redit ne change pas.
function corriger(C) {
  const { E, g } = C, [a, o] = mouvement(C); if (o.initial) refuser("L’achat de départ se corrige dans sa fiche."); const L = o.lie || [], jumeau = o.contre === "echange" ? L.find((l) => l.t === "op") : null, dit = (k) => nb(g[k]) !== null;
  if (jumeau && o.t === "achat") { C.g = { ...g, actif: jumeau.actif, op: jumeau.op, recu: g.quantite ?? g.recu ?? o.q, quantite: null, prix: null }; return corriger(C); } // l'autre côté d'un échange
  const parts = aParts(a), n = ["quantite", "prix", "montant"].filter(dit).length, f0 = Math.max(0, fraisOp(o) || 0), total = (q, prix) => (f0 && nb(q) !== null && nb(prix) !== null ? Math.round(q * prix) + (o.t === "vente" ? -f0 : f0) : null), x = !parts ? { quantite: null, prix: null, montant: g.montant ?? o.montant } : n > 1 ? { quantite: g.quantite, prix: g.prix, montant: g.montant } : dit("montant") ? { quantite: null, prix: o.prix, montant: g.montant } : dit("prix") ? { quantite: o.q, prix: g.prix, montant: total(o.q, g.prix) } : dit("quantite") ? { quantite: g.quantite, prix: o.prix, montant: total(g.quantite, o.prix) } : { quantite: o.q, prix: f0 ? o.prix : null, montant: o.montant };
  const la = L.find((l) => l.t === "actif" || (l.t === "op" && !jumeau)), autre = la && trouver(E, la.id || la.actif), auMois = L.find((l) => l.t === "mois"), compte = auMois && E.mois?.[auMois.cle]?.[auMois.liste].find((y) => y.id === auMois.id)?.compte, argent = autre ? (autre.classe === "especes-titres" && interne(a) && cleDe(E, autre) === cleDe(E, a) ? "courtier" : autre.id) : compte ?? "rien", recue = jumeau && trouver(E, jumeau.actif)?.ops?.find((y) => y.id === jumeau.op);
  const type = jumeau ? "echange" : !parts && classeDe(a).financier && ["achat", "vente"].includes(o.t) ? { achat: "versement", vente: "retrait" }[o.t] : o.t, cree = L.some((l) => l.t === "cree"); if (o.seul && !dit("prix")) C.prixDu = o.d; enlever(C, a.id, o.id); if (!L.length && /^v/.test(o.id)) C.meme = o.id; /* coché dans le plan : la case doit toujours retrouver son versement */ if (cree) C.V.neuve = a.id; else if (recue?.lie?.some((l) => l.t === "cree")) C.V.neuve = jumeau.actif;
  if (type === "revenu") for (const k of DITS) g[k] = k in g ? g[k] : o[k] ?? null; const ailleurs = type === "revenu" && g.vers && g.vers !== a.id ? g.vers : null; if (ailleurs) { C.V.neuve = null; if (cree && !trouver(E, a.id)?.ops?.length) E.actifs = E.actifs.filter((y) => y.id !== a.id); }
  C.d = g.date || o.d || C.jour; C.g = { ...g, ...x, part: null, type, actif: ailleurs || a.id, remplace: true, argent: g.argent || argent, contre: jumeau ? jumeau.actif : o.contre, globale: o.globale, cout: g.cout ?? (o.pro ? null : o.cout) ?? null, arrive: "arrive" in g ? g.arrive : dit("montant") && g.montant !== o.montant ? null : o.arrive ?? o.montant, reste: g.reste ?? o.reste ?? null, ...(jumeau ? { recu: g.recu ?? recue?.q } : {}) }; C.V.type = type; C.V.argent = []; GESTES[type](C); C.op.corrige = o.id; if (C.garde) E.actifs = E.actifs.filter((y) => !C.garde.has(y.id) || y.valeur);
}

// --- avant, après ------------------------------------------------------------------------------------------------
// L'impôt de l'année sur le compte-titres d'une personne : les gains après les pertes de l'année, puis les dividendes. impot null : un prix d'achat manque (sans : les lignes concernées).
export function impotTitres(E, annee, qui) {
  let gains = 0, dividendes = 0, ventes = 0, retenu = 0; const manque = new Map(), an = String(annee);
  for (const a of E.actifs) if (auTitres(a) && classeDe(a).financier && !entier(a) && a.classe !== "especes-titres" && (a.qui || premier(E)) === qui) {
    const ops = opsDe(a), G = gainsVentes(ops, aParts(a));
    for (const o of ops) if (o.d?.startsWith(an)) { if (o.t === "revenu") { dividendes += o.montant || 0; retenu += nb(o.impot) || 0; } else if (o.t === "vente") { ventes += o.montant || 0; if (nb(G[o.id]) === null) manque.set(a.id, a.nom); else gains += G[o.id]; } }
  }
  return { gains, dividendes, ventes, manque: [...manque.values()], sans: [...manque.keys()], impot: manque.size ? null : part(Math.max(0, gains), FISCAL.pfu.valeur) + Math.max(0, part(dividendes, FISCAL.pfu.valeur) - retenu), retenu };
}
/** Mes ventes et mon impôt de l'année, titres et crypto ensemble. qui null : tout le foyer, chaque personne comptée à part pour les titres.
 * -> { annee, titres: { ventes, gains, dividendes, impot, manque: [noms], sans: [ids], liste: [{ actif, op, nom, d, montant, gain, type }] }, crypto: { ventes, gain, impot, etat, seuil, manque }, impot, loyers: [{ qui, loyers, reel, charges, notes, impot }], annees }.
 * Tout en centimes. Un impot null veut dire qu'il manque une information : manque et sans disent laquelle. impot additionne titres et crypto, jamais les loyers, qui s'ajoutent à part. */
export function impotAnnee(E, annee = null, { qui = null, jour = jourDe(), cours = null } = {}) {
  annee ??= +jour.slice(0, 4); const un = premier(E), gens = qui ? [qui] : [...new Set([...(E.personnes || []).map((p) => p.id), ...E.actifs.filter((a) => !classeDe(a).dette).map((a) => a.qui || un)])], T = gens.map((q) => impotTitres(E, annee, q)), k = compteur(E, { annee, qui, jour, cours }), vide = (L) => (L.some((x) => x.impot === null) ? null : somme(L, (x) => x.impot));
  const cto = E.actifs.filter((a) => auTitres(a) && classeDe(a).financier && !entier(a) && a.classe !== "especes-titres" && (!qui || (a.qui || un) === qui)), locations = E.actifs.filter((a) => a.classe === "locatif" && (!qui || (a.qui || un) === qui));
  const liste = cto.flatMap((a) => { const ops = opsDe(a), G = gainsVentes(ops, aParts(a)); return ops.filter((o) => ["vente", "revenu"].includes(o.t) && o.d?.startsWith(String(annee))).map((o) => ({ actif: a.id, op: o.id, nom: o.nom || a.nom || classeDe(a).nom, d: o.d, montant: o.montant || 0, gain: o.t === "vente" ? nb(G[o.id]) : null, type: o.t })); }).sort((x, y) => (x.d < y.d ? 1 : -1));
  const titres = { ventes: somme(T, (x) => x.ventes), gains: somme(T, (x) => x.gains), dividendes: somme(T, (x) => x.dividendes), retenu: somme(T, (x) => x.retenu), impot: vide(T), manque: T.flatMap((x) => x.manque), sans: T.flatMap((x) => x.sans), liste }, x = k.estimation, crypto = { ventes: k.total, gain: x ? x.gain : null, impot: x ? x.impot : 0, etat: k.etat, seuil: k.seuil, manque: x?.manque || [] };
  const loyers = gens.map((q) => ({ qui: q, ...impotLoyers(E, annee, q) })).filter((y) => y.loyers), ans = [...cto, ...locations].flatMap((a) => opsDe(a).filter((o) => (o.t === "vente" && a.classe !== "locatif") || o.t === "revenu").map((o) => +(o.d || "").slice(0, 4))).filter(Boolean);
  return { annee, titres, crypto, impot: titres.impot === null || crypto.impot === null ? null : titres.impot + crypto.impot, loyers, annees: [...new Set([...k.annees, ...ans])].sort((a, b) => b - a) };
}
// Location vide : les prélèvements sociaux sur les loyers de l'année. Au régime simple, après l'abattement. Au-dessus du plafond, il faut les charges réelles, que seule la personne connaît : null sans elles.
const chargesLues = (E) => (Array.isArray(E.fiscal?.charges) ? E.fiscal.charges : []).filter((c) => c && nb(c.montant) !== null), chargesDites = (E, annee, qui) => chargesLues(E).find((c) => c.annee === annee && c.qui === qui)?.montant ?? null; // une liste : une clé « 2026|p1 » ne survivrait pas à une sauvegarde
/** Ce qui se loue vide : un meublé et une location à la nuit suivent une autre règle. */
export const loueVide = (a) => ["locatif", "parking", "commerce", "terrain"].includes(a.classe) && !["meuble", "tourisme"].includes(a.loue);
/** plus : des loyers pas encore notés, attendus d'après leur rythme. */
export function impotLoyers(E, annee, qui = premier(E), plus = 0) {
  const F = FISCAL.microFoncier.valeur, ops = E.actifs.filter((a) => loueVide(a) && (a.qui || premier(E)) === qui).flatMap((a) => opsDe(a)).filter((o) => o.d?.startsWith(String(annee))), x = somme(ops.filter((o) => o.t === "revenu"), (o) => o.montant) + plus, notes = somme(ops.filter((o) => o.t === "frais"), (o) => o.montant), reel = x > F.plafond * 100, charges = chargesDites(E, annee, qui), S = FISCAL.prelevementsSociauxReduits.valeur;
  return { loyers: x, reel, charges, notes, impot: !reel ? Math.round((x * (100 - F.abattement) * S) / 1e4) : charges === null ? null : part(Math.max(0, x - charges), S) };
}
/** Les charges réelles d'une année de loyers. montant null : les oublier. */
export function noterCharges(E, annee, qui, montant) {
  const q = qui || premier(E), F = E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}, autres = chargesLues(E).filter((c) => c.annee !== annee || c.qui !== q), v = nb(montant); E.fiscal = { ...F, charges: v !== null && v >= 0 ? [...autres, { annee, qui: q, montant: Math.round(v) }] : autres };
}
// Un logement ou une ligne sans prix d'achat : la personne le donne après coup, même si la vente est déjà notée. -> vrai si c'est écrit.
export function noterAchat(E, idActif, { cout, date } = {}) {
  const a = trouver(E, idActif), O = a ? opsDe(a).filter((o) => o.t === "achat") : [], o = O.find((x) => nb(x.montant) === null) || O[0]; if (!a || !(nb(cout) > 0)) return false;
  if (!o && !aParts(a)) { a.cout = Math.round(cout); if (date) a.depuis = date; return true; } if (!o) return false;
  const r = modifierOp(a, o.id, { montant: Math.round(cout), ...(o.q ? { prix: cout / o.q } : {}), ...(date ? { d: date } : {}) }); if (r.ok) remplacer(E, r.a); return r.ok;
}

// --- les informations d'une enveloppe ------------------------------------------------------------------------------
// La cible : un actif (son id), ou la clé d'un portefeuille (clePortefeuille).
const cleCible = (E, { actif, portefeuille }) => portefeuille || (trouver(E, actif) ? cleDe(E, trouver(E, actif)) : null);
/** Ce que la personne a dit d'un PEA, d'une assurance vie ou d'un PER : { cle, enveloppe, ouverture, verse, foyer, tranche }, chaque information inconnue vaut null. null : ce n'est pas une de ces enveloppes. */
export function contratPour(E, cible) {
  const cle = cleCible(E, cible), enveloppe = cle?.split("|")[0]; if (!FERMEES.includes(enveloppe)) return null; const c = contratDe(E, cle), l = ligneSeule(E, cle), date = jourOk(c?.ouverture) || (l ? ouvertLe(l) : null), verse = nb(c?.verse) ?? (l ? nb(etatDe(l).cout) : null);
  // Plusieurs lignes, chacune avec sa date et ce qu'elle a coûté, et jamais rien de vendu : leur total est une proposition, à confirmer. Un arbitrage à l'intérieur du contrat compterait deux fois.
  const S = date && verse !== null ? [] : E.actifs.filter((a) => cleDe(E, a) === cle && !classeDe(a).dette), P = S.length > 1 && S.every((a) => nb(etatDe(a).cout) > 0 && ouvertLe(a) && !(a.ops || []).some((o) => o.t === "vente")) ? { ouverture: S.map(ouvertLe).sort()[0], verse: somme(S, (a) => etatDe(a).cout) } : null;
  const plusVieille = date ? null : E.actifs.filter((a) => cleDe(E, a) === cle && !classeDe(a).dette).map(ouvertLe).filter(Boolean).sort()[0] || null;
  return { cle, enveloppe, ouverture: date, verse, ...(P ? { propose: P } : {}), ...(plusVieille ? { ligneLe: plusVieille } : {}), ...(nb(c?.verse) === null && verse !== null ? { deLaLigne: true } : {}), foyer: [1, 2].includes(c?.foyer) ? c.foyer : null, tranche: nb(c?.tranche), mur: !date && typeof c?.mur === "boolean" ? c.mur : null };
}
/** Une seule ligne d'un contrat sans prix d'achat, et le total versé du contrat est noté : ce qui reste est à elle. Proposé, jamais écrit tout seul. null dès qu'une vente ou un autre prix manquant brouille le compte. */
export function resteDuContrat(E, idActif) {
  const a = E.actifs.find((x) => x.id === idActif), c = a && contratPour(E, { actif: idActif }); if (!c || c.deLaLigne || !(c.verse > 0)) return null; const D = E.actifs.filter((x) => x.id !== idActif && cleDe(E, x) === c.cle && !classeDe(x).dette);
  if ([a, ...D].some((x) => (x.ops || []).some((o) => o.t === "vente")) || D.some((x) => nb(etatDe(x).cout) === null)) return null; const r = c.verse - somme(D, (x) => etatDe(x).cout); return r > 0 ? r : null;
}
/** Note la date d'ouverture, le total versé (centimes), le foyer (1 ou 2) et la tranche d'impôt (en %) d'une enveloppe. mur : à défaut de date, « plus de 5 ans » pour un PEA, « plus de 8 ans » pour une assurance vie. Une clé absente ne change rien, null efface. -> { ok, erreur, contrat }. À appeler dans maj(). */
export function noterContrat(E, { actif = null, portefeuille = null, ouverture, verse, foyer, tranche, mur }, { jour = jourDe(), id = idNeuf, sans = null } = {}) {
  const avant = contratPour(E, { actif, portefeuille }), non = (erreur) => ({ ok: false, erreur, contrat: avant }); if (!avant) return non("Ces informations servent pour un PEA, une assurance vie ou un PER.");
  if (ouverture && (!/^\d{4}-\d\d-\d\d$/.test(ouverture) || Number.isNaN(Date.parse(ouverture)) || ouverture > jour)) return non("Cette date n’est pas encore passée, ou elle n’existe pas."); if (nb(verse) < 0) return non("Un montant négatif ne se note pas ici.");
  if (avant.enveloppe === "pea") { const max = E.actifs.some((x) => x.classe === "pea-pme" && cleDe(E, x) === avant.cle) ? FISCAL.peaPmePlafondTotal.valeur : FISCAL.peaPlafond.valeur; if (verse > max * 100) return non(`Sur un PEA, tu ne peux pas verser plus de ${eur(max * 100)}.`); if (ouverture && ouverture < "1992-09-01") return non("Le PEA existe depuis septembre 1992 : vérifie la date."); } else if (ouverture && ouverture < "1930-01-01") return non("Cette date est trop ancienne : vérifie-la.");
  if (foyer && ![1, 2].includes(foyer)) return non("Dis-moi si tu déclares seul ou à deux."); if (nb(tranche) !== null && !FISCAL.baremeRevenus2025.valeur.some((t) => t.taux === tranche)) return non("Cette tranche d’impôt n’existe pas.");
  const a = E.actifs.find((x) => !classeDe(x).dette && cleDe(E, x) === avant.cle) || (([enveloppe, plateforme, qui]) => ({ classe: "autre", enveloppe, plateforme, qui }))(avant.cle.split("|")), c = contratOuvrir({ E, id }, a);
  for (const [k, v] of Object.entries({ ouverture, verse, foyer, tranche })) if (v !== undefined) { if (v === null || v === "") delete c[k]; else c[k] = k === "verse" ? Math.round(v) : v; }
  const l = ligneSeule(E, avant.cle); // la ligne du contrat dit la même chose que sa fiche : une seule saisie
  if (l) { let x = l; if (nb(verse) !== null) x = verser(x, Math.round(verse), { sans }); if (ouverture && !(x.ops || []).some((o) => !o.initial && o.d < ouverture)) x = dater(x, ouverture); if (x !== l) remplacer(E, x); }
  if (typeof mur === "boolean") { c.mur = mur; c.murLe = jour; } if (mur === null || c.ouverture) { delete c.mur; delete c.murLe; }
  if (!["ouverture", "verse", "foyer", "tranche", "vente", "achat", "frais", "mur"].some((k) => c[k] !== undefined) && !c.retraits?.length) E.contrats = E.contrats.filter((x) => x !== c); return { ok: true, erreur: "", contrat: contratPour(E, { portefeuille: avant.cle }) };
}
// Le bilan du mois, comme l'appli le montre : ni matelas ni gel dans le parcours Budget.
const moisVu = (E, cle) => { const m = E.mois?.[cle] && sansApres(E.mois[cle]); if (!m?.genere) return null; const o = { personnes: E.personnes, partage: E.reglages?.partage, dca: E.parcours === "patrimoine" && cle >= cleMois() ? dcaGele(E, m) : null }; return E.parcours === "budget" ? bilan({ ...m, matelas: null, gel: null }, o) : prudent(bilan(m, o), m, { suite: E.mois[decaler(cle, 1)] }); };
const PLUS_TARD = "À prévoir l’an prochain, je ne retire rien.", SANS = "Je ne peux pas le calculer : il me manque ";

const PROPRES = ["gain", "encaisse", "revenus", "place"]; // ces lignes parlent d'un seul placement : « de » dit lequel
function raconter(E0, E1, C) {
  const { V, op, jour, d } = C, L = [], fin = [], annee = +d.slice(0, 4), a0 = trouver(E0, V.actif), a1 = trouver(E1, V.actif), a = a1 || a0, e0 = a0 && etatDe(a0), e1 = a1 && etatDe(a1), c = classeDe(a), env = enveloppeDe(a), qui = a.qui || premier(E1), parts = aParts(a), vendu = ["vente", "echange", "supprimer", "corriger"].includes(V.type) || op?.type === "vente", val = (e) => (!e || e.inconnue ? null : e.valeur);
  const mettre = (cle, nom, avant, apres, { unite = "eur", note = "", estime = false, fixe = false, ou = L, completer = null, lien = null, garde = false } = {}) => { if (avant !== apres || fixe) ou.push({ cle, nom, ...(PROPRES.includes(cle) ? { de: { id: a.id, nom: a.nom || c.nom } } : {}), avant, apres, ecart: avant === null || apres === null ? null : net10(apres - avant), unite, note, estime, ...(garde ? { garde } : {}), ...(lien ? { lien } : {}), ...(completer ? { completer: { actif: a.id, op: C.note ?? null, ...completer } } : {}) }); };
  const incalculable = (nom, note, completer) => mettre("impot", nom, null, null, { note, fixe: true, completer }), IMPOT = C.garde_ ? "Impôt de ce retrait" : "Impôt à prévoir";
  if (c.dette) mettre("du", `Reste à payer, ${a.nom}`, e0?.valeur ?? null, e1?.valeur ?? 0, { note: C.interets ? `${eur(C.interets)} d’intérêts, le reste rembourse le crédit.` : "" });
  else if (parts) mettre("quantite", a.nom, e0 ? e0.q || 0 : null, e1?.q || 0, { unite: "parts" }); else mettre("valeur", a.nom, val(e0), e1 ? val(e1) : 0);
  if (V.contre) { const b0 = trouver(E0, V.contre), b1 = trouver(E1, V.contre), P = aParts(b1), v = (b) => (P ? etatDe(b).q || 0 : etatDe(b).valeur); mettre("recu", b1.nom, b0 ? v(b0) : null, v(b1), { unite: P ? "parts" : "eur" }); }
  if (vendu && parts && op.type === V.type && V.type !== "supprimer" && op.gain === null) mettre("encaisse", "Gain encaissé", null, null, { fixe: true, note: `${SANS}ton prix d’achat.`, completer: { quoi: ["cout"] } });
  else if (vendu && e0 && e1 && (parts || nb(op?.gain) !== null)) mettre("encaisse", e1.encaisse < e0.encaisse && V.type !== "supprimer" ? "Perte encaissée" : "Gain encaissé", e0.encaisse, e1.encaisse, { note: V.type === "echange" ? "Resté dans la ligne reçue." : "" });
  for (const i of new Set(V.argent)) { const x0 = trouver(E0, i), x1 = trouver(E1, i), x = x1 || x0; mettre("argent", x.classe === "especes-titres" && x.plateforme ? `Espèces chez ${x.plateforme}` : x.nom, x0 ? x0.valeur || 0 : null, x1?.valeur || 0); }
  if (!c.dette) mettre("revenus", `Revenus reçus, ${a.nom || c.nom}`, e0?.revenus ?? 0, e1?.revenus ?? 0);
  // L'impôt : une estimation, à prévoir, jamais retirée du patrimoine.
  if (C.impot) mettre("impot", IMPOT, C.impot.montant === null ? null : 0, C.impot.montant, { fixe: true, estime: !!C.impot.montant, note: C.impot.note, completer: C.impot.completer, lien: C.impot.lien, garde: !!C.garde_ });
  else if (c.groupe === "crypto") {
    const o = { annee, jour, cours: C.cours }, k0 = compteur(E0, o), k1 = compteur(E1, o); if (k0.total !== k1.total || vendu) mettre("seuil", `Ventes crypto de ${annee}`, k0.total, k1.total, { fixe: true, note: k1.etat === "depasse" ? `Au-dessus de ${eur(k1.seuil)}, tes gains sont imposables.` : `Rien à payer jusqu’à ${eur(k1.seuil)} de ventes dans l’année.` });
    if (k0.total !== k1.total && (k0.estimation || k1.estimation)) { const i = (k) => (k.estimation ? k.estimation.impot : 0); if (i(k1) === null) incalculable(IMPOT, `${SANS}des prix ou des achats de l’année.`, { quoi: ["ventes"], annee }); else mettre("impot", IMPOT, i(k0), i(k1), { fixe: true, estime: true, note: PLUS_TARD }); }
    else if (V.type === "echange") mettre("impot", IMPOT, 0, 0, { fixe: true, note: "Échanger une crypto contre une autre n’est pas imposé.", ou: fin });
  } else if (auTitres(a) && !entier(a) && a.classe !== "especes-titres" && (vendu || V.type === "revenu")) {
    const i0 = impotTitres(E0, annee, qui), i1 = impotTitres(E1, annee, qui); if (i1.impot === null) incalculable(IMPOT, `${SANS}le prix d’achat de « ${i1.manque[0]} ».`, { quoi: ["cout"], actif: i1.sans[0] });
    else mettre("impot", IMPOT, i0.impot, i1.impot, { fixe: true, estime: !!(i0.impot || i1.impot), note: i1.impot ? PLUS_TARD : i1.gains < 0 ? `Tes pertes de ${annee} se retirent de tes gains, cette année et les ${FISCAL.reportMoinsValues.valeur} suivantes.` : "Rien à prévoir pour l’instant." });
  } else if (FERMEES.includes(env) && !interetsDedans(a) && (vendu || V.type === "revenu")) mettre("impot", IMPOT, 0, 0, { fixe: true, note: `Rien tant que l’argent reste dans ${env === "assurance-vie" ? "l’assurance vie" : `le ${NOMS[env]}`}.`, ou: fin });
  else if (loueVide(a) && (V.type === "revenu" || op?.type === "revenu")) {
    const i0 = impotLoyers(E0, annee, qui), i1 = impotLoyers(E1, annee, qui), nom = "Prélèvements sociaux à prévoir", completer = { quoi: ["charges"], annee, qui }, SUITE = "S’ajoute l’impôt sur le revenu, selon ta tranche.";
    if (i1.impot === null) incalculable(nom, `${SANS}tes charges réelles, au-dessus de ${eur(FISCAL.microFoncier.valeur.plafond * 100)} de loyers par an.`, completer);
    else mettre("impot", nom, i0.impot, i1.impot, { fixe: true, estime: true, note: i1.reel ? `Sur tes loyers de ${annee}, moins ${eur(i1.charges)} de charges réelles. ${SUITE}` : `Pour une location vide au régime simple. ${SUITE}`, completer: i1.reel ? completer : null });
  }
  if (C.economie) mettre("economie", "Impôt en moins", 0, C.economie.montant, { estime: true, note: C.economie.note }); if (C.abattement) mettre("abattement", "Abattement restant cette année", ...C.abattement, { fixe: true });
  const n0 = possede(E0, { jour }).net, n1 = possede(E1, { jour }).net; mettre("net", "Ce que je possède vraiment", n0, n1, { fixe: true, note: C.garde_ ? "Il baisse de l’impôt gardé au passage." : V.paye ? "Tu as dépensé cette crypto." : V.rien ? "Je n’ai noté l’argent sur aucun compte." : n0 === n1 ? (V.type === "revenu" ? "Ce versement était déjà dans le solde noté." : "L’argent a seulement changé de place.") : C.interets && n1 < n0 ? "Seuls les intérêts le font baisser." : "" });
  const m0 = V.mois ? moisVu(E0, jour.slice(0, 7)) : null, m1 = V.mois ? moisVu(E1, jour.slice(0, 7)) : null; if (m0 && m1) { mettre("finMois", "Fin de mois", m0.finApres, m1.finApres); if (E1.parcours !== "budget") mettre("epargne", "Reste à mettre de côté", m0.resteAPlacer, m1.resteAPlacer); }
  if (V.lignes.length > 1) for (const i of V.lignes) { const x = trouver(E1, i); mettre("valeur", NOMS[enveloppeDe(x)] ? `${x.nom}, ${NOMS[enveloppeDe(x)]}` : x.nom, etatDe(trouver(E0, i)).valeur, etatDe(x).valeur); } else if (parts) mettre("valeur", `Valeur de ${a.nom}`, val(e0), e1 ? val(e1) : 0);
  if (!c.dette && e0 && e1 && e1.latent !== null && (e1.q > 0 || !parts)) mettre("gain", e1.latent < 0 ? "Perte en cours" : "Gain en cours", e0.latent, e1.latent); L.push(...fin);
  const S1 = a1 && soldeMax(E1, a1), max = S1 ? S1.max : env === "pea" ? FISCAL.peaPlafond.valeur * 100 : null, plein = (E, e) => (env === "pea" ? nb(contratDe(E, cleDe(E, a))?.verse) : e?.valeur || 0), p0 = plein(E0, e0) ?? nb(C.g.verse), p1 = plein(E1, e1); if (max && op && ["versement", "retrait", "achat"].includes(op.type) && p0 !== null && p1 !== null && (env !== "pea" || p1 > p0)) mettre("place", "Place avant le plafond", Math.max(0, max - p0), Math.max(0, max - p1));
  if (V.type === "prix") { const R = ["valeur", "gain", "net"], r = (l) => (R.indexOf(l.cle) + 9) % 9; L.sort((x, y) => r(x) - r(y)); } return L;
}

// Une vente ou un retrait d'un coup d'œil : brut, impôt, net, et ce qui est déjà revenu de la mise. impot et net valent null quand il manque quelque chose. -> null si l'opération n'en est pas une.
function venteDe(E0, E1, C, L) {
  const { V, op, d } = C; if (!op || !["vente", "retrait"].includes(V.type) || V.contre || !(op.montant > 0)) return null; const l = L.find((x) => x.cle === "impot"), x = trouver(E1, V.actif) || trouver(E0, V.actif); if (!x || classeDe(x).dette) return null;
  const s = trouver(E1, V.actif) ? etatDe(trouver(E1, V.actif)) : null, g = L.find((y) => y.cle === "encaisse"), impot = !l ? 0 : nb(l.apres) === null ? null : Math.max(0, l.apres - (l.avant || 0)), brut = op.montant, gain = nb(op.gain) ?? (g && nb(g.apres) !== null ? g.apres - (g.avant || 0) : null);
  return { nom: x.nom, brut, gain, impot, net: impot === null ? null : brut - impot, annee: +d.slice(0, 4), an: l && l.apres > 0 && l.avant ? l.apres : null, dedans: FERMEES.includes(enveloppeDe(x)) && V.type === "vente" && !entier(x) && !C.sorti ? enveloppeDe(x) : null, retrait: V.type === "retrait", mise: s?.investi > 0 ? s.investi : null, recupere: s?.rendu || 0, completer: l?.completer || null, pf: cleDe(E1, x), crypto: classeDe(x).groupe === "crypto" };
}
// La même carte pour un geste du mois : f(E) fait le changement (une charge, un salaire, une dépense). mois : les mois qui ont bougé.
export function comparer(E, f, { jour = jourDe() } = {}) {
  const F = copie(E), cochees = mensualitesCochees(F); f(F); suivreCredits(F, cochees, jour); const L = [], k = E.mois?.[E.courant] ? E.courant : jour.slice(0, 7), m0 = E.mois?.[k], m1 = F.mois?.[k], b0 = moisVu(E, k), b1 = moisVu(F, k), mettre = (cle, nom, avant, apres, note = "") => { if (avant !== apres) L.push({ cle, nom, avant, apres, ecart: avant === null ? null : apres - avant, unite: "eur", note, estime: false }); };
  const total = (m, l, v = (x) => x.montant) => somme(m[l], v), fixe = (m, l) => somme(m[l].filter((x) => !x.unefois), (x) => x.suite?.champs?.montant ?? x.montant), sorti = (m) => total(m, "depenses", depense); // le même « déjà dépensé » que la page : une dépense d’avant le budget n’y compte pas
  if (m0 && m1) {
    mettre("charges", "Tes charges du mois", total(m0, "charges"), total(m1, "charges")); mettre("revenusMois", "Tes revenus du mois", total(m0, "revenus"), total(m1, "revenus")); mettre("budgets", "Tes budgets du mois", total(m0, "depenses", prevuVu), total(m1, "depenses", prevuVu)); mettre("depense", "Déjà dépensé", sorti(m0), sorti(m1));
    if (b0 && b1) { mettre("finMois", "Fin de mois", b0.finApres, b1.finApres); if (E.parcours !== "budget") mettre("epargne", "Reste à mettre de côté", b0.resteAPlacer, b1.resteAPlacer); }
    // Seules les charges se disent sur un an : elles tombent tous les mois. Un salaire, une prime ou une aide ne se multiplient pas par douze.
    const an = 12 * (fixe(m0, "charges") - fixe(m1, "charges")); if (an && total(m0, "revenus") === total(m1, "revenus")) mettre("an", an > 0 ? "En plus sur un an" : "En moins sur un an", null, Math.abs(an));
  }
  mettre("net", E.parcours !== "patrimoine" && !E.actifs?.length && !F.actifs?.length ? "Sur tes comptes" : "Ce que je possède vraiment", possede(E, { jour }).net, possede(F, { jour }).net); return { lignes: L, mois: Object.keys({ ...E.mois, ...F.mois }).filter((x) => JSON.stringify(E.mois?.[x]) !== JSON.stringify(F.mois?.[x])).sort(), appliquer: f };
}
