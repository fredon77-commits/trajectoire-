// Le fil de la conversation, semaine 2 du test : une deuxième phrase pendant une question, une paye dite pendant les comptes,
// une dépense qui change de poste ou de compte, un compte au nom de quelqu'un, « c tout ». Rien n'est écrit ici.
import { montants, reperer } from "./nombres.js";
import { nu, reconnaitre, propre } from "./mots.js";
import { comprendre } from "./comprendre.js";
import { dernieres, trouverComptes, vientDEtreNotee } from "./actions.js";
import { range } from "./attente.js";
import { PRENOMS } from "../contenu/marchands.js";
import { eur } from "../ui.js";

const clair = (c) => eur(c, { clair: true }), mois = (E) => E?.mois?.[E.courant];
const sansSommes = (phrase) => montants(phrase).reduce((t, m) => t.replace(m.texte, " "), String(phrase ?? ""));
// Les mots qui ne nomment rien : une date, un mot de liaison, une façon de payer.
const VIDE = /^(?:\d+|et|puis|aussi|plus|encore|sinon|sur|dans|en|par|pour|avec|depuis|le|la|les|l|un|une|du|de|des|d|mon|ma|mes|ce|cet|cette|ces|c|est|ca|j|je|ai|on|a|au|aux|y|il|elle|me|m|t|moi|oui|non|mis|mets|met|note|ajoute|jai|jviens|viens|paye\w*|paie|payer|regle\w*|depense\w*|achete\w*|claque|pris|prend|deja|hier|avant|aujourd|hui|matin|midi|soir|aprem|apres|nuit|tout|toute|tous|toutes|total|heure|semaine|mois|jour|jours|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|dernier|derniere|environ|peu|pres|euros?|euro|e|balles|eur|prix|part|parts|action|actions|titre|titres|moyenne|net|brut|carte|cb|compte|comptes|chaque|an|ans|fois|plutot|bon|alors|ben|bah|euh|stp|merci|pas|mais|suis|trompe\w*|gourre\w*|corrige\w*|change\w*|faux)$/;
const noms = (phrase) => nu(sansSommes(phrase)).split(" ").filter((w) => w.length > 1 && !VIDE.test(w));
const memeNom = (a, b) => ` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `), sorte = (n) => nu(reconnaitre(n)?.sorte || "");

/* --- pendant une question --- */
const CHIFFRE = new Set(["prix", "solde", "reste", "quantite", "nombre", "annees", "annee", "taux", "verse", "nom", "nouveau", "prenom", "total", "part", "unite", "auto", "cible", "jour", "ouverture", "enveloppe", "argent"]);
const REPREND = /^(?:(?:ah|euh|mais|bon) )*(?:non|nan|pardon|plutot|en fait|oups|finalement|c est|c etait|cetait|je me suis|jme suis|erreur|enfin)\b/;
/** « 35 de restaurant hier », pendant « 60 € pour Chaussures, je les range où ? » : une somme à elle et un nom à elle, donc une autre dépense, jamais la réponse. */
export function autreDepense(phrase, q) {
  const M = montants(phrase), champ = q?.champ || ""; if (!M.length || CHIFFRE.has(champ) || champ.startsWith("t-") || REPREND.test(nu(phrase))) return false;
  const serre = (t) => t.replace(/\s/g, ""), textes = serre([q.texte, ...(q.choix || []).map((c) => c.texte)].join(" ")), connue = (c) => textes.includes(serre(clair(c))) || textes.includes(serre(eur(c))); if (M.some((m) => connue(m.centimes))) return false;
  const N = noms(phrase); if (!N.length) return false; const nom = N.join(" "), dit = nu([...String(q.texte).matchAll(/« ([^»]+) »/g)].map((x) => x[1]).join(" "));
  if (dit && (N.some((w) => ` ${dit} `.includes(` ${w} `)) || (sorte(nom) && sorte(nom) === sorte(dit)))) return /annule/.test(nu(q.texte)); // « Restaurant, je l'annule aussi ? », « 45 de resto » : une autre
  return champ !== "montant" || !!reconnaitre(nom)?.exact; // « Combien ? », « 300 pour la famille » reste une réponse
}
/** « C'est noté ? », « t'as noté ? » : elle demande, elle ne répond pas. */
export const demandeSiNote = (phrase) => /^(?:(?:et|du coup|alors|attends|bon|donc|euh|pepite|la) )*(?:est ce que )?(?:(?:c est|cest|c|ca y est c est|tu as|t as|tu l as|tu les as|as tu|tout est|ca a ete|c etait|elles? (?:est|sont)|ils? (?:est|sont))(?: bien| deja| tout| bon)* (?:note|notee|notes|notees|enregistre|enregistree|enregistres|ajoute|ajoutee|pris en compte)|tu (?:notes|enregistres))(?: (?:ou pas|ou non|du coup|alors|la|tout|les \w+|la \w+|le \w+))*$/.test(nu(phrase)) && (/\?/.test(phrase) || /^(?:(?:et|du coup|alors|bon|donc|euh) )*(?:est ce|tu |t as|as tu)/.test(nu(phrase)));

/** Deux demandes qui parlent de la même chose : le même compte, la même dépense. La dernière dite remplace la première. */
export function memeChose(a, b, E) {
  if (a.nom !== b.nom || a.args?.nouveau) return false; const m = mois(E), compte = (x) => (x.args?.compte ? m?.comptes.find((c) => c.id === x.args.compte)?.id || (trouverComptes(x.args.compte, m, E).length === 1 ? trouverComptes(x.args.compte, m, E)[0].id : nu(x.args.compte)) : m?.comptes.length === 1 ? m.comptes[0].id : "");
  if (a.nom === "solde") return compte(a) === compte(b); return a.nom === "depense-corriger" && !!(a.args.ligne || a.args.cherche) && a.args.ligne === b.args.ligne && nu(a.args.cherche || "") === nu(b.args.cherche || "");
}

/* --- la paye, dite pendant l'étape des comptes --- */
const RECOIT = /\b(?:(?:je|j|on|nous) (?:me )?(?:touche|touchons|gagne|gagnons|percois|recois|empoche)|j(?:touche|gagne|recois|percois)|(?:je suis|j suis|jsuis|chui|chuis|chuis|on est|suis) pay(?:e|ee|es|er)|(?:on|il|mon patron|le patron|mon boss|mon employeur|ma boite|la boite|mon travail|mon boulot|mon taf) (?:me|m) (?:verse|paye|paie|vire|file|donne)|mon patron|mon employeur)\b/, RECU = /\b(?:j ai|on a|jai) (?:touche|recu|gagne|percu)\b/;
const BOUCHE = /^(?:\d+|le|les|l|la|du|de|d|des|par|mois|net|nets|nette|brut|chaque|tous|environ|a|peu|pres|en|vers|debut|fin|milieu|et|puis|aussi|apres|bon|alors|normalement|toujours|sinon|moi|euros?|e|balles|avec|mon|ma|boulot|travail|taf|job|patron|boite|paye|salaire|jour|fixe|c|est|ca|sur|dessus|compte|ce|ci|pour|ben|bah|hier|aujourd|hui|matin|midi|soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|dernier)$/;
/** « Je touche 1450 le 10 » : c'est la paye, pas ce qu'il y a sur le compte. Rend la phrase où la paye porte son nom. */
export function payeDite(phrase) {
  if (!montants(phrase).length) return phrase; const B = String(phrase).split(/(\s*[,;](?!\d)\s*|\s*[.!](?!\d)\s*|\s+(?:et|puis|pis|mais)\s+)/i);
  return B.map((b, i) => {
    if (i % 2 || montants(b).length !== 1) return b; const s = nu(sansSommes(b)), v = RECOIT.exec(s) || RECU.exec(s); if (!v || /\b(?:pas|plus|jamais|combien)\b/.test(s)) return b;
    const reste = s.replace(v[0], " ").split(" ").filter((w) => w && !BOUCHE.test(w)); if (reste.length) return b; // « je touche 300 de la CAF » a déjà son nom
    const j = reperer(b).find((x) => x.type === "jour")?.jour; return `${RECU.test(s) ? "j’ai reçu mon salaire" : "mon salaire"} ${montants(b)[0].texte}${j ? ` le ${j}` : ""}`;
  }).join("");
}
/** « J'ai dépensé 50 », pendant l'étape des comptes : de l'argent parti, sans nom. Ce n'est pas ce qu'il y a sur le compte. */
export const partiSansNom = (phrase) => montants(phrase).length === 1 && !noms(phrase).length && /\b(?:j ai|jai|on a|je viens d[e ]*|je|on) ?(?:paye|payer|depense|depenser|achete|claque|regle|mis)\b/.test(nu(phrase)) && !/\b(?:compte|dessus|reste|solde)\b/.test(nu(phrase));

/* --- « c tout », « j'ai pas de voiture » --- */
/** « c tout », « ctout », « c bon » : les mêmes mots, écrits vite. */
export const enClair = (phrase) => String(phrase ?? "").replace(/(?<![\p{L}\d'’])c['’]?\s?(?=(?:tout|bon|fini|termin[ée]|parfait)(?![\p{L}]))/giu, "c’est ").replace(/^\s*[çc]a y est[\s,.!]+(?=c[’' ]?\s?est (?:tout|bon|fini|termin))/iu, "");
const JAMAIS = /^(?:(?:bah|ben|non|nan|moi|nous|alors|euh|oh|ah|et|aussi) )*(?:(?:je|j|jai|on|nous) )(?:(?:ne |n )?(?:y )?)?(?:(?:ai|a|vais|va|fais|fait|fume|prends|prend|mange|manges|sors|sort|bois|boit|paye|paie|utilise|achete|depense|mets|met|roule|conduis|consomme|veux|avons|allons|faisons) )?(?:(?:pas|jamais|plus|aucune?|zero|rien)\b ?)(?:(?:du tout|vraiment|trop|besoin) )?(.*)$/;
/** « Je vais pas au resto », « j'ai pas de voiture », « on sort jamais » : ce qu'elle ne paie pas. Rend le mot nommé, "" s'il n'y en a pas, ou null. */
export function jamais(phrase) {
  const s = nu(phrase).replace(/\bj(?=(?:ai|vais|fais|prends|paye|fume|mange|sors|utilise|achete|roule|conduis)\b)/g, "j "); if (montants(phrase).length || /\?/.test(phrase) || /\b(?:sais|compris|comprends|pense|crois|fini|encore|note|noter|toi|sur|certaine?|envie|temps|maintenant|toute?s? de suite|argent|sous|fric|faim|bien|moral|suffisamment|assez|de quoi)\b/.test(s)) return null;
  const x = JAMAIS.exec(s); if (x && !x[1] && /\b(?:mange|bois|bouffe|veux|mets)\b/.test(s)) return null; return x ? x[1].replace(/^(?:(?:a|au|aux|de|d|du|des|le|la|les|l|en|mon|ma|mes|une?|vraiment) )+/, "").replace(/ (?:du tout|chez moi|chez nous|en ce moment|ce mois(?: ci)?|moi|en fait|donc|alors)$/, "").trim() : null;
}
const FAMILLES = [["Essence", "Transport", "Voiture", "Essence, voiture", "Carburant"], ["Restaurant", "Sorties", "Restaurants"], ["Loisirs", "Sorties"]].map((L) => L.map(nu)), PAREIL = { voiture: "essence", auto: "essence", bagnole: "essence", moto: "essence", permis: "essence", caisse: "essence", vehicule: "essence", scooter: "essence", sors: "restaurant", mange: "restaurant" };
/** Le poste du mois dont elle parle : « voiture » vaut pour Essence. */
export function posteNomme(mot, L) {
  const k = PAREIL[mot] || mot, s = sorte(k) || nu(k), n = (d) => nu(d.nom), direct = L.find((d) => n(d) === k || n(d) === s || sorte(d.nom) === s); if (direct) return direct;
  const F = FAMILLES.find((f) => f.includes(s) || f.includes(k)); return F ? L.find((d) => F.includes(n(d))) || null : null;
}

/* --- un compte au nom de quelqu'un --- */
const CONNU = /^(?:courant|joint|commun|pro|professionnel|perso|personnel|cheques?|bancaire|epargne|a terme|terme|titres?|crypto|especes|liquide|principal|secondaire|livret|livrets|total|en tout|edf|en banque|banque|client|rendu|bloque|clos|ferme|vide|positif|negatif|debiteur|dessus)$/;
const NOMME = /^(?:(?:et|puis|aussi|alors|bon|j ai|y a|il y a|ajoute|ajouter|cree|note|avec) )*(?:(?:le|un|mon|son|notre|sur le) )?compte (?:(?:de|d|a|au nom de|pour|chez) )?([a-z]+(?: (?!est\b|a\b|il\b|y\b|c\b|avec\b|solde\b|de\b|sont\b)[a-z]+)?)(?: (?:il y a|y a|c est|est a|est de|est|a|avec|solde|de))?$/, PORTE = /^(?:(?:et|puis|j ai|il y a|y a) )*(?:sur|dans) (?:le |mon )?compte (?:de |d )?([a-z]+)$/;
/** « Compte Naël 1830, compte Jade 960 » : un compte par personne nommée. Rend [{ nom, montant, id }], id si le compte est déjà là, ou null. */
export function comptesNommes(phrase, E) {
  if (!/\bcompte\b/i.test(phrase) || /\?/.test(phrase)) return null; const m = mois(E); if (!m) return null; const L = [], B = String(phrase).split(/\s*[,;](?!\d)\s*|\s+et\s+(?=(?:le\s+|un\s+)?compte\b)|\s+puis\s+/i).filter((b) => b.trim());
  for (const b of B) {
    const M = montants(b); if (M.length !== 1 || M[0].autre) return null; const s = nu(b.replace(M[0].texte, " ")), libre = NOMME.exec(s) || PORTE.exec(s), fixe = /^(?:(?:et|le|mon|notre|un|puis) )*(?:compte )?(joint|commun|courant|pro|perso)$/.exec(s), montant = M[0].moins ? -M[0].centimes : M[0].centimes;
    const mot = libre?.[1] || fixe?.[1]; if (!mot) return null; const deja = trouverComptes(mot, m, E); if (deja.length > 1) return null; if (deja.length) { L.push({ nom: mot, montant, id: deja[0].id }); continue; }
    if (fixe || CONNU.test(mot)) { L.push({ nom: `Compte ${fixe?.[1] || mot}`, montant, commun: /^(?:joint|commun)$/.test(mot), fixe: true }); continue; }
    const ecrit = dansLePhrase(phrase, mot), qui = E.personnes.find((p) => !p.commun && nu(p.nom) === mot); const su = !!qui || CONNUS.has(mot.split(" ")[0]) || ecrit.debut; if (!qui && !CONNUS.has(mot.split(" ")[0]) && (reconnaitre(mot) || banqueDite(mot) || VIDE.test(mot) || mot.length < 3)) return null;
    L.push({ nom: qui ? "Compte courant" : ecrit.nom, montant, su, ...(qui ? { personne: qui.id } : {}) });
  }
  return L.some((x) => x.su) ? L : null; // un prénom reconnu suffit pour lire les autres comptes de la phrase
}
const banqueDite = (mot) => /^(?:bnp|sg|societe generale|lcl|credit agricole|ca|cic|caisse|boursorama|bourso|boursobank|revolut|n26|fortuneo|hello bank|monabanq|ing|nickel|sumeria|lydia|qonto|shine|paypal|binance|trade republic|degiro|bforbank|orange bank|la banque postale|banque postale|bred|hsbc|axa|macif|maif|cetelem|sofinco|wise|bunq)$/.test(mot);
// Le nom comme elle l'a écrit : « Naël » garde son tréma, et prend sa majuscule.
const dansLePhrase = (phrase, mot) => { const x = String(phrase).split(/[^\p{L}\d'’-]+/u).find((w) => nu(w) === mot); return { nom: propre(x || mot), debut: /^\p{Lu}\p{Ll}/u.test(x || "") }; }, CONNUS = new Set(String(PRENOMS).split(","));
const ajouter = (L) => L.map((x) => (x.id ? { nom: "solde", args: { compte: x.id, montant: x.montant } } : { nom: "compte-ajouter", args: { nom: x.nom, montant: x.montant, ...(x.commun ? { commun: true } : {}), ...(x.personne ? { personne: x.personne } : {}) } }));
/** Les mêmes, en actions, pour la saisie guidée. */
export const enComptes = (phrase, E) => { const L = comptesNommes(phrase, E); return L && ajouter(L); };
/** « C'est des comptes », à « 960 € pour « Compte Jade », c'est quoi pour toi ? » : ce qui attendait devient des comptes. Rend les actions, ou null. */
export function cEstUnCompte(p, phrase) {
  if (!/^(?:(?:non|bah|ben|oui|euh|mais|en fait) )*(?:c est|c|cest|ce sont|c sont|ce st)? ?(?:tous |juste |bien |le |un |des |deux |les |mes |mon |nos |ses )*comptes?(?: (?:en banque|bancaires?|courants?|de banque|a la banque))?$/.test(nu(phrase))) return null; const S = p.question?.choix?.[0]?.suite?.filter((a) => a.args?.montant > 0 && (a.args.note || a.args.nom || a.args.poste)); if (!S?.length) return null;
  return S.map((a) => ({ nom: "compte-ajouter", args: { nom: propre(nu(a.args.note || a.args.nom || a.args.poste).replace(/^compte (?:de |d )?/, "")) || "Compte", montant: a.args.montant } }));
}

/** « Mets le compte locatif à 1500 euros » : le solde du compte qui porte ce nom, sans mot perdu. Rend les actions, ou null. */
export function soldeNomme(phrase, E) {
  const M = montants(phrase), m = mois(E); if (!m || M.length !== 1 || M[0].autre || /\?/.test(phrase)) return null; const x = /^(?:(?:non|euh|ok|bon|pardon) )*(?:mets?|mettre|passe|change|corrige) (?:le |mon |ma )?(compte [a-z]+(?: [a-z]+)?) (?:a|est a) X$/.exec(nu(phrase.replace(M[0].texte, " X ")).replace(/\bx\b/, "X")); if (!x) return null;
  const C = m.comptes.filter((c) => nu(c.nom) === x[1]); return C.length === 1 ? [{ nom: "solde", args: { compte: C[0].id, montant: M[0].moins ? -M[0].centimes : M[0].centimes } }] : null;
}

/* --- une dépense déjà notée : son poste, son compte --- */
const AVANT = "(?:(?:non|nan|euh|ah|bon|ok|mais|pardon|en fait|oups|pepite|alors|finalement|tu peux|peux tu|tu pourrais|il faut|faut|je veux|je voudrais|stp|et) )*", ART = "(?:(?:moi|la depense|les depenses|ma depense|mes depenses|depense|le|la|les|l|mon|ma|mes|du|de|des|d) )*", FINIT = "(?: (?:stp|merci|plutot|en fait|finalement|du coup|et pas|pas|et non|au lieu|plutot que)(?: .*)?)?";
const DEPLACE = new RegExp(`^${AVANT}(?:re)?(?:ranger?|ranges|mets?|mettre|mettez|passer?|deplacer?|basculer?|classer?|changer?|bouger?|transferer?) ${ART}([a-z0-9][a-z0-9 ]*?) (?:plutot )?(?:dans|en|vers|sur|au poste|a la categorie|a) (?:(?:le|la|les|l|mes|poste|categorie|mon|ma) )*([a-z][a-z ]*?)${FINIT}$`);
const CEST = new RegExp(`^${AVANT}${ART}([a-z0-9][a-z0-9 ]*?) (?:c est|c|cest|c etait|ca va|va|vont|doi(?:t|vent) (?:etre|aller)|est|sont|ca doit aller) (?:plutot |a ranger |a mettre |pas une? \\w+ mais )?(?:dans|en|pour) (?:(?:le|la|les|l|mes|poste|categorie|mon|ma) )*([a-z][a-z ]*?)${FINIT}$`);
const seul = (s) => (s.length > 3 && s.endsWith("s") ? s.slice(0, -1) : s);
/** « Range les clopes dans autres dépenses », « les clopes c'est dans autres dépenses, pas essence » : { actions }, { reponse }, ou null. */
export function changerDePoste(phrase, E) {
  const m = mois(E); if (!m || montants(phrase).length || /\?/.test(phrase)) return null; const s = nu(phrase), x = DEPLACE.exec(s) || CEST.exec(s); if (!x) return null; const [, quoi, ou] = x; if (/^(?:ca|celle la|celui la|tout|rien|argent|sous)$/.test(quoi)) return null;
  const vers = range(ou, E)?.poste || (/^(?:autres?|divers|le reste|autres? depenses?)$/.test(ou) && m.depenses.find((d) => /^autres?\b/.test(nu(d.nom)))?.id), D = vers && m.depenses.find((d) => d.id === vers); if (!D) return null;
  const T = m.depenses.flatMap((d) => (d.ops || []).filter((o) => o.note && seul(nu(o.note)).includes(seul(quoi)) && (seul(nu(o.note)) === seul(quoi) || ` ${nu(o.note)} `.includes(` ${quoi} `) || ` ${nu(o.note)} `.includes(` ${seul(quoi)} `))).map((o) => ({ d, o }))); if (!T.length) return null;
  const L = T.filter((y) => y.d.id !== D.id); if (!L.length) return { reponse: { texte: `« ${T[0].o.note} » est déjà dans ${D.nom}.` } };
  const plusieurs = L.length > 1 && /\b(?:les|mes|toutes|tous)\b/.test(s.slice(0, s.indexOf(quoi))) ? L : L.length > 1 ? null : L; return { sur: 0.7, actions: (plusieurs || [null]).map((y) => ({ nom: "depense-corriger", args: { ...(y ? { ligne: y.o.id } : { cherche: quoi }), poste: D.id } })) };
}
const PAYE_AVEC = new RegExp(`^${AVANT}(?:(?:c etait|c est|cetait|cest|c|etait|je l ai|je les ai|j ai|on l a|on a|ca a ete|ca) )?(?:(?:paye|payee|payes|payer|regle|reglee|debite|debitee|pris|prise|parti|partie|fait|faite|sorti|preleve)(?: ca)? )?(?:avec|sur|depuis|par|du|via) (?:(?:le|la|mon|ma|notre|l) )?((?:(?:compte|carte|cb)(?: bancaire)? (?:de |du |d )?)?[a-z][a-z0-9 ]{1,24}?)(?: (?:pas|et pas|en fait|stp|merci|du coup|plutot)(?: .*)?)?$`);
/** « C'était avec le compte pro », juste après une dépense notée : c'est ce compte-là qui a payé. { actions }, { reponse }, ou null. */
export function autreComptePaye(phrase, E) {
  const m = mois(E), x = m && !montants(phrase).length && !/\?/.test(phrase) && PAYE_AVEC.exec(nu(phrase)); if (!x || !vientDEtreNotee(m)) return null; const C = trouverComptes(x[1].replace(/^(?:carte|cb)(?: bancaire)?\b/, "compte"), m, E); if (C.length !== 1) return null;
  const y = dernieres(m)[0]; if (!y) return null; const ici = y.o.compte ?? y.d.compte ?? m.comptes[0]?.id; if (ici === C[0].id) return { reponse: { texte: `C’est déjà noté : ${y.o.note || y.d.nom}, ${clair(Math.abs(y.o.montant))}, sur « ${C[0].nom} ».` } };
  return { actions: [{ nom: "depense-corriger", args: { ligne: y.o.id, compte: C[0].id } }] };
}

/* --- déjà payé, et la date dans la phrase --- */
const REGLE = /\s*[,;]?\s*(?:(?:et\s+)?c['’ ]?(?:est|[ée]tait)\s+|tout\s+|(?:les\s+(?:deux|trois|2|3)|le\s+tout)\s+|est\s+|sont\s+)*(?:d[ée]j[àa]\s+)?(?:pay[ée]e?s?|r[ée]gl[ée]e?s?)(?=\s*(?:[,;.!]|et\b|$))/giu, QUAND = "(?:avant hier|hier|ce|cet|cette|aujourd hui|tout a l heure|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: (?:matin|midi|soir|aprem|apres midi|nuit|dernier))?";
const DATEE = new RegExp(`^(?:(?:un|une|du|de la|des|le|la|les|et|mon|ma) )*[a-z]+(?: [a-z]+){0,2} X ${QUAND}$|^${QUAND} (?:(?:un|une|du|de la|des|le|la|les|mon|ma) )*[a-z]+(?: [a-z]+){0,2} X$|^X (?:(?:de|d|du) )?[a-z]+(?: [a-z]+){0,2} ${QUAND}$`);
const sortie = (a) => a.nom === "depense-noter" && !["revenus", "charges"].includes(reconnaitre(a.args.note || "")?.liste), depenses = (lu) => lu.actions.length > 0 && lu.actions.every(sortie) && !lu.question && !lu.reste;
/** « 60 de resto déjà payé », « essence 52,30 ce midi, payé » : la phrase le dit, il n'y a rien à redemander. Rend « j’ai payé… », ou null. */
export function dejaPaye(phrase, E) {
  const s = nu(phrase); if (/\?/.test(phrase) || !montants(phrase).length || !/\b(?:paye|regle)e?s?\b/.test(s) || /\b(?:pas|jamais|bientot|demain|a payer|faut|doit|dois|sera|si|combien|quand|ete paye|suis paye\w*|me paye|j ai|jai|on a|a paye|viens)\b/.test(s)) return null;
  const sans = phrase.replace(REGLE, " ").replace(/\s+([,;.!])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,;.]+|[\s,;.]+$/g, ""); if (sans === phrase.trim() || /\b(?:paye|regle)e?s?\b/.test(nu(sans))) return null;
  const lu = comprendre(sans, { E }), prevue = lu.question?.choix?.find((c) => nu(c.texte) === "deja paye")?.actions?.every(sortie); return depenses(lu) || (prevue && !lu.actions.length) ? `j’ai payé ${sans}` : null;
}
/** « Kebab 9,50 hier soir » : un nom, une somme, un jour passé. C'est une dépense, même si un autre mot ressemble à une question. Rend les actions, ou null. */
export function depenseDatee(phrase, E) {
  const M = montants(phrase); if (/\?/.test(phrase)) return null; const s = nu(M.length === 1 ? phrase.replace(M[0].texte, " X ") : phrase.replace(/(?<![\d.,])\d{1,4}(?:[.,]\d{1,2})?(?![\d.,])(?=\s+\p{L})/u, " X ")).replace(/\bx\b/, "X"); if (!DATEE.test(s)) return null;
  const lu = comprendre(phrase, { E }); return depenses(lu) && lu.actions.length === 1 ? lu.actions : null;
}

/** Tout ce qui n'a qu'une lecture, avant le reste : { redit }, { actions, sur }, { question }, { reponse }, ou null. */
export function semaine9(phrase, E) {
  const paye = dejaPaye(phrase, E); if (paye) return { redit: paye }; const datee = depenseDatee(phrase, E); if (datee) return { actions: datee };
  const bouge = changerDePoste(phrase, E) || autreComptePaye(phrase, E); if (bouge) return bouge;
  const solde = soldeNomme(phrase, E); if (solde) return { actions: solde };
  const C = comptesNommes(phrase, E); if (!C) return null; const A = ajouter(C); if (A.length > 1) return { actions: A };
  return { question: { texte: `Je crée un compte « ${C[0].nom} », avec ${clair(C[0].montant)} ?`, champ: "choix", choix: [{ texte: "Oui, un compte", actions: A }, { texte: "Non", actions: [] }] } };
}
