// La conversation guidée : « remplis mes charges fixes », puis une ligne après l'autre, puis « c'est tout ».
// Rien n'est écrit avant le oui : tout se passe sur un brouillon, une copie des données où les mêmes actions s'appliquent.
//
// ouvrir(sujet) : comptes | charges | depenses | revenus | matelas            -> etat()
// entendre(phrase, { provisoire }) : ce que la personne vient de dire         -> etat(), plus fini et fait à la fin
//   provisoire : la phrase n'est pas terminée. On montre ce que ça donnerait, sans rien garder.
// choisir(valeur) : elle a touché un choix de la question. valider() = « oui ». annuler() = on oublie tout.
// etat() : null, ou { sujet, lignes:[{ id, liste, nom, icone, montant, jour, compte, change: neuf|modifie|retire, avant }], total, question:{ texte, choix:[{ texte, valeur }] }|null, pret, dit, oral }
//   dit : ce qui s'écrit ; oral : ce que lit le lecteur d'écran du téléphone, chaque ligne avant « Je note ? » (ecrans/chat.js).
// finir() : « c'est tout », dit pour elle : ce qui manque encore à l'étape est demandé, sinon le récapitulatif vient.
import * as Etat from "../etat.js";
import { comprendre, rectifie, reponse, patience, avantFin, DEMANDE } from "./comprendre.js";
import { ACTIONS, executer, trouverComptes, TITRE } from "./actions.js";
import { aPlat } from "./liste.js";
import { lisible } from "./sms.js";
import { REVIENT } from "./morceaux.js";
import { droite, montants, reperer, abime, completer, rienQue, redis } from "./nombres.js";
import { nu, reconnaitre } from "./mots.js";
import { endirect } from "./puisje.js";
import { surCarte } from "./corriger.js";
import { compteDicte, compteSuivant, ensemble } from "./ensemble.js";
import { reduire, PASLA } from "./recit.js";
import { ajouteSeulement } from "./possede.js";
import { autreDepense, enClair, enComptes, jamais, partiSansNom, payeDite, posteNomme } from "./semaine2-9.js";
import { repondreTitre } from "./titre.js";
import { payeDepuis } from "./semaine2-8.js";
import { ecartDit } from "./tournures.js";
import { somme, comptesDe, mettreComptes, estPassee, manquePour } from "../calculs/budget.js";
import { eur, pluriel } from "../ui.js";
import { detresse, intime } from "../services/moderation.js";
import { repondre } from "../services/assistant.js";
import { garde as prudence, reponseDe } from "./prudence.js";

const LISTES = ["charges", "depenses", "revenus"], MOTS = { charges: ["charge"], depenses: ["dépense", "dépenses"], revenus: ["revenu"], comptes: ["compte"], matelas: ["ligne"] };
export const EXEMPLE = { comptes: "compte courant 1 200", charges: "loyer 600", depenses: "courses 300", revenus: "salaire 1 500", matelas: "200 euros" };
// Un oubli possible, proposé une seule fois, à côté du récapitulatif. Il n'empêche jamais de dire oui.
const RAPPEL = { charges: [["Loyer", "Ajouter le loyer", ["Loyer", "Crédit immobilier"]], ["Électricité, gaz", "Ajouter l’électricité"], ["Téléphone", "Ajouter le téléphone", ["Téléphone", "Téléphone, internet"]], ["Internet", "Ajouter la box", ["Internet", "Téléphone, internet"]], ["Assurance logement", "Ajouter l’assurance du logement"]], depenses: [["Courses", "Ajouter les courses"], ["Essence", "Ajouter l’essence", ["Essence", "Transport", "Voiture"]]] };
let D = null; // { sujet, B: brouillon, base, soldes, attente, file, compte, rappel, pret, dit, passe: [copies] }
const copie = (x) => structuredClone(x), mois = () => D.B.mois[D.B.courant];
Etat.auChangement(() => { D = null; });

/** ajout : elle veut ajouter ensemble, un par un. Un mois déjà calculé l'accepte aussi. */
export function ouvrir(sujet, { ajout = false } = {}) {
  if (!DEMANDE[sujet] || !Etat.M()) return null;
  if (sujet === "matelas") { const p = ACTIONS.matelas.preparer({}, Etat.E); if (p.hors) return { ...vide(sujet), dit: p.phrase, fini: true, fait: null, ecran: p.ecran }; }
  if (sujet === "comptes" && Etat.M().genere && !ajout) return { ...vide(sujet), dit: "Ton mois est déjà calculé. Pour tes comptes, tout se passe au même endroit : recopie ce que dit ta banque dans « Mettre à jour mes soldes ».", fini: true, fait: null, ecran: ["soldes"] };
  D = { sujet, B: copie({ ...Etat.E, histo: [], serie: { mois: [] } }), base: copie(Etat.M()), soldes: {}, attente: null, file: [], compte: null, sans: [], comptes: [], rappel: false, oubli: null, pret: false, dit: bienvenue(sujet, ajout), redit: "", oral: null, relu: false, laisses: [], fin: false, etats: false, unParUn: false, seule: null, passe: [] }; if (ajout) D.B.ajout = true; return etat();
}
// La première phrase de la partie. Des comptes déjà remplis : elle demande lequel ajouter.
function bienvenue(sujet, ajout) {
  if (sujet !== "comptes") return `${ajout ? "On le fait ensemble. " : ""}${DEMANDE[sujet]}`; const m = Etat.M(), L = m.comptes.filter((c) => !absent(c.solde)).map((c) => Etat.compteNom(c.id, m));
  return L.length ? `${ajout ? "On le fait ensemble. " : ""}Tu as déjà ${L.length > 3 ? pluriel(L.length, "compte") : citees(L)}. Quel compte veux-tu ajouter, et combien il y a dessus ?` : ajout ? "On le fait ensemble. Quel est ton premier compte, et combien il y a dessus ?" : DEMANDE.comptes;
}
const SUIVANT = " Dis-le-moi, ou dis « c’est tout ».";
// Ce qu'elle demande après une ligne. Les comptes se comptent : « Un deuxième compte ? ».
const apres = () => { if (D.sujet !== "comptes" || sansMontant().length) return "Ensuite ?"; return `${compteSuivant(mois().comptes.length)}${SUIVANT}`; };
const vide = (sujet) => ({ sujet, lignes: [], total: 0, question: null, pret: false, dit: "" });

// Ce qui se voit d'une ligne : le reste (une dépense déjà comptée, par exemple) ne la fait pas passer pour changée.
const LETTRES = ["zéro", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
/** Des lignes pour le lecteur d'écran : chacune, jusqu'à cinq ; le reste est à l'écran, et elle le dit. */
export const aVoix = (L, max = 5) => { const n = L.length - max; return n > 0 ? `${L.slice(0, max).join(". ")}, et ${n === 1 ? "une autre" : `${LETTRES[n] || n} autres`}, regarde l’écran` : L.join(". "); };
/** « Loyer », « Internet » et 3 autres : ce dont on parle, sans tout réciter. */
export const citees = (N) => (N.length > 4 ? `${N.slice(0, 3).map((n) => `« ${n} »`).join(", ")} et ${N.length - 3} autres` : N.map((n) => `« ${n} »`).join(", ").replace(/, (?=[^,]*$)/, " et "));
const signe = (l, x) => JSON.stringify([x.nom, cote(l, x), x.jour ?? null, x.etat ?? null, !!x.unefois, comptesDe(x)]);
// --- ce qui a changé entre les vraies données et le brouillon -------------------------------------------------------------------
const cote = (l, x) => (l === "depenses" ? x.budget : x.montant);
function lignes() {
  const m = mois(), a = D.base, L = [];
  for (const l of LISTES) {
    for (const x of m[l]) { const y = a[l].find((z) => z.id === x.id); if (y && (signe(l, y) === signe(l, x) || (D.sujet === "comptes" && l === "depenses" && x.budget === null && y.budget === null && x.nom === y.nom))) continue; /* un premier compte joint reprend les postes encore vides : ce n'est pas une ligne dite */ L.push({ id: x.id, liste: l, nom: x.nom, icone: x.icone, montant: cote(l, x), jour: x.jour ?? null, compte: D.sans.includes(x.id) ? null : comptesDe(x)[0] ?? null, change: y ? "modifie" : "neuf", ...(y ? { avant: cote(l, y) } : {}) }); }
    for (const y of a[l]) if (!m[l].some((z) => z.id === y.id)) L.push({ id: y.id, liste: l, nom: y.nom, icone: y.icone, montant: cote(l, y), jour: y.jour ?? null, compte: null, change: "retire" });
  }
  for (const c of m.comptes) { const y = a.comptes.find((z) => z.id === c.id); if (!y || D.soldes[c.id]) L.push({ id: c.id, liste: "comptes", nom: Etat.compteNom(c.id, m), icone: "wallet", montant: c.solde, jour: null, compte: c.id, change: y ? "modifie" : "neuf", ...(y ? { avant: y.solde } : {}) }); }
  if (m.matelas !== a.matelas) L.push({ id: "matelas", liste: "matelas", nom: "Matelas", icone: "shield", montant: m.matelas, jour: null, compte: null, change: a.matelas === null ? "neuf" : "modifie", ...(a.matelas === null ? {} : { avant: a.matelas }) }); return L.sort((x, y) => (D.B.ordre?.[x.id] ?? 99) - (D.B.ordre?.[y.id] ?? 99));
}
// Le brouillon redevient une liste d'actions, qui passe par la même porte que tout le reste.
function plan() {
  const m = mois(), a = D.base, F = []; const depenses = [];
  for (const p of D.B.personnes) if (!Etat.E.personnes.some((q) => q.id === p.id) && !p.commun) F.push({ nom: "personne-ajouter", args: { prenom: p.nom } });
  for (const l of lignes()) {
    if (l.liste === "matelas") F.push({ nom: "matelas", args: { montant: l.montant } });
    else if (l.liste === "comptes") { const c = m.comptes.find((x) => x.id === l.id), p = D.B.personnes.find((x) => x.id === c.personne); const y = a.comptes.find((z) => z.id === l.id); if (y && y.nom !== c.nom) F.push({ nom: "compte-renommer", args: { compte: y.id, nouveau: c.nom } }); F.push(l.change === "neuf" ? { nom: "compte-ajouter", args: { nom: c.nom, montant: c.solde, ...(p?.commun ? { commun: true } : { personne: Etat.E.personnes.some((q) => q.id === p?.id) ? p.id : p?.nom }) } } : { nom: "solde", args: D.soldes[l.id] }); }
    else if (l.change === "retire") F.push({ nom: "ligne-supprimer", args: { id: l.id, nom: l.nom, liste: l.liste, ranger: "garder" } });
    else { const x = m[l.liste].find((z) => z.id === l.id), y = a[l.liste].find((z) => z.id === l.id), C = comptesDe(x), neuf = !y, ligne = l.liste !== "depenses"; const ici = (c) => (a.comptes.some((z) => z.id === c) ? c : m.comptes.find((z) => z.id === c)?.nom);
      if (y && y.nom !== x.nom) F.push({ nom: "ligne-renommer", args: { id: x.id, liste: l.liste, nom: y.nom, nouveau: x.nom } });
      depenses.push({ nom: "ligne-mettre", args: { liste: l.liste, nom: x.nom, ...(neuf ? { nouveau: true, jumeau: true } : { id: x.id }), montant: l.montant, sur: true, ...(C[0] && (neuf || JSON.stringify(C) !== JSON.stringify(comptesDe(y))) ? (C.length > 1 ? { comptes: C.map(ici) } : { compte: ici(C[0]) }) : {}), ...(ligne && x.jour ? { jour: x.jour } : {}), ...(ligne && x.etat && (neuf || y.etat !== x.etat) ? { passee: estPassee(x) } : {}), ...(neuf ? { unefois: !!x.unefois } : {}) } }); }
  }
  return [...F, ...depenses];
}

export function etat() {
  if (!D) return null; const L = lignes(), vus = L.filter((l) => l.change !== "retire" && l.liste === D.sujet), q = D.attente?.question || (D.pret && D.oubli && { texte: "Il manque peut-être une ligne.", champ: "oubli", choix: [{ texte: D.oubli[1] }] });
  return { sujet: D.sujet, lignes: L, total: somme(vus, (l) => l.montant), question: q ? { texte: q.texte, champ: q.champ, choix: q.choix.map((c, i) => ({ texte: c.texte, valeur: i })) } : null, pret: D.pret, dit: D.dit, oral: D.oral?.dit === D.dit ? D.oral.texte : D.dit };
}

const nomme = (a) => nu([a.args?.note, a.args?.nom, a.args?.cherche].filter((x) => typeof x === "string").join(" ")), somme0 = (a) => (Number.isFinite(a.args?.montant) ? Math.abs(a.args.montant) : null);
/** « En fait c'était 18 », quand rien n'est encore noté : la somme change dans ce qui attend. La ligne nommée, sinon celle qui avait cette somme, sinon la dernière dite. Rend les actions corrigées, ou null. */
export function rectifier(actions, phrase, x = rectifie(lisible(phrase))) {
  phrase = lisible(phrase);
  // « en tout ça vaut 1 010 », « non c'est 1 010 pas 12 », sur un placement pas encore noté : c'est ce qu'il vaut en tout, jamais une autre ligne.
  const t = actions?.length === 1 && actions[0].nom === "titre-ajouter" ? actions[0].args : null, W = t && !t.vendus ? montants(phrase).map((m) => m.centimes) : []; if (W.length && W.length < 3) { const vu = t.valeur ?? (t.cours && t.quantite ? t.cours * t.quantite : null), dit = nu(phrase); if ((W.length === 1 && /\b(?:en tout|au total|le tout)\b/.test(dit)) || (W.length === 1 && t.quantite % 1 !== 0 && /\b(?:vaut|valent)\b/.test(dit) && !/\bun (?:bitcoin|ethereum|entier)\b/.test(dit)) || (W.length === 2 && vu !== null && /\bpas\b/.test(dit) && Math.abs(W[1] - vu) < 100)) return [{ nom: "titre-ajouter", args: { ...t, valeur: W[0], cours: null, achatVaut: null } }]; }
  // « Sur le compte joint », devant plusieurs lignes à noter : c'est le compte de toutes.
  if (actions?.length > 2 && actions.every((a) => a.nom === "ligne-mettre" && a.args.compte && a.args.compte === actions[0].args.compte) && !montants(phrase).length) { const s = nu(phrase).replace(/^(?:(?:non|plutot|en fait|c est|tout|toutes?|tous) )*(?:(?:sur|depuis|avec|du|de) )?(?:(?:le|la|mon|notre) )?/, ""), C = s && s.split(" ").length < 5 ? trouverComptes(s, Etat.M(), Etat.E) : []; if (C.length === 1) return actions.map((a) => ({ ...a, args: { ...a.args, compte: C[0].id } })); }
  // « ça revient tous les mois », devant une ligne notée pour ce mois-ci seulement
  if (REVIENT.test(nu(phrase).replace(/[^a-z0-9]+/g, " ").trim()) && actions?.some((a) => a.nom === "ligne-mettre" && a.args.unefois)) return actions.map((a) => (a.nom === "ligne-mettre" && a.args.unefois ? { ...a, args: { ...a.args, unefois: false } } : a));
  const seul = ajouteSeulement(actions, reduire(phrase)); if (seul) return seul; if (actions?.length === 1 && actions[0].args?.passee === true && !montants(phrase).length && PASLA.test(nu(phrase))) return [{ ...actions[0], args: { ...actions[0].args, passee: false } }];
  // « Le loyer augmente de 15 euros », « en fait 20 » : c'est l'augmentation qui change, ou le nouveau loyer si la somme est grande.
  const e = actions?.length === 1 && actions[0].nom === "ligne-mettre" && actions[0].args.plus && x?.montant > 0 && !x.nom ? actions[0].args : null; if (e) { const { plus, ...args } = e, avant = ecartDit(e, Etat.E).avant || 0; return [{ nom: "ligne-mettre", args: x.montant < avant / 2 ? { ...e, plus: plus < 0 ? -x.montant : x.montant } : { ...args, montant: x.montant } }]; }
  if (!x || !actions?.length) return surCarte(actions, phrase, Etat.E); const S = actions.map((a, i) => ({ a, i })).filter(({ a }) => somme0(a) !== null), N = x.nom ? S.filter(({ a }) => ` ${nomme(a)} `.includes(` ${x.nom} `) || ` ${x.nom} `.includes(` ${nomme(a)} `)) : S, V = x.ancien ? N.filter(({ a }) => somme0(a) === x.ancien) : N, y = V.at(-1); if (!y) return surCarte(actions, phrase, Etat.E);
  const vieux = somme0(y.a), neuf = (a) => { const { autre: _, ...args } = a.args; return { ...a, args: { ...args, montant: a.args.montant < 0 ? -x.montant : x.montant, ...(args.attend ? { attend: { texte: redit(args.attend.texte, vieux, x.montant), choix: args.attend.choix.map((c) => ({ texte: redit(c.texte, vieux, x.montant), actions: c.actions.map((b) => (somme0(b) === vieux ? neuf(b) : b)) })) } } : {}) } }; }; return actions.map((a, i) => (i === y.i ? neuf(a) : a));
}
const redit = (texte, vieux, neuf) => String(texte).split(eur(vieux, { clair: true })).join(eur(neuf, { clair: true }));
// Une question attend, et la somme change : la même question revient, avec la bonne somme, et le reste du plan ne bouge pas.
function reposer(q, phrase) {
  const x = rectifie(phrase), L = q.choix.map((c) => c.suite); if (!x || !L.length || L.some((y) => !y?.length)) return null; const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b), court = Math.min(...L.map((y) => y.length)); let d = 0, f = 0;
  while (d < court - 1 && L.every((y) => pareil(y[d], L[0][d]))) d++; while (f < court - d - 1 && L.every((y) => pareil(y.at(-1 - f), L[0].at(-1 - f)))) f++; const milieu = L.map((y) => y.slice(d, y.length - f)), M = milieu.map((y) => rectifier(y, phrase, x)), avant = L[0].slice(0, d), apres = f ? L[0].slice(-f) : [];
  if (M.some((y) => !y)) { const autre = x.nom && (rectifier(avant, phrase, x) || null); if (!autre) return null; return { suite: [...autre, porte(q.texte, q.choix, milieu), ...apres] }; }
  const k = M[0].findIndex((a, i) => a !== milieu[0][i]), vieux = somme0(milieu[0][k]); return { suite: [...avant, porte(redit(q.texte, vieux, x.montant), q.choix.map((c) => ({ ...c, texte: redit(c.texte, vieux, x.montant) })), M), ...apres] };
}
/** Une question qui attend, remise parmi les actions : elle reviendra avec ce qui la suit. Sans suite possible, il ne reste que les autres lignes. */
export const porter = (p) => { const q = p.question, L = (q?.choix || []).map((c) => c.suite?.slice(p.actions.length)); return !q || q.i !== undefined || !L.length || !L.every((x) => x?.length) ? p.actions : [...p.actions, porte(q.texte, q.choix, L)]; };
/** « Enlève la box », « sans la box », « pas la box » pendant un récapitulatif : la ligne nommée s'en va, les autres restent. { actions, otees }, ou null. */
export function retirer(actions, phrase) {
  phrase = lisible(phrase);
  if (montants(phrase).length) return null; const s = nu(phrase), x = /^(?:(?:non|euh|ah|oups|pardon|finalement|en fait|mais|bon|oui mais|ok mais) )*(?:(?:enleve|retire|oublie|laisse(?: tomber)?|supprime|vire|ote|barre|efface|saute|passe|annule|sans|pas|sauf|on enleve|on retire|tu peux (?:enlever|retirer|supprimer|oublier)|il faut (?:enlever|retirer)|note pas|ne note pas|mets? pas) )(?:de |d |pas )?(?:(?:le|la|les|l|mon|ma|mes|du|des|celle|celui|ligne|la ligne|de la|de l|cette|ce) )*([a-z0-9][a-z0-9 ]*?)(?: (?:stp|merci|s il te plait|de la liste|du coup|finalement|alors))*$/.exec(s) || /^(?:(?:non|euh|finalement|en fait) )*(?:le |la |les |l |mon |ma |mes )?([a-z][a-z ]*?) (?:non|pas ca|tu (?:l )?enleves?|tu oublies?|c est pas la peine|on oublie|laisse tomber)$/.exec(s);
  if (!x || /^(?:tout|ca|rien|celle la|celui la)$/.test(x[1])) return null; const sorte = reconnaitre(x[1])?.nom, vise = actions.filter((a) => { const n = nomme(a); return n && (` ${n} `.includes(` ${x[1]} `) || ` ${x[1]} `.includes(` ${n} `) || (sorte && nu(reconnaitre(n)?.nom || "") === nu(sorte))); }); if (!vise.length) return null;
  return { actions: actions.filter((a) => !vise.includes(a)), otees: vise };
}
const porte = (texte, choix, L) => ({ nom: L[0][0].nom, args: { ...L[0][0].args, attend: { texte, choix: choix.map((c, i) => ({ texte: c.texte, actions: L[i] })) } } });
/** Ce que la personne répond à une question, dit avec ses mots : le choix visé, une somme, ou null si elle parle d'autre chose. */
const PORTES = [[/\bpea\b|\bplan d epargne en actions?\b|^(?:le |mon |sur (?:le |mon )?)?ope$/, "pea"], [/\bcto\b|\bcompte (?:de )?titres?\b|\bcompte ordinaire\b/, "cto"], [/\bassurances? vie\b|\bav\b/, "assurance-vie"], [/\bper\b|\bplan d epargne retraite\b/, "per"]];
export function trancher(q, phrase, E, sujet, maintenant) {
  const s = nu(phrase), rep = reponse(phrase), M = montants(phrase), exact = q.choix.find((c) => nu(c.texte) === s); if (exact) return exact;
  if (autreDepense(phrase, q)) return null; // « 35 de restaurant hier » : une autre dépense, avec sa somme
  if (/^t-/.test(q.champ)) { const r = repondreTitre(q, phrase); if (r) return r; } // ajouter une action : titre.js lit la réponse
  const oui = q.choix.find((c) => /^oui/i.test(c.texte)), refus = q.choix.findLast((c) => /^(?:non|pas encore)/i.test(c.texte)); // « Non, je corrige » vient après « Non, 42 € »
  if (oui && (rep === "oui" || /^oui\b/.test(s))) return oui;
  if (refus && !M[0]?.centimes && (rep === "non" || rep === "tout" || /^(?:non|pas de|j en ai pas|je n en ai pas|aucun|zero|rien)\b/.test(s))) return refus;
  if (q.champ === "jour" || q.champ === "ouverture") { // « le 28 », « 28 », « le 12 mars 2018 »
    const J = reperer(phrase).find((x) => ["jour", "mois"].includes(x.type)), nb = /^(?:(?:c est |vers |autour )?(?:le |du )?)(\d{1,2})$/.exec(s)?.[1], an = /\b(20\d\d|19\d\d)\b/.exec(s)?.[1], deux = (n) => String(n).padStart(2, "0"), n = J?.jour ?? (nb && +nb >= 1 && +nb <= 31 ? +nb : null);
    if (q.champ === "jour") return n && n <= 31 ? { args: { jour: n, paye: true } } : null; if (J?.jour && J.mois) return { args: J.annee || an ? { ouverture: `${J.annee || an}-${deux(J.mois)}-${deux(J.jour)}` } : { jourDit: `${deux(J.mois)}-${deux(J.jour)}` } }; if (n) return { args: { jourDit: deux(n) } }; if (J?.mois && (J.annee || an)) return { args: { ouverture: `${J.annee || an}-${deux(J.mois)}` } }; return an && s === an ? { args: { ouverture: an } } : null;
  }
  if (q.champ === "verse" && M.length === 1) return { args: { verse: M[0].centimes } };
  if (!["montant", "sur", "prix", "solde", "reste", "quantite"].includes(q.champ)) { const r = reposer(q, phrase); if (r) return r; }
  if (["montant", "sur"].includes(q.champ) && M.length === 1 && comprendre(phrase, { E, dialogue: sujet, maintenant }).actions.every((a) => a.nom === "ligne-mettre" && !a.args.nom)) return { args: { montant: M[0].moins ? -M[0].centimes : M[0].centimes, autre: M[0].autre ?? null } };
  // « À quel prix ? » « 162 » ; « Combien de parts ? » « deux et demie » : une somme seule, ou un nombre
  if (["prix", "solde", "reste", "quantite"].includes(q.champ) && M.length < 2) { const n = reperer(phrase).filter((x) => ["nombre", "montant", "taux"].includes(x.type)); if (n.length === 1 && !/\b(?:payer?|achete|depense|vendu)\b/.test(s)) { const x = n[0], v = x.type === "montant" ? x.valeur ?? x.centimes / 100 : x.valeur; if (q.champ === "quantite") return x.type === "taux" ? { args: { part: v } } : x.devise ? { args: { montant: x.centimes } } : { args: { quantite: v } }; if (x.type === "montant") return { args: { [q.champ]: x.centimes } }; } if (q.champ === "quantite" && /^(?:une?|une seule)(?: part| action)?$/.test(s)) return { args: { quantite: 1 } }; if (q.champ === "quantite" && /\bmoitie\b/.test(s)) return { args: { part: 50 } }; if (q.champ === "quantite" && /^(?:tout|toutes?|tous|la totalite|j ai tout (?:vendu|liquide))$/.test(s)) return { args: { part: 100 } }; }
  // « il est resté là-bas », « c'est arrivé sur mon compte » ; « ma mensualité », « en plus »
  const ch = q.champ === "argent" ? payeDepuis(q, phrase, E) : undefined; if (ch !== undefined) return ch; // « mon compte-titres » : l'argent du courtier, jamais le compte courant (semaine2-8.js)
  if (q.champ === "argent") { const C = q.choix.filter((c) => c.args?.argent && !["courtier", "rien"].includes(c.args.argent)); if (/\b(?:courtier|plateforme|reste|restes|la bas|dessus|broker|appli)\b/.test(s) && !/\bcompte (?:courant|joint|bancaire|perso)\b/.test(s)) return q.choix.find((c) => c.args?.argent === "courtier") || null; if (/\b(?:sais pas|aucune idee|peu importe)\b/.test(s)) return q.choix.find((c) => c.args?.argent === "rien") || null; if (C.length === 1 && /\b(?:compte|banque|vire|arrive)\b/.test(s)) return C[0]; }
  // « sur mon compte titres », « cto », « mon PEA Boursorama »
  if (q.champ === "enveloppe" && !/\?|^(?:c est quoi|qu est ce|pourquoi|comment|combien|quel\w*|difference|je sais pas|aucune idee)/.test(`${s}${/\?/.test(phrase) ? "?" : ""}`)) { const env = PORTES.find(([r]) => r.test(s))?.[1]; if (env) { const L = q.choix.filter((c) => c.args?.enveloppe === env), nom = (c) => nu(c.args.plateforme || ""), M1 = L.filter((c) => nom(c) && ` ${s} `.includes(` ${nom(c)} `)); return M1[0] || L[0] || { args: { enveloppe: env, plateforme: "" } }; } }
  if (["compte", "de", "vers", "argent"].includes(q.champ)) { const vise = (id) => q.choix.find((x) => Object.values(x.args || {}).includes(id)), C = trouverComptes(phrase, E.mois[E.courant], E).filter((c) => vise(c.id)); if (C.length === 1) return vise(C[0].id); }
  // « déjà payé », « c'est prévu », « ça revient tous les mois », « un revenu » : la réponse avec d'autres mots que le bouton
  const SENS = [[/^(?:(?:c est|c etait|oui|tout|deja|les|deux|ils|elles|sont|est) )*(?:paye|fait|depense|regle|achete|passe)\w*$/, /\bdeja (?:paye|faite)\b/], [/^(?:(?:c est|c|juste|seulement|oui|du|de la|une|un|budget) )*(?:prevu|prevision|pas encore paye|je prevois)\w*(?: pour le mois)?$/, /\bprevue?\b/], [/\bcharges?\b|\brevien\w*\b|\btous les mois\b|\bchaque mois\b/, /\breviennent\b|\brevient\b/], [/^(?:(?:c est|un|une|des|mes|mon) )*(?:revenus?|rentree d argent)$/, /\brevenus?\b/], [/\b(?:une par une|ca depend|un par un|pas pareil)\b/, /\bune par une\b/]];
  if (!/^(?:supprim|enlev|retir|effac|vir|resili|ajout|cre)\w*\b/.test(s)) for (const [r, c] of SENS) if (r.test(s)) { const L = q.choix.filter((x) => c.test(nu(x.texte))); if (L.length === 1) return L[0]; }
  // « c'était au restaurant » contient le choix, « joint » en est un morceau. « pas le restaurant » n'est pas un oui.
  const mieux = q.choix.filter((c) => { const n = nu(c.texte); return (s.length > 2 && ` ${n} `.includes(` ${s} `)) || (n.length > 2 && !/\b(?:pas|non|sauf|ni)\b/.test(s) && ` ${s} `.includes(` ${n} `)); }); return mieux.length === 1 ? mieux[0] : null;
}

// --- avancer d'un pas --------------------------------------------------------------------------------------------------------------------
const demande = (a, question) => { D.attente = { a, question }; };
// Pose une action sur le brouillon. true si c'est fait, false s'il faut demander, une phrase si c'est impossible.
function essayer(a) {
  const args = { ...a.args }; if (a.nom === "ligne-mettre" && !args.compte && D.compte && args.liste !== "depenses") args.compte = D.compte; if (a.nom === "ligne-supprimer") args.ranger ??= "garder";
  if (a.nom === "ligne-mettre" && !args.liste && !args.id && LISTES.includes(D.sujet) && !reconnaitre(args.nom)?.liste) args.liste = D.sujet;
  const connus = new Set(Object.values(mois()).flatMap((x) => (Array.isArray(x) ? x.map((y) => y.id) : []))), essai = () => ACTIONS[a.nom].preparer(args, D.B); let p = essai(), sans = false;
  // Le compte manque : la ligne est gardée quand même, et le compte se demande une seule fois, à la fin, pour toutes.
  if (p.question?.champ === "compte" && a.nom === "ligne-mettre" && !args.compte && p.question.choix.some((c) => c.args?.compte)) { D.comptes = p.question.choix; args.compte = D.comptes.find((c) => c.args?.compte).args.compte; sans = true; p = essai(); } if (!p.ok) { if (sans) delete args.compte; if (p.question) { demande({ nom: a.nom, args }, p.question); return false; } return p.phrase; }
  const touchees = a.nom === "ligne-supprimer" ? new Map(lignes().filter((l) => l.change === "modifie").map((l) => [l.id, l.liste])) : null, avant = touchees && Object.fromEntries(LISTES.map((l) => [l, mois()[l]])); D.remis = "";
  if (p.ouvre) mois().comptes.find((c) => c.id === (mois().comptes.length === 1 ? c.id : trouve(args.compte))).solde = args.montant; else p.appliquer(); // un solde du mois généré se vérifie dans sa feuille. La croix de la carte, ou « enlève le loyer » : si la ligne existait avant, seul le changement proposé part
  if (touchees) for (const [i, l] of touchees) if (LISTES.includes(l) && !mois()[l].some((x) => x.id === i)) { mois()[l] = avant[l].filter((x) => x.id === i || mois()[l].some((y) => y.id === x.id)).map((x) => (x.id === i ? copie(D.base[l].find((y) => y.id === i)) : x)); D.remis = p.nom; }
  for (const l of LISTES) mois()[l] = mois()[l].map((x) => { const y = !connus.has(x.id) && D.base[l].find((z) => nu(z.nom) === nu(x.nom) && !mois()[l].some((w) => w.id === z.id)); return y ? { ...copie(y), ...x, id: y.id, ...(y.ops ? { ops: copie(y.ops) } : {}) } : x; }); // enlevée puis remise : la même ligne
  if (a.nom === "ligne-mettre") for (const l of LISTES) for (const x of mois()[l]) if (sans ? !connus.has(x.id) : args.compte && (x.id === args.id || nu(x.nom) === nu(p.nom))) D.sans = [...D.sans.filter((i) => i !== x.id), ...(sans ? [x.id] : [])];
  if (a.nom === "solde") { const c = mois().comptes.length === 1 ? mois().comptes[0].id : trouve(args.compte); D.soldes[c] = { ...args, compte: c }; }
  D.B.ordre ??= {}; for (const l of [...LISTES, "comptes"]) for (const x of mois()[l]) if (!connus.has(x.id) || nu(x.nom) === nu(p.nom)) D.B.ordre[x.id] ??= Object.keys(D.B.ordre).length; D.dernier = p.nom; return true;
}
const trouve = (c) => (mois().comptes.some((x) => x.id === c) ? c : trouverComptes(c, mois(), D.B)[0]?.id);
function avancer(file, mots = []) {
  const faits = []; D.file = [];
  while (file.length) { const a = file.shift(), r = essayer(a); if (r === true) { if (faits.at(-1) !== D.dernier) faits.push(D.dernier); } else if (r === false) { D.file = file; break; } else mots.push(r); }
  D.compris = !mots.length; if (D.attente) D.dit = [...mots, D.attente.question.texte].join(" "); return { faits, mots };
}
const bouts = () => { const e = etat(), n = e.lignes.filter((l) => l.change !== "retire" && l.liste === D.sujet), r = e.lignes.filter((l) => l.change === "retire"), autres = e.lignes.length - n.length - r.length; return { faits: D.sujet === "matelas" ? `matelas de ${eur(mois().matelas)}` : [n.length && `${pluriel(n.length, ...MOTS[D.sujet])}, ${eur(e.total)}`, autres && pluriel(autres, "autre ligne", "autres lignes")].filter(Boolean).join(", "), retires: r.map((l) => `« ${l.nom} »`).join(", ") }; };
const resume = () => { const { faits, retires } = bouts(); return faits ? `${faits[0].toUpperCase()}${faits.slice(1)}${retires ? `, et je supprime ${retires}` : ""}. Je note ?` : `Je supprime ${retires} ?`; };
const note = ({ faits, retires }) => (faits ? `C’est noté : ${faits}${retires ? `. J’ai supprimé ${retires}` : ""}.` : `C’est fait, j’ai supprimé ${retires}.`);
// Une ligne telle qu'elle se dit : « Loyer, 600 € », « Salaire, 1 800 €, déjà arrivé ».
const arrivee = (l) => { const x = l.liste === "revenus" && mois().revenus.find((y) => y.id === l.id); return x?.etat ? (estPassee(x) ? "déjà arrivé" : "à venir") : ""; };
const enMots = () => lignes().map((l) => (l.change === "retire" ? `J’enlève ${l.nom}` : [l.nom, l.montant === null ? "sans montant" : eur(l.montant), arrivee(l)].filter(Boolean).join(", ")));
// deja : ce qui vient d'être compris. La liste entière se lit une fois ; après une correction, seule la ligne changée se redit.
function relireAvant(dit, L, mots, deja) {
  const seule = L.length === 1 && / Je note \?$/.test(dit) && !/^J’enlève/.test(L[0]), neuf = !D.relu; D.pret = D.relu = true; D.fin = false; D.redit = dit; D.dit = [mots, deja, dit].filter(Boolean).join(" ");
  if (neuf) D.oral = { dit: D.dit, texte: [mots, L.length && `${aVoix(L)}.`, seule ? "Je note ?" : dit].filter(Boolean).join(" ") }; return etat();
}

// --- ce qui manque à l'étape : elle le nomme et le demande, au lieu de rester bloquée ---------------------------------------------------
const absent = (v) => v === null || v === undefined;
function sansMontant() {
  const m = mois(), s = D.sujet, L = s === "matelas" ? (absent(m.matelas) ? [{ id: "matelas", nom: "Matelas" }] : []) : s === "comptes" ? m.comptes.filter((c) => absent(c.solde)).map((c) => ({ id: c.id, nom: Etat.compteNom(c.id, m) })) : m[s].filter((x) => absent(cote(s, x)));
  return L.filter((x) => !D.laisses.includes(x.id));
}
const poser0 = (x, montant) => (D.sujet === "matelas" ? { nom: "matelas", args: { montant } } : D.sujet === "comptes" ? { nom: "solde", args: { compte: x.id, montant } } : { nom: "ligne-mettre", args: { liste: D.sujet, id: x.id, nom: x.nom, ...(montant === undefined ? {} : { montant, sur: true }) } });
function demanderVide(V, mots) {
  const x = V[0], combien = D.sujet === "comptes" ? `Combien il y a sur « ${x.nom} » ?` : `Combien pour « ${x.nom} » ?`;
  demande(poser0(x), { texte: combien, champ: "montant", choix: [] }); D.attente.vide = x.id; D.pret = false; D.dit = [mots, !D.fin && V.length > 1 && `Il me manque ${V.length} ${D.sujet === "comptes" ? "soldes" : "montants"} : ${citees(V.map((y) => y.nom))}.`, combien].filter(Boolean).join(" "); D.fin = true; return etat();
}
const demanderZero = (V) => { demande({ nom: "zero", args: {} }, { texte: D.sujet === "matelas" ? "Je note 0 €, sans matelas ?" : `Je mets 0 € à ${citees(V.map((x) => x.nom))} ?`, champ: "zero", choix: [{ texte: "Oui, 0 €", args: { zero: true } }, { texte: "Non, plus tard", args: { zero: false } }] }); D.dit = D.attente.question.texte; return etat(); };
function demanderArrivee(L, mots) {
  const R = D.unParUn ? L.slice(0, 1) : L, n = R.length; D.etats = D.fin = true; D.pret = false;
  demande({ nom: "etats", args: {} }, { champ: "etat", texte: `${citees(R.map((r) => r.nom))}, c’est déjà arrivé sur ton compte ?`, choix: [{ texte: n > 1 ? "Oui, tout est arrivé" : "Oui, déjà arrivé", args: { passee: true } }, { texte: "Pas encore", args: { passee: false } }, ...(n > 1 ? [{ texte: "Un par un", args: { passee: null } }] : [])] }); D.attente.ids = R.map((r) => r.id); D.dit = [mots, D.attente.question.texte].filter(Boolean).join(" "); return etat();
}
// Rien n'a changé dans l'étape : elle est relue et se valide, ou elle dit pourquoi elle ne peut pas l'être.
function sansChangement(mots, deja) {
  const m = mois(), s = D.sujet, L = s === "comptes" ? m.comptes.map((c) => ({ nom: Etat.compteNom(c.id, m), montant: c.solde })) : s === "matelas" ? [{ nom: "Matelas", montant: m.matelas }] : m[s].map((x) => ({ nom: x.nom, montant: cote(s, x) })), manque = manquePour(s, m), finir = (dit) => { const e = vide(s); D = null; return { ...e, fini: true, fait: null, passe: !manque, dit: [mots, dit].filter(Boolean).join(" ") }; };
  if (manque) return finir(`Je n’ai rien noté. Il reste à faire : ${manque[0].toLowerCase()}${manque.slice(1)}. On y revient quand tu veux.`);
  const total = s === "matelas" ? `un matelas de ${eur(m.matelas)}` : `${pluriel(L.length, ...MOTS[s])}, ${eur(somme(L, (x) => x.montant))}`; if (Etat.M().etapes[s]) return finir(L.length ? `Rien n’a changé : ${total}.` : "Rien n’a changé.");
  if (!L.length) return relireAvant(`Tu n’as ${s === "revenus" ? "aucun revenu" : s === "charges" ? "aucune charge" : "aucune dépense prévue"} ce mois-ci, c’est bien ça ?`, [], mots);
  return relireAvant(`Tu as ${total}. C’est bon ?`, s === "matelas" ? [] : L.map((x) => `${x.nom}, ${eur(x.montant)}`), mots, deja);
}
export const finir = () => (D && !D.attente ? conclure() : etat());
function conclure(mots = "", deja = "") {
  const V = sansMontant(), avant = [mots, deja].filter(Boolean).join(" "); if (V.length) return D.sujet === "matelas" || (D.sujet === "depenses" && !D.fin && !D.unAUn && mois().depenses.some((x) => x.budget > 0)) ? demanderZero(V) : demanderVide(V, avant);
  if (D.sujet === "revenus" && (D.etats || !lignes().length)) {
    const ce = Etat.moisReel(), tot = mois().revenus.filter((r) => !r.etat && r.jour && (mois().cle > ce || (mois().cle === ce && r.jour > new Date().getDate()))); for (const x of tot) { essayer({ nom: "ligne-mettre", args: { liste: "revenus", id: x.id, nom: x.nom, passee: false } }); D.etats = true; } // prévu le 10, on est le 2 : la question n'a pas lieu d'être
    const R = mois().revenus.filter((r) => !r.etat && !D.laisses.includes(r.id)); if (R.length) return demanderArrivee(R, avant);
    if (D.etats && !D.prov && lignes().length && lignes().every((l) => l.change === "modifie" && l.avant === l.montant && l.liste === "revenus")) { D.pret = true; return valider(); } // elle vient de répondre à cette question-là : pas de second oui
  }
  if (!lignes().length) return sansChangement(mots, deja);
  D.sans = D.sans.filter((i) => LISTES.some((l) => mois()[l].some((x) => x.id === i)));
  if (D.sans.length) { const n = D.sans.length, x = LISTES.flatMap((l) => mois()[l]).find((y) => y.id === D.sans[0]), rev = D.sujet === "revenus"; demande({ nom: "tous", args: {} }, { champ: "compte", choix: D.comptes, texte: n === 1 ? `« ${x.nom} », ça ${rev ? "arrive sur" : "part de"} quel compte ?` : `Ces ${n} ${rev ? "revenus arrivent sur" : "lignes partent de"} quel compte ?` }); D.pret = false; D.dit = [avant, D.attente.question.texte].filter(Boolean).join(" "); return etat(); }
  if (!D.rappel) { D.rappel = true; const l = D.sujet === "charges" ? "charges" : "depenses", la = [...mois()[l], ...D.base[l]].flatMap((x) => { const r = reconnaitre(x.nom, D.sujet); return [r?.sorte, r?.parent, x.nom]; }), o = (RAPPEL[D.sujet] || []).find(([n, , L]) => !(L || [n]).some((y) => la.includes(y))); D.oubli = o || null; }
  return relireAvant(resume(), enMots(), mots, deja);
}
export function valider() {
  if (!D) return null; if (D.attente) return etat(); if (D.sans.length) return conclure(); const P = plan(), { sujet, puis } = D, e = etat(), seule = !P.length; let phrase = seule ? `C’est validé : ${TITRE[sujet]}.` : D.etats ? `C’est noté : ${lignes().map((l) => `${l.nom}, ${arrivee(l)}`).join(". ")}.` : note(bouts()); if (seule && !D.pret) return conclure();
  if (!Etat.M().etapes[sujet]) P.push({ nom: "etape-valider", args: { etape: sujet } }); const fait = executer(P), bloque = fait.rates.find((r) => r.nom === "etape-valider")?.phrase; D = null; fait.rates = fait.rates.filter((r) => r.nom !== "etape-valider"); const etape = fait.faits.some((f) => f.nom === "etape-valider"); fait.faits = fait.faits.filter((f) => f.nom !== "etape-valider"); fait.etape = etape ? sujet : null;
  if (fait.faits.some((f) => f.ouvre)) { const L = fait.faits.filter((f) => !f.ouvre).map((f) => f.phrase); phrase = `${L.length ? `C’est noté : ${L.join(". ")}. ` : ""}Regarde tes soldes, puis valide.`; }
  const manque = etape || Etat.M().etapes[sujet] ? null : manquePour(sujet, Etat.M()); return { ...e, ...(puis && { puis }), question: null, pret: false, fini: true, fait, oral: "", dit: seule ? (etape ? phrase : bloque || "Je n’ai rien pu valider.") : fait.faits.length ? `${fait.rates.length ? `Noté en partie. Je n’ai pas pu noter : ${fait.rates.map((r) => r.phrase).join(" ")}` : phrase}${manque ? ` Il reste à faire : ${manque[0].toLowerCase()}${manque.slice(1)}.` : !etape && bloque ? ` ${/comptes/.test(bloque) ? "Pour valider l’étape, il me faut d’abord tes comptes." : bloque}` : ""}` : "Je n’ai rien pu noter." };
}
/** La saisie en cours, pour la retrouver si l'appli se ferme. null : rien n'a encore été dit. */
export function sauver() { if (!D || D.prov || !(lignes().length || D.attente)) return null; const { B, passe, ...x } = D; return { ...x, courant: B.courant, mois: mois(), personnes: B.personnes, ordre: B.ordre }; }
const empreinte = (m) => JSON.stringify([m.comptes.map((c) => [c.id, c.nom, c.solde ?? null]), ...LISTES.map((l) => m[l].map((x) => [x.id, x.nom, cote(l, x) ?? null])), m.matelas ?? null]);
/** La saisie retrouvée, si le mois n'a pas changé depuis. Rend etat(), ou null. */
export function reprendre(x) {
  const E = Etat.E; if (D || !x?.mois || !x.base || x.courant !== E.courant || !Etat.M() || empreinte(x.base) !== empreinte(Etat.M())) return null; const { mois: m, personnes, ordre, courant, ...d } = x;
  D = { ...d, passe: [], B: copie({ ...E, histo: [], serie: { mois: [] }, personnes, ordre, mois: { ...E.mois, [courant]: m } }) }; return etat();
}
export function annuler() { if (!D) return null; const e = vide(D.sujet); D = null; return { ...e, fini: true, fait: null, dit: "D’accord, je n’ai rien noté." }; }
export function choisir(i) {
  if (!D?.attente && D?.oubli && D.pret) { const [nom] = D.oubli; D.pret = false; D.oubli = null; demande({ nom: "ligne-mettre", args: { liste: D.sujet, nom } }, { texte: `Combien pour « ${nom} » ?`, champ: "montant", choix: [] }); D.dit = D.attente.question.texte; return etat(); }
  const c = D?.attente?.question.choix[i]; return c ? prendre(c) : etat();
}
function prendre(c) {
  const { a, ids = [] } = D.attente, file = D.file; D.attente = null;
  if (a.nom === "tous") { D.compte = c.args.compte; for (const l of LISTES) mois()[l] = mois()[l].map((x) => (D.sans.includes(x.id) ? mettreComptes(x, [D.compte]) : x)); D.sans = []; return conclure(); }
  if (a.nom === "zero") { const V = sansMontant(); if (!c.args?.zero) { D.laisses.push(...V.map((x) => x.id)); return conclure("D’accord, plus tard."); } for (const x of V) essayer(poser0(x, 0)); if (D.sujet !== "matelas" || D.prov) return conclure(); D.pret = true; return valider(); }
  if (a.nom === "etats") { if (c.args?.passee === null) { D.unParUn = true; return conclure(); } for (const i of ids) { const x = mois().revenus.find((r) => r.id === i); if (x) essayer({ nom: "ligne-mettre", args: { liste: "revenus", id: i, nom: x.nom, passee: c.args.passee } }); } return conclure(); }
  if (c.args?.montant === null) { demande(a, { texte: `Alors, combien pour « ${a.args.nom} » ?`, champ: "montant", choix: [] }); D.file = file; D.dit = D.attente.question.texte; return etat(); }
  if (c.args?.compte) { D.compte = c.args.compte; } return suite([...(c.actions || [{ ...a, args: { ...a.args, ...c.args } }]), ...file]);
}
const cap = (L) => (L.length > 3 ? pluriel(L.length, "ligne") : L.join(", "));
function suite(file, mots = []) {
  const { faits } = avancer(file, mots); if (D.attente) return etat(); const F = dire(faits); if (D.fin) return conclure(mots.join(" "), F.length ? `${F.length > 3 ? aVoix(F) : cap(F)}.` : "");
  if (D.sujet === "matelas" && mois().matelas !== D.base.matelas) return relireAvant(resume(), []);
  D.dit = [...mots, faits.length ? `${cap(F)}. ${apres()}` : mots.length ? "" : apres()].filter(Boolean).join(" "); if (F.length > 3) D.oral = { dit: D.dit, texte: [...mots, `${aVoix(F)}. ${apres()}`].join(" ") }; return etat();
}
const dire = (faits) => { const L = [...lignes().filter((l) => l.change !== "retire"), ...LISTES.flatMap((l) => mois()[l].map((x) => ({ nom: x.nom, montant: cote(l, x) })))]; return faits.map((n) => { const l = L.find((x) => nu(x.nom) === nu(n)); return l ? `${n} ${D.remis && nu(D.remis) === nu(n) ? "reste à " : ""}${eur(l.montant)}` : `${n}, c’est enlevé`; }); };

const DEMANDEUR = /\?|^\s*(?:c.est quoi|qu.est[- ]ce|pourquoi|comment|est[- ]ce|combien|quel)/i;
const PLUSTARD = /^(?:(?:euh|bah|ben|non|oui) )*(?:(?:je|j) )?(?:(?:ne |n )?(?:sais|ai) (?:pas|plus)(?: encore| du tout)?|aucune idee|plus tard|passe|on verra(?: plus tard| ca| apres)?|laisse(?: (?:le|la|ca))?(?: de cote)?|pas (?:tout de suite|maintenant|encore)|apres|suivante?)$/, SEULE = /^(?:(?:euh|ben|bah|oui|non|c est|il y a|y a|j ai|j en ai pour|j en mets?|mets?|environ|a peu pres|dans les|disons|pour|ca|plutot|bon|alors|de|la|dessus|ce|mois|ci|par|je|prevois|compte) ?)*$/;
const AUCUN = /^(?:(?:bah|ben|non|bon|la|je crois que) )*(?:(?:je|j|on|il|y|nous) (?:n )?(?:y )?(?:en )?(?:ai|a|avons) )?(?:pas|aucune?s?|zero|0|rien|plus)(?: (?:(?:de|d|du|des|une?|seule?) )*(?:charges?|revenus?|depenses?|comptes?|salaires?|rentrees?|matelas))?(?: (?:fixes?|prevue?s?|d argent))?(?: (?:ce mois(?: ci)?|du tout|pour l instant|pour le moment|en ce moment|a (?:noter|declarer|payer)))*$/;
export function entendre(phrase, { provisoire = false, maintenant } = {}) {
  if (!D) return null; phrase = enClair(endirect(droite(lisible(aPlat(phrase))), D.sujet)); if (D.sujet === "comptes") phrase = payeDite(compteDicte(phrase));
  if (!provisoire) D.unAUn = /\b(?:rien d autre|rien de plus|plus rien)\b/.test(nu(phrase)) || (D.unAUn && !!D.attente?.vide); // « rien d’autre » : les postes vides un par un ; « c’est tout » : 0 € partout, d’un seul oui
  const redite = !provisoire && nu(phrase), posee = D.attente?.question.texte, deja = redite && D.redite === redite && D.attente && (!D.face || D.face === posee) && redite.length > 5 && !montants(phrase).length && !reponse(phrase); if (redite) Object.assign(D, { redite, face: posee }); if (deja) { D.dit = `J’ai bien compris. ${D.attente.question.texte}`; return etat(); } // la même phrase redite pendant la question
  if (/^(?:(?:tu peux|peux tu|pardon|euh|stp) )*(?:(?:me |le |la )*(?:repete[rsz]?|redi[st]|redire)|j ai (?:pas|rien|mal) (?:bien )?entendu)(?: (?:moi|ca|le|la|stp|svp|s il te plait|encore|une fois|la question))*$/.test(nu(phrase))) return { ...etat(), ...(provisoire ? { provisoire: true } : {}) };
  if (patience(phrase) && !D.attente?.question.choix.some((c) => nu(c.texte) === nu(phrase)) && !(D.attente?.vide && PLUSTARD.test(nu(phrase)))) return { ...etat(), ...(provisoire ? { provisoire: true } : {}) }; // « attends », « hum » : rien ne bouge
  if (provisoire) { const garde = D; D = { ...copie({ ...garde, attente: null }), prov: true, attente: garde.attente && { ...garde.attente } }; try { return { ...pas(phrase, maintenant, true), provisoire: true }; } finally { D = garde; } }
  const avant = { ...copie({ ...D, passe: [], attente: null }), attente: D.attente }, passe = D.passe, r = pas(phrase, maintenant, false); if (D && r) D.passe = [...passe, avant].slice(-20); return r;
}
// « Je vais pas au resto », « j'ai pas de voiture » : 0 € sur ce poste-là, ou rien à noter s'il n'existe pas. null : ce n'est pas ce qu'elle dit.
function sansCa(phrase) {
  const dit = LISTES.includes(D.sujet) && D.sujet !== "revenus" && !AUCUN.test(nu(phrase)) ? jamais(phrase) : null, at = D.attente, vide = at?.vide; if (dit === null || dit.split(" ").length > 3 || (at && !vide && !(at.question.champ === "montant" && at.a.nom === "ligne-mettre"))) return null;
  const mot = /^(?:ca|celui la|celle la)$/.test(dit) ? "" : dit, L = mois()[D.sujet], ici = vide ? L.find((y) => y.id === vide) : at ? L.find((y) => nu(y.nom) === nu(at.a.args.nom)) || { nom: at.a.args.nom, libre: true } : null, x = mot ? posteNomme(mot, ici?.libre ? [ici, ...L] : L) : ici, suivre = at?.question.texte || "Ensuite ?"; if (!x && (!mot || !reconnaitre(mot))) return null;
  if (!x || (x === ici && ici.libre)) { const n = x ? x.nom : `${mot[0].toUpperCase()}${mot.slice(1)}`, rien = `D’accord, rien pour « ${n} ».`; if (!x) { D.dit = `${rien} ${suivre}`; return etat(); } D.attente = null; return suite(D.file.splice(0), [rien]); }
  if (x !== ici && cote(D.sujet, x)) { D.dit = `« ${x.nom} » est à ${eur(cote(D.sujet, x))}. Dis « enlève ${x.nom.toLowerCase()} » si tu n’en veux plus. ${suivre}`; return etat(); }
  D.attente = null; return suite([poser0(x, 0), ...(at && !vide && x !== ici ? [at.a] : []), ...D.file.splice(0)], at && x !== ici ? [`${x.nom}, 0 €.`] : []);
}
// « La paye oui, les allocations non », « que la paye », « non le 10 », à « c'est déjà arrivé sur ton compte ? ». [{ id, passee, jour? }], ou null.
const CREUX9 = /^(?:l|la|le|les|mon|ma|mes|et|mais|est|sont|elle|il|elles|ils|c|a|deja|pour|ca|y|euh|encore|aussi|enfin|bien|par|contre|vient|viennent|sera|viendra|arrivera|arrivent|normalement|toujours|stp|merci|tout|toute|tous|toutes|de|du|des|d|sur|compte|juste|attends|bon)$/, ALIAS9 = [[/\b(?:paye|paie|salaire)\b/, "(?:payes?|paies?|salaires?)"], [/\b(?:alloc\w*|caf)\b/, "(?:alloc\\w*|caf)"]];
function etatsDits(phrase) {
  const R = D.attente.ids.map((i) => mois().revenus.find((r) => r.id === i)).filter(Boolean), Z = reperer(phrase); if (!R.length || Z.some((x) => x.type !== "jour") || Z.length > 1 || /\?/.test(phrase)) return null; let s = ` ${nu(Z.length ? `${phrase.slice(0, Z[0].debut)} xj ${phrase.slice(Z[0].fin)}` : phrase).replace(/\ble xj\b/, "xj")} `;
  const noms = R.map((r, k) => [k, nu(r.nom)]).sort((a, b) => b[1].length - a[1].length); for (const [k, n] of noms) { const rare = n.split(" ").filter((w) => w.length > 3 && !noms.some(([j, y]) => j !== k && y.split(" ").includes(w))), al = ALIAS9.find(([re]) => re.test(n))?.[1]; for (const m of [n, ...rare, ...(al ? [al] : [])]) s = s.replace(new RegExp(` ${m} `, "g"), ` n${k} `); }
  const que = /\b(?:que|seulement|juste|uniquement|sauf)\b(?=(?: (?:la|le|les|l|mon|ma|mes|pour))* n\d)/.exec(s)?.[0], T = []; for (const w of s.replace(/\b(?:que|seulement|uniquement|sauf)\b/g, " ").split(" ").filter(Boolean)) { const p = /^n\d$/.test(w) ? +w[1] : /^(?:non|nan|pas)$/.test(w) ? false : /^(?:oui|ouais|arrivee?s?|recue?s?|tombee?s?|rentree?s?|ok)$/.test(w) ? true : null; if (p === null) { if (w === "xj" || CREUX9.test(w)) continue; return null; } if (p === true && (T.at(-1) === false || (Z.length && /^arrive$/.test(w)))) continue; if (typeof p === "boolean" && T.at(-1) === p) continue; T.push(p); }
  const N = T.filter((x) => typeof x === "number"), jour = Z.length ? { jour: Z[0].jour } : {}, etat = (k, passee) => ({ id: R[k].id, passee, ...(passee ? {} : jour) });
  if (!N.length) return Z.length && R.length === 1 && !T.includes(true) ? [etat(0, false)] : null; if (que) return R.map((_, k) => etat(k, N.includes(k) !== (que === "sauf")));
  const L = new Map(); let prefixe = null, file = []; for (const x of T) { if (typeof x === "number") { if (prefixe === null) file.push(x); else L.set(x, prefixe); } else if (file.length && prefixe === null) { file.forEach((k) => L.set(k, x)); file = []; } else prefixe = x; }
  for (const k of file) L.set(k, !Z.length); return [...L].map(([k, v]) => etat(k, v));
}
const AUTRE_CHOSE = /\b(?:donne[rsz]?|travaill\w*|vend(?:u|re|s)\w*|rembours\w*|rendu|rendre|gagne[rs]?)\b/;
function pas(phrase, maintenant, provisoire) {
  const garder = { pret: D.pret, oubli: D.oubli, attente: D.attente, file: D.file }, remettre = () => Object.assign(D, garder), encore = () => D.attente?.question.texte || (D.pret ? D.redit || D.dit : ""); // une phrase à côté ne fait rien perdre de ce qui attendait
  const debut = avantFin(phrase); if (debut && detresse(phrase) === 0) { const e = pas(debut, maintenant, provisoire); return !D || D.attente || D.pret || provisoire || e.reponse || !D.compris ? e : conclure(); } // « box 25 et c'est tout »
  // La détresse passe avant tout, même au milieu des charges.
  if (detresse(phrase) > 0) return { ...etat(), reponse: repondre(phrase) }; const rep = reponse(phrase), q = D.attente?.question, M = montants(phrase);
  const duo = provisoire || q?.choix?.some((c) => nu(c.texte) === nu(phrase)) ? null : rep ? (/^(?:oui|ouais|yes|ok|d accord|bien sur|oui oui)$/.test(nu(phrase)) && !D.pret && !D.attente && D.dit.endsWith(SUIVANT) ? "suite" : null) : ensemble(phrase, D.sujet); // « on continue sur les comptes, j'en ai d'autres »
  if (duo && (duo === "suite" || duo === D.sujet)) { D.pret = false; if (D.sujet === "comptes" && !(D.attente && D.attente.a.nom !== "tous")) D.dit = `D’accord. ${lignes().length || mois().comptes.some((c) => !absent(c.solde)) ? "Dis-moi lequel, et combien il y a dessus." : DEMANDE.comptes}`; else D.dit = `D’accord, une chose après l’autre. ${encore() || DEMANDE[D.sujet]}`; return etat(); }
  if (duo && lignes().length) { D.puis = duo; if (!D.attente) return conclure("D’accord, juste après."); D.dit = `D’accord, juste après. ${encore()}`; return etat(); } if (duo) return ouvrir(duo, { ajout: true }); // l'autre partie s'ouvre tout de suite, ou dès que celle-ci est notée
  // Un nombre abîmé : on le fait redire, puis la phrase reprend avec le bon.
  if (D.trou && !provisoire) { const x = completer(D.trou, phrase); if (x) { D.trou = null; return pas(x, maintenant, provisoire); } }
  const casse = abime(phrase); if (casse) { if (provisoire) return etat(); if (!rienQue(casse)) D.trou = casse; D.dit = `${redis(casse)} ${rienQue(casse) && q ? q.texte : "C’est combien exactement ?"}`; return etat(); } if (!provisoire) D.trou = null;
  const rien = !provisoire && !rep && !M.length && !(({ appui, urgence, secours }) => appui || urgence || secours)(repondre(phrase)) && sansCa(phrase); if (rien) return rien;
  if (!M.length && !provisoire && !rep) { const x = repondre(phrase); if (x.hors === "tout") return { ...etat(), reponse: x }; } // « mets un minuteur » : ce n'est pas une charge
  if (D.sujet === "comptes" && !provisoire && M.length && AUTRE_CHOSE.test(nu(phrase)) && !/\b(?:comptes?|soldes?|banque|reste|livret)\b/.test(nu(phrase))) { D.dit = "Là, je note seulement ce qu’il y a sur tes comptes. Écris « annule » pour me parler d’autre chose."; return etat(); } // « Madame Martin donner 60 euros » n'est pas un solde
  if (rep === "annuler") { if (provisoire) return etat(); if (/^annule\w*$/.test(nu(phrase)) && lignes().length && D.passe.length) { const x = D.passe.at(-1), reste = D.passe.slice(0, -1); D = { ...x, passe: reste }; D.pret = false; D.dit = "J’enlève ce que tu viens de dire. Ensuite ?"; const e = etat(); D.passe = reste.slice(0, -1); return e; } return annuler(); }
  if (D.attente?.vide && !provisoire) { // une ligne de l'étape est encore sans montant
    const s = nu(phrase), x = sansMontant().find((y) => y.id === D.attente.vide), a = D.attente.a, montant = M.length === 1 && !M[0].autre && SEULE.test(nu(phrase.slice(0, M[0].debut) + " " + phrase.slice(M[0].fin))) ? (M[0].moins ? -M[0].centimes : M[0].centimes) : null, passer = PLUSTARD.test(s) || (D.sujet === "comptes" && rep), zero = rep === "non" || /^(?:aucune?|jamais|zero|nada|que dalle|0|j en ai pas|je n en ai pas|y en a pas|pas de .*|pas besoin)$/.test(s);
    if (x && montant !== null && (montant >= 0 || D.sujet === "comptes")) { D.attente = null; return suite([{ ...a, args: { ...a.args, montant } }, ...D.file.splice(0)]); }
    if (x && passer) { D.attente = null; D.laisses.push(x.id); return conclure(`Je laisse « ${x.nom} » de côté.`); } if (x && (zero || (rep && D.sujet === "matelas"))) { D.attente = null; return suite([poser0(x, 0)]); } if (x && rep) return demanderZero(sansMontant());
  }
  if (D.attente?.a.nom === "zero" && D.sujet === "depenses" && !provisoire && M.length === 1 && !M[0].autre && !M[0].moins && SEULE.test(nu(phrase.slice(0, M[0].debut) + " " + phrase.slice(M[0].fin))) && sansMontant().length === 1) { const x = sansMontant()[0]; D.attente = null; return suite([poser0(x, M[0].centimes)]); } // un seul poste vide, et sa somme
  if (q) {
    const E9 = !provisoire && D.attente.a.nom === "etats" && etatsDits(phrase); if (E9) { D.attente = null; for (const { id, ...a } of E9) essayer({ nom: "ligne-mettre", args: { liste: "revenus", id, nom: mois().revenus.find((x) => x.id === id).nom, ...a } }); return conclure(); }
    const c = trancher(q, phrase, D.B, D.sujet, maintenant); if (c) { const e = prendre(c); return rep === "tout" && !D.attente ? conclure() : e; }
    // Sans réponse, la question est posée une seconde fois, puis la ligne est laissée de côté : jamais de boucle.
    if (rep && D.attente.a.nom === "tous") { if (!D.attente.relance) { D.attente.relance = true; D.dit = q.texte; return etat(); } const ici = q.choix[0]; prendre(ici); D.dit = `Je mets ça sur « ${ici.texte} », tu pourras changer. ${D.dit}`; return etat(); }
    const nom = D.attente.a.args.nom || D.attente.a.args.compte, seche = !nom && q.champ === "choix"; if (rep) { if ((nom || seche) && !D.attente.relance) { D.attente.relance = true; D.dit = q.texte; return etat(); } D.attente = null; if (D.file.length) return suite(D.file, nom ? [`Je laisse « ${nom} » de côté.`] : seche ? ["Je laisse ça de côté."] : []); if (rep !== "non") return conclure(seche ? "Je laisse ça de côté." : ""); D.dit = "D’accord. Ensuite ?"; return etat(); }
  }
  if (!provisoire && !D.pret && !rep && !lignes().length && AUCUN.test(nu(phrase)) && !/^(?:pas|plus)$/.test(nu(phrase))) { const L = LISTES.includes(D.sujet) ? mois()[D.sujet].filter((x) => D.sujet !== "depenses" || x.budget) : []; if (!L.length) return conclure(); D.dit = `J’ai déjà ${citees(L.map((x) => x.nom))}. Dis-moi ce que j’enlève, par exemple « enlève ${L[0].nom.toLowerCase()} ».`; return etat(); } // « je n'ai pas de revenu ce mois-ci » : l'étape est vide, et elle le demande
  if (D.pret && (rep === "oui" || rep === "tout")) return provisoire ? etat() : valider(); if (D.pret && rep === "non") { D.pret = false; D.fin = lignes().length > 0; D.dit = lignes().length || mois()[D.sujet]?.length ? "D’accord. Dis-moi ce qu’il faut changer." : `D’accord. Dis-moi par exemple « ${EXEMPLE[D.sujet]} ».`; return etat(); }
  if (rep === "oui" && !provisoire && lignes().length && /^(?:(?:ok|oui|c est bon|vas y) )*(?:tu peux )?valide/.test(nu(phrase))) { const e = conclure(); return D?.pret ? valider() : e; } // « valide tout » : chaque ligne vient d'être redite, il n'y a rien à redemander
  if (rep === "tout" || (rep === "oui" && (lignes().length || D.sujet === "comptes" || mois()[D.sujet]?.length)) || (rep === "non" && !lignes().length)) return provisoire ? etat() : conclure(); if (rep) { D.dit = lignes().length ? "D’accord. Dis-moi ce qu’il faut changer, ou « c’est tout »." : DEMANDE[D.sujet]; return etat(); }
  // La même garde que hors de la dictée : une envie ou l'argent d'un autre n'entre pas dans l'étape, ce qui est fait dans la même phrase y entre.
  const P = M.length ? prudence(phrase, D.B) : null; if (P && P.motif !== "liste" && !P.proche) { if (P.autres && P.autres.length < phrase.length) return pas(P.autres, maintenant, provisoire); if (!provisoire) D.dit = [reponseDe({ ...P, essai: null }).texte, encore() || "Ensuite ?"].join(" "); return etat(); }
  D.pret = false; D.compris = false; D.oubli = null; const finAvant = D.fin; if (garder.pret && lignes().length) D.fin = true; const seule = D.seule; D.seule = null; const un = D.sujet === "comptes" && M.length === 1 && !M[0].autre && /\bun (?:autre |nouveau |deuxieme |second |troisieme |quatrieme )?compte(?: (courant|cheques?|perso|pro))?\b/.exec(nu(phrase)), deja = un && mois().comptes.some((c) => !absent(c.solde) && nu(c.nom) === `compte ${un[1] || "courant"}`), N9 = deja && nu(phrase).split(" ").length < 14 && !/\b(?:chez|du|au|de|a la|joint)\b/.test(nu(phrase)) ? [{ nom: "compte-ajouter", args: { nom: `Compte ${un[1] || "courant"}`, montant: M[0].moins ? -M[0].centimes : M[0].centimes } }] : D.sujet === "comptes" && enComptes(phrase, D.B), // « un compte courant 340 », quand il y en a déjà un : le deuxième
    r = N9 ? { actions: N9, question: null, reste: "" } : comprendre(phrase, { E: D.B, dialogue: D.sujet, maintenant }), garde = D.attente, file = D.file;
  const ICI = new Set(["ligne-mettre", "ligne-supprimer", "ligne-renommer", "ligne-passee", "solde", "compte-ajouter", "compte-renommer", "personne-ajouter", "matelas"]), A = r.actions.filter((a) => ICI.has(a.nom)), autres = r.actions.filter((a) => !ICI.has(a.nom));
  if (seule && !M.length && A.length === 1 && A[0].nom === "ligne-mettre" && absent(A[0].args.montant)) A[0] = { ...A[0], args: { ...A[0].args, montant: seule } }; // « 40 » puis « la cantine »
  if (D.sujet === "comptes" && partiSansNom(phrase) && A.length === 1 && A[0].nom === "solde" && !A[0].args.compte) { D.seule = M[0].centimes; D.dit = `${eur(M[0].centimes)}, c’est pour quoi ?`; return etat(); } // « j’ai dépensé 50 » n’est pas un solde
  // « 650 » tout seul après une ligne : une correction si elle dit non, sinon on demande
  if (!A.length && !autres.length && !r.question && M.length === 1) {
    if (D.sujet === "matelas") return suite([{ nom: "matelas", args: { montant: M[0].centimes, autre: M[0].autre } }]); if (D.sujet === "comptes" && mois().comptes.length === 1) return suite([{ nom: "solde", args: { montant: M[0].moins ? -M[0].centimes : M[0].centimes, autre: M[0].autre } }]);
    if (/\b(?:non|pardon|plutot|enfin|c est|oups|trompe|euh)\b/.test(nu(phrase)) && D.dernier && LISTES.includes(D.sujet)) { const l = lignes().find((x) => nu(x.nom) === nu(D.dernier)); if (l) return suite([{ nom: "ligne-mettre", args: { id: l.id, liste: l.liste, nom: l.nom, montant: M[0].centimes, autre: M[0].autre } }]); }
    D.seule = M[0].centimes; D.dit = `${eur(M[0].centimes)}, c’est pour quoi ?`; return etat();
  }
  if (!A.length && r.question && !r.question.attend) { D.attente = { a: { nom: "ligne-mettre", args: {} }, question: { champ: "choix", ...r.question } }; D.dit = r.question.texte; return etat(); }
  if (!A.length && r.question?.attend) { if (r.question.attend !== D.sujet && !provisoire && !lignes().length) return ouvrir(r.question.attend); D.dit = r.question.attend === D.sujet ? DEMANDE[D.sujet] : `On finit d’abord ${TITRE[D.sujet] || "ça"} ? Dis « c’est tout » quand tu as fini.`; return etat(); }
  if (!A.length && autres.length) { remettre(); D.fin = finAvant; const a = autres[0]; if (ACTIONS[a.nom].risque === "lire") { const lu = ACTIONS[a.nom].preparer(a.args, Etat.E); D.dit = [(typeof lu.phrase === "function" ? lu.phrase() : lu.phrase) || lu.question?.texte, encore()].filter(Boolean).join(" "); return etat(); } D.dit = `Une chose à la fois : on finit d’abord ${TITRE[D.sujet] || "ça"}. Dis « c’est tout » quand tu as fini.`; return etat(); }
  if (!A.length) { remettre(); D.fin = finAvant; const x = repondre(phrase); if (!detresse(phrase) && intime(phrase) && (x.appui || x.urgence)) return { ...etat(), reponse: x }; if (!provisoire && DEMANDEUR.test(phrase) && (x.sur || x.perso)) return { ...etat(), reponse: x }; D.dit = `Je n’ai pas compris${phrase.trim() ? ` « ${phrase.trim().slice(0, 60)} »` : ""}. ${encore() || `Dis-moi par exemple « ${EXEMPLE[D.sujet]} ».`}`; return etat(); }
  if (garde) { // elle continue sans répondre : sa question revient après
    const meme = A.find((a) => a.nom === garde.a.nom && a.args.nom && nu(a.args.nom) === nu(garde.a.args.nom)); D.attente = null; const attente = meme || !(garde.a.args.nom || garde.a.args.id || garde.a.args.compte) ? [] : [garde.a]; return suite([...A, ...attente, ...file], r.reste ? [`Je n’ai pas compris « ${r.reste} ».`] : []);
  }
  D.attente = null; const e = suite(A, [r.note, r.reste && `Je n’ai pas compris « ${r.reste.slice(0, 60)} ».`, autres.length && "Le reste, on le verra après."].filter(Boolean)); if (r.question && !D.attente) { D.attente = { a: { nom: "ligne-mettre", args: {} }, question: { champ: "choix", ...r.question } }; D.dit = r.question.texte; return etat(); } return e;
}
