// « Je vais ajouter Nvidia », « ajoute 2 Tesla à 300 € sur mon PEA », « j'ai vendu une Nvidia 50 € que j'avais payée 200 € ».
// titre(phrase, E) -> { actions } ou null : la phrase demande d'ajouter une action, un ETF ou une crypto au patrimoine.
// repondreTitre(q, phrase) -> { args } ou null : ce que la personne répond à une question de ajout.js, avec ses mots. Une réponse peut en dire plus que la question.
// Dans le doute, null : la suite du cerveau s'en occupe.
import { jetons, precisions } from "./comprendre.js";
import { quantites, quand } from "./placements.js";
import { trouverActifs } from "./actions.js";
import { nommes, connu } from "./titres-connus.js";
import { bien, nu, propre, reconnaitre } from "./mots.js";
import { aParts } from "../calculs/mouvements.js";
import { parcours, auj } from "../etat.js";

const VERBE = "r?ajoute[rsz]?|rajoute[rsz]?|ajoutes? moi|mets?|mettre|mettez|note[rsz]?|enregistre[rsz]?|saisi[rst]?|saisissez|cree[rsz]?|inscris|inscrire|rentre[rsz]?|integre[rsz]?|renseigne[rsz]?|insere[rsz]?";
const AJOUT = new RegExp(`^(?:(?:ok|bon|alors|et|puis|maintenant|aussi|stp|dis|tu peux|peux tu|est ce que tu peux|il faut|faut|faudrait|je (?:vais|veux|voudrais|souhaite|dois|viens)|j aimerais|on (?:va|veut)|comment(?: est ce que| on fait pour| faire pour)?|je peux|on peut|pour|j|je|on) )*(?:m |me |t |te |d |de )?(?:${VERBE})(?: moi| nous| donc| aussi)*(?= |$)`);
const POSSEDE = /^(?:(?:et|aussi|alors|bon|ben|en fait|au fait|deja|moi) )*(?:j ai|je possede|je detiens|on a|on possede|nous avons|il (?:me |te |nous )?manque|il y a|t as oublie|tu as oublie|j ai oublie|j ai aussi|je n ai pas mis)(?: aussi| deja| encore| de noter| d ajouter)*(?= |$)/;
const DEJA = /^(?:(?:et|aussi|deja|encore) )*x[mn]\d+x (?!euros?\b)(?:[a-z0-9]+ ){1,5}?(?:achetee?s|payee?s|prises?)(?= |$)/; // « 15 Airbus achetées 172 » : ce qu'elle a, sans « j'ai »
const INDICE = /\b(?:actions?|titres?|bourse|pea|cto|compte titres?|assurance vie|patrimoine|portefeuille|investi\w*|placements?|dividendes?|crypto(?:s|monnaies?)?|etfs?|trackers?|parts?)\b/;
// Une demande d'avis, de cours ou d'explication n'ajoute rien.
const AVIS = /\b(?:conseil\w*|dois je|devrais|devrait|faut il|bonne idee|vaut (?:il |elle )?(?:le coup|la peine)|tu (?:en )?penses|penses tu|que penses|qu en penses|ton avis|risque\w*|c est quoi|ca veut dire|pourquoi|explique\w*|analyse\w*|prevision\w*|va monter|va baisser|monter|baisser|cours d|quel (?:est )?(?:le )?(?:cours|prix)|combien (?:vaut|coute|ca)|interessant|rentable|supprime\w*|enleve\w*|retire\w*|efface\w*|modifi\w*|change\w*|corrige\w*|alerte\w*|rappel\w*|simule\w*|si j|si je|imagine\w*|compare\w*)\b/;
const MENSUEL = /\b(?:abonnements?|par mois|tous les mois|chaque mois|mensuel\w*|forfait|charges?|facture|courses?|depenses?|budget|loyer|credit|leasing|mensualites?|essence|revenus?|salaire)\b/;
const VENDU = /\b(?:re)?(?:vendu\w*|vends|vendre|cede\w*|liquide\w*|solde\w*)\b/, ACHETE = /\b(?:re)?(?:achete\w*|achat|paye\w*|pris\w*|coute|investi\w*)\b/;
const ENVELOPPES = [[/\b(?:pea|ope|pe a|p e a|peha|pea pme|plan (?:d )?epargne (?:en )?actions?)\b/, "pea"], [/\b(?:compte(?: |s )?titres?(?: ordinaires?)?|cto|c t o)\b/, "cto"], [/\bassurances? vie\b/, "assurance-vie"], [/\bper\b|\bplan (?:d )?epargne retraite\b/, "per"]];
export const PLATEFORMES = [["trade republic", "Trade Republic"], ["boursobank", "BoursoBank"], ["boursorama", "BoursoBank"], ["bourse direct", "Bourse Direct"], ["fortuneo", "Fortuneo"], ["saxo", "Saxo"], ["degiro", "Degiro"], ["xtb", "XTB"], ["revolut", "Revolut"], ["etoro", "eToro"], ["interactive brokers", "Interactive Brokers"], ["bforbank", "BforBank"], ["easybourse", "EasyBourse"], ["hello bank", "Hello bank!"], ["credit agricole", "Crédit Agricole"], ["credit mutuel", "Crédit Mutuel"], ["caisse d epargne", "Caisse d’Épargne"], ["banque populaire", "Banque Populaire"], ["societe generale", "Société Générale"], ["bnp", "BNP Paribas"], ["lcl", "LCL"], ["cic", "CIC"], ["banque postale", "La Banque Postale"], ["n26", "N26"], ["linxea", "Linxea"], ["yomoni", "Yomoni"], ["binance", "Binance"], ["bitpanda", "Bitpanda"], ["kraken", "Kraken"], ["coinhouse", "Coinhouse"], ["bitvavo", "Bitvavo"], ["bitstack", "Bitstack"], ["ledger", "Ledger"]];
const est = (v) => v !== null && v !== undefined, env = (s) => ENVELOPPES.find(([r]) => r.test(s))?.[1] || null;
// « chez Trade Republic », « sur Degiro » : le courtier, jamais le titre. « BNP » après « chez » est la banque, pas l'action.
let CONNUS = null;
/** Les mots d'un courtier connu dans cette phrase, déjà sans accents : ["trade", "republic"], ou []. */
export const motsCourtier = (s) => (CONNUS ??= new RegExp(`\\b(?:${PLATEFORMES.map(([k]) => k).join("|")})\\b`)).exec(s)?.[0].split(" ") || [];
export function courtier(s, seul = false) { for (const [k, nom] of PLATEFORMES) { const m = new RegExp(seul ? `\\b${k}\\b` : `\\b(?:chez|sur|dans|via|avec|depuis|de chez)(?: (?:mon|ma|le|la|l|compte|appli))* ${k}\\b|\\b(?:pea|cto|compte titres?) (?:de |du |chez )?(?:la |le )?${k}\\b`).exec(s); if (m) return { nom, dit: m[0], cle: k }; } return null; }
const plat = (t) => t.s.replace(/[^a-z0-9]+/g, " ").trim();
// Ce qui a été payé, ce qui a été vendu : deux morceaux de la même phrase, chacun avec ses nombres.
function sommes(s, R) { const q = quantites(s, R); return { ...(est(q.quantite) ? { quantite: q.quantite } : {}), ...(est(q.prix) ? { prix: q.prix } : {}), ...(est(q.montant) ? { montant: q.montant } : {}), ...(est(q.part) ? { part: q.part } : {}), ...(est(q.frais) ? { frais: q.frais } : {}), ...(q.flou && est(q.quantite) ? { flou: true } : {}) }; }
const VAUT = /\b(?:qui |et |elles? |ils? |ca |mais |maintenant |aujourd hui |actuellement )*(?:valent|vaut|cotent?|valait) (?:aujourd hui |maintenant |actuellement |desormais |environ |a peu pres )*x[mn](\d+)x(?: euros?)?( piece| chacune?| l action| la part| l unite| par action)?(?: maintenant| aujourd hui| actuellement)?/;
const TOUT = /\b(?:en tout|au total|le tout|la totalite|l ensemble|pour x[mn]\d+x)\b/;
function histoire(s0, R) {
  const m = VAUT.exec(s0), h = passe(m ? s0.replace(m[0], " ") : s0, R); if (!m) return h; const x = R[+m[1]], v = x.centimes ?? Math.round(x.valeur * 100), n = h.quantite, u = est(h.prix) ? h.prix : est(h.montant) && n ? h.montant / n : null; // « elles valent 550 » : une action ou toutes, le prix d'achat tranche
  if (!est(h.prix) && n > 1 && !m[2] && est(h.montant) && !TOUT.test(s0) && v / h.montant < 5 && h.montant / v < 5) return { ...h, flou: true, valeur: v, pareil: true }; // « 15 à 172, elles valent 231 » : les deux au prix d'une action, ou les deux en tout
  return { ...h, ...(n && (m[2] || (u && Math.abs(Math.log(v / u)) < Math.abs(Math.log(v / (u * n))))) ? { cours: v } : { valeur: v }) };
}
function passe(s, R) {
  const v = VENDU.exec(s), rien = /\b(?:rien|pas|jamais|aucune?)\b[^.]{0,12}\b(?:re)?vendu\w*|\b(?:tout|toutes) garde\w*|\b(?:j ai|je les ai) (?:tout |toujours )?garde\w*/.test(s); if (rien) return { ...sommes(v ? s.replace(/\b(?:et |mais )?(?:je |j )?(?:n )?(?:en |y )*(?:ai |a )?(?:rien|pas|jamais|aucune?)\b.{0,14}\b(?:re)?vendu\w*/, " ") : s, R), vendu: "non" }; if (!v) return sommes(s, R);
  const a = [...s.matchAll(new RegExp(ACHETE.source, "g"))].find((m) => m.index > v.index)?.index ?? null, relie = a === null ? -1 : Math.max(s.slice(0, a).lastIndexOf(" que "), s.slice(0, a).lastIndexOf(" alors "), s.slice(0, a).lastIndexOf(" et "), s.slice(0, a).lastIndexOf(" mais "), v.index), coupe = a !== null && relie > v.index ? relie : null;
  const vente = s.slice(v.index, coupe ?? s.length), achat = `${s.slice(0, v.index)} ${coupe === null ? "" : s.slice(coupe)}`, V = sommes(vente, R), A = sommes(achat, R), tout = /\b(?:tout\w*|toutes|tous|la totalite|l integralite)\b/.test(vente) || V.part === 100, partie = /\b(?:une partie|la moitie|le quart|le tiers|quelques|certaines)\b/.test(vente) || (V.part > 0 && V.part < 100);
  const n = V.quantite, recu = est(V.montant) ? V.montant : est(V.prix) ? Math.round(V.prix * (n || 1)) : null, plusieurs = est(A.quantite) && est(n), vendu = tout || (plusieurs && n >= A.quantite) ? "tout" : partie || (plusieurs && n < A.quantite) ? "part" : null;
  // « une action vendue 50 €, achetée 200 € » : on parle de la même, elle est toute vendue.
  const seule = !vendu && est(n) && !est(A.quantite) && (est(A.montant) || est(A.prix)); if (seule) return { quantite: n, ...(est(A.prix) ? { prix: A.prix } : { montant: n === 1 ? A.montant : undefined, ...(n === 1 ? {} : { montant: A.montant }) }), vendu: "tout", ...(est(recu) ? { recu } : {}) };
  return { ...A, vendu: vendu || "oui", ...(est(recu) ? { recu } : {}), ...(V.flou && n > 1 ? { recuFlou: true } : {}), ...(vendu !== "tout" && est(n) ? { vendus: n } : {}), ...(vendu === "part" && est(V.part) && V.part < 100 ? { part: V.part } : {}) };
}
const SOLIDES = new Set(["livret-a", "ldds", "lep", "livret-jeune", "cel", "pel", "per", "pee", "perco", "fonds-euros", "assurance-vie", "scpi", "or", "livret-bancaire", "crowdfunding-immo"]);
const PETIT = /^(?:le|la|les|l|un|une|des|du|de|d|mon|ma|mes|en|et|puis|ainsi|que|avec|mes|x[mn]\d+x|actions?|titres?|parts?|euros?|ajoute\w*|rajoute\w*|moi|nous|aussi|note\w*|enregistre\w*|mets?|mettre|cree\w*|inscris|inscrire|saisi\w*|rentre\w*|integre\w*|renseigne\w*|insere\w*|possede|detiens|ai|a|as|manque|oublie|societe|entreprise|crypto|ligne|placement|vendu\w*|vends|vendre|achete\w*|paye\w*)$/;

export function titre(phrase, E) {
  if (!E?.actifs) return null; const { t, rep } = jetons(String(phrase ?? "").replace(/(?<!\p{L})(s\s?&\s?p\s?500|cac\s?40|nasdaq\s?100|stoxx\s?600|msci\s+\p{L}+|cw\s?8|pe\s?500)(?!\p{L})/giu, (x) => x.replace(/\d+/g, (n) => ({ 500: "cinqcents", 40: "quarante", 100: "cent", 600: "sixcents", 8: "huit" }[n]))), []), s = plat({ s: ` ${t.s} ` }), M = s.split(" "); if (!s || M.length > 34 || AVIS.test(s)) return null;
  const ajout = AJOUT.exec(s), possede = POSSEDE.exec(s) || DEJA.exec(s), sansNoms = (L, X) => L.map((w, k) => (X.some((x) => k >= x.i && k < x.j) ? "nomme" : w)), vendu = VENDU.test(sansNoms(M, nommes(M)).join(" ")), indice = INDICE.test(s), c = courtier(s), libre = c ? s.replace(c.dit, " ").replace(/\s+/g, " ").trim() : s, L = libre.split(" ");
  const place = env(s), commun = { ...(place ? { enveloppe: place } : {}), ...(c ? { plateforme: c.nom } : {}) }, date = datesDe(t, rep, E);
  if (possede && !ajout && rep.length && ACHETE.test(s) && /\?\s*$/.test(String(phrase ?? ""))) return null; // « j'ai acheté 0,12 bitcoin à 61000 € ? » : une question, rien à noter
  if (parcours() !== "patrimoine") { const x = ajout && !MENSUEL.test(s) && nommes(L).find((y) => y.genre === "action" && y.nom && (y.net || /\b(?:actions?|bourse|pea|cto|compte titres?)\b/.test(s))); return x ? { actions: [{ nom: "titre-ajouter", args: { nom: x.nom } }] } : null; } // la réponse dira où se trouve le patrimoine
  if (/\b(?:economies|epargne|matelas|tout mettre|tout investir|tout placer|tout miser)\b/.test(s) && !/plan (?:d )?epargne/.test(s)) return null; // « je veux mettre toutes mes économies sur le bitcoin » : un choix à discuter, rien à noter
  if (nommes(L).some((x) => ["altcoin", "bitcoin", "ethereum"].includes(x.genre)) && /\b(?:pea|per|assurances? vie|livrets?|lep|ldds?|pel|cel)\b/.test(s)) return null; // une crypto n'y entre pas : une autre règle le dit
  // « ajoute mon appartement à mon patrimoine » : un bien qui n'est pas un titre.
  const pat = /^(.*?) (?:a|dans|sur|au) (?:mon|notre|le) patrimoine\b/.exec(s); if (ajout && pat && !rep.length) { const dit = pat[1].slice(ajout[0].length).trim(), b = bien(dit); if (b && !["action", "etf"].includes(b.classe) && !nommes(dit.split(" ")).length) return { actions: [{ nom: "actif-mettre", args: { nom: propre(dit), classe: b.classe } }] }; }
  // « ajoute le LEP », « ajoute de l'or » : une enveloppe ou un livret, il ne manque que sa valeur.
  if (ajout && !rep.length) { const dit = s.slice(ajout[0].length).trim().replace(/^(?:(?:le|la|les|l|un|une|du|de|d|des|mon|ma|mes|notre) )+/, ""), b = bien(dit); if (b && SOLIDES.has(b.classe) && b.ou === 0 && !MENSUEL.test(s) && dit.split(" ").length <= nu(b.nom).split(" ").length + 1) return { actions: [{ nom: "actif-mettre", args: { nom: b.nom.replace(/ \(.*/, ""), classe: b.classe } }] }; }
  if (!indice && MENSUEL.test(s)) return null;
  // « ajoute une action », sans nom
  if (ajout && /^(?:(?:une?|des|mes|mon|une nouvelle|un nouvel|un autre|une autre|xn\d+x) )?(?:actions?|titres?|etf|tracker|cryptos?(?:monnaies?)?)(?: (?:a|dans|sur) (?:mon |le |la )?(?:patrimoine|portefeuille|pea|cto|compte titres?|bourse))?$/.test(s.slice(ajout[0].length).trim())) return { actions: [{ nom: "titre-ajouter", args: { ...commun, ...(/\betf|tracker/.test(s) ? { genre: "etf" } : /\bcrypto/.test(s) ? { genre: "altcoin" } : { genre: "action" }) } }] };
  // Un ETF se nomme par sa phrase : « un ETF Monde », « l'ETF S&P 500 ».
  const etf = /\b(?:etf|tracker)s?((?: (?!sur|dans|chez|pour|a|au|via|de xm|x[mn]|et|que|achete\w*|paye\w*|avec|vendu\w*)[a-z0-9]+){1,4})/.exec(libre);
  const N = nommes(L).filter((x) => { const av = L[x.i - 1], bon = !av || PETIT.test(av); return bon && !(x.dit === "total" && !/^(?:actions?|titres?|ajoute\w*|rajoute\w*)$/.test(av || "")) && !(x.nom === null); });
  let choisis = etf && ajout ? [{ nom: `ETF ${propre(etf[1].trim()).replace(/cinqcents/gi, "500").replace(/quarante/gi, "40").replace(/sixcents/gi, "600").replace(/huit/gi, "8").replace(/\bcent\b/gi, "100").replace(/^s p/i, "S&P").replace(/\bmsci\b/i, "MSCI").replace(/\bworld\b/i, "World")}`, genre: "etf", net: true, i: 0, j: L.length }] : N.filter((x) => x.net || indice || x.genre !== "action");
  if (!choisis.length) return inconnue(libre, ajout, s, rep, commun) || marque(N, ajout, libre, rep);
  if (/\b(?:etf|tracker)s?\b/.test(s) && !etf) return null;
  const vends = vendu && rep.length > 0 && /^(?:(?:et|bon|alors|ok|la|hier|ce matin|aujourd hui) )*(?:j ai|je viens de|on a|on vient de)\b/.test(s); if (vendu && !ajout && choisis.some((x) => /^(?:ma|mon|notre|sa|son)$/.test(L[x.i - 1] || "") && !/^(?:action|titre)/.test(L[x.i - 2] || ""))) return null; // « j'ai vendu ma Tesla 20 000 € » : une voiture
  if (!ajout && !vends && !possede && !(vendu && ACHETE.test(s) && rep.length > 1)) { // « Nvidia », ou « les actions Nvidia » : on propose de l'ajouter
    const x = choisis[0], reste = L.filter((w, k) => (k < x.i || k >= x.j) && !PETIT.test(w)); if (choisis.length > 1 || reste.length || !x.net || x.genre !== "action" || rep.length || trouverActifs({ nom: x.nom }, E).length) return null; return { actions: [{ nom: "titre-ajouter", args: { nom: x.nom, genre: x.genre, voulu: false } }] };
  }
  const decrite = !vendu && !ajout && L.findIndex((w) => ACHETE.test(w)) > choisis[0].i; // « j'ai 15 Airbus achetées 172 » : ce qu'elle a déjà, pas un achat du jour
  if (possede && !vendu && !ajout && !decrite && ACHETE.test(s) && !/\b(?:je possede|je detiens)\b/.test(s)) { // « j'ai acheté 200 € de Nvidia » : un achat du jour, avec l'argent qui part d'un compte
    const x = choisis[0]; if (choisis.length > 1 || indice || !rep.length || !x.net || !nommes(L).length || trouverActifs({ nom: x.nom }, E).length) return null; const { frais, ...h } = sommes(` ${sansNoms(L, N).join(" ")} `, rep); return { actions: [{ nom: "actif-mouvement", args: { nom: x.nom, sens: "achat", ...h, ...(frais ? { frais } : {}), ...commun, ...(date?.date ? { date: date.date } : {}) } }] };
  }
  const connue = (x) => trouverActifs({ nom: x.nom }, E).length || trouverActifs({ nom: x.dit || x.nom }, E).length; choisis = choisis.slice(0, 6); if (rep.length && choisis.some(connue)) { const x = choisis[0], y = trouverActifs({ nom: x.nom }, E), h = ajout && choisis.length === 1 && y.length === 1 && !vendu && /\bx[mn]\d+x (?:euros? )?(?:de |d |des |du )/.test(s) ? sommes(` ${sansNoms(L, N).join(" ")} `, rep) : {}; return y.length === 1 && aParts(y[0]) && est(h.montant) && !est(h.quantite) && !est(h.prix) ? { actions: [{ nom: "actif-mouvement", args: { nom: y[0].nom, id: y[0].id, sens: "achat", montant: h.montant } }] } : null; } if (possede && !ajout && choisis.every(connue)) return null;
  if (choisis.length === 1) { const x = choisis[0], h = histoire(` ${sansNoms(L, N).join(" ")} `, rep); if (complet(s, h, commun)) return null; if (decrite && h.quantite > 1 && est(h.montant) && !est(h.prix) && !TOUT.test(s)) h.flou = true; if (h.vendu === "oui" && !est(h.recu) && !est(h.montant) && !est(h.quantite)) delete h.vendu; return { actions: [faire(x, commun, h, date)] }; }
  // « 200 € de Nvidia et 300 € d'Apple » : chacun ses nombres
  if (vendu) return null; const bords = choisis.map((x, k) => { const fin = choisis[k + 1]; if (!fin) return L.length; const e = L.slice(x.j, fin.i).findIndex((w) => /^(?:et|puis|plus|ainsi)$/.test(w)); return e < 0 ? x.j : x.j + e; });
  return { actions: choisis.map((x, k) => faire(x, commun, rep.length ? sommes(` ${sansNoms(L, N).slice(k ? bords[k - 1] : 0, bords[k]).join(" ")} `, rep) : {}, {})) };
}
// Le jour dit dans la phrase, où qu'il soit : « … à 61 000 € l'unité le 3 février 2025 ». { date } : l'achat, { vente } : la vente. Le verbe juste avant le jour tranche, sinon le premier d'après. « Elles valent 231 aujourd'hui » n'est pas le jour de l'achat.
function datesDe(t, R, E) {
  const ici = { R, E, maintenant: new Date(`${auj()}T12:00`) }, lire = (x) => quand(x, { ...ici, precisions: (y) => precisions(y, R, E, ici.maintenant) }), s = plat({ s: t.s }), v = VAUT.exec(s), sans = v ? s.replace(v[0], " ") : null, V = [...s.matchAll(new RegExp(`${VENDU.source}|${ACHETE.source}`, "g"))].map((m) => ({ i: m.index, vente: VENDU.test(m[0]) }));
  const L = [...s.matchAll(/x[jo]\d+x/g)], tout = lire(sans ? { b: sans, s: sans } : { ...t }), vente = (i) => (V.filter((v) => v.i < i).at(-1) || V[0])?.vente; if (!V.some((v) => v.vente)) return tout.date ? { date: tout.date } : {};
  if (!L.length || V.every((v) => v.vente)) return tout.date ? { vente: tout.date } : {};
  const r = {}; for (const m of L) { const d = lire({ b: m[0], s: m[0] }).date || lire({ b: `en ${m[0]}`, s: `en ${m[0]}` }).date; if (d) r[vente(m.index) ? "vente" : "date"] ??= d; } return r;
}
/** « … actions Nvidia … sur mon compte-titres Trade Republic » : le courtier n'est pas dans le nom, et une action dite est une action. */
export function chezQui(place, dit, E) {
  const s = plat({ s: ` ${nu(dit)} ` }), c = courtier(s), k = c?.cle.split(" "); if (!place || !c) return place; const revoir = (a) => {
    if (a.nom !== "actif-mouvement" || a.args.sens !== "achat" || a.args.id || a.args.ids || !a.args.nom || trouverActifs(a.args, E).length) return a; const nom = propre(a.args.nom.split(" ").filter((w) => !k.includes(nu(w))).join(" ")); if (!nom || nom === a.args.nom) return a;
    const su = connu(nom), genre = a.args.genre || su?.genre || (/\bactions? /.test(s) ? "action" : null), L = trouverActifs({ nom }, E); if (L.some((x) => x.plateforme && nu(x.plateforme) !== nu(c.nom))) return a; // la même action chez un autre courtier : une autre ligne
    return { ...a, args: { ...a.args, nom: su?.genre === "action" && su.nom || nom, ...(L.length || !genre ? {} : { genre }), plateforme: a.args.plateforme || c.nom } };
  };
  return { ...place, actions: place.actions.map(revoir), ...(place.question ? { question: { ...place.question, choix: (place.question.choix || []).map((x) => (x.actions ? { ...x, actions: x.actions.map(revoir) } : x)) } } : {}) };
}
// « rajoute 8 parts de WPEA à 5,12 sur mon PEA » : un achat complet, noté d'un coup comme tout achat.
const complet = (s, h, commun) => est(h.quantite) && (est(h.prix) || h.flou) && commun.enveloppe && !h.vendu && !est(h.valeur) && !est(h.cours) && !ACHETE.test(s) && /\bxn\d+x (?:parts?|actions?|titres?)\b/.test(s);
const faire = (x, commun, h, d) => ({ nom: "titre-ajouter", args: { nom: x.nom, ...(x.genre ? { genre: x.genre } : {}), ...(["altcoin", "bitcoin", "ethereum"].includes(x.genre) ? (commun.plateforme ? { plateforme: commun.plateforme } : {}) : commun), ...Object.fromEntries(Object.entries(h).filter(([, v]) => est(v))), ...(d?.date ? { date: d.date } : {}), ...(d?.vente && h.vendu && h.vendu !== "non" ? { dateVente: d.vente } : {}) } });
// « ajoute l'action Tartempion à ma bourse » : le nom n'est pas dans la liste, la personne a dit que c'est une action. On garde ses mots.
function inconnue(s, ajout, tout, rep, commun) {
  if (!ajout) return null; const m = /\b(actions?|titres?|cryptos?) (?:de |d |du |chez )?((?:(?!sur|dans|chez|pour|a|au|en|via|x[mn]|et|que|achete\w*|paye\w*|avec|vendu\w*|de|du|des|gratuit\w*|quelle)[a-z0-9]+ ?){1,3})/.exec(s); if (!m) return null; const nom = propre(m[2]); if (!nom || nom.length < 2 || /^(?:patrimoine|portefeuille|bourse|pea|cto)$/i.test(nom)) return null;
  const h = histoire(` ${s} `, rep); const genre = /^crypto/.test(m[1]) ? "altcoin" : "action"; if (complet(tout, h, commun)) { const { prix, montant, quantite } = h; return { actions: [{ nom: "actif-mouvement", args: { nom, genre, sens: "achat", quantite, prix: est(prix) ? prix : montant, ...commun } }] }; } return { actions: [faire({ nom, genre }, commun, h, {})] };
}
// « ajoute Apple », « ajoute Disney » : une action, ou une dépense ? On demande. Une marque déjà rangée dans le budget (Netflix, Orange) y reste.
function marque(N, ajout, s, rep) {
  const x = N[0]; if (!ajout || rep.length || N.length !== 1 || x.genre !== "action" || reconnaitre(x.nom)?.exact || reconnaitre(x.dit)?.exact) return null; const reste = s.slice(ajout[0].length).trim().split(" ").filter((w) => !PETIT.test(w)); if (reste.join(" ") !== x.dit && reste.join(" ") !== x.dit.replace(/^(?:l|la|le) /, "")) return null;
  return { actions: [{ nom: "titre-ajouter", args: { nom: x.nom, genre: "action", marque: true } }] };
}

/** Ce que la personne répond à une question de ajout.js. Tout ce qu'elle dit est gardé : « sur mon PEA, 200 € » répond à deux questions. */
export function repondreTitre(q, phrase) {
  const { t, rep } = jetons(phrase, []), s = plat(t), a = {}, champ = q.champ, sais = /\b(?:sais (?:pas|plus)|aucune idee|me (?:souviens|rappelle) (?:pas|plus)|oublie)\b/.test(s), non = /^(?:non|nan|pas|rien|aucune?|jamais|toujours pas|j ai tout garde|je (?:les |l )?(?:ai )?garde\w*)\b/.test(s), oui = /^(?:oui|ouais|yes|si|exact|tout a fait|c est ca)\b/.test(s), nb = rep.filter((x) => ["montant", "nombre"].includes(x.type)), seul = nb.length === 1 && rep.length === 1 ? nb[0] : null, val = seul && (seul.valeur ?? seul.centimes / 100), cts = seul && (seul.centimes ?? Math.round(seul.valeur * 100)), nue = seul && !seul.devise && !seul.unite && /^(?:(?:pour|environ|a peu pres|c est|c etait|de|a|vers|disons|euh|oui) )*x[mn]\d+x$/.test(s), c = courtier(s, champ === "t-compte"), e = env(s);
  if (/^(?:annule\w*|laisse tomber|stop|oublie(?: ca)?|arrete)$/.test(s)) return null; if (rep.some((x) => x.unite === "etranger")) return null; if (AVIS.test(s) && !seul) return null;
  if (e) a.enveloppe = e; if (c) a.plateforme = c.nom;
  if (champ === "t-nom") { const n = nommes(s.split(" "))[0], nom = n?.nom || propre(String(phrase).replace(/^(?:c['’ ]est|ajoute|celle de|l['’ ]action|une action)\s+/i, "")); return nom && nom.length < 40 && !oui && !non ? { args: { ...a, nom, ...(n?.genre ? { genre: n.genre } : {}) } } : null; }
  if (champ === "t-voulu") return oui || AJOUT.test(s) || /^(?:vas y|d accord|ok|okay|bien sur|volontiers|go)\b/.test(s) ? q.choix[0] : null;
  if (champ === "t-deja") return /\b(?:autre|nouvelle|differente)\b/.test(s) ? q.choix[2] : /\b(?:vente|vendu\w*|vendre)\b/.test(s) ? q.choix[1] : /\b(?:achat|achete\w*|en plus|ajoute\w*)\b/.test(s) ? q.choix[0] : null;
  if (champ === "t-marque") return /\b(?:actions?|bourse|titres?|patrimoine|placement)\b/.test(s) || e ? { args: { ...a, marque: null } } : null;
  if (champ === "t-genre") { const g = /\betf|tracker|fonds\b/.test(s) ? "etf" : /\bcrypto|\btoken|\bjeton/.test(s) ? "altcoin" : /\baction|\btitre/.test(s) ? "action" : null; return g ? { args: { ...a, genre: g } } : null; }
  if (champ === "t-compte") { if (sais) return { args: { enveloppe: "cto", devine: true } }; if (!e && !c && !/^(?:sur |un |une |le |mon )*(?:titres?|ordinaire|courtier)\b/.test(s)) return null; if (!e && !c) a.enveloppe = "cto"; if (rep.length) Object.assign(a, histoire(` ${s} `, rep)); return { args: a }; }
  if (champ === "t-pea") return e === "cto" || non ? { args: { enveloppe: "cto" } } : oui || e === "pea" ? { args: { sur: true } } : null;
  if (champ === "t-brut") return /\baction|\bparts?\b|\bnombre|\btitre|\bunite/.test(s) ? { args: { brut: null, quantite: q.brut } } : /\beuro|\bsomme|\ben tout|\bargent|\btotal|\bmontant/.test(s) ? { args: { brut: null, montant: Math.round(q.brut * 100) } } : null;
  if (champ === "t-flou") return /\b(?:tout|total|les \w+)\b/.test(s) ? q.choix[1] : /\b(?:une|action|part|chacune?|piece|unite|prix)\b/.test(s) ? q.choix[0] : null;
  if (champ === "t-recuflou") return /\b(?:tout|total|les \w+)\b/.test(s) ? q.choix[1] : /\b(?:une|action|part|chacune?|piece|unite|prix)\b/.test(s) ? q.choix[0] : null;
  if (champ === "t-mise") { if (sais) return { args: { ...a, oublie: true } }; if (nue) return { args: { ...a, brut: val } }; if (!rep.length) return /^(?:une?|une seule|une action)$/.test(s) ? { args: { ...a, quantite: 1 } } : null; const h = histoire(` ${s} `, rep); return est(h.montant) || est(h.quantite) ? { args: { ...a, ...h } } : null; }
  if (champ === "t-prix") { if (sais) return { args: { ...a, oublie: true } }; if (!seul) { const h = rep.length ? histoire(` ${s} `, rep) : {}; return est(h.prix) || est(h.montant) ? { args: { ...a, ...h } } : null; } return { args: { ...a, ...(/\b(?:en tout|au total|le tout|les (?:deux|trois|quatre|xn?\d*x?))\b/.test(s) ? { montant: cts } : { prix: cts }) } }; }
  if (champ === "t-vendu") {
    if (non && !rep.length) return { args: { ...a, vendu: "non" } }; const h = rep.length || VENDU.test(s) ? histoire(` ${VENDU.test(s) ? s : `vendu ${s}`} `, rep) : {}, tout = /\b(?:tout|toutes|tous|la totalite)\b/.test(s), partie = /\b(?:une partie|moitie|quart|tiers|quelques|pas toutes?|pas tout|partie)\b/.test(s); delete h.montant; delete h.prix; delete h.flou; const n = h.vendus ?? h.quantite ?? (/\bvendu\w* (?:seulement |juste |que )?une?\b(?! (?:partie|moitie|quart|tiers))|^(?:oui )?une(?: seule)?\b(?! (?:partie|moitie))/.test(s) ? 1 : undefined); delete h.quantite;
    if (nue && est(q.quantite) && val <= q.quantite) return { args: { ...a, vendu: val === q.quantite ? "tout" : "part", vendus: val } }; // « 2 » : deux actions vendues
    if (!oui && !tout && !partie && !est(h.recu) && !est(n) && !VENDU.test(s)) return null; const vendu = partie ? "part" : tout ? "tout" : h.vendu === "tout" || h.vendu === "part" ? h.vendu : est(n) && est(q.quantite) ? (n >= q.quantite ? "tout" : "part") : "oui"; return { args: { ...a, ...h, vendu, ...(vendu === "part" && est(n) ? { vendus: n } : {}), ...(/\bmoitie\b/.test(s) ? { part: 50 } : {}) } };
  }
  if (champ === "t-recu") { if (!seul) return /^(?:rien|zero)$/.test(s) ? { args: { recu: 0 } } : null; return { args: { ...a, recu: cts } }; }
  if (champ === "t-part") { const h = rep.length || /\b(?:moitie|quart|tiers|une)\b/.test(s) ? sommes(` ${s} `, rep) : {}; if (est(h.part)) return { args: { part: h.part, vendus: null, coutVendu: null } }; if (est(q.quantite)) return seul && !seul.devise ? { args: { vendus: val, part: null } } : /^(?:une?|une seule)(?: action| part)?$/.test(s) ? { args: { vendus: 1, part: null } } : null; return seul ? { args: { coutVendu: cts, part: null } } : null; }
  if (champ === "t-valeur") { if (sais || /\b(?:pareil|comme a l achat|meme (?:prix|valeur)|n a pas bouge|garde)\b/.test(s)) return { args: { achatVaut: true } }; if (!seul) return /^(?:rien|zero|plus rien)$/.test(s) ? { args: { valeur: 0 } } : null; return { args: est(q.quantite) && (/\b(?:en tout|au total|le tout)\b/.test(s) || (q.quantite % 1 !== 0 && !/\b(?:l unite|chacune?|le cours|un (?:entier|bitcoin|ethereum|ether|btc|eth))\b/.test(s))) ? { valeur: cts } : est(q.quantite) ? { cours: cts } : { valeur: cts } }; }
  return null;
}
