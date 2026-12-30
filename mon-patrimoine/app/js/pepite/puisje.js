// « Peut-on ajouter un compte courant ? », « je peux supprimer une charge ? », « ajouter un poste » : une demande dite en question. Pépite la fait tout de suite, ou demande la seule chose qui manque.
// La phrase entière doit s'y retrouver, sans montant : « je peux mettre 200 € de côté ? » demande un avis, pas un geste.
import { nu } from "./mots.js";
import { montants } from "./nombres.js";
import { compteNom } from "../etat.js";
import { trouverLignes, trouverComptes } from "./actions.js";
const VERBES = [
  ["ajoute", "r?ajouter?|creer?|mettre|mets|noter?|inscrire|inscris|rentrer?|entrer?|enregistrer?"], ["supprime", "supprimer?|enlever?|retirer?|effacer?|virer?"],
  ["renomme", "renommer?"], ["modifie", "modifier?|changer?|corriger?|rectifier?|mettre a jour|mets a jour"],
];
const AVANT = "(?:(?:bonjour|bonsoir|salut|hello|coucou|hey|dis moi|dis|ok|et|euh|bon|alors|du coup|pepite|stp|s il te plait) )*", POUVOIR = ["(?:est ce que |est ce qu )?(?:je|j|on|tu|vous|nous) (?:peux|peut|peu|pourrais?t?|pourrai|pouvez|pouvons|veux|veut|voudrais?t?|aimerais?t?|souhaite|souhaiterais?t?|dois|doit)", "(?:peut|peu|pourrait) (?:t )?on", "(?:puis|pourrais|dois) je", "(?:peux|pourrais) tu", "(?:est ce que c est |est ce |c est |est il )?possible(?: pour moi)? (?:de|d)", "(?:il )?y a(?: t il)? moyen(?: de| d)?", "moyen (?:de|d)", "(?:il )?faut(?: que j)?", "(?:il )?faudrait", "j ai besoin (?:de|d)", "j ai envie (?:de|d)"];
export const DEMANDE = new RegExp(`^${AVANT}(?:(?:${POUVOIR.join("|")})(?: (?:aussi|encore|te demander de|te demander d|pouvoir|m|me|moi|nous|y))* )?`);
const COMMENT = new RegExp(`^${AVANT}(?:comment|ou|par ou)(?: (?:faire|on fait|je fais|tu fais))?(?: pour)?(?: (?:est ce que |est ce qu )?(?:je|on|puis je|peut on|dois je) ?(?:peux|peut|dois|doit|fais|fait)?(?: pour)?)? (?=(?:r?ajouter?|creer?|mettre|mets|noter?|rentrer?|entrer?|enregistrer?) )`);
const QUOI = "(une?|des|d|l|le|la|les|mon|ma|mes|plusieurs|deux|trois|quatre|une? autres?|d autres|les autres|une? nouve(?:au|l|lle)|de nouve(?:aux|lles)|(?:une? |le |la )?(?:deuxieme|second|seconde|troisieme|2e|2eme|3e|3eme)|encore une?|une? de mes|l un de mes|l une de mes)";
export const FIN = "(?: (?:stp|svp|merci|s il te plait|ici|dans l appli(?:cation)?|sur l appli(?:cation)?|dans mon cap|en plus|supplementaires?|aussi|moi meme|facilement|a la main|maintenant|avec toi|pepite|c est possible|est ce possible|possible|ou pas|ou non))*$";
const PLUS = /^(?:des|d|plusieurs|deux|trois|quatre|d autres|les autres|de nouve\w+|mes|les)$/;
// Ce que l'appli sait ajouter. liste : une ligne du mois. geste : la demande, redite comme comprendre.js la lit déjà.
const CHOSES = [
  { sorte: "compte", re: "comptes?(?: bancaires?)?( (?:courants?|joints?|communs?|cheques?|pro\\w*|perso\\w*))?(?: bancaires?)?" },
  { sorte: "charges", re: "charges?(?: fixes?)?(?: mensuelles?)?|prelevements?(?: automatiques?)?" }, { sorte: "abonnement", re: "abonnements?" },
  { sorte: "poste", re: "(?:categories?|postes?)(?: de (?:depenses?|budget))?" }, { sorte: "depenses", re: "depenses? (?:prevues?|courantes?|du mois)" },
  { sorte: "depense", re: "depenses?|achats?" }, { sorte: "revenus", re: "revenus?|rentrees? d argent" },
  { sorte: "simple", re: "(?:loyers?|salaires?|(?:credits?|prets?|emprunts?)(?: (?:a la consommation|conso\\w*|autos?|immo\\w*|voitures?|perso\\w*|etudiants?|travaux))?|assurances?|livrets?(?: (?:a|jeune))?|lep|ldds|pel|cel|pea|actions?|etfs?|cryptos?|cryptomonnaies?|assurances? vie|scpi|biens? immobiliers?|placements?|actifs?|matelas)" },
];
/** Le geste demandé : { verbe, sorte, dit, plusieurs, question }, ou null si la phrase dit autre chose. */
export function geste(phrase) {
  const s = nu(phrase); if (!s || s.length > 110 || montants(phrase).length) return null;
  // « comment ajouter un compte ? » : elle propose de le faire. Pour le reste, « comment » demande une explication, et les fiches l'ont.
  const c = COMMENT.exec(s)?.[0]; if (c) { const g = geste(`${s.slice(c.length)} ?`); return g?.verbe === "ajoute" && !g.mien && g.sorte !== "simple" ? { ...g, question: false, poli: true } : null; }
  const d = DEMANDE.exec(s)?.[0] || "", reste = s.slice(d.length), question = /\?\s*$/.test(String(phrase)) || /\b(?:peut|peu|pourrait) (?:t )?on\b|\bpuis je\b|\b(?:je|on) (?:peux|peut|peu|pourrais?t?)\b|\bpossible\b|\bmoyen\b/.test(s);
  for (const [verbe, v] of VERBES) for (const c of CHOSES) {
    const m = new RegExp(`^(?:${v}) ${QUOI} (?:nouve\\w+ |autres? )?(${c.re})${FIN}`).exec(reste); if (!m) continue;
    return { verbe, sorte: c.sorte, dit: m[2], clair: ecrit(m[2], phrase), det: m[1], plusieurs: PLUS.test(m[1]), mien: /^(?:mon|ma|mes|le|la|les|l)$/.test(m[1]), question, poli: !!d };
  }
  const m = question && d && new RegExp(`^(?:avoir|gerer|suivre) (?:plusieurs|deux|trois|quatre|d autres) comptes?(?: courants?| bancaires?)?${FIN}`).exec(reste); // « on peut avoir plusieurs comptes ? »
  if (m) return { verbe: "ajoute", sorte: "compte", dit: "comptes", plusieurs: true, question, poli: true };
  // « je peux supprimer Netflix ? », « peut-on modifier mon loyer ? » : une ligne déjà là, l'appli la reconnaît à son nom
  const nomme = d && VERBES.filter(([v]) => v !== "ajoute").map(([verbe, v]) => [verbe, new RegExp(`^(?:${v}) (?:le montant |le prix |le nom )?(?:(?:de|du|de la|de l|d) )?(?:(?:mon|ma|mes|le|la|les|l) )?([a-z0-9]+(?: [a-z0-9]+){0,2}?)${FIN}`).exec(reste)]).find((x) => x[1]);
  return nomme ? { verbe: nomme[0], sorte: "nom", dit: nomme[1][1], question, poli: true, reste } : null;
}
// « crédit » reste écrit comme la personne l'a écrit, accents compris
const ecrit = (t, phrase) => { const W = String(phrase).match(/[\p{L}\d]+/gu) || []; return t.split(" ").map((w) => W.find((x) => nu(x) === w) || w).join(" "); };
const MOTS = { charges: ["charge", "Laquelle"], revenus: ["revenu", "Lequel"], depenses: ["dépense prévue", "Laquelle"], poste: ["poste", "Lequel"], depense: ["dépense prévue", "Laquelle"], abonnement: ["charge", "Laquelle"] }, LISTE = { charges: "charges", abonnement: "charges", revenus: "revenus", depenses: "depenses", poste: "depenses", depense: "depenses" };
const A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } });
const TYPE = [[/joint|commun/, "Compte joint"], [/pro/, "Compte pro"], [/perso/, "Compte perso"], [/courant|cheque/, "Compte courant"]];
/** Ce que Pépite en fait : { redit } une phrase plus simple, { actions }, { question } avec ses choix, { reponse }, ou null. */
export function puisje(phrase, E) {
  const g = geste(phrase), m = E?.mois?.[E.courant]; if (!g || !m) return null; const oui = g.question ? "Oui. " : "", { verbe, sorte } = g;
  if (sorte === "nom") { // on ne répond que si la ligne ou le compte existe vraiment
    const L = trouverLignes(g.dit, m).filter((x) => x.sur), C = trouverComptes(g.dit, m, E), actif = E.actifs.filter((a) => nu(a.nom) === g.dit); if (L.length + (L.length ? 0 : C.length) !== 1 && actif.length !== 1) return null;
    if (verbe === "renomme") return L.length ? { actions: [A("ligne-renommer", { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom })] } : C.length ? { actions: [A("compte-renommer", { compte: C[0].id })] } : null;
    if (L.length) return { actions: [verbe === "supprime" ? A("ligne-supprimer", { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom }) : A("ligne-mettre", { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom })] };
    if (C.length && !actif.length) return { actions: [verbe === "supprime" ? A("compte-supprimer", { compte: C[0].id }) : A("solde", { compte: C[0].id })] }; return { redit: `${verbe} ${actif[0].nom}` };
  }
  if (sorte === "compte") {
    const type = TYPE.find(([r]) => r.test(g.dit))?.[1] || "";
    if (verbe === "ajoute") return g.mien ? null : g.plusieurs ? { question: { texte: `${oui}Tu peux en mettre jusqu’à 12 par personne. J’ajoute lequel ?`, choix: ["Compte courant", "Compte joint", "Compte pro"].map((nom) => ({ texte: nom, actions: [A("compte-ajouter", { nom })] })) } } : { actions: [A("compte-ajouter", { nom: type })], oui };
    if (g.mien && !type) return null; // « supprimer mon compte » : ça peut être celui de l'appli, les fiches répondent
    const L = type ? trouverComptes(type, m, E) : m.comptes; if (!L.length) return dit("Je ne trouve pas ce compte dans ton mois."); if (verbe === "supprime" && m.comptes.length < 2) return dit("Tu n’as qu’un compte ici : je le garde. Je peux changer son nom ou son solde.");
    const fait = (c) => (verbe === "supprime" ? A("compte-supprimer", { compte: c.id }) : verbe === "renomme" ? A("compte-renommer", { compte: c.id }) : A("solde", { compte: c.id }));
    return L.length === 1 ? { actions: [fait(L[0])] } : { question: { texte: `${oui}Lequel ?`, choix: L.slice(0, 8).map((c) => ({ texte: compteNom(c.id, m, E), actions: [fait(c)] })) } };
  }
  const l = LISTE[sorte];
  if (verbe === "ajoute" && ["abonnement", "poste"].includes(sorte)) return { actions: [A("ligne-mettre", { liste: l })], oui };
  if (verbe !== "ajoute" && l) { // laquelle ? les siennes, sous le doigt
    const [mot, quel] = MOTS[sorte], L = m[l].slice(0, 8), V = { supprime: "je supprime", modifie: "je modifie", renomme: "je renomme" }[verbe]; if (!L.length) return dit(`Tu n’as pas encore de ${mot} ce mois-ci.`);
    if (sorte === "depense" && verbe !== "renomme") return null; // une dépense déjà faite : les fiches et l'historique s'en chargent
    return { question: { texte: `${oui}${quel} ${V} ?`, choix: L.map((x) => ({ texte: x.nom, actions: [A(verbe === "supprime" ? "ligne-supprimer" : verbe === "renomme" ? "ligne-renommer" : "ligne-mettre", { id: x.id, liste: l, nom: x.nom })] })) } };
  }
  if (!g.poli && !/^(?:r?ajouter|creer|mettre|noter)\b/.test(nu(phrase))) return null; // déjà un ordre simple : comprendre.js le lit
  if (sorte === "simple") return verbe === "ajoute" || g.mien ? { redit: `${verbe} ${g.det || "un"} ${g.clair}`, oui } : null;
  return { redit: `${verbe} ${{ charges: "une charge", depenses: "mes dépenses prévues", depense: "une dépense", revenus: "un revenu" }[sorte]}`, oui };
}
/** Pendant la saisie guidée : « peut-on ajouter un compte courant », « je peux en ajouter un autre ? » redits comme un ordre, ou la phrase telle quelle. */
export function endirect(phrase, sujet) {
  const s = nu(phrase), UN = { comptes: "un compte", charges: "une charge", depenses: "une catégorie", revenus: "un revenu" }[sujet]; if (!UN || montants(phrase).length) return phrase; const g = geste(phrase);
  if (g?.sorte === "compte" && g.verbe === "ajoute") { const t = TYPE.find(([r]) => r.test(g.dit))?.[1]; return `ajoute un ${(t || "Compte").toLowerCase()}`; }
  const d = DEMANDE.exec(s)?.[0]; if (d && new RegExp(`^en (?:ajouter|rajouter|mettre|creer|noter|avoir) (?:une?|plusieurs|d autres|deux|une? autres?)${FIN}`).test(s.slice(d.length))) return `ajoute ${UN}`; return phrase;
}
