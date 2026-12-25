// Le patrimoine dit comme à l'oral : une ligne qui a pris 5 %, un livret qu'on n'a plus, un calcul « si le bitcoin tombe à 30 000 ».
// patrimoineDit(phrase, E) -> { reponse: { texte } | { id } | question | actions | redit }, ou null. Seulement dans le parcours patrimoine.
import { parcours } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { aParts } from "../calculs/mouvements.js";
import { nu, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverActifs } from "./actions.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), pct = (p) => `${String(p).replace(".", ",")} %`;
const DEB = "(?:(?:et|bon|alors|dis|pepite|ca y est|voila|en fait) )*", LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos|du|de|d) )*", QUI = "([a-z][a-z0-9 ]{1,28}?)", FIN = "(?: (?:stp|merci|ce mois(?: ci)?|cette annee|cette semaine|aujourd hui|en \\d{4}|depuis \\w+(?: \\w+)?|maintenant|du coup))*$", r = (t) => new RegExp(t);
const pour = (p) => { const x = /(\d+(?:[.,]\d+)?)\s*(?:%|pour\s?cents?|pourcents?)/i.exec(p); return x ? parseFloat(x[1].replace(",", ".")) : null; };
/** La seule ligne du patrimoine qui porte ce nom, ou null. */
const LOGE = /^(?:appart\w*|maison|logement|studio|residence(?: principale)?|bien|immo\w*)$/;
const actif = (n, E) => { const L = trouverActifs({ nom: n }, E), I = !L.length && LOGE.test(n) ? E.actifs.filter((a) => classeDe(a).groupe === "immobilier" && !classeDe(a).dette) : L; return I.length === 1 ? I[0] : null; };

// « Mon appart a pris 5 % », « mon assurance vie a fait 3 % », « l'ETF a perdu 4 % »
const BOUGE = r(`^${DEB}${LE}${QUI} (?:a|ont) (?:bien |encore |deja )?(pris|gagne|fait|monte|augmente|grimpe|progresse|rapporte|perdu|baisse|chute|recule)(?: de| d| environ)* (?:plus |moins )?\\d+(?: \\d+)?(?: ?pour ?cents?| pourcents?)?${FIN}`);
function bouge(s, phrase, E) {
  const p = pour(phrase), x = p !== null && !/\?/.test(phrase) && BOUGE.exec(s); if (!x || montants(phrase.replace(/\d+(?:[.,]\d+)?\s*(?:%|pour\s?cents?|pourcents?)/i, "")).length) return null;
  const bas = /^(?:perdu|baisse|chute|recule)$/.test(x[2]) || /[-−]\s*\d/.test(phrase), a = actif(x[1], E); if (!a) return LOGE.test(x[1]) ? dit("Je ne vois pas ce logement dans ton patrimoine. Dis-moi ce qu’il vaut, par exemple « mon appartement vaut 180 000 euros », et je l’ajoute.") : NOMS[x[1]] ? dit(`Je ne vois pas « ${NOMS[x[1]]} » dans ton patrimoine. Dis-moi ce qu’il y a dessus, par exemple « mon ${NOMS[x[1]]} est à 5 000 euros », et je l’ajoute.`.replace("mon Assurance vie", "mon assurance vie")) : null;
  const v = mesurer(a).valeur; if (!(v > 0) || classeDe(a).dette || p > 95) return null; const w = Math.round(v * (1 + (bas ? -p : p) / 100));
  return { question: { texte: `« ${a.nom} » est noté ${eur(v)}. Avec ${pct(p)} de ${bas ? "moins" : "plus"}, ça ferait ${eur(w)}. C’est bien ça ?`, attend: null, choix: [{ texte: `Oui, note ${eur(w)}`, actions: [A("actif-mettre", { id: a.id, nom: a.nom, montant: w, sens: "gain" })] }, { texte: `Non, garde ${eur(v)}`, actions: [], reponse: "D’accord, je ne change rien." }] } };
}
// « Je n'ai plus de livret A », « j'ai fermé mon PEL » : la ligne s'en va, après un oui.
const PLUS = r(`^${DEB}(?:(?:je (?:n )?ai|j ai|on (?:n )?a|je (?:ne )?possede) plus ${LE}|(?:j ai|on a) (?:ferme|cloture|solde) ${LE})${QUI}${FIN}`);
const fini = (s, E) => { const x = PLUS.exec(s), a = x && actif(x[1], E); return a ? { actions: [A("actif-supprimer", { id: a.id, nom: a.nom })] } : null; };
// « Bitcoin c'est fini, j'ai tout vendu à 61 000 »
const TOUTVENDU = r(`^${DEB}${LE}${QUI} (?:c est fini |c est bon |ca y est )?(?:j ai |on a |je l ai |je les ai )(?:tout |totalement )?(?:vendu|revendu|solde)(?: tout)? (?:a|pour) `);
function toutVendu(s, phrase, E) { const x = TOUTVENDU.exec(s), a = x && actif(x[1], E), M = a && montants(phrase); return a && M.length === 1 ? { redit: `j’ai vendu tout mon ${a.nom} ${/\bpour\b/.test(s) ? "pour" : "à"} ${String(M[0].centimes / 100).replace(".", ",")} euros` } : null; }
// « Mon crédit immo est à 98 000, mensualité 720, taux 1,8 » : le reste dû. La mensualité et le taux se gardent sur la fiche.
const CREDIT = r(`^${DEB}${LE}(credit|pret|emprunt)s? (immo\\w*|maison|appart\\w*|auto|voiture|conso\\w*|perso\\w*|etudiant)? ?(?:(?:est|c est|est encore|il est) )?(?:a|de) \\d[\\d ]*(?: euros?)? (?:(?:avec|et) )?(?:une |des |la )?(?:mensualites?|taux|echeances?)\\b`), GENRE = [[/immo|maison|appart/, "credit-immo", "Crédit immobilier"], [/auto|voiture/, "credit-auto", "Crédit auto"], [/etudiant/, "credit-etudiant", "Prêt étudiant"], [/conso|perso/, "credit-conso", "Crédit conso"]];
function credit(s, phrase, E) {
  const x = CREDIT.exec(s), M = x && montants(phrase); if (!x || !M.length || /\?/.test(phrase)) return null; const v = M[0].centimes, G = GENRE.find(([t]) => t.test(x[2] || "")), a = E.actifs.filter((y) => classeDe(y).dette && (!G || classeDe(y).id === G[1])); if (a.length > 1 || (!a.length && !G)) return null;
  return { actions: [A("actif-mettre", a[0] ? { id: a[0].id, nom: a[0].nom, montant: v } : { nom: G[2], classe: G[1], montant: v, nouveau: true })], apres: "La mensualité et le taux se notent sur sa fiche : ouvre-la, puis « Modifier »." };
}
// « J'ai remboursé 5 000 de mon crédit », sans crédit noté : il manque ce qu'il reste.
const sansCredit = (s, E) => (/^(?:(?:et|bon|alors) )*(?:j ai|on a) (?:deja )?rembourse \d[\d ]*(?: euros?)? (?:de|sur|du) (?:mon |le |notre |mes )?(?:credit|pret|emprunt)/.test(s) && !E.actifs.some((a) => classeDe(a).dette) ? dit("Bien joué. Je ne vois pas encore ce crédit dans ton patrimoine : dis-moi ce qu’il te reste à rembourser, par exemple « il me reste 95 000 euros à rembourser sur mon crédit immobilier », et je le note.") : null);
// « Je loue mon studio 480 par mois » : le louer à quelqu'un, ou y habiter ?
const LOUE = r(`^${DEB}(?:je |on |mets |note )?(?:loue|loues) (?:mon |ma |notre |un |une |le |la )(studio|appart|appartement|maison|garage|parking|[tf][1-6]|logement|box) (?:a |pour )?\\d[\\d ]*(?: euros?)?(?: (?:par|chaque|le|du) mois)?${FIN}`);
function loue(s, phrase) {
  const x = LOUE.exec(s), M = x && montants(phrase); if (!x || M.length !== 1 || /\?/.test(phrase)) return null; const v = M[0].centimes;
  return { question: { texte: `${eur(v)} par mois : tu le loues à quelqu’un, ou c’est toi qui paies ce loyer ?`, attend: null, choix: [{ texte: "Je le loue à quelqu’un", actions: [A("ligne-mettre", { liste: "revenus", nom: `Loyer ${x[1].length < 3 ? x[1].toUpperCase() : x[1]}`, montant: v, nouveau: true, libre: true })] }, { texte: "C’est moi qui paies", actions: [A("ligne-mettre", { liste: "charges", nom: "Loyer", montant: v })] }] } };
}
// « J'ai 300 euros en liquide », « ajoute 300 € d'espèces dans mon patrimoine »
const LIQUIDE = r(`^${DEB}(?:(?:j ai|on a|il me reste|ajoute|note|mets) )(?:aussi )?\\d[\\d ]*(?: ?euros?| balles)? (?:en |d |de )(?:liquide|especes?|cash|billets)(?: (?:chez moi|a la maison|sur moi|de cote|dans (?:mon|le) patrimoine|a mon patrimoine|dans un coffre))?${FIN}`);
const liquide = (s, phrase, E) => { const M = LIQUIDE.test(s) && !/\?/.test(phrase) && montants(phrase); if (!M || M.length !== 1) return null; const a = E.actifs.filter((y) => classeDe(y).id === "especes"); return { actions: [A("actif-mettre", a.length === 1 ? { id: a[0].id, nom: a[0].nom, montant: M[0].centimes } : { nom: "Espèces", classe: "especes", montant: M[0].centimes, nouveau: true })] }; };
// « Mon PER est à 8 400 », sans PER noté : une valeur, pas une question.
const VAUT = /^(?:(?:et|bon|alors) )*(?:mon|ma|notre|mes) (per|perco|pee|pel|cel|lep|ldds?|livret jeune|livret a|assurance vie|pea|pea pme|cto|compte titres?|fonds euros?|scpi|crowdfunding) (?:est a|est de|vaut|a|c est|fait|est maintenant a) \d[\d ]*(?: ?euros?)?$/, NOMS = { per: "PER", perco: "PERCO", pee: "PEE", pel: "PEL", cel: "CEL", lep: "LEP", ldd: "LDDS", ldds: "LDDS", "livret jeune": "Livret Jeune", "livret a": "Livret A", "assurance vie": "Assurance vie", pea: "PEA", "pea pme": "PEA-PME", cto: "Compte-titres", "compte titre": "Compte-titres", "compte titres": "Compte-titres", "fonds euro": "Fonds euros", "fonds euros": "Fonds euros", scpi: "SCPI", crowdfunding: "Crowdfunding" };
function vaut(s, phrase, E) { const x = VAUT.exec(s), M = x && montants(phrase); return x && M.length === 1 && !/\?/.test(phrase) && !trouverActifs({ nom: NOMS[x[1]] }, E).length ? { redit: `ajoute un ${NOMS[x[1]]} de ${String(M[0].centimes / 100).replace(".", ",")} euros` } : null; }

/* --- des questions, un calcul --- */
// « Combien me rapporte mon livret A par an ? » : son taux et ce qu'il y a dessus.
const RAPPORTE = /^(?:(?:et|bon|alors|dis) )*(?:(?:ca |il )?(?:combien|cb) (?:me |ca me |il me |nous )?(?:rapporte|gagne|va rapporter|rapportera)(?: t il)?|(?:me )?rapporte combien|combien d interets (?:par an )?(?:sur|avec|pour)) (?:mon |le |ma |notre )?(livret a|lep|ldds?|livret jeune|pel)(?: (?:par an|chaque annee|en un an|a l annee|cette annee|tous les ans))*$|^(?:(?:et|bon|alors) )*(?:mon |le )?(livret a|lep|ldds?|livret jeune|pel) (?:me |ca me |il me )?(?:rapporte|rapportera|va me rapporter) (?:combien|cb)(?: (?:par an|en un an|a l annee|cette annee))+$/;
function rapporte(s, E) {
  const x = RAPPORTE.exec(s), k = x && (x[1] || x[2]).replace(" ", "-").replace(/^ldd$/, "ldds"), p = k && PLACEMENTS.find((y) => y.id === k), a = p?.taux && E.actifs.find((y) => classeDe(y).id === k), v = a && mesurer(a).valeur; if (!p?.taux) return null;
  return v > 0 ? dit(`Avec ${eur(v)} sur « ${a.nom} » et un taux de ${pct(p.taux)}, ça fait environ ${eur(Math.round((v * p.taux) / 10000) * 100)} d’intérêts en un an, si rien ne bouge. ${/^(?:livret-a|lep|ldds|livret-jeune)$/.test(k) ? "Ils arrivent en une fois, le 31 décembre. " : ""}Le taux peut changer en cours d’année.`) : dit(`Je ne vois pas de ${p.nom} dans ton patrimoine. Son taux est de ${pct(p.taux)} : 1 000 € rapportent donc environ ${eur(Math.round(p.taux * 1000))} en un an.`);
}
// « Si le bitcoin tombe à 30 000 je perds combien ? », « si la bourse baisse de 20 % » : un calcul sur ce qui est noté, jamais une prévision.
const CHUTE = r(`^${DEB}(?:(?:je (?:perds|perdrais|gagne|gagnerais|perdrai|gagnerai) combien|combien (?:je|est ce que je|j) (?:perds|perdrais|gagne|gagnerais)|ca (?:fait|ferait) combien|j aurais combien|il me reste combien) )?(?:si|imagine|imaginons|suppose) (?:que )?${LE}${QUI} (tombe|baisse|chute|descend|perd|passe|monte|grimpe|remonte|augmente|prend|plonge|recule|s effondre|arrive|repasse)(?: (?:de|a|d|encore))* `), GROUPE = [[/^(?:bourse|marches?|actions?|etfs?|indices?)$/, "bourse", "en bourse"], [/^cryptos?(?:monnaies?)?$/, "crypto", "en crypto"], [/^immo(?:bilier)?$/, "immobilier", "en immobilier"], [/^(?:or|metaux|argent metal)$/, "metaux", "en or ou en métaux"]];
function chute(s, phrase, E) {
  const x = CHUTE.exec(s); if (!x || /\b(?:achete|vends?|place|mets|loyer|salaire|frais)\b/.test(s)) return null; const p = pour(phrase), haut = /^(?:monte|grimpe|remonte|augmente|prend)$/.test(x[2]), g = GROUPE.find(([t]) => t.test(x[1])), a = !g && actif(x[1], E); if (!g && !a) return null; if (a && classeDe(a).dette) return null;
  const L = g ? E.actifs.filter((y) => classeDe(y).groupe === g[1] && mesurer(y).valeur > 0) : [a], v = L.reduce((n, y) => n + (mesurer(y).valeur || 0), 0); if (!v) return dit(`Je ne vois rien ${g ? g[2] : "de noté là-dessus"} dans ton patrimoine, alors ça ne changerait rien pour toi.`);
  let w; if (p !== null) { if (p > 100 && !haut) return null; w = Math.round(v * (1 + (haut ? p : -p) / 100)); } else { const M = montants(phrase); if (M.length !== 1 || g || !/ (?:a|passe|arrive|repasse) /.test(s)) return null; w = aParts(a) ? Math.round(mesurer(a).q * M[0].centimes) : M[0].centimes; }
  const e = w - v; return dit(`${g ? `Tu as ${eur(v)} ${g[2]}` : `« ${a.nom} » vaut ${eur(v)} aujourd’hui`}. Dans ce cas, il y aurait ${eur(w)}, soit ${eur(Math.abs(e))} de ${e < 0 ? "moins" : "plus"}. Tant que tu ne vends pas, c’est une ${e < 0 ? "baisse" : "hausse"} sur le papier.\n\nC’est un calcul, pas une prévision : personne ne sait ce que le prix fera.`);
}
const AUTRES = [
  // « Combien je vaux ? » : le patrimoine net. « Je vaux rien » ne passe jamais ici.
  [/^(?:(?:et|bon|alors|dis|du coup) )*(?:(?:combien (?:je vaux|est ce que je vaux|vaux je)|je vaux combien)|(?:ca|tout ca) vaut combien en tout|combien vaut tout ce que j ai)(?: (?:en tout|au total|aujourd hui|en euros|financierement|actuellement|net|maintenant))*$/, { actions: [A("lire", { quoi: "patrimoine" })], calme: true }],
  [/^(?:(?:et|bon|alors) )*(?:(?:on|je) (?:viens|vient) d heriter|(?:j ai|on a|je vais|j) (?:herite|heriter|touche un heritage|recu un heritage)|(?:mon|un) heritage)(?: (?:de|d) .*)?$/, { reponse: { id: "noter-un-heritage" } }],
  [/^(?:(?:et|bon|alors) )*(?:quand (?:est ce que )?(?:je|on) (?:pourrai|pourrais|peux|peut|pourra) (?:sortir|retirer|reprendre|recuperer|vider|cloturer|fermer)|(?:je|on) (?:peux|peut) (?:sortir|retirer|recuperer|cloturer|fermer)) (?:l argent (?:de|du) )?(?:mon |le |de mon )?pea(?: (?:quand|quand je veux|a partir de quand|sans impot))?$/, { reponse: { id: "retirer-du-pea" } }],
  [/^(?:(?:et|bon|alors) )*(?:(?:je suis|on est) expose(?:e|s)? a quoi|(?:c est )?quoi mon exposition|mon exposition|je suis (?:bien )?diversifiee?|est ce que je suis (?:bien )?diversifiee?|(?:je suis|on est) (?:investie?|place) (?:ou|dans quoi))$/, { redit: "ma répartition" }],
  [/^(?:(?:et|bon|alors) )*(?:mon patrimoine|j aurai combien|je serai a combien|ca fera combien|combien j aurai|mon patrimoine sera de combien)(?: (?:sera|fera|vaudra) (?:de )?combien)? (?:en 20[2-9]\d|dans (?:\d+|un|deux|trois|cinq|dix) ans?)$/, { reponse: { texte: "Personne ne peut le savoir : les prix montent et descendent. Ce que je peux faire, c’est un calcul avec tes hypothèses. Dis-moi par exemple « simule 200 euros par mois pendant 5 ans », et tu choisis le rendement." } }],
];
const autres = (s) => AUTRES.find(([t]) => t.test(s))?.[1] || null;
// « Je veux 100 000 euros dans 15 ans » : le simulateur d'objectif.
const VISE = /^(?:(?:et|bon|alors) )*(?:je (?:veux|voudrais|vise|souhaite|aimerais)|j aimerais|on (?:veut|vise|aimerait)|mon (?:but|objectif) (?:c est|est))(?: (?:avoir|atteindre|arriver a|mettre|d avoir|d atteindre|viser))? (?:environ )?\d[\d ]*(?: ?euros?)? (?:dans|d ici|en) (\d{1,2}|un|deux|trois|cinq|dix|quinze|vingt) ans?$/, ANS = { un: 1, deux: 2, trois: 3, cinq: 5, dix: 10, quinze: 15, vingt: 20 };
function vise(s, phrase) { const x = VISE.exec(s), M = x && montants(phrase.replace(/(?:dans|d['’ ]ici|en)\s+\S+\s+ans?/i, "")); return x && M.length === 1 && M[0].centimes >= 50000 ? { actions: [A("simuler", { outil: "objectif", cible: M[0].centimes, annees: ANS[x[1]] || +x[1] })] } : null; }

export function patrimoineDit(phrase, E) {
  const s = nu(phrase); if (!s || s.length > 140 || parcours() !== "patrimoine") return null;
  return bouge(s, phrase, E) || fini(s, E) || toutVendu(s, phrase, E) || credit(s, phrase, E) || sansCredit(s, E) || loue(s, phrase) || liquide(s, phrase, E) || vaut(s, phrase, E) || rapporte(s, E) || chute(s, phrase, E) || autres(s) || vise(s, phrase) || null;
}
