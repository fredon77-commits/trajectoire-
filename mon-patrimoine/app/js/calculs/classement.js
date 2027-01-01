// Ranger un relevé : nettoyer les libellés, trouver la place de chaque opération, remplir le mois. Rien n'est envoyé.
// Règle d'or : sans indice, « à vérifier ». Jamais de rangement au hasard, jamais une opération comptée deux fois.
import { CATEGORIES, ENSEIGNES, MOTS, MCC, RUBRIQUES, SOCIETE, PRENOMS } from "../contenu/marchands.js";
import { moisSuivant, moisVide, moisModele, comptesDe, partsDe, mettreBudget, depense, repartir, secours, estPassee, estRepris, virementsVus, avantBudget, jourReel, suivreLigne, detailler } from "./budget.js";
import { jumelle, memePayeur, nomCommun } from "./semblables.js";
import { ressemble } from "./rapprocher.js";

// --- mots ---------------------------------------------------------------------------------------------
const PLIS = { ł: "l", ø: "o", æ: "ae", œ: "oe", ß: "ss", ı: "i", đ: "d", ð: "d", þ: "th" };
export const plat = (s) => String(s ?? "").replace(/(?<!\p{L})(?:\p{L}\.){2,}\p{L}?(?!\p{L})/gu, (x) => x.replace(/\./g, "")).toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[łøæœßıđðþ]/g, (c) => PLIS[c]).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const COLLE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/; // écritures sans espaces : on cherche le mot dans le texte
const empreinteDe = (s) => { let x = 5381; for (const c of s) x = ((x * 33) ^ c.codePointAt(0)) >>> 0; return x.toString(36); };
const cleDe = (s) => { const x = plat(s).replace(/ /g, "-").replace(/[^\w.:-]/g, "").replace(/^-+|-+$/g, "").slice(0, 60); return x.length > 1 ? x : `x${empreinteDe(plat(s))}`; };

const ET = /\s*&\s*| (?:and|et|und) /;
function indexer(tables) {
  const I = { exact: new Map(), debut: new Map(), colle: [] }, poser = (M, k, v) => M.get(k)?.push(v) ?? M.set(k, [v]);
  for (const [T, marque] of tables) for (const cat in T) for (const brut of T[cat].split(",")) {
    const [nom, plus = ""] = brut.trim().split(":"); if (!nom) continue;
    const propre = nom.replace(/(@[cpvs])?\??$/, "").replace(/\*$/, "").trim(), noms = [nom, ...plus.split("/").filter(Boolean)]; if (/[’']/.test(propre)) noms.push(nom.replace(/[’']/g, ""));
    if (marque) for (const n of [...noms]) if (ET.test(n)) for (const x of [" ", " and ", " et "]) noms.push(n.replace(ET, x)); // « M & S », « M and S », « M et S », « M S »
    for (const n of noms) {
      const [, corps, sorte, faible] = n.trim().match(/^(.*?)(@[cpvs])?(\?)?$/), etoile = corps.endsWith("*"), mots = plat(corps).split(" ").filter(Boolean); if (!mots.length) continue;
      const e = { cat, nom: marque ? propre : null, mots, etoile, faible: !!faible, sorte: sorte?.[1] || "", long: mots.join("").length };
      if (COLLE.test(corps)) I.colle.push({ ...e, texte: mots.join("") });
      else if (mots.length === 1 && (etoile || (marque && e.long >= 7))) poser(I.debut, mots[0].slice(0, 3), e);
      else poser(I.exact, mots[0], e);
    }
  }
  return I;
}
// Le meilleur indice : un sûr avant un faible, puis le plus de mots, puis le premier écrit, puis le plus long.
const mieux = (a, b) => !b || (a.faible !== b.faible ? !a.faible : a.mots.length !== b.mots.length ? a.mots.length > b.mots.length : a.i !== b.i ? a.i < b.i : a.long > b.long);
// La forme de la société, juste après son nom : « Metro ETS » est le grossiste, et « Spa » à la fin d'un nom italien n'est pas un institut.
const RAISON = /^(?:ets|etablissements|ste|sarl|sasu?|eurl|sa|snc|gmbh|ag|kg|ltd|limited|inc|corp|llc|plc|bv|nv|srl|spa|sl|lda|ltda|ab|oy|kft|sro)$/;
function chercher(I, texte, ok) {
  const t = texte.split(" ").filter(Boolean); let r = null;
  const voir = (e, i) => { const n = e.mots.length; if (i + n > t.length) return; for (let k = 0; k < n; k++) if (k === n - 1 && (e.etoile || (n === 1 && e.nom && e.long >= 7)) ? !t[i + k].startsWith(e.mots[k]) : t[i + k] !== e.mots[k]) return; const x = { ...e, i, suivant: t[i + n] || "" }; if (e.sorte === "s" ? !RAISON.test(x.suivant) : !e.nom && n === 1 && i && i === t.length - 1 && RAISON.test(e.mots[0])) { if (e.sorte === "s") return; x.faible = true; } if (ok(x, t.length) && mieux(x, r)) r = x; };
  t.forEach((m, i) => { I.exact.get(m)?.forEach((e) => voir(e, i)); I.debut.get(m.slice(0, 3))?.forEach((e) => voir(e, i)); });
  if (!r && COLLE.test(texte)) { const s = texte.replace(/ /g, ""); for (const e of I.colle) { const i = s.indexOf(e.texte); if (i >= 0) { const x = { ...e, i }; if (ok(x, t.length) && mieux(x, r)) r = x; } } }
  return r;
}
let INDEX = null, RUB = null;
const index = () => (INDEX ??= indexer([[ENSEIGNES, true], [MOTS, false]]));
const PAR_MCC = new Map(Object.entries(MCC).flatMap(([c, L]) => L.split(",").map((x) => [x, c])));

// --- nature de l'opération ----------------------------------------------------------------------------
const NATURES = [
  ["retrait", /(?:^| )(?:retraits?|dab|gab|atm|cash withdrawal|cashpoint|cash machine|geldautomat|geldautomaat|bargeld\S*|cajero|reintegro|retirada (?:de )?efectivo|disposicion (?:de )?efectivo|prelievo|levantamento|saque|geldopname|bankomat\S*|wyplata (?:z|gotowki)|uttag|kontantuttag|para cekme|nakit cekim)(?= |$)|снятие|банкомат|取现|取款/],
  ["cheque", /(?:^| )(?:cheques?|chq|check|cheque emis|scheck|assegno)(?= |$)/],
  ["prelevement", /(?:^| )(?:prlvt?|prelevements?|prelevt|prelev|direct debit|dd|sdd|lastschrift|basislastschrift|einzug|domiciliation|recibo|adeudo|addebito|incasso|debito direto|polecenie zaplaty|inkaso|autogiro|debit order|echeance|ech|directdebit)(?= |$)/],
  ["virement", /(?:^| )(?:vir|virt|vrt|virements?|transfers?|transfert|xfer|zelle|venmo|interac|faster payment|fps|bacs|bgc|standing order|ordre permanent|dauerauftrag|uberweisung|ueberweisung|gutschrift|transferencia|transf|bizum|pix|bonifico|giroconto|overboeking|przelew|prevod|platba|atutalas|overforing|overforsel|tilisiirto|havale|eft|wero|paylib|lydia|twint|swish|directdep|sepa credit|credit transfer)(?= |$)|^(?:to|from|vers|sent to|received from|payment from|payment to|sent from) |перевод|تحويل|حوالة|转账|汇款|振込/],
  ["carte", /(?:^| )(?:transaction par|cartes?|cb|card|pos|tpe|psc|visa|mastercard|contactless|sans contact|kartenzahlung|girocard|karte|kreditkarte|compra|tarjeta|tarj|pagamento pos|pagamento carta|betaalautomaat|bea|pinbetaling|platnosc karta|karta|kartou|bankkort|kortkop|korttiosto|achat|purchase|checkcard|point of sale|card payment|(?:apple|google|samsung|garmin|fitbit|huawei|xiaomi|swatch|wechat|amazon|amzn|shop) ?pay|kauf dienstleistung|einkauf)(?= |$)|оплата|покупка|شراء|消费|カード/],
];
function natureDe(o, t) {
  const type = plat(String(o.type ?? "").replace(/[_-]/g, " ")); for (const n of ["retrait", "carte"]) if (NATURES.find((x) => x[0] === n)[1].test(type)) return n; // « Platba kartou » : une carte, pas un virement
  for (const s of [type, t, plat(o.detail)]) { let r = null; for (const [n, x] of NATURES) { const i = s.search(x); if (i >= 0 && (!r || i < r.i)) r = { n, i }; } if (r) return r.n; }
  return null;
}

// --- achats et ventes de placements ----------------------------------------------------------------------
// Un relevé de courtier mélange cartes, virements et ordres de bourse. Acheter un placement n'est pas une dépense : l'argent change de place.
const ISIN = /(?<![A-Z0-9])[A-Z]{2}[A-Z0-9]{9}\d(?![A-Z0-9])/g;
const vraiIsin = (s) => { const d = [...s].map((c) => parseInt(c, 36)).join(""); let t = 0; [...d].reverse().forEach((c, i) => { const v = +c * (i % 2 ? 2 : 1); t += v > 9 ? v - 9 : v; }); return t % 10 === 0; };
const isinDe = (s) => (String(s ?? "").match(ISIN) || []).find(vraiIsin) ?? null;
const TITRES = "(?:titres?|actions?|etf|trackers?|parts?|opc|opcvm|sicav|fcp|fonds|scpi|obligations?|cryptos?|bitcoin|valeurs mobilieres)", BOURSE = {
  achat: new RegExp(`(?:^| )(?:buy trade|buy order|savings? plan (?:execution|trade|order)|round ?ups?(?: savings?)?|saveback (?:execution|trade)|achat (?:de |d )?${TITRES}|achat bourse|ordre (?:d )?achat|execution (?:d |de )?(?:ordre|plan)|ordre (?:de )?bourse|ord bourse|souscription (?:de |d )?${TITRES}|investissement programme|wertpapier(?:kauf|abrechnung)|kauf wertpapiere?|sparplanausfuhrung|compra (?:de )?(?:valores|acciones|fondos|titulos)|acquisto titoli|effectenaankoop|aankoop effecten)(?= |$)`),
  vente: new RegExp(`(?:^| )(?:sell trade|sell order|vente (?:de |d )?${TITRES}|vente bourse|ordre (?:de )?vente|rachat (?:de |d )?${TITRES}|wertpapierverkauf|verkauf wertpapiere?|venta (?:de )?(?:valores|acciones|fondos|titulos)|vendita titoli|effectenverkoop|verkoop effecten)(?= |$)`),
  gain: /(?:^| )(?:dividend\S*|coupon|coupons|distribution|interets?|interest|zinsen|ertrag\S*|cedola)(?= |$)/, frais: /(?:^| )(?:frais|fee|fees|commission|taxe?s?|impots?|steuer\S*|courtage|droits? de garde|prelevements? sociaux|withholding)(?= |$)/ };
/** De l'argent placé : un investissement, ou un DCA (le même achat, refait régulièrement). Sans précision, il est seulement mis de côté. */
export const SORTES = ["Investissement", "DCA"];
const REGULIER = /(?:^| )(?:savings? plan|sparplan\S*|round ?ups?|saveback|dca|(?:achat|investissement|versement)s? programmes?|plan (?:d |de )?(?:investissement|versements?|epargne(?! (?:retraite|logement|en actions|entreprise))))(?= |$)/, sorteDe = (o, t) => SORTES[REGULIER.test(`${plat(o.type)} ${t}`) ? 1 : 0];
function bourseDe(o, t, nature) {
  const x = `${plat(o.type)} ${t}`, code = isinDe(`${o.libelle} ${o.detail ?? ""}`); if (nature === "retrait" || (nature === "carte" && !/(?:^| )(?:execution (?:d |de )?ordre|ordre (?:d achat|de vente|de bourse)|private markets?)(?= |$)/.test(x))) return null;
  if (o.montant < 0) return BOURSE.frais.test(x) && !BOURSE.achat.test(x) ? null : BOURSE.achat.test(x) || (code && !BOURSE.gain.test(x)) ? "achat" : null;
  return BOURSE.vente.test(x) ? "vente" : code && BOURSE.gain.test(x) ? "gain" : code && !BOURSE.frais.test(x) ? "vente" : null;
}
// « Buy trade IE00… VANGUARD FTSE ALL WORLD, quantity: 3.5 » : le nom du placement, sans le code ni la quantité.
function titreDe(libelle) {
  const code = isinDe(libelle), s = String(libelle ?? ""), apres = (code ? s.slice(s.indexOf(code) + code.length) : s.replace(/^.*?\b(?:buy|sell) trade\b/i, " ").replace(/^\s*(?:ex[ée]cution\s+)?(?:ordre\s+(?:d\s?['’e]\s?)?(?:achat|vente|bourse)|savings? plan execution)\b/i, " ")).split(/[,;]?\s*(?:quantity|quantit[ée]|qt[ée]|menge|st(?:ü|u)ck)\b/i)[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, "").trim();
  return /\p{L}{2}/u.test(apres) && plat(apres) !== plat(s) ? beau(apres.split(/\s+/).slice(0, 7)).slice(0, 40).trim() : "";
}

// --- nettoyer un libellé --------------------------------------------------------------------------------
const L = (s) => new Set(s.split(" "));
// Un moyen de paiement n'est pas le commerçant. « ACHAT APPLE PAY CARREFOUR » est chez Carrefour, « PAYPAL *SPOTIFY » chez Spotify : on lit le nom derrière.
// PORTEFEUILLES : le téléphone ou la montre qui a payé. RELAIS : l'encaisseur, suivi d'une étoile. MIXTES : servent en magasin comme entre particuliers.
const PORTEFEUILLES = /(?<![\p{L}\d])(?:apple|google|samsung|garmin|fitbit|huawei|xiaomi|swatch|wechat|amazon|amzn|shop)[ .-]?pay(?![\p{L}\d])\s*[*:]?/giu;
const RELAIS = /\b(?:PAYPAL|PP|SQ|TST|SUMUP|ZETTLE|IZETTLE|STRIPE|SP|CKO|WLY|KLARNA|ALMA|ADYEN|MOLLIE|PAYPLUG|WORLDPAY|MYPOS|VIVA(?: WALLET)?|DOJO|NYX|SMP|LYF|EB|FS|DLO|PADDLE(?:\.NET)?)\s?[*_]\s*(\S.*)$/i;
const MIXTES = /^(?:twint|wero|bizum|swish|mobilepay|vipps|payconiq|bancontact|satispay|lydia|paylib)(?= |$)/;
// « TransactionCARREFOUR » : le type de l'opération collé au nom, quand les deux colonnes du relevé se touchent.
const COLLES = /^(Virement|Transaction|Ex[ée]cution|Rendement|Bonus|Int[ée]r[êe]ts|Pr[ée]l[èe]vement|Paiement|Carte|Transfer|Trade|Interest|Dividend|Card)(?=\p{Lu})/u;
const sansPortefeuille = (s) => String(s ?? "").replace(COLLES, "$1 ").replace(PORTEFEUILLES, " ").replace(/\s+/g, " ").trim();
const AVANT = L("avoir refund rimborso reembolso erstattung carte cartes cb card paiement paiements paiemt achat achats facture fact par psc sc sans contact visa mastercard mc electron debit credit purchase pos tpe internet prlv prlvt prelevement prelevements prelevt prelev sepa europeen direct core b2b vir virt vrt virement virements inst instantane instant emis emise recu recus recue web mobile permanent echeance ech avis operation op transaction trans checkcard contactless payment payments online recurring withdrawal standing order faster bill dd sdd kartenzahlung lastschrift basislastschrift folgelastschrift uberweisung gutschrift dauerauftrag girocard karte compra compras tarjeta tarj pago pagos recibo adeudo transferencia transf bizum favor pagamento pagamenti carta addebito diretto bonifico betaalautomaat bea incasso overboeking ideal pin platnosc karta przelew zakup prevod platba nakup kortkop wero paylib en votre faveur ordre logitel wise vers from to sent received xfer ach pos num numero n no outgoing incoming transfer transfers kauf dienstleistung einkauf karten vom nr belastung ebanking twint swish vipps mobilepay payconiq bancontact satispay"), avant = (x) => { const m = plat(x).split(" ").filter(Boolean); return m.length > 0 && m.every((y) => AVANT.has(y)); };
const LIAISON = L("for de du des d a au pour le par en con a via of at the from to von an bei da do"), PETITS = L("de du des d la le les l et a au aux en sur sous of the and und der die das van von del della di da do y e");
const FORMES = L("sarl sas sasu eurl sa ste societe ets selarl snc m mme mr mrs mlle ms"), CIVIL = /(?:^| )(?:m|mr|mme|mlle|monsieur|madame|mrs|ms|miss|herr|frau|sr|sra|sig|sigra)(?= |$)/;
const MOTIFS = L("salaire salaires paie paye loyer allocations allocation prestations remboursement cotisation echeance facture abonnement gehalt miete lohn salary rent wages nomina alquiler stipendio affitto salaris huur");
const VILLES = L("paris lyon marseille toulouse nice nantes montpellier strasbourg bordeaux lille rennes reims toulon grenoble dijon angers nimes clermont limoges tours amiens metz perpignan besancon orleans rouen mulhouse caen nancy argenteuil montreuil avignon poitiers versailles pau rochelle calais antibes cannes annecy chambery lorient brest quimper valence troyes bayonne colmar vannes creteil nanterre courbevoie levallois boulogne bruxelles brussels geneve lausanne zurich london londres berlin madrid barcelona barcelone milano roma lisboa amsterdam luxembourg casablanca dakar abidjan alger tunis montreal");
const PAYS = L("fr fra france gb gbr uk us usa de deu es esp it ita nl nld be bel ch che lu lux pt prt ie irl pl pol ma mar sn ci dz tn ca can lt ltu ee est");
const REF = /^(?:x+\d{3,}.*|\d{3,}|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?|\d{1,2}[/.-]20\d\d|\d{1,2}[h:]\d{2}(?::\d{2})?|\d+[.,]\d{2}(?:eur|€)?|eur|[a-z]{0,4}\d[a-z\d]{5,}|[a-z]+\d{3,}[a-z\d]*|n°?\d*|#\S*)$/i;
const FIN = /\s(?:CB\s?\*+\d*|CARTE\s+(?:N°?\s*|NUMERO\s*)?[X*\d]{4,}(?=\s|$).*|(?:REF|REFERENCE|MANDAT|MDT|ICS|RUM|IBAN|BIC|ID|MOTIF|LIB|REFDO|REFBEN|CPT|COMPTE|NUMERO CLIENT|ECH|BQ)\s*[:.\s]\s*\S.*)$/i;
const CARTE_DEVANT = /^(.{0,48}?)\b(?:CB|CARTE|KARTEN?)\s+(?:N°?\s*|NR\.?\s*|NUMERO\s*)?(?=[X*]|\d{4,}[X*\s])[X*\d]{4,}\s+(?=.*\p{L}{3})(.+)$/iu;
const QUI = /(?:\/\s*(?:DE|BEN|POUR)\s|\b(?:DE|POUR|BENEFICIAIRE|BENEF|FROM|NAAM|NAME|AUFTRAGGEBER|EMPFANGER|ORDINANTE|BENEFICIARIO)\s*:)\s*(.+?)(?=\s*(?:\/\s*(?:MOTIF|REF\w*|LIB|ID|INSTR|BEN|DE)\b|\b(?:MOTIF|REF|REFERENCE|ID|ICS|RUM|MANDAT|IBAN|BIC|LIB|DATE|PROVENANCE|BQ|CPT|OMSCHRIJVING|MACHTIGING|KENMERK|VERWENDUNGSZWECK|CONCEPTO|CAUSALE)\s*[:/\s]|$))/i;
const beau = (mots) => mots.map((m, i) => (/[\p{Ll}]/u.test(m) ? m : i && PETITS.has(m.toLowerCase()) ? m.toLowerCase() : m.length < 6 && !/[AEIOUY]/i.test(m) ? m : m.toLowerCase().replace(/(^|[-'’.])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()))).join(" ");

// « CARTE 12/12 CARREFOUR CITY 75011 PARIS CB*1234 » devient « Carrefour City ». entete : texte où chercher l'enseigne, sans la ville ni les références.
export function nettoyer(libelle) {
  let s = sansPortefeuille(libelle).replace(/\s*\(?\b[A-Z]{2}\d{2}[A-Z0-9]{8,30}\b\)?/g, (x) => (vraiIsin(x.replace(/[^A-Z0-9]/g, "")) && x.trim().length < 15 ? x : " ")).trim() || sansPortefeuille(libelle); const q = s.match(QUI)?.[1], intermediaire = s.match(RELAIS);
  if (q) s = q; else if (intermediaire) s = intermediaire[1];
  // « PAIEMENT PAR CARTE X1234 LA TABLE DU PORT 01/01 » : ici le commerçant vient après le numéro de carte, pas avant.
  const apres = s.match(CARTE_DEVANT); if (apres && apres[1].split(" ").every((x) => !plat(x) || avant(x) || REF.test(x))) s = apres[2];
  s = s.replace(FIN, " ").replace(FIN, " ").replace(/(\S)\s+(?:par carte|by card)$/i, "$1").trim();
  let m = s.split(/[\s|;]+/).filter(Boolean);
  const zip = m.findIndex((x, i) => i > 0 && /^(?:\d{5}|[A-Z]-?\d{4,5})$/.test(x) && m.slice(0, i).some((y) => /\p{L}{3}/u.test(y) && !AVANT.has(plat(y))));
  if (zip > 0) m = m.slice(0, zip);
  let retire = false; while (m.length) { const x = plat(m[0]); if (!x || REF.test(m[0]) || (avant(x) && !(m.length === 1 && !retire)) || (retire && LIAISON.has(x) && m.length > 1)) { m.shift(); retire = true; } else break; }
  m = m.filter((x) => !REF.test(x) && !/^[*xX]+\d*$/.test(x)).map((x) => x.replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{N}).+!]+$/gu, "")).filter(Boolean);
  if (m.length > 1 && FORMES.has(plat(m[0]))) while (m.length > 1 && (FORMES.has(plat(m[0])) || LIAISON.has(plat(m[0])))) m.shift();
  for (;;) { const n = m.length, x = plat(m[n - 1]); if (n > 1 && (/^\d{1,2}$/.test(x) ? VILLES.has(plat(m[n - 2])) : (VILLES.has(x) && !LIAISON.has(plat(m[n - 2])) && !["la", "les"].includes(plat(m[n - 2]))) || PAYS.has(x) || /^\d{2}\p{L}{3,}$/u.test(x))) m.pop(); else break; }
  const motif = m.findIndex((x, i) => i > 0 && MOTIFS.has(plat(x))); if (motif > 0) m = m.slice(0, motif);
  while (m.length > 1 && FORMES.has(plat(m[m.length - 1]))) m.pop();
  return beau(m).replace(/^Livret a\b/, "Livret A").slice(0, 40).trim();
}
const societes = SOCIETE.split(",").map(plat), prenoms = new Set(PRENOMS);
const JURIDIQUE = /(?:^| )(?:sarl|sasu?|eurl|sa|selarl|snc|sci|gmbh|ltd|limited|inc|corp|llc|plc|bv|nv|srl|spa|sl|lda|ltda|ag|ab|oy|aps|kft|sro|sp z o o)(?= |$)/;
const estSociete = (t) => { const x = ` ${t} `; return societes.some((s) => x.includes(` ${s} `)); };
const estPrenom = (t) => t.split(" ").some((m) => prenoms.has(m));

// « PAYPAL *XT7741 » : derrière le relais, rien que l'on sache lire. On garde le texte du relevé, pour que la personne reconnaisse son achat.
const relais = (l) => { const x = sansPortefeuille(l).match(RELAIS); return x ? x[0].replace(/\s+/g, " ").trim().slice(0, 40) : ""; };

// Tout ce qu'on sait d'une opération sans regarder le mois.
export function analyser(o) {
  const t = plat(sansPortefeuille(o.libelle)), nom = nettoyer(o.libelle), n = plat(nom), nature = natureDe(o, plat(o.libelle)), dit = plat(`${o.detail ?? ""} ${o.type ?? ""}`), motif = plat(String(o.libelle).match(/(?:\/\s*MOTIF\s|\bMOTIF\s*:|\bOMSCHRIJVING\s*:|\bVERWENDUNGSZWECK\s*:?)\s*(.+?)(?=\s*(?:\/\s*REF|\bREF\b|$))/i)?.[1] ?? "");
  const societe = estSociete(n) || JURIDIQUE.test(t), lettres = n.split(" ").filter((m) => /^\p{L}+$/u.test(m)), courant = nature !== "carte" && nature !== "prelevement" && !COLLE.test(n);
  const personne = courant && lettres.length > 0 && !societe && (nature === "virement" || nature === "cheque" ? true : (CIVIL.test(t) || (lettres.length === 2 || lettres.length === 3) && prenoms.has(lettres[0])));
  const bourse = bourseDe(o, t, nature);
  return { t, n, nom, nature, motif, dit, bourse, personne: personne && !bourse, societe, mixte: MIXTES.test(t), suite: n.replace(/(?: \d+)+$/, "") };
}

// --- classer ---------------------------------------------------------------------------------------------
const GENRES = new Set(["depense", "charge", "revenu", "virement-interne", "epargne", "retrait", "remboursement", "a-ignorer"]);
const SPECIAUX = new Set(["interne", "epargne", "frais", "retrait", "depot", "rembourse", "rembourse-sante"]);
const jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const contient = (nom, alias) => ` ${nom} `.includes(` ${alias} `);
// De quoi parle une ligne créée par la personne ? « Restos » est un restaurant, « Prêt maison » un crédit immobilier.
export function categorieDe(nom, genre) {
  const p = plat(nom); let r = null;
  for (const id in CATEGORIES) { const c = CATEGORIES[id]; if (c.genre !== genre && !(genre === "depense" && c.genre === "retrait")) continue; if (plat(c.nom) === p) return id; for (const a of c.alias.split(",")) if (a && contient(p, a) && (!r || a.length > r.l)) r = { id, l: a.length }; }
  return r?.id ?? null;
}
const EXACTS = new Set(Object.values(CATEGORIES).map((c) => plat(c.nom))), morceaux = (nom) => { if (EXACTS.has(plat(nom))) return [nom]; const T = String(nom).split(/\s*[,/&+]\s*|\s+(?:et|ou)\s+/i).filter((x) => plat(x)); return T.length > 1 ? T.filter((x) => plat(x) !== "sorties") : T; }; // « Loisirs et sorties » ne prend pas les restaurants
// Un assureur vend de tout : le mot à côté de son nom dit quoi.
const ASSURE = [["mutuelle", /(?:^| )(?:sante|complementaire|health|gesundheit\S*|kranken\S*|salud|salute|saude|zdrow\S*)(?= |$)/], ["assurance-auto", /(?:^| )(?:auto|automobile|vehicule|voiture|moto|car|kfz|motor|coche)(?= |$)/], ["assurance-logement", /(?:^| )(?:habitation|logement|maison|mrh|home|hausrat|hogar|casa)(?= |$)/]];
const GROSSE = 30000; // 300 € : au-dessus, un remboursement d'achat est assez rare pour poser la question, et une petite paye assez courante
const LIEN_NOMS = L("ou et und and oder y e compte courant cheque cheques joint perso personnel principal");
const GENERIQUE = /^(?:(?:mon|ma|le|notre|compte|compter|courant|courants|commun|joint|perso|personnel|principal|cheque|cheques|banque|\d+)(?: |$))+$/;

export function classer(ops, { postes = [], charges = [], revenus = [], comptes = [], appris = {}, personnes = [], titulaires = [] } = {}) {
  const R = ops.map((o) => ({ ...analyser(o), o })), retenus = appris?.marchands || {};
  const parCat = new Map(), noms = postes.filter((p) => !p.fin).map((p) => ({ id: p.id, t: plat(p.nom) })).filter((p) => p.t.length > 3 && !categorieDe(p.t, "depense"));
  // « Essence et transport » reçoit les deux, sauf si l'un des deux a déjà son poste à lui.
  const doubles = []; for (const p of postes) { const t = p.fin ? [] : morceaux(p.nom); if (t.length > 1) { doubles.push([p, t]); continue; } const c = p.fin ? "autres" : categorieDe(t[0] || p.nom, "depense"); if (c && !parCat.has(c)) parCat.set(c, p.id); }
  for (const [p, t] of doubles) { const T = t.map((x) => categorieDe(x, "depense")).filter(Boolean); for (const c of T.length ? T : [categorieDe(p.nom, "depense")]) if (c && !parCat.has(c)) parCat.set(c, p.id); }
  const posteDe = (cat) => { if (parCat.has(cat)) return parCat.get(cat); const c = CATEGORIES[cat]; for (const p of (c.parent || "").split(" ")) if (p && parCat.has(p)) return parCat.get(p); return cat === "cafe" || cat === "culture" ? CATEGORIES[c.parent].nom : cat === "parking" ? CATEGORIES.transport.nom : c.nom; };
  const C = charges.map((x) => ({ x, t: plat(x.nom), cat: categorieDe(x.nom, "charge") })), V = revenus.map((x) => ({ x, t: plat(x.nom), cat: categorieDe(x.nom, "revenu") })), pris = new Set(), prendre = (id, o) => pris.add(`${id}|${o.date.slice(0, 7)}`);
  const miens = comptes.map((c) => ({ id: c.id, t: plat(c.nom) })).filter((c) => c.t.length > 3 && !GENERIQUE.test(c.t)), prenomsMaison = [...new Set(personnes.filter((p) => !p?.commun).map((p) => plat(p?.nom ?? p)))].filter((p) => p.length > 2 && p !== "moi");
  // Le nom du titulaire : celui écrit en tête du relevé (titulaires), ou celui qu'on a donné au compte. Tous ses mots doivent y être, dans n'importe quel ordre.
  const complets = [...titulaires, ...comptes.map((c) => c.nom)].map((x) => plat(x).split(" ").filter((m) => m.length > 1 && !FORMES.has(m))).filter((L) => L.length > 1 && !GENERIQUE.test(L.join(" ")));
  // Écrit en tête du relevé et seul bénéficiaire du virement : c'est bien un compte à soi. « SALAIRE DUPONT JEAN » versé par une société n'en est pas un.
  const maisons = titulaires.map((x) => new Set(plat(x).split(" ").filter((m) => m.length > 1 && !FORMES.has(m) && !LIEN_NOMS.has(m)))).filter((S) => S.size > 1);
  const versMoi = (r) => { if (["carte", "prelevement", "retrait", "cheque"].includes(r.nature) || r.bourse || r.societe) return false; const N = r.n.split(" ").filter((m) => m.length > 1 && !FORMES.has(m) && !LIEN_NOMS.has(m)); return N.length > 1 && maisons.some((S) => N.every((m) => S.has(m))); };
  // Un virement vers soi, ou vers quelqu'un du foyer. Un paiement par carte « Chez Yann » n'en est pas un. On propose, on ne décide pas : un ami peut avoir le même prénom.
  const chezMoi = (r) => !["carte", "prelevement", "retrait", "cheque"].includes(r.nature) && (prenomsMaison.some((p) => contient(r.t, p)) || complets.some((L) => L.every((m) => contient(r.t, m)))), entreNous = prenomsMaison.length > 1 ? "Entre vos comptes ?" : "Entre tes comptes ?";

  // Même somme, sens contraire, sur deux comptes à la maison : un virement interne, pas une dépense ni un revenu.
  const jumelles = new Set(), candidats = new Map();
  R.forEach((r, i) => { if (r.o.compte && r.nature !== "carte" && r.nature !== "retrait") { const k = Math.abs(r.o.montant); candidats.get(k)?.push(i) ?? candidats.set(k, [i]); } });
  for (const T of candidats.values()) for (const i of T) for (const j of T) if (i < j && !jumelles.has(i) && !jumelles.has(j) && R[i].o.compte !== R[j].o.compte && R[i].o.montant === -R[j].o.montant && jours(R[i].o.date, R[j].o.date) <= 4 && (R[i].nature === "virement" || R[j].nature === "virement")) { jumelles.add(i); jumelles.add(j); }

  // Ce qui revient d'un mois sur l'autre au même montant.
  const suivis = new Map();
  R.forEach((r) => { const k = `${r.suite}|${Math.sign(r.o.montant)}`; if (r.suite) (suivis.get(k) ?? suivis.set(k, []).get(k)).push(r.o); });
  const revient = (r) => { const S = suivis.get(`${r.suite}|${Math.sign(r.o.montant)}`) || [], v = Math.abs(r.o.montant), marge = r.o.montant > 0 ? 0.15 : 0.02; return new Set(S.filter((o) => Math.abs(Math.abs(o.montant) - v) <= v * marge).map((o) => o.date.slice(0, 7))).size; };

  // Une rentrée importante, ou qui revient chaque mois, peut être une paye, même versée par une boutique : jamais un remboursement sûr.
  const grosse = (r) => r.o.montant >= GROSSE || revient(r) > 1;

  // L'enseigne ou le mot qui parle le plus. Dans un virement à une personne, son nom n'est jamais lu comme une boutique.
  const indice = (r) => {
    const plus = r.o.montant > 0, vir = r.nature === "virement" || r.nature === "cheque", nu = r.nature === null;
    const ok = (dansNom) => (e, nb) => {
      const g = CATEGORIES[e.cat].genre;
      if (e.sorte === "c" && (vir || r.nature === "prelevement")) return false; if (e.sorte === "p" && r.nature !== "prelevement") { if (!nu || e.i) return false; e.faible = true; } // relevé sans « PRLV » : proposé, pas décidé
      if (e.sorte === "v" && !(vir || (nu && (nb <= 2 || !e.i)))) return false;
      if ((e.cat === "epargne" || e.cat === "interne") && r.nature === "carte" && !e.nom) return false;
      if (!plus && (g === "revenu" || g === "remboursement")) return false;
      if (plus && (g === "retrait" || e.cat === "frais" || e.cat === "pension-versee" || (e.cat === "loyer" && !e.nom))) return false;
      if (vir && r.personne && dansNom && g === "depense" && !(r.mixte && !estPrenom(e.mots[0]) && !CIVIL.test(r.t))) return false; // « TWINT Boulangerie Pouly » est une boutique, « TWINT Paul » une personne
      return true;
    };
    const s = chercher(index(), r.t, (e, nb) => SPECIAUX.has(e.cat) && ok(false)(e, nb) && (e.cat !== "retrait" || r.nature === "retrait"));
    if (s?.cat === "interne") { const p = chercher(index(), r.t, (e, nb) => e.cat === "epargne" && !e.faible && ok(false)(e, nb)); if (p) return p; } // « virement interne vers Livret A »
    let q = null; if (plus) { q = chercher(index(), r.t, (e, nb) => ["revenu", "remboursement", "virement-interne", "epargne"].includes(CATEGORIES[e.cat].genre) && ok(true)(e, nb)); if (q && !q.faible && q.cat !== "rembourse") return q;
      // « Lohn », « Salaire »… écrit dans une autre colonne du relevé : c'est la banque qui le dit, le nom de l'employeur ne compte plus.
      const d = !q && r.dit && chercher(index(), r.dit, (e) => CATEGORIES[e.cat].genre === "revenu" && !e.faible && !e.nom); if (d) return d; }
    if (s && !s.faible && s.cat !== "rembourse" && (s.i <= 2 || s.cat !== "frais")) return s;
    const j = chercher(index(), r.t, (e, nb) => e.sorte === "s" && ok(true)(e, nb)); if (j) return j; // le nom nettoyé n'a plus sa forme de société
    const a = r.n && chercher(index(), r.n, ok(true)); if (a && !a.faible) return a;
    const b = (r.motif && chercher(index(), r.motif, ok(false))) || chercher(index(), r.t, (e, nb) => ok(true)(e, nb) && (!r.personne || CATEGORIES[e.cat].genre !== "depense"));
    return b && !b.faible && b.cat !== "rembourse" ? b : q && !q.faible ? q : a || b || s;
  };
  const rubrique = (o) => { if (!o.categorie || /^\d{4}$/.test(o.categorie)) return null; return chercher((RUB ??= indexer([[RUBRIQUES, false]])), plat(o.categorie), (e) => { const g = CATEGORIES[e.cat].genre; return o.montant < 0 ? g !== "revenu" && g !== "remboursement" : g !== "retrait" && e.cat !== "frais"; }); };
  // Une ligne déjà dans le mois : même nom ou même famille, et un montant qui colle. Sans rapport de nom, seul un montant exact hors carte compte.
  // « Altair, prêt de la maison » commence par le nom du payeur : c’est lui, pas l’assurance voisine dont le prix est proche.
  const enTete = (t, lib) => { const n = t.split(" ")[0]; return n.length > 2 && !COURANTS.test(n) && contient(lib, n); };
  const ligneProche = (r, cat, lignes) => {
    const v = Math.abs(r.o.montant), F = cat && CATEGORIES[cat].famille; let best = null;
    for (const l of lignes) {
      if (pris.has(`${l.x.id}|${r.o.date.slice(0, 7)}`)) continue; const m = l.x.montant || 0, ecart = Math.abs(m - v), nomme = l.t.length > 2 && (contient(r.t, l.t) || contient(l.t, r.n) || (r.marque && contient(l.t, r.marque)) || (m > 0 && ecart <= m * 0.5 && (memePayeur(l.x.nom, r.o.libelle, r.n) > 1 || enTete(l.t, r.t))) || (m > 0 && !ecart && cat === "assurance" && l.t.includes("assur")));
      if (cat === "impots" && r.nature === "carte" && m && ecart > Math.max(1500, m * 0.35)) continue; // une amende ou un timbre n'est pas l'impôt du mois
      const lien = nomme ? 4 : cat && l.cat === cat ? 3 : F && l.cat && CATEGORIES[l.cat].famille === F ? 2 : 0, exact = ecart === 0 && v > 0, plusieurs = cat && CATEGORIES[cat].famille === "abonnement", proche = !m || ecart <= Math.max(1500, m * 0.35);
      if (!nomme && plusieurs && lien && !exact && !(l.cat === cat && nomCommun(l.x.nom))) continue; // deux abonnements vivent côte à côte : « Claude » n'est pas « Salle de sport », ni « OpenAI ». Sans le nom, il faut le montant au centime.
      if (!(lien ? lien > 2 || proche : exact && !cat && v >= 1000)) continue;
      const sur = lien ? (lien > 2 ? !m || (v <= m * 3 && v >= m / 3) : proche) : r.nature !== "carte" && lignes.filter((y) => y.x.montant === v).length === 1;
      const note = lien * 10 + (exact ? 25 : proche ? 5 : 0) + (l.x.compte && l.x.compte === r.o.compte ? 2 : 0) - (ecart / Math.max(v, m, 1));
      if (!best || note > best.note) best = { l, note, sur, lien, exact };
    }
    return best;
  };

  return R.map((r, i) => {
    const { o } = r, plus = o.montant > 0, e = indice(r), marque = e?.nom && !e.faible ? e.nom : null; r.marque = marque ? plat(marque) : "";
    // Le nom affiché : l'enseigne quand elle est sûre, sinon le libellé nettoyé.
    const seulement = { retrait: "Retrait", cheque: "Chèque", virement: "Virement", prelevement: "Prélèvement", carte: "Paiement par carte" }[r.nature], court = marque && CATEGORIES[e.cat].genre === "depense" && r.n.startsWith(`${r.marque} `) && r.nom.length <= 24 && !/\d/.test(r.nom);
    const nom = r.nature === "retrait" || r.nature === "cheque" ? seulement : r.bourse === "gain" || (plus && e?.cat === "placements") ? (/dividend|coupon|distribution|cedola/.test(r.t) ? "Dividendes" : /saveback/.test(r.t) ? "Saveback" : "Intérêts") : r.bourse ? titreDe(o.libelle) || { achat: "Achat de placement", vente: "Vente de placement" }[r.bourse] : marque ? (court ? marque + r.nom.slice(r.nom.split(" ").slice(0, r.marque.split(" ").length).join(" ").length) : marque) : r.nom || relais(o.libelle) || seulement || "Opération";
    const apprenable = !!r.n && !r.bourse && (!!marque || !(r.personne || (r.nature === "virement" && !r.societe) || r.nature === "cheque" || r.nature === "retrait")), cle = r.nature === "cheque" ? cleDe(`cheque ${o.id}`) : marque ? cleDe(marque) : cleDe(r.n || r.nature || "operation");
    const rendre = (genre, poste, sur, raison, cat = null) => ({ ...o, nom: genre === "epargne" ? nom.split(/ (?:M|Mr|Mme|Mlle|Monsieur|Madame) /i)[0] : nom, cle, nature: r.nature, apprenable, genre, poste, sur, raison, cat });
    if (!o.montant) return rendre("a-ignorer", null, true, "Montant nul");
    if (/annule|refuse|rejete|declined|reverted|cancelled/.test(plat(o.type))) return rendre("a-ignorer", null, true, "Opération annulée");

    // 1. Ce que la personne a déjà corrigé.
    let k = cle, su = null; const achat = r.bourse === "achat"; if (apprenable || (achat && r.n)) for (;;) { if (Object.hasOwn(retenus, k)) { su = retenus[k]; break; } const j = k.lastIndexOf("-"); if (j < 6 || marque || achat) break; k = k.slice(0, j); }
    if (!su && r.n && r.nature === "virement" && r.personne && Object.hasOwn(retenus, clePersonne(cle))) su = retenus[clePersonne(cle)];
    if (su) {
      const v = typeof su === "string" ? { genre: null, nom: su } : su, liste = v.genre === "charge" ? charges : v.genre === "revenu" ? revenus : postes, x = [...liste, ...(v.genre ? [] : charges)].find((y) => y.id === v.nom || plat(y.nom) === plat(v.nom));
      let genre = GENRES.has(v.genre) ? v.genre : charges.includes(x) ? "charge" : "depense"; if (plus && (genre === "depense" || genre === "charge")) genre = r.nature === "carte" || !grosse(r) ? "remboursement" : null; if (!plus && (genre === "revenu" || genre === "remboursement")) genre = null;
      if (genre) { if (x && genre !== "depense" && genre !== "remboursement") prendre(x.id, o); return { ...rendre(genre, genre.startsWith("virement") || genre === "epargne" || genre === "a-ignorer" ? null : x?.id ?? v.nom ?? null, true, "Tu me l’as appris", categorieDe(v.nom ?? "", genre === "remboursement" ? "depense" : genre)), ...(achat ? { apprenable: true } : {}), ...(genre === "epargne" && !plus && SORTES.includes(v.nom) ? { sorte: v.nom } : {}) }; }
    }
    // 2. Entre ses propres comptes.
    if (jumelles.has(i)) return rendre("virement-interne", null, true, "Même somme sur ton autre compte", "interne");
    if (miens.some((c) => c.id !== o.compte && contient(r.t, c.t))) return rendre("virement-interne", null, true, "Vers un de tes comptes", "interne");
    // Acheter ou vendre un placement : l'argent change de place, ce n'est ni une dépense ni un gain.
    if (achat) return { ...rendre("epargne", null, true, "Achat d’un placement", "epargne"), apprenable: !!r.n, sorte: sorteDe(o, r.t) };
    if (r.bourse === "vente") return rendre("epargne", null, true, "Vente d’un placement", "epargne");
    if (r.bourse === "gain") return rendre("revenu", CATEGORIES.placements.nom, true, "Intérêts ou dividendes", "placements");
    if (versMoi(r)) return rendre("virement-interne", null, true, plus ? "Depuis un compte à ton nom" : "Vers un compte à ton nom", "interne");

    // 3. L'indice le plus fort, dans l'ordre : rubrique de la banque, code commerçant, enseigne ou mot. « Shopping » est trop vague pour l'emporter sur une enseigne connue.
    const b = rubrique(o), mcc = PAR_MCC.get(String(o.mcc ?? (/^\d{3,4}$/.test(o.categorie ?? "") ? o.categorie : ""))), fort = e && !e.faible, special = fort && SPECIAUX.has(e.cat) && e.cat !== "rembourse";
    let cat = null, raison = "", sur = true; if (e?.cat === "courses" && !plus && /(?:^| )(?:dac|carbu\S*|station|essence|gasoil|gazole)(?= |$)/.test(r.t)) e.cat = "essence";
    if (e?.cat === "assurance" && e.nom) e.cat = ASSURE.find(([, x]) => x.test(r.t))?.[0] ?? e.cat;
    if (special) { cat = e.cat; raison = e.nom || CATEGORIES[cat].nom; }
    else if (b && !b.faible && !(fort && (b.cat === "achats" || (plus && CATEGORIES[e.cat].genre === "revenu"))) && !(fort && CATEGORIES[e.cat].famille && CATEGORIES[e.cat].famille === CATEGORIES[b.cat].famille)) { cat = b.cat; raison = "Rubrique de ta banque"; }
    else if (mcc && !(plus && CATEGORIES[mcc].genre === "retrait")) { cat = mcc; raison = "Type de commerce"; }
    else if (e) { cat = e.cat; sur = fort; raison = e.nom || "Mot reconnu"; }
    if (r.nature === "retrait" && !plus && cat !== "frais") { cat = "retrait"; sur = true; raison = "Retrait d’espèces"; }
    // Un virement à une boutique est rare : on propose, on ne décide pas.
    if (r.nature === "virement" && !plus && cat && CATEGORIES[cat].genre === "depense" && e?.nom && !r.mixte) sur = false;
    let g = cat && CATEGORIES[cat].genre;

    if (!plus) {
      if (g === "virement-interne") return rendre(g, null, sur, "Entre tes comptes", cat);
      if (g === "epargne") return rendre(g, null, sur, "Vers un autre de tes comptes", cat);
      // 4. Une ligne du mois l'attend déjà.
      const maison = !(cat && sur) && chezMoi(r), l = (sur || !cat) && g !== "retrait" ? ligneProche(r, sur ? cat : null, C) : null;
      if (l && (l.lien || !maison) && (g !== "depense" || l.lien === 4 || (l.lien && l.exact))) { prendre(l.l.x.id, o); return rendre("charge", l.l.x.id, l.sur, l.lien ? `Ta charge « ${l.l.x.nom} »` : `Même montant que « ${l.l.x.nom} »`, l.l.cat); }
      const direct = noms.find((p) => contient(r.t, p.t)); if (direct && r.nature !== "virement") return rendre("depense", direct.id, true, "Porte le nom de ta catégorie");
      if (g === "retrait") return rendre("retrait", parCat.get("retrait") ?? CATEGORIES.retrait.nom, true, raison, cat);
      if (g === "charge" && sur) return rendre("charge", CATEGORIES[cat].nom, true, raison, cat);
      if (g === "depense" && sur) return rendre("depense", posteDe(cat), true, raison, cat);
      const n = revient(r); if (maison) return rendre("virement-interne", null, false, entreNous);
      if (!cat && n > 1 && !r.personne) return rendre("charge", nom, r.nature === "prelevement" || n > 2, "Revient chaque mois au même montant");
      if (r.nature === "prelevement") return rendre("charge", cat && g === "charge" ? CATEGORIES[cat].nom : nom, false, "Prélèvement que je ne connais pas", cat);
      if (r.nature === "virement") { const proche = !cat && r.personne && /^\p{L}+(?: \p{L}+){1,3}$/u.test(r.n); return rendre("depense", cat && g === "depense" ? posteDe(cat) : proche ? posteDe("proches") : null, false, n > 1 ? "Virement qui revient chaque mois" : r.personne ? "Virement à une personne" : "Virement", proche ? "proches" : cat); }
      if (r.nature === "cheque") return rendre("depense", null, false, "Toi seul sais pour quoi");
      return rendre(g === "charge" ? "charge" : "depense", !cat ? null : g === "charge" ? CATEGORIES[cat].nom : posteDe(cat), false, cat ? "Je ne suis pas sûre" : "Commerçant inconnu", cat);
    }

    // Argent qui rentre.
    if (g === "virement-interne") return rendre(g, null, sur, "Entre tes comptes", cat);
    if (g === "epargne") return rendre(g, null, sur, "Depuis un autre de tes comptes", cat);
    if (cat === "rembourse-sante" || cat === "mutuelle") { if (o.montant >= 60000) return rendre("revenu", CATEGORIES.aides.nom, false, "Remboursement ou indemnités ?", "aides"); return rendre("remboursement", posteDe("sante"), true, "Remboursement de santé", "sante"); }
    const rend = r.nature === "carte" || chercher(index(), r.t, (x) => x.cat === "rembourse"), doute = grosse(r), pourquoi = o.montant >= GROSSE ? "Un gros remboursement ?" : "Un remboursement, chaque mois ?";
    if (cat === "rembourse") { const q = chercher(index(), r.t, (x) => CATEGORIES[x.cat].genre === "depense"); if (q && !q.faible) { cat = q.cat; g = "depense"; } } // « REMBOURSEMENT » et le nom de la boutique : l'argent revient dans la catégorie de l'achat
    if (doute && !rend && (g === "depense" || g === "charge")) g = cat = null; // le nom d'une boutique ne dit pas que c'est un achat rendu : c'est peut-être l'employeur
    const l = !rend && (g === "revenu" || !cat) ? ligneProche(r, sur && g === "revenu" ? cat : null, V) : null;
    if (l && (l.lien || (l.exact && !chezMoi(r)))) { prendre(l.l.x.id, o); return rendre("revenu", l.l.x.id, l.sur, l.lien ? `Ton revenu « ${l.l.x.nom} »` : `Même montant que « ${l.l.x.nom} »`, l.l.cat); }
    if (g === "revenu" && sur && !(cat === "retraite" && e?.faible)) return rendre("revenu", CATEGORIES[cat].nom, true, raison, cat);
    if (g === "depense" && (rend || (r.nature !== "virement" && r.nature !== "cheque") || o.montant < 50000)) return rendre("remboursement", posteDe(cat), (sur || !!rend) && !doute, doute ? pourquoi : "Remboursement d’un achat", cat);
    if (rend || g === "charge") return rendre("remboursement", null, !doute, doute ? pourquoi : "Remboursement", "rembourse");
    if (chezMoi(r)) return rendre("virement-interne", null, false, entreNous);
    // Une société qui verse chaque mois une somme proche : une paye. Une seule fois, on demande.
    if (!r.personne && r.nature !== "carte" && o.montant >= 60000) { const s = revenus.length ? V.find((x) => x.cat === "salaire" && !pris.has(`${x.x.id}|${o.date.slice(0, 7)}`) && Math.abs((x.x.montant || 0) - o.montant) <= (x.x.montant || 0) * 0.15) : null; if (s) { prendre(s.x.id, o); return rendre("revenu", s.x.id, true, `Ton revenu « ${s.x.nom} »`, "salaire"); } return rendre("revenu", CATEGORIES.salaire.nom, revient(r) > 1, revient(r) > 1 ? "Versé chaque mois par la même société" : "Une paye ?", "salaire"); }
    return rendre("revenu", CATEGORIES.rentree.nom, false, r.personne ? "Reçu d’une personne" : "Rentrée d’argent", "rentree");
  });
}

// --- corriger et retenir -----------------------------------------------------------------------------------
// choix : { genre, poste (identifiant ou nom), nom, icone }. S'applique aussi aux autres lignes du même commerçant.
const adapter = (o, c) => { const plus = o.montant > 0; if (plus && (c.genre === "depense" || c.genre === "charge" || c.genre === "retrait")) return { genre: "remboursement", poste: c.genre === "charge" ? null : c.poste }; if (!plus && (c.genre === "revenu" || c.genre === "remboursement")) return null; return { genre: c.genre, poste: c.poste ?? null }; };
// « flous » : la réponse à une question ne touche que les lignes en question, pas celles déjà bien rangées.
export const corriger = (ops, cible, choix, { toutes = true, flous = false } = {}) => ops.map((o) => { if (o.id !== cible.id && !(toutes && !(flous && o.sur) && o.cle === cible.cle && o.nature === cible.nature)) return o; const x = adapter(o, choix); return x ? { ...o, ...x, sur: true, raison: "Rangé par toi", cat: choix.nom ? categorieDe(choix.nom, choix.genre) : null, main: true, sorte: x.genre === "epargne" && o.montant < 0 && SORTES.includes(choix.nom) ? choix.nom : null } : o; });
// Une personne : la réponse est retenue (« c'est moi », « un proche »), jamais son nom. La clé est une empreinte, qui ne se relit pas.
export const clePersonne = (cle) => `personne-${empreinteDe(cle)}`;
export const retenable = (op) => !!op.cle && (op.apprenable || (op.nature === "virement" && op.genre !== "epargne" && op.cle !== cleDe("virement")));
export function retenir(appris, op, choix) {
  if (!op.apprenable && retenable(op)) op = { ...op, apprenable: true, cle: clePersonne(op.cle), nom: "Une personne" };
  if (!op.apprenable || !op.cle) return appris; const { [op.cle]: _, ...M } = appris?.marchands || {}, L = Object.entries(M);
  return { formats: {}, ...appris, marchands: { ...(L.length > 2999 ? Object.fromEntries(L.slice(-2999)) : M), [op.cle]: { genre: choix.genre, ...(op.nom ? { titre: String(op.nom).slice(0, 40) } : {}), ...(choix.nom ? { nom: choix.nom } : {}), ...(choix.icone ? { icone: choix.icone } : {}) } } };
}

// --- ne rien doubler ------------------------------------------------------------------------------------------
// Une signature par opération. Deux cafés identiques le même jour restent deux opérations.
export function signer(ops) { const n = new Map(); return ops.map((o) => { const s = `${o.date}|${o.montant}|${o.libelle}`, k = (n.get(s) || 0) + 1; n.set(s, k); return { ...o, sig: k > 1 ? `${s}#${k}` : s }; }); }
// Une dépense notée à la main puis retrouvée dans le relevé : même montant, à trois jours près. Chacune ne sert qu'une fois.
export function dejaNotees(ops, depenses) {
  const libres = depenses.flatMap((d) => (d.ops || []).filter((o) => !o.sig)), paires = new Map();
  for (const o of ops) {
    if (!o.montant) continue; // un crédit retrouve un remboursement noté à la main
    const x = libres.filter((y) => y.montant === -o.montant && jours(y.date, o.date) <= 3).sort((a, b) => jours(a.date, o.date) - jours(b.date, o.date))[0];
    if (x) { paires.set(o.id, x.id); libres.splice(libres.indexOf(x), 1); }
  }
  return paires;
}
// Ce qui a déjà été importé dans ce mois : même signature, ou même montant à trois jours près dans une période déjà lue (le même relevé, dans un autre format).
export function dejaImportees(mois, ops, compte) {
  const RL = (mois.releves || []).filter((x) => !compte || !x.compte || x.compte === compte), suivies = new Set((mois.releves || []).flatMap((x) => (x.ops || []).map((o) => o.sig)));
  const traces = [...RL.flatMap((x) => (x.ops || []).map((o) => ({ sig: o.sig, montant: o.montant, date: String(o.sig).slice(0, 10) }))), ...mois.depenses.flatMap((d) => (d.ops || []).filter((o) => o.sig && !suivies.has(o.sig)).map((o) => ({ sig: o.sig, montant: -o.montant, date: o.date })))];
  const vues = new Set(), libres = new Map(); for (const t of traces) libres.get(t.sig)?.push(t) ?? libres.set(t.sig, [t]);
  for (const o of ops) if (libres.get(o.sig)?.length) { libres.get(o.sig).pop().prise = true; vues.add(o.id); }
  const reste = traces.filter((t) => !t.prise);
  for (const o of ops) { if (vues.has(o.id) || !RL.some((x) => x.du <= o.date && o.date <= x.au)) continue; const t = reste.filter((y) => !y.prise && y.montant === o.montant && jours(y.date, o.date) <= 3)[0]; if (t) { t.prise = true; vues.add(o.id); } }
  return vues;
}

// --- soldes ---------------------------------------------------------------------------------------------------
// Le solde du fichier ne vaut que pour le mois de sa dernière opération.
export const soldeDuMois = (ops, cle) => { const d = ops.map((o) => o.date).sort().pop(); return !!d && d.startsWith(cle); };
// Le solde à retenir pour un mois : celui du fichier, ou, pour un mois déjà fini, celui du dernier jour (on retire ce qui est passé après).
export function soldePour({ ops, soldeFin = null, dateSolde = null }, cle, { verifie = null, aujourdhui }) {
  if (soldeFin === null || soldeFin === undefined) return null; const d = dateSolde || ops.map((o) => o.date).sort().pop(); if (!d) return null; const mois = d.slice(0, 7);
  if (mois === cle) return { solde: soldeFin, date: d };
  if (mois > cle) return verifie === false ? null : { solde: soldeFin - ops.filter((o) => o.date.slice(0, 7) > cle).reduce((t, o) => t + o.montant, 0), date: finDe(cle), calcule: true };
  return jours(d, aujourdhui) <= 4 && cle > mois && jours(`${cle}-01`, aujourdhui) <= 31 ? { solde: soldeFin, date: d } : null; // un mois préparé en avance part du solde d'aujourd'hui
}
const nbJours = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5), 0).getDate(), finDe = (cle) => `${cle}-${nbJours(cle)}`;

// Un solde noté à la main après la dernière opération du relevé : à une semaine près, c'est le relevé qui dit vrai. Au-delà, le solde noté est sans doute plus frais. La personne peut dire l'inverse (choix : "releve" ou "mien").
// → { solde, date } à écrire (solde null : on garde celui du compte), conflit : les deux ne disent pas la même chose, prend : le relevé l'emporte.
export function soldeSuivi(c, { solde = null, date = null, choix = null }) {
  if (solde === null || !(c?.soldeLe && date && c.soldeLe > date && c.solde !== null && c.solde !== undefined)) return { solde, date, conflit: false, prend: solde !== null };
  const prend = choix ? choix === "releve" : jours(date, c.soldeLe) <= 7; return { solde: prend ? solde : null, date: prend ? c.soldeLe : date, conflit: c.solde !== solde, prend };
}

// --- écrire dans le mois ------------------------------------------------------------------------------------------
const POSTE_SECOURS = "Autres dépenses", iconeDe = (nom) => Object.values(CATEGORIES).find((c) => c.nom === nom)?.icone;
const nomCharge = (o) => { const c = CATEGORIES[o.cat]; if (!c || o.poste !== c.nom || !c.enseigne) return o.poste; return c.famille === "abonnement" ? o.nom : /^(assur|credit|mutuelle)/.test(plat(o.nom)) ? o.nom : `${c.famille === "credit" ? "Crédit" : c.nom} ${o.nom}`; };
// Un poste payé depuis un compte nouveau reçoit ce compte. Sa part du budget reste à zéro : la personne ne l'a pas prévue là.
const rattacher = (d, compte) => (!compte || comptesDe(d).includes(compte) ? d : !d.compte ? { ...d, compte } : { ...d, comptes: [...comptesDe(d), compte], parts: { ...partsDe(d), [compte]: 0 } });
// Un budget déduit du relevé se partage entre les comptes comme les dépenses vues.
export const budgetVu = (d, v) => { const L = comptesDe(d); return L.length < 2 ? { ...d, budget: v } : mettreBudget({ ...d, parts: Object.fromEntries(L.map((c, i) => [c, repartir(v, L.map((k) => Math.max(0, d.ops.filter((o) => (o.compte ?? d.compte) === k).reduce((t, o) => t + o.montant, 0))))[i]])) }, v); };

// Qui a prélevé, et combien : la signature d'une ligne, sans sa date.
const quiDe = (sig, montant) => `${montant}|${plat(String(sig || "").split("|").slice(2).join(" ").replace(/#\d+$/, "")).replace(/\d+/g, "").replace(/\s+/g, " ").trim()}`;
// ops : lignes du fichier, rangées par classer (sans genre : ancien format, avec le poste choisi). solde : null si le fichier n'en donne pas de valable.
// dansSolde : ces opérations sont-elles déjà comprises dans le solde du compte ? epargne : noter ce qui est mis de côté (jamais dans le parcours Budget).
// Un seul prélèvement pour une charge et ses frais d'une seule fois (« Assurance » 30 €, « Frais d'adhésion » 180 €) : une seule ligne ce mois-ci, avec son prix d'habitude. Au centime près, sinon rien ne bouge.
const COURANTS = /^(?:assu|pret|credit|mutuel|garant|abonn|loyer|taxe|frais|impot|cart|compte|banque|achat|virement|paiement|prelev|club|salle|cours|maison)/;
const reunir = (T, o, v, libre) => {
  const L = [...T.values()].filter((y) => { const n = plat(y.nom).split(" ")[0]; return y.montant > 0 && n.length > 2 && contient(plat(o.libelle), n) && libre(y); }), F = L.filter((y) => y.unefois).slice(0, 5); if (!F.length || L.some((y) => y.montant === v)) return null;
  for (const a of L) if (!a.unefois) for (let i = 1; i < 1 << F.length; i++) { const G = F.filter((_, j) => (i >> j) & 1); if (G.reduce((t, y) => t + y.montant, a.montant) !== v) continue; for (const y of G) T.delete(y.id); T.set(a.id, { ...a, montant: v, habituel: a.habituel ?? a.montant }); return a.id; }
  return null;
};
export function appliquerReleve(mois, { ops, solde = null, date = null, compte, paires = new Map(), dansSolde = solde !== null, epargne = false }) {
  const dedans = ops.filter((o) => o.date.startsWith(mois.cle) && !o.deja), seul = mois.comptes.length < 2, ou = seul ? mois.comptes[0]?.id ?? compte : compte, ici = (x) => seul || x.compte === compte, etat = dansSolde ? "inclus" : "passe";
  const jumeaux = new Map([...paires].map(([o, d]) => [d, o])), neuves = dedans.filter((o) => o.genre && !paires.has(o.id)), rangees = (g) => neuves.filter((o) => o.genre === g && o.sur), traces = new Map((mois.releves || []).flatMap((r) => r.ops || []).filter((t) => t.ligne).map((t) => [t.sig, t])), ligneDe = new Map();
  // Ancien chemin : une opération sans genre règle la charge ou le revenu de même montant.
  const restants = dedans.filter((o) => !o.genre), vu = (montant) => { const i = restants.findIndex((o) => o.montant === montant); if (i < 0) return false; restants.splice(i, 1); return true; };
  const apresLui = (x) => x.auto && x.jour && date?.slice(0, 7) === mois.cle && jourReel(mois.cle, x.jour) >= +date.slice(8); // rangée par sa date, après le dernier jour du relevé : ce solde-là ne la contient pas
  const passer = (x, montant) => { if (x.etat === "inclus" || !ici(x)) return x; const trouve = vu(montant); if (!trouve && apresLui(x)) return x; return solde !== null && (trouve || x.etat === "passe") ? { ...x, etat: "inclus" } : trouve ? { ...x, etat: "passe" } : x; };
  const lignes = (l, genre, signe, nommer, plus) => {
    const L = mois[l].map((x) => passer(x, signe * x.montant)), touchees = new Map(L.map((x) => [x.id, x])), neufs = new Map(), vus = new Map([...traces.values()].map((t) => [quiDe(t.sig, t.montant), t.ligne]));
    // La même somme, chez le même commerçant, une deuxième fois ce mois-ci : les deux sorties comptent, sur une seule ligne. Le mois prochain n'en attend qu'une, sauf si la personne dit le contraire (fois : ecrans/etapes.js).
    const encore = (o, v) => { const x = genre === "charge" && touchees.get(vus.get(quiDe(o.sig, o.montant))), n = x && Math.round(x.montant / v); if (!x || x.montant !== n * v || x.unefois || (x.tous || 1) > 1) return false; const deja = mois[l].find((y) => y.id === x.id)?.montant || 0; touchees.set(x.id, { ...x, montant: x.montant + v, importe: x.montant + v, ...(x.montant + v > deja && n === 1 && !x.deux ? { habituel: v, fois: 2 } : {}) }); if (n > 1 && x.fois) { const { habituel, fois, ...y } = touchees.get(x.id); touchees.set(x.id, y); } ligneDe.set(o.id, x.id); return true; };
    for (const o of rangees(genre)) {
      const v = Math.abs(o.montant), uni = genre === "charge" && reunir(touchees, o, v, (y) => ici(y) && !y.importe && !neufs.has(y.id) && ![...traces.values()].some((t) => t.ligne === y.id)); let x = touchees.get(uni || o.poste); if (!uni && o.sig && encore(o, v)) continue;
      if (x && !neufs.has(x.id)) { // déjà réglée une fois ce mois-ci par un relevé : les montants s'ajoutent
        const avant = [...traces.values()].filter((t) => t.ligne === x.id).reduce((t, y) => t + Math.abs(y.montant), 0) + (x.importe || 0);
        x = { ...x, montant: avant + v, importe: avant + v, etat: x.etat === "inclus" ? "inclus" : etat, ...(seul ? {} : { compte: ou }) };
      } else {
        const base = nommer(o), k = `${base}|${o.cle}`, memes = [...neufs.values()]; const y = memes.find((n) => n.k === k);
        if (y) { const z = touchees.get(y.id); touchees.set(y.id, { ...z, montant: z.montant + v }); ligneDe.set(o.id, y.id); continue; }
        const nom = [...touchees.values()].some((z) => plat(z.nom) === plat(base)) && o.nom && !contient(plat(base), plat(o.nom)) ? `${base} (${o.nom})` : base;
        x = { id: `${l[0]}-${o.id}`, nom: String(nom).slice(0, 40), icone: iconeDe(o.poste) || plus.icone, montant: v, etat, compte: ou, jour: +o.date.slice(8), ...(plus.unefois(o) ? { unefois: true } : {}) }; neufs.set(x.id, { id: x.id, k });
      }
      touchees.set(x.id, x); ligneDe.set(o.id, x.id); if (o.sig) vus.set(quiDe(o.sig, o.montant), x.id);
    }
    return [...touchees.values()].map(({ importe, ...x }) => x);
  };
  // Remboursements : ils diminuent leur poste s'il a dépensé au moins autant ce mois-ci, sinon c'est une rentrée à part.
  const refus = new Set(["virement-interne", "a-ignorer", "epargne"]), sortie = (o) => o.montant < 0 && !refus.has(o.genre) && !(o.genre === "charge" && o.sur);
  let depenses = [...mois.depenses]; const defaut = () => { let d = secours({ depenses }) || depenses.find((x) => /^autres?\b/.test(plat(x.nom))); if (!d) { d = { id: `d-autres-${mois.cle}`, nom: POSTE_SECOURS, icone: "package", budget: null, compte: ou, ops: [], fin: true, neuf: true }; depenses.push(d); } return d.id; };
  const posteDe = (o) => { if (!o.poste || !(o.sur || o.cat === "proches") || !["depense", "retrait", "remboursement"].includes(o.genre)) return defaut(); const x = depenses.find((d) => d.id === o.poste) || depenses.find((d) => plat(d.nom) === plat(o.poste)); if (x) return x.id; const d = { id: `d-${o.id}`, nom: String(o.poste).slice(0, 40), icone: o.icone || iconeDe(o.poste) || "tag", budget: null, compte: ou, ops: [], neuf: true }; depenses.push(d); return d.id; };
  const ranger = new Map(); for (const o of neuves) if (sortie(o)) { const p = posteDe(o), L = ranger.get(p) ?? ranger.set(p, []).get(p); L.push(o); ligneDe.set(o.id, p); }
  for (const o of dedans) if (!o.genre && o.montant < 0 && o.poste) (ranger.get(o.poste) ?? ranger.set(o.poste, []).get(o.poste)).push(o);
  const aPart = [];
  for (const o of rangees("remboursement")) {
    const d = o.poste && (depenses.find((x) => x.id === o.poste) || depenses.find((x) => plat(x.nom) === plat(o.poste))), sorti = d ? (d.ops || []).reduce((t, y) => t + y.montant, 0) - (ranger.get(d.id) || []).reduce((t, y) => t + y.montant, 0) : 0;
    if (d && sorti >= o.montant) { (ranger.get(d.id) ?? ranger.set(d.id, []).get(d.id)).push(o); ligneDe.set(o.id, d.id); } else aPart.push(o);
  }
  const dansPoste = new Set(aPart.map((o) => o.id)), charges = lignes("charges", "charge", -1, nomCharge, { icone: "receipt", unefois: (o) => (o.cat === "impots" && o.nature === "carte") || (o.cat === "frais" && !/cotis|forfait|offre|abonn|tenue/.test(plat(o.libelle))) });
  // Une rentrée jamais expliquée est notée « Autre rentrée », pour ce mois seulement. Un virement qui semble venir d'un autre compte à soi n'en est pas une : comme pour la sortie, il ne compte pas.
  neuves.forEach((o) => { if (o.montant > 0 && (dansPoste.has(o.id) || (!o.sur && o.genre !== "virement-interne"))) o.remplace = { ...o, genre: "revenu", sur: true, cat: null, poste: dansPoste.has(o.id) ? "Remboursement" : "Autre rentrée" }; });
  const garde = neuves.map((o) => o.remplace || o); neuves.forEach((o) => { delete o.remplace; }); neuves.splice(0, neuves.length, ...garde);
  const revenus = lignes("revenus", "revenu", 1, (o) => o.poste || "Autre rentrée", { icone: "banknote", unefois: (o) => Object.values(CATEGORIES).some((c) => c.nom === o.poste && c.unefois) });
  // Un virement venu d'un livret remplit le compte, sans être un gain : marqué « repris », il ne gonfle pas l'épargne conseillée (budget.js). Noté à la main avant, il n'est pas doublé.
  if (epargne) for (const o of rangees("epargne")) if (o.montant > 0) {
    const pris = new Set([...ligneDe.values(), ...[...traces.values()].map((t) => t.ligne)]), i = revenus.findIndex((r) => estRepris(r) && r.montant === o.montant && ici(r) && !pris.has(r.id)), x = i >= 0 ? { ...revenus[i], repris: true, etat: revenus[i].etat === "inclus" ? "inclus" : etat } : { id: `p-${o.id}`, nom: `Repris : ${o.nom}`.slice(0, 40), icone: "piggy-bank", montant: o.montant, etat, compte: ou, jour: +o.date.slice(8), unefois: true, repris: true };
    if (i >= 0) revenus[i] = x; else revenus.push(x); ligneDe.set(o.id, x.id);
  }
  const importees = new Set(), sigs = new Set(dedans.map((o) => o.sig).filter(Boolean));
  depenses = depenses.map((d) => { const L = ranger.get(d.id) || []; if (!L.length) return d; L.forEach((o) => importees.add(o.id)); return { ...(L.some((o) => o.genre) ? rattacher(d, seul ? null : compte) : d), ops: [...(d.ops || []), ...L.map((o) => ({ id: o.id, montant: -o.montant, note: String(o.note || o.nom || o.libelle).slice(0, 40), date: o.date, sig: o.sig, ...(o.genre && !seul ? { compte } : {}), ...(dansSolde && o.genre ? { inclus: true } : {}), ...(o.genre && avantBudget(mois, o.date) ? { avant: true } : {}) }))] }; });
  // Une dépense notée à la main et retrouvée prend la signature du relevé : elle ne sera plus proposée.
  if (jumeaux.size) { const parId = new Map(dedans.map((o) => [o.id, o])); depenses = depenses.map((d) => ({ ...d, ops: (d.ops || []).map((o) => { const j = parId.get(jumeaux.get(o.id)); return j ? { ...o, ...(j.genre ? { sig: j.sig, ...(seul ? {} : { compte }) } : {}), ...(dansSolde ? { inclus: true } : {}) } : o; }) })); }
  // Tout ce qui est dans le fichier est dans son solde, même un achat rangé dans un poste lié à un autre compte. Ce qui est noté après la date du solde n'y est pas.
  if (solde !== null) depenses = depenses.map((d) => ({ ...d, ops: (d.ops || []).map((o) => (importees.has(o.id) || jumeaux.has(o.id) || sigs.has(o.sig) || (ici({ compte: o.compte ?? d.compte }) && !(date && o.date > date)) ? { ...o, inclus: true } : o)) }));
  let versements = solde === null ? mois.versements : mois.versements.map((v) => (v.inclus || !(seul || vu(-v.montant)) ? v : { ...v, inclus: true }));
  // Le relevé arrive après la case cochée : l'achat lu prend la place du versement noté à la main, il ne s'y ajoute pas.
  const cochees = (mois.plan?.lignes || []).filter((l) => l.fait && l.nom), decompter = (o) => { const l = cochees.find((y) => ressemble(y.nom, o.nom) && versements.some((v) => v.id === y.id && !v.sig && v.montant > 0)); if (!l) return null; versements = versements.map((v) => (v.id === l.id ? { ...v, montant: v.montant + o.montant } : v)).filter((v) => v.id !== l.id || v.montant > 0); return l.id; };
  if (epargne) for (const o of rangees("epargne")) if (o.montant < 0) { const i = versements.findIndex((v) => v.montant === -o.montant && !v.sig), ligne = i < 0 && decompter(o); versements = i >= 0 ? versements.map((v, j) => (j === i ? { ...v, sig: o.sig, inclus: v.inclus || dansSolde, ...(o.sorte && !v.sorte ? { sorte: o.sorte } : {}) } : v)) : [...versements, { id: `v-${o.id}`, ...(ligne ? { ligne } : {}), montant: -o.montant, nom: String(o.nom).slice(0, 40), date: o.date, sig: o.sig, ...(o.sorte ? { sorte: o.sorte } : {}), ...(dansSolde ? { inclus: true } : {}) }]; }
  const suivi = dedans.filter((o) => o.genre), releves = suivi.length ? [...(mois.releves || []), { id: `r-${suivi[0].id}`, compte: ou ?? null, du: suivi.map((o) => o.date).sort()[0], au: [date?.startsWith(mois.cle) ? date : "", ...suivi.map((o) => o.date)].sort().pop(), ...(solde === null ? {} : { solde, soldeAu: date }), ops: suivi.map((o) => ({ id: o.id, sig: o.sig, montant: o.montant, ...(ligneDe.has(o.id) ? { ligne: ligneDe.get(o.id) } : {}) })) }] : mois.releves;
  return { ...mois, charges, revenus: detailler(revenus), depenses, versements, ...(releves ? { releves } : {}), ...(solde === null ? {} : { ...(mois.virementsFaits?.length ? { virementsFaits: virementsVus(mois, ou) } : {}), comptes: mois.comptes.map((c) => { if (c.id !== ou) return c; const { estimation, ...x } = c; return { ...x, solde, ...(date ? { soldeLe: date } : {}) }; }) }) };
}

// « Pas noté sur le moment » : le relevé dit enfin ce que c'était. La ligne fond d'autant, sinon la même dépense compterait deux fois.
// trou : le jour du solde d'avant (ecrans/mois.js). Une charge ou un versement déjà compté avant ce relevé n'explique rien.
function eclaircir(avant, apres, { ops, compte, paires = new Map() }) {
  const seul = apres.comptes.length < 2, ici = (o, d) => seul || (o.compte ?? d.compte) === compte; if (!apres.depenses.some((d) => (d.ops || []).some((o) => o.trou && ici(o, d)))) return apres;
  const passee = (o) => { const x = avant.charges.find((c) => c.id === o.poste); return !!x && estPassee(x); }, mis = (o) => (avant.versements || []).some((v) => v.montant === -o.montant && !v.sig);
  const L = ops.filter((o) => o.montant < 0 && !o.deja && !paires.has(o.id) && !["virement-interne", "a-ignorer"].includes(o.genre) && !(o.genre === "charge" && passee(o)) && !(o.genre === "epargne" && mis(o))).map((o) => ({ date: o.date, reste: -o.montant }));
  return { ...apres, depenses: apres.depenses.map((d) => ((d.ops || []).some((o) => o.trou && ici(o, d)) ? { ...d, ops: d.ops.flatMap((o) => {
    if (!o.trou || !ici(o, d)) return [o]; let v = o.montant; for (const x of L) if (v > 0 && x.reste > 0 && x.date > o.trou && x.date <= o.date) { const t = Math.min(v, x.reste); v -= t; x.reste -= t; } return v > 0 ? [v === o.montant ? o : { ...o, montant: v }] : [];
  }) } : d)) };
}

// --- remplir tout un mois -------------------------------------------------------------------------------------------
const arrondi = (c) => Math.ceil(c / 500) * 500, COURANT = /course|aliment|supermarche|epicerie|carburant|essence|transport|train|restau|cantine|retrait|espece/;
// Un mois qui n'existe pas encore prend les lignes du mois le plus proche avant lui, sinon après.
/** Ce qu'un relevé apprend aux mois d'après, déjà préparés mais pas encore lancés : ses charges et ses revenus qui reviennent, et ses comptes. Un mois lancé ne bouge pas : la personne l'a réglé elle-même. Rend les mois touchés. */
export function suivreReleve(tous, cle, avant, apres) {
  const K = Object.keys(tous).filter((k) => k > cle && !tous[k].genere).sort(), T = Object.fromEntries(K.map((k) => [k, tous[k]])), L = new Set();
  for (const k of K) { const neufs = apres.comptes.filter((c) => !T[k].comptes.some((x) => x.id === c.id) && !avant.comptes.some((x) => x.id === c.id)); if (neufs.length) { T[k] = { ...T[k], comptes: [...T[k].comptes, ...neufs.map(({ id, nom, personne, fin4, banque }) => ({ id, nom, personne, ...(fin4 ? { fin4 } : {}), ...(banque ? { banque } : {}), solde: null }))] }; L.add(k); } }
  for (const l of ["charges", "revenus"]) for (const x of apres[l]) {
    if (x.unefois || x.partDe || x.repris) continue; const y = avant[l].find((z) => z.id === x.id) || null, usuel = (z) => z.habituel ?? z.montant; if (y && (y.montant === x.montant || usuel(y) === usuel(x))) continue; // un prix de ce mois-ci seulement ne part pas dans les suivants
    // Une ligne nouvelle qui ressemble à une ligne déjà là n'est pas ajoutée une deuxième fois.
    for (const k of K) { if (!y && jumelle(x.nom, x.montant, T[k][l], { ecart: 0.1, jour: x.jour ?? null, revenu: l === "revenus" })) continue; const U = { [k]: T[k] }; suivreLigne(U, cle, l, y, x); if (U[k] !== T[k]) { T[k] = U[k]; L.add(k); } }
  }
  for (const k of L) tous[k] = T[k]; return [...L].sort();
}
export function moisNeuf(tous, cle) { const k = moisModele(Object.keys(tous), cle); return k ? { ...moisSuivant(tous[k], cle), reprise: k, importe: true } : moisVide(cle); }

// releves : [{ compte, ops (toutes les opérations classées, tous mois), solde, date, paires }]. refus : identifiants des lignes prévues dont la personne ne veut pas.
// → { mois, prevues: [lignes reprises des mois d'avant, pas encore passées], budgets: [{ id, budget, estime }] }
export function remplir(mois, { releves, epargne = false, aujourdhui, refus = new Set() }) {
  const cle = mois.cle, fini = cle < aujourdhui.slice(0, 7), neuf = !!mois.importe, vides = { charges: !mois.charges.length, revenus: !mois.revenus.length }; let m = mois;
  for (const r of releves) {
    const c = m.comptes.find((x) => x.id === r.compte), dernier = r.ops.filter((o) => o.date.startsWith(cle)).map((o) => o.date).sort().pop();
    const { solde, date, prend } = soldeSuivi(c, r), garde = r.solde !== null && !prend; // garde : le solde noté à la main, plus récent, reste
    m = eclaircir(m, appliquerReleve(m, { ...r, solde, date, dansSolde: solde !== null || garde || !m.genere || !c || c.solde === null || !!(c.soldeLe && dernier && c.soldeLe >= dernier), epargne }), r);
  }
  const seul = m.comptes.length < 2, prevues = [], tout = releves.flatMap((r) => r.ops.map((o) => ({ ...o, compte: seul ? m.comptes[0]?.id : r.compte }))), avant = tout.filter((o) => o.date.slice(0, 7) < cle && o.sur), derniers = [...new Set(avant.map((o) => o.date.slice(0, 7)))].sort(), precedent = derniers.pop();
  const couvert = tout.length ? tout.map((o) => o.date).sort().pop() : null, dansMois = !!couvert && couvert >= `${cle}-01`;

  // Un mois créé pour ce relevé et déjà fini ne garde que ce qui s'est vraiment passé.
  if (neuf && fini) m = { ...m, apres: true, charges: m.charges.filter((x) => x.etat !== "avenir"), revenus: m.revenus.filter((x) => x.etat) };
  // Premier usage : ce qui était là le mois d'avant et n'est pas encore passé est proposé « à venir ».
  if (!fini && precedent) for (const [l, genre, signe] of [["charges", "charge", -1], ["revenus", "revenu", 1]]) {
    if (!vides[l] || mois.etapes?.[l]) continue; const deja = new Set(m[l].map((x) => plat(x.nom))), vusIci = new Set(tout.filter((o) => o.date.startsWith(cle)).map((o) => o.cle));
    const L = avant.filter((o) => o.genre === genre && o.date.startsWith(precedent) && Math.sign(o.montant) === signe && !vusIci.has(o.cle) && !Object.values(CATEGORIES).some((c) => c.nom === o.poste && c.unefois)), G = new Map();
    for (const o of L) { const nom = genre === "charge" ? nomCharge(o) : o.poste || o.nom, k = `${nom}|${o.cle}`, g = G.get(k); if (g) g.montant += Math.abs(o.montant); else G.set(k, { o, nom, montant: Math.abs(o.montant) }); }
    for (const { o, nom, montant } of G.values()) {
      const memes = m[l].filter((x) => plat(x.nom) === plat(nom)).length || deja.has(plat(nom)); if (memes) continue; // déjà payée ce mois-ci sous un autre nom de société
      // La paye versée juste avant le début du mois est déjà dans le solde du jour.
      const arrivee = genre === "revenu" && !dansMois && jours(o.date, `${cle}-01`) <= 8 && releves.some((r) => r.solde !== null && r.solde !== undefined);
      const x = { id: `p-${o.id}`, nom: String(nom).slice(0, 40), icone: iconeDe(o.poste) || (l === "charges" ? "receipt" : "banknote"), montant, etat: arrivee ? "inclus" : genre === "charge" || dansMois ? "avenir" : null, compte: o.compte, jour: +o.date.slice(8) };
      prevues.push({ l, ligne: x, refusee: refus.has(x.id) }); if (!refus.has(x.id)) m = { ...m, [l]: [...m[l], x] };
    }
  }
  // Dépenses prévues : seulement là où rien n'est encore prévu, d'après ce qui a été vu.
  const budgets = [], plan = new Set(mois.depenses.filter((d) => d.budget !== null && d.budget !== undefined).map((d) => d.id)), planifie = !!mois.etapes?.depenses || plan.size > 0;
  const idDe = (o) => { const x = m.depenses.find((d) => d.id === o.poste) || m.depenses.find((d) => plat(d.nom) === plat(o.poste)); return x?.id ?? m.depenses.find((d) => d.fin)?.id; };
  const habitude = (d) => { // moyenne des mois assez complets, compte par compte
    let total = 0, trouve = false;
    for (const r of releves) {
      const D = r.ops.map((o) => o.date).sort(), M = [...new Set(D.map((x) => x.slice(0, 7)))].filter((k) => k < cle).map((k) => { const du = D[0] > `${k}-01` ? +D[0].slice(8) : 1, au = D[D.length - 1].startsWith(k) ? +D[D.length - 1].slice(8) : nbJours(k); return { k, jours: au - (du <= 5 ? 1 : du) + 1 }; }).filter((x) => x.jours >= 20).slice(-3); if (!M.length) continue; trouve = true;
      total += M.reduce((t, { k, jours: j }) => { const O = r.ops.filter((o) => o.date.startsWith(k) && ["depense", "retrait", "remboursement"].includes(o.genre) && (o.montant < 0 || o.poste) && idDe(o.sur || o.cat === "proches" ? o : { poste: null }) === d.id), s = -O.reduce((u, o) => u + o.montant, 0); return t + Math.max(0, O.length > 2 && j < 28 ? (s * nbJours(k)) / j : s); }, 0) / M.length;
    }
    return trouve ? total : null;
  };
  // Le vétérinaire ou le coiffeur, vu une seule fois : c'est dépensé, ce n'est pas un budget de chaque mois. Le mois d'après repart de 0 €.
  const uneFois = (d) => !d.fin && !COURANT.test(plat(d.nom)) && tout.filter((o) => o.montant < 0 && o.date.slice(0, 7) <= cle && ["depense", "retrait"].includes(o.genre) && idDe(o.sur || o.cat === "proches" ? o : { poste: null }) === d.id).length < 2;
  const vuSeul = (d, s) => ({ ...budgetVu(d, s), leger: { a: s, de: { budget: 0 } } });
  // Ce budget-là vient du relevé, pas de la personne : tant qu'elle ne l'a pas écrit, « utilisé » n'est pas une alerte (alertes.js).
  const duReleve = (d, s) => (s > 0 ? { ...budgetVu(d, s), leger: { a: s, de: { budget: s } } } : budgetVu(d, s));
  m = { ...m, depenses: m.depenses.map(({ neuf: cree, ...d }) => {
    // Un poste à 0 € où un relevé range une dépense : « 16 € sur 16 € », pour ce mois seulement. Le mois suivant repart de 0 €.
    const nul = d.budget === 0 || (d.leger?.de?.budget === 0 && d.leger.a === d.budget), v = Math.max(0, depense(d));
    if (nul && v && v !== d.budget && d.ops.every((o) => o.sig)) return vuSeul(d, v);
    if (plan.has(d.id)) return d; const s = Math.max(0, depense(d)), nb = (d.ops || []).filter((o) => o.sig).length;
    if (fini || (planifie && cree)) { budgets.push({ id: d.id, budget: s, estime: false }); return s && uneFois(d) ? vuSeul(d, s) : fini ? budgetVu(d, s) : duReleve(d, s); }
    if (planifie || !couvert) return d;
    if (s && nb && uneFois(d)) { budgets.push({ id: d.id, budget: s, estime: false }); return vuSeul(d, s); }
    const j = dansMois ? +couvert.slice(8) * (couvert.startsWith(cle)) || nbJours(cle) : 0, h = habitude(d); let b = null, estime = true;
    if (h !== null) b = Math.max(arrondi(h), Math.ceil(s / 100) * 100);
    else if (j >= 10) { const p = nb > 2 && j < nbJours(cle) - 1 ? arrondi((s / j) * nbJours(cle)) : s; estime = p !== s; b = Math.max(p, s); }
    if (b === null || (b === 0 && j < 20 && h === null)) return d;
    budgets.push({ id: d.id, budget: b, estime }); return duReleve(d, b);
  }) };
  if (m.importe) { const { importe, ...x } = m; m = x; }
  return { mois: m, prevues, budgets };
}
