// Loyers reçus, logements, crédits et simulations : des questions que les autres lecteurs prenaient de travers, et leurs suites (« et sur l'autre ? », « et si je mets 100 ? »).
// semaine7(phrase, vu, E) : vu est la dernière question répondue { phrase, actions }. Rend { reponse } | { actions } | { question } | { redit }, ou null au moindre doute.
import { parcours, auj, bilanDe, moisNom } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { estPassee, somme } from "../calculs/budget.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { opsDe } from "../calculs/mouvements.js";
import { rendementLoyer } from "../calculs/rapporte.js";
import { estLoyer, louesDe } from "../calculs/loyers.js";
import { nu, bien } from "./mots.js";
import { montants } from "./nombres.js";
import { periodeDe } from "./periodes.js";
import { creditCite } from "./avoirs.js";
import { garde as prudence } from "./prudence.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), riche = () => parcours() === "patrimoine", mois = (E) => E.mois?.[E.courant];
const pct = (v) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`, pct1 = (v) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`, enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || ""), le = (j) => (j === 1 ? "1er" : j), jourDit = (d) => new Date(`${d}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
const DEB = /^(?:(?:et|bon|alors|dis|dis moi|pepite|euh|ok|du coup|au fait|stp|s il te plait) )+/, net = (s) => s.replace(DEB, ""), COMBIEN = /\b(?:combien|cb|cmb|conbien)\b/, DEMANDE = /\b(?:combien|cb|cmb|conbien|quel\w*|c est quoi|c quoi|a combien)\b/, SI = /\b(?:si|simul\w*|imagin\w*|suppos\w*)\b/;
const plat = (x) => nu(x).split(" "), CREUX = new Set("mon ma mes notre nos le la les l du de des d un une rue avenue boulevard place chemin allee pour sur bien biens logement logements immobilier residence principale deux trois".split(" "));

/* --- « j'ai touché combien de loyers en janvier ? », « combien de loyers je touche par mois ? » --- */
const TOUCHE = /\b(?:touch\w*|recu\w*|recois|recoit|percu\w*|percoi\w*|encaiss\w*|gagn\w*|rapport\w*|rentr\w*|tomb\w*|arriv\w*)\b/, PASSE = /\b(?:j ai|jai|on a|ont|sont|m a|nous avons|est) (?:deja |bien )?(?:touche|recu|percu|encaisse|gagne|rapporte|rentre|tombe|arrive)\w*\b/;
const loyersDemandes = (s) => /\bloyers?\b/.test(s) && COMBIEN.test(s) && TOUCHE.test(s) && !SI.test(s) && !/\b(?:impots?|taxe\w*|charges?|pay\w*|pourquoi|comment|augment\w*|dois|doit|rendement)\b/.test(s) && !/\d+ (?:euros?|e)\b/.test(s);
/** Ce qui est arrivé entre deux dates : les loyers notés sur les biens, puis ceux cochés dans le mois sans bien en face. */
function recus(E, du, au) {
  const L = [], lies = new Set(), B = riche() ? E.actifs.filter((a) => classeDe(a).groupe === "immobilier" && !classeDe(a).dette) : [];
  for (const a of B) { let t = 0; for (const o of opsDe(a)) if (o.t === "revenu" && o.montant > 0) { for (const l of o.lie || []) if (l.cle) lies.add(`${l.cle} ${l.id}`); if (o.d >= du && o.d <= au) t += o.montant; } if (t) L.push({ nom: a.nom, montant: t }); }
  for (const [cle, m] of Object.entries(E.mois)) if (cle >= du.slice(0, 7) && cle <= au.slice(0, 7)) for (const x of m.revenus) if (estLoyer(x) && estPassee(x) && x.montant > 0 && !lies.has(`${cle} ${x.id}`)) { const y = L.find((z) => z.ligne && z.nom === x.nom); if (y) y.montant += x.montant; else L.push({ nom: x.nom, montant: x.montant, ligne: true }); }
  return L.sort((a, b) => b.montant - a.montant);
}
const noms = (L) => `${L.slice(0, 6).map((x) => `${x.nom} ${eur(x.montant)}`).join(", ")}${L.length > 6 ? `, et ${L.length - 6} autres` : ""}`;
function loyersTouches(s, phrase, E, P0 = null) {
  if (!P0 && !loyersDemandes(s)) return null; const m = mois(E), B = riche() ? louesDe(E) : [], lignes = m.revenus.filter((x) => estLoyer(x) && x.montant > 0); if (!lignes.length && !B.length) return null;
  const cite = B.filter((a) => plat(a.nom).some((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !CREUX.has(w) && ` ${s} `.includes(` ${w} `))); if (cite.length === 1 && !P0) return null; // un seul bien : sa réponse à lui existe déjà
  const P = P0 || periodeDe(phrase, auj()), par = /\b(?:par|chaque|tous les) mois\b/.test(s) && !PASSE.test(s), an = auj().slice(0, 4);
  if (!par && !P0 && B.length && (!P || (!P.mois && P.du === `${an}-01-01`))) { const T = recus(E, `${an}-01-01`, auj()); if (T.length && !T.some((x) => x.ligne)) return null; } // toute l'année, tout est sur les fiches : la réponse d'avant, avec le rendement
  if (par || (!P && !PASSE.test(s))) {
    const L = lignes.length ? lignes.map((x) => ({ nom: x.nom, montant: x.montant })) : B.filter((a) => a.loyer > 0).map((a) => ({ nom: a.nom, montant: a.loyer })); if (!L.length) return null; const ici = recus(E, `${auj().slice(0, 7)}-01`, auj());
    return dit(`${eur(somme(L, (x) => x.montant))} de loyers par mois${L.length > 1 ? ` : ${noms(L)}` : ` : ${L[0].nom}`}. ${ici.length ? `Ce mois-ci, ${eur(somme(ici, (x) => x.montant))} sont notés comme arrivés.` : "Ce mois-ci, rien n’est encore noté comme arrivé."}`);
  }
  const du = P ? P.du : `${an}-01-01`, au = P ? P.au : auj(), quand = P ? P.dit : "cette année", L = recus(E, du || "2000-01-01", au), la = au.slice(0, 7) >= auj().slice(0, 7), pas = la ? (E.mois[auj().slice(0, 7)] || m).revenus.filter((x) => estLoyer(x) && x.montant > 0 && !estPassee(x)) : [];
  const attendus = pas.length ? ` Pas encore ${pas.length > 1 ? "arrivés" : "arrivé"} : ${enListe(pas.map((x) => `${x.nom} ${eur(x.montant)}`))}.${L.length ? "" : ` Quand un loyer arrive, dis-moi « ${pas[0].nom.toLowerCase().replace(/\bt(?=\d)/, "T")} arrivé » : je le coche.`}` : "";
  return dit(L.length ? `Tu as touché ${eur(somme(L, (x) => x.montant))} de loyers ${quand}${L.length > 1 ? ` : ${noms(L)}` : ` : ${L[0].nom}`}.${attendus}` : `Aucun loyer noté comme arrivé ${quand}.${attendus}`);
}

/* --- un crédit : sa mensualité, son taux, ce qui est déjà remboursé --- */
const PRET = /\b(?:credits?|prets?|emprunts?)\b/, AUTRE_PRET = /\b(?:un|une|autre|nouveau|prendre|demander|obtenir|avoir|emprunter|usure|endettement|carte|conso renouvelable|renegoci\w*|racheter|rachat|assurance|moyens?|marche|en ce moment|actuels?|actuellement|bons?|banques?|20\d\d)\b/, MENS = /\b(?:mensualites?|mensualitee?s?|echeances?)\b/;
const chargesCredit = (s, E) => { const L = (mois(E)?.charges || []).filter((c) => c.montant > 0 && /\b(?:credits?|prets?|emprunts?|mensualites?)\b/.test(nu(c.nom)) && !/\bassurance\b/.test(nu(c.nom))), W = s.split(" ").filter((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !/^(?:credits?|prets?|emprunts?|mensualites?|mois|combien|quel\w*|est|mon|mes|par|coute|paye|paie|pour|les|que|quoi)$/.test(w)), K = L.filter((c) => plat(c.nom).some((w) => W.includes(w))); return K.length ? K : L; };
const DIT = { mensualite: "ta mensualité", taux: "le taux", rembourse: "ce que tu as emprunté au départ" };
/** creditDit (avoirs.js) passe ici pour ce que ces trois mots demandent. */
export function creditPlus(L, sur) {
  if (!DIT[sur]) return null; const nom = (x) => `« ${x.nom} »`, du = (x) => mesurer(x).valeur, manque = (x) => `${nom(x)} : je n’ai pas ${DIT[sur]}. Ouvre sa fiche, puis « Modifier », et note-le.`.replace("note-le", sur === "mensualite" ? "note-la" : "note-le");
  if (sur === "mensualite") { const K = L.filter((x) => x.mensualite > 0), M = L.filter((x) => !(x.mensualite > 0)); return [...K.map((x) => `${nom(x)} : ${eur(x.mensualite)} par mois${typeof x.taux === "number" ? `, à ${pct(x.taux)}` : ""}.`), ...(K.length > 1 ? [`En tout : ${eur(somme(K, (x) => x.mensualite))} par mois.`] : []), ...M.map(manque)].join("\n"); }
  if (sur === "taux") return L.map((x) => (typeof x.taux === "number" ? `${nom(x)} : ${pct(x.taux)} par an${x.mensualite > 0 ? `, pour ${eur(x.mensualite)} par mois` : ""}.` : manque(x))).join("\n");
  return L.map((x) => { const p = x.emprunte - du(x); return !(x.emprunte > 0) ? `${manque(x)} Il te reste ${eur(du(x))} à rembourser.` : p <= 0 ? `${nom(x)} : rien n’est encore remboursé d’après ce que tu as noté. Il reste ${eur(du(x))}, sur ${eur(x.emprunte)} empruntés.` : `${nom(x)} : tu as déjà remboursé ${eur(p)} sur ${eur(x.emprunte)}, soit ${pct1((p / x.emprunte) * 100)}. Il reste ${eur(du(x))}.`; }).join("\n");
}
const surQuoi = (s) => (/\btaux\b/.test(s) && !MENS.test(s) && !SI.test(s) ? "taux" : /\b(?:ai|a|avons|avait|deja) (?:je |on |t on |nous )?(?:deja |bien )?rembourse\w*\b/.test(s) && !/\b(?:reste\w*|rembourser)\b/.test(s) ? "rembourse" : MENS.test(s) || (/\b(?:par|chaque|tous les|au|du) mois\b/.test(s) && /\b(?:coute\w*|pay\w*|pai\w*|rembourse\w*|sort\w*|prel\w*|part|c est|est|fait)\b/.test(s)) ? "mensualite" : null);
function credit(s, phrase, E) {
  const sur = surQuoi(s), chez = /\b(?:sur|pour|de) (?:la |ma |notre )(?:maison|voiture)\b/.test(s); if (!sur || !(PRET.test(s) || (MENS.test(s) && DEMANDE.test(s)) || (chez && sur === "rembourse") || (sur === "mensualite" && /\b(?:je|on) rembourse\b/.test(s)) || (sur === "rembourse" && /\b(?:combien|cb) (?:on |j |t )?(?:a |ai )?(?:on |je )?(?:deja )?rembourse$/.test(s) && riche())) || SI.test(s) || AUTRE_PRET.test(s) || /\d{2,}/.test(s) || !(DEMANDE.test(s) || /^(?:la |ma |les |mes |le |mon )?(?:montant (?:de |du |des )?)?(?:la |ma |mes |les )?(?:mensualites?|taux)\b/.test(s)) || /\b(?:pourquoi|comment|changer?|baisser?|augmenter?|locataires?|loyers?|fini\w*|quand)\b/.test(s)) return null;
  if (sur === "taux" && !/\b(?:mon|mes|ma|notre|nos)\b/.test(s) && !(riche() && creditCite(s, E).precis)) return null;
  const D = riche() ? E.actifs.filter((x) => classeDe(x).dette && mesurer(x).valeur > 0) : [];
  if (D.length) { const { L } = creditCite(s, E); if (L.length) return { actions: [A("lire", { quoi: "dette", sur, ...(L.length === 1 ? { id: L[0].id, nom: L[0].nom } : { ids: L.map((x) => x.id), nom: "crédit" }) })] }; return null; }
  if (sur !== "mensualite") return null; const K = chargesCredit(s, E); if (!K.length) return PRET.test(s) ? dit("Je ne vois pas de crédit dans ce que tu as noté. Donne-moi sa mensualité, par exemple « mon crédit voiture, 210 euros par mois », et je la mets dans tes charges.") : null;
  return dit(K.length === 1 ? `« ${K[0].nom} » : ${eur(K[0].montant)} par mois${K[0].jour ? `, le ${le(K[0].jour)}` : ""}.` : `${K.map((c) => `« ${c.nom} » : ${eur(c.montant)} par mois.`).join("\n")}\nEn tout : ${eur(somme(K, (c) => c.montant))} par mois.`);
}
// « Et sur l'autre ? », « et celui du T2 ? », « et la mensualité ? », juste après un crédit : la même question.
const AUTRE = /^(?:(?:sur|pour|dans|chez) )?(?:l |les |le |la |mon |mes |celui |celle )*(?:autres?|deuxieme|second\w*)(?: (?:credits?|prets?|emprunts?))?(?: (?:alors|c est combien|combien|reste combien))*$/;
function suiteCredit(s, phrase, vu, E) {
  const a = vu.actions?.length === 1 && vu.actions[0].nom === "lire" && vu.actions[0].args.quoi === "dette" ? vu.actions[0].args : null; if (!a || !riche() || montants(phrase).length || !/^(?:et|mais|pareil|idem|sinon)\b/.test(s) || s.split(" ").length > 9) return null;
  const t = net(s).replace(/\blautre/, "l autre"), sur = a.sur || "tout", D = E.actifs.filter((x) => classeDe(x).dette && mesurer(x).valeur > 0), ids = a.ids || (a.id ? [a.id] : []), rend = (L, quoi) => ({ actions: [A("lire", { quoi: "dette", sur: quoi, ...(L.length === 1 ? { id: L[0].id, nom: L[0].nom } : { ids: L.map((x) => x.id), nom: "crédit" }) })] });
  if (AUTRE.test(t) && ids.length) { const L = D.filter((x) => !ids.includes(x.id)); return L.length ? rend(L, sur) : dit(`Je ne vois pas d’autre crédit dans ton patrimoine que « ${D.find((x) => ids.includes(x.id))?.nom || "celui-là"} ».`); }
  const neuf = /^(?:(?:c est |a )?(?:quoi |combien )?(?:la |ma |sa |les |mes )?mensualites?)(?: (?:c est combien|combien|alors))*$/.test(t) ? "mensualite" : /^(?:(?:c est |a )?(?:quoi |combien |quel )?(?:le |mon |son )?taux)(?: (?:c est combien|combien|alors))*$/.test(t) ? "taux" : /^(?:(?:j ai|on a|c est) )?(?:deja )?(?:rembourse (?:combien|quoi)|combien (?:j ai |on a |de )?(?:deja )?rembourse)/.test(t) ? "rembourse" : null; if (neuf) return rend(ids.length ? D.filter((x) => ids.includes(x.id)) : D, neuf);
  if (!/^(?:(?:sur|pour|le|la|les|l|du|de|des|d|celui|celle|ceux|mon|ma|mes|credit|pret|emprunt) )*(?:[a-z]+|[tf]\d)(?: (?:alors|c est combien|combien))*$/.test(t)) return null; const { L, precis } = creditCite(t, E); return precis && L.length ? rend(L, sur) : null;
}

/* --- ce qu'un logement a coûté, et ce qu'il rapporte --- */
const pierre = (E) => E.actifs.filter((a) => { const c = classeDe(a); return c.groupe === "immobilier" && !c.dette && !["scpi", "opci"].includes(c.id) && !/^scpi\b/.test(nu(a.nom)); });
const TOUS = /\b(?:mes|nos|les|des|ces) (?:(\d|deux|trois|quatre) )?(?:logements?|biens?(?: immobiliers?)?|apparts?|appartements?|locations?|maisons?|studios?)\b/;
/** Les logements que ces mots désignent : par leur nom, leur sorte, ou tous. */
function logements(s, E) {
  const B = pierre(E), x = TOUS.exec(s), T = B.map((a) => ({ a, n: plat(a.nom).filter((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !CREUX.has(w) && ` ${s} `.includes(` ${w} `)).length })), haut = Math.max(0, ...T.map((y) => y.n)); if (haut) return T.filter((y) => y.n === haut).map((y) => y.a);
  if (x) { const n = { deux: 2, trois: 3, quatre: 4 }[x[1]] || +x[1] || 0, L = louesDe(E).filter((a) => B.includes(a)); return n && L.length === n ? L : B; }
  const k = /\b(?:maison|residence principale|appart|appartement|logement)\b/.test(s) ? B.filter((a) => a.classe === "residence") : /\bstudio\b|\b[tf]\d\b/.test(s) ? [] : null; return k && k.length ? k : /\b(?:maison|appart|appartement|logement)\b/.test(s) && B.length === 1 ? B : [];
}
const PRIX = /\bprix d achat\b|\bcout d achat\b|\b(?:combien|cb|cmb|conbien)\b.*\b(?:j ai|on a|je l ai|avons|ai je|a t on) (?:deja )?(?:paye|achete)\b|\b(?:j ai|on a|je l ai|avons) (?:deja )?(?:paye|achete)\b.*\b(?:combien|cb|cmb|conbien)\b|\b(?:combien|cb|cmb|conbien)\b.*\b(?:m a|nous a|m ont|nous ont|a) (?:deja )?coute\b|\b(?:m a|nous a|m ont|nous ont|a) (?:deja )?coute (?:combien|cb)\b/;
const PAS_PRIX = /\b(?:loyers?|charges?|assurances?|taxes?|credits?|prets?|interets?|mensualites?|electricite|edf|eau|gaz|internet|notaire|meubles?|travaux|par mois|ce mois|mois ci|hier|semaine|courses|action\w*|parts?|cryptos?|etfs?|vaut|valeur|vend\w*|change|changer|modifi\w*|corrig\w*|mets?|note)\b/;
function achat(s0, E, impose = null) {
  const s = s0.replace(/\bjai\b/g, "j ai").replace(/\bma (?=(?:deja )?(?:coute|couter)\b)/g, "m a "); if (!riche() || (!impose && (!PRIX.test(s) || PAS_PRIX.test(s.replace(/\bparts? de scpi\b/, "scpi")) || SI.test(s)))) return null; const K = /\bscpi\b/.test(s) ? E.actifs.filter((a) => a.classe === "scpi") : [], L = impose || (K.length ? K : logements(s, E)); if (!L.length) return null;
  const un = (a) => { const ops = opsDe(a).filter((o) => o.t === "achat"), o0 = ops.find((o) => o.initial) || ops[0], p = o0?.montant || (!a.ops?.length && a.cout) || 0, plus = somme(ops.filter((o) => o !== o0), (o) => o.montant || 0); return p > 0 ? `« ${a.nom} » : ${eur(p)} à l’achat${o0?.d ? `, le ${jourDit(o0.d)}` : ""}${plus ? `, plus ${eur(plus)} de travaux ajoutés depuis. En tout : ${eur(p + plus)}` : ""}.` : `« ${a.nom} » : je n’ai pas son prix d’achat. Ouvre sa fiche, puis « Modifier », et note ce que ça t’a coûté.`; };
  return dit(L.slice(0, 6).map(un).join("\n"));
}
const RENTABLE = /\b(?:plus|moins|mieux) rentables?\b|\brapport\w* le (?:plus|moins)\b|\b(?:meilleur|plus gros|plus haut|plus bas) rendement\b|\bcompar\w*\b.*\b(?:rendements?|rentabilites?)\b/, LOGE = /\b(?:logements?|apparts?|appartements?|locations?|studios?|[tf]\d|biens? (?:immobiliers?|loues?)|biens?|immeubles?|locatifs?)\b/;
function rentable(s, E) {
  if (!riche() || !RENTABLE.test(s) || !LOGE.test(s) || SI.test(s) || /\b(?:acheter|investir|choisir|devrais|faut|ville|quartier)\b/.test(s)) return null; const B = louesDe(E); if (!B.length) return null;
  const R = B.map((a) => ({ a, r: rendementLoyer(a, auj()) })).filter((x) => x.r), K = R.filter((x) => x.r.brut !== null), M = R.filter((x) => x.r.brut === null), bas = /\b(?:moins rentables?|le moins|plus bas)\b/.test(s); if (!K.length && !M.length) return null;
  const lignes = K.map(({ a, r }) => `« ${a.nom} » : ${pct1(r.brut)} brut${r.net === null ? "" : `, ${pct1(r.net)} net de charges`}.`), T = [...K].sort((x, y) => (bas ? 1 : -1) * (x.r.brut - y.r.brut)), seul = T.length > 1 && T[0].r.brut !== T[1].r.brut ? T[0] : null;
  return dit([...lignes, ...M.map(({ a, r }) => `« ${a.nom} » : il me manque ${enListe(r.manque.filter((k) => k !== "charges").map((k) => ({ loyer: "ton loyer du mois", cout: "ce que le bien t’a coûté" })[k]))}.`), ...(seul ? [`Le rendement le plus ${bas ? "bas" : "haut"} est celui de « ${seul.a.nom} ».`] : []), ...(K.length ? ["C’est un an de loyers divisé par ce que le bien t’a coûté, sans le crédit ni les impôts. Un calcul sur tes chiffres, pas un avis."] : [])].join("\n"));
}
// « Mon appart vaut 245000 », sans « euros » : la même phrase, écrite en entier.
const VAUT = /^(?:(?:et|bon|alors|voila) )*(mon|ma|notre|l) (apparts?|appartement|maison|logement|studio|duplex|loft|villa|[tf]\d) (?:(?:vaut|est a|est de|est estimee? a|est evaluee? a|est estimee?|vaudrait|fait|cote) )(?:environ |a peu pres |maintenant |aujourd hui |autour de |dans les )?\d[\d ]*(?: ?(?:k|euros?|e|balles))?(?: (?:maintenant|aujourd hui|environ|a peu pres))?$/;
const AJOUTE = /^(?:ajoute\w*|note\w*|mets?|rajoute\w*) (mon|ma|notre) (apparts?|appartement|maison|logement|studio|villa) (?:a|de|pour|qui vaut) \d[\d ]*(?: ?(?:k|euros?|e|balles))?$/;
function vaut(s, phrase) {
  const x = !/\?/.test(phrase) && (VAUT.exec(s) || (!riche() && AJOUTE.exec(s))), M = x && montants(/\d\s*(?:k\b|k€|€|euros?|balles)/i.test(phrase) ? phrase : phrase.replace(/(\d[\d\s.]*\d)(?!.*\d)/, "$1 euros")); if (!x || M.length !== 1 || M[0].centimes < 1000000) return null; const mot = x[2].startsWith("appart") ? "appartement" : x[2];
  const y = `${/^(?:maison|villa)$/.test(mot) ? (x[1] === "notre" ? "notre" : "ma") : x[1] === "notre" ? "notre" : "mon"} ${/^[tf]\d$/.test(mot) ? mot.toUpperCase() : mot} vaut ${M[0].centimes / 100} euros`; return nu(y) === s ? null : { redit: y };
}

/* --- « mon épargne me rapporte combien par an ? » : les intérêts, pas ce qu'elle met de côté --- */
const RAPPORTE = /^(?:(?:ca|est ce que|combien|cb|cmb) )*(?:(?:mon|notre|l) epargne|mes economies|mes livrets|mon argent de cote|l argent (?:de cote|que j ai de cote)) (?:elle |ils |il |ca )?(?:me |m |nous )?(?:rapporte\w*|donne|produit|fait gagner)(?: (?:combien|cb|quoi|d interets?|en interets?))*(?: (?:par an|chaque annee|en un an|a l annee|cette annee|tous les ans|sur un an|sur l annee|par mois))*$/;
const RAPPORTE2 = /^(?:combien|cb|cmb) (?:ca |est ce que )?(?:me |m |nous )?(?:rapporte\w*|produit|donne) (?:(?:mon|notre|l) epargne|mes economies|(?:mon|l) argent de cote|mes livrets)(?: (?:par an|chaque annee|en un an|a l annee|cette annee|tous les ans|sur un an|par mois))*$/;
const rapporte = (s) => (riche() && (RAPPORTE.test(s) || RAPPORTE2.test(s)) && COMBIEN.test(s) && !/\bmes livrets\b/.test(s) ? { redit: "mes livrets me rapportent combien par an ?" } : null);

/* --- « rappelle-moi la mensualité », « rappelle-moi combien je paye d'internet » : une valeur déjà notée, pas une alarme --- */
const RAPPELLE = /^\s*(?:(?:dis|pépite|pepite|stp|bon|et|alors|ok)[\s,]+)*(?:(?:tu\s+)?peux[\s-]*(?:tu\s+)?|tu\s+pourrais\s+)?(?:me\s+)?(?:rap+el+es?|rap+el+er|redis|redire|redonne[rz]?|remontre[rz]?)(?:[\s-]*moi|\s+me)?[\s,]+(?=\S)/iu;
const VALEUR = /^(?:combien\b|cb\b|quel\w* (?:est|sont|etait)\b|c est (?:quoi|combien)\b|ce qu il me reste\b|ce que je (?:paye|paie|gagne|depense|dois)\b|ce que c est\b|(?:le|la|les|l|mon|ma|mes) )/, ALARME = /\b(?:demain|ce soir|ce matin|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|dans \w+ (?:jours?|semaines?|mois|heures?)|le \d{1,2}|chaque|quand|avant|a \d{1,2} ?h\w*|semaine prochaine|mois prochain|en (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)|echeance|rendez vous|rdv)\b/;
// « Internet : 35 € par mois, le 10. » : la charge ou le revenu que la phrase nomme, s'il n'y en a qu'un.
function ligneDite(s, E) {
  const W = s.split(" ").filter((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !/^(?:combien|quel\w*|est|sont|quoi|que|qui|paye|paie|payer|coute|coutent|touche|recois|gagne|pour|par|mois|chaque|les|des|mon|mes|notre|nos|montants?|prix|somme|total|tarif|charge|facture|abonnement|abo|ca|euros?)$/.test(w)), m = mois(E); if (!W.length) return null;
  const L = [...m.charges, ...m.revenus].filter((x) => x.montant > 0 && W.every((w) => plat(x.nom).includes(w))); return L.length === 1 ? dit(`« ${L[0].nom} » : ${eur(L[0].montant)} par mois${L[0].jour ? `, le ${le(L[0].jour)}` : ""}.`) : null;
}
function rappelle(phrase, vu, E) {
  const x = RAPPELLE.exec(phrase); if (!x) return null; const reste = phrase.slice(x[0].length).replace(/[\s.!?]+$/, ""), s = nu(reste); if (!VALEUR.test(s) || ALARME.test(s)) return null;
  const listes = /^(?:mes|les) (?:charges|revenus|abonnements|depenses|loyers)$/.test(s), y = seule(`${reste} ?`, E) || (!listes && ligneDite(s, E)); return y || (listes || !/^(?:le|la|les|l|mon|ma|mes) /.test(s) ? { redit: `${reste} ?` } : null);
}

/* --- les suites --- */
// « Et pour 2026 ? », après l'impôt de 2027.
function suiteImpot(s, vu) {
  const a = vu.actions?.length === 1 && vu.actions[0].nom === "lire" && vu.actions[0].args.quoi === "impot-annee" ? vu.actions[0].args : null, x = a && /^(?:(?:et|mais|alors|sinon|pareil|idem|ok) )*(?:(?:pour|en|sur|de|l impot|celui|c est combien|combien) )*(?:(20\d\d)|(l an prochain|l annee prochaine|l annee d apres)|(cette annee)|(l an dernier|l annee derniere|l an passe|l annee d avant|l annee passee))(?: (?:alors|c est combien|combien|du coup))*$/.exec(s); if (!x) return null;
  const ici = +auj().slice(0, 4); return { actions: [A("lire", { quoi: "impot-annee", annee: x[1] ? +x[1] : x[2] ? ici + 1 : x[3] ? ici : ici - 1 })] };
}
// « Et si je mets 100 ? », « et sur 20 ans ? », « et à 5 % ? » : la simulation d'avant, avec ce seul changement.
const NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, dix: 10, douze: 12, quinze: 15, vingt: 20, "vingt cinq": 25, trente: 30 }, ANS = /(\d{1,2}|vingt[- ]cinq|un|deux|trois|quatre|cinq|six|sept|huit|dix|douze|quinze|vingt|trente)\s*(?:ans?|ann[ée]es?)(?!\p{L})/iu, TAUX = /(\d+(?:[.,]\d+)?)\s*(?:%|pour\s?cents?|pourcents?)/i;
const LIBRES = new Set("et si je j jen on mets met mettais mettait mettrais place placais verse versais versait mettre avec a au aux de du d pour sur pendant durant dans en plutot seulement juste que par mois chaque tous les mensuel mensuels euros e balles taux rendement ca fait ferait donne donnerait combien cb quoi alors etait serait passe le la l depart debut un une coup fois seule capital emprunte empruntais emprunter prends vise veux voulais c est sinon ok mais bon cote somme mensualite duree lieu".split(" "));
function suiteSimulation(s, phrase, vu) {
  const a = vu.actions?.length === 1 && vu.actions[0].nom === "simuler" ? vu.actions[0].args : null; if (!a || !/\d|\b(?:un|deux|trois|cinq|dix|quinze|vingt|trente)\b/.test(s) || s.split(" ").length > 14 || !/^(?:et|si|avec|sur|a|pendant|mais|alors|ok|bon|sinon|plutot|pour|dans)\b/.test(s)) return null;
  let r = phrase; const t = TAUX.exec(r); if (t) r = r.replace(t[0], " "); const n = ANS.exec(r); if (n) r = r.replace(n[0], " "); const M = montants(/\d\s*(?:€|euros?|k|balles)/i.test(r) ? r : r.replace(/(\d+(?:[\s.]\d{3})*(?:,\d+)?)(?!.*\d)/, "$1 euros")), reste = nu(r).replace(/\d+/g, " ").split(" ").filter(Boolean);
  if (M.length > 1 || (!t && !n && !M.length) || !reste.every((w) => LIBRES.has(w))) return null; const v = M[0]?.centimes, ans = n ? NB[nu(n[1])] || +n[1] : null, plus = { ...(t ? { taux: parseFloat(t[1].replace(",", ".")) } : {}), ...(ans ? { annees: ans } : {}) }; if ((ans && ans > 50) || (v !== undefined && !(v > 0))) return null;
  if (v === undefined) return { actions: [A("simuler", { ...a, ...plus })] }; const q = nu(phrase), mensuel = /\b(?:par mois|chaque mois|tous les mois|mensuels?)\b/.test(q), depart = /\b(?:depart|debut|d un coup|en une fois|une seule fois|capital)\b/.test(q), avec = (k) => [A("simuler", { ...a, ...plus, [k]: v })];
  if (a.outil === "credit") return mensuel ? null : { actions: avec("montant") }; if (a.outil === "objectif") return mensuel || depart ? null : { actions: avec("cible") };
  if (mensuel || (!depart && a.versement && !a.capital)) return { actions: avec("versement") }; if (depart || (a.capital && !a.versement)) return { actions: avec("capital") };
  return { question: { texte: `${eur(v)}, c’est chaque mois ou au départ ?`, attend: null, choix: [{ texte: "Chaque mois", actions: avec("versement") }, { texte: "Au départ", actions: avec("capital") }] } };
}
// « Et si je mets 500 de côté ? », après « il va me rester combien ? » : ce qu'il resterait, rien n'est noté.
const JEMETS = /^(?:(?:et|mais|alors|ok|bon) )*si (?:je|j|on) (?:mets?|mettais|en mets|garde|place|verse|epargne|economise)(?: juste| seulement| plutot)? \d[\d ]*(?:euros?|e|balles)?(?: ?(?:de cote|a gauche|sur (?:mon |le )?livret(?: a)?))?(?: (?:ce mois ci|du coup|(?:il |ca )?(?:me |va me )?(?:reste\w*|laisse) (?:quoi|combien)|combien il (?:me |va me )?reste\w*|ca donne quoi|ca fait (?:quoi|combien)))*$/;
function suiteReste(s, phrase, vu, E) {
  const a = vu.actions?.length === 1 && vu.actions[0].nom === "lire" && vu.actions[0].args.quoi === "reste" ? vu.actions[0].args : null, m = mois(E); if (!a || a.achat || a.sans || a.nom || a.mois || !m?.genere || !JEMETS.test(s)) return null; const M = montants(phrase); if (M.length !== 1 || !(M[0].centimes > 0)) return null;
  const b = bilanDe(m), v = b.finApres - Math.max(0, M[0].centimes - (b.gelReste || 0)), fin = `fin ${moisNom(m.cle)}`; return dit(`${v < 0 ? `Il te manquerait ${eur(-v)} ${fin}` : `Il te resterait ${eur(v)} ${fin}`}, au lieu de ${eur(b.finApres)}.${b.gelReste ? ` Tes ${eur(b.gelReste)} gelés sont déjà comptés.` : ""} Je n’ai rien noté.`);
}
// « Et le T2 ? », après « combien j'ai payé mon studio ? » ; « et en décembre ? », après les loyers.
function suiteLogement(s, phrase, vu, E) {
  if (!/^(?:et|mais|pareil|idem|sinon)\b/.test(s) || s.split(" ").length > 8 || montants(phrase).length) return null; const v = nu(vu.phrase || ""), t = net(s);
  if (loyersDemandes(v)) { const P = periodeDe(phrase, auj()); return P && !P.floue ? loyersTouches(v, phrase, E, P) : null; }
  if (!riche() || !PRIX.test(v) || PAS_PRIX.test(v)) return null; const avant = logements(v, E); if (!avant.length) return null; const L = AUTRE.test(t) ? pierre(E).filter((a) => !avant.includes(a)) : logements(t, E); return L.length ? achat(v, E, L) : null;
}

/** Une question entière, sans rien avant. */
function seule(phrase, E) { const s = nu(phrase), t = net(s) || s; return credit(t, phrase, E) || loyersTouches(t, phrase, E) || achat(t, E) || rentable(t, E) || rapporte(t) || vaut(s, phrase) || null; }
export function semaine7(phrase, vu, E) {
  const s = nu(phrase); if (!s || s.length > 140 || !mois(E)) return null;
  const suivie = vu && (suiteReste(s, phrase, vu, E) || suiteLogement(s, phrase, vu, E)); if (suivie) return { ...suivie, dite: vu }; // le sujet reste le même : « et si je mets 300 ? » peut suivre
  return (vu && (suiteCredit(s, phrase, vu, E) || suiteImpot(s, vu) || suiteSimulation(s, phrase, vu))) || rappelle(phrase, vu, E) || seule(phrase, E);
}

/* --- à qui est ce qu'on ajoute ? --- */
// « Notre maison vaut 245 000 € », dans un foyer à plusieurs : au nom du foyer s'il a une part commune, sinon elle demande. Un prénom dit gagne.
const PERSO = /^(?:livret-a|ldds|lep|livret-jeune|pel|cel|pea|pea-pme|per)$/, perso = (a) => PERSO.test(a.args.classe || bien(a.args.nom)?.classe || "") || /^(?:pea|per)$/.test(a.args.enveloppe || ""); // un livret A ou un PEA est toujours au nom d'une seule personne
/** Dans un foyer à plusieurs, une nouvelle ligne dit à qui elle est. */
export function auNomDe(qui, E) { const G = E.personnes || [], x = G.length > 1 && (G.find((y) => y.id === qui) || G[0]); return x ? (x.commun ? ", en commun" : x.nom ? `, au nom ${/^[aeiouyhàâéèêîôû]/i.test(x.nom) ? "d’" : "de "}${x.nom}` : "") : ""; }
export function aQuiEst(p, phrase, E) {
  const G = E.personnes || []; if (G.length < 2 || !p?.actions || !riche() || prudence(phrase, E)) return p; const s = ` ${nu(phrase)} `, neuf = (a) => a.nom === "actif-mettre" && !a.args.qui && !a.args.id && !E.actifs.some((x) => nu(x.nom) === nu(a.args.nom || "")), dits = G.filter((x) => x.nom && !x.commun && new RegExp(` (?:de |d |a |pour )${nu(x.nom)} `).test(s)), commun = G.find((x) => x.commun), nous = / (?:notre|nos|nous|a nous deux) /.test(s);
  const qui = dits.length === 1 ? dits[0].id : nous && commun && !p.actions.some((a) => neuf(a) && perso(a)) ? commun.id : null; if (!qui && !nous) return p; const mettre = (L) => L.map((a) => (neuf(a) ? { ...a, args: { ...a.args, qui } } : a));
  if (qui) return { ...p, actions: mettre(p.actions), ...(p.question?.choix ? { question: { ...p.question, choix: p.question.choix.map((c) => (c.suite ? { ...c, suite: mettre(c.suite) } : c)) } } : {}) };
  return p.actions.length === 1 && !p.question && neuf(p.actions[0]) ? { aQui: { texte: "C’est à qui ?", attend: null, choix: G.filter((x) => !x.commun || !perso(p.actions[0])).slice(0, 6).map((x) => ({ texte: x.nom || "Sans nom", actions: [{ ...p.actions[0], args: { ...p.actions[0].args, qui: x.id } }] })) } } : p;
}
