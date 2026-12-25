// Les titres que Pépite reconnaît à leur nom : « Nvidia », « LVMH », « l'Oréal ». Tout est dans le téléphone, rien n'est cherché en ligne.
// connu(nom) -> { nom, genre: "action" | "etf" | "altcoin" | "bitcoin" | "ethereum", pea, net } ou null.
//   pea : true si le siège est en Europe d'après la liste, false sinon, null si on ne sait pas.
//   net : le nom ne veut rien dire d'autre. « Nvidia » se comprend seul, « Orange » ou « Netflix » demandent un indice (action, bourse, PEA…).
import { TITRES } from "../contenu/titres.js";
import { nu, proche, sigleEtf } from "./mots.js";

// Le nom de tous les jours, le nom de la liste. « * » : il se comprend seul.
const AUTRES = `google,alphabet|Alphabet|
facebook,meta,meta platforms|Meta|
lvmh*,louis vuitton|LVMH|+
l oreal,loreal|L’Oréal|+
total,totalenergies*,total energies*,total energie*|TotalEnergies|+
air liquide*|Air Liquide|+
hermes|Hermès|+
bnp,bnp paribas|BNP Paribas|+
societe generale,socgen,soc gen|Société Générale|+
credit agricole|Crédit Agricole|+
stmicroelectronics*,stmicro*,st micro*,stm*,st microelectronics*|STMicroelectronics|+
saint gobain*|Saint-Gobain|+
schneider*,schneider electric*|Schneider Electric|+
dassault systemes*|Dassault Systèmes|+
dassault aviation*|Dassault Aviation|+
dassault|Dassault|+
nvidia*,nvdia*,invidia*,envidia*,en vidia*,n vidia*,nividia*,nvida*,nvidea*,nvidiat*|Nvidia|
tesla*|Tesla|
apple,appel|Apple|
microsoft*|Microsoft|
amazon|Amazon|
netflix|Netflix|
amd*,advanced micro devices*|AMD|
intel*|Intel|
broadcom*|Broadcom|
palantir*|Palantir|
asml*|ASML|+
airbus*|Airbus|+
safran|Safran|+
thales*|Thales|+
vinci|Vinci|+
bouygues|Bouygues|+
eiffage*|Eiffage|+
engie|Engie|+
veolia|Veolia|+
orange|Orange|+
carrefour|Carrefour|+
danone|Danone|+
pernod ricard*,pernod*|Pernod Ricard|+
kering*|Kering|+
sanofi*|Sanofi|+
michelin|Michelin|+
renault|Renault|+
stellantis*|Stellantis|+
capgemini*|Capgemini|+
publicis*|Publicis|+
legrand|Legrand|+
essilor*,essilorluxottica*|EssilorLuxottica|+
arcelormittal*,arcelor*|ArcelorMittal|+
alstom*|Alstom|+
accor|Accor|+
axa|AXA|+
teleperformance*|Teleperformance|+
worldline*|Worldline|+
euronext*|Euronext|+
novo nordisk*|Novo Nordisk|+
berkshire*,berkshire hathaway*|Berkshire Hathaway|
coca cola,coca|Coca-Cola|
mcdonald s,mcdonalds,mac do,macdo|McDonald’s|
disney|Disney|
nike|Nike|
visa|Visa|
mastercard|Mastercard|
paypal|PayPal|
uber|Uber|
airbnb|Airbnb|
spotify|Spotify|
coinbase|Coinbase|
microstrategy*,strategy|Strategy|
alibaba*|Alibaba|
tsmc*,taiwan semiconductor*|TSMC|
micron*|Micron|
qualcomm*|Qualcomm|
salesforce*|Salesforce|
super micro*,supermicro*|Super Micro Computer|
rheinmetall*|Rheinmetall|+
siemens|Siemens|+
sap|SAP|+
ferrari|Ferrari|+
nestle|Nestlé|
novartis*|Novartis|
roche|Roche|
johnson johnson,johnson et johnson|Johnson & Johnson|
procter gamble,procter et gamble|Procter & Gamble|
jp morgan*,jpmorgan*|JPMorgan|
pfizer*|Pfizer|
moderna*|Moderna|
eli lilly*,lilly|Eli Lilly|
exxon*,exxonmobil*|ExxonMobil|
chevron*|Chevron|
boeing*|Boeing|
arm holdings*|Arm|
ubisoft|Ubisoft|+
soitec*|Soitec|+
nokia|Nokia|+
adyen*|Adyen|+
edenred*|Edenred|+
amundi*|Amundi|+`;
const CRYPTOS = `bitcoin,btc,bitcoins|Bitcoin|bitcoin
ethereum,eth,ether|Ethereum|ethereum
solana|Solana
ripple,xrp|XRP
cardano|Cardano
dogecoin,doge|Dogecoin
polkadot|Polkadot
chainlink|Chainlink
avalanche avax,avax|Avalanche
litecoin|Litecoin
shiba inu,shiba|Shiba Inu
stellar|Stellar
tron|Tron
polygon,matic|Polygon
uniswap|Uniswap
pepe coin,pepecoin|Pepe
bnb|BNB
usdc|USDC
usdt,tether|Tether
hyperliquid|Hyperliquid
bittensor|Bittensor
kaspa|Kaspa
algorand|Algorand
aave|Aave
monero|Monero`;
// Ce qui suit un nom de société sans le changer : « Micron Technology » se dit « Micron ».
const QUEUE = /^(?:technolog(?:y|ies)|international|worldwide|global|pharmaceuticals?|therapeutics|industries|motors?|platforms?|systems?|energy|financial|networks?|holding|semiconductor|services|laboratories|automotive|robotics|markets|software|entertainment|brands|biosciences|solutions|petroleum|computer)$/;
let index = null, longs = null;
function ranger() {
  index = new Map(); const poser = (k, v) => { if (k.length > 1 && !index.has(k)) index.set(k, v); };
  for (const l of AUTRES.split("\n")) { const [cles, nom, e] = l.split("|"); for (const c of cles.split(",")) poser(c.replace("*", ""), { nom, genre: "action", pea: e === "+", net: c.endsWith("*") }); }
  for (const l of CRYPTOS.split("\n")) { const [cles, nom, genre] = l.split("|"); for (const c of cles.split(",")) poser(c, { nom, genre: genre || "altcoin", pea: null, net: c.length > 3 && !["tron", "stellar", "tether", "polygon", "shiba"].includes(c) }); }
  const L = TITRES.split("|").map((x) => ({ nom: x.replace(/\+$/, ""), genre: "action", pea: x.endsWith("+"), net: false })), courts = new Map();
  for (const x of L) { const k = nu(x.nom), M = k.split(" "); poser(k, x); while (M.length > 1 && QUEUE.test(M.at(-1))) { M.pop(); const c = M.join(" "); if (c.length > 3) courts.set(c, courts.has(c) ? null : x); } }
  for (const [c, x] of courts) if (x) poser(c, x);
  longs = [...index].filter(([k, v]) => v.net && k.length >= 6 && !k.includes(" "));
}
/** Un nom exact, ou une faute de frappe sur un nom qui ne veut rien dire d'autre. */
export function connu(nom) {
  if (!index) ranger(); const k0 = nu(nom), k = k0.replace(/^(?:(?:l|la|le|les|du|de|d|des|action|actions|titre|titres|une?|mon|ma|mes) )+/, ""); if (!k) return null;
  const x = index.get(k) || index.get(k0) || index.get(`l ${k}`); if (x) return x; if (sigleEtf(k)) return { nom: k.toUpperCase().replace(/ /g, ""), genre: "etf", pea: null, net: true };
  if (/^(?:etf|tracker|fonds|sicav)\b/.test(k)) return { nom: null, genre: "etf", pea: null, net: true };
  const y = /^[a-z]{6,}$/.test(k) && longs.find(([c]) => proche(k, c)); return y ? { ...y[1], approche: true } : null;
}
/** Les titres nommés dans une phrase déjà mise à plat : [{ …, i, j }], i et j en mots. Le plus long l'emporte : « Dassault Systèmes » avant « Dassault ». */
export function nommes(mots) {
  const R = []; for (let i = 0; i < mots.length; i++) for (let n = Math.min(4, mots.length - i); n > 0; n--) {
    const t = mots.slice(i, i + n).join(" "); if (n === 1 && (t.length < 2 || /^x[a-z]\d+x$/.test(t))) break; const x = /^(?:l|la|le|les|du|de|d|des|actions?|titres?|une?|mon|ma|mes|etf|trackers?|fonds|sicav)\b/.test(t) ? null : connu(t); if (!x) continue; R.push({ ...x, dit: t, i, j: i + n }); i += n - 1; break;
  } return R;
}
