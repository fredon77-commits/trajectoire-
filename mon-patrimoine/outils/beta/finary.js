// Lecture d'un compte Finary, en lecture seule, pour le propriétaire de la page et lui seul (voir finary-page.js). Ses conditions en réservent l'usage au compte de la personne elle-même : ceci n'entre jamais dans app/, sauf accord écrit.
//
// lireFinary(outil, entrée) : trois outils de lecture, aucun autre ne passe. C'est « appeler » plus bas.
// comptes(appeler) -> { comptes: [{ id, nom, type, banque, devise, valeur, taux, lu, souci }], avis }
// lignes(appeler, comptesChoisis, { mouvements = true, ou (compte, lignes) -> bool, avance }) -> { lignes, avis, lus, controle } : lus = les comptes lus en entier ; controle = [{ id, nom, dit, lu, rate, juste }], le total de Finary face à la somme des lignes. À donner à rapprocher() puis integrer() (calculs/rapprocher.js).
// accorder(lignes, comptes, actifs, { premier }) : dit à chaque ligne à quelle ligne déjà notée elle ressemble (sur : la même, peut : à demander).
// suivis(E) -> les actifs reliés. arreter(E, garder) : à appeler dans maj(). garder : true laisse les lignes, false les enlève.
import { classeDuNom, classeDe } from "../../app/js/calculs/patrimoine.js";
import { aParts, enveloppeDe } from "../../app/js/calculs/mouvements.js";
import { nonCote } from "../../app/js/calculs/rapprocher.js";
import { appel, perdu } from "./pont.js";

// À déclarer en plus dans la page, à l'identique, chez son propriétaire seulement.
export const SERVEUR = { server: "Finary", tools: ["accounts", "holdings", "investment_transactions"] };
const CONTENU = { accounts: "data", holdings: "data", investment_transactions: "transactions" };
export const lireFinary = (outil, entree) => appel("Finary", outil, entree, { serveurs: [SERVEUR], contenu: CONTENU });

const AVEC_LIGNES = ["investment", "crypto", "real-estate", "startup", "other"], PARTS = ["security-holdings", "crypto-holdings", "scpi-holdings", "precious-metal-holdings"];
// Un nombre parfois écrit en texte. Vide ou absent : inconnu, jamais zéro.
const nombre = (x) => { if (typeof x === "string") x = x.trim() === "" ? NaN : Number(x.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); return typeof x === "number" && Number.isFinite(x) ? x : null; };
const total = (x) => { const n = nombre(x); return n === null ? null : Math.round(n * 100); }, unite = (x) => { const n = nombre(x); return n === null ? null : +(n * 100).toFixed(8); }, mot = (x) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 80) : ""), jour = (x) => String(x || "").match(/^\d{4}-\d\d-\d\d/)?.[0] || null;

// Le titre relié à la ligne donne son nom et ses codes. Son prix est dans sa propre monnaie : il ne sert que si c'est aussi celle de la ligne. « asset » n'est pas un titre.
const trouver = (d, inclus) => (d ? inclus.find((y) => y.id === d.id && (!d.type || !y.type || y.type === d.type)) : null);
const relie = (x, inclus) => { let r = {}; for (const [k, { data } = {}] of Object.entries(x.relationships || {})) if (k !== "asset") for (const d of [data].flat()) r = { ...trouver(d, inclus)?.attributes, ...r }; return r; };
const GENRES = [["etf", /\betf\b|tracker/], ["obligations", /bond|obligation/], ["fonds", /fund|fonds|opc|sicav|fcp/], ["action", /stock|equity|share|action/]], genre = (r) => { const t = `${r.security_type ?? r.kind ?? r.category ?? ""}`.toLowerCase(); return GENRES.find(([, m]) => m.test(t))?.[0] || null; };

// À qui est un compte, quand Finary le dit. La forme n'est pas promise : on suit ce qui parle d'une personne, et sans nom on ne devine rien.
const GENS = /owner|member|profile|person|holder/i, nomDe = (x) => mot(x?.fullname ?? x?.full_name ?? ([x?.firstname ?? x?.first_name, x?.lastname ?? x?.last_name].filter(Boolean).join(" ") || x?.name));
function gens(c, I) {
  const N = new Set(), vus = new Set(), suivre = (x, n) => { for (const [k, r] of Object.entries(x?.relationships || {})) if (GENS.test(k)) for (const d of [r?.data].flat().filter(Boolean)) { const cle = `${d.type}|${d.id}`; if (vus.has(cle)) continue; vus.add(cle); const y = trouver(d, I); if (!y) continue; const t = GENS.test(`${y.type}`) ? nomDe(y.attributes) : ""; if (t) N.add(t); if (n < 2) suivre(y, n + 1); } };
  suivre(c, 0); for (const [k, v] of Object.entries(c.attributes || {})) if (GENS.test(k) && Array.isArray(v)) for (const y of v) { const t = typeof y === "string" ? mot(y) : nomDe(y); if (t) N.add(t); } return [...N];
}
export async function comptes(appeler) {
  const r = await appeler("accounts", {}), avis = [], soucis = new Map(), permis = Array.isArray(r?.accepts_transactions) ? new Set(r.accepts_transactions) : null; for (const s of r?.sync_warnings || []) { for (const i of s.account_ids || []) soucis.set(i, jour(s.last_successful_sync_at)); avis.push(`${mot(s.institution_name) || "Une banque"} ne se met plus à jour${jour(s.last_successful_sync_at) ? ` depuis le ${jour(s.last_successful_sync_at).split("-").reverse().join("/")}` : ""}. Ses montants peuvent être anciens.`); }
  return { avis, comptes: (r?.data || []).map((c) => { const a = c.attributes || {}, I = r.included || [], k = trouver(c.relationships?.institution_connection?.data, I), b = trouver(k?.relationships?.institution?.data, I)?.attributes ?? k?.attributes; return { id: String(c.id), nom: mot(a.name) || "Compte sans nom", type: a.account_type || "other", banque: mot(b?.institution_name ?? b?.name), gens: gens(c, I), mouvements: permis ? permis.has(c.id) : a.account_type === "investment", devise: a.currency || "EUR", valeur: total(a.full_value_eur) ?? (!a.currency || a.currency === "EUR" ? total(a.balance) : null), taux: nombre(a.annual_yield_percent), lu: soucis.get(String(c.id)) || null, vu: jour(a.updated_at), souci: soucis.has(String(c.id)) }; }) };
}
export const enveloppe = (c) => { const n = c.nom.toLowerCase(); return c.type === "crypto" ? "crypto" : /\bpea\b/.test(n) ? "pea" : /assurance.?vie/.test(n) ? "assurance-vie" : /\bper\b/.test(n) ? "per" : /\bcto\b|compte.?titres?/.test(n) ? "cto" : c.type === "saving" || c.type === "checking" ? "livret" : null; };
const classeDette = (n) => (/immo|maison|appart/i.test(n) ? "credit-immo" : /auto|voiture/i.test(n) ? "credit-auto" : /[ée]tudiant/i.test(n) ? "credit-etudiant" : /renouvelable|revolving/i.test(n) ? "revolving" : /conso/i.test(n) ? "credit-conso" : "autre-dette");
const classeCompte = (c) => (c.type === "checking" ? "compte-courant" : c.type === "saving" ? classeDuNom(c.nom) || "livret-bancaire" : ["loan", "credit"].includes(c.type) ? classeDette(c.nom) : c.type === "startup" ? "parts-societe" : c.type === "real-estate" ? (/r[ée]sidence principale/i.test(c.nom) ? "residence" : null) : null);
function classeLigne(type, a, c, titre = {}) {
  const n = mot(a.name), s = mot(a.symbol).toUpperCase();
  return { "crypto-holdings": s === "BTC" ? "bitcoin" : s === "ETH" ? "ethereum" : /^(USDT|USDC|DAI|EURC|FDUSD)$/.test(s) ? "stablecoin" : "altcoin", "fiat-holdings": c.type === "investment" ? "especes-titres" : "especes", "fond-euro-holdings": "fonds-euros", "scpi-holdings": "scpi", "crowdlending-holdings": "crowdlending", "precious-metal-holdings": /argent|silver/i.test(`${titre.metal || ""} ${n}`) ? "argent" : /platin|palladium/i.test(`${titre.metal || ""} ${n}`) ? "platine" : "or", "loan-holdings": classeDette(`${n} ${c.nom}`), "real-estate-holdings": /r[ée]sidence principale/i.test(`${n} ${c.nom}`) ? "residence" : null, "security-holdings": nonCote({ nom: `${n} ${mot(titre.name)}`, isin: mot(a.isin ?? titre.isin) }) ? "private-equity" : genre(titre) }[type] || null;
}
// Finary écrit ses lignes de deux façons, selon le compte : « security-holdings » avec un id, ou « security » tout court et sans id (vu le 30/12/2026). Une seule forme en sort, et deux lignes sans id ne passent jamais pour la même.
const COURTS = { cash: "fiat", "fonds-euro": "fond-euro", securities: "security", "precious-metals": "precious-metal", "real-estates": "real-estate" };
// Sans identifiant, une ligne se reconnaît à son compte, son type et son nom, et au rang parmi ses jumelles : jamais à sa place dans la liste, qui change. L'empreinte n'a que des lettres et des chiffres : elle ressort intacte d'un enregistrement.
const empreinte = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return `n${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`; };
const enForme = (h, rang) => { const t = String(h.type || "").replace(/_/g, "-").replace(/-holdings?$/, ""), k = `${t}|${h.attributes?.isin || h.attributes?.name || ""}`; return { ...h, id: h.id ?? h.attributes?.holding_id ?? rang(k), type: `${COURTS[t] || t}-holdings` }; };
async function toutesLesLignes(appeler, c, avis) {
  const L = [], I = [], vus = new Set(), N = new Map(), rang = (k) => { const n = N.get(k) || 0; N.set(k, n + 1); return empreinte(`${c.id}|${k}|${n}`); };
  for (let offset = 0, tour = 0; tour < 20; tour++) { const r = await appeler("holdings", { account_id: c.id, limit: 200, offset }), D = (r?.data || []).map((h) => enForme(h, rang)); for (const h of D) if (!vus.has(h.id)) { vus.add(h.id); L.push(h); } I.push(...(r?.included || [])); offset += D.length; if (!r?.meta?.has_more || !D.length) return { L, I }; }
  avis.push(`${c.nom} : toutes les lignes n’ont pas pu être lues.`); return { L, I, coupe: true };
}
// Les achats, ventes et dividendes, par ligne. Rien si la lecture n'est pas complète.
async function mouvementsDe(appeler, c) {
  const M = {}, curseurs = new Set(); let cursor;
  for (let tour = 0; tour < 30; tour++) {
    const r = await appeler("investment_transactions", { account_id: c.id, ...(cursor ? { cursor } : {}) });
    for (const [i, t] of (r?.transactions || []).entries()) {
      const type = { buy: "achat", sell: "vente", dividend: "revenu" }[t.transaction_type], h = t.source_holding_id || t.holding_id; if (!type || !h) continue; const q = nombre(t.quantity), m = total(t.amount), p = unite(t.unit_price), d = jour(t.date), O = (M[h] ??= []);
      const montant = m !== null ? Math.abs(m) : q !== null && p !== null ? Math.round(Math.abs(q) * p) : null; if (!d || (t.currency && t.currency !== "EUR") || montant === null || (type !== "revenu" && !q)) { O.trou = true; continue; }
      O.push({ id: `f${t.id ? String(t.id).slice(0, 40) : `${tour}.${i}`}`, d, t: type, q: type === "revenu" ? null : Math.abs(q), prix: type === "revenu" ? null : p ?? montant / Math.abs(q), montant, lu: true });
    }
    if (r?.complete !== false || !r?.next_cursor) return r?.complete === false ? null : M; if (curseurs.has(r.next_cursor)) return null; curseurs.add((cursor = r.next_cursor));
  }
  return null;
}
const pareil = (a, b) => Math.abs(a - b) <= Math.max(100, Math.abs(b) * 0.005), vaut = (l) => (l.devise && l.devise !== "EUR" ? null : l.quantite > 0 && l.prix !== null ? l.quantite * l.prix : l.valeur);
// Une ligne en dollars dans un compte dont Finary donne le total en euros : ce qui manque au total dit son taux. Une seule monnaie étrangère à la fois, et un taux plausible, sinon la ligne reste à compléter.
const TAUX = { USD: [0.6, 1.3], GBP: [0.9, 1.6], CHF: [0.7, 1.4] };
function convertir(L, c) {
  const D = L.filter((l) => l.devise && l.devise !== "EUR"), m = D[0]?.devise, reste = L.filter((l) => !D.includes(l)); if (!D.length || c.valeur === null || !TAUX[m] || D.some((l) => l.devise !== m || !(l.valeur > 0)) || reste.some((l) => vaut(l) === null)) return;
  const t = (c.valeur - reste.reduce((x, l) => x + vaut(l), 0)) / D.reduce((x, l) => x + l.valeur, 0); if (!(t >= TAUX[m][0] && t <= TAUX[m][1])) return;
  for (const l of D) Object.assign(l, { valeur: Math.round(l.valeur * t), prix: l.quantite > 0 ? (l.valeur * t) / l.quantite : null, prixAchat: null, cout: null, ops: null, devise: "EUR" }); // le prix d'achat dépend du taux du jour de l'achat : inconnu
}
async function lireCompte(appeler, c, mouvements) {
  const R = [], avis = [], commun = { plateforme: c.banque || "", enveloppe: c.enveloppe ?? enveloppe(c), date: c.lu || null, ...(c.vu ? { le: c.vu } : {}), ...(c.qui ? { qui: c.qui } : {}) }, rouge = c.type === "checking" && c.valeur < 0, compte = (x = {}) => R.push({ ...commun, nom: c.nom, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: c.valeur === null ? null : rouge ? 0 : Math.abs(c.valeur), cout: null, devise: c.valeur === null ? c.devise : "EUR", taux: c.taux, classe: classeCompte(c), lien: { source: "finary", id: `c:${c.id}`, compte: c.id }, ...x });
  if (["loan", "credit"].includes(c.type)) { // un crédit : ce qu'il reste à payer, sa mensualité, la somme empruntée, son taux
    let t = {}; try { const { L } = await toutesLesLignes(appeler, c, []); if (L.length === 1) t = L[0].attributes || {}; } catch (e) { if (perdu(e)) throw e; }
    const reste = total(t.current_value) ?? (c.valeur === null ? null : Math.abs(c.valeur)), mensualite = total(t.monthly_repayment), emprunte = total(t.total_amount), taux = nombre(t.interest_rate) ?? c.taux, eu = !t.currency || t.currency === "EUR"; compte({ ...(eu && reste !== null ? { valeur: Math.abs(reste), devise: "EUR" } : {}), taux, ...(eu && (mensualite || emprunte) ? { fiche: { ...(mensualite ? { mensualite } : {}), ...(emprunte ? { emprunte } : {}) } } : {}) }); return { lignes: R, avis, lu: true };
  }
  if (!AVEC_LIGNES.includes(c.type)) { compte(); if (rouge) compte({ nom: `Découvert ${c.nom}`, classe: "decouvert", enveloppe: null, valeur: -c.valeur, taux: null, lien: { source: "finary", id: `d:${c.id}`, compte: c.id } }); return { lignes: R, avis, lu: true }; } // un compte dans le rouge est une dette, jamais un montant négatif
  const { L, I, coupe } = await toutesLesLignes(appeler, c, avis); if (!L.length) { if (c.valeur) compte(); return { lignes: R, avis, lu: !coupe }; } // un compte vidé n'ajoute pas une ligne à 0 €
  let M = null; if (c.mouvements && c.type === "investment" && (typeof mouvements === "function" ? mouvements(c, L) : mouvements)) try { M = await mouvementsDe(appeler, c); } catch (e) { if (perdu(e)) throw e; avis.push(`${c.nom} : les achats et les ventes n’ont pas pu être lus. Les quantités et les prix, si.`); }
  for (const h of L) {
    const liquide = h.type === "fiat-holdings", titre = liquide ? {} : relie(h, I), a = Object.fromEntries(Object.entries(h.attributes || {}).filter(([, v]) => v !== null && v !== undefined)), devise = a.currency || a.current_value_currency || c.devise, q = PARTS.includes(h.type) ? nombre(a.quantity) : null, parts = q > 0, valeur = total(a.current_value), i = String(a.holding_id || h.id), O = M?.[a.holding_id];
    if (PARTS.includes(h.type) && q === 0) continue; if (liquide && !(valeur > 0)) continue;
    // Le prix de la ligne, sinon celui du titre dans la même monnaie. S'il contredit la valeur donnée par Finary, c'est la valeur qui compte.
    let prix = unite(a.current_price) ?? (titre.current_price_currency_code === devise ? unite(titre.current_price) : null); if (parts && valeur > 0 && (prix === null || !pareil(prix * q, valeur))) prix = valeur / q;
    const f = nombre(a.expense_ratio ?? titre.expense_ratio), frais = f > 0 && f <= 0.1 ? +(f * 100).toFixed(4) : null;
    const meme = !a.buying_price_currency || a.buying_price_currency === devise, achat = meme ? unite(a.buying_price) || null : null, cout = total(a.cost_basis);
    R.push({ ...commun, nom: mot(a.name) || (liquide ? `Espèces ${c.nom}` : mot(titre.name) || c.nom), isin: mot(a.isin ?? titre.isin).toUpperCase() || null, symbole: mot(a.symbol ?? titre.symbol).toUpperCase() || null, quantite: parts ? q : null, prix: parts ? prix : null, prixAchat: parts ? achat ?? (cout ? cout / q : null) : null, valeur, cout: cout ?? (parts ? null : total(a.invested) ?? (h.type === "real-estate-holdings" && meme ? total(a.buying_price_with_fees ?? a.buying_price) : h.type === "generic-holdings" && achat > 0 ? Math.round(achat * (nombre(a.quantity) || 1)) : null)), devise, classe: classeLigne(h.type, { ...titre, ...a }, c, titre), ops: parts && O?.length && !O.trou ? [...O] : null, ...(frais === null ? {} : { frais }), lien: { source: "finary", id: i, compte: c.id, ...(h.type === "crypto-holdings" ? { crypto: true } : {}) } });
  }
  convertir(R, c); return { lignes: R, avis, lu: !coupe, detail: true };
}
// Trois comptes à la fois, dans l'ordre demandé. avance(faits, en tout) : pour montrer où on en est.
export async function lignes(appeler, choisis, { mouvements = true, avance = () => {} } = {}) {
  const T = choisis.map(() => null); let suivant = 0, faits = 0, arret = null;
  const travailler = async () => { while (!arret && suivant < choisis.length) { const i = suivant++, c = choisis[i]; try { T[i] = await lireCompte(appeler, c, mouvements); } catch (e) { if (perdu(e)) { arret = e; return; } T[i] = { lignes: [], avis: [`${c.nom} n’a pas pu être lu. Rien n’a été changé pour ce compte.`], lu: false, rate: true }; } avance(++faits, choisis.length); } };
  await Promise.all([travailler(), travailler(), travailler()]); if (arret) throw arret;
  // Le contrôle : la somme des lignes d'un compte, face au total que Finary affiche pour lui.
  const controle = choisis.map((c, i) => { const t = T[i], V = t.lignes.map(vaut), lu = V.includes(null) ? null : Math.round(V.reduce((x, v) => x + v, 0)), dit = c.valeur === null ? null : Math.abs(c.valeur); return { id: c.id, nom: c.nom, dit, lu, rate: !!t.rate, juste: t.rate ? false : dit === null || lu === null ? null : pareil(lu, dit) }; });
  return { lignes: T.flatMap((t) => t.lignes), avis: T.flatMap((t) => t.avis), lus: choisis.filter((_, i) => T[i].lu).map((c) => c.id), controle };
}
// Ce que les lignes déjà notées disent d'un compte : son enveloppe, à qui il est, et sous quel nom elles écrivent la banque. Une même quantité parle plus fort qu'un même code.
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), pareille = (a, l) => aParts(a) && l.quantite > 0 && Math.abs(a.quantite - l.quantite) <= l.quantite * 1e-6, precise = (q) => q % 1 !== 0 || q >= 50;
const memeTitre = (a, l) => (l.isin && (a.ref?.code || a.isin) ? String(a.ref?.code || a.isin).toUpperCase() === l.isin : !!plat(l.nom) && (plat(a.nom) === plat(l.nom) || !!a.alias?.includes(plat(l.nom))));
export function deduire(L, actifs, { premier = "", compte = null } = {}) {
  const V = { enveloppe: new Map(), qui: new Map(), plateforme: new Map() }, voter = (k, v, n) => { if (v) V[k].set(v, (V[k].get(v) || 0) + n); };
  for (const l of L) for (const a of actifs) { const t = memeTitre(a, l), q = (pareille(a, l) && precise(l.quantite)) || (l.valeur >= 5000 && auCentime(a, l)); if (!t && !q) continue; const n = t && q ? 5 : q ? 4 : 1; voter("enveloppe", enveloppeDe(a), n); voter("qui", a.qui || premier, n); voter("plateforme", String(a.plateforme || "").trim(), n); }
  if (compte && L.length && !V.enveloppe.size) { const A = dUnBloc(compte, L, L.reduce((n, l) => n + (vaut(l) || 0), 0), actifs, premier); if (A.length === 1) { voter("enveloppe", enveloppeDe(A[0]) || "autre", 4); voter("qui", A[0].qui || premier, 4); voter("plateforme", String(A[0].plateforme || "").trim(), 4); } } // rien de reconnu ligne par ligne, mais le contrat entier est déjà noté
  const net2 = (M) => { const T = [...M].sort((x, y) => y[1] - x[1]), s = T.reduce((n, x) => n + x[1], 0); return T.length && T[0][1] > s * 0.6 && T[0][1] >= 2 ? T[0][0] : null; }; return { enveloppe: net2(V.enveloppe), qui: net2(V.qui), plateforme: net2(V.plateforme) };
}
// Un contrat noté d'un seul bloc (« Assurance vie (contrat entier) » chez tel assureur) : le nom du compte Finary se retrouve dans son nom ou dans sa maison, à la même personne, pour un montant proche.
const VAGUES = new Set("assurance vie contrat entier compte trade livret plan epargne serie part parts fonds euro euros investissement investissements".split(" ")), mots = (s) => plat(s).split(" ").filter((x) => x.length > 2 && !VAGUES.has(x));
function dUnBloc(c, M, somme, actifs, premier) {
  const N = mots(c.nom), dit = c.valeur ?? somme, qui = M[0]?.qui; if (!N.length || !(dit > 0) || M.some((l) => actifs.some((a) => memeTitre(a, l) || pareille(a, l)))) return [];
  return actifs.filter((a) => { if (a.lien || aParts(a) || !(a.valeur > 0) || classeDe(a).dette || classeDe(a).groupe === "disponible" && a.classe !== "especes-titres" || (qui && (a.qui || premier) !== qui)) return false; const X = mots(`${a.nom} ${a.plateforme || ""}`); return N.some((n) => X.includes(n)) && N.filter((n) => X.includes(n)).length >= N.length / 2 && Math.abs(a.valeur - dit) <= dit * 0.25; });
}
const mise = (l) => l.cout ?? (["especes", "especes-titres"].includes(l.classe) ? l.valeur : null); // l'argent qui attend sur le compte a coûté ce qu'il vaut
/** Un compte suivi en un seul montant reste en un seul montant. Et plusieurs petits projets, ou un contrat entier, que la personne a notés d'un bloc aussi. */
export function regrouper(L, C, actifs, { premier = "" } = {}) {
  const R = []; for (const c of C) {
    const M = L.filter((l) => l.lien.compte === c.id), entier = `c:${c.id}`, somme = M.reduce((n, l) => n + (vaut(l) || 0), 0); if (M.length < 1 || M.some((l) => l.lien.id === entier || l.lien.id.startsWith("d:"))) { R.push(...M); continue; }
    const deja = actifs.find((a) => a.lien?.source === "finary" && a.lien.id === entier), bloc = deja || (M.length > 1 && M.every((l) => !(l.quantite > 0) && classeDe({ classe: l.classe || "autre" }).groupe === "projets") ? actifs.filter((a) => !a.lien && !aParts(a) && a.valeur > 0 && classeDe(a).groupe === "projets" && Math.abs(a.valeur - somme) <= somme * 0.05) : []), nomme = deja ? [] : dUnBloc(c, M, somme, actifs, premier); const a = deja || (nomme.length === 1 ? nomme[0] : bloc.length === 1 ? bloc[0] : null);
    if (!a) { R.push(...M); continue; } const { frais: _, ops: __, fiche: ___, ...m } = M[0]; R.push({ ...m, nom: c.nom, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: c.valeur ?? Math.round(somme), cout: M.every((l) => mise(l) !== null) ? M.reduce((n, l) => n + mise(l), 0) : null, devise: "EUR", ops: null, classe: a.classe, lien: { source: "finary", id: entier, compte: c.id }, sur: a.id });
  }
  return R;
}
/** Un seul par personne, c'est la loi : le LEP de Finary est forcément le LEP noté ici. */
const auCentime = (a, l) => !aParts(a) && !!l.classe && a.classe === l.classe && !(l.quantite > 0) && a.valeur === l.valeur; // même type, même montant au centime
const UNIQUES = ["livret-a", "ldds", "lep", "livret-jeune", "pel", "cel"];
/** sur : la même quantité, au millionième près, chez la même personne, une seule ligne de chaque côté. peut : la même famille et presque la même valeur, on demandera. */
export function accorder(L, actifs, { premier = "" } = {}) {
  const libres = actifs.filter((a) => !a.lien), lies = new Set(actifs.filter((a) => a.lien?.source === "finary").map((a) => a.lien.id)), qui = (x) => x.qui || premier, chez = (a, l) => !l.qui || qui(a) === qui(l), C = L.filter((l) => !lies.has(l.lien.id) && !l.sur), nets = (l) => libres.filter((a) => chez(a, l) && pareille(a, l) && precise(l.quantite)), prises = new Set(C.flatMap((l) => libres.filter((a) => memeTitre(a, l)).map((a) => a.id))), S = new Map();
  for (const l of C) { const A = nets(l); if (A.length === 1 && C.filter((x) => x !== l && chez(A[0], x) && pareille(A[0], x)).length === 0) S.set(l, A[0].id); } for (const l of C) if (UNIQUES.includes(l.classe) && l.qui) { const A = libres.filter((a) => a.classe === l.classe && qui(a) === l.qui); if (A.length === 1 && C.filter((x) => x.classe === l.classe && x.qui === l.qui).length === 1) S.set(l, A[0].id); } for (const l of C) if (!S.has(l) && !(l.quantite > 0) && l.classe && l.valeur >= 5000) { const A = libres.filter((a) => auCentime(a, l) && chez(a, l)); if (A.length === 1 && !C.some((x) => x !== l && auCentime(A[0], x))) S.set(l, A[0].id); } const surs = new Set(S.values());
  return L.map((l) => {
    if (S.has(l)) return { ...l, sur: S.get(l) }; if (!C.includes(l) || libres.some((a) => memeTitre(a, l))) return l; const v = vaut(l), g = l.classe && classeDe(l).groupe, d = l.classe ? !!classeDe(l).dette : null;
    const peut = libres.filter((a) => { if (surs.has(a.id) || prises.has(a.id) || !chez(a, l) || (d !== null && !!classeDe(a).dette !== d)) return false; const w = aParts(a) ? (a.prix ? a.quantite * a.prix : null) : a.valeur; return v >= 5000 && w > 0 && (a.classe === "autre" || !g || classeDe(a).groupe === g) && Math.abs(w - v) <= v * 0.03; }).sort((a, b) => Math.abs((aParts(a) ? a.quantite * a.prix : a.valeur) - v) - Math.abs((aParts(b) ? b.quantite * b.prix : b.valeur) - v)).slice(0, 3).map((a) => a.id);
    return peut.length ? { ...l, peut } : l;
  });
}
export const suivis = (E) => E.actifs.filter((a) => a.lien?.source === "finary");
export function arreter(E, garder = true) { if (!garder) E.actifs = E.actifs.filter((a) => a.lien?.source !== "finary"); else for (const a of suivis(E)) delete a.lien; }
