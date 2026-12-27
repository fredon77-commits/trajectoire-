// Des phrases de tous les jours que Pépite lisait de travers, relevées pendant le test fermé.
// mieux(phrase, E) -> la même phrase, dite comme le reste de Pépite la lit déjà : mêmes noms, mêmes sommes, rien d'ajouté.
// avantTout(phrase, E) -> une réponse { texte } ou { id }, ou null : ce qui se perdait dans un refus ou un numéro d'urgence.
// directe(phrase, E, contexte) -> comme tournure() : { reponse | question | actions }, ou null. Le moindre doute rend null, ou une question.
import * as Budget from "../calculs/budget.js";
import { parcours, compteNom, auj, moisNom } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu, propre, serrer, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { place } from "./prudence.js";
import { trouverLignes, trouverComptes, dernieres, vientDEtreNotee, ETAPE } from "./actions.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte, plus = {}) => ({ texte, ...plus }), r = (t, f = "iu") => new RegExp(t, f);
const FIN = "(?![\\p{L}\\d])", NB = "\\d+(?:[.,]\\d{1,2})?", EUR = `(?:\\s*(?:€|euros?${FIN}|balles${FIN}|e${FIN}))?`, SOMME = `(${NB})${EUR}`, MOT = "[\\p{L}][\\p{L}'’-]*", LIEU = `(${MOT}(?:\\s+${MOT}){0,4}?)`;
const mois = (E) => E?.mois?.[E.courant], voyelle = (n) => (/^[aeiouyhâàéèêîôûœ]/i.test(n) ? `d’${n}` : `de ${n}`);
const depenseDite = (n) => !!n && reconnaitre(n, "depenses") && !reconnaitre(n, "charges")?.exact;
/** Une somme et une seule, en centimes, ou null. */
const somme = (p) => { const M = montants(p); return M.length === 1 && M[0].centimes > 0 ? M[0].centimes : null; };
const foyer = (E) => (E?.personnes || []).filter((p) => !p.commun && p.nom && nu(p.nom).length > 1);
const nommee = (n, E) => foyer(E).find((p) => nu(p.nom) === nu(n));

/* ---- mieux : la même phrase, dite autrement ---- */
// « Je suis allé au marché et j'ai dépensé 23,50 euros », « je reviens de la pharmacie, j'en ai eu pour 12,40 »
const VENU = "(?:je\\s+(?:suis\\s+(?:re)?(?:all[ée]e?|pass[ée]e?|parti\\p{L}*)|reviens|rentre|sors|viens)|on\\s+(?:est\\s+(?:all[ée]e?s?|pass[ée]e?s?)|revient|rentre|sort)|j['’ ]?\\s*ai\\s+[ée]t[ée]|j['’ ]?\\s*[ée]tais)";
const COUTE = "(?:j['’ ]?\\s*(?:(?:en|y)\\s+)*ai\\s+(?:eu\\s+pour|pris\\s+pour|d[ée]pens[ée]|pay[ée]|laiss[ée]|claqu[ée]|l[âa]ch[ée]|mis)|(?:[çc]a|cela)\\s+m['’ ]?\\s*a\\s+co[ûu]t[ée]|on\\s+(?:en\\s+)?a\\s+(?:eu\\s+pour|pay[ée]|d[ée]pens[ée]))";
const ALLE = r(`(?<![\\p{L}])${VENU}\\s+(au|aux|[àa]\\s+la|[àa]\\s+l['’ ]|du|des|de\\s+la|de\\s+l['’ ]|de\\s+chez|chez|faire\\s+(?:les|mes|des|le|mon|du|la|un)|d['’]|de)\\s*${LIEU}\\s*(?:[,.;:]\\s*(?:et\\s+)?|\\s+et\\s+(?:l[àa]\\s+)?|\\s+)${COUTE}\\s+(?:environ\\s+|exactement\\s+)?${SOMME}`);
const PAR = [[/^(?:du|au)$/, "au "], [/^(?:de la|a la)$/, "à la "], [/^(?:de l|a l)$/, "à l’"], [/^(?:des|aux)$/, "aux "], [/^(?:de chez|chez|de|d)$/, "chez "]];
const alle = (p) => p.replace(ALLE, (x, prep, lieu, n) => { const k = nu(prep); return `j’ai dépensé ${n} euros ${k.startsWith("faire") ? voyelle(lieu) : (PAR.find(([t]) => t.test(k))?.[1] ?? "chez ") + lieu}`; });
const CRAQUE = /(?<!\p{L})(j['’ ]?\s*ai|on\s+a)\s+craqu[ée]\s+(?:pour\s+)?(?=\d)/giu, craque = (p) => p.replace(CRAQUE, "$1 dépensé "); // « j'ai craqué 80 balles chez Zara »
const EUPOUR = r(`(?<![\\p{L}])(?:j['’ ]?\\s*en\\s+ai|on\\s+en\\s+a)\\s+(?:eu|pris)\\s+pour\\s+(?:environ\\s+)?${SOMME}`), eupour = (p) => p.replace(EUPOUR, "j’ai dépensé $1 euros");

// « D'ici la fin du mois, je pense dépenser 80 de courses », « 40 euros de courses prévu jusqu'à fin du mois », « 60 de resto à prévoir » : ce qu'elle prévoit.
const DICI = r("[\\s,]*(?<![\\p{L}])(?:d['’ ]?\\s*ici|jusqu['’ ]?\\s*[àa]?|avant)\\s+(?:[àa]\\s+)?(?:la\\s+)?fin\\s+(?:du\\s+|de\\s+|d['’]\\s*)?(mois|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)(?![\\p{L}])[\\s,:]*", "iu");
const APREVOIR = /[\s,]*(?<!\p{L})(?:(?:qui\s+(?:est|sont)|c['’]est|sont|est)\s+)?(?:[àa]\s+pr[ée]voir|pr[ée]vue?s?)(?:\s+(?:pour\s+)?ce\s+mois(?:[\s-]+ci)?)?(?!\p{L})[\s.!]*$/iu;
const COMPTE = r(`^\\s*(?:(?:alors|bon|et|euh|donc|l[àa]|bonjour|p[ée]pite)[\\s,]+)*(?:(?:je|j['’]|on)\\s*(?:pense|pr[ée]vois|pr[ée]voit|vais|va|compte|devrais|devrait|dois|doit)\\s+(?:(?:encore|aussi|[àa]\\s+peu\\s+pr[èe]s|environ|devoir)\\s+)*(?:(?:de\\s+|d['’]\\s*)?(?:d[ée]penser|mettre|payer|claquer|sortir|prendre|faire|acheter|racheter)\\s+)?|(?:il\\s+)?(?:me\\s+|m['’]\\s*)?(?:faut|faudra|faudrait)\\s+(?:encore\\s+)?|j['’ ]?\\s*(?:ai|aurai)\\s+(?:encore\\s+)?besoin\\s+de\\s+|(?:pr[ée]vois|pr[ée]voir|compte)\\s+(?:encore\\s+)?)?(?:encore\\s+|environ\\s+|[àa]\\s+peu\\s+pr[èe]s\\s+)*(?=\\d)`);
const LISTE = r(`^${NB}${EUR}\\s+(?:de\\s+|d['’]\\s*|en\\s+|pour\\s+(?:les?\\s+|la\\s+|l['’]\\s*)?)?${MOT}`), ITEMS = r(`(${NB})(?!\\s*(?:€|euros?${FIN}|balles${FIN}|e${FIN}|\\d|[.,]\\d))(?=\\s+(?:de|d|en|pour)(?:\\s|['’]))`, "giu");
function prevu(p, E) {
  const fin = DICI.exec(p); if (fin && !/^mois$/i.test(fin[1]) && nu(fin[1]) !== nu(moisNom(E.courant))) return p;
  if (/\?/.test(p) || !/\d/.test(p) || /(?<!\p{L})(?:combien|cb|reste\p{L}*|tien[sdt]\p{L}*|si|pay[ée]e?s?|re[çc]\p{L}*|touch\p{L}*|gagn\p{L}*|[ée]pargn\p{L}*|virer?|virement)(?!\p{L})/iu.test(p) || place(nu(p))) return p;
  let q = p.replace(DICI, " ").replace(APREVOIR, "").trim(); if (q === p.trim()) return p; q = q.replace(COMPTE, "");
  const X = LISTE.test(q), nom = !X && r(`^(?:(?:le|la|les|mes|mon|ma)\\s+)?${LIEU}\\s*[:=]?\\s*${SOMME}[\\s.!]*$`).exec(q); if (!X && !(nom && depenseDite(nom[1]))) return p;
  return `je prévois ${X ? q.replace(ITEMS, "$1 euros") : `${nom[2]} euros ${voyelle(nom[1])}`}`;
}

// « Essence 45 déjà payé avec le compte auto », « resto midi 14 balles payé avec le compte 5231 »
const DEJAPAYE = r(`^\\s*(?:(?:alors|bon|et|euh)[\\s,]+)*(?:(?:le|la|les|mes|mon|ma)\\s+)?${LIEU}\\s*[:,=]?\\s*(?:[àa]\\s+)?${SOMME}\\s*,?\\s*(?:c['’ ]?\\s*est\\s+|[çc]a\\s+a\\s+[ée]t[ée]\\s+)?(?:d[ée]j[àa]\\s+|bien\\s+)*(?:pay[ée]e?s?|r[ée]gl[ée]e?s?)(\\s+(?:avec|sur|depuis|par|via|en|hier|ce\\s+matin|aujourd['’ ]hui|chez)${FIN}.*)?[\\s.!]*$`);
// « Resto 48 payé par Léo » part de son compte ; « payé par ma mère » n'est pas mon argent ; « payé par carte » ne change rien.
const PARQUI = r(`^\\s+par\\s+(?!(?:la\\s+|ma\\s+)?(?:carte|cb|ch[èe]que|virement|pr[ée]l[èe]vement|paypal|internet|t[ée]l[ée]phone|moi|nous)${FIN})((?:mon|ma|mes|un|une|le|la|les)\\s+)?(${MOT})$`);
const dejaPaye = (p, E) => p.replace(DEJAPAYE, (x, nom, n, suite) => {
  if (!depenseDite(nom) || trouverLignes(nom, mois(E), ["charges"]).some((y) => y.sur)) return x; const par = PARQUI.exec(suite || ""), qui = par && nommee(par[2], E);
  return qui ? `j’ai payé ${n} euros ${voyelle(nom)} avec le compte de ${qui.nom}` : par ? x : `j’ai payé ${n} euros ${voyelle(nom)}${suite || ""}`;
});
// « kebab 9,50 », « 9,50 kebab », « clopes 12 » : un nom de dépense connu et un nombre, sans le signe €.
const NU = r(`^\\s*(?:(?:un|une|des|le|la|les|mon|ma|mes)\\s+)?${LIEU}\\s+(${NB})\\s*[.!]*\\s*$`), NU2 = r(`^\\s*(${NB})\\s+(?:de\\s+|d['’]\\s*)?${LIEU}\\s*[.!]*\\s*$`), DATE = /^(?:noel|anniversaires?|mariage|fetes?|bus|metro|train|tram|parc|week ends?|weekend)$/;
const connue = (n) => depenseDite(n) && reconnaitre(n, "depenses").exact && !DATE.test(serrer(n));
const sansEuro = (p) => { const x = NU.exec(p), y = !x && NU2.exec(p); return x && connue(x[1]) ? `${x[1]} ${x[2]} €` : y && connue(y[2]) && !(/s$/i.test(y[2]) && Number.isInteger(+y[1]) && +y[1] < 10) ? `${y[1]} € ${y[2]}` : p; };

// « Léo a payé 31 euros de courses » : payé depuis le compte de Léo.
function parLui(p, E) {
  const x = r(`^\\s*(?:(?:hier|ce\\s+matin|bon|et|alors|au\\s+fait)[\\s,]+)*(?:c['’ ]?\\s*est\\s+)?(${MOT})\\s+(?:qui\\s+)?a\\s+(?:d[ée]j[àa]\\s+|aussi\\s+|encore\\s+)*(pay[ée]|d[ée]pens[ée]|achet[ée]|r[ée]gl[ée]|pris)\\s+(.*\\d.*?)[\\s.!]*$`).exec(p), qui = x && nommee(x[1], E); if (!qui || /\?/.test(p) || /(?<!\p{L})(?:compte|carte|cb|livret|mois|chacun|moiti[ée])(?!\p{L})/iu.test(x[3])) return p;
  const [, quoi, doute] = /^(.*?)([\s,]+(?:je\s+crois|je\s+pense|il\s+me\s+semble|je\s+sais\s+plus))?$/iu.exec(x[3]); return `${/^\s*hier/i.test(p) ? "hier " : ""}j’ai ${x[2]} ${quoi} avec le compte de ${qui.nom}` + (doute || "");
}
// « J'ai été payé aujourd'hui », « ça y est j'ai reçu ma paye » : le salaire est arrivé.
const HIER = "((?:\\s+(?:hier(?:\\s+soir)?|aujourd['’ ]?\\s*hui|ce\\s+matin|ce\\s+midi|ce\\s+soir))?)", AVANT = "^\\s*(?:(?:[çc]a\\s+y\\s+est|c['’ ]?\\s*est\\s+bon|enfin|bon|alors|super|cool|ouf|youpi|h[ée]|et|p[ée]pite)[\\s,!]+)*";
const PAYEE = r(`${AVANT}(?:j\\s*['’ ]?\\s*(?:ai|[ée])|jai|g|on\\s+a)\\s+(?:(?:enfin|bien|d[ée]j[àa])\\s+)*(?:[ée]t[ée]r?|[ée]tait)\\s+(?:enfin\\s+|bien\\s+)?pa(?:y[ée]e?s?|yer|i[ée]e?|yai)${HIER}[\\s.!]*$`), RECUE = r(`${AVANT}(?:j\\s*['’ ]?\\s*(?:ai|[ée])|jai|g|on\\s+a)\\s+(?:(?:enfin|bien|d[ée]j[àa])\\s+)*(?:re[çcs]+u?e?|eue?|touch[ée]e?|per[çc]u)\\s+(?:enfin\\s+)?(?:ma|mon|la|le|notre)\\s+(?:paye|paie|salaire|pay)${HIER}[\\s.!]*$`);
const PASPAYEE = r(`${AVANT}(?:j\\s*['’ ]?\\s*(?:ai|[ée])|jai|g|je\\s+n['’ ]?\\s*ai|on\\s+a)\\s+(?:toujours\\s+)?pas\\s+(?:encore\\s+)?[ée]t[ée]\\s+pay[ée]e?s?[\\s.!]*$`);
const PAYEDE = r(`${AVANT}(?:j\\s*['’ ]?\\s*(?:ai|[ée])|jai|g|on\\s+a)\\s+(?:(?:enfin|bien|d[ée]j[àa])\\s+)*[ée]t[ée]\\s+pay[ée]e?s?\\s+(?:de\\s+)?${SOMME}${HIER}[\\s.!]*$`);
const arrive = (x, quand) => `mon salaire est arrivé${/hier/i.test(quand || "") ? " hier" : ""}`, paye = (p) => (PASPAYEE.test(p) ? "mon salaire n’est pas encore arrivé" : p.replace(PAYEE, arrive).replace(RECUE, arrive).replace(PAYEDE, (x, n) => `j’ai reçu mon salaire de ${n} euros`));
// « Pour le resto il me reste combien », « il me reste cmb pour les courses »
const CMB = "(?:combien|cmb|cb|kombien|combi1|cbien)", RESTE = [r(`^\\s*(?:et\\s+|alors\\s+|bon\\s+)*(?:pour|en|sur|dans|c[ôo]t[ée]|niveau)\\s+(?:(?:le|la|les|mon|ma|mes)\\s+|l['’]\\s*)?${LIEU}\\s*,?\\s+(?:il\\s+|y\\s+)?(?:me|m['’]?|nous)\\s*rest\\p{L}*\\s+${CMB}(?:\\s+(?:l[àa]|encore|ce\\s+mois(?:[- ]ci)?))?[\\s?!.]*$`), r(`^\\s*(?:et\\s+|alors\\s+|bon\\s+)*(?:il\\s+|y\\s+)?(?:me|m['’]?|nous)\\s*rest\\p{L}*\\s+${CMB}\\s+(?:encore\\s+)?(?:pour|en|sur|dans|de|c[ôo]t[ée]|niveau)\\s+(?:(?:le|la|les|mon|ma|mes)\\s+|l['’]\\s*)?${LIEU}(?:\\s+(?:l[àa]|ce\\s+mois(?:[- ]ci)?))?[\\s?!.]*$`), r(`^\\s*(?:et\\s+|alors\\s+|bon\\s+)*${CMB}\\s+(?:il\\s+|y\\s+)?(?:me|m['’]?|nous)\\s*rest\\p{L}*\\s+(?:pour|sur|dans|de|c[ôo]t[ée]|niveau)\\s+(?:(?:le|la|les|mon|ma|mes)\\s+|l['’]\\s*)?${LIEU}[\\s?!.]*$`)];
function reste(p, E) { const x = RESTE.map((t) => t.exec(p)).find(Boolean), L = x ? trouverLignes(x[1], mois(E), ["depenses"]).filter((y) => y.sur) : []; return L.length === 1 && !L[0].x.fin ? `il me reste combien en ${L[0].x.nom} ?` : p; }
// « La banque ma encore pris 8 euros de frais »
const BANQUE = r(`(?<!\\p{L})(la|ma|notre)\\s+banque\\s+m['’ ]?\\s*a\\s+(?:encore\\s+|re|aussi\\s+)?(?:pris|pr[ée]lev[ée]|factur[ée]|d[ée]bit[ée]|compt[ée]|piqu[ée]|tax[ée])\\s+(?:encore\\s+)?(${NB})${EUR}\\s+(?:de\\s+|d['’]\\s*|en\\s+)?(frais|agios|commissions?)${FIN}`), banque = (p) => p.replace(BANQUE, (x, l, n, q) => `la banque m’a pris ${n} euros ${voyelle(q)}`);
// « McDo me paye 385,60 le 31 » : un employeur connu, son salaire. Un prénom qui « me paye » n'en est pas un : on ne touche à rien.
const EMPLOI = r(`^\\s*(?:(?:mon|ma|le|la)\\s+)?(${MOT}(?:\\s+${MOT})?)\\s+me\\s+(?:paye|paie|verse|vire)\\s+(?:un\\s+salaire\\s+de\\s+)?${SOMME}((?:\\s+(?:net|par\\s+mois))?(?:\\s+(?:le|au)\\s+\\d{1,2}(?:\\s+(?:du\\s+mois|de\\s+chaque\\s+mois))?)?)[\\s.!]*$`);
const emploi = (p) => p.replace(EMPLOI, (x, q, n, jour) => { const k = nu(q); return /^(?:patronn?e?|boss|chef|employeur|boulot|taf|travail|boite|entreprise|societe|boite d interim)$/.test(k) ? `mon salaire est de ${n} euros${jour}` : reconnaitre(q, "depenses")?.exact && !reconnaitre(q, "revenus") ? `mon salaire ${q} est de ${n} euros${jour}` : x; });
// « …, tout sur le compte commun », « à partir de ce mois-ci, ma mutuelle est de 104 euros » : ces mots-là sont compris, ils ne restent pas sur la carte.
const TOUTSUR = /([,;]|\s(?:et|donc))\s*(?:le\s+)?tout\s+(?:(?:part|sort|passe|est)\s+)?(?=(?:sur|depuis|avec|du)\s+(?:le|mon|notre|la|ma)?\s*(?:compte|carte))/iu, DESCEMOIS = /^\s*(?:(?:alors|bon|et|euh)[\s,]+)*(?:[àa]\s+partir\s+(?:de\s+ce\s+mois(?:[- ]ci)?|de\s+maintenant|d['’]aujourd['’ ]hui)|d[èe]s\s+(?:ce\s+mois(?:[- ]ci)?|maintenant)|d[ée]sormais|dor[ée]navant)\s*,?\s+(?=.*\d)/iu;
// « Et si je prends 30 euros de courses demain ? » : elle demande si ça passe.
const SIJE = r(`^\\s*(?:et\\s+|mais\\s+|bon\\s+)*si\\s+(?:je|j['’]|on)\\s*(?:prends?|prend|d[ée]pense|fais|mets?|ach[èe]te|claque|paye|paie|prenais|d[ée]pensais|faisais|mettais|achetais|payais)\\s+(?:encore\\s+)?(${NB}${EUR}\\s+(?:de|d['’]|en|pour|au|chez)\\s*.*?)[\\s?!.]*$`);
const sije = (p) => { const x = SIJE.exec(p); return x && depenseDite(x[1].replace(r(`^${NB}${EUR}\\s+(?:de|d['’]|en|pour|au|chez)\\s*`), "").replace(/\s+(?:demain|ce\s+soir|ce\s+week[- ]end|samedi|dimanche|la\s+semaine\s+prochaine)$/iu, "")) ? `je peux dépenser ${x[1]} ?` : p; };

// « avec le compte 5231 » : le numéro d'un de ses comptes n'est jamais une somme. Il s'écrit en lettres, et trouverComptes (actions.js) le relit.
const CARTE = /(?<!\p{L})((?:avec|sur|par|depuis|via)\s+)(?:la|sa)\s+(?:carte|cb)(?:\s+(?:bancaire|bleue))?\s+(?=(?:de\s+|d['’]\s*)?(?:commune?|jointe?|\p{L}+|\d{3,})[\s.!]*$)/iu; // « avec la carte de Léo », « avec la carte 5231 » : son compte
const carte = (p, E) => { const x = CARTE.exec(p), n = x && p.slice(x.index + x[0].length).replace(/[\s.!]+$/, ""); return x && (nommee(n.replace(/^(?:de\s+|d['’]\s*)/iu, ""), E) || /^(?:commune?|jointe?|\d+)$/i.test(n)) ? p.replace(CARTE, "$1le compte ").replace(/ commune$/i, " commun").replace(/ jointe$/i, " joint") : p; };
// « Avec le compte de Noa », sans Noa dans le foyer : c'est un nom de compte à chercher, pas un mot de la dépense.
const DE_QUI = r(`((?:avec|depuis)\\s+(?:le|la)\\s+compte)\\s+(?:de\\s+(?:(?:ma|mon|mes|la|notre|nos)\\s+)?|du\\s+|d['’]\\s*)?(${MOT})(?=[\\s.!]*$)`);
const inconnu = (p, E) => p.replace(DE_QUI, (x, a, n) => (nommee(n, E) || !/\d/.test(p) || /^(?:courante?|bancaire|jointe?|commune?|perso\w*)$/i.test(n) || trouverComptes(n, mois(E), E).length ? x : `${a} ${reconnaitre(n) ? "qzw" : ""}${n}`));
const chiffrer = (n) => `qz${[...n].map((c) => String.fromCharCode(97 + +c)).join("")}`;
const PAYE_AVEC = "(?:avec|sur|depuis|via)\\s+(?:(?:le|la|mon|ma|notre)\\s+)?";
function numeros(p, E) {
  const N = [...new Set(mois(E).comptes.flatMap((c) => (c.nom || "").match(/\d{3,}/g) || []))], seul = `(?!\\d|[.,]\\d|\\s*(?:€|euros?${FIN}|balles${FIN}))`, genre = "(?:(?:comptes?|carte|cb|courant|joint|commun|perso|personnel|ch[èe]ques?|num[ée]ro|n°|bancaire)\\s+)";
  const q = N.length ? p.replace(r(`(?<![\\p{L}])(${PAYE_AVEC}${genre}*)(${N.join("|")})${seul}`, "giu"), (x, a, n) => a + chiffrer(n)) : p;
  return q === p && montants(p).length > 1 ? p.replace(r(`(?<![\\p{L}])(${PAYE_AVEC}(?:compte|carte)\\s+${genre}?)(\\d{3,6})${seul}(?=[\\s.!]*$)`), (x, a, n) => `avec le compte ${chiffrer(n)}`) : q;
}

// « J'ai payé 31 euros de courses, je crois » : elle hésite, on lui demande au lieu de noter.
const CROIS = r(`^(.*?)j['’ ]?\\s*ai\\s+(?:pay[ée]|d[ée]pens[ée]|achet[ée]|r[ée]gl[ée]|pris)\\s+(.*\\d.*?)[\\s,]+(?:je\\s+crois|je\\s+pense|il\\s+me\\s+semble|je\\s+sais\\s+plus)[\\s.!]*$`), hesite = (p) => p.replace(CROIS, "$1j’ai dû payer $2");
// « Coiffeur 15h30 25 euros », « train de 8h12 35 euros » : une heure n'est pas un prix. « 8h de ménage » reste une durée.
const HEURE = /[\s,]*(?<![\p{L}\d.,])(?:(?:(?:vers|[àa]|d[eè]s|de)\s+)?(?:[01]?\d|2[0-3])\s?[h:]\s?[0-5]\d(?!\s*(?:€|euros?|%)|\d)|(?:vers|[àa]|d[eè]s)\s+(?:[01]?\d|2[0-3])\s?h(?:eures?)?(?=\s*(?:$|[,.!]|\d))|(?:[01]?\d|2[0-3])\s?h(?=\s+\d+(?:[.,]\d+)?\s*(?:€|euros?)))(?![\p{L}\d])[\s,]*/giu;
export const sansHeure = (p) => { const q = p.replace(HEURE, " ").replace(/\s+/g, " ").trim(); return q && q !== p.trim() && /\p{L}{3}/u.test(q) ? q : p; };
const RDV = /^\s*(?:(?:j['’ ]?\s*ai|mon|un|le)\s+)?(?:rdv|rendez[- ]vous)\s+(?:(?:chez|avec|au|pour|[àa])\s+)?(?:(?:le|la|les|l['’]|mon|ma)\s*)?(?=\p{L}{3})/iu;
const aLheure = (p) => { const q = sansHeure(p); return /\d/.test(q) ? q.replace(RDV, "") : p; };
// « Courses 25 chez Carrefour et 12 chez Leclerc » : le même poste, deux fois.
const DEUXLIEUX = r(`^\\s*(?:(?:mes|les|j['’ ]?\\s*ai\\s+(?:pay[ée]|fait)|des)\\s+)*(${MOT})\\s*[:,]?\\s*${SOMME}\\s+(chez|[àa]|au)\\s+(${MOT}(?:\\s+${MOT})?)\\s*(?:et|puis|,|\\+)\\s*${SOMME}\\s+(chez|[àa]|au)\\s+(${MOT}(?:\\s+${MOT})?)[\\s.!]*$`);
const deuxLieux = (p) => p.replace(DEUXLIEUX, (x, nom, a, u, la, b, v, lb) => (depenseDite(nom) ? `j’ai payé ${a} euros de ${nom} ${u} ${la} et j’ai payé ${b} euros de ${nom} ${v} ${lb}` : x));
// « Coiffeur demain 30 euros » : ce qui est prévu, pas encore payé.
const DEMAIN = "(?:apr[èe]s[- ])?demain(?:\\s+(?:matin|midi|soir|apr[èe]s[- ]midi))?", NOMDEMAIN = r(`^\\s*${LIEU}\\s+${DEMAIN}\\s*(?:[àa:,]\\s*)?${SOMME}[\\s.!]*$`), SOMMEDEMAIN = r(`^\\s*(?:${SOMME}\\s+(?:de\\s+|d['’]\\s*)?${LIEU}|${LIEU}\\s+${SOMME})\\s+(?:pour\\s+)?${DEMAIN}[\\s.!]*$`);
const pourDemain = (p) => { const a = NOMDEMAIN.exec(p), b = !a && SOMMEDEMAIN.exec(p), nom = a ? a[1] : b && (b[2] || b[3]), n = a ? a[2] : b && (b[1] || b[4]); return nom && depenseDite(nom) ? { nom, n } : null; };
const poste = (nom, E) => trouverLignes(nom, mois(E), ["depenses"]).filter((y) => y.sur).map((y) => y.x), demain = (p, E) => { const x = pourDemain(p); return x && !poste(x.nom, E).length ? `je prévois ${x.n} euros ${voyelle(x.nom)}` : p; };
// Le poste existe déjà : l'achat de demain s'y range, et le budget du mois ne change pas.
function dejaPrevu(phrase, E) {
  const x = mois(E) && pourDemain(phrase), L = x ? poste(x.nom, E) : [], v = L.length === 1 && somme(phrase); if (!v) return null; const reste = (L[0].budget || 0) - Budget.depense(L[0]);
  return dit(`« ${L[0].nom} » : il te reste ${eur(Math.max(0, reste))} de prévus${v > reste ? `, donc ${eur(v)}, ça dépasserait de ${eur(v - Math.max(0, reste))}` : `, donc ${eur(v)}, ça passe`}. Je n’ai rien noté : dis-le-moi quand c’est payé.`);
}
export function mieux(phrase, E) {
  const dite = deuxLieux(aLheure(String(phrase ?? ""))), p0 = mois(E) ? demain(dite, E) : dite; if (!mois(E) || p0.length > 260 || !p0.trim()) return p0; let p = paye(p0); if (!/\d/.test(p)) return reste(p, E);
  p = banque(numeros(inconnu(carte(p, E), E), E).replace(DESCEMOIS, "").replace(TOUTSUR, "$1 ")); return sansEuro(emploi(sije(dejaPaye(prevu(eupour(craque(alle(hesite(parLui(p, E))))), E), E))));
}

/* ---- avantTout : une réponse, avant les refus et les numéros d'urgence ---- */
const VOUS = /^(?:(?:bonjour|bonsoir|et|dites|dites moi|alors|excusez moi|pepite|s il vous plait) )*(?:(?:mais |donc )?(?:que|qu est ce que|quoi|en quoi|a quoi|de quoi|comment) (?:vous )?(?:savez|pouvez|faites|servez|pourriez|etes)(?: vous)?(?: (?:faire|exactement|au juste|precisement|capable|m aider|m apporter|nous aider|m etre utile|utile|pour moi|concretement|dans la vie|ici|donc|bien))*|(?:pourriez|pouvez|voulez|voudriez)(?: vous)? (?:bien )?(?:me dire|m expliquer|m indiquer|me presenter|m apprendre)(?: un peu)? (?:ce que (?:vous )?(?:savez|pouvez|faites)(?: vous)?(?: faire)?|comment (?:vous )?(?:pouvez|pourriez)(?: vous)? m aider|a quoi vous servez|en quoi vous (?:pouvez|pourriez) m aider)(?: (?:faire|pour moi))?|vous (?:savez|pouvez|faites|servez) (?:faire )?(?:a )?quoi(?: (?:exactement|au juste))?|vous servez a quoi)(?: (?:je vous prie|s il vous plait|svp|merci|pepite|madame|ici))*$/;
const presente = (s) => VOUS.test(s) && !/\b(?:argent de|donnees|chiffres)\b/.test(s) && dit(`Je suis Pépite. Tu m’écris une phrase, et je m’occupe de ton budget. Par exemple :\n- « J’ai payé 42 euros de courses » : je le note.\n- « Combien il me reste ? » : je calcule ta fin de mois.\n\nJe réponds aussi à tes questions sur ${parcours() === "budget" ? "ton budget" : "le budget, l’épargne et les impôts"}. Je te montre toujours ce que je change, et tu peux annuler.`);
// « Comment éviter les frais de découvert ? », « c'est quoi le max que la banque peut me prendre ? » : la fiche, pas ses frais notés.
const FRAIS = /\b(?:frais|agios|commissions?)\b/, DELABANQUE = /\b(?:banques?|bancaires?|decouverts?|rejets?|agios|commissions? d intervention|incidents?)\b/, AUTRESFRAIS = /\b(?:bourse|courtage|pea|etf|actions?|placements?|assurance vie|per|scpi|notaire|scolarite|etranger|livraison|dossier|cryptos?|kilometriques?|reels)\b/, EVITER = /\b(?:eviter?|echapper|reduire|baisser|diminuer|limiter|arreter|contester|(?:ne )?(?:pas|plus) (?:avoir a )?(?:payer|avoir|en avoir|etre)|sans (?:payer|frais))\b/, PLAFOND = /\b(?:max\w*|plafon\w*|limite\w*|au plus|combien\b.*\b(?:peut|peuvent|droit)|(?:peut|peuvent)\b.*\bcombien|a (?:t )?(?:elle )?le droit|ont le droit|legal\w*)\b/;
const frais = (s) => FRAIS.test(s) && DELABANQUE.test(s) && !AUTRESFRAIS.test(s) && !/\d/.test(s) && (/\b(?:comment|comen|coment|astuces?|solutions?|que faire|quoi faire|je fais quoi|peut on|on peut|je veux|j aimerais|aide)\b.*/.test(s) && EVITER.test(s) || PLAFOND.test(s)) && { id: "frais-decouvert" };
// « Et cela tient-il compte de ma pension ? » : oui ou non, pour ce mois.
const EUX = "(?:cela|ca|ce chiffre|ce calcul|ce montant|ce reste|tu|vous|il|elle|on|le calcul|le reste|ton calcul|la fin du mois)", LE_CHIFFRE = "(?:dedans|la dedans|en compte|dans (?:ce |le |ton )?(?:chiffre|calcul|reste|total|montant|compte))", SON = "(?:d |de |du |des |l |la |le |les )*(?:ma |mon |mes |notre |nos )?([a-z][a-z ]{2,30}?)";
const DEDANS = [`${EUX} )*(?:tien[ts]?|tenez)(?: ${EUX}| t il| bien| deja| aussi)* (?:bien )?comptes? ${SON}`, `${EUX} )*(?:prends?|prenez|prend)(?: ${EUX}| t il| bien| deja| aussi)* en comptes? ${SON}`, `${EUX} )*(?:compte[sz]?|inclu[ts]?|comprend)(?: ${EUX}| t il| bien| deja| aussi)* ${SON}`, `(?:ma|mon|mes|la|le|les|l) )([a-z][a-z ]{2,30}?) (?:(?:est|sont|elle|il|elles|ils|est ce qu elle|est ce qu il|c est|bien|deja|aussi) )*(?:comptee?s?|comprise?s?|incluse?s?|inclue?s?|prise?s? en compte|compte dedans|dedans|dans (?:ce |le |ton )?(?:chiffre|calcul|reste|total))`].map((t) => r(`^(?:(?:et|mais|alors|bon|est ce que?|dis moi si|dites moi si|pepite) )*(?:${t}(?: (?:${LE_CHIFFRE}|aussi|ou pas|ou non|deja|bien|non))*$`, "u"));
function dedans(s, phrase, E) {
  const M = mois(E); if (!M || /\d/.test(s) || s.split(" ").length > 16) return null; const x = DEDANS.map((t) => t.exec(s)).find(Boolean); if (!x || /^(?:jusqu|sur|avec|par|en|a|pour|combien|quoi|que|qui|je|j)\b/.test(x[1])) return null;
  const n = x[1].replace(/ (?:de (?:la )?)?(?:retraite|reversion)$/, (y) => (/^pension/.test(x[1]) ? "" : y)), pension = /^(?:pension|retraite)s?\b/.test(n); if (/^(?:quoi|tout|moi|toi|rien|ca|cela|euros?|argent|jours?|soldes?|comptes?)$/.test(n)) return null;
  let L = trouverLignes(n, M).filter((y) => y.sur); if (!L.length && pension) L = M.revenus.filter((y) => /\b(?:pension|retraite)\b/.test(nu(y.nom))).map((y) => ({ l: "revenus", x: y })); const connu = pension || reconnaitre(n)?.exact; if (!L.length && !connu) return null;
  if (!L.length) return dit(`Non. Je ne vois pas « ${propre(n)} » dans ton mois, alors ce n’est pas compté. Pour l’ajouter, écris-moi son nom et son montant.`);
  if (L.length > 1 && new Set(L.map((y) => y.l)).size > 1) return null; const { l, x: y } = L[0], v = l !== "depenses" ? y.montant : y.budget === null ? null : Budget.prevuVu(y), somme = eur(L.reduce((t, z) => t + ((l === "depenses" ? Budget.prevuVu(z.x) : z.x.montant) || 0), 0)), noms = L.map((z) => `« ${z.x.nom} »`).join(" et "); if (v === null || v === undefined) return dit(`Pas encore : « ${y.nom} » est dans ton mois, mais sans montant. Donne-moi la somme, et je la compte.`);
  if (l === "depenses") return dit(`Oui. ${noms}, ${somme} prévus, ${L.length > 1 ? "sont comptés" : "c’est compté"} dans ta fin de mois.`); const fait = L.every((z) => Budget.estPassee(z.x));
  return dit(`Oui. ${noms}, ${somme}, c’est compté dans ta fin de mois. ${l === "revenus" ? (fait ? "C’est déjà arrivé sur ton compte." : "Je l’attends encore, et je l’ajoute.") : fait ? "C’est déjà passé sur ton compte." : "C’est encore à venir, et je l’enlève."}`);
}
// « Tu peux me dire où ça coince pour générer ? » : les étapes qui restent.
const COINCE = /\b(?:coince|bloque|manque\w*|empeche|cloche|reste a (?:faire|valider|remplir)|(?:peux|peut|arrive|marche|veut) (?:pas|plus)|pourquoi)\b.*\bgener\w*\b|\bgener\w*\b.*\b(?:coince|bloque|manque\w*|empeche|cloche|(?:peux|peut|arrive|marche|veut) (?:pas|plus))\b/;
function coince(s, E) {
  const M = mois(E); if (!M || !COINCE.test(s) || /\d/.test(s)) return null; if (M.genere) return dit("Rien ne coince : ton mois est déjà généré. Demande-moi « combien il me reste ? » et je te donne le chiffre.");
  const L = Budget.pagesDe(parcours()).filter((p) => Budget.dansPage(p).some((e) => !M.etapes[e] || Budget.manquePour(e, M))); if (!L.length) return dit("Rien ne coince : toutes tes étapes sont validées. Dis-moi « génère mon mois » et je calcule.");
  return dit(`Avant de générer, il te reste ${L.length > 1 ? `${L.length} étapes` : "une étape"} :\n${L.map((e) => `- ${ETAPE[e]} : ${(Budget.dansPage(e).map((x) => Budget.manquePour(x, M)).filter(Boolean).join(", ") || "à valider").replace(/^./, (c) => c.toLowerCase())}`).join("\n")}`);
}
// « Coiffeur à 15h30 », « rdv dentiste demain 9h » : un rendez-vous, sans prix. Rien n'est noté.
function agenda(s, phrase) {
  const p = sansHeure(phrase); if (p === phrase || /\d/.test(p) || /\?/.test(p) || s.split(" ").length > 10 || /\b(?:notifs?|notifications?|rappels?|previens|rappelle|horaires?|travail\w*|bosse\w*|dors|couche|leve|appel\w*)\b/.test(s)) return null;
  const n = nu(p).split(" ").filter((w) => !/^(?:j|ai|un|une|le|la|les|mon|ma|mes|de|du|chez|au|a|rdv|rendez|vous|demain|ce|soir|matin|aujourd|hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|pour)$/.test(w)).join(" "); if (!n || !(depenseDite(n) || /\b(?:rdv|rendez vous)\b/.test(s))) return null;
  const quoi = depenseDite(n) ? n : "coiffeur"; return dit(`Je ne tiens pas d’agenda, alors je n’ai rien noté. Si ça va te coûter quelque chose, dis-moi le prix, par exemple « ${quoi} 30 euros ».`);
}
// « 3 actions Apple à 200 dollars » : tout est tenu en euros, et je n'ai pas le cours du dollar.
const ETRANGERE = /\d\s*(dollars?|\$|usd|livres?\s+sterling|gbp|£|francs?\s+suisses?|chf|yens?|jpy)(?![\p{L}])/iu;
function enDevise(s, phrase) {
  const x = ETRANGERE.exec(phrase); if (!x || /\?/.test(phrase) || !/\b(?:actions?|parts?|titres?|etfs?|trackers?|bitcoins?|cryptos?|ethers?)\b/.test(s) || !/\b(?:achet\w*|vend\w*|ajoute\w*|pris|j ai|on a|note|mets)\b/.test(s) || /\b(?:pourquoi|comment|combien)\b/.test(s)) return null;
  const m = nu(x[1]), quoi = /^(?:dollars?|usd|)$/.test(m) ? "dollars" : /sterling|gbp|^$/.test(m) ? "livres" : /suisse|chf/.test(m) ? "francs suisses" : "yens"; return dit(`Je tiens tout en euros, et je ne convertis pas les ${quoi}. Ton courtier affiche le prix payé en euros sur l’avis d’opération. Redis-le-moi avec ce montant, et je note tout. Pour l’instant, je n’ai rien noté.`);
}
export function avantTout(phrase, E) { const s = nu(phrase); if (!s || s.length > 160) return null; return agenda(s, phrase) || dejaPrevu(phrase, E) || enDevise(s, phrase) || presente(s) || frais(s) || dedans(s, phrase, E) || coince(s, E) || null; }

/* ---- directe : un geste, avec ce que la personne a déjà noté ---- */
const OTER = /^(?:(?:tu peux|peux tu|stp|svp|bon|non|alors|pepite) )*(?:supprim\w*|effac\w*|enlev\w*|retir\w*|vire|virer|annule[rz]?|oublie[rz]?)(?: moi)? (?:(?:la|ma|l|cette|le|mon) (?:depense|achat|operation|ligne)(?: (?:de|du|d|des|pour))?(?: (?:le|la|les|l))? |(?:le|la|les|l|mon|ma|mes|ce|cet|cette|ces) )?([a-z][a-z ]{1,24}?)(?: (?:stp|svp|merci|que j ai notee?s?|d hier|d aujourd hui))*$/;
const CHANGER = r("^\\s*(?:(?:non|bon|stp|tu\\s+peux)[\\s,]+)*(?:corrige[rsz]?|rectifie[rsz]?|change[rsz]?|modifie[rsz]?|passe[rsz]?|remets?|mets?)\\s+(?:la\\s+d[ée]pense\\s+(?:de\\s+|du\\s+|d['’]\\s*)?)?(?:(?:le|la|les|mon|ma|mes)\\s+|l['’]\\s*)?" + `${LIEU}\\s+(?:[àa]|en|=|:)\\s*${SOMME}[\\s.!]*$`);
const singulier = (x) => serrer(x).split(" ").map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w)).join(" ");
/** Les dépenses déjà notées sous ce nom, quand aucune ligne du mois ne le porte. */
function notees(nom, M) { const k = singulier(nom); if (!k || ["charges", "depenses", "revenus"].some((l) => M[l].some((x) => singulier(x.nom) === k))) return []; return M.depenses.flatMap((d) => (d.ops || []).filter((o) => o.note && singulier(o.note) === k).map((o) => ({ d, o }))); }
const laquelle = (L, texte, f) => (L.length === 1 ? { actions: [f(L[0].o)] } : { question: { texte, choix: L.slice(-6).reverse().map(({ d, o }) => ({ texte: `${o.note || d.nom}, ${eur(o.montant)}`, actions: [f(o)] })) } });
function dejaNotee(s, phrase, E) {
  const M = mois(E), x = OTER.exec(s); if (x) { const L = notees(x[1], M); return L.length ? laquelle(L, "Laquelle je supprime ?", (o) => A("depense-supprimer", { ligne: o.id, cherche: o.note })) : null; }
  const y = CHANGER.exec(phrase), c = y && somme(phrase), L = c ? notees(y[1], M) : []; if (L.length === 1 && L[0].o.montant === c) return { reponse: dit(`« ${L[0].o.note} » est déjà à ${eur(c)}. Je n’ai rien à changer.`) };
  if (c && !L.length && /(?<!\p{L})(?:corrige|rectifie|modifie|change)/iu.test(phrase) && depenseDite(y[1]) && reconnaitre(y[1], "depenses").exact && !trouverLignes(y[1], M).some((z) => z.sur)) return { reponse: dit(`Je ne trouve pas « ${propre(y[1])} » dans ce que tu as noté ce mois-ci, alors je ne change rien. Pour l’ajouter, écris « ${propre(y[1])} ${eur(c)} ».`) };
  return L.length ? laquelle(L, "Laquelle je corrige ?", (o) => A("depense-corriger", { ligne: o.id, cherche: o.note, montant: c })) : null;
}
// « Les courses de dimanche c'était 46,30 pas 64,30 » : la dépense de 64,30 change, et rien ne s'ajoute.
const PLUTOT = r(`^\\s*(?:(?:non|ah|en\\s+fait|pardon|euh|oups)[\\s,]+)*(?:(?:le|la|les|mon|ma|mes)\\s+)?${LIEU}\\s*,?\\s+c['’ ]?\\s*(?:[ée]tait|est)\\s+${SOMME}\\s*,?\\s*(?:et\\s+)?(?:pas|non|au\\s+lieu\\s+de)\\s+(${NB})${EUR}[\\s.!]*$`);
function corrigee(phrase, E) {
  const x = PLUTOT.exec(phrase), v = x && montants(phrase).map((m) => m.centimes), M = mois(E); if (!v || v.length !== 2 || !depenseDite(x[1])) return null; const L = M.depenses.flatMap((d) => (d.ops || []).filter((o) => o.montant === v[1]).map((o) => ({ d, o })));
  return L.length ? laquelle(L, "Laquelle je corrige ?", (o) => A("depense-corriger", { ligne: o.id, cherche: o.note, montant: v[0] })) : { reponse: dit(`Je ne trouve pas de dépense de ${eur(v[1])} ce mois-ci, alors je ne change rien. Tu peux corriger une dépense par son nom, par exemple « corrige les courses à ${eur(v[0])} ».`) };
}
// « Dégèle mon épargne », « je veux dégeler mes 1500 »
const DEGEL = /^(?:(?:je veux|je voudrais|j aimerais|tu peux|peux tu|il faut|stp|svp|bon|alors|pepite|non) )*degel\w*(?: moi)?(?: (?:tout|(?:mon |l |mes |toute l |cette |la )?(?:epargne|economies|argent|somme)|(?:mes |les |ces )?\d[\d ]*(?: ?(?:euros?|balles))?))?(?: (?:du mois|de ce mois|ce mois(?: ci)?|gelee?s?|mis de cote|stp|svp|merci|maintenant))*$/;
const degele = (s, E) => (E.parcours !== "budget" && DEGEL.test(s) ? { sur: 0.6, actions: [A("epargne-degeler")] } : null);
// « Courses 25 chez Carrefour » : le poste est dit, le magasin est la note.
const CHEZ = r(`^\\s*(?:(?:le|la|les|mes|mon|ma)\\s+)?${LIEU}\\s*[:,]?\\s*${SOMME}\\s+(?:pay[ée]e?s?\\s+)?chez\\s+${LIEU}(?:\\s+(hier|aujourd['’ ]hui|ce\\s+matin|ce\\s+midi|ce\\s+soir|tout\\s+[àa]\\s+l['’ ]heure))?[\\s.!]*$`);
const hier = () => { const d = new Date(`${auj()}T12:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function chezQui(phrase, E) {
  const x = CHEZ.exec(phrase), v = x && somme(phrase); if (!v || /\s(?:avec|sur|depuis|et|par|le|hier)(?!\p{L})/iu.test(` ${x[3]}`) || /^(?:moi|nous|toi|vous|lui|elle|eux|soi)$/i.test(x[3].trim())) return null; const L = trouverLignes(x[1], mois(E), ["depenses"]).filter((y) => y.sur && !y.x.fin); if (L.length !== 1) return null;
  return { actions: [A("depense-noter", { montant: v, poste: L[0].x.id, note: propre(x[3]), ...(x[4] && /^hier/i.test(x[4]) ? { date: hier() } : {}) })] };
}
// « Mets-moi les 7,80 de goûter dans enfants » : la somme, ce que c'est, et le poste.
const DANS = r(`^\\s*(?:(?:stp|bon|et|alors|tu\\s+peux)[\\s,]+)*(?:(?:re)?mets?|(?:re)?mettre|note[rsz]?|ajoute[rsz]?|range[rsz]?|compte[rsz]?|rentre[rsz]?)(?:[\\s-]+moi)?\\s+(?:(?:les|mes|ces|des)\\s+)?${SOMME}\\s+(?:de\\s+|du\\s+|d['’]\\s*|pour\\s+(?:(?:le|la|les)\\s+|l['’]\\s*)?)${LIEU}\\s+dans\\s+(?:(?:le|la|les|mon|ma|mes)\\s+|l['’]\\s*)?(?:poste\\s+|budget\\s+|cat[ée]gorie\\s+)?${LIEU}[\\s.!]*$`);
function dansPoste(phrase, E) {
  const x = DANS.exec(phrase), v = x && somme(phrase); if (!v || depenseDite(x[2]) && reconnaitre(x[2], "depenses").exact && nu(x[2]) === nu(x[3])) return null; const L = trouverLignes(x[3], mois(E)).filter((y) => y.sur); if (L.length > 1 || (L.length && L[0].l !== "depenses")) return null;
  const n = reconnaitre(x[3], "depenses"); return L.length ? { actions: [A("depense-noter", { montant: v, poste: L[0].x.id, note: propre(x[2]) })] } : n?.exact ? { actions: [A("depense-noter", { montant: v, poste: n.nom, note: propre(x[2]) })] } : null;
}
// « Resto 48 euros, moitié moi moitié Léo » : chacun sa moitié, sur son compte.
const MOITIE = r(`^(.*?\\d.*?)[\\s,]+(?:pay[ée]e?s?\\s+)?(?:(?:moiti[ée]|50)\\s*(?:%\\s*)?(?:pour\\s+)?(?:moi|(${MOT}))[\\s,/]*(?:et\\s+)?(?:l['’]\\s*autre\\s+)?(?:moiti[ée]|50)\\s*(?:%\\s*)?(?:pour\\s+)?(?:moi|(${MOT}))|(?:moiti[ée][\\s-]*moiti[ée]|50[\\s/-]*50|partag[ée]e?s?(?:\\s+en\\s+deux)?|[àa]\\s+deux)\\s+(?:avec|entre\\s+moi\\s+et)\\s+(${MOT}))[\\s.!]*$`);
function moitie(phrase, E) {
  const M = mois(E), x = !/\?/.test(phrase) && MOITIE.exec(phrase); if (!x) return null; const lui = nommee(x[2] || x[3] || x[4], E), moi = foyer(E).find((p) => p !== lui), tout = somme(x[1]); if (!lui || !moi || !tout || foyer(E).length !== 2) return null;
  const quand = /(?<!\p{L})hier(?!\p{L})/iu.test(x[1]) ? { date: hier() } : {}, nom = propre(x[1].replace(r(`${NB}${EUR}`), " ").replace(/(?<!\p{L})(?:hier|aujourd['’ ]hui|ce)(?:\s+(?:soir|midi|matin))?(?!\p{L})|(?<!\p{L})(?:j['’ ]?\s*ai|on\s+a|pay[ée]e?s?|d[ée]pens[ée])(?!\p{L})/giu, " ")); if (!nom) return null;
  const compte = (p) => { const C = M.comptes.filter((c) => c.personne === p.id); return C.length === 1 ? C[0].id : p.nom; }, un = Math.ceil(tout / 2), L = trouverLignes(nom, M, ["depenses"]).filter((y) => y.sur), poste = L.length === 1 ? { poste: L[0].x.id } : {}; if (!M.comptes.some((c) => c.personne === lui.id)) return null;
  return { apres: `${eur(tout)} partagés en deux : ${eur(un)} pour ${moi.nom} et ${eur(tout - un)} pour ${lui.nom}.`, actions: [[moi, un], [lui, tout - un]].map(([p, montant]) => A("depense-noter", { montant, note: nom, compte: compte(p), encore: true, ...poste, ...quand })) };
}
// « C'est Léo qui a payé, pas moi », « mets ça sur le compte courant de Léo » : la dépense qu'on vient de noter change de compte.
const CELUI = r(`^\\s*(?:(?:non|ah|en\\s+fait|pardon|euh)[\\s,]+)*c['’ ]?\\s*(?:est|[ée]tait)\\s+(${MOT})\\s+qui\\s+(?:l['’]\\s*)?a\\s+pay[ée]e?(?:[\\s,]+(?:pas\\s+moi|et\\s+pas\\s+moi))?[\\s.!]*$`), AILLEURS = r("^\\s*(?:(?:non|ah|en\\s+fait|pardon|euh)[\\s,]+)*(?:mets?|note|passe|range|compte|change|d[ée]place)[\\s-]*(?:[çc]a|la|le|cette\\s+d[ée]pense|tout\\s+[çc]a)\\s+(?:plut[ôo]t\\s+)?(?:sur|avec|depuis|dans)\\s+(?:le\\s+|mon\\s+|notre\\s+)?((?:compte|carte)\\s+.{2,40}?)[\\s.!]*$");
function autreCompte(phrase, E, element) {
  const M = mois(E), x = CELUI.exec(phrase), y = !x && AILLEURS.exec(phrase), qui = x && nommee(x[1], E); if ((x && !qui) || (!x && !y)) return null; const sure = element?.type === "depense" || vientDEtreNotee(M), L = sure ? dernieres(M) : M.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))).sort((a, b) => ((b.o.date || "") > (a.o.date || "") ? 1 : -1)); if (!L.length || (!sure && !x)) return null;
  const nom = qui ? qui.nom : y[1].replace(/^carte/i, "compte"), C = trouverComptes(nom, M, E); if (!C.length) return { reponse: dit(`Je ne trouve pas de compte « ${propre(nom)} ». Tu as : ${M.comptes.map((c) => compteNom(c.id, M, E)).join(", ")}.`) };
  const fait = (o, c) => A("depense-corriger", { ligne: o.id, compte: c.id }); if (L.length > 1 || !sure) return C.length > 1 ? null : { question: { texte: qui ? `Quelle dépense ${qui.nom} a payée ?` : "Laquelle je change de compte ?", choix: L.slice(0, 6).map(({ d, o }) => ({ texte: `${o.note || d.nom}, ${eur(o.montant)}`, actions: [fait(o, C[0])] })) } };
  return C.length === 1 ? { actions: [fait(L[0].o, C[0])] } : { question: { texte: "C’est quel compte ?", choix: C.map((c) => ({ texte: compteNom(c.id, M, E), actions: [fait(L[0].o, c)] })) } };
}
const pasMoi = (phrase) => { const x = DEJAPAYE.exec(phrase), par = x && PARQUI.exec(x[3] || ""); return par && depenseDite(x[1]) ? { reponse: dit("Je ne note rien : ce n’est pas toi qui as payé. Si tu en as payé une part, écris-moi cette somme.") } : null; };
// « Et mon frère 20 » : reçu ou donné ? Une question, jamais un pari.
const PARENTE = /^(?:(?:et|puis|aussi) )*(mon|ma|mes) (frere|soeur|mere|pere|oncle|tante|parrain|marraine|cousin|cousine|fils|fille|parents|grand mere|grand pere|copain|copine|ami|amie|voisin|voisine)s?(?: aussi)?(?: (?:\d+)(?: \d{1,2})?)(?: (?:euros?|e|balles))?$/;
function prochePaie(phrase, s, E) {
  const x = PARENTE.exec(s), v = x && somme(phrase); if (!v) return null; const nom = x[2].replace("grand ", "grand-").replace("mere", "mère").replace("pere", "père").replace("frere", "frère").replace("soeur", "sœur"), qui = `${x[1]} ${nom}`, ils = nom === "parents", elle = /^(?:ma|mes)$/.test(x[1]) && !ils;
  return { question: { texte: `${eur(v)} et ${qui.replace(/^m/, "t")} : dans quel sens ?`, attend: null, choix: [{ texte: `${ils ? "Ils me les ont" : elle ? "Elle me les a" : "Il me les a"} donnés`, actions: [A("ligne-mettre", { liste: "revenus", nom: `Cadeau de ${qui}`, montant: v, recu: true, unefois: true, nouveau: true, libre: true })] }, { texte: `Je les ai donnés à ${qui}`, actions: [A("depense-noter", { montant: v, note: propre(nom) })] }] } };
}
export function directe(phrase, E, contexte = {}) { const s = nu(phrase); if (!mois(E) || !s) return null; return prochePaie(phrase, s, E) || pasMoi(phrase) || degele(s, E) || corrigee(phrase, E) || dejaNotee(s, phrase, E) || moitie(phrase, E) || dansPoste(phrase, E) || chezQui(phrase, E) || autreCompte(phrase, E, contexte.element) || null; }
