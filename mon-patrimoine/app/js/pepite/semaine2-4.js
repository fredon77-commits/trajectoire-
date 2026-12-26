// Deuxième semaine d'essais, lot 4 : un foyer à deux, plusieurs comptes. Des phrases de tous les jours lues de travers.
// aplanir(phrase) -> la même phrase, sans le mot qui gênait. lireSemaine4(phrase, E) -> { actions } | { question } | { reponse } | { redit }, ou null.
import { auj, moisNom } from "../etat.js";
import { eur } from "../ui.js";
import { nu } from "./mots.js";
import { montants } from "./nombres.js";
import { periodeDe, decalerJour, leDate } from "./periodes.js";
import { trouverLignes } from "./actions.js";
import { estPassee } from "../calculs/budget.js";

const A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), r = (t, f = "") => new RegExp(t, f), G = "(?<!\\p{L})", D = "(?!\\p{L})";
const mois = (E) => E?.mois?.[E.courant], passe = (y) => !!y.etat && estPassee(y);

/* --- la même phrase, sans le mot qui gênait --- */
const JAI = `${G}(?:j\\s*['’]?\\s*ai|on\\s+a|nous\\s+avons)`, FAIT = "(?:pay|r[ée]gl|achet|d[ée]pens|pris|fait|mis|command)";
const JOUR = "(?:avant[- ]?hier|hier|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?:\\s+(?:dernier|matin|midi|soir|après[- ]midi))?";
const LISSER = [
  [r(`^((?:(?:bonjour|coucou|bon|alors|et|aujourd\\s*['’]?\\s*hui|hier)[\\s,]+)*)nous\\s+avons\\s+(?=(?:\\p{L}+\\s+)?${FAIT})`, "iu"), "$1on a "],
  // « on a mis 500 de côté aujourd'hui » : aujourd'hui est déjà le jour noté
  [r(`^(?=.*${JAI}\\s(?:\\p{L}+\\s){0,2}(?:mis|[ée]pargn|[ée]conomis))(?=.*\\d)(?=.*${G}(?:de\\s+c[ôo]t[ée]|[ée]pargn[ée]|[ée]conomis[ée])${D})(.*?)[\\s,]*${G}aujourd\\s*['’]?\\s*hui${D}[\\s,]*(.*)$`, "iu"), "$1 $2"],
  // « avec le compte commun hier » : le jour se dit avant le compte, sinon il fait partie de son nom
  [r(`^(.*?\\d.*?)\\s+((?:avec|sur|depuis|par|via)\\s+(?:(?:le|la|mon|ma|notre|nos)\\s+)?(?:carte\\s+(?:du\\s+|de\\s+(?:la\\s+|mon\\s+)?)?)?(?:compte|carte|cb|commun|joint)(?:\\s+(?!hier|avant)[\\p{L}]+){0,4}?)[\\s,]+(${JOUR})\\s*[.!]*$`, "iu"), "$1 $3 $2"],
  // « il y en a eu pour 46,15 » : ce que ça a coûté
  [r(`^(?!.*${G}(?:mon|ma|mes|son|sa|ses|le|la|un|une)\\s+\\p{L}+\\s+(?:a|ont|avait)\\s)(.*?\\p{L}{3}.*?)[\\s,]+(?:et\\s+)?(?:il\\s+)?${G}y\\s*['’]?\\s*en\\s+(?:a\\s+eu|avait)\\s+pour\\s+(?=\\d)`, "iu"), "$1, ça m’a coûté "],
  [r(`^(?=.*${JAI}\\s+fait)(.*?)[\\s,]+(?:et\\s+)?j\\s*['’]?\\s*en\\s+ai\\s+eu\\s+pour\\s+(?=\\d)`, "iu"), "$1, ça m’a coûté "],
  // « j'ai également réglé », « j'ai enfin payé » : le mot entre les deux ne change rien
  [r(`(${JAI})\\s+[ée]galement${D}`, "iu"), "$1 aussi"], [r(`(${JAI})\\s+(?:ensuite|enfin|donc|juste)\\s+(?=${FAIT})`, "iu"), "$1 "],
];
// « on a un nouvel abonnement salle de sport 25 euros le 6 » : une charge de plus, pas une question sur les abonnements
const NOUVEL = r(`^\\s*(?:(?:bon|alors|et|bonjour|coucou|dis|voil[àa])[\\s,]+)*(?:(?:j\\s*['’]?\\s*ai|on\\s+a|nous\\s+avons|(?:il\\s+)?y\\s+a)\\s+)(?:aussi\\s+)?(?:une?\\s+)?(nouvel(?:le)?|nouveau)\\s+(abon+em\\p{L}*|abo|charge|pr[ée]l[èe]vement|forfait)${D}(.*)$`, "iu");
export function aplanir(phrase) {
  let p = String(phrase ?? ""); if (!p || p.length > 200 || /\?/.test(p) || !/\d/.test(p)) return phrase; const x = NOUVEL.exec(p);
  if (x && montants(p).length === 1 && !r(`${G}(?:combien|cb|cmb|trop|cher|normal|quel\\p{L}*)${D}`, "iu").test(p)) p = `${x[1]} ${x[2]}${x[3].replace(/\s+à\s+(?=\d)/i, " ")}`;
  for (const [t, y] of LISSER) p = p.replace(t, y); return p === String(phrase) ? phrase : p.replace(/\s+/g, " ").replace(/\s+,/g, ",").trim();
}
/** Dans une correction (corriger.js), sans accent : « au fait c'était 5,20 », « le coiffeur m'a pris 21 et non 19 ». */
export const corrige4 = (s) => s.replace(/^((?:(?:ah|euh|oh|mais|bon|oups|tiens|et) )*)au fait (?=(?:(?:le|la|les|l|mon|ma|mes) (?:[a-z]+ ){1,3})?(?:c etait|ca faisait) )/, "$1en fait ").replace(/^(?=(?:(?:ah|euh|oh|mais|bon|oups|pardon) )*(?:non|erreur|en fait|je me suis trompe)\b)(.*?) (?:(?:m|nous) (?:a|ont)|mon|a|ont) (?:pris|coute|demande|facture) (?=xm\dx)/, "$1 c etait ");

/* --- une charge annoncée comme passée --- */
const DEV = "(?:(?:bon|alors|et|ah|ca y est|voila|bonjour|dis|pepite|oui|tiens) )*", LE = "(?:(?:toutes )?(?:le|la|les|l|mon|ma|mes|notre|nos|ces) )?", ADV = "(?:bien |deja |enfin |aussi |egalement |toutes (?:les deux )?|tous (?:les deux )?|les deux )*", PART = "(?:passee?s?|prelevee?s?|debitee?s?|payee?s?|reglee?s?|tombee?s?|encaissee?s?|partie?s?)";
const NB = { deux: 2, trois: 3, quatre: 4, cinq: 5, 2: 2, 3: 3, 4: 4, 5: 5 }, N = "(?:(deux|trois|quatre|cinq|[2-5]) )?", NOM = "([a-z][a-z ]{2,28}?)", QUAND = "((?: (?:avant hier|hier|aujourd ?hui|ce matin|ce midi|ce soir|cet apres midi|cette nuit|cette semaine|la semaine derniere|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: dernier| matin| soir)?|il y a (?:un|deux|trois|quatre|cinq|\\d) jours?))?)(?: (?:sur (?:mon|le|notre) compte|merci|ca y est|voila))*";
const EST = r(`^${DEV}(?:(avant hier|hier|ce matin|cette nuit) )?${LE}${N}${NOM} (?:(?:est|sont|son) ${ADV}${PART}|(?:a|ont|on) ${ADV}ete ${ADV}${PART}|(?:vient|viennent) (?:juste |enfin )?(?:d etre ${PART}|de (?:passer|tomber)))${QUAND}$`), SEUL = r(`^${DEV}()${LE}${N}${NOM} ${PART}${QUAND}$`);
const ACTIF = r(`^${DEV}()(?:(?:on m|on nous|ils m|ils nous|la banque m|la banque nous) (?:a|ont) (?:bien |deja |enfin )*(?:preleve|debite)|(?:j ai|on a) (?:bien |deja |enfin )*(?:paye|regle)) ${LE}()${NOM}${QUAND}$`);
// « La mutuelle devrait être passée hier » : elle le suppose, elle ne l'a pas vue.
const DEVRAIT = r(`^${DEV}${LE}${NOM} (?:devrait|devraient|aurait du|auraient du|doit|devait) (?:deja |normalement )*(?:etre|avoir ete|s etre) (?:deja )?${PART}${QUAND}$`);
const VAGUE = /^(?:charges?(?: fixes?)?|factures?|prelevements?|depenses?|abonnements?|achats?|revenus?|salaires?|payes?|tout|toutes|tous|ca|elles?|ils?|on|je|courses)$/;
// Le jour dit, en clair : { du, au }. « La semaine dernière » en couvre plusieurs.
function jourDit(q) { const n = /il y a (\w+) jour/.exec(q); if (n) { const d = decalerJour(auj(), -({ un: 1 }[n[1]] || NB[n[1]] || +n[1] || 1)); return { du: d, au: d }; } return /cette nuit/.test(q) ? null : q.trim() ? periodeDe(q, auj()) : null; }
const enClair = (L) => (L.length < 2 ? L.join("") : `${L.slice(0, -1).join(", ")} et ${L.at(-1)}`);
/** « Les deux assurances sont passées », « la mutuelle a été prélevée avant-hier » : ce sont ces charges-là, et elles sont payées. */
function passees(phrase, s, E) {
  if (/\?|\d+[.,]\d|€/.test(phrase)) return null; const m = mois(E), z = DEVRAIT.exec(s), Z = z ? trouverLignes(z[1], m).filter((y) => y.sur && !y.x.fin) : [];
  if (Z.length === 1 && Z[0].l === "charges") return dit(passe(Z[0].x) ? `« ${Z[0].x.nom} » est déjà notée comme passée.` : `« ${Z[0].x.nom} » est encore à venir dans ton mois. Je ne la note pas sans être sûre : regarde ton compte, puis dis-moi « ${Z[0].x.nom} est passée ».`);
  const x = EST.exec(s) || ACTIF.exec(s) || SEUL.exec(s); if (!x || VAGUE.test(x[3]) || / (?:et|pas|plus|jamais|puis) | (?:pas|plus|jamais)$/.test(` ${x[3]}`)) return null;
  const quand = `${x[1] || ""}${x[4] || ""}`, n = NB[x[2]] || 0, actif = !EST.test(s); if (actif && !quand && !n && !/s$/.test(x[3])) return null;
  const sur = trouverLignes(x[3], m).filter((y) => y.sur && !y.x.fin), W = x[3].split(" ").map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)), T = m.charges.filter((c) => { const K = nu(c.nom).split(" ").map((w) => w.replace(/s$/, "")); return W.every((w) => K.includes(w)); });
  let L; if (n || (/s$/.test(x[3]) && T.length > 1)) {
    if (!T.length) return null; const mot = x[3].replace(/s$/, "");
    if (n && T.length !== n) { const libres = T.filter((c) => !passe(c)); if (!libres.length) return null; return { question: { texte: T.length === 1 ? `Je ne vois qu’une ligne de ce nom dans tes charges : « ${T[0].nom} ». Elle est passée ?` : `Je vois ${T.length} charges avec « ${mot} » : ${enClair(T.map((c) => c.nom))}. Laquelle est passée ?`, attend: null, choix: [...libres.slice(0, 6).map((c) => ({ texte: T.length === 1 ? "Oui, elle est passée" : c.nom, actions: [marque(c)] })), ...(T.length > 1 ? [{ texte: "Toutes", actions: libres.map((c) => marque(c)) }] : [{ texte: "Non", actions: [] }])] } }; }
    L = T.filter((c) => !passe(c)); if (!L.length) return dit(`C’est déjà noté : ${enClair(T.map((c) => c.nom))}, déjà passées.`);
  } else { if (sur.length !== 1 || sur[0].l !== "charges") return null; L = [sur[0].x]; }
  // Le jour dit tombe dans un mois d'avant : c'est ce mois-là qui compte, jamais celui d'à côté sans le dire.
  const P = jourDit(quand), cle = P?.au && P.du ? (P.du.slice(0, 7) === P.au.slice(0, 7) || L.every((c) => c.jour && `${P.au.slice(0, 7)}-${String(c.jour).padStart(2, "0")}` <= P.au) ? P.au.slice(0, 7) : P.du.slice(0, 7)) : E.courant;
  if (cle >= E.courant) return { actions: L.map((c) => marque(c)) }; const V = E.mois[cle] ? L.map((c) => E.mois[cle].charges.find((z) => nu(z.nom) === nu(c.nom))) : []; if (V.length && V.every((z) => z && z.montant !== null && !passe(z))) return { actions: V.map((z) => marque(z, cle)) };
  return { question: { texte: `C’était ${P.du === P.au ? leDate(P.du) : `en ${moisNom(cle)}`}, et là on est sur ${moisNom(E.courant)}. Je note ${enClair(L.map((c) => `« ${c.nom} »`))} comme déjà ${L.length > 1 ? "passées" : "passée"} en ${moisNom(E.courant)} ?`, attend: null, choix: [{ texte: `Oui, en ${moisNom(E.courant)}`, actions: L.map((c) => marque(c)) }, { texte: "Non, ne note rien", actions: [] }] } };
}
const marque = (c, cle) => A("ligne-passee", { liste: "charges", id: c.id, nom: c.nom, passee: true, ...(cle ? { mois: cle } : {}) });

/* --- « et si on arrêtait Netflix, on gagnerait combien par an ? » --- */
const STOP = "(?:arret|resili|supprim|enlev|coup|annul|stopp|vir)(?:e|es|ais|ait|ai|erais|erait|ions|ons)", GAGNE = "(?:gagn|econom|recuper|gard|epargn|rapport|fer|fai|serai|aur)[a-z]*", SI = `si (?:on|je|j|nous) ${STOP} (?:(?:le|la|les|l|mon|ma|mes|notre|nos) )?`, ANNEE = "(?: (?:par an|en un an|sur un an|a l annee|dans l annee|par mois))?", CA = "(?:on|je|j|ca|cela|nous)(?: (?:me|m|nous|en|y))?";
const ARRET = [r(`^${DEV}${SI}([a-z0-9][a-z0-9 +]*?)(?: (?:alors )?(?:${CA} ${GAGNE} (?:combien|quoi)|(?:combien|ca) (?:${CA} )?${GAGNE}(?: combien)?|combien)${ANNEE})?$`), r(`^${DEV}(?:${CA} ${GAGNE} combien|combien (?:est ce qu )?${CA} ${GAGNE}|combien (?:d argent )?${CA} ${GAGNE})${ANNEE} ${SI}([a-z0-9][a-z0-9 +]*?)${ANNEE}$`)];
function siArret(s, E) {
  const x = ARRET[0].exec(s) || ARRET[1].exec(s); if (!x || (!/\b(?:combien|quoi|ca (?:fer|fai))/.test(s) && !/\bsi \w+ (?:arret|resili|annul|stopp)/.test(s))) return null; const W = x[1].split(" ").filter((w) => w.length > 2);
  const L = trouverLignes(x[1], mois(E), ["charges", "depenses"]).filter((y) => y.sur && !y.x.fin && nu(y.x.nom).split(" ").some((w) => W.includes(w))); return L.length === 1 && (L[0].x.montant || L[0].x.budget) ? { redit: `si on arrête ${L[0].x.nom} on économise combien par an ?` } : null;
}

/** Une phrase entière, avec une seule lecture possible. */
export function lireSemaine4(phrase, E) { const s = nu(phrase); return !s || s.length > 120 || !mois(E) ? null : passees(phrase, s, E); }

/* --- la suite de la conversation --- */
const DATE = /\b(?:quand|quel jour|quels jours|quelle date|le combien)\b/, ET = /^(?:(?:ok|okay|bon|alors|merci|d accord|euh|ah|super) )*et (?:(?:pour|concernant) )?(?:(?:le|la|les|l|mon|ma|mes|notre|nos|celle de|celui de) )?([a-z][a-z0-9 ]{2,28}?)(?: (?:alors|stp|svp|du coup|c est quand|quand|c est quel jour|quel jour|c est le combien))*$/;
// « Quand passe la mutuelle ? », puis « et l'électricité ? » : la même question, sur une autre charge.
function etQuand(phrase, vu, E) {
  if (!vu || /\d/.test(phrase)) return null; const m = mois(E), x = ET.exec(nu(phrase)), v = nu(vu.phrase), a = vu.actions?.length === 1 && vu.actions[0].nom === "lire" && vu.actions[0].args.quoi === "charges" && !!vu.actions[0].args.nom; if (!x || VAGUE.test(x[1])) return null;
  if (!a && !(DATE.test(v) && m.charges.some((c) => nu(c.nom).split(" ").some((w) => w.length > 3 && v.split(" ").includes(w))))) return null;
  const S = trouverLignes(x[1], m, ["charges"]).filter((y) => y.sur).map((y) => y.x), L = S.length ? S : m.charges.filter((c) => nu(c.nom).split(" ").some((w) => w === x[1] || w === `${x[1]}s` || (x[1].length > 3 && w.startsWith(x[1])))); if (!L.length) return null;
  if (L.length === 1) return { actions: [A("lire", { quoi: "charges", nom: L[0].nom })] }; return dit(L.slice(0, 6).map((c) => `${c.nom} : ${eur(c.montant || 0, { clair: true })}${c.jour ? `, le ${c.jour === 1 ? "1er" : c.jour}` : ""}.`).join(" "));
}
// « Remettez les fleurs », juste après les avoir supprimées.
const REMETS = /^(?:(?:non|euh|ah|mais|oups|bon|pardon|finalement|en fait|erreur|zut|mince|je me suis tromp\w*|c etait une erreur|tu peux|peux tu|pouvez vous|vous pouvez|je veux|il faut) )*(?:remet(?:s|tez|tre)?|rajoute[rsz]?|rends|rendez|restaure[rz]?|recupere[rz]?)(?: (?:moi|nous))? (?:(?:le|la|les|l|mon|ma|mes) )?(?:depenses? (?:de |du |des |d )?(?:la |l )?)?([a-z][a-z ]{2,28}?)(?: (?:stp|svp|merci|s il te plait|s il vous plait|finalement|quand meme|en place))*$/, REGLAGE = /\b(?:voix|sons?|theme|sombre|clair|musique|mode|zero|tout|notifications?|mois|dans|sur|a)\b/;
function remets(phrase, E, D, attend) {
  if (attend || !D || D.recule || /\d/.test(phrase) || !D.noms?.length || !D.noms.every((n) => /-supprimer$/.test(n))) return null; const x = REMETS.exec(nu(phrase)); if (!x || REGLAGE.test(x[1]) || /^(?:les?|la|ca|cela)$/.test(x[1])) return null; const plat = (t) => nu(t).split(" ").filter((w) => w.length > 1).map((w) => w.replace(/[sx]$/, "")), K = plat(D.phrase), W = plat(x[1]);
  const la = W.length > 0 && W.every((w) => K.includes(w)); if (la) return { actions: [A("annuler")] }; if (!la && trouverLignes(x[1], mois(E)).some((y) => y.sur)) return null;
  return { question: { texte: `La dernière chose supprimée, c’est « ${D.phrase} ». Je la remets ?`, attend: null, choix: [{ texte: "Oui, remets-la", actions: [A("annuler")] }, { texte: "Non", actions: [] }] } };
}
/** vu : la dernière question répondue. D : la dernière chose notée. attend : une dépense attend encore une réponse, elle passe d'abord. */
export const suite4 = (phrase, vu, E, D, attend = false) => (mois(E) ? remets(phrase, E, D, attend) || etQuand(phrase, vu, E) : null);
/** « Courses 26 : déjà payé, ou prévu ? », puis « en fait c'était 25 les courses » : la somme corrigée est celle qui attend. x vient de lireCorrection. */
export function memeSujet(p, x) {
  const seule = p.actions?.length === 1 && p.actions[0].nom === "depense-noter" && p.question?.champ === "poste"; // « 19 € pour « Coiffeur », je les range où ? » : une dépense attend, une autre question aussi
  if (!x?.montant || !x.nom || x.prix || (p.actions?.length && !seule)) return false; const S = (seule ? [p.actions[0].args] : (p.question?.choix || []).map((c) => c.suite?.at(-1)?.args)).filter((a) => a?.montant > 0); if (!S.length) return false;
  const v = S[0].montant, K = S.flatMap((a) => nu(`${a.note || ""} ${a.nom || ""}`).split(" ")).map((w) => w.replace(/s$/, "")); return S.every((a) => a.montant === v) && (x.ancien === null || x.ancien === v) && nu(x.nom).split(" ").every((w) => K.includes(w.replace(/s$/, "")));
}

/* --- comparer deux périodes, quand l'appli est toute neuve --- */
/** B : la période d'avant. S : tout ce qui est sorti. Rend { stop } quand rien n'était encore noté à ces dates, { note } quand il manque le début. */
export function recul(B, S) {
  const J = S.map((o) => o.jour || `${o.cle}-01`).sort()[0]; if (!J || !B?.du) return {}; if (J > B.au) return { stop: `Je n’ai pas encore assez de recul pour comparer : ta première dépense notée ici est ${leDate(J).replace("le ", "du ")}. Redemande-moi dans quelques semaines.` };
  return J.slice(0, 7) === B.du.slice(0, 7) && J > decalerJour(B.du, 5) ? { note: ` Attention : ta première dépense notée ici est ${leDate(J).replace("le ", "du ")}, donc la comparaison n’est pas encore juste.` } : {};
}
