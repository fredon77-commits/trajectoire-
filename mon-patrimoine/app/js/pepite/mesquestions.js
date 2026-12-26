// Des questions sur ses propres chiffres que les règles générales lisaient à côté : le découvert d'aujourd'hui ou d'avant la paye, le solde d'un jour à venir,
// « si Studio bleu me paye pas », un compte dit par son nom, et la suite d'une question (« et sur le pro ? », « et l'autre ? », « et pour l'essence ? »).
// questionDe(phrase, E, avant) rend { actions } (une lecture, jamais une écriture), { id } (une fiche), ou null si la phrase n'est pas sûre.
//   avant : la dernière lecture faite dans la conversation ({ quoi, nom, sans… }), ou null.
import { parcours, moisReel, auj } from "../etat.js";
import { comptesLus, trouverLignes } from "./actions.js";
import { decaler } from "../calculs/budget.js";
import { montants, reperer, MOIS } from "./nombres.js";
import { jourProchain, decalerJour } from "./periodes.js";
import { nu } from "./mots.js";

const lire = (quoi, args = {}) => ({ actions: [{ nom: "lire", args: { quoi, ...args } }] });
const plat = (x) => nu(x).replace(/['’`-]/g, " ").replace(/[^a-z0-9€ ]+/g, " ").replace(/\s+/g, " ").trim();
const DEMANDE = /\?|\b(?:combien|cb|cmb|conbien|quoi|quel(?:s|le|les)?|est ce qu?e?|esque?|comment|dis moi|suis je|vais je|savoir|calcule\w*|(?:il|elle) y aura|me reste\w*)\b/;

/* --- à découvert --- */
const ROUGE = /\b(?:a|en) decouv?ert?s?\b|\bdecouvert\b|\bdans le (?:rouge|negatif)\b|\ben (?:negatif|rouge)\b|\ba sec\b|\bsous (?:le )?zero\b|\ben dessous de (?:zero|0)\b/;
const ROUGE_AUTRE = /\b(?:frais|agios?|commissions?|interets?|coute\w*|taux|refus\w*|veulent|signer|contrat|autoris\w*|plafond|limite|credit|pret|emprunt\w*|banque|conseill\w*|justificatifs?|procuration|verifi\w*|combien de (?:mois|semaines?|jours?|temps)|combien de temps|au bout de|sans (?:paye|paie|salaire|revenus?|travail|boulot)|quitt\w*|chomage|licenci\w*|depose le bilan|arret\w* de (?:bosser|travailler)|vente|vendre|bourse|actions?|pourquoi|tous les mois|chaque mois|toujours|souvent|en permanence|normal|interdit|loi|marre|peur|honte)\b/;
const PLUS_TARD = /\b(?:vais|(?<!ca )va|vas|allons|serai\w*|sera|serait|finir\w*|finis\w*|fini|fin (?:de|du)|avant|jusqu|risque\w*|bientot|apres|demain|tomber\w*|passer\w*|passe|d ici|le mois prochain|semaine|quand|si)\b/, LA = /\b(?:je (?:suis|sui)|suis je|jsuis|chui|chuis|j suis|on est|est on|nous sommes|sommes nous|(?:mon|le) compte est(?: il)?|mes comptes sont)\b/;
// « Je suis toujours dans le rouge le 25 », « j'arrive pas à finir le mois », « j'ai plus rien à la fin du mois » : ce n'est pas une question de chiffres. Par où commencer ?
const AU_BOUT = "(?:(?:a |en |vers |chaque |la |les |mes |des |le |l )*fins? (?:du |de |des )?mois|avant la fin(?: du mois)?|tous les mois|chaque mois)", TOUJOURS = /\b(?:toujours|tous les mois|chaque mois|tout le temps|en permanence|souvent|a chaque fois|encore et encore|sans arret|constamment)\b/;
const GALERE = [new RegExp(`\\b(?:pas|plus|jamais|mal|peine|galere\\w*) (?:a |pour )?(?:finir|boucler|tenir|terminer|joindre) (?:(?:le|mes|les|mon|nos|mois|du|de|jusqu a la|jusqu au|bout) )*(?:mois|fins? de mois|deux bouts|2 bouts)\\b`), new RegExp(`\\b(?:plus|pas|jamais) (?:rien|un (?:rond|sou|euro|centime)|d argent|de (?:sous|thunes?|fric))\\b.*\\b${AU_BOUT}\\b`), new RegExp(`\\b${AU_BOUT}\\b.*\\b(?:plus|jamais) (?:rien|un (?:rond|sou|euro|centime)|d argent|de (?:sous|thunes?|fric))\\b`), /\bfins? de mois (?:\w+ )?(?:sont |est |c est )?(?:\w+ )?(?:dur\w*|difficiles?|compliquees?|galere)\b/];
const HORS_GALERE = /\b(?:frais|agios?|commissions?|interets?|coute\w*|taux|refus\w*|autoris\w*|credit|pret|emprunt\w*|loyer|manger|enfants?|livret|actions?|bourse|mourir|vivre|suicid\w*|en finir|pourquoi|normal|interdit|combien|peur|honte|vie|continuer|peux plus|craqu\w*|seule?|pleur\w*|deprim\w*|epuise\w*|fatigue\w*|dormir|dors|sert a rien|personne|cache\w*|dettes?|huissiers?)\b/;
const ENCORE = /^(?:est ce que |alors |et )*(?:(?:je|j) (?:suis|en suis) toujours|toujours|suis je toujours) (?:\w+ ){0,3}\w+$/; // « je suis toujours à découvert ? » : encore aujourd'hui ?
export const galere = (phrase, s = plat(phrase)) => s.split(" ").length < 19 && !HORS_GALERE.test(s) && !(/\?\s*$/.test(phrase) && ENCORE.test(s)) && ((ROUGE.test(s) && TOUJOURS.test(s)) || GALERE.some((x) => x.test(s)));
function rouge(s, phrase, M, m, E) {
  if (!ROUGE.test(s) || ROUGE_AUTRE.test(s) || M.length) return null;
  // « comment ne plus être à découvert ? » demande de l'aide, pas un chiffre
  if (/\b(?:comment|cmt)\b|\b(?:que|quoi) faire\b|\bje fais quoi\b|\b(?:eviter|sortir)\b/.test(s)) return s.split(" ").length < 12 && !/\ba sec\b|\b(?:sans|savoir|jusqu\w*|parcours|chemin|choisi)\b/.test(s) && /\b(?:plus|pas|jamais|eviter|sortir|arreter|finir|debarrasser|que faire|quoi faire|fais quoi)\b/.test(s) ? { id: "decouvert-tous-les-mois" } : null;
  if (!DEMANDE.test(phrase.includes("?") ? `${s} ?` : s) && !/\b(?:la|deja)$/.test(s)) return null;
  s = s.replace(/\b(?:savoir|dis moi|dire|dit moi) si\b/g, "est ce que"); const c = compteCite(s, m, E), futur = PLUS_TARD.test(s) || /\bce mois\b/.test(s); if (c) return futur ? lire("compte-fin", { nom: c.id }) : LA.test(s) ? lire("decouvert", { quand: "ici", nom: c.id }) : null;
  return LA.test(s) && !PLUS_TARD.test(s) ? lire("decouvert", { quand: "ici" }) : PLUS_TARD.test(s) || /\bce mois\b/.test(s) ? lire("decouvert") : null;
}

/* --- un compte dit par son nom --- */
const PAS_COMPTE = /^(?:moi|toi|lui|elle|eux|nous|vous|quoi|combien|personne|compte|comptes|mon|ma|mes|le|la|les|livret|banque|application|appli|telephone|mois|an|annee|semaine|reste|total|tout|terrain|ligne|coup)$/;
const LIEN = /^(?:sur|du|de|au|pour|dans|et)$/, VIDE = /^(?:le|la|l|mon|ma|notre|nos|mes|compte|de|du|d|sur)$/;
/** Le compte cité après « sur », « du », « de », avec ou sans le mot « compte ». Un seul, et seulement s'il y en a plusieurs. */
function compteCite(s, m, E) {
  if (m.comptes.length < 2) return null;
  const W = s.split(" "); for (let i = 0; i < W.length - 1; i++) {
    if (!LIEN.test(W[i])) continue; let d = i + 1; while (d < W.length - 1 && VIDE.test(W[d])) d++;
    for (let n = Math.min(3, W.length - d); n > 0; n--) { const nom = W.slice(d, d + n).join(" "); if (PAS_COMPTE.test(nom) || /^\d+$/.test(nom) || trouverLignes(nom, m, ["depenses", "charges", "revenus"]).some((y) => y.sur)) continue; const L = comptesLus(nom, m, E); if (L.length === 1) return L[0]; }
  }
  return null;
}
const FIN = /\bfin (?:de |du )?(?:mois|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b|\brestera\w*\b|\bil y aura\b|\by aura\b|\bj aurai\w*\b|\ba la fin\b/;
const EST_A = /^(?:et |mais |alors )?(?:le |mon |notre )?compte ((?!est\b)[a-z0-9 ]{2,30}?) (?:il |y )?(?:est|en est|a|reste)(?: il)?(?: a)? (?:combien|cb|cmb)\b/;
function parCompte(s, m, E, avant) {
  const nomme = m.comptes.length > 1 && !/\b(?:sera\w*|fin|avant|apres|le \d+)\b/.test(s) && EST_A.exec(s); if (nomme) { const L = comptesLus(nomme[1], m, E); if (L.length === 1) return lire("soldes", { nom: L[0].id }); } // « le compte locatif est à combien ? »
  const suite = /^(?:et |mais |alors )/.test(s) && s.split(" ").length <= 7, autre = /^(?:et |mais |alors )+(?:pour |sur |de |dans )?(?:l |mon |le )?(?:autre|deuxieme|second)(?: compte)?(?: alors)?$/.test(s);
  if (autre && avant) { const id = avant.compte || comptesLus(avant.nom || "", m, E)[0]?.id; if (!id || m.comptes.length < 2) return null; const L = m.comptes.filter((c) => c.id !== id); return reprendre(avant, L.length === 1 ? L[0] : null); }
  const c = compteCite(s, m, E); if (!c) return null;
  if (/\b(?:charges?|prelevements?|factures?|abonnements?)\b/.test(s) && /\b(?:combien|cb|total|quel(?:s|le|les)?|mes|liste)\b/.test(s) && !/\b(?:pay\w*|passe\w*|reste\w*|quand)\b/.test(s)) return lire("charges", { compte: c.id });
  if (suite && avant && !/\b(?:combien|cb|vire\w*|transf\w*|mets?|passe)\b/.test(s)) return reprendre(avant, c);
  if (suite && !avant && /^(?:et |mais |alors )+(?:sur|pour|dans) /.test(s)) return lire("soldes", { nom: c.id });
  if (/\b(?:reste\w*|il y aura|y aura|j aurai\w*)\b/.test(s) && /\b(?:combien|cb|cmb|quoi)\b/.test(s) && !/\b(?:depens\w*|budget|payer|charges?)\b/.test(s)) return FIN.test(s) ? lire("compte-fin", { nom: c.id }) : lire("soldes", { nom: c.id });
  if (/\b(?:il y a|y a|j ai|ai je|j avais|solde)\b/.test(s) && /\b(?:combien|cb|cmb|conbien|quel(?:s|le|les)?|solde)\b/.test(s) && !/\b(?:depens\w*|mis|mise|cote|epargn\w*|vire\w*|virements?|recu\w*|gagn\w*|pay\w*|retire\w*|charges?|prevu\w*|budget|achete|vendu|hier|avant)\b/.test(s)) return lire("soldes", { nom: c.id });
  return null;
}
/** La même question, sur un autre compte. c absent : sur tous. */
const reprendre = (avant, c) => { const nom = c ? { nom: c.id } : {}; return avant.quoi === "charges" ? lire("charges", c ? { compte: c.id } : {}) : ["soldes", "solde-jour"].includes(avant.quoi) ? lire(avant.quoi, { ...(avant.jour ? { jour: avant.jour, cle: avant.cle } : {}), ...nom }) : lire("compte-fin", nom); };

/* --- le solde d'un jour à venir --- */
function jourDit(phrase, s, m) {
  const J = reperer(phrase).filter((x) => x.type === "jour"), dem = /\b(?:apres demain)\b/.test(s) ? 2 : /\b(?:demain|dem1|2m1)\b/.test(s) ? 1 : 0, proche = !J.length && !dem ? jourProchain(phrase, auj()) : null, date = dem ? decalerJour(auj(), dem) : proche; if (date) return { jour: +date.slice(8), cle: date.slice(0, 7) };
  if (J.length !== 1 || J[0].annee) return null; const { jour, mois } = J[0], ce = moisReel(); if (!jour) return null;
  if (mois) { const a = +ce.slice(0, 4), cle = `${mois < +ce.slice(5) ? a + 1 : a}-${String(mois).padStart(2, "0")}`; return { jour, cle }; }
  return { jour, cle: m.cle > ce ? m.cle : jour >= +auj().slice(8) ? ce : decaler(ce, 1) };
}
const ARGENT_LA = /\b(?:sur (?:(?:mon|le|mes|notre|nos|les) )?comptes?|en banque|soldes?|j aurai\w*|on aura\w*|aurai je|aura t on|il y aura|y aura|il (?:me |nous )?restera\w*|il (?:me |nous )?reste|je serai\w* a combien|comptes? (?:sera|serait|seront|va etre|vont etre))\b/;
function soldeA(phrase, s, m, avant, E) {
  if (/^(?:et |bon |alors )*(?:(?:il me reste |il y a |j ai |on a )?(?:combien|cb|cmb)|quoi) ?(?:d argent |de sous )?(?:j ai |on a |il y a |y a |il me reste |ai je |a t on )?(?:d argent |de sous )?(?:la |encore )?(?:en banque|a la banque|sur mes comptes|sur (?:mon|le) compte)(?: (?:la|aujourd hui|en ce moment|maintenant|en tout|ce soir|actuellement|tout de suite))?$/.test(s) && !/\breste\b(?!.*\b(?:la|aujourd hui|en ce moment|maintenant|ce soir|actuellement|tout de suite)$)/.test(s)) return lire("soldes");
  const suite = avant && ["soldes", "solde-jour"].includes(avant.quoi) && /^(?:et|puis|alors)\b/.test(s) && s.split(" ").length <= 6;
  if (!suite && !(ARGENT_LA.test(s) && /\b(?:combien|cb|cmb|conbien|quel(?:s|le|les)?|quoi|soldes? prevu)\b/.test(s))) return null;
  if (/\b(?:jusqu\w*|avant|d ici|depuis|hier|dernier|depens\w*|depasse\w*|livret|pea|epargne|de cote|depenser|paye\w*|payer|tombe\w*|arrive\w*|preleve\w*|si|sans|par jour|loyer|charges?)\b/.test(s)) return null;
  const j = jourDit(phrase, s, m); if (!j) return null; const la = `${j.cle}-${String(j.jour).padStart(2, "0")}`; if (la === auj() && !suite) return lire("soldes"); if (la <= auj()) return null; const c = compteCite(s, m, E);
  // « il me restera combien le 31 ? » : la fin du mois, c’est le reste, pas un solde
  if (!suite && /\breste/.test(s) && !/\b(?:comptes?|soldes?|banque)\b/.test(s) && j.jour >= new Date(+j.cle.slice(0, 4), +j.cle.slice(5), 0).getDate() - 1) return null; return lire("solde-jour", { ...j, ...(c ? { nom: c.id } : suite && avant.nom ? { nom: avant.nom } : {}) });
}

/* --- « il me reste combien si Studio bleu paye pas ? » --- */
const FAIRE = "(?:me |m |nous )?(?:pay\\w*|paie\\w*|regle\\w*|vers\\w*|rembours\\w*|arriv\\w*|tomb\\w*|vient|viennent|vienne|donn\\w*|envoi\\w*|pass\\w*|rentr\\w*|honor\\w*|vire\\w*|fait|est)", NON = "(?:pas|jamais|rien|plus)", RETARD = "(?:en retard|plus tard|trop tard|apres|(?:que |qu )?(?:le mois prochain|en (?:" + MOIS.join("|") + ")))";
const PAS_LA = `(?:jamais )?(?:(?:le|la|les|l|mon|ma|mes) )?(.+?) (?:n |ne )?${FAIRE}(?: (?:toujours|encore|finalement|du tout|recue?|payee?|arrivee?|tombee?|versee?))? (?:${NON}|${RETARD})\\b`, SI = new RegExp(`\\bsi ${PAS_LA}`), NU = new RegExp(`^${PAS_LA}`), OU_SANS = /\b(?:sans|ni) (?:compter )?(?:(?:le|la|les|l|mon|ma|mes) )?(.+?)(?: non plus)?(?: (?:il|je|on|ca|combien)\b.*)?$/, NON_PLUS = /^(?:et |mais |alors )*(?:si )?(?:(?:le|la|les|l|mon|ma|mes) )?(.+?) (?:non plus|pareil|aussi (?:pas|non)|(?:ne )?(?:paye|paie|arrive|tombe|vient) pas non plus)$/;
const nets = (x) => x.replace(/\b(?:la|les|l|le)? ?(?:factures?|virements?|paiements?|argent|sous) (?:de |du |d )(?=\w)/g, "").replace(/\b(?:non plus|ne|n)\b/g, " ").replace(/\s+/g, " ").trim();
function sans(phrase, s, m, avant) {
  const revenu = (x) => { const L = x && [x, nets(x)].map((n) => trouverLignes(n, m, ["revenus"])).find((T) => T.length); return L?.length === 1 ? L[0].x.nom : null; };
  const deja = avant?.quoi === "reste" && avant.sans ? [].concat(avant.sans) : [], suite = deja.length || avant?.quoi === "reste" || avant?.quoi === "compte-fin", plus = suite && (NON_PLUS.exec(s) || /^(?:et |mais |alors )/.test(s) && OU_SANS.exec(s)), n1 = plus && revenu(plus[1]); if (n1) return lire("reste", { sans: deja.includes(n1) ? deja : [...deja, n1] });
  const dite = SI.exec(s), x = dite || NU.exec(s); if (!x || x[1].split(" ").length > (dite ? 6 : 4) || (!dite && !/\breste\w*\b/.test(s)) || !(/\?/.test(phrase) || /\b(?:reste\w*|combien|cb|j aurai\w*|je (?:finis|fais)|ca (?:donne|fait|passe))\b/.test(s))) return null; if (/\b(?:je|on|tu)$/.test(x[1]) || /\b(?:que faire|quoi faire|recours|relance\w*|loi|droit|je fais quoi)\b/.test(s)) return null;
  const n = revenu(x[1]); return n ? lire("reste", { sans: suite && /^(?:et|mais) /.test(s) && deja.length && !deja.includes(n) && /\bnon plus\b/.test(s) ? [...deja, n] : n }) : null;
}

/* --- « et pour l'essence ? », après « combien il me reste pour les courses » --- */
function posteSuivant(s, m, avant) {
  if (!avant || !(avant.quoi === "reste" || (avant.quoi === "depense" && avant.nom))) return null; const x = /^(?:et |mais |alors )+(?:pour |en |dans |sur |cote |au niveau )*(?:(?:de|du|des|d|le|la|les|l|mon|ma|mes) )*([a-z][a-z ]{1,24}?)(?: alors| du coup)?$/.exec(s); if (!x || x[1].split(" ").length > 3 || /^(?:autres?|reste|tout)$/.test(x[1])) return null;
  const L = trouverLignes(x[1], m, ["depenses"]), S = L.filter((y) => y.sur), y = S.length === 1 ? S[0] : L.length === 1 ? L[0] : null; return y ? lire("depense", { nom: y.x.nom }) : null;
}

/* --- combien mettre de côté, tout de suite --- */
const COTE = /\b(?:mettre|metre|mets|placer|epargner|economiser|garder|verser)\b.*\b(?:de cote|cote|livrets?)\b|\bepargner\b|\bmettre a l abri\b/, PEUT = /\b(?:je|on|jpeux|j) ?(?:peux|peut|peu|pourrais|pourrait|pourrai)\b|\b(?:puis|pourrais) je\b|\bpeut on\b|\bpossible\b/;
const FAIT = /\b(?:j ai|on a|jai|ai je|a t on)(?: deja)? (?:(?:combien|cb|quoi) )?(?:mis|mit|mi|epargne|economise|garde)\b/, QUAND_AUTRE = /\b(?:jusqu\w*|tout ce|rassembl\w*|annee|an|depuis|hier|dernier|derniere|semaine|livrets?|pea|compte|enfants?|decembre|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre)\b/;
function cote(s, M, m) {
  if (m.gel > 0 && parcours() !== "budget" && !M.length && /^(?:et )?(?:(?:combien|cb) (?:j ai|on a|d argent j ai|de) |j ai (?:combien de |combien d |combien )?)(?:epargne )?gele\w*/.test(s)) return lire("epargne");
  if (parcours() !== "budget" && !M.length && FAIT.test(s) && /\b(?:combien|cb|cmb|quoi)\b/.test(s) && (/\bcotes?\b/.test(s) || /\b(?:epargne|economise)\b/.test(s)) && !QUAND_AUTRE.test(s)) return lire("epargne", { fait: true });
  if (parcours() === "budget" || !COTE.test(s) || !PEUT.test(s) || /\b(?:ou|comment|pourquoi|si|apres|quand|chaque|tous les|par (?:mois|an|semaine|jour)|retirer|reprendre|sortir|vendre|acheter|en moyenne|l an|annee|enfants?|fils|fille|projet|vacances|noel|pour (?:un|une|le|la|les|mon|ma|mes)|pea|cto|per|bourse|actions?|etf|cryptos?|bitcoin|or|assurance|scpi|livret (?:a|jeune|bleu)|un livret|ldds?|lep|pel|cel|max\w*|plafond)\b/.test(s)) return null;
  if (M.length > 1 || (M.length && !(M[0].centimes > 0))) return null; if (M.length) return lire("epargne", { voulu: M[0].centimes });
  return /\b(?:combien|cb|cmb|conbien|quoi|quelle somme|quel montant)\b/.test(s) ? lire("epargne") : null;
}

export function questionDe(phrase, E, avant = null) {
  const m = E.mois[E.courant]; if (!m) return null; const s = plat(phrase); if (!s || s.split(" ").length > 22) return null; const M = montants(phrase);
  const r = rouge(s, phrase, M, m, E); if (r) return r;
  if (M.length) return cote(s, M, m);
  if (!DEMANDE.test(phrase.includes("?") ? `${s} ?` : s) && !(avant && /^(?:et|mais|alors) /.test(s))) return null;
  return sans(phrase, s, m, avant) || soldeA(phrase, s, m, avant, E) || parCompte(s, m, E, avant) || posteSuivant(s, m, avant) || cote(s, M, m);
}
