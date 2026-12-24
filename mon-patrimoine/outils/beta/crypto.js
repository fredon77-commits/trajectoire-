// Les cours des cryptos, lus chez CoinGecko avec les accès de la personne. CoinGecko répond en dollars : on convertit avec l'EURC, un jeton qui suit l'euro. Sans lui, aucun prix : jamais un dollar affiché comme un euro.
// brancherCryptos() : ouvre la porte de services/cours.js. actualiser() -> { faits, inconnus, erreur } : écrit les prix du jour dans les lignes crypto, puis va chercher un an d'historique.
import * as Cours from "../../app/js/services/cours.js";
import { cleRef } from "../../app/js/calculs/performance.js";
import { valoriser, jourDe, classeDe, etatDe } from "../../app/js/calculs/mouvements.js";
import { appel, perdu } from "./pont.js";

const EURO = "euro-coin", LOT = 19;
// Les identifiants des cryptos les plus connues. Pour les autres, on essaie leur nom, et on ne garde la réponse que si le nom correspond.
const ID = Object.fromEntries("BTC bitcoin|ETH ethereum|USDT tether|BNB binancecoin|SOL solana|USDC usd-coin|XRP ripple|DOGE dogecoin|ADA cardano|TRX tron|AVAX avalanche-2|LINK chainlink|TON the-open-network|GRAM the-open-network|DOT polkadot|LTC litecoin|BCH bitcoin-cash|XLM stellar|ATOM cosmos|UNI uniswap|AAVE aave|NEAR near|SUI sui|HYPE hyperliquid|PAXG pax-gold|EURC euro-coin|ALGO algorand|VET vechain|FIL filecoin|ICP internet-computer|HBAR hedera-hashgraph|APT aptos|ARB arbitrum|OP optimism|POL polygon-ecosystem-token|SHIB shiba-inu|PEPE pepe|XMR monero|ETC ethereum-classic|TAO bittensor|RENDER render-token|INJ injective-protocol|STX blockstack|IMX immutable-x|GRT the-graph|LDO lido-dao|ONDO ondo-finance|FET fetch-ai|KAS kaspa|CRO crypto-com-chain|XTZ tezos|EGLD elrond-erd-2|SAND the-sandbox|MANA decentraland|AXS axie-infinity|THETA theta-token|ZEC zcash|DASH dash|CRV curve-dao-token|COMP compound-governance-token|DAI dai|WBTC wrapped-bitcoin|BONK bonk|WIF dogwifcoin|JUP jupiter-exchange-solana|SEI sei-network|TIA celestia|WLD worldcoin-wld|ENA ethena|QNT quant-network|CHZ chiliz|GALA gala|RUNE thorchain|NEO neo|IOTA iota|OKB okb|MNT mantle|STRK starknet".split("|").map((x) => x.split(" ")));
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""), nb = (x) => { const n = typeof x === "string" ? Number(x) : x; return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null; };
const noms = new Map(), introuvables = new Set(); // symbole -> nom de la ligne, pour les cryptos hors de la liste ; et les identifiants que CoinGecko ne connaît pas, pour ne pas les redemander
const idDe = (code) => ID[code] || plat(noms.get(code)) || null, connu = (code, c) => !!ID[code] || plat(c?.name) === plat(noms.get(code));
// Une courbe de points espacés régulièrement entre deux instants : [[jour, prix en dollars]], le dernier point de chaque jour.
const jours = (a, z, L) => { const J = new Map(); L.forEach((v, i) => { const p = nb(v); if (p) J.set(jourDe(a + ((z - a) * i) / (L.length - 1 || 1)), p); }); return [...J]; };
// Le cours de l'euro ce jour-là, ou au plus près des jours lus. null trop loin : le jeton n'existait pas encore.
const euroLe = (T, d) => { let m = null, e = Infinity; for (const [j, p] of T) { const x = Math.abs(Date.parse(j) - Date.parse(d)); if (x < e) { e = x; m = p; } } return e <= 45 * 864e5 && m > 0.8 && m < 1.6 ? m : null; };
const enEuros = (L, T) => L.flatMap(([d, p]) => { const e = euroLe(T, d); return e ? [[d, +((p / e) * 100).toFixed(8)]] : []; });

async function marches(codes) {
  const ids = [...new Set(codes.map(idDe).filter(Boolean))], C = {}; let echec = null;
  for (let i = 0; i < ids.length || !i; i += LOT) try { for (const c of (await appel("CoinGecko", "get-coin-markets", { ids: [EURO, ...ids.slice(i, i + LOT).filter((x) => x !== EURO)] })).coins || []) if (c?.id) C[c.id] = c; } catch (e) { if (perdu(e) || !C[EURO]) throw e; echec = e; }
  return { C, echec };
}
const semaine = (c) => (Array.isArray(c?.sparkline7d) && c.sparkline7d.length > 1 ? jours(Date.now() - 6048e5, Date.now(), c.sparkline7d) : []);
const courbes = new Map(), courbe = (id, days) => { const k = `${id}:${days}`; if (!courbes.has(k)) { const p = appel("CoinGecko", "get-coin-market-chart", { id, days }).then((r) => jours(+r.startTs, +r.endTs, r.prices || [])); p.catch(() => courbes.delete(k)); courbes.set(k, p); } return courbes.get(k); };
const coingecko = {
  nom: "coingecko", possible: (r) => r.type === "crypto" && !!idDe(r.code) && !introuvables.has(idDe(r.code)),
  async actuel(R) {
    const { C, echec } = await marches(R.map((r) => r.code)), e = nb(C[EURO]?.currentPrice), T = [...semaine(C[EURO]), [jourDe(), e]], X = {}; if (!(e > 0.8 && e < 1.6)) throw Object.assign(new Error("euro"), { code: "illisible" });
    for (const r of R) { const c = C[idDe(r.code)], p = nb(c?.currentPrice); if (p && connu(r.code, c)) X[cleRef(r)] = { p: +((p / e) * 100).toFixed(8), d: jourDe(), histo: enEuros(semaine(c), T) }; else if (!echec) introuvables.add(idDe(r.code)); } if (echec && !Object.keys(X).length) throw echec; return X;
  },
  historique: async (r, days) => { const [L, T] = await Promise.all([courbe(idDe(r.code), days), courbe(EURO, days)]); return enEuros(L, T); },
};
export const brancherCryptos = () => Cours.brancher(coingecko);

const SYMBOLE = { bitcoin: "BTC", ethereum: "ETH" }, refDe = (a) => (a.ref?.type === "crypto" ? a.ref : SYMBOLE[a.classe] ? { type: "crypto", code: SYMBOLE[a.classe] } : null);
// etat() : l'état du moment (il peut changer pendant la lecture). ecrire(f) : comme maj(). Les quantités et les prix d'achat ne bougent jamais.
export async function actualiser(etat, ecrire, { force = false, historique = true, redessiner = () => {} } = {}) {
  if (force) introuvables.clear(); let E = etat(); const A = E.actifs.filter((a) => classeDe(a).groupe === "crypto" && etatDe(a).q > 0), suivies = A.map((a) => [a.id, refDe(a)]).filter(([, r]) => r); for (const a of A) { const r = refDe(a); if (r) noms.set(r.code, a.nom); }
  const refs = [...new Map(suivies.map(([, r]) => [cleRef(r), r])).values()]; if (!refs.length) return { faits: 0, inconnus: A.map((a) => a.nom), erreur: null };
  let erreur = null; const avant = Date.now(); Cours.surErreur((e) => { erreur = e; }); const X = await Cours.actuel(refs, { force }), jour = jourDe(), frais = (r) => { const x = X[cleRef(r)]; return x?.d === jour && (x.vu >= avant || !force) ? x : null; };
  E = etat(); const change = suivies.filter(([id, r]) => { const a = E.actifs.find((y) => y.id === id), x = frais(r); return a && x && (a.prix !== x.p || a.maj !== jour || !a.ref); });
  if (change.length) ecrire(() => { E = etat(); for (const [id, r] of change) { const i = E.actifs.findIndex((y) => y.id === id); if (i >= 0) E.actifs[i] = { ...valoriser(E.actifs[i], frais(r).p, jour), ref: r }; } });
  if (historique && !(erreur && perdu(erreur))) remonter(refs.filter(frais), redessiner);
  return { faits: suivies.filter(([, r]) => frais(r)).length, inconnus: A.filter((a) => { const r = refDe(a); return !r || (!erreur && !frais(r)); }).map((a) => a.nom), erreur };
}
// Un an d'historique, une crypto à la fois, au plus une fois par jour : CoinGecko limite les demandes.
let enCours = null;
const complet = (H, loin) => H?.[0]?.[0] <= loin && !H.some(([d], i) => i && d > loin && Date.parse(d) - Date.parse(H[i - 1][0]) > 10 * 864e5);
export const attendreHistorique = () => enCours;
function remonter(refs, fini) {
  if (enCours) return; const vieux = new Date(); vieux.setDate(vieux.getDate() - 330); const loin = jourDe(vieux.getTime()), C = Cours.instantane(), L = refs.filter((r) => { const x = C[cleRef(r)]; return x && !complet(x.histo, loin); });
  if (L.length) enCours = (async () => { for (const r of L) { await Cours.historique(r, "365"); fini(); } })().finally(() => { enCours = null; });
}
