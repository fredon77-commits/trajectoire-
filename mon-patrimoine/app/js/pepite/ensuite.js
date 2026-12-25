// Ce qu'il faut demander avant d'écrire : un crédit dont la somme peut vouloir dire deux choses, un changement qui commence plus tard, une dépense faite dans un mois pas encore préparé.
// Appelé par actions.js, qui prête ses outils (non, demander, uneLigne). Même réponse que preparer() : rien n'est écrit avant appliquer().
import * as Budget from "../calculs/budget.js";
import * as Etat from "../etat.js";
import { eur } from "../ui.js";
import { nu } from "./mots.js";

const est = (v) => v !== null && v !== undefined, net = (c) => eur(c, { clair: true }), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
const A = (nom, args) => ({ nom, args }), an = (cle) => ({ annee: cle > Budget.decaler(Etat.moisReel(), 11) }), nomDu = (cle) => Etat.moisNom(cle, an(cle));

/* ---- Un crédit ---- */
/** « Crédit », « prêt auto », « emprunt » : une dette. « Crédit agricole » est une banque. */
export const estCredit = (nom) => /^(?:(?:mon|ma|un|le|notre) )?(?:credits?|prets?|emprunts?)\b/.test(nu(nom)) && !/\b(?:agricole|mutuel|lyonnais|cooperatif|du nord|municipal|foncier|telephone|impot|temps)\b/.test(nu(nom));
const PLAFOND = 1500; // au-dessus, par mois, on demande : la même somme que pour un crédit à la consommation (contenu/classes.js)
export const repereCredit = (nom) => (estCredit(nom) ? PLAFOND : undefined);
const dette = (nom) => { const s = nu(nom); return /\b(?:auto|voiture|moto|loa)\b/.test(s) ? "Crédit auto" : /\b(?:immo\w*|maison|appart\w*|habitation)\b/.test(s) ? "Crédit immobilier" : /\betudi\w*\b/.test(s) ? "Prêt étudiant" : "Crédit conso"; };
/** La famille d'une dette nommée : « Crédit conso » se range tout seul dans le patrimoine. */
export const classeCredit = (nom) => (nom && estCredit(nom) ? { classe: { "Crédit auto": "credit-auto", "Crédit immobilier": "credit-immo", "Prêt étudiant": "credit-etudiant", "Crédit conso": "credit-conso" }[dette(nom)] } : null);
/** Écrit sans accent, il en retrouve : « credit conso » s'affiche « Crédit conso ». */
export const nomCredit = (nom) => (estCredit(nom) ? cap(nom.replace(/\bcredit/i, "crédit").replace(/\bpret/i, "prêt").replace(/\betudiant/i, "étudiant").replace(/\bimmo$/i, "immobilier")) : nom);
/** « Ajoute un crédit », « 18000 » : ce qu'il reste à rembourser, ou la mensualité ? Jamais une charge de 18 000 € par mois sans l'avoir demandé. */
export function credit(a, nom, repere, { demander }) {
  if (!estCredit(nom)) return null; const v = est(a.montant) ? Math.abs(a.montant) : null; if (v === null && (a.mensuel || Etat.parcours() !== "patrimoine")) return demander(`Combien tu paies par mois pour « ${nom} » ?`, "montant");
  if (a.mensuel || Etat.parcours() !== "patrimoine" || (v !== null && v <= (repere || PLAFOND) * 100)) return null;
  return demander(v === null ? `« ${nom} » : tu me donnes ce qu’il te reste à rembourser, ou ce que tu paies chaque mois ?` : `${net(v)} pour « ${nom} », c’est ce qu’il te reste à rembourser, ou ce que tu paies chaque mois ?`, "credit", [
    { texte: "Ce qu’il me reste à rembourser", actions: [A("actif-mettre", { nom: dette(nom), ...(v !== null ? { montant: a.montant } : {}) })] }, { texte: "Ce que je paie chaque mois", args: { mensuel: true } }]);
}

/* ---- Un changement qui commence plus tard ---- */
/** « Le mois prochain, le loyer augmente de 15 euros ». a.des : le premier mois concerné. Ce mois-ci ne bouge jamais ; un mois pas encore préparé prendra le changement en naissant (suite, budget.js). */
export function plusTard(a, E, { non, demander, uneLigne }) {
  const { des } = a, cles = Object.keys(E.mois).sort(), source = cles.filter((k) => k < des).pop(); if (!source) return non(`${cap(nomDu(des))} est déjà ton premier mois. Dis-moi seulement le nouveau montant.`);
  const y = uneLigne(a, E.mois[source], E, "Laquelle change ?"); if (y.erreur) return y.erreur; const { l, x } = y, vaut = (z) => (l === "depenses" ? z.budget : z.montant), v = vaut(x), quand = nomDu(des), avant = nomDu(Budget.decaler(des, -1));
  if (x.unefois) return non(`« ${x.nom} » est noté pour ${nomDu(source)} seulement : ça ne revient pas en ${quand}.`);
  if (!est(a.montant) && !v) return demander(`« ${x.nom} » n’a pas encore de montant. Ce sera combien, à partir de ${quand} ?`, "montant");
  const z = est(a.montant) ? a.montant : v + (est(a.plus) ? a.plus : Math.round((v * a.pour100) / 100)); if (!Number.isInteger(z) || z < 0 || z > 1e11) return demander(`« ${x.nom} » est à ${eur(v)}. Ce sera combien, à partir de ${quand} ?`, "montant");
  const la = E.mois[des], autre = la && (la[l].find((w) => w.id === x.id) || la[l].find((w) => nu(w.nom) === nu(x.nom))), deja = autre ? vaut(autre) : x.suite?.des === des ? x.suite.champs[l === "depenses" ? "budget" : "montant"] : null;
  if (la && !autre) return non(`Je ne trouve pas « ${x.nom} » dans ${quand}. Je n’ai rien changé.`); if (deja === z || (!est(deja) && v === z)) return non(`« ${x.nom} » est déjà à ${eur(z)} à partir de ${quand}. Je ne change rien.`);
  if (x.suite && x.suite.des !== des && !a.ecrase) return demander(`Un autre changement attend déjà pour « ${x.nom} », à partir de ${nomDu(x.suite.des)}. Je le remplace par celui-ci ?`, "ecrase", [{ texte: "Oui, le remplacer", args: { ecrase: true } }]);
  if (!a.sur && est(a.montant) && v > 0 && (z >= v * 4 || z * 4 <= v)) return demander(`« ${x.nom} » passerait de ${eur(v)} à ${eur(z)} à partir de ${quand}, c’est bien ça ?`, "sur", [{ texte: `Oui, ${eur(z)}`, args: { sur: true } }, { texte: "Non, je corrige", args: { montant: null, plus: null, pour100: null } }]);
  const champs = l === "depenses" ? (({ budget, parts }) => ({ budget, ...(parts ? { parts } : {}) }))(Budget.mettreBudget(x, z)) : { montant: z };
  return { ok: true, nom: x.nom, icone: x.icone, montant: z, liste: l, change: "modifie", remplace: true, avant: est(v) ? eur(v) : null, apres: eur(z), detail: `à partir de ${quand}, ${avant} ne bouge pas`, doute: !!a.doute,
    phrase: `${x.nom}, ${est(v) ? `${eur(v)} devient ` : ""}${eur(z)} à partir de ${quand}. ${cap(avant)} ne bouge pas.${la ? "" : ` ${cap(quand)} n’est pas encore préparé : je garde ce changement, il s’appliquera quand tu le prépareras.`}`,
    appliquer: () => { Budget.changerSuite(Etat.E.mois, source, l, x.id, champs, { des }); } };
}

/* ---- Le mois a tourné, et le nouveau n'est pas prêt ---- */
const neuf = (E, cle) => { const p = E.mois[Budget.moisModele(Object.keys(E.mois), cle)]; return { ...Budget.moisSuivant(p, cle), reprise: p.cle }; };
/** Ce qui vient d'arriver (dépense, revenu, solde) alors que le mois affiché est fini et que celui d'aujourd'hui n'existe pas encore : la question du formulaire, « Dans quel mois la compter ? ». */
export function moisATourner(a, E, quoi, { demander }) {
  const reel = Etat.moisReel(), k = a.date ? a.date.slice(0, 7) : reel, ici = E.courant; if (a.mois || a.prepare || E.mois[k] || k <= ici || k > reel || E.mois[reel]) return null;
  if (!a.date && a.jour > new Date().getDate()) return null; // « le 28 », dit le 2 : c'est le mois d'avant
  return demander(`On est en ${Etat.moisNom(reel)}, et ce mois n’est pas encore préparé. ${quoi}, je compte ça dans quel mois ?`, "mois", [{ texte: `Préparer ${Etat.moisNom(reel)}`, args: { prepare: reel } }, { texte: `En ${Etat.moisNom(ici)}, le mois affiché`, args: { mois: ici } }]);
}
const ALLE = /^(?:depense-noter|solde|epargne-noter)$/, vise = (a) => ALLE.test(a.nom) || (a.nom === "ligne-mettre" && (a.args.recu || a.args.passee));
/** « En novembre j'ai payé 12 euros », novembre affiché : elle l'a dit, on ne demande plus. */
export function moisDit(L, phrase, E) {
  const reel = Etat.moisReel(), ici = E.courant; if (!(ici < reel) || E.mois[reel]) return; const s = nu(phrase), n = (k) => new RegExp(`\\b${nu(Etat.moisNom(k)).split(" ")[0]}\\b`).test(s);
  if ((n(ici) || (/\b(?:le |du |au )?mois (?:dernier|d avant|passe|precedent)\b/.test(s) && ici === Budget.decaler(reel, -1))) && !n(reel)) for (const a of L) if (vise(a) && !a.args.mois) a.args.mois = ici;
}
/** Une réponse sur le mois vaut pour tout ce qu'elle vient de dire. */
export const memeMois = (q, c, a) => { const k = q.champ === "mois" && c.args && (c.args.prepare ? { prepare: c.args.prepare } : c.args.mois ? { mois: c.args.mois } : null); return k && vise(a) && !a.args.mois && !a.args.prepare ? { ...a, args: { ...a.args, ...k } } : a; };
/** Le mois est préparé (les lignes sont reprises, comme avec le bouton), puis la chose y est notée. Tout se fait d'un coup, et s'annule d'un coup. */
export function dansLeNeuf(a, E, preparer) {
  const { prepare: k, ...reste } = a, args = { ...reste, mois: k }; if (E.mois[k]) return preparer(args, E); const r = preparer(args, { ...E, courant: k, mois: { ...E.mois, [k]: neuf(E, k) } });
  if (r.question) return { ...r, question: { ...r.question, choix: r.question.choix.filter((c) => !c.actions) } }; if (!r.ok) return r;
  return { ...r, detail: [r.detail, `en ${Etat.moisNom(k)}, que je prépare`].filter(Boolean).join(", "), phrase: `${cap(Etat.moisNom(k))} est prêt, avec tes lignes reprises. ${typeof r.phrase === "function" ? r.phrase() : r.phrase}`, ecran: ["aller", { v: "mois", racine: 1 }], appliquer: () => { Etat.E.mois[k] = neuf(Etat.E, k); Etat.E.courant = k; const p = preparer(args, Etat.E); if (p.ok) p.appliquer(); } };
}

/* ---- L'argent d'un proche ---- */
export const PROCHE = "(?:(?:belle|beau|beaux|grand|grands|grande|petit|petite|arriere) )*(?:mere|maman|mamie|mami|meme|pere|papa|papi|papy|pepe|soeur|frere|oncle|tonton|tante|tata|tatie|cousine?s?|parents?|parrain|marraine|fils|fille|enfants?|mari|femme|copain|copine|compagn\\w*|conjointe?|cherie?|ami|amie|amis|amies|pote|potes|voisine?s?|coloc\\w*|famille|collegues?)(?: (?!m\\b|nous\\b|pour\\b|et\\b|a\\b|en\\b|hier\\b|ce\\b|par\\b)[a-z]{3,12})?";
const DUN_PROCHE = new RegExp(`^(?:(?:ma|mon|mes|un|une|des|la|le|les) )?${PROCHE}$`);
const CHANCE = /^(?:loto|keno|euromillions?|grattages?|jeux? a gratter|paris? sportifs?|tombola|casino|cagnotte|etrennes|heritage|brocante|vide greniers?)\b/;
/** « Ma mère m'a donné 30 euros et mon père 20 » : un cadeau ne revient pas tous les mois, sauf si elle le dit. */
export const cadeauxDuMois = (L, phrase) => { if (!/\b(?:par|chaque) mois\b|\btous les\b|\btoutes les\b|\bmensu/.test(nu(phrase))) for (const a of L) if (a.nom === "ligne-mettre" && a.args.recu && !a.args.id && a.args.unefois === undefined && (DUN_PROCHE.test(nu(a.args.nom)) || CHANCE.test(nu(a.args.nom)))) a.args.unefois = true; };
