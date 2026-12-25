// Juste avant d'écrire, trois méprises à éviter sur le patrimoine : un versement programmé, un livret sans nom, une ligne déjà là. Et, partout, une somme impossible ou un salaire écrasé.
// precaution(plan, phrase, E) -> { reponse } ou { question }, à la place du plan, ou null s'il peut suivre son cours. Rien n'est écrit ici.
import { nu } from "./mots.js";
import { ecrirait, place } from "./prudence.js";
import { trouverActifs } from "./actions.js";
import { mesurer } from "../calculs/patrimoine.js";
import { classeDe, aParts } from "../calculs/mouvements.js";

const eur = (c) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0€", A = (nom, args = {}) => ({ nom, args });
// Plus d'un milliard d'euros : une touche restée appuyée, jamais un nom de poste.
const LONG = /(?<![\p{L}\d])(\d{1,3}(?:[ \u00a0\u202f.]\d{3}){3,}|\d{10,})(?:,\d+)?\s*(?:€|euros?|balles|k€?)(?!\p{L})|(?<!\p{L})(?:\d+(?:[.,]\d+)?|un|deux|trois|cent|mille)\s+milliards?(?!\p{L})/iu;
const ENORME = 1e9; // en centimes : au-delà de 10 millions d'euros, une dépense ne se note pas (actions.js)
export const immense = (phrase) => LONG.test(String(phrase ?? ""));

// Ce qui revient chaque mois, ou ce qui se dit « dans mon plan » : le plan du mois s'en occupe, pas la ligne.
const MENSUEL = /\b(?:par mois|chaque mois|tous les mois|mensuel\w*|par semaine|chaque semaine|toutes les semaines|(?:le \w+|debut|fin) (?:de )?chaque mois|\/ ?mois)\b/, PLAN = /\b(?:dans|a|au|sur|de) (?:mon|le|notre) plan\b(?! (?:epargne|d epargne|de retraite))/, PROGRAMME = /\b(?:programme[rsz]?|planifie[rsz]?|automatise[rsz]?|versements? (?:automatiques?|programmes?|mensuels?)|mets? en place|mise en place|dca)\b/, VERSER = /\b(?:versements?|vers\w*|virements?|achats?|achet\w*|ajout\w*|rajout\w*|mets?|mettre|plac\w*|invest\w*|note[rsz]?)\b/;
const auPlan = (s) => /\d/.test(s) && (PROGRAMME.test(s) || (VERSER.test(s) && (PLAN.test(s) || (MENSUEL.test(s) && !/\b(?:j ai|on a|je viens de|frais|loyers?|interets?|dividendes?|credit|pret|mensualite)\b/.test(s))))) && (place(s) || PLAN.test(s));
const AU_PLAN = { texte: "Ça se règle dans ton plan du mois : tu y choisis le placement et la somme, puis tu coches quand c’est versé. Je n’ai rien changé dans ton patrimoine.", action: ["vers-plan", {}, "Ouvrir mon plan"] };

// « Ajoute un livret » : lequel ? Les siens d'abord, pour les mettre à jour, puis les autres.
const LIVRETS = [["Livret A", "livret-a"], ["LDDS", "ldds"], ["LEP", "lep"], ["Livret jeune", "livret-jeune"], ["PEL", "pel"]], UNLIVRET = /\b(?:une? |des |mon |encore une? |un autre |un nouveau )livrets?\b(?! (?:a\b(?! (?:xm|\d))|jeune|bleu|bancaire|boost\w*|orange|d epargne populaire|de developpement|epargne \w+))/;
function lequel(a, s, E) {
  if (a.nom !== "actif-mettre" || a.args.id || a.args.nouveau || !UNLIVRET.test(s) || !/^livrets?(?: bancaire| a)?$/.test(nu(a.args.nom))) return null; const m = a.args.montant ?? null, plus = m === null ? {} : { montant: m };
  const choix = LIVRETS.map(([nom, classe]) => { const x = trouverActifs({ nom, classe }, E).find((y) => y.classe === classe); return { texte: x ? `${x.nom}, déjà là : ${eur(mesurer(x).valeur)}` : nom, actions: [A("actif-mettre", x ? { id: x.id, nom: x.nom, ...plus } : { nom, classe, ...plus })], mien: !!x }; });
  return { question: { texte: "Quel livret ?", attend: null, choix: [...choix.filter((c) => c.mien), ...choix.filter((c) => !c.mien), { texte: "Un livret de ma banque", actions: [A("actif-mettre", { nom: "Livret bancaire", classe: "livret-bancaire", nouveau: true, ...plus })] }].map(({ mien, ...c }) => c) } };
}

// « Ajoute un livret A » quand il y en a déjà un : un deuxième, ou celui-là change ?
const UNE = /\b(?:r?ajout\w*|cre\w*|mets?|mettre|inscri\w*|enregistr\w*|note[rsz]?) (?:moi |nous |aussi )*(?:une?|encore une?|une? autre|une? nouve\w+|une? deuxieme|une? second\w?) (?!peu |euros?|part|plus)/, ENCORE = /\b(?:encore une?|une? autre|une? nouve\w+|une? deuxieme|une? second\w?)\b/;
function deja(a, s, E) {
  if (a.nom !== "actif-mettre" || a.args.id || a.args.nouveau || a.args.plafond || a.args.quantite || !UNE.test(s)) return null; const L = trouverActifs(a.args, E); if (L.length !== 1 || aParts(L[0])) return null;
  const x = L[0], m = a.args.montant ?? null, args = { nom: a.args.nom, classe: a.args.classe || x.classe, nouveau: true, ...(m === null ? {} : { montant: m }) }; if (ENCORE.test(s)) return { question: null, actions: [A("actif-mettre", args)] };
  const un = /^(?:voiture|residence|secondaire|moto|assurance-vie)$/.test(x.classe) ? "une" : "un", celle = un === "une" ? "celle-là" : "celui-là"; if (classeDe(x).dette && m === null) return null;
  return { question: { texte: `Tu as déjà ${un} « ${x.nom} » à ${eur(mesurer(x).valeur)}. J’en ajoute ${un} autre, ou je change ${celle} ?`, attend: null, choix: [{ texte: `Change ${celle}`, actions: [A("actif-mettre", { id: x.id, nom: x.nom, ...(m === null ? {} : { montant: m }) })] }, { texte: `Ajoute-en ${un} autre`, actions: [A("actif-mettre", args)] }] } };
}

// « On m'a donné 50 € », « j'ai reçu 64 euros » : sans dire que c'est la paye, une petite somme ne remplace jamais le salaire déjà noté.
const PAYE = /\b(?:salaires?|paies?|payes?|traitement|virement de|boulot|travail|patron\w*|employeur|boite|je (?:gagne|touche))\b/, CADEAU = /\b(?:m|nous) (?:a|ont) (?:bien |encore |aussi |deja )*(?:donne|offert|file)\w*\b/;
function salaire(a, s, E) {
  if (a.nom !== "ligne-mettre" || a.args.liste !== "revenus" || a.args.id || nu(a.args.nom) !== "salaire" || !(a.args.montant > 0) || PAYE.test(s)) return null; const x = E.mois[E.courant]?.revenus.find((r) => nu(r.nom) === "salaire" && r.montant > 0), v = a.args.montant;
  const autre = [A("ligne-mettre", { ...a.args, nom: "Argent reçu", unefois: true, nouveau: true })]; if (CADEAU.test(s)) return { question: null, actions: autre }; if (!x || (v > x.montant * 0.6 && v < x.montant * 1.6)) return null;
  return { question: { texte: `Ton salaire est noté à ${eur(x.montant)}. Ces ${eur(v)}, c’est quoi ?`, attend: null, choix: [{ texte: "De l’argent en plus, ce mois-ci", actions: autre }, { texte: "Mon salaire du mois", actions: [a] }] } };
}

export function precaution(p, phrase, E) {
  const r = p.reponse || {}, ecrit = ecrirait(p); if ((immense(phrase) || p.actions.some((a) => a.nom === "depense-noter" && a.args.montant > ENORME)) && (ecrit || (/\d{10}|(?:[ \u00a0\u202f.]\d{3}){3}/.test(phrase) && !/\?/.test(phrase) && !r.urgence && !r.secours && !r.appui))) return { reponse: { texte: "Cette somme est trop grande pour être notée. Il y a sûrement des chiffres en trop : redis-la-moi." } };
  if (!ecrit) return null; const s = nu(phrase), w = p.actions.length === 1 && !p.question && salaire(p.actions[0], s, E); if (w) return w; if (E.parcours !== "patrimoine") return null; if (!/\?\s*$/.test(String(phrase)) && auPlan(s) && p.actions.concat((p.question?.choix || []).flatMap((c) => c.suite || c.actions || [])).some((a) => /^(?:actif-|titre-|versement-)/.test(a.nom))) return { reponse: AU_PLAN };
  const a = p.actions.length === 1 && p.actions[0]; return a ? lequel(a, s, E) || deja(a, s, E) : null;
}
