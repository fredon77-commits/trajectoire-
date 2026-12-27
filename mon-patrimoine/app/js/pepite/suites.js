// La suite d'une question : « et en courses ? », « et hier ? », « et le T2 ? », « et c'est risqué ? ». La même question, posée au nouveau sujet.
// suite(phrase, vu, E, D) : vu est la dernière question répondue { phrase, actions, id }, D la dernière chose notée. Rend { redit } (une phrase entière, que Pépite sait lire), { actions }, { reponse }, { question }, ou null.
import { duJour } from "./lectures.js";
import { eur, pluriel } from "../ui.js";
import { auj, parcours, moisNom } from "../etat.js";
import { classeDe } from "../calculs/patrimoine.js";
import { comptesDe } from "../calculs/budget.js";
import { finDite } from "../calculs/fiche.js";
import { nu, bien, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { periodeDe } from "./periodes.js";
import { citer } from "./placements.js";
import { posteDe, trouverComptes, trouverLignes } from "./actions.js";
import { nommees } from "./corriger.js";

const A = (nom, args) => ({ nom, args }), dire = (texte, plus) => ({ reponse: { texte, ...plus } }), somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0);
const TETE = /^(?:(?:ok|okay|bon|alors|sinon|euh|d accord|merci|mais|ah|super|top|dac|pepite) )*(?:et|idem|pareil|meme question|meme chose)(?: (?:alors|donc|sinon))?(?: (?:pour|en|dans|chez|sur|au|aux|a|du|de|des|d|cote|niveau|concernant|c est))*(?: (?:mon|ma|mes|le|la|les|l|un|une))? (.+)$/;
const court = (s) => s.split(" ").length <= 8, FIN = /(?: (?:alors|stp|svp|du coup|aussi|pareil|idem|cb|combien|ca fait combien|ca donne quoi|c est combien))+$/;
/** Ce qu'elle ajoute après « et » : « courses », « hier », « l autre ». null si la phrase ne commence pas ainsi. */
function objet(phrase) { const s = nu(phrase); if (!court(s)) return null; const x = TETE.exec(s); if (x) return x[1].replace(FIN, "").trim(); return /\?\s*$/.test(phrase) && s.split(" ").length <= 3 ? s.replace(/^(?:en|dans|pour|chez|sur|du|de|le|la|les|l|mon|ma|mes) /, "").trim() : null; }

/* ---- ce que demandait la question d'avant ---- */
const lit = (vu, quoi) => vu.actions?.length === 1 && vu.actions[0].nom === "lire" && [].concat(quoi).includes(vu.actions[0].args.quoi) ? vu.actions[0].args : null;
const COMBIEN = /\b(?:combien|cb|cmb|conbien|quel\w*|reste\w*|total)\b/, DEP = /\b(?:depen\w*|depan\w*|depans\w*|claqu\w*|flamb\w*|mis|paye|sorti\w*|cram\w*)\b/, RESTE = /\brest\w*\b/;
const estReste = (vu, v) => RESTE.test(v) && !/\b(?:rembours\w*|credits?|prets?|emprunts?|place|plafond)\b/.test(v) && (COMBIEN.test(v) || !!lit(vu, ["reste", "depense", "par-jour"])) && !lit(vu, "reste")?.achat;
const estDepense = (vu, v) => !RESTE.test(v) && (!!lit(vu, "depense") || (COMBIEN.test(v) && DEP.test(v) && !/\b(?:credits?|rendement|loyers? (?:recu|percu)\w*)\b/.test(v)));
// Le poste, la charge ou la dépense que nomme ce bout de phrase.
function poste(o, m) {
  const y = trouverLignes(o, m, ["depenses"]).filter((x) => x.sur); if (y.length === 1) return y[0].x.nom; const d = m.depenses.find((x) => nu(x.nom) === o || nu(x.nom).split(" ").some((w) => w.length > 4 && (w === o || w === `${o}s` || `${w}s` === o))); if (d) return d.nom; const r = reconnaitre(o); return r?.exact || (r && o.split(" ").length < 3 && r.liste === "depenses") ? r.nom : null;
}
const JUSTE_PERIODE = /^(?:(?:cette?|ces|la|le|l|du|de|des|depuis|en|sur|un|une|jusqu|a|au|mois|semaine|annee|an|ans|jours?|hier|avant|aujourd|hui|ce|matin|soir|dernier\w*|dernieres?|passee?|precedente?|prochaine?|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|week|end|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|\d+|debut|trimestre|deux|trois|six)(?: |$))+$/;
const periode = (o, phrase) => (JUSTE_PERIODE.test(o) ? periodeDe(phrase, auj()) : null);

/* ---- les suites, une par sorte de question ---- */
function budget(o, phrase, vu, v, E) {
  const m = E.mois[E.courant]; if (!m) return null; const reste = estReste(vu, v), dep = estDepense(vu, v); if (!reste && !dep) return null; const P = periode(o, phrase), avant = periodeDe(vu.phrase, auj()), dit = lit(vu, "depense")?.nom || (/(?<!\p{L})(?:en|dans|pour|de|chez)\s+(?:(?:les?|la|mes|mon|ma)\s+)?([\p{L}' ]+?)\s*(?:\?|$|ce mois|en d|hier|depuis|cette)/iu.exec(vu.phrase)?.[1] || "").trim(), p0 = dit && poste(nu(dit), m);
  if (P && /\b(?:an|annee) (?:dernier\w*|passee?|d avant|precedente?)\b/.test(o) && (avant?.mois || !avant)) { const cle = avant?.mois || E.courant, k = `${+cle.slice(0, 4) - 1}${cle.slice(4)}`; return E.mois[k] ? { redit: `combien j'ai dépensé${p0 ? ` en ${p0}` : ""} en ${moisNom(k)} ${k.slice(0, 4)} ?` } : dire(`Je n’ai rien pour ${moisNom(k)} ${k.slice(0, 4)}. ${premier(E)}`); }
  if (P) return { redit: `combien j'ai dépensé${p0 ? ` en ${p0}` : ""} ${P.dit} ?` };
  if (/^(?:tout|total|en tout|au total|tout le mois|le reste)$/.test(o)) return { redit: reste ? "combien il me reste ce mois-ci ?" : `combien j'ai dépensé${avant ? ` ${avant.dit}` : ""} ?` };
  const n = poste(o, m); if (n) return { redit: reste ? `combien il me reste en ${n} ?` : `combien j'ai dépensé en ${n}${avant ? ` ${avant.dit}` : ""} ?` };
  if (dep && nommees(o, m).length) return { redit: `combien j'ai dépensé en ${o}${avant ? ` ${avant.dit}` : ""} ?` };
  const c = trouverLignes(o, m, ["charges", "revenus"]).filter((x) => x.sur); return c.length === 1 ? { actions: [A("lire", { quoi: "charges", nom: c[0].x.nom })] } : null;
}
// « Et en courses ? », après n'importe quel chiffre à elle : ce qu'il reste sur ce poste, plutôt qu'un conseil.
function autrePoste(o, phrase, vu, E) { const m = E.mois[E.courant], n = m && (vu.actions?.[0]?.nom === "lire" || COMBIEN.test(nu(vu.phrase))) && /^\s*et\s+(?:en|pour|dans)\b/i.test(phrase) ? poste(o, m) : null; return n && m.depenses.some((d) => d.nom === n) ? { redit: `combien il me reste en ${n} ?` } : null; }
const premier = (E) => { const k = Object.keys(E.mois).sort()[0]; return `Ton premier mois ici, c’est ${moisNom(k)} ${k.slice(0, 4)}.`; };
// « Et mes charges ? », « et les dépenses ? », « et sur le pro ? » : ses propres totaux
const GROUPES = [[/^(?:charges?(?: fixes?)?|prelevements?|factures?)(?: en tout| au total)?$/, "combien de charges en tout ?"], [/^(?:depenses?(?: du mois)?|achats)(?: en tout| au total)?$/, "combien j'ai dépensé ?"], [/^(?:revenus?|rentrees?|ce que je gagne|salaires?)(?: en tout| au total)?$/, "combien je gagne par mois ?"], [/^(?:comptes?|soldes?|comptes? en banque)$/, "combien j'ai sur mes comptes ?"], [/^patrimoine(?: net| en tout)?$/, "combien vaut mon patrimoine ?"]];
function compte(o, phrase, vu, v, E) {
  const m = E.mois[E.courant], charges = !!lit(vu, "charges") || /\bcharges?\b/.test(v), soldes = !!lit(vu, "soldes") || /\b(?:comptes?|soldes?)\b/.test(v); if (!m || (!charges && !soldes) || m.comptes.length < 2) return null; const nom = (c) => { const p = E.personnes.find((x) => x.id === c.personne); return m.comptes.filter((x) => nu(x.nom) === nu(c.nom)).length > 1 && p ? `${c.nom} (${p.nom})` : c.nom; };
  const cites = precis(v, m, E), autres = /^(?:(?:l |les |mes |mon )?(?:autres?|deuxieme|second)(?: comptes?)?)$/.test(o), C = soldes && /^(?:tout|total|en tout|au total)$/.test(o) ? m.comptes : autres && cites.length === 1 ? m.comptes.filter((c) => c.id !== cites[0].id) : autres ? [] : precis(o, m, E); if (!C.length) return null;
  if (charges && !/\bsoldes?\b/.test(v)) return dire(C.map((c) => { const L = m.charges.filter((x) => comptesDe(x).includes(c.id)); return L.length ? `Sur « ${nom(c)} », tu as ${pluriel(L.length, "charge")} : ${eur(somme(L, (x) => x.montant))} en tout.` : `Sur « ${nom(c)} », tu n’as aucune charge notée.`; }).join(" "));
  return dire(solde(C, nom, m));
}
const solde = (C, nom, m) => { const S = C.filter((c) => c.solde !== null), V = C.filter((c) => c.solde === null), J = duJour(m, S); return [S.length === 1 ? (J.bouge ? `D’après ce qui est noté, il y a ${eur(J.V[S[0].id])} sur « ${nom(S[0])} » aujourd’hui.` : `Sur « ${nom(S[0])} », ton dernier solde est de ${eur(S[0].solde)}.`) : S.length ? `D’après ${J.bouge ? "ce qui est noté, aujourd’hui" : "tes derniers soldes"} : ${S.map((c) => `${nom(c)} ${eur(J.V[c.id])}`).join(", ")}.` : "", V.length ? `Le solde de « ${V.map(nom).join(" », « ")} » n’est pas encore rempli.` : ""].filter(Boolean).join(" "); };
// Un compte nommé sans ambiguïté : « 5231 », « le pro », « courant 2 ».
function precis(s, m, E) {
  const dit = nu(s), exact = m.comptes.filter((c) => nu(c.nom) === dit); if (exact.length === 1) return exact; const nb = m.comptes.filter((c) => nu(c.nom).split(" ").some((w) => /^\d{1,}$/.test(w) && new RegExp(`\\b${w}\\b`).test(dit))); if (nb.length) return nb; const W = dit.split(" ").filter((w) => w.length > 2 && !/^(?:compte|comptes|combien|sur|mon|mes|les|charges?|solde|tout|reste|dans|j|ai|courants?)$/.test(w)); if (!W.length) return []; const C = trouverComptes(W.join(" "), m, E); return C.length === 1 && W.some((w) => nu(`${C[0].nom} ${E.personnes.find((p) => p.id === C[0].personne)?.nom || ""}`).split(" ").includes(w)) ? C : [];
}
// Un placement : sa valeur, son gain, la meilleure ligne.
const DUREES = [[/\b(?:hier|aujourd hui|ce matin|semaine|7 jours|sept jours|8 jours)\b/, "court"], [/\b(?:3|trois) mois\b|\btrimestre\b/, "3m"], [/\b(?:6|six) mois\b|\bsemestre\b/, "6m"], [/\bmois\b|\b30 jours\b/, "1m"], [/\bjanvier\b|\bcette annee\b/, "an"], [/\b(?:un|1) an\b|\b12 mois\b|\ban dernier\b|\bannee\b/, "1a"], [/\b(?:5|cinq) ans\b/, "5a"], [/\b(?:10|dix) ans\b/, "10a"], [/\b(?:debut|achat|toujours|total|en tout)\b/, "achat"]];
function placement(o, phrase, vu, v, E) {
  if (parcours() !== "patrimoine") return null; const g = lit(vu, "gain"), val = lit(vu, "patrimoine"), mieux = /\b(?:meilleur\w*|pires?|moins bon\w*|plus mauvais\w*|monte le plus|baisse le plus|gagne le plus|perd le plus)\b/;
  if (mieux.test(v) && /\b(?:pires?|moins bon\w*|plus mauvais\w*|flop|derniere?|mauvaise?)\b/.test(o)) return { redit: "quelle est ma pire ligne ?" }; if (mieux.test(v) && /\b(?:meilleur\w*|top|premiere?)\b/.test(o)) return { redit: "quelle est ma meilleure ligne ?" };
  if (g || (/\b(?:gagn\w*|perd\w*|rapport\w*|plus value)\b/.test(v) && /\bplacements?|actions?|cryptos?|investi\w*\b/.test(v))) { const d = DUREES.find(([r]) => r.test(o) || r.test(nu(phrase))); if (d) return { actions: [A("lire", { ...(g || { quoi: "gain" }), periode: d[1] })] }; }
  if (mieux.test(v) && JUSTE_PERIODE.test(o)) { const d = DUREES.find(([r]) => r.test(nu(phrase))); if (d) return { actions: [A("lire", { quoi: "gain", periode: d[1] })] }; } // « ma meilleure ligne ? », « et depuis hier ? »
  if (val && /^(?:tout|total|en tout|au total|le reste)$/.test(o)) return { redit: "combien vaut mon patrimoine ?" }; if (!g && !val && !mieux.test(v)) return null; const q = g || val || { quoi: "patrimoine" }, C = citer(o, E); if (C.L.length && !C.reste) return { actions: [A("lire", { quoi: q.quoi, ...(q.periode ? { periode: q.periode } : {}), ...(C.L.length === 1 ? { id: C.L[0].id, nom: C.L[0].nom } : { ids: C.L.map((x) => x.id), nom: C.nom }) })] };
  const b = bien(o); return b && !C.L.length ? dire(`« ${b.nom.replace(/ \(.*\)$/, "")} » : rien de noté dans ton patrimoine. Si tu en as, dis-moi combien il y a dessus et je l’ajoute.`) : null;
}
// Un logement loué : « et le T2 ? », « et l'autre ? »
function logement(o, vu, v, E) {
  if (!/\b(?:rendement|rentab\w*|rapporte\w*|loyers?|loue\w*)\b/.test(v)) return null; const B = E.actifs.filter((a) => ["locatif", "immobilier"].includes(classeDe(a).id) || a.loyer), dits = (s) => B.filter((a) => nu(a.nom).split(" ").some((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !/^(?:rue|avenue|des|les|bis|place|boulevard|chemin|appart\w*|maison)$/.test(w) && ` ${s} `.includes(` ${w} `))), avant = dits(v); if (!avant.length) return null;
  const s = o.replace(/^(?:celui|celle|ceux) (?:du|de la|de l|de|des) /, ""), vise = dits(s), L = vise.length ? vise : /\bautres?\b|\bdeuxieme\b|\bsecond\w*\b/.test(s) ? B.filter((a) => !avant.includes(a)) : []; if (!L.length) return null;
  return L.length === 1 ? { redit: vu.phrase.replace(/(?:mon|ma|mes|le|la|l['’]|du)\s*(?:studio|appart\S*|maison|t\d|f\d|logement)\b[^?]*/i, (x) => `${/^du/i.test(x) ? "de " : ""}mon ${L[0].nom} `).replace(/\s+\?/, " ?") } : { question: { texte: "Lequel ?", attend: null, choix: L.slice(0, 6).map((a) => ({ texte: a.nom, actions: [A("lire", { quoi: "rapporte", id: a.id, nom: a.nom })] })) } };
}
// Quand un crédit finit : le même calcul que sa fiche (calculs/fiche.js).
const FINIT = /\b(?:fini\w*|termine\w*|jusqu a quand|jusque quand|jusqu en|s arrete\w*|encore combien de temps|combien de temps|quand(?: est ce que)?|quelle date|derniere mensualite)\b/;
// « Et celui de la maison ? » : le crédit que ces mots désignent.
const creditDit = (s, E) => { const W = nu(s).split(" ").filter((w) => (w.length > 3 || /^[tf]\d$/.test(w)) && !/^(?:credits?|prets?|celui|celle|quand|fini\w*|termine\w*|jusqu\w*|encore|combien|temps|dans|pour|autres?)$/.test(w)), L = W.length ? E.actifs.filter((a) => classeDe(a).dette && a.valeur > 0 && nu(a.nom).split(" ").some((w) => W.includes(w))) : []; return L; };
export function finDesCredits(E, vises = []) {
  const L = vises.length ? vises : E.actifs.filter((a) => classeDe(a).dette && a.valeur > 0); if (!L.length) return null; const dite = (a) => { const f = finDite(a); return f.jamais ? `« ${a.nom} » : à ce rythme, ta mensualité ne couvre pas les intérêts. Vérifie les montants` : f.quand ? `« ${a.nom} » : ${f.annee ? `en ${f.quand}, la dernière année que tu m’as donnée` : `vers ${f.quand}, encore ${pluriel(f.mois, "mensualité")}`}` : `« ${a.nom} » : je ne peux pas encore te le dire. Ajoute ${f.manque} sur sa fiche`; };
  return dire(L.length === 1 ? `${dite(L[0])}.${finDite(L[0]).mois ? " C’est si rien ne change." : ""}` : `Si rien ne change :\n${L.map((a) => `- ${dite(a)}`).join("\n")}`);
}
const DETTE = /\b(?:credits?|prets?|emprunts?|dettes?)\b/;
// Le risque d'un placement, sans chiffre et sans conseil. Les fiches de contenu/faq.js disent la suite.
const RISQUES = [
  [/\betfs?\b|\btrackers?\b|\bactions?\b|\bbourse\b|\bpea\b|\bcto\b|\bcompte titres?\b/, "Oui, il y a un risque : sa valeur monte et descend avec la bourse, et tu peux récupérer moins que ce que tu as mis. Un ETF large répartit l’argent entre beaucoup d’entreprises : si l’une chute, les autres amortissent. Mais si toute la bourse baisse, il baisse aussi. Personne ne peut garantir le résultat.", "risque-bourse"],
  [/\bscpi\b|\bpierre papier\b/, "Oui, il y a un risque : ni le prix des parts ni les loyers ne sont garantis, et tu peux récupérer moins que ce que tu as mis. Et revendre ses parts peut prendre du temps, parfois plusieurs mois.", "cest-quoi-scpi"],
  [/\bper\b|\bplan (?:d )?epargne retraite\b/, "Tout dépend de ce que tu mets dedans. Un fonds en euros protège ce que tu as versé. Des fonds en actions montent et descendent, et tu peux y perdre. L’autre point à connaître : l’argent est bloqué jusqu’à la retraite, sauf quelques cas prévus par la loi.", "cest-quoi-per"],
  [/\bassurances? vie\b/, "Tout dépend de ce que tu mets dedans. Le fonds en euros protège ce que tu as versé, avant les frais. Les unités de compte, elles, montent et descendent : là, tu peux perdre une partie de ta mise.", null],
  [/\bcryptos?\b|\bbitcoins?\b|\bethereum\b|\bbtc\b|\bstablecoins?\b/, "Oui, le risque est très fort : le prix peut chuter en quelques jours, et tu peux perdre toute ta mise. Aucune garantie ne te rembourse.", "risque-crypto"],
  [/\bobligations?\b/, "Oui, il y a un risque : si celui à qui tu prêtes ne peut plus payer, tu perds une partie de ta mise. Et si tu revends avant la fin, le prix peut avoir baissé.", null],
  [/\blivrets?\b|\bldds?\b|\blep\b|\bpel\b|\bcel\b/, "Non, ce que tu mets dessus ne baisse pas. Le seul risque, c’est que les prix montent plus vite que les intérêts.", null],
];
const RISQUE = /\b(?:risq\w*|risk\w*|dangereu\w*|danger|sans danger|perdre|perds|perte|garantis?e?|c est sur$|securise\w*)\b/, OUVRIR = /\b(?:c est quoi|cest quoi|kesako|qu est ce|definition|explique\w*|comment (?:ca )?(?:marche|fonctionne)|ca veut dire|parle moi)\b/;
export function risque(phrase, vu) {
  const s = nu(phrase); if (parcours() === "budget" || !RISQUE.test(s) || s.split(" ").length > 12) return null; const direct = /\b(?:combien|cb|cmb|on|je|tu) .*\bperd\w*\b.*\b(?:avec|dans|sur|en)\b/.test(s) && !/\b(?:j ai|mes|mon|ma|perdu)\b/.test(s), sujet = direct || (/\b(?:c est|c|est ce|ya|y a|il y a|sont|est)\b.*\b(?:risq\w*|dangereu\w*)/.test(s) && /^(?:et|mais|alors)\b/.test(s) && RISQUES.some(([r]) => r.test(s))) ? s : vu && (OUVRIR.test(nu(vu.phrase)) || /^(?:cest-quoi|risque)/.test(vu.id || "") || !!lit(vu, "patrimoine")) && (/^(?:et|mais|ok|donc|alors|c est|ya|il y a|y a|ca|est ce|quels?|les|je (?:peux|risque)|on (?:peut|risque))\b/.test(s)) ? nu(vu.phrase) : ""; if (!sujet) return null;
  if (!direct) for (const [r] of RISQUES) if (r.test(s) && !r.test(sujet)) return null; const x = RISQUES.find(([r]) => r.test(sujet)); return x ? dire(x[1], x[2] && x[2] !== vu?.id ? { suites: [x[2]] } : {}) : null;
}
// « On partage le loyer comment ? » puis « et si on fait 50/50 ? »
function partage(phrase, v, E) {
  if (!/\bpartag\w*|\bon est (?:deux|2)\b|\ba deux\b/.test(v)) return null; const s = nu(phrase), x = /(?:^|\s)(\d{2})\s*(?:\/|-|%|\s|et)\s*(\d{2})(?!\d)/.exec(phrase), a = x ? +x[1] : /\b(?:moitie|a egalite|parts egales|la meme chose|autant chacun)\b/.test(s) ? 50 : null, b = x ? +x[2] : a; if (a === null || a + b !== 100) return null;
  const L = (E.mois[E.courant]?.charges || []).filter((c) => /^loyer\b/.test(nu(c.nom)) && c.montant > 0), t = L.length === 1 ? L[0].montant : null; if (t === null) return dire(a === 50 ? "Moitié-moitié, chacun paie la même somme : le loyer divisé par deux. Par exemple, 800 € de loyer font 400 € chacun. C’est simple quand vos revenus se ressemblent." : `Par exemple, sur 800 € de loyer, ${a}/${b} donne ${eur(a * 800)} pour l’un et ${eur(b * 800)} pour l’autre.`);
  const un = Math.round((t * a) / 100); return dire(a === 50 ? `Moitié-moitié, ton loyer de ${eur(t)} fait ${eur(un)} chacun.` : `À ${a}/${b}, ton loyer de ${eur(t)} fait ${eur(un)} pour l’un et ${eur(t - un)} pour l’autre.`);
}
// « 38 de champagne », après une dépense : une dépense de plus, avec un seul nom.
const ENCORE = /^(?:(?:et|puis|plus|aussi|ensuite|ah|oui) )+xmx (?:euros? )?(?:(?:de|d|du|des|pour|en|au|aux|chez|a) )(?:(?:le|la|les|l) )?([a-z][a-z ]*?)(?: (?:aussi|stp|merci))*$/;
function depenseDePlus(phrase, D, attend, E) {
  const M = montants(phrase); if (M.length !== 1 || /\?|\bpar mois\b|chaque mois|tous les mois/i.test(phrase) || !(D?.noms?.some((n) => n === "depense-noter") || attend)) return null; const s = nu(`${phrase.slice(0, M[0].debut)} xmx ${phrase.slice(M[0].fin)}`), x = ENCORE.exec(s); if (!x || x[1].split(" ").length > 5 || /\b(?:cote|plus|moins|epargne|livret|sur|compte|salaire|prime|revenus?|prevu\w*)\b/.test(x[1])) return null;
  const nom = phrase.slice(M[0].fin).replace(/^\s*(?:€|euros?|balles)?\s*(?:de |d['’]|du |des |pour |en |aux? |chez |à )?(?:le |la |les |l['’])?/i, "").replace(/[\s.!]+$/, "").replace(/\s+(?:aussi|stp|merci)$/i, ""); const connue = E.mois[E.courant] ? trouverLignes(nu(nom), E.mois[E.courant], ["charges", "revenus"]).filter((y) => y.sur) : []; if (connue.length) return connue.length === 1 && connue[0].l === "charges" ? dejaCharge(connue[0].x, M[0].centimes, nom) : null; const deux = /^(.+?)\s+et\s+/i.exec(nom), p = deux && posteDe(deux[1], E.mois[E.courant], E); return { actions: [A("depense-noter", { montant: M[0].centimes, note: propre(nom), ...(p?.d && p.sur ? { poste: p.d.id } : {}) })] };
}
// « Et 11 de spotify » : Spotify est déjà une charge. La même, ou une dépense de plus ? On demande.
function dejaCharge(c, montant, nom) {
  const autre = { texte: "Non, une autre dépense", actions: [A("depense-noter", { montant, note: propre(nom) })] }, tete = `« ${c.nom} » est déjà dans tes charges, à ${eur(c.montant, { clair: true })}.`;
  return { question: c.montant === montant ? { texte: `${tete} C’est celle-là, et elle est passée ?`, attend: null, choix: [{ texte: "Oui, elle est passée", actions: [A("ligne-passee", { liste: "charges", id: c.id, nom: c.nom, passee: true })] }, autre] } : { texte: `${tete} Je la mets à ${eur(montant, { clair: true })} ?`, attend: null, choix: [{ texte: `Oui, ${eur(montant, { clair: true })}`, actions: [A("ligne-mettre", { liste: "charges", id: c.id, nom: c.nom, montant })] }, autre] } };
}
// « 11 de spotify », sans « euros » : un abonnement n'est pas une action de bourse.
function sansUnite(phrase) {
  const x = /^\s*(?:(?:et|puis|aussi)\s+)?(\d+(?:[.,]\d{1,2})?)\s+(?:de |d['’]|du |pour )(?:le |la |l['’]|mon |ma )?([\p{L}][\p{L} +]{2,30}?)[\s.!]*$/iu.exec(phrase), r = x && reconnaitre(x[2], "charges"); return r?.exact && !r.faute && r.liste === "charges" ? { redit: `${x[1]} euros de ${x[2]}` } : null;
}
// « Spotify aussi », après « internet et téléphone sont passés »
function passeAussi(phrase, D, E) {
  if (!D?.noms?.length || !(D.passees || D.noms.every((n) => /^lignes?-passees?$/.test(n)))) return null; const x = /^(?:(?:et|ah|oui|puis) )*(?:(?:le|la|les|l|mon|ma|mes) )?([a-z][a-z0-9 ]*?) (?:aussi|egalement|pareil|idem)$|^(?:et|puis) (?:(?:le|la|les|l|mon|ma|mes) )?([a-z][a-z0-9 ]*?)$/.exec(nu(phrase)), m = E.mois[E.courant]; if (!x || /\?/.test(phrase) || !m) return null; const dits = (x[1] || x[2]).split(/ et (?:(?:le|la|les|l|mon|ma|mes) )?/), T = dits.map((n) => trouverLignes(n, m, ["charges", "revenus"]).filter((y) => y.sur)); if (T.every((L) => L.length === 1)) return { actions: T.map(([y]) => A("ligne-passee", { liste: y.l, id: y.x.id, nom: y.x.nom, passee: true })) };
  const rate = dits.filter((n, i) => !T[i].length); return x[1] && rate.length && !/\d/.test(x[1]) && rate.every((n) => n.split(" ").length < 3 && !/^(?:moi|toi|elle|lui|ca|nous|merci|oui|non)$/.test(n)) ? dire(`Je ne trouve pas « ${rate.map(propre).join(" », « ")} » dans tes charges du mois. Je ne change rien.`) : null;
}
// « Combien j'ai sur le compte 5231 ? » : ce compte-là, pas tous.
function unSeulCompte(phrase, E) {
  const s = nu(phrase), m = E.mois[E.courant]; if (!m || m.comptes.length < 2 || !/\b(?:combien|cb|cmb|solde|quoi)\b/.test(s) || (!/\bcomptes?\b/.test(s) && !m.comptes.some((c) => nu(c.nom).split(" ").some((w) => /^\d{3,}$/.test(w) && new RegExp(`\\bsur (?:le |mon )?${w}\\b`).test(s)))) || !/\b(?:j ai|jai|y a|il y a|solde|reste|contient)\b/.test(s) || montants(phrase.replace(/\b(?:compte\s+(?:courant\s+|joint\s+|perso\s+)?|sur\s+(?:le\s+|mon\s+)?)\d+(?!\d*\s*(?:€|euros?|e\b))/gi, " ")).length || /\b(?:charges?|depen\w*|virements?|mets?|passe)\b/.test(s)) return null;
  const C = precis(s, m, E); return C.length === 1 && /\d/.test(C[0].nom) ? { ...dire(solde(C, (c) => c.nom, m)), sujet: true } : null; // une question entière : « et l'autre ? » part d'elle
}

// « Combien j'ai gagné aujourd'hui ? », avec des placements : ce qu'ils ont pris. Sur un mois, ce serait plutôt sa paye.
function gainDuJour(phrase, E) {
  const s = nu(phrase); if (parcours() !== "patrimoine" || !/^(?:(?:et|alors|pepite) )*(?:combien|cb|cmb|conbien) (?:est ce que )?(?:j ai|jai|g|on a) (?:gagne\w*|perdu\w*) (?:aujourd hui|auj|ajd|hier|depuis hier|cette semaine|la semaine|depuis ce matin)$/.test(s) || !E.actifs.some((a) => ["bourse", "crypto", "metaux"].includes(classeDe(a).groupe))) return null;
  return { actions: [A("lire", { quoi: "gain", periode: "court" })] };
}
// « Autres dépenses » est un poste comme un autre : « autres » fait partie de son nom.
export const autresDepenses = (phrase, E) => (/(?<!\p{L})autres?\s+d[ée]penses?(?!\p{L})/iu.test(phrase) ? (E.mois[E.courant]?.depenses || []).find((d) => /^autres? depenses?$/.test(nu(d.nom))) || null : null);
function autres(phrase, E) {
  const d = autresDepenses(phrase, E), s = nu(phrase); if (!d) return null; if (!montants(phrase).length) return /\b(?:reste\w*|budget)\b/.test(s) && /\b(?:combien|cb|cmb|conbien|quel\w*|quoi)\b/.test(s) ? { actions: [A("lire", { quoi: "depense", nom: d.nom })] } : null; if (INTERROGE.test(phrase)) return null;
  const zero = /(?<![\d,.])0(?![\d,.])/.test(phrase); return { redit: (zero ? phrase.replace(/^(\s*)(?:re)?me(?:ts?|ttre)(?!\p{L})/iu, "$1prévois") : phrase).replace(/(?<!\p{L})(?:(?:les?|mes?)\s+)?autres?\s+d[ée]penses?(?!\p{L})/giu, "divers"), rendre: ["« Divers »", `« ${d.nom} »`] }; // une somme à 0 € n'est jamais « déjà payée »
}
const INTERROGE = /\?|(?<!\p{L})(?:combien|pourquoi|comment)(?!\p{L})/iu;
// « Annule les baskets », « supprime baskets » : une dépense notée sous ce nom.
const JETTE = /^(?:(?:non|euh|bon|stp|pepite|en fait|finalement|tu peux|peux tu|tu pourrais|il faut|faut|je veux|je voudrais) )*(?:an+ul|sup+rim|enl[ea]v|retir|ef+ac|vir|ot|degag)(?:e|er|ez|es)(?: moi)? (?:(?:la|le|les|l|mon|ma|mes|cette|ce|cet|ces) )?(?:(?:derniere? )?(?:depense|achat|ligne)s? (?:(?:de|du|des|d|pour) )?(?:(?:la|le|les|l|mon|ma|mes) )?)?([a-z][a-z0-9 ]*?)(?: (?:stp|svp|merci|s il te plait|s il vous plait|finalement|en fait))*$/;
function jeter(phrase, E) {
  const x = JETTE.exec(nu(phrase)), m = E.mois[E.courant]; if (!x || !m || (/\?/.test(phrase) && !/\b(?:tu peux|peux tu|tu pourrais)\b/.test(nu(phrase))) || montants(phrase).length || x[1].split(" ").length > 4 || /^(?:tout|ca|cela|rien|derniere?|depenses?|celle.*|celui.*|dernier geste)$/.test(x[1])) return null;
  if (trouverLignes(x[1], m).some((y) => y.sur)) return null; const L = nommees(x[1], m).filter(({ o }) => o.note), efface = (y) => A("depense-supprimer", { ligne: y.o.id }); if (!L.length) return null;
  return L.length === 1 ? { actions: [efface(L[0])] } : { question: { texte: "Laquelle je supprime ?", attend: null, choix: L.slice(-6).reverse().map((y) => ({ texte: `${y.o.note}, ${eur(y.o.montant)}`, actions: [efface(y)] })) } };
}
// « Je les garde », « non je le garde, 20 euros » : elle garde, rien ne change. Jamais une « garde d'enfant ».
const JE_GARDE = /^(?:(?:non|nan|nn|en fait|finalement|mais|euh|bon|ah|si|oups) )*(?:(?:je|j|on) (?:vais )?(?:le|la|les|l) (?:garde|garder|conserve)|garde[sz]? (?:le|la|les)|on garde|je garde)(?: (?:finalement|en fait|quand meme|alors|du coup|tout|merci))*(?: (?:a |pour )?(?:\d+ )+(?:euros?|e|balles)?)?$/;

const GROUPE_SMS = /^(?:(?:j ai|jai) )?(?:cb|cmb|cbn|cmbn|conbien|c koi|c quoi|cest quoi|cest koi) (?:de |mes |les )(?:mes )?(charges?|revenus?)(?: (?:fixes?|en tout|au total|ce mois ci|par mois|stp))*$/; // « c koi mes charges », « cmb de charges en tout »

// « Quand est-ce que ça se termine ? », juste après ses crédits ou ses charges : une date. Toute seule, la phrase reste un appel à l'aide.
const TERMINE = /^(?:(?:et|du coup|alors) )*(?:(?:(?:c est |a )?quand (?:est ce que |qu )?)?(?:ca|c|il|elle|ils|elles|tout ca|le credit|les credits) (?:se |s )?(?:termine\w*|fini\w*|arrete\w*)(?: quand)?|quand (?:ca|il|elle|ils|elles) (?:se |s )?(?:termine\w*|fini\w*|arrete\w*)|c est fini quand)$/;
export function finitQuand(phrase, vu, E) {
  if (!vu || !TERMINE.test(nu(phrase))) return null; const v = nu(vu.phrase), dette = !!lit(vu, "dette") || DETTE.test(v); if (!dette && !lit(vu, "charges") && !/\b(?:charges?|abonnements?)\b/.test(v)) return null;
  return (dette && parcours() === "patrimoine" && finDesCredits(E, creditDit(nu(phrase), E))) || dire(dette ? "Je n’ai pas de date de fin notée pour un crédit. Tu la trouves sur ton tableau d’amortissement, dans l’espace client de ta banque." : "Quoi donc ? Je ne connais pas la date de fin de tes contrats. Pour en arrêter un, dis-moi par exemple « supprime Netflix ».");
}
const SIJEMETS = /^(?:(?:et|mais|alors|ok|bon) )*(?:si )?(?:je|j|on) (?:mets?|mettais|en mets|veux mettre|voudrais mettre|place|verse) (?:juste |seulement |plutot |deja )?\d+(?: \d{1,3})?(?: (?:euros?|e|balles))?(?: de cote)?(?: (?:ca passe|c est bon|ca va|ca donne quoi|je peux|il me reste quoi|il me reste combien|ce mois ci))*$/;
/** La suite d'une question. Voir en haut du fichier. */
export function suite(phrase, vu, E, D = null, attend = false) {
  const court0 = GROUPE_SMS.exec(nu(phrase)); if (court0) return { redit: `combien de ${/^rev/.test(court0[1]) ? "revenus" : "charges"} en tout ?` }; if (JE_GARDE.test(nu(phrase))) return D?.noms?.every((n) => /-supprimer$/.test(n)) && !D.recule ? { actions: [A("annuler", {})] } : dire("D’accord, je ne change rien."); const plus = autres(phrase, E) || jeter(phrase, E) || gainDuJour(phrase, E) || depenseDePlus(phrase, D, attend, E) || sansUnite(phrase) || passeAussi(phrase, D, E) || unSeulCompte(phrase, E) || risque(phrase, vu); if (plus) return plus; if (!vu) return null; const v = nu(vu.phrase), s = nu(phrase), dette = !!lit(vu, "dette") || DETTE.test(v);
  if (dette && FINIT.test(s) && court(s) && parcours() === "patrimoine" && (/^(?:et|ca|ils?|elles?|c est|quand|jusqu|tout ca|on|j|je|dans|encore)\b/.test(s))) { const r = finDesCredits(E, creditDit(s, E)); if (r) return r; } const p = partage(phrase, v, E); if (p) return p;
  if (parcours() !== "budget" && (lit(vu, "epargne") || /\b(?:de cote|epargn\w*)\b/.test(v))) { const x = SIJEMETS.exec(s), M = x && montants(phrase); if (M?.length === 1 && M[0].centimes > 0) return { actions: [A("lire", { quoi: "epargne", voulu: M[0].centimes })] }; }
  const o = objet(phrase); if (!o) return null; const du = dette && parcours() === "patrimoine" ? creditDit(o, E) : []; if (du.length === 1 && !montants(phrase).length) return dire(`« ${du[0].nom} » : il te reste ${eur(du[0].valeur)} à rembourser.`); const num = /^(?:compte )?(?:courant |joint |perso )?\d{1,5}$/.test(o) && compte(o, phrase, vu, v, E); if (num) return num; const achat = lit(vu, "reste"); if (achat?.achat && montants(phrase).length === 1 && /^(?:(?:si )?(?:(?:c est|c etait|je (?:le |la |les )?(?:prends?|trouve|paye|mets)|il (?:est|coute|coutait)|j en trouve) )?(?:a |plutot |seulement |juste |pour |un )*)?\d/.test(o)) return { actions: [A("lire", { ...achat, achat: montants(phrase)[0].centimes })] }; if (achat?.achat && montants(phrase).length === 1 && /^\s*et\s+(?:une?|des|le|la|les|mon|ma)\s+\p{L}/iu.test(phrase)) return { redit: `puis-je acheter ${phrase.replace(/^\s*et\s+/i, "")}` }; if (montants(phrase).length) return null;
  const groupe = GROUPES.find(([r]) => r.test(o)); if (groupe) return { redit: groupe[1] };
  const m = achat?.achat ? E.mois[E.courant] : null, n = m && poste(o, m); if (n) return { redit: `combien il me reste en ${n} ?` }; return logement(o, vu, v, E) || placement(o, phrase, vu, v, E) || compte(o, phrase, vu, v, E) || budget(o, phrase, vu, v, E) || autrePoste(o, phrase, vu, E);
}
