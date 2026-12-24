// « C'est quoi le démembrement ? » : un mot du dictionnaire, demandé tout seul, a sa réponse écrite d'avance.
// Rien n'est deviné : la phrase doit être une demande de sens, et le mot doit être dans la liste.
import { LEXIQUE } from "../contenu/lexique.js";
const SENS = new Map(), MOTS = [];
for (const [noms, titre, texte] of LEXIQUE) for (const brut of noms.split("|")) { const nom = brut.replace("~", ""); if (!SENS.has(nom)) SENS.set(nom, { titre, texte }); if (!brut.startsWith("~") && nom.length > 2) MOTS.push(nom); }
const FINANCE = new RegExp(`\\b(?:${MOTS.sort((a, b) => b.length - a.length).join("|")})\\b`);
const plat = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
/** Un mot de finance qui n'a pas d'autre sens courant : la phrase parle bien d'argent. */
export const motDeFinance = (texte) => FINANCE.test(plat(texte));
const DEBUT = /^(?:(?:salut|bonjour|bonsoir|coucou|hey|pepite|dis|dis moi|alors|et|euh|bon|stp|sinon|au fait|ok|en fait) )*/;
const AVANT = /^(?:(?:tu peux |peux tu |tu sais |vous pouvez |pouvez vous |j aimerais savoir |je voudrais savoir |je sais pas |je comprends pas )?(?:m |me |nous )?(?:c est quoi(?: ca)?|cest quoi|c quoi|c koi|ckoi|cest koi|c est koi|qu est ce que c est(?: que)?|qu est ce que|qu est ce qu|kesako|la definition d[eu]s?|definition d[eu]s?|definition|definis|que (?:veut dire|signifie)|ce que (?:veut dire|signifie|c est(?: que)?)|expliquer?(?: moi)?|comment (?:ca )?(?:marche|fonctionne)|a quoi (?:ca )?(?:sert|correspond)|ca veut dire quoi|ca sert a quoi) )(?:(?:exactement|au juste|en gros|concretement|vraiment|en vrai|deja|simplement|le mot|le terme|ca) )*/;
const APRES = / (?:c est quoi|cest quoi|c quoi|c koi|ckoi|cest koi|c est koi|ca veut dire quoi|ca signifie quoi|ca sert a quoi|ca correspond a quoi|ca marche comment|comment ca marche|kesako|definition|veut dire quoi|signifie quoi|qu est ce que c est)$/;
const FIN = /(?: (?:exactement|au juste|en gros|concretement|vraiment|en vrai|deja|simplement|stp|svp|s il te plait|s il vous plait|pepite|merci|en bourse|en finance|en immobilier|pour les nuls|en deux mots|en une phrase|en crypto|a la banque|ca))+$/;
const ARTICLE = /^(?:(?:un|une|le|la|les|l|des|du|de la|de l|d|de) )+/; // ni « mon » ni « ce » : « c'est quoi mon solde », « c'est quoi ce prélèvement » parlent de ses comptes
const mot = (s) => SENS.get(s) || SENS.get(s.replace(ARTICLE, "")) || SENS.get(s.replace(ARTICLE, "").replace(/s$/, ""));
/** @returns {{texte: string} | null} */
export function lexique(question) {
  let s = plat(question).replace(DEBUT, "").replace(FIN, ""); if (!s || s.length > 90) return null;
  const deux = s.match(/^(?:.*\b)?difference (?:entre|avec|de) (.+?) (?:et|avec|ou) (.+)$/);
  if (deux) { const a = mot(deux[1]), b = mot(deux[2].replace(APRES, "").replace(FIN, "")); return a && b ? { texte: a === b ? a.texte : `${a.titre} : ${bas(a.texte)}\n\n${b.titre} : ${bas(b.texte)}` } : null; }
  const sans = s.replace(AVANT, ""), fini = sans.replace(APRES, "").replace(FIN, "");
  const demande = fini !== s, seul = /\?\s*$/.test(question) && !demande;
  if (!demande && !seul) return null;
  const t = mot(fini); return t ? { texte: t.texte } : null;
}
const bas = (t) => t[0].toLowerCase() + t.slice(1);
