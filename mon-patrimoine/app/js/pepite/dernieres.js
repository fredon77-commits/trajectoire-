// Les phrases des trois personnes simulées qui n'écrivent qu'à Pépite, à la dernière contre-visite : celles qui avaient une réponse à côté.
//
// dernieres(phrase, E)   { actions } | { question } | { reponse } | { redit }, ou null. Lue avant arrange (morceaux.js).
import { moisNom, moisReel } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverLignes } from "./actions.js";
import { estPassee } from "../calculs/budget.js";

const A = (nom, args) => ({ nom, args }), eur = (c) => ecrire(c, { clair: true }), dire = (texte, essais) => ({ reponse: { texte, ...(essais && { essais }) } }), cap = (x) => x[0].toUpperCase() + x.slice(1);
const sansSommes = (phrase) => { let s = String(phrase); for (const m of montants(s).reverse()) s = `${s.slice(0, m.debut)} xx ${s.slice(m.fin)}`; return nu(s); };
const DEV = "(?:(?:non|bon|ah|oh|euh|et|alors|bonjour|pepite|ce matin|aujourd hui|maintenant|la|voila) )*";
const SURLECOMPTE = new RegExp(`^${DEV}(?:sur|dans) (?:le |mon )?compte(?: courant)? (?:il y a |y a |il reste |j ai |on a |c est )?${DEV}xx$|^${DEV}(?:il y a |y a |il reste )xx (?:sur|dans) (?:le |mon )?compte(?: courant)?$`);
const COUT = /\b(?:combien|cher|coute\w*)\b.*\b(?:a decouvert|decouvert|dans le rouge)\b|\b(?:decouvert|dans le rouge)\b.*\b(?:combien|cher|coute\w*)\b/, PRISE = /\b(?:coute\w*|frais|agios|prend(?:re|s)?|prelev\w+|factur\w+)\b/;
const VOIR = /^(?:est ce que |dis |pepite )*(?:vous (?:voyez|pouvez voir|regardez|avez acces a)|tu (?:vois|peux voir|regardes|as acces a)|peux tu voir|vois tu|voyez vous) (?:a )?(?:mon|mes|le|les) (?:comptes?|banque|argent|releves?)(?: (?:en|a la|de la|de) banque)?$/;
const IMPOTS = /\bimpots?\b.*\b(?:peux|peut|pourrai|pourrais|arrive|sais) (?:pas|plus) (?:les |le |la |a |comment )*(?:payer|regler)\b|\b(?:peux|peut|pourrai|pourrais|arrive|sais) (?:pas|plus) (?:a |les |comment )*(?:payer|regler)\b.*\bimpots?\b/;
const INTERVENTION = /\bcommissions? d intervention\b/, POURQUOI = /^(?:mais |et |dis |pepite )*pourquoi (?:vous |tu |pepite |l appli )?(?:me )?(?:dites?|dis|dit|affiche[sz]?|indique[sz]?|marque[sz]?|annonce[sz]?) (?:qu il |que )(?:me |nous )?(?:il )?(?:me |nous )?reste\b/;
const CHANGE = /\b(?:vous (?:dites|affichez|marquez)|tu (?:dis|affiches|marques)|l appli (?:dit|affiche|marque))\b.*\bxx\b.*\b(?:hier|avant|tout a l heure|ce matin|l autre jour)\b.*\bxx\b/;
const PLUSIEURS = /^(?:(?:il |y |j |ya )*a(?:i)? |(?:il )?faut pas (?:mettre |compter )?|non |nan )*(?:il (?:ne )?faut pas (?:mettre |compter )?)?(?:2|deux) (?:fois )?(?:la |le |ma |mon |les |mes )?(payes?|paies?|salaires?|retraites?|pensions?)$/;
const LIGNE1 = /^(?:supprime|enleve|efface|retire|vire)[rsz]?(?: moi)? (?:la |le )(?:premiere?|deuxieme|seconde?|troisieme|derniere?|1ere|2eme|3eme) (?:ligne?|charge|depense)s?$/, GARDE = /^(?:non |nan |attend[sz]? |attendez |stop |finalement )+(?:tu |vous )?(?:garde[rsz]?|laisse[rsz]?)(?: (?:la|le|les|ca))?(?: (?:encore|quand meme|comme ca|ce mois ci|pour l instant|stp|svp|s il te plait|s il vous plait))*$/;
const PERDU = /^(?:mais |bon |alors |ah )*(?:je |j )?(?:ne )?(?:comprends? (?:pas|rien|plus rien)|suis perdue?|y comprends? rien)(?: (?:du tout|a l appli|comment (?:faire|ca marche)))*(?: (?:aide[rsz]? moi|aidez moi|a l aide|expliquez moi|explique moi))$/;
const MEDOCS = /\b(?:achete|acheter|paye|payer|pris)\b.*\b(?:medicaments?|doliprane|ordonnance|sirop)\b/, SENS = /^(?:mais |non |ah non )*c est (?:pas une depense c est )?(ma|mon|une?|le|la) ([a-z][a-z ]{2,24}?)(?: (?:et )?pas une depense)?$/;
const PARTIES = /^(?:(?:et|bon|voila|alors|ca y est|au fait) )*(.+?)(?: et (.+?))? (?:sont|est|c est|c|ont ete|a ete)(?: (?:deja|tous?|toutes?|bien|tous les \w+))* (?:pass\w+|part\w+|prelev\w+|debit\w+)(?: (?:ce matin|aujourd hui|hier|deja))?$/, ARTICLE = /^(?:le|la|les|l|mon|ma|mes|et|de|du|des|d|aussi|puis)$/;
/** « le loyer le téléphone l'électricité et l'assurance sont passés » : chaque nom doit être une ligne du mois, sinon rien. */
function ensemble(s, m) {
  const x = PARTIES.exec(s); if (!x) return null; const W = `${x[1]} ${x[2] || ""}`.split(" ").filter((w) => w && !ARTICLE.test(w)), L = [], perdus = [];
  for (let i = 0; i < W.length;) { const pas = [3, 2, 1].find((n) => i + n <= W.length && trouverLignes(W.slice(i, i + n).join(" "), m, ["charges"]).filter((y) => y.sur).length === 1); if (!pas) { if (W.length < 3 || perdus.length) return null; perdus.push(W[i]); i += 1; continue; } const y = trouverLignes(W.slice(i, i + pas).join(" "), m, ["charges"]).find((z) => z.sur).x; if (!L.includes(y)) L.push(y); i += pas; }
  if (L.length < 2) return null; const V = L.filter((y) => !estPassee(y)); if (!V.length) return dire(`${L.map((y) => `« ${y.nom} »`).join(", ")} : c’est déjà noté comme passé.`);
  return { actions: V.map((y) => A("ligne-passee", { nom: y.nom, id: y.id, liste: "charges", passee: true })), ...(perdus.length && { mot: `Je ne trouve pas « ${cap(perdus[0])} » dans tes charges.` }) };
}
/** « ma paye est arrivée », le 2 février, janvier encore affiché et sa paye déjà notée : c'est celle de février. */
const TOMBEE = new RegExp(`^${DEV}(?:(?:j ai )?.*\\b(?:avec|dedans)\\b.* )?(?:ca y est )?(?:(?:ma|mon|la|le) )?(payes?|paies?|salaire|retraite|pension)(?: \\w+){0,2} (?:est |vient d )(?:deja |bien )?(?:arrivee?|tombee?|versee?|rentree?|passee?)`), RECUE = new RegExp(`^${DEV}(?:j ai|on a) (?:bien |deja )?(?:recu|touche|eu) (?:ma|mon|la|le) (paye|paie|salaire|retraite|pension)\\b`);
function moisNeuf(s, m, E) {
  const reel = moisReel(); if (m.cle >= reel) return null; const x = TOMBEE.exec(s) || RECUE.exec(s) || (/\b(?:avec|dedans)\b/.test(s) && /\b(paye|paie|salaire|retraite|pension)\b.*\b(?:elle|il) (?:est|vient)\b/.exec(s)); if (!x) return null; if (new RegExp(`\\b${nu(moisNom(m.cle).split(" ")[0])}\\b`).test(s)) return null;
  const L = trouverLignes(x[1], m, ["revenus"]).filter((y) => y.sur); if (!L.length || !L.every((y) => estPassee(y.x))) return null; const ici = moisNom(m.cle), la = moisNom(reel), prete = !!E.mois[reel];
  return { question: { texte: `Pour ${ici}, « ${L[0].x.nom} » est déjà noté comme arrivé. On est en ${la} : ${prete ? "je t’affiche ce mois" : "je prépare ce mois"} ? Tu me le rediras ensuite, avec ton solde du jour.`, attend: null, choix: [{ texte: prete ? `Afficher ${la}` : `Préparer ${la}`, actions: [A(prete ? "mois-aller" : "mois-preparer", { mois: reel })] }] } };
}

export function dernieres(phrase, E) {
  const m = E.mois[E.courant]; if (!m || String(phrase).length > 180) return null; const s = sansSommes(phrase), brut = nu(phrase), M = montants(phrase); let x;
  const neuf = moisNeuf(s, m, E); if (neuf) return neuf;
  if ((x = /^((?:non |stp |tu peux )?)(supprimer|enlever|effacer|retirer)\s+(.{2,40})$/i.exec(String(phrase).trim())) && trouverLignes(nu(x[3]), m).length) return { redit: `supprime ${x[3]}` };
  if (M.length === 1 && !M[0].autre && Math.abs(M[0].centimes) >= 1000 && !/\?/.test(phrase) && !/\blivret|epargne\b/.test(s) && SURLECOMPTE.test(s)) return { redit: `j’ai ${M[0].moins ? "-" : ""}${String(Math.abs(M[0].centimes) / 100).replace(".", ",")} euros sur mon compte` };
  if (INTERVENTION.test(s) && /\b(?:normal|droit|pourquoi|legal|trop)\b/.test(s)) return { redit: "ma banque me prélève des frais, c’est normal ?" };
  if (!M.length && s.split(" ").length < 15 && COUT.test(s) && PRISE.test(s) && !/\b(?:lois?|oblige\w*|rembours\w*|interdi\w*|autorise\w*)\b/.test(s)) return { redit: "ma banque me prélève des frais, c’est normal ?" };
  if (VOIR.test(brut)) return dire("Non, je ne vois pas ta banque et je n’y ai aucun accès. Je connais seulement ce que tu notes ici, et ça reste sur ton téléphone.");
  if (IMPOTS.test(s)) return dire(`${M.length === 1 ? `Je n’ai pas noté les ${eur(M[0].centimes)}. ` : ""}Si tu ne peux pas payer d’un coup, demande un délai aux impôts avant la date limite : écris-leur depuis la messagerie de ton espace sur impots.gouv.fr, ou va au guichet de ton centre des impôts, c’est gratuit. Ils regardent tes revenus et peuvent accepter un paiement en plusieurs fois. Ne laisse pas passer la date sans rien dire : une majoration s’ajoute.`);
  if (CHANGE.test(s) || (POURQUOI.test(brut))) return { redit: "d’où vient le reste ?" };
  if (/\ben double\b/.test(s) && M.length >= 2) return dire("Il y a deux choses dans ta phrase, et je préfère ne pas les mélanger. Dis-les-moi une par une, avec leur somme. Je n’ai rien noté pour l’instant.");
  if ((x = PLUSIEURS.exec(brut))) { const L = trouverLignes(x[1].replace(/s$/, ""), m, ["revenus"]).filter((y) => y.sur); if (L.length === 1) return dire(`« ${L[0].x.nom} » est noté une seule fois en ${moisNom(m.cle)}, pour ${eur(L[0].x.montant || 0)}. Rien n’est compté en double.`); if (L.length > 1) return { question: { texte: `J’ai ${L.length} lignes : ${L.map((y) => `« ${y.x.nom} », ${eur(y.x.montant || 0)}`).join(", ")}. J’en supprime une ?`, attend: null, choix: [...L.map((y) => ({ texte: `Supprimer « ${y.x.nom} »`, actions: [A("ligne-supprimer", { id: y.x.id, liste: "revenus", nom: y.x.nom })] })), { texte: "Non, garde", actions: [] }] } }; }
  if (LIGNE1.test(brut)) return dire("Dis-moi son nom plutôt que sa place, par exemple « supprime Loyer » : je suis sûre de ne pas me tromper de ligne. Je n’ai rien supprimé.");
  if (GARDE.test(brut)) return dire("D’accord, je ne touche à rien.");
  if (!M.length && /\b(?:il|elle|ils|elles|on) (?:ne )?(?:me|m) (?:les |la |le )?(?:rendra|rendront|rend|remboursera|rembourseront|rembourse)\b.*\b(?:pas|jamais|plus)\b/.test(brut)) return dire("D’accord, je ne compte pas dessus. Si cet argent finit par arriver, dis-le-moi avec la somme : je l’ajoute à tes revenus.");
  if (PERDU.test(brut)) return { redit: "aide-moi" };
  if (M.length === 1 && !/\?/.test(phrase) && MEDOCS.test(s)) return { redit: `j’ai payé ${String(Math.abs(M[0].centimes) / 100).replace(".", ",")} euros de pharmacie` };
  if (!M.length && (x = SENS.exec(brut)) && /pas une depense/.test(brut)) return dire(`D’accord, « ${cap(x[2])} » est de l’argent qui arrive. Redis-le-moi avec la somme, par exemple « j’ai reçu ${x[1]} ${x[2]}, 1 200 euros » : je le range dans tes revenus.`);
  // « ma retraite est tombée ce matin, 1180 euros, et maintenant j'ai 1986 euros à la banque » : un revenu, puis le solde
  if (M.length === 2 && (x = new RegExp(`^${DEV}(?:ma|mon|la|le) ([a-z][a-z ]{2,24}?) (?:est|vient d) (?:deja |bien )?(?:arrivee?|tombee?|versee?|rentree?)(?: (?:ce matin|hier|aujourd hui|le \\d+))? (?:de )?xx (?:et |maintenant |du coup |donc |la )*(?:j ai|il y a|je suis a|il me reste) (?:maintenant )?xx (?:sur|a|dans|en) `).exec(s))) return { redit: `j’ai reçu ma ${x[1]} ${String(M[0].centimes / 100).replace(".", ",")} euros et j’ai ${String(M[1].centimes / 100).replace(".", ",")} euros à la banque` };
  return /,/.test(phrase) ? null : ensemble(brut, m); // avec des virgules, la liste est déjà comprise (recit.js)
}
