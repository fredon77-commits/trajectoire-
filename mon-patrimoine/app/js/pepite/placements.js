// Les placements dans une phrase : une vente, un achat, un dividende, un prix du jour, une question sur le gain ou l'impôt.
//
// placement(t, s, X) -> null si la phrase parle d'autre chose, sinon { actions, question?, doute?, resteDit } comme clause() dans comprendre.js.
//   t : la phrase en jetons (b : tel quel, s : sans accents). s : la même, serrée. X : { R, E, maintenant, liste, element, verbe, precisions }.
//   element : ce que la personne regarde ou vient de citer, { type: "actif" | "ligne" | "portefeuille", id }.
// Règle d'or : un verbe de vente, de valeur ou de dividende ne devient jamais une dépense.
import { nu, propre, bien, proche, souder, decouper, reconnaitre } from "./mots.js";
import { connu } from "./titres-connus.js";
import { motsCourtier } from "./titre.js";
import { classeDe, aParts, clePortefeuille, enveloppeDe } from "../calculs/mouvements.js";
import { mesurer } from "../calculs/patrimoine.js";

const A = (nom, args = {}) => ({ nom, args }), fini = (...actions) => ({ actions, resteDit: [] }), poser = (texte, choix) => ({ question: { texte, choix, attend: null }, actions: [], resteDit: [] });
const eur = (c) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0€";

// --- les verbes -----------------------------------------------------------------------------------------------------------
const FAIT = "(?:j(?: en)? ai|on(?: en)? a|je viens d(?:e|en)?|on vient d(?:e|en)?|nous(?: en)? avons|j(?: en)? avais)(?: (?:deja|bien|aussi|encore|juste|enfin|tout|toute|toutes|tous|en|presque|finalement|hier|ce matin|re))*";
const VENDU = "(?:re)?vendu(?:e|s|es)?|(?:re)?vendre|cede(?:e|s|es)?|ceder|liquide(?:e|s|es)?|liquider", SORTI = "retire(?:e|s|es)?|retirer|sorti(?:e|s|es)?|sortir|repris|reprendre|recupere(?:e|s|es)?|recuperer|solde|allege(?:e|s)?|alleger", ACHETE = "(?:r)?achete(?:e|s|es)?|(?:r)?acheter|souscrit(?:e|s)?|souscrire|renforce(?:e|s)?|renforcer|pris|prendre|repris", MIS = "(?:re)?mis(?:e|es)?|(?:re)?mettre|place(?:e|s|es)?|placer|verse(?:e|s|es)?|verser|(?:re)?investi(?:e|s|es|r)?|ajoute(?:e|s|es)?|ajouter|rajoute(?:e|s)?|depose(?:e|s)?|deposer";
const re = (x) => new RegExp(x), NOTE = "(?:(?:note|ajoute|enregistre|rentre|inscris|mets?)(?: moi)?(?: que)? )?(?:(?:une|la|ma|un|l|mon|le) )?";
const VENTE = re(`\\b${FAIT} (?:${VENDU})\\b|\\bje me suis (?:deja )?(?:separee?|debarrassee?) d|\\b(?:est|sont|a ete|ont ete) (?:re)?vendue?s?\\b|^${NOTE}(?:(?:re)?ventes?|cession|(?:re)?vendue?s?)\\b|\\b(?:re)?vendue?s? (?:hier|ce matin|aujourd|pour|a xm|xm|xn|xt|la moitie|tout)`), RETRAIT = re(`\\b${FAIT} (?:${SORTI})\\b|^${NOTE}retraits?\\b`);
const ACHAT = re(`\\b${FAIT} (?:${ACHETE})\\b|^${NOTE}(?:r)?achats?\\b`), VERSE = re(`\\b${FAIT} (?:${MIS})\\b|^${NOTE}versements?\\b`), PLUSSUR = /^(?:(?:r)?ajoute|(?:re)?mets?)(?: moi)? xm\d+x (?:de plus |en plus )?(?:sur|dans|a|au)\b/, PRIS = /\b(?:j ai|on a|je viens de) (?:pris|prendre) xm\d+x (?:sur|dans|du|de (?:mon|ma|mes|notre))\b/, MOINSUR = /^(?:retire|enleve|ote|sors|prends|deduis|debite)[rsz]?(?: moi)? xm\d+x (?:de moins |en moins )?(?:de|du|d|des|sur|dans|a|au)\b/;
const REVENU = /\b(?:dividendes?|coupons?|staking|distributions?|interets?)\b/, VAUT = /\b(?:vaut|valent|cotent?|cours|valeur|prix)\b|\b(?:est|sont)(?: (?:maintenant|aujourd hui))?(?: (?:re)?(?:monte|passe|descendu|tombe|grimpe)(?:e|s|es)?)? a\b|\ba (?:re)?(?:monte|grimpe|baisse|chute) a\b|\b(?:passe|mets?|actualise\w*|corrige\w*|change\w*)\b/;
const FUTUR = /\b(?:je vais|on va|j irai|je compte|je pense|j aimerais|je voudrais|je veux|j envisage d[e ]?|j hesite a|je songe a|il faut que je|je dois|on doit|demain je|bientot)\b|\b(?:si|quand) (?:je|j|on)\b|\bvendrai\w*\b/, ORDRE = /^(?:(?:et|puis|tu peux|peux tu|vas y|allez)\s)*(?:re)?(?:vends?|vendre|vendez|liquide|cede)(?: moi)?\b/;
const GAIN = /\b(?:gagne\w*|gains?|perd\w*|pertes?|rapport(?:e|ent|es|er)|plus values?|moins values?|performances?|perf|rendements?|benefices?|(?:en|au) (?:positif|negatif)|dans le (?:vert|rouge)|evolu\w*)\b/, IMPOT = /\b(?:impots?|taxes?|taxee?s?|impose\w*|imposition|fiscal\w*|flat tax)\b/, QUESTION = /\b(?:combien|quels?|quelles?|est ce que|c est quoi|dis moi|donne moi|ca donne quoi|ou j en suis|comment (?:va|se porte|evolue)|quelle est)\b/;
const OUVRE = /\b(?:ouvr\w*|montr\w*|affich\w*|voir|vas?(?! (?:faire|\w+(?:er|ir|re))\b)|fiche|detail\w*)\b/, MONDE = /\b(?:bourse|placements?|investissements?|patrimoine|portefeuilles?|cryptos?|actions|etfs?|au total|en tout|tout confondu)\b/;

// --- ce qui est nommé --------------------------------------------------------------------------------------------------------
const VIDES = new Set(`livre livres a ai as avais avons on nous j je tu t il elle ils elles en de du des d le la les l un une mon ma mes ton ta tes son sa ses notre nos ce cet cette ces sur dans pour avec et ou au aux par chez y est sont ete etait suis m me moi mien mienne miens
  viens vient venons deja bien aussi encore juste enfin presque finalement tout toute toutes tous totalite integralite moitie tiers quart quarts reste demi restant restants euro euros balles total chacun chacune piece pieces unite unitaire part parts action actions titre titres token tokens once onces gramme grammes
  prix cours valeur vaut valent vaux cote cotent passe passee monte montee descendu descendue tombe tombee remonte grimpe baisse chute change actualise corrige maintenant aujourd hui hier matin midi soir jour jours semaine mois annee derniere dernier desormais actuellement ligne position placement placements actif actifs argent somme montant frais courtage commission commissions
  note ajoute rajoute enregistre rentre inscris mets met que qu qui c ca cela ici la dessus dedans environ soit combien quel quelle quels quelles quoi si quand dis donne montre vois voir ouvre affiche fiche detail details va vas gagne gagner gain gains perdu perds perd perte pertes rapporte rapporter plus moins value values performance perf rendement benefice benefices positif negatif vert rouge evolue
  impot impots taxe taxes taxee fiscalite fiscal impose imposable flat tax payer paie paye payes devrai dois doit vais aller aurai aurais faudra faut pepite compte comptes depuis achat achats vente ventes cession retrait retraits versement versements dividende dividendes coupon coupons staking distribution distributions interet interets touche touchee recu recus recois verse versee verser percu encaisse encaisser tombes arrive arrives nouveau nouvelle autre autres petit petite peu trop
  separe separee debarrasse debarrassee ci jusqu jusque present alors donc fait font fais represente represente pese pesent part recuperee encore avant sans
  vraiment vite simple s te plait stp merci non oui ne pas veux voudrais voulais compte pense aimerais envisage demain bientot serait ferait fait faire ressort net recupere recuperer recupererais toucherais toucherai aurait touchais fin debut fois`.split(/\s+/));
for (const x of [VENDU, SORTI, ACHETE, MIS]) for (const w of x.replace(/\(\?:re?\)\?/g, "").split("|")) { const m = /^([a-z]+)(?:\(\?:([a-z|]+)\)\?)?$/.exec(w); if (m) for (const pre of ["", "re", "r"]) VIDES.add(pre + m[1]); }
for (const w of ["vendu", "achete", "retire", "cede", "liquide", "recupere", "place", "verse", "ajoute", "investi", "depose", "renforce", "souscrit", "mis", "sorti"]) for (const f of ["", "e", "s", "es"]) for (const pre of ["", "re", "r"]) VIDES.add(pre + w + f);
for (const w of ["vends", "vend", "vendre", "vendrais", "vendrai", "vendais", "achetes", "supprime", "enleve"]) VIDES.add(w);
const VAGUES = new Set("etf etfs action actions fonds livret livrets crypto cryptos titres compte assurance vie tracker obligation obligations bourse pea cto per scpi ligne".split(" "));
// Le rangement dit avec le nom : « Nvidia du compte-titres », « l'ETF Monde de mon PEA ».
const RANGE = [[/\bpea\b/, "pea"], [/\bcompte titres?\b|\bcto\b/, "cto"], [/\bassurances? vie\b/, "assurance-vie"], [/\bper\b/, "per"]];
const ALIAS = { btc: "bitcoin", bitcoins: "bitcoin", eth: "ethereum", ether: "ethereum", ethers: "ethereum", sol: "solana", xrp: "ripple", google: "alphabet", facebook: "meta", cac: "cac40", sp: "sp500", world: "monde" };
const dansNom = (d, mots) => mots.includes(d) || (d === "total" && mots.some((y) => y.startsWith("total"))) || (ALIAS[d] && mots.includes(ALIAS[d])) || mots.some((y) => (y.length >= 5 && d.length >= 4 && proche(d, y)) || (d.length >= 5 && y.length >= 4 && y === d.replace(/s$/, "")));
// Un nom dit d'une traite ou en morceaux (« crédit agricole », « LVMH » épelé) : ses lettres, avec ou sans espaces.
const ENTIER = new Map(), entier = (nom) => { const k = souder(nu(nom)).replace(/ /g, ""); if (k.length < 4) return null; if (!ENTIER.has(k)) ENTIER.set(k, new RegExp(`\\b${[...k].join(" ?")}\\b`)); return ENTIER.get(k); };
/** Les placements de la personne que ce bout de phrase nomme : { L, dit, nom, reste }. L vide et dit non vide : elle parle d'un placement que l'appli ne connaît pas. */
export function citer(texte, E, { element = null, brut = texte } = {}) {
  const s = ` ${souder(nu(texte).replace(/\bx[a-z]\d+x\b/g, " ").replace(/\s+/g, " "))} `, b = bien(s), env = RANGE.filter(([r]) => r.test(s)).map(([, v]) => v);
  const total = /(?<!\b(?:au|le|un|mon|en) )\btotal\b(?! (?:de|des|du)\b)/.test(s) && (E.actifs.some((x) => /^total/.test(nu(x.nom))) || /\bactions? (?:de )?total\b/.test(s));
  const D = s.split(" ").filter((w) => w && w.length > 1 && (!VIDES.has(w) || (w === "total" && total)) && !/^\d+$/.test(w)), forts = D.filter((w) => !VAGUES.has(w)), dit = D.join(" "), nomsDe = (x) => { const N = souder(nu(x.nom)).split(" "), k = motsCourtier(nu(x.nom)), R = N.filter((w) => !k.includes(w)); return k.length && R.length ? R : N; }; // « Nvidia trade republic » : le courtier n'est pas le nom du titre
  const ou = [...motsCourtier(s), ...E.actifs.flatMap((x) => (x.plateforme ? nu(x.plateforme).split(" ") : []))], seulOu = forts.every((d) => ou.includes(d));
  const seul = !forts.length && env.length > 0 && D.every((w) => /^(?:pea|cto|per|comptes?|titres?|assurances?|vie)$/.test(w)); // « mon PEA » : le portefeuille, pas l'ETF « World PEA »
  const notes = E.actifs.map((x) => {
    const N = nomsDe(x), P = `${nu(x.plateforme)} ${motsCourtier(nu(x.nom)).join(" ")}`.split(" ").filter((w) => w.length > 2), c = classeDe(x), plein = entier(x.nom)?.test(s); let n = plein ? 3 : 0, pris = plein ? 1 : 0, pf = 0;
    for (const d of forts) { if (dansNom(d, N)) { n += 2; pris++; } else if (P.includes(d)) { pf++; if (seulOu) pris++; } else if (ALIAS[d] === x.classe || d === x.classe) { n += 2; pris++; } }
    if (!seul || env.includes(x.classe) || RANGE.some(([r]) => nu(x.nom).search(r) === 0)) for (const d of D) if (VAGUES.has(d) && N.includes(d)) n += 0.5;
    const classe = b && (b.classe === x.classe || (b.classe === "altcoin" && c.groupe === "crypto")); if (classe) n += b.classe === "altcoin" && !/\bcrypto/.test(nu(x.nom)) ? 0.25 : 1;
    if (n && env.length) n += env.includes(x.enveloppe) || env.includes(x.classe) ? 0.75 : env.includes("per") ? 0 : -0.75;
    return { x, n: n + pf * 0.75, nom: n, pris, classe };
  }).filter((y) => (y.nom > 0 && (!forts.length || y.pris > 0 || (y.classe && !forts.some((d) => !nu(b.nom).split(" ").includes(d))))));
  const max = Math.max(0, ...notes.map((y) => y.n)); let L = notes.filter((y) => y.n >= max - 0.01).map((y) => y.x);
  if (L.length > 1) { const vifs = L.filter((x) => mesurer(x).valeur > 0); if (vifs.length) L = vifs; const ici = L.filter((x) => (element?.type === "actif" ? x.id === element.id : element?.type === "portefeuille" && clePortefeuille(x, E.personnes?.[0]?.id) === element.id)); if (ici.length) L = ici; }
  // « mon PEA » : le portefeuille entier, quand aucune ligne ne porte ce nom
  let porte = null; if (!L.length && env.length) { const X = E.actifs.filter((x) => env.includes(enveloppeDe(x)) && !classeDe(x).dette && forts.every((d) => nu(x.plateforme).split(" ").includes(d) || /^(?:pea|cto|per)$/.test(d))); if (X.length) { L = X; const K = new Set(X.map((x) => clePortefeuille(x, E.personnes?.[0]?.id))); porte = { nom: { pea: "PEA", cto: "Compte-titres", "assurance-vie": "Assurance vie", per: "PER" }[env[0]], ...(K.size === 1 ? { cle: [...K][0] } : {}) }; } }
  const vus = porte ? [] : L.length ? forts.filter((d) => !L.some((x) => dansNom(d, [...nomsDe(x), ...nu(x.plateforme).split(" ")]) || entier(x.nom)?.test(s) && nu(x.nom).replace(/ /g, "").includes(d) || ALIAS[d] === x.classe || (b && nu(b.nom).split(" ").includes(d)))) : [];
  // Le nom comme elle l'a dit, avec ses accents et ses majuscules.
  const B = String(brut).split(/[^\p{L}\p{M}\d]+/u).filter(Boolean), nom = propre(D.filter((w) => !(forts.length && RANGE.some(([r]) => r.test(w)))).map((w) => decouper(w) || B.find((y) => nu(y) === w) || w).join(" "));
  return { L, dit, nom, forts, bien: b, reste: vus.join(" "), env: env[0] || null, porte, global: /\b(?:en tout|au total|total|patrimoine|tout confondu|mes (?:placements?|actifs?|investissements?|livrets?|cryptos?|actions?|etfs?|comptes?)|bourse)\b/.test(s) };
}

// --- combien ----------------------------------------------------------------------------------------------------------------------
const UNITES = /^(?:parts?|actions?|titres?|tokens?|onces?|pieces?|grammes?|lingots?|napoleons?|bitcoins?|btc|ethereums?|ethers?|eth|coins?|nomme)$/, MOTPART = "(?:parts?|actions?|titres?|tokens?|onces?|pieces?|lingots?|napoleons?)";
/** « 30 € de », « une action à 160 euros », « la moitié », « 10 % », « tout » : { montant, quantite, prix, part, flou, frais, autre, bizarre }. */
export function quantites(s, R, { heritage = null } = {}) {
  let z = ` ${s} `; const r = {}, val = (k) => R[+k], fin = (x) => (x.valeur !== undefined ? Math.round(x.valeur * 1e8) / 1e6 : x.centimes), prendre = (rx, f) => { const m = rx.exec(z); if (!m || f(m) === false) return false; z = `${z.slice(0, m.index)} ${" ".repeat(Math.max(0, m[0].length - 2))} ${z.slice(m.index + m[0].length)}`; return true; };
  prendre(/ (?:avec |dont |plus |et |moins |sans compter )*(?:les |des |mes )?(?:frais|commissions?|courtage)(?: de courtage)?(?: de| d)? xm(\d+)x| (?:avec |dont |plus |et |moins )*xm(\d+)x (?:de |d )?(?:frais|commissions?|courtage)(?: de courtage)?/, (m) => { r.frais = val(m[1] ?? m[2]).centimes; });
  prendre(/ (?:avec |dont |soit |et |pour )*(?:une? )?(?:xm\d+x (?:de |d )(?:plus value|gains?|benefices?|moins value|pertes?)|(?:plus value|gains?|benefices?|moins value|pertes?) (?:de |d )xm\d+x)/, () => { r.dejaDit = true; });
  prendre(/ xm\d+x ou (?:bien )?xm\d+x/, (m) => { const [a, b] = [...m[0].matchAll(/xm(\d+)x/g)].map((x) => val(x[1]).centimes); r.montant = a; r.autre = b; });
  // une part du tout
  prendre(/ (?:les )?xm(\d+)x (quarts?|tiers)\b/, (m) => { const n = val(m[1]).centimes / 100, d = /quart/.test(m[2]) ? 4 : 3; if (n >= d) return false; r.part = (n / d) * 100; }) || prendre(/ (?:la |une? )?(moitie|demie?)\b/, () => { r.part = 50; }) || prendre(/ (?:le |un )(tiers|quart)\b(?! d heure)/, (m) => { r.part = m[1] === "quart" ? 25 : 100 / 3; }) || prendre(/ xt(\d+)x/, (m) => { const v = val(m[1]).valeur; if (!(v > 0 && v <= 100)) return false; r.part = v; }) || prendre(/ (?:la totalite|l integralite|le restant|le reste|entierement|completement|(?<!\ben |\bdu )tou(?:t|te|tes|s)(?! (?:a l heure|de suite|le monde|a fait|en tout|juste|compris|a|xm)))\b/, () => { r.part = 100; });
  prendre(/ xn(\d+)x (?:([a-z]+))?/, (m) => { if (m[2] && !UNITES.test(m[2]) && !/^x/.test(m[2])) return false; r.quantite = val(m[1]).valeur; });
  if (r.quantite === undefined) prendre(re(` (?<!(?:l|par|chaque|a) )(?:une?|1)(?: seule?)? ${MOTPART}(?=\\s)`), () => { r.quantite = 1; });
  if (r.quantite === undefined) prendre(/ (?:une?) (?:demi )?(?:bitcoin|ethereum|btc|eth)\b/, (m) => { r.quantite = /demi/.test(m[0]) ? 0.5 : 1; });
  // les sommes : le prix d'une part se dit après « à », ou avec « l'action », « pièce »
  const UNE = "(?:l |la |le |par |chaque |de l |de la )?(?:action|part|titre|unite|piece|(?<=l )une?(?= |$)|once|bitcoin|token|chacune?|lingot|ethereum)", M = () => [...z.matchAll(/xm(\d+)x/g)];
  prendre(re(` (?:a |au prix d[eu] |au cours d[eu] |prix (?:unitaire )?(?:d[eu] )?|cours (?:d[eu] |a )?)?xm(\\d+)x ${UNE}(?=\\s)`), (m) => { r.prix = fin(val(m[1])); }) || prendre(/ (?:au prix (?:unitaire )?d[eu]|au cours d[eu]|(?:avec )?un (?:prix|cours) d[eu]|cours (?:a|d[eu])) xm(\d+)x/, (m) => { r.prix = fin(val(m[1])); });
  for (const m of M()) { // « 2 nvidia » : un nombre sans euro, collé au nom, compte des parts
    const x = val(m[1]), suite = z.slice(m.index + m[0].length), avant = z.slice(0, m.index); if (x.devise || r.quantite !== undefined || r.part) continue; const n = x.valeur ?? x.centimes / 100;
    if (/^\s+(?:de |d |des |du )/.test(suite)) { if (heritage === "parts" || /^\s+(?:de |d )(?:mes|tes|nos|ces) /.test(suite) || (M().length > 1 && / (?:a|pour) xm/.test(suite))) r.quantite = n; else { r.montant = x.centimes; if (heritage !== "euros") r.bizarre = true; } z = z.replace(m[0], " "); }
    else if (!/ (?:a|pour|soit|au|est|vaut|valent)\s+$/.test(avant)) { r.quantite = n; r.nu = true; z = z.replace(m[0], " "); }
    break;
  }
  const L = M(); if (L.length && r.montant === undefined) {
    const p = / (?:a|pour) xm(\d+)x/.exec(z), tm = / (?:pour|soit|total (?:de )?|en tout) xm(\d+)x| xm(\d+)x (?:en tout|au total|de total)/.exec(z), t = tm && (tm[1] ?? tm[2]), a = / a xm(\d+)x/.exec(z)?.[1];
    if (t) r.montant = val(t).centimes;
    if (a && a !== t && r.prix === undefined) {
      const v = fin(val(a)), autre = L.find((x) => x[1] !== a);
      if (r.montant !== undefined || autre) { r.prix = v; if (autre && r.montant === undefined) r.montant = val(autre[1]).centimes; }
      else if (r.quantite === 1) r.prix = v; else { r.montant = v; r.flou = true; } // le prix d’une part ou le total : actions.js tranche avec le dernier prix noté, ou demande
    }
    if (r.montant === undefined && r.prix === undefined) r.montant = val(p ? p[1] : L[0][1]).centimes;
  }
  for (const k in r) if (r[k] === undefined || r[k] === false) delete r[k]; return r;
}

// --- quand ---------------------------------------------------------------------------------------------------------------------------
const deux = (n) => String(n).padStart(2, "0"), iso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
/** Une opération déjà faite : « le 28 », dit le 3, c'est le mois dernier. { date, doute } ou {}. */
export function quand(t, X) {
  const P = X.precisions({ ...t }), ici = X.maintenant, p = P.find((y) => y.date), j = P.find((y) => y.jour)?.jour, s = nu(t.s), d = /\bil y a xd(\d+)x\b/.exec(s), o = /\ben xo(\d+)x\b/.exec(s), an = ici.getFullYear(), mo = ici.getMonth(), le = ici.getDate();
  if (j?.jour) { let v = new Date(j.annee ?? an, (j.mois ?? mo + 1) - 1, j.jour); if (v > ici && !j.annee) v = j.mois ? new Date(an - 1, j.mois - 1, j.jour) : new Date(an, mo - 1, j.jour); return { date: iso(v) }; }
  if (p) return { date: p.date };
  if (d) { const x = X.R[+d[1]], n = { jours: 1, semaines: 7 }[x.unite]; if (n) return { date: iso(new Date(an, mo, le - n * x.valeur)) }; if (x.unite === "mois") return { date: iso(new Date(an, mo - x.valeur, le)), doute: true }; }
  if (o) { const x = X.R[+o[1]]; return { date: `${x.annee ?? (x.mois > mo + 1 ? an - 1 : an)}-${deux(x.mois)}-01`, doute: true }; }
  if (/\b(?:semaine derniere|la semaine passee)\b/.test(s)) return { date: iso(new Date(an, mo, le - 7)), doute: true }; return {};
}
const PERIODE = [[/\baujourd hui\b|\bce jour\b|\bdepuis hier\b/, "1j"], [/\bsemaine\b/, "7j"], [/\b(?:ce|un|du|dernier) mois\b|\bmois dernier\b/, "1m"], [/\btrimestre\b/, "3m"], [/\bcette annee\b|\bdepuis janvier\b|\bdepuis le debut de l annee\b/, "an"], [/\b(?:un|1) an\b|\bsur l annee\b|\bannee derniere\b/, "1a"], [/\b(?:cinq|5) ans\b/, "5a"], [/\b(?:dix|10) ans\b/, "10a"]];

const DUREE = { "1 jours": "1j", "7 jours": "7j", "1 semaines": "7j", "1 mois": "1m", "30 jours": "1m", "3 mois": "3m", "12 mois": "1a", "1 ans": "1a", "5 ans": "5a", "10 ans": "10a" };

// --- la phrase ----------------------------------------------------------------------------------------------------------------------------
const cible = (C, element, E) => { if (!C.dit && !C.L.length && element?.type === "portefeuille") { const X = E.actifs.filter((x) => clePortefeuille(x, E.personnes?.[0]?.id) === element.id); if (X.length) return { ids: X.map((x) => x.id), nom: { pea: "PEA", cto: "Compte-titres", "assurance-vie": "Assurance vie", per: "PER" }[enveloppeDe(X[0])] || "ce portefeuille", porte: true, portefeuille: element.id }; } if (C.porte) return { ids: C.L.map((x) => x.id), nom: C.porte.nom, porte: true, ...(C.porte.cle ? { portefeuille: C.porte.cle } : {}) }; if (C.L.length === 1) return { id: C.L[0].id, nom: C.L[0].nom }; if (C.L.length) return { ids: C.L.map((x) => x.id), nom: C.nom || "ce placement" }; const x = !C.dit && !C.global && element?.type === "actif" && E.actifs.find((y) => y.id === element.id); return x ? { id: x.id, nom: x.nom } : null; };
// « 30 € de Nvidia et 20 de Bitcoin » : un morceau par placement, le verbe est gardé. Un morceau sans nom complète celui d'avant.
function morceaux(t, E, element) {
  const L = [], R = [], lire = (m) => citer(m.s, E, { element, brut: m.b }); let i = 0;
  for (const x of [...t.s.matchAll(/,|;|\s(?:et|puis|plus|ainsi que)(?=\s)/g), { index: t.s.length, 0: "" }]) { L.push({ b: t.b.slice(i, x.index), s: t.s.slice(i, x.index) }); i = x.index + x[0].length; }
  for (const m of L) { const c = lire(m), d = R.at(-1); if (d && !(c.dit && (c.L.length || /x[mnt]\d|moitie|tout/.test(m.s)))) { d.b += ` , ${m.b}`; d.s += ` , ${m.s}`; } else if (d && !d.c.dit && !/x[mnt]\d/.test(d.s)) { d.b += ` ${m.b}`; d.s += ` ${m.s}`; d.c = lire(d); } else R.push({ ...m, c }); }
  for (const m of R) m.c = lire(m); return R;
}
// « une Nvidia à 162 », « j'en ai vendu une à 140 » : une part, et son prix
const uneLigne = (s, C, vise, E) => { const L = (C.L.length ? C.L : E.actifs.filter((x) => x.id === vise?.id)).filter(aParts); if (!L.length) return s; const M = [...new Set(L.flatMap((x) => nu(x.nom).split(" ")).concat(C.forts))].filter((w) => w.length > 2 && !/^(?:etfs?|fonds|part|action)$/.test(w)); return s.replace(re(`\\b(une?) (?=(?:seule? )?(?:etf |tracker )?(?:${M.join("|") || "xx"})\\b)`), "$1 action ").replace(/\b(une) (?=(?:a|pour) xm)|\b(une)$/, "$1$2 action "); };
// « Vendu 60 parts et racheté du bitcoin » : chaque morceau suit son propre verbe, sinon celui d'avant. Rend [vendu, sort, achete, verse].
const VERBES = [[VENDU, 0], [`${SORTI.replace(/\|repris\|reprendre/, "")}`, 1], [`${ACHETE}|reprends`, 2], [MIS, 3]].map(([v, i]) => [re(`^(?:(?:et|puis|ensuite|apres|aussi|avec ca|avec|j ai|jai|j en ai|on a|je viens de|en|tout|deja|bien|re|r) )*(?:${v})\\b`), i]);
const actesDe = (s, avant) => { const x = (avant.dit || !/\bpris\b/.test(nu(s))) && VERBES.find(([v]) => v.test(nu(s))); return x ? avant.map((_, i) => i === x[1]) : [...avant]; }; // « j'ai pris 300 € sur mon livret » : au début, le reste de la phrase a déjà tranché
const revenuDuMois = (nom, v) => A("ligne-mettre", { liste: "revenus", nom, montant: v, unefois: true, passee: true, nouveau: true, libre: true });

// « sur mon compte courant », « avec ma carte » : d'où vient l'argent, pas le nom d'un placement.
const COMPTE = /\s(?:(?:et )?l argent (?:est|a ete)(?: \w+)? |(?:est )?arrive\w* )?(?:sur|depuis|avec|du|de|vers|par|via|dans)\s+(?:(?:mon|le|notre|la|ma)\s+)?(?:(?:compte|cpte)\s+(?:courant|cheques?|bancaire|joint|commun|perso\w*|principal|en banque)|carte(?:\s+(?:bancaire|bleue))?|cb|banque)(?=\s|$)/;
export function placement(t, s, X) {
  // Une vente ou un achat déjà fait : le compte se met de côté. L'argent d'une vente y arrive, et la ligne garde son vrai nom.
  if (X.E.parcours === "patrimoine" && (VENTE.test(s) || ACHAT.test(s))) { const x = COMPTE.exec(t.s), sans = x && { b: t.b.slice(0, x.index) + t.b.slice(x.index + x[0].length), s: t.s.slice(0, x.index) + t.s.slice(x.index + x[0].length) }, r = sans && placement(sans, ` ${nu(sans.s)} `.replace(/\s+/g, " ").trim(), X); if (r) { const joint = /joint|commun/.test(x[0]), K = (X.E.mois[X.E.courant]?.comptes || []).filter((k) => (k.type === "commun") === joint), ici = /compte|cpte|banque/.test(x[0]) && (K.length === 1 ? K[0].id : "compte"); for (const y of [...r.actions, ...(r.question?.choix || []).flatMap((c) => c.actions || [])]) if (ici && y.nom === "actif-mouvement" && !y.args.argent) y.args.argent = ici; return r; } }
  const { R, E, element } = X, a = (rx) => rx.test(s), mont = [...s.matchAll(/xm(\d+)x/g)].map((m) => R[+m[1]]);
  const cru = /^\s*(?:r?achetés?|r?achetées?)(?!\p{L})/iu.test(t.b), futur = a(FUTUR), dit = a(QUESTION), suite = (v) => X.verbe === v && /^(?:aussi |encore )?(?:une? |xm|xn|xt|la moitie|tou)/.test(s) && ((c) => c.L.length || c.bien || !c.dit)(citer(s, E, { element, brut: t.b }));
  const vendu = !futur && (a(VENTE) || suite("vente")), sort = !vendu && !futur && (a(RETRAIT) || a(MOINSUR) || a(PRIS)), achete = !futur && (a(ACHAT) || cru || suite("achat")), verse = !achete && !futur && (a(VERSE) || a(PLUSSUR));
  // « J'ai acheté 2 Air Liquide à 170 € » : un titre connu, avec un nombre de parts, est un placement et jamais une course.
  const titre = (c) => c.forts.some((w) => decouper(w)), parts0 = achete && mont.length && !dit && /x[mn]\d+x.*xm\d+x|\b(?:actions?|parts?|titres?)\b/.test(s) && !a(/\b(?:chez|essence|plein|gasoil|carburant)\b/); if (E.parcours !== "patrimoine" && parts0) { const c = citer(s, E, { brut: t.b }); if (titre(c)) return fini(A("actif-mouvement", { nom: c.nom, sens: "achat", montant: mont[0].centimes })); }
  if (E.parcours !== "patrimoine") { // ailleurs, ce qu'on vend est une rentrée d'argent, jamais une dépense
    if (!vendu || !mont.length || dit) return null; const q = quantites(s, R), C = citer(s, E, { brut: t.b }), v = q.montant ?? (q.prix ? Math.round(q.prix * (q.quantite || 1)) : mont.at(-1).centimes);
    return v ? fini(revenuDuMois(C.dit ? `Vente ${C.nom}` : "Vente", v)) : null;
  }
  const C = citer(s, E, { element, brut: t.b }), vise = cible(C, element, E), actifs = C.L.length ? C.L : vise ? E.actifs.filter((x) => (vise.ids || [vise.id]).includes(x.id)) : [], fin = actifs.some((x) => classeDe(x).financier), parts = actifs.some(aParts), nomme = !!vise;
  const lu = !vise ? {} : vise.id && E.actifs.filter((x) => nu(x.nom) === nu(vise.nom)).length === 1 ? { nom: vise.nom } : vise, mouvement = (v, args) => A("actif-mouvement", { ...v, ...args }), sur = (q) => { const { bizarre, dejaDit, nu: _, ...r } = q; return r; };

  // ----- une question, ou un projet : on répond avec ses chiffres, sans rien écrire
  if (a(/\bbouclier\b/) || (dit && a(/\brecupere\w*\b.*\b(?:mise|investi\w*|depart)\b|\bpart (?:deja )?recuperee?\b/))) return a(OUVRE) && !dit ? fini(A("aller", { ecran: "bouclier" })) : fini(A("lire", { quoi: "bouclier", ...(nomme && fin ? lu : {}) }));
  if ((a(/\bseuil\b|\bplafond\b|\b(?:avant|sans) (?:(?:de |d )?(?:payer|etre) )?(?:(?:l|d|les|des|de l) )?(?:impots?|taxes?|imposable|imposee?|taxee?|imposition)\b/) && a(/\bcryptos?\b|\bventes?\b/) && !vendu) || (mont.length === 1 && mont[0].centimes === 30500 && !vendu && !achete)) return fini(A("lire", { quoi: "seuil" }));
  if (a(IMPOT) && (dit || futur || a(/\bje (?:paie|paye|vais payer|dois)\b/)) && (nomme || a(/\b(?:vend\w*|ventes?|plus values?|placements?|bourse|cryptos?|dividendes?)\b/)) && !(mont.length && !a(/\bvend|\bretire/))) return fini(A("lire", { quoi: "impot", ...(vise ? { ...lu, ...sur(quantites(s, R)) } : {}) }));
  if (a(/\bva(?:s|is|ut mieux)? (?:pas )?(?:re)?(?:monter|baisser|chuter|grimper|exploser|augmenter|descendre|continuer)\b/) || (a(/\b(?:dois|devrais|devrait|doit|faut|faudrait|conseill\w*|interessant|bon moment|vaut mieux|mieux de|bonne idee|raison)\b/) && !a(IMPOT) && !mont.length)) return null; // un avis, une prévision : jamais ici
  if (nomme && fin && futur && a(/\b(?:re)?vend\w*|\bliquid\w*|\brecuper\w*|\bretir\w*/)) return fini(A("lire", { quoi: "impot", ...lu, ...sur(quantites(s, R)) }));
  if (a(GAIN) && !vendu && !achete && !mont.length && !a(/\bpar mois\b|\bsalaire\b/) && ((nomme && fin) || (dit && a(MONDE) && !C.forts.length))) { const d = /\bxd(\d+)x\b/.exec(s), du = d && R[+d[1]], k = (du && DUREE[`${du.valeur} ${du.unite}`]) || PERIODE.find(([r]) => r.test(s))?.[1]; if (nomme && !k && a(/\b(?:gagne|perds?|positif|vert) ou\b/)) return fini(A("lire", { quoi: "patrimoine", ...lu })); return fini(A("lire", { quoi: "gain", ...(nomme ? lu : a(/\bcryptos?\b/) ? { classe: "crypto" } : {}), ...(k ? { periode: k } : {}) })); }
  if (dit && nomme && fin && !mont.length && !a(/\b(?:acheter|choisir|prendre|investir|epargner|placer|mettre)\b/) && a(/\bvaut|\bvalent|\bvaleur|\bprix|\bcours|\bcote|\bj ai\b|\bcombien\b|\bva\b|\bporte\b|\bevolue\b|\bdonne quoi\b/)) return fini(A("lire", { quoi: /\bxd\d/.test(s) && a(/\bdepuis|\bsur\b|\ben\b/) ? "gain" : "patrimoine", ...lu, ...(/\bxd\d/.test(s) && DUREE[((x) => `${x.valeur} ${x.unite}`)(R[+/\bxd(\d+)x/.exec(s)[1]])] ? { periode: DUREE[((x) => `${x.valeur} ${x.unite}`)(R[+/\bxd(\d+)x/.exec(s)[1]])] } : {}) }));
  if (dit && !nomme && !mont.length && a(MONDE) && !C.forts.length && a(/\b(?:font|valent|vaut|vaux|representent?|pesent?)\b/) && !a(/\b(?:c est quoi|definition|en general)\b/)) return fini(A("lire", { quoi: "patrimoine", ...(a(/\bcryptos?\b/) ? { classe: "crypto" } : {}) }));
  if (dit && !vendu && !achete && !sort && !verse) return null;
  // « je n'ai plus de Nvidia » : vendu, ou une ligne notée par erreur ? On demande.
  if (nomme && !mont.length && a(/^(?:je|on|j) (?:n )?(?:ai|a|possede|detiens?) plus (?:d |de |du |des |mes |mon |ma |aucune? |une? |rien )/)) return poser(`Tu as vendu tout ton « ${vise.nom} » ?`, [{ texte: "Oui, tout vendu", actions: [mouvement(vise, { sens: "vente", part: 100, ...quand(t, X) })] }, { texte: "Non, supprime la ligne", actions: [A("actif-supprimer", vise)] }]);

  // ----- un ordre : Pépite n'en passe jamais, mais elle peut noter ce qui est déjà fait
  if (a(ORDRE) && !cru && nomme && !vendu) return poser("Je ne passe jamais d’ordre à ta place. Tu l’as déjà vendu ? Je le note.", [{ texte: "Oui, c’est déjà fait", actions: [mouvement(vise, { sens: "vente", ...sur(quantites(s, R)) })] }, { texte: "Non, pas encore", actions: [A("impossible", { quoi: "courtier" })] }]);
  if (futur) return null;
  // ----- « j'ai viré 200 € du livret A vers mon compte », « … sur mon assurance vie » : l'argent change de place, en une seule opération
  const tr = mont.length === 1 && !vendu && a(re(`\\b${FAIT} (?:re)?(?:vir|transf|bascul|deplac|pass|envoy|rapatri|mis|vers|bouge)`)) && /\bxm\d+x (?:du|de|d|des|depuis) (.+?) (?:vers|sur|au|aux|a|dans) (.+)$/.exec(s); if (tr) {
    const un = (y) => { const L = citer(y, E).L.filter((x) => classeDe(x).financier && !aParts(x)); return L.length === 1 ? L[0] : null; }, de = un(tr[1]), vers = de && un(tr[2]);
    if (de && vers?.id !== de.id) return { ...fini(mouvement({ id: de.id, nom: de.nom }, { sens: "vente", montant: mont[0].centimes, ...(vers ? { argent: vers.id } : /\bcomptes?\b/.test(tr[2]) ? { argent: "compte" } : {}), ...quand(t, X) })), doute: !vers && !/\bcomptes?\b/.test(tr[2]) };
  }
  // ----- « mon livret A m'a rapporté 12 € » : des intérêts ; pour un titre, dividende ou plus-value ?
  if (mont.length === 1 && nomme && fin && !vendu && !achete && a(/\b(?:m|nous) a (?:deja )?rapporte\b/)) { const recu = mouvement(vise, { sens: "revenu", montant: mont[0].centimes, ...quand(t, X) }); return parts ? poser(`${eur(mont[0].centimes)}, c’est un dividende que tu as reçu ?`, [{ texte: "Oui, un dividende", actions: [recu] }, { texte: "Non, sa valeur a monté", actions: [A("actif-mettre", vise)] }]) : fini(recu); }
  // ----- « j'ai échangé 100 € de bitcoin contre de l'ethereum »
  const troc = /^(.*\b(?:echange\w*|converti\w*|swap\w*|troque\w*|vendu\w*)\b.*?) (contre|en) (.+)$/.exec(s); if (troc && a(re(`\\b${FAIT} (?:echange|converti|swap\\w*|troque|vendu)`)) && (troc[2] === "contre" || !/vendu/.test(troc[1]))) {
    const c1 = citer(troc[1], E, { element, brut: t.b }), c2 = citer(troc[3], E, { brut: t.b }), v = cible(c1, element, E); if (v && (c2.L.length || c2.bien || c2.dit) && !/^(?:des |les )?(?:euros?|especes|cash|liquide)/.test(troc[3])) { const q2 = quantites(troc[3], R), q1 = quantites(troc[1], R), nom = c2.L.length === 1 ? c2.L[0].nom : c2.nom; return fini(mouvement(v, { sens: "echange", ...sur(q1), contre: nom, ...(c2.L.length === 1 ? { contreId: c2.L[0].id } : {}), ...(q2.quantite ? { recu: q2.quantite } : {}), ...((d) => (d.date ? { date: d.date } : {}))(quand(t, X)) })); }
  }

  const date = quand(t, X), le = date.date ? { date: date.date } : {}, douteux = { doute: !!date.doute || !!C.reste, resteDit: C.reste ? [C.reste] : [] };
  // ----- un dividende, des intérêts, des frais
  if (mont.length && !vendu && !achete && !verse && (a(REVENU) || (a(/\bloyers?\b/) && actifs.some((x) => ["scpi", "opci"].includes(x.classe)))) && !a(/\b(?:credit|emprunt|pret)\b/)) {
    const m = quantites(s, R).montant ?? mont[0].centimes, interets = a(/\binterets?\b/) && !a(/\bdividendes?\b/); if (nomme && fin) return { ...fini(mouvement(vise.portefeuille && !interets ? { ...vise, portefeuille: undefined } : vise, { sens: "revenu", montant: m, ...le })), ...douteux };
    if (interets && !a(/\blivrets?\b/)) return null; const L = E.actifs.filter((x) => classeDe(x).financier && (interets ? classeDe(x).nature === "garanti" : aParts(x)) && mesurer(x).valeur > 0), revenu = revenuDuMois(interets ? "Intérêts" : `Dividendes${C.dit ? ` ${C.nom}` : ""}`, m);
    return L.length ? poser(C.dit ? `Je ne trouve pas « ${C.nom} » dans ton patrimoine. Ces ${eur(m)} viennent de quel placement ?` : `Quel placement t’a versé ces ${eur(m)} ?`, [...L.slice(0, 6).map((x) => ({ texte: x.nom, actions: [mouvement({ id: x.id, nom: x.nom }, { sens: "revenu", montant: m, ...le })] })), { texte: "Un autre, range-le dans mes revenus", actions: [revenu] }]) : fini(revenu);
  }
  if (!mont.length && !vendu && !achete && !verse && a(/\b(?:dividendes?|coupons?|staking)\b/) && a(/\b(?:recu\w*|touche\w*|verse\w*|tombe\w*|percu\w*|arrive\w*)\b/)) { if (nomme && fin) return fini(mouvement(vise, { sens: "revenu", ...le })); const T = E.actifs.filter((x) => classeDe(x).financier && aParts(x) && mesurer(x).valeur > 0); if (T.length) return poser("De quel placement ?", T.slice(0, 7).map((x) => ({ texte: x.nom, actions: [mouvement({ id: x.id, nom: x.nom }, { sens: "revenu", ...le })] }))); }
  if (mont.length === 1 && nomme && fin && !vendu && !achete && !verse && a(/\bfrais\b|\bcommissions?\b|\bcourtage\b/)) return fini(mouvement(vise, { sens: "frais", montant: mont[0].centimes, ...le }));

  // ----- vendu, acheté, versé, retiré : déjà fait
  if (vendu || sort || achete || verse) {
    const vente = vendu || sort, sens = vente ? "vente" : "achat", B = morceaux(t, E, element), F = [], reste = []; let doute = !!date.doute, heritage = null; let actes = [vendu, sort, achete, verse];
    const chez = (x) => re(`\\bchez (?:le |la |l )?(?:${nu(x.nom).split(" ").filter((w) => w.length > 2).join("|") || "xx"})\\b`).test(s);
    for (const m of B) {
      actes = actesDe(m.s, actes); actes.dit = true; const [vendu, sort, achete, verse] = actes, vente = vendu || sort, sens = vente ? "vente" : "achat";
      const sm = uneLigne(nu(m.s), m.c, vise, E), q = quantites(sm, R, { heritage }), v = cible(m.c, element, E) || (B.length === 1 ? vise : null), L = v ? E.actifs.filter((x) => (v.ids || [v.id]).includes(x.id)) : [];
      if (q.nu && L.length && L.every((x) => !aParts(x))) { q.montant = Math.round(q.quantite * 100); delete q.quantite; } // « ajoute 200 à mon livret A » : un livret se compte en euros
      const args = { sens, ...sur(q), ...le }, unite = re(`\\b${MOTPART}\\b`).test(sm) || (titre(m.c) && !!q.quantite) || (m.c.bien && ["bourse", "crypto", "metaux"].includes(classeDe({ classe: m.c.bien.classe }).groupe));
      if (q.montant !== undefined && !q.quantite) heritage = "euros"; else if (q.quantite) heritage = "parts";
      if (L.length && (vendu || (L.every((x) => classeDe(x).financier) && (sort || !L.every(chez))))) { // une voiture se vend, on n’en « retire » pas 100 €
        // « mis de côté sur mon Livret A » : comprendre.js le fait déjà, avec le plan du mois
        if (verse && !a(PLUSSUR) && L.every((x) => !aParts(x)) && !F.length) return null;
        doute ||= !!q.bizarre || !!m.c.reste; if (m.c.reste) reste.push(m.c.reste); F.push(mouvement(v, args)); continue;
      }
      const nom = m.c.nom;
      if (!vente) { if (F.length ? nom : achete && unite && nom && (q.quantite || q.montant || q.prix)) { F.push(mouvement({ nom, ...((!m.c.bien || m.c.bien.classe === "action") && /\bactions?\b/.test(sm) ? { genre: "action" } : !m.c.bien && /\b(?:msci|stoxx|nasdaq|emerging|emergents|trackers?|etfs?)\b/.test(sm) ? { genre: "etf" } : {}), ...(m.c.env ? { enveloppe: m.c.env } : {}) }, args)); continue; } if (F.length) continue;
        // « 3 LVMH à 600 € » : un nom propre qu'on achète par plusieurs, on demande au lieu de deviner
        if (achete && nom && q.quantite && B.length === 1 && (!reconnaitre(nom) || (q.quantite > 1 && connu(nom)?.genre === "action")) && new RegExp(`(?:^|\\s)(?!${nom[0]}[a-zà-ÿ]*s(?:\\s|$))[A-Z][\\p{L}&.-]+`, "u").test(t.b.replace(/^\s*\S+(?:\s+ai)?/u, ""))) return { ...poser(`« ${nom} », c’est quoi pour toi ?`, [{ texte: "Un placement", actions: [mouvement({ nom, genre: "action" }, args)] }, ...(q.montant ?? q.prix ? [{ texte: "Une dépense", actions: [A("depense-noter", { montant: q.montant ?? Math.round(q.prix * q.quantite), note: nom })] }] : [])]), resteDit: [] }; return null; } // un achat que rien ne rattache à un placement reste une dépense ou une charge
      if (sort) return F.length ? { ...fini(...F), doute: true, resteDit: [...reste, m.b.trim()] } : null;
      const argent = q.montant ?? (q.prix ? Math.round(q.prix * (q.quantite || 1)) : null);
      if (!nom) {
        if (!argent && !q.quantite && !q.part) return F.length ? { ...fini(...F), doute, resteDit: reste, verbe: sens } : null; const T = E.actifs.filter((x) => classeDe(x).financier && aParts(x) && mesurer(x).valeur > 0); if (!T.length) return argent ? fini(revenuDuMois("Vente", argent)) : null;
        return poser(`${argent ? `${eur(argent)}, t` : "T"}u as vendu quel placement ?`, [...T.slice(0, 6).map((x) => ({ texte: x.nom, actions: [mouvement({ id: x.id, nom: x.nom }, args)] })), ...(argent ? [{ texte: "Autre chose, c’est une rentrée d’argent", actions: [revenuDuMois("Vente", argent)] }] : [])]);
      }
      if (argent && !unite && /\b(?:mon|ma|mes|notre|nos|un|une|des)\b/.test(sm) && !/xm\d+x (?:de|d)\b/.test(sm)) { F.push(revenuDuMois(`Vente ${nom.toLowerCase()}`, argent)); continue; }
      return poser(`Je ne trouve pas « ${nom} » dans ton patrimoine. C’est quoi pour toi ?`, [...(argent ? [{ texte: "Une rentrée d’argent du mois", actions: [revenuDuMois(`Vente ${nom}`, argent)] }] : []), { texte: "Un placement à ajouter d’abord", actions: [A("aller", { ecran: "ajouter-actif" })] }]);
    }
    return F.length ? { ...fini(...F), doute, resteDit: reste, verbe: sens } : null;
  }

  // ----- le prix ou la valeur du jour
  if (mont.length === 1 && a(VAUT) && !X.liste) {
    if (nomme) { if (C.porte || (!parts && C.bien)) return null; const une = a(/\b(?:cours|prix|l action|la part|le titre|chacune?|l unite|piece)\b/); return { ...fini(A("actif-mettre", { ...vise, montant: mont[0].centimes, ...(mont[0].autre ? { autre: mont[0].autre } : {}), ...(parts && une ? { unite: true } : {}) })), ...douteux }; }
    if (a(/\b(?:vaut|valent|cotent?)\b/) && !C.bien && C.dit && C.dit.split(" ").length < 5) return fini(A("actif-mettre", { nom: C.nom, montant: mont[0].centimes }));
  }
  // ----- ouvrir un portefeuille, ou la fiche d'une ligne
  if (!mont.length && C.porte && (a(OUVRE) || s.split(" ").length < 4)) return fini(A("portefeuille-voir", { nom: C.porte.nom, ...(C.porte.cle ? { portefeuille: C.porte.cle } : {}) }));
  if (!mont.length && !/x[nt]\d/.test(s) && C.L.length && fin && !C.reste && !a(/\bventes\b/) && (a(OUVRE) || s.split(" ").every((w) => !VIDES.has(w) || /^(?:mon|ma|mes|le|la|les|l|a)$/.test(w))) && !a(/\b(?:supprim|enlev|effac|renomm|vir)\w*/)) return fini(A("actif-fiche", vise));
  return null;
}
