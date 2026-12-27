// Deuxième semaine d'essais, lot 6 : les charges, les revenus, les dépenses du mois et les questions « si… ».
// semaine6(phrase, E, { lecture, element, vu }) -> comme quotidien() : { reponse | question | actions | redit, apres }, ou null. lecture : les mots de la dernière réponse chiffrée. vu : la dernière question répondue.
// retouche(plan, phrase, E) -> ce qui remplace le plan juste avant de le montrer, ou null. Une date précise n'arrive qu'une fois.
import { bilanDe, moisReel, moisNom, auj, compteNom, parcours } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { decaler, estPassee, depense, leJour, marquer, prevuVu, somme } from "../calculs/budget.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverLignes, comptesLus, posteDe } from "./actions.js";
import { duJour } from "./lectures.js";
import { decalerJour } from "./periodes.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte, plus = {}) => ({ reponse: { texte, ...plus } }), r = (t) => new RegExp(t), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ""), sien = (x) => `« ${x.nom} »`, enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const lire = (quoi, args = {}) => ({ actions: [A("lire", { quoi, ...args })] }), choix = (texte, L) => ({ question: { texte, attend: null, choix: L } });
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], M12 = MOIS.join("|");
const DEB = "(?:(?:et|mais|bon|alors|ok|du coup|dis|pepite|euh|ah|enfin|ca y est|voila|super) )*", LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos|un|une|cet|cette|ce) )?", NOM = "([a-z0-9][a-z0-9 ]{1,34}?)", N = "(?:de |d )?\\d+(?: \\d{1,3})*(?: ?(?:euros?|e|balles))?", DATE = `(?:le |pour le )(\\d{1,2})(?:er)?(?: (${M12}|0?[1-9]|1[0-2]))?`;
const vaut = ({ l, x }) => (l === "depenses" ? x.budget : x.montant) || 0, sommes = (p) => montants(p).map((m) => m.centimes), mois = (E) => E?.mois?.[E.courant];
const finira = (v, si) => (v < 0 ? `il te manque${si ? "rait" : "ra"} ${eur(-v)}` : `il te reste${si ? "rait" : "ra"} ${eur(v)}`), finMois = (m) => `fin ${moisNom(m.cle)}`;
/** La ligne du mois qui porte ce nom, une seule. « EDF » trouve « Électricité ». */
function ligne(nom, E, listes) {
  const n = String(nom || "").replace(/^(?:(?:le|la|les|l|mon|ma|mes|notre|nos|un|une|de|du|des|d|au|aux|a) )+/, "").trim(); if (n.length < 2) return null; const de = (t) => { const T = trouverLignes(t, mois(E), listes).filter((y) => !y.x.fin), S = T.filter((y) => y.sur); return S.length ? S : T; };
  let L = de(n); if (!L.length) { const k = reconnaitre(n, "charges"); if (k?.exact) L = [k.nom, k.parent].filter(Boolean).map(de).find((T) => T.length) || []; if (k?.exact && !L.length) L = (listes || ["charges"]).flatMap((l) => mois(E)[l].filter((x) => reconnaitre(x.nom, "charges")?.parent === k.nom).map((x) => ({ l, x }))); } return L.length === 1 ? L[0] : null;
}
/** Les lignes citées quelque part dans un bout de phrase, dans l'ordre. */
const PETIT = /^(?:le|la|les|l|mon|ma|mes|un|une|de|du|des|d|et|ou|a|au|aux|en|il|je|on|me|m|j|ai|pas|plus|sans|reste|combien|encore|toujours|mois|ce|ci|si|paye|paie|payer|passe|arrive|facture|argent|compte|tout|fin|lui|elle|eux|ca|autres?|depenses?)$/;
function citees(s, E, listes) {
  const W = s.split(" ").slice(0, 24), L = []; for (let i = 0; i < W.length; i++) for (let n = Math.min(4, W.length - i); n; n--) { const T = W.slice(i, i + n); if (PETIT.test(T[0]) || PETIT.test(T.at(-1)) || (n === 1 && T[0].length < 3)) continue; const Y = trouverLignes(T.join(" "), mois(E), listes).filter((y) => y.sur && !y.x.fin); if (Y.length === 1) { if (!L.some((z) => z.x === Y[0].x)) L.push(Y[0]); i += n - 1; break; } } return L;
}

/* --- « il me reste combien sans lui ? » --- */
const DEMANDE = /\b(?:reste\w*|combien|cb|cmb|j aurai\w*|je (?:finis|fais)|ca (?:donne|fait|passe))\b/, SANSLUI = /\bsans (lui|elles?|eux|ca|cela)\b/;
function sansLui(s, E, { lecture, element, vu }) {
  const x = SANSLUI.exec(s); if (!x || /\bcombien de (?:temps|jours?|semaines?|mois|fois)\b/.test(s) || !(DEMANDE.test(s.replace(x[0], " ")) || r(`^${DEB}sans (?:lui|elles?|eux)(?: alors)?$`).test(s))) return null; const F = ["revenus", "charges", "depenses"], avant = citees(s.slice(0, x.index), E, F);
  const deLigne = (id) => F.flatMap((l) => mois(E)[l].filter((y) => y.id === id).map((y) => ({ l, x: y }))), dites = [].concat(lecture?.sans || lecture?.nom || []).flatMap((n) => { const y = ligne(nu(n), E, F); return y ? [y] : []; });
  let L = avant.length ? avant : dites.length ? dites : element?.type === "ligne" && element.id ? deLigne(element.id) : vu?.phrase ? citees(nu(vu.phrase), E, F) : []; if (/^(?:lui|elle)$/.test(x[1])) L = L.slice(-1);
  return L.length ? lire("reste", { sans: L.length === 1 ? L[0].x.nom : L.map((y) => y.x.nom) }) : dit("Je ne sais pas de quelle ligne tu parles. Redis-le-moi avec son nom, par exemple « il me reste combien sans mon salaire ? ».");
}

/* --- « si je vais pas au resto, il me reste combien ? » --- */
const FINQ = "(?: (?:du coup|en tout|de plus|en plus|par mois|par an|sur un an|a la fin(?: du mois)?|en fin de mois|fin du mois|fin de mois|ce mois(?: ci)?|chaque mois))*", QUOI = `(?:il (?:me |nous )?rest\\w*(?: (?:combien|cb|quoi))?|(?:combien|cb|cmb)(?: (?:est ce qu ?)?(?:il |j |je |on |ca )?(?:me |m |nous )?(?:rest\\w*|ai|aurai\\w*|aura|gagne\\w*|economis\\w*|recuper\\w*|fai\\w*|fera\\w*))?|ca (?:me |nous )?(?:fait|fera\\w*|donne\\w*|change\\w*|libere)(?: (?:combien|quoi))?|j aurai\\w* (?:combien|quoi)|je (?:finis|finirais?|termine)(?: le mois)?(?: a)?(?: (?:combien|comment))?|(?:je |j |on )(?:gagne\\w*|economis\\w*|recuper\\w*)(?: (?:combien|quoi))?)${FINQ}`, QUAND = "(?: (?:ce mois(?: ci)?|du mois|jusqu a la fin(?: du mois)?|du tout|cette semaine|le mois prochain))*";
const DU = "(?:(?:au|aux|a|de|d|du|des|en|dans|chez|le|la|les|l|mon|ma|mes|un|une|faire|aller|prendre|mettre|acheter) )*", FAIRE = "(?:(?:y |me |m )?(?:vais|va|vas|allais|fais|fait|faisais|mets?|met|mettais|prends?|prend|achete|depense|mange|bois|fume|sors|utilise|commande))";
const SIPAS = r(`^${DEB}(?:si|imagine(?: que)?|meme si) (?:je|j|on) (?:n |ne )?(?:${FAIRE} (?:pas|plus|rien|aucune?|jamais|zero)|evite\\w*|saute|zappe|(?:me |m )?(?:passe|prive)) ${DU}${NOM}${QUAND}(?: (${QUOI}))?$`), SANSFAIRE = r(`^${DEB}(?:(${QUOI}) )?(?:sans|si je (?:ne )?(?:refais|reprends) (?:pas|plus)) (?:aller|faire|mettre|prendre|acheter|depenser) ${DU}${NOM}${QUAND}(?: (${QUOI}))?$`), DEVANT = r(`^${DEB}(${QUOI}) si (?:je|j|on) (?:n |ne )?(?:${FAIRE} (?:pas|plus|rien|aucune?|jamais)|evite\\w*|saute|(?:me |m )?(?:passe|prive)) ${DU}${NOM}${QUAND}$`);
function sansPoste(s, phrase, E) {
  const m = mois(E), x = SIPAS.exec(s), y = !x && SANSFAIRE.exec(s), z = !x && !y && DEVANT.exec(s), nom = x ? x[1] : y ? y[2] : z ? z[2] : null; if (!nom || montants(phrase).length || /^(?:souvent|encore|beaucoup|tard|loin|vite)\b/.test(nom) || !m?.genere || m.cle < moisReel()) return null; if (!(x ? x[2] : y ? y[1] || y[3] : z) && !/\?/.test(phrase) && !/^(?:(?:mais|alors|bon) )*et si\b/.test(s)) return null;
  const T = ligne(nom, E, ["depenses"]), p = T ? null : posteDe(nom, m, E), d = T?.x || (p?.d && !p.d.fin ? p.d : null), k = !d && reconnaitre(nom, "depenses"); if (!d) return k?.exact ? dit(`Je n’ai pas de budget « ${k.nom} » dans ton mois, alors ça ne change pas mon calcul. ${cap(finMois(m))}, ${finira(bilanDe(m).finApres)}.`) : null;
  const reste = Math.max(0, (d.budget || 0) - depense(d)), tete = T || nu(d.nom) === nu(nom) || reconnaitre(nom, "depenses")?.nom === d.nom ? "" : `« ${propre(nom)} » n’est pas à part : ça compte dans ${sien(d)}.`;
  if (!reste) return dit(`${tete ? `${tete} ` : ""}${d.budget ? `Ton budget ${sien(d)} est déjà utilisé en entier` : `Rien n’est prévu pour ${sien(d)}`} ce mois-ci : ne plus rien y dépenser ne change pas mon calcul. ${cap(finMois(m))}, ${finira(bilanDe(m).finApres)}.`);
  return { ...lire("reste", { sans: d.nom }), ...(tete ? { apres: tete } : {}) };
}

/* --- « si j'arrête Basic Fit, je gagne combien ? » --- */
const COUPE = "(?:me (?:desabonn\\w*|desinscri\\w*|debarrass\\w*)|laisse tomber|(?:arr?et|resili|supprim|annul|stopp|coup|enlev|enleve|retir|lach|quitt|suspend|vir)(?!ement)[a-z]*)", CONTRAT = `(?:(?:de|d|du|des|a) )?(?:(?:payer|prendre) )?${LE}(?:(?:abonnements?|abo|contrat|forfait|budget|poste) )?(?:(?:a|au|aux|de|d|du|des|chez|pour) )?${LE}`, GAGNE = "(?:gagne\\w*|economis\\w*|recuper\\w*|libere\\w*|ai (?:en|de) plus|aurai\\w* (?:en|de) plus|garde\\w*)";
const SIARRET = r(`^${DEB}(?:(?:si|imagine(?: que)?|une fois que) (?:je|j|on) ${COUPE}|(?:en|avec) (?:arr?etant|resiliant|supprimant|coupant|enlevant|stoppant)) ${CONTRAT}${NOM}${QUAND}(?: (${QUOI}))?$`), ARRETNU = r(`^${DEB}(?:je|j|on) ${COUPE} ${CONTRAT}${NOM} ((?:je |j |on )(?:gagne\\w*|economis\\w*|recuper\\w*) (?:combien|quoi)${FINQ})$`), SANSNOM = r(`^${DEB}sans ${CONTRAT}${NOM} ((?:je |j |on )(?:gagne\\w*|economis\\w*|recuper\\w*) (?:combien|quoi)${FINQ})$`);
const COMBIENSI = r(`^${DEB}(?:ca (?:me |nous )?(?:fait|fera\\w*|donne|change|libere) (?:combien|quoi)|(?:combien|cb|cmb) (?:est ce que )?(?:ca (?:me |nous )?(?:fait|fera\\w*|donne|libere)|(?:je |j |on )?${GAGNE})|(?:je |j |on )${GAGNE} (?:combien|quoi))${FINQ} (?:(?:si|quand) (?:je|j|on) ${COUPE}|sans|en (?:arr?etant|resiliant|supprimant|coupant|enlevant|stoppant)) ${CONTRAT}${NOM}${QUAND}${FINQ}$`);
function siArret(s, phrase, E) {
  const m = mois(E), x = SIARRET.exec(s), y = !x && (ARRETNU.exec(s) || SANSNOM.exec(s)), z = !x && !y && COMBIENSI.exec(s), nom = x?.[1] || y?.[1] || z?.[1]; if (!nom || !m || montants(phrase).length) return null; if (x && !x[2] && !/\?/.test(phrase) && !/^(?:(?:mais|alors|bon) )*et si\b/.test(s)) return null;
  const entier = ligne(nom, E, ["charges", "depenses"]), dits = entier ? [nom] : nom.split(/ (?:et|ou) /), L = entier ? [entier] : dits.map((n) => ligne(n, E, ["charges", "depenses"]));
  if (L.some((t) => !t)) { const k = dits.length === 1 && reconnaitre(nom, "charges"); return k?.exact && !ligne(nom, E, ["revenus"]) ? dit(`« ${k.nom} » n’est pas dans tes charges du mois, alors je ne connais pas son prix. Ajoute-la si tu la paies, et je te ferai le calcul.`) : null; }
  const S = L.filter((t) => vaut(t) > 0); if (!S.length) return dit(`${enListe(L.map((t) => sien(t.x)))} : je n’ai pas de montant, alors je ne peux pas faire le calcul.`);
  const chaque = S.filter((t) => !t.x.unefois), v = somme(chaque, vaut), une = S.filter((t) => t.x.unefois), noms = enListe(S.map((t) => sien(t.x))), T = [v ? `Sans ${enListe(chaque.map((t) => sien(t.x)))}, c’est ${eur(v)} de plus par mois, soit ${eur(12 * v)} sur un an.` : "", une.length ? `${enListe(une.map((t) => sien(t.x)))}, ${eur(somme(une, vaut))}, n’est prévu que ce mois-ci.` : ""];
  if (m.genere && m.cle >= moisReel()) { const la = S.filter((t) => t.l === "depenses" || !estPassee(t.x)), gain = somme(la, (t) => (t.l === "depenses" ? Math.max(0, vaut(t) - depense(t.x)) : vaut(t))), f = bilanDe(m).finApres; T.push(gain ? `${cap(finMois(m))}, ${finira(f + gain, true)}, au lieu de ${f < 0 ? "− " : ""}${eur(Math.abs(f))}.` : `Ce mois-ci, c’est déjà payé : ça compte à partir de ${moisNom(decaler(m.cle, 1))}.`); }
  return dit([...T, `Je n’ai rien changé. Quand ce sera fait, dis-moi « supprime ${S.length === 1 ? S[0].x.nom : enListe(S.map((t) => t.x.nom))} ».`].filter(Boolean).join(" "));
}

/* --- « et après Studio bleu ? » --- */
const APRES = r(`^${DEB}(?:apres|une fois|quand(?! est ce)(?=.* (?:paie|paye|paiera|sera|aura)\\b)|avec) (?:que )?(?:(?:la|le|l|ma|mon) )?(?:(?:facture|paiement|virement|argent|arrivee) (?:de|d|du) )?${LE}${NOM}(?: (?:est|sera|m aura|aura|a|m a|paiera|paie|paye) ?(?:arrivee?|payee?|tombee?|passee?|la|verse)?)?(?: (?:combien|je peux(?: mettre)? combien(?: de cote)?|ca (?:fait|donne) (?:combien|quoi)))?$`), COTE = /\b(?:de cote|epargn\w*|economis\w*)\b/;
/** Où en est une ligne : « 1 450 €, le 20, à venir ». */
const ou = ({ l, x }) => (l === "depenses" ? `${eur(prevuVu(x))} prévus, ${eur(Math.max(0, (x.budget || 0) - depense(x)))} encore disponibles` : `${eur(x.montant || 0)}${x.jour ? `, ${leJour(x.jour)}` : ""}, ${estPassee(x) ? (l === "revenus" ? "déjà arrivé" : "déjà passé") : l === "revenus" ? "à venir" : "pas encore passé"}`);
function apresLui(s, phrase, E, { lecture, vu }) {
  const x = APRES.exec(s), m = mois(E); if (!x || !m?.genere || montants(phrase).length) return null; const y = ligne(x[1], E, ["revenus", "charges"]); if (!y || !vaut(y)) return null; const b = bilanDe(m), la = estPassee(y.x), fin = `${cap(finMois(m))}, ${finira(b.finApres)}.`;
  if (m.cle >= moisReel() && lecture && ["soldes", "solde-jour"].includes(lecture.quoi) && !la && m.comptes.every((c) => Number.isFinite(c.solde))) { const t = somme(m.comptes, (c) => duJour(m).V[c.id]) + (y.l === "revenus" ? 1 : -1) * vaut(y); return dit(`Une fois ${sien(y.x)} ${y.l === "revenus" ? "arrivé" : "passé"}, ${eur(vaut(y))}, il y aurait ${eur(t)} sur ${m.comptes.length > 1 ? "tes comptes" : "ton compte"}, si rien d’autre ne bouge.`); }
  if (y.l === "revenus" && parcours() !== "budget" && m.cle >= moisReel() && m.matelas !== null && !b.gel && (lecture?.quoi === "epargne" || COTE.test(nu(vu?.phrase || "")))) {
    if (la) return dit(`${sien(y.x)}, ${eur(vaut(y))}, est déjà arrivé : c’est compté. ${b.maintenant ? `Tu peux mettre ${eur(b.maintenant)} de côté, en gardant ton matelas de ${eur(b.matelas)}.` : "Pour l’instant, il n’y a rien à mettre de côté."}`);
    const b2 = bilanDe({ ...m, revenus: m.revenus.map((z) => (z === y.x ? marquer(m, z, true) : z)) }), v = b2.maintenant || 0; if (v && v === b.maintenant) return dit(`${sien(y.x)}, ${eur(vaut(y))}${y.x.jour ? `, ${leJour(y.x.jour)}` : ""}, est déjà compté dans mon calcul. Avant ou après son arrivée, tu peux mettre ${eur(v)} de côté, en gardant ton matelas de ${eur(b.matelas)}.`);
    return dit(`Une fois ${sien(y.x)} arrivé, ${eur(vaut(y))}${y.x.jour ? `, ${leJour(y.x.jour)}` : ""}, ${v ? `tu pourras mettre ${eur(v)} de côté, en gardant ton matelas de ${eur(b.matelas)}. C’est le total, pas une somme en plus.` : `il n’y aura toujours rien à mettre de côté : on garde ton matelas de ${eur(b.matelas)}.`}`);
  }
  return dit(`${sien(y.x)} : ${ou(y)}. C’est ${la ? "déjà compté" : "compté dans ta fin de mois"}. ${fin}`);
}

/* --- « j'ai payé combien le 6 janvier ? », « il manque combien sur le perso ? » --- */
const JOURS = `(?:(?:le |du )?\\d{1,2}(?:er)?(?: (?:${M12}))?|hier|avant hier|aujourd hui|ce matin|ce week end|le week end dernier|cette semaine|la semaine derniere|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: dernier)?)`, PAYEQUAND = r(`^${DEB}(?:(?:j ai|jai|j|g|on a) (?:pay|regl)\\w* (?:combien|cb|cmb|quoi)|(?:combien|cb|cmb) (?:est ce que? )?(?:j ai|jai|ai je|on a) (?:pay|regl)\\w*)(?: (?:en tout|au total|d argent))* ${JOURS}(?: en tout)?$`);
const payeQuand = (s, phrase) => (PAYEQUAND.test(s) ? { redit: phrase.replace(/(?<!\p{L})(?:pay|r[ée]gl)\p{L}*/iu, "dépensé") } : null);
// « Combien en courses le 5 ? » : le 5 de ce mois-ci, ou du mois d'avant si ce jour n'est pas encore venu.
const ENLE = r(`^${DEB}(?=.*\\b(?:combien|cb|cmb)\\b).*\\b(?:en|chez|au|aux|dans) [a-z][a-z ]{2,30} le (\\d{1,2})$`);
function enLe(s, phrase, E) { const x = ENLE.exec(s), j = +x?.[1]; if (!x || !j || j > 31 || E.courant !== moisReel()) return null; const c = j > +auj().slice(8) ? decaler(moisReel(), -1) : moisReel(); return { redit: `${phrase.replace(/[\s?!.]+$/, "")} ${moisNom(c)} ?` }; }
const MANQUE = r(`^${DEB}(?:(?:il |ca )?(?:me |va me |va |nous )?manqu\\w* (?:combien|cb|cmb|quoi)|(?:combien|cb|cmb) (?:(?:est ce qu ?)?il |ca )?(?:me |va me |va |nous )?manqu\\w*)(?: d argent)? (?:sur|dans|pour) ${LE}(?:compte )?${NOM}(?: (?:a la fin(?: du mois| de (?:${M12}))?|en fin de mois|fin du mois|fin de mois|fin (?:${M12})|ce mois(?: ci)?|pour (?:finir|boucler)(?: le mois)?))*$`);
function manqueSur(s, E) { const x = MANQUE.exec(s), m = mois(E); if (!x || !m || m.comptes.length < 2) return null; const L = comptesLus(x[1], m, E); return L.length === 1 && (nu(L[0].nom) === x[1] || !ligne(x[1], E, ["charges", "depenses", "revenus"])) ? lire("compte-fin", { nom: L[0].id }) : null; }

/* --- « Studio bleu me paie le 20 » --- */
const PAIE = "(?:paie|paye|paiera|payera|payer|regle|reglera|regler|verse|versera|verser|vire|virera|virer|rembourse|remboursera|rembourser)", LEPAIE = r(`^${DEB}${LE}${NOM} (?:(?:va|doit|devrait) )?(?:me |nous |m )?${PAIE}(?: (?:ma|la|sa) facture)?(?: que| seulement)? ${DATE}$`), LAFACTURE = r(`^${DEB}(?:(?:la|ma|le|l) )?(?:facture|paiement|virement|argent|reglement) (?:de |du |d )${LE}${NOM} (?:(?:va|doit|devrait) )?(?:arrive\\w*|tombe\\w*|rentre\\w*|sera (?:payee?|reglee?|versee?|la)|est (?:payee?|prevue?|attendue?)) ${DATE}$`), JESERAI = r(`^${DEB}(?:je (?:serai|serais|suis|vais etre)|on (?:sera|est|va etre)) (?:paye|regle)e?s? par ${LE}${NOM} ${DATE}$`);
const QUANDPAIE = r(`^${DEB}(?:(?:quand|c est quand|quel jour)(?: est ce que?)? (?:${LE}${NOM}) (?:(?:va|doit) )?(?:me |nous )?${PAIE}|${LE}([a-z0-9][a-z0-9 ]{1,34}?) (?:(?:va|doit) )?(?:me |nous )?${PAIE} (?:quand|quel jour|a quelle date))$`);
const APAYE = r(`^${DEB}${LE}${NOM} (?:(?:(?:m |nous )?(?:a|ont)|ma) (?:bien |enfin |deja )?(?:paye|payee|payer|regle|verse|vire)|est (?:bien |enfin |deja )?(?:arrive|tombe)e?) ${DATE}$`);
function paiera(s, phrase, E) {
  const q = QUANDPAIE.exec(s), z = q && ligne(q[1] || q[2], E, ["revenus"]); if (z && vaut(z)) return dit(`${sien(z.x)} : ${ou(z)}.${z.x.jour || estPassee(z.x) ? "" : ` Je n’ai pas le jour. Tu peux me dire « ${z.x.nom} paie le 20 ».`}`);
  const f = /\?/.test(phrase) ? null : APAYE.exec(s), w = f && ligne(f[1], E, ["revenus"]), ce = mois(E); if (w && vaut(w) && !estPassee(w.x) && +f[2] > 0 && +f[2] <= (ce.cle === moisReel() ? +auj().slice(8) : 0) && (!f[3] || (MOIS.indexOf(f[3]) + 1 || +f[3]) === +ce.cle.slice(5))) return { actions: [A("ligne-mettre", { liste: "revenus", id: w.x.id, nom: w.x.nom, jour: +f[2], passee: true })] };
  const x = LEPAIE.exec(s) || LAFACTURE.exec(s) || JESERAI.exec(s), y = x && ligne(x[1], E, ["revenus"]); if (!y || /^(?:je|j|on|il|elle|ils|tu)\b| (?:m a|ma|a|ont|pas|plus)$/.test(x[1])) return null; if (/\?/.test(phrase)) return dit(`${sien(y.x)} : ${ou(y)}.`); const m = mois(E), jour = +x[2], dite = x[3] && (MOIS.indexOf(x[3]) + 1 || +x[3]), ici = +m.cle.slice(5); if (!(jour > 0 && jour < 32) || !vaut(y)) return null;
  if (dite && dite !== ici) return { redit: `${y.x.nom} arrive le ${jour} ${moisNom(`${m.cle.slice(0, 5)}${String(dite).padStart(2, "0")}`)}` };
  if (estPassee(y.x)) return dit(`${sien(y.x)}, ${eur(vaut(y))}, est déjà noté comme arrivé : je n’ai rien changé.`); const base = { liste: "revenus", id: y.x.id, nom: y.x.nom };
  if (m.cle === moisReel() && jour < +auj().slice(8)) return choix(`Le ${jour === 1 ? "1er" : jour} ${moisNom(m.cle)} est déjà passé. ${sien(y.x)}, ${eur(vaut(y))}, c’est arrivé ?`, [{ texte: "Oui, c’est arrivé", actions: [A("ligne-passee", { ...base, passee: true })] }, { texte: "Non, je l’attends encore", actions: [A("ligne-mettre", { ...base, jour, passee: false })] }]);
  return { actions: [A("ligne-mettre", { ...base, jour, passee: false })] };
}
// « Studio bleu vient de payer, 1400 au lieu de 1450 » : le nouveau montant, et c'est arrivé.
const VERSE = "(?:pay\\w*|regl\\w*|vers\\w*|vir\\w*|envoy\\w*|rembours\\w*)", RECU = r(`^${DEB}(?:(?:la|ma|le|l) (?:facture|paiement|virement) (?:de |du |d ))?${LE}${NOM} (?:(?:vient|viennent) (?:enfin |juste )?(?:de |d )(?:me |nous |m )?(?:${VERSE}|arriver|tomber)|(?:(?:me |m |nous )?(?:a|ont)|ma) (?:enfin |bien |deja |finalement )?${VERSE}|est (?:enfin |bien |deja )?(?:arrive|tombe|rentre)\\w*)(?: (?:ma|la|sa) facture)?(?: mais)?(?: (?:que|seulement|juste|avec))? ${N} (?:au lieu|a la place|et pas|pas|et non(?: pas)?)(?: (?:de|des|d))?(?: les)? ${N}$`);
function recuAuLieu(s, phrase, E) { const x = RECU.exec(s), M = sommes(phrase), y = x && M.length === 2 && !/\?/.test(phrase) ? ligne(x[1], E, ["revenus"]) : null; return y ? { actions: [A("ligne-mettre", { liste: "revenus", id: y.x.id, nom: y.x.nom, montant: M[0], passee: true })] } : null; }

/* --- un acompte : une avance sur la paye, jamais un revenu de plus chaque mois --- */
const PATRON = "(?:mon |ma |le |la |l )?(?:patron(?:ne)?|boss|employeur|chef|cheffe|boite|boulot|travail|agence|interim|entreprise)", EUUN = `(?:(?:j ai|jai|j|g|on a) (?:deja |bien |enfin )?(?:eu|recu|touche\\w*|pris|obtenu)|(?:on|${PATRON}) (?:m a|nous a|ma) (?:donne|verse|vire|file|fait|paye|accorde|avance)\\w*)`, SURPAYE = "(?: (?:sur|de|d|pour) (?:ma |mon |la |le |notre )?(?:paye|paie|salaire|mois))", TEMPS = "(?: (?:hier|ce matin|aujourd hui|ce mois(?: ci)?|cette semaine|la semaine derniere|en liquide|par virement|en especes))*";
const ACOMPTE = r(`^${DEB}(?:(?:hier|ce matin|aujourd hui) )?${EUUN} (?:(?:un |mon |une )?(acompte|avance) ${N}|${N} (?:d |de )(acompte|avance))(${SURPAYE})?${TEMPS}$`);
function acompte(s, phrase, E) {
  const x = ACOMPTE.exec(s), M = sommes(phrase), m = mois(E); if (!x || M.length !== 1 || !(M[0] > 0) || /\?/.test(phrase)) return null; if ((x[1] || x[2]) === "avance" && !x[3] && !r(PATRON.replace("?:mon", "?:mon")).test(s.replace(/^.*?\b(?=(?:mon|ma|le|la|l) )/, ""))) return null;
  const v = M[0], neuf = A("ligne-mettre", { liste: "revenus", nom: "Acompte", montant: v, passee: true, unefois: true, nouveau: true, libre: true }), deja = m.revenus.find((y) => /^acompte\b/.test(nu(y.nom)) && y.montant > 0);
  if (deja?.montant === v) return dit(`${sien(deja)}, ${eur(v)}, est déjà noté. Je ne l’ajoute pas une deuxième fois.`);
  const P = trouverLignes("paye", m, ["revenus"]).filter((y) => !y.x.unefois && y.x.montant > v), S = P.filter((y) => !estPassee(y.x)), baisse = (y) => A("ligne-mettre", { liste: "revenus", id: y.x.id, nom: y.x.nom, montant: y.x.montant - v, unefois: true, sur: true });
  if (!S.length) return { actions: [neuf], apres: "Un acompte, c’est une avance sur ta paye. Je le compte pour ce mois-ci seulement. Ta prochaine paye sera plus basse d’autant : pense à la changer quand tu connais la somme." };
  const texte = `Un acompte, c’est une avance sur ta paye : tu en toucheras moins après. Je note ${eur(v)} d’acompte${deja ? ` en plus des ${eur(deja.montant)} déjà notés` : ""}, pour ce mois-ci seulement.`;
  return choix(`${texte} ${S.length > 1 ? "C’est sur quelle paye ?" : `Et je baisse ${sien(S[0].x)}, de ${eur(S[0].x.montant)} à ${eur(S[0].x.montant - v)}, ce mois-ci ?`}`, [...S.slice(0, 4).map((y) => ({ texte: `${S.length > 1 ? y.x.nom : "Oui, ma paye"} à ${eur(y.x.montant - v)}`, actions: [neuf, baisse(y)] })), { texte: S.length > 1 ? "Ne change aucune paye" : `Non, ma paye reste à ${eur(S[0].x.montant)}`, actions: [neuf] }]);
}

/* --- « spotify, canal et eau sont passés », « coche l'électricité » --- */
const PASSEE = "(?:pass[ée]e?s?|pr[ée]lev[ée]e?s?|d[ée]bit[ée]e?s?|pay[ée]e?s?|r[ée]gl[ée]e?s?|partie?s?|sortie?s?|coch[ée]e?s?|tomb[ée]e?s?|arriv[ée]e?s?)", SONT = new RegExp(`^(.+?)\\s+(?:(?:ne\\s+|n['’]\\s*)?(?:sont|est|ont\\s+[ée]t[ée])(\\s+pas(?:\\s+encore)?)?)(?:\\s+(?:d[ée]j[àa]|bien|enfin|tous|toutes|encore))*\\s+${PASSEE}(?:\\s+(?:hier|aujourd['’ ]?hui|ce\\s+matin|cette\\s+nuit|ce\\s+mois(?:[- ]ci)?))?[\\s.!]*$`, "iu"), COCHE = /^\s*(?:(?:tu\s+peux|peux[- ]tu|stp|svp|pépite|pepite|et|je\s+veux|merci\s+de)[\s,]+)*(d[ée])?coch(?:e|er|ez|es)(?:[- ]moi)?\s+(.+?)(?:\s+(?:stp|svp|merci|s['’ ]?il\s+te\s+pla[iî]t))*[\s.!?]*$/iu;
const VERBAL = new RegExp(`\\s+(?:sont|est|ont\\s+[ée]t[ée]|a\\s+[ée]t[ée])(?:\\s+(?:d[ée]j[àa]|bien|enfin))*\\s+${PASSEE}$`, "iu"); // « le crédit est passé et le loyer est passé »
function plusieurs(phrase, E) {
  if (/\d+\s*(?:€|euros?)|(?<!\p{L})(?:sauf|mais|à part|a part|hormis|aussi|tout|toutes|tous)(?!\p{L})/iu.test(phrase)) return null; const c = COCHE.exec(phrase), x = !c && !/\?/.test(phrase) && SONT.exec(phrase); if (!c && !x) return null; const m = mois(E), oui = c ? !c[1] : !x[2];
  const brut = (c ? c[2] : x[1]).replace(/^(?:(?:et|bon|alors|ça y est|ca y est|voilà|voila|ok)[\s,]+)+/iu, "").split(/\s*,\s*(?:et\s+)?|\s+(?:et|puis|ainsi que)\s+|\s*\+\s*/iu).map((t) => t.replace(VERBAL, "").trim()).filter(Boolean); if (!brut.length || (!c && brut.length < 2) || brut.length > 15) return null;
  const F = ["charges", "revenus"], L = [], perdus = [], plan = (m.plan?.lignes || []).map((l) => nu(l.nom)); for (let i = 0; i < brut.length; i++) { const deux = brut[i + 1] && trouverLignes(`${brut[i]} et ${brut[i + 1]}`, m, F).find((y) => nu(y.x.nom) === nu(`${brut[i]} et ${brut[i + 1]}`)), y = deux || ligne(nu(brut[i]), E, F); if (deux) i++; if (y) { if (!L.some((z) => z.x === y.x)) L.push(y); } else perdus.push(brut[i]); }
  if (!L.length || (c && [...L.map((y) => nu(y.x.nom)), ...perdus.map(nu)].some((n) => plan.includes(n)))) return null; const nets = perdus.map((n) => propre(n.replace(/^(?:l['’]|(?:le|la|les|mon|ma|mes)\s+)/iu, ""))); if (nets.some((n) => n.split(" ").length > 4)) return null;
  const change = L.filter((y) => vaut(y) && estPassee(y.x) !== oui), manque = nets.length ? `Je ne trouve pas ${enListe(nets.map((n) => `« ${n} »`))} dans ton mois : je n’y touche pas.` : ""; if (!change.length) return dit(`${enListe(L.map((y) => sien(y.x)))} : c’est déjà noté comme ça, je ne change rien.${manque ? ` ${manque}` : ""}`);
  return { actions: change.map((y) => A("ligne-passee", { liste: y.l, id: y.x.id, nom: y.x.nom, passee: oui })), ...(manque ? { apres: manque } : {}) };
}
// « Le loyer est passé ? » : ce qui est noté, et la question pour le noter.
const PASSEELE = r(`^${DEB}(?:il|elle|c) est (?:bien |deja )?(?:passee?|prelevee?|parti|sortie?) ${LE}${NOM}$`);
const ESTPASSEE = r(`^${DEB}(?:est ce que? )?${LE}${NOM} (?:est|sont|a ete|ont ete)(?: t)?(?: ?(?:il|elle|ils|elles))? ?(?:deja |bien )?(?:passee?s?|prelevee?s?|debitee?s?|partie?s?|sortie?s?|cochee?s?|payee?s?|reglee?s?)$`);
function passee(s, phrase, E) {
  const x = /\?/.test(phrase) && (ESTPASSEE.exec(s) || PASSEELE.exec(s)), y = x && ligne(x[1], E, ["charges"]), m = mois(E); if (!y || !m.genere || !vaut(y) || trouverLignes(x[1], m, ["revenus"]).length) return null; const base = `${sien(y.x)}, ${eur(vaut(y))}`; if (estPassee(y.x)) return dit(`Oui, ${base}, c’est noté comme déjà passé.`);
  const j = y.x.jour, avant = m.cle === moisReel() && j && j <= +auj().slice(8); return choix(`Pas encore noté comme passé : ${base}${j ? `, ${avant ? "c’était prévu" : "c’est prévu"} ${leJour(j)}` : ""}. Je ne vois pas ta banque. Je le note comme passé ?`, [{ texte: "Oui, c’est passé", actions: [A("ligne-passee", { liste: "charges", id: y.x.id, nom: y.x.nom, passee: true })] }, { texte: "Non, pas encore", actions: [] }]);
}

/* --- la même demande, dite plus court --- */
// « J'ai une prime de 1200 qui tombe le 25 » : le revenu s'appelle « Prime ».
const JAIUN = /^\s*(?:(?:et|bon|alors|super|aussi|ah)[\s,]+)*j\s*['’]?\s*(?:ai|é)\s+(?:aussi\s+|encore\s+|bientôt\s+)?(?=(?:une?|mon|ma|des)\s+(?:primes?|remboursements?|bonus|treizi[èe]me\s+mois|13e\s+mois|commissions?|salaire|pa[iy]e|virement|ch[èe]que|allocations?|aide|indemnit[ée]s?|pension|int[ée]ressement|participation|pourboires?|cadeau)(?!\p{L})(?!\s+(?:de\s+)?(?:cr[ée]dit|pr[êe]t|emprunt)))(?=.*\d)(?=.*\s(?:qui|que)\s)/iu;
const TOMBE = /\s(?:qui|que)\s+(?:me\s+|m['’]\s*|va\s+|vais\s+|doit\s+|dois\s+|devrait\s+|je\s+|j['’]\s*|est\s+|sera\s+|on\s+)*(?:tomb|arriv|rentr|vers|touch|re[çc]oi|recevr|recevoir|attend|pr[ée]vu)\p{L}*/iu, jaiUn = (phrase) => (JAIUN.test(phrase) && !/\?/.test(phrase) && montants(phrase).length === 1 && TOMBE.test(phrase) ? { redit: phrase.replace(JAIUN, "").replace(TOMBE, " qui tombe") } : null);
// « + un kebab 8,50 » : une dépense de plus. « + netflix 13,49 » reste une charge.
const PLUS = /^\s*\+\s*(?=.*\p{L}{3})(?=.*\d)/u;
// « + 40 babysitting » : un nom inconnu peut être de l'argent reçu ou dépensé, elle demande.
function recuOuPaye(n, montant) {
  const date = /\bhier\b/.test(n) ? decalerJour(auj(), -1) : null, nom = propre(n.replace(/\b(?:hier|aujourd hui|ce matin|ce soir)\b/g, " ").replace(/\s+/g, " ").trim()); if (!nom) return null;
  return choix(`${eur(montant)} pour « ${nom} » : tu les as reçus, ou dépensés ?`, [{ texte: "Je les ai reçus", actions: [A("ligne-mettre", { liste: "revenus", nom, montant, passee: true, unefois: true, nouveau: true })] }, { texte: "Je les ai dépensés", actions: [A("depense-noter", { montant, note: nom, ...(date && { date }) })] }]);
}
function enPlus(phrase, E) { if (!PLUS.test(phrase) || montants(phrase).length !== 1) return null; const suite = phrase.replace(PLUS, "").trim(), M = montants(suite); if (!M.length) return null; const n = nu(`${suite.slice(0, M[0].debut)} ${suite.slice(M[0].fin)}`).replace(/\b(?:euros?|balles|de|du|des|d|un|une|le|la|les|l|pour|chez|au|aux)\b/g, " ").replace(/\s+/g, " ").trim(), k = n && reconnaitre(n), y = n && ligne(n, E), sorte = y?.l || k?.liste; if (n.split(" ").length > 4) return null; const p = n && !sorte && posteDe(n, mois(E), E); if (p?.d && !p.d.fin) return { redit: `j’ai payé ${suite}` }; if (n && !sorte && !k) return recuOuPaye(n, M[0].centimes);
  return { redit: !n || sorte !== "depenses" || /\b(?:cote|livret|epargne|compte|budget|sur)\b/.test(nu(suite)) ? suite : `j’ai payé ${suite}` }; }
// « La paye de Jade 1980 le 30 » : comme « la paye de Jade, c'est 1980 le 30 ».
const LAPAYE = /^(\s*(?:(?:et|puis|aussi|bon|alors)\s+)*(?:(?:la|le)\s+)?(?:pa[iy]e|salaire|retraite|pension|ch[ôo]mage)\s+(?:de\s+|d['’]\s*)(?!(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre|int[ée]rim|base|d[ée]part|fin|d[ée]but|no[ëe]l|mon|ma|mes|ce|cette|la|le)(?!\p{L}))\p{L}[\p{L}-]+)\s+(?=\d+(?:[.,]\d{1,2})?\s*(?:€|euros?|balles)?\s*(?:net|par\s+mois|chaque\s+mois|le\s+\d{1,2}(?:er)?(?:\s+\p{L}+)?|tous\s+les\s+mois)*[\s.!]*$)/iu;
const laPaye = (phrase) => (LAPAYE.test(phrase) ? { redit: phrase.replace(LAPAYE, "$1 c’est ") } : null);

// « si jarrete », « jvais pas o resto » : écrit vite, sans apostrophe.
const decolle = (s) => s.replace(/\bj(?=(?:arr?et|annul|enlev|econom|achet|coup|evit|suppr|resil|stopp|recup|gagn|aur|vais|fais|prends?|mets?|mange|depense|bois|sors)[a-z]*)/g, "j ").replace(/\b(vais|vas|va|mange|sors) (pas|plus) (?:o|ds|dans le) /g, "$1 $2 au ");
/** Voir en haut du fichier. */
export function semaine6(phrase, E, contexte = {}) {
  if (!mois(E)) return null; const s = decolle(nu(phrase)); if (!s || s.length > 160) return null;
  return sansLui(s, E, contexte) || sansPoste(s, phrase, E) || siArret(s, phrase, E) || payeQuand(s, phrase) || enLe(s, phrase, E) || manqueSur(s, E) || apresLui(s, phrase, E, contexte) || paiera(s, phrase, E) || recuAuLieu(s, phrase, E) || acompte(s, phrase, E) || passee(s, phrase, E) || plusieurs(phrase, E) || jaiUn(phrase) || enPlus(phrase, E) || laPaye(phrase);
}

/* --- juste avant de montrer le plan --- */
const REVIENT = /\b(?:par mois|chaque mois|tous les|toutes les|mensuel\w*|mensualis\w*|a partir|des le|depuis|jusqu\w*|abonnement\w*|par an|chaque|annuel\w*|jours de)\b/, JOURDIT = r(`\\ble (\\d{1,2})(?:er)? (${M12})\\b`), CHIFFRES = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?!\d|\/\d{4}\d)/, UNEFOIS = /^(?:taxes?|amendes?|contraventions?|factures?|reparations?|controle technique|cotisation annuelle|vignette|timbre)\b/, AVANCE = /^(?:acomptes?|avances?|arrhes)\b/;
/** Une ligne neuve avec une date précise (« le 14 janvier ») n'arrive qu'une fois. Loyer, Netflix, mutuelle : ce qui revient toujours revient quand même. */
export function retouche(p, phrase, E) {
  const s = nu(phrase), m = mois(E); if (!m) return null;
  if (p.reponse?.hors && !p.actions?.length && !p.question) { const L = citees(s, E, ["revenus", "charges"]).filter(({ x }) => nu(x.nom).length > 4 && !reconnaitre(x.nom)?.exact); return L.length === 1 && vaut(L[0]) ? { reponse: { texte: `Je ne suis pas sûre d’avoir compris ta question. Voilà ce que j’ai sur ${sien(L[0].x)} : ${ou(L[0])}.`, essais: [`Il me reste combien sans ${L[0].x.nom} ?`] } } : null; }
  const L = [...(p.actions || []), ...(p.question?.choix || []).flatMap((c) => c.suite || [])].filter((a) => a.nom === "ligne-mettre" && a.args?.nom && !a.args.id && a.args.montant !== 0 && a.args.unefois === undefined && !a.args.mois && !a.args.des && !a.args.prepare); if (!L.length || REVIENT.test(s)) return null;
  for (const a of L) if (AVANCE.test(nu(a.args.nom)) && a.args.liste !== "charges" && a.args.liste !== "depenses") a.args.unefois = true;
  const x = JOURDIT.exec(s), z = !x && CHIFFRES.exec(phrase), jour = +(x || z)?.[1], n = x ? MOIS.indexOf(x[2]) + 1 : z ? +z[2] : 0; if (!n || n > 12 || !jour || jour > 31) return null;
  const N = L.filter((a) => { const l = a.args.liste || reconnaitre(a.args.nom)?.liste, k = reconnaitre(a.args.nom, "charges"); return (l === "charges" || l === "depenses") && !trouverLignes(a.args.nom, m, [l]).some((y) => y.sur) && (l === "depenses" || !k?.exact || UNEFOIS.test(nu(a.args.nom))) && (!a.args.jour || a.args.jour === jour); }); if (!N.length) return null; for (const a of N) a.args.unefois = true;
  const ici = +m.cle.slice(5), dans = (n - ici + 12) % 12; if (!dans || dans > 6) return null; const cle = decaler(m.cle, dans), nom = moisNom(cle); if (new Set(L.map((a) => a.args.nom)).size > 1) return { reponse: { texte: `Une de ces sommes tombe en ${nom}, et je ne veux pas me tromper de mois. Dis-les-moi une par une.` } }; if (E.mois[cle]) { for (const a of N) a.args.mois = cle; return null; }
  const v = N[0].args.montant; return { reponse: { texte: `${cap(nom)} n’est pas encore préparé, alors je ne note rien pour l’instant : « ${N[0].args.nom} »${v ? `, ${eur(v)},` : ""} ne doit pas compter ce mois-ci. Dis-moi « prépare ${nom} », puis redis-moi la même phrase.`, essais: [`Prépare ${nom}`] } };
}
