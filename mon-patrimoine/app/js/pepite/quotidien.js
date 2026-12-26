// Des phrases de tous les jours, dites d'une façon que les autres lecteurs prenaient de travers. Chacune a une seule lecture possible.
// quotidien(phrase, E) -> { reponse: { texte } | question | actions | redit }, ou null. Le moindre doute rend null.
import { parcours, bilanDe, moisReel, moisNom, auj } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { decaler } from "../calculs/budget.js";
import { CLASSES, GROUPES } from "../contenu/classes.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { possede } from "../calculs/possede.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverLignes } from "./actions.js";
import { pourquoiEpargne, direPourquoi, etAutres, gelPhrase } from "./semaine2-5.js";
import { quelJour } from "./epargnedite.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), r = (t) => new RegExp(t);
const mois = (E) => E?.mois?.[E.courant], riche = () => parcours() === "patrimoine", N = "(\\d+(?: \\d{1,3})*)(?: ?(?:euros?|e|balles))?", POLI = "(?:(?:et|bon|alors|stp|svp|pepite|tu peux|peux tu|je veux|je voudrais|j aimerais|il faut|on peut) )*", BOUT = "(?: (?:stp|svp|merci|ce mois(?: ci)?|maintenant|du mois))*$", LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos) )?", BUDGET = "(?:(?:budget|poste|enveloppe|part)(?: (?:de|du|des|d|pour))? (?:(?:le|la|les|l) )?)?", NOM = "([a-z][a-z ]{1,24}?)";
/** Les sommes de la phrase, en centimes, dans l'ordre. */
const sommes = (p) => montants(p).map((m) => m.centimes);
/** La ligne du mois qui porte ce nom, une seule, ou null. */
const ligne = (nom, E, listes) => { const de = (n) => trouverLignes(n, mois(E), listes).filter((y) => y.sur && !y.x.fin), L = de(nom), k = !L.length && reconnaitre(nom, "charges"), K = k?.exact ? [k.nom, k.parent].filter(Boolean).map(de).find((x) => x.length) || L : L; return K.length === 1 ? K[0] : null; }; // « EDF » : la ligne « Électricité »
/** Les mots de la phrase, avec leurs accents : « opticien » reste « Opticien ». */
const tel = (n, phrase) => { const W = new Set(n.split(" ")); return propre(phrase.split(/[^\p{L}\d’'-]+/u).filter((w) => nu(w).split(" ").some((y) => W.has(y))).join(" ").replace(/^(?:l|d|j)['’]/i, "")) || propre(n); };
const hier = () => { const d = new Date(`${auj()}T12:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const mettre = (y, args) => A("ligne-mettre", { liste: y.l, id: y.x.id, nom: y.x.nom, ...args });

/* --- un budget qui change --- */
const FOIS = r(`^${POLI}(?:(double|triple)[rsz]?|(divise|partage|coupe)[rsz]?|(multiplie)[rsz]?) ${LE}${BUDGET}${NOM}(?: (?:par|en) (2|3|4|deux|trois|quatre))?${BOUT}`), PAR = { deux: 2, trois: 3, quatre: 4, 2: 2, 3: 3, 4: 4 };
function fois(s, E) {
  const x = FOIS.exec(s); if (!x || (!x[1] && !x[5])) return null; const y = ligne(x[4], E), k = x[1] ? (x[1] === "double" ? 2 : 3) : PAR[x[5]]; if (!y || !(y.x.montant || y.x.budget)) return null;
  const v = y.l === "depenses" ? y.x.budget : y.x.montant; return { actions: [mettre(y, { montant: x[2] ? Math.round(v / k) : v * k })] };
}
// « Mets 50 de plus dans courses », « rajoute 30 au budget resto » : le budget change, aucune dépense n'est notée.
const DEPLUS = r(`^${POLI}(?:re)?(?:mets?|mettre|ajoute[rz]?|rajoute[rz]?|donne[rz]?|prevois|prevoir)(?: moi)? ${N} (?:de |en )?(plus|moins) (?:dans|sur|pour|a|au|aux|en) ${LE}${BUDGET}${NOM}${BOUT}`), AUBUDGET = r(`^${POLI}(?:ajoute|rajoute|enleve|retire)[rz]? ${N} (?:au|du|a mon|de mon|sur le|sur mon) budget (?:de |du |des |d )?${LE}${NOM}${BOUT}`);
function deplus(s, phrase, E) {
  const M = sommes(phrase), x = DEPLUS.exec(s), z = !x && AUBUDGET.exec(s); if ((!x && !z) || M.length !== 1) return null; const y = ligne(x ? x[3] : z[2], E, ["depenses", "charges"]); if (!y) return null; const moins = x ? x[2] === "moins" : /\b(?:enleve|retire)/.test(s);
  return { actions: [mettre(y, { plus: moins ? -M[0] : M[0] })] };
}
// « Enlève 20 de courses pour mettre dans essence » : d'un poste à l'autre, la fin du mois ne bouge pas.
const DEVERS = r(`^${POLI}(?:enleve|retire|prends|prend|passe|deplace|transfere|bascule|mets|bouge)[rz]? ${N} (?:de|du|des|d|sur|dans) ${LE}${BUDGET}${NOM} (?:(?:et|pour) (?:les |l )?(?:mets?|mettre|ajoute[rz]?|passe[rz]?)(?: les)? (?:dans|sur|a|au|aux|en)|vers|(?:pour|dans|au|aux)) ${LE}${BUDGET}${NOM}${BOUT}`);
function deVers(s, phrase, E) {
  const x = DEVERS.exec(s), M = sommes(phrase); if (!x || M.length !== 1) return null; const de = ligne(x[2], E, ["depenses"]), vers = ligne(x[3], E, ["depenses"]); if (!de || !vers || de.x === vers.x) return null;
  if ((de.x.budget || 0) < M[0]) return dit(`« ${de.x.nom} » est à ${eur(de.x.budget || 0)} : je ne peux pas en enlever ${eur(M[0])}. Je n’ai rien changé.`); return { actions: [mettre(de, { plus: -M[0] }), mettre(vers, { plus: M[0] })] };
}

/* --- ce qui est payé, par qui, et ce qui revient --- */
// « Mon proprio a encaissé le loyer », « la banque a pris l'assurance » : la charge est passée, au montant déjà noté.
const PRIS = r(`^${POLI}(?:(?:mon|ma|le|la|notre) )?(?:proprio|proprietaire|banque|agence|bailleur|assureur|operateur|fournisseur)(?: m| nous)? (?:a|ont) (?:deja |bien |enfin )?(?:encaisse|pris|preleve|debite|retire) ${LE}${NOM}${BOUT}`);
function pris(s, E) { const x = PRIS.exec(s), y = x && ligne(x[1], E, ["charges"]); return y ? { actions: [A("ligne-passee", { liste: "charges", id: y.x.id, nom: y.x.nom, passee: true })] } : null; }
// « EDF m'a prélevé 85 au lieu de 80 » : le nouveau montant, et c'est passé.
const AULIEU = r(`^${POLI}(?:${LE}${NOM} (?:m |nous )?(?:a|ont) (?:preleve|pris|coute|debite|facture)|(?:on|ils) m ont (?:preleve|pris|debite)|j ai paye) ${N} (?:(?:pour|de|d) ${LE}${NOM} )?au lieu (?:de |des |d )${N}(?: (?:pour|de|d) ${LE}${NOM})?${BOUT}`);
function auLieu(s, phrase, E) { const x = AULIEU.exec(s), M = sommes(phrase); if (!x || M.length !== 2) return null; const n = x[1] || x[3] || x[5], y = n && ligne(n, E, ["charges"]); return y ? { actions: [mettre(y, { montant: M[0], passee: true })] } : null; }
// « Dentiste 60 mais la mutuelle rembourse 40 » : une dépense, et de l'argent qui revient. Jamais une deuxième dépense.
const REMBOURSE = r(`^${POLI}(.*?\\d.*?) (?:mais|et|dont|avec|puis)? ?(?:(?:le|la|les|l|ma|mon|notre) )?(mutuelle|secu|securite sociale|assurance maladie|cpam|assurance|employeur|boulot|patron)( m| nous| me)? ?(a |ont |va |vont |doit |doivent )?(?:me |nous )?(?:deja )?(rembourse|rembourser|remboursera|rembourses|rend|rendre|rendu)(?: moi)? ${N}${BOUT}`);
const PAYEUR = { mutuelle: "mutuelle", secu: "Sécu", "securite sociale": "Sécu", "assurance maladie": "assurance maladie", cpam: "CPAM", assurance: "assurance", employeur: "employeur", boulot: "travail", patron: "travail" };
function rembourse(s, phrase, E) {
  const x = REMBOURSE.exec(s), M = sommes(phrase); if (!x || M.length !== 2 || M[1] > M[0] || /\?/.test(phrase)) return null; const n = x[1].replace(/\d+(?: \d+)*/g, " ").replace(/\b(?:j ai|on a|je|paye|payee|depense|regle|donne|euros?|e|balles|le|la|les|l|du|de|des|d|au|chez|pour|un|une|mon|ma|mes|hier|aujourd hui|ce matin|ce midi|ce soir|m a coute|coute)\b/g, " ").replace(/\s+/g, " ").trim(); if (!n || n.split(" ").length > 3) return null;
  const mot = tel(n, phrase), qui = PAYEUR[x[2]], recu = /\ba\b|\bont\b/.test(x[4] || "") && /\bhier\b|rembourse$/.test(x[5]);
  return { actions: [A("depense-noter", { montant: M[0], note: mot || propre(n), ...(/\bhier\b/.test(s) ? { date: hier() } : {}) }), A("ligne-mettre", { liste: "revenus", nom: `Remboursement ${qui}`, montant: M[1], unefois: true, nouveau: true, libre: true, ...(recu ? { passee: true } : {}) })] };
}
// « La mutuelle me rembourse 40 euros » : ce qui revient, sans dépense à côté.
const REVIENT = r(`^${POLI}(?:(?:le|la|les|l|ma|mon|notre) )?(mutuelle|secu|securite sociale|assurance maladie|cpam|assurance|employeur|boulot|patron) (?:va |doit )?(?:me |m |nous )(a )?(?:rembourse|rembourser|remboursera|rend|rendre|rendu) ${N}${BOUT}`);
function revient(s, phrase) { const x = REVIENT.exec(s), M = sommes(phrase); return x && M.length === 1 && !/\?/.test(phrase) ? { actions: [A("ligne-mettre", { liste: "revenus", nom: `Remboursement ${PAYEUR[x[1]]}`, montant: M[0], unefois: true, nouveau: true, libre: true, ...(x[2] ? { passee: true } : {}) })] } : null; }
// « J'ai fait un chèque de 60 au dentiste » : une dépense comme une autre.
const CHEQUE = /^\s*(?:(?:hier|ce\s+matin|bon)[\s,]+)*(?:j['’ ]?\s*ai|on\s+a)\s+fait\s+un\s+ch[eè]que\s+(?:de\s+)?(\d+(?:[.,]\d{1,2})?(?:\s*(?:€|euros?|e|balles))?)\s+(?:au|à\s+la|a\s+la|à\s+l['’ ]|a\s+l['’ ]|aux|pour\s+(?:le|la|les|l['’ ])?|chez\s+(?:le|la|les)?)\s*(.{2,30}?)[\s.!]*$/iu;
const cheque = (phrase) => { const x = CHEQUE.exec(phrase); return x ? { redit: `j’ai payé ${x[1]} de ${x[2]}` } : null; };
// « Ma fille a besoin de 200 euros » : elle demande, elle ne range pas sous « Fille a besoin ».
const BESOIN = r(`^${POLI}(mon|ma|mes) (fils|fille|frere|soeur|mere|pere|parents|enfants|copain|copine|mari|femme|conjoint|conjointe|ami|amie|grand mere|grand pere) (?:a|ont) besoin (?:de |d )${N}${BOUT}`), ACCENT = { frere: "frère", soeur: "sœur", mere: "mère", pere: "père", "grand mere": "grand-mère", "grand pere": "grand-père" };
function besoin(s, phrase) {
  const x = BESOIN.exec(s), M = sommes(phrase); if (!x || M.length !== 1) return null; const qui = ACCENT[x[2]] || x[2], ta = { mon: "ton", ma: "ta", mes: "tes" }[x[1]];
  return { question: { texte: `${eur(M[0])} pour ${ta} ${qui} : c’est déjà donné, ou c’est prévu ?`, attend: null, choix: [{ texte: "Déjà donné", actions: [A("depense-noter", { montant: M[0], note: propre(qui) })] }, { texte: "Prévu ce mois-ci", actions: [A("ligne-mettre", { liste: "depenses", nom: `Pour ${x[1]} ${qui}`, montant: M[0], unefois: true, nouveau: true, libre: true })] }] } };
}

/* --- la même demande, dite autrement --- */
// « 2 cafés à 1,50 » : un prix chacun, ou le total ? « Resto 45 + pourboire 5 » : une seule addition.
const CHACUN = /^\s*(?:(?:j['’ ]?\s*ai\s+(?:pris|achet[ée]|pay[ée]|bu)|on\s+a\s+(?:pris|achet[ée]|pay[ée]|bu))\s+)?([2-9]|1\d|20|deux|trois|quatre|cinq|six)\s+([\p{L}][\p{L}'’ -]{1,24}?s)\s+[àa]\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?(\s+(?:chacune?|(?:l['’ ]\s*)?une?|pi[èe]ce|l['’ ]\s*unit[ée]))?[\s.!]*$/iu, NOMBRE = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 }, TITRE = /\b(?:actions?|parts?|etfs?|titres?|bitcoins?|pieces?|lingots?|scpi|trackers?|obligations?|cryptos?|loyers?|appart\w*|studios?|enfants?|comptes?)\b/;
function chacun(phrase) {
  const x = CHACUN.exec(phrase), M = x && sommes(`${x[2]} ${x[3]} euros`); if (!x || M.length !== 1 || TITRE.test(nu(x[2])) || !reconnaitre(x[2], "depenses")) return null; const n = NOMBRE[x[1].toLowerCase()] || +x[1], t = M[0] * n, note = propre(x[2]), un = (montant) => [A("depense-noter", { montant, note })];
  return x[4] ? { actions: un(t) } : { question: { texte: `${eur(M[0])}, c’est le prix d’un seul, ou le total ?`, attend: null, choix: [{ texte: `Un seul : ${eur(t)} en tout`, actions: un(t) }, { texte: `Le total : ${eur(M[0])}`, actions: un(M[0]) }] } };
}
const POURBOIRE = /^(.*?\p{L}.*?)\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?\s*(?:\+|et|plus|avec)\s*(?:(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?\s*(?:de\s+)?pourboire|(?:le\s+|un\s+)?pourboire\s*(?:de\s+)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?)[\s.!]*$/iu;
function pourboire(phrase) { const x = POURBOIRE.exec(phrase); if (!x) return null; const c = (n) => Math.round(parseFloat(n.replace(",", ".")) * 100), t = c(x[2]) + c(x[3] || x[4]); return { redit: `${x[1]} ${String(t / 100).replace(".", ",")} euros` }; }
const AUTRES = [
  // « Je touche ma paye quand », « je préfère ne plus geler » : jamais un numéro d'aide pour ça.
  [/^(?:(?:et|bon|alors|dis) )*(?:(?:je|on) (?:touche|recois|ai|a) (?:ma |mon |la |le )?(?:paye|paie|salaire)|(?:ma |mon |la |le )(?:paye|paie|salaire) (?:arrive|tombe|vient|est verse|est versee|c est)|(?:elle|il) (?:arrive|tombe) (?:ma |mon )?(?:paye|paie|salaire)) (?:quand|quel jour|a quelle date|le combien)$/, () => ({ redit: "quand est-ce que je touche mon salaire ?" })],
  [/^(?:(?:et|bon|alors|finalement|en fait) )*(?:(?:je (?:prefere|veux|voudrais|souhaite)|j aimerais|on) (?:ne )?(?:plus|pas) (?:geler|le geler|la geler|geler (?:mon |l |cette )?epargne)|(?:arrete|annule|enleve|retire|stop|stoppe)(?: de)? (?:le gel|geler)|plus de gel|on arrete (?:de geler|le gel))(?: (?:mon epargne|l epargne|ce mois ci|stp|merci))*$/, (E) => (mois(E).gel > 0 ? { actions: [A("epargne-degeler")] } : dit(parcours() === "budget" ? "Rien n’est gelé dans ton mois." : "Rien n’est gelé ce mois-ci : l’épargne conseillée suit tes chiffres. Pour en geler une partie, dis par exemple « gèle 200 euros »."))],
  // « Si je perds mon travail » : ce que tiennent les comptes.
  [/^(?:(?:et|bon|alors|imagine|du coup) )*(?:si (?:je (?:perds|perdais) mon (?:travail|boulot|job|emploi)|je (?:n ai|n avais|ai|avais) plus de (?:travail|boulot|salaire|revenus?)|je suis (?:viree?|licenciee?|au chomage))|(?:je (?:tiens|tiendrais) combien de temps|combien de temps je (?:tiens|tiendrais)) (?:si (?:je (?:perds|perdais) mon (?:travail|boulot|job|emploi)|je suis viree?)|sans (?:travail|boulot|salaire)))(?: (?:je (?:fais|tiens|tiendrais) (?:quoi|combien(?: de temps)?|comment)|ca (?:donne|fait) quoi|il se passe quoi))?$/, () => ({ redit: "combien de temps je tiens sans revenu ?" })],
  // « J'ai plus un rond », « je suis fauchée » : la fiche qui aide à tenir jusqu'à la paye.
  [/^(?:(?:bon|la|et|mais|aie|pepite|en ce moment|ce mois ci|franchement) )*(?:(?:je (?:n )?ai|j ai|il (?:ne )?me reste|on (?:n )?a) (?:deja )?(?:plus|pas) (?:un rond|un sou|un radis|un euro|une thune|de thunes?|de sous?|d argent|d argent du tout|rien sur (?:mon|le) compte|un centime|assez pour finir le mois|assez d argent pour finir le mois)|(?:je suis|on est|me voila) (?:completement |deja |encore |totalement )?(?:fauchee?s?|a sec|raide|dans la deche|dans la galere|ruinee?s?|sans le sou)|(?:je|on) (?:galere|rame)(?: (?:trop|grave|financierement))?|(?:je|on) (?:n )?(?:arrive|arrivons|y arrive) (?:pas|plus) a (?:finir|boucler|tenir)(?: (?:le|mes|les|la fin du|la fin de|jusqu a la fin du))? (?:mois|fins? de mois)|(?:mes )?fins? de mois (?:sont |c est )?(?:difficiles?|compliquees?|dures?))(?: (?:en ce moment|ce mois ci|deja|jusqu a la paye|jusqu au \d{1,2}|avant la fin du mois|ce mois|pour finir le mois))*$/, () => ({ reponse: { id: "tenir-fin-de-mois" } })],
  [/^(?:(?:bon|alors|et) )*(?:remets?|remettre|repars|repartir|recommence|mets) (?:tout |l appli |mon appli |les compteurs )*(?:a|de) zero$/, () => ({ redit: "supprime tout" })],
  [/^(?:(?:est ce qu il )?(?:me )?reste t il|il (?:me )?reste|y a t il|est ce qu il (?:me )?reste) (?:quelque chose|un peu|un truc|de l argent|un peu d argent) (?:pour .*|a depenser)?$/, () => ({ redit: "combien il me reste ?" })],
  [/^(?:(?:oups|mince|zut|ah|non) )*je me suis (?:trompee?|plantee?) de mois$/, () => dit("En haut de « Mon mois », touche le nom du mois : tu choisis le bon, et tes lignes sont là. Si une dépense est partie dans le mauvais mois, dis-moi « supprime la dernière dépense », change de mois, puis redis-la-moi.")],
  [/^(?:essence|gazole|gasoil|diesel|sp95|sp98|e10) \d+(?: \d+)? (?:e |euros? )?(?:le|du|au|par) litre$/, () => dit("Je ne garde pas le prix au litre, seulement ce que tu paies. Dis-moi la somme, par exemple « plein 62 euros ».")],
  [/^(?:(?:bon|la|en ce moment|depuis hier|depuis) )*(?:je suis|je me retrouve|on m a mise?|ils m ont mise?) en (?:arret(?: (?:maladie|de travail))?|accident du travail)(?: (?:depuis|jusqu|pour|cette|ce) .*)?$/, () => ({ reponse: { id: "arret-maladie" } })],
  [/^(?:(?:bon|et|alors) )*(?:combien (?:je dois|il faut|faut il|on doit) (?:avoir|garder|mettre)(?: d argent)? de cote|(?:je dois|il faut|faut) avoir combien de cote)(?: au cas ou| au minimum| en tout)?$/, () => ({ reponse: { id: "epargne-de-secours" } })],
  [/^(?:(?:bon|et|alors) )*(?:(?:j ai|on a|il y a) \d[\d ]*(?: ?(?:euros?|balles|e))? qui (?:dorment|dort|trainent|servent a rien|ne servent a rien)(?: sur (?:mon|un|le) (?:compte|livret).*)?|(?:je|on) (?:mets?|met|laisse|place) tout (?:sur|dans) (?:le |un |mon )?(?:livret a|livret|ldds?|lep|pel|pea|bitcoin|assurance vie|bourse)|quel est le (?:placement|livret|support) le (?:plus|moins) (?:risque|sur|dangereux|rentable))$/, () => ({ redit: "où placer mon argent ?" })],
  [/^(?:(?:bon|ca y est|voila|et|la) )*(?:je (?:demissionne|quitte mon (?:travail|boulot|job|emploi)|vais demissionner|viens de demissionner)|j ai (?:demissionne|quitte mon (?:travail|boulot|job|emploi)|pose ma dem\w*))(?: (?:hier|ce matin|aujourd hui|la semaine derniere))?(?: (?:j ai droit a quoi|j ai le droit au chomage|je touche quoi|ca change quoi))?$/, () => dit("Un départ, ça se prépare aussi côté argent. En général, une démission n’ouvre pas droit au chômage, sauf dans certains cas prévus par les règles : demande à France Travail, si possible avant de partir. Dans l’appli, change ton salaire dès que tu connais ton dernier jour, par exemple « mon salaire passe à 900 ce mois-ci ». Je te dis alors ce qu’il reste, et combien de temps tes comptes tiennent.")],
  [/^(?:(?:bon|ca y est|voila|et|la) )*(?:je (?:viens de )?(?:me separe|me separer|divorce|divorcer)|on (?:se separe|vient de se separer|divorce)|je suis (?:separee?|en train de (?:divorcer|me separer)))(?: (?:hier|depuis peu|cette semaine|de (?:mon|ma) \w+))?$/, () => dit("Je suis désolée, ce n’est pas un moment simple. Côté argent, on peut y aller petit à petit : note ton compte à toi, retire ce que tu ne paies plus, et change ton loyer s’il bouge. Pense aussi à prévenir la Caf et les impôts : tes aides et ton impôt peuvent changer. Dis-moi par quoi tu veux commencer, par exemple « supprime le compte commun ».")],
  [/^(?:(?:bon|ca y est|voila|et|la) )*(?:je (?:vais )?demenage(?:r)?|on (?:va )?demenage(?:r)?|je change d appart\w*)(?: (?:bientot|le mois prochain|la semaine prochaine|en \w+|cet ete|dans \w+ \w+))?$/, () => dit("Pour ton budget, trois choses comptent : le nouveau loyer, le dépôt de garantie, et les frais du déménagement. Dis-moi par exemple « le loyer passe à 700 en février » et « déménagement 400 euros ». Pense à prévenir la Caf : l’aide au logement se redemande pour le nouveau logement. Et résilie ou transfère ton électricité, ton internet et ton assurance.")],
];
const autrement = (s, E) => { for (const [t, f] of AUTRES) if (t.test(s)) return f(E); return null; };

/* --- ce qui change sur une ligne --- */
const DE_PLUS = r(`^${POLI}(?:je|on) (?:touche|recois|gagne|vais toucher|va toucher|ai touche|a touche) ${N} de plus(?: (?:ce mois ci|ce mois|sur mon salaire|sur ma paie|sur ma paye))?${BOUT}`);
// « Je touche 50 euros de plus ce mois-ci » : le salaire ne devient pas 50 €.
function enPlus(s, phrase, E) {
  const M = sommes(phrase); if (!DE_PLUS.test(s) || M.length !== 1) return null; const y = ligne("salaire", E, ["revenus"]), seul = [A("ligne-mettre", { liste: "revenus", nom: "Supplément", montant: M[0], unefois: true, nouveau: true, libre: true })]; if (!y) return { actions: seul };
  return { question: { texte: `${eur(M[0])} de plus : c’est sur ton salaire, ou à part ?`, attend: null, choix: [{ texte: "À part, ce mois-ci", actions: seul }, { texte: `Sur mon salaire : ${eur((y.x.montant || 0) + M[0])}`, actions: [mettre(y, { plus: M[0] })] }] } };
}
// « Je ne touche plus la CAF », « Spotify c'est fini » : la ligne s'en va, après un oui.
const PLUSRIEN = r(`^${POLI}(?:je (?:ne )?(?:touche|recois|percois|ai)|j ai|on (?:ne )?(?:touche|recoit)) plus ${LE}(?:de |d )?${NOM}${BOUT}`), FINI = r(`^${POLI}${LE}${NOM} (?:c est|est) (?:fini|finie|termine|terminee|resilie|resiliee|arrete|arretee|stoppe|mort)${BOUT}`);
function plusRien(s, E) {
  const x = PLUSRIEN.exec(s), y = x && ligne(x[1], E, ["revenus"]); if (y) return { actions: [A("ligne-supprimer", { liste: "revenus", id: y.x.id, nom: y.x.nom })] };
  const z = FINI.exec(s); if (!z) return null; const c = ligne(z[1], E, ["charges"]), k = reconnaitre(z[1], "charges"); if (c) return { actions: [A("ligne-supprimer", { liste: "charges", id: c.x.id, nom: c.x.nom })] }; return k?.exact ? dit(`« ${k.nom} » n’est pas dans tes charges, alors il n’y a rien à enlever. Si elle porte un autre nom, dis-le-moi.`) : null;
}
// « Canal plus à deux, 12 euros chacun » : sa part, et le « deux » n'est pas une somme.
const PARTAGE = /^(.*?\p{L}.*?)\s+(?:[àa]\s+(?:deux|2|trois|3|quatre|4)|en\s+coloc\w*)\s*,?\s*(?:et\s+)?(?:[çc]a\s+fait\s+|c['’ ]est\s+)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?\s*(?:chacune?|par\s+personne|par\s+t[êe]te|pour\s+moi)[\s.!]*$/iu;
const partage = (phrase) => { const x = PARTAGE.exec(phrase); return x ? { redit: `${x[1]} ${x[2]} euros`, apres: "J’ai compté ta part seulement." } : null; };
// « Ma mutuelle est prélevée le 8 », sans mutuelle notée : il manque son prix. « Tout est prélevé le 5 » : le jour de toutes les charges.
const LEJOUR = r(`^${POLI}${LE}${NOM} (?:est|sont|c est|passe|passent|tombe|tombent) (?:prelevee?s? |debitee?s? |pris |prise )?le (1er|premier|[12]?\\d|3[01])(?: (?:du mois|de chaque mois|chaque mois|tous les mois))?${BOUT}`);
function leJourDit(s, E) {
  const x = LEJOUR.exec(s), j = x && (/er/.test(x[2]) ? 1 : +x[2]); if (!x || !j) return null;
  if (/^(?:tout|tous|toutes mes charges|mes charges|les charges|toutes les charges|mes prelevements|les prelevements|tous mes prelevements)$/.test(x[1])) { const L = mois(E).charges.filter((c) => c.montant > 0 && !c.unefois); return L.length ? { actions: L.slice(0, 20).map((c) => A("ligne-mettre", { liste: "charges", id: c.id, nom: c.nom, jour: j })) } : dit("Tu n’as pas encore de charge notée. Ajoute-les, et je leur mets ce jour-là."); }
  const k = reconnaitre(x[1], "charges"); return k?.exact && !trouverLignes(x[1], mois(E)).some((y) => y.sur) ? { actions: [A("ligne-mettre", { liste: "charges", nom: k.nom, jour: j, nouveau: true })] } : null;
}
// « Marché 34 dont 10 de fleurs » : deux dépenses, et le total reste juste.
const DONT = /^\s*(?:j['’ ]?\s*ai\s+(?:pay[ée]|d[ée]pens[ée]|mis)\s+)?(\p{L}[\p{L}'’ -]{1,24}?)\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?\s*,?\s*dont\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|e|balles)?\s*(?:de|du|d['’]|pour(?:\s+(?:les?|la|l['’]))?|en)\s*(\p{L}[\p{L}'’ -]{1,24}?)[\s.!]*$/iu;
function dont(phrase) {
  const x = DONT.exec(phrase); if (!x || !reconnaitre(x[1], "depenses")) return null; const c = (n) => Math.round(parseFloat(n.replace(",", ".")) * 100), t = c(x[2]), p = c(x[3]); if (p >= t || /remise|reduction|r[ée]duc|bon|tva|livraison/i.test(x[4])) return null;
  return { actions: [A("depense-noter", { montant: t - p, note: propre(x[1]) }), A("depense-noter", { montant: p, note: propre(x[4]) })] };
}
// « J'ai utilisé mon épargne pour la voiture, 400 euros » : de l'argent repris, pas mis de côté.
const PUISE = /^\s*(?:j['’ ]?\s*ai|on\s+a)\s+(?:utilis[ée]|puis[ée]\s+dans|pioch[ée]\s+dans|tap[ée]\s+dans|entam[ée]|cass[ée])\s+(?:mon|ma|mes|notre|nos)\s+(?:[ée]pargne|[ée]conomies|livret(?:\s+a)?|tirelire)(?=[^?]*\d)[^?]*$/iu;
const puise = (phrase, E) => { const M = PUISE.test(phrase) && sommes(phrase); return M && M.length === 1 && E.parcours !== "patrimoine" ? { redit: `j’ai pris ${String(M[0] / 100).replace(".", ",")} euros sur mon livret`, apres: "Si tu l’as déjà dépensé, dis-moi aussi la dépense." } : null; };
// « Je peux mettre combien de côté si je garde 300 ? »
const SIGARDE = /\bsi (?:je|on) (?:garde|gardait|gardais|laisse|veux garder|mets mon matelas a)\b/;
function siGarde(s, phrase, E) {
  const m = mois(E), M = sommes(phrase); if (parcours() === "budget" || !SIGARDE.test(s) || M.length !== 1 || !/\b(?:de cote|epargner|economiser)\b/.test(s) || !/\bcombien\b/.test(s) || !m.genere || m.gel > 0) return null;
  const b = bilanDe(m); if (b.sansJour) return dit(quelJour(b)); const v = bilanDe({ ...m, matelas: M[0] }).resteAPlacer; return dit(`En gardant ${eur(M[0])}, tu pourrais mettre ${eur(v)} de côté ce mois-ci${m.matelas === null || m.matelas === M[0] ? "" : `, au lieu de ${eur(b.resteAPlacer)} avec ton matelas de ${eur(m.matelas)}`}. Pour le changer, dis « mets mon matelas à ${eur(M[0])} ».`);
}

/* --- le matelas et l'épargne --- */
const MINIMUM = r(`^${POLI}(?:(?:toujours )?(?:garder|garde|avoir|conserver)(?: toujours)?(?: au moins| au minimum| minimum)?) ${N}(?: (?:au moins|au minimum|minimum|de cote au cas ou|au cas ou|de matelas|de securite|sur (?:mon|le) compte|en fin de mois|a la fin du mois))+${BOUT}`), MATELAS = r(`^${POLI}(baisse|diminue|reduis|enleve|descends|augmente|monte|remonte|ajoute)[rz]? ${LE}matelas (?:de |d )?${N}${BOUT}`);
function matelas(s, phrase, E) {
  if (parcours() === "budget") return null; const M = sommes(phrase); if (M.length !== 1) return null; if (MINIMUM.test(s)) return { actions: [A("matelas", { montant: M[0] })] };
  const x = MATELAS.exec(s), v = mois(E).matelas; if (!x) return null; if (v === null || v === undefined) return dit("Tu n’as pas encore choisi ton matelas. Dis-moi combien tu veux garder au minimum en fin de mois."); const moins = /^(?:baisse|diminue|reduis|enleve|descends)/.test(x[1]);
  return moins && M[0] > v ? dit(`Ton matelas est à ${eur(v)} : je ne peux pas l’abaisser de ${eur(M[0])}. Dis-moi le montant que tu veux garder.`) : { actions: [A("matelas", { montant: moins ? v - M[0] : v + M[0] })] };
}
const POURQUOI = /^(?:(?:et|mais|bon|alors) )*(?:pourquoi (?:tu (?:me |m )?(?:proposes?|conseilles?|dis) (?:de mettre )?(?:\d[\d ]*(?: ?euros?)?|ca|cette somme|ce montant|autant|si peu)(?: de cote)?|c est \d[\d ]*(?: ?euros?)? (?:l epargne|de cote))|d ou (?:sort|vient) (?:l epargne (?:conseillee|proposee)|la somme conseillee)|comment (?:tu calcules?|est calculee?) (?:l epargne|mon epargne|l epargne conseillee))(?: (?:de cote|a epargner|d epargne))?$/;
function pourquoi(s, E) {
  if (parcours() === "budget" || !POURQUOI.test(s)) return pourquoiEpargne(s, E); const m = mois(E); return m?.genere && m.matelas !== null ? direPourquoi(m) : null;
}
const RATE = /^(?:(?:bon|et|ben|mince|zut|ce mois ci) )*(?:j ai pas pu|je n ai pas pu|j ai pas reussi a|je n ai pas reussi a|j ai rien pu|je n ai rien pu|impossible d|je peux pas|je ne peux pas|je n arrive pas a|j arrive pas a) (?:d )?(?:epargner|economiser|mettre (?:de l argent )?de cote)(?: (?:ce mois ci|ce mois|cette fois|du tout|en ce moment))*$/;
const rate = (s) => (RATE.test(s) ? dit("Ça arrive, et ce n’est pas grave : un mois sans épargne ne casse rien. Le plus utile, c’est de garder ton matelas. Le mois prochain, je recalcule tout avec tes nouveaux chiffres, et on regarde ensemble ce qui est possible, même une petite somme.") : null);
// « 100 euros par mois, ça fait combien au bout de 5 ans ? », sans l'onglet Simuler : une multiplication, sans intérêts, et c'est dit.
const CHAQUE = r(`^(?:(?:et |si |alors )*(?:je mets |je verse |j epargne |je place |j economise |on met )?)${N} (?:de cote )?(?:par|chaque|tous les) mois(?: de cote)?(?: ca| cela)? ?(?:(?:me |nous )?(?:fait|donne|ferait|fera) )?(?:combien|quoi)? ?(?:au bout de|pendant|sur|en|dans|apres) (\\d{1,2}) (ans?|annees?|mois)(?: (?:ca|cela) (?:fait|donne|ferait|fera|me fait) (?:combien|quoi))?$`);
function chaque(s, phrase) {
  if (riche()) return null; const x = CHAQUE.exec(s), M = montants(phrase).map((m) => m.centimes); if (!x || !M.length) return null; const n = +x[2] * (x[3] === "mois" ? 1 : 12), t = M[0] * n; if (!n) return null;
  return dit(`${eur(M[0])} par mois pendant ${x[2]} ${x[3] === "mois" ? "mois" : +x[2] > 1 ? "ans" : "an"}, ça fait ${eur(t)} mis de côté. C’est une simple multiplication : je n’ai pas compté d’intérêts.`);
}

/* --- les mois --- */
const PROCHAIN = /^(?:(?:et|bon|alors|dis) )*(?:(?:le mois prochain|en fin de mois prochain|a la fin du mois prochain) (?:j aurai|je vais avoir|il me restera|il va me rester|j aurais|on aura) (?:combien|quoi)|(?:j aurai|je vais avoir|il me restera|il va me rester) combien (?:le mois prochain|a la fin du mois prochain)|combien (?:j aurai|je vais avoir|j aurais) (?:le mois prochain|a la fin du mois prochain))$/;
const prochain = (s, E) => (PROCHAIN.test(s) ? { actions: [A("lire", { quoi: "reste", mois: decaler(moisReel(), 1) })] } : null);
const COPIE = r(`^${POLI}(?:copie|recopie|reprends|reprend|recupere|duplique|remets)[rz]? (?:tout |toutes? |les charges |mes charges |les lignes |mes lignes |les depenses |mes depenses |les revenus |mes revenus )*(?:le |du |mon |de mon )?mois (?:dernier|d avant|precedent|passe)$`);
function copie(s, E) {
  if (!COPIE.test(s)) return null; const m = mois(E), avant = Object.keys(E.mois).filter((k) => k < m.cle).sort().pop();
  return dit(avant ? `C’est déjà fait : quand je prépare un mois, je reprends tes charges, tes dépenses prévues et tes revenus du mois d’avant. En ${moisNom(m.cle)}, il ne reste qu’à changer ce qui bouge.` : `Je n’ai pas de mois avant ${moisNom(m.cle)}, alors il n’y a rien à reprendre. Le mois suivant, je reprendrai tes lignes toute seule.`);
}
const SIPEU = /^(?:(?:et|mais|bon|alors|dis) )*(?:pourquoi (?:il (?:ne )?me reste(?:ra|rait)? (?:que |seulement |si |aussi )?(?:peu|\d[\d ]*(?: ?euros?)?|ca)|j ai si peu|c est si peu)(?: (?:a la fin|en fin) (?:du|de) mois)?|(?:explique|expliquer?|montre)(?: moi)? (?:le|ton|ce|mon) (?:calcul|chiffre|reste|resultat|fin de mois)|comment tu (?:calcules?|trouves?|arrives? a) (?:ca|ce chiffre|ce resultat|mon reste|le reste|ma fin de mois|\d[\d ]*(?: ?euros?)?))$/;
const siPeu = (s, E) => (SIPEU.test(s) ? detailReste(E) : null);
/** Le reste du mois, terme par terme. Null si le mois n'est pas généré, ou déjà fini. */
export function detailReste(E) {
  const m = mois(E); if (!m?.genere || m.cle < moisReel()) return null; const b = bilanDe(m), L = [`Tes comptes, au dernier solde noté : ${eur(b.soldes)}`, b.aRecevoir > 0 && `Tes revenus encore à venir : + ${eur(b.aRecevoir)}`, b.chargesAVenir > 0 && `Tes charges à venir : − ${eur(b.chargesAVenir)}`, b.depensesAVenir > 0 && `Ce qui reste de tes dépenses prévues, comme les courses : − ${eur(b.depensesAVenir)}`, b.aSortir + b.gelReste > 0 && `L’argent à mettre de côté : − ${eur(b.aSortir + b.gelReste)}`].filter(Boolean);
  return dit(`Fin ${moisNom(m.cle)}, il te reste ${eur(b.finApres)}. Voilà comment :\n${L.map((x) => `- ${x}`).join("\n")}\nSi une ligne te paraît fausse, dis-moi laquelle et on la corrige.`);
}

/* --- le patrimoine --- */
// « J'ai combien en crypto ? », « combien ai-je en bourse ? » : une famille entière, additionnée.
const FAMILLES = [["crypto", /^(?:mes |les )?cryptos?(?:monnaies?)?$/], ["bourse", /^(?:la |mes )?(?:bourse|actions et etfs?)$/], ["immobilier", /^(?:l |mon )?immo(?:bilier)?$/], ["metaux", /^(?:l |mon )?or(?: et metaux)?$|^metaux(?: precieux)?$/], ["retraite", /^(?:la |mon |mes )?(?:retraite|epargne retraite|epargne salariale)$/], ["disponible", /^(?:mes )?livrets?$|^epargne disponible$/]];
const ENFAMILLE = /^(?:(?:et|bon|alors|dis) )*(?:(?:j ai|on a|je possede) combien|combien (?:j ai|ai je|on a|est ce que j ai|je possede)|c est combien|combien) (?:d argent |d euros )?(?:place |investi )?(?:en|de|dans|sur|pour) (.{2,24}?)(?: (?:en tout|au total|actuellement|aujourd hui|maintenant))*$/;
function famille(s, E) {
  const x = riche() && ENFAMILLE.exec(s), k = x && FAMILLES.find(([, t]) => t.test(x[1]))?.[0]; if (!k) return null; const G = GROUPES.find((g) => g.id === k), L = E.actifs.filter((a) => classeDe(a).groupe === k && mesurer(a).valeur > 0).sort((a, b) => mesurer(b).valeur - mesurer(a).valeur), t = L.reduce((n, a) => n + mesurer(a).valeur, 0);
  if (!L.length) return dit(`Je ne vois rien en « ${G.nom} » dans ton patrimoine. Si tu en as, dis-le-moi avec le montant et je l’ajoute.`); const y = possede(E), part = y.brut > 0 ? Math.round((t / y.brut) * 100) : 0;
  return dit(`${G.nom} : ${eur(t)}${part ? `, soit ${part} % de ce que tu possèdes` : ""}.${L.length > 1 ? `\n${L.slice(0, 6).map((a) => `- ${a.nom} : ${eur(mesurer(a).valeur)}`).join("\n")}${L.length > 6 ? `\n- ${etAutres(L.length - 6)}` : ""}` : ` C’est « ${L[0].nom} ».`}`);
}
const NET = /^(?:(?:et|bon|alors|dis|donne moi|montre moi|c est quoi|quel est|c est combien|combien) )*mon patrimoine(?: (?:net|total|brut))?(?: (?:c est combien|combien|aujourd hui|actuel|maintenant))*$/, BOUGE = /^(?:(?:et|bon|alors|comment) )*(?:mon patrimoine (?:a (?:evolue|bouge|change)|evolue|il a evolue)(?: comment| comme|)|(?:a evolue|evolue) mon patrimoine|(?:quelle est )?l evolution de mon patrimoine)(?: (?:ces derniers temps|depuis le debut|en ce moment))?$/;
const net = (s, E) => (!riche() || !E.actifs.length ? null : NET.test(s) ? { actions: [A("lire", { quoi: "patrimoine" })] } : BOUGE.test(s) ? { actions: [A("lire", { quoi: "patrimoine", evolution: "1m" })] } : null);
// « Quel est mon placement le plus risqué ? » : la nature de chaque placement, pas un avis sur la personne.
const RISQUE = /^(?:(?:et|dis|alors) )*(?:(?:quel est|c est quoi|lequel est) )?(?:mon|mes|de mes) (?:placements?|actifs?|investissements?|ligne)s? (?:le |la |les )?(plus|moins) (?:risquee?s?|sure?s?|dangereux|volatile?s?)$/;
function risque(s, E) {
  const x = riche() && RISQUE.exec(s); if (!x) return null; const sur = /\bsure?s?$/.test(s), haut = (x[1] === "plus") !== sur, L = E.actifs.filter((a) => { const c = classeDe(a); return !c.dette && c.nature !== "usage" && c.risque > 0 && mesurer(a).valeur > 0; }); if (!L.length) return dit("Je ne vois pas encore de placement dans ton patrimoine.");
  const v = (haut ? Math.max : Math.min)(...L.map((a) => classeDe(a).risque)), K = L.filter((a) => classeDe(a).risque === v), nature = K.every((a) => classeDe(a).nature === "garanti") ? "Le montant ne baisse pas tout seul." : v >= 5 ? "Son prix peut monter ou descendre très fort, très vite." : v >= 3 ? "Son prix peut monter ou descendre." : "Il bouge peu, mais il n’est pas toujours garanti.";
  return dit(`Par nature, c’est ${K.slice(0, 4).map((a) => `« ${a.nom} »`).join(", ")}${K.length > 4 ? ` ${etAutres(K.length - 4)}` : ""}. ${nature} Je regarde seulement la famille du placement : ce n’est pas un avis sur ce que tu dois en faire.`);
}
// « J'ai un appartement qui vaut 180 000 € » : l'habiter ou le louer change sa famille, alors elle demande.
const LOGEMENT = r(`^${POLI}(?:(?:j ai|on a|je possede|nous avons|note|ajoute[rz]?|mets?)(?: aussi)? )(?:un |une |mon |ma |notre |l |le |la )(?:petit |petite |grand |grande )?(appart|appartement|maison|studio|duplex|loft|logement|[tf][1-9]|villa) (?:qui vaut |d une valeur de |estimee? a |valant |de |a |pour )${N}${BOUT}`), ROULE = r(`^${POLI}(?:(?:j ai|on a|je possede|nous avons)(?: aussi)? )(?:un |une )(voiture|moto|scooter|bateau|camping car|montre|terrain|garage|parking) (?:qui vaut |d une valeur de |estimee? a |valant )${N}${BOUT}`);
const QUOI = { appart: "Appartement", appartement: "Appartement", maison: "Maison", studio: "Studio", duplex: "Duplex", loft: "Loft", logement: "Logement", villa: "Villa" }, OBJET = { voiture: "voiture", moto: "moto", scooter: "moto", bateau: "bateau", "camping car": "bateau", montre: "montre", terrain: "terrain", garage: "parking", parking: "parking" };
function logement(s, phrase, E) {
  if (!riche() || /\?/.test(phrase)) return null; const M = sommes(phrase), x = LOGEMENT.exec(s), z = !x && ROULE.exec(s), v = M.at(-1); if ((!x && !z) || !v || M.length > 2) return null;
  if (z) return { actions: [A("actif-mettre", { nom: propre(z[1].replace("camping car", "camping-car")), classe: OBJET[z[1]], montant: v, nouveau: true })] }; if (E.actifs.some((a) => nu(a.nom).split(" ").includes(x[1]) && classeDe(a).groupe === "immobilier")) return null;
  const nom = QUOI[x[1]] || x[1].toUpperCase(), un = (classe) => [A("actif-mettre", { nom, classe, montant: v, nouveau: true })];
  return { question: { texte: `${nom}, ${eur(v)} : tu l’habites, ou tu le loues ?`.replace("tu le loues", /^(?:Maison|Villa)$/.test(nom) ? "tu la loues" : "tu le loues"), attend: null, choix: [{ texte: "Je l’habite", actions: un("residence") }, { texte: "Je le mets en location".replace("le mets", /^(?:Maison|Villa)$/.test(nom) ? "la mets" : "le mets"), actions: un("locatif") }, { texte: "Résidence secondaire", actions: un("secondaire") }] } };
}
// « Il me reste 120 000 à rembourser dessus » : quel crédit ? Elle ne devine pas.
const DOIS = r(`^${POLI}(?:et )?(?:il me reste|il reste|je dois|je dois encore|on doit encore|il nous reste) (?:encore )?${N} (?:a |de credit |a payer |a rembourser )(?:rembourser|payer|dessus)?(?: dessus| de credit)?${BOUT}`);
function dois(s, phrase, E, element) {
  if (!riche() || /\?/.test(phrase)) return null; const x = DOIS.exec(s), M = sommes(phrase); if (!x || M.length !== 1 || E.actifs.some((a) => classeDe(a).dette && mesurer(a).valeur > 0)) return null; const un = (classe) => [A("actif-mettre", { nom: CLASSES.find((c) => c.id === classe).nom, classe, montant: M[0], nouveau: true })], b = element?.type === "actif" && E.actifs.find((a) => a.id === element.id), g = b && classeDe(b);
  if (g?.groupe === "immobilier" && /\bdessus\b/.test(s)) return { actions: un("credit-immo") }; if (g?.id === "voiture" && /\bdessus\b/.test(s)) return { actions: un("credit-auto") };
  return { question: { texte: `${eur(M[0])} à rembourser : c’est quel crédit ?`, attend: null, choix: [["Crédit immobilier", "credit-immo"], ["Crédit auto", "credit-auto"], ["Crédit conso", "credit-conso"], ["Prêt étudiant", "credit-etudiant"]].map(([texte, k]) => ({ texte, actions: un(k) })) } };
}
// « Mon PEL est à 15 000 au taux de 2 % » : la somme d'abord, le taux se garde sur la fiche.
const AUTAUX = /^\s*((?:mon|le|un|mes)\s+(?:pel|cel|livret(?:\s+\p{L}+)?|compte\s+à\s+terme|compte\s+a\s+terme|fonds\s+euros?)\s+(?:est\s+|c['’ ]est\s+|vaut\s+)?(?:à\s+|a\s+)?\d[\d\s]*(?:[.,]\d{1,2})?(?:\s*(?:€|euros?))?)\s*,?\s+(?:au\s+taux\s+de|à|a|avec\s+un\s+taux\s+de)\s+\d+(?:[.,]\d+)?\s*%[\s.!]*$/iu;
const autaux = (phrase) => { const x = riche() && AUTAUX.exec(phrase); return x ? { redit: x[1], apres: "Le taux, tu le gardes sur la fiche de ce placement : ouvre-la, puis « Modifier »." } : null; };
// « J'ai ouvert un PEA chez Boursobank » : il manque ce qu'il y a dessus.
const OUVERT = r(`^${POLI}(?:j ai|on a|je viens d) (?:ouvert|ouvrir|cree|creer) (?:un |une |mon |ma |notre )(pea|pea pme|pel|cel|ldds?|lep|livret a|livret jeune|per|assurance vie|compte titres?|cto)(?: (?:chez|a|au|sur|avec) ([a-z0-9 ]{2,24}?))?(?: (?:hier|aujourd hui|ce matin|cette semaine|ce mois ci))*$`), CONTRAT = { pea: "PEA", "pea pme": "PEA-PME", pel: "PEL", cel: "CEL", ldd: "LDDS", ldds: "LDDS", lep: "LEP", "livret a": "Livret A", "livret jeune": "Livret Jeune", per: "PER", "assurance vie": "Assurance vie", "compte titre": "Compte-titres", "compte titres": "Compte-titres", cto: "Compte-titres" };
function ouvert(s, phrase) {
  const x = !/\?/.test(phrase) && OUVERT.exec(s); if (!x) return null; const nom = CONTRAT[x[1]]; if (!riche()) return null;
  return { actions: [A("actif-mettre", { nom, ...(x[2] ? { plateforme: propre(tel(x[2], phrase)) } : {}) })] };
}
// « Coche tous mes versements », « note que j'ai fait mon versement DCA » : ceux du plan du mois.
const COCHE = r(`^${POLI}(?:(?:coche|valide|note)[rz]?(?: que)? )?(?:(?:j ai|on a) (?:bien )?(?:fait|verse|passe) )?(?:tous |toutes )?(?:mes|les|mon|le|ce) (?:versements?|dca|versements? (?:dca|du plan|du mois|prevus?))(?: (?:du mois|du plan|dca|programmes?|de ce mois(?: ci)?|prevus?))*$`);
function coche(s, E) {
  if (!riche() || !COCHE.test(s) || !/\b(?:coche|valide|fait|verse|passe)/.test(s)) return null; const L = mois(E).plan?.lignes || [], libres = L.filter((l) => !l.fait); if (!L.length) return dit("Tu n’as pas encore de versements prévus ce mois-ci. Dans « Mes versements du mois », en bas de ton patrimoine, ajoute ce que tu veux verser : ensuite tu le coches, ici ou là-bas."); if (!libres.length) return dit("Tes versements du mois sont déjà tous cochés.");
  return libres.length === 1 || /\b(?:tous|toutes|versements)\b/.test(s) ? { actions: libres.map((l) => A("versement-cocher", { nom: l.nom, id: l.id })) } : { question: { texte: "Lequel tu as fait ?", attend: null, choix: libres.slice(0, 6).map((l) => ({ texte: `${l.nom}, ${eur(l.montant)}`, actions: [A("versement-cocher", { nom: l.nom, id: l.id })] })) } };
}

/** element : ce dont on vient de parler, { type, id }. */
export function quotidien(phrase, E, { element = null } = {}) {
  const s = nu(phrase); if (!s || s.length > 140 || !mois(E)) return null;
  return gelPhrase(phrase, E) || fois(s, E) || deplus(s, phrase, E) || deVers(s, phrase, E) || pris(s, E) || auLieu(s, phrase, E) || rembourse(s, phrase, E) || revient(s, phrase) || cheque(phrase) || besoin(s, phrase) || matelas(s, phrase, E) || pourquoi(s, E) || rate(s) || chaque(s, phrase) || prochain(s, E) || copie(s, E) || siPeu(s, E) || famille(s, E) || net(s, E) || risque(s, E) || logement(s, phrase, E) || dois(s, phrase, E, element) || autaux(phrase) || ouvert(s, phrase) || coche(s, E) || enPlus(s, phrase, E) || plusRien(s, E) || partage(phrase) || leJourDit(s, E) || dont(phrase) || puise(phrase, E) || siGarde(s, phrase, E) || chacun(phrase) || pourboire(phrase) || autrement(s, E) || null;
}
