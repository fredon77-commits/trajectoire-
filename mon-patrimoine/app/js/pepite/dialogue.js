// La conversation guidée : « remplis mes charges fixes », puis une ligne après l'autre, puis « c'est tout ».
// Rien n'est écrit avant le oui : tout se passe sur un brouillon, une copie des données où les mêmes actions s'appliquent.
//
// ouvrir(sujet) : comptes | charges | depenses | revenus | matelas            -> etat()
// entendre(phrase, { provisoire }) : ce que la personne vient de dire         -> etat(), plus fini et fait à la fin
//   provisoire : la phrase n'est pas terminée. On montre ce que ça donnerait, sans rien garder.
// choisir(valeur) : elle a touché un choix de la question. valider() = « oui ». annuler() = on oublie tout.
// etat() : null, ou { sujet, lignes:[{ id, liste, nom, icone, montant, jour, compte, change: neuf|modifie|retire, avant }], total, question:{ texte, choix:[{ texte, valeur }] }|null, pret, dit }
import * as Etat from "../etat.js";
import { comprendre, rectifie, reponse, avantFin, DEMANDE } from "./comprendre.js";
import { ACTIONS, executer, trouverComptes, TITRE } from "./actions.js";
import { montants, reperer, abime, completer, rienQue, redis } from "./nombres.js";
import { nu, reconnaitre } from "./mots.js";
import { somme, comptesDe, mettreComptes, estPassee, manquePour } from "../calculs/budget.js";
import { eur, pluriel } from "../ui.js";
import { detresse, intime } from "../services/moderation.js";
import { repondre } from "../services/assistant.js";

const LISTES = ["charges", "depenses", "revenus"], MOTS = { charges: ["charge"], depenses: ["dépense", "dépenses"], revenus: ["revenu"], comptes: ["compte"], matelas: ["ligne"] };
const EXEMPLE = { comptes: "compte courant 1 200", charges: "loyer 600", depenses: "courses 300", revenus: "salaire 1 500", matelas: "200 euros" };
// Un oubli possible, proposé une seule fois, à côté du récapitulatif. Il n'empêche jamais de dire oui.
const RAPPEL = { charges: [["Loyer", "Ajouter le loyer", ["Loyer", "Crédit immobilier"]], ["Électricité, gaz", "Ajouter l’électricité"], ["Téléphone", "Ajouter le téléphone", ["Téléphone", "Téléphone, internet"]], ["Internet", "Ajouter la box", ["Internet", "Téléphone, internet"]], ["Assurance logement", "Ajouter l’assurance du logement"]], depenses: [["Courses", "Ajouter les courses"], ["Essence", "Ajouter l’essence", ["Essence", "Transport", "Voiture"]]] };
let D = null; // { sujet, B: brouillon, base, soldes, attente, file, compte, rappel, pret, dit, passe: [copies] }
const copie = (x) => structuredClone(x), mois = () => D.B.mois[D.B.courant];
Etat.auChangement(() => { D = null; });

export function ouvrir(sujet) {
  if (!DEMANDE[sujet] || !Etat.M()) return null;
  if (sujet === "matelas") { const p = ACTIONS.matelas.preparer({}, Etat.E); if (p.hors) return { ...vide(sujet), dit: p.phrase, fini: true, fait: null, ecran: p.ecran }; }
  D = { sujet, B: copie({ ...Etat.E, histo: [], serie: { mois: [] } }), base: copie(Etat.M()), soldes: {}, attente: null, file: [], compte: null, sans: [], comptes: [], rappel: false, oubli: null, pret: false, dit: DEMANDE[sujet], passe: [] }; return etat();
}
const vide = (sujet) => ({ sujet, lignes: [], total: 0, question: null, pret: false, dit: "" });

// Ce qui se voit d'une ligne : le reste (une dépense déjà comptée, par exemple) ne la fait pas passer pour changée.
const signe = (l, x) => JSON.stringify([x.nom, cote(l, x), x.jour ?? null, x.etat ?? null, !!x.unefois, comptesDe(x)]);
// --- ce qui a changé entre les vraies données et le brouillon -------------------------------------------------------------------
const cote = (l, x) => (l === "depenses" ? x.budget : x.montant);
function lignes() {
  const m = mois(), a = D.base, L = [];
  for (const l of LISTES) {
    for (const x of m[l]) { const y = a[l].find((z) => z.id === x.id); if (y && signe(l, y) === signe(l, x)) continue; L.push({ id: x.id, liste: l, nom: x.nom, icone: x.icone, montant: cote(l, x), jour: x.jour ?? null, compte: D.sans.includes(x.id) ? null : comptesDe(x)[0] ?? null, change: y ? "modifie" : "neuf", ...(y ? { avant: cote(l, y) } : {}) }); }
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
    else if (l.liste === "comptes") { const c = m.comptes.find((x) => x.id === l.id), p = D.B.personnes.find((x) => x.id === c.personne); F.push(l.change === "neuf" ? { nom: "compte-ajouter", args: { nom: c.nom, montant: c.solde, ...(p?.commun ? { commun: true } : { personne: Etat.E.personnes.some((q) => q.id === p?.id) ? p.id : p?.nom }) } } : { nom: "solde", args: D.soldes[l.id] }); }
    else if (l.change === "retire") F.push({ nom: "ligne-supprimer", args: { id: l.id, nom: l.nom, liste: l.liste, ranger: "garder" } });
    else { const x = m[l.liste].find((z) => z.id === l.id), y = a[l.liste].find((z) => z.id === l.id), C = comptesDe(x), neuf = !y, ligne = l.liste !== "depenses"; const ici = (c) => (a.comptes.some((z) => z.id === c) ? c : m.comptes.find((z) => z.id === c)?.nom);
      if (y && y.nom !== x.nom) F.push({ nom: "ligne-renommer", args: { id: x.id, liste: l.liste, nom: y.nom, nouveau: x.nom } });
      depenses.push({ nom: "ligne-mettre", args: { liste: l.liste, nom: x.nom, ...(neuf ? { nouveau: true, jumeau: true } : { id: x.id }), montant: l.montant, sur: true, ...(C[0] && (neuf || JSON.stringify(C) !== JSON.stringify(comptesDe(y))) ? (C.length > 1 ? { comptes: C.map(ici) } : { compte: ici(C[0]) }) : {}), ...(ligne && x.jour ? { jour: x.jour } : {}), ...(ligne && x.etat && (neuf || y.etat !== x.etat) ? { passee: estPassee(x) } : {}), ...(neuf ? { unefois: !!x.unefois } : {}) } }); }
  }
  return [...F, ...depenses];
}

export function etat() {
  if (!D) return null; const L = lignes(), vus = L.filter((l) => l.change !== "retire" && l.liste === D.sujet), q = D.attente?.question || (D.pret && D.oubli && { texte: "Il manque peut-être une ligne.", champ: "oubli", choix: [{ texte: D.oubli[1] }] });
  return { sujet: D.sujet, lignes: L, total: somme(vus, (l) => l.montant), question: q ? { texte: q.texte, champ: q.champ, choix: q.choix.map((c, i) => ({ texte: c.texte, valeur: i })) } : null, pret: D.pret, dit: D.dit };
}

const nomme = (a) => nu([a.args?.note, a.args?.nom, a.args?.cherche].filter((x) => typeof x === "string").join(" ")), somme0 = (a) => (Number.isFinite(a.args?.montant) ? Math.abs(a.args.montant) : null);
/** « En fait c'était 18 », quand rien n'est encore noté : la somme change dans ce qui attend. La ligne nommée, sinon celle qui avait cette somme, sinon la dernière dite. Rend les actions corrigées, ou null. */
export function rectifier(actions, phrase, x = rectifie(phrase)) {
  if (!x || !actions?.length) return null; const S = actions.map((a, i) => ({ a, i })).filter(({ a }) => somme0(a) !== null), N = x.nom ? S.filter(({ a }) => ` ${nomme(a)} `.includes(` ${x.nom} `) || ` ${x.nom} `.includes(` ${nomme(a)} `)) : S, V = x.ancien ? N.filter(({ a }) => somme0(a) === x.ancien) : N, y = V.at(-1); if (!y) return null;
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
const porte = (texte, choix, L) => ({ nom: L[0][0].nom, args: { ...L[0][0].args, attend: { texte, choix: choix.map((c, i) => ({ texte: c.texte, actions: L[i] })) } } });
/** Ce que la personne répond à une question, dit avec ses mots : le choix visé, une somme, ou null si elle parle d'autre chose. */
export function trancher(q, phrase, E, sujet, maintenant) {
  const s = nu(phrase), rep = reponse(phrase), M = montants(phrase), exact = q.choix.find((c) => nu(c.texte) === s); if (exact) return exact;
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
  if (q.champ === "argent") { const C = q.choix.filter((c) => c.args?.argent && !["courtier", "rien"].includes(c.args.argent)); if (/\b(?:courtier|plateforme|reste|restes|la bas|dessus|broker|appli)\b/.test(s) && !/\bcompte (?:courant|joint|bancaire|perso)\b/.test(s)) return q.choix.find((c) => c.args?.argent === "courtier") || null; if (/\b(?:sais pas|aucune idee|peu importe)\b/.test(s)) return q.choix.find((c) => c.args?.argent === "rien") || null; if (C.length === 1 && /\b(?:compte|banque|vire|arrive)\b/.test(s)) return C[0]; }
  if (["compte", "de", "vers", "argent"].includes(q.champ)) { const vise = (id) => q.choix.find((x) => Object.values(x.args || {}).includes(id)), C = trouverComptes(phrase, E.mois[E.courant], E).filter((c) => vise(c.id)); if (C.length === 1) return vise(C[0].id); }
  // « déjà payé », « c'est prévu », « ça revient tous les mois », « un revenu » : la réponse avec d'autres mots que le bouton
  const SENS = [[/^(?:(?:c est|c etait|oui|tout|deja|les|deux|ils|elles|sont|est) )*(?:paye|fait|depense|regle|achete|passe)\w*$/, /\bdeja (?:paye|faite)\b/], [/^(?:(?:c est|c|juste|seulement|oui|du|de la|une|un|budget) )*(?:prevu|prevision|pas encore paye|je prevois)\w*(?: pour le mois)?$/, /\bprevue?\b/], [/\bcharges?\b|\brevien\w*\b|\btous les mois\b|\bchaque mois\b/, /\breviennent\b|\brevient\b/], [/^(?:(?:c est|un|une|des|mes|mon) )*(?:revenus?|rentree d argent)$/, /\brevenus?\b/], [/\b(?:une par une|ca depend|un par un|pas pareil)\b/, /\bune par une\b/]];
  for (const [r, c] of SENS) if (r.test(s)) { const L = q.choix.filter((x) => c.test(nu(x.texte))); if (L.length === 1) return L[0]; }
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
  p.appliquer(); for (const l of LISTES) mois()[l] = mois()[l].map((x) => { const y = !connus.has(x.id) && D.base[l].find((z) => nu(z.nom) === nu(x.nom) && !mois()[l].some((w) => w.id === z.id)); return y ? { ...copie(y), ...x, id: y.id, ...(y.ops ? { ops: copie(y.ops) } : {}) } : x; }); // enlevée puis remise : la même ligne
  if (a.nom === "ligne-mettre") for (const l of LISTES) for (const x of mois()[l]) if (sans ? !connus.has(x.id) : args.compte && (x.id === args.id || nu(x.nom) === nu(p.nom))) D.sans = [...D.sans.filter((i) => i !== x.id), ...(sans ? [x.id] : [])];
  if (a.nom === "solde") { const c = mois().comptes.length === 1 ? mois().comptes[0].id : trouve(args.compte); D.soldes[c] = { ...args, compte: c }; }
  D.B.ordre ??= {}; for (const l of [...LISTES, "comptes"]) for (const x of mois()[l]) if (!connus.has(x.id) || nu(x.nom) === nu(p.nom)) D.B.ordre[x.id] ??= Object.keys(D.B.ordre).length; D.dernier = p.nom; return true;
}
const trouve = (c) => (mois().comptes.some((x) => x.id === c) ? c : trouverComptes(c, mois(), D.B)[0]?.id);
function avancer(file, mots = []) {
  const faits = []; D.file = [];
  while (file.length) { const a = file.shift(), r = essayer(a); if (r === true) faits.push(D.dernier); else if (r === false) { D.file = file; break; } else mots.push(r); }
  D.compris = !mots.length; if (D.attente) D.dit = [...mots, D.attente.question.texte].join(" "); return { faits, mots };
}
const bouts = () => { const e = etat(), n = e.lignes.filter((l) => l.change !== "retire" && l.liste === D.sujet), r = e.lignes.filter((l) => l.change === "retire"), autres = e.lignes.length - n.length - r.length; return { faits: D.sujet === "matelas" ? `matelas de ${eur(mois().matelas)}` : [n.length && `${pluriel(n.length, ...MOTS[D.sujet])}, ${eur(e.total)}`, autres && pluriel(autres, "autre ligne", "autres lignes")].filter(Boolean).join(", "), retires: r.map((l) => `« ${l.nom} »`).join(", ") }; };
const resume = () => { const { faits, retires } = bouts(); return faits ? `${faits[0].toUpperCase()}${faits.slice(1)}${retires ? `, et je supprime ${retires}` : ""}. Je note ?` : `Je supprime ${retires} ?`; };
const note = ({ faits, retires }) => (faits ? `C’est noté : ${faits}${retires ? `. J’ai supprimé ${retires}` : ""}.` : `C’est fait, j’ai supprimé ${retires}.`);
function conclure() {
  if (!lignes().length) { D.dit = `Je n’ai encore rien. Dis-moi par exemple « ${EXEMPLE[D.sujet]} ».`; return etat(); }
  D.sans = D.sans.filter((i) => LISTES.some((l) => mois()[l].some((x) => x.id === i)));
  if (D.sans.length) { const n = D.sans.length, x = LISTES.flatMap((l) => mois()[l]).find((y) => y.id === D.sans[0]), rev = D.sujet === "revenus"; demande({ nom: "tous", args: {} }, { champ: "compte", choix: D.comptes, texte: n === 1 ? `« ${x.nom} », ça ${rev ? "arrive sur" : "part de"} quel compte ?` : `Ces ${n} ${rev ? "revenus arrivent sur" : "lignes partent de"} quel compte ?` }); D.pret = false; D.dit = D.attente.question.texte; return etat(); }
  if (!D.rappel) { D.rappel = true; const l = D.sujet === "charges" ? "charges" : "depenses", la = [...mois()[l], ...D.base[l]].flatMap((x) => { const r = reconnaitre(x.nom, D.sujet); return [r?.sorte, r?.parent, x.nom]; }), o = (RAPPEL[D.sujet] || []).find(([n, , L]) => !(L || [n]).some((y) => la.includes(y))); D.oubli = o || null; }
  D.pret = true; D.dit = resume(); return etat();
}
export function valider() {
  if (!D) return null; if (D.attente) return etat(); if (D.sans.length) return conclure(); const P = plan(), sujet = D.sujet, e = etat(), phrase = note(bouts()); if (!P.length) return conclure();
  if (!Etat.M().etapes[sujet]) P.push({ nom: "etape-valider", args: { etape: sujet } }); const fait = executer(P); D = null; fait.rates = fait.rates.filter((r) => r.nom !== "etape-valider"); const etape = fait.faits.some((f) => f.nom === "etape-valider"); fait.faits = fait.faits.filter((f) => f.nom !== "etape-valider"); fait.etape = etape ? sujet : null;
  const manque = etape || Etat.M().etapes[sujet] ? null : manquePour(sujet, Etat.M()); return { ...e, question: null, pret: false, fini: true, fait, dit: fait.faits.length ? `${fait.rates.length ? `Noté en partie. Je n’ai pas pu noter : ${fait.rates.map((r) => r.phrase).join(" ")}` : phrase}${manque ? ` Il reste à faire : ${manque[0].toLowerCase()}${manque.slice(1)}.` : ""}` : "Je n’ai rien pu noter." };
}
export function annuler() { if (!D) return null; const e = vide(D.sujet); D = null; return { ...e, fini: true, fait: null, dit: "D’accord, je n’ai rien noté." }; }
export function choisir(i) {
  if (!D?.attente && D?.oubli && D.pret) { const [nom] = D.oubli; D.pret = false; D.oubli = null; demande({ nom: "ligne-mettre", args: { liste: D.sujet, nom } }, { texte: `Combien pour « ${nom} » ?`, champ: "montant", choix: [] }); D.dit = D.attente.question.texte; return etat(); }
  const c = D?.attente?.question.choix[i]; return c ? prendre(c) : etat();
}
function prendre(c) {
  const { a } = D.attente, file = D.file; D.attente = null;
  if (a.nom === "tous") { D.compte = c.args.compte; for (const l of LISTES) mois()[l] = mois()[l].map((x) => (D.sans.includes(x.id) ? mettreComptes(x, [D.compte]) : x)); D.sans = []; return conclure(); }
  if (c.args?.montant === null) { demande(a, { texte: `Alors, combien pour « ${a.args.nom} » ?`, champ: "montant", choix: [] }); D.file = file; D.dit = D.attente.question.texte; return etat(); }
  if (c.args?.compte) { D.compte = c.args.compte; } return suite([...(c.actions || [{ ...a, args: { ...a.args, ...c.args } }]), ...file]);
}
const cap = (L) => (L.length > 3 ? pluriel(L.length, "ligne") : L.join(", "));
function suite(file, mots = []) { const { faits } = avancer(file, mots); if (!D.attente) { if (D.sujet === "matelas" && mois().matelas !== D.base.matelas) { D.pret = true; D.dit = resume(); } else D.dit = [...mots, faits.length ? `${dire(faits)}. Ensuite ?` : mots.length ? "" : "Ensuite ?"].filter(Boolean).join(" "); } return etat(); }
const dire = (faits) => { const L = [...lignes().filter((l) => l.change !== "retire"), ...LISTES.flatMap((l) => mois()[l].map((x) => ({ nom: x.nom, montant: cote(l, x) })))]; return cap(faits.map((n) => { const l = L.find((x) => nu(x.nom) === nu(n)); return l ? `${n} ${eur(l.montant)}` : `${n}, c’est enlevé`; })); };

export function entendre(phrase, { provisoire = false, maintenant } = {}) {
  if (!D) return null; if (provisoire) { const garde = D; D = { ...copie({ ...garde, attente: null }), attente: garde.attente && { ...garde.attente } }; try { return { ...pas(phrase, maintenant, true), provisoire: true }; } finally { D = garde; } }
  const avant = { ...copie({ ...D, passe: [], attente: null }), attente: D.attente }, passe = D.passe, r = pas(phrase, maintenant, false); if (D && r) D.passe = [...passe, avant].slice(-20); return r;
}
function pas(phrase, maintenant, provisoire) {
  const debut = avantFin(phrase); if (debut && detresse(phrase) === 0) { const e = pas(debut, maintenant, provisoire); return !D || D.attente || D.pret || provisoire || e.reponse || !D.compris ? e : conclure(); } // « box 25 et c'est tout »
  // La détresse passe avant tout, même au milieu des charges.
  if (detresse(phrase) > 0) return { ...etat(), reponse: repondre(phrase) }; const rep = reponse(phrase), q = D.attente?.question, M = montants(phrase);
  // Un nombre abîmé : on le fait redire, puis la phrase reprend avec le bon.
  if (D.trou && !provisoire) { const x = completer(D.trou, phrase); if (x) { D.trou = null; return pas(x, maintenant, provisoire); } }
  const casse = abime(phrase); if (casse) { if (provisoire) return etat(); if (!rienQue(casse)) D.trou = casse; D.dit = `${redis(casse)} ${rienQue(casse) && q ? q.texte : "C’est combien exactement ?"}`; return etat(); } if (!provisoire) D.trou = null;
  if (!M.length && !provisoire && !rep) { const x = repondre(phrase); if (x.hors === "tout") return { ...etat(), reponse: x }; } // « mets un minuteur » : ce n'est pas une charge
  if (rep === "annuler") { if (provisoire) return etat(); if (/^annule\w*$/.test(nu(phrase)) && lignes().length && D.passe.length) { const x = D.passe.at(-1), reste = D.passe.slice(0, -1); D = { ...x, passe: reste }; D.pret = false; D.dit = "J’enlève ce que tu viens de dire. Ensuite ?"; const e = etat(); D.passe = reste.slice(0, -1); return e; } return annuler(); }
  if (q) {
    const c = trancher(q, phrase, D.B, D.sujet, maintenant); if (c) { const e = prendre(c); return rep === "tout" && !D.attente ? conclure() : e; }
    // Sans réponse, la question est posée une seconde fois, puis la ligne est laissée de côté : jamais de boucle.
    if (rep && D.attente.a.nom === "tous") { if (!D.attente.relance) { D.attente.relance = true; D.dit = q.texte; return etat(); } const ici = q.choix[0]; prendre(ici); D.dit = `Je mets ça sur « ${ici.texte} », tu pourras changer. ${D.dit}`; return etat(); }
    const nom = D.attente.a.args.nom || D.attente.a.args.compte; if (rep) { if (nom && !D.attente.relance) { D.attente.relance = true; D.dit = q.texte; return etat(); } D.attente = null; if (D.file.length) return suite(D.file, nom ? [`Je laisse « ${nom} » de côté.`] : []); if (rep !== "non") return conclure(); D.dit = "D’accord. Ensuite ?"; return etat(); }
  }
  if (D.pret && rep === "oui") return provisoire ? etat() : valider(); if (D.pret && rep === "non") { D.pret = false; D.dit = "D’accord. Dis-moi ce qu’il faut changer."; return etat(); }
  if (rep === "tout" || (rep === "oui" && lignes().length)) return provisoire ? etat() : conclure(); if (rep) { D.dit = lignes().length ? "D’accord. Dis-moi ce qu’il faut changer, ou « c’est tout »." : DEMANDE[D.sujet]; return etat(); }
  const etaitPret = D.pret; D.pret = false; D.compris = false; D.oubli = null; const r = comprendre(phrase, { E: D.B, dialogue: D.sujet, maintenant }), garde = D.attente, file = D.file;
  const ICI = new Set(["ligne-mettre", "ligne-supprimer", "ligne-renommer", "ligne-passee", "solde", "compte-ajouter", "compte-renommer", "personne-ajouter", "matelas"]), A = r.actions.filter((a) => ICI.has(a.nom)), autres = r.actions.filter((a) => !ICI.has(a.nom));
  // « 650 » tout seul après une ligne : une correction si elle dit non, sinon on demande
  if (!A.length && !autres.length && !r.question && M.length === 1) {
    if (D.sujet === "matelas") return suite([{ nom: "matelas", args: { montant: M[0].centimes, autre: M[0].autre } }]); if (D.sujet === "comptes" && mois().comptes.length === 1) return suite([{ nom: "solde", args: { montant: M[0].moins ? -M[0].centimes : M[0].centimes, autre: M[0].autre } }]);
    if (/\b(?:non|pardon|plutot|enfin|c est|oups|trompe|euh)\b/.test(nu(phrase)) && D.dernier && LISTES.includes(D.sujet)) { const l = lignes().find((x) => nu(x.nom) === nu(D.dernier)); if (l) return suite([{ nom: "ligne-mettre", args: { id: l.id, liste: l.liste, nom: l.nom, montant: M[0].centimes, autre: M[0].autre } }]); }
    D.dit = `${eur(M[0].centimes)}, c’est pour quoi ?`; D.pret = false; return etat();
  }
  if (!A.length && r.question && !r.question.attend) { D.attente = { a: { nom: "ligne-mettre", args: {} }, question: { champ: "choix", ...r.question } }; D.dit = r.question.texte; return etat(); }
  if (!A.length && r.question?.attend) { if (r.question.attend !== D.sujet && !provisoire && !lignes().length) return ouvrir(r.question.attend); D.dit = r.question.attend === D.sujet ? DEMANDE[D.sujet] : `On finit d’abord ${TITRE[D.sujet] || "ça"} ? Dis « c’est tout » quand tu as fini.`; return etat(); }
  if (!A.length && autres.length) { D.pret = etaitPret; const a = autres[0]; if (ACTIONS[a.nom].risque === "lire") { D.dit = ACTIONS[a.nom].preparer(a.args, Etat.E).phrase; return etat(); } D.dit = `Une chose à la fois : on finit d’abord ${TITRE[D.sujet] || "ça"}. Dis « c’est tout » quand tu as fini.`; return etat(); }
  if (!A.length) { D.attente = garde; D.file = file; if (!detresse(phrase) && intime(phrase)) { const x = repondre(phrase); if (x.appui || x.urgence) return { ...etat(), reponse: x }; } D.dit = `Je n’ai pas compris${phrase.trim() ? ` « ${phrase.trim().slice(0, 60)} »` : ""}. Dis-moi par exemple « ${EXEMPLE[D.sujet]} ».`; return etat(); }
  if (garde) { // elle continue sans répondre : sa question revient après
    const meme = A.find((a) => a.nom === garde.a.nom && a.args.nom && nu(a.args.nom) === nu(garde.a.args.nom)); D.attente = null; const attente = meme || !(garde.a.args.nom || garde.a.args.id || garde.a.args.compte) ? [] : [garde.a]; return suite([...A, ...attente, ...file], r.reste ? [`Je n’ai pas compris « ${r.reste} ».`] : []);
  }
  D.attente = null; const e = suite(A, [r.reste && `Je n’ai pas compris « ${r.reste.slice(0, 60)} ».`, autres.length && "Le reste, on le verra après."].filter(Boolean)); if (r.question && !D.attente) { D.attente = { a: { nom: "ligne-mettre", args: {} }, question: { champ: "choix", ...r.question } }; D.dit = r.question.texte; return etat(); } return e;
}
