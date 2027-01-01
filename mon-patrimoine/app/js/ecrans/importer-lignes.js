// L'aperçu des placements lus dans un ou plusieurs documents : chaque document va dans son compte, on voit ce qui est nouveau, ce qui est déjà là, ce qu'il faut me dire. Rien n'est écrit avant le dernier bouton.
import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { rapprocher, integrer, devinerClasse } from "../calculs/rapprocher.js";
import { contratDe, nomPlateforme } from "../calculs/lecture/contrat.js";
import { classeDe, quantite } from "../calculs/patrimoine.js";
import { clePortefeuille, aParts } from "../calculs/mouvements.js";
import * as Catalogue from "../services/catalogue.js";
import { garder as garderVersion } from "../services/versions.js";
import { CLASSES, GROUPES } from "../contenu/classes.js";
import { h, ico, eur, nombre, agir, bouton, aller, retour, rendre, dire, vibrer, pluie, pluriel, champ, texte, pastille, ouvrir, fermer, feuille, dateCourte, inter } from "../ui.js";
import { parle } from "../pepite.js";
import { envPossibles } from "./actif.js";
import { envNom } from "./plan.js"; import { ditGarde } from "./courtier.js";
import { enLettres, enParts } from "./periodes.js";

// P.docs : un par document { id, nom, lu, env, plateforme, ecrite, qui, date, deja, sur, fixe }. P.choix : les réponses, ligne par ligne, sous la clé « document-rang ».
const P = { docs: [], choix: {}, double: {}, sans: {} }, ENV = ["pea", "cto", "assurance-vie", "per", "crypto", "autre"];
export const viderLignes = () => { for (const k in P) delete P[k]; Object.assign(P, { docs: [], choix: {}, double: {}, sans: {} }); };
/** de : le geste qui ramène en arrière dit à qui sont ces lignes ; un aperçu laissé en plan ne s'affiche pas ailleurs. */
export const lignesLues = (de = "") => P.docs.length > 0 && (P.sortie || "") === de;
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const connaitre = (isin) => (isin && Catalogue.chercher(isin, { max: 1 }).find((x) => x.ref?.code === isin && x.classe)) || null;
// Une capture ne dit pas si « NVIDIA » est une action : le catalogue le sait, quand un titre commence par ce nom entier, ou quand tous ceux qui y répondent sont du même type. Seul le type en vient, jamais un code ni un prix.
const parNom = new Map(); function genreDe(nom) {
  const p = Catalogue.plat(nom); if (p.length < 3 || !["pret", "partiel"].includes(Catalogue.etat())) return null;
  if (!parNom.has(p)) { const L = Catalogue.chercher(nom, { max: 4 }).filter((x) => /^(titre|crypto):/.test(x.id) && x.clair), x = L.find((y) => `${Catalogue.plat(y.nom).replace(/^l /, "")} `.startsWith(`${p} `)) || (L.every((y) => y.classe === L[0].classe) ? L[0] : null); parNom.set(p, x?.classe || null); } return parNom.get(p);
}

const seul = (L) => (new Set(L).size === 1 ? L[0] : null), banqueDe = (L, env) => { const B = L.filter((a) => a.enveloppe === env && a.plateforme?.trim()).map((a) => a.plateforme.trim()); return new Set(B.map((b) => b.toLowerCase())).size === 1 ? B[0] : ""; };
// Le prénom écrit dans le nom du fichier ou en tête du document dit à qui il est. Deux prénoms, ou aucun : on demande.
const quiDe = (t) => { const x = ` ${plat(t)} `, Q = E.personnes.filter((p) => plat(p.nom).length > 2 && x.includes(` ${plat(p.nom)} `)); return Q.length === 1 ? Q[0].id : null; };
function docNeuf({ id: cle, nom, lu }) {
  // Le tableau exporté par l'appli : chaque ligne dit déjà son portefeuille et à qui elle est.
  if (lu.monCap) return { id: cle, nom, lu: { ...lu, lignes: lu.lignes.map(({ personne, ...l }) => ({ ...l, qui: l.qui || E.personnes.find((p) => p.nom === personne)?.id || E.personnes[0]?.id })) }, fixe: true, env: null, plateforme: "", deja: [], qui: null, quiSur: true, date: auj() };
  // Un écran d'accueil : un montant par compte, et chaque ligne dit déjà son enveloppe.
  if (lu.globaux) { const chez = quiDe(`${nom} ${lu.texte || ""}`); return { id: cle, nom, lu, globaux: true, env: null, plateforme: contratDe({ nom, texte: lu.texte, banque: lu.banque }).plateforme, deja: [], ecrite: true, qui: chez || E.personnes[0]?.id || null, quiSur: !!chez || E.personnes.length < 2, date: lu.date && lu.date <= auj() ? lu.date : auj() }; }
  const premier = E.personnes[0]?.id || null, c = contratDe({ nom, texte: lu.texte, banque: lu.banque, produit: lu.produit, enveloppe: lu.enveloppe }), codes = new Set(lu.lignes.map((l) => l.isin).filter(Boolean)), dit = c.sur === "ecrit" ? c.enveloppe : lu.lignes.some((l) => /^fonds (en )?euros?\b/.test(plat(l.nom))) && c.sur !== "plateforme" ? "assurance-vie" : null;
  // Les lignes déjà notées disent quel portefeuille c'est, et chez qui. La plateforme ne parle qu'en dernier : on le montre.
  const vus = new Set(rapprocher(lu.lignes, E.actifs, { enveloppe: dit, plateforme: c.plateforme, premier }).map((r) => r.actif)), deja = E.actifs.filter((a) => ENV.includes(a.enveloppe) && (vus.has(a.id) || (a.ref && codes.has(a.ref.code)))), connu = seul(deja.map((a) => a.enveloppe)), env = dit || connu || c.enveloppe || null;
  const chez = seul(deja.map((a) => a.qui || premier)) || quiDe(`${nom} ${lu.texte || ""}`);
  return { id: cle, nom, lu, env, devine: !dit && !connu && !!env && env !== "autre", plateforme: c.plateforme || banqueDe(deja, env), deja, ecrite: !!c.plateforme, qui: chez || premier, quiSur: !!chez || E.personnes.length < 2, date: lu.date && lu.date <= auj() ? lu.date : auj() };
}
// L : [{ id, nom, lu }], tous les documents gardés jusqu'ici. Ce qui a déjà été répondu pour l'un d'eux reste. o : { avant() -> ce qui s'affiche au-dessus, encore : le bouton pour en ajouter, fini() }.
export function poserDocs(L, o = {}) {
  if (!L.some((x) => P.docs.some((d) => d.id === x.id))) viderLignes(); // rien en commun : les réponses et les réglages d'avant ne suivent pas
  P.docs = L.map((x) => P.docs.find((d) => d.id === x.id) || docNeuf(x)); Object.assign(P, o);
  // Le catalogue dit si un code est une action ou un ETF, et donne un nom à une ligne qui n'en a pas.
  if (P.docs.some((d) => d.lu.lignes.some((l) => l.isin || (d.lu.photo && !l.classe)))) { const moi = P.docs; Catalogue.ouvrir(() => {}).then(() => { if (P.docs === moi) rendre(); }).catch(() => {}); }
}
export const poserLignes = (lu, nom, o = {}) => { viderLignes(); poserDocs([{ id: "d1", nom, lu }], o); };

const espece = (D) => (D.lu.liquidites > 0 ? [{ nom: `Espèces ${D.env ? envNom(D.env) : "du compte"}`, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: D.lu.liquidites, cout: null, devise: D.lu.devise, classe: "especes-titres" }] : []);
// Ce qui est corrigé à la main sur une ligne lue : une quantité, ce qu'elle vaut, le prix payé pour une part.
const CORR = { quantite: (v) => v, valeur: (v) => Math.round(v * 100), prixAchat: (v) => v * 100, cout: (v) => Math.round(v * 100) };
function corrigee(l, corr) {
  if (!corr) return l; const x = { ...l }; for (const k in corr) { const v = nombre(corr[k]); if (Number.isNaN(v) || v < 0) continue; x[k] = v ? CORR[k](v) : null; }
  if ("quantite" in corr || "valeur" in corr) { const v = x.valeur ?? (l.quantite > 0 && l.prix !== null ? Math.round(l.quantite * l.prix) : null); x.valeur = v; x.prix = x.quantite > 0 && v !== null ? v / x.quantite : null; if (!(x.quantite > 0)) x.cout ??= l.quantite > 0 && l.prixAchat !== null ? Math.round(l.quantite * l.prixAchat) : null; }
  return x;
}
// Les lignes déjà notées une par une dans ce compte : elles comptent déjà ce que dit le montant global.
// « Banque Exemple » et « Banque Exemple Vie » : la même maison, écrite plus ou moins longuement.
const memeMaison = (a, b) => { const x = plat(a), y = plat(b); return !x || !y || `${x} `.startsWith(`${y} `) || `${y} `.startsWith(`${x} `); };
const memeLieu = (a, D, env) => a.enveloppe === env && memeMaison(a.plateforme, D.plateforme) && (E.personnes.length < 2 || (a.qui || E.personnes[0]?.id) === D.qui);
// Dans un document où chaque ligne dit son compte, le lieu est celui de la ligne.
const lieuDe = (r) => (r.D.fixe ? { plateforme: r.ligne.plateforme || "", qui: r.ligne.qui || E.personnes[0]?.id } : r.D);
const CONTRATS = ["pea", "cto", "assurance-vie", "per"], enDetail = (D, env) => E.actifs.some((a) => memeLieu(a, D, env) && !CONTRATS.includes(a.classe) && (aParts(a) || a.valeur > 0));
function lignesDe(D) {
  const O = { enveloppe: D.env, plateforme: nomPlateforme(D.plateforme.trim()), qui: E.personnes.length > 1 && !D.fixe ? D.qui : null, premier: E.personnes[0]?.id, date: D.fixe ? null : D.date }, cle = (i) => `${D.id}-${i}`;
  let L = [...D.lu.lignes, ...espece(D)].map((l) => (D.lu.photo ? { ...l, photo: true } : l)).map((l, i) => { const c = P.choix[cle(i)] || {}, x = connaitre(l.isin), { classe, ...reste } = corrigee(l, c.corr), G = D.globaux ? E.actifs.filter((a) => a.classe === classe && memeLieu(a, D, l.enveloppe)) : []; if (D.fixe && c.classe && l.enveloppe && !envPossibles(classeDe(c)).includes(l.enveloppe)) reste.enveloppe = null; return { ...reste, nom: c.nom ?? ((G.length === 1 && G[0].nom) || l.nom || x?.nom || ""), ...(c.classe || classe || x ? { classe: c.classe || classe || x.classe } : {}) }; }).map((l) => (D.lu.photo && !l.classe && !l.isin && !devinerClasse(l, D.env) && genreDe(l.nom) ? { ...l, classe: genreDe(l.nom) } : l)), R = rapprocher(L, E.actifs, O);
  // Un document qui ne dit qu'une valeur, pour une ligne suivie en parts : les parts restent, le prix suit.
  const parts = (r) => { const a = r.actif && E.actifs.find((x) => x.id === r.actif), l = r.ligne; return a && aParts(a) && a.quantite > 0 && !(l.quantite > 0) && l.valeur > 0 && (!l.devise || l.devise === "EUR") ? a : null; };
  const gardees = R.map(parts); if (gardees.some(Boolean)) { L = L.map((l, i) => (gardees[i] ? { ...l, quantite: gardees[i].quantite, prix: l.valeur / gardees[i].quantite } : l)); R = rapprocher(L, E.actifs, O); }
  return R.map((r, i) => {
    const c = P.choix[cle(i)] || {}, l = r.ligne, etranger = !!l.devise && l.devise !== "EUR", vide = !(l.quantite > 0) && (etranger || l.valeur === null), nomme = !!l.nom.trim() || !!r.actif, avant = gardees[i], saut = avant && avant.prix > 0 && Math.abs(l.prix / avant.prix - 1) > 0.25;
    const detaille = !!D.globaux && !r.actif && enDetail(D, l.enveloppe), a = vide ? "non" : c.a ?? (detaille ? "non" : null) ?? (r.actif || (!nomme || r.choix.length ? null : r.classe ? "neuf" : null)); return { ...r, D, i: cle(i), c, a, etranger, vide, parts: avant?.quantite, detaille, saut: !!saut && a === r.actif && !c.parts, doute: a === null || (a !== "non" && a === r.actif && ((r.demander && !c.quoi) || (!!saut && !c.parts))) };
  });
}
// Le même jour, deux montants très différents, et rien ne dit que c'est la même plateforme : deux comptes différents, on compte les deux.
const ailleurs = (a, b) => { const x = vaut(a), y = vaut(b); return a.D.date === b.D.date && !a.D.plateforme?.trim() && !b.D.plateforme?.trim() && x > 0 && y > 0 && Math.abs(x - y) > 0.05 * Math.max(x, y); };
// Le même placement, au même endroit, dans deux documents : le plus récent compte, l'autre est mis de côté et le dit.
function lignes() {
  const T = P.docs.map((D) => ({ D, R: lignesDe(D) })), pris = new Map(), premier = E.personnes[0]?.id;
  for (const { R } of [...T].sort((x, y) => (x.D.date < y.D.date ? 1 : x.D.date > y.D.date ? -1 : 0))) for (const r of R) {
    if (r.vide || r.a === "non") continue; const l = r.ligne, ici = clePortefeuille({ classe: r.classe || "autre", enveloppe: l.enveloppe, plateforme: l.plateforme, qui: l.qui }, premier), K = [r.a && r.a !== "neuf" ? `id|${r.a}` : null, l.isin ? `${ici}|${l.isin}` : null, l.nom.trim() ? `${ici}|${plat(l.nom)}` : null].filter(Boolean), vu = K.map((k) => pris.get(k)).find((x) => x && x.D !== r.D && !ailleurs(x, r));
    if (vu && !r.c.a) { r.a = "non"; r.doute = false; r.lu = vu.D.nom; } else for (const k of K) if (!pris.has(k)) pris.set(k, r);
  }
  // Le total d'un compte et son détail dans le même dépôt : le détail compte, le total est mis de côté.
  for (const { D, R } of T) if (D.globaux) for (const r of R) { if (r.vide || r.a === "non" || r.c.a) continue; const env = r.ligne.enveloppe; if (P.double[r.a] === "oui" || T.some((x) => !x.D.globaux && x.R.some((y) => y.a !== "non" && y.ligne.enveloppe === env && !CONTRATS.includes(y.classe) && (!x.D.plateforme.trim() || !D.plateforme.trim() || plat(x.D.plateforme) === plat(D.plateforme)) && (E.personnes.length < 2 || x.D.qui === D.qui)))) { r.a = "non"; r.doute = false; r.detaille = true; } }
  return T.flatMap((x) => x.R);
}
const titre = (r) => h(E.actifs.find((x) => x.id === r.a)?.nom || r.ligne.nom || r.ligne.isin || "Sans nom"), qte = (q) => (E.reglages.discret ? "•••" : quantite(q)), dv = (d) => { try { return new Intl.DisplayNames("fr", { type: "currency" }).of(d); } catch { return d; } };
const vaut = (r) => { const l = r.ligne; return r.etranger ? null : l.quantite > 0 && l.prix !== null ? Math.round(l.quantite * l.prix) : l.valeur; };
const dette = (r) => !!classeDe({ classe: r.classe }).dette, plusieurs = () => P.docs.length > 1;
const detail = (r) => { const l = r.ligne; return l.quantite > 0 ? `${qte(l.quantite)}${r.etranger || l.prix === null ? "" : ` × ${eur(l.prix)}`}` : ""; };
const enumerer = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || ""), COMBLE = { cout: (v) => `ce que tu as payé, ${eur(v)}`, depuis: (v) => `la date d’achat, ${dateCourte(v)} ${v.slice(0, 4)}`, enveloppe: (v) => `le compte, ${envNom(v)}`, plateforme: (v) => `l’établissement, ${h(v)}`, isin: () => "le code", loyer: (v) => `le loyer, ${eur(v)} par mois`, charges: (v) => `les charges, ${eur(v)} par mois`, divAn: (v) => `ce qu’elle verse, ${eur(v)} par an`, divPart: (v) => `le dividende, ${eur(v)} par part`, mensualite: (v) => `la mensualité, ${eur(v)}`, emprunte: (v) => `la somme empruntée, ${eur(v)}`, taux: (v) => `le taux, ${qte(v)} %` };
const bouge = (r) => { const c = r.change, f = (k, v) => (v === null ? "vide" : k === "quantite" ? qte(v) : eur(v)), N = { quantite: "Quantité", prix: "Prix", prixAchat: "Prix d’achat", valeur: "Valeur" }; return [...Object.keys(c).map((k) => `${N[k]} : ${f(k, c[k][0])} → ${f(k, c[k][1])}`), ...(r.comble ? [`J’ajoute ${enumerer(Object.entries(r.comble).map(([k, v]) => COMBLE[k]?.(v)).filter(Boolean))}`] : [])]; };
const ecartDit = (r) => { const m = r.mouvement, n = m && `${qte(m.q)}${enParts(classeDe({ classe: r.classe })) ? ` part${m.q > 1 ? "s" : ""}` : ""}`; return !m ? "" : m.t === "achat" ? `${n} de plus : je note un achat au ${enLettres(m.d)}. Le premier achat ne bouge pas. Tu pourras changer la date dans la fiche.` : `${n} de moins : je note une vente au ${enLettres(m.d)}, sans gain. Tu pourras mettre son vrai prix dans la fiche.`; };
const rang = (r, sous) => `<button class="actif" data-k="imp-l${r.i}" data-a="imp-l" data-v="${r.i}"><span><b>${titre(r)}</b>${sous.filter(Boolean).map((t) => `<small>${t}</small>`).join("")}</span><span class="a-v"><b>${vaut(r) === null ? "Prix à noter" : eur(dette(r) ? -vaut(r) : vaut(r))}</b></span></button>`;
const puce = (r, k, v, t, on = false) => `<button class="puce ${on ? "on" : ""}" aria-pressed="${on}" data-a="imp-l-${k}" data-v="${r.i}" data-o="${h(v)}">${t}</button>`;
const ou = (a) => [a.enveloppe && envNom(a.enveloppe), a.plateforme, E.personnes.length > 1 && E.personnes.find((p) => p.id === (a.qui || E.personnes[0].id))?.nom].filter(Boolean).join(", ");
// Dans un fichier de courtier, le portefeuille dit les types possibles. Ailleurs, c'est la famille : celle du type deviné, du mot lu (« immobilier »), ou celle que la personne choisit.
const MOTS = { immobilier: "immobilier", scpi: "immobilier", crypto: "crypto", metal: "metaux", objet: "objets", crowdfunding: "projets", societe: "projets", livret: "disponible", compte: "disponible", dette: "dettes", contrat: "contrat" };
const famille = (r) => r.c.famille ?? (r.classe ? classeDe({ classe: r.classe }).groupe : MOTS[r.ligne.famille] || null);
const parPortefeuille = (r) => CLASSES.filter((c) => (r.classe && dette(r) ? c.dette : !c.dette && !c.contrat && envPossibles(c).includes(r.ligne.enveloppe || r.D.env || "cto")));
const classes = (r) => { const f = r.D.fixe && famille(r); if (f) return CLASSES.filter((c) => (f === "contrat" ? c.contrat : c.groupe === f) && !(c.contrat && r.ligne.quantite > 0 && c.id !== r.classe)); return r.D.fixe && (r.c.famille === "" || !r.ligne.enveloppe) ? [] : parPortefeuille(r); };
const familles = (r) => GROUPES.map((g) => puce(r, "famille", g.id, h(g.nom))), autreFamille = (r) => (r.D.fixe && classes(r).length ? puce(r, "famille", "", "Une autre famille") : "");
const COURANTS = ["action", "etf", "obligations", "fonds", "unites-de-compte", "fonds-euros", "altcoin", "private-equity"];

function doute(r) {
  const tete = `<div class="ligne-info"><span><b>${titre(r)}</b><small>${[detail(r), r.etranger && `prix en ${h(dv(r.ligne.devise))}`, r.ligne.isin, plusieurs() && h(r.D.nom)].filter(Boolean).join(", ")}</small></span><b>${vaut(r) === null ? "" : eur(vaut(r))}</b></div>`, carte = (q, corps) => `<div class="carte imp-doute" data-k="imp-d${r.i}">${tete}<p class="et">${q}</p>${corps}</div>`, puces = (L) => `<div class="puces">${L.join("")}${puce(r, "a", "non", "Ne pas importer")}</div>`;
  if (r.saut) return carte(`Tu as toujours ${qte(r.parts)}${enParts(classeDe({ classe: r.classe })) ? ` part${r.parts > 1 ? "s" : ""}` : ""} ?`, puces([puce(r, "parts", "1", "Oui, c’est le prix qui a bougé")]));
  if (r.a !== null) { const [x, y] = r.change.valeur || [0, 0], d = y - x; return carte(`${eur(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} : ça vient d’où ?`, `<div class="puces">${puce(r, "quoi", "versement", d > 0 ? "J’ai ajouté de l’argent" : "J’ai retiré de l’argent")}${puce(r, "quoi", "gain", d > 0 ? "Ça a pris de la valeur" : "Ça a baissé")}</div>`); }
  if (r.choix.length) return carte("C’est une ligne que tu as déjà ?", puces([...r.choix.slice(0, 4).map((x) => { const a = E.actifs.find((y) => y.id === x); return puce(r, "a", x, `Oui, ${h(a.nom)}${ou(a) ? ` (${h(ou(a))})` : ""}`); }), puce(r, "a", "neuf", "Non, c’est une nouvelle")]));
  if (!r.ligne.nom.trim()) return carte("Comment s’appelle ce placement ?", `<div class="puces">${puce(r, "ouvrir", "", "Écrire son nom")}${puce(r, "a", "non", "Ne pas importer")}</div>`);
  const C = classes(r); if (!C.length) return carte("C’est dans quelle famille ?", puces(familles(r)));
  const f = r.D.fixe && famille(r), T = f ? C.slice(0, 7) : C.filter((c) => COURANTS.includes(c.id)); return carte(f ? "C’est quoi, exactement ?" : "C’est quel type de placement ?", puces([...(T.length ? T : C.slice(0, 4)).map((c) => puce(r, "classe", c.id, h(c.nom))), f && T.length === C.length ? "" : puce(r, "ouvrir", "", "Un autre type"), autreFamille(r)]));
}
// Les lignes de ce portefeuille que le document ne montre plus : on le dit, on n'y touche pas.
/** Les lignes qu'un document complet ne contient plus, quand la personne a dit de reconstruire ce compte d'après lui. */
const aOter = (R) => P.docs.filter((D) => P.sans[D.id]).flatMap((D) => absentes(D, R));
function absentes(D, R) {
  if (D.fixe || D.lu.photo || !D.env || !D.lu.lignes.length) return []; const premier = E.personnes[0]?.id, vus = new Set(R.flatMap((r) => [r.actif, r.a, ...r.choix])), cle = (a) => clePortefeuille(a, premier), qui = E.personnes.length > 1 ? D.qui : null, M = R.filter((r) => r.D === D);
  // Le portefeuille du document : celui qu'on a nommé, et ceux des lignes reconnues. Aucune ligne reconnue : rien à comparer.
  const connues = E.actifs.filter((a) => M.some((r) => r.actif === a.id) && a.enveloppe === D.env), ici = new Set([clePortefeuille({ classe: "action", enveloppe: D.env, plateforme: D.plateforme, qui }, premier), ...connues.map(cle)]);
  return connues.length || D.plateforme.trim() ? E.actifs.filter((a) => a.enveloppe === D.env && aParts(a) && a.quantite > 0 && !vus.has(a.id) && ici.has(cle(a))) : [];
}
const info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, liste = (t, L, f) => (L.length ? `<div class="titre-bloc"><h2>${t}</h2></div><div class="carte liste">${L.map(f).join("")}</div>` : "");
// Déjà tenue à jour par un compte relié : reconnue seule, ou désignée par la personne.
const tenue = (r) => { if (r.suivi) return true; if (r.courtier && r.a === r.actif) return false; const a = r.a !== null && r.a !== "neuf" && r.a !== "non" && !r.ligne.lien && E.actifs.find((x) => x.id === r.a); return !!a?.lien && !!a.maj && a.maj >= (r.ligne.date || auj()); };
const garde = (r) => r.a !== null && r.a !== "non", bougee = (r) => (tenue(r) ? !!r.comble : r.a !== r.actif || !!r.garde || !!r.comble || Object.keys(r.change).length > 0), somme = (L) => L.reduce((t, r) => t + (dette(r) ? 0 : vaut(r) || 0), 0);
const choixEnv = (D) => `<div class="puces">${ENV.map((e) => `<button class="puce ${D.env === e ? "on" : ""}" aria-pressed="${D.env === e}" data-a="imp-env" data-v="${e}" data-d="${h(D.id)}">${envNom(e)}</button>`).join("")}</div>`, choixQui = (D, dit = true) => `<div class="puces">${E.personnes.map((p) => `<button class="puce ${dit && D.qui === p.id ? "on" : ""}" aria-pressed="${dit && D.qui === p.id}" data-a="imp-l-qui" data-v="${p.id}" data-d="${h(D.id)}">${h(p.nom || "Sans nom")}</button>`).join("")}</div>`;
// Le compte de ce document : ce que j'ai reconnu, et tout ce qu'on peut corriger.
const reglages = (D) => (D.fixe ? "" : `${D.globaux ? "" : `<div class="champ"><span class="et">C’est quel portefeuille ?</span>${choixEnv(D)}${D.devine ? `<small>Le document ne le dit pas. ${h(D.plateforme)} propose surtout ce compte, alors je l’ai mis là : change si je me trompe.</small>` : ""}</div>`}
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span>${choixQui(D)}</div>` : ""}
  <div class="deux">${champ("Banque ou plateforme", texte("imp-pf", D.plateforme, { ph: "Facultatif", max: 40, d: { d: D.id } }))}${champ("Prix du", `<input class="saisie" type="date" max="${auj()}" value="${D.date}" data-c="imp-l-date" data-d="${h(D.id)}">`)}</div>
  ${D.lu.date || D.lu.photo ? "" : info("Le fichier ne dit pas sa date : je prends aujourd’hui. Change-la si tu l’as téléchargé avant.")}${D.lu.lignes.some((l) => !l.devise) ? info(`${D.lu.photo ? "L’image" : "Le fichier"} ne dit pas sa monnaie : je compte en euros.`) : ""}`);
const prevenir = (D) => `${D.lu.avis.map((t) => info(h(t), "triangle-alert")).join("")}${D.lu.photo ? info("Lu sur une image : compare avec ton appli. Touche une ligne pour corriger un chiffre.", "image") : D.lu.sur < 0.8 ? info("Ce fichier est difficile à lire. Compare bien les montants avec ceux de ton courtier.", "triangle-alert") : ""}`;
function contenu(D, R, T) {
  const M = R.filter((r) => r.D === D), neuves = M.filter((r) => r.a === "neuf"), connues = M.filter((r) => garde(r) && r.a !== "neuf"), non = M.filter((r) => r.a === "non"), A = absentes(D, T), ventes = A.slice(0, 5);
  return `${liste(pluriel(neuves.length, "nouvelle ligne", "nouvelles lignes"), neuves, (r) => rang(r, [[h(classeDe({ classe: r.classe }).nom), detail(r), D.fixe && h(ou({ ...r.ligne, qui: r.ligne.qui || E.personnes[0]?.id }))].filter(Boolean).join(", "), r.etranger && `Prix en ${h(dv(r.ligne.devise))} : je note la quantité, tu mettras le prix en euros.`]))}
  ${liste(`${pluriel(connues.length, "ligne")} déjà chez toi`, connues, (r) => rang(r, tenue(r) ? ["Déjà là, et mise à jour toute seule par ton compte relié. Je ne l’ajoute pas.", ...bouge(r)] : r.a !== r.actif ? [`Remplace les chiffres de cette ligne : ${detail(r)}`] : r.garde ? [`Tu en as ${qte(r.garde.quantite)}, ce relevé plus ancien dit ${qte(r.garde.lu)} : je garde ${qte(r.garde.quantite)}.`, ...bouge(r)] : bouge(r).length ? [...bouge(r), ecartDit(r), r.courtier && ditGarde(E.actifs.find((x) => x.id === r.a))] : ["Rien ne change"]))}
  ${liste("Pas importées", non, (r) => rang(r, [r.vide ? (r.etranger ? `Montant en ${h(dv(r.ligne.devise))}, sans quantité : à ajouter à la main.` : "Je ne trouve ni quantité, ni montant.") : r.detaille ? "J’ai déjà le détail de ce compte : ce total le compterait deux fois. Touche pour l’ajouter quand même." : r.lu ? `Déjà lue dans ${h(r.lu)}. Touche pour la compter aussi ici.` : "Touche pour la remettre"]))}
  ${A.length ? info(`${A.length > 1 ? "Ces lignes ne sont" : "Cette ligne n’est"} pas dans ${plusieurs() ? "ce document" : "le fichier"} : ${A.slice(0, 5).map((a) => h(a.nom)).join(", ")}${A.length > 5 ? "…" : ""}. ${P.sans[D.id] ? `Je ${A.length > 1 ? "les" : "la"} retire quand tu valides.` : "Je n’y touche pas."} Si tu as vendu, note la vente${ventes.length ? " ici" : ` dans ${A.length > 1 ? "leur" : "sa"} fiche`}.`) : ""}${ventes.length ? `<div class="puces">${ventes.map((a) => `<button class="puce" data-a="mouvement" data-v="${h(a.id)}" data-t="vente">J’ai vendu ${h(a.nom)}</button>`).join("")}</div>` : ""}${A.length ? inter("imp-reconstruire", !!P.sans[D.id], `Mon fichier couvre tout ce compte : retirer ${A.length > 1 ? `ces ${A.length} lignes` : "cette ligne"}`, { aide: "Pour une erreur ou un doublon. Retirer efface la ligne ; une vente notée garde ton gain.", d: { d: D.id } }) : ""}`;
}
const ICONES = { pea: ["folder", 1], cto: ["folder-open", 2], "assurance-vie": ["umbrella", 3], per: ["shield", 5], crypto: ["bitcoin", 4] };
// Un document parmi plusieurs : une ligne qui dit où il va, et tout son détail quand on la touche.
function groupe(D, R) {
  const M = R.filter((r) => r.D === D), G = M.filter(garde), qui = E.personnes.length > 1 && !D.fixe && D.quiSur && E.personnes.find((p) => p.id === D.qui)?.nom, [i, t] = ICONES[D.env] || ["layers", 6], ou = D.fixe ? "Ton tableau Mon Cap" : D.globaux ? ["Le total de tes comptes", D.plateforme.trim(), qui].filter(Boolean).map(h).join(", ") : D.env ? [envNom(D.env), D.plateforme.trim(), qui].filter(Boolean).map(h).join(", ") : "Compte à choisir";
  return `<details class="carte imp-groupe imp-doc" data-k="imp-g${h(D.id)}"><summary>${pastille(i, t, 40)}<span><b>${ou}</b><small>${!G.length && M.length && M.every((r) => r.lu) ? `Déjà lu ailleurs` : pluriel(G.length, "placement")}, ${h(D.nom)}</small></span><em>${eur(somme(G))}</em>${ico("chevron-down", 18)}</summary>${prevenir(D)}${reglages(D)}${contenu(D, M, R)}<button class="lien discret" data-a="imp-oter" data-v="${h(D.id)}">${ico("x", 16)} Retirer ce document</button></details>`;
}
// Ce que le document ne dit pas : quel compte, ou à qui il est.
const sansCompte = (D) => !D.env && !D.fixe && !D.globaux, compteADire = (D) => !D.fixe && (sansCompte(D) || !D.quiSur);
const questionCompte = (D) => `<div class="carte imp-doute" data-k="imp-q${h(D.id)}"><div class="ligne-info"><span><b>${h(D.nom)}</b><small>${[pluriel(D.lu.lignes.length, "placement"), D.env && envNom(D.env), h(D.plateforme.trim())].filter(Boolean).join(", ")}</small></span><b>${eur(somme(lignesDe(D).filter(garde)))}</b></div>${!sansCompte(D) ? "" : `<p class="et">C’est quel compte ?</p>${choixEnv(D)}<button class="lien discret" data-a="imp-oter" data-v="${h(D.id)}">${ico("x", 16)} Retirer ce document</button>`}${D.quiSur ? "" : `<p class="et">Il est à qui ?</p>${choixQui(D, false)}<small>Sans réponse, je le mets chez ${h(E.personnes[0].nom || "la première personne")}.</small>`}</div>`;
// Un compte noté en un seul montant, et maintenant ses lignes : le même argent compterait deux fois. On demande une fois par compte, avant d'ajouter.
function doubles(R) {
  const T = new Map(); for (const r of R) { if (r.a !== "neuf" || r.D.globaux || !CONTRATS.includes(r.ligne.enveloppe) || CONTRATS.includes(r.classe)) continue; const a = E.actifs.find((x) => x.classe === r.ligne.enveloppe && x.valeur > 0 && !aParts(x) && memeLieu(x, lieuDe(r), r.ligne.enveloppe)); if (a) (T.get(a.id) ?? T.set(a.id, { a, R: [] }).get(a.id)).R.push(r); }
  return [...T.values()];
}
const questionDouble = ({ a, R }) => `<div class="carte imp-doute" data-k="imp-2${h(a.id)}"><div class="ligne-info"><span><b>${h(a.nom)}</b><small>déjà noté en un seul montant</small></span><b>${eur(a.valeur)}</b></div><p class="et">${pluriel(R.length, "ligne")} de ce compte : ${eur(somme(R))}. C’est le même argent ?</p><div class="puces"><button class="puce ${P.double[a.id] === "oui" ? "on" : ""}" aria-pressed="${P.double[a.id] === "oui"}" data-a="imp-l-double" data-v="${h(a.id)}" data-o="oui">Oui, le détail le remplace</button><button class="puce ${P.double[a.id] === "non" ? "on" : ""}" aria-pressed="${P.double[a.id] === "non"}" data-a="imp-l-double" data-v="${h(a.id)}" data-o="non">Non, garder les deux</button></div>${P.double[a.id] === "oui" ? `<small>Le montant global s’en va, ses lignes le remplacent.${a.ops?.some((o) => o.t === "revenu") ? " Les dividendes déjà notés restent." : ""}</small>` : ""}</div>`;
// Le montant global s'efface devant ses lignes. S'il porte des dividendes déjà notés, il reste à zéro pour ne pas les perdre.
const remplacer = (ids) => { E.actifs = E.actifs.flatMap((a) => (!ids.includes(a.id) ? [a] : a.ops?.some((o) => o.t === "revenu") ? [{ ...a, valeur: 0, cout: 0, ops: a.ops.filter((o) => o.t === "revenu"), maj: auj() }] : [])); };
export function apercuLignes() {
  if (!P.docs.length) return ""; const R = lignes(), D = R.filter((r) => r.doute), G = R.filter(garde), neuves = G.filter((r) => r.a === "neuf"), changees = G.filter((r) => r.a !== "neuf" && bougee(r)), la = G.length - neuves.length, non = R.filter((r) => r.a === "non"), sans = G.filter((r) => vaut(r) === null).length, perdues = D.filter((r) => r.a === null).length, un = plusieurs() ? null : P.docs[0], ventes = un ? absentes(un, R).slice(0, 5) : [], aDire = P.docs.filter((x) => (un ? x.globaux && !x.quiSur : compteADire(x))), X2 = doubles(R), sansDouble = X2.filter((x) => !P.double[x.a.id]).length;
  const autres = P.plus?.() || 0, n = neuves.length + changees.length, bloque = P.docs.some(sansCompte) || sansDouble > 0, geste0 = autres ? `Remplir ${pluriel(n + autres, "ligne")}` : !G.length ? "Rien à ajouter" : !n ? "C’est à jour" : !neuves.length ? `Mettre à jour (${n})` : changees.length ? `Ajouter et mettre à jour (${n})` : `Ajouter à mon patrimoine (${n})`, moins = (P.moins?.() || 0) + aOter(R).length, geste = moins ? (n + autres ? `${geste0}, en retirer ${moins}` : `Retirer ${pluriel(moins, "ligne")}`) : geste0, q = D.length + aDire.length + sansDouble;
  return `${parle(`J’ai trouvé ${pluriel(R.length, "ligne")} ${P.docs.some((d) => d.lu.format === "ia") ? `pour ton patrimoine${P.aussiMois?.() ? ", et d’autres pour ton mois, juste en dessous" : ""}` : `dans ${un ? h(un.nom) : `${P.docs.length} documents`}`}. ${la && neuves.length ? `${la > 1 ? `${la} sont` : "1 est"} déjà chez toi : je ne ${la > 1 ? "les" : "l’"}${la > 1 ? " " : ""}ajoute pas en double. ` : ""}${q ? `Réponds-moi pour ${q > 1 ? `les ${q}` : aDire.length && !D.length && !sansDouble ? "celui" : "celle"} à vérifier, le reste est ${un ? "prêt" : "rangé"}.` : !G.length ? "Rien à ajouter : regarde pourquoi plus bas." : !n ? (ventes.length ? `Le reste n’a pas changé, mais ${ventes.length > 1 ? `${ventes.length} de tes lignes ne sont plus` : `« ${h(ventes[0].nom)} » n’est plus`} dans ce fichier. Regarde plus bas.` : "Rien n’a changé depuis la dernière fois.") : neuves.length ? `${un ? "Regarde" : "Chaque document est dans son compte. Regarde"}, et ajoute tout d’un geste.` : "Regarde, et mets tout à jour d’un geste."}`)}${P.avant?.() || ""}
  ${un ? `${prevenir(un)}${reglages(un)}` : ""}
  ${q || X2.length ? `<div class="titre-bloc"><h2>${q ? `${q} à vérifier` : "Vérifié"}</h2></div><div class="imp-doutes">${aDire.map(questionCompte).join("")}${X2.map(questionDouble).join("")}${ouiATout(D)}${D.map(doute).join("")}</div>` : ""}
  ${un ? contenu(un, R, R) : `${P.docs.some((x) => !sansCompte(x)) ? `<div class="titre-bloc"><h2>Rangé dans tes comptes</h2></div>` : ""}${P.docs.filter((x) => !sansCompte(x)).map((x) => groupe(x, R)).join("")}`}
  ${G.some((r) => !dette(r)) ? `<div class="carte liste"><div class="ligne-info"><span><b>Total de ces lignes${G.some(dette) ? ", sans les dettes" : ""}</b><small>${sans ? `Sans compter ${pluriel(sans, "ligne")} au prix à noter` : !un ? `${pluriel(G.length, "placement")} dans ${P.docs.length} documents` : un.lu.verifie === true && !non.length && !D.length ? "Le même que celui du fichier" : `Au ${enLettres(un.date)}`}</small></span><b>${eur(somme(G))}</b></div></div>` : ""}
  ${perdues ? info(`${pluriel(perdues, "ligne")} sans réponse : je ne ${perdues > 1 ? "les " : "l’"}ajouterai pas.`) : ""}${P.encore?.() || ""}
  <div class="collant">${bouton(bloque ? (un && sansCompte(un) ? "Choisis d’abord le portefeuille" : "Réponds d’abord en haut") : geste, "imp-lignes-ok", { icone: "check", off: bloque || (!G.length && !autres && !moins) })}<button class="lien" data-a="${P.sortie || (un?.fixe ? "imp-l-retour" : "imp-autre")}">${un?.fixe ? "Ne rien ajouter" : un ? "Choisir un autre fichier" : "Tout recommencer"}</button></div>`;
}
// Beaucoup de lignes reconnues, une seule possible à chaque fois : un geste répond oui à toutes. Deux lignes lues pour une même ligne notée restent à départager.
const evidentes = (D) => { const X = D.filter((r) => r.a === null && !r.saut && r.choix.length === 1), n = new Map(); for (const r of X) n.set(r.choix[0], (n.get(r.choix[0]) || 0) + 1); return X.filter((r) => n.get(r.choix[0]) === 1); };
const ouiATout = (D) => { const X = evidentes(D); return X.length < 3 ? "" : `<div class="carte imp-doute imp-oui" data-k="imp-oui"><div class="ligne-info"><span><b>${X.length} lignes ressemblent à celles que tu as déjà</b><small>Je les ai mises face à face ci-dessous.</small></span></div>${bouton(`Oui, ce sont les mêmes (${X.length})`, "imp-l-memes", { icone: "check", cl: "creux" })}</div>`; };
// Corriger ce qui a été mal lu, sans quitter l'aperçu.
const champChiffre = (r, k, t, v) => champ(t, texte("imp-l-corr", r.c.corr?.[k] ?? (v === null ? "" : (k === "quantite" ? String(+(+v).toFixed(8)) : Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? v.toFixed(2) : String(+v.toFixed(4))).replace(".", ",")), { ph: "Facultatif", max: 16, d: { v: r.i, o: k } }).replace("<input ", '<input inputmode="decimal" '));
const chiffres = (r) => { const l = r.ligne, parts = l.quantite > 0, v = vaut(r); return `<details class="det" data-k="imp-corr" ${r.D.lu.photo ? "open" : ""}><summary><span>Corriger un chiffre</span></summary><div class="deux">${champChiffre(r, "valeur", "Valeur aujourd’hui, en euros", v === null ? null : v / 100)}${r.D.globaux ? "" : champChiffre(r, "quantite", "Nombre de parts", l.quantite)}</div>${parts ? champChiffre(r, "prixAchat", "Prix d’achat d’une part, en euros", l.prixAchat === null ? null : l.prixAchat / 100) : champChiffre(r, "cout", "Ce que tu as payé en tout, en euros", l.cout === null ? null : l.cout / 100)}</details>`; };
function feuilleLigne() {
  const r = lignes().find((x) => x.i === P.f); if (!r) return ""; const neuve = r.a === "neuf" || r.a === null;
  return feuille(titre(r), `<p class="doux">${[detail(r), r.ligne.isin, r.ligne.prixAchat !== null && !r.etranger ? `acheté ${eur(r.ligne.prixAchat)}` : ""].filter(Boolean).join(", ")}</p>
  ${neuve ? `${champ("Nom", texte("imp-l-nom", r.ligne.nom, { ph: "Le nom du placement", max: 60, d: { v: r.i } }))}${r.D.lu.photo && !r.etranger ? chiffres(r) : ""}${r.D.globaux ? "" : `<div class="champ"><span class="et">${classes(r).length ? "Type" : "Famille"}</span><div class="puces">${classes(r).length ? classes(r).map((c) => puce(r, "classe", c.id, h(c.nom), r.classe === c.id)).join("") + autreFamille(r) : familles(r).join("")}</div></div>`}` : r.a === "non" ? "" : `<p class="aide">${ico("info", 16)} <span>Je mets à jour les chiffres. Le nom et le type que tu as choisis ne bougent pas.</span></p>`}
  ${r.a === "non" || r.etranger || (neuve && r.D.lu.photo) ? "" : chiffres(r)}
  ${r.vide ? "" : r.a === "non" ? bouton("La remettre", "imp-l-a", { cl: "creux", icone: "plus", d: { v: r.i, o: "" } }) : bouton("Ne pas importer cette ligne", "imp-l-a", { cl: "creux", d: { v: r.i, o: "non" } })}`, { pied: bouton("C’est bon", "imp-l-fini") });
}
const choisir = (d, x) => { P.choix[d.v] = { ...P.choix[d.v], ...x }; vibrer(6); }, doc = (d) => P.docs.find((x) => x.id === d.d) || P.docs[0];
agir({
  "imp-env": (d) => { const D = doc(d); if (!D) return; D.env = d.v; D.devine = false; if (!D.ecrite) D.plateforme = banqueDe(D.deja || [], D.env); vibrer(6); rendre(); }, "imp-l-qui": (d) => { const D = doc(d); if (!D) return; D.qui = d.v; D.quiSur = true; vibrer(6); rendre(); }, "imp-pf": (d, el) => { const D = doc(d); if (D) { D.plateforme = el.value; D.ecrite = true; } }, "imp-l-date": (d, el) => { const D = doc(d); if (D && el.value && el.value <= auj()) D.date = el.value; rendre(); },
  "imp-l": (d) => { P.f = d.v; ouvrir("imp-ligne", feuilleLigne); }, "imp-l-ouvrir": (d) => { P.f = d.v; ouvrir("imp-ligne", feuilleLigne); }, "imp-l-retour": () => { retour(); viderLignes(); }, "imp-l-fini": () => { fermer(); rendre(); }, "imp-l-corr": (d, el) => { P.choix[d.v] = { ...P.choix[d.v], corr: { ...P.choix[d.v]?.corr, [d.o]: el.value } }; }, "imp-l-double": (d) => { P.double[d.v] = d.o; vibrer(6); rendre(); }, "imp-l-nom": (d, el) => { P.choix[d.v] = { ...P.choix[d.v], nom: el.value }; },
  "imp-l-classe": (d) => { choisir(d, { classe: d.o }); rendre(); }, "imp-l-famille": (d) => { choisir(d, { famille: d.o }); rendre(); }, "imp-l-quoi": (d) => { choisir(d, { quoi: d.o }); rendre(); }, "imp-l-memes": () => { for (const r of evidentes(lignes().filter((x) => x.doute))) P.choix[r.i] = { ...P.choix[r.i], a: r.choix[0] }; vibrer(); rendre(); }, "imp-l-parts": (d) => { choisir(d, { parts: true }); rendre(); }, "imp-l-a": (d) => { const r = lignes().find((x) => x.i === d.v); choisir(d, { a: d.o || (r?.lu || r?.detaille ? r.actif || "neuf" : undefined) }); fermer("imp-ligne"); rendre(); },
  "imp-reconstruire": (d) => { P.sans[d.d] = !P.sans[d.d]; vibrer(8); rendre(); },
  "imp-lignes-ok": () => {
    if (!P.docs.length) return; if (P.docs.some(sansCompte)) return dire("Dis-moi d’abord quel portefeuille c’est.", { ton: "non" }); const toutes = lignes(), R = toutes.filter(garde), X2 = doubles(R); if (X2.some((x) => !P.double[x.a.id])) return dire("Dis-moi d’abord si c’est le même argent.", { ton: "non" }); const partis = X2.filter((x) => P.double[x.a.id] === "oui").map((x) => x.a.id), { fini, aussi, arrivee, quoi } = P; const ote = aOter(toutes).map((a) => a.id); if (!R.length && !P.plus?.() && !P.moins?.() && !ote.length) return; P.ouvrir?.(); const change = new Set(R.filter(bougee).map((r) => r.a)), annuler = photo(); let x, plus;
    maj(() => { plus = aussi?.(R, toutes); x = integrer(E, R.map((r) => ({ ligne: r.ligne, actif: r.a === "neuf" ? null : r.a, classe: r.classe, quoi: r.c.quoi })), { jour: auj(), id }); if (partis.length || ote.length) remplacer([...partis, ...ote]); noterPatrimoine(); E.vus.depots = { ...E.vus.depots, portefeuille: auj() }; }); const revient = garderVersion(annuler, { quoi: quoi || "Tes documents importés", base: P.base?.() });
    const n = x.changes.filter((i) => change.has(i)).length;
    viderLignes(); fini?.(); vibrer(); if (x.crees.length || n) pluie(20); aller(arrivee || "patrimoine", {}, { racine: true }); dire([plus, x.crees.length && `${pluriel(x.crees.length, "ligne")} ajoutée${x.crees.length > 1 ? "s" : ""}`, n && `${n} mise${n > 1 ? "s" : ""} à jour`, ote.length && `${pluriel(ote.length, "ligne")} retirée${ote.length > 1 ? "s" : ""}`].filter(Boolean).join(", ") || "C’est à jour, rien n’a changé", { annuler: revient });
  },
});
