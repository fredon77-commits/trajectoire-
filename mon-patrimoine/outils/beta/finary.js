// Lecture d'un compte Finary, en lecture seule. Réservée à la page d'essai privée, pour le compte de la personne elle-même : les conditions de Finary interdisent d'en faire un service.
//
// appeler(outil, entrée) : ce que rend pont("Finary") de pont.js. Trois outils de lecture, aucun autre ne passe.
// comptes(appeler) -> { comptes: [{ id, nom, type, banque, devise, valeur, taux, lu, souci }], avis }
// lignes(appeler, comptesChoisis, { mouvements = true }) -> { lignes, avis, lus } : lus = les comptes lus en entier. À donner à rapprocher() puis integrer() (calculs/rapprocher.js).
// suivis(E) -> les actifs reliés. arreter(E, garder) : à appeler dans maj(). garder : true laisse les lignes, false les enlève.
import { classeDuNom } from "../../app/js/calculs/patrimoine.js";
import { perdu } from "./pont.js";

const AVEC_LIGNES = ["investment", "crypto", "real-estate", "startup", "other"], PARTS = ["security-holdings", "crypto-holdings", "scpi-holdings", "precious-metal-holdings"];
// Un nombre parfois écrit en texte. Vide ou absent : inconnu, jamais zéro.
const nombre = (x) => { if (typeof x === "string") x = x.trim() === "" ? NaN : Number(x.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); return typeof x === "number" && Number.isFinite(x) ? x : null; };
const total = (x) => { const n = nombre(x); return n === null ? null : Math.round(n * 100); }, unite = (x) => { const n = nombre(x); return n === null ? null : +(n * 100).toFixed(8); }, mot = (x) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 80) : ""), jour = (x) => String(x || "").match(/^\d{4}-\d\d-\d\d/)?.[0] || null;

const relie = (x, inclus) => { let r = {}; for (const { data } of Object.values(x.relationships || {})) for (const d of [data].flat().filter(Boolean)) { const i = inclus.find((y) => y.id === d.id && y.type === d.type); if (i) r = { ...i.attributes, ...r }; } return r; };

export async function comptes(appeler) {
  const r = await appeler("accounts", {}), avis = [], soucis = new Map(); for (const s of r?.sync_warnings || []) { for (const i of s.account_ids || []) soucis.set(i, jour(s.last_successful_sync_at)); avis.push(`${mot(s.institution_name) || "Une banque"} ne se met plus à jour${jour(s.last_successful_sync_at) ? ` depuis le ${jour(s.last_successful_sync_at).split("-").reverse().join("/")}` : ""}. Ses montants peuvent être anciens.`); }
  return { avis, comptes: (r?.data || []).map((c) => { const a = c.attributes || {}, i = c.relationships?.institution_connection?.data, b = i && (r.included || []).find((x) => x.id === i.id)?.attributes; return { id: String(c.id), nom: mot(a.name) || "Compte sans nom", type: a.account_type || "other", banque: mot(b?.institution_name ?? b?.name), devise: a.currency || "EUR", valeur: total(a.full_value_eur) ?? (!a.currency || a.currency === "EUR" ? total(a.balance) : null), taux: nombre(a.annual_yield_percent), lu: soucis.get(String(c.id)) || null, souci: soucis.has(String(c.id)) }; }) };
}
export const enveloppe = (c) => { const n = c.nom.toLowerCase(); return c.type === "crypto" ? "crypto" : /\bpea\b/.test(n) ? "pea" : /assurance.?vie/.test(n) ? "assurance-vie" : /\bper\b/.test(n) ? "per" : /\bcto\b|compte.?titres?/.test(n) ? "cto" : c.type === "saving" || c.type === "checking" ? "livret" : null; };
const classeDette = (n) => (/immo|maison|appart/i.test(n) ? "credit-immo" : /auto|voiture/i.test(n) ? "credit-auto" : /[ée]tudiant/i.test(n) ? "credit-etudiant" : /renouvelable|revolving/i.test(n) ? "revolving" : /conso/i.test(n) ? "credit-conso" : "autre-dette");
const classeCompte = (c) => (c.type === "checking" ? "compte-courant" : c.type === "saving" ? classeDuNom(c.nom) || "livret-bancaire" : ["loan", "credit"].includes(c.type) ? classeDette(c.nom) : c.type === "startup" ? "parts-societe" : c.type === "real-estate" ? (/r[ée]sidence principale/i.test(c.nom) ? "residence" : null) : null);
function classeLigne(type, a, c) {
  const n = mot(a.name), s = mot(a.symbol).toUpperCase();
  return { "crypto-holdings": s === "BTC" ? "bitcoin" : s === "ETH" ? "ethereum" : /^(USDT|USDC|DAI|EURC|FDUSD)$/.test(s) ? "stablecoin" : "altcoin", "fiat-holdings": c.type === "investment" ? "especes-titres" : "especes", "fond-euro-holdings": "fonds-euros", "scpi-holdings": "scpi", "crowdlending-holdings": "crowdlending", "precious-metal-holdings": /argent|silver/i.test(n) ? "argent" : /platine|platinum|palladium/i.test(n) ? "platine" : "or", "loan-holdings": classeDette(`${n} ${c.nom}`), "real-estate-holdings": /r[ée]sidence principale/i.test(`${n} ${c.nom}`) ? "residence" : null }[type] || null;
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
export async function lignes(appeler, choisis, { mouvements = true } = {}) {
  const R = [], avis = [], lus = [];
  for (const c of choisis) {
    const commun = { plateforme: c.banque || "", enveloppe: c.enveloppe ?? enveloppe(c), date: c.lu || null, ...(c.qui ? { qui: c.qui } : {}) }, rouge = c.type === "checking" && c.valeur < 0, compte = (x = {}) => R.push({ ...commun, nom: c.nom, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: c.valeur === null ? null : rouge ? 0 : Math.abs(c.valeur), cout: null, devise: c.valeur === null ? c.devise : "EUR", taux: c.taux, classe: classeCompte(c), lien: { source: "finary", id: `c:${c.id}`, compte: c.id }, ...x });
    const avantLui = R.length; lus.push(c.id);
    try {
      if (!AVEC_LIGNES.includes(c.type)) { compte(); if (rouge) compte({ nom: `Découvert ${c.nom}`, classe: "decouvert", enveloppe: null, valeur: -c.valeur, taux: null, lien: { source: "finary", id: `d:${c.id}`, compte: c.id } }); continue; } // un compte dans le rouge est une dette, jamais un montant négatif
      const { L, I, coupe } = await toutesLesLignes(appeler, c, avis); if (coupe) lus.pop(); if (!L.length) { if (c.valeur) compte(); continue; } // un compte vidé n'ajoute pas une ligne à 0 €
      let M = null; if (mouvements && c.type === "investment") try { M = await mouvementsDe(appeler, c); } catch (e) { if (perdu(e)) throw e; avis.push(`${c.nom} : les achats et les ventes n’ont pas pu être lus. Les quantités et les prix, si.`); }
      for (const h of L) {
        const a = { ...relie(h, I), ...Object.fromEntries(Object.entries(h.attributes || {}).filter(([, v]) => v !== null && v !== undefined)) }, q = PARTS.includes(h.type) ? nombre(a.quantity) : null, parts = q > 0, valeur = total(a.current_value), prix = unite(a.current_price), i = String(a.holding_id || h.id), O = M?.[a.holding_id];
        if (PARTS.includes(h.type) && q === 0) continue; if (h.type === "fiat-holdings" && !(valeur > 0)) continue;
        R.push({ ...commun, nom: mot(a.name) || (h.type === "fiat-holdings" ? `Espèces ${c.nom}` : c.nom), isin: mot(a.isin).toUpperCase() || null, symbole: mot(a.symbol).toUpperCase() || null, quantite: parts ? q : null, prix: parts ? prix ?? (valeur !== null ? valeur / q : null) : null, prixAchat: parts ? unite(a.buying_price) ?? (total(a.cost_basis) !== null ? total(a.cost_basis) / q : null) : null, valeur, cout: total(a.cost_basis) ?? (parts ? null : total(a.invested)), devise: a.currency || c.devise, classe: classeLigne(h.type, a, c), ops: parts && O?.length && !O.trou ? [...O] : null, lien: { source: "finary", id: i, compte: c.id, ...(h.type === "crypto-holdings" ? { crypto: true } : {}) } });
      }
    } catch (e) { if (perdu(e)) throw e; R.length = avantLui; if (lus.at(-1) === c.id) lus.pop(); avis.push(`${c.nom} n’a pas pu être lu. Rien n’a été changé pour ce compte.`); }
  }
  return { lignes: R, avis, lus };
}
export const suivis = (E) => E.actifs.filter((a) => a.lien?.source === "finary");
export function arreter(E, garder = true) { if (!garder) E.actifs = E.actifs.filter((a) => a.lien?.source !== "finary"); else for (const a of suivis(E)) delete a.lien; }
