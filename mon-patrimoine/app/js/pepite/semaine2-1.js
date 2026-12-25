// Les défauts vus pendant la deuxième semaine d'essai, premier lot. Chaque lecture est étroite : au moindre doute, elle rend null et la suite se fait comme avant.
// semaine(phrase, E) -> { actions } | { question } | { reponse } | { redit }, ou null. Rien n'est écrit ici.
import { auj, parcours, moisNom } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { leJour, somme } from "../calculs/budget.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { periodeDe } from "./periodes.js";
import { trouverLignes } from "./actions.js";
import { comprendre } from "./comprendre.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), mois = (E) => E?.mois?.[E.courant];
const DEBUT = "(?:(?:et|mais|bon|alors|dis moi|dis|euh|pepite|stp|sinon|ok|au fait) )*", COMBIEN = /\b(?:combien|cb|cmb|cbn|conbien|quoi|quel(?:le)? somme)\b/;

/* --- plus d'épargne que ce que les comptes peuvent donner --- */
/** « 482 € de plus que conseillé » : le même texte à l'écran et chez Pépite. b : bilanDe(m). "" quand tout va bien. */
export const motDuTrop = (b) => (b?.trop > 0 ? `C’est ${eur(b.trop)} de plus que conseillé : ton compte passerait sous ${b.matelas ? `ton matelas de ${eur(b.matelas)}` : "zéro"}. Tu peux en reprendre une partie.` : "");
/** Ce qui se dit au moment où elle note une somme : trop, ou trop tôt. "" : tout va bien. */
export const motDuMis = (b) => motDuTrop(b) || (b?.tot && b.paye?.jour ? `C’est un peu tôt : avant « ${b.paye.nom} », ${leJour(b.paye.jour)}, ton compte passerait sous ${b.matelas ? `ton matelas de ${eur(b.matelas)}` : "zéro"}.` : "");

/* --- « ma mutuelle, elle est à combien ? », « combien de loyer par an ? » : une charge de son mois --- */
// Tous les mots de la phrase, sauf le nom de la charge, doivent être de ceux-là : le moindre mot en plus change la question.
const CREUX = new Set("et mais bon alors dis moi euh pepite stp svp sinon ok au fait combien cb cmb cbn conbien quoi est ce que qu c ca cela a de du des d pour je j on nous me m paye payes paie payer pay coute coutent coutait revient fait font prend le la les l mon ma mes notre nos elle il elles ils deja par an ans mois annee annuel annuelle l tous toutes chaque en tout au total prix quel quelle tarif montant exactement rappelle redis sur un une actuellement maintenant y".split(" "));
const PAR_AN = /\b(?:par an|a l annee|(?:sur|en|pour) (?:un an|une annee|l annee|1 an)|chaque annee|tous les ans|l an|annuel(?:le)?|au bout d un an)\b/;
function prixCharge(phrase, s, E) {
  const m = mois(E), an = PAR_AN.test(s); if (!m || /\b(?:abo|abos|abonnements?|appli|application|mon cap|pepite|premium|parcours|charges?|factures?|prelevements?|depenses?)\b/.test(s) || montants(phrase.replace(/\b(?:1|un)\s+an\b/gi, " ")).length || s.split(" ").length > 12 || !(COMBIEN.test(s) || /\bquel(?:le)? (?:est|prix|tarif|montant)\b/.test(s) || ((an || /^et (?:pour )?(?:l|la|le|les|ma|mon|mes|notre|nos) /.test(s)) && /\?/.test(phrase)))) return null; // « et la cantine ? »
  const nom = s.replace(PAR_AN, " ").split(" ").filter((w) => w && !CREUX.has(w) && w !== "1").join(" "); if (!nom || nom.split(" ").length > 4) return null;
  // Une charge générale (« combien coûte une mutuelle ? ») n'est pas la sienne ; un logement loué a aussi des loyers.
  if (/\b(?:une?|des) \w+(?: \w+)?$/.test(s) && !/\b(?:mon|ma|mes|je|j|on|nous)\b/.test(s)) return null; if (parcours() === "patrimoine" && /\bloyers\b/.test(s)) return null;
  const L = trouverLignes(nom, m, ["charges"]).filter((y) => y.sur && y.x.montant > 0);
  if (!an && !/\b(?:est a|c est|coute\w*|pay\w*|paie|prix|tarif|montant|revient|fait|prend)\b|^et /.test(s)) return null; if (/^et /.test(s) && !COMBIEN.test(s) && /\bloyers?\b/.test(s)) return null; // « combien pour le loyer ? » : chiffres.js le dit déjà ; « et le loyer ? » : avoirs.js
  if (L.length === 1) { const { x } = L[0]; return !an ? { actions: [A("lire", { quoi: "charges", nom: x.nom })] } : x.unefois ? dit(`${x.nom} : ${eur(x.montant)}, une seule fois. Ce n’est pas une charge qui revient.`) : dit(`${x.nom} : ${eur(x.montant)} par mois, soit ${eur(x.montant * 12)} par an.`); }
  // Une charge connue de l'appli, mais absente de son mois : elle le dit, au lieu d'envoyer vers un autre parcours.
  const k = !L.length && /\b(?:mon|ma|mes|je|j|on|nous|le|la|les|l)\b|\bde\b/.test(s) && reconnaitre(nom, "charges"); if (!k?.exact || k.faute || k.liste !== "charges" || trouverLignes(nom, m).length || /\b(?:credits?|prets?|impots?|taxes?|emprunts?|dettes?)\b/.test(nom) || (parcours() === "patrimoine" && /\bloyers?\b/.test(s))) return null;
  const V = phrase.split(/[^\p{L}\d]+/u), beau = nom.split(" ").map((w) => (V.find((v) => nu(v) === w) || w).toLowerCase()).join(" "); return dit(`Je ne vois pas « ${propre(beau)} » dans tes charges du mois. Dis-moi son montant, par exemple « ${beau} 50 euros par mois », et je te réponds.`);
}

/* --- « si j'achète un jean à 45 euros, il me restera combien ? » : le reste, avec cet achat --- */
const ACHETE = "(?:achet\\w*|achat|prend\\w*|pren|depens\\w*|depans\\w*|pay\\w*|paie|claqu\\w*|craqu\\w*|offr\\w*|command\\w*|flamb\\w*|lach\\w*|sors)";
const SI_ACHAT = new RegExp(`\\bsi (?:(?:je|j|on|tu) )?(?:(?:me|m|nous|lui|leur) )?(?:avais |avait )?j?${ACHETE}\\b|\\b(?:en|apres avoir|apres) (?:achet\\w*|depens\\w*|pay\\w*|un achat)\\b`), RESTE = /\b(?:rest\w*|il y aura|y aura|j aurai\w*|j aurais|je (?:finis|fini|serai|tombe) a)\b/;
const PAS_ACHAT = /\b(?:cote|epargn\w*|livrets?|ldds?|lep|pel|pea|cto|per|actions?|etfs?|bitcoins?|cryptos?|parts?|scpi|bourse|credits?|prets?|emprunt\w*|rembours\w*|par mois|chaque mois|tous les mois|par semaine|par jour|chaque jour|tous les jours|matelas|pas|plus|moins|sans)\b/, UNITES = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
function siAchat(phrase, s, E) {
  const m = mois(E), x = SI_ACHAT.exec(s); if (!m?.genere || !x || !RESTE.test(s) || PAS_ACHAT.test(s) || s.split(" ").length > 24) return null; let M = montants(phrase);
  // « 2 jeans à 45 » : deux fois 45, sauf si le total est dit.
  const q = new RegExp(`${ACHETE} (\\d|deux|trois|quatre|cinq|six) [a-z]{3,}(?: [a-z]+){0,3} (?:a|pour) \\d`).exec(s), n = q && !/\b(?:euros?|e|balles)$/.test(q[0].split(" ")[2]) ? UNITES[q[1]] || +q[1] : 1; if (q && n > 1) M = M.filter((y) => y.texte.trim() !== q[1]);
  if (!M.length || M.length > 4 || M.some((y) => !(y.centimes > 0) || y.autre)) return null; const total = n > 1 && M.length === 1 && !/\b(?:les (?:deux|2|trois|3)|en tout|le tout|au total|le lot)\b/.test(s) ? M[0].centimes * n : somme(M, (y) => y.centimes);
  // Une charge déjà comptée dans son mois n'est pas un achat de plus.
  const W = s.slice(x.index + x[0].length).split(" ").filter((w) => /^[a-z]{3,}$/.test(w) && !/^(?:une?|des|les|mes|mon|pour|dans|euros?|balles|reste\w*|restera\w*|combien|cmb|fin|mois)$/.test(w)); if (W.some((w) => trouverLignes(w, m, ["charges", "revenus"]).some((y) => y.sur))) return null;
  const P = [...new Set(W.flatMap((w) => trouverLignes(w, m, ["depenses"]).filter((y) => y.sur && !y.x.fin).map((y) => y.x.nom)))]; return { actions: [A("lire", { quoi: "reste", achat: total, ...(P.length === 1 && M.length === 1 ? { nom: P[0] } : {}) })] };
}

/* --- « je mets 50 de côté, ça passe ? » --- */
const PASSE = new RegExp(`^${DEBUT}(?:et )?(?:si )?(?:je|j|on) (?:mets?|mettais|met|place|verse|epargne) \\d+(?: \\d{1,2})?(?: (?:euros?|e|balles))? (?:de cote|sur (?:mon|le) livret(?: a)?) ?(?:ce mois ci |maintenant |tout de suite )?(?:(?:est ce que )?(?:ca passe|c est bon|ca va|c est possible|ca le fait|c est trop|je peux|je tiens|c est ok|ca tient)|il me reste (?:combien|cb|cmb|quoi))(?: ou pas)?$`);
const metsDeCote = (phrase, s) => { const M = parcours() !== "budget" && PASSE.test(s) && (/\?/.test(phrase) || !/\bje (?:mets?|place|verse|epargne)\b.* c est (?:bon|ok)$/.test(s)) ? montants(phrase) : []; return M.length === 1 && M[0].centimes > 0 ? { actions: [A("lire", { quoi: "epargne", voulu: M[0].centimes })] } : null; };

/* --- « goûter 4,10 et cahiers 11,60 pour les enfants », « pharmacie 21,50, dans autres » : le poste est dit à la fin --- */
const JOUR = "hier|avant[- ]hier|aujourd['’ ]?hui|ce\\s+(?:matin|midi|soir)|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche";
const AU_BOUT = new RegExp(`^(.*\\d.*?)[\\s,;]+(?:dans|en|pour|au\\s+poste|c[ôo]t[ée])\\s+(?:(?:les?|la|mes|mon|ma|nos|notre)\\s+|l['’]\\s*)?(?:(?:poste|cat[ée]gorie)\\s+)?(\\p{L}[\\p{L} '’-]{2,28}?)(?:\\s+(${JOUR}))?(?:\\s+(?:stp|svp|merci))?[\\s.!]*$`, "iu");
const DEVANT = /^\s*(?:(?:dans|pour|en)\s+(?:(?:les?|la|mes|mon|ma)\s+|l['’]\s*)?)?(\p{L}{3,20}|autres\s+d[ée]penses)\s*[:,]\s*(.*\d.*)$/iu;
const AUTRE_SENS = /\b(?:si|prevois|prevoir|prevue?s?|budget|budgets|rajoute\w*|enleve\w*|retire\w*|passe\w*|deplace\w*|transfere\w*|change\w*|modifie\w*|corrige\w*|plutot|non|pas|plus|moins|chaque|par mois|par semaine|tous les|vais|veux|voudrais|aimerais|faut|faudra\w*|peut etre|doit|doivent|dois|devais|rembours\w*|recu\w*|touche\w*|gagne\w*|vire\w*|virement|epargne\w*|livret|cote|combien|pourquoi|comment|supprime\w*|efface\w*|annule\w*)\b/;
/** « autres », « autres dépenses », « divers » : le dernier poste du mois. */
export const posteAutres = (nom, E) => (/^(?:(?:dans|en|mets?|le|les|ca|c est) )*(?:autres?|autres? depenses?|divers|les autres)$/.test(nu(nom)) ? (mois(E)?.depenses || []).find((d) => /^autres? depenses?$/.test(nu(d.nom))) || null : null);
function posteNomme(nom, E) { const d = posteAutres(nom, E); if (d) return d; const L = trouverLignes(nom, mois(E), ["depenses"]).filter((y) => y.sur); return L.length === 1 && !trouverLignes(nom, mois(E), ["charges", "revenus"]).some((y) => y.sur) ? L[0].x : null; }
// « essence 40 pour la voiture » : la voiture n’est pas une ligne de plus, c’est le but. La somme est déjà dite, elle ne se redemande pas.
const sansSomme = (phrase, E) => comprendre(phrase, { E, maintenant: new Date() }).actions.some((a) => /^(?:ligne-mettre|depense-noter)$/.test(a.nom) && !a.args.montant), inconnu = (phrase, reste, E) => montants(phrase).length && /^(?:(?:et )?(?!(?:mon|mes|ton|tes|son|ses|nos|les|une|des)\b)[a-z]{3,}(?: [a-z]{3,})? \d+(?: \d{1,2})?(?: euros?| balles)? ?)+(?:hier|ce matin|ce midi|ce soir|aujourd hui|[a-z]+di|dimanche)?$/.test(nu(reste)) && sansSomme(phrase, E) && !sansSomme(reste, E);
const sansPrep = (phrase) => phrase.replace(/([\d€a-zé][\s]*)[,;]\s*((?:les\s+)?autres?(?:\s+d[ée]penses?)?|divers)(?=[\s.!]*$)/iu, "$1 dans $2"); // « pharmacie 21,50 hier, autres dépenses »
function ranger(phrase, s, E) {
  if (!mois(E)?.genere || /\?/.test(phrase) || AUTRE_SENS.test(s) || /^(?:mets?|mettre|range|note|classe|ajoute)(?: moi)? (?:les?|mes|ces) \d/.test(s) || s.split(" ").length > 24) return null; phrase = sansPrep(phrase); const x = AU_BOUT.exec(phrase), z = !x && DEVANT.exec(phrase); if (!x && !z) return null;
  const d = posteNomme(x ? x[2] : z[1], E), reste = x ? `${x[1]}${x[3] ? ` ${x[3]}` : ""}` : z[2]; if (!d && x && inconnu(phrase, reste, E)) return { redit: reste.trim() }; if (!d || !/\p{L}{3}/u.test(reste.replace(/euros?|balles/gi, ""))) return null;
  const r = comprendre(reste, { E, maintenant: new Date() }), faite = r.actions.length ? r.actions : r.question?.choix?.find((c) => /^(?:déjà payé|une dépense déjà faite)/i.test(c.texte))?.actions; if (!r.reste && r.actions.length === 1 && r.actions[0].nom === "ligne-mettre" && r.actions[0].args.montant > 0 && r.actions[0].args.nom && trouverLignes(r.actions[0].args.nom, mois(E), ["charges"]).some((y) => y.sur)) return { redit: reste.trim() }; // « cantine 84 pour les enfants » : sa charge, le poste n'y change rien
  if (r.reste || !faite?.length || !faite.every((a) => a.nom === "depense-noter" && a.args.montant > 0 && a.args.note && !a.args.autre)) return null;
  // « 30 euros de courses pour les enfants » : ce sont des courses, son poste les attend déjà.
  if (faite.some((a) => trouverLignes(a.args.note, mois(E), ["depenses"]).some((y) => y.sur && y.x !== d))) return faite.length === 1 ? { redit: reste.trim() } : null;
  if (faite.length !== montants(reste).length) return null; const L = faite.map((a) => { const { attend, demander, ...args } = a.args; return A("depense-noter", { ...args, poste: d.id }); });
  // Un montant au centime près vient d'un ticket. Un compte rond, sans « j'ai payé » ni jour, peut être un projet : elle demande.
  if (r.actions.length && !faite.some((a) => a.args.attend)) return { actions: L }; if (L.some((a) => a.args.montant % 100)) return { actions: L };
  return { question: { texte: `${L.map((a) => `${eur(a.args.montant)} pour « ${propre(a.args.note)} »`).join(" et ")}, dans ${d.nom} : c’est déjà payé ?`, attend: null, choix: [{ texte: "Oui, déjà payé", actions: L }, { texte: "Non, pas encore", actions: [] }] } };
}

/* --- « mon coloc me doit 15 euros de courses » : ce qu'on lui doit, et pas une dépense --- */
const SOMME = "\\d+(?:[.,]\\d{1,2})?\\s*(?:€|euros?|e|balles)?", QUI = "((?:(?:mon|ma|mes|le|la|un|une|ce|cette)\\s+)?\\p{L}[\\p{L}’'-]*(?:\\s+\\p{L}[\\p{L}’'-]*)?|on)", DOIT = "(?:(?:me|m['’]?)\\s*(?:doit|doivent|devait)(?:\\s+encore|\\s+toujours)?|(?:doit|doivent)\\s+me\\s+(?:rendre|rembourser|redonner))", RENDU = "(?:m['’ ]?\\s*(?:a|ont)\\s+(?:rendu|rembours[ée]+|redonn[ée]+))";
const ME_DOIT = new RegExp(`^\\s*(?:(?:et|bon|alors|au fait|ah)\\s+)*${QUI}\\s+(${DOIT}|${RENDU})\\s+(${SOMME})\\s+(?:de|d['’]|du|des|pour|sur|à cause|a cause)\\s*(?:le\\s+|la\\s+|les\\s+|l['’]\\s*|mes\\s+|du\\s+|de\\s+|des\\s+)*(\\p{L}[\\p{L} '’-]{1,30}?)[\\s.!]*$`, "iu"), POUR_DOIT = new RegExp(`^\\s*(?:pour|sur)\\s+(?:le\\s+|la\\s+|les\\s+|l['’]\\s*|mes\\s+)?(\\p{L}[\\p{L} '’-]{1,30}?)[\\s,]+${QUI}\\s+(${DOIT}|${RENDU})\\s+(${SOMME})[\\s.!]*$`, "iu");
function meDoit(phrase, s) {
  if (/\?|\b(?:par mois|chaque mois|tous les mois|combien|si|depuis|mais|sauf)\b/.test(`${s}${/\?/.test(phrase) ? "?" : ""}`) || montants(phrase).length !== 1) return null; const x = ME_DOIT.exec(phrase), y = !x && POUR_DOIT.exec(phrase), [qui, verbe, combien] = x ? x.slice(1) : y ? y.slice(2) : []; if (!qui || /^(?:je|j|tu|il|elle|ca|ça|qui)$/i.test(qui)) return null;
  const la = combien.trim().replace(/^(\d+(?:[.,]\d{1,2})?)\s*(?:e|balles)?$/i, "$1 euros"), plusieurs = /^(?:mes|les)\s/i.test(qui), eux = /^on$/i.test(qui) ? "un ami" : qui;
  return { redit: new RegExp(`^${RENDU}$`, "iu").test(verbe) ? `${eux} ${plusieurs ? "m’ont" : "m’a"} rendu ${la}` : `${eux} me ${plusieurs ? "doivent" : "doit"} ${la}` };
}

/* --- « mes revenus du mois dernier ? », et la suite « et le mois dernier ? » --- */
const REVENU = /\b(?:gagne\w*|gagner|touche\w*|recus?|recue?s?|revenus?|rentre\w*|rentrees?|encaisse\w*)\b/, JUSTE_MOIS = new RegExp(`^${DEBUT}(?:(?:en|pour|sur|au|le|du|de|d|a|cote|c etait combien|combien|cb|cmb|alors|stp|et) )*(?:mois (?:dernier|passe|d avant|precedent)|dernier mois|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: \\d{4}| dernier| passe)?(?: (?:alors|du coup|stp|combien|cb|c etait combien))*$`);
/** Les revenus d'un mois passé, ou ce qui manque pour les dire. */
function revenusDe(cle, E) {
  const m = E.mois[cle], quand = `${moisNom(cle)} ${cle.slice(0, 4)}`, k = Object.keys(E.mois).sort()[0]; if (!m || !m.revenus.some((x) => x.montant > 0)) return dit(`Je n’ai aucun revenu noté en ${quand}.${k && cle < k ? ` Ton premier mois ici, c’est ${moisNom(k)} ${k.slice(0, 4)}.` : ""}`);
  const L = m.revenus.filter((x) => x.montant > 0), T = somme(L, (x) => x.montant); return dit(`Tes revenus de ${quand} : ${eur(T)}.${L.length > 1 ? ` ${L.slice(0, 4).map((x) => `${x.nom} ${eur(x.montant)}`).join(", ")}${L.length > 4 ? `, et ${L.length - 4} de plus` : ""}.` : ""}`);
}
const moisPasse = (phrase, E) => { const P = periodeDe(phrase, auj()); return P?.mois && P.mois !== E.courant ? P.mois : null; };
const REVENUS_DU = new RegExp(`^${DEBUT}(?:(?:combien|cb|cmb|quel(?:s|les)? (?:sont|etaient)|c etait combien|c etait quoi|montre moi|total de) )?(?:mes|les|de) (?:revenus?|rentrees?)(?: d argent)? (?:du|en|de|d|pour|sur|au)(?: le)? (?:mois (?:dernier|passe|d avant|precedent)|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: \\d{4})?$`);
const DU_MOIS = new RegExp(`^${DEBUT}(?:(?:combien|cb|cmb|c est (?:combien|quoi)|quel(?:s|le)? (?:sont|est)|montre moi|total de) )?(?:mes|les) (?:revenus?|rentrees?)(?: d argent)? (?:du mois|de ce mois(?: ci)?|ce mois(?: ci)?)$`);
const revenusDu = (phrase, s, E) => { if (DU_MOIS.test(s)) return { actions: [A("lire", { quoi: "revenus" })] }; const cle = REVENUS_DU.test(s) && moisPasse(phrase, E); return cle && cle < E.courant ? revenusDe(cle, E) : null; };

/** Lue après quotidien.js, avant les autres lecteurs. */
export function semaine(phrase, E) {
  if (!mois(E)) return null; const s = nu(phrase); if (!s || s.length > 200) return null;
  return prixCharge(phrase, s, E) || siAchat(phrase, s, E) || metsDeCote(phrase, s) || meDoit(phrase, s) || ranger(phrase, s, E) || revenusDu(phrase, s, E);
}

/* --- les suites d'une question --- */
const lit = (vu, quoi) => (vu?.actions?.length === 1 && vu.actions[0].nom === "lire" && vu.actions[0].args.quoi === quoi ? vu.actions[0].args : null);
const ET_COMBIEN = new RegExp("^(?:(?:et|ou|sinon|alors|mais|ok|bon) )+(?:(?:si )?(?:je|j|on) (?:mets?|mettais|met|en mets) )?(?:(?:a|juste|plutot|seulement|pour|avec) )*\\d+(?: \\d{1,2})?(?: (?:euros?|e|balles))?(?: de cote)?(?: (?:alors|ca passe|c est bon|ca va|je peux|du coup))*$");
/** « et 20 ? », après « je peux mettre 50 de côté ? » : la même question, pour 20 €. Rend { actions }, { reponse }, ou null. */
export function suiteDeQuestion(phrase, vu, E) {
  if (!vu) return null; const s = nu(phrase), M = ET_COMBIEN.test(s) ? montants(phrase) : [];
  if (M.length === 1 && M[0].centimes > 0 && parcours() !== "budget" && lit(vu, "epargne") && !lit(vu, "epargne").fait) return { actions: [A("lire", { quoi: "epargne", voulu: M[0].centimes })] };
  const cle = (lit(vu, "revenus") || (COMBIEN.test(nu(vu.phrase)) && REVENU.test(nu(vu.phrase))) || REVENUS_DU.test(nu(vu.phrase))) && JUSTE_MOIS.test(s) && moisPasse(phrase, E); return cle && cle < E.courant ? revenusDe(cle, E) : null;
}
/** Une question attend (« je les range où ? »), et elle vient d'en poser une autre : « et 20 ? » suit la sienne, jamais la somme qui attend. depuis : quand la question a été posée. */
export const suitLaSienne = (phrase, vu, depuis) => !!vu && vu.quand >= (depuis || 0) && !!(lit(vu, "epargne") || lit(vu, "reste")?.achat) && ET_COMBIEN.test(nu(phrase)) && montants(phrase).length === 1;
