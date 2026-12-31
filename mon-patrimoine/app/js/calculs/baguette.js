// La baguette : relire le mois ou le patrimoine, et trouver ce qui n'a pas l'air à sa place. Module pur : il propose, il n'écrit que dans appliquer, à appeler dans maj().
//
// ausculterMois(E, m, { jour, epargne }) et ausculterPatrimoine(E, { jour, catalogue }) -> { vus: nombre de choses relues, L: [trouvaille] }
//   trouvaille : { cle, sur, nom, de, vers, dit, montant, lignes: [{ nom, date, montant }], choix: null | [{ v, texte }], geste }
//   sur : la baguette en est certaine, la case est cochée d'avance. choix : elle demande, rien n'est fait sans réponse.
//   catalogue(isin) -> { classe } ou null : ce que dit la liste des titres, si elle est chargée.
// appliquer(E, cle, choisies, { id, epargne }) : choisies = [{ t: trouvaille, v: réponse ou null }] -> nombre de choses changées.
// oublier(E, t, jour) : « laisser comme ça ». La baguette n'en reparle plus.
import { classer, plat, retenir, retenable } from "./classement.js";
import { importees, aRevoir, deplacerVers, retenirPour } from "./ranger.js";
import { nonCote } from "./rapprocher.js";
import { classeDuNom } from "./patrimoine.js";
import { classeDe, aParts } from "./mouvements.js";
import { arreterSuite, retirerComptes } from "./budget.js";
import { estLarge, pourPlusTard, reunis, semblable } from "./semblables.js";
import { accorderLies } from "./rembourser.js";
import { CATEGORIES } from "../contenu/marchands.js";
import { CLASSES, ENVELOPPES } from "../contenu/classes.js";
import { connu } from "../pepite/titres-connus.js";

/** Le nom sous lequel un « Non » est gardé. L'enregistrement n'accepte que des lettres, des chiffres et « _.:- », 64 au plus : une clé avec une virgule se perdait à la réouverture, et la question revenait. */
export const cleSure = (cle) => { const k = String(cle).replace(/[^\w.:-]/g, "_"); if (k.length <= 64) return k; let n = 7; for (const c of k) n = (n * 31 + c.codePointAt(0)) >>> 0; return `${k.slice(0, 52)}.${n.toString(36)}`; };
export const dejaDit = (E, cle) => !!(E.vus?.baguette?.[cleSure(cle)] || E.vus?.baguette?.[cle]);
const vu = dejaDit, jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, nomClasse = (c) => CLASSES.find((x) => x.id === c)?.nom || "", nomEnv = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "";
const ligne = (o) => ({ nom: o.note || o.nom || "", date: o.date || null, montant: Math.abs(o.montant || 0) });
export const oublier = (E, t, jour) => { E.vus.baguette = { ...E.vus.baguette, [cleSure(t.cle)]: jour }; };

// --- le mois ------------------------------------------------------------------------------------------------------
const HORS = { "virement-interne": ["Transfert entre tes comptes", "Ce n’est pas une dépense : l’argent est toujours à toi."], epargne: ["Placements et épargne", "Ce n’est pas une dépense : c’est de l’argent mis de côté."], "a-ignorer": ["À ne pas compter", "Tu avais écarté cette ligne."] };
// D'un poste à l'autre : "sur" si le commerçant ne laisse pas de doute, "peut-etre" si la personne a pu faire exprès, null si c'est son choix.
// Vacances, Cadeaux, Loisirs, un poste à son nom à elle : elle range par usage, on n'y touche pas. Une grande surface vend de tout : on ne la ramène en Courses que depuis Restaurant.
const PRECIS = new Set(["courses", "restaurant", "cafe", "essence", "transport", "parking", "voiture", "sante", "vetements", "animaux", "beaute", "tabac", "paris"]), NETS = new Set(["restaurant", "cafe", "essence", "transport", "parking", "sante", "animaux", "beaute"]), REPAS = new Set(["restaurant", "cafe"]);
// « avec Paul », « pour l’anniversaire » : une phrase écrite à la main dit pourquoi, pas où.
const EXPRES = /\b(?:avec|pour|anniv\w*|cadeaux?|fete)\b/;
const catDuPoste = (nom) => { const n = plat(nom); return Object.keys(CATEGORIES).find((k) => CATEGORIES[k].genre === "depense" && (plat(CATEGORIES[k].nom) === n || String(CATEGORIES[k].alias || "").split(",").includes(n))) || null; };
function doute(de, vers) { if (!PRECIS.has(de) || vers === "achats") return null; if (vers === "courses") return REPAS.has(de) ? "sur" : null; if (REPAS.has(de) && REPAS.has(vers)) return null; if ((de === "beaute" && vers === "sante") || (de === "sante" && vers === "beaute")) return null; return NETS.has(vers) ? "sur" : "peut-etre"; }

export function ausculterMois(E, m) {
  const L = [], ajouter = (t) => { if (!vu(E, t.cle)) L.push({ choix: null, lignes: [], dit: "", montant: 0, ...t }); }; if (!m) return { vus: 0, L };
  const ops = m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))), R = importees(m).length ? aRevoir(E, m) : { groupes: [], personnes: [] };
  // 1. Les lignes d'un relevé rangées en dépense alors qu'elles n'en sont pas, ou restées dans « Autres dépenses ».
  for (const g of R.groupes) ajouter({ cle: `mois:${g.cle}`, sur: true, nom: g.vers === "depense" ? (g.L.length > 1 ? `${g.L.length} dépenses` : ligne({ nom: g.L[0].nom }).nom) : g.L.length > 1 ? `${g.L.length} lignes` : g.L[0].nom, de: g.L[0].ou.d?.nom || "Revenus", vers: g.vers === "depense" ? g.poste : HORS[g.vers][0], dit: g.vers === "depense" ? "" : HORS[g.vers][1], montant: g.total, lignes: g.L.map(ligne), geste: { t: "groupe", g } });
  // 2. Une dépense dans un poste, alors que le commerçant en dit un autre : importée ou notée à la main.
  const pris = new Set(R.groupes.flatMap((g) => g.L.map((o) => o.ou.id))), contexte = { postes: m.depenses, charges: [], revenus: [], comptes: m.comptes, personnes: [...(E.personnes || []), { nom: E.prenom }], appris: E.appris };
  const T = ops.filter(({ d, o }) => !pris.has(o.id) && !o.garder && !o.rembourse && o.montant > 0 && (o.note || "").trim() && (!d.fin || !o.sig)).map(({ d, o }) => ({ id: o.id, date: o.date || `${m.cle}-01`, montant: -o.montant, libelle: o.sig ? String(o.sig).split("|").slice(2).join("|").replace(/#\d+$/, "") || o.note : o.note, nature: o.sig ? undefined : "carte", ou: { id: o.id, quoi: "depense", d, o } })), par = new Map();
  for (const x of T.length ? classer(T, contexte) : []) {
    const { d, o } = x.ou, ici = catDuPoste(d.nom); if (x.genre !== "depense" || !x.sur || !x.poste || x.poste === d.id || !CATEGORIES[x.cat] || x.cat === "autres" || x.cat === "proches") continue; const p = m.depenses.find((y) => y.id === x.poste) || m.depenses.find((y) => plat(y.nom) === plat(x.poste)); if (p === d || p?.fin) continue; let avis = doute(ici, x.cat); if (!avis || (!o.sig && EXPRES.test(plat(o.note)))) continue; if (!o.sig && plat(o.note).split(" ").length > 3) avis = "peut-etre";
    const nom = p?.nom || CATEGORIES[x.cat].nom; if (plat(nom) === plat(d.nom) || parents(x.cat).some((c) => plat(CATEGORIES[c]?.nom) === plat(d.nom)) || plat(o.note).includes(plat(d.nom))) continue; // le poste choisi dit déjà la même chose, en plus large
    const k = `${d.id}|${plat(nom)}`, g = par.get(k) ?? par.set(k, { d, nom, sur: avis === "sur", icone: p?.icone || CATEGORIES[x.cat].icone || "tag", L: [] }).get(k); g.L.push({ ...x, montant: -o.montant });
  }
  for (const g of par.values()) { const reste = g.L.filter((x) => !vu(E, `poste:${x.ou.id}`)); if (reste.length) ajouter({ cle: `postes:${reste.map((x) => x.ou.id).join(",")}`, ids: reste.map((x) => `poste:${x.ou.id}`), sur: g.sur, choix: g.sur ? null : [{ v: "oui", texte: `Oui, ${g.nom}` }, { v: "non", texte: `Non, garder dans ${g.d.nom}` }], dit: g.sur ? "" : "C’est peut-être plutôt ailleurs ?", nom: reste.length > 1 ? `${reste.length} dépenses` : reste[0].ou.o.note, de: g.d.nom, vers: g.nom, montant: reste.reduce((t, x) => t + x.ou.o.montant, 0), lignes: reste.map((x) => ligne(x.ou.o)), geste: { t: "poste", L: reste, poste: g.nom, icone: g.icone } }); }
  // 3. Un virement vers quelqu'un : elle seule ne peut pas savoir.
  for (const g of R.personnes) ajouter({ cle: `qui:${g.cle}`, sur: false, nom: g.nom, de: g.L[0].ou.d?.nom || "", vers: "", dit: g.L.length > 1 ? `${g.L.length} virements. C’est qui ?` : "Un virement. C’est qui ?", montant: g.total, lignes: g.L.map(ligne), choix: [{ v: "moi", texte: "Moi, un autre compte" }, { v: "proche", texte: "Un proche" }, { v: "non", texte: "Laisser là" }], geste: { t: "qui", g } });
  // 4. Peut-être notée deux fois : à la main, puis dans le relevé, ou deux fois à la main.
  const faits = new Set(); for (const [i, a] of ops.entries()) for (const b of ops.slice(i + 1)) {
    if (faits.has(a.o.id) || faits.has(b.o.id) || (a.o.sig && b.o.sig) || a.o.montant !== b.o.montant || !(a.o.montant > 0) || !a.o.date || !b.o.date || jours(a.o.date, b.o.date) > (a.o.sig || b.o.sig ? (a.d === b.d && a.o.montant % 100 ? 10 : 3) : 0)) continue; if (a.o.compte && b.o.compte && a.o.compte !== b.o.compte) continue; const na = plat(a.o.note), nb = plat(b.o.note);
    if (a.d !== b.d && !(na && nb && (na.includes(nb) || nb.includes(na)))) continue; if (!a.o.sig && !b.o.sig && na !== nb) continue; const m1 = a.o.sig ? b : a, autre = m1 === a ? b : a; faits.add(a.o.id); faits.add(b.o.id);
    ajouter({ cle: `double:${[a.o.id, b.o.id].sort().join(",")}`, sur: false, nom: autre.o.note || autre.d.nom, de: m1.d.nom, vers: "", dit: autre.o.sig ? "Notée à la main, et aussi lue dans ton relevé. C’est la même ?" : "Notée deux fois le même jour. C’est la même ?", montant: a.o.montant, lignes: [ligne({ ...a.o, nom: a.d.nom }), ligne({ ...b.o, nom: b.d.nom })], choix: [{ v: "oui", texte: "Oui, enlever la deuxième" }, { v: "non", texte: "Non, garder les deux" }], geste: { t: "enlever", op: m1.o.id } });
  }
  // 5. La même charge deux fois, ou comptée en charge et en dépense prévue.
  const C = m.charges.filter((x) => x.montant > 0); for (const [i, a] of C.entries()) for (const b of C.slice(i + 1)) if (a.montant === b.montant && a.compte === b.compte && (plat(a.nom) === plat(b.nom) ? !a.jour || !b.jour || a.jour === b.jour : semblable(a.nom, b.nom) === "meme" || (!!a.jour && a.jour === b.jour && a.montant % 100 !== 0))) ajouter({ cle: `charge:${a.id},${b.id}`, sur: false, nom: a.nom, de: "Charges fixes", vers: "", dit: plat(a.nom) === plat(b.nom) ? "Cette charge est écrite deux fois, avec le même montant." : `« ${b.nom} » a le même montant : c’est la même charge ?`, montant: a.montant, choix: [{ v: "oui", texte: "Enlever la deuxième" }, { v: "non", texte: "Garder les deux" }], geste: { t: "ligne", liste: "charges", id: b.id } });
  // De l'argent mis de côté, noté comme une facture : il sortirait deux fois, en charge et en épargne.
  if (E.parcours !== "budget") for (const c of C) if (pourPlusTard(c.nom)) ajouter({ cle: `cote:${c.id}`, sur: false, nom: c.nom, de: "Charges fixes", vers: "", dit: "C’est de l’argent que tu mets de côté ? Ce n’est pas une facture : noté ici, il compte deux fois.", montant: c.montant, choix: [{ v: "oui", texte: "L’enlever de mes charges" }, { v: "non", texte: "La garder" }], geste: { t: "ligne", liste: "charges", id: c.id } });
  // Une aide ou une paye écrite deux fois gonfle la fin du mois.
  const RV = m.revenus.filter((x) => x.montant > 0); for (const [i, a] of RV.entries()) for (const b of RV.slice(i + 1)) if (a.montant === b.montant && (a.jour || 0) === (b.jour || 0) && (plat(a.nom) === plat(b.nom) ? a.compte === b.compte : semblable(a.nom, b.nom) === "meme" || (semblable(a.nom, b.nom) === "proche" && a.compte === b.compte))) ajouter({ cle: `revenu:${a.id},${b.id}`, sur: false, nom: a.nom, de: "Revenus", vers: "", dit: plat(a.nom) === plat(b.nom) ? "Ce revenu est écrit deux fois, avec le même montant et le même jour." : `« ${b.nom} » a le même montant et le même jour : c’est le même versement ?`, montant: a.montant, choix: [{ v: "oui", texte: "Enlever le deuxième" }, { v: "non", texte: "Garder les deux" }], geste: { t: "ligne", liste: "revenus", id: b.id } });
  for (const c of C) { const d = m.depenses.find((x) => !x.fin && x.budget > 0 && (plat(x.nom) === plat(c.nom) || semblable(x.nom, c.nom) === "meme") && !x.ops?.length); if (d) ajouter({ cle: `deux:${c.id},${d.id}`, sur: false, nom: c.nom, de: "Charges fixes et dépenses prévues", vers: "", dit: "Comptée des deux côtés, elle part deux fois de ta fin de mois.", montant: d.budget, choix: [{ v: "oui", texte: "La garder en charge fixe" }, { v: "non", texte: "Garder les deux" }], geste: { t: "ligne", liste: "depenses", id: d.id } }); }
  // 6. Un nom large (« Streaming », « Abonnements ») à côté de ce qu'il réunit (Netflix, Spotify) : le même argent compté deux fois.
  for (const [liste, x] of [...C.map((c) => ["charges", c]), ...m.depenses.filter((d) => !d.fin && d.budget > 0 && !d.ops?.length).map((d) => ["depenses", d])]) { const D = estLarge(x.nom) ? reunis(x.nom, C.filter((y) => y !== x)) : []; if (D.length) ajouter({ cle: `reunis:${x.id}`, sur: false, nom: x.nom, de: liste === "charges" ? "Charges fixes" : "Dépenses prévues", vers: "", dit: `Tu as aussi ${D.slice(0, 3).map((y) => `« ${y.nom} »`).join(", ")}. C’est peut-être le même argent, compté deux fois.`, montant: x.montant ?? x.budget, choix: [{ v: "oui", texte: `Enlever « ${x.nom} »` }, { v: "non", texte: "Garder les deux" }], geste: { t: "ligne", liste, id: x.id } }); }
  // 7. Un livret noté parmi les comptes courants : son argent a l'air prêt à être dépensé.
  if (m.comptes.length > 1) for (const c of m.comptes) if (pourPlusTard(c.nom) && c.solde > 0 && m.comptes.some((y) => !pourPlusTard(y.nom))) ajouter({ cle: `compte:${c.id}`, sur: false, nom: c.nom, de: "Mes comptes", vers: "", dit: "Son argent est compté comme prêt à être dépensé ce mois-ci. Tu paies tes dépenses avec ?", montant: c.solde, choix: [{ v: "oui", texte: "Non, ne plus le compter" }, { v: "non", texte: "Oui, le garder" }], geste: { t: "compte", id: c.id } });
  return { vus: ops.length + [...m.charges, ...m.revenus].filter((x) => x.montant > 0).length + m.depenses.filter((x) => x.budget > 0).length, L: L.sort((a, b) => b.sur - a.sur || b.montant - a.montant) };
}
const parents = (c) => { const R = []; for (const p of String(CATEGORIES[c]?.parent || "").split(" ")) if (p) R.push(p); return R; };

// --- le patrimoine --------------------------------------------------------------------------------------------------
const TITRE = ["action", "etf", "fonds", "obligations", "autre", "altcoin", "unites-de-compte"], CRYPTO = ["bitcoin", "ethereum", "altcoin", "stablecoin"], LIVRETS = ["livret-a", "ldds", "lep", "cel", "pel", "livret-jeune"], MOT_ETF = /\b(?:etf|ucits|tracker|ishares|xtrackers|lyxor|msci|ftse|stoxx|s p 500|nasdaq 100|cac 40)\b/;
// Ce que le nom, le code ou la liste des titres disent de cette ligne. -> { classe, sur, dit } ou null.
function vraieClasse(a, catalogue) {
  const n = plat(a.nom), l = { nom: a.nom, isin: a.ref?.type === "isin" ? a.ref.code : a.isin, symbole: a.ref && a.ref.type !== "isin" ? a.ref.code : null }, k = a.classe; if (!n) return null;
  if (!["crypto", "pea"].includes(a.enveloppe) && TITRE.includes(k) && nonCote(l)) return /^(?:eqt|apollo)$/.test(n) ? { classe: "private-equity", sur: false, dit: "Chez un courtier, ce nom seul désigne souvent un fonds non coté, pas l’action en Bourse." } : { classe: "private-equity", sur: true, dit: "C’est un fonds non coté : il ne s’achète pas en Bourse comme une action." };
  const cat = l.isin && catalogue ? catalogue(l.isin) : null; if (cat?.classe && ["action", "etf", "fonds"].includes(k) && ["action", "etf"].includes(cat.classe) && cat.classe !== k) return { classe: cat.classe, sur: true, dit: cat.classe === "etf" ? "Son code est celui d’un ETF." : "Son code est celui d’une action." };
  if (["action", "obligations", "autre"].includes(k) && MOT_ETF.test(n)) return { classe: "etf", sur: true, dit: "D’après son nom, c’est un ETF : un panier de titres, pas une seule entreprise." };
  if (k === "livret-bancaire" || k === "autre") { const c = classeDuNom(a.nom); if (LIVRETS.includes(c)) return { classe: c, sur: k === "livret-bancaire", dit: "Son nom le dit. Son taux et son plafond seront les bons." }; if (k === "autre" && ["scpi", "bitcoin", "ethereum"].includes(c)) return { classe: c, sur: true, dit: "Son nom le dit." }; }
  if (cat?.classe) return null; const t = connu(a.nom); if (!t || t.approche) return null; if (CRYPTO.includes(t.genre) && ["action", "etf", "fonds", "autre"].includes(k) && !["pea", "assurance-vie", "per"].includes(a.enveloppe)) return { classe: t.genre, sur: !!t.net && t.genre !== "altcoin", dit: "C’est une crypto." };
  if (t.genre === "action" && ["etf", "autre"].includes(k) && !MOT_ETF.test(n)) return { classe: "action", sur: !!t.net, dit: "C’est une seule entreprise, pas un panier de titres." }; return null;
}
export function ausculterPatrimoine(E, { catalogue = null } = {}) {
  const L = [], A = E.actifs || [], ajouter = (t) => { if (!vu(E, t.cle)) L.push({ choix: null, lignes: [], dit: "", ...t }); }, val = (a) => (aParts(a) && a.quantite > 0 ? Math.round(a.quantite * (a.prix ?? a.prixAchat ?? 0)) : a.valeur || 0), premier = E.personnes?.[0]?.id;
  const change = new Set(); for (const a of A) { const c = classeDe(a); if (c.dette || a.genre || a.range) continue; const x = vraieClasse(a, catalogue); if (!x || x.classe === a.classe) continue; change.add(a.id); ajouter({ cle: `classe:${a.id}:${x.classe}`, sur: x.sur, nom: a.nom, de: c.nom, vers: nomClasse(x.classe), dit: x.dit, montant: val(a), ...(x.sur ? {} : { choix: [{ v: "oui", texte: `Oui, ${nomClasse(x.classe)}` }, { v: "non", texte: `Non, garder ${c.nom}` }] }), geste: { t: "classe", id: a.id, classe: x.classe } }); }
  for (const a of A) {
    const c = classeDe(a); if (c.dette || change.has(a.id)) continue; const e = a.enveloppe, dire = (cle, dit, V) => ajouter({ cle, sur: false, nom: a.nom || c.nom, de: `${c.nom}, ${nomEnv(e)}`, vers: "", dit, montant: val(a), choix: [...V.map((v) => ({ v, texte: nomEnv(v) })), { v: "non", texte: `Laisser dans ${nomEnv(e)}` }], geste: { t: "enveloppe", id: a.id } });
    if (["pea", "per"].includes(e) && c.groupe === "crypto") { dire(`env:${a.id}:${e}`, `Une crypto ne se loge pas dans un ${nomEnv(e)}.`, ["crypto", "cto"]); continue; }
    if (e === "pea" && ["livret-a", "ldds", "lep"].includes(c.id)) { dire(`env:${a.id}:${e}`, "Un livret est un compte à part, il n’est pas dans un PEA.", ["livret"]); continue; }
    if (e === "pea" && c.id === "action") { const t = connu(a.nom); if (t && !t.approche && t.net && t.pea === false && t.genre === "action") dire(`env:${a.id}:${e}`, "En principe, cette entreprise n’entre pas dans un PEA. Elle est peut-être dans ton compte-titres.", ["cto"]); }
  }
  for (const [i, a] of A.entries()) for (const b of A.slice(i + 1)) {
    if (a.classe !== b.classe || plat(a.nom) !== plat(b.nom) || !plat(a.nom) || (a.enveloppe || null) !== (b.enveloppe || null) || plat(a.plateforme) !== plat(b.plateforme) || (a.qui || premier) !== (b.qui || premier) || a.ref?.code !== b.ref?.code) continue; const va = val(a), vb = val(b); if (!va || Math.abs(va - vb) > va * 0.005 || (a.quantite || 0) !== (b.quantite || 0)) continue; const garde = (b.ops?.length || 0) > (a.ops?.length || 0) ? b : a, copie = garde === a ? b : a;
    ajouter({ cle: `copie:${a.id},${b.id}`, sur: false, nom: a.nom, de: [classeDe(a).nom, nomEnv(a.enveloppe)].filter(Boolean).join(", "), vers: "", dit: "Cette ligne est écrite deux fois, avec le même montant.", montant: vb, choix: [{ v: "oui", texte: "Enlever la copie" }, { v: "non", texte: "Garder les deux" }], geste: { t: "copie", id: copie.id } });
  }
  // Le total d'un contrat (« PEA Exemple ») à côté de ses lignes, ou la même crypto sous deux noms : le même argent deux fois.
  const ENVS = { pea: "pea", "pea-pme": "pea", cto: "cto", "assurance-vie": "assurance-vie", "assurance-vie-lux": "assurance-vie", capitalisation: "assurance-vie", per: "per" }, PIECES = { bitcoin: /^(?:btc|xbt|bitcoins?)$/, ethereum: /^(?:eth|ether|ethereum)$/ };
  for (const a of A) { const e = ENVS[a.classe]; if (!e || !val(a)) continue; const D = A.filter((b) => b !== a && b.enveloppe === e && !ENVS[b.classe] && !classeDe(b).dette && val(b) && (!plat(a.plateforme) || !plat(b.plateforme) || plat(a.plateforme) === plat(b.plateforme)) && (a.qui || premier) === (b.qui || premier)), s = D.reduce((t, b) => t + val(b), 0); if (D.length && Math.abs(val(a) - s) <= s * 0.25) ajouter({ cle: `total:${a.id}`, sur: false, nom: a.nom, de: classeDe(a).nom, vers: "", dit: `C’est un total, et tu as aussi le détail : ${D.slice(0, 3).map((b) => `« ${b.nom} »`).join(", ")}${D.length > 3 ? "…" : ""}. C’est le même argent ?`, montant: val(a), choix: [{ v: "oui", texte: "Oui, enlever le total" }, { v: "non", texte: "Non, garder les deux" }], geste: { t: "copie", id: a.id } }); }
  for (const [i, a] of A.entries()) for (const b of A.slice(i + 1)) { const R = PIECES[a.classe]; if (!R || a.classe !== b.classe || plat(a.nom) === plat(b.nom) || !R.test(plat(a.nom)) || !R.test(plat(b.nom)) || !(a.quantite > 0) || Math.abs(a.quantite - (b.quantite || 0)) > a.quantite * 0.001) continue; const copie = (b.ops?.length || 0) > (a.ops?.length || 0) ? a : b, garde = copie === a ? b : a; ajouter({ cle: `copie:${a.id},${b.id}`, sur: false, nom: copie.nom, de: classeDe(copie).nom, vers: "", dit: `La même quantité que « ${garde.nom} ». C’est la même pièce, notée deux fois ?`, montant: val(copie), choix: [{ v: "oui", texte: "Enlever la copie" }, { v: "non", texte: "Garder les deux" }], geste: { t: "copie", id: copie.id } }); }
  return { vus: A.length, L: L.sort((a, b) => b.sur - a.sur || b.montant - a.montant) };
}

// --- corriger -------------------------------------------------------------------------------------------------------
export function appliquer(E, cle, choisies, { id, jour, epargne = true }) {
  let n = 0; const m = () => E.mois[cle], laisser = (t) => { for (const c of t.ids || [t.cle]) oublier(E, { cle: c }, jour); };
  for (const { t, v } of choisies) {
    const g = t.geste; if (t.choix && v === "non" && g.t !== "qui") { laisser(t); continue; }
    if (g.t === "groupe" && m()) { deplacerVers(m(), g.g.L, g.g, { epargne, id }); for (const l of g.g.L) accorderLies(E, cle, l.ou.id); n++; }
    else if (g.t === "poste" && m()) { deplacerVers(m(), g.L, { vers: "depense", poste: g.poste, icone: g.icone }, { epargne, id }); for (const l of g.L) { const o = m().depenses.flatMap((d) => d.ops || []).find((y) => y.id === l.ou.id); if (o) accorderLies(E, cle, o.id); if (l.ou.o.sig && retenable(l)) E.appris = retenir(E.appris || { marchands: {}, formats: {} }, l, { genre: "depense", nom: g.poste, icone: g.icone }); } n++; }
    else if (g.t === "qui" && m()) { const l = g.g.L[0], ou = l.ou.d; if (v === "non") { retenirPour(E, l, { genre: "depense", nom: ou?.nom, icone: ou?.icone }); laisser(t); continue; } const proche = { genre: "depense", nom: "Envoyé à des proches", icone: "send" }; deplacerVers(m(), g.g.L, v === "moi" ? { vers: "virement-interne" } : { vers: "depense", poste: proche.nom, icone: proche.icone }, { epargne, id }); retenirPour(E, l, v === "moi" ? { genre: "virement-interne" } : proche); for (const x of g.g.L) accorderLies(E, cle, x.ou.id); n++; }
    else if (g.t === "enlever" && m()) { m().depenses = m().depenses.map((d) => ({ ...d, ops: (d.ops || []).filter((o) => o.id !== g.op) })); accorderLies(E, cle, g.op); n++; }
    else if (g.t === "compte" && m()) { for (const k of Object.keys(E.mois)) if (k >= cle && E.mois[k].comptes.some((c) => c.id === g.id) && E.mois[k].comptes.length > 1) E.mois[k] = retirerComptes(E.mois[k], [g.id]); n++; }
    else if (g.t === "ligne" && m()) { arreterSuite(E.mois, cle, g.liste, g.id); if (m()[g.liste].some((x) => x.id === g.id)) m()[g.liste] = m()[g.liste].filter((x) => x.id !== g.id); n++; }
    else if (g.t === "classe") { const i = E.actifs.findIndex((a) => a.id === g.id); if (i >= 0) { E.actifs[i] = { ...E.actifs[i], classe: g.classe }; n++; } }
    else if (g.t === "enveloppe") { const i = E.actifs.findIndex((a) => a.id === g.id); if (i >= 0 && v) { E.actifs[i] = { ...E.actifs[i], enveloppe: v }; n++; } }
    else if (g.t === "copie") { const avant = E.actifs.length; E.actifs = E.actifs.filter((a) => a.id !== g.id); n += avant - E.actifs.length; }
  }
  return n;
}
