// Pépite attend une réponse, et la personne répond avec ses mots : un nouveau nom, une banque et son solde, « 9000 à rembourser », « loyer et internet ».
// reponseLibre(plan, phrase, E) -> { actions } (le plan avec la réponse dedans), { redit } (une phrase à relire), { reponse }, { question }, ou null : c'est cerveau.js qui lit alors la réponse.
import { nu, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { reponse, rectifie } from "./comprendre.js";
import { lignes, ecrit } from "./tournures.js";
import { banque } from "./banques.js";
import { trouverComptes, trouverLignes } from "./actions.js";
import { quelBien } from "./avoirs.js";

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ""), A = (nom, args) => ({ nom, args });
const INTERROGE = /\?|^\s*(?:combien|cb|comment|pourquoi|quand|quel\w*|est[- ]ce|c['’ ]?est quoi|où)(?!\p{L})/iu, ORDRE = /^(?:ajoute|rajoute|supprime|enleve|retire|efface|note|montre|affiche|ouvre|annule|mets|valide|genere|prepare)\b/;
const NON = /^(?:(?:non|bon|finalement|en fait|ok) )*(?:annule\w*|laisse(?: tomber)?|oublie|rien|stop|non(?: merci)?|nan|plus tard|pas maintenant|arrete|tant pis|je sais pas|je ne sais pas|aucune idee)(?: (?:ca|tout|merci))*$/;

/* ---- « Comment j'appelle… ? » : ce qu'elle écrit est le nom ---- */
function nouveauNom(phrase) {
  const s = nu(phrase); if (!s || NON.test(s) || INTERROGE.test(phrase) || (reponse(phrase) && reponse(phrase) !== "tout")) return null; if (ORDRE.test(s) && s.split(" ").length > 1 && !/^(?:mets|note)\b/.test(s)) return null; if (montants(phrase).length && /^(?:(?:et|au fait|sinon|tiens) )*(?:j ai|on a|je viens d)\b/.test(s)) return null; // « j'ai payé 12 euros au resto » : elle parle d'autre chose
  const x = phrase.trim().replace(/^(?:(?:euh|alors|ben|bon|oui|plut[ôo]t|simplement|juste)[\s,]+)*/iu, "").replace(/^(?:(?:je\s+(?:veux|voudrais)\s+(?:que\s+tu\s+)?)?(?:l['’]\s*)?(?:appel\p{L}*|nomme\p{L}*|renomme\p{L}*|mets|note)(?:[- ]+(?:le|la|les|moi))?(?:\s+(?:en|par|comme))?|(?:c['’ ]?est|ce\s+sera|ça\s+sera|il\s+s['’ ]?\s*appelle|elle\s+s['’ ]?\s*appelle|son\s+nom\s+(?:c['’ ]?est|est|sera)|en|par))\s*:?\s+(?=\S)/iu, "").replace(/[\s,;.!]+(?:stp|svp|merci|s['’ ]?il\s+te\s+pla[iî]t)?[\s.!]*$/iu, "").replace(/^[«"“'’\s]+|[»"”'’\s]+$/gu, "");
  return x ? cap(banque(x) || propre(x) || x) : null;
}

/* ---- Un compte à ajouter : sa banque, son solde, dans l'ordre qu'elle veut ---- */
function compte(a, q, phrase) {
  const M = montants(phrase), s = nu(phrase); if (NON.test(s) || INTERROGE.test(phrase) || M.length > 1) return null; const m = M[0], reste = m ? `${phrase.slice(0, phrase.indexOf(m.texte))} ${phrase.slice(phrase.indexOf(m.texte) + m.texte.length)}` : phrase;
  const net = nu(reste.replace(/€|(?<!\p{L})(?:euros?|balles)(?!\p{L})/giu, " ")).replace(/^(?:(?:oui|ok|alors|euh|ben|c est|ce sera|il est|elle est|il y a|y a|j ai|il s appelle|elle s appelle|un|le|mon|autre|nouveau|compte|courant|bancaire|chez|a|au|avec|dessus|sur|de|et|dedans|environ) )+(?=\S)/, "").replace(/(?: (?:avec|dessus|dedans|sur|il y a|y a|et|de|a|environ|en ce moment|actuellement|merci|stp|svp|j ai|solde|le solde est|est|dessus il y a))+$/, "").trim();
  const nom = banque(net) || banque(nu(reste)) || banque(net.replace(/^(?:la|le|l) /, "")), dit = !nom && /^(?:(?:oui|euh|alors) )*(?:chez|c est (?:chez|a la|au|un compte)|il s appelle|elle s appelle|appelle le|a la|au) /.test(nu(reste)) && net && net.split(" ").length <= 3 && !/^(?:moi|toi|lui|elle|ma|mon|zero|vide|rien|maison)\b/.test(net) ? cap(ecrit(net, phrase)) : null;
  // Le compte n'a pas encore de nom à lui : « compte vacances », « perso » le nomment.
  const nu2 = nu(reste), propose = !nom && !dit && !m && q.champ !== "personne" && /^(?:comptes?(?: \d+| courant)?)?$/.test(nu(a.nom)) && !ORDRE.test(s) && !reponse(phrase) && !/\b(?:vide|zero|rien|livret\w*|pea|je|j|il|elle|on|tu|c|ca|sais|budget|loyer|charges?|depenses?|mois)\b/.test(s) && nu2.replace(/^(?:(?:mon|le|un|ma|la) )+/, "").split(" ").length <= 3 ? cap(ecrit(nu2.replace(/^(?:(?:mon|le|un|ma|la) )+/, ""), phrase)) : null;
  const solde = m && !/\b(?:par mois|loyer|paye|achete|depense)\b/.test(s) ? { montant: m.moins || /\b(?:moins|decouvert|negatif)\b/.test(s) ? -Math.abs(m.centimes) : m.centimes } : {}; if (!nom && !dit && !propose) return "montant" in solde && q.champ !== "montant" && /^(?:oui|avec|et|un autre|il y a|y a|dessus)\b/.test(s) && !/\bpas\b/.test(s) ? { ...a, ...(q.champ === "nom" ? q.choix.find((c) => /^oui/i.test(c.texte))?.suite?.[q.i]?.args || {} : {}), ...solde } : null;
  return { ...a, nom: nom || dit || propose, ...solde };
}

/* ---- Un crédit : ce qu'il reste, ou ce qu'elle paie ---- */
function credit(p, q, phrase) {
  const M = montants(phrase), s = nu(phrase), mois = /\b(?:par mois|mensu\w*|mensualites?|chaque mois|tous les mois|au mois|paie|paye|rembourse \w+ par)\b/.test(s), du = /\b(?:reste\w*|rembourser|doi[st]|du|en tout|total|capital|emprunte\w*|dette|solder)\b/.test(s); if (M.length > 1 || INTERROGE.test(phrase) || NON.test(s) || mois === du && !M.length) return null;
  const v = M[0]?.centimes, avec = v > 0 ? { montant: v } : {}, change = (L, f) => L.map((a, k) => (k === q.i ? f(a) : a)); if (!M.length && s.split(" ").length > 9) return null;
  if (du && !mois) return { actions: change(q.choix[0].suite, (a) => A(a.nom, { ...a.args, ...avec })) }; if (mois && !du) return { actions: change(p.actions, (a) => A(a.nom, { ...a.args, ...avec, mensuel: true })) };
  return M.length && s.replace(/\b(?:\d+|euros?|c est|environ|a peu pres|il|y|a|de|k|mille|cent|cents|et)\b/g, "").trim().split(" ").filter(Boolean).length < 2 ? { actions: change(p.actions, (a) => A(a.nom, { ...a.args, ...avec })) } : null;
}

/* ---- « Dis-moi lesquelles enlever » ---- */
function lesquelles(phrase, E) {
  const s = nu(phrase); if (NON.test(s) || INTERROGE.test(phrase) || montants(phrase).length) return null; if (/^(?:toutes?|tous|tout) (?:sauf|a part|excepte|hormis) ./.test(s)) return { redit: `supprime ${phrase.trim()}` }; if (/^(?:(?:mais|je veux|supprime|enleve|efface|je t ai dit) )*(?:toutes?|tous|tout|toutes les charges|la totalite|l ensemble)$/.test(s)) return { reponse: { texte: "Je n’efface jamais une liste entière d’un coup : c’est trop vite regretté. Donne-moi deux ou trois noms à la fois, par exemple « loyer et internet »." } };
  const net = nu(phrase.replace(/,/g, " et ")).replace(/\bet et\b/g, "et").replace(/^(?:(?:oui|alors|euh|bon|juste|seulement|je veux|supprime|enleve|retire|efface|vire) )+/, ""), r = lignes(net, E, ["charges", "depenses", "revenus"]); if (r.L?.length) return { actions: r.L.map(({ l, x }) => A("ligne-supprimer", { id: x.id, liste: l, nom: x.nom })) };
  const C = trouverComptes(net, E.mois[E.courant], E); return C.length === 1 && /\bcompte\b/.test(s) ? { actions: [A("compte-supprimer", { compte: C[0].id })] } : net.split(" ").length <= 6 ? { redit: `supprime ${net}` } : null;
}

/* ---- « Laquelle ? » : la ligne avec ses mots à elle, « le resto » pour Restaurant ---- */
function laquelle(q, phrase, E) {
  if (!q.choix.length || !/(?:^|\s)(?:Laquelle|Lequel|Sur quelle ligne)(?:\s|$)/.test(q.texte) || montants(phrase).length || INTERROGE.test(phrase) || reponse(phrase)) return null; const M = E.mois[E.courant], s = nu(phrase).replace(/^(?:(?:c est|plutot|euh|alors|celui|celle|supprime|enleve|retire|renomme|corrige|modifie) )+/, ""), tete = (c) => nu(c.texte.split(/, (?=[\d\-−])/)[0]);
  const L = trouverLignes(s, M).filter((y) => y.sur), noms = new Set([s, s.replace(/^(?:le|la|les|l|mon|ma|mes) /, ""), ...(L.length === 1 ? [nu(L[0].x.nom)] : [])]), C = q.choix.filter((c) => noms.has(tete(c))); if (C.length) return C.length === 1 && C[0].suite ? { actions: C[0].suite } : null;
  // « on peut enlever une dépense ? », « le resto » : rien n'y est noté, il ne reste que ce qui est prévu
  const y = L.length === 1 && L[0].l === "depenses" ? L[0].x : null, vide = y && !y.ops?.length, ote = q.choix[0].suite?.[0]?.nom === "depense-supprimer"; return vide && (ote || q.choix[0].suite?.[0]?.nom === "depense-corriger") ? { question: { texte: `Tu n’as encore rien noté dans « ${y.nom} » ce mois-ci. Tu veux ${ote ? "enlever cette dépense prévue" : "changer ce que tu prévois"} ?`, choix: [{ texte: ote ? "Oui, l’enlever" : "Oui, le changer", actions: [A(ote ? "ligne-supprimer" : "ligne-mettre", { id: y.id, liste: "depenses", nom: y.nom })] }] } } : null;
}

export function reponseLibre(p, phrase, E) {
  const pret = p.question.champ === "mois" && p.question.choix.findIndex((c) => /^Préparer /.test(c.texte)); // « prépare décembre », dit en réponse
  if (pret >= 0 && pret !== false && !montants(phrase).length && /^(?:(?:oui|ok|vas y|bah|ben|stp|tu peux|d accord|alors) )*(?:(?:prepar\w*|cree\w*|ouvre\w*)(?: (?:le|donc|moi|nouveau|mois|stp|oui|d abord|et|note|dedans|[a-z]{3,9}))*|(?:dans |sur )?(?:le )?(?:nouveau mois|mois (?:en cours|prochain|suivant)|nouveau))$/.test(nu(phrase))) return { actions: p.question.choix[pret].suite };
  const nommee = laquelle(p.question, phrase, E) || quelBien(p.question, phrase); if (nommee) return nommee;
  const q = p.question, a = p.actions[q.i]; if (/^(?:Je n’efface pas toute une liste|Tu veux retirer quoi)/.test(q.texte)) return lesquelles(phrase, E); if (!a) return null; const avec = (args) => ({ actions: p.actions.map((x, k) => (k === q.i ? A(x.nom, args) : x)) });
  if (q.champ === "nouveau") { const nouveau = nouveauNom(phrase); return nouveau && avec({ ...a.args, nouveau }); }
  if (q.champ === "prenom") { const x = nu(phrase).replace(/^(?:(?:c est|elle|il|s appelle|son prenom|est|ma|mon|un|une|fille|fils|femme|mari|conjointe?|compagne|compagnon|copine|copain|mere|pere|enfant|bebe|soeur|frere|coloc\w*|petite?|grande?|et|euh) )+(?=[a-z]{2})/, ""); return x && x.split(" ").length < 3 && !(x === nu(phrase) && reconnaitre(x)) && !NON.test(x) && !INTERROGE.test(phrase) && !/\d/.test(x) && !/^(?:fille|fils|femme|mari|copine|copain|mere|pere|bebe|enfant|quelqu un|personne|quoi|hein|attends?|annuler?|stop|retour|merci|bonjour|salut|rien|plus tard|je sais|sais pas|j sais)$/.test(x) ? avec({ ...a.args, prenom: cap(ecrit(x, phrase)) }) : null; }
  if (q.champ === "credit") return credit(p, q, phrase);
  if (a.nom === "compte-ajouter") { const r = /^(?:non|en fait|oups|pardon)\b/.test(nu(phrase)) && q.champ !== "montant" && rectifie(phrase); if (r && !r.nom) return avec({ ...a.args, montant: r.montant }); const c = compte(a.args, q, phrase); return c && avec(c); }
  return null;
}
