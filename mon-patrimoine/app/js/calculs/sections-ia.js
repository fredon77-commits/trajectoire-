// La baguette, section par section : ce que chaque endroit du site peut recevoir, et le message pour le demander. Module pur : rien ne part d'ici.
//
// SECTIONS[id] -> { nom, titre, zones | table | outil | frais | rang, ex }. zones : des lignes de « MON CAP ». table : un tableau (DCA, relevé). outil : les cases d'un simulateur. frais : calculs/frais.js.
// demanderCases(id, { jour, direct }) -> le message pour un simulateur. lireCases(id, texte) -> { cases: [{ k, v, dit, url }], coupe } ou null.
// pseudos(personnes) -> { cacher(t), devoiler(t) } : les prénoms du foyer deviennent « Personne 1 » avant de partir, et reviennent dans la réponse.
// lireQuestions(texte) -> [{ q, choix }] : ce que l'IA connectée demande avant de remplir, ou [].
import { pourLaDirecte } from "./demande-ia.js";
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s, n = 120) => String(s ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim().slice(0, n);

const TOUT = ["comptes", "revenus", "charges", "depenses", "matelas"];
/** Remplir son mois avec son IA est ouvert à tout le monde. Lire un relevé ligne à ligne et tout le patrimoine : c'est l'abonnement. */
export const ouverteATous = (x) => !!x && (!!x.outil || (x.zones || []).length > 0 && x.zones.every((z) => TOUT.includes(z)));
export const SECTIONS = {
  mois: { nom: "Mois", titre: "Mon mois", quoi: "tes comptes, tes revenus, tes charges et tes dépenses prévues", zones: TOUT, ex: "Salaire 1 900 le 28, loyer 650 le 5, 400 de courses" },
  patrimoine: { nom: "Patrimoine", titre: "Mon patrimoine", quoi: "tes placements, tes biens et tes crédits", zones: ["placements", "dettes"], ex: "Un livret avec 3 000, un crédit auto, reste 4 200" },
  rangement: { nom: "Ranger", titre: "Ranger mon patrimoine", quoi: "le type et le portefeuille de chaque ligne", rang: true, ex: "" },
  dca: { nom: "DCA", titre: "Mon DCA", quoi: "tes portefeuilles : chaque support, son montant et son compte", table: "dca", ex: "50 par mois sur un ETF, dans mon PEA" },
  frais: { nom: "Frais", titre: "Mes frais", quoi: "ce que coûtent tes contrats et tes supports, avec la source", frais: true, ex: "0,6 % par an sur mon assurance vie, 0,2 % sur mon ETF" },
  tout: { nom: "Tout d’un coup", titre: "Tout mon site", quoi: "ton mois, ton patrimoine et ton DCA", zones: [...TOUT, "placements", "dettes"], dca: true, ex: "Tout ce que tu veux, en vrac" },
  comptes: { titre: "Mes comptes et ce qui rentre", quoi: "tes comptes courants, ce qu’il y a dessus et tes revenus", zones: ["comptes", "revenus"], ex: "1 250 sur mon compte courant, salaire 1 900 le 28" },
  soldes: { titre: "Mes soldes", quoi: "ce qu’il y a aujourd’hui sur chacun de tes comptes courants", zones: ["comptes"], ex: "1 250 sur mon compte courant, 320 sur le compte joint" },
  revenus: { titre: "Mes revenus", quoi: "ce qui rentre chaque mois, et quel jour", zones: ["revenus"], ex: "Salaire 1 900 le 28, allocations 140 le 5" },
  charges: { titre: "Mes charges fixes", quoi: "tes charges fixes, leur montant et leur jour", zones: ["charges"], ex: "Loyer 650 le 5, internet 30 le 12, assurance 45 le 8" },
  depenses: { titre: "Mes dépenses prévues", quoi: "ce que tu prévois de dépenser, catégorie par catégorie", zones: ["depenses"], ex: "400 de courses, 80 d’essence, 60 de sorties" },
  releve: { titre: "Mes dépenses", quoi: "tes opérations, une par une, avec leur date et leur montant", table: "releve", ex: "Hier 23,40 au supermarché, lundi 50 d’essence" },
  portefeuille: { titre: "Mes placements", quoi: "tes placements, tes biens et tes crédits, un par un", zones: ["placements", "dettes"], ex: "Un livret avec 3 000, 10 parts d’un ETF dans mon PEA" },
  projection: { titre: "Projection", outil: "projection", ex: "J’ai 5 000, je mets 150 par mois pendant 15 ans" },
  revenu: { titre: "Me verser un revenu", outil: "revenu", ex: "300 par mois pendant 20 ans, puis 800 par mois pour moi" },
  objectif: { titre: "Objectif", outil: "objectif", ex: "Je veux 30 000 dans 6 ans" },
  retrait: { titre: "Retraits", outil: "retrait", ex: "J’ai 80 000, je veux 600 par mois" },
  bouclier: { titre: "Argent récupéré", outil: "bouclier", ex: "J’avais mis 1 000, j’ai revendu pour 350" },
  chaine: { titre: "Enchaîner", outil: "chaine", ex: "300 par mois jusqu’à 50 000, puis 250 par mois pour moi pendant 10 ans" },
  credit: { titre: "Emprunter", outil: "credit", ex: "Une maison à 220 000 avec 30 000 d’apport, sur 25 ans" },
};
// Les cases d'un simulateur : nom, unité, limites. Les limites sont celles de l'écran (ecrans/simuler.js), et l'écran les vérifie encore.
const M = 1e8, C = (nom, unite, min, max, plus = "") => ({ nom, unite, min, max, plus });
export const CASES = {
  projection: { capital: C("ce que j’ai déjà au départ", "€", 0, M), versement: C("ce que je verse par mois", "€", 0, M), annees: C("la durée", "ans", 1, 60), taux: C("le rendement par an que je veux tester", "%", -50, 50), frais: C("les frais par an", "%", 0, 10), hausse: C("la hausse de mes versements chaque année", "%", 0, 50) },
  revenu: { capital: C("ce que j’ai déjà au départ", "€", 0, M), versement: C("ce que je verse par mois avant", "€", 0, M), taux: C("le rendement par an que je veux tester", "%", -50, 50), frais: C("les frais par an", "%", 0, 10), debut: C("dans combien d’années je commence à me verser un revenu", "ans", 0, 60), cible: C("ou à partir de quel capital je commence", "€", 1, M), retrait: C("ce que je veux me verser par mois", "€", 1, M), suite: C("ce que je continue à verser par mois après", "€", 0, M), pendant: C("pendant combien d’années je continue à verser", "ans", 0, 60), inflation: C("la hausse des prix par an", "%", -5, 30) },
  objectif: { cible: C("la somme visée", "€", 1, M), capital: C("ce que j’ai déjà au départ", "€", 0, M), versement: C("ce que je peux verser par mois", "€", 0, M), annees: C("la durée", "ans", 1, 60), taux: C("le rendement par an, frais retirés, que je veux tester", "%", -50, 50) },
  retrait: { capital: C("le capital disponible", "€", 1, M), retrait: C("ce que je veux retirer par mois", "€", 1, M), taux: C("le rendement par an, frais retirés, que je veux tester", "%", -50, 50), inflation: C("la hausse des prix par an", "%", -10, 50) },
  bouclier: { mise: C("tout ce que j’ai mis au départ", "€", 0.01, M), recu: C("ce que mes ventes m’ont déjà rendu", "€", 0, M) },
  credit: { montant: C("la somme à emprunter", "€", 1000, M, "le prix, plus les frais de notaire si je les donne, moins mon apport"), annees: C("la durée", "ans", 1, 30), taux: C("le taux du crédit", "%", 0, 30), assurance: C("le taux de l’assurance", "%", 0, 5), revenus: C("mes revenus par mois", "€", 0, M), autres: C("mes autres crédits par mois", "€", 0, M) },
};
const EX = { "€": "1500", "%": "3,2", ans: "12" };
export function demanderCases(id, { jour, direct = null } = {}) {
  const S = SECTIONS[id], K = Object.entries(CASES[id]);
  return `Aide-moi à remplir Mon Cap, le site où je fais des simulations. Nous sommes le ${jour}.

TA MISSION
Remplis les cases du simulateur « ${S.titre} » avec ${direct ? "ce que je te dis" : "ce que tu sais déjà de moi et de mon projet : nos conversations, ta mémoire, les documents que je t’ai donnés, les services que je t’ai connectés"}.

TES RÈGLES
1. N’invente rien. Une case que tu ne connais pas : ne l’écris pas, le site garde son exemple.
2. ${direct ? "S’il te manque l’essentiel, pose-moi des questions comme c’est écrit à la fin." : "S’il te manque l’essentiel, pose-moi d’abord tes questions, cinq au plus, simples et courtes. Quand je dis « c’est bon », donne la réponse finale."}
3. ${id === "credit" ? "Pour le taux du crédit, si je ne le donne pas : seulement le dernier taux moyen publié par la Banque de France, si tu l’as vraiment trouvé, avec sa date et son lien. Sinon, ne l’écris pas. Le taux de l’assurance : seulement si je le donne." : "Ne choisis jamais un rendement à ma place : c’est moi qui dis lequel tester."}
4. Aucun conseil, aucun avis sur mon projet, aucune banque ni aucun produit à choisir.
5. N’écris jamais un mot de passe, un code, un numéro de carte ou un IBAN.

LES CASES
${K.map(([k, c]) => `- ${k} : ${c.nom}, en ${c.unite === "€" ? "euros" : c.unite === "%" ? "pour cent" : "années"}${c.plus ? ` (${c.plus})` : ""}`).join("\n")}

LE FORMAT DE TA RÉPONSE FINALE
Un seul bloc de code, sans rien dedans que ces lignes. La première est MON CAP SIMULATION, la dernière est FIN. Une case par ligne : son nom, sa valeur sans unité, puis d’où elle vient en quelques mots, puis un lien si tu l’as trouvée sur internet. Voici un exemple, avec des valeurs inventées à ne pas recopier :

\`\`\`
MON CAP SIMULATION
${K.slice(0, 2).map(([k, c]) => `CASE | ${k} | ${EX[c.unite]} | c’est moi qui l’ai dit |`).join("\n")}
FIN
\`\`\`

${direct ? pourLaDirecte(direct) : "Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »"}`;
}
/** Pour un crédit, une seule source : la Banque de France. Jamais le lien d'un prêteur ou d'un courtier. */
export const OFFICIEL = /^https:\/\/(?:[a-z0-9-]+\.)*banque-france\.fr(?:\/|$)/i;
const EXEMPLE = /valeurs invent[ée]es [àa] ne pas recopier/i, BOUT = /là où tu as pris ce message|COMMENT RÉPONDRE/;
/** Un nombre écrit par une IA : « 3,2 % », « 220 000 € », « 25 ans », « 220k ». Deux nombres différents : on ne devine pas. */
export function nombreDit(t) {
  let s = String(t ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/[\u2212\u2013]/g, "-").trim(); const k = /^(-?[\d\s.,]+)\s*k\s*€?$/i.exec(s); s = (k ? k[1] : s).replace(/\s*(?:€|euros?|eur|%|pour cent|ans?|années?)(?:\s*(?:\/|par)\s*(?:an|mois))?\s*$/i, "").replace(/\s+/g, "");
  if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(s) && !/^-?0/.test(s)) s = s.replace(/[.,]/g, ""); if (!/^-?\d+(?:[.,]\d+)?$/.test(s)) return null; const x = +s.replace(",", "."); return Number.isFinite(x) ? (k ? x * 1000 : x) : null;
}
export function lireCases(id, texte) {
  let t = String(texte ?? ""); const i = t.search(EXEMPLE); if (i >= 0) { const j = t.slice(i).search(BOUT); t = j < 0 ? "" : t.slice(i + j); } const L = t.split(/\r?\n/).map((l) => propre(l, 400).replace(/^[-•>\s|]+/, "")), d = L.findIndex((l) => /^mon cap\b/i.test(l)); if (d < 0) return null; const reste = L.slice(d + 1), f = reste.findIndex((l) => /^fin\W*$/i.test(l)), R = [];
  for (const l of f < 0 ? reste : reste.slice(0, f)) { const c = l.split("|").map((x) => x.trim()); if (!/^case$/i.test(c[0])) continue; const k = Object.keys(CASES[id] || {}).find((x) => plat(x) === plat(c[1])), v = nombreDit(c[2]), X = CASES[id]?.[k]; if (!k || v === null || v < X.min || v > X.max || R.some((r) => r.k === k)) continue; const url = c.slice(3).find((x) => /^https:\/\/[^\s"'<>]+$/i.test(x)) || null, sur = !url || id !== "credit" || OFFICIEL.test(url); R.push({ k, v: X.unite === "ans" ? Math.round(v) : v, dit: sur ? propre(c.slice(3).find((x) => x && !/^https?:/i.test(x)) || "", 90) : "trouvé par ton IA, à vérifier", url: sur ? url : null }); }
  return { cases: R, coupe: f < 0 };
}
export const lireQuestions = (texte) => String(texte ?? "").split(/\r?\n/).map((l) => propre(l, 400).replace(/^[-•>\d.)\s]+/, "")).filter((l) => /^question\s*[|:]/i.test(l)).map((l) => l.split("|").map((x) => x.trim())).map((c) => (c.length > 1 && /^question$/i.test(c[0]) ? c.slice(1) : [c[0].replace(/^question\s*:\s*/i, ""), ...c.slice(1)])).filter((c) => c[0].length > 3 && !/^ta question \?$/i.test(c[0])).slice(0, 4).map(([q, ...R]) => ({ q: q.slice(0, 160), choix: [...new Set(R.filter((x) => x && !/^réponse possible$/i.test(x)).map((x) => x.slice(0, 60)))].slice(0, 5) }));
/** Les noms des lignes déjà arrivées, pendant qu'elle écrit. */
export const nomsArrives = (texte) => String(texte ?? "").split(/\r?\n/).slice(0, -1).map((l) => /^[\s>*`-]*(?:COMPTE|REVENU|CHARGE|DEPENSE|PLACEMENT|DETTE|DCA)\s*\|.*?nom=([^|]+)/i.exec(l)?.[1] ?? /^[\s>*`-]*LIGNE\s*\|.*?nom=([^|]+)/i.exec(l)?.[1] ?? /^[\s>*`-]*(?:CONTRAT|SUPPORT)\s*\|[^|]*\|\s*([^|]+)\|/i.exec(l)?.[1] ?? /^[\s>*`-]*(?:CASE|ETAPE)\s*\|\s*([^|]+)/i.exec(l)?.[1]).filter(Boolean).map((x) => propre(x, 40));
/** Ses proches ne partent pas chez l'IA connectée : un numéro à la place du prénom, et le prénom revient en lisant la réponse. */
const COMMUNS = new Set(["moi", "nous", "toi", "commun", "joint", "couple", "foyer", "famille", "compte", "compte commun", "personne"]);
export function pseudos(personnes = []) {
  const L = personnes.map((p, i) => ({ nom: String(p.nom || "").trim(), n: i + 1, commun: p.commun })).filter((p) => !p.commun && plat(p.nom).length > 1 && !COMMUNS.has(plat(p.nom))).sort((a, b) => b.nom.length - a.nom.length), sur = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { cacher: (t) => L.reduce((x, p) => x.replace(new RegExp(`(?<![\\p{L}\\d])${sur(p.nom)}(?![\\p{L}\\d])`, "giu"), `Personne ${p.n}`), String(t ?? "")), devoiler: (t) => String(t ?? "").replace(/(?<![\p{L}\d])personne (\d{1,2})(?!\d)/giu, (tout, n) => L.find((p) => p.n === +n)?.nom || tout) };
}
