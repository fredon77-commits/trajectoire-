// Quel compte est-ce ? Le nom du fichier, son en-tête et sa banque disent la plateforme et l'enveloppe : PEA, compte-titres, assurance vie, PER, crypto.
// contratDe({ nom, texte, banque, produit, enveloppe }) -> { plateforme, enveloppe, sur }
//   sur : "ecrit" (le mot est dans le document), "plateforme" (déduit de la plateforme, à montrer comme tel), null (on demande).
// Rien n'est deviné quand une plateforme propose plusieurs comptes et que le document ne dit pas lequel.
import { sansAccents } from "./texte.js";
import { banqueDe } from "./banques.js";

const plat = (s) => sansAccents(String(s ?? "")).replace(/[_\s\u00a0\u202f]+/g, " ").replace(/[’']/g, " ").toLowerCase().trim();
// [nom affiché, comment on la reconnaît, l'enveloppe quand le document ne la dit pas]. Le distributeur passe avant l'assureur : un contrat Linxea est aussi chez Spirica ou Suravenir.
const PLATEFORMES = [
  ["Linxea", /linxea/, "assurance-vie"], ["Lucya", /\blucya\b/, "assurance-vie"], ["Yomoni", /yomoni/, null], ["Nalo", /\bnalo\b/, "assurance-vie"], ["Ramify", /\bramify\b/, null], ["Goodvest", /goodvest/, "assurance-vie"], ["Mon Petit Placement", /mon petit placement/, "assurance-vie"],
  ["Placement-direct", /placement[- ]direct/, "assurance-vie"], ["Meilleurtaux Placement", /meilleurtaux/, "assurance-vie"], ["Altaprofits", /altaprofits/, "assurance-vie"], ["Assurancevie.com", /assurancevie\.com|evolution vie|puissance avenir/, "assurance-vie"],
  ["Spirica", /\bspirica\b/, "assurance-vie"], ["Suravenir", /\bsuravenir\b/, "assurance-vie"], ["Generali", /\bgenerali\b|himalia/, "assurance-vie"], ["Afer", /\bafer\b/, "assurance-vie"], ["Swiss Life", /swiss ?life/, "assurance-vie"], ["Cardif", /\bcardif\b/, "assurance-vie"], ["CNP Assurances", /\bcnp\b/, "assurance-vie"], ["Predica", /\bpredica\b/, "assurance-vie"], ["Abeille Assurances", /abeille (?:assurances|vie|epargne)/, "assurance-vie"], ["Apicil", /\bapicil\b/, "assurance-vie"], ["Ageas", /\bageas\b/, "assurance-vie"],
  ["Trade Republic", /trade ?republic/, "cto"], ["DEGIRO", /\bdegiro\b/, "cto"], ["Interactive Brokers", /interactive brokers|\bibkr\b/, "cto"], ["eToro", /\betoro\b/, "cto"], ["Scalable Capital", /scalable/, "cto"], ["Trading 212", /trading ?212/, "cto"], ["Lightyear", /lightyear/, "cto"], ["Revolut", /revolut/, "cto"], ["N26", /\bn26\b/, "cto"],
  ["Bourse Direct", /bourse ?direct\b/, null], ["Saxo", /\bsaxo\b/, null], ["XTB", /\bxtb\b/, null], ["EasyBourse", /easybourse/, null], ["BforBank", /bforbank/, null], ["Zonebourse", /zonebourse/, null],
  ["Binance", /binance/, "crypto"], ["Coinbase", /coinbase/, "crypto"], ["Kraken", /\bkraken\b/, "crypto"], ["Bitpanda", /bitpanda/, "crypto"], ["Bitstack", /bitstack/, "crypto"], ["StackinSat", /stackinsat/, "crypto"], ["Crypto.com", /crypto\.com/, "crypto"], ["Coinhouse", /coinhouse/, "crypto"], ["Paymium", /paymium/, "crypto"], ["Bitvavo", /bitvavo/, "crypto"], ["KuCoin", /kucoin/, "crypto"], ["Bybit", /\bbybit\b/, "crypto"], ["OKX", /\bokx\b/, "crypto"], ["Meria", /\bmeria\b/, "crypto"], ["Ledger", /\bledger\b/, "crypto"], ["Trezor", /\btrezor\b/, "crypto"], ["MetaMask", /metamask/, "crypto"], ["Phantom", /\bphantom\b/, "crypto"],
];
/** Le nom d'une plateforme connue, écrit comme elle l'écrit : « Trade republic » et « Trade Republic » sont la même. Un autre nom reste tel quel. */
const ECRITURE = new Map(PLATEFORMES.map(([nom]) => [plat(nom), nom])); export const nomPlateforme = (t) => ECRITURE.get(plat(t)) || (t ?? "");
// Dans l'ordre : un « PER » contient des fonds euros, un « compte-titres PEA » est un PEA.
const ECRITS = [
  ["per", (t, brut) => /plan d.?epargne retraite|\bepargne retraite\b/.test(t) || /(?:^|[^A-Za-zÀ-ÿ])PER(?:IN)?(?:$|[^A-Za-zÀ-ÿ])/.test(brut)],
  ["pea", (t) => /(?:^|[^a-z])pea(?:[- ]?pme)?(?:$|[^a-z])|plan d.?epargne en actions/.test(t)],
  ["assurance-vie", (t) => /assurance[- ]?vie|contrat de capitalisation|life insurance/.test(t)],
  ["cto", (t) => /(?:^|[^a-z])cto(?:$|[^a-z])|comptes?[- ]?titres?|securities account|wertpapierdepot|depotauszug/.test(t)],
  ["crypto", (t) => /crypto[- ]?(?:monnaies?|actifs?|wallet)|(?:compte|portefeuille|wallet) crypto|\bcryptos\b/.test(t)],
  ["assurance-vie", (t) => /fonds (?:en )?euros?\b|unites? de compte/.test(t)],
];
export const ENV_CONNUES = ["pea", "cto", "assurance-vie", "per", "crypto", "autre"];
const ecrit = (brut, nomDeFichier = false) => { const t = plat(brut); return ECRITS.find(([, f]) => f(t, brut))?.[0] || (nomDeFichier && /(?:^|[^a-z])per(?:$|[^a-z])/.test(t) ? "per" : null); };

export function contratDe({ nom = "", texte = "", banque = null, produit = "", enveloppe = null } = {}) {
  const fichier = String(nom).replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_.]+/g, " "), t = `${plat(banque)} ${plat(produit)} ${plat(texte).slice(0, 3000)} ${plat(nom)}`, p = PLATEFORMES.find(([, r]) => r.test(t));
  // Le produit dit par le document compte d'abord, puis le nom du fichier que la personne a pu écrire elle-même, puis l'en-tête.
  const e = ecrit(produit) || ecrit(fichier, true) || (ENV_CONNUES.includes(enveloppe) && enveloppe !== "autre" ? enveloppe : null) || ecrit(texte), defaut = p?.[2] || null;
  return { plateforme: p?.[0] || banque || banqueDe({ nom, texte }) || "", enveloppe: e || defaut || (enveloppe === "autre" ? "autre" : null), sur: e ? "ecrit" : defaut ? "plateforme" : null };
}
