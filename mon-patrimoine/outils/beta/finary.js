// Lecture d'un compte Finary, en lecture seule. Réservée à la page d'essai privée, pour le compte de la personne elle-même : les conditions de Finary interdisent d'en faire un service.
//
// appeler(outil, entrée) : ce que rend pont("Finary") de pont.js. Trois outils de lecture, aucun autre ne passe.
// comptes(appeler) -> { comptes: [{ id, nom, type, banque, devise, valeur, taux, lu, souci }], avis }
// lignes(appeler, comptesChoisis, { mouvements = true, avance }) -> { lignes, avis, lus, controle } : lus = les comptes lus en entier ; controle = [{ id, nom, dit, lu, rate, juste }], le total de Finary face à la somme des lignes. À donner à rapprocher() puis integrer() (calculs/rapprocher.js).
// suivis(E) -> les actifs reliés. arreter(E, garder) : à appeler dans maj(). garder : true laisse les lignes, false les enlève.
import { classeDuNom } from "../../app/js/calculs/patrimoine.js";
import { perdu } from "./pont.js";

const AVEC_LIGNES = ["investment", "crypto", "real-estate", "startup", "other"], PARTS = ["security-holdings", "crypto-holdings", "scpi-holdings", "precious-metal-holdings"];
// Un nombre parfois écrit en texte. Vide ou absent : inconnu, jamais zéro.
const nombre = (x) => { if (typeof x === "string") x = x.trim() === "" ? NaN : Number(x.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); return typeof x === "number" && Number.isFinite(x) ? x : null; };
const total = (x) => { const n = nombre(x); return n === null ? null : Math.round(n * 100); }, unite = (x) => { const n = nombre(x); return n === null ? null : +(n * 100).toFixed(8); }, mot = (x) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 80) : ""), jour = (x) => String(x || "").match(/^\d{4}-\d\d-\d\d/)?.[0] || null;

// Le titre relié à la ligne donne son nom et ses codes. Son prix est dans sa propre monnaie : il ne sert que si c'est aussi celle de la ligne. « asset » n'est pas un titre.
const trouver = (d, inclus) => (d ? inclus.find((y) => y.id === d.id && (!d.type || !y.type || y.type === d.type)) : null);
const relie = (x, inclus) => { let r = {}; for (const [k, { data } = {}] of Object.entries(x.relationships || {})) if (k !== "asset") for (const d of [data].flat()) r = { ...trouver(d, inclus)?.attributes, ...r }; return r; };
const GENRES = [["etf", /\betf\b|tracker/], ["obligations", /bond|obligation/], ["fonds", /fund|fonds|opc|sicav|fcp/], ["action", /stock|equity|share|action/]], genre = (r) => { const t = `${r.security_type ?? r.kind ?? r.category ?? ""}`.toLowerCase(); return GENRES.find(([, m]) => m.test(t))?.[0] || null; };

export async function comptes(appeler) {
  const r = await appeler("accounts", {}), avis = [], soucis = new Map(); for (const s of r?.sync_warnings || []) { for (const i of s.account_ids || []) soucis.set(i, jour(s.last_successful_sync_at)); avis.push(`${mot(s.institution_name) || "Une banque"} ne se met plus à jour${jour(s.last_successful_sync_at) ? ` depuis le ${jour(s.last_successful_sync_at).split("-").reverse().join("/")}` : ""}. Ses montants peuvent être anciens.`); }
  return { avis, comptes: (r?.data || []).map((c) => { const a = c.attributes || {}, I = r.included || [], k = trouver(c.relationships?.institution_connection?.data, I), b = trouver(k?.relationships?.institution?.data, I)?.attributes ?? k?.attributes; return { id: String(c.id), nom: mot(a.name) || "Compte sans nom", type: a.account_type || "other", banque: mot(b?.institution_name ?? b?.name), devise: a.currency || "EUR", valeur: total(a.full_value_eur) ?? (!a.currency || a.currency === "EUR" ? total(a.balance) : null), taux: nombre(a.annual_yield_percent), lu: soucis.get(String(c.id)) || null, souci: soucis.has(String(c.id)) }; }) };
}
export const enveloppe = (c) => { const n = c.nom.toLowerCase(); return c.type === "crypto" ? "crypto" : /\bpea\b/.test(n) ? "pea" : /assurance.?vie/.test(n) ? "assurance-vie" : /\bper\b/.test(n) ? "per" : /\bcto\b|compte.?titres?/.test(n) ? "cto" : c.type === "saving" || c.type === "checking" ? "livret" : null; };
const classeDette = (n) => (/immo|maison|appart/i.test(n) ? "credit-immo" : /auto|voiture/i.test(n) ? "credit-auto" : /[ée]tudiant/i.test(n) ? "credit-etudiant" : /renouvelable|revolving/i.test(n) ? "revolving" : /conso/i.test(n) ? "credit-conso" : "autre-dette");
const classeCompte = (c) => (c.type === "checking" ? "compte-courant" : c.type === "saving" ? classeDuNom(c.nom) || "livret-bancaire" : ["loan", "credit"].includes(c.type) ? classeDette(c.nom) : c.type === "startup" ? "parts-societe" : c.type === "real-estate" ? (/r[ée]sidence principale/i.test(c.nom) ? "residence" : null) : null);
function classeLigne(type, a, c, titre = {}) {
  const n = mot(a.name), s = mot(a.symbol).toUpperCase();
  return { "crypto-holdings": s === "BTC" ? "bitcoin" : s === "ETH" ? "ethereum" : /^(USDT|USDC|DAI|EURC|FDUSD)$/.test(s) ? "stablecoin" : "altcoin", "fiat-holdings": c.type === "investment" ? "especes-titres" : "especes", "fond-euro-holdings": "fonds-euros", "scpi-holdings": "scpi", "crowdlending-holdings": "crowdlending", "precious-metal-holdings": /argent|silver/i.test(n) ? "argent" : /platine|platinum|palladium/i.test(n) ? "platine" : "or", "loan-holdings": classeDette(`${n} ${c.nom}`), "real-estate-holdings": /r[ée]sidence principale/i.test(`${n} ${c.nom}`) ? "residence" : null, "security-holdings": genre(titre) }[type] || null;
}
async function toutesLesLignes(appeler, c, avis) {
  const L = [], I = [], vus = new Set();
  for (let offset = 0, tour = 0; tour < 20; tour++) { const r = await appeler("holdings", { account_id: c.id, limit: 200, offset }), D = r?.data || []; for (const h of D) if (!vus.has(h.id)) { vus.add(h.id); L.push(h); } I.push(...(r?.included || [])); offset += D.length; if (!r?.meta?.has_more || !D.length) return { L, I }; }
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
  const R = [], avis = [], commun = { plateforme: c.banque || "", enveloppe: c.enveloppe ?? enveloppe(c), date: c.lu || null, ...(c.qui ? { qui: c.qui } : {}) }, rouge = c.type === "checking" && c.valeur < 0, compte = (x = {}) => R.push({ ...commun, nom: c.nom, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: c.valeur === null ? null : rouge ? 0 : Math.abs(c.valeur), cout: null, devise: c.valeur === null ? c.devise : "EUR", taux: c.taux, classe: classeCompte(c), lien: { source: "finary", id: `c:${c.id}`, compte: c.id }, ...x });
  if (!AVEC_LIGNES.includes(c.type)) { compte(); if (rouge) compte({ nom: `Découvert ${c.nom}`, classe: "decouvert", enveloppe: null, valeur: -c.valeur, taux: null, lien: { source: "finary", id: `d:${c.id}`, compte: c.id } }); return { lignes: R, avis, lu: true }; } // un compte dans le rouge est une dette, jamais un montant négatif
  const { L, I, coupe } = await toutesLesLignes(appeler, c, avis); if (!L.length) { if (c.valeur) compte(); return { lignes: R, avis, lu: !coupe }; } // un compte vidé n'ajoute pas une ligne à 0 €
  let M = null; if (mouvements && c.type === "investment") try { M = await mouvementsDe(appeler, c); } catch (e) { if (perdu(e)) throw e; avis.push(`${c.nom} : les achats et les ventes n’ont pas pu être lus. Les quantités et les prix, si.`); }
  for (const h of L) {
    const liquide = h.type === "fiat-holdings", titre = liquide ? {} : relie(h, I), a = Object.fromEntries(Object.entries(h.attributes || {}).filter(([, v]) => v !== null && v !== undefined)), devise = a.currency || a.current_value_currency || c.devise, q = PARTS.includes(h.type) ? nombre(a.quantity) : null, parts = q > 0, valeur = total(a.current_value), i = String(a.holding_id || h.id), O = M?.[a.holding_id];
    if (PARTS.includes(h.type) && q === 0) continue; if (liquide && !(valeur > 0)) continue;
    // Le prix de la ligne, sinon celui du titre dans la même monnaie. S'il contredit la valeur donnée par Finary, c'est la valeur qui compte.
    let prix = unite(a.current_price) ?? (titre.current_price_currency_code === devise ? unite(titre.current_price) : null); if (parts && valeur > 0 && (prix === null || !pareil(prix * q, valeur))) prix = valeur / q;
    const meme = !a.buying_price_currency || a.buying_price_currency === devise, achat = meme ? unite(a.buying_price) || null : null, cout = total(a.cost_basis);
    R.push({ ...commun, nom: mot(a.name) || (liquide ? `Espèces ${c.nom}` : mot(titre.name) || c.nom), isin: mot(a.isin ?? titre.isin).toUpperCase() || null, symbole: mot(a.symbol ?? titre.symbol).toUpperCase() || null, quantite: parts ? q : null, prix: parts ? prix : null, prixAchat: parts ? achat ?? (cout ? cout / q : null) : null, valeur, cout: cout ?? (parts ? null : total(a.invested) ?? (h.type === "real-estate-holdings" && meme ? total(a.buying_price_with_fees ?? a.buying_price) : null)), devise, classe: classeLigne(h.type, { ...titre, ...a }, c, titre), ops: parts && O?.length && !O.trou ? [...O] : null, lien: { source: "finary", id: i, compte: c.id, ...(h.type === "crypto-holdings" ? { crypto: true } : {}) } });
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
export const suivis = (E) => E.actifs.filter((a) => a.lien?.source === "finary");
export function arreter(E, garder = true) { if (!garder) E.actifs = E.actifs.filter((a) => a.lien?.source !== "finary"); else for (const a of suivis(E)) delete a.lien; }
