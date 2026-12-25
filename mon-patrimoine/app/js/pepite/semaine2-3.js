// Ce qu'on écrit dans un foyer à deux, ou avec plusieurs comptes : « Léo a payé avec sa carte », « mon compte courant », « il reste combien à chacun ? ».
// redite(phrase, E) -> la même phrase, dite comme le reste de Pépite la lit déjà : mêmes noms, mêmes sommes. foyer(phrase, E) -> { texte }, ou null. Rien n'est écrit ici.
import { bilanDe, moisNom, auj, compteNom } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { estPassee, parDate, somme } from "../calculs/budget.js";
import { moi } from "../calculs/payeur.js";
import { nu, reconnaitre, serrer } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverComptes, trouverLignes } from "./actions.js";
import { charges } from "./charges.js";

const eur = (c) => ecrire(c, { clair: true }), r = (t, f = "iu") => new RegExp(t, f), FIN = "(?!\\p{L})", DEB = "(?<!\\p{L})", mois = (E) => E?.mois?.[E.courant], enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const gens = (E) => (E.personnes || []).filter((p) => !p.commun && nu(p.nom).length > 1), nomme = (mot, E) => gens(E).find((p) => nu(p.nom) === nu(mot)) || null, de = (p) => (/^[aeiouyhàâéèêëîïôûœ]/i.test(p.nom) ? `d’${p.nom}` : `de ${p.nom}`);
const estCommun = (c, E) => !!E.personnes.find((p) => p.id === c.personne)?.commun || /\b(?:joint|commun)\b/.test(nu(c.nom));

/* ---- La politesse, avant ou après la demande ---- */
const REMERCIE = "(?:je|nous)\\s+(?:vous|te|t['’])\\s*(?:en\\s+)?remerci(?:e|ons)", AMABLE = r(`^\\s*(?:(?:oh|ah|bien|bon|et|pépite|pepite|bonjour|bonsoir|madame|merci)[\\s,!.]+)*${REMERCIE}(?:[^.!?;,\\n\\d]{0,60}[.!;,\\n]+|(?:\\s+(?:beaucoup|bien|infiniment|encore|vivement|par\\s+avance|d['’]\\s*avance))*)\\s*(?!(?:de|pour|beaucoup|bien|infiniment|encore|vivement|par)\\s|d['’])(?=\\S.*\\p{L}{2})`, "isu"), AMABLE_FIN = r(`(?<=\\p{L}.*)[\\s.,;!]+(?:et\\s+)?${REMERCIE}[^.!?;,\\n\\d]{0,60}[\\s.!]*$`, "isu");
const RIEN_QUE = r(`^\\s*(?:(?:oh|ah|bien|bon|et|ok|super|parfait|merci)[\\s,!.]+)*${REMERCIE}(?:\\s+(?:beaucoup|bien|infiniment|encore|vivement|pépite|pepite|pour\\s+(?:tout|(?:ton|votre)\\s+(?:aide|r[ée]ponse|travail))|par\\s+avance|d['’]\\s*avance))*[\\s.!,;:)]*$`);
const poli = (p) => (RIEN_QUE.test(p) ? "merci" : p.replace(AMABLE, "").replace(AMABLE_FIN, "") || p);

/* ---- Une autre personne a payé, avec sa carte ou un compte ---- */
const LIENS = "(?:il|elle|(?:mon|ma)\\s+(?:mari|femme|copain|copine|conjointe?|compagnon|compagne|ch[ée]rie?|[ée]poux|[ée]pouse|moiti[ée]|homme))", FAIT = "(?:pay[ée]e?s?|d[ée]pens[ée]e?s?|achet[ée]e?s?|r[ée]gl[ée]e?s?|pris|mis|fait|claqu[ée]|sorti)";
const LUI = r(`^\\s*((?:(?:hier(?:\\s+soir)?|ce\\s+(?:matin|midi|soir)|bon|et|alors|au\\s+fait|puis|euh)[\\s,]+)*)(?:c['’ ]?\\s*est\\s+)?(${LIENS}|\\p{L}[\\p{L}'’-]*)\\s+(?:qui\\s+)?a\\s+((?:(?:d[ée]j[àa]|aussi|encore|juste)\\s+)*)(${FAIT})\\s+(.+?)[\\s.!]*$`);
const PAR = r(`^(.*?)[\\s,]+(?:(?:avec|sur|depuis|via|par|du|de|en)\\s+)((?:(?:sa|son|ma|mon|la|le|notre)\\s+)?(?:propre\\s+)?(?:carte|cb|compte|courant|joint)(?:\\s+(?:bancaire|bleue))?)((?:\\s+(?:de\\s+|d['’]\\s*|du\\s+)?\\p{L}[\\p{L}'’-]*){0,4})$`);
const PAS_ACHAT = /\b(?:cote|distributeur|dab|vente|brocante|gains?|primes?|remboursements?|depots?|cheque|epargne\w*|livrets?|virements?|vire|transferts?|retraits?|chacun|moitie|mois|plus|demande|semblant|courses? a pied|budget|dans (?:mon|ma|mes|le|la|les|notre|son|sa) (?:comptes?|poches?|portefeuille|caisse|tirelire|sac))\b/;
/** Le compte de cette personne qui porte ce nom, ou null. */
function sien(nom, p, m) { const L = m.comptes.filter((c) => c.personne === p.id), W = nu(nom).split(" ").filter((w) => w && !nu(p.nom).split(" ").includes(w) && !/^(?:de|du|d|le|la|a|lui|elle|compte|carte|perso\w*)$/.test(w)), T = W.length ? L.filter((c) => W.every((w) => nu(c.nom).split(" ").includes(w))) : []; return T.length === 1 ? T[0] : null; }
const dit = (c) => (/^compte\b/i.test(c.nom) ? c.nom.toLowerCase() : `compte ${c.nom}`);
function parLui(p, E) {
  const x = gens(E).length > 1 && !/\?/.test(p) && LUI.exec(p); if (!x) return p; const je = moi(E), lui = r(`^${LIENS}$`).test(x[2]) ? (je && gens(E).length === 2 ? gens(E).find((y) => y !== je) : null) : nomme(x[2], E); if (!lui || !montants(p).length || PAS_ACHAT.test(nu(x[5]))) return p;
  const [, dite, doute] = /^(.*?)([\s,]+(?:je\s+crois|je\s+pense|il\s+me\s+semble|je\s+sais\s+plus))?$/iu.exec(x[5]), m = mois(E), y = PAR.exec(dite), quoi = y ? y[1] : dite, reste = nu(quoi).replace(/\d+|\b(?:euros?|e|balles|de|du|d|des|la|le|les|un|une|pour|en|au|aux)\b/g, " ").trim(); if (!reste || !montants(quoi).length || (/^mis$/i.test(x[4]) && /\d\s*(?:€|euros?)?\s+(?:sur|dans)\s/i.test(quoi)) || !m.comptes.some((c) => c.personne === lui.id)) return p;
  let ou = `avec le compte de ${lui.nom}`; if (y) { const a = nu(y[2]), b = y[3] || ""; if (/\b(?:joint|commun)e?\b/.test(`${a} ${nu(b)}`)) ou = "avec le compte joint"; else if (/^(?:ma|mon)\b/.test(a)) { if (!je) return p; const c = sien(`${a.replace(/^(?:ma|mon)\s/, "")} ${b}`, je, m); ou = `avec le ${c ? dit(c) : "compte"} ${de(je)}`; } else { const c = sien(`${a.replace(/^(?:sa|son|la|le)\s/, "")} ${b}`, lui, m); if (!c && nu(b).replace(/\b(?:a|lui|elle|perso\w*|bancaire|bleue)\b/g, "").trim() && !nu(b).includes(nu(lui.nom))) return p; ou = `avec le ${c ? dit(c) : "compte"} de ${lui.nom}`; } }
  return `${x[1]}j’ai ${x[3]}${x[4]} ${quoi} ${ou}${doute || ""}`;
}
// « Avec la carte de Léo j'ai payé 32 de resto » : le compte se dit après.
const DABORD = r("^\\s*((?:avec|depuis|sur)\\s+(?:la|le)\\s+(?:carte|cb|compte)(?:\\s+\\p{L}+){0,2}?\\s+(?:de\\s+|d['’]\\s*)?(\\p{L}[\\p{L}'’-]*))[\\s,]+((?:j['’ ]?\\s*ai|on\\s+a)\\s+.*\\d.*?)[\\s.!]*$");
const dabord = (p, E) => { const x = DABORD.exec(p); return x && !/\?/.test(p) && (nomme(x[2], E) || /^(?:joint|commune?|jointe)$/i.test(x[2])) ? `${x[3]} ${x[1]}` : p; };
// « Avec la carte de Léo » : un compte de Léo, dit autrement.
const CARTE_DE = r(`${DEB}(avec|depuis|sur|via|par)\\s+(?:la\\s+(?:carte|cb)(?:\\s+(?:bancaire|bleue))?)\\s+(?:de\\s+|d['’]\\s*)(\\p{L}[\\p{L}'’-]*)`), carteDe = (p, E) => (montants(p).length && !/\?/.test(p) ? p.replace(CARTE_DE, (x, a, nom) => (nomme(nom, E) ? `${a} le compte de ${nom}` : x)) : p);
/** « Avec son compte courant », en réponse à « Payé depuis quel compte ? » : seul le nom du compte compte. */
export const reponseCompte = (phrase) => String(phrase ?? "").replace(/^\s*(?:c['’ ]?\s*est\s+)?(?:(?:avec|depuis|sur|par|du|de)\s+)?(?:(?:son|sa|leur|notre|le|la)\s+)?(?=(?:compte\s+\p{L}|courant|livret))/iu, "");

// « On a fait les courses 47,30 avec le compte commun » : « on a payé 47,30 euros de courses… », la forme que tout le monde lit.
const FAIT_LES = r("^(.*?(?:j['’ ]?\\s*ai|jai|on\\s+a|nous\\s+avons)\\s+(?:(?:d[ée]j[àa]|aussi|encore|juste)\\s+)*)(?:(?:re)?fait|mang[ée]|bu)\\s+(?:(?:les|des|au|le|la|un|une|mes|nos|quelques|du|de\\s+la)\\s+|l['’]\\s*)?(?:petit(?:es?)?\\s+|gros(?:ses?)?\\s+)?(\\p{L}[\\p{L}'’-]+)\\s*[:,]?\\s+(?:(?:[àa]|pour|de)\\s+)?(\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|e|balles)?((?:\\s+(?:avec|sur|depuis|par|via|chez|hier|ce|[àa]|au)\\s.*)?)$");
const faitLes = (p, E) => p.replace(FAIT_LES, (x, a, nom, n, z) => (/\?/.test(p) || !(reconnaitre(nom, "depenses")?.exact || trouverLignes(nom, mois(E), ["depenses"]).some((y) => y.sur)) ? x : `${a}payé ${n} euros ${/^[aeiouyhâéèê]/i.test(nom) ? "d’" : "de "}${nom}${z}`));

/* ---- « Mon compte courant », quand l'autre personne en a un aussi ---- */
const A_MOI = r(`${DEB}(de\\s+mon|depuis\\s+mon|du\\s+mien|sur\\s+mon|avec\\s+mon|vers\\s+mon|mon)\\s+(compte\\s+)?(\\p{L}+)${FIN}`, "giu");
function monCompteDit(p, E) {
  const je = gens(E).length > 1 && moi(E); if (!je || (!montants(p).length && !/\b(?:combien|cb|cmb|quel\w*|quoi|solde|qu est ce|qui (?:doit|passe|va))\b/.test(nu(p)))) return p; const m = mois(E);
  return p.replace(A_MOI, (tout, lien, compte, nom, i, t) => {
    if (!compte && !/^(?:courant|perso|ch[èe]ques?)$/i.test(nom)) return tout; if (/^\s+(?:de|du)\s+\p{L}/iu.test(t.slice(i + tout.length))) return tout; const c = sien(nom, je, m); if (!c || !gens(E).some((y) => y !== je && sien(nom, y, m))) return tout;
    return `${{ de: "du", depuis: "depuis le", sur: "sur le", avec: "avec le", vers: "vers le" }[nu(lien).split(" ")[0]] || "le"} compte ${nom} de ${je.nom}`;
  });
}

/* ---- « Il reste quoi pour les courses ? », « combien il va rester sur le joint ? » ---- */
const DEVANT = "(?:(?:et|bon|alors|du coup|donc|dis|dis moi|pepite|euh|sinon|mais) )*", QUOI = "(?:quoi|koi|kwa|qoi|combien|cb|cmb|cbien)", RESTE = "(?:(?:il |y |ca )?(?:me |m |nous )?reste(?: t il)?)", POUR = "(?:pour|en|sur|dans|cote|niveau|au niveau|de)", FINI = "(?: (?:du coup|alors|la|encore|maintenant|ce mois(?: ci)?|stp|svp|s il te plait|merci|comme (?:argent|budget|sous)|a depenser))*", LIGNE = "(?:du |des |de |d |le |la |les |l |mon |ma |mes |nos |notre )*(?:(?:budget|poste|enveloppe) (?:du |des |de |d |la |les |l )*)?([a-z][a-z ]{1,24}?)";
const RESTANT = [`${RESTE} (?:encore )?${QUOI}${FINI} ${POUR} ${LIGNE}`, `${POUR} ${LIGNE} ${RESTE} (?:encore )?${QUOI}`, `(?:qu est ce qu|c est quoi ce qu|qu) ?${RESTE}(?: encore)?(?: a depenser| comme budget)? ${POUR} ${LIGNE}`, `${QUOI} ${RESTE}(?: encore)? ${POUR} ${LIGNE}`].map((t) => r(`^${DEVANT}${t}${FINI}$`, "u"));
function resteDuPoste(p, E) {
  if (montants(p).length) return p; const s = nu(p), x = RESTANT.map((t) => t.exec(s)).find(Boolean); if (!x || trouverComptes(x[1], mois(E), E).length) return p; const L = trouverLignes(x[1], mois(E), ["depenses"]).filter((y) => y.sur); return L.length === 1 ? `combien il me reste en ${L[0].x.nom} ?` : p;
}
const VA_RESTER = r(`${DEB}va(?:[\\s-]+t[\\s-]+il)?\\s+(?:(me|m['’]|nous|lui|leur|te)\\s+)?rester${FIN}`, "giu");
const restera = (p, E) => (montants(p).length ? p : p.replace(VA_RESTER, (x, a) => `${a ? `${a} ` : ""}restera`));

/* ---- « Si j'offre 150 euros à ma petite-fille, combien me restera-t-il ? » ---- */
const SI = r(`${DEB}si\\s+(?:je\\s+|j['’ ]\\s*|on\\s+)(offr\\w*|donn\\w*|pr[êe]t\\w*|d[ée]pens\\w*|ach[èe]t\\w*|pa(?:ie|ye)\\w*|prend\\w*|pren\\w*|claqu\\w*|envo\\w*|sor[st]\\w*|craqu\\w*|commande\\w*|r[ée]serv\\w*)\\s+([^?!.]*?\\d[^?!]*?)(?=[\\s,]*(?:[?!.]|$|,|\\s(?:combien|il\\s+(?:me|nous|va)|je\\s+(?:finis|serai)|j['’]aurai|[çc]a\\s+fait|qu['’]est|cb)${FIN}))`), RESTERA = /\b(?:reste\w*|rester|aurai\w*|aura|j ai|finis|finirai|serai)\b/;
function siJe(p, E) {
  const s = nu(p), x = SI.exec(p), M = montants(p); if (!x || M.length !== 1 || !(M[0].centimes > 0) || !RESTERA.test(s) || !/\b(?:combien|cb|cmb|quoi|a combien)\b/.test(s) || /\b(?:pas|plus|jamais|livrets?|cote|epargne\w*|pea|actions?|bourse|bitcoin|cryptos?|etf|par (?:mois|jour|semaine|an)|chaque|tous les|compte|virement|vire|credits?|emprunt\w*)\b/.test(s)) return p;
  const somme = p.slice(M[0].debut, M[0].fin).replace(/\s*(?:€|euros?)\s*$/i, ""), obj = x[2].trim(); if (nu(obj).split(" ").some((w) => w.length > 3 && trouverLignes(w, mois(E), ["charges", "revenus"]).some((y) => y.sur))) return p; /* une charge déjà comptée n’est pas un achat de plus */ const T = mois(E).depenses.filter((d) => !d.fin && nu(obj).split(" ").some((w) => w.length > 3 && trouverLignes(w, mois(E), ["depenses"]).some((y) => y.sur && y.x === d))); if (T.length === 1) return `je peux dépenser ${somme} euros en ${T[0].nom} ?`; return /^(?:ach|command|r[ée]serv)/i.test(x[1]) && !/^\d/.test(obj) ? `je peux acheter ${obj} ?` : `je peux dépenser ${somme} euros ?`;
}
/* ---- « Combien aurai-je une fois ma retraite arrivée ? » ---- */
const UNE_FOIS = /\b(?:(?:une fois|apres|quand|des que|lorsque) (?:que )?(?:ma|mon|la|le) (retraite|pension|paye|paie|salaire|allocations?|caf|chomage|rsa) (?:(?:sera|est|aura ete|a ete) )?(?:bien )?(?:arrive|tombe|verse|recu|vire|rentre|passe|paye)e?s?|apres (?:ma|mon|la|le) (retraite|pension|paye|paie|salaire|caf|rsa))\b/;
function uneFois(p, E) {
  const s = nu(p), x = UNE_FOIS.exec(s); if (!x || /\b(?:payer|passer|prelever|virer|placer|epargner)\b/.test(s) || montants(p).length || !/\b(?:combien|cb|cmb|quoi)\b/.test(s) || !/\b(?:aurai\w*|aura|reste\w*|rester|j ai|y avoir)\b/.test(s)) return p; const m = mois(E), je = moi(E);
  let L = trouverLignes(x[1] || x[2], m, ["revenus"]).map((y) => y.x); if (!L.length && /retraite|pension/.test(x[1] || x[2])) L = m.revenus.filter((y) => /\b(?:retraite|pension|carsat|agirc|arrco)\b/.test(nu(y.nom))); if (L.length > 1 && je) { const T = L.filter((y) => m.comptes.find((c) => c.id === y.compte)?.personne === je.id); if (T.length) L = T; }
  L = L.filter((y) => y.montant > 0); const jour = Math.max(0, ...L.map((y) => y.jour || 0)), ici = +auj().slice(8); return L.length && jour > ici && m.cle === auj().slice(0, 7) ? `combien j’aurai sur mon compte le ${jour} ?` : "combien il me restera à la fin du mois ?";
}

/** La phrase, dite comme le reste de Pépite la lit. */
export function redite(phrase, E) {
  const p0 = String(phrase ?? ""); if (!mois(E) || !p0.trim() || p0.length > 260) return p0; const p = poli(p0); return uneFois(siJe(restera(resteDuPoste(monCompteDit(faitLes(parLui(carteDe(dabord(p, E), E), E), E), E), E), E), E), E);
}

/* ---- Une question sur chacun, ou sur les charges d'un seul compte ---- */
const DEMANDE = /\b(?:combien|cb|cmb|quels?|quelles?|quoi|qu est ce|c est quoi|dis moi|donne moi|montre\w*|liste\w*|il reste)\b/;
function chacun(s, p, E) {
  const G = gens(E), m = mois(E); if (G.length < 2 || montants(p).length || !/\bchacune?\b|\bpar personne\b|\ba tous les deux\b|\bl un et l autre\b/.test(s) || !(DEMANDE.test(s) || /\?/.test(p)) || /\b(?:partag\w*|vir\w*|vers(?:er|e|ement\w*)|doi\w*|mettre|met|mets|mis|depens\w*|budget|rembours\w*|si|conseil\w*|faut|devrait|epargn\w*|livrets?|pay(?:e|er) (?:le|la|les|quoi))\b/.test(s)) return null;
  const C = (q) => m.comptes.filter((c) => c.personne === q.id), avec = G.filter((q) => C(q).length), J = m.comptes.filter((c) => estCommun(c, E)); if (avec.length < 2) return null;
  const theme = /\b(?:charges?|prelevements?)\b/.test(s) ? "charges" : /\b(?:gagne\w*|touche\w*|revenus?)\b/.test(s) ? "revenus" : /\b(?:il y a|y a|on a|a t on|soldes?|maintenant|aujourd hui|en ce moment|actuellement|a sur|ont sur)\b/.test(s) && !/\b(?:rest\w+|fin|aura\w*)\b/.test(s) ? "solde" : /\b(?:rest\w+|aura\w*|fin)\b/.test(s) ? "fin" : null; if (!theme) return null;
  if (theme !== "fin") { const T = avec.map((q) => charges({ charges: `combien de charges paye ${q.nom} ?`, revenus: `combien gagne ${q.nom} ?`, solde: `combien il y a sur les comptes de ${q.nom} ?` }[theme], E)?.reponse?.texte); return T.every(Boolean) ? { texte: T.join("\n") } : null; }
  if (!m.genere) return { texte: "Ton mois n’est pas encore généré. Remplis les étapes avec moi, et je te donne le chiffre." }; const B = bilanDe(m).parCompte, v = (L) => somme(B.filter((b) => L.some((c) => c.id === b.id)), (b) => b.apres), un = (x, qui) => (x < 0 ? `il manquera ${eur(-x)} ${qui}` : `il restera ${eur(x)} ${qui}`);
  return { texte: `Fin ${moisNom(m.cle)}, ${enListe(avec.map((q) => un(v(C(q)), `à ${q.nom}`))).replace(/(restera .*? à .*?) et il restera /, "$1 et ")}.${J.length ? ` Sur ${J.length > 1 ? "les comptes communs" : `« ${compteNom(J[0].id, m)} »`}, ${un(v(J), "").trim()}.` : ""}` };
}
/** Le compte dit dans la phrase, ou les comptes d'une personne. null si rien n'est nommé. */
function nommes(s, m, E) {
  if (/\b(?:joint|communs?)\b/.test(s)) { const L = m.comptes.filter((c) => estCommun(c, E)); return L.length ? L : null; }
  const W = s.split(" "); for (let i = 0; i < W.length - 1; i++) { if (!/^(?:sur|du|de|depuis|chez|pour|a)$/.test(W[i])) continue; let d = i + 1; while (d < W.length - 1 && /^(?:le|la|l|mon|ma|notre|comptes?|de|du|les|mes)$/.test(W[d])) d++; for (let n = Math.min(4, W.length - d); n > 0; n--) { const nom = W.slice(d, d + n).join(" "); if (/^(?:compte|comptes|payer|passer|tomber|partir|venir|mois|ce|cette|la|le|quoi|combien|moi|charges?|\d+)\b/.test(nom)) continue; const L = trouverComptes(nom, m, E); if (L.length) return L; } } return null;
}
const A_VENIR = /\b(?:qui (?:passe|part|tombe|arrive)|va (?:passer|partir|tomber)|vont (?:passer|partir|tomber)|(?:doit|doivent|reste|restent|devrait|devraient)\b.*\b(?:passer|payer|tomber|partir|etre preleves?)|a venir|a payer|(?:charges?|prelevements?) .*(?:reste|venir|encore)|(?:reste|restent) .*(?:charges?|prelevements?))\b/;
function aPasser(s, p, E) {
  const m = mois(E); if (m.comptes.length < 2 || montants(p).length || !(DEMANDE.test(s) || /\?/.test(p)) || !A_VENIR.test(s) || /\b(?:depens\w*|vir\w*|vers(?:er|e)|mettre|pa[iy]es? de|salaire|revenus?|recevoir|toucher|si|deja|hier)\b/.test(s)) return null; const C = nommes(s, m, E); if (!C?.length || C.length === m.comptes.length) return null;
  const id = new Set(C.map((c) => c.id)), ici = m.cle === auj().slice(0, 7) ? +auj().slice(8) : 0, max = !ici ? null : /\bdemain\b/.test(s) ? ici + 1 : /\bsemaine\b/.test(s) ? ici + 7 : null, qui = gens(E).find((q) => C.length > 1 && C.every((c) => c.personne === q.id)), ou = C.length === 1 ? `« ${compteNom(C[0].id, m)} »` : qui ? `les comptes ${de(qui)}` : enListe(C.map((c) => `« ${compteNom(c.id, m)} »`));
  const L = m.charges.filter((x) => id.has(x.compte ?? m.comptes[0].id) && !estPassee(x) && x.montant && (max === null || (x.jour >= ici && x.jour <= max))).sort(parDate); if (!L.length) return { texte: max === null ? `Plus rien à passer sur ${ou} ce mois-ci : tout ce qui est noté est déjà passé.` : `Je ne vois rien de daté sur ${ou} d’ici ${max === ici + 1 ? "demain" : "une semaine"}.` };
  const T = L.slice(0, 8).map((x) => `${x.nom} ${eur(x.montant)}${x.jour ? ` le ${x.jour === 1 ? "1er" : x.jour}` : ""}`); return { texte: `Il reste à passer sur ${ou} : ${L.length > 8 ? `${T.join(", ")}, et ${L.length - 8} de plus` : enListe(T)}.${L.length > 1 ? ` En tout ${eur(somme(L, (x) => x.montant))}.` : ""}` };
}
export function foyer(phrase, E) { const p = String(phrase ?? ""), s = nu(p); if (!mois(E) || !s || s.split(" ").length > 24) return null; return chacun(s, p, E) || aPasser(s, p, E); }

/* ---- Une autre dépense, racontée pendant qu'une question attend ---- */
const RECIT = r(`^\\s*(?:(?:et|puis|aussi|ah|oh|au\\s+fait|sinon|bon|euh|hier|ce\\s+matin|ce\\s+midi|ce\\s+soir)[\\s,]+)*(j\\s*['’]?\\s*ai|on\\s+a|(${LIENS}|\\p{L}[\\p{L}'’-]*)\\s+a)\\s+(?:(?:d[ée]j[àa]|aussi|encore|re)\\s+)*${FAIT}\\s+(.*)$`), CREUX = /\b(?:\d+|euros?|e|balles|centimes|de|du|d|des|la|le|les|l|un|une|pour|en|au|aux|chez|a|avec|sur|depuis|et|ca|mon|ma|mes|sa|son|compte|carte|courant|joint|commun|hier|ce|matin|soir|midi|aujourd hui)\b/g;
/** « J'ai fait 12 euros de courses », alors qu'on demande de quel compte partent les 31 € de Léo : "neuve", une autre dépense. "doute" : la même chose, une autre somme. null : ce n'est pas un récit. */
export function autreDepense(phrase, p, E) {
  const x = RECIT.exec(phrase), M = montants(phrase); if (!x || !M.length || /\?/.test(phrase)) return null; const quoi = serrer(nu(x[3]).replace(CREUX, " ").replace(/\s+/g, " ").trim()); if (!quoi || (x[2] && !nomme(x[2], E) && !r(`^${LIENS}$`).test(x[2]))) return null;
  const A = p.actions.filter((a) => a.nom === "depense-noter"); if (!A.length || A.some((a) => !(a.args.montant > 0)) || A.some((a) => M.some((y) => y.centimes === a.args.montant))) return null;
  const m = mois(E), je = moi(E), autre = (a) => { const c = m.comptes.find((y) => y.id === a.args.compte), q = c ? E.personnes.find((y) => y.id === c.personne && !y.commun) : gens(E).find((y) => nu(a.args.compte || "").split(" ").includes(nu(y.nom))); return q && q !== je ? q : null; }, lui = x[2] ? nomme(x[2], E) : null;
  const meme = A.filter((a) => { const n = serrer(nu(`${a.args.note || ""} ${m.depenses.find((d) => d.id === a.args.poste)?.nom || ""}`)); return n && (n.includes(quoi) || quoi.includes(serrer(nu(a.args.note || "")) || "?")); }); return !meme.length || meme.every((a) => autre(a) !== lui) ? "neuve" : "doute";
}

/* ---- Une dépense racontée, jamais ce qu'il y a sur le compte ---- */
const MOYEN = /\b(?:avec|via|par) (?:(?:le|la|l|mon|ma|notre|son|sa) )?(?:compte|carte|cb|courant|joint)\b/, RACONTE = /\b(?:j ai|on a|nous avons|j avais) (?:(?:deja|aussi|encore|juste|re) ?)*(?:fait|refait|eu|laisse|claque|regle|debourse|commande|mange|bu|craque|sorti|offert|file|loue|reserve|consomme|perdu|fume|depanne)e?s?\b/;
/** « J'ai fait un resto xm0x avec le compte sorties » : la somme est partie, ce n'est pas un nouveau solde. */
export function depensee(s) { const t = s.replace(/\s+/g, " "); return !/\b(?:reste|soldes?|il y a|y a)\b/.test(t) && (MOYEN.test(t) || RACONTE.test(t)); }
/** « On a fait les courses 47,30 avec le compte commun » : une dépense faite. Rien à partager entre des personnes. */
export const sansPartage = (phrase) => { const s = nu(phrase); return (RACONTE.test(s) || /\b(?:j ai|on a|nous avons|[a-z]+ a) (?:(?:deja|aussi|encore) )*(?:paye|depense|achete|pris|mis)\w*\b/.test(s)) && !/\b(?:partag\w*|divis\w*|moitie\w*|chacune?|parts?|equilibr\w*|tiers|quart|a (?:deux|trois|quatre|cinq|six|\d)|on (?:etait|est|sera))\b/.test(s); };
