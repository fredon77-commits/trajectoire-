// « Ma déclaration » : quatre étapes, des papiers à la signature. Le site prépare un brouillon, la personne relit, déclare et signe elle-même.
import { E, maj, photo, auj, id, parcours } from "../etat.js";
import { ailleurs } from "../services/ailleurs.js";
import * as IA from "../services/ia.js";
import { copier, copierVite } from "../services/fichiers.js";
import { CASES, lireImpot, lireReponse } from "../calculs/lire-impot.js";
import { garderLus, oublierLu, papiersDe } from "../calculs/lus-impot.js";
import { demandeMontants, demandeRelecture, lignesEnvoyees, leFoyer } from "../calculs/demande-declaration.js";
import { anneesVues } from "../calculs/declaration.js";
import { noterRevenu } from "../calculs/revenus-impot.js";
import { foyers, profilDe } from "../calculs/profil.js";
import { OUVRIR } from "../contenu/impots.js";
import { h, ico, eur, agir, aller, faire, rendre, vibrer, dire, secouer, ouvrir, fermer, feuille, bouton, montant, segments, lire, pluie } from "../ui.js";
import { autreIA, pucesIA, retenirIA } from "./autres-ia.js";
import { importPermis } from "./importer.js";
import { sansIA, selon } from "../sans-ia.js";

const simple = () => parcours() !== "patrimoine", EXEMPLE = () => (simple() ? "7DB = 120,50" : "2DC = 120,50");
const D = { docs: [], cours: null, part: 0, arret: null, mode: "relire", dit: "", pense: false, colle: "", rate: "", an: null, foyer: null };
let page = null; /** impots.js donne de quoi connaître l'année ouverte : () => ({ Y, L, nom }). */ export const brancherPage = (f) => { page = f; };
const SORTES = { banque: "Document fiscal", paie: "Bulletin de paie", declaration: "Ta déclaration en ligne", avis: "Avis d’impôt", autre: "Document", ia: "Trouvé par ton IA" };
const etape = (n, titre, dit, fait, corps) => `<section class="de-etape ${fait ? "ok" : ""}" data-k="de-${n}"><header><i aria-hidden="true">${fait ? ico("check", 18) : n}</i><div><h2>${titre}</h2>${dit ? `<small>${dit}</small>` : ""}</div></header>${corps}</section>`;

/** Le corps de l'onglet. cases : le HTML de la liste des cases ; vues, total : l'avancement. */
export function vueDeclaration({ Y, L, nom, cases, vues, faite }) {
  const an = Y.annee, P = papiersDe(E, Y.foyer, an, Y, { nom, simple: simple() }), faits = P.filter((x) => x.fait).length, utile = P.filter((x) => x.id !== "enligne"), manque = L.filter((x) => x.montant === null && CASES[x.c] && !["2BH", "2CG", "2CK", "3VZ"].includes(x.c)).length, ecarts = L.filter((x) => x.ecart || x.enLigne).length;
  return `<div class="de-etapes">${faite ? `<p class="aide">${ico("info", 16)} <span>La déclaration des revenus de ${an} est passée. Cette page reste utile pour comparer avec ce que tu as déclaré.</span></p>` : ""}
  ${etape(1, "Tes papiers", `${faits} sur ${P.length}`, utile.length > 0 && utile.every((x) => x.fait), `<div class="de-papiers">${P.map((x) => `<div class="de-papier ${x.fait ? "ok" : ""}">${x.fait ? ico("circle-check", 22) : ico(x.icone, 22)}<span><b>${h(x.titre)}</b><small>${x.fait ? "C’est noté" : selon(x.voir, x.voir.replace("Une capture de chaque page", "Chaque page, enregistrée en PDF,"))}</small></span></div>`).join("")}</div>
  ${D.cours ? `<div class="de-lit" role="status">${ico("loader-circle", 20)}<span>Lecture automatique, ${Math.round(D.part * 100)} %</span>${bouton("Arrêter", "de-stop", { cl: "creux" })}</div>` : `<label class="btn plein large">${ico("file-up", 20)}<span>Lire mes papiers</span><input class="lecteur" type="file" multiple accept="${sansIA() ? "" : "image/*,"}application/pdf" data-c="de-fichiers" aria-label="Choisir mes papiers"></label>`}
  <p class="aide">${ico("lock", 16)} <span>${selon("PDF, photos ou captures, plusieurs à la fois.", "Des PDF, plusieurs à la fois.")} Ils sont lus sur cet appareil, puis oubliés. Seuls les montants que tu valides sont gardés.</span></p>${selon(`<button class="lien" data-a="de-ia" data-v="trouver">${ico("wand-sparkles", 18)} Demander plutôt à mon IA</button>`)}`)}
  ${etape(2, "Ton brouillon", L.length ? `${vues} sur ${L.length} vérifiées${ecarts ? `, ${ecarts > 1 ? `${ecarts} écarts à regarder` : "un écart à regarder"}` : manque ? `, ${manque} à compléter` : ""}` : "", L.length > 0 && vues === L.length, cases)}
  ${!sansIA() && L.some((x) => x.montant !== null) ? etape(3, "Relecture par ton IA", "Un dernier regard, avant de déclarer", !!E.vus.relue?.[an], `${bouton("Faire relire mon brouillon", "de-ia", { cl: "creux", icone: "message-circle", d: { v: "relire" } })}<p class="aide">${ico("info", 16)} <span>Tu vois les montants avant qu’ils partent. Rien ne part sans ton accord.</span></p>`) : ""}
  ${etape(sansIA() ? 3 : 4, "Déclarer et signer", "C’est toi qui valides", false, `${L.length ? bouton("Copier toute ma feuille", "im-tout", { cl: "creux", icone: "copy" }) : ""}${ailleurs.declaration?.(L) || ""}<a class="btn plein large" href="${OUVRIR}" target="_blank" rel="noopener">${ico("external-link", 20)}<span>Ouvrir impots.gouv.fr</span></a><p class="aide">${ico("info", 16)} <span>Brouillon à relire. Ce n’est ni ta déclaration, ni un conseil fiscal. Tu te connectes, tu relis et tu signes toi-même. Tu restes responsable de ce que tu déclares.</span></p>`)}</div>`;
}

/** Ce qu'une case lue dit en plus, dans la case ouverte. */
export function ditLu(c) {
  if (c.etat !== "lu") return ""; const d = c.lu.sorte === "ia" ? selon("trouvé par ton IA. Vérifie sur ton papier", "trouvé ailleurs. Vérifie sur ton papier") : c.lu.sorte === "declaration" ? "lu sur ta déclaration en ligne" : c.lu.sorte === "paie" ? "lu sur ton bulletin de paie" : c.lu.n > 1 ? `lu sur ${c.lu.n} documents, additionnés` : "lu sur ton document";
  return `<p>Case ${h(c.c)} : <b>${eur(c.montant)}</b>, ${d}.</p>${c.ecart ? `<p class="de-ecart">${ico("circle-alert", 18)} <span>${c.calcule !== null ? `Dans tes chiffres, j’avais ${eur(c.calcule)}.` : ""} Regarde tes papiers avant de changer.</span></p>` : ""}${c.enLigne ? `<p class="de-ecart">${ico("circle-alert", 18)} <span>Ta déclaration en ligne montre ${eur(c.enLigne)}. Regarde tes papiers avant de changer.</span></p>` : ""}<button class="lien" data-a="de-oublier" data-v="${h(c.c)}">${ico("x", 16)} ${c.calcule !== null ? "Revenir à mon calcul" : "Enlever cette case"}</button>`;
}

// --- ce qui a été lu, à valider -------------------------------------------------------------------------------------------
const CODES2 = { "1AJ": "1BJ", "8HV": "8IV", "1AS": "1BS" };
function enDoc(r, x, gens, an) { // un papier compris -> ce que la feuille montre
  const C = x.sorte === "paie" && x.paie ? [{ c: "1AJ", montant: x.paie.imposable.c, doute: !x.paie.imposable.sur }, ...(x.paie.retenu ? [{ c: "8HV", montant: x.paie.retenu.c, doute: !x.paie.retenu.sur }] : [])] : x.cases, bon = x.annee && anneesVues(auj()).includes(x.annee);
  return { id: id(), nom: r.nom, sorte: x.sorte, src: x.src, annee: bon ? x.annee : an, autre: x.annee && x.annee !== an ? x.annee : null, qui: gens[0], avis: x.avis, cases: C.map((c) => ({ ...c })), erreur: r.erreur || (!C.length && !x.avis ? (x.sorte === "avis" ? "C’est bien un avis, mais je n’y lis pas le montant à payer. Fais une capture de la première page." : `Je n’y vois aucune case connue. Essaie avec la page qui montre les cases, ${simple() ? "comme 1AJ" : "comme 2DC ou 1AJ"}.`) : null) };
}
/** Les banques dont un document fiscal est attendu cette année. */
const banques = () => { const { Y, nom } = page(); return papiersDe(E, Y.foyer, Y.annee, Y, { nom }).filter((x) => x.id.startsWith("banque:") && x.id.length > 7).map((x) => x.id.slice(7)); };
const nomSrc = (d) => (d.sorte === "banque" && !/^doc/.test(d.src) ? `, ${h(d.src)}` : "");
function unDoc(d, gens, nom) {
  const suite = d.avis ? `<p>${d.avis.reste === null ? "J’y vois plusieurs montants. Choisis le bon." : d.avis.reste > 0 ? `Reste à payer : <b>${eur(d.avis.reste)}</b>` : d.avis.reste < 0 ? `On te rend <b>${eur(-d.avis.reste)}</b>` : "Rien à payer."}</p>${(d.avis.choix || [d.avis.reste]).map((v) => bouton(d.avis.choix ? `${eur(Math.abs(v))} ${v > 0 ? "à payer" : "à me rendre"}` : "Noter ce vrai impôt", "de-avis", { d: { v: String(v), k: String(d.annee) }, icone: "check", cl: d.avis.choix ? "creux" : "" })).join("")}`
    : `${d.sorte === "banque" && banques().length > 1 && !banques().includes(d.src) ? `<p class="doux">De quelle banque ?</p><div class="puces">${banques().map((b) => `<button class="puce" data-a="de-src" data-v="${h(d.id)}|${h(b)}">${h(b)}</button>`).join("")}</div>` : ""}${d.sorte === "paie" && gens.length > 1 ? segments(`de-qui`, gens.map((q) => [`${d.id}|${q}`, h(nom(q))]), `${d.id}|${d.qui}`, { nom: "À qui est ce bulletin ?" }) : ""}${d.cases.map((c, i) => `<div class="de-ligne ${c.doute ? "doute" : ""}"><em>${c.c}</em><span>${CASES[c.c][1]}${c.doute ? "<small>À vérifier</small>" : ""}</span>${montant("de-montant", c.montant, { nom: `${CASES[c.c][1]}, case ${c.c}`, d: { v: `${d.id}|${i}` } })}<button class="rond" data-a="de-retirer" data-v="${d.id}|${i}" aria-label="Enlever la case ${c.c}">${ico("x", 18)}</button></div>`).join("")}`;
  return `<div class="carte de-doc" data-k="${d.id}"><b>${SORTES[d.sorte]}${nomSrc(d)}</b><small>${d.sorte === "ia" ? "Une IA peut se tromper" : h(d.nom)}${d.autre ? `, revenus de ${d.autre}` : ""}</small>${d.erreur ? `<p class="doux">${h(d.erreur)}</p>` : suite}</div>`;
}
const aGarder = () => D.docs.flatMap((d) => (d.erreur || d.avis ? [] : d.cases));
function feuilleLu() {
  const { nom, Y } = page(), gens = Y.foyer.gens, n = aGarder().length; return feuille("Ce que j’ai lu", `<p class="doux">Compare avec tes papiers. Corrige un montant en le touchant.</p>${D.docs.map((d) => unDoc(d, gens, nom)).join("")}`, { pied: n ? bouton(n > 1 ? `Garder ces ${n} montants` : "Garder ce montant", "de-garder", { icone: "check" }) : bouton("Fermer", "fermer", { cl: "creux" }) });
}

// --- son IA ---------------------------------------------------------------------------------------------------------------
const branchee = () => IA.remplit() && IA.accordee(), demande = () => { const { Y, L } = page(); return (D.mode === "relire" ? demandeRelecture : demandeMontants)({ annee: Y.annee, L, foyer: Y.foyer, profil: Y.profil, simple: simple() }); };
function feuilleIA() {
  const { Y, L } = page(), S = D.mode === "relire" ? lignesEnvoyees(L, Y.foyer) : [], relire = D.mode === "relire", moi = branchee(), sit = leFoyer(Y.profil).toLowerCase().replace("situation : ", "").replace(/^pas précisée(?:, )?/, "");
  if (D.pense) return feuille(relire ? "Ton IA relit" : "Ton IA cherche", `<div class="de-lit" role="status">${ico("loader-circle", 22)}<span>${relire ? "Elle regarde chaque case." : "Elle cherche tes montants."}</span></div>${D.dit ? `<div class="de-dit">${enParagraphes(D.dit)}</div>` : ""}`, { pied: bouton("Arrêter", "de-stop", { cl: "creux" }) });
  if (relire && D.dit) return feuille("Ce que dit ton IA", `<p class="aide">${ico("info", 16)} <span>Tu parles à une IA. Elle peut se tromper.</span></p><div class="de-dit">${enParagraphes(D.dit)}</div>`, { pied: bouton("C’est relu", "de-relu", { icone: "check" }) });
  return feuille(relire ? "Relecture par ton IA" : "Demander à mon IA", `<p class="aide">${ico("info", 16)} <span>Tu parles à une IA. Elle peut se tromper.</span></p>
  ${relire ? `<p>Ces montants vont partir vers ${moi ? h(IA.nom()) : "ton IA"}. Relis-les. Rien ne part sans ton accord.</p><div class="carte de-part">${S.map((x) => `<p><em>${x.c}</em><span>${h(x.nom)}<small>${x.dit}</small></span><b>${eur(x.montant)}</b></p>`).join("")}</div><p class="doux">${sit ? `Et aussi ta situation : ${h(sit)}. ` : ""}Aucun nom, aucune banque, aucun numéro.</p>`
    : `<p>Elle cherche dans vos échanges et dans les documents que tu lui joins, puis me rend une liste de cases. Tu valides chaque montant.</p><p class="doux">Ce qui part : la liste des cases${sit ? `, et ta situation : ${h(sit)}` : ""}. Aucun montant, aucun nom.</p>`}
  ${moi && relire ? "" : `<div class="ia-lautre"><b>Avec quelle IA ?</b><p class="doux">Le message se copie, puis elle s’ouvre. Tu n’as plus qu’à coller.</p>${pucesIA("de-ouvrir")}</div>`}
  ${relire ? "" : `<label class="champ"><span class="et">Colle sa réponse ici</span><textarea class="saisie" rows="4" data-i="de-colle" placeholder="${EXEMPLE()}">${h(D.colle)}</textarea></label>`}${D.rate ? `<p class="de-ecart" role="alert">${ico("circle-alert", 18)} <span>${h(D.rate)}</span></p>` : ""}`,
  { pied: relire ? (moi ? bouton("D’accord, fais relire", "de-envoyer", { icone: "arrow-up" }) : bouton("Copier le message", "de-copier", { icone: "copy" })) : D.colle.trim() ? bouton("Lire sa réponse", "de-lire", { icone: "check" }) : bouton("Copier le message", "de-copier", { icone: "copy" }) });
}
const enParagraphes = (t) => String(t).replace(/\*\*|__|^#+\s*/gm, "").split(/\n{2,}/).map((p) => `<p>${h(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");

const cle = (v) => { const [i, k] = String(v).split("|"); return [D.docs.find((d) => d.id === i), k]; }, noter = (f, mot) => { const r = photo(); maj(f); vibrer(); dire(mot, { annuler: r }); };
const montrer = () => { fermer("de-ia"); ouvrir("de-lu", feuilleLu); };
agir({
  "de-fichiers": async (d, el) => {
    const F = [...(el.files || [])]; el.value = ""; if (!F.length || D.cours) return; if (!importPermis()) return aller("abonnement", { suite: "importer", quoi: "releve" });
    const C = (D.cours = new AbortController()), { Y } = page(); D.part = 0; rendre(); let T = []; try { const { lirePapiers } = await import("../services/papiers.js"); T = await lirePapiers(F, { signal: C.signal, suivre: (p) => { if (D.cours === C && p - D.part > 0.03) { D.part = p; rendre(); } } }); } catch (e) { console.warn("papiers", e?.message); }
    if (D.cours !== C) return; D.cours = null; rendre(); if (!T.length) return dire("Je n’ai pas réussi à lire ces papiers. Réessaie, un à la fois.", { ton: "non" }); D.docs = T.map((r) => enDoc(r, r.erreur ? { sorte: "autre", annee: null, src: "", cases: [], avis: null, paie: null } : lireImpot(r.lignes, { plateformes: banques() }), Y.foyer.gens, Y.annee)); montrer();
  },
  "de-stop": () => { D.cours?.abort(); D.cours = null; D.arret?.abort(); D.arret = null; D.pense = false; D.dit = ""; rendre(); },
  "de-montant": (d, el) => { const [doc, i] = cle(d.v), v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0); if (doc && !Number.isNaN(v) && !(v < 0)) Object.assign(doc.cases[+i], { montant: v || 0, doute: false }); },
  "de-retirer": (d) => { const [doc, i] = cle(d.v); if (!doc) return; doc.cases.splice(+i, 1); if (!doc.cases.length) D.docs = D.docs.filter((x) => x !== doc); vibrer(6); D.docs.length ? rendre() : fermer("de-lu"); },
  "de-qui": (d) => { const [doc, q] = cle(d.o); if (doc) doc.qui = q; rendre(); },
  "de-src": (d) => { const k = d.v.indexOf("|"), doc = D.docs.find((x) => x.id === d.v.slice(0, k)); if (doc) doc.src = d.v.slice(k + 1); vibrer(6); rendre(); },
  "de-avis": (d) => { fermer("de-lu"); D.docs = []; faire("av-noter", { v: d.v, k: d.k }); },
  "de-garder": (d, el) => {
    if (document.querySelector(".voile:not(.sort) .euro.faux")) return secouer(el); const { Y } = page(), gens = Y.foyer.gens; let n = 0;
    noter(() => { for (const x of D.docs) { if (x.erreur || x.avis) continue; const deux = gens.length > 1 && x.qui === gens[1], C = x.cases.filter((c) => c.montant > 0).map((c) => ({ c: (x.sorte === "paie" && deux && CODES2[c.c]) || c.c, montant: c.montant })); n += C.length; const an = x.annee, F = foyers(E, an).find((f) => f.id === Y.foyer.id) || Y.foyer; garderLus(E, { annee: an, foyer: F.id, src: x.src || x.sorte, sorte: x.sorte, cases: C }, auj());
      gens.forEach((q, i) => { const s = C.find((c) => c.c === ["1AJ", "1BJ"][i]), r = C.find((c) => c.c === ["8HV", "8IV"][i]), R = profilDe(E, an).revenus.find((y) => y.annee === an && y.qui === q); if (x.sorte === "ia") return; if (s && !(R?.salaires > 0)) noterRevenu(E, { annee: an, qui: q, salaires: s.montant }); if (r && !(R?.retenu > 0)) noterRevenu(E, { annee: an, qui: q, retenu: r.montant }); }); } }, D.docs.flatMap((x) => x.cases).length > 1 ? "Montants gardés dans ton brouillon" : "Montant gardé dans ton brouillon");
    D.docs = []; fermer("de-lu"); if (n) pluie(18);
  },
  "de-oublier": (d) => { const { Y } = page(); noter(() => oublierLu(E, Y.annee, Y.foyer.id, d.v), "C’est fait"); },
  "de-ia": (d) => { Object.assign(D, { mode: d.v === "trouver" ? "trouver" : "relire", dit: "", pense: false, colle: "", rate: "" }); ouvrir("de-ia", feuilleIA); },
  "de-copier": async () => { dire((await copier(demande())) ? "Message copié. Colle-le dans ton IA." : "La copie n’a pas marché. Réessaie.", {}); },
  "de-ouvrir": (d) => { const x = autreIA(d.v); if (!x) return; const suite = copierVite(demande()); setTimeout(async () => { const ok = await suite; retenirIA(x.id); dire(ok ? `Message copié : colle-le dans ${x.nom}` : "La copie n’a pas marché. Touche « Copier le message ».", ok ? {} : { ton: "non" }); }, 80); },
  "de-colle": (d, el) => { const avant = !!D.colle.trim(); D.colle = el.value; D.rate = ""; if (avant !== !!D.colle.trim()) rendre(); },
  "de-lire": () => { const C = lireReponse(D.colle), { Y } = page(); if (!C.length) { D.rate = `Je n’y vois aucune case. Il me faut des lignes comme « ${EXEMPLE()} ».`; return rendre(); } D.docs = [{ id: id(), nom: "", sorte: "ia", src: "ia", annee: Y.annee, autre: null, qui: Y.foyer.gens[0], avis: null, cases: C, erreur: null }]; D.colle = ""; montrer(); },
  "de-envoyer": async () => {
    const C = (D.arret = new AbortController()), m = demande(); Object.assign(D, { pense: true, dit: "", rate: "" }); rendre(); let t = "", rate = "";
    try { t = await IA.remplir(m, { stop: C.signal, direct: (x) => { if (D.arret === C) { D.dit = x; rendre(); } } }); } catch (e) { rate = e?.code === "sans_accord" ? "Connecte d’abord ton IA." : "Ton IA n’a pas répondu. Réessaie dans un instant."; }
    if (D.arret !== C) return; Object.assign(D, { arret: null, pense: false, dit: rate ? "" : IA.relire(t) || "", rate: rate || (t ? "" : "Ton IA n’a rien répondu. Réessaie.") }); rendre();
  },
  "de-relu": () => { const { Y } = page(); maj(() => { E.vus.relue = { ...(E.vus.relue || {}), [Y.annee]: auj() }; }); D.dit = ""; vibrer(); fermer("de-ia"); },
});
