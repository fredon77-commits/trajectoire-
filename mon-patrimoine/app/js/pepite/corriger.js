// Corriger ce qui vient d'être dit ou noté : « non, 35 », « c'était 46,30 pas 64,30 », « non c 34,20 leclerc », « jme suis trompé, 9,50 ».
// La dernière chose notée, ou celle qui est nommée. Deux choses possibles : une seule question. Rien n'est écrit ici : on rend des actions, ou null si la phrase dit autre chose.
import { eur } from "../ui.js";
import { montants, reperer, sans } from "./nombres.js";
import { nu, proche, propre, reconnaitre } from "./mots.js";
import { periodeDe } from "./periodes.js";
import { derniere, posteDe, trouverLignes } from "./actions.js";
import { auj } from "../etat.js";
import { corrige4 } from "./semaine2-4.js";

const est = (v) => v !== null && v !== undefined, clair = (c) => eur(c, { clair: true });
// Les fautes de tous les jours, ramenées à une seule façon d'écrire.
const LISSE = [[/\b(?:j|jm|jme|je m|j me|g m)\b(?= s[iu]| sui| me sui)/g, "je me"], [/\bje me me\b/g, "je me"], [/\bje me (?:suis|sui|ss|sus|sius) (?:tromp\w*|plant\w*|gour\w*|rat\w*)/g, "je me suis trompe"], [/\b(?:cetait|cetai|ct|c t|cete|c ete|c etai|s etait|setait)\b/g, "c etait"], [/\b(?:cest|ces|sest|s est)\b/g, "c est"], [/\ba la place\b/g, "au lieu"], [/\bplutôt\b|\bpluto\b|\bplutot\b/g, "plutot"]];
/** La phrase, sans accent, les sommes en jetons « xm0x ». */
export function jeter(phrase) {
  const M = montants(phrase); let b = "", i = 0; M.forEach((x, k) => { b += `${phrase.slice(i, x.debut)} xm${k}x `; i = x.fin; }); let s = nu(b + phrase.slice(i)); for (const [r, y] of LISSE) s = s.replace(r, y); return { M, s: s.replace(/\s+/g, " ").trim() };
}
const DEVANT = "(?:(?:ah|euh+|oh|mais|attends|bah|ben|beh|bon|hop|tiens|a|he|hey|pepite) )*";
const REPREND = new RegExp(`^${DEVANT}(?:non|nan|nn|nope|pardon|oups|en fait|finalement|ou plutot|plutot|enfin|erreur|mince|zut|rectification|correction)\\b`);
const TROMPE = /\bje me suis trompe\b|\berreur\b|\bmal (?:tape|ecrit|note|lu)\b|\bfaute de frappe\b|\bje voulais (?:dire|mettre|ecrire)\b|\bje corrige\b/, PLUTOT = /^(?:(?:ah|euh|mais|bon|en fait) )*(?:mets?|mettez|met|note|change|passe|disons)(?: (?:le|la|les|ca|moi))* (?:plutot (?:a )?xm0x|xm0x plutot|xm0x (?:pas|au lieu))|^(?:(?:ah|euh|mais|bon) )*(?:change|remplace|modifie|corrige|rectifie)(?: (?:le|la|les|ca|moi))* (?:par|pour|en|a|avec) xm0x$/;
const ANCIEN = /\bxm(\d)x (?:(?!xm|et |pas |plus |moins )[a-z]+ ){0,3}(?:et )?(?:pas|non pas|et non(?: pas)?|au lieu(?: d[eu]?)?|plutot que|contre) (?:les? |a |de )?xm(\d)x/, DABORD = /\b(?:pas|au lieu(?: d[eu]?)?) (?:les? |a |de )?xm(\d)x (?:(?:mais|c est|c etait|plutot|en fait|les?|a|mets?) )*xm(\d)x/;
const VIDES = new Set(("par avec remplace remplacer modifie modifier rectifie non nan nn nope pardon oups en fait finalement ou plutot enfin erreur mince zut rectification correction ah euh oh mais attends bah ben beh bon hop tiens he hey pepite je me suis trompe trompee corrige corriger change changer modifie mets met mettez mettre note noter passe disons voulais dire mal tape ecrit lu c est etait ca fait faisait ce cette cet il fallait le la les l un une mon ma mes au aux du de des d chez pour dans a ai j on paye payee payer depense depenses dépensé coute coutait montant prix somme chiffre total tout exactement juste seulement bien pas lieu place et que qui euros euro e balles stp svp merci te plait s derniere dernier celui celle voila donc hier avant matin soir midi aujourd hui dimanche lundi mardi mercredi jeudi vendredi samedi etait ete y tu vous moi toi hein nan ouais ok achat facture ticket vrai realite vraiment bonne bon").split(" "));
const INTERROGE = /\?|\b(?:combien|cb|cmb|pourquoi|comment|quand|quel\w*|est ce)\b/;
/** Ce que la phrase corrige : { montant, ancien, nom, jour, devise, parts }, ou null si ce n'est pas une correction. */
export function lireCorrection(phrase) {
  const { M, s: s0 } = jeter(phrase), s = corrige4(s0), brut = sans(phrase); if (INTERROGE.test(`${s}${/\?/.test(brut) ? " ?" : ""}`) || s.split(" ").length > 16) return null;
  if (!M.length) { const n = REPREND.test(s) && reperer(phrase).filter((x) => x.type === "nombre"); return n?.length === 1 && /^(?:actions?|parts?|titres?|unites?|jetons?|pieces?)$/.test(sans(n[0].unite)) ? { montant: null, ancien: null, nom: "", jour: null, parts: n[0].valeur } : null; }
  if (M.length > 2) return null; const deux = /^(.*?)xm0x (?:actions? |titres? |parts? )?((?:(?!xm)[a-z0-9]+ ){0,3})a xm1x(?: (?:l une|l un|l action|chacune|piece|euros?))?$/.exec(s); if (deux && !M[0].devise && (REPREND.test(s) || TROMPE.test(s))) return { montant: M[0].centimes, ancien: null, nom: `${deux[1]} ${deux[2]}`.split(" ").filter((w) => w.length > 1 && !VIDES.has(w)).join(" "), jour: null, devise: false, parts: M[0].centimes / 100, prix: M[1].centimes }; // « non, 5 à 230 » : la quantité, puis le prix
  const a = ANCIEN.exec(s), b = a ? null : DABORD.exec(s); if (M.length === 2 && !a && !b) return null; if (M.length === 1 && !REPREND.test(s) && !TROMPE.test(s) && !PLUTOT.test(s)) return null;
  if (M.length === 1 && /\b(?:pas|merci) (?:les? |a |de )?xm0x\b/.test(s)) return null; // « non, pas 35 » : on ne sait pas la bonne somme
  // « ça augmente de 20 », « ajoute 20 » : une autre demande. « j'ai payé aussi 12 » : une dépense de plus.
  if (/\b(?:de plus|en plus|aussi|encore|rajoute\w*|ajoute\w*|augmente\w* de|baisse\w* de|chaque mois|par mois|tous les mois|annule\w*|supprime\w*|enleve\w*|retire\w*|efface\w*|gard\w*|rembours\w*|epargne\w*|de cote|vers[eé]?|vire\w*|recu|touche|gagne)\b/.test(s)) return null;
  const neuf = M[+(a ? a[1] : b ? b[2] : 0)], vieux = a ? M[+a[2]] : b ? M[+b[1]] : null, P = periodeDe(phrase.replace(/\d+[.,]?\d*/g, " "), auj()), nom = s.split(" ").filter((w) => !/^xm\dx$/.test(w) && w.length > 1 && !VIDES.has(w)).join(" "); if (!(neuf?.centimes > 0) || neuf.moins) return null;
  return { montant: neuf.centimes, ancien: vieux?.centimes ?? null, nom, jour: P && !P.floue && P.du === P.au ? P.du : null, devise: !!neuf.devise, parts: null, franche: REPREND.test(s) || TROMPE.test(s) || PLUTOT.test(s) };
}

/* ---- Une dépense notée ---- */
const mots = (s) => nu(s).split(" ").filter((w) => w.length > 1), pareil = (w, v) => v === w || (w.length > 3 && (v.startsWith(w) || w.startsWith(v)) && v.length > 3) || (w.length > 4 && proche(w, v));
/** Les dépenses qui portent ce nom : leur note d'abord, sinon leur poste. */
export function nommees(nom, m) {
  const W = mots(nom); if (!W.length) return []; const T = m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))), tous = (L) => W.every((w) => L.some((v) => pareil(w, v)));
  const N = T.filter(({ o }) => o.note && tous(mots(o.note))); if (N.length) return N; const P = T.filter(({ d, o }) => tous([...mots(d.nom), ...mots(o.note)])); if (P.length) return P;
  const poste = trouverLignes(nom, { charges: [], revenus: [], depenses: m.depenses }, ["depenses"]).filter((y) => y.sur); return poste.length === 1 ? T.filter(({ d }) => d.id === poste[0].x.id) : [];
}
const A = (nom, args) => ({ nom, args }), dite = ({ d, o }) => `${o.note || d.nom}, ${eur(o.montant)}${o.date ? `, ${/^\d{4}-\d\d-\d\d$/.test(o.date) ? `le ${+o.date.slice(8) === 1 ? "1er" : +o.date.slice(8)}` : ""}` : ""}`;
const change = (y, x, E, cle) => A("depense-corriger", { ligne: y.o.id, montant: x.montant, ...(cle !== E.courant ? { mois: cle } : {}) });
function depense(x, E, D) {
  const cles = [...new Set([D?.ops?.[0]?.cle, E.courant].filter((k) => k && E.mois[k]))], ou = (id) => { for (const k of cles) for (const d of E.mois[k].depenses) for (const o of d.ops || []) if (o.id === id) return { d, o, cle: k }; return null; };
  const sues = (D?.ops || []).map((o) => ou(o.id)).filter(Boolean); let L;
  if (x.nom || x.jour) {
    const tout = cles.flatMap((k) => (x.nom ? nommees(x.nom, E.mois[k]) : E.mois[k].depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o })))).map((y) => ({ ...y, cle: k }))); if (!tout.length) return null;
    const jour = x.jour ? tout.filter(({ o }) => o.date === x.jour) : tout, vu = jour.length ? jour : tout; L = est(x.ancien) ? vu.filter(({ o }) => Math.abs(o.montant) === x.ancien) : vu; if (!L.length && est(x.ancien)) L = tout.filter(({ o }) => Math.abs(o.montant) === x.ancien); if (!L.length && est(x.ancien) && !x.franche) return null; if (!L.length) L = vu; // « 30 de courses pas 35 », sans aucun 35 noté : une dépense neuve
    const su = L.filter((y) => sues.some((z) => z.o.id === y.o.id)); if (su.length === 1) L = su;
  } else {
    L = est(x.ancien) ? sues.filter(({ o }) => Math.abs(o.montant) === x.ancien) : sues; if (!L.length && est(x.ancien)) L = cles.flatMap((k) => E.mois[k].depenses.flatMap((d) => (d.ops || []).filter((o) => Math.abs(o.montant) === x.ancien).map((o) => ({ d, o, cle: k })))); if (!L.length) return null;
    if (L.length > 1 && !est(x.ancien)) L = [L.find((y) => y.o.id === D.memo) || L.at(-1)]; // « 30 de courses et 12 de resto », puis « en fait 15 » : la dernière dite, et la carte la nomme avant de changer
  }
  if (L.length === 1) return Math.abs(L[0].o.montant) === x.montant ? { reponse: { texte: `C’est déjà noté ainsi : ${dite(L[0])}. Je ne change rien.` } } : { actions: [change(L[0], x, E, L[0].cle)] };
  return { question: { texte: `Je mets ${clair(x.montant)} à la place de quelle dépense ?`, attend: null, choix: [...L.slice(-6).reverse().map((y) => ({ texte: dite(y), actions: [change(y, x, E, y.cle)] })), { texte: "Aucune", actions: [] }] } };
}

/** « En fait 15 le resto », quand rien n'est encore noté : la somme change sur la seule ligne qui porte ce nom, ou qui avait cette somme. Rend les actions, ou null. */
export function surCarte(actions, phrase, E) {
  const x = actions?.length ? lireCorrection(phrase) : null; if (!x?.montant || x.prix || (!x.nom && !est(x.ancien))) return null; const m = E.mois[E.courant], V = mots(x.nom), autre = V.length ? nu(reconnaitre(x.nom)?.nom || "") : "";
  const L = actions.map((a, i) => ({ a, i })).filter(({ a }) => Number.isFinite(a.args?.montant) && !a.args.attend && !a.args.plus).filter(({ a }) => { const poste = m?.depenses.find((d) => d.id === a.args.poste)?.nom || "", N = mots([a.args.note, a.args.nom, a.args.cherche, poste].filter((y) => typeof y === "string").join(" ")); return (!V.length || V.every((w) => N.some((v) => pareil(w, v))) || (autre && [a.args.nom, poste].some((y) => y && nu(y) === autre))) && (!est(x.ancien) || Math.abs(a.args.montant) === x.ancien); });
  return L.length !== 1 ? null : actions.map((a, i) => (i === L[0].i ? { ...a, args: { ...a.args, montant: a.args.montant < 0 ? -x.montant : x.montant } } : a));
}

/* ---- Un achat ou une vente de titres ---- */
// « non, 5 » après « 3 Apple à 230 € l'une » : 5 actions. « non, 240 » : le prix. Quand les deux se valent, on demande.
const loin = (a, b) => Math.abs(Math.log(a / b));
/** Ce que la correction change dans un ordre { quantite, prix, montant } : des champs, ou une question. */
export function ordreCorrige(o, x) {
  const { quantite: q, prix: p } = o, t = o.montant ?? (q && p ? Math.round(q * p) : null); if (est(x.parts)) return { args: { quantite: x.parts, ...(x.prix || p ? { prix: x.prix || p, montant: null } : {}) } }; if (!q && !p) return null;
  const v = x.montant, n = v / 100, garde = { quantite: q ?? null, prix: p ?? null, montant: null }, Q = { args: { ...garde, quantite: n }, texte: `${String(n).replace(".", ",")} ${n > 1 ? "actions" : "action"}`, k: q && !x.devise && p ? loin(n, q) : Infinity }, U = { args: { ...garde, prix: v }, texte: `${clair(v)} l’une`, k: p ? loin(v, p) : Infinity }, S = { args: { quantite: q ?? null, prix: null, montant: v }, texte: `${clair(v)} en tout`, k: t ? loin(v, t) : Infinity };
  if (q && !p && !x.devise) Q.k = loin(n, q), Q.args = { quantite: n, prix: null, montant: t }; const L = [Q, U, S].filter((y) => Number.isFinite(y.k)).sort((a, b) => a.k - b.k); if (est(x.ancien)) { if (q && x.ancien / 100 === q && !x.devise) return { args: Q.args }; if (p && x.ancien === p) return { args: U.args }; if (t && x.ancien === t) return { args: S.args }; }
  if (!L.length) return null; const pareilles = q === 1 && L[0] !== Q && L[1] !== Q; if (L.length === 1 || L[1].k - L[0].k > 0.4 || pareilles) return { args: L[0].args }; return { entre: L.slice(0, 2) };
}
/** Un plan qui attend une réponse (« Tu as payé depuis où ? »), et « non, 5 » : l'ordre change, la même question revient. */
export function ordreEnAttente(actions, phrase) {
  const x = lireCorrection(phrase), i = (actions || []).findLastIndex((a) => a.nom === "actif-mouvement" && ["achat", "vente"].includes(a.args.sens) && !a.args.corrige && (est(a.args.quantite) || est(a.args.prix))); if (!x || i < 0 || (x.nom && !mots(x.nom).every((w) => mots(actions[i].args.nom).some((v) => pareil(w, v))))) return null; const r = ordreCorrige(actions[i].args, x); if (!r) return null;
  const mettre = (args) => actions.map((a, k) => (k === i ? { ...a, args: { ...a.args, ...args } } : a)); const { quantite: q, prix: p, montant: t } = { ...actions[i].args, ...r.args }, nom = actions[i].args.nom || "";
  return r.args ? { actions: mettre(r.args), mot: `Je corrige : ${[q && `${String(q).replace(".", ",")} ${nom}`.trim(), p ? `à ${clair(p)} l’une` : t ? `pour ${clair(t)}` : ""].filter(Boolean).join(" ")}.` } : { question: { texte: `${r.entre.map((y) => y.texte).join(" ou ")} ?`, attend: null, choix: r.entre.map((y) => ({ texte: y.texte, actions: mettre(y.args) })) } };
}
function ordre(x, E, D) {
  const Y = (D.actifs || []).map((y) => { const a = E.actifs.find((z) => z.id === y.id); return { a, o: a?.ops?.find((z) => z.id === y.op) }; }).filter(({ o }) => ["achat", "vente"].includes(o?.t)), { a, o } = Y.length === 1 ? Y[0] : {}; if (!o || (x.nom && !mots(x.nom).every((w) => mots(a.nom).some((v) => pareil(w, v))))) return null;
  const prix = o.q ? Math.round(o.montant / o.q) : null, r = ordreCorrige({ quantite: o.q ?? null, prix, montant: o.montant }, x); if (!r) return null; const faire = (args) => A("actif-mouvement", { id: a.id, nom: a.nom, sens: o.t, corrige: true, op: o.id, ...Object.fromEntries(Object.entries(args).filter(([, v]) => est(v))) });
  return r.args ? { actions: [faire(r.args)] } : { question: { texte: `${r.entre.map((z) => z.texte).join(" ou ")} ?`, attend: null, choix: r.entre.map((z) => ({ texte: z.texte, actions: [faire(z.args)] })) } };
}

// « Les courses d'hier, c'était 46,30 », alors que des courses d'hier sont déjà notées : la même, ou une autre ? On demande.
const ETAIT = /^(?:(?:et|ah|euh|bon) )*((?:(?:le|la|les|l|mon|ma|mes) )?[a-z][a-z ]*?) (?:c est|c etait|c|ca faisait|ca fait) (?:de )?xm0x$/;
function ouUneAutre(phrase, E) {
  const { M, s } = jeter(phrase), x = ETAIT.exec(s); if (!x || M.length !== 1 || !(M[0].centimes > 0) || INTERROGE.test(sans(phrase)) || lireCorrection(phrase)) return null; const m = E.mois[E.courant], P = periodeDe(phrase.replace(/\d+[.,]?\d*/g, " "), auj()), jour = P && !P.floue && P.du === P.au ? P.du : null, nom = x[1].split(" ").filter((w) => w.length > 1 && !VIDES.has(w)).join(" "), D = derniere(), vifs = D && Date.now() - D.quand < 6e5 ? D.ops.map((o) => o.id) : [];
  const L = nom && m ? nommees(nom, m).filter(({ o }) => (jour ? o.date === jour : vifs.includes(o.id))) : []; if (L.length !== 1 || trouverLignes(nom, m, ["charges", "revenus"]).some((y) => y.sur)) return null; const y = L[0], v = M[0].centimes; if (Math.abs(y.o.montant) === v) return null;
  return { question: { texte: `Tu as déjà « ${dite(y)} ». Je mets ${clair(v)} à la place ?`, attend: null, choix: [{ texte: "Oui, je corrige", actions: [change(y, { montant: v }, E, E.courant)] }, { texte: "Non, c’est une autre dépense", actions: [A("depense-noter", { montant: v, poste: y.d.id, ...(y.o.note ? { note: y.o.note } : {}), ...(jour ? { date: jour } : {}) })] }] } };
}

// « Non, c'était du resto », « mets ça dans enfants » : la dernière dépense notée change de poste.
const AUTRE_POSTE = /^(?:(?:ah|euh|mais|bon|non|nan|en fait|pardon|oups) )*(?:c etait|(?:mets?|mettez|range|rangez|passe|deplace)(?: (?:moi|le|la|les|ca|plutot))+|plutot) (?:plutot )?(?:du|de la|de l|des|en|dans|au|aux)(?: (?:le|la|les|l))? ([a-z][a-z ]{2,30})$/;
function changerPoste(phrase, E, D) {
  const { M, s } = jeter(phrase), x = !M.length && !INTERROGE.test(sans(phrase)) && AUTRE_POSTE.exec(s), m = E.mois[E.courant], T = x && m && D?.ops?.length ? m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))) : []; if (!T.length) return null;
  const y = T.find(({ o }) => o.id === (D.ops.length > 1 && D.memo ? D.memo : D.ops.at(-1).id)), p = y && posteDe(x[1], m, E); if (!p?.sur || p.d.id === y.d.id) return null; const P = periodeDe(phrase, auj()), jour = P && !P.floue && P.du === P.au && P.du <= auj() ? P.du : null; if (P && !jour) return null; return { actions: [A("depense-corriger", { ligne: y.o.id, poste: p.d.id, ...(jour ? { date: jour } : {}) })] };
}

// « Corrige le kebab à 9,50 », et rien de ce nom : on le dit, plutôt qu'un refus.
const CORRIGE = /^(?:(?:non|euh|bon|stp|pepite|tu peux|peux tu|il faut|je veux) )*(?:corrige|corriger|rectifie|rectifier|modifie|modifier|change|changer)(?: moi)? (?:(?:le|la|les|l|mon|ma|mes) )?((?:[a-z]+ ?){1,3}?)(?: (?:a|en|de|c est|par))?(?: xm0x)?(?: (?:stp|svp|merci))*$/;
export function pasNote(phrase, E) {
  const { M, s } = jeter(phrase), x = M.length < 2 && CORRIGE.exec(s), m = E.mois[E.courant]; if (!x || !m) return null; const n = x[1].trim().replace(/ (?:a|en|de|par|c est)$/, ""), r = reconnaitre(n, "depenses") || reconnaitre(n, "charges"); if (!r || trouverLignes(n, m).some((y) => nu(y.x.nom).includes(n)) || nommees(n, m).length || (E.actifs || []).some((a) => nu(a.nom).includes(n))) return null;
  return { reponse: { texte: `Je ne trouve pas « ${propre(n)} » dans ce que tu as noté, alors je ne change rien. Pour l’ajouter, dis-moi par exemple « ${n} ${M.length ? clair(M[0].centimes) : "9,50 €"} ».` } };
}
/** « Non, 35 » : { actions }, { question }, { reponse }, ou null quand la phrase ne corrige rien de noté. */
export function corriger(phrase, E) {
  const D = derniere(), ici = changerPoste(phrase, E, D); if (ici) return ici; const x = lireCorrection(phrase) || (D?.actifs?.length ? lireCorrection(phrase.replace(/^\s*(?:c['’ ]?[eé]tait|c['’ ]?est|ct)\s+/i, "non, ")) : null); if (x && !D && !x.nom && !x.jour && x.montant && !est(x.ancien) && /^\W*(?:non|nan|en fait|oups|pardon|plut[oô]t)\b/i.test(phrase)) return { reponse: { texte: `Je n’ai rien noté à l’instant, donc rien à corriger. Dis-moi ce que c’est, par exemple « courses ${clair(x.montant)} ».` } }; if (!x) return ouUneAutre(phrase, E); // « c'était 3 », après une vente : trois actions, pas 3 €
  if (D?.actifs?.length) { const r = ordre(x, E, D); if (r) return r; } if (est(x.parts)) return null;
  if (!x.nom && !x.jour && !est(x.ancien) && !D?.ops?.length) return null; // la dernière chose notée n'est pas une dépense : la règle d'avant s'en occupe
  if (x.nom && !nommees(x.nom, E.mois[E.courant] || { depenses: [] }).length && !D?.ops?.length) return null; return depense(x, E, D);
}
