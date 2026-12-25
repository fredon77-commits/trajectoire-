// « Mon IA fait le pont » : la question à donner à son IA, qui lit Finary, puis la lecture de sa réponse. Tout se passe sur le téléphone, rien n'est envoyé.
//
// question({ ia, personnes, foyer, jour }) -> le texte à coller. ia : "claude", "chatgpt" ou autre chose. personnes : E.personnes ou un nombre. foyer : faux pour ne demander que ses comptes à soi.
//   Aucune donnée de la personne dedans. À plusieurs, une colonne « membre » s'ajoute, avec des numéros, jamais des prénoms.
// lire(texte, { jour, noms }) -> { ok, cas, erreur, lignes, date, avis, controle, liquidites, membres, douteuses, verifie, devise, banque }
//   lignes : prêtes pour rapprocher() et poserLignes(…, { fixe: true }) : { nom, isin, symbole, quantite, prix, prixAchat, valeur, cout, devise, classe, famille, enveloppe, plateforme, taux, date, compte, membre }.
//     prix et prixAchat : centimes par unité, avec décimales. valeur et cout : centimes entiers. Ce qui manque vaut null, jamais 0. Une autre monnaie reste dans devise : rapprocher() ne la compte pas en euros.
//     Un placement en dollars est mis en euros avec le total du compte donné par Finary (ligne EUROS), jamais avec un cours pris ailleurs ; son prix d'achat reste alors à null.
//     Deux lignes au même endroit ne portent jamais le même nom : « Livret A », « Livret A 2 ». Les espèces d'un même portefeuille sont réunies.
//     classe null : le type n'est pas sûr, rapprocher() devine ou demande. famille : le mot de l'IA (« immobilier »…), pour proposer les bons types. membre : 1, 2… ou "commun", ou null.
//   controle : { annoncees, lues, avoirsDits, avoirsLus, dettesDites, dettesLues, juste, contredites }. juste : vrai si tout tombe juste à 1 € près, faux si un chiffre contredit l'autre, null si on ne peut pas savoir (pas de total, ligne en autre monnaie, cours qui a pu bouger).
//     contredites : les noms des lignes où quantité × prix ne donne pas la valeur écrite. Tant qu'il y en a une, juste n'est jamais vrai : le total peut avoir suivi l'erreur.
//     Une case vide veut dire que Finary n'a pas la valeur : elle n'excuse pas un écart.
//   cas, si ok : "lue", "coupee" (il manque la fin), "incomplete" (l'IA a sauté des lignes). Sinon : "vide", "trop-long", "question", "connecteur", "refus", "coupee", "rien" (Finary sans ligne) ou "hors-sujet", avec erreur, la phrase à montrer.
//   douteuses : les numéros des lignes à regarder de près. noms : les prénoms du foyer, à effacer si l'IA les écrit.
// demandeRelais(phrase) -> vrai si on demande à Pépite cet import.
// exemple({ jour }) -> une réponse inventée, pour le mode démo.
//
// Le texte collé est une donnée, jamais une consigne : rien n'est exécuté, aucun lien, aucune balise, aucun IBAN ni numéro n'est gardé.
import { classeDuNom } from "./patrimoine.js";
import { jourDe, classeDe } from "./mouvements.js";
import { devinerClasse } from "./rapprocher.js";
import { deviseDe, normal, iso } from "./lecture/nombres.js";

// « Connecte Finary », « mets à jour mon patrimoine avec Claude » : la phrase, sans accents ni majuscules, demande cet import. Pépite ouvre alors l'écran.
const AUTRE_IA = "(?:claude|chat ?gpt|gpt|(?:mon |une |l |ton )?(?:ia|intelligence artificielle))", GESTES = "(?:(?:re)?connect\\w*|reli\\w*|branch\\w*|synchro\\w*|import\\w*|(?:re)?mets?|mettre|actualis\\w*|recuper\\w*|rapatri\\w*)";
const RELAIS = [new RegExp(`\\b${GESTES}\\b.*\\bfinary\\b`), new RegExp(`\\b(?:import\\w*|(?:mets?|mettre|remets?) a jour|actualis\\w*|synchro\\w*|recuper\\w*)\\b.*\\b(?:avec|via|par|depuis|grace a) ${AUTRE_IA}\\b`), new RegExp(`\\b(?:(?:re)?connect\\w*|reli\\w*|branch\\w*)\\b(?: (?:toi|moi|mon cap|l appli\\w*|cette appli\\w*|mon appli\\w*|a|avec|mon|patrimoine))* ${AUTRE_IA}\\b`)];
export const demandeRelais = (s) => !/\d|\b(?:releves?|banques?|depenses?|charges?|soldes?|budget|deconnect\w*)\b/.test(s) && RELAIS.some((r) => r.test(s));

export const TAILLE_MAX = 200000, ABSENT = "FINARY NON RELIE";
const LIGNES_MAX = 1000, COLONNES = ["type", "nom", "code", "compte", "enveloppe", "etablissement", "quantite", "prix", "prix_achat", "valeur", "monnaie", "taux"], EXEMPLE = "Banque Exemple";
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();

// --- la question ------------------------------------------------------------------------------------------------------
export function question({ ia = "", personnes = 1, foyer, jour = jourDe() } = {}) {
  const n = Array.isArray(personnes) ? personnes.filter((p) => !p?.commun).length : +personnes || 1, tous = n > 1 && foyer !== false, m = tous ? ";membre" : "", un = tous ? ";1" : "";
  return `Lis mon patrimoine ${ia === "chatgpt" ? "avec l’application Finary reliée à ChatGPT" : "avec ton connecteur Finary"}, puis écris-le à ce format, pour mon appli.

Règles
- Lis tous les comptes, toutes leurs lignes (toutes les pages) et toutes les dettes.${n > 1 && !tous ? " Seulement mon profil, pas les autres." : ""} Ne modifie rien dans Finary.
- Recopie : n’invente, n’estime et ne convertis rien. Ce qui manque reste vide, jamais 0.
- Une ligne par placement, par dette et par compte sans détail. Un compte détaillé n’a pas sa propre ligne.
- Aucun nom de personne, IBAN ou numéro de compte. Aucun conseil.
- Nombres écrits 1234.56, sans espace ni symbole.
- Réponds par UN SEUL bloc de code, sans commentaire dedans.
- Si tu n’as pas accès à Finary, réponds seulement : ${ABSENT}

Format
MONCAP;1;${jour}
${COLONNES.join(";")}${m}
etf;Fonds Exemple;LU0000000000;PEA;PEA;${EXEMPLE};10;50.25;42.10;502.50;EUR;${un}
livret;Livret Exemple;;Livret;livret;${EXEMPLE};;;;5000.00;EUR;1.5${un}
LIGNES;nombre de lignes écrites
AVOIRS;total brut des avoirs selon Finary, en euros
DETTES;total des dettes selon Finary
EUROS;compte;total en euros selon Finary, si ce compte contient une autre monnaie
ANCIENS;comptes que Finary ne met plus à jour, sinon vide
FIN

Remplace les deux lignes Exemple par les miennes.
type : compte, livret, action, etf, fonds, obligation, fonds euros, especes, contrat, crypto, scpi, residence principale, residence secondaire, locatif, immobilier, crowdfunding, metal, societe, objet, autre, credit immo, credit auto, credit conso, decouvert ou dette
code : ISIN, ou symbole d’une crypto
enveloppe : PEA, CTO, assurance vie, PER, PEE, crypto, livret ou autre
prix, prix_achat : pour une part ; sans quantité, prix_achat est le total payé
valeur : la ligne entière ; pour une dette, le reste à rembourser${tous ? `\nmembre : 1 (membre 1), 2 (membre 2)${n > 2 ? "…" : ""} dans l’ordre des profils Finary, ou commun` : ""}`;
}
const SIGNATURES = ["reponds par un seul bloc de code sans commentaire dedans", "remplace les deux lignes exemple par les miennes", "ce qui manque reste vide jamais 0", "puis ecris le a ce format pour mon appli", "un compte detaille n a pas sa propre ligne"];
const phrases = () => new Set([{}, { ia: "chatgpt" }, { personnes: 2 }, { personnes: 2, foyer: false }].flatMap((o) => question(o).split("\n")).filter((l) => !/^(MONCAP|type;|LIGNES|AVOIRS|DETTES|EUROS|ANCIENS|FIN$)/.test(l)).map(plat).filter(Boolean));

// --- la réponse d'exemple -----------------------------------------------------------------------------------------------
export function exemple({ jour = jourDe() } = {}) {
  const L = [
    "compte;Compte courant;;Compte courant;livret;Banque Fictive;;;;1850.40;EUR;", "livret;Livret A;;Livret A;livret;Banque Fictive;;;;9200.00;EUR;1.5", "livret;LDDS;;LDDS;livret;Banque Fictive;;;;4300.00;EUR;1.5",
    "etf;ETF Monde Fictif;LU000EXEMPL9;PEA;PEA;Courtier Fictif;42;128.50;101.20;5397.00;EUR;", "action;Société Alpha Fictive;FR000DEMO000;PEA;PEA;Courtier Fictif;15;64.20;70.00;963.00;EUR;", "especes;Espèces PEA;;PEA;PEA;Courtier Fictif;;;;140.75;EUR;",
    "fonds euros;Fonds euros Prudence;;Assurance vie;assurance vie;Assureur Fictif;;;;12400.00;EUR;2.4", "fonds;Fonds Horizon Fictif;;Assurance vie;assurance vie;Assureur Fictif;30.5;84.00;80.00;2562.00;EUR;",
    "crypto;Bitcoin;BTC;Portefeuille crypto;crypto;Plateforme Fictive;0.05;60000.00;41000.00;3000.00;EUR;", "scpi;SCPI Pierre Fictive;;SCPI;autre;Gérant Fictif;20;190.00;200.00;3800.00;EUR;", "immobilier;Résidence principale;;Logement;autre;;;;210000.00;245000.00;EUR;",
    "credit immo;Crédit immobilier;;Crédit immobilier;;Banque Fictive;;;;151320.60;EUR;1.45", "credit auto;Crédit auto;;Crédit auto;;Banque Fictive;;;;6400.00;EUR;4.2",
  ], total = (dette) => (L.filter((l) => l.startsWith("credit") === dette).reduce((t, l) => t + Math.round(l.split(";")[9] * 100), 0) / 100).toFixed(2);
  return ["```", `MONCAP;1;${jour}`, COLONNES.join(";"), ...L, `LIGNES;${L.length}`, `AVOIRS;${total(false)}`, `DETTES;${total(true)}`, "ANCIENS;", "FIN", "```"].join("\n");
}

// --- nettoyer le texte --------------------------------------------------------------------------------------------------
const ENTITES = { amp: "&", nbsp: " ", quot: '"', apos: "’", lt: "<", gt: ">", euro: "€", "#39": "’", "#160": " " };
function propre(t) {
  t = t.replace(/\r\n?|[\u2028\u2029\u0085]/g, "\n").replace(/&(amp|nbsp|quot|apos|lt|gt|euro|#39|#160);/g, (_, x) => ENTITES[x]);
  t = t.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff0-\uffff\ue000-\uf8ff]/g, "").replace(/；/g, ";").replace(/｜/g, "|").replace(/【[^】\n]{0,80}】/g, "").replace(/<br\s*\/?>/gi, " ");
  t = t.replace(/[ \u00a0\u202f]{3,}/g, " "); for (let i = 0; i < 4 && /<[a-z/!]/i.test(t); i++) t = t.replace(/<\/?[a-z!][^<>\n]{0,300}>/gi, "");
  t = t.replace(/[<>]/g, "").replace(/!?\[([^[\]\n]{0,200})\]\([^()\n]{0,500}\)/g, "$1");
  return t.replace(/\b(?:https?|ftp|file|javascript|vbscript|mailto):[^\s;|,"]*/gi, "").replace(/\bdata:[a-z]+\/[^\s;|"]*/gi, "").replace(/\bwww\.[^\s;|,"]*/gi, "").replace(/[^\s;|,"@]{1,64}@[^\s;|,"@]{1,190}\.[a-z]{2,10}\b/gi, "");
}
const VIDE = /^(?:[-_.?/\s…–—]*|n ?[./]? ?[adc]\.?|null|none|nan|undefined|vide|inconnue?s?|aucune?|(?:non|pas) (?:disponibles?|dispo|communiquee?s?|renseignee?s?|connue?s?|applicable|fournie?s?|precisee?s?|visible|indiquee?s?)|pas de (?:donnees?|valeur|prix)|indisponible|absente?|unknown|not available|missing|sans objet|empty)$/;
const vide = (t) => !/^\d/.test(t) && VIDE.test(String(t ?? "").slice(0, 60).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^\(|\)$/g, "").trim());
const cellule = (t) => String(t ?? "").replace(/[*`]+|__+/g, "").replace(/^[\s"«“'’]+|[\s"»”]+$/g, "").replace(/\s+/g, " ").trim();
const ISIN = /\b[A-Z]{2}[A-Z0-9]{9}\d\b/;
// La clé d'un ISIN : une lettre recopiée de travers se voit.
function isinJuste(c) { const d = [...c].map((x) => (/\d/.test(x) ? x : String(x.charCodeAt(0) - 55))).join(""); let t = 0; [...d].reverse().forEach((x, i) => { let n = +x; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; }); return t % 10 === 0; }
// Un nom à montrer : ni IBAN, ni numéro, ni personne, 60 caractères au plus. titre : le nom d'une action ou d'un fonds peut ressembler à celui d'une personne, il reste.
function nomPropre(t, noms = [], max = 60, titre = false) {
  let s = String(t ?? "").slice(0, 400).replace(/\*{3,} ?\d{2,6}\b|(?<![a-z])[•x·]{2,}[ -]?\d{2,6}\b/gi, " "); s = cellule(s); if (vide(s)) return "";
  s = s.replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/gi, (x) => (/\d{6}|\d{4} \d{4}/.test(x) ? " " : x)).replace(ISIN, " ").replace(/\d(?:[ .-]?\d){8,}|\d{6,}/g, " "); if (!titre) s = s.replace(/\b(?:M\.|Mr\.?|Mme\.?|Mlle\.?|Monsieur|Madame|Mademoiselle) ?\p{Lu}[\p{L}’'-]*(?: \p{Lu}[\p{L}’'-]+)?/gu, " ");
  if (!titre) for (const n of noms) if (plat(n).length > 2) s = s.split(/(\s+)/).filter((x) => plat(x) !== plat(n)).join("");
  s = s.replace(/["`\\{}]/g, "").replace(/\(\s*\)|\[\s*\]/g, "").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) s = s.replace(/^[\s:,;.#°|=-]+|[\s:,;#°|=(-]+$/g, "").replace(/\s(?:n°|n|no|num[ée]ro|iban|de|du|d’|d'|à|et|compte n)$/i, "");
  return s.slice(0, max).trim();
}

// --- lire un nombre -----------------------------------------------------------------------------------------------------
// -> null (absent), { illisible } ou { v, alt, sep, dev, approx, pct }. alt : l'autre lecture possible de « 1.234 ». sep : le signe des décimales, quand il est certain.
function nombre(t) {
  if (/^\d{1,9}$/.test(t)) return { v: +t, alt: null, sep: null, dev: null, approx: false, pct: false, texte: String(t) }; // le cas de loin le plus courant, sans détour
  let s = normal(cellule(t)); if (!s || vide(s)) return null; const o = { v: null, alt: null, sep: null, dev: null, approx: false, pct: false, texte: s.slice(0, 24) }, non = { illisible: true, texte: o.texte }; let neg = false, m;
  s = s.replace(/^(?:~|≈|≃|env\.?|environ|about|approx\.?) ?(?=[^a-z])/i, () => { o.approx = true; return ""; }).replace(/ ?\/ ?[a-zà-ÿ.]+$/i, "");
  if ((m = s.match(/^\((.*)\)$/))) { neg = true; s = m[1]; } else s = s.replace(/ ?\([^()]*\)$/, (x) => { if (/estim|env|approx|arrondi/i.test(x)) o.approx = true; return ""; });
  const signe = () => { s = s.replace(/^[-+] ?/, (x) => { if (x[0] === "-") neg = !neg; return ""; }); }, monnaie = (x) => { const d = deviseDe(x); return d ? d.slice(0, 3) : /^[A-Z]{3,5}$/.test(x) ? x : null; };
  signe(); if ((m = s.match(/^([^\d\s.,'+-]{1,5}) ?(?=[-+.\d])/))) { o.dev = monnaie(m[1]); if (!o.dev) return non; s = s.slice(m[0].length); signe(); }
  if (!(m = s.match(/^([\d.,' ]*\d)[.,]?(e[-+]?\d{1,2})? ?(.*)$/i))) return non; let [, n, exp = "", reste] = m, fois = 1;
  if (reste.startsWith("%")) { o.pct = true; reste = reste.slice(1).trim(); } if (reste === "-") { neg = !neg; reste = ""; }
  if ((m = reste.match(/^(k|M|mio|[Mm]illions?|[Mm]illiers?|mille)(?: ?d'| de )? ?(?=$|[^A-Za-z]|eur|usd)/i))) { if (m[1] === "m") return non; fois = /^(k|mille|milliers?)$/i.test(m[1]) ? 1e3 : 1e6; o.approx = true; reste = reste.slice(m[0].length).trim(); }
  if (reste) { const d = monnaie(reste); if (d) o.dev = d; else if (!/^[a-zà-ÿ]{1,12}\.?$/i.test(reste)) return non; }
  if (exp) { if (!/^\d+(\.\d+)?$/.test(n)) return non; o.v = +(n + exp); o.sep = n.includes(".") ? "." : null; }
  else {
    let groupe = false; if (/[ ']/.test(n)) { if (!/^\d{1,3}(?:[ ']\d{3})+(?:[.,]\d+)?$/.test(n)) return non; n = n.replace(/[ ']/g, ""); groupe = true; }
    const v = n.lastIndexOf(","), p = n.lastIndexOf("."); if (n.replace(/\D/g, "").length > 24) return non;
    if (v >= 0 && p >= 0) { const d = v > p ? "," : ".", g = d === "," ? "." : ","; if (!(d === "," ? /^\d{1,3}(?:\.\d{3})+,\d+$/ : /^\d{1,3}(?:,\d{3})+\.\d+$/).test(n)) return non; o.v = +n.replaceAll(g, "").replace(d, "."); o.sep = d; }
    else if (v >= 0 || p >= 0) {
      const d = v >= 0 ? "," : ".", M = n.split(d); if (M.length > 2) { if (!M.every((x, i) => (i ? x.length === 3 : x.length > 0 && x.length < 4))) return non; o.v = +M.join(""); o.sep = d === "," ? "." : ","; }
      else { o.v = +(M[0] || "0").concat(".", M[1]); if (M[1].length === 3 && !groupe && /^[1-9]\d{0,2}$/.test(M[0])) { o.alt = +M.join(""); o.amb = d; } else o.sep = d; }
    } else o.v = +n;
  }
  if (!Number.isFinite(o.v)) return non; for (const k of ["v", "alt"]) if (o[k] !== null) o[k] = (neg ? -1 : 1) * +(o[k] * fois).toPrecision(15) || 0; return o;
}
const chiffre = (t) => { const n = nombre(t); return !!n && !n.illisible; };

// --- les colonnes et les lignes -------------------------------------------------------------------------------------------
const ROLES = [
  ["", /plus.?value|\bgain|perf|%|pourcent|poids|\bpart (?:du|en)|allocation|repartition|variation|\bpnl\b|mensualite|frais|remarque|commentaire|\bnotes?\b|statut|^date|mise a jour/], ["cout", /investi|cout total|cost basis|(?:valeur|montant|total) d ?.?achat|total (?:paye|achat)/], ["prix_achat", /achat|revient|\bpru\b|\bpma\b|moyen|average|buying|purchase|\bcost\b|acquisition/],
  ["type", /^(?:type|categorie|classe|nature|famille|category|asset class|asset type)/], ["code", /^(?:code|isin|symbole?|ticker|mnemo)/], ["enveloppe", /^(?:enveloppe|envelope|wrapper|type de compte)/], ["etablissement", /^(?:etablissement|banque|courtier|plateforme|institution|bank|broker|chez)/], ["compte", /^(?:compte|account)/],
  ["quantite", /quantit|^qte|^qty|^nb\b|^nombre|^parts?$|^units?$|^shares?$/], ["prix", /^(?:prix|cours|price|current price|vl$|valeur (?:liquidative|unitaire)|dernier)/], ["valeur", /^(?:valeur|valorisation|montant|solde|encours|value|current value|market value|balance|amount|capital|reste|restant|total$)/], ["monnaie", /^(?:monnaie|devise|currency)/], ["taux", /^(?:taux|rate|interet|rendement|apy)/],
  ["membre", /^(?:membre|titulaire|proprietaire|detenteur|profil|owner|member|qui$)/], ["nom", /^(?:noms?|name|libelle|placement|actifs?|designation|lignes?|titre|support|instrument|produit|asset|position|intitule|bien|dette|credit|pret|holding|crypto)/],
];
const role = (c) => { const t = plat(cellule(c).replace(/%/g, " pourcent ")); return t && t.length < 50 ? ROLES.find(([, r]) => r.test(t))?.[0] ?? null : null; };
// Une ligne de titres : -> [{ r, dev, reste }] ou null.
function titres(C, large) {
  if (C.length < 2 || C.length > 30 || C.some((c) => /\d/.test(c) && chiffre(c))) return null; const R = C.map((c) => ({ r: role(c) || null, dev: (cellule(c).match(/€|\$|£|\b(?:EUR|USD|GBP|CHF)\b|(?<=_)(?:eur|usd)$/i)?.[0] || "").toUpperCase(), reste: /restant|reste/.test(plat(c)) })), S = new Set(R.map((x) => x.r).filter(Boolean));
  return S.size >= (large ? 2 : 3) && (S.has("nom") || S.has("compte") || (S.has("type") && S.has("code"))) && (S.has("valeur") || S.has("quantite") || S.has("prix")) ? R.map((x) => ({ ...x, dev: x.dev ? deviseDe(x.dev)?.slice(0, 3) || null : null })) : null;
}
function couper(l, sep) {
  if (sep === "|") return l.trim().replace(/\\\|/g, "/").replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()); if (!l.includes('"')) return l.split(sep).map((c) => c.trim());
  const C = []; let c = "", i = 0; const entre = new RegExp(`\\s*"((?:[^"]|"")*)"\\s*(?=${sep === "\t" ? "\\t" : sep}|$)`, "y");
  while (i <= l.length) { if (!c.trim()) { entre.lastIndex = i; const m = entre.exec(l); if (m) { c = m[1].replaceAll('""', '"'); i = entre.lastIndex; } } if (i >= l.length || l[i] === sep) { C.push(c.trim()); c = ""; } else c += l[i]; i++; }
  return C;
}
const COMMANDES = [["lignes", /^(?:(?:nombre|nb|total)(?: de| des)? )?lignes$/], ["avoirs", /^(?:total )?(?:des |de |brut des )?(?:avoirs?|actifs)(?: bruts?)?(?: total)?$|^patrimoine brut$/], ["dettes", /^(?:total )?(?:des |de )?(?:dettes?|passifs?)(?: total)?$/], ["anciens", /^(?:comptes )?anciens?$/], ["euros", /^euros?$/]];
function commande(l) {
  const t = l.replace(/[*`|]+/g, (x) => (x.includes("|") ? "|" : "")).replace(/^\s*\|/, "").replace(/\|\s*$/, ""), m = t.match(/^\s*([\p{L} _]{3,40}?)\s*[;|:=\t,]\s*(.*)$/u); if (!m) return null; const k = COMMANDES.find(([, r]) => r.test(plat(m[1])))?.[0]; if (!k) return null;
  const C = m[2].split(/[;|\t]/).map(cellule), P = C.filter(Boolean); if (k === "anciens") return { k, v: P.filter((x) => !vide(x) && !/^comptes que finary/i.test(x)) }; if (k === "euros") { const i = P.findLastIndex(chiffre), n = i > 0 && P.length < 6 ? nombre(P[i]) : null; return P.length > 5 ? null : { k, v: n && (deviseDe(P[i + 1] || "") || n.dev || "EUR") === "EUR" ? { compte: P[0], etab: i > 1 ? P[1] : "", n } : null }; }
  if (P.length > 2) return null; const n = nombre(P[0] || ""); if (P[1] && !deviseDe(P[1])) return null; return { k, v: n && !n.illisible ? { ...n, dev: n.dev || (P[1] ? deviseDe(P[1]) : null) } : null, texte: !!n?.illisible };
}

// --- le type demandé à l'IA, et la classe de l'appli -------------------------------------------------------------------------
const TYPES = [
  ["crowdfunding", /crowd|pret participatif/], ["dette", /^(?:credit|pret|emprunt|dettes?|loan|mortgage|debt|decouvert|overdraft|passif|revolving|liabilit)/], ["compte", /^(?:comptes?(?: courants?| cheques?| bancaire| joint| de depot)?|checking|current account|courant|neobanque|cagnotte)$/], ["fonds euros", /fonds? (?:en )?euros?|euro fund/], ["crypto", /crypto|token|stablecoin|\bnft\b|staking/],
  ["contrat", /contrat|assurance vie|^av$|^per\b|^pee\b|^perco\b|retraite|capitalisation|^pea\b|^cto$|comptes? titres?|epargne salariale|epargne en actions|madelin|prefon/], ["livret", /livret|^(?:ldds?|lep|pel|cel|epargne|savings?|compte a terme|cat|plan epargne logement)\b/], ["especes", /^(?:especes?|liquidites?|cash|fiat|tresorerie)/], ["etf", /\betfs?\b|tracker/], ["obligation", /^(?:obligation|bond|oblig)/], ["scpi", /\bscpi\b|\bopci\b/],
  ["fonds", /^(?:fonds|funds?|opc|opcvm|sicav|fcp|uc|unites? de compte)\b/], ["action", /^(?:actions?|stocks?|equity|equities|titres? vifs?|shares?)\b/], ["immobilier", /immo|real estate|property|maison|appartement|residence|parking|terrain|locatif/], ["metal", /^(?:meta(?:l|ux)|or|argent|gold|silver|platine|precious)\b/], ["societe", /societe|entreprise|start ?up|private equity|non cote/],
  ["objet", /objet|voiture|vehicule|montre|bijou|\bvins?\b|collection|\barts?\b/], ["autre", /^(?:autres?|other|divers)\b/],
];
const typeDe = (t) => { const p = plat(cellule(t)).slice(0, 60); return p ? TYPES.find(([, r]) => r.test(p))?.[0] || null : null; };
const ENVELOPPES = [["pea", /\bpea\b|epargne en actions/], ["assurance-vie", /assurances? ?vie|capitalisation|^av\b/], ["per", /\bper\b|epargne retraite/], ["pee", /\b(?:pee|perco|percol|pereco)\b|salariale/], ["cto", /\bcto\b|comptes? titres?/], ["crypto", /crypto|wallet/], ["crowdfunding", /crowd/], ["scpi", /\bscpi\b/], ["metaux", /metaux|\bor physique/], ["livret", /livret|compte (?:courant|cheque|joint)|epargne reglementee/]];
const envDe = (t) => { const p = plat(cellule(t)); return p ? ENVELOPPES.find(([, r]) => r.test(p))?.[0] || null : null; };
const premier = (L, t) => L.find(([, r]) => r.test(t))?.[0] || null;
const DETTES = [["decouvert", /decouvert|overdraft/], ["credit-immo", /immo|maison|appart|habitation|logement|residence|mortgage/], ["credit-auto", /auto\b|voiture|vehicule|\bloa\b|\blld\b/], ["credit-etudiant", /etudiant|student/], ["revolving", /revolving|renouvelable/], ["credit-conso", /conso|perso|travaux/], ["impots-dus", /impot|fiscal/], ["pret-familial", /famil/]];
const CONTRATS = [["pea-pme", /pea pme/], ["pea", /\bpea\b/], ["assurance-vie-lux", /luxembourg/], ["capitalisation", /capitalisation/], ["assurance-vie", /assurance ?vie/], ["per-entreprise", /per (?:d )?entreprise|\bpereco|\bpercol/], ["perco", /\bperco\b/], ["pee", /\bpee\b|salariale/], ["madelin", /madelin|\bperp\b/], ["prefon", /prefon/], ["per", /\bper\b/], ["cto", /\bcto\b|compte titres?/]];
const BIENS = [["residence", /residence principale|main residence|primary/], ["secondaire", /residence secondaire|secondary/], ["parking", /parking|garage|\bbox\b|\bcave\b/], ["terrain", /terrain/], ["foret", /foret|vigne/], ["commerce", /commerc|boutique|bureau/], ["sci", /\bsci\b/], ["locatif", /locati|location|\bloue|rental|lmnp/]];
const OBJETS = [["voiture", /voiture|vehicule|auto\b|\bcar\b/], ["moto", /moto|scooter|velo/], ["bateau", /bateau|camping/], ["montre", /montre|watch/], ["bijoux", /bijou/], ["vin", /\bvins?\b|cave|spiritueux/], ["art", /\barts?\b|tableau|oeuvre|sculpture/], ["mode", /\bsacs?\b|basket|sneaker/], ["musique", /guitare|piano|instrument/], ["meubles", /meuble|antiqui/], ["collection", /collection|cartes?\b|jouet|lego|timbre/]];
const LIVRETS = ["livret-a", "ldds", "lep", "livret-jeune", "pel", "cel"];
// { classe, enveloppe }. classe null : le mot de l'IA ne suffit pas, rapprocher() devine ou demande.
function ranger({ type, mot, nom, compte, env, isin, symbole, q, seul }) {
  const n = plat(nom), t = plat(mot), tout = `${t} ${n} ${plat(compte)}`, r = (classe, e = null) => ({ classe, enveloppe: e });
  if (!type) { if (/^(?:pret|credit|emprunt|mortgage|loan)\b/.test(n) && !q && !isin) return { ...r(premier(DETTES, tout) || "autre-dette"), type: "dette" }; if (/^compte (?:courant|cheque|joint|de depot)/.test(n)) return r("compte-courant", "livret"); if (seul && premier(CONTRATS, n)) type = "contrat"; else { const c = isin || q ? null : classeDuNom(nom); return r(LIVRETS.includes(c) ? c : null, LIVRETS.includes(c) ? "livret" : env); } }
  // Le nom vient de Finary, le type vient de l'IA : quand le nom est clair, il gagne.
  if (["compte", "livret"].includes(type) && /\ba terme\b|^cat\b/.test(`${t} ${n}`)) return r("compte-a-terme", "livret");
  if (["etf", "fonds", "action", "obligation"].includes(type) && env !== "pee") { if (/\b(?:or|gold)\b/.test(n) && /\betc\b|\bphysi(?:que|cal)\b/.test(n)) return r("or-papier", env); if (/\betfs?\b/.test(n)) return r("etf", env); }
  if (type === "dette") return r(premier(DETTES, t) || premier(DETTES, n) || "autre-dette");
  if (env === "pee" && !["crypto", "immobilier", "objet"].includes(type)) return r(/\bperco|\bpereco/.test(tout) ? "perco" : "pee");
  if (type === "compte" && (env === "livret" || !env)) return r("compte-courant", "livret");
  if (type === "compte" || type === "contrat") { if (isin || (q && symbole)) return r(null, env); const c = premier(CONTRATS, t) || premier(CONTRATS, n) || premier(CONTRATS, plat(env)); const e = env || (c && envDe(classeDe({ classe: c }).nom)) || null; return r(c, e === "livret" || e === "pee" ? null : e); }
  if (type === "livret") { const c = [classeDuNom(nom), classeDuNom(mot)].find((x) => LIVRETS.includes(x)); return r(c || "livret-bancaire", "livret"); }
  if (type === "fonds euros") return r("fonds-euros", env === "per" ? "per" : "assurance-vie");
  if (type === "especes") return ["pea", "cto", "assurance-vie", "per"].includes(env) ? r("especes-titres", env) : r("especes", "livret");
  if (type === "etf") return r("etf", env); if (type === "obligation") return r("obligations", env); if (type === "action") return r("action", env);
  if (type === "fonds") return r(/monetaire|money market/.test(n) ? "monetaire" : env === "assurance-vie" || env === "per" ? "unites-de-compte" : "fonds", env);
  if (type === "crypto") return r(/staking/.test(t) ? "staking" : /\bnft\b/.test(t) ? "nft" : /\bethereum classic\b|\bbitcoin (?:cash|sv|gold)\b/.test(n) ? "altcoin" : devinerClasse({ nom, symbole }, "crypto"), "crypto");
  if (type === "scpi") return r(/opci/.test(tout) ? "opci" : "scpi", env === "assurance-vie" ? env : "scpi"); if (type === "crowdfunding") return r(/immo|promot|fonci/.test(tout) ? "crowdfunding-immo" : "crowdlending", "crowdfunding");
  if (type === "metal") return r(/platin|palladium/.test(tout) ? "platine" : /\bargent\b|silver/.test(`${t} ${n}`) ? "argent" : isin || env === "cto" ? "or-papier" : "or", isin || env === "cto" ? "cto" : "metaux");
  if (type === "immobilier") return r(premier(BIENS, `${t} ${n}`)); if (type === "objet") return r(premier(OBJETS, `${t} ${n}`) || "autre");
  if (type === "societe") return r(/start ?up|crowdequity/.test(tout) ? "crowdequity" : /private equity|\bfcp[ri]\b|\bfip\b/.test(tout) ? "private-equity" : /bspce|stock option|actions gratuites/.test(tout) ? "stock-options" : /courant d associe/.test(tout) ? "compte-courant-associe" : "parts-societe");
  return isin || q || env ? r(null, env) : r(classeDuNom(nom) || "autre");
}
// Ces familles se comptent en parts. Pour les autres (livret, maison, dette…), seul le montant compte.
const enParts = (classe) => { if (!classe) return true; const c = classeDe({ classe }); return c.groupe === "crypto" || c.groupe === "metaux" || (c.groupe === "bourse" && !c.contrat && classe !== "especes-titres") || ["unites-de-compte", "structure", "scpi", "opci", "fractionne"].includes(classe); };

// --- découper le texte en tableaux ----------------------------------------------------------------------------------------
const table = (o) => ({ sep: ";", R: COLONNES.map((r) => ({ r, dev: null })), rangs: [], ctl: {}, fin: false, format: false, date: null, titre: "", ...o });
const COUPURES = /\s(?=type;nom|(?:LIGNES|AVOIRS|DETTES|EUROS|ANCIENS);|FIN\b)|(?<=;|;[\d.,]{1,20}|;[A-Z]{3}|taux|membre|;commun)\s(?=[a-z]{2,12}(?: [a-z]{2,12})?;[^;\s])/g;
function decouper(t) {
  if (/mon ?cap;/i.test(t) && t.trim().split("\n").length < 4 && t.length > 200) t = t.replace(COUPURES, "\n"); // tout est arrivé sur une seule ligne
  const T = []; let c = null, titre = "", saut = false, dernier = -9, L = t.split("\n"); const trop = L.length > LIGNES_MAX * 5; L = L.slice(0, LIGNES_MAX * 5);
  const poser = (o) => { c = table({ titre, ...o }); T.push(c); dernier = -9; };
  let i = 0; for (const brute of L) {
    let l = brute.slice(0, 2000).replace(/^\s*(?:[-*•‣–]\s+)?/, ""), m; if (!l.trim() || /^\s*(?:`{3,}|~{3,})[^;|]*$/.test(l) || /^[|\s:+=-]+$/.test(l)) continue; i++; l = l.replace(/^\d{1,3}[.)]\s+(?=.*[;|])/, "").replace(/^\s*"([^"]*;[^"]*)"\s*$/, "$1");
    if ((m = l.match(/^[\s*`|"]*mon ?cap\s*([;|,:\t])\s*(\d*)\s*[;|,:\t]?(.*)$/i))) { poser({ sep: m[1] === ":" ? ";" : m[1], format: true, date: jourLu(m[3]) }); continue; }
    if (/^[\s*`|"]*fin[\s*`|".;]*$/i.test(l)) { if (c) c.fin = true; continue; }
    const essais = [...new Set([c?.sep, ";", "|", "\t", ","])].filter((s) => s && l.includes(s)); let R = null, sep = null; for (const s of essais) if ((R = titres(couper(l, s), s === "|"))) { sep = s; break; }
    if (R) { if (c?.format && !c.fin) Object.assign(c, { R, sep }); else poser({ R, sep, format: R.map((x) => x.r).join(";").startsWith(COLONNES.join(";")) }); dernier = -9; continue; }
    const k = commande(l); if (k?.k === "euros") { if (c?.format) { if (k.v) (c.ctl.euros ??= []).push(k.v); dernier = -9; continue; } } else if (k && !(k.texte && !c)) { if (!c) poser({ format: false }); if (!(k.k in c.ctl) || k.v !== null) c.ctl[k.k] = k.v; dernier = -9; continue; }
    if (/^\W*(?:\.{3}|…|etc\b)/i.test(l) || (/\b(?:autres?|suite|reste) (?:des |de |\d+ )?(?:lignes|placements|comptes|positions)\b/.test(plat(l)) && !(c && couper(l, c.sep).length >= c.R.length - 2))) { saut = true; continue; }
    const orphelin = (!c || c.fin || (!c.format && c.sep !== ";")) && l.includes(";") && couper(l, ";"); if (orphelin && orphelin.length >= 6 && typeDe(orphelin[0])) poser({ format: true, suite: true });
    if (c && !c.fin && l.includes(c.sep)) {
      const C = couper(l, c.sep), N = c.R.length, avant = c.rangs.at(-1), n = avant ? avant.C.length + C.length - 1 : 0;
      // Une ligne coupée en deux par la copie : la suite se recolle si elle ne peut pas être une ligne à elle seule.
      if (avant && dernier === i - 1 && c.sep !== "|" && n <= N && C.length < N - 2 && (!typeDe(C[0]) || n >= N - 1)) { const a = avant.C.pop(), b = C.shift(); avant.C.push(`${a}${/[\d.,]$/.test(a) && /^[\d.,]/.test(b) ? "" : " "}${b}`.trim(), ...C); dernier = i; continue; }
      // Coupée puis reprise en entier après « continue » : seule la ligne entière compte.
      if (avant && avant.C.length < Math.min(C.length, N) && avant.C.length > 1 && avant.C.every((x, j) => (j < avant.C.length - 1 ? x === C[j] : C[j].startsWith(x)))) c.rangs.pop();
      if (C.length >= 2 && (c.format || C.length >= Math.max(2, N - 2)) && (c.sep !== "," || (C.length >= N - 1 && C.some(chiffre)))) { if (c.rangs.length < LIGNES_MAX) c.rangs.push({ C, i }); else c.trop = true; dernier = i; continue; }
    }
    if (l.length < 160) titre = cellule(l.replace(/^#+\s*/, ""));
  }
  return { T, saut, trop: trop || T.some((x) => x.trop) };
}
function jourLu(t) { const s = String(t ?? ""), m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/), f = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); return m ? iso(m[1], m[2], m[3]) : f ? iso(f[3], f[2], f[1]) : null; }

// Trop ou pas assez de cases : on cherche la place qui donne une ligne sensée. Un doute est signalé.
const NUM = new Set(["quantite", "prix", "prix_achat", "valeur", "cout", "taux"]);
function note(C, R) {
  let s = 0; const V = {}; for (let i = 0; i < R.length; i++) {
    const r = R[i].r, x = C[i] || ""; if (!r) continue; if (!x || vide(x)) continue;
    if (NUM.has(r)) { const n = nombre(x); if (!n || n.illisible || /^[A-Z]{3}$/.test(x)) s -= 5; else { V[r] = n.v; if (r === "valeur") s += 1; } }
    else if (r === "monnaie") s += deviseDe(cellule(x)) ? 3 : -5; else if (r === "code") s += ISIN.test(x) ? 2 : /^[A-Z0-9.-]{1,12}$/.test(x) && !chiffre(x) ? 0 : -3; else if (r === "enveloppe") s += envDe(x) || /^autre/i.test(x) ? 2 : -1; else if (r === "type") s += typeDe(x) ? 1 : -1; else if (chiffre(x) || ISIN.test(x)) s -= 3;
  }
  const { quantite: q, prix: p, valeur: v } = V; if (q && p && v) s += Math.abs(q * p - v) <= Math.abs(v) * 0.01 ? 4 : -3; if (q !== undefined && p === undefined && v === undefined) s -= 1; if (q === undefined && p !== undefined) s -= 2; return s;
}
function combinaisons(n, k, f, debut = 0, pris = []) { if (pris.length === k) return f(pris); for (let i = debut; i < n; i++) combinaisons(n, k, f, i, [...pris, i]); }
const bancale = (C, R) => R.some(({ r }, i) => { const x = C[i]; if (!x || vide(cellule(x))) return false; if (r === "monnaie") return !deviseDe(cellule(x)) && !/^[A-Z]{3,5}$/.test(cellule(x)); return NUM.has(r) && !chiffre(x); });
function aligner(C, R, sep, etat) {
  const N = R.length, ecart = C.length - N; if ((!ecart && !bancale(C, R)) || Math.abs(ecart) > 4 || etat.essais++ > 200) return { C, doute: Math.abs(ecart) > 4 };
  let bon = null, max = -Infinity, egal = false; const chiffres = (X) => R.map((r, i) => (NUM.has(r.r) ? X[i] || "" : "")).join("|"), voir = (X, moins = 0) => { const s = note(X, R) - moins; if (s > max) { max = s; bon = X; egal = false; } else if (s === max && chiffres(X) !== chiffres(bon)) egal = true; };
  const essayer = (B) => {
    const k = N - B.length; if (k >= 0) voir([...B, ...Array(k).fill("")]);
    if (k > 0) combinaisons(B.length, k, (P) => { const X = [...B]; for (const p of [...P].reverse()) X.splice(p + 1, 0, ""); voir(X); });
    if (k < 0) combinaisons(B.length - 1, -k, (P) => { if (new Set(P).size < P.length) return; const X = [...B]; for (const p of [...P].reverse()) X.splice(p, 2, `${X[p]}${sep === "," && /\d$/.test(X[p]) && /^\d/.test(X[p + 1]) ? "," : sep === "," ? ", " : " "}${X[p + 1]}`.trim()); voir(X, P[0] ? 0 : 0.5); });
  };
  essayer(C); if (!ecart) { essayer([...C, ""]); if (!C.at(-1)) essayer(C.slice(0, -1)); }
  return { C: bon, doute: bon.join("|") !== C.join("|") && (egal || max < 0) };
}

// --- réunir plusieurs blocs -------------------------------------------------------------------------------------------------
const complet = (t) => t.fin || "avoirs" in t.ctl || "dettes" in t.ctl, cleRang = (r) => r.C.slice(0, 6).map(plat).join("|");
function reunir(T, avis) {
  const R = []; for (const t of T) {
    const K = new Set(t.rangs.map(cleRang)), i = R.findIndex((x) => { const n = x.rangs.filter((y) => K.has(cleRang(y))).length; return n > 0 && n >= 0.6 * Math.min(x.rangs.length, t.rangs.length); });
    if (i < 0) R.push(t); else if (complet(t) || !complet(R[i])) { if (t.rangs.length < R[i].rangs.length && !complet(R[i])) { const D = new Set(R[i].rangs.map(cleRang)); R[i].rangs.push(...t.rangs.filter((r) => !D.has(cleRang(r)))); Object.assign(R[i], { ctl: { ...R[i].ctl, ...t.ctl }, fin: t.fin }); } else { if (complet(R[i])) avis.push("J’ai trouvé deux versions de la réponse. Je garde la dernière."); R[i] = t; } }
  }
  return R;
}
const pareil = (a, b, large) => Math.abs(a - b) <= Math.max(100, Math.abs(b) * (large ? 0.01 : 0.002)), proche = (a, b) => Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.01);
const eur = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 }), cite = (L) => { const U = [...new Set(L.map((x) => `« ${(x || "Sans nom").slice(0, 40)} »`))]; return U.slice(0, 3).join(", ") + (U.length > 3 ? ` et ${U.length - 3} autre${U.length > 4 ? "s" : ""}` : ""); };

// « 1.234 » : quantité × prix = valeur tranche, puis le total de Finary. Un prix d'achat se juge au prix du jour : l'autre lecture serait mille fois à côté.
// Sans ces preuves, l'écriture du reste du texte décide, et on le dit. Sinon le chiffre reste vide.
function trancher(B, votes, dits, noter) {
  const lib = (n, v) => { n.v = v; n.alt = null; }, sens = (n) => { const a = n.amb, o = a === "." ? "," : "."; return votes[a] && !votes[o] ? "v" : votes[o] && !votes[a] ? "alt" : null; }, choix = (n) => (n?.alt !== null && n?.alt !== undefined ? [n.v, n.alt] : [n?.v]);
  for (const { q, p, v } of B) if (q && p && v && !(p.dev && v.dev && p.dev !== v.dev)) { const bons = []; for (const a of choix(q)) for (const b of choix(p)) for (const c of choix(v)) if (proche(a * b, c)) bons.push([a, b, c]); if (bons.length) [q, p, v].forEach((n, i) => { if (n.alt !== null && new Set(bons.map((x) => x[i])).size === 1) lib(n, bons[0][i]); }); }
  for (const dette of [false, true]) {
    const X = B.filter((b) => !!b.dette === dette), A = X.filter((b) => b.v && b.v.alt !== null), dit = dette ? dits.dettes : dits.avoirs; if (!A.length || dit === null) continue; const s = (k) => X.reduce((t, b) => t + Math.abs(b.v ? (b.v.alt !== null ? b.v[k] : b.v.v) : 0) * 100, 0), un = pareil(s("v"), dit), deux = pareil(s("alt"), dit); if (un !== deux) for (const b of A) lib(b.v, un ? b.v.v : b.v.alt);
  }
  for (const b of B) for (const k of ["q", "p", "pa", "v", "cout"]) {
    const n = b[k]; if (!n || n.alt === null || n.alt === undefined) continue; if (k === "pa" && b.p?.alt === null && b.p.v > 0) { const L = choix(n).filter((x) => x / b.p.v > 0.1 && x / b.p.v < 10); if (L.length === 1) { lib(n, L[0]); continue; } } const s = sens(n);
    noter("ambigu", b, { texte: n.texte, lu: s ? n[s] : null }); if (s) lib(n, n[s]); else b[k] = null;
  }
}

// --- lire la réponse ----------------------------------------------------------------------------------------------------------
const ERREURS = {
  vide: "Rien à lire pour l’instant. Copie la réponse de ton IA, puis colle-la ici.", "trop-long": "Ce texte est trop long pour moi. Copie seulement le bloc de la réponse, avec son bouton Copier.",
  question: "Tu as collé ma question, pas la réponse. Donne-la d’abord à ton IA, puis copie ce qu’elle te répond.", connecteur: "Ton IA ne voit pas Finary. Relie-le dans ses réglages, puis redonne-lui la question.",
  refus: "Ton IA n’a pas voulu répondre cette fois. Ouvre une nouvelle discussion et redonne-lui la question. Si ça recommence, importe un fichier ou ajoute tes lignes à la main.", coupee: "La réponse s’est arrêtée avant la première ligne. Dis « continue » à ton IA, puis copie tout.",
  rien: "Ton IA n’a trouvé aucune ligne dans Finary. Vérifie que tes comptes y sont bien.", "hors-sujet": "Je ne reconnais pas la réponse à ma question. Copie le bloc entier, de MONCAP jusqu’à FIN.",
};
const CONNECTEUR = [/finary non relie/, /(?:pas|plus|aucun|sans)(?: \w+){0,3} (?:acces|connexion|connecteur|outil).{0,80}finary/, /finary.{0,80}(?:pas|plus|non)(?: \w+)? (?:connecte|relie|active|disponible|installe|autorise|configure|accessible)/, /(?:connecte[rz]?|relie[rz]?|active[rz]?|installe[rz]?|reconnecte[rz]?|autorise[rz]?).{0,60}(?:finary|connecteur)/, /connecteur.{0,60}(?:absent|indisponible|expire|introuvable|erreur|desactive)/, /(?:don t|do not|no|not)(?: \w+){0,2} (?:access|connected|connector|available).{0,80}(?:finary|connector|account)/, /finary.{0,60}(?:not|isn t) (?:connected|available|enabled)/, /session.{0,30}expir/];
const REFUS = /je ne (?:peux|pourrai|suis) (?:malheureusement )?pas|je n ai pas (?:acces|la possibilite|le droit)|desolee?|i can ?(?:no)?t\b|i m sorry|i am sorry|unable to|not able to|en tant qu ?ia|je prefere ne pas|je refuse|impossible de/;
const CONTROLE = { annoncees: null, lues: 0, avoirsDits: null, avoirsLus: 0, dettesDites: null, dettesLues: 0, juste: null };
const echec = (cas, plus = {}) => ({ ok: false, cas, erreur: ERREURS[cas], lignes: [], date: null, liquidites: null, avis: [], controle: { ...CONTROLE }, membres: [], douteuses: [], verifie: null, devise: null, banque: null, ...plus });
// « Ajout manuel » : Finary le dit d'un bien noté à la main, ce n'est pas une banque.
const MANUEL = /^(?:(?:ajout|saisie|ajoute|saisi|entree)s? )?(?:manuel(?:le|lement)?|a la main|manual)$/, banque = (t, noms) => { const x = nomPropre(t, noms, 40); return MANUEL.test(plat(x)) ? "" : x; };
const cours = (c) => c.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });
// Ce que vaut une unité d'une autre monnaie en euros, en très large : sert seulement à dire si un écart est crédible, jamais à convertir.
const COURS = { USD: [0.75, 1.05], GBP: [1, 1.4], CHF: [0.85, 1.3], CAD: [0.5, 0.8], AUD: [0.45, 0.75], SEK: [0.07, 0.12], NOK: [0.07, 0.12], DKK: [0.13, 0.14], PLN: [0.19, 0.28], CZK: [0.034, 0.05], HUF: [0.002, 0.0035], JPY: [0.004, 0.009], HKD: [0.09, 0.14], SGD: [0.55, 0.8] };
const uniq = (x) => Math.round(x * 1e10) / 1e8, entier = (x) => Math.round(x * 100), MAX_VALEUR = 1e8, MAX_QUANTITE = 1e15;

// « 1.234 » : l'écriture des autres nombres décide. null si on ne peut pas savoir.
const selon = (n, votes) => { const o = n.amb === "." ? "," : "."; return n.alt === null ? n.v : votes[n.amb] && !votes[o] ? n.v : votes[o] && !votes[n.amb] ? n.alt : null; };
// Finary donne le total en euros d'un compte qui contient une autre monnaie : les lignes en euros retirées, il reste la valeur des autres. Aucun cours n'est pris ailleurs.
// Met ces lignes en euros sur place -> { cours: { USD: 0.87 }, comptes: [convertis], faux: [comptes dont le total ne colle pas avec les lignes] }.
function convertir(lignes, totaux, votes) {
  const R = { cours: {}, comptes: [], faux: [] }, etr = (l) => l.devise && l.devise !== "EUR" && l.valeur > 0, somme = (L, f) => L.reduce((t, l) => t + f(l), 0);
  let G = totaux.map((x) => ({ total: selon(x.n, votes), L: lignes.filter((l) => plat(l.compte || l.nom) === x.compte && (!x.etab || !l.plateforme || plat(l.plateforme) === x.etab)) })).map((g) => ({ ...g, F: g.L.filter(etr), D: [...new Set(g.L.filter(etr).map((l) => l.devise))] }));
  // Deux comptes du même nom, ou une monnaie que je ne connais pas : je n'y touche pas. Les comptes les plus simples d'abord.
  G = G.filter((g, i) => g.total !== null && g.F.length && g.D.every((d) => COURS[d]) && new Set(g.L.map((l) => `${plat(l.plateforme)}|${l.membre}`)).size === 1 && G.findIndex((y) => y.L[0] === g.L[0]) === i).sort((a, b) => a.D.length - b.D.length || somme(b.F, (l) => l.valeur) - somme(a.F, (l) => l.valeur));
  for (const g of G) {
    const nouvelles = g.D.filter((d) => !R.cours[d]), d = nouvelles[0], reste = Math.abs(entier(g.total)) - somme(g.L, (l) => (etr(l) ? 0 : l.valeur || 0)), vaut = (l) => l.valeur * (R.cours[l.devise] || 0); if (nouvelles.length > 1) continue;
    const c = d ? (reste - somme(g.F, vaut)) / somme(g.F, (l) => (l.devise === d ? l.valeur : 0)) : null, prevu = d ? 0 : somme(g.F, vaut);
    if (d ? !(c >= COURS[d][0] && c <= COURS[d][1]) : Math.abs(reste - prevu) > Math.max(prevu * 0.04, g.F.length + 1)) { R.faux.push(g.L[0].compte || g.L[0].nom); continue; }
    if (d) R.cours[d] = c; R.comptes.push(g.L[0].compte || g.L[0].nom); const V = g.F.map((l) => Math.round(vaut(l))); V[V.indexOf(Math.max(...V))] += reste - somme(V, (v) => v); // au centime près, sur la plus grosse ligne
    g.F.forEach((l, i) => Object.assign(l, { valeur: V[i], prix: l.quantite ? uniq(V[i] / 100 / l.quantite) : null, prixAchat: null, cout: null, devise: "EUR", converti: true }));
  }
  return R;
}

export function lire(texte, { jour = jourDe(), noms = [] } = {}) {
  const brut = typeof texte === "string" ? texte : ""; if (!brut.trim()) return echec("vide"); if (brut.length > TAILLE_MAX) return echec("trop-long");
  const avant = propre(brut), dite = phrases(), t = avant.split("\n").filter((l) => !dite.has(plat(l))).join("\n"), p = plat(avant.slice(0, 20000)); if (!plat(avant)) return echec("vide");
  const avis = [], { T: tous, saut, trop } = decouper(t);
  // Les lignes d'exemple de la question ne sont pas à la personne.
  for (const x of tous) x.rangs = x.rangs.filter((r) => !r.C.some((c) => plat(c) === plat(EXEMPLE)) && !r.C.every((c) => !c || vide(c)));
  const pleins = tous.filter((x) => x.rangs.length), nus = tous.filter((x) => !x.rangs.length), format = pleins.some((x) => x.format);
  if (!pleins.length) {
    // Ma question retirée, ce qui reste est la réponse, même si la copie a coupé les phrases ailleurs.
    let q = p; for (const x of dite) if (x.length > 12) q = q.replaceAll(x, " "); const souci = CONNECTEUR.some((r) => r.test(q)) ? "connecteur" : REFUS.test(q) ? "refus" : null; if (souci) return echec(souci); if (SIGNATURES.filter((s) => p.includes(s)).length >= 2) return echec("question");
    const vu = nus.filter((x) => x.format); return echec(!vu.length ? "hors-sujet" : vu.some(complet) ? "rien" : "coupee");
  }
  // Un tableau de résumé à côté du bloc demandé ne compte pas.
  const T = reunir(format ? pleins.filter((x) => x.format) : pleins, avis), fin = T.at(-1), coupee = format && !T.some(complet) && !nus.some((x) => complet(x)), votes = { ",": 0, ".": 0 }, etat = { essais: 0 }, N = {}, noter = (k, b, x) => { (N[k] ??= []).push({ b, ...x }); if (b) b.doute = true; };
  for (const x of nus) if (complet(x)) for (const k in x.ctl) if (!(k in fin.ctl)) fin.ctl[k] = x.ctl[k]; // les totaux écrits sous un tableau

  let B = [], totaux = [];
  for (const x of T) for (const [i, r] of x.rangs.entries()) {
    const iM = x.R.findIndex((y) => y.r === "monnaie"), dernier = coupee && x === fin && i === x.rangs.length - 1; if (dernier && x.format && r.C.length < x.R.length && !(r.C.length > iM && deviseDe(cellule(r.C[iM])))) { noter("tronquee", null, { nom: nomPropre(r.C[1], noms) }); continue; }
    const { C, doute } = aligner(r.C, x.R, x.sep, etat), lu = (k) => { const L = x.R.map((y, j) => [y, C[j] || ""]).filter(([y, c]) => y.r === k && c && !vide(cellule(c))); return L.find(([y]) => y.dev === "EUR") || L[0] || null; }, mot = (k) => cellule(lu(k)?.[1] || ""), num = (k) => { const y = lu(k), n = y ? nombre(y[1]) : null; if (n && !n.illisible && !n.dev && y[0].dev) n.dev = y[0].dev; return n; };
    const codes = x.R.map((y, j) => (y.r === "code" ? cellule(C[j] || "") : "")).filter((c) => c && !vide(c)).join(" "), dit = mot("type"), total = /^(?:sous )?total(?: (?:general|brut|net|des? \w+|du \w+|pea|cto|patrimoine))*$/; if (total.test(plat(mot("nom") || mot("compte"))) || total.test(plat(dit))) { totaux.push({ x, n: num("valeur") }); continue; }
    const b = { table: x, mot: dit, type: typeDe(dit), nom0: mot("nom") || mot("compte"), compte: nomPropre(lu("compte")?.[1], noms), etab: banque(lu("etablissement")?.[1], noms), q: num("quantite"), p: num("prix"), pa: num("prix_achat"), v: num("valeur"), cout: num("cout"), taux: num("taux"), m: mot("monnaie") }; if (doute) noter("decale", b, {});
    let titreType = null; if (!dit && x.titre) { titreType = typeDe(x.titre); if (titreType === "dette" || /\b(?:dettes?|credits?|emprunts?|passif)\b/.test(plat(x.titre)) || x.R.some((y) => y.reste)) b.type = "dette"; else if (["crypto", "scpi", "crowdfunding"].includes(titreType)) b.type = titreType; }
    const cherche = `${codes} ${b.nom0}`.toUpperCase(); let isin = cherche.match(ISIN)?.[0] || null; b.nom = nomPropre(lu("nom")?.[1] || lu("compte")?.[1], noms, 60, !!isin || ["action", "etf", "fonds", "obligation", "scpi", "crypto"].includes(b.type)); if (isin && !isinJuste(isin)) { noter("isin", b, {}); isin = null; }
    b.isin = isin; b.symbole = codes.toUpperCase().replace(ISIN, " ").trim().match(/^\(?([A-Z0-9][A-Z0-9.-]{0,14}?)(?:-(?:EUR|USD))?\)?(?:\s*[(/:].*)?$/)?.[1] || null; if (b.symbole && /\d{5,}/.test(b.symbole)) b.symbole = null;
    b.env = envDe(mot("enveloppe")) || (/^autre/i.test(mot("enveloppe")) ? null : envDe(b.compte)) || (dit ? null : envDe(x.titre)); const mb = plat(mot("membre")), ch = mb.match(/\d/g); b.membre = /commun|joint|tous|deux/.test(mb) || ch?.length > 1 ? "commun" : ch ? +ch[0] || null : null;
    for (const k of ["q", "p", "pa", "v", "cout", "taux"]) { const n = b[k]; if (!n) continue; if (n.illisible) { if (k !== "taux") noter("illisible", b, { texte: n.texte }); b[k] = null; } else if (n.sep) votes[n.sep]++; }
    if (!b.nom && !b.isin && !b.v && !b.q) { if (r.C.length > 1) noter("perdue", null, { nom: "" }); continue; } if (r.C.length < 4 && x.format && !b.v && !b.q) { if (!x.rangs.slice(i + 1).some((y) => plat(y.C[1]).startsWith(plat(r.C[1])))) noter("tronquee", null, { nom: b.nom }); continue; }
    if (b.type === "dette") b.dette = true; B.push(b);
  }
  if (!B.length) return echec(coupee ? "coupee" : "hors-sujet");

  // Ce que Finary annonce : le dernier bloc parle pour tout, sauf si chaque bloc a ses propres totaux.
  const C = T.filter((x) => x.rangs.length), ctl = (k) => { const L = C.map((x) => x.ctl[k]).filter((n) => n && (!n.dev || n.dev === "EUR")).map((n) => selon(n, votes)).filter((v) => v !== null); return L; };
  const A = ctl("lignes"), annoncees = !A.length ? null : A.length > 1 && A.at(-1) !== B.length ? A.reduce((s, v) => s + v, 0) : A.at(-1), somme = (k) => { const L = [...new Set(ctl(k).map((v) => Math.abs(entier(v))))]; return !L.length ? null : A.length > 1 && A.at(-1) === B.length ? L.at(-1) : L.reduce((s, v) => s + v, 0); };
  let avoirsDits = somme("avoirs"); const dettesDites = somme("dettes"); if (avoirsDits === null && C.length === 1 && totaux.length === 1 && totaux[0].n?.v && totaux[0].n.alt === null && !B.some((b) => b.dette)) avoirsDits = entier(totaux[0].n.v);
  trancher(B, votes, { avoirs: avoirsDits, dettes: dettesDites }, noter);

  // Deux lignes en tout point identiques : une répétition, sauf si le compte annoncé dit le contraire.
  let lues = B.length; const vus = new Map(), doubles = []; for (const b of B) { const k = JSON.stringify([b.mot, b.nom, b.isin, b.symbole, b.compte, b.etab, b.env, b.membre, b.q?.v, b.p?.v, b.pa?.v, b.v?.v, b.m]); if (vus.has(k)) doubles.push(b); else vus.set(k, b); }
  if (doubles.length) { const s = (L) => L.reduce((x, b) => x + (b.dette || !b.v ? 0 : entier(b.v.v)), 0), sans = B.filter((b) => !doubles.includes(b)), vrai = annoncees === B.length && !(avoirsDits !== null && pareil(s(sans), avoirsDits) && !pareil(s(B), avoirsDits)); for (const b of doubles) noter(vrai ? "jumelle" : "double", vrai ? b : null, { nom: b.nom }); if (!vrai) { B = sans; lues = B.length; } }
  // Un compte écrit en plus de ses lignes : son total ferait doublon.
  for (const b of [...B]) if (!b.q && b.v && !b.dette && !b.isin) {
    const n = plat(b.nom), G = B.filter((y) => y !== b && !y.dette && y.v && n && (plat(y.compte) === n || plat(y.compte) === plat(b.compte) && b.type === "contrat" || (y.table !== b.table && plat(y.table.titre).includes(n))) && (!b.etab || !y.etab || plat(b.etab) === plat(y.etab)) && y.membre === b.membre), s = G.reduce((x, y) => x + y.v.v, 0);
    if (G.length && (b.type === "contrat" || b.type === "compte" || !b.type) && (G.length > 1 || b.type === "contrat" || (b.env && b.env !== "livret"))) { if (proche(s, b.v.v)) { B = B.filter((y) => y !== b); noter("compte", null, { nom: b.nom }); } else noter("mixte", b, {}); }
  }

  let lignes = []; const mettre = (l, b) => lignes.push({ ...l, b });
  for (const b of B) {
    const M = b.m ? deviseDe(b.m)?.slice(0, 3) || (/^[A-Z]{3,5}$/.test(b.m.toUpperCase()) ? b.m.toUpperCase() : null) : null, m = M && M === b.symbole ? null : M, dev = (n) => n?.dev || m || null, borne = (n, max) => { if (n && Math.abs(n.v) > max) { noter("geant", b, {}); return null; } return n; };
    b.v = borne(b.v, MAX_VALEUR); b.p = borne(b.p, MAX_VALEUR); b.pa = borne(b.pa, MAX_VALEUR); b.cout = borne(b.cout, MAX_VALEUR); b.q = borne(b.q, MAX_QUANTITE); if ([b.v, b.p, b.pa, b.q].some((n) => n?.approx)) noter("arrondi", b, {});
    if (b.p?.pct) b.p = null; if (b.pa?.pct) b.pa = null; if (b.v?.pct) { b.v = null; noter("illisible", b, { texte: "%" }); } for (const k of ["p", "pa"]) if (b[k]?.v === 0) b[k] = null; if (b.q?.v === 0) { if (!b.v?.v) { noter("soldee", null, { nom: b.nom }); continue; } b.q = null; }
    if (b.q?.v > 0 && b.v?.v === 0) b.v = null; // des parts qui valent 0 : la valeur manque
    const rang = ranger({ ...b, q: b.q?.v > 0, seul: !b.q && !b.isin }); if (rang.type) b.dette = true; const c = rang.classe ? classeDe({ classe: rang.classe }) : null, dette = b.dette || !!c?.dette;
    if (!dette && rang.classe === "compte-courant" && b.v?.v < 0) b.rouge = true; else if (!dette && [b.q, b.v, b.p].some((n) => n?.v < 0)) { noter("negatif", null, { nom: b.nom }); continue; }
    // La monnaie : celle de la valeur d'abord. Un prix dans une autre monnaie n'est jamais gardé comme des euros.
    let q = b.q?.v ?? null, px = b.p?.v ?? null, pa = b.pa?.v ?? null, v = b.v?.v ?? null, cout = b.cout?.v ?? null, D = dev(v !== null ? b.v : px !== null ? b.p : null) ?? dev(b.p); const autre = (n) => n && dev(n) && dev(n) !== (D || "EUR");
    if (v !== null && D && D !== "EUR" && q && px !== null && dev(b.p) === "EUR") { D = "EUR"; v = null; } if (autre(b.p) && px !== null) { px = null; noter("prix", b, {}); } if (autre(b.pa) && pa !== null) { pa = null; if (!N.prix?.some((x) => x.b === b)) noter("prix", b, {}); } if (autre(b.cout)) cout = null;
    if (!D && (v !== null || px !== null)) noter("monnaie", null, { nom: b.nom });
    if (dette || (!enParts(rang.classe) && !(c.contrat && ["fonds", "action", "etf", "obligation"].includes(b.type) && b.q?.v > 0))) { if (v === null && q !== null && px !== null) v = q * px; if (cout === null && pa !== null) cout = q ? q * pa : pa; q = px = pa = null; }
    if (q === null) { if (cout === null && pa !== null) cout = pa; if (v === null && px !== null) { v = px; } px = pa = null; }
    if (q && px !== null && v !== null && !proche(q * px, v)) { if (["obligations", null].includes(rang.classe) && proche((q * px) / 100, v)) { pa = pa === null ? null : pa / 100; px = v / q; } else { px = v / q; noter("produit", b, {}); } } if (q && px === null && v !== null) px = v / q; if (v === null && q && px !== null) v = q * px;
    if (q >= 3 && pa !== null && px && c?.groupe !== "crypto" && pa / px > 5) { const u = pa / q / px; if (pa / px > 20 && u > 0.05 && u < 20) pa = null; noter("achat", b, { vide: pa === null }); } if (q && pa === null && cout !== null && cout > 0) pa = cout / q; if (pa !== null && pa < 0) pa = null; if (cout !== null && cout <= 0) cout = null;
    if (q && v !== null && v > MAX_VALEUR) { noter("geant", b, {}); v = px = null; }
    if (dette && v !== null) v = Math.abs(v); const tx = b.taux && !b.taux.dev && b.taux.v > 0 && b.taux.v <= 30 && c && (dette || ["disponible", "assurance", "projets"].includes(c.groupe)) ? +(b.taux.alt === null ? b.taux.v : Math.min(b.taux.v, b.taux.alt)).toFixed(3) : null, titre = rang.classe === "especes-titres" ? { pea: "Espèces PEA", cto: "Espèces compte-titres", per: "Espèces PER", "assurance-vie": "Espèces assurance vie" }[rang.enveloppe] : null;
    // Le même jeton doit garder le même nom d'une fois sur l'autre, sinon il serait ajouté en double.
    const jeton = { bitcoin: ["Bitcoin", /^(?:btc|xbt|bitcoin btc|btc bitcoin)$/], ethereum: ["Ethereum", /^(?:eth|ether|ethereum eth|eth ethereum)$/] }[rang.classe]; if (jeton?.[1].test(plat(b.nom))) b.nom = jeton[0];
    const l = { nom: (titre && (!b.nom || /^(?:especes?|liquidites?|cash|fiat)$/.test(plat(b.nom))) ? titre : b.nom) || (c && !b.isin ? c.nom : ""), isin: b.isin, symbole: b.symbole, quantite: q, prix: q && px !== null ? uniq(px) : null, prixAchat: q && pa !== null ? uniq(pa) : null, valeur: v === null ? null : b.rouge ? 0 : entier(v), cout: dette ? null : q && pa !== null ? entier(q * pa) : q || cout === null ? null : entier(cout), devise: D, classe: rang.classe, famille: b.type || null, enveloppe: dette ? null : rang.enveloppe, plateforme: b.etab, taux: tx, date: null, compte: b.compte, membre: b.membre };
    if (l.valeur === null && !l.quantite && !b.doute) noter("montant", b, {}); if (l.valeur === 0 && !b.rouge && c && !["disponible", "dettes"].includes(c.groupe) && l.classe !== "especes-titres") noter("zero", b, {}); mettre(l, b);
    if (b.rouge) { mettre({ ...l, nom: `Découvert ${l.nom}`.slice(0, 60), classe: "decouvert", famille: "dette", enveloppe: null, valeur: Math.abs(entier(v)), taux: null }, b); noter("rouge", null, { nom: l.nom }); }
  }

  const change = convertir(lignes, C.flatMap((x) => x.ctl.euros || []).map((x) => ({ ...x, compte: plat(nomPropre(x.compte, noms)), etab: plat(banque(x.etab, noms)) })), votes);

  // Le même titre au même endroit, en plusieurs lignes : on additionne, au prix moyen. Deux comptes du même nom : le nom du compte les distingue.
  const ou = (l) => [l.enveloppe, plat(l.plateforme), l.membre, l.devise, l.classe].join("|"), G = new Map(); for (const l of lignes) if (l.quantite && (l.isin || (l.symbole && l.famille === "crypto"))) { const k = `${l.isin || l.symbole}|${ou(l)}`; (G.get(k) || G.set(k, []).get(k)).push(l); }
  for (const X of G.values()) if (X.length > 1) { const qt = X.reduce((s, l) => s + l.quantite, 0), moyen = (k) => (X.some((l) => l[k] === null) ? null : Math.round((X.reduce((s, l) => s + l[k] * l.quantite, 0) / qt) * 1e8) / 1e8), plus = (k) => (X.some((l) => l[k] === null) ? null : X.reduce((s, l) => s + l[k], 0)); Object.assign(X[0], { prix: moyen("prix"), prixAchat: moyen("prixAchat"), valeur: plus("valeur"), cout: plus("cout"), quantite: +qt.toPrecision(15) }); noter("somme", null, { nom: X[0].nom || X[0].isin }); lignes = lignes.filter((l) => l === X[0] || !X.includes(l)); }
  const lieu = (l) => [l.enveloppe, plat(l.plateforme), l.membre].join("|"), memes = (cle) => { const H = new Map(); for (const l of lignes) if (!l.isin) { const k = cle(l); (H.get(k) || H.set(k, []).get(k)).push(l); } return [...H.values()].filter((X) => X.length > 1); };
  for (const l of lignes) if (l.classe === "especes-titres" && l.devise && l.devise !== "EUR") l.nom = `${l.nom} (${l.devise})`.slice(0, 60);
  // Les espèces d'un même portefeuille ne font qu'une ligne : rien ne les distinguerait la fois suivante.
  for (const X of memes((l) => (l.classe === "especes-titres" && l.valeur !== null ? `${lieu(l)}|${l.devise}` : l))) { X[0].valeur = X.reduce((s, l) => s + l.valeur, 0); X[0].nom = (X.find((l) => !l.converti) || X[0]).nom; lignes = lignes.filter((l) => l === X[0] || !X.includes(l)); }
  for (const X of memes((l) => (l.classe === "especes-titres" || !plat(l.nom) ? l : `${plat(l.nom)}|${lieu(l)}`))) {
    if (new Set(X.map((l) => plat(l.compte))).size === X.length) for (const l of X) if (l.compte && plat(l.compte) !== plat(l.nom)) l.nom = (plat(l.compte).startsWith(`${plat(l.nom)} `) ? l.compte : `${l.nom} (${l.compte})`).slice(0, 60);
    if (new Set(X.map((l) => plat(l.nom))).size < X.length) { const deja = new Set(lignes.map((l) => plat(l.nom))), nom = X[0].nom; let k = 2; for (const l of X.slice(1)) { while (deja.has(plat(`${nom} ${k}`))) k++; l.nom = `${nom.slice(0, 55)} ${k++}`; } noter("numero", null, { nom }); }
  }

  // Les dates, puis le contrôle : ce que Finary annonce, ce que je lis.
  const dates = T.map((x) => x.date).filter(Boolean).sort(); let date = dates.at(-1) || null; const futur = !!date && date > jour; if (futur) date = jour; const vieux = date ? Math.round((Date.parse(jour) - Date.parse(date)) / 864e5) : 0; for (const l of lignes) l.date = date;
  const euros = (l) => (!l.devise || l.devise === "EUR") && l.valeur !== null, dette = (l) => !!l.classe && !!classeDe({ classe: l.classe }).dette, total = (f) => lignes.reduce((s, l) => s + (euros(l) && f(l) ? l.valeur : 0), 0), avoirsLus = total((l) => !dette(l)), dettesLues = total(dette), sans = lignes.filter((l) => !euros(l) && !(l.devise && l.devise !== "EUR"));
  // Une case vide veut dire que Finary n'a pas de valeur : son total ne la compte pas, elle n'excuse donc aucun écart. Seule une autre monnaie en explique un, et dans une limite crédible.
  const large = C.some((x) => x.ctl.avoirs?.approx || x.ctl.dettes?.approx), etr = lignes.filter((l) => l.devise && l.devise !== "EUR"), credible = (f) => { const X = etr.filter((l) => l.valeur > 0 && dette(l) === f), s = (k) => X.reduce((t, l) => t + l.valeur * (COURS[l.devise]?.[k] ?? 0), 0); return X.length ? { bas: s(0), haut: X.every((l) => COURS[l.devise]) ? s(1) : Infinity } : null; };
  // true : juste. "sans" : le total ne compte pas les lignes en autre monnaie. "cours" : l'écart ressemble aux lignes en autre monnaie. "peu" : moins de 0,2 % de ce qui est coté, un cours bouge pendant la lecture. false : ça ne colle pas. null : pas de total.
  const ecart = (dit, lu, f) => { if (dit === null) return f && !lu ? true : null; const x = credible(f), gap = dit - lu; if (large ? pareil(lu, dit, true) : Math.abs(gap) <= 100) return x ? "sans" : true; if (x) return gap >= x.bas - 100 && gap <= x.haut + 100 ? "cours" : false; return Math.abs(gap) <= total((l) => l.quantite > 0 && dette(l) === f) * 0.002 ? "peu" : false; }, a = ecart(avoirsDits, avoirsLus, false), d = ecart(dettesDites, dettesLues, true), n = annoncees === null ? null : annoncees === lues, ad = a === true && d === true;
  const perdues = (N.tronquee?.length || 0) + (N.perdue?.length || 0), manque = saut || (annoncees !== null && annoncees > lues && !ad) || trop, juste = a === false || d === false || change.faux.length || (n === false && !ad) || coupee ? false : ad && n && !perdues && !trop && !change.comptes.length && !N.produit ? true : null, dire = (k, f) => { if (N[k]) avis.push(f(N[k].map((x) => (x.b ? x.b.nom || x.b.isin : x.nom)), N[k])); }, s = (L, x = "s") => (L.length > 1 ? x : "");

  const tete = []; if (coupee) tete.push("La réponse s’arrête au milieu. Dis « continue » à ton IA, puis colle la suite sous ce qui est déjà là.");
  if (trop) tete.push("Il y a trop de lignes pour moi : je m’arrête aux premières."); else if (!coupee && (saut || (n === false && annoncees > lues && !ad))) tete.push(`${n === false ? `Ton IA annonce ${annoncees} lignes, j’en lis ${lues}.` : "Ton IA a sauté des lignes."} Demande-lui de tout redonner, sans rien résumer.`); else if (!coupee && n === false) tete.push(`Ton IA annonce ${annoncees} ligne${annoncees > 1 ? "s" : ""}, j’en lis ${lues}.${ad ? " Les totaux tombent juste." : " Compare avec ton appli Finary."}`);
  for (const [r, dit, lu, mot, f] of [[a, avoirsDits, avoirsLus, "d’avoirs", false], [d, dettesDites, dettesLues, "de dettes", true]]) if (r !== true && dit !== null && !coupee) {
    const r = f ? d : a, gap = lu - dit, trouve = gap > 0 ? lignes.find((l) => dette(l) === f && euros(l) && Math.abs(l.valeur - gap) <= 100) : null, X = sans.filter((l) => dette(l) === f), ambigus = B.filter((b) => b.doute && !!b.dette === f && !X.some((l) => l.b === b)).map((b) => b.nom), M = etr.filter((l) => dette(l) === f && l.valeur > 0), E = M.map((l) => l.nom || l.isin), une = new Set(M.map((l) => l.devise)).size === 1 && gap < 0 ? ` (1 ${M[0].devise} = ${cours(-gap / M.reduce((t, l) => t + l.valeur, 0))} €)` : "";
    if (r === "sans") tete.push(`Le total donné (${eur(dit)} ${mot}) ne compte pas tes lignes dans une autre monnaie : ${cite(E)}. Compare avec ton appli Finary.`);
    else tete.push(`Finary affiche ${eur(dit)} ${mot}, je lis ${eur(lu)}${E.length ? " en euros" : ""} : ${eur(Math.abs(gap))} ${gap > 0 ? "de trop" : "de moins"}. ${r === "cours" ? `C’est à peu près ce que valent tes lignes dans une autre monnaie${une} : ${cite(E)}.` : r === "peu" ? "C’est peu : un cours a pu bouger pendant la lecture." : trouve ? `C’est justement le montant de ${cite([trouve.nom])}.` : X.length && gap < 0 ? `Ça vient peut-être de ${cite(X.map((l) => l.nom || l.isin))}, sans valeur dans la réponse.` : E.length && gap < 0 ? "Tes lignes dans une autre monnaie n’expliquent pas tout : il manque sans doute une ligne, ou un montant est faux." : ambigus.length ? `Regarde d’abord ${cite(ambigus)}.` : "Un bien partagé ou une ligne oubliée peut l’expliquer. Compare avec ton appli Finary."}`);
  }
  const taux = Object.entries(change.cours).map(([m, c]) => `1 ${m} = ${cours(c)} €`).join(", ");
  if (change.comptes.length) tete.push(`J’ai mis en euros ${cite(lignes.filter((l) => l.converti).map((l) => l.nom || l.isin))} avec le total de ${cite(change.comptes)} dans Finary : ${taux}. Si ce cours te semble faux, une ligne manque ou un montant est faux dans ${change.comptes.length > 1 ? "ces comptes" : "ce compte"}. Leur prix d’achat reste à noter.`);
  if (change.faux.length) tete.push(`${cite(change.faux)} : le total donné par Finary ne colle pas avec les lignes. Il en manque peut-être une.`);
  if (!coupee && avoirsDits === null) tete.push("Ton IA n’a pas donné le total de Finary : je ne peux pas vérifier que tout y est. Compare avec ton appli Finary.");
  dire("tronquee", (L) => `${L.length > 1 ? "Des lignes sont coupées" : L[0] ? `La ligne ${cite(L)} est coupée` : "Une ligne est coupée"} : je ${L.length > 1 ? "les ai laissées" : "l’ai laissée"} de côté.`); dire("perdue", (L) => (L.length > 1 ? `${L.length} lignes n’ont pas pu être lues.` : "Une ligne n’a pas pu être lue."));
  if (etr.length) { const E = etr.filter((l) => l.quantite); avis.push(`${cite(etr.map((l) => l.nom || l.isin))} : montant${s(etr)} dans une autre monnaie, pas compté${s(etr)} en euros.${E.length ? " Je garde la quantité, tu mettras le prix en euros." : ""}`); }
  if (N.ambigu) for (const x of N.ambigu.slice(0, 4)) avis.push(x.lu === null ? `${cite([x.b.nom])} : « ${x.texte} » peut se lire de deux façons. Je l’ai laissé vide, à toi de le noter.` : `${cite([x.b.nom])} : « ${x.texte} » peut se lire de deux façons. J’ai compris ${x.lu.toLocaleString("fr-FR", { maximumFractionDigits: 3 })}, vérifie.`); if (N.ambigu?.length > 4) avis.push(`Et ${N.ambigu.length - 4} autre${N.ambigu.length > 5 ? "s" : ""} nombre${N.ambigu.length > 5 ? "s" : ""} à vérifier.`);
  dire("produit", (L) => `${cite(L)} : quantité × prix ne donne pas la valeur écrite. J’ai gardé la valeur, vérifie.`); dire("decale", (L) => `${cite(L)} : les colonnes sont décalées dans la réponse. Vérifie les chiffres.`); dire("illisible", (L, X) => `${cite(L)} : je n’arrive pas à lire « ${X[0].texte} ». Je l’ai laissé vide.`);
  dire("negatif", (L) => `${cite(L)} : montant négatif. Je ne ${L.length > 1 ? "les ai pas pris" : "l’ai pas pris"}.`); dire("geant", (L) => `${cite(L)} : montant trop grand pour être vrai. Je l’ai laissé vide.`); dire("rouge", (L) => `${cite(L)} est dans le rouge : je le note à 0 € et j’ajoute un découvert.`);
  dire("montant", (L) => `${cite(L)} : ton IA n’a donné ni montant, ni quantité.`); dire("zero", (L) => `${cite(L)} : la réponse dit 0 €. Vérifie que c’est vrai.`); dire("prix", (L) => `${cite(L)} : prix dans une autre monnaie. J’ai pris la valeur en euros, le prix d’achat est à vérifier.`);
  dire("achat", (L, X) => `${cite(L)} : le prix d’achat est très loin du prix du jour. ${X.some((x) => x.vide) ? "C’est sans doute le total payé : je l’ai laissé vide." : "Vérifie-le."}`); dire("isin", (L) => `${cite(L)} : le code ISIN semble mal recopié, je ne l’ai pas gardé.`); dire("arrondi", (L) => `${cite(L)} : montant arrondi par ton IA. Mets le chiffre exact si tu l’as.`);
  dire("double", (L) => `${cite(L)} : écrit deux fois, compté une seule.`); dire("jumelle", (L) => `${cite(L)} : deux lignes identiques. Si c’est une répétition, enlèves-en une.`); dire("compte", (L) => `${cite(L)} est le total de ses propres lignes : je ne le compte pas deux fois.`); dire("mixte", (L) => `${cite(L)} : la réponse donne un montant global et ses lignes. Garde l’un ou l’autre.`); dire("somme", (L) => `${cite(L)} : plusieurs lignes au même endroit, additionnées.`); dire("numero", (L) => `${cite(L)} : plusieurs lignes portent ce nom, je les numérote. Tu pourras les renommer.`); dire("soldee", (L) => `${cite(L)} : plus rien dessus, je ne ${L.length > 1 ? "les ajoute" : "l’ajoute"} pas.`);
  dire("monnaie", (L) => (L.length > 3 ? `${L.length} lignes ne disent pas leur monnaie : je compte en euros.` : `${cite(L)} : monnaie non précisée, je compte en euros.`));
  const anciens = [...new Set(C.flatMap((x) => x.ctl.anciens || []).flatMap((x) => String(x).split(",")).map((x) => nomPropre(x, noms, 40)).filter(Boolean))]; if (anciens.length) avis.push(`Finary ne met plus à jour ${cite(anciens)}. Ces montants peuvent être anciens.`); if (vieux > 7) avis.push(`Cette réponse a été préparée le ${date.split("-").reverse().join("/")}. Redemande-la pour des chiffres à jour.`); if (futur && dates.at(-1) > jourDe(Date.parse(`${jour}T12:00:00`) + 864e5)) avis.push("La réponse porte une date dans le futur : je compte à aujourd’hui.");

  const douteuses = lignes.flatMap((l, i) => (l.b.doute || !euros(l) ? [i] : [])), cas = coupee ? "coupee" : manque ? "incomplete" : "lue", D = new Set(lignes.map((l) => l.devise));
  return { ok: true, cas, erreur: "", lignes: lignes.map(({ b, converti, ...l }) => l), date, liquidites: null, avis: [...tete, ...new Set(avis)], controle: { annoncees, lues, avoirsDits, avoirsLus, dettesDites, dettesLues, juste, contredites: [...new Set((N.produit || []).map((x) => x.b.nom || x.b.isin))] }, membres: [...new Set(lignes.map((l) => l.membre).filter((x) => typeof x === "number"))].sort(), douteuses, verifie: juste, devise: D.size === 1 ? [...D][0] : null, banque: null };
}
