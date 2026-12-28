// La baguette, côté message : ce qui manque dans le site, puis un texte prêt à coller dans n'importe quelle IA. Module pur : rien ne part d'ici, c'est la personne qui copie et qui colle.
//
// manques(E, m, parcours, jour) -> [{ zone, id, nom, quoi: [mots], action }] : les lignes déjà notées à qui il manque quelque chose.
// absents(E, m, parcours) -> [{ zone, noms }] : ce que le site peut recevoir et qui n'y est pas encore, même si la personne n'est pas concernée.
// message(E, m, parcours, jour) -> le texte. Il porte les noms des comptes et des lignes, jamais un montant.
import { IDEES, CLASSES, GROUPES, ENVELOPPES } from "../contenu/classes.js";
const AIDES = ["CAF", "APL", "RSA", "Prime d’activité", "AAH", "Allocations familiales"]; // par leur nom : l'IA n'en invente pas un autre, et rien ne se double
import { classeDe, aParts } from "./mouvements.js";
import { dejaCouvert } from "./semblables.js";
import { dormeurs, rythmeDit } from "./rythme.js";

const NIV = { budget: 0, epargne: 1, patrimoine: 2 }, plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const vide = (x) => x === null || x === undefined || x === "", propre = (s) => String(s ?? "").replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "";
const moisDit = (cle) => new Date(`${cle}-15T12:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
const COMPTES = ["Compte courant", "Compte joint", "Compte professionnel", "Néobanque", "Espèces"];

// Une rentrée ou une sortie d'une seule fois (un relevé, une vente) est déjà passée : l'IA n'a rien à compléter, et des noms répétés l'embrouillent.
const chaqueMois = (L) => (L || []).filter((x) => !x.unefois && !x.repris);
// À qui est la ligne, dans un foyer à plusieurs : deux personnes ont chacune leur « LEP ».
const aQui = (E, a) => { if (!(E.personnes?.length > 1)) return ""; const p = propre((E.personnes.find((x) => x.id === a.qui) || E.personnes[0])?.nom); return p ? `personne=${p}` : ""; };

// Un mois pas encore commencé : ses soldes ne se connaissent pas d’avance.
const aVenir = (m, jour) => !!m && !m.genere && !!jour && m.cle > jour.slice(0, 7);
export function manques(E, m, parcours, jour) {
  const futur = aVenir(m, jour), L = [], mettre = (zone, x, quoi, action) => { const Q = quoi.filter(Boolean); if (Q.length) L.push({ zone, id: x.id, nom: propre(x.nom), quoi: Q, action }); };
  if (m) {
    if (!futur) for (const c of m.comptes) mettre("comptes", { ...c, nom: nomCompte(E, c) }, [vide(c.solde) && "solde"], ["etape", { v: "comptes" }]);
    for (const x of chaqueMois(m.revenus)) mettre("revenus", x, [vide(x.montant) && "montant", !x.jour && "jour"], ["etape", { v: "revenus" }]);
    for (const x of chaqueMois(m.charges)) mettre("charges", x, [vide(x.montant) && "montant", !x.jour && "jour"], ["etape", { v: "charges" }]);
    for (const x of m.depenses) if (!x.fin) mettre("depenses", x, [vide(x.budget) && "montant"], ["etape", { v: "depenses" }]);
    if (NIV[parcours] > 0 && vide(m.matelas)) mettre("matelas", { id: "matelas", nom: "Matelas de fin de mois" }, ["montant"], ["etape", { v: "matelas" }]);
  }
  if (parcours === "patrimoine") for (const a of E.actifs || []) {
    const c = classeDe(a), v = ["actif", { v: a.id }];
    if (c.dette) { mettre("dettes", a, [vide(a.valeur) && "reste", vide(a.mensualite) && "mensualite", vide(a.taux) && "taux", vide(a.plateforme) && "etablissement"], v); continue; }
    const parts = aParts(a) || c.saisie === "quantite", logee = ["bourse", "assurance", "crypto"].includes(c.groupe) && !c.contrat;
    mettre("placements", a, [parts && !(a.quantite > 0) && vide(a.valeur) && "quantite", parts ? vide(a.prix) && vide(a.valeur) && "valeur" : vide(a.valeur) && "valeur", c.financier && c.nature !== "garanti" && vide(a.prixAchat) && vide(a.cout) && !(a.ops || []).some((o) => o.t === "achat") && "prix_achat", logee && vide(a.enveloppe) && "compte", c.financier && vide(a.plateforme) && "etablissement", ["action", "etf", "fonds"].includes(c.id) && !a.ref?.code && "isin"], v);
  }
  return L;
}
export const nomCompte = (E, c) => { const p = E.personnes?.length > 1 && E.personnes.find((x) => x.id === c.personne)?.nom; return p && !plat(c.nom).includes(plat(p)) ? `${c.nom} (${p})` : c.nom; };

export function absents(E, m, parcours) {
  const R = [], reste = (zone, noms, deja) => { const D = deja.map(plat), L = noms.filter((n) => !D.some((d) => d === plat(n) || d.includes(plat(n))) && !dejaCouvert(n, deja)); if (L.length) R.push({ zone, noms: L }); };
  reste("comptes", COMPTES, (m?.comptes || []).map((c) => c.nom)); reste("revenus", IDEES.revenus.flatMap((x) => (x[0] === "CAF" ? AIDES : [x[0]])), [...(m?.revenus || []), ...dormeurs(m, "revenus")].map((x) => x.nom)); reste("charges", IDEES.charges.map((x) => x[0]), [...(m?.charges || []), ...dormeurs(m, "charges")].map((x) => x.nom)); reste("depenses", IDEES.depenses.map((x) => x[0]), (m?.depenses || []).map((x) => x.nom));
  if (parcours === "patrimoine") for (const g of GROUPES) { const pris = new Set((E.actifs || []).map((a) => a.classe)), L = CLASSES.filter((c) => c.groupe === g.id && !pris.has(c.id) && c.id !== "compte-courant" && c.id !== "decouvert").map((c) => c.nom); if (L.length) R.push({ zone: g.id === "dettes" ? "dettes" : "placements", titre: g.nom, noms: L }); }
  return R;
}

const TYPE = { comptes: "COMPTE", revenus: "REVENU", charges: "CHARGE", depenses: "DEPENSE", matelas: "MATELAS", placements: "PLACEMENT", dettes: "DETTE" };
const FORMES = [
  [0, "PERSONNE | nom=Camille", "une par adulte du foyer, seulement si nous gérons nos comptes ensemble"],
  [0, "COMPTE | nom=Compte courant | personne=Camille | solde=1250,40 | date=2026-01-15", "ce qu’il y a aujourd’hui sur chaque compte courant, celui qui paie les dépenses. Pas ceux où l’argent est mis de côté"],
  [0, "REVENU | nom=Salaire | montant=1900 | jour=28 | compte=Compte courant", "ce qui rentre. Une ligne par versement : des payes à la semaine font plusieurs lignes, chacune avec son jour"],
  [0, "CHARGE | nom=Loyer | montant=650 | jour=5 | compte=Compte courant", "ce qui part tout seul : une ligne par prélèvement ou abonnement, jamais une ligne qui en réunit plusieurs"],
  [0, "CHARGE | nom=Taxe foncière | montant=900 | jour=15 | frequence=annuel | mois=10 | compte=Compte courant", ""],
  [0, "DEPENSE | nom=Courses | montant=400 | compte=Compte courant", "ce que je prévois de dépenser dans un mois entier pour une catégorie. C’est un total : tous comptes et toutes personnes réunis, et ce qui est déjà dépensé ce mois-ci compris. Une seule ligne par catégorie"],
  [1, "MATELAS | montant=200", "la somme sous laquelle je ne veux pas finir le mois"],
  [2, "PLACEMENT | nom=Nom du placement | type=ETF | compte=PEA | etablissement=Nom du courtier | personne=Camille | isin= | quantite=12 | prix_achat=80,50 | prix=95,10 | valeur=1141,20 | date=2026-01-15 | investi=966 | date_achat=2025-03-10 | dividendes_an=30", "une ligne par placement, par livret, par bien ou par objet de valeur"],
  [2, "DETTE | nom=Crédit maison | type=Crédit immobilier | reste=120000 | date=2026-01-15 | mensualite=780 | taux=1,9 | etablissement=Nom de la banque | personne=Camille", "ce qu’il reste à rembourser"],
];

const RYTHME = "« frequence » : seulement pour un REVENU ou une CHARGE qui ne revient pas chaque mois. Écris une fois, tous les 2 mois, trimestriel, semestriel ou annuel. « mois » dit alors le prochain mois où il tombe, de 1 à 12.", DITS = (F) => F.filter((f) => f[2]).map((f) => `- ${f[1].split(" ")[0]} : ${f[2]}.`).join("\n");
/** Le même format, pour l'IA connectée : elle range ce que la personne vient de lui écrire. Aucun nom, aucun montant déjà noté n'y figure. */
export const formatDirect = (parcours) => { const F = FORMES.filter((f) => f[0] <= (NIV[parcours] ?? 0)); return `${F.map((f) => f[1]).join("\n")}
${DITS(F)}
- ${RYTHME}
- Les montants sont en euros, sans espace ni symbole, avec une virgule pour les centimes. « jour » est un jour du mois, de 1 à 31. Les dates s’écrivent AAAA-MM-JJ.${NIV[parcours] === 2 ? `\n- « type » : un de ces mots : ${CLASSES.filter((c) => !["compte-courant", "decouvert"].includes(c.id)).map((c) => c.nom).join(" ; ")}.` : ""}`; };

// placements : le même message, pour les placements et les crédits seulement (« Avec mon IA », à côté de l'import du patrimoine).
export function message(E, mois, parcours, jour, { placements = false } = {}) {
  const m = placements ? null : mois, n = NIV[parcours] ?? 0, futur = aVenir(m, jour), M = manques(E, m, parcours, jour), A = absents(E, m, parcours).filter((x) => !placements || ["placements", "dettes"].includes(x.zone)), F = FORMES.filter((f) => f[0] <= n && (!placements || f[0] === 2)).map((f) => (futur && f[1].startsWith("COMPTE") ? [0, "COMPTE | nom=Compte courant | personne=Camille", "un compte bancaire qui n’est pas encore noté, sans son solde"] : f)), deja = [];
  if (E.personnes?.length > 1) deja.push(`- Personnes : ${E.personnes.map((p) => propre(p.nom)).filter(Boolean).join(", ")}`);
  const ligne = (zone, nom, plus, id) => { const x = M.find((y) => y.zone === zone && y.id === id); deja.push(`- ${TYPE[zone]} « ${propre(nom)} »${plus ? ` (${plus})` : ""}${x ? ` : il manque ${x.quoi.join(", ")}` : ""}`); };
  if (m) { for (const c of m.comptes) ligne("comptes", c.nom, E.personnes?.length > 1 && propre(E.personnes.find((p) => p.id === c.personne)?.nom), c.id); for (const z of ["revenus", "charges"]) { for (const x of chaqueMois(m[z])) ligne(z, x.nom, rythmeDit(x), x.id); for (const x of dormeurs(m, z)) ligne(z, x.nom, `${rythmeDit(x)}, pas ce mois-ci`, x.id); } for (const x of m.depenses) if (!x.fin || x.budget > 0) ligne("depenses", x.nom, "", x.id); if (n > 0 && vide(m.matelas)) ligne("matelas", "Matelas de fin de mois", "", "matelas"); }
  if (n === 2) for (const a of E.actifs || []) ligne(classeDe(a).dette ? "dettes" : "placements", a.nom || classeDe(a).nom, [classeDe(a).nom, envNom(a.enveloppe), propre(a.plateforme), aQui(E, a)].filter((x, i, L) => x && L.indexOf(x) === i).join(", "), a.id);
  const vides = []; for (const x of A) vides.push(`- ${TYPE[x.zone]}${x.titre ? `, ${x.titre}` : ""} : ${x.noms.join(", ")}`);
  const types = n === 2 ? `\n- « type » : un de ces mots, écrit pareil : ${CLASSES.filter((c) => !["compte-courant", "decouvert"].includes(c.id)).map((c) => c.nom).join(" ; ")}.\n- « compte » d’un placement : ${ENVELOPPES.map((e) => e.nom).join(" ; ")}.\n- Un placement par ligne et par compte. Si tu connais le détail d’un compte, donne ses lignes, pas son total en plus.` : "";
  return `Aide-moi à remplir Mon Cap, le site où je suis ${placements ? "mon patrimoine" : n === 2 ? "mon budget et mon patrimoine" : "mon budget"}. Nous sommes le ${jour}.${m ? ` ${m.genere ? `Je complète ${moisDit(m.cle)}, déjà commencé` : `Je prépare ${moisDit(m.cle)}`}.` : ""}

TA MISSION
Retrouve tout ce que tu sais déjà de moi sur ${placements ? "mes placements, mes biens et mes crédits" : "ce sujet"} : nos conversations, ta mémoire, les documents que je t’ai donnés, les services que je t’ai connectés. Puis rends-le dans le format demandé plus bas, que je recopierai dans le site.

TES RÈGLES
1. N’invente rien et n’estime rien. Une information que tu n’as pas : laisse le champ de côté. Une ligne dont tu ne sais rien : ne l’écris pas.
2. S’il te manque des choses utiles, pose-moi d’abord tes questions, cinq au plus à la fois, simples et courtes. Si tu ne sais encore rien de moi, commence par là. Quand je dis « c’est bon », donne la réponse finale.
3. Si deux informations se contredisent, prends la plus récente, ou demande-moi.
4. Aucun doublon. Garde exactement les noms déjà notés dans le site. Si tu connais la même chose sous un autre nom (${placements ? "« Livret A Ana » pour « Livret A »" : "« Carburant » pour « Essence », « Loyers » pour « Loyer »"}), écris le nom du site : ne crée jamais une deuxième ligne pour la même chose, le même compte ou le même revenu.
5. Écris les noms en français, même si nous parlons une autre langue${placements ? ". Une somme n’apparaît qu’une fois : dans le détail d’un compte ou dans son total, jamais dans les deux." : ", et une dépense de même nature sur une seule ligne. Une somme n’apparaît qu’une fois : dans CHARGE ou dans DEPENSE, jamais dans les deux. Un virement entre mes comptes n’est ni un revenu, ni une charge."}
6. Aucun conseil, aucun avis sur mes choix : je veux seulement mes informations, bien rangées.
7. N’écris jamais un mot de passe, un code, un numéro de carte, un IBAN ou un numéro fiscal, même si tu les connais.

CE QUI EST DÉJÀ NOTÉ
${deja.length ? `Complète ce qui manque, et corrige seulement ce qui a changé. Une ligne sans « il manque » est complète : ne la répète pas si elle est toujours juste.\n${deja.join("\n")}` : "Rien pour l’instant : tout est à remplir."}

CE QUI N’EST PAS ENCORE REMPLI
Le site peut aussi recevoir tout ceci. Donne ce que tu connais, ignore ce qui ne me concerne pas. D’autres noms sont possibles.
${vides.join("\n")}

LE FORMAT DE TA RÉPONSE FINALE
Un seul bloc de code, sans rien dedans que ces lignes. La première est MON CAP, la dernière est FIN. Une information par ligne, les champs séparés par « | », chacun écrit champ=valeur. Voici un exemple de chaque ligne possible, avec des valeurs inventées à ne pas recopier :

\`\`\`
MON CAP
${F.map((f) => f[1]).join("\n")}
FIN
\`\`\`

Ce que veut dire chaque ligne :
${DITS(F)}${placements ? "" : `\n- ${RYTHME}`}
- Les montants sont en euros, sans espace ni symbole, avec une virgule pour les centimes : 1250,40.${placements ? "" : " Une dépense s’écrit sans signe moins, un compte à découvert avec."}
- Les dates s’écrivent AAAA-MM-JJ.${placements ? "" : " « jour » est un jour du mois, de 1 à 31."} « date » dit de quand date ${placements ? "la valeur ou le reste à payer" : n === 2 ? "le solde, la valeur ou le reste à payer" : "le solde"} : mets la vraie date, car le site garde toujours le chiffre le plus récent.
- « compte » ${placements ? "dit où le placement est logé." : `reprend le nom d’un COMPTE.${n === 2 ? " Pour un placement, c’est l’endroit où il est logé." : ""}`}${types}
- Laisse de côté les champs que tu ne connais pas.

Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, ${placements ? "là où tu as pris ce message" : "avec la baguette"}. »`;
}
