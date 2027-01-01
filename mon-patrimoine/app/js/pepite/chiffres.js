// Les questions sur ses propres chiffres, et les gestes dits de travers : « cb en kebab ce mois ci », « pas 150, 130 », « on coupe en 2 le cado de maman 70 euro ».
// L'intention vient du classeur (services/intentions.js). Ici, on cherche la réponse dans ce qui est noté, et rien d'autre.
//
// chiffres(phrase, id, E) ->
//   { actions: [{ nom, args }], apres }   une lecture ou un geste du registre (actions.js). Un geste passe toujours par le récapitulatif.
//   { reponse: { texte, action, essais } }  une réponse écrite avec ses chiffres
//   null                                  la réponse n'est pas dans l'appli, ou la phrase n'est pas assez claire
// Règle : aucun montant qui ne vienne pas de ses données ou de sa phrase. Ce qui manque est dit.
import { auj, bilanDe, parcours, moisReel as calendrier, moisNom, deMois, moisFini } from "../etat.js";
import { decaler, depense, depenseVue, estPassee, prevuVu, somme } from "../calculs/budget.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { possede } from "../calculs/possede.js";
import { positions, periode, gainTenu } from "../calculs/performance.js";
import { instantane } from "../services/cours.js";
import { GROUPES } from "../contenu/classes.js";
import { eur as ecrire, pluriel } from "../ui.js";
import { trouverActifs, trouverComptes, trouverLignes, dernieres, ECRANS } from "./actions.js";
import { citer } from "./placements.js";
import { sansPartage } from "./semaine2-3.js";
import { bilan as faireBilan } from "./bilan.js";
import { montants, reperer, sans, MOIS } from "./nombres.js";
import { nu, serrer, proche, propre, petit } from "./mots.js";
import { jourProchain, decalerJour, enMois, leDate } from "./periodes.js";
import { periodeDe, moisParle as moisReel, moisLimite } from "./moisparle.js";
import { recul } from "./semaine2-4.js";

const eur = (c) => ecrire(c, { clair: true }), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ""), enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const lire = (quoi, args = {}) => ({ actions: [{ nom: "lire", args: { quoi, ...args } }] }), dire = (texte, plus = {}) => ({ reponse: { texte, perso: true, ...plus } }), geste = (nom, args, plus = {}) => ({ actions: [{ nom, args }], geste: true, ...plus });
const pc = (x) => `${(Math.round(x * 10) / 10).toLocaleString("fr-FR")} %`;

/** Les sommes dites. « 35 euros pour trois gosses » : 35, pas 3. Les nombres sans « euros » ne comptent que s'il n'y a rien d'autre. */
function sommes(phrase) { const M = montants(phrase).filter((x) => x.centimes > 0), D = M.filter((x) => x.devise); return D.length ? D : M.filter((x) => !/^\s*(?:gosses?|enfants?|personnes?|familles?|fois|menus?|copains?|copines?|coproprietaires?|copropriétaires?|voisins?|jours?|mois|ans|%)/i.test(String(phrase).slice(x.fin))); }

/* --- ce qu'elle nomme --- */
// Les mots qui ne nomment jamais une dépense : le reste de la phrase, après eux, est peut-être un nom.
const VIDES = new Set(`combien cb cmb cbien conbien quoi koi kwa quel quelle quels quelles kel kelle total totale totaux tout tte tt toute toutes tous somme montant montants chiffre chiffres depense depenses depenser depensait depensons depensent depence depences claque claquer crame flambe sorti sortie sorties sortir parti partie parties partir passe passer mis mettre met mets donne donner donnes laisse lache coute couter coutent coutait paye payer payes payee achat achats achete acheter argent sous thune fric maille euro euros balles mois moi moa semaine semaines jour jours journee annee an ans offert offerte offerts ci hier aujourd hui aujourdhui ajd ce cet cette ces depuis debut fin derniere dernier dernieres derniers passee precedent dis dire dit moi montre montrer liste lister retrouve retrouver cherche chercher trouve trouver voir savoir veux voudrais voudrai voulais aimerais jaimerais peux peut pouvez pourriez pourrais pourrait tu vous je j on nous il elle ils elles me te se ma mon mes ta ton tes sa son ses notre nos votre vos leur leurs chez pour dans avec sans sur sous par entre vers et ou mais donc car que qui quand comment est es suis sommes etes sont etait ete etre a ai as avons avez ont avait eu avoir fait faire faites faut va vais vas vont aller alle ca cela c s y en un une des le la les l d de du au aux pas ne n plus moins tres trop beaucoup peu bien mal juste seulement environ vraiment serieux serieusement sinon alors euh ben bah hein stp svp plait merci pepite bonjour salut coucou bref genre truc trucs chose choses represente revient monte montant annuel mensuel mensuelle moyenne general chaque fois jusqua jusque ici la deja encore toujours jamais rien compris comprise confondu confondus confondues note notes notee noter enregistre categorie poste postes budget frais facture factures ligne lignes compte comptes parle honnetement vrai verite dela ladedans dedans niveau cote petit petite petits petites grand grande gros grosse abuse histoire idee question reponse estce esque eske jai jsuis chui g ke ki kon koman kan pr ds ns vs dc tjrs ossi aussi meme fils fille mari femme papa maman mamie papi enfant copine copain emmener rendez naissance bout veut veulent besoin aide sais sait savez connais crois pense penser franchement dehors magasin boutique exact exacte exactement regle reglee laisser allez hop cote coter bas hauteur retire retirer attends attendez fini finie pardon oups zut mince mise`.split(/\s+/)), MOIS_MOTS = new Set([...MOIS, "janv", "fev", "fevr", "avr", "juil", "sept", "oct", "nov", "dec", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche", "noel", "rentree", "printemps", "automne", "hiver", "trimestre", "weekend", "week", "end"]);
const motsDits = (phrase) => String(phrase).split(/[^\p{L}\p{M}\d&+]+/u).filter(Boolean), utiles = (phrase) => motsDits(phrase).filter((w) => { const n = nu(w); return n.length > 1 && !VIDES.has(n) && !petit(n) && !MOIS_MOTS.has(n) && !/^\d/.test(n); });
const pareil = (a, b) => a === b || a.replace(/s$/, "") === b.replace(/s$/, "") || (a.length >= 5 && b.length >= 5 && proche(a, b));
/** Le groupe de mots de la phrase qui est exactement une ligne du mois : { l, x, dit }. Le plus long gagne. */
function nomme(phrase, m, listes) {
  if (!m) return null; const W = motsDits(phrase);
  for (let n = Math.min(4, W.length); n; n--) for (let i = 0; i + n <= W.length; i++) { const T = W.slice(i, i + n); if (T.some((w, k) => (k === 0 || k === n - 1) && (VIDES.has(nu(w)) || petit(nu(w)) || nu(w).length < 2))) continue; const L = trouverLignes(T.join(" "), m, listes).filter((y) => y.sur); if (L.length === 1) return { ...L[0], dit: T.join(" ") }; }
  // « loyé », « lessence » : une lettre de moins, ou l'article collé
  for (const w of W) { const n = nu(w); if (n.length < 4 || VIDES.has(n)) continue; for (const l of listes || ["charges", "depenses", "revenus"]) { const X = m[l].filter((x) => { const k = nu(x.nom); return !k.includes(" ") && k.length > 3 && ((Math.abs(k.length - n.length) === 1 && (k.startsWith(n) || n.startsWith(k))) || (/^[ld]/.test(n) && n.slice(1) === k)); }); if (X.length === 1) return { l, x: X[0], sur: true, dit: w }; } }
  return null;
}

/* --- tout ce qui est sorti --- */
const clesDe = (E) => Object.keys(E.mois).sort();
/** Chaque dépense notée et chaque charge passée, tous mois confondus. Un mois fini a payé ses charges ; dans le mois en cours, seulement celles qui sont passées. */
function sorties(E) {
  const ce = moisLimite(); return clesDe(E).flatMap((cle) => { const m = E.mois[cle], fini = cle < calendrier() && moisFini(m);
    return [...m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ cle, jour: o.date || null, montant: o.montant, note: o.note || "", poste: d.nom }))), ...m.charges.filter((x) => x.montant && (fini || (cle <= ce && x.etat && estPassee(x)))).map((x) => ({ cle, jour: x.jour ? `${cle}-${String(x.jour).padStart(2, "0")}` : null, montant: x.montant, note: x.nom, poste: x.nom, charge: true }))]; });
}
const dans = (L, P) => L.filter((o) => (P.mois === o.cle && o.jour && o.jour < `${o.cle}-01` ? true : o.jour ? o.jour >= P.du && o.jour <= P.au : P.du <= `${o.cle}-01` && P.au >= `${o.cle}-25` ? true : P.mois === o.cle));
const total = (L) => somme(L, (o) => o.montant), mot = (n) => pluriel(n, "dépense");
/** « en janvier », dit fin décembre alors que l'appli commence en janvier : c'est celui qui arrive, pas celui d'il y a un an. */
const bonMois = (E, P) => { const k = P?.mois && !E.mois[P.mois] && decaler(P.mois, 12); return k && E.mois[k] && k > calendrier() ? { du: `${k}-01`, au: `${k}-31`, dit: `en ${moisNom(k)}`, mois: k } : P; };
/** Ce que l'appli ne peut pas savoir : une période d'avant son premier mois. */
const avantTout = (E, P) => { const [a] = clesDe(E); return !a || (P.du && P.au < `${a}-01` && !dans(sorties(E), P).length) ? a : null; };
const debute = (E, P) => { const [a] = clesDe(E); if (!a || !P.du || P.du >= `${a}-01`) return ""; const tot = sorties(E).filter((o) => o.jour && o.jour < `${a}-01`), L = dans(tot, P); if (!tot.length) return ` Je n’ai rien avant ${moisNom(a)}.`; if (L.length) return /^(?:en|le|du) /.test(P.dit) ? ` ${L.length > 1 ? "Elles sont comptées" : "Elle est comptée"} dans ton mois ${deMois(a)}.` : ""; return ` Je n’ai rien avant ${leDate(tot.map((o) => o.jour).sort()[0])}.`; }, sansMois = (E, P) => dire(`Je ne peux pas te le dire : ton premier mois ici est ${moisNom(clesDe(E)[0], { annee: true })}, et je n’ai rien noté ${P.dit}.`);
const FLOU = "Je ne connais pas cette date. ", DEPUIS_LE_DEBUT = /\bdepuis (?:que |le |tout |mon |l )?(?:toujours|debut|depart|commencement|installation|j ai (?:l appli|commence|installe\w*))\b/;
/** Tout ce qui est noté, du premier jour à aujourd'hui. Avant le premier mois, c'est la première dépense qui fait foi. */
const toutNote = (E) => { const [a] = clesDe(E), J = sorties(E).map((o) => o.jour).filter((j) => j && j < `${a}-01`).sort(), du = J[0] || `${a}-01`, L = moisLimite(); return { du, au: auj() > `${L}-31` ? auj() : `${L}-31`, dit: `depuis ${J[0] ? leDate(du) : moisNom(a)}`, mois: L }; };

// « combien j'ai claqué en Uber Eats depuis la rentrée, sérieux » : le nom est entre « en » et la période. Le total de tout serait une réponse à côté.
const VISEE = /(?:^|\s)(?:en|chez|total|cumul)\s+(?:de\s+|des\s+|du\s+|mes\s+|les\s+)?([^,.;!?]{3,30}?)\s+((?:depuis|ce mois|cette|le mois|la semaine|cet|hier|l['’]an|en \p{L}+|le \d{1,2})[^,.;!?]*)/iu;
function visee(phrase, E) { const x = VISEE.exec(phrase); if (!x) return null; const U = utiles(x[1]); if (!U.length || U.length > 3 || periodeDe(x[1], auj())) return null; const p = `combien en ${x[1]} ${x[2].replace(/\s+(?:s[ée]rieux|mdr|lol|franchement|stp|svp)\b.*/iu, "")}`; return periodeDe(p, auj()) ? pourQuoi(p, E) : null; }
function enTout(phrase, E) {
  const sur = visee(phrase, E); if (sur) return sur;
  let P = bonMois(E, periodeDe(phrase, auj())) || { ...periodeDe("ce mois-ci", auj()) }; const flou = P.floue && !DEPUIS_LE_DEBUT.test(nu(phrase)); if (P.floue) P = toutNote(E);
  if (avantTout(E, P)) return sansMois(E, P); const L = dans(sorties(E), P), D = L.filter((o) => !o.charge), C = L.filter((o) => o.charge), t = total(L);
  if (!L.length) return dire(`${flou ? FLOU : ""}Je n’ai aucune dépense notée ${P.dit}.${debute(E, P)} Je ne vois que ce que tu notes ou importes ici.`);
  return dire(`${flou ? FLOU : ""}${cap(P.dit)} : ${eur(t)} sortis.${D.length && C.length ? ` ${eur(total(D))} de dépenses notées et ${eur(total(C))} de charges.` : C.length ? " Ce sont tes charges, aucune autre dépense n’est notée." : ` ${cap(mot(D.length))} ${D.length > 1 ? "notées" : "notée"}, et aucune charge passée.`}${debute(E, P)}`);
}

/* --- « combien en kebab ? » --- */
/** Les sorties qui répondent à ce nom, de la plus sûre à la plus large : un poste ou une charge, puis les notes, puis la famille. */
function dessus(phrase, E) {
  const S = sorties(E), U = utiles(phrase), noms = [...new Set(clesDe(E).flatMap((c) => [...E.mois[c].depenses, ...E.mois[c].charges].map((x) => x.nom)))], s = ` ${nu(phrase)} `;
  const poste = noms.filter((n) => { const k = serrer(n); return k && (s.includes(` ${nu(n)} `) || k.split(" ").every((w) => w.length > 2 && U.some((u) => pareil(nu(u), w)))); }).sort((a, b) => b.length - a.length)[0];
  const notes = S.map((o) => ({ o, n: o.note && !o.charge ? serrer(o.note).split(" ").filter((w) => U.some((u) => pareil(nu(u), w))).length : 0 })), max = Math.max(0, ...notes.map((y) => y.n)), N = max ? notes.filter((y) => y.n === max).map((y) => y.o) : [];
  // « essence du scooter » : la note est plus précise que le poste
  if (N.length && (!poste || max > serrer(poste).split(" ").length)) return { nom: N.every((o) => nu(o.note) === nu(N[0].note)) ? N[0].note : cap(U.filter((u) => N.some((o) => serrer(o.note).split(" ").some((w) => pareil(nu(u), w)))).join(" ")), L: N, U };
  if (poste) return { nom: poste, L: S.filter((o) => o.poste === poste), U };
  for (const c of clesDe(E).reverse()) { const y = nomme(phrase, E.mois[c], ["depenses", "charges"]); if (y) return { nom: y.x.nom, famille: nu(y.dit) === nu(y.x.nom) ? null : y.dit, L: S.filter((o) => o.poste === y.x.nom), U }; }
  return { nom: null, L: [], U };
}
const budgetDe = (nom, m) => { const d = m?.depenses.find((x) => x.nom === nom); return d?.budget ? { d, reste: d.budget - depense(d) } : null; };
function pourQuoi(phrase, E) {
  const X = dessus(phrase, E), dit = periodeDe(phrase, auj()), ce = moisReel(), long = clesDe(E).filter((c) => c <= ce);
  if (!X.nom) { const n = !X.U.length || X.U.length > 3 ? "" : ` ${nu(phrase)} `.includes(` ${nu(X.U.join(" "))} `) ? `« ${X.U.join(" ")} »` : X.U.map((u) => `« ${u} »`).join(" ni de "); return dire(`Je ne trouve ${n ? `rien au nom de ${n}` : "pas cette dépense"} dans ce que tu as noté. Dis-moi juste son nom, par exemple « combien en ${(E.mois[E.courant]?.depenses[0]?.nom || "courses").toLowerCase()} ».`); }
  if (/\bcombien de fois\b|\bcb de fois\b/.test(nu(phrase))) { const P = dit && !dit.floue ? dit : periodeDe("ce mois-ci", auj()), L = dans(X.L, P); return dire(`« ${X.nom} », ${P.dit} : ${L.length ? `${L.length} fois, pour ${eur(total(L))} en tout` : "rien de noté"}.${debute(E, P)}`); }
  const tete = X.famille ? `Je n’ai rien au nom de « ${X.famille} » à part. ` : "", q = `« ${X.nom} »`;
  if (!dit && /\b(?:par mois|chaque mois|mensuel\w*|en moyenne|tous les mois|moyenne)\b/.test(nu(phrase))) { const M = long.filter((c) => c < ce), T = M.map((c) => total(X.L.filter((o) => o.cle === c))); if (M.length) return dire(`${tete}${q} : ${eur(Math.round(somme(T) / M.length))} par mois en moyenne, sur ${pluriel(M.length, "mois", "mois")} ${M.length > 1 ? "terminés" : "terminé"}.`); }
  if (dit?.floue) { const t = total(X.L); return dire(`${DEPUIS_LE_DEBUT.test(nu(phrase)) ? "" : FLOU}${tete}${q} : ${eur(t)} en tout ${toutNote(E).dit}, le début de ce que tu as noté ici.`); }
  if (!dit) { const ici = total(X.L.filter((o) => o.cle === ce)), t = total(X.L), b = budgetDe(X.nom, E.mois[ce]); return dire(`${tete}${q} : ${eur(ici)} ${ce === calendrier() ? "ce mois-ci" : `en ${moisNom(ce)}`}${b ? `, sur ${eur(b.d.budget)} prévus` : ""}.${long.length > 1 ? ` ${eur(t)} en tout depuis ${moisNom(long[0])}.` : ""}`); }
  if (avantTout(E, dit)) return sansMois(E, dit); const L = dans(X.L, dit), b = dit.mois === ce ? budgetDe(X.nom, E.mois[ce]) : null;
  if (!L.length) return dire(`${tete}${q} : rien de noté ${dit.dit}.${debute(E, dit)}`); return dire(`${tete}${q}, ${dit.dit} : ${eur(total(L))}${L.length > 1 ? `, en ${L.length} fois` : ""}${b ? `, sur ${eur(b.d.budget)} prévus` : ""}.${debute(E, dit)}`);
}

/** « combien en pizza le mois dernier », « j'ai mis cb dans l'essence » : la question est entière, le nom est noté dans l'appli. Pas besoin de deviner. `large` : le nom n'est pas noté, elle le dit au lieu de refuser. */
const EN_QUOI = /^(?:(?:et|alors|pepite|dis|dis moi|donc|euh|stp|au fait) )*(?:(?:j ai|jai|g|on a|je|on|ca fait|ca m a coute) (?:\w+ )?)?(?:combien|cb|cmb|conbien|cbien)(?: (?:d argent|en tout|de fois|d euros))?(?: (?:j ai|jai|g|on a|je|on|est ce que j ai|est ce qu on a|ai je|avons nous))?(?: (?:mis|mi|met|mets|depense|depenses|claque|laisse|paye|passe|flambe|crame|sorti|achete|fait|ete))?(?: (?:au total|en tout))? (en|dans|pour|chez|au|aux|a la|de) (?!(?:moins|plus|bourse|cash|especes|tout|trop|temps)\b)(.{3,40}?)(?: (?:s il te plait|stp|svp|merci))?$/;
export function enQuoi(phrase, E, large = false) {
  if (!E.mois[E.courant]) return null; if (/^\s*(?:le |mon )?(?:total|cumul)\s/i.test(phrase)) { const v = visee(phrase, E); if (v) return v; } const s = nu(phrase).replace(/['’-]/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(), x = s.match(EN_QUOI) || s.match(/^(?:j ai|jai|on a) (?:fait|ete|mange|achete) combien de fois (?:(au|a la|chez|en|du|de la|des) )?(.{3,40})$/); if (!x) return null;
  const X = dessus(phrase, E); if (!X.nom && !X.U.length && periodeDe(phrase, auj()) && /^(?:\w+ ){0,3}(?:combien|cb)\b/.test(s)) return enTout(phrase, E); if (X.nom && !X.famille) return pourQuoi(phrase, E); if (/\b(?:pea|cto|per|scpi|etf|lep|ldds|pel|cel|livrets?|assurances?|cryptos?|bitcoins?|actions?|placements?|epargne|impots?|taxes?|credits?|prets?|dettes?|immobilier|salaire|paie|gens|francais|france)\b/.test(s) || citer(phrase, E)?.L?.length) return null;
  return (large || periodeDe(phrase, auj()) || /\b(?:mis|depense|claque|laisse|paye|flambe|crame)\b/.test(s)) && X.U.length && X.U.length < 3 && (/^(?:en|dans|chez)$/.test(x[1] || "") || /\b(?:par mois|en moyenne)\b/.test(s)) ? pourQuoi(phrase, E) : null;
}

/** « C'est quoi ce 14,90 du 3 ? », « à quoi correspond les 42 euros ? » : ce qui est noté à ce montant, dépense, charge ou revenu. Rien d'autre n'est supposé. */
const LEQUEL = /^(?:(?:et|dis|dis moi|pepite|euh|alors|mais|bonjour|salut) )*(?:(?:c est|cest|c|ce|sest) (?:quoi|koi|quoi deja|quoi donc)|(?:a )?(?:quoi|koi) correspond\w*|d ou (?:sort|sortent|vient|viennent)|(?:il|elle|ca|ils) (?:vient|sort|correspond\w*) (?:d ou|de quoi|a quoi)|je (?:reconnais|comprends|vois) pas) (?:donc )?(?:ce|cet|cette|ces|le|la|les|l|ca)\b/;
export function lequel(phrase, E) {
  const s = nu(phrase).replace(/['’-]/g, " ").replace(/\s+/g, " ").trim(); if (!LEQUEL.test(s) || /\b(?:arnaque\w*|vole\w*|pirat\w*|fraud\w*|loi|regle|abattement|plafond|taux|taxe|mieux|meilleur\w*|pire|placer|investir|epargner|economiser|garder)\b/.test(s) || /%|\bans\b/.test(s)) return null;
  const j = s.match(/\b(?:du|le|au) (\d{1,2}|1er)\b(?! ?(?:euros?|e|€|balles|centimes))/), jour = j ? parseInt(j[1], 10) : 0, T = sommes(jour ? phrase.replace(new RegExp(`\\b(du|le|au)\\s+${j[1]}\\b`, "i"), "$1") : phrase); if (T.length !== 1) return null; const c = T[0].centimes;
  const L = sorties(E).filter((o) => o.montant === c), m = E.mois[E.courant], AV = m ? m.charges.filter((x) => x.montant === c && !L.some((o) => o.poste === x.nom)) : [], R = clesDe(E).flatMap((cle) => E.mois[cle].revenus.filter((x) => x.montant === c).map((x) => ({ cle, poste: x.nom, revenu: true })));
  const J = jour ? L.filter((o) => o.jour && +o.jour.slice(8) === jour) : L, V = (J.length ? J : L).sort((a, b) => (b.jour || b.cle).localeCompare(a.jour || a.cle)), quand = (o) => (o.jour ? `le ${+o.jour.slice(8) === 1 ? "1er" : +o.jour.slice(8)} ${moisNom(o.jour.slice(0, 7))}` : `en ${moisNom(o.cle)}`), nom = (o) => (o.note && nu(o.note) !== nu(o.poste) ? `« ${o.note} », dans ${o.poste}` : `« ${o.poste} »`);
  // « les 5 000 euros exonérés », « la prime de 100 euros » : une question de règle, pas une ligne de relevé
  const releve = !/\b(?:prime|aide|exonere\w*|bonus|regle|seuil|limite|compte|plafonds?|cheque|abattement|garantie?s?)\b/.test(s) && (T[0].devise || /\d[.,]\d/.test(phrase) || jour);
  if (!V.length && !AV.length && !R.length) return !releve ? null : dire(`Je n’ai rien de noté à ${eur(c)}. Si c’est sur ton relevé et que tu ne le reconnais pas, regarde le nom exact à côté du montant, puis demande à ta banque.`);
  if (!V.length && AV.length) return dire(`${eur(c)} : c’est ta charge « ${AV[0].nom} »${AV[0].jour ? `, prévue le ${AV[0].jour === 1 ? "1er" : AV[0].jour}` : ""}.`); if (!V.length) return dire(`${eur(c)} : c’est un revenu, « ${R[0].poste} », en ${moisNom(R[0].cle)}.`);
  const pas = jour && !J.length ? `Rien à ${eur(c)} le ${jour === 1 ? "1er" : jour}, mais j’ai : ` : `${eur(c)} : `; return dire(`${pas}${V.slice(0, 3).map((o) => `${nom(o)}, ${quand(o)}`).join(" ; ")}${V.length > 3 ? ` ; et ${pluriel(V.length - 3, "autre")}` : ""}.`);
}

/* --- où part l'argent, et la comparaison --- */
function ouPart(phrase, E) {
  const s = nu(phrase), P0 = periodeDe(phrase, auj()), P = !P0 || P0.floue ? periodeDe("ce mois-ci", auj()) : P0; if (avantTout(E, P)) return sansMois(E, P); const S = dans(sorties(E), P);
  if (/\bplus (?:gros|grand|gro)\w* (?:depen[sc]e|achat|sortie|paiement)s?\b/.test(s) && P0) { const D = S.filter((o) => !o.charge).sort((a, b) => b.montant - a.montant)[0]; if (D) return dire(`${cap(P.dit)}, ta plus grosse dépense notée : ${D.note || D.poste}, ${eur(D.montant)}${D.jour ? `, ${D.jour.startsWith(D.cle) ? `le ${+D.jour.slice(8)}` : leDate(D.jour)}` : ""}.`); }
  const G = new Map(), m = P.mois === moisReel() || !P0 ? E.mois[moisReel()] : null; for (const o of S) G.set(o.poste, (G.get(o.poste) || 0) + o.montant); if (m) { for (const x of m.charges) if (x.montant) G.set(x.nom, Math.max(G.get(x.nom) || 0, x.montant)); for (const d of m.depenses) { const v = Math.max(prevuVu(d), depenseVue(d)); if (v > 0) G.set(d.nom, Math.max(G.get(d.nom) || 0, v)); } } // ce qui est prévu compte aussi : le loyer n'est pas seul à peser
  const L = [...G].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), t = somme(L, ([, v]) => v); if (!L.length) return dire(`Je n’ai aucune dépense notée ${P.dit}. Note-les au fil de l’eau, ou importe ton relevé, et je te montre où part ton argent.`);
  return dire(`${cap(P.dit)}, ce qui pèse le plus${m ? ", avec ce qui est prévu" : ""} :\n${L.slice(0, 4).map(([n, v], i) => `${i + 1}. ${n} : ${eur(v)}, soit ${Math.round((v / t) * 100)} %`).join("\n")}${L.length > 4 ? `\nEt ${pluriel(L.length - 4, "autre")}, ${eur(somme(L.slice(4), ([, v]) => v))}.` : ""}`);
}
const trois = (j) => { const [a, m, d] = j.split("-").map(Number), x = new Date(a, m - 4, 1), z = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, z)).padStart(2, "0")}`; };
function comparer(phrase, E) {
  const s = nu(phrase), ce = moisReel(), ici = auj(), X = dessus(phrase, E), S = (X.nom ? X.L : sorties(E).filter((o) => !o.charge)).filter((o) => o.cle <= ce), quoi = X.nom ? `« ${X.nom} »` : "Toutes tes dépenses notées", P = periodeDe(phrase, ici), M = [...new Set(s.split(" ").filter((w) => MOIS.includes(w)))].map((w) => periodeDe(`en ${w}`, ici)).filter((p) => p?.mois);
  let A, B, note = ""; const an = /\b(?:an|annee) (?:dernier\w*|passee?|precedente?|d avant)\b/.test(s), a = +ce.slice(0, 4);
  if (M.length > 1) [A, B] = M; else if (an && /\b(?:cette|cet) annee\b/.test(s)) { A = periodeDe("cette année", ici); B = { du: `${a - 1}-01-01`, au: `${a - 1}${ici.slice(4)}`, dit: `aux mêmes dates en ${a - 1}` }; }
  else if (P && !P.floue && !P.mois && !an && P.du < P.au && /\b(?:semaines?|trimestres?|ete|hiver|printemps|automne)\b/.test(s)) { const n = /semaine/.test(s) ? -7 : 0, moins = (j) => (n ? decalerJour(j, n) : /trimestre/.test(s) ? trois(j) : `${+j.slice(0, 4) - 1}${j.slice(4)}`); A = P; B = { du: moins(P.du), au: moins(P.au), dit: n ? "aux mêmes jours de la semaine d’avant" : /trimestre/.test(s) ? "aux mêmes dates du trimestre d’avant" : "un an plus tôt" }; }
  else { const cle = an ? `${a - 1}${ce.slice(4)}` : M[0] && M[0].mois !== ce ? M[0].mois : [`${a}-${String(+ce.slice(5) - 1).padStart(2, "0")}`, `${a - 1}-12`][ce.slice(5) === "01" ? 1 : 0], j = Math.min(+ici.slice(8), new Date(+cle.slice(0, 4), +cle.slice(5), 0).getDate()); A = periodeDe("ce mois-ci", ici); B = { du: `${cle}-01`, au: `${cle}-${String(j).padStart(2, "0")}`, dit: `aux mêmes dates ${enMois(cle, ici)}`, mois: cle }; note = " Je compare du 1er à aujourd’hui."; }
  const vide = [A, B].find((p) => !clesDe(E).some((c) => c >= p.du.slice(0, 7) && c <= p.au.slice(0, 7))); if (vide) return dire(`Je ne peux pas comparer : je n’ai rien noté ${vide.dit.replace(/^aux mêmes (?:dates|jours) (?:du |de la )?/, "")}. Dès que j’ai les deux périodes, redemande-moi.`);
  const neuf = S.some((o) => o.charge) ? {} : recul(B, sorties(E).filter((o) => !o.charge)); if (neuf.stop) return dire(neuf.stop); note += neuf.note || "";
  const x = total(dans(S, A)), y = total(dans(S, B)), d = x - y; if (!x && !y) return dire(`${quoi} : rien de noté ${A.dit}, ni ${B.dit}.`);
  return dire(`${quoi} : ${eur(x)} ${A.dit}, contre ${eur(y)} ${B.dit}. ${d ? `C’est ${eur(Math.abs(d))} de ${d > 0 ? "plus" : "moins"}.` : "C’est pareil."}${note}`);
}

/* --- ce qui rentre --- */
// « ma paye arrive quand ? » : le revenu « Salaire mcdo »
const laPaye = (s, m) => { const L = /\b(?:ma|mon|la|le) (?:pa[iy]e|salaire)\b(?! d[eu]\b)/.test(s) ? trouverLignes("paye", m, ["revenus"]) : []; return L.length === 1 ? L[0] : null; };
function rentrees(phrase, E) {
  if (parcours() === "patrimoine" && /\b(?:gagne\w*|perdu\w*|pris)\b.*\b(?:placements?|portefeuille|investissements?)\b/.test(nu(phrase))) return lire("gain", { periode: DUREE(phrase) }); // « combien j’ai gagné cette semaine avec mes placements » : pas sa paye
  const m = E.mois[E.courant], s = nu(phrase), P = periodeDe(phrase, auj()), y = nomme(phrase, m, ["revenus"]) || laPaye(s, m), arrive = /\b(?:tomb\w*|arriv\w*|vers\w*|recu\w*|passe\w*|pay\w*|la|envoy\w*)\b/.test(s);
  if (y && (!P || P.mois === m.cle || !P.mois)) { const x = y.x; if (!x.montant) return dire(`« ${x.nom} » est dans tes revenus, mais sans montant. Dis-moi combien tu attends et je le note.`); return x.etat && estPassee(x) ? dire(`« ${x.nom} », ${eur(x.montant)} : c’est noté comme arrivé.`) : dire(`« ${x.nom} », ${eur(x.montant)} : pas encore noté comme arrivé${x.jour ? `, tu l’attends le ${x.jour}` : ""}. Je ne vois pas ta banque : si c’est tombé, dis-moi « ${x.nom} est arrivé ».`, { essais: [`${x.nom} est arrivé`] }); }
  if (/\b(?:en moyenne|moyenne|par mois|mensuels?)\b/.test(s) && clesDe(E).length > 1) { const L = clesDe(E).filter((c) => c <= moisReel()).map((c) => somme(E.mois[c].revenus, (x) => x.montant)).filter(Boolean); if (L.length > 1) return dire(`Tes revenus : ${eur(Math.round(somme(L) / L.length))} par mois en moyenne, sur ${L.length} mois notés.`); }
  if (P && !P.floue && P.mois !== m.cle) {
    if (avantTout(E, P)) return sansMois(E, P); const K = clesDe(E).filter((c) => `${c}-01` >= P.du && `${c}-01` <= P.au && c <= moisLimite()); if (!K.length || (P.du.slice(0, 7) === P.au.slice(0, 7) && !P.mois)) return lire("revenus");
    const t = somme(K, (c) => somme(E.mois[c].revenus.filter((x) => c < calendrier() || (x.etat && estPassee(x))), (x) => x.montant)); return dire(`${cap(P.dit)} : ${eur(t)} de revenus notés.${debute(E, P)}`);
  }
  if (arrive && !y && !/\b(?:combien|total|tout|revenus?|rentre\w*|gagne\w*|touche\w*)\b/.test(s) && m.revenus.length) return dire(`Je ne trouve pas ce revenu dans ton mois. J’ai noté : ${enListe(m.revenus.slice(0, 5).map((x) => `${x.nom}${x.etat && estPassee(x) ? ", arrivé" : ", attendu"}`))}. Je ne vois pas ta banque, seulement ce que tu notes.`);
  return lire("revenus");
}

/* --- je peux me l'offrir ? --- */
function envie(phrase, E) {
  const M = sommes(phrase), m = E.mois[E.courant], y = nomme(phrase, m, ["depenses"]), nom = y?.x.nom || ""; if (M.length > 1) { const bon = M.filter((x) => /(?:\bà|\ba|co[uû]te\w*|vaut|pour|de)\s*$/i.test(String(phrase).slice(0, x.debut))); if (bon.length !== 1) return lire("reste", { envie: true, nom }); return lire("reste", { achat: bon[0].centimes, nom }); }
  return M.length ? lire("reste", { achat: M[0].centimes, nom }) : lire("reste", { envie: true, nom });
}

/* --- ce qui est de côté --- */
const versesPar = (E) => clesDe(E).filter((c) => c <= moisLimite()).map((c) => ({ c, v: somme(E.mois[c].versements, (x) => x.montant) }));
function deCote(E) {
  const V = versesPar(E), t = somme(V, (x) => x.v), depuis = moisNom(V[0]?.c || moisReel()), livrets = parcours() === "patrimoine" ? E.actifs.filter((a) => classeDe(a).groupe === "disponible" && a.classe !== "compte-courant" && mesurer(a).valeur) : [];
  if (livrets.length) return dire(`Tu as ${eur(somme(livrets, (a) => mesurer(a).valeur))} sur ${livrets.length > 1 ? `tes ${livrets.length} livrets et réserves` : `« ${livrets[0].nom} »`}${livrets.length > 1 ? ` : ${livrets.slice(0, 5).map((a) => `${a.nom} ${eur(mesurer(a).valeur)}`).join(", ")}` : ""}. C’est la dernière valeur notée. Ton patrimoine entier est de ${eur(possede(E).net)}.`);
  const m = E.mois[E.courant], C = m.comptes.filter((c) => c.solde && /\b(?:livret|epargne|ldds?|lep|pel|cel)\b/.test(nu(c.nom))), dit = C.length ? `${enListe(C.map((c) => `${eur(c.solde)} sur « ${c.nom} »`))}. ` : "";
  return dire(t ? `${dit}Tu as noté ${eur(t)} mis de côté depuis ${depuis}. Je ne connais pas le solde de tes livrets : regarde-le dans l’appli de ta banque.` : dit ? `${dit}C’est le dernier solde noté.` : `Rien n’est encore noté comme mis de côté ici. Dis-moi par exemple « j’ai mis 50 euros de côté », et je les compte.`);
}
function rythme(E) {
  const V = versesPar(E), t = somme(V, (x) => x.v), n = V.length; if (!n || !t) return dire("Je n’ai encore aucun versement noté : je ne peux pas te donner un rythme. Dis-moi « j’ai mis 50 euros de côté » quand tu le fais, et je le suivrai.");
  const R = somme(V, ({ c }) => somme(E.mois[c].revenus, (x) => x.montant)), taux = R ? `, soit ${pc((t / R) * 100)} de tes revenus` : ""; if (n === 1) return dire(`Je n’ai qu’un mois pour l’instant : ${eur(t)} mis de côté${taux}. Le rythme se verra avec le prochain.`);
  return dire(`En moyenne ${eur(Math.round(t / n))} par mois, sur ${n} mois${taux}.\n${V.slice(-6).map(({ c, v }) => `- ${cap(moisNom(c))} : ${eur(v)}`).join("\n")}`);
}

/* --- crédits --- */
const CREDIT = /\b(?:credits?|prets?|emprunts?|mensualites?|leasing|loa|lld|traites?)\b/;
const mensualites = (m) => m.charges.filter((x) => x.montant && CREDIT.test(nu(x.nom)));
function dettes(phrase, E) {
  if (parcours() === "patrimoine") { const D = E.actifs.filter((x) => classeDe(x).dette), c = D.length && citer(phrase, E), L = (c?.L || []).filter((x) => classeDe(x).dette); if (D.length) return L.length === 1 ? lire("dette", { id: L[0].id, nom: L[0].nom }) : lire("dette"); }
  const L = mensualites(E.mois[E.courant]); return L.length ? dire(`Je ne connais pas ce qu’il te reste à rembourser : c’est écrit sur ton tableau d’amortissement, ou dans l’appli de ta banque. Ce que je vois, c’est ce que tu paies ce mois-ci : ${enListe(L.map((x) => `${x.nom} ${eur(x.montant)}`))}.`) : dire("Je ne vois aucun crédit dans ce que tu as noté. Dis-moi par exemple « crédit auto 180 euros par mois », et je le compte dans tes charges.");
}
function endettement(E) {
  const m = E.mois[E.courant], L = mensualites(m), notes = parcours() === "patrimoine" ? E.actifs.filter((x) => classeDe(x).dette && x.mensualite) : [], t = L.length ? somme(L, (x) => x.montant) : somme(notes, (x) => x.mensualite), R = somme(m.revenus.filter((x) => !x.unefois), (x) => x.montant); if (!R) return dire("Il me faut d’abord tes revenus du mois. Dis-moi par exemple « mon salaire est de 1 800 euros ».");
  if (!t) return dire("Je ne vois aucun crédit dans tes charges : d’après ce qui est noté, ton taux d’endettement est de 0 %. S’il en manque un, dis-moi par exemple « crédit auto 180 euros par mois »."); const x = (t / R) * 100;
  return dire(`Tes crédits : ${eur(t)} par mois pour ${eur(R)} de revenus, soit ${pc(x)}. Les banques regardent en général 35 % maximum, assurance du prêt comprise. ${x > 35 ? "Tu es au-dessus." : "Tu es en dessous."} C’est mon calcul avec tes chiffres : la banque peut compter autrement, par exemple les primes ou une pension.`);
}

/* --- le patrimoine --- */
const FAMILLES = [["crypto", /\b(?:cryptos?|criptos?|kryptos?|cryptomonnaies?)\b/], ["bourse", /\b(?:bourse|actions?|etfs?|titres?|trackers?)\b/], ["disponible", /\b(?:livrets?|ldds?|lep|liquidites?|cash)\b/], ["immobilier", /\b(?:immo\w*|appart\w*|maisons?|scpi|pierre|logements?)\b/], ["metaux", /\b(?:lor|or|metaux|lingots?|pieces d or)\b/], ["assurance", /\b(?:assurances? ?vie|fonds euros?)\b/], ["retraite", /\b(?:per|perco|pee)\b/], ["projets", /\bcrowdfunding\b/]];
const NOMS_COURS = /\b(?:solana|ethereum|cardano|ripple|xrp|dogecoin|polkadot|avalanche|chainlink|litecoin|nvidia|apple|tesla|amazon|microsoft|google|alphabet|meta|total ?energies|lvmh|air liquide|airbus|engie|orange|renault|stellantis|sanofi|bnp|carrefour|hermes|loreal|terrain|garage|studio|parking|ferme|foret|vignes?)\b/;
const biens = (E) => E.actifs.filter((x) => !classeDe(x).dette), nomGroupe = (g) => GROUPES.find((x) => x.id === g)?.nom || "";
/** Les lignes citées : { ids, nom, absent }. Rien si la phrase parle de tout. */
function vises(phrase, E) {
  const s = nu(phrase), c = citer(phrase, E), L = c.L.filter((x) => !classeDe(x).dette); if (L.length && (c.porte || c.bien || c.forts.some((f) => L.some((x) => nu(x.nom).split(" ").includes(f))))) return { L, nom: L.length === 1 ? L[0].nom : c.nom };
  if (c.env && !c.forts.some((f) => !/^(?:pea|cto|per|av)$/.test(f))) { const X = biens(E).filter((x) => x.enveloppe === c.env || x.classe === c.env), nom = { pea: "PEA", cto: "compte-titres", per: "PER", "assurance-vie": "assurance vie" }[c.env] || c.env; return X.length ? { L: X, nom: cap(nom) } : { absent: nom }; }
  const F = FAMILLES.filter(([, r]) => r.test(s)).map(([g]) => g); if (F.length > 1) return { F }; const g = F[0]; if (g) { const X = biens(E).filter((x) => classeDe(x).groupe === g); return X.length ? { L: X, nom: nomGroupe(g), groupe: g } : { absent: nomGroupe(g).toLowerCase() }; } if (c.bien && !c.global && !L.length) return { absent: c.bien.nom }; const cours = !L.length && !c.global && NOMS_COURS.exec(s)?.[0]; return cours ? { absent: cap(cours) } : {};
}
const pointe = (v) => (v.L ? (v.L.length === 1 ? { id: v.L[0].id, nom: v.L[0].nom } : { ids: v.L.map((x) => x.id), nom: v.nom }) : {}), manquant = (v) => dire(`Je ne trouve pas « ${v.absent} » dans ce que tu as noté.`);
const DUREE = (phrase) => { const s = nu(phrase), P = periodeDe(phrase, auj()); if (/\b(?:depuis (?:l |mon |que |le debut)|ouverture|en tout|au total)\b/.test(s) && !/debut (?:de )?l annee/.test(s)) return "achat"; if (!P || P.floue) return "achat"; const n = (new Date(auj()) - new Date(P.du)) / 864e5; return /annee|janvier/.test(s) && P.du === `${auj().slice(0, 4)}-01-01` ? "an" : n < 9 ? "court" : n < 45 ? "1m" : n < 120 ? "3m" : n < 230 ? "6m" : n < 420 ? "1a" : "achat"; };
function poids(phrase, E) {
  const s = possede(E); if (!(s.brut > 0)) return lire("patrimoine"); const v = vises(phrase, E); if (v.absent) return manquant(v);
  if (/\b(?:pays|usa|etats unis|america\w*|francais\w*|europe\w*|chine|emergents?|secteurs?|tech|dollars?)\b/.test(nu(phrase))) return dire("Je ne connais pas les pays ni les secteurs à l’intérieur de tes fonds. C’est écrit sur la fiche de chacun, chez ton courtier ou chez son gestionnaire.");
  if (v.L) { const x = somme(v.L, (a) => mesurer(a).valeur); return dire(`« ${v.nom} » : ${eur(x)}, soit ${pc((x / s.brut) * 100)} de ce que tu possèdes (${eur(s.brut)}, sans retirer les crédits).`); }
  if (/\b(?:premiere|plus gros\w*|principale) (?:ligne|position|placement)\b/.test(nu(phrase))) { const [x] = biens(E).sort((a, b) => mesurer(b).valeur - mesurer(a).valeur); return dire(`Ta plus grosse ligne : ${x.nom}, ${eur(mesurer(x).valeur)}, soit ${pc((mesurer(x).valeur / s.brut) * 100)} de ce que tu possèdes.`); }
  return lire("repartition");
}
function classement(phrase, E) {
  const s = nu(phrase), v = vises(phrase, E); if (v.absent) return manquant(v); const k = DUREE(phrase); if (k === "court") return lire("gain", { periode: k }); const ids = v.groupe || (v.L?.length > 1) ? new Set(v.L.map((x) => x.id)) : null, P = positions(E, { cours: instantane() }).filter((p) => p.nature !== "garanti" && p.valeur > 0 && (!ids || ids.has(p.id)));
  const L = P.map((p) => ({ p, r: k === "achat" ? gainTenu(p, periode([p], k)) : periode([p], k) })).filter((x) => x.r.g !== null && x.r.p !== null).sort((a, b) => b.r.p - a.r.p); if (!P.length) return dire("Je n’ai aucun placement qui bouge dans ce que tu as noté."); const quand = { "1m": "sur un mois", "3m": "sur trois mois", "6m": "sur six mois", an: "depuis janvier", "1a": "sur un an", achat: "depuis l’achat" }[k];
  if (!L.length) return dire(`Je ne peux pas les classer ${quand} : il me manque ${k === "achat" ? "ton prix d’achat" : "des prix plus anciens"}.`); const un = ({ p, r }) => `${p.nom}, ${r.p > 0 ? "+" : ""}${pc(r.p)} (${r.g < 0 ? "-" : "+"}${eur(Math.abs(r.g))})`, reste = P.length - L.length, fin = reste ? ` Il me manque une information pour ${pluriel(reste, "ligne")}.` : "";
  if (L.length === 1) return dire(`Je n’en ai qu’un à classer ${quand} : ${un(L[0])}.${fin}`); const pire = /\b(?:pire|pir|mauvais\w*|perd\w*|perdu|baiss\w*|chut\w*|plomb\w*|boulet|boiteux|claque|flop|bas|moins|traine\w*|ane|separer|debarrasser)\b/.test(s), mieux = /\b(?:meilleur\w*|melleur\w*|mieux|gagne\w*|monte\w*|champion|cartonne\w*|top|plus performant|hausse|rapporte)\b/.test(s);
  return dire(`${cap(quand)} :\n${pire && !mieux ? `- Le moins bon : ${un(L.at(-1))}\n- Le meilleur : ${un(L[0])}` : `- Le meilleur : ${un(L[0])}\n- Le moins bon : ${un(L.at(-1))}`}\nÇa dit le passé, pas la suite.${fin}`);
}
function touche(phrase, E) {
  const s = nu(phrase), v = vises(phrase, E), P = periodeDe(phrase, auj()), genre = /\bdivid\w*|\bcoupons?\b/.test(s) ? "Dividendes" : /\bloyers?|locat\w*|\bloue\w*/.test(s) ? "Loyers" : /\binteret?s?\b|\bdintere/.test(s) ? "Intérêts" : null, annee = P && !P.floue && P.du.slice(0, 4) !== auj().slice(0, 4) && P.du.slice(0, 4) === P.au.slice(0, 4) ? +P.du.slice(0, 4) : null;
  return lire("rapporte", { ...(genre ? { genre } : {}), ...(annee ? { annee } : {}), ...(v.L && !(genre === "Loyers" && v.groupe) ? pointe(v) : {}) });
}
function impots(phrase, E) { const s = nu(phrase), v = vises(phrase, E), [x] = sommes(phrase); if (v.absent && !/\b(?:j ai|ai|jai|avons|a) (?:re)?vendue?s?\b/.test(s)) return manquant(v); return v.L?.length === 1 && /\b(?:si|quand|vends?|vendais|vendre|retire\w*|sors|sortir)\b/.test(s) && !/\b(?:j ai|ai) vendu\b/.test(s) ? lire("impot", { ...pointe(v), ...(x?.centimes ? { montant: x.centimes } : {}) }) : lire("impot-annee"); }
function fraisDe(phrase, E) {
  const s = nu(phrase); if (parcours() === "patrimoine" && !/\b(?:banque|bancaires?|carte|cb|agios?|decouvert|commissions?|tenue|incidents?|virements?|compte(?! titres?))\b/.test(s)) return lire2("frais");
  const L = sorties(E).filter((o) => /\b(?:frais banc\w*|agios?|commissions?|cotisation carte|tenue de compte|frais)\b/.test(nu(`${o.note} ${o.poste}`))); return L.length ? dire(`J’ai noté ${eur(total(L))} de frais depuis ${moisNom(clesDe(E)[0])} : ${enListe([...new Set(L.map((o) => o.note || o.poste))].slice(0, 4))}.`) : dire("Je ne vois aucun frais bancaire dans ce que tu as noté. Ta banque t’envoie chaque année, en janvier, un relevé de tous ses frais : c’est là que tu trouveras le total.");
}

/* --- « ça colle pas ton truc » --- */
function ecart(phrase, E) {
  const s = nu(phrase), m = E.mois[E.courant]; if (/\b(?:patrimoine|epargne|livrets?|placements?|actions?|bitcoin|crypto|portefeuille|pea)\b/.test(s) && parcours() === "patrimoine" && E.actifs.length) return dire("La valeur de chaque ligne est la dernière notée, ou le dernier prix connu : je ne lis pas tes comptes. Touche la ligne qui te surprend, tout son historique est dans sa fiche. Si une valeur est fausse, donne-moi la bonne, par exemple « mon livret A est à 3 200 euros ». Si rien ne l’explique, écris à l’équipe.", { action: ["contact", {}, "Écrire à l’équipe"] });
  const C = m.comptes.filter((c) => Number.isFinite(c.solde)), dep = somme(m.depenses, depense), av = m.charges.filter((x) => x.montant && !(x.etat && estPassee(x))), base = C.length ? `Je pars de ${eur(somme(C, (c) => c.solde))}, ${C.length > 1 ? "tes derniers soldes notés" : "ton dernier solde noté"}` : "Je n’ai pas encore ton solde";
  const plus = [dep && `${eur(dep)} de dépenses notées`, av.length && `${eur(somme(av, (x) => x.montant))} de charges encore à venir`].filter(Boolean); return dire(`Je ne vois pas ta banque : mes chiffres viennent de ce que tu notes. ${base}${plus.length ? `. Ensuite je compte ${enListe(plus)}` : ""}. L’écart vient souvent d’une dépense pas notée, ou d’une charge comptée ici mais pas encore passée. Donne-moi le solde affiché par ta banque, par exemple « j’ai 850 euros sur mon compte », et je me recale. Si ça ne colle toujours pas, écris à l’équipe.`, { action: ["contact", {}, "Écrire à l’équipe"] });
}

/* --- les gestes --- */
// « pas 150, 130 », « 58 et non 85 », « soixante, pas soixante-dix », « j'ai mal tapé, c'est 8,90 »
const NON = /(?:(?<![\p{L}])pas?(?: de)?|\bet non(?: pas)?|\bau lieu de(?: \w+)?|\bplut[oô]t que|\bet non|\bà la place de|\bni|\bremplac\p{L}*|\bchan[gj]\p{L}*)\s*(?:c['’ ]est |à |a |de |les? )?$/iu, MANQUE = /\b(?:manque|en trop|de plus|de moins|en moins|en plus|par (?:jour|semaine|heure)|de l heure)\b/;
const AIDES = { corriger: ["laquelle corriger", "corrige les courses : 38 euros"], supprimer: ["laquelle retirer", "supprime la dépense de 18 euros"], deplacer: ["quelle dépense changer de place", "mets la dépense de 18 euros dans Courses"], renommer: ["quel nom changer", "renomme Autres en Petits plaisirs"] };
/** Le geste est clair, pas la chose : elle dit ce qui lui manque, et la phrase qui marche. */
const precise = (id, debut = "") => dire(`${debut}Dis-moi ${AIDES[id][0]}, par exemple « ${AIDES[id][1]} ». Tu peux aussi toucher la ligne à l’écran : tout s’y change.`);
const rienDe = (quoi) => `Je ne trouve pas ${quoi} dans ton mois. `;
function corriger(phrase, E) {
  phrase = String(phrase).replace(/(\d)\s*,\s+(?=\d)/g, "$1 ; "); const m = E.mois[E.courant], M = sommes(phrase), faux = M.filter((x) => NON.test(phrase.slice(0, x.debut))), bons = M.filter((x) => !faux.includes(x)), y = nomme(phrase, m, ["charges", "revenus"]), d = nomme(phrase, m, ["depenses"]); if (!m.depenses.some((x) => x.ops?.length) && !y) return precise("corriger", "Je n’ai aucune dépense notée ce mois-ci. ");
  if (M.length > 2 || bons.length > 1 || MANQUE.test(nu(phrase)) || /\b(?:parts?|titres?|actions?|dollars?|bitcoins?)\b/.test(nu(phrase))) return precise("corriger"); const montant = bons[0]?.centimes, avant = faux[0]?.centimes; if (y && montant) return geste("ligne-mettre", { id: y.x.id, liste: y.l, nom: y.x.nom, montant });
  if (y) { const J = reperer(phrase).filter((x) => x.type === "jour" && !NON.test(phrase.slice(0, x.debut))); return J.length === 1 ? geste("ligne-mettre", { id: y.x.id, liste: y.l, nom: y.x.nom, jour: J[0].jour }) : precise("corriger"); }
  if (avant && !dernieres(m, { somme: avant }).length) return precise("corriger", rienDe(`de dépense de ${eur(avant)}`));
  if (montant) { const cible = avant && dernieres(m, { somme: avant }).length ? { somme: avant } : d && dernieres(m, { cherche: d.x.nom }).length ? { cherche: d.x.nom } : {}; const vague = !avant && !d && utiles(phrase).filter((u) => !/^(?:tromp|erreur|corri|modif|chang|tap|saisi|inscri|confond|centime|virgule|zero|ecri|marqu|mis|bon|faux|fausse|rectif|not)/.test(nu(u))); if (vague?.length && !dernieres(m, { cherche: vague[0] }).length) return precise("corriger", vague.length < 3 ? rienDe(`« ${vague.join(" ")} »`) : ""); if (vague?.length) cible.cherche = vague[0]; return dernieres(m, cible).length ? geste("depense-corriger", { ...cible, montant }) : precise("corriger"); }
  const P = !M.length && periodeDe(String(phrase).replace(/\b(?:pas|non|et non|au lieu d\w*)\b.*$/i, "") || phrase, auj()); if (P && P.du === P.au && P.du.startsWith(E.courant) && P.du <= auj()) { const T = d && dernieres(m, { cherche: d.x.nom }).length ? { cherche: d.x.nom } : {}; return geste("depense-corriger", { ...T, date: P.du }); }
  return precise("corriger");
}
function supprimer(phrase, E) {
  const m = E.mois[E.courant], s = nu(phrase), M = sommes(phrase), y = nomme(phrase, m, ["charges", "revenus"]), fini = /\b(?:resil\w*|arret\w*|termin\w*|fini\w*|clotur\w*|coupe\w*|annul\w*)\b/.test(s), dep = /\b(?:depen[sc]es?|achats?|courses|hier|ticket|paiement|doublon|deux fois|en trop)\b/.test(s);
  if (/\btout(?:es)?\b/.test(s) && !y) return null; if (y && !(dep && M.length)) return geste("ligne-supprimer", { id: y.x.id, liste: y.l, nom: y.x.nom, ...(fini && y.l === "charges" ? { fin: true } : {}) });
  if (/\bcomptes?\b/.test(s) && m.comptes.length > 1) { const C = trouverComptes(phrase, m, E); if (C.length === 1) return geste("compte-supprimer", { compte: C[0].id }); }
  const a = { ...(M.length === 1 ? { somme: M[0].centimes } : {}) }, N = [...new Set(m.depenses.flatMap((d) => (d.ops || []).map((o) => o.note).filter(Boolean)))].find((n) => ` ${serrer(phrase)} `.includes(` ${serrer(n)} `)), d = nomme(phrase, m, ["depenses"]); if (N) a.cherche = N; else if (d && dernieres(m, { ...a, cherche: d.x.nom }).length) a.cherche = d.x.nom;
  if ((a.somme || a.cherche || /\b(?:derniere?|dernier)\b/.test(s)) && dernieres(m, a).length && (dep || N || a.somme)) return geste("depense-supprimer", a);
  if (parcours() === "patrimoine") { const c = citer(phrase, E); if (c.L.length === 1 && c.forts.length && c.forts.some((f) => nu(c.L[0].nom).split(" ").includes(f))) return geste("actif-supprimer", { id: c.L[0].id, nom: c.L[0].nom }); }
  if (d && /\b(?:poste|categorie|budget|prevue?s?)\b/.test(s)) return geste("ligne-supprimer", { id: d.x.id, liste: "depenses", nom: d.x.nom });
  const U = utiles(String(phrase).replace(/^\s*(?:non|nan|mais)\b[\s,]*/i, "")).filter((u) => !/^(?:suppr|enl[ei]v|retir|effac|vir|degag|poubell|jet|annul|arret|resil|clotur|disparai|existe|doublon|double|tromp|erreur|abonne|nouvel|lanc|ancien|application|appli|compt|serv|utilis|sert)/.test(nu(u)));
  return precise("supprimer", M.length === 1 ? rienDe(`de dépense de ${eur(M[0].centimes)}`) : U.length && U.length < 3 ? rienDe(`« ${U.join(" ")} »`) : "");
}
function deplacer(phrase, E) {
  const m = E.mois[E.courant], bouts = String(phrase).split(/\s(?=(?:dans|en|sur|vers|au|à la|ds)\s)/i).slice(1).filter((x) => !/^\S+\s+(?:pas|non)\b/i.test(x)), vers = bouts.map((b) => nomme(b, m, ["depenses"])).find(Boolean), C = m.comptes.length > 1 ? bouts.map((b) => trouverComptes(b, m, E)).find((L) => L.length === 1) : null; if (!vers && !C) return precise("deplacer");
  const reste = bouts.reduce((s, b) => s.replace(b, " "), String(phrase)), [x] = sommes(phrase), U = utiles(reste).map(nu).filter((u) => !/^(?:deplac|bascul|bouge|chang|rang|mets|class|transfer|achat|abonn|divers|autre|categor|fous|fait|erreur)/.test(u)), N = [...new Set(m.depenses.flatMap((d) => (d.ops || []).map((o) => o.note).filter(Boolean)))].find((n) => serrer(n).split(" ").some((w) => U.some((u) => pareil(u, w)))), a = { ...(x?.centimes ? { somme: x.centimes } : {}), ...(N ? { cherche: N } : {}) };
  if (!x && !N && U.length) return precise("deplacer", U.length < 3 ? rienDe(`« ${U.join(" ")} »`) : "");
  return !dernieres(m, a).length ? precise("deplacer") : geste("depense-corriger", { ...a, ...(vers ? { poste: vers.x.id } : { compte: C[0].id }) });
}
function renommer(phrase, E) {
  const m = E.mois[E.courant], t = String(phrase).replace(/\s*\?\s*$/, ""), net = (z) => propre(z.replace(/[«»"“”?!.]/g, " ").replace(/\s+/g, " ").trim()), Q = [...t.matchAll(/[«"“]\s*([^»"”]{2,30}?)\s*[»"”]/g)].map((x) => x[1]), inverse = /à la place de|au lieu de/i.test(t), paire = Q.length === 2 ? (inverse && /^\W*(?:à la place|au lieu)/i.test(t) ? Q : inverse ? [Q[1], Q[0]] : Q) : null;
  const x = paire ? null : /(?:renomm\w*|rebapti[sz]\w*|remplac\w*|chan[gj]\w* le nom (?:de|du)|appel\w*)\s+(?:moi\s+)?(?:la |le |les |l['’]|mon |ma |mes )?(?:cat[ée]gorie |poste |compte |ligne |intitul[ée] |charge )?(.{2,30}?)\s+(?:en|par|comme|plut[oô]t|,\s*met(?:s|tez)?|c['’]est)\s+(?:plut[oô]t )?(.{2,30}?)(?:[,.!]|\s(?:stp|svp|lol|merci|s['’]il)|$)/i.exec(t), [avant, apres] = (paire || (x ? [x[1], x[2]] : [])).map(net); if (!avant || !apres) return precise("renommer");
  const y = trouverLignes(avant, m).filter((z) => z.sur); if (y.length === 1) return geste("ligne-renommer", { id: y[0].x.id, liste: y[0].l, nom: y[0].x.nom, nouveau: apres }); const T = E.parcours === "patrimoine" ? trouverActifs({ nom: avant }, E) : []; if (T.length === 1) return geste("ligne-renommer", { actif: T[0].id, nom: T[0].nom, nouveau: apres }); const C = trouverComptes(avant, m, E); return C.length === 1 ? geste("compte-renommer", { compte: C[0].id, nouveau: apres }) : precise("renommer", rienDe(`« ${avant} »`));
}
/** « 42 euros de pharmacie » : le mot juste après « de », « pour », « chez ». Une note, jamais un nom de poste. */
function objet(phrase) { const x = /(?:€|\be\b|euros?|balles?)\s+(?:de |d['’]|pour (?:le |la |les |un |une )?|chez (?:le |la )?|en |au |à la )(\p{L}{3,20})(?![\p{L}'’])/iu.exec(phrase); return x && !VIDES.has(nu(x[1])) && !petit(nu(x[1])) && !MOIS_MOTS.has(nu(x[1])) ? { note: propre(x[1]) } : {}; }
// Une somme seule et claire, et rien d'autre de sûr : elle est gardée, et Pépite demande le reste.
function noter(phrase, E, liste) {
  // « J'ai payé 42 € de courses ? » est une question. « Tu peux noter 42 € de courses ? » est une demande.
  if (/\?\s*$/.test(phrase) && !/\b(?:tu|vous|peux|pouvez|note\w*|ajout\w*|mets?|rajout\w*|inscri\w*|enregistr\w*)\b/.test(nu(phrase))) return null;
  const M = sommes(phrase); if (M.length !== 1 || M[0].autre || MANQUE.test(nu(phrase))) return null; const m = E.mois[E.courant], montant = M[0].centimes;
  if (liste === "depenses") { if (!m.depenses.length) return null; const y = nomme(phrase, m, ["depenses"]), P = periodeDe(phrase, auj()); return geste("depense-noter", { montant, ...(y ? { poste: y.x.id } : { demander: true, ...objet(phrase) }), ...(P && P.du === P.au && P.du < auj() ? { date: P.du } : {}) }); }
  const y = nomme(phrase, m, [liste]), meme = y && serrer(y.x.nom).split(" ").some((w) => w.length > 2 && serrer(y.dit).split(" ").some((d) => pareil(d, w) || w.startsWith(d) || d.endsWith(w))); return geste("ligne-mettre", { liste, montant, ...(meme ? { id: y.x.id, nom: y.x.nom } : {}) });
}

/* --- ce que l'appli fait autrement --- */
function prevenir(phrase, E) {
  const m = E.mois[E.courant], y = nomme(phrase, m, ["depenses"]), regle = y?.x.budget ? { action: ["seuil", { v: y.x.id }, `Régler l’alerte « ${y.x.nom} »`] } : {}; if (/\b(?:prelev\w*|debits?|echeances?|charges?|loyer|factures?)\b/.test(nu(phrase))) return dire("Je ne préviens pas avant chaque prélèvement, et je ne vois pas ta banque. Ce que je fais : si tes charges ont un jour, je te les liste quand tu demandes « qu’est-ce qui tombe cette semaine ? ». Ta banque, elle, sait envoyer ces alertes : regarde dans son appli.", { essais: ["Qu’est-ce qui tombe cette semaine ?"] });
  if (/\b(?:solde|compte|rouge|decouvert|zero|a sec|negatif|descend\w*|dessous)\b/.test(nu(phrase))) return dire("Je ne vois pas ta banque : je ne peux pas surveiller ton solde en direct. Son appli sait le faire, avec une alerte de solde. De mon côté, je te dis comment ton mois va finir d’après ce que tu notes, et je te préviens quand une dépense prévue arrive à 80 % de son budget.", { essais: ["Je vais finir à découvert ?"] });
  return dire(`Quand tu notes une dépense, je te préviens dès que son budget est utilisé à 80 %, ou au seuil que tu choisis.${y?.x.budget ? "" : " Touche une dépense prévue, puis « Alerte », pour régler le sien."}`, regle);
}
const SAISON = [[/\bnoel\b/, 12], [/\bfin (?:de l |d )?ete\b/, 9], [/\brentree\b/, 9], [/\bprintemps\b/, 4], [/\bpaques\b/, 3], [/\bete\b/, 7], [/\bautomne\b/, 10]];
const CHIFFRE = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
function projet(phrase, E) {
  phrase = String(phrase).replace(/\b(par|chaque|tou[st]? l[eé]s?) moi\b/gi, "$1 mois"); const s = nu(phrase).replace(/\btou le mois\b/, "tous les mois"), M = sommes(phrase), R = reperer(phrase), D = R.find((x) => x.type === "duree" && /mois|an|semaine/.test(x.unite || x.unites || "")), T = R.find((x) => x.type === "mois" || (x.type === "jour" && x.mois)), m = E.mois[E.courant], b = parcours() !== "budget" && m.genere && m.matelas !== null ? bilanDe(m).resteAPlacer : 0, possible = b > 0 ? b : 0;
  if (M.length === 2) { const par = M.find((x) => /^\s*(?:€|euros?|e|balles?)?\s*(?:par|chaque|\/)\s*mois/i.test(phrase.slice(x.fin))), but = M.find((x) => x !== par); if (par && but.centimes > par.centimes) { const n = Math.ceil(but.centimes / par.centimes), a = Math.floor(n / 12), r = n % 12; return dire(`${eur(but.centimes)} à ${eur(par.centimes)} par mois, il faut ${pluriel(n, "mois", "mois")}${a ? `, soit ${pluriel(a, "an")}${r ? ` et ${r} mois` : ""}` : ""}, sans compter d’intérêts.${possible ? ` Ce mois-ci, d’après tes chiffres, tu peux mettre ${eur(possible)} de côté.` : ""}`); } }
  if (M.length !== 1) return M.length ? null : dire("Bonne idée. Dis-moi la somme et la date, par exemple « je veux 900 euros pour juin », et je te calcule combien mettre de côté chaque mois.", { essais: ["Je veux 900 euros pour juin"] });
  const but = M[0].centimes, ce = calendrier(), an = +(s.match(/\b(20\d\d)\b/)?.[1] || 0); if (/\b(?:par|chaque|tous les) (?:mois|semaines?|jours?)\b/.test(s)) { const u = /semaine/.test(s) ? 52 / 12 : /jour/.test(s) ? 365 / 12 : 1, rond = (c) => Math.round(c / 100) * 100, x = rond(but * u); return dire(`${eur(but)} ${u === 1 ? "par mois" : /semaine/.test(s) ? "par semaine" : "par jour"}, ça fait ${u === 1 ? "" : `environ ${eur(x)} par mois, `}${u === 1 ? "" : "et "}${eur(u === 1 ? but * 12 : rond(but * u * 12))} au bout d’un an, sans compter d’intérêts.${possible ? ` Ce mois-ci, d’après tes chiffres, tu peux mettre ${eur(possible)} de côté.` : ""}`); }
  let n = 0; if (D) n = /an/.test(D.unite || D.unites) ? D.valeur * 12 : /semaine/.test(D.unite || D.unites) ? Math.max(1, Math.round((D.valeur * 12) / 52)) : D.valeur; else if (T || SAISON.some(([r]) => r.test(s))) { const vise = T?.mois || SAISON.find(([r]) => r.test(s))[1], c = `${an || +ce.slice(0, 4) + (vise <= +ce.slice(5) || (/\b(?:annee|an) prochaine?\b/.test(s)) ? 1 : 0)}-${String(vise).padStart(2, "0")}`; n = (+c.slice(0, 4) - +ce.slice(0, 4)) * 12 + (+c.slice(5) - +ce.slice(5)); }
  if (n > 0 && n < 480) { const x = Math.ceil(but / n / 100) * 100; return dire(`Pour ${eur(but)} dans ${pluriel(n, "mois", "mois")}, il faut mettre environ ${eur(x)} par mois de côté.${possible ? ` Ce mois-ci, d’après tes chiffres, tu peux mettre ${eur(possible)} : ${possible >= x ? "ça passe." : "il faudrait plus de temps, ou une plus petite somme."}` : ""} Je ne crée pas de cagnotte à part : chaque fois que tu mets de l’argent de côté, dis-le-moi et je le compte.`); }
  if (possible) return dire(`Au rythme de ce mois-ci, ${eur(possible)} de côté, il te faudrait environ ${pluriel(Math.ceil(but / possible), "mois", "mois")} pour ${eur(but)}. Si tu as une date en tête, donne-la-moi et je calcule combien par mois.`);
  return dire(`Pour ${eur(but)}, dis-moi pour quand, par exemple « ${eur(but)} pour juin », et je te calcule combien mettre de côté chaque mois.`);
}
function partage(phrase) {
  const s = nu(phrase), n0 = /\b(?:en|par|entre(?: les| nous)?|a) (\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b(?! ?(?:euros?|e|h|heures?|fois|mois|ans?|jours?|€)\b)/.exec(s), M = sommes(phrase).filter((x, _, L) => L.length === 1 || !n0 || x.centimes !== (CHIFFRE[n0[1]] || +n0[1]) * 100), pc2 = /\b(\d{1,2}) ?(?:\/|et|-) ?(\d{1,2})\b/.exec(sans(phrase).replace(/€/g, " ")), AIDE = sansPartage(phrase) ? null : dire("Dis-moi le total et le nombre de personnes, par exemple « partage 90 euros à 3 », et je te donne la part de chacun.", { essais: ["Partage 90 euros à 3"] });
  if (M.length === 2 && /\b(?:equilibr\w*|avance|paye|mis|regle)\b/.test(s) && !/\btotal\b/.test(s)) { const [a, b] = M.map((x) => x.centimes).sort((x, y) => y - x), u = Math.round((a + b) / 2); return dire(a === b ? `${eur(a)} chacun : vous êtes quittes.` : `${eur(a + b)} en tout, soit ${eur(u)} chacun si vous êtes deux. La personne qui a payé ${eur(b)} doit ${eur(a - u)} à l’autre.`); }
  if (M.length !== 1 || (n0 && M[0].centimes === (CHIFFRE[n0[1]] || +n0[1]) * 100 && !M[0].devise)) return AIDE; const t = M[0].centimes; if (pc2 && +pc2[1] + +pc2[2] === 100) { const a = Math.round((t * +pc2[1]) / 100); return dire(`${eur(t)} en ${pc2[1]}/${pc2[2]}, ça fait ${eur(a)} et ${eur(t - a)}.`); }
  if (/\b(?:tiers|quart)\b/.test(s)) { const k = /tiers/.test(s) ? 3 : 4, n = /\b(?:deux tiers|2 tiers)\b/.test(s) ? 2 : /\b(?:trois quarts|3 quarts)\b/.test(s) ? 3 : 1, a = Math.round((t * n) / k); return dire(`${eur(t)}, ça fait ${eur(a)} d’un côté et ${eur(t - a)} de l’autre.`); }
  const x = /\b(?:a|entre|en|etait|etions|sommes|est|on etait) (\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b(?! (?:euros?|e|h|heures?|fois|mois|ans?|jours?)\b)/.exec(s), n = n0 ? CHIFFRE[n0[1]] || +n0[1] : x ? CHIFFRE[x[1]] || +x[1] : /\b(?:moitie|moiti|parts? egales?|avec (?:ma|mon) (?:coloc\w*|copine|copain|mari|femme|soeur|frere|cousine?|voisine?|amie?|pote|collegue)|(?:son|leur) (?:pere|mere) et moi|et moi)\b/.test(s) ? 2 : 0;
  if (n < 2 || n > 50) return AIDE; const u = Math.floor(t / n), trop = t - u * n; return dire(`${eur(t)} à ${n}, ça fait ${eur(u)} chacun${trop ? `, et il reste ${eur(trop)} à arrondir` : ""}. Pour noter seulement ta part, dis-moi « j’ai payé ${eur(u)} » et à quoi ça correspond.`);
}
function entreNous(phrase) {
  const s = nu(phrase), M = sommes(phrase), dates = /\b(?:petit a petit|en plusieurs fois|par mois|chaque mois|printemps|ete|automne|hiver|noel|l an prochain|annee prochaine|plus tard)\b/.test(s) || reperer(phrase).some((x) => x.type === "mois"), rend = /\b(?:je|j|jlui|on) ?(?:lui |leur |te |ai )?(?:doi[st]?|dois|rembourse\w*|emprunt\w*)\b|\b(?:ai|g|jai) (?:encore )?emprunt\w*|\bdette envers\b|\b(?:m|ma|nous) a? ?(?:avance|prete)\b|\brendre (?:a|les|ses)\b|\bardoise\b/.test(s), attend = !rend && /\b(?:me|m|nous) (?:doi[st]?|doivent|devait|devaient|rend\w*|rembours\w*|a (?:emprunte|pris|emprunter))\b|\b(?:j ai |g |je |jai |jé )?(?:pret\w*|avanc\w*)\b|\b(?:il|elle|ils) (?:me )?ren[dt]\w*\b|\bpas (?:encore )?rendu\b/.test(s);
  if (M.length === 1 && attend !== rend && !dates && !/\b(?:quittes?|rendu les|deja rendu|combien|qui|ki)\b/.test(s)) { const qui = /(?:^|\s)(?:à|a|de|envers)\s+(\p{Lu}[\p{L}-]+)/u.exec(phrase)?.[1] || /^\s*(\p{Lu}[\p{L}-]+)\s+(?:me|m['’ ])/u.exec(phrase)?.[1] || ""; return attend ? geste("ligne-mettre", { liste: "revenus", nom: `Remboursement${qui ? ` ${qui}` : ""}`, libre: true, montant: M[0].centimes, unefois: true, passee: false }, { apres: "Je le compte dans ce qui doit rentrer ce mois-ci. Le jour où tu l’as, dis-moi que c’est arrivé." + (/\b(?:pret|avanc)\w*\b/.test(s) ? " Si la somme est sortie de ton compte, pense à mettre à jour ton solde." : "") }) : geste("ligne-mettre", { liste: "charges", nom: qui ? `Remboursement à ${qui}` : "Somme à rendre", libre: true, montant: M[0].centimes, unefois: true, passee: false }, { apres: "Je le compte dans ce qui doit sortir ce mois-ci. Une fois rendu, dis-le-moi." }); }
  return dire("Je ne tiens pas de carnet de ce que les proches se doivent. Je peux compter une somme à recevoir ou à rendre dans ton mois : dis-moi par exemple « Karim me doit 50 euros ».", { essais: ["Karim me doit 50 euros"] });
}
const rappeler = () => dire("Je ne sais pas te rappeler quelque chose à une date précise : mets-le dans l’agenda de ton téléphone. Si c’est une facture, donne-moi son montant et son jour : je la compte dans ce qui va tomber.");
function ordre(phrase) {
  const s = nu(phrase); if (/\b(?:appel\w*|telephon\w*|rendez vous|rdv|ecri[srvt]\w*|mails?|courriers?|contact\w*)\b/.test(s) && !/\b(?:vire\w*|achet\w*|vend\w*)\b/.test(s)) return dire("Je ne peux ni appeler, ni écrire, ni prendre un rendez-vous à ta place. Je peux t’aider à préparer ce que tu vas dire : pose-moi ta question d’argent.");
  if (/\b(?:oppos\w*|bloqu\w*|vole\w*|perdu\w*)\b/.test(s) && /\b(?:carte|cb|portefeuille)\b/.test(s)) return dire("Je ne peux pas bloquer ta carte à ta place. Fais opposition tout de suite, dans l’appli de ta banque ou par téléphone : le numéro est sur son site, ouvert jour et nuit. Ensuite, regarde tes dernières opérations et signale par écrit celles que tu ne reconnais pas.");
  return lire2(/\b(?:actions?|etfs?|cryptos?|bitcoins?|btc|titres?|parts?|bourse|ordres?|courtier|vend\w*|trade|scpi|or|dor)\b/.test(s) ? "courtier" : /\b(?:pa[iy]e\w*|regle\w*|commande\w*|achet\w*|reserv\w*|abonne\w*|resili\w*|recharg\w*)\b/.test(s) && !/\bvire\w*/.test(s) ? "paiement" : "banque");
}
const lire2 = (quoi) => ({ actions: [{ nom: "impossible", args: { quoi } }] });
const VUES = [["sauvegarde", /\b(?:pdf|excel|csv|tableur|export\w*|sauvegard\w*|telecharg\w*|imprim\w*)\b/], ["importer", /\b(?:import\w*|releves?)\b/], ["effacer", /\b(?:tout effacer|repartir de zero|remise a zero|reinitialis\w*)\b/], ["parcours", /\b(?:parcours|changer de formule)\b/], ["abonnements", /\bmes abonnements\b|\babonnements\b/], ["abonnement", /\b(?:abonnement|premium)\b/], ["categories", /\bcategories?\b/], ["contact", /\b(?:contact\w*|equipe|support|service client)\b/], ["salon", /\b(?:salon|communaute|forum|discussion)\b/], ["simuler", /\bsimul\w*\b/], ["rapporte", /\b(?:dividendes?|loyers?|interets?)\b/], ["matelas", /\bmatelas\b/], ["revenus", /\b(?:revenus?|salaires?|paye)\b/], ["charges", /\bcharges?|prelevements?|factures?\b/], ["soldes", /\bsoldes?\b/], ["comptes", /\bcomptes?\b/], ["historique", /\b(?:historique|mois d avant|mois precedents?|anciens? mois|mois passes?)\b/], ["depenses", /\b(?:depen[sc]es?|budgets?)\b/], ["patrimoine", /\b(?:patrimoine|repartition|camembert|placements?|graph\w*|courbes?|portefeuille|actions?|epargne)\b/], ["recherche", /\b(?:recherche\w*|loupe)\b/], ["aide", /\b(?:aide|mode d emploi|questions?|tuto\w*)\b/], ["reglages", /\b(?:reglages?|parametres?|profil|options?|prenom)\b/], ["mois", /\b(?:l?accueil|mois|debut|page principale)\b/]];
function ecran(phrase) {
  const s = nu(phrase), regle = (quoi, valeur) => ({ actions: [{ nom: "reglage", args: { quoi, valeur } }] });
  if (/\b(?:captures?|screen\w*|images?|jpe?g|png)\b/.test(s) || (/\b(?:photos?|scan\w*)\b/.test(s) && /\b(?:compte|banque|releves?|courtier|bourse|portefeuille|appli|placements?|actions?|pea|cto)\b/.test(s))) return { actions: [{ nom: "aller", args: { ecran: "importer" } }], apres: "Choisis tes captures d’écran ou tes photos, plusieurs d’un coup si tu veux. Je les lis moi-même, sur ton appareil, sans rien envoyer." };
  if (/\b(?:photo|scan\w*|appareil photo)\b/.test(s)) return dire("Je ne lis pas les photos de tickets. Dis-moi juste la dépense, par exemple « 42 euros de courses », et je la note. Ou importe ton relevé de compte.", { essais: ["J’ai payé 42 euros de courses"] });
  if (/\b(?:lettres?|ecriture|ecrit petit|police|texte|caracteres?|grossir|plus gros|agrandi\w*|(?:ecri\w*|trop|tro) (?:tro|trop|peti\w*))\b/.test(s)) return dire("Sur ordinateur, appuie sur Ctrl et + en même temps. Sur téléphone, cherche « Taille du texte » ou « Zoom » dans les réglages de ton navigateur. Tout s’agrandit ici aussi.");
  if (/\b(?:sombre|noir|nuit|dark)\b/.test(s)) return regle("theme", "sombre"); if (/\b(?:clair|blanc|lumineux)\b/.test(s)) return regle("theme", "clair"); if (/\b(?:cach\w*|masqu\w*|planqu\w*)\b/.test(s) && /\b(?:montants?|chiffres?|sommes?|sous|argent|soldes?|tout)\b/.test(s)) return regle("discret", "oui");
  if (/\bcalendrier\b/.test(s)) return lire("a-venir"); if (/\b(?:plus lentement|plus fort|moins vite)\b/.test(s)) return dire("Ma réponse reste écrite à l’écran, le temps de la lire. Tu peux aussi remonter dans la conversation.");
  if (/\b(?:langues?|arabe|anglais|espagnol|portugais|turc|traduire?)\b/.test(s)) return dire("Le site est en français seulement, pour l’instant. Si une autre langue te serait utile, écris-le à l’équipe : ça l’aide à choisir la suite.", { action: ["contact", {}, "Écrire à l’équipe"] });
  if (/\b(?:couleurs?|themes?|apparence)\b/.test(s)) return { actions: [{ nom: "aller", args: { ecran: "reglages" } }] }; if (/\b(?:inviter?|partager|partage)\b/.test(s)) return dire("On ne peut pas encore partager le site à deux téléphones : tes chiffres restent sur le tien. Tu peux compter plusieurs personnes et leurs comptes dans le même mois."); if (/\b(?:credits?|prets?|dettes?)\b/.test(s)) return { actions: [{ nom: "aller", args: { ecran: parcours() === "patrimoine" ? "patrimoine" : "charges" } }] };
  const v = VUES.find(([id, r]) => r.test(s) && ECRANS[id]); if (!v) return null; const pdf = v[0] === "sauvegarde" && /\bpdf|imprim/.test(s); return { actions: [{ nom: "aller", args: { ecran: v[0] } }], ...(pdf ? { apres: "Je ne fabrique pas de PDF : dans tes réglages, tu peux sortir un tableau à ouvrir et à imprimer." } : {}) };
}

/* --- par intention --- */
const LIT = {
  reste: () => lire("reste"), decouvert: (p) => { const [x] = sommes(p); return lire("decouvert", x?.centimes ? { montant: x.centimes } : {}); }, "par-jour": () => lire("par-jour"), "sans-revenu": () => lire("sans-revenu"), "epargne-mois": () => (parcours() === "budget" ? lire("reste") : lire("epargne")), abonnements: () => lire("abonnements"), manque: () => lire("manque"),
  soldes(p, E) { const m = E.mois[E.courant], L = m.comptes.length > 1 ? trouverComptes(p, m, E) : []; return lire("soldes", L.length === 1 ? { nom: L[0].id } : {}); },
  "a-venir"(p, E) { const m = E.mois[E.courant], s = nu(p), y = nomme(p, m, ["charges"]), j = +auj().slice(8), jour = reperer(p).find((x) => x.type === "jour" && !x.mois)?.jour, n = /\b(\d{1,2}) (?:prochains )?jours?\b/.exec(s)?.[1]; if (y) return lire("charges", { nom: y.x.nom }); const lundi = (new Date().getDay() + 6) % 7, jours = n ? +n : /\b(?:demain|dem1|2m1)\b/.test(s) ? 1 : /\bsemaine pro\w*/.test(s) ? 13 - lundi : /\bcette semaine\b/.test(s) ? Math.max(1, 6 - lundi) : jour > j ? jour - j : 0; return lire("a-venir", jours ? { jours } : {}); },
  tenir(p) { const s = nu(p), j = reperer(p).find((x) => x.type === "jour")?.jour || +jourProchain(p, auj())?.slice(8) || 0; return j ? lire("tenir", { jour: j }) : /\bfin (?:du|de) mois\b|\bau 3[01]\b|\ble bout\b/.test(s) && !/\b(?:pay\w*|salaire)\b/.test(s) ? lire("reste") : lire("tenir"); },
  "depense-total": enTout, "depense-cherche": pourQuoi, "ou-part": ouPart, compare: comparer, revenus: rentrees, achat: envie, "epargne-tout": (p, E) => deCote(E), "epargne-rythme": (p, E) => rythme(E), dette: dettes, endettement: (p, E) => endettement(E), frais: fraisDe, ecart,
  bilan: (p, E) => { const r = faireBilan(p, E) || faireBilan("fais-moi un bilan", E); return r && { reponse: r }; },
};
const RICHE = { patrimoine(p, E) { const v = vises(p, E); return v.absent ? manquant(v) : lire("patrimoine", v.L ? pointe(v) : {}); }, part: poids, gain(p, E) { const v = vises(p, E); return v.absent ? manquant(v) : lire("gain", { ...pointe(v), periode: DUREE(p) }); }, "meilleur-pire": classement, rapporte: touche, "impot-ventes": impots };
const GESTES = { annuler: () => ({ actions: [{ nom: "annuler", args: {} }] }), corriger, supprimer, deplacer, renommer, "noter-depense": (p, E) => noter(p, E, "depenses"), "noter-charge": (p, E) => noter(p, E, "charges"), "noter-revenu": (p, E) => noter(p, E, "revenus"), prevenir, projet, partage, "me-doit": entreNous, rappel: rappeler, ordre, ecran };
/** Une question lit, un geste écrit : un geste demande plus de certitude. */
export const ecrit = (id) => ["corriger", "supprimer", "deplacer", "renommer", "noter-depense", "noter-charge", "noter-revenu", "noter-placement", "me-doit", "annuler"].includes(id);
export function chiffres(phrase, id, E) {
  const f = Object.hasOwn(LIT, id) ? LIT[id] : Object.hasOwn(GESTES, id) ? GESTES[id] : Object.hasOwn(RICHE, id) ? RICHE[id] : null; if (!f || (!E.mois[E.courant] && !["rappel", "ordre", "partage", "ecran"].includes(id))) return null;
  if (id === "gain" && parcours() !== "patrimoine" && /\b(?:vert|rouge|positif|negatif|bon|bien)\b/i.test(phrase) && !/\b(?:pla(?:c|ç)|action|bourse|invest|crypto|etf|pea|livret|portefeuille)/i.test(phrase)) return lire("reste"); // « je suis dans le vert ? » parle du mois
  if (Object.hasOwn(RICHE, id) && parcours() !== "patrimoine") return lire(id === "gain" ? "gain" : "patrimoine"); return f(phrase, E) || null; // hors de son parcours, le registre le dit
}

/* --- quand elle hésite : ce que la personne voulait peut-être, dit simplement --- */
// [ce que Pépite propose, dans sa phrase ; la phrase à toucher, qui donne la réponse à coup sûr]
const PISTES = {
  reste: ["savoir combien il te reste à la fin du mois", "Combien il me reste ?"], decouvert: ["savoir si tu finis dans le rouge", "Je vais finir à découvert ?"], "par-jour": ["savoir combien tu peux dépenser par jour", "Combien je peux dépenser par jour ?"],
  soldes: ["voir combien tu as sur tes comptes", "J’ai combien sur mes comptes ?"], "a-venir": ["voir ce qui doit encore tomber", "Qu’est-ce qui doit encore tomber ?"], "depense-total": ["savoir combien tu as dépensé", "J’ai dépensé combien ce mois-ci ?"],
  "ou-part": ["voir où part ton argent", "Où part mon argent ?"], compare: ["comparer avec le mois dernier", "Je dépense plus que le mois dernier ?"], revenus: ["voir ce qui est rentré", "J’ai touché combien ce mois-ci ?"], achat: ["savoir si tu peux te l’offrir", "Je peux me permettre un achat ?"],
  "sans-revenu": ["savoir combien de temps tu tiens sans revenu", "Combien de temps je tiens sans revenu ?"], tenir: ["savoir si tu tiens jusqu’à ta paie", "Je tiens jusqu’à la paie ?"], "epargne-tout": ["voir ce que tu as de côté", "J’ai combien de côté en tout ?"],
  "epargne-mois": ["savoir combien mettre de côté ce mois-ci", "Combien je peux mettre de côté ce mois-ci ?"], "epargne-rythme": ["voir ce que tu mets de côté chaque mois", "Je mets combien de côté par mois en moyenne ?"], abonnements: ["voir tes abonnements", "Combien me coûtent mes abonnements ?"],
  dette: ["voir ce qu’il te reste à rembourser", "Il me reste combien à rembourser ?"], endettement: ["connaître ton taux d’endettement", "C’est quoi mon taux d’endettement ?"], patrimoine: ["savoir combien vaut tout ce que tu as", "Mon patrimoine vaut combien ?"], part: ["voir comment ton patrimoine est réparti", "Comment est réparti mon patrimoine ?"],
  gain: ["savoir si tes placements gagnent ou perdent", "Je gagne ou je perds sur mes placements ?"], "meilleur-pire": ["voir ton meilleur et ton moins bon placement", "Quel est mon meilleur placement ?"], rapporte: ["voir ce que tes placements t’ont versé", "Mes placements m’ont versé combien cette année ?"], "impot-ventes": ["estimer l’impôt sur tes ventes", "Combien d’impôt sur mes ventes cette année ?"],
  frais: ["voir les frais que tu paies", "Je paie combien de frais ?"], manque: ["voir ce qu’il reste à remplir", "Qu’est-ce qu’il manque sur le site ?"], bilan: ["faire le point", "Fais-moi un bilan"], ecart: ["comprendre d’où vient un chiffre", "Pourquoi ton chiffre ne colle pas avec ma banque ?"],
  corriger: ["corriger une dépense", "Corrige ma dernière dépense"], annuler: ["revenir en arrière", "Annule"], supprimer: ["retirer une dépense", "Supprime ma dernière dépense"], prevenir: ["recevoir une alerte quand un budget est presque fini", "Tu peux me prévenir quand un budget est presque fini ?"], projet: ["préparer un projet", "Je veux économiser pour un projet"], partage: ["partager une dépense", "Comment partager une dépense à deux ?"], rappel: ["mettre un rappel", "Tu peux me mettre un rappel ?"],
}, FORTUNE = new Set(["patrimoine", "part", "gain", "meilleur-pire", "rapporte", "impot-ventes"]), EPARGNE = new Set(["epargne-mois", "epargne-rythme"]);
/** Deux idées au plus : [{ dit, essai }]. Seulement ce que son parcours sait faire. */
export function pistes(phrase, ids, E) {
  return ids.filter((id) => (Object.hasOwn(PISTES, id) || id === "depense-cherche") && !(FORTUNE.has(id) && parcours() !== "patrimoine") && !(EPARGNE.has(id) && parcours() === "budget")).map((id) => {
    if (id !== "depense-cherche") return { dit: PISTES[id][0], essai: PISTES[id][1] }; const X = dessus(phrase, E), n = X.nom || (X.U.length && X.U.length < 3 ? X.U.join(" ") : ""); return n ? { dit: `savoir combien tu as mis dans « ${n} »`, essai: `J’ai dépensé combien en ${n} ?` } : null;
  }).filter(Boolean).slice(0, 2);
}
