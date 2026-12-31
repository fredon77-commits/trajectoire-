// « C'est quoi le démembrement ? » : un mot du dictionnaire, demandé tout seul, a sa réponse écrite d'avance.
// Rien n'est deviné : la phrase doit être une demande de sens, et le mot doit être dans la liste.
import { LEXIQUE, NOTIONS, A_SOI } from "../contenu/lexique.js";
const SENS = new Map(), MOTS = [];
for (const [noms, titre, texte, lien] of LEXIQUE) for (const brut of noms.split("|")) { const nom = brut.replace("~", ""); if (!SENS.has(nom)) SENS.set(nom, { titre, texte, lien }); if (!brut.startsWith("~") && nom.length > 2) MOTS.push(nom); }
for (const [noms, id] of NOTIONS) for (const nom of noms.split("|")) if (!SENS.has(nom)) SENS.set(nom, { id });
const FINANCE = new RegExp(`\\b(?:${MOTS.sort((a, b) => b.length - a.length).join("|")})\\b`);
const plat = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
/** Un mot de finance qui n'a pas d'autre sens courant : la phrase parle bien d'argent. */
export const motDeFinance = (texte) => FINANCE.test(plat(texte));
const DEBUT = /^(?:(?:salut|bonjour|bonsoir|coucou|hey|pepite|dis|dis moi|alors|et|euh|bon|stp|sinon|au fait|ok|en fait) )*/;
const AVANT = /^(?:(?:tu peux |peux tu |tu pourrais |pourrais tu |tu sais |vous pouvez |pouvez vous |j aimerais savoir |je voudrais savoir |je sais pas |je comprends pas )?(?:m |me |nous )?(?:c est quoi(?: ca)?|cest quoi|c quoi|c koi|ckoi|cest koi|c est koi|qu est ce que c est(?: que)?|qu est ce que|qu est ce qu|qu est ce c est|kesako|kezako|keske c est|kesk c est|c est quoi donc|c est quoi deja|quelle est la definition d[eu]s?|la definition d[eu]s?|definition d[eu]s?|definition|definis|que (?:veut dire|signifie)|ce que (?:veut dire|signifie|c est(?: que)?)|expliquer?(?: moi)?|comment (?:ca )?(?:marche|fonctionne)|(?:ca |c |sa )?(?:marche|fonctionne|sert) (?:comment|a quoi)|en quoi (?:ca )?consiste|c est quoi le principe d[eu]s?|le principe d[eu]s?|a quoi (?:ca )?(?:sert|correspond)|ca veut dire quoi|ca sert a quoi) )(?:(?:exactement|au juste|en gros|concretement|vraiment|en vrai|deja|simplement|le mot|le terme|ca) )*/;
const APRES = / (?:c est quoi|cest quoi|c quoi|c koi|ckoi|cest koi|c est koi|ca veut dire quoi|ca signifie quoi|ca sert a quoi|ca correspond a quoi|ca marche comment|comment ca marche|kesako|definition|veut dire quoi|signifie quoi|qu est ce que c est)$/;
const FIN = /(?: (?:exactement|au juste|en gros|concretement|vraiment|en vrai|deja|simplement|stp|svp|s il te plait|s il vous plait|pepite|merci|en bourse|en finance|en immobilier|pour les nuls|en deux mots|en une phrase|en crypto|a la banque|ca))+$/;
const ARTICLE = /^(?:(?:un|une|le|la|les|l|des|du|de la|de l|d|de) )+/; // ni « mon » ni « ce » : « c'est quoi mon solde », « c'est quoi ce prélèvement » parlent de ses comptes
const mot = (s) => SENS.get(s) || SENS.get(s.replace(ARTICLE, "")) || SENS.get(s.replace(ARTICLE, "").replace(/s$/, ""));
/** @returns {{texte: string, lien?: string} | {id: string} | null} une définition, ou la réponse de la foire aux questions qui la donne */
export function lexique(question) {
  if (/^(?:c est (?:quoi|qui)|cest (?:quoi|qui)|qui est|c quoi|c qui|explique moi|qu est ce que) pepite(?: au juste| exactement)?$|^pepite c est (?:quoi|qui)$/.test(plat(question))) return { id: "qui-est-pepite" };
  let s = plat(question).replace(DEBUT, "").replace(FIN, ""); if (!s || s.length > 90) return null;
  const deux = s.match(/^(?:.*\b)?difference (?:entre|avec|de) (.+?) (?:et|avec|ou) (.+)$/);
  if (deux) { const a = mot(deux[1]), b = mot(deux[2].replace(APRES, "").replace(FIN, "")); return a?.texte && b?.texte ? { texte: a === b ? a.texte : `${a.titre} : ${bas(a.texte)}\n\n${b.titre} : ${bas(b.texte)}` } : null; }
  const sans = s.replace(AVANT, ""), fini = sans.replace(APRES, "").replace(FIN, "");
  const demande = fini !== s, seul = /\?\s*$/.test(question) && !demande;
  if (!demande && !seul) return null;
  if (!demande && A_SOI.includes(fini)) return null; const t = mot(fini); return t ? (t.id ? { id: t.id } : { texte: t.texte, ...(t.lien && { lien: t.lien }) }) : null;
}
/** Un mot tapé tout seul dans la loupe, ou sa question : { titre, texte }, ou null. Le mot doit être dans la liste, rien n'est deviné. */
export function sensDuMot(question) { const s = plat(question).replace(DEBUT, "").replace(FIN, ""), t = mot(s.replace(AVANT, "").replace(APRES, "").replace(FIN, "")) || mot(s); return t?.texte ? { titre: t.titre, texte: t.texte } : null; }
/** « C'est quoi l'usufruit, le notaire m'en a parlé et j'ai fait semblant de comprendre » : la demande de sens seule, sans ce qui la suit. Vide si rien ne la suit. */
export function demandeSeule(question) {
  const t = String(question ?? "").trim(), d = plat(t).replace(DEBUT, ""); if (d.replace(AVANT, "") === d) return "";
  const m = /[,;:.!?…]\s+\S|\s(?=(?:parce que?|pcq|pask|car|vu que|puisque|j['’ ]?ai|je|on m['’ ]|moi je|mdr|lol)(?![\p{L}]))|\s(?=(?:d[ée]j[àa]|encore)\s+(?:j|on|une fois))/iu.exec(t.replace(/^(\s*\p{L}+\s*[,!]\s*)/u, (x) => "_".repeat(x.length))); if (!m) return "";
  const court = t.slice(0, m.index).trim(); return plat(court).replace(DEBUT, "").replace(AVANT, "") ? `${court} ?` : "";
}
/** « C'est quoi un CESU ? » et le mot n'est pas dans le dictionnaire : le mot, tel qu'il a été écrit. Pépite dit qu'elle ne l'a pas, au lieu de refuser ou de deviner. */
export function motInconnu(question) {
  const s = plat(question).replace(DEBUT, "").replace(FIN, ""), t = s.replace(AVANT, "").replace(APRES, "").replace(FIN, "").replace(ARTICLE, ""); if (!s || t === s.replace(ARTICLE, "") || !t || t.split(" ").length > 4 || mot(t)) return "";
  if (/\b(?:moi|toi|mon|ma|mes|ton|ta|tes|ce|cet|cette|ces|ca|cela|mieux|meilleure?s?|pire|qui|que|quoi|ou|si|pour|plus|moins|difference|tu|je|j|on|il|elle|vous|nous|faire|faut|dois|peux|bien|mal|truc|chose|probleme|but|rapport|interet de|prix|taux|plafond|montant|date|numero|adresse|regle|risque|avantages?|inconvenients?|comment|pourquoi|quand|combien)\b/.test(t)) return "";
  const W = String(question).trim().split(/[\s?!.,;:«»"]+/).filter(Boolean), n = t.split(" "); for (let i = 0; i < W.length; i++) for (let j = i + 1; j <= Math.min(W.length, i + n.length); j++) { const vu = W.slice(i, j).join(" "); if (plat(vu) === t) return vu; if (plat(vu).replace(ARTICLE, "") === t) return vu.replace(/^(?:l|d)['’]/i, ""); } return t;
}
const bas = (t) => t[0].toLowerCase() + t.slice(1);
