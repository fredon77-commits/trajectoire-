// Ce qui se dit n'est pas ce qui s'écrit : la reconnaissance vocale rend les « euh », les mots repris, les nombres en lettres et des mots pris pour d'autres.
//   ecrit(phrase)       la même phrase, comme la personne l'aurait tapée : « j'ai payé euh cinquante euros non pardon soixante » → « j'ai payé 60 euros »
//   autrement(phrase)   une tournure de l'oral ramenée à une façon de dire que Pépite connaît. Pour comprendre seulement, jamais montrée.
// Pur : rien n'est écrit, aucun micro. Une phrase tapée au clavier ne passe jamais ici.
import { reperer, sans } from "./nombres.js";

const G = "(?<![\\p{L}\\d])", D = "(?![\\p{L}\\d])", re = (s, f = "giu") => new RegExp(s.replaceAll("‹", G).replaceAll("›", D), f);
const CHIFFRE = "(?:un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille|z[ée]ro)", UNITE = "(?:deux|trois|quatre|cinq|six|sept|huit|neuf|[2-9])";

/* --- mots pris pour d'autres, seulement là où l'autre lecture n'a pas de sens --- */
const SIGLES = new Set("caf edf pea lep ldds cto etf per pel cel scpi apl rsa lvmh sncf ratp bnp lcl csg dca axa mma sfr urssaf".split(" "));
const EPELE = { pé: "p", peu: "p", eu: "e", é: "e", euh: "e", té: "t", effe: "f", ef: "f", cé: "c", dé: "d", esse: "s", elle: "l", èle: "l", vé: "v", hache: "h" };
const PRIS = [
  [re("^je\\s+(?=(?:re)?(?:(?:pay|achet|d[ée]pens|vers|vir|retir|touch|mang|r[ée]gl)é›|mis›|re[çc]u›|eu›|vendu›))"), "j'ai "], [re("^(?:g|jet|jé|j'[ée]|j'est|j'es|j ai|j'ait|gé)\\s+(?=(?:re)?(?:(?:pay|achet|d[ée]pens|vers|vir|retir|touch|gagn|mang|claqu|r[ée]gl)(?:[ée]|er)›|mis›|pris›|fait›|re[çc]u›|eu›|vendu›))"), "j'ai "],
  [re("^(?:en\\s+l[èe]ve|[ée]l[èe]ve|en\\s+levez?)\\s+(?=(?:l[ea]s?\\s|l'|mon\\s|ma\\s|mes\\s))"), "enlève "], [re("^(?:[àa]\\s+joute[rz]?|a\\s+jout[ée]|à\\s+jouter)›"), "ajoute"], [re("^(?:mai|m'est|m[eè]t|mets?\\s+moi)\\s+(?=(?:l[ea]s?\\s|l'|mon\\s|ma\\s|mes\\s))"), "mets "],
  [re("‹(vingt|trente|quarante|cinquante|soixante)\\s+(?=\\1[\\s-]+[\\p{L}-]+\\s+(?:euros?|balles)›)"), ""], [re("‹quatre[\\s-]+(?:vins?|vain)›"), "quatre-vingt"], [re(`‹(?:vin|vins|vain)\\s+(?=${CHIFFRE}›|euros?›|balles›)`), "vingt "], [re(`‹(${UNITE})\\s+(?:sans|sang|100)\\s+(?=${CHIFFRE}›|euros?›|balles›)`), "$1 cent "],
  [re(`(?<!(?:vivre|rester?|faire|finir|tenir|passer|jours?|mois|semaines?|fait|tenu|parti)\\s)‹(?:sans|sang)\\s+(?=(?:${CHIFFRE}\\s+){1,3}(?:euros?|balles)›|euros?›|balles›)`), "cent "],
  [re("‹(?:saint|sain|sein|ceint)\\s+(?=cents?›|euros?›|mille›)"), "cinq "], [re("‹(?:cette|set|sète)\\s+(?=cents?›|euros?›|mille›)"), "sept "], [re("‹(?:si|scie|sis)\\s+(?=cents?›|euros?›)"), "six "], [re("‹(?:dis|dit)\\s+(?=euros?›)"), "dix "],
  [re("(?<=\\d\\s|\\d)heureux›"), " euros"], [re("‹(?:la|ma)\\s+caf[ée]›"), "la CAF"], [re("‹livret\\s+(?:[àa]h?|ha)›"), "livret A"], [re("‹bit\\s+co(?:in|ins|ïns?)›"), "bitcoin"], [re("‹net\\s+flix›"), "Netflix"], [re("‹(la|ma|une)\\s+boxe›"), "$1 box"], [re("‹l'\\s?oyer›|‹loy[ée]s?›"), "loyer"],
  [re("^(?:cette|ses|ces|sait|set|c'était)\\s+tout[.!]?$"), "c'est tout"], [re("‹total\\s+[ée]nergies?›"), "TotalEnergies"], [re("‹(?:l|un)\\s?'?\\s?ep›"), "LEP"],
];
// « 13h49 », « 13:49 » : un prix, sauf si la phrase parle vraiment d'une heure.
const HEURE = re("‹(\\d{1,3})\\s?(?:h|:)\\s?(\\d{2})›(\\s*(?:€|euros?›))?"), HORAIRE = re("‹(?:rendez[- ]vous|rdv|r[ée]veil\\p{L}*|rappel\\p{L}*|alarme|heures?|train|avion|horaires?|ouvr\\p{L}*|ferm\\p{L}*|jusqu'[àa]|vers|avant|parking|m[ée]nage|cours|garde|travail\\p{L}*|bouloss?t?)›", "iu");

/* --- hésiter, redire, se reprendre --- */
const EUH = re("(?:\\s*[,.…]*\\s*)‹(?:e+u+h+|h+eu+h*|hu+m+|hm+|mh+m*|bah|beh?n|b[ée])›(?:\\s*[,.…]+)?"), PAUSE = "…", ENTRE = `[\\s,.;:${PAUSE}]`;
const REPRISE = `(?:ah\\s+|oh\\s+|mais\\s+|et\\s+|ou\\s+|euh\\s+)*(?:non|nan|pardon|enfin|plut[ôo]t|oups|zut|mince|attends?|excuse[sz]?(?:-|\\s)moi|d[ée]sol[ée]e?|correction|je\\s+(?:veux|voulais)\\s+dire|je\\s+me\\s+(?:suis\\s+)?tromp\\p{L}*|je\\s+(?:rectifie|corrige)|j'ai\\s+dit\\s+n'importe\\s+quoi|(?:c'est\\s+)?pas\\s+[çc]a|en\\s+fait)`;
const APRES = "(?:c'est|c'[ée]tait|c'est\\s+plut[ôo]t|plut[ôo]t|[àa]|de|d'|le|la|les|il\\s+est|ça\\s+fait|du\\s+coup|pour)", MARQUE = new RegExp(`^(.*?)${ENTRE}*(?<![\\p{L}'])${REPRISE}(?:${ENTRE}+${REPRISE})*(?:${ENTRE}+${APRES})*${ENTRE}*$`, "iu");
const NOMBRE = re(`^${CHIFFRE}$`, "iu"), mots = (s) => s.split(/[\s'-]+/).filter(Boolean);
// « le loyer le loyer », « j'ai j'ai » : dit deux fois. « Vingt vingt » est un prix, « nous nous » une vraie tournure.
const double = (t) => { for (let i = 0, avant; i < 4 && avant !== t; i++) { avant = t; t = t.replace(/(?<![\p{L}\d'-])(\p{L}[\p{L}'-]*(?:\s+\p{L}[\p{L}'-]*){0,2})(?:\s+\1)+(?![\p{L}\d'-])/giu, (x, a) => (mots(a).some((m) => NOMBRE.test(m)) || /^(?:nous|vous|tout|très)$/i.test(a) ? x : a)); } return t; };
const valeur = (x) => (x.type === "montant" ? x.centimes / 100 : x.type === "jour" ? x.jour : x.valeur), pareil = (a, b) => a.type === b.type && (a.type !== "nombre" || sans(a.unite).replace(/s$/, "") === sans(b.unite).replace(/s$/, ""));
const dire = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ","));
/** « Trois mille euh deux cents » : le même nombre qui continue. « Cinquante euh soixante » : elle se reprend. « Treize euh quarante-neuf » : des euros, puis des centimes. */
function unis(a, b) {
  if (a.type !== "montant" || b.type !== "montant" || a.devise || a.autre || b.autre) return null; const x = valeur(a), y = valeur(b); if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (x >= 20 && x % 10 === 0 && y > x && y < x + 10) return y; // « vingt vingt-deux » : elle a buté sur le mot
  if (y > 0 && ((x >= 1000 && x % 1000 === 0 && y < 1000) || (x >= 100 && x % 100 === 0 && y < 100) || (x >= 20 && x < 100 && x % 10 === 0 && y < 10))) return x + y; return x < 100 && y >= 10 && y < 100 && (y / x > 1.6 || y / x < 0.6) ? x + y / 100 : null;
}
function reprendre(t) {
  for (let tour = 0; tour < 4; tour++) {
    const R = reperer(t); let fait = false;
    for (let j = 1; j < R.length && !fait; j++) for (let i = j - 1; i >= 0 && !fait; i--) {
      const a = R[i], b = R[j], trou = t.slice(a.fin, b.debut), dernier = i === j - 1; if (!pareil(a, b)) continue;
      const nu = new RegExp(`^${ENTRE}*${PAUSE}${ENTRE}*(?:attends?${ENTRE}*)?$`, "iu").test(trou), m = nu ? ["", ""] : MARQUE.exec(trou); if (!m || (!dernier && (a.type !== "nombre" || nu)) || mots(m[1]).length > (dernier ? 6 : 14)) continue;
      const u = nu ? unis(a, b) : null, suite = t.slice(b.fin), devise = b.type === "montant" && a.devise && !b.devise ? " euros" : "", neuf = u !== null ? `${dire(u)}${b.devise ? " euros" : ""}` : `${b.texte}${devise}`; if (u === null && nu && a.devise && !b.devise) continue; // « vingt euros… cinquante » : des centimes
      const redit = /^\s*(?:de|d'|en|pour|du|des|chez|au|aux|sur|dans)(?![\p{L}])/iu.test(suite) || !m[1].trim(); // la fin est redite elle aussi : elle remplace tout
      t = `${t.slice(0, a.debut)}${neuf}${redit ? "" : ` ${m[1].trim()}`}${suite}`; fait = true;
    }
    if (!fait) break;
  }
  // « … de resto, non, de courses » : c'est le poste qui change.
  return t.replace(new RegExp(`(?<![\\p{L}\\d'])(?:de|d'|en|pour|du|des|chez|au|aux)\\s*[\\p{L}'-]+(?:\\s[\\p{L}'-]+)?${ENTRE}+${REPRISE}(?:${ENTRE}+${REPRISE})*${ENTRE}+(?:c'est\\s+|c'[ée]tait\\s+)?((?:de|d'|en|pour|du|des|chez|au|aux)(?:\\s+|(?<='))[\\p{L}'][^\\d]*)$`, "iu"), "$1");
}
/** Les nombres dits en lettres deviennent des chiffres, sauf « un », et sauf quand deux lectures sont possibles : là, Pépite demandera. */
function chiffrer(t) {
  for (const x of reperer(t).reverse()) {
    if (x.autre || x.environ && /aine|ier/i.test(x.texte) || !["montant", "nombre", "jour", "duree"].includes(x.type)) continue; const v = valeur(x), lettres = re(`^(?:moins\\s+)?${CHIFFRE}›`, "iu"); if (!lettres.test(x.texte) || v < 2) continue;
    const signe = /^moins\s+/i.exec(x.texte)?.[0] || "", unite = x.type === "nombre" || x.type === "duree" ? ` ${/\p{L}+$/u.exec(x.texte)[0]}` : x.type === "montant" && x.devise ? (/balles?$/i.test(x.texte) ? " balles" : v < 1 ? "" : " euros") : x.type === "jour" && x.texte.trim().split(/\s+/).some((m) => /^[a-zéû]{3,}$/i.test(m) && !NOMBRE.test(m)) ? null : ""; if (unite === null || (x.type === "montant" && v < 1)) continue;
    t = `${t.slice(0, x.debut)}${signe}${dire(Math.abs(v))}${unite}${t.slice(x.fin)}`;
  }
  return t;
}
// Sans ponctuation, « je gagne 1 800 euros mon loyer c'est 600 » se lit de travers : une virgule là où une autre ligne commence.
const LIGNE = re("(?<=\\d(?:\\s*(?:€|euros?|balles|par\\s+mois))?)\\s+(?=(?:et\\s+|puis\\s+|ensuite\\s+|après\\s+)?(?:mon|ma|mes|le|la|les|l')\\s*[\\p{L}'-]+(?:\\s[\\p{L}'-]+){0,2}?\\s+(?:c'est|est\\s+[àa]|il\\s+est\\s+[àa]|elle\\s+est\\s+[àa]|[àa])\\s+\\d)");
/** La phrase entendue, comme elle se serait tapée. */
export function ecrit(phrase) {
  const brut = String(phrase ?? "").replace(/[’ʼ]/g, "'").replace(/\s+/g, " ").trim(); if (!brut) return ""; let t = brut;
  t = t.replace(/(?<![\p{L}\d'])\p{L}{1,5}(?:[\s.]+\p{L}{1,5}){2,4}(?![\p{L}\d'])/gu, (x) => { const L = x.split(/[\s.]+/); for (let n = L.length; n > 2; n--) for (let i = 0; i + n <= L.length; i++) { const P = L.slice(i, i + n), s = P.map((m) => (m.length === 1 ? m : EPELE[m.toLowerCase()] ?? "?")).join("").toLowerCase(); if (P.filter((m) => m.length === 1).length > 1 && SIGLES.has(s)) return [...L.slice(0, i), s.toUpperCase(), ...L.slice(i + n)].join(" "); } return x; });
  t = t.replace(EUH, (x, i) => (i === 0 ? "" : ` ${PAUSE} `)).trim(); if (!/[\p{L}\d]/u.test(t)) return brut; for (const [r, y] of PRIS) t = t.replace(r, y);
  if (!HORAIRE.test(t)) t = t.replace(HEURE, (x, a, b) => `${a},${b} euros`);
  t = reprendre(double(t.replace(new RegExp(`(?:\\s*${PAUSE}\\s*)+`, "g"), ` ${PAUSE} `))); t = double(t.replace(/(?<=\S)\s+attends?(?=\s+\S)|(?:^|\s+)attends?\s+(?=\p{L}+.*\d)/giu, (x, i) => (/\S/.test(t.slice(0, i)) ? "" : x)).replaceAll(PAUSE, " ").replace(/\s+/g, " ").trim());
  t = chiffrer(t).replace(LIGNE, ", ").replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[\s,.;]+/, "").trim(); return t || brut;
}

/* --- des tournures de tous les jours --- */
const N = "(\\d[\\d ]*(?:[.,]\\d+)?(?:\\s*(?:€|euros?|balles))?)", LA = "(?:l[ea]s?\\s+|l'|mon\\s+|ma\\s+|mes\\s+)?", PAS_ACHAT = "(?!(?:abonnement|cr[ée]dit|pr[êe]t|forfait|loyer|assurance|compte|livret|salaire|prime|virement|budget|revenu|charge|d[ée]pense|part|action|matelas|etf|mutuelle|pension|aide)s?›)";
const TOURS = [
  [re("‹je\\s+viens\\s+(?:juste\\s+)?de\\s+faire\\s+(?=l[ea]s?\\s)"), "j'ai fait "], [re("‹(?:j'ai|on\\s+a)\\s+(?:d[ée]jeun[ée]|d[iî]n[ée]|mang[ée])\\s+(?:dehors|[àa]\\s+l'ext[ée]rieur)(?:\\s+pour)?\\s+(?=\\d)"), "j'ai payé de restaurant "], [re(`‹(?:limiter?|plafonner?|bloquer?)\\s+${LA}([\\p{L}][\\p{L}' -]*?)\\s+à\\s+${N}$`), "mets le budget $1 à $2"],
  [re("^(?:bon\\s+)?j'ai\\s+regardé\\s+(?:ma\\s+banque|mon\\s+compte)\\s+(?:et\\s+)?(?:j'ai|il\\s+(?:y\\s+a|reste)|j'en\\s+suis\\s+à|je\\s+suis\\s+à)\\s+(\\d.*)$"), "j'ai $1 sur mon compte"], [re("^j'en\\s+suis\\s+où\\s+(?=(?:dans|en|avec|pour|sur)\\s)"), "j'en suis à combien "], [re("^(?:qu'est-ce\\s+que\\s+j'ai|j'ai\\s+quoi)\\s+comme\\s+(charges|revenus|dépenses|comptes|abonnements).*$"), "c'est quoi mes $1"], [re("^(?:qu'est-ce\\s+qu'il\\s+(?:me\\s+)?reste|il\\s+(?:me\\s+)?reste\\s+quoi)\\s+à\\s+payer.*$"), "qu'est-ce qui passe encore"],
  [re("(?<=\\d(?:\\s*(?:€|euros?|balles))?)\\s+(?:maintenant|tout\\s+rond|pile|environ)$"), ""],
  [re("^(?:non\\s+|euh\\s+)?(?:supprime|efface|enlève|retire)(?:[\\s-]+(?:l[ea]|ça))?$"), "annule"], [re("‹je\\s+viens\\s+(?:juste\\s+)?de\\s+(?:mettre|payer|faire|dépenser|prendre)\\s+(?=(?:pour\\s+)?\\d)"), "j'ai payé "], [re("‹je\\s+viens\\s+(?:juste\\s+)?d(?:'|e\\s+)acheter\\s+"), "j'ai acheté "],
  [re(`‹(?:je\\s+|on\\s+)?(?:sors|sort|reviens|revient|rentre)\\s+(?:juste\\s+)?(?:de\\s+)?(chez\\s+[\\p{L}' -]+?),?\\s+(?:et\\s+)?(?:j'en\\s+ai\\s+eu|on\\s+en\\s+a\\s+eu|j'ai\\s+eu)\\s+pour\\s+${N}`), "j'ai payé $2 $1"], [re(`‹(?:j'en\\s+ai\\s+eu|on\\s+en\\s+a\\s+eu)\\s+pour\\s+${N}`), "j'ai payé $1"],
  [re(`^${LA}(?!.*‹(?:[çc]a|on|je|j')›)([\\p{L}][\\p{L}' -]{2,30}?)\\s+(?:m'|nous\\s+)(?:a|ont|avait|avaient|a\\s+encore)\\s+co[uû]t\\p{L}*\\s+${N}`), "j'ai payé $2 de $1"], [re(`‹(?:j'ai|on\\s+a)\\s+(?:d[ée]jeun|d[iî]n|mang)[ée]\\s+pour\\s+${N}`), "j'ai payé $1 de resto"],
  [re(`^(?:j'ai\\s+fait\\s+)?(?:un|le|mon)\\s+plein(?:\\s+d'essence)?\\s+(?:[àa]\\s+|de\\s+|pour\\s+)?${N}$`), "j'ai payé $1 d'essence"], [re(`^(?=une?\\s+)(une?\\s+${PAS_ACHAT}[\\p{L}' -]{3,40}?)\\s+(?:[àa]\\s+|pour\\s+)?${N}$`), "j'ai payé $1 $2"],
  [re(`‹(la\\s+caf|la\\s+msa|france\\s+travail|p[ôo]le\\s+emploi)\\s+(?:me|nous)\\s+(?:donne|verse|file|envoie|paye|paie)\\s+(?:maintenant\\s+)?${N}`), "$1 c'est $2"], [re(`‹(?:on\\s+va\\s+dire\\s+|genre\\s+)?je\\s+(?:gagne|touche)\\s+(?:maintenant\\s+)?${N}(?=\\s*(?:$|,|net›|par\\s+mois|et›))`), "mon salaire c'est $1"],
  [re(`‹(?:je\\s+)?(?:(?:ne\\s+)?(?:veux|voudrais|dois|peux)\\s+)?pas\\s+(?:d[ée]penser\\s+|mettre\\s+)?plus\\s+(?:de\\s+|que\\s+)?${N}\\s+(?:en|de|pour|dans|au|aux)\\s+${LA}([\\p{L}][\\p{L}' -]+)$`), "mets le budget $2 à $1"], [re(`‹(?:maximum|max)\\s+${N}\\s+(?:en|de|pour)\\s+${LA}([\\p{L}][\\p{L}' -]+)$`), "mets le budget $2 à $1"], [re(`‹${N}\\s+(?:maximum|max)\\s+(?:en|de|pour)\\s+${LA}([\\p{L}][\\p{L}' -]+)$`), "mets le budget $2 à $1"],
  [re(`‹(?:combien\\s+)?(?:est-ce\\s+que\\s+)?(?:je\\s+peux|on\\s+peut|je\\s+pourrais)\\s+(?:encore\\s+)?(?:d[ée]penser|mettre)\\s+(?:combien\\s+)?(?:encore\\s+)?(?:en|pour|dans|au|aux)\\s+${LA}(?!tout›|plus›)([\\p{L}][\\p{L}' -]+?)(?:\\s+ce\\s+mois(?:-ci|\\s+ci)?)?\\s*\\??$`), "combien il me reste pour $1"], [re("^(?:et\\s+)?j'ai\\s+combien\\s+(en|de|d'|sur)(?=\\s|(?<='))"), "combien j'ai $1"],
];
export function autrement(phrase) { for (const [r, y] of TOURS) if (r.test(phrase)) { r.lastIndex = 0; return phrase.replace(r, y); } else r.lastIndex = 0; return phrase; }
