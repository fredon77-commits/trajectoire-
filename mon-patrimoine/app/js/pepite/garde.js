// La dernière garde avant d'écrire : ce que la phrase disait et que le plan a oublié, et l'argent reçu qui effacerait celui d'avant.
//
// oublie(phrase, p, E)   le morceau de phrase que rien ne porte : une somme, ou un verbe resté seul avec son nom. "" si tout y est.
// rentree(p, phrase, E)  un revenu reçu s'ajoute. Il ne remplace celui qui est déjà arrivé que si la personne le corrige. null, { actions } ou { question }.
// propreAuxYeux(texte)   aucun code interne ne sort jamais à l'écran.
import { reperer, sans } from "./nombres.js";
import { nu } from "./mots.js";
import { ACTIONS, trouverLignes } from "./actions.js";
import { memePaye } from "./paye.js";
import { estPassee } from "../calculs/budget.js";
import { eur } from "../ui.js";

const LIT = new Set(["lire", "ouvrir"]), ecrit = (a) => !!ACTIONS[a?.nom] && !LIT.has(ACTIONS[a.nom].risque) && !/^(?:annuler|impossible|simuler|aller)$/.test(a.nom);
const nombres = (x, R = []) => { if (typeof x === "number") R.push(Math.abs(x)); else if (x && typeof x === "object") Object.values(x).forEach((y) => nombres(y, R)); return R; };
const FAIT = /\b(?:arrive\w*|tombee?s?|recue?s?|passee?s?|partie?s?|preleve\w*|versee?s?|viree?s?|payee?s?|regle\w*|touchee?s?|encaisse\w*)\b/;
/** Une somme de la phrase que ni les actions ni les choix ne portent. */
export const perdu = (phrase, p) => { const N = new Set(nombres([(p.actions || []).map((a) => a.args), (p.question?.choix || []).map((c) => (c.suite || []).map((a) => a.args))])); return reperer(String(phrase)).some((x) => x.type === "montant" && !N.has(x.centimes)); };
/** Une somme qui ne sert à rien se cite. Un petit nombre sans « € » compte autre chose que de l'argent (« 2 baguettes ») : il ne bloque pas. */
export function oublie(phrase, p, E) {
  const agit = (p.actions || []).filter(ecrit); if (!agit.length || p.reste) return ""; const t = String(phrase ?? ""), m = E.mois[E.courant], N = new Set(nombres([agit.map((a) => a.args), (p.question?.choix || []).map((c) => (c.suite || []).map((a) => a.args))])), S = reperer(t).filter((x) => x.type === "montant");
  for (const { nom: acte, args: x = {} } of agit) for (const l of [...(m ? [...m.charges, ...m.revenus, ...m.depenses, ...(acte === "versement-cocher" ? m.plan?.lignes || [] : [])] : []), ...(E.actifs || [])]) if (l.id === x.id || (x.nom && nu(l.nom || "") === nu(String(x.nom)))) nombres([l.montant, l.budget, l.valeur, l.quantite, l.prix]).forEach((v) => N.add(v)); // la somme d'avant, redite : « loyer 600 payé »
  const AVANT = /(?:au lieu|a la place|plutot que|et non|et pas|pas|contre|avant c etait|etait|(?:comptes?|cartes?|cb)(?: courants?| joints?| bleue| n| numero)*)(?: de| des| les| d)*$/, dit = (v) => N.has(v) || N.has(v / 100) || N.has(v * 100), libres = S.filter((x) => !dit(x.centimes) && !(x.autre && dit(x.autre)) && (x.devise || x.centimes > 3100) && !AVANT.test(nu(t.slice(0, x.debut)))); if (!libres.length && !FAIT.test(sans(t))) return "";
  const V = S.map((x) => x.centimes), calcule = (v) => V.some((w) => dit(v + w) || dit(Math.abs(v - w)) || dit((v * w) / 100) || dit((v * 100) / w)) || dit(V.reduce((a, b) => a + b, 0)) || [2, 3, 4, 12, 52].some((k) => dit(v * k) || dit(Math.round(v / k)));
  const bout = (d, f) => { const a = Math.max(...[",", ";", ".  ", "\n", " et ", " puis ", " mais "].map((s) => { const i = t.lastIndexOf(s, d - 1); return i < 0 ? 0 : i + s.length; })), z = [",", ";", "\n", " et ", " puis ", " mais "].map((s) => t.indexOf(s, f)).filter((i) => i >= 0); return t.slice(a, z.length ? Math.min(...z) : t.length).trim(); };
  const sommes = libres.filter((x) => !calcule(x.centimes)).map((x) => bout(x.debut, x.fin)).filter((b) => !nu(b).split(" ").some((w) => w.length > 4 && nu(p.apres || "").includes(w))); if (sommes.length) return [...new Set(sommes)].join(", ");
  // « Salaire arrivé et 2000 sur le LEP » : une ligne à elle, un verbe, et rien dans le plan n'en parle.
  if (!m || agit.some((a) => /^lignes-passees$|^mois-|^etape-/.test(a.nom))) return ""; const B = t.split(/[,;\n]|\s(?:et|puis|mais)\s/).map((x) => x.trim()).filter(Boolean); if (B.length < 2) return "";
  const cites = nu(JSON.stringify([agit, (p.question?.choix || []).map((c) => c.suite)])), seuls = B.filter((b) => { const x = /^(?:(?:le|la|les|l|mon|ma|mes) )?([a-z][a-z ]*?) (?:(?:est|sont|a|ont|ete|deja|aussi|bien) )*(?:arrive\w*|tombee?s?|recue?s?|passee?s?|partie?s?|preleve\w*|versee?s?)$/.exec(nu(b)), L = x && trouverLignes(x[1], m, ["charges", "revenus"]).filter((y) => y.sur); return L?.length === 1 && !cites.includes(nu(L[0].x.id)) && !cites.includes(nu(L[0].x.nom)) && !cites.includes(x[1]); }); return seuls.join(", ");
}

// --- l'argent reçu ----------------------------------------------------------------------------------------------------------------------------
const CORRIGE = /\b(?:corrig\w*|rectif\w*|remplac\w*|modifi\w*|chang\w*|en fait|au lieu|plutot|erreur|tromp\w*|pas \d|non|exactement|finalement|pardon)\b/, ENCORE = /\b(?:encore|autre|nouvel\w*|deuxieme|second\w*|troisieme|2e(?:me)?|3e(?:me)?|aussi|de plus|en plus|re ?(?:recu|touche))\b/, RANG = ["Deuxième", "Troisième", "Quatrième", "Cinquième"];
const ARRIVE = /\b(?:recue?s?|recevoir|touch\w*|encaiss\w*|arriv\w*|tomb\w*|verse\w*|viree?s?|vire|eue?s?|percu\w*|gagne\w*|rentree?s?|credite\w*|(?:m|nous) a (?:paye|donne|file|envoye|regle)\w*)\b/;
const estPaye = (nom) => /\b(?:payes?|paies?|salaires?)\b/.test(nu(nom)), PLEIN = /\b(?:payes?|paies?|salaires?|caf|allocations?|pensions?|bourse|retraite|rsa|apl|chomage|are|aah|interim)\b/;
export function rentree(p, phrase, E) {
  const m = E.mois[E.courant]; if (!m?.genere || p.question || !p.actions?.length) return null; const s = sans(phrase).replace(/[^a-z0-9]+/g, " "); if (!ARRIVE.test(s)) return null; let bouge = false, question = null;
  const actions = p.actions.flatMap((a) => {
    const x = a.args || {}; if (a.nom !== "ligne-mettre" || x.liste !== "revenus" || x.nouveau || x.corrige || x.plus || x.mois || !(x.montant > 0) || !(x.passee === true || x.recu)) return [a];
    const L = (x.id ? m.revenus.filter((y) => y.id === x.id) : trouverLignes(x.nom || "", m, ["revenus"]).filter((y) => y.sur).map((y) => y.x)), attend = L.filter((y) => !estPassee(y)), l = attend[0] || L[0]; if (!l) return [a];
    if (attend.length === 1) { // elle attendait plus : ce qui est arrivé se retire de ce qui est prévu. Une paye ou une aide arrive en entier, et à un dixième près c'est le tout.
      if (!PLEIN.test(nu(l.nom)) && x.montant < l.montant * 0.9 && !/\b(?:en tout|total|seulement|au lieu|a la place|(?:et|mais) (?:non )?pas)\b/.test(s)) { bouge = true; return [{ nom: "revenu-partie", args: { id: l.id, nom: l.nom, montant: x.montant, ...(x.compte ? { compte: x.compte } : {}) } }]; } return x.id ? [a] : [((bouge = true), { ...a, args: { ...x, id: l.id } })];
    }
    if (L.length !== 1 || l.montant === x.montant && !ENCORE.test(s) || CORRIGE.test(s)) return [a]; bouge = true; const deja = memePaye("paye", m.revenus.map((y) => ({ l: "revenus", x: y }))).length, neuve = { nom: "ligne-mettre", args: { liste: "revenus", nom: estPaye(l.nom) ? `${RANG[Math.min(deja, 4) - 1] || "Autre"} paye` : l.nom, montant: x.montant, passee: true, nouveau: true, libre: true, unefois: true, compte: x.compte || l.compte } };
    if (!estPaye(l.nom) || ENCORE.test(s) || /\bmission\b/.test(s)) return [neuve];
    question = { texte: `« ${l.nom} », ${eur(l.montant)}, est déjà noté comme arrivé. ${eur(x.montant)}, c’est une deuxième paye, ou tu corriges la première ?`, choix: [{ texte: "Une deuxième paye", k: neuve }, { texte: "Je corrige la première", k: { ...a, args: { ...x, id: l.id, corrige: true } } }], a }; return [a];
  });
  if (question) { const { a, ...q } = question; return { question: { texte: q.texte, attend: null, choix: q.choix.map((c) => ({ texte: c.texte, actions: actions.map((b) => (b === a ? c.k : b)) })) } }; } return bouge ? { actions } : null;
}

// --- le texte rendu ---------------------------------------------------------------------------------------------------------------------------
// Les lecteurs mettent les sommes et les noms à l'abri derrière des codes (« xm0x », « xn1x », « qzwboulanger »). Aucun ne doit sortir.
const CODE = /\bx[a-z]\d+x\b|\bqzw?[a-z]+\b|#\d+#|@\d+@|\bundefined\b|\bNaN\b|\[object \w+\]/;
export const aUnCode = (x) => typeof x === "string" && CODE.test(x);
