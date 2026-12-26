// L'aperçu d'un portefeuille lu dans un fichier : ce qui est nouveau, ce qui est déjà là, ce qu'il faut me dire. Rien n'est écrit avant le dernier bouton.
import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { rapprocher, integrer } from "../calculs/rapprocher.js";
import { classeDe, quantite } from "../calculs/patrimoine.js";
import { clePortefeuille, aParts } from "../calculs/mouvements.js";
import * as Catalogue from "../services/catalogue.js";
import { CLASSES, GROUPES } from "../contenu/classes.js";
import { h, ico, eur, agir, faire, bouton, aller, retour, rendre, dire, vibrer, pluie, pluriel, champ, texte, ouvrir, fermer, feuille } from "../ui.js";
import { parle } from "../pepite.js";
import { envPossibles } from "./actif.js";
import { envNom } from "./plan.js";
import { enLettres, enParts } from "./periodes.js";

const P = {}, ENV = ["pea", "cto", "assurance-vie", "per", "crypto", "autre"];
export const viderLignes = () => { for (const k in P) delete P[k]; };
export const lignesLues = () => !!P.lu;
const connaitre = (isin) => (isin && Catalogue.chercher(isin, { max: 1 }).find((x) => x.ref?.code === isin && x.classe)) || null;

const seul = (L) => (new Set(L).size === 1 ? L[0] : null), banqueDe = (L, env) => { const B = L.filter((a) => a.enveloppe === env && a.plateforme?.trim()).map((a) => a.plateforme.trim()); return new Set(B.map((b) => b.toLowerCase())).size === 1 ? B[0] : ""; };
// o : { fixe: true quand chaque ligne connaît déjà son portefeuille, apres(x, R) : à faire en plus, dans le même geste, absentes(R) -> [actif],
//   ou : « dans la réponse », ailleurs : vrai si un autre écran que l'import de fichier les montre, sortie : l'action de « Ne rien ajouter » }.
export function poserLignes(lu, nomFichier, o = {}) {
  viderLignes();
  // Le tableau exporté par l'appli : chaque ligne dit déjà son portefeuille et à qui elle est.
  if (lu.monCap) { o = { fixe: true, ou: "dans ce tableau", ...o }; lu = { ...lu, lignes: lu.lignes.map(({ personne, ...l }) => ({ ...l, qui: E.personnes.find((p) => p.nom === personne)?.id || E.personnes[0]?.id })) }; }
  const t = `${nomFichier} ${lu.banque || ""}`.toLowerCase(), codes = new Set(lu.lignes.map((l) => l.isin).filter(Boolean)), env = /\bpea\b/.test(t.replace(/_/g, " ")) ? "pea" : /assurance.?vie/.test(t) ? "assurance-vie" : /\bcto\b|compte.?titres?/.test(t) ? "cto" : /crypto|binance|coinbase|kraken|bitpanda/.test(t) ? "crypto" : null;
  // Les lignes déjà notées disent quel portefeuille c'est, et chez qui.
  const vus = new Set(rapprocher(lu.lignes, E.actifs, { enveloppe: env, plateforme: lu.banque || "", premier: E.personnes[0]?.id }).map((r) => r.actif)), deja = E.actifs.filter((a) => ENV.includes(a.enveloppe) && (vus.has(a.id) || (a.ref && codes.has(a.ref.code)))), ici = env || seul(deja.map((a) => a.enveloppe));
  Object.assign(P, { lu, fichier: nomFichier, choix: {}, env: ici, plateforme: lu.banque || banqueDe(deja, ici), deja, ecrite: !!lu.banque, qui: seul(deja.map((a) => a.qui || E.personnes[0]?.id)) || E.personnes[0]?.id || null, date: lu.date && lu.date <= auj() ? lu.date : auj(), ...o, ...(o.fixe ? { env: null, plateforme: "" } : {}) });
  // Le catalogue dit si un code est une action ou un ETF, et donne un nom à une ligne qui n'en a pas.
  if (codes.size) { const moi = lu; Catalogue.ouvrir(() => {}).then(() => { if (P.lu === moi) rendre(); }).catch(() => {}); }
}

const espece = () => (P.lu.liquidites > 0 ? [{ nom: `Espèces ${P.env ? envNom(P.env) : "du compte"}`, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: P.lu.liquidites, cout: null, devise: P.lu.devise, classe: "especes-titres" }] : []);
function lignes() {
  const L = [...P.lu.lignes, ...espece()].map((l, i) => { const c = P.choix[i] || {}, x = connaitre(l.isin), { classe, ...reste } = l; if (P.fixe && c.classe && l.enveloppe && !envPossibles(classeDe(c)).includes(l.enveloppe)) reste.enveloppe = null; return { ...reste, nom: c.nom ?? (l.nom || x?.nom || ""), ...(c.classe || classe || x ? { classe: c.classe || classe || x.classe } : {}) }; });
  return rapprocher(L, E.actifs, { enveloppe: P.env, plateforme: P.plateforme.trim(), qui: E.personnes.length > 1 && !P.fixe ? P.qui : null, premier: E.personnes[0]?.id, date: P.fixe ? null : P.date }).map((r, i) => {
    const c = P.choix[i] || {}, l = r.ligne, etranger = !!l.devise && l.devise !== "EUR", vide = !(l.quantite > 0) && (etranger || l.valeur === null), nomme = !!l.nom.trim() || !!r.actif;
    const a = vide ? "non" : c.a ?? (r.actif || (!nomme || r.choix.length ? null : r.classe ? "neuf" : null)); return { ...r, i, c, a, etranger, vide, doute: a === null || (a !== "non" && r.demander && a === r.actif && !c.quoi) };
  });
}
const titre = (r) => h(E.actifs.find((x) => x.id === r.a)?.nom || r.ligne.nom || r.ligne.isin || "Sans nom"), qte = (q) => (E.reglages.discret ? "•••" : quantite(q)), dv = (d) => { try { return new Intl.DisplayNames("fr", { type: "currency" }).of(d); } catch { return d; } };
const vaut = (r) => { const l = r.ligne; return r.etranger ? null : l.quantite > 0 && l.prix !== null ? Math.round(l.quantite * l.prix) : l.valeur; };
const dette = (r) => !!classeDe({ classe: r.classe }).dette;
const detail = (r) => { const l = r.ligne; return l.quantite > 0 ? `${qte(l.quantite)}${r.etranger || l.prix === null ? "" : ` × ${eur(l.prix)}`}` : ""; };
const bouge = (r) => { const c = r.change, f = (k, v) => (v === null ? "vide" : k === "quantite" ? qte(v) : eur(v)), N = { quantite: "Quantité", prix: "Prix", prixAchat: "Prix d’achat", valeur: "Valeur" }; return Object.keys(c).map((k) => `${N[k]} : ${f(k, c[k][0])} → ${f(k, c[k][1])}`); };
const ecartDit = (r) => { const m = r.mouvement, n = m && `${qte(m.q)}${enParts(classeDe({ classe: r.classe })) ? ` part${m.q > 1 ? "s" : ""}` : ""}`; return !m ? "" : m.t === "achat" ? `${n} de plus : je note un achat au ${enLettres(m.d)}. Le premier achat ne bouge pas. Tu pourras changer la date dans la fiche.` : `${n} de moins : je note une vente au ${enLettres(m.d)}, sans gain. Tu pourras mettre son vrai prix dans la fiche.`; };
const rang = (r, sous) => `<button class="actif" data-k="imp-l${r.i}" data-a="imp-l" data-v="${r.i}"><span><b>${titre(r)}</b>${sous.filter(Boolean).map((t) => `<small>${t}</small>`).join("")}</span><span class="a-v"><b>${vaut(r) === null ? "Prix à noter" : eur(dette(r) ? -vaut(r) : vaut(r))}</b></span></button>`;
const puce = (r, k, v, t, on = false) => `<button class="puce ${on ? "on" : ""}" aria-pressed="${on}" data-a="imp-l-${k}" data-v="${r.i}" data-o="${h(v)}">${t}</button>`;
const ou = (a) => [a.enveloppe && envNom(a.enveloppe), a.plateforme, E.personnes.length > 1 && E.personnes.find((p) => p.id === (a.qui || E.personnes[0].id))?.nom].filter(Boolean).join(", ");
// Dans un fichier de courtier, le portefeuille dit les types possibles. Ailleurs, c'est la famille : celle du type deviné, du mot lu (« immobilier »), ou celle que la personne choisit.
const MOTS = { immobilier: "immobilier", scpi: "immobilier", crypto: "crypto", metal: "metaux", objet: "objets", crowdfunding: "projets", societe: "projets", livret: "disponible", compte: "disponible", dette: "dettes", contrat: "contrat" };
const famille = (r) => r.c.famille ?? (r.classe ? classeDe({ classe: r.classe }).groupe : MOTS[r.ligne.famille] || null);
const parPortefeuille = (r) => CLASSES.filter((c) => (r.classe && dette(r) ? c.dette : !c.dette && !c.contrat && envPossibles(c).includes(r.ligne.enveloppe || P.env || "cto")));
const classes = (r) => { const f = P.fixe && famille(r); if (f) return CLASSES.filter((c) => (f === "contrat" ? c.contrat : c.groupe === f) && !(c.contrat && r.ligne.quantite > 0 && c.id !== r.classe)); return P.fixe && (r.c.famille === "" || !r.ligne.enveloppe) ? [] : parPortefeuille(r); };
const familles = (r) => GROUPES.map((g) => puce(r, "famille", g.id, h(g.nom))), autreFamille = (r) => (P.fixe && classes(r).length ? puce(r, "famille", "", "Une autre famille") : "");
const COURANTS = ["action", "etf", "obligations", "fonds", "unites-de-compte", "fonds-euros", "altcoin"];

function doute(r) {
  const tete = `<div class="ligne-info"><span><b>${titre(r)}</b><small>${[detail(r), r.etranger && `prix en ${h(dv(r.ligne.devise))}`, r.ligne.isin].filter(Boolean).join(", ")}</small></span><b>${vaut(r) === null ? "" : eur(vaut(r))}</b></div>`, carte = (q, corps) => `<div class="carte imp-doute" data-k="imp-d${r.i}">${tete}<p class="et">${q}</p>${corps}</div>`, puces = (L) => `<div class="puces">${L.join("")}${puce(r, "a", "non", "Ne pas importer")}</div>`;
  if (r.a !== null) { const [x, y] = r.change.valeur || [0, 0], d = y - x; return carte(`${eur(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} : ça vient d’où ?`, `<div class="puces">${puce(r, "quoi", "versement", d > 0 ? "J’ai ajouté de l’argent" : "J’ai retiré de l’argent")}${puce(r, "quoi", "gain", d > 0 ? "Ça a pris de la valeur" : "Ça a baissé")}</div>`); }
  if (r.choix.length) return carte("C’est une ligne que tu as déjà ?", puces([...r.choix.slice(0, 4).map((x) => { const a = E.actifs.find((y) => y.id === x); return puce(r, "a", x, `Oui, ${h(a.nom)}${ou(a) ? ` (${h(ou(a))})` : ""}`); }), puce(r, "a", "neuf", "Non, c’est une nouvelle")]));
  if (!r.ligne.nom.trim()) return carte("Comment s’appelle ce placement ?", `<div class="puces">${puce(r, "ouvrir", "", "Écrire son nom")}${puce(r, "a", "non", "Ne pas importer")}</div>`);
  const C = classes(r); if (!C.length) return carte("C’est dans quelle famille ?", puces(familles(r)));
  const f = P.fixe && famille(r), T = f ? C.slice(0, 7) : C.filter((c) => COURANTS.includes(c.id)); return carte(f ? "C’est quoi, exactement ?" : "C’est quel type de placement ?", puces([...(T.length ? T : C.slice(0, 4)).map((c) => puce(r, "classe", c.id, h(c.nom))), f && T.length === C.length ? "" : puce(r, "ouvrir", "", "Un autre type"), autreFamille(r)]));
}
// Les lignes de ce portefeuille que le fichier ne montre plus : on le dit, on n'y touche pas.
function absentes(R) {
  if (P.fixe) return P.absentes?.(R) || [];
  if (!P.env || !P.lu.lignes.length) return []; const premier = E.personnes[0]?.id, vus = new Set(R.flatMap((r) => [r.actif, r.a, ...r.choix])), cle = (a) => clePortefeuille(a, premier), qui = E.personnes.length > 1 ? P.qui : null;
  // Le portefeuille du fichier : celui qu'on a nommé, et ceux des lignes reconnues. Aucune ligne reconnue : rien à comparer.
  const connues = E.actifs.filter((a) => R.some((r) => r.actif === a.id) && a.enveloppe === P.env), ici = new Set([clePortefeuille({ classe: "action", enveloppe: P.env, plateforme: P.plateforme, qui }, premier), ...connues.map(cle)]);
  return connues.length || P.plateforme.trim() ? E.actifs.filter((a) => a.enveloppe === P.env && aParts(a) && a.quantite > 0 && !vus.has(a.id) && ici.has(cle(a))) : [];
}
export function apercuLignes() {
  const R = lignes(), D = R.filter((r) => r.doute), garde = R.filter((r) => r.a !== null && r.a !== "non"), neuves = garde.filter((r) => r.a === "neuf"), connues = garde.filter((r) => r.a !== "neuf"), non = R.filter((r) => r.a === "non"), A = absentes(R), ventes = A.filter((a) => aParts(a)).slice(0, 5), sans = garde.filter((r) => vaut(r) === null).length, total = garde.reduce((t, r) => t + (dette(r) ? 0 : vaut(r) || 0), 0), lu = P.lu, info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, perdues = D.filter((r) => r.a === null).length;
  const changees = connues.filter((r) => r.a !== r.actif || r.garde || Object.keys(r.change).length), n = neuves.length + changees.length, geste = !garde.length ? "Rien à ajouter" : !n ? "C’est à jour" : !neuves.length ? `Mettre à jour (${n})` : changees.length ? `Ajouter et mettre à jour (${n})` : `Ajouter à mon patrimoine (${n})`;
  const bloc = (t, L, f) => (L.length ? `<div class="titre-bloc"><h2>${t}</h2></div><div class="carte liste">${L.map(f).join("")}</div>` : "");
  return `${P.avant || ""}${parle(`J’ai trouvé ${pluriel(R.length, "ligne")} dans ${h(P.fichier)}. ${D.length ? `Réponds-moi pour ${D.length > 1 ? `les ${D.length}` : "celle"} à vérifier, le reste est prêt.` : garde.length && !n ? (ventes.length ? `Le reste n’a pas changé, mais ${ventes.length > 1 ? `${ventes.length} de tes lignes ne sont plus` : `« ${h(ventes[0].nom)} » n’est plus`} dans ce fichier. Regarde plus bas.` : "Rien n’a changé depuis la dernière fois.") : neuves.length ? "Regarde, et ajoute tout d’un geste." : "Regarde, et mets tout à jour d’un geste."}`)}
  ${lu.avis.map((t) => info(h(t), "triangle-alert")).join("")}${lu.sur < 0.8 ? info("Ce fichier est difficile à lire. Compare bien les montants avec ceux de ton courtier.", "triangle-alert") : ""}
  ${P.fixe ? "" : `<div class="champ"><span class="et">C’est quel portefeuille ?</span><div class="puces">${ENV.map((e) => `<button class="puce ${P.env === e ? "on" : ""}" aria-pressed="${P.env === e}" data-a="imp-env" data-v="${e}">${envNom(e)}</button>`).join("")}</div></div>
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${P.qui === p.id ? "on" : ""}" aria-pressed="${P.qui === p.id}" data-a="imp-l-qui" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  <div class="deux">${champ("Banque ou plateforme", texte("imp-pf", P.plateforme, { ph: "Facultatif", max: 40 }))}${champ("Prix du", `<input class="saisie" type="date" max="${auj()}" value="${P.date}" data-c="imp-l-date">`)}</div>
  ${lu.date ? "" : info("Le fichier ne dit pas sa date : je prends aujourd’hui. Change-la si tu l’as téléchargé avant.")}${lu.lignes.some((l) => !l.devise) ? info("Le fichier ne dit pas sa monnaie : je compte en euros.") : ""}`}
  ${D.length ? `<div class="titre-bloc"><h2>${D.length} à vérifier</h2></div><div class="imp-doutes">${D.map(doute).join("")}</div>` : ""}
  ${bloc(pluriel(neuves.length, "nouvelle ligne", "nouvelles lignes"), neuves, (r) => rang(r, [[h(classeDe({ classe: r.classe }).nom), detail(r), P.fixe && E.personnes.length > 1 && h(E.personnes.find((p) => p.id === r.ligne.qui)?.nom)].filter(Boolean).join(", "), r.etranger && `Prix en ${h(dv(r.ligne.devise))} : je note la quantité, tu mettras le prix en euros.`]))}
  ${bloc(`${pluriel(connues.length, "ligne")} déjà chez toi`, connues, (r) => rang(r, r.a !== r.actif ? [`Remplace les chiffres de cette ligne : ${detail(r)}`] : r.garde ? [`Tu en as ${qte(r.garde.quantite)}, ce relevé plus ancien dit ${qte(r.garde.lu)} : je garde ${qte(r.garde.quantite)}.`, ...bouge(r)] : bouge(r).length ? [...bouge(r), ecartDit(r)] : ["Rien ne change"]))}
  ${bloc("Pas importées", non, (r) => rang(r, [r.vide ? (r.etranger ? `Montant en ${h(dv(r.ligne.devise))}, sans quantité : à ajouter à la main.` : "Je ne trouve ni quantité, ni montant.") : "Touche pour la remettre"]))}
  ${A.length ? info(`${A.length > 1 ? "Ces lignes ne sont" : "Cette ligne n’est"} pas ${P.ou || (P.fixe ? `chez ${h(P.fichier)}` : "dans le fichier")} : ${A.slice(0, 5).map((a) => h(a.nom)).join(", ")}${A.length > 5 ? "…" : ""}. Je n’y touche pas. Si tu as vendu, note la vente${ventes.length ? " ici" : ` dans ${A.length > 1 ? "leur" : "sa"} fiche`}.`) : ""}${ventes.length ? `<div class="puces">${ventes.map((a) => `<button class="puce" data-a="mouvement" data-v="${h(a.id)}" data-t="vente">J’ai vendu ${h(a.nom)}</button>`).join("")}</div>` : ""}
  ${garde.length ? `<div class="carte liste"><div class="ligne-info"><span><b>Total${garde.some(dette) ? " sans les dettes" : ""}</b><small>${sans ? `Sans compter ${pluriel(sans, "ligne")} au prix à noter` : lu.verifie === true && !non.length && !D.length ? "Le même que celui du fichier" : `Au ${enLettres(P.date)}`}</small></span><b>${eur(total)}</b></div></div>` : ""}
  ${perdues ? info(`${pluriel(perdues, "ligne")} sans réponse : je ne ${perdues > 1 ? "les " : "l’"}ajouterai pas.`) : ""}
  <div class="collant">${bouton(!P.env && !P.fixe ? "Choisis d’abord le portefeuille" : geste, "imp-lignes-ok", { icone: "check", off: (!P.env && !P.fixe) || !garde.length })}${P.suite && P.reste ? `<button class="lien" data-a="imp-l-passer">Passer, voir la suivante (${P.reste})</button>` : `<button class="lien" data-a="${P.fixe ? "imp-l-retour" : "imp-autre"}">${P.fixe ? "Ne rien ajouter" : "Choisir un autre fichier"}</button>`}</div>`;
}
function feuilleLigne() {
  const r = lignes()[P.f]; if (!r) return ""; const neuve = r.a === "neuf" || r.a === null;
  return feuille(titre(r), `<p class="doux">${[detail(r), r.ligne.isin, r.ligne.prixAchat !== null && !r.etranger ? `acheté ${eur(r.ligne.prixAchat)}` : ""].filter(Boolean).join(", ")}</p>
  ${neuve ? `${champ("Nom", texte("imp-l-nom", r.ligne.nom, { ph: "Le nom du placement", max: 60, d: { v: r.i } }))}<div class="champ"><span class="et">${classes(r).length ? "Type" : "Famille"}</span><div class="puces">${classes(r).length ? classes(r).map((c) => puce(r, "classe", c.id, h(c.nom), r.classe === c.id)).join("") + autreFamille(r) : familles(r).join("")}</div></div>` : r.a === "non" ? "" : `<p class="aide">${ico("info", 16)} <span>Je mets à jour les chiffres. Le nom et le type que tu as choisis ne bougent pas.</span></p>`}
  ${r.vide ? "" : r.a === "non" ? bouton("La remettre", "imp-l-a", { cl: "creux", icone: "plus", d: { v: r.i, o: "" } }) : bouton("Ne pas importer cette ligne", "imp-l-a", { cl: "creux", d: { v: r.i, o: "non" } })}`, { pied: bouton("C’est bon", "imp-l-fini") });
}
const choisir = (d, x) => { P.choix[+d.v] = { ...P.choix[+d.v], ...x }; vibrer(6); };
agir({
  "imp-env": (d) => { P.env = d.v; if (!P.ecrite) P.plateforme = banqueDe(P.deja || [], P.env); vibrer(6); rendre(); }, "imp-l-qui": (d) => { P.qui = d.v; rendre(); }, "imp-pf": (d, el) => { P.plateforme = el.value; P.ecrite = true; }, "imp-l-date": (d, el) => { if (el.value && el.value <= auj()) P.date = el.value; rendre(); },
  "imp-l": (d) => { P.f = +d.v; ouvrir("imp-ligne", feuilleLigne); }, "imp-l-ouvrir": (d) => { P.f = +d.v; ouvrir("imp-ligne", feuilleLigne); }, "imp-l-retour": () => { retour(); viderLignes(); }, "imp-l-fini": () => { fermer(); rendre(); }, "imp-l-nom": (d, el) => { P.choix[+d.v] = { ...P.choix[+d.v], nom: el.value }; },
  "imp-l-classe": (d) => { choisir(d, { classe: d.o }); rendre(); }, "imp-l-famille": (d) => { choisir(d, { famille: d.o }); rendre(); }, "imp-l-quoi": (d) => { choisir(d, { quoi: d.o }); rendre(); }, "imp-l-a": (d) => { choisir(d, { a: d.o || undefined }); fermer(); rendre(); },
  "imp-l-passer": () => { const f = P.suite; viderLignes(); f?.(); },
  "imp-lignes-ok": () => {
    if (!P.env && !P.fixe) return dire("Dis-moi d’abord quel portefeuille c’est.", { ton: "non" }); const T = lignes(), R = T.filter((r) => r.a !== null && r.a !== "non"), apres = P.apres, suite = P.suite; if (!R.length) return; const change = new Set(R.filter((r) => r.a !== r.actif || Object.keys(r.change).length).map((r) => r.a)), annuler = photo(); let x;
    maj(() => { x = integrer(E, R.map((r) => ({ ligne: r.ligne, actif: r.a === "neuf" ? null : r.a, classe: r.classe, quoi: r.c.quoi })), { jour: auj(), id }); apres?.(x, T); noterPatrimoine(); });
    const n = x.changes.filter((i) => change.has(i)).length;
    viderLignes(); vibrer(); if (x.crees.length || n) pluie(20); aller("patrimoine", {}, { racine: true }); dire([x.crees.length && `${pluriel(x.crees.length, "ligne")} ajoutée${x.crees.length > 1 ? "s" : ""}`, n && `${n} mise${n > 1 ? "s" : ""} à jour`].filter(Boolean).join(", ") || "C’est à jour, rien n’a changé", { annuler }); suite?.();
  },
});
