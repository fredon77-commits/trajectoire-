// « Avec mon IA », à côté de chaque import : son IA écrit le tableau qu'un document aurait donné, puis il suit le même chemin qu'un document. Module pur : rien ne part d'ici, c'est la personne qui copie et qui colle.
//
// demande(quoi, { jour, noms, periode }) -> le message à copier. quoi : "dca" ou "releve". noms : les supports ou les comptes déjà notés. Jamais un montant.
// lireTable(texte) -> { quoi: "dca" | "releve" | null, rangs: [entetes, ...lignes], coupe } ou null si ce n'est pas un tableau.
// parCompte(table) -> [{ compte, csv, n, solde, date }] : les lignes d'un relevé, un tableau par compte, prêtes pour la lecture des relevés. solde (centimes) et date : la ligne « SOLDE DU COMPTE », ou null si son IA ne le connaît pas.
import { decaler } from "./budget.js";
import { pourLaDirecte } from "./demande-ia.js";
import { iso, montant, morceaux } from "./lecture/nombres.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s) => String(s ?? "").replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const ENTETES = { dca: "Nom | Montant | Fréquence | Compte | Courtier | ISIN | Titulaire | Portefeuille", releve: "Compte | Date | Libellé | Montant" }, TITRE = { dca: "MON CAP DCA", releve: "MON CAP RELEVÉ" };
// Des exemples reconnaissables : une IA qui les recopie, ou un message recollé tel quel, ne remplit rien.
const EXEMPLES = { dca: ["Support Exemple Un | 50 | chaque mois | PEA | Courtier Exemple | | Prénom Exemple | Portefeuille Exemple Un", "Support Exemple Deux | 12,50 | chaque semaine | Compte-titres | Courtier Exemple | | Prénom Exemple | Portefeuille Exemple Deux", "Support Exemple Trois | 0 | | Assurance vie | Contrat Exemple | | Prénom Exemple | Contrat Exemple"], releve: ["Compte Exemple | 2026-01-03 | ACHAT EXEMPLE | -23,40", "Compte Exemple | 2026-01-28 | SALAIRE EXEMPLE | 1800,00", "Compte Exemple | 2026-01-31 | SOLDE DU COMPTE | 456,78"] };

/** Les périodes au choix pour un relevé : du premier jour d'un mois jusqu'à aujourd'hui, ou le mois dernier en entier. */
export const PERIODES = [["mois", "Ce mois-ci"], ["avant", "Le mois dernier"], ["trois", "3 mois"], ["douze", "12 mois"]];
export function periode(v, jour) {
  const cle = jour.slice(0, 7), k = decaler(cle, { avant: -1, trois: -2, douze: -11 }[v] || 0), fin = (c) => `${c}-${String(new Date(+c.slice(0, 4), +c.slice(5, 7), 0).getDate()).padStart(2, "0")}`;
  return { du: `${k}-01`, au: v === "avant" ? fin(k) : jour };
}

const MISSION = {
  dca: () => "Donne-moi le détail complet de mon DCA, c’est-à-dire l’argent que je verse régulièrement sur mes placements. Prends mes portefeuilles un par un, avec leur vrai nom : PEA, compte-titres, assurance vie, PER, livrets, crypto, crowdfunding, métaux… Pour chacun, donne tous les supports qu’il contient, avec le montant versé et tous les combien.",
  releve: ({ du, au }) => `Donne-moi toutes les opérations de mes comptes courants, du ${du} au ${au} : chaque dépense et chaque rentrée d’argent, une par une. Donne-moi aussi le solde de chaque compte.`,
};
const REGLES = {
  dca: ["N’invente rien et n’estime rien. Si tu ne connais pas le montant d’un support, demande-le-moi avant de répondre.", "Une ligne par support et par portefeuille, jamais de total, jamais deux fois la même ligne. Une assurance vie ou un PER : une ligne pour chaque support dedans, jamais une seule ligne pour tout le contrat.", "Un support qui est dans le portefeuille mais ne reçoit rien s’écrit avec 0.", "Donne-moi tout, même ce que le site connaît déjà : ta réponse peut remplacer tout ce que j’y ai noté.", "Donne ce que je verse vraiment. Aucun conseil, aucun avis sur mes choix, aucun support en plus."],
  releve: ["N’invente rien et n’estime rien. Une opération dont tu ne connais pas la date et le montant exacts : ne l’écris pas.", "Si tu n’as pas ces opérations, dis-le-moi et demande-moi un relevé. N’essaie pas de les deviner.", "Une opération par ligne, jamais un total, jamais deux fois la même. Garde le libellé de la banque, écrit pareil.", "Pour chaque compte, finis par une ligne SOLDE DU COMPTE : l’argent qu’il y a dessus, avec la date de ce solde. Si tu ne le connais pas exactement, demande-le-moi. Ne le calcule pas toi-même.", "Un virement entre mes comptes s’écrit aussi, sur chacun des deux comptes.", "Aucun conseil, aucun avis sur mes dépenses."],
};
const AIDE = {
  dca: ["« Montant » : ce qui part à chaque versement, en euros, avec une virgule pour les centimes.", "« Fréquence » : chaque mois, chaque semaine ou deux fois par mois.", "« Compte » : PEA, Compte-titres, Assurance vie, PER, Livret, Crypto, Crowdfunding, SCPI, Private equity ou Métaux précieux. « Courtier » : la banque, la plateforme, ou le nom du contrat pour une assurance vie. Écris-le toujours.", "« Titulaire » : le prénom de la personne à qui est ce portefeuille.", "« Portefeuille » : le nom que je donne à ce portefeuille, ou le nom du contrat. Le même sur toutes ses lignes.", "Un champ que tu ne connais pas reste vide."],
  releve: ["« Date » : AAAA-MM-JJ.", "« Montant » : en euros, avec une virgule pour les centimes. Une dépense s’écrit avec un signe moins, une rentrée sans signe.", "« SOLDE DU COMPTE » : avec un signe moins seulement si le compte est à découvert."],
};
// groupes : [{ nom, supports }], ses portefeuilles et ce qu'il y a déjà dedans.
export function demande(quoi, { jour, noms = [], groupes = [], periode: v = "mois", direct = null, seul = null }) {
  const N = groupes.length ? groupes.slice(0, 40).map((g) => `${propre(g.nom)} : ${[...new Set(g.supports.map(propre).filter(Boolean))].slice(0, 60).join(" ; ")}`) : [...new Set(noms.map(propre).filter(Boolean))].slice(0, 60);
  return `Aide-moi à remplir Mon Cap, le site où je suis ${quoi === "dca" ? "mon patrimoine" : "mon budget"}. Nous sommes le ${jour}.

TA MISSION
${direct ? `Range ce que je te dis sur ${quoi === "dca" ? "mes versements réguliers, portefeuille par portefeuille" : "mes opérations"}, dans le format demandé plus bas.` : `${MISSION[quoi](periode(v, jour))}\nSi je joins un fichier, un relevé ou une capture à ce message, pars de lui : c’est lui qui fait foi. Sinon, cherche dans tout ce que tu sais déjà de moi : nos conversations, ta mémoire, les documents que je t’ai donnés, les services que je t’ai connectés.`}${seul ? `\nParle seulement de ce portefeuille : « ${propre(seul)} ».` : ""}

TES RÈGLES
${[...REGLES[quoi], "N’écris jamais un mot de passe, un code, un numéro de carte ou un IBAN, même si tu les connais."].map((r, i) => `${i + 1}. ${r}`).join("\n")}
${N.length ? `\n${quoi === "dca" ? "MES PORTEFEUILLES ET LEURS SUPPORTS DÉJÀ NOTÉS DANS LE SITE" : "MES COMPTES DANS LE SITE"}\nSi c’est le même, écris son nom exactement comme ici${quoi === "dca" ? ", et ajoute les supports qui manquent" : ""} :\n${N.map((n) => `- ${n}`).join("\n")}\n` : ""}
LE FORMAT DE TA RÉPONSE
Un seul bloc de code, sans rien dedans que ces lignes. La première est ${TITRE[quoi]}, la dernière est FIN. Les champs sont séparés par « | », toujours dans cet ordre. Voici un exemple, avec des lignes inventées à ne pas recopier :

\`\`\`
${TITRE[quoi]}
${ENTETES[quoi]}
${EXEMPLES[quoi].join("\n")}
FIN
\`\`\`

${AIDE[quoi].map((x) => `- ${x}`).join("\n")}

${direct ? pourLaDirecte(direct) : "Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »"}`;
}
// Le DCA glissé dans la grande réponse, une ligne « DCA | nom=… | montant=… » par support : le même tableau que la réponse au message du DCA.
const CLES = [["nom"], ["montant"], ["frequence"], ["compte", "enveloppe"], ["etablissement", "courtier", "plateforme"], ["isin"], ["personne", "titulaire"], ["portefeuille"]];
export function dcaDedans(texte) {
  const R = []; for (const l of String(texte ?? "").split(/\r?\n/)) { const s = l.replace(/\*\*|`/g, "").replace(/^\s*(?:[-*•>]\s+|\d{1,3}[.)]\s+)*\|?\s*/, ""); if (!/^dca\s*\|.*=/i.test(s)) continue; const V = new Map(s.split("|").slice(1).map((c) => { const i = c.indexOf("="); return i < 0 ? ["", ""] : [plat(c.slice(0, i)), c.slice(i + 1).trim()]; })), r = CLES.map((K) => K.map((k) => V.get(k)).find(Boolean) || ""); if (r[0] && !/^support exemple/.test(plat(r[0]))) R.push(r); }
  return R.length ? { quoi: "dca", sorte: "dca", rangs: [couper(ENTETES.dca), ...R], coupe: false } : null;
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
  if (tete < 0 && !quoi) return null; const entetes = tete < 0 ? couper(ENTETES[quoi]) : R[tete], suite = R.slice(tete + 1).filter((r) => !ex.has(cle(r)) && !/^support exemple (?:un|deux|trois)$/.test(plat(r[0]))), sorte = quoi || (entetes.map(plat).some((c) => COL.date.test(c)) ? "releve" : "dca");
  return { quoi, sorte, rangs: [entetes, ...suite], coupe: i >= 0 && f < 0 };
}
// Le solde du compte, écrit comme une ligne : « SOLDE DU COMPTE », « Solde au 28/12 », « Nouveau solde ». Un solde de départ, ou un achat en soldes, n'en est pas un.
const SOLDE = /^(?:nouveau )?solde(?: (?:du|de|d|au|a|ce|cet|le|la|en|mon|ton|jour|compte|courant|bancaire|actuel|final|disponible|restant|fin|aujourd|hui|euros?|\d+|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre))*$/, SOLDE_AVANT = /^(?:ancien |precedent )?solde (?:initial|precedent|de depart|d ouverture|du debut|debut)|^(?:ancien|precedent) solde/;
const jourLu = (s) => { const d = morceaux(String(s ?? "").trim()); if (d?.iso) return d.iso; const [j, m, a] = d?.p?.length === 3 ? d.p : []; return a?.length === 4 ? iso(a, m, j) : null; };
export function parCompte({ rangs: [E, ...L] }) {
  const P = E.map(plat), C = Object.fromEntries(Object.entries(COL).map(([k, r]) => [k, P.findIndex((c) => r.test(c))])); if (C.libelle === C.compte) C.libelle = P.findIndex((c, i) => i !== C.compte && COL.libelle.test(c)); if (C.date < 0 || C.montant < 0) return [];
  const G = new Map(), dit = (s) => `"${String(s ?? "").replace(/"/g, "'").replace(/[\r\n]+/g, " ")}"`;
  // Un signe moins typographique, ou le mot « euros », ne change pas le montant.
  for (const r of L) { const m = String(r[C.montant] ?? "").replace(/[\u2212\u2013\u2014]/g, "-").replace(/\s*(?:€|euros?|eur)\s*$/i, "").trim(); if (!/\d/.test(m)) continue; const n = C.compte < 0 ? "" : propre(r[C.compte]), k = plat(n), g = G.get(k) ?? G.set(k, { compte: n, lignes: [], solde: null, date: null }).get(k), lib = plat(r[C.libelle]);
    if (SOLDE_AVANT.test(lib)) continue; if (SOLDE.test(lib)) { const v = montant(m), d = jourLu(r[C.date]); if (v && (g.solde === null || (d && d >= (g.date || "")))) { g.solde = Math.round(v.v / 10); g.date = d; } continue; }
    if (/\d/.test(r[C.date] || "")) g.lignes.push([r[C.date], r[C.libelle] || "Sans nom", m]); }
  return [...G.values()].filter((g) => g.lignes.length || g.solde !== null).map((g) => ({ compte: g.compte, n: g.lignes.length, solde: g.solde, date: g.date, csv: ["Date;Libellé;Montant", ...g.lignes.map((x) => x.map(dit).join(";"))].join("\n") }));
}
