// « Avec mon IA », à côté de chaque import : son IA écrit le tableau qu'un document aurait donné, puis il suit le même chemin qu'un document. Module pur : rien ne part d'ici, c'est la personne qui copie et qui colle.
//
// demande(quoi, { jour, noms, periode }) -> le message à copier. quoi : "dca" ou "releve". noms : les supports ou les comptes déjà notés. Jamais un montant.
// lireTable(texte) -> { quoi: "dca" | "releve" | null, rangs: [entetes, ...lignes], coupe } ou null si ce n'est pas un tableau.
// parCompte(table) -> [{ compte, csv, n }] : les lignes d'un relevé, un tableau par compte, prêtes pour la lecture des relevés.
import { decaler } from "./budget.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s) => String(s ?? "").replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const ENTETES = { dca: "Nom | Montant | Fréquence | Compte | Courtier | ISIN", releve: "Compte | Date | Libellé | Montant" }, TITRE = { dca: "MON CAP DCA", releve: "MON CAP RELEVÉ" };
// Des exemples reconnaissables : une IA qui les recopie, ou un message recollé tel quel, ne remplit rien.
const EXEMPLES = { dca: ["Support Exemple Un | 50 | chaque mois | PEA | Courtier Exemple | ", "Support Exemple Deux | 12,50 | chaque semaine | Compte-titres | Courtier Exemple | "], releve: ["Compte Exemple | 2026-01-03 | ACHAT EXEMPLE | -23,40", "Compte Exemple | 2026-01-28 | SALAIRE EXEMPLE | 1800,00"] };

/** Les périodes au choix pour un relevé : du premier jour d'un mois jusqu'à aujourd'hui, ou le mois dernier en entier. */
export const PERIODES = [["mois", "Ce mois-ci"], ["avant", "Le mois dernier"], ["trois", "3 mois"], ["douze", "12 mois"]];
export function periode(v, jour) {
  const cle = jour.slice(0, 7), k = decaler(cle, { avant: -1, trois: -2, douze: -11 }[v] || 0), fin = (c) => `${c}-${String(new Date(+c.slice(0, 4), +c.slice(5, 7), 0).getDate()).padStart(2, "0")}`;
  return { du: `${k}-01`, au: v === "avant" ? fin(k) : jour };
}

const MISSION = {
  dca: () => "Donne-moi le détail de mon DCA, c’est-à-dire l’argent que je verse régulièrement sur mes placements : chaque support, avec le montant versé et tous les combien.",
  releve: ({ du, au }) => `Donne-moi toutes les opérations de mes comptes courants, du ${du} au ${au} : chaque dépense et chaque rentrée d’argent, une par une.`,
};
const REGLES = {
  dca: ["N’invente rien et n’estime rien. Si tu ne connais pas le montant d’un support, demande-le-moi avant de répondre.", "Une ligne par support et par compte, jamais de total, jamais deux fois la même ligne.", "Donne ce que je verse vraiment. Aucun conseil, aucun avis sur mes choix, aucun support en plus."],
  releve: ["N’invente rien et n’estime rien. Une opération dont tu ne connais pas la date et le montant exacts : ne l’écris pas.", "Si tu n’as pas ces opérations, dis-le-moi et demande-moi un relevé. N’essaie pas de les deviner.", "Une opération par ligne, jamais un total, jamais deux fois la même. Garde le libellé de la banque, écrit pareil.", "Un virement entre mes comptes s’écrit aussi, sur chacun des deux comptes.", "Aucun conseil, aucun avis sur mes dépenses."],
};
const AIDE = {
  dca: ["« Montant » : ce qui part à chaque versement, en euros, avec une virgule pour les centimes.", "« Fréquence » : chaque mois, chaque semaine ou deux fois par mois.", "« Compte » : PEA, Compte-titres, Assurance vie, PER, Livret ou Crypto. « Courtier » : la banque ou la plateforme.", "Un champ que tu ne connais pas reste vide."],
  releve: ["« Date » : AAAA-MM-JJ.", "« Montant » : en euros, avec une virgule pour les centimes. Une dépense s’écrit avec un signe moins, une rentrée sans signe."],
};
export function demande(quoi, { jour, noms = [], periode: v = "mois" }) {
  const N = [...new Set(noms.map(propre).filter(Boolean))].slice(0, 60);
  return `Aide-moi à remplir Mon Cap, le site où je suis ${quoi === "dca" ? "mon patrimoine" : "mon budget"}. Nous sommes le ${jour}.

TA MISSION
${MISSION[quoi](periode(v, jour))}
Cherche dans tout ce que tu sais déjà de moi : nos conversations, ta mémoire, les documents que je t’ai donnés, les services que je t’ai connectés.

TES RÈGLES
${[...REGLES[quoi], "N’écris jamais un mot de passe, un code, un numéro de carte ou un IBAN, même si tu les connais."].map((r, i) => `${i + 1}. ${r}`).join("\n")}
${N.length ? `\n${quoi === "dca" ? "LES SUPPORTS DÉJÀ NOTÉS DANS LE SITE" : "MES COMPTES DANS LE SITE"}\nSi c’est le même, écris son nom exactement comme ici :\n${N.map((n) => `- ${n}`).join("\n")}\n` : ""}
LE FORMAT DE TA RÉPONSE
Un seul bloc de code, sans rien dedans que ces lignes. La première est ${TITRE[quoi]}, la dernière est FIN. Les champs sont séparés par « | », toujours dans cet ordre. Voici un exemple, avec des lignes inventées à ne pas recopier :

\`\`\`
${TITRE[quoi]}
${ENTETES[quoi]}
${EXEMPLES[quoi].join("\n")}
FIN
\`\`\`

${AIDE[quoi].map((x) => `- ${x}`).join("\n")}

Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »`;
}
// Le message recollé avec la réponse à la suite : seule la suite compte. Recollé seul, il ne reste rien à lire.
const BOUT = "là où tu as pris ce message", sansDemande = (T) => { const i = T.search(/LE FORMAT DE TA RÉPONSE/), j = i < 0 ? -1 : T.indexOf(BOUT, i); return i < 0 ? T : j < 0 ? "" : T.slice(j + BOUT.length); };
/** Le message lui-même, collé par erreur à la place de la réponse. */
export const estDemande = (texte) => /TA MISSION[\s\S]*LE FORMAT DE TA RÉPONSE/.test(String(texte ?? "")) && !lireTable(texte);

const couper = (l) => { const s = l.replace(/\*\*|`/g, "").trim(); if (s.includes("|")) return s.replace(/^\|/, "").replace(/\|\s*$/, (x) => (s.startsWith("|") ? "" : x)).split("|").map((c) => c.trim()); return s.includes("\t") ? s.split("\t").map((c) => c.trim()) : s.includes(";") ? s.split(";").map((c) => c.trim()) : null; };
const COL = { compte: /^(?:nom du )?compte|^account/, date: /^date|^jour/, libelle: /^libelle|^operation|^description|^intitule|^nom|^label/, montant: /^montant|^somme|^amount/ };
const cle = (R) => R.map(plat).join("|").replace(/\|+$/, "");
export function lireTable(texte) {
  const T = sansDemande(String(texte ?? ""));
  const lignes = T.split(/\r?\n/), i = lignes.findIndex((l) => /^\W*mon cap\s+(?:dca|relev)/i.test(l)), quoi = i < 0 ? null : /dca/i.test(lignes[i]) ? "dca" : "releve", reste = lignes.slice(i + 1), f = reste.findIndex((l) => /^\W*fin\W*$/i.test(l)), R = (f < 0 ? reste : reste.slice(0, f)).map(couper).filter((r) => r && r.length > 1 && r.some((c) => /[\p{L}\d]/u.test(c)));
  if (!R.length) return null; const ex = new Set(Object.values(EXEMPLES).flat().map((l) => cle(couper(l)))), tete = R.findIndex((r) => { const P = r.map(plat); return P.some((c) => COL.montant.test(c)) && P.some((c) => COL.libelle.test(c) || /^support|^placement/.test(c)); });
  if (tete < 0 && !quoi) return null; const entetes = tete < 0 ? couper(ENTETES[quoi]) : R[tete], suite = R.slice(tete + 1).filter((r) => !ex.has(cle(r))), sorte = quoi || (entetes.map(plat).some((c) => COL.date.test(c)) ? "releve" : "dca");
  return { quoi, sorte, rangs: [entetes, ...suite], coupe: i >= 0 && f < 0 };
}
export function parCompte({ rangs: [E, ...L] }) {
  const P = E.map(plat), C = Object.fromEntries(Object.entries(COL).map(([k, r]) => [k, P.findIndex((c) => r.test(c))])); if (C.libelle === C.compte) C.libelle = P.findIndex((c, i) => i !== C.compte && COL.libelle.test(c)); if (C.date < 0 || C.montant < 0) return [];
  const G = new Map(), dit = (s) => `"${String(s ?? "").replace(/"/g, "'").replace(/[\r\n]+/g, " ")}"`;
  // Un signe moins typographique, ou le mot « euros », ne change pas le montant.
  for (const r of L) { const m = String(r[C.montant] ?? "").replace(/[\u2212\u2013\u2014]/g, "-").replace(/\s*(?:€|euros?|eur)\s*$/i, "").trim(); if (!/\d/.test(m) || !/\d/.test(r[C.date] || "")) continue; const n = C.compte < 0 ? "" : propre(r[C.compte]), k = plat(n); if (!G.has(k)) G.set(k, { compte: n, lignes: [] }); G.get(k).lignes.push([r[C.date], r[C.libelle] || "Sans nom", m]); }
  return [...G.values()].map((g) => ({ compte: g.compte, n: g.lignes.length, csv: ["Date;Libellé;Montant", ...g.lignes.map((x) => x.map(dit).join(";"))].join("\n") }));
}
