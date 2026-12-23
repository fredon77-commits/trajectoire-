import { E, M, B, parcours, moisNom } from "../etat.js";
import { FAQ, visible } from "../contenu/faq.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { synthese } from "../calculs/patrimoine.js";
import { parJour, depense } from "../calculs/budget.js";
import { examiner } from "./moderation.js";
import { eur, pct } from "../ui.js";
import { appel, enLigne } from "./api.js";

const sans = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-z0-9% ]/g, " ");
const VIDES = new Set("le la les un une des de du d l et ou a au aux en dans sur pour par avec sans ce cet cette ces mon ma mes ton ta tes son sa ses je tu il elle on nous vous ils que qui quoi quel quelle quels quelles est es suis sont etre ai as avoir fait faire faut comment combien pourquoi quand si ne pas plus me te se y c s qu m t j n moi toi peux peut puis veux veut dois doit bien tout tous".split(" "));
const racine = (m) => m.replace(/(ements|ement|ations|ation|iques|ique|aux|eux|es|er|ez|s|x|e)$/, "") || m;
const mots = (s) => sans(s).split(/\s+/).filter((m) => m.length > 1 && !VIDES.has(m)).map(racine);
const INDEX = FAQ.map((f) => ({ f, q: new Set(mots(f.q)), m: new Set(f.mots.flatMap(mots)), r: new Set(mots(f.r)) }));
const POIDS = {}; for (const x of INDEX) for (const m of new Set([...x.q, ...x.m, ...x.r])) POIDS[m] = (POIDS[m] || 0) + 1;
export function chercher(question, n = 3, parmi = (f) => visible(f, parcours())) {
  const Q = [...new Set(mots(question))]; if (!Q.length) return [];
  const idf = (m) => Math.log(1 + INDEX.length / (POIDS[m] || INDEX.length));
  return INDEX.filter((x) => parmi(x.f)).map((x) => { let s = 0, vus = 0; for (const m of Q) { const k = x.q.has(m) ? 3 : x.m.has(m) ? 3 : x.r.has(m) ? 0.7 : 0; if (k) vus++; s += k * idf(m); } return { ...x.f, score: (s * (0.5 + vus / Q.length)) / (1.5 * Math.sqrt(Q.length)) }; }).filter((x) => x.score > 1.2).sort((a, b) => b.score - a.score).slice(0, n);
}

// Les gestes de l'appli : où toucher pour faire quoi.
const GESTES = [
  [/(ajout|cre|nouveau|autre).*(compte)|deuxieme compte|compte joint/, () => "Ouvre l’étape « Mes comptes ». Le bouton + à côté de « Comptes courants » en ajoute un, et « Compte commun » crée le compte joint.", ["etape", { v: "comptes" }, "Ouvrir mes comptes"]],
  [/(ajout|note|enregistr|saisi|mettre).*(depense|achat|courses|ticket)/, () => "Sur la page du mois, touche « Noter une dépense » : le montant, le poste, et c’est fini.", ["op-neuve", {}, "Noter une dépense"]],
  [/(solde).*(jour|chang|corrig|faux|modif)|mettre a jour.*solde/, () => "Touche « Mettre à jour mes soldes » sur la page du mois et recopie ce que dit ta banque. Je remets le calcul d’aplomb.", ["soldes", {}, "Mettre à jour mes soldes"]],
  [/(charge|loyer|abonnement telephone).*(ajout|modif|supprim|chang)|(ajout|modif|supprim|chang).*(charge|loyer)/, () => "Ouvre l’étape « Mes charges fixes ». Touche une idée pour l’ajouter, un nom pour la modifier, la croix pour l’enlever.", ["etape", { v: "charges" }, "Ouvrir mes charges"]],
  [/(revenu|salaire|prime|paye).*(ajout|modif|supprim|chang|en retard|pas arriv)|(ajout|modif).*(revenu|salaire|prime)/, () => "Ouvre l’étape « Mes revenus ». Si l’argent n’est pas encore arrivé, choisis « À venir » : je l’ajouterai au bon moment.", ["etape", { v: "revenus" }, "Ouvrir mes revenus"]],
  [/matelas|filet de securite|tolerance/, () => "Le matelas, c’est la somme sous laquelle tu ne veux pas finir le mois. Je calcule l’épargne possible au-dessus. 200 € est un bon départ, à toi d’ajuster.", ["etape", { v: "matelas" }, "Régler mon matelas"], "epargne"],
  [/nouveau mois|mois prochain|mois suivant|changer de mois/, () => "Ouvre le calendrier en haut de la page du mois, puis « Préparer le mois suivant ». Tes lignes sont reprises, il ne reste que tes soldes à mettre à jour.", ["historique", {}, "Voir mes mois"]],
  [/sauvegard|nouveau telephone|perdu.*telephone|export/, () => "Dans Plus, touche « Sauvegarder mes données » : tu obtiens un fichier à garder en lieu sûr. « Restaurer » le relit sur un autre téléphone.", ["aller", { v: "plus", racine: 1 }, "Ouvrir Plus"]],
  [/(changer|modifier).*(parcours|mode|formule)/, () => "Dans Plus, touche « Changer de parcours ». Tes chiffres te suivent.", ["aller", { v: "choix" }, "Changer de parcours"]],
];
const DEPART = ["Comment est calculé mon reste de fin de mois ?", "Comment ne plus me faire surprendre par les grosses dépenses ?", "Je suis à découvert tous les mois, par où commencer ?"];
const budget = () => parcours() === "budget";
const HORS = /\b(epargn\w*|placer|placements?|livrets?|bourse|pea|etf|actions?|assurance vie|invest\w*|patrimoine|crypto\w*|bitcoin|scpi|matelas|retraite complementaire|de cote|(moins|reduire|baisser)( mes| d| l)* impots?|declaration|declarer)\b/;
const reste = () => { const m = M(); if (!m?.genere) return null; const b = B(); return { m, b }; };
// Réponses calculées avec les chiffres présents dans le téléphone.
const VIVANTES = [
  [/(combien|quoi).*(reste|restera|rest)|fin (de|du) mois|reste a vivre/, () => { const r = reste(); if (!r) return "Ton mois n’est pas encore généré. Remplis les étapes, touche Générer, et je te donne le chiffre."; const { m, b } = r; return `Fin ${moisNom(m.cle)}, ${b.finApres < 0 ? `il te manquera ${eur(-b.finApres)}` : `il te restera ${eur(b.finApres)}`}. Il te reste ${eur(b.resteBudgets)} de dépenses prévues, soit environ ${eur(parJour(b, m.cle), { rond: true })} par jour.`; }],
  [/(combien).*(epargn|cote|placer)|epargne (possible|conseillee)/, () => { if (parcours() === "budget") return null; const r = reste(); if (!r) return "Génère d’abord ton mois, je calculerai l’épargne possible."; if (r.b.dejaPlace) return r.b.resteAPlacer ? `Tu as déjà placé ${eur(r.b.dejaPlace)} ce mois-ci. Tu peux encore mettre ${eur(r.b.resteAPlacer)} de côté en gardant ton matelas de ${eur(r.b.matelas)}.` : `Tu as déjà placé ${eur(r.b.dejaPlace)} ce mois-ci : c’est le montant conseillé, ou plus. Garde ton matelas de ${eur(r.b.matelas)}.`; return r.b.epargne ? `Ce mois-ci, tu peux mettre ${eur(r.b.epargne)} de côté en gardant ton matelas de ${eur(r.b.matelas)}.` : `Rien ce mois-ci : il te restera ${eur(r.b.finApres)} pour un matelas de ${eur(r.b.matelas)}. On protège d’abord ton matelas.`; }],
  [/(plus gros|trop|depass).*(depense|poste|budget)|ou (va|part).*argent/, () => { const r = reste(); if (!r) return null; const L = [...r.m.depenses].map((d) => ({ d, x: depense(d), t: depense(d) - d.budget })).sort((a, b) => b.t - a.t); const trop = L.filter((l) => l.t > 0); if (trop.length) return `${trop.map((l) => `« ${l.d.nom} » dépasse de ${eur(l.t)}`).join(", ")}. Tu peux baisser un autre poste pour compenser.`; const g = L.sort((a, b) => b.x - a.x)[0]; return g?.x ? `Aucun poste ne dépasse. Le plus gros est « ${g.d.nom} » avec ${eur(g.x)} dépensés sur ${eur(g.d.budget)}.` : "Tu n’as encore noté aucune dépense ce mois-ci."; }],
  [/(vaut|combien|total).*(patrimoine)|patrimoine net/, () => { if (parcours() !== "patrimoine") return null; const s = synthese(E.actifs); return s.brut || s.dette ? `Ton patrimoine net est de ${eur(s.net)} : ${eur(s.brut)} de biens, moins ${eur(s.dette)} de crédits.${s.gain !== null ? ` Ta plus-value connue est de ${eur(s.gain, { signe: true })} (${pct(s.pct, { signe: true })}).` : ""}` : "Tu n’as encore rien ajouté dans l’onglet Patrimoine. Commence par un livret ou un compte."; }],
];
const POLIS = [[/^(bonjour|salut|coucou|hello|bonsoir|hey)\b/, () => `${E.prenom ? `Salut ${E.prenom}` : "Salut"} ! Pose-moi ta question, sur l’appli ou sur ${budget() ? "ton budget" : "l’argent en général"}.`], [/\b(merci|super|genial|top|parfait)\b/, () => "Avec plaisir. Je suis là si tu as une autre question."], [/(qui es tu|t es qui|es tu une? (ia|robot|humain))/, () => "Je suis Pépite, l’assistante de Mon Patrimoine. Je suis une intelligence artificielle, pas une conseillère financière : je t’explique, tu décides."]];

export function repondre(question) {
  const s = sans(question).replace(/\s+/g, " ").trim(), garde = examiner(question);
  if (!garde.ok && garde.regle === "detresse") return { texte: garde.motif };
  if (!garde.ok && garde.gravite >= 2 && !["liens", "donnees", "arnaques"].includes(garde.regle)) return { texte: `Je ne peux pas t’aider là-dessus. Si tu veux parler ${budget() ? "budget" : "budget, épargne ou patrimoine"}, je suis là.` };
  if (s.split(" ").length <= 5) for (const [r, f] of POLIS) if (r.test(s)) return { texte: f() };
  const niveau = { budget: 0, epargne: 1, patrimoine: 2 }[parcours()] ?? 0;
  for (const [r, f, action, requis] of GESTES) if (r.test(s) && (!requis || niveau >= 1)) return { texte: f(), action };
  for (const [r, f] of VIVANTES) if (r.test(s)) { const t = f(); if (t) return { texte: t, perso: true }; }
  // Parcours budget : on ne parle pas de placements, on indique seulement où aller.
  if (budget() && HORS.test(s)) return { texte: "Ton parcours s’occupe seulement du budget du quotidien. Pour aller plus loin, tu peux changer de parcours : tes chiffres te suivent.", action: ["aller", { v: "choix" }, "Voir les parcours"] };
  const taux = /\b(taux|rapporte|plafond|rendement)\b/.test(s) && PLACEMENTS.find((p) => s.includes(sans(p.nom).trim()) || s.includes(p.id.replace(/-/g, " ")));
  if (taux) return { texte: `${taux.nom} : ${taux.taux !== null ? `${pct(taux.taux, { d: 2 })} par an` : taux.fourchette ? `une hypothèse de ${taux.fourchette[0]} à ${pct(taux.fourchette[1])} par an, sans garantie` : "rendement impossible à prévoir"}${taux.plafond ? `, plafond ${eur(taux.plafond * 100, { clair: true })}` : ""}. ${taux.impot}`, source: taux.source };
  if (/(quel|quelle).*(action|crypto|titre|etf).*(achet|prendre)|(dois je|faut il) (achet|vend)|meilleure? (action|crypto)/.test(s)) return { texte: "Je ne dis jamais quoi acheter ou vendre : c’est le métier d’un conseiller agréé, qui connaît toute ta situation. Je peux par contre t’expliquer comment comparer : les frais, le risque, la durée et l’impôt.", suites: ["C’est quoi un ETF ?", "Quel portefeuille choisir ?"] };
  const L = chercher(question);
  if (L.length && (L[0].score > 2.1 || L.length === 1 || L[0].score > L[1].score * 1.15)) return { texte: L[0].r, source: L[0].source, suites: L.slice(1).map((x) => x.q), score: L[0].score };
  if (L.length) return { texte: "Je ne suis pas sûre d’avoir bien compris. Tu voulais dire l’une de ces questions ?", suites: L.map((x) => x.q), score: L[0].score };
  if (/\b(argent|budget|depens\w*|econom\w*|gerer|compte|banque|mois|payer)\b/.test(s)) return { texte: "Je ne suis pas sûre de ce que tu cherches. Voici par où beaucoup de monde commence.", suites: DEPART.filter((q) => FAQ.some((f) => f.q === q && visible(f, parcours()))), score: 0 };
  return { texte: "Là, je sèche. Reformule avec d’autres mots, ou écris à l’équipe : une personne te répondra.", contact: true, score: 0 };
}

// Résumé chiffré, envoyé seulement si la personne l'a autorisé.
export function contexte() {
  const m = M(), L = [`Parcours : ${parcours()}`]; if (m?.genere) { const b = B(); L.push(`Mois : ${m.cle}`, `Reste prévu fin de mois : ${b.finApres / 100} €`, `Revenus : ${b.revenus / 100} €, charges : ${b.charges / 100} €, dépenses prévues : ${b.budgets / 100} €`); if (parcours() !== "budget") L.push(`Matelas : ${b.matelas / 100} €, épargne conseillée : ${b.epargne / 100} €`); }
  if (parcours() === "patrimoine" && E.actifs.length) { const s = synthese(E.actifs); L.push(`Patrimoine net : ${s.net / 100} €`, ...s.parGroupe.map((g) => `${g.id} : ${Math.round(g.part)} %`)); }
  return L.join("\n");
}
export async function demander(question, historique) {
  const r = repondre(question);
  if (!enLigne() || E.reglages.enligne === null || E.reglages.enligne === "non" || r.perso || r.action || (r.score ?? 9) > 3.2) return r;
  try { const x = await appel("POST", "/v1/assistant", { question, historique: historique.slice(-8).map(({ de, texte }) => ({ de, texte })), ...(E.reglages.enligne === "chiffres" ? { contexte: contexte() } : {}) }); return { texte: x.reponse, ia: true }; } catch { return r; }
}

