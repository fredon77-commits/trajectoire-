// Ce qu'elle possède, dit avec sa valeur : « ma voiture vaut 8500 », « j'ai 300 euros de bitcoin », « pel 12000 », « 900 de participation sur mon PEE ». Des lectures étroites, comme cible.js.
//
// possede(r, E) -> null ou un morceau de plan. r : la phrase déjà réduite par recit.js.
import { nu } from "./mots.js";
import { trouverActifs } from "./actions.js";
import { courtier } from "./titre.js";
import { reduire } from "./recit.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { eur } from "../ui.js";
import { classeDe } from "../calculs/patrimoine.js";

const A = (nom, args) => ({ nom, args }), euros = "(?: ?euros?)?", cap = (s) => s[0].toUpperCase() + s.slice(1);
const DET = "(?:(?:mon|ma|mes|notre|nos|le|la|les|l|un|une|des|du|de|d|vieux|vieil|vieille|petite?|ancien|ancienne|belle|beau|grande?) )*", AI = "(?:(?:et|alors|aussi|bon|donc|oui) )*(?:(?:j ai|on a|je possede|on possede|nous avons|j ai aussi|on a aussi) )?";
// Ce que ça vaut : le mot, sa famille, et le nom affiché quand le mot est familier.
const BIENS = [
  ["voiture", "voitures?|bagnole|caisse|auto|vehicule|citadine|utilitaire", "Voiture"], ["moto", "motos?|scooters?|velos?(?: electriques?)?|quad"], ["bateau", "bateau|voilier|camping car|caravane|van"], ["materiel", "tracteurs?|remorques?|moissonneuse|machines? agricoles?|outillage|materiel(?: agricole| professionnel)?"],
  ["foret", "terres?(?: agricoles?)?|vignes?|forets?|bois|parcelles?"], ["terrain", "terrains?"], ["bijoux", "bijoux|bague|collier"], ["montre", "montres?"], ["art", "tableaux?|sculptures?"], ["meubles", "meubles|antiquites"], ["musique", "piano|guitare|violon|batterie"],
  ["locatif", "(?:maison|appart|appartement|studio)s? (?:en location|que (?:je|j|on) (?:loue|louons|mets en location)|loue|locatif)", (s) => `${/^maison/.test(s) ? "Maison" : /^studio/.test(s) ? "Studio" : "Appartement"} en location`], ["residence", "maison|appart|appartement", (s) => (/^maison/.test(s) ? "Maison" : "Appartement")],
];
const NOM = BIENS.map(([, r]) => r).join("|"), MOITIE = "(?:(?:et|mais) )?(?:(?:j en|je n en|on en|je|j|on|il|elle|m en) )?(?:(?:ai|a|possede|possedons|suis|est|appartient|proprietaire|a moi|que|seulement|juste|n|en|de) )*(?:pour )?(?:la )?moitie(?: (?:est a moi|a moi|seulement|m appartient))?";
const VAUT = new RegExp(`^${AI}(la moitie )?${DET}(?:#(\\d+)# hectares?(?: ${DET}(terres?|vignes?|forets?|bois))?|(${NOM}))(?: (?:de )?#\\d+# (?:m #\\d+#|m2|metres?(?: carres?)?))? (?:(?:et|qui|ca|elle|il|elles|ils|environ|a peu pres|aujourd hui) )*(?:vaut|valent|vaux|vau|vaudrait|est estimee? a|sont estimee?s? a|cote|a une valeur de)(?: (?:dans les|environ|a peu pres|autour de|encore|bien|maintenant|aujourd hui))* #(\\d+)#(?: ?euros?| balles)?(?: ${MOITIE})?$`);
const PRIX = new RegExp(`^(?:(?:et|alors|aussi) )*(?:j ai|on a|je possede|j ai aussi) ${DET}(${NOM}) (?:a|estimee? a|d une valeur de) #0#${euros}$`);
function biens(r) {
  let { t, S, dire } = /\b[24] ?cv\b/i.test(r.p) ? reduire(r.p.replace(/\b[24] ?cv\b/i, "voiture")) || r : r;
  t = t.replace(/ ,(?= |$)/g, ""); const y = PRIX.exec(t), x = y ? null : VAUT.exec(t); if (!x && !y) return null; const v = S[y ? 0 : +x[5]], moitie = !y && /\bmoitie\b/.test(t); if (!v || v.moins || v.autre || v.centimes < 5000 || (/\bmoitie\b/.test(t) && y)) return null;
  const mot = y ? y[1] : x[4] || x[3] || "terre", [classe, , nom] = BIENS.find(([, r]) => new RegExp(`^(?:${r})$`).test(mot)), accent = (s) => cap(dire(s).toLowerCase()), titre = x?.[2] ? `${/#/.test(x[2]) ? "" : (S[+x[2]].centimes / 100).toLocaleString("fr-FR")} hectares de ${dire(mot).toLowerCase()}` : typeof nom === "function" ? nom(mot) : nom || accent(mot);
  if ((classe === "residence" && !moitie) || (classe === "locatif" && y)) return null; /* « un studio que je loue à 420 » : c’est un loyer */ const montant = moitie ? Math.round(v.centimes / 2) : v.centimes;
  return { actions: [A("actif-mettre", { classe, nom: titre, montant })], ...(moitie ? { apres: `Je compte ta moitié : ${eur(montant)} sur ${eur(v.centimes)}.` } : {}) };
}

// « J'ai 300 euros de bitcoin sur binance », « bitcoin 300 et ethereum 200 » : ce qu'elle a. Rien à demander sur une vente.
const PIECE = "(bitcoins?|btc|ethereum|ether|eth)", OU = "(?: (?:sur|chez|dans) (?:(?:mon|ma|le|la|un|compte|appli) )*[a-z][a-z .]{2,18})?", AVANT = "(?:(?:pour|environ|un peu de|un peu d|du|de l|de|d|en tout|a peu pres|mon|mes|en|l) )*";
const CRYPTO = [new RegExp(`^${AVANT}#(\\d+)#${euros} (?:de |d |en |du )${PIECE}${OU}$`), new RegExp(`^${AVANT}${PIECE} (?:pour )?#(\\d+)#${euros}${OU}$`)];
function cryptos({ t, S, p }, E) {
  if (/\?/.test(t)) return null; const eu = /^(?:(?:et|alors|oui|aussi|non|n importe quoi|,) )*(?:j ai|on a|je possede|on possede|je detiens|j ai aussi|il y a)(?: (?:que|seulement|juste))? /.exec(t), R = [], B = t.slice(eu ? eu[0].length : 0).replace(/ ,(?= (?:sur|chez|dans) )/g, "").replace(/(?: ,)+$/, "").split(/ (?:,|et|puis|plus)(?: et)? /); if (B.length > 3) return null;
  for (const b of B) { const a = CRYPTO[0].exec(b), z = a ? null : CRYPTO[1].exec(b), s = a ? S[+a[1]] : z && S[+z[2]]; if (!s || s.moins || s.autre || (!eu && !a && B.length === 1) || (!s.devise && (s.centimes < 10000 || s.centimes > 3000000))) return null; const btc = /^b/.test(a ? a[2] : z[1]), nom = btc ? "Bitcoin" : "Ethereum"; if (R.some((r) => r.args.nom === nom)) return null; R.push(A("actif-mettre", { classe: btc ? "bitcoin" : "ethereum", nom, montant: s.centimes })); }
  const chez = courtier(nu(p), false); if (chez?.nom && R.length === 1) R[0].args.plateforme = chez.nom; return R.some((r) => trouverActifs(r.args, E).length) ? null : { actions: R }; // déjà dans son patrimoine : les autres lecteurs savent si c'est un achat ou un total
}

// « PEL 12000 », « mon livret A 3200 », « j'ai un LEP avec 7600 dessus » : un livret qu'elle n'a pas encore noté.
const LIVRETS = [["livret-a", "livret a", "Livret A"], ["livret-jeune", "livret jeune", "Livret Jeune"], ["ldds", "ldds?", "LDDS"], ["lep", "lep", "LEP"], ["pel", "pel", "PEL"], ["cel", "cel", "CEL"]];
const LIVRET = new RegExp(`^${AI}(?:sur )?${DET}(${LIVRETS.map(([, r]) => r).join("|")})(?: (?:,|avec|est a|a|de|c est|il y a|contient|vaut|j ai|dessus|environ))*(?: #0#${euros}(?: (?:dessus|dedans|aujourd hui|environ))*)?$`);
function livrets({ t, S }, E) {
  const x = S.length < 2 && LIVRET.exec(t.replace(/(?: ,)+$/, "")); if (!x || (!S.length && !/^(?:j ai (?:un|mon) |mon |un )/.test(t)) || S[0]?.moins || S[0]?.autre) return null; const [classe, , nom] = LIVRETS.find(([, r]) => new RegExp(`^(?:${r})$`).test(x[1]));
  return trouverActifs({ nom }, E).length ? null : { actions: [A("actif-mettre", { classe, nom, ...(S.length ? { montant: S[0].centimes } : {}) })] };
}

// « 900 de participation sur mon PEE » : son employeur l'a versé, ça s'ajoute et rien ne sort de ses comptes.
function participation({ t, S }, E) {
  if (S.length !== 1 || S[0].moins || S[0].autre || !/\b(?:participation|interessement|abondement)\b|\bversee?s?\b.*\bpar (?:l |mon |ma |la )?(?:entreprise|employeur|boite|patron|societe)\b|\bmon (?:entreprise|employeur|patron) (?:m )?a verse\b/.test(t) || /\?|\bsi\b|\bcombien\b|\bimpots?\b|\b(?:debloqu|retir|sorti)/.test(t)) return null; const e = /\b(pee|per collectif|perco|percol|peg)\b|\bepargne salariale\b/.exec(t), L = e ? trouverActifs({ nom: e[1] || "pee" }, E) : [];
  return L.length === 1 ? { actions: [A("actif-mouvement", { id: L[0].id, nom: L[0].nom, montant: S[0].centimes, sens: "achat", argent: "rien" })] } : null;
}

// « Combien rapportent 5000 euros sur un livret A ? » : le calcul, au taux garanti d'aujourd'hui.
function rapporte({ t, S }) {
  if (S.length !== 1 || S[0].moins || !/\b(?:rapport\w*|gagne\w*|interets?)\b/.test(t) || !/\b(?:combien|cb|quoi)\b/.test(t) || /\b(?:mois|ans?|annees?|semaine|jour)\b/.test(t)) return null; const L = LIVRETS.filter(([, r]) => new RegExp(`\\b(?:${r})\\b`).test(t)), x = L.length === 1 && PLACEMENTS.find((y) => y.id === L[0][0]); if (!x || !(x.taux > 0) || x.estime) return null;
  const an = Math.round((S[0].centimes * x.taux) / 100), trop = x.plafond && S[0].centimes > x.plafond * 100; return { reponse: { texte: `${eur(S[0].centimes)} sur un ${x.nom} pendant un an, à ${x.taux.toLocaleString("fr-FR")} %, ça fait ${eur(an)} d’intérêts${/^Aucun impôt/.test(x.impot) ? ", sans impôt" : ", avant impôt"}. Le taux peut changer en cours d’année.${trop ? ` Et son plafond de versements est à ${eur(x.plafond * 100)}.` : ""}` } };
}
// « Combien je dois à mes parents ? » : la dette qui porte ce nom.
const DOIS = /^(?:(?:et|alors|dis) )*(?:(?:combien|cb) (?:est ce que )?(?:je|on|nous) (?:leur )?(?:dois|doit|devons)|(?:je|on|nous) (?:dois|doit|devons)(?: encore| toujours)? combien)(?: encore| toujours)? (?:a|au|aux) (.+?)(?: \?)?$/;
function dettes({ t, S }, E) {
  const x = !S.length && DOIS.exec(t); if (!x) return null; const W = x[1].split(" ").filter((w) => w.length > 2 && !/^(?:mon|mes|les|ses|son|nos|notre|pour|encore|tout)$/.test(w)), L = E.actifs.filter((a) => classeDe(a).dette && nu(a.nom).split(" ").some((w) => W.includes(w)));
  if (L.length === 1) return { actions: [A("lire", { quoi: "dette", id: L[0].id, nom: L[0].nom })] }; return L.length || /\b(?:banque|impots?|fisc|etat|urssaf|caf)\b/.test(x[1]) ? null : { reponse: { texte: "Je ne vois rien à ce nom dans tes crédits et tes dettes." } };
}

export function possede(r, E) { if (E.parcours !== "patrimoine") return null; for (const f of [biens, cryptos, livrets, participation, rapporte, dettes]) { const x = f(r, E); if (x) return { ...x, certain: true }; } return null; }

/** « Non, j'ai ajouté 200 », quand la carte ou la question allait remplacer toute la valeur : seul ce versement est noté. */
export function ajouteSeulement(actions, r) {
  const a = actions?.length === 1 && actions[0].nom === "actif-mettre" ? actions[0].args : null, x = a && r?.S.length === 1 && /^(?:(?:non|nan|ah|euh|oups|mais|en fait|pardon) )*(?:,? ?)(?:(?:c est|c etait) #0#(?: euros?)? (?:que |qu )?)?(?:j ai|je l ai|je viens de|j en ai) (?:juste |seulement )?(ajoute\w*|rajoute\w*|verse\w*|mis|mettre|place\w*|retire\w*|enleve\w*|sorti\w*|pris)(?: #0#(?: euros?)?)?(?: (?:en plus|de plus|dessus|dedans|dessus en plus|seulement|juste))*$/.exec(r.t); if (!x) return null;
  return [A("actif-mouvement", { ...(a.id ? { id: a.id } : {}), nom: a.nom, montant: r.S[0].centimes, sens: /^(?:retir|enlev|sorti|pris)/.test(x[1]) ? "vente" : "achat" })];
}
