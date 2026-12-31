// « loyer 495 le 5, box 30 le 20, téléphone 9,99 » : des charges écrites ou dictées d'une traite. Module pur, sans IA.
//
// enVrac(texte) -> { lignes: [{ nom, montant (centimes, ou null s'il manque), jour (ou null) }], reste: [les bouts pas compris, tels qu'ils sont écrits] }
// Rien n'est deviné : deux sommes à la suite, une somme sans nom ou un prix à l'année restent dans « reste », et la personne les écrit autrement.
import { reconnaitre } from "../pepite/mots.js";
import { endormir } from "./rythme.js";
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const MOIS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const RANG = { jan: 1, fev: 2, mars: 3, avr: 4, mai: 5, juin: 6, juil: 7, aout: 8, sep: 9, oct: 10, nov: 11, dec: 12 }, rangMois = (s) => { const p = plat(s); return RANG[Object.keys(RANG).find((k) => p.startsWith(k))] || null; };
// « 864 le 15 octobre », « 864 en octobre », « 120 une fois par an en mars » : le mois est dit, il compte. Une fois par an, sans mois, reste à préciser.
const EN_MOIS = new RegExp(`(?<![\\p{L}\\d])(?:en|au mois d[e’']|(?:à la )?fin|(?:au )?début) ?(${MOIS})(?![\\p{L}])`, "iu"), PAR_AN = /\s*\(?(?:une fois (?:par|dans l['’]) ?(?:an(?:n[ée]e)?)|\bpar an\b|\bannuel(?:le)?\b|chaque ann[ée]e|tous les ans)\)?/i;
const ANNUELLE = /\btaxes?\b|\bfonciere?s?\b|\bimpots?\b|\bcontrole technique\b|\bvignette\b|\blicence\b|\bassurance scolaire\b|\bramonage\b|\bredevance\b|\bentretien (?:de la )?chaudiere\b/;
const RYTHME = /\bpar an\b|\ban+uel|\bl['’ ]ann[ée]e\b|trimestr|semestr|\btous les \d+ mois\b|\btoutes les \d+ semaines\b|\bpar (?:semaine|jour|trimestre)\b|hebdo/i;
const VIDE = /^(?:(?:et|puis|ensuite|aussi|plus|alors|donc|voici|voilà|il y a|j['’]ai|(?:je|on) (?:(?:pense|compte|vais|va|dois|doit|prévois|prévoit)(?: de| encore| aussi)? )?(?:d[ée]pense[rz]?|mets|met|mettre|paie|paye|payer|r[èe]gle|donne)|(?:je|on) (?:prévois|prévoit)|il (?:me |nous )?faut|mon|ma|mes|notre|nos|le|la|les|un|une|des|du|de|pour)\s+|l['’]\s*|[-–—•*·:=]\s*)+/i, FIN = /(?:\s+(?:de|du|à|a|pour|est|sont|c['’]est|cest|c|il|elle|ils|elles|ça|fait|font|(?:me |nous )?co[uû]te(?:nt)?|s['’][ée]l[èe]vent? [àa]|environ|vers|prélevée?s?|versée?s?|par mois|mensuel(?:le)?s?|en tout|(?:qui |il |elle |ils |elles |ça )?(?:part|partent|tombe|tombent|arrive|arrivent|passe|passent|sort|sortent|rentre|rentrent))|\s*[-–—:=(,.])+$/i;
const SEUL = /^(?:j['’]ai|je|on|il y a|et|ou|puis|le|la|les|de|du|des|un|une|mon|ma|mes|plus|aussi|avec|encore|environ|euros?|le mois)$/i, SIGLE = /^(?:apl|aah|rsa|caf|als|alf|edf|sfr|cb|tva|msa|cpf|aspa|ppa|ursaff?|gmf|maif|macif|cmu|sncf|ratp)$/i;
const nommer = (s) => { if (/^\s*ce qui rentre\s*$/i.test(s)) return "Ce qui rentre"; const n = s.replace(/\s+/g, " ").trim().replace(/\)$/, "").replace(VIDE, "").replace(FIN, "").trim(); return n && (SIGLE.test(n) ? n.toUpperCase() : n[0].toUpperCase() + n.slice(1, 40).trim()); };
// Les dates d'abord, sinon « le 5 495 € » se lirait 5 495 €. Puis les sommes : 1 480 ; 29,99 ; 9 € 99 ; 9 euros 99.
const DATE = new RegExp(`(?<![\\p{L}\\d])(?:(?:tous |toutes )?les?|au|vers le|chaque) (\\d{1,2}|premier)(?:er)?(?![\\p{L}\\d,.]*\\d)(?!\\s?(?:€|euros?))(?:\\s+(?:du mois|de chaque mois|de ce mois|(${MOIS})))?(?![\\p{L}])`, "giu"), COURTE = /(?:(?<![\p{L}\d])(?:le|au|vers le) )?(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?!\d)/giu;
const SOMME = /(?<![\p{L}\d])(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))?(?:\s*(€|euros?|eur)(?:\s?(\d{2})(?!\d))?)?(?![\p{L}\d])/giu;
// « 495 € de loyer », « 42 d'électricité » : la somme d'abord. On la remet derrière le nom, sinon chaque montant glisserait sur la ligne d'avant.
const MOT = "\\p{L}[\\p{L}'’-]*", COUPE = "(?!(?:le|les|au|vers|tous|toutes|et|puis|plus|chaque|par|je|on|j['’]ai|mon|ma|mes|que|qui|environ|ce|cette|mois|découvert|moins|côté|ann[ée]e)(?![\\p{L}]))";
const ENVERS = new RegExp(`(?<![\\p{L}\\d])(?<!(?:^|[^\\p{L}])(?:les?|au|chaque)\\s)((?:\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,]\\d{1,2})?(?:\\s*(?:€|euros?|eur)(?:\\s?\\d{2}(?!\\d))?)?)\\s+(?:de |d['’]\\s?|du |pour )(?:la |le |les |l['’]\\s?|mon |ma |mes )?(${COUPE}${MOT}(?:\\s+${COUPE}${MOT}){0,3})`, "giu");
const SEMAINE = /\s*(?:\bpar semaine\b|\/\s*sem(?:aine)?\b|\bla semaine\b|\bchaque semaine\b|\btoutes les semaines\b)/i;
const RECU = /^\s*(?:reçu|perçu|touché|encaissé)e?s?\s*$/i, SUITE = /^\s*(?:(?:versé|prélevé|payé|débité)e?s?|qui (?:part|tombe|arrive|passe)|environ|à peu près|tous les mois|chaque mois|au total)\s*$/i, SOMME_SEULE = /^\s*(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:€|euros?|eur)?\s*$/i;
// « salaire 1 390 déjà arrivé », « loyer 495 pas encore payé » : ce n'est pas un nom, c'est où en est la ligne d'avant.
// « est arrivée » dit que c'est fait ; « est prélevée le 15 » dit seulement quand. Avec « déjà » ou « pas encore », les deux se valent. Les fautes de tous les jours passent : « deja partit », « deja payer ».
const VENU = "(?:arriv(?:[ée]e?s?|er)|re[çc]ue?s?|re[çc]u[ts]|tomb(?:[ée]e?s?|er)|encaiss(?:[ée]e?s?|er)|part(?:ie?s?|it|ir)|pass(?:[ée]e?s?|er)|rentr(?:[ée]e?s?|er)|sort(?:ie?s?|it|ir))", REGLE = "(?:vers|pay|pr[ée]lev|d[ée]bit|enlev|retir|r[ée]gl|compt|touch)(?:[ée]e?s?|er)", FAIT = `(?:${VENU}|${REGLE}|là|dessus|dedans|sur (?:mon |le )?compte|dans (?:mon |le )?(?:compte|solde))`;
const NUE = "(?:(?:arriv|tomb|encaiss|pass)(?:ée?s?|ees?)|re[çc]ue?s?|re[çc]u[ts]|partie?s?|partit)"; // sans « est », l'accent compte : « passé », mais « passe le 10 »
const OUI = "(d[ée]j[àa])", NON = `(pas encore|toujours pas|en retard|du retard|pas(?=\\s+${FAIT}))`, ETAT = new RegExp(`(?:^|\\s|\\()\\(?\\s*(?:(?:qui |il |elle |ils |elles |c['’])?(?:est|sont|a été|ont été|n['’]est|a|ont)\\s+)?(?:${OUI}|${NON})(?:\\s+${FAIT})?\\s*\\)?\\s*$`, "iu"), EST = new RegExp(`(?:^|\\s)(?:(?:qui |il |elle |ils |elles )?(?:(?:est|sont) ${VENU}|(?:a|ont) été ${FAIT}|(?:est|sont) (?:là|dessus|dedans)|${NUE}))\\s*$`, "iu"), REGLEE = new RegExp(`(?:^|\\s)(?:est|sont) ${REGLE}\\s*$`, "iu"), TETE = new RegExp(`^\\s*\\(?(?:est |sont )?(?:${OUI}|${NON}) ${FAIT}\\)?\\s+(?:et\\s+)?(?=\\p{L})`, "iu");
// « j'ai déjà payé le loyer 590 et la box 30 » : dit d'abord, ça vaut pour toute la suite.
const DEBUT = new RegExp(`^\\s*(?:(?:j['’]ai|on a|on m['’]a|je n['’]ai|n['’]ai)\\s+(?:${OUI}|${NON})?|${OUI}|${NON})\\s*(${FAIT})\\s+(?=\\p{L})`, "iu"), GAGNE = /re[çc]|encaiss|touch/i, DONNE = /^(.+?)\s+(?:me|nous)\s+(?:verse|donne|envoie|vire|rembourse|paie|paye|(doit|devait|doive))(?:nt)?(?: encore)?(?:\s+(?:de |la |le |ma |mon )*(\p{L}{3}.*))?$/iu, DOIT = /^(.+?)\s+(doi(?:t|vent))\s+(?:encore )?(?:me|nous) (?:verser|donner|envoyer|virer|rembourser|payer)(?:\s+(?:de |la |le |ma |mon )*(\p{L}{3}.*))?$/iu, VERSE = /^(.+?)\s+(?:m['’]|nous )(?:a|ont)(?: (?:vers|donn|envoy|vir|rembours|pay)[ée]\S*)?$/iu;
const etatDit = (s, date = false) => { const m = s.match(ETAT), e = !m && (s.match(EST) || (!date && s.match(REGLEE))); return m ? { nom: s.slice(0, m.index), deja: !!m[1] } : e ? { nom: s.slice(0, e.index), deja: true } : null; };
// Ce qui ne nomme rien : politesses et à-peu-près, retirés avant de lire ; puis les mots qui relient une ligne à son jour ou à son montant (« elle tombe », « il est de »).
const BRUIT = /(?<![\p{L}\d])(?:normalement|en principe|en g[ée]n[ée]ral|g[ée]n[ée]ralement|d['’ ]habitude|habituellement|[àa] peu pr[èe]s|environ|peut[- ][êe]tre|s['’]il (?:te|vous) pla[iî]t|svp|stp|merci|bonjour|bonsoir|salut|euh|bah|ben)(?![\p{L}\d])/giu;
const LIANTS = new Set("il elle ils elles ca cela on je me m nous qui que c est sont sera seront va vont a ont y doit doivent devrait devraient tombe tombent tomber tombera arrive arrivent arriver arrivera passe passent passer passera part partent partir partira sort sortent sortira vient viennent venir rentre rentrent rentrer verse versent verser versee versees verses preleve prelevent prelever prelevee prelevees preleves payer payee debite debitee regle reglee coute coutent fait font eleve de du d des le la les l s en au aux dans sur par chaque tous toutes mois jour date et puis autour vers prevu prevue prevus prevues attendu attendue attendus attendues".split(" "));
const liant = (s) => plat(s).split(" ").every((w) => !w || LIANTS.has(w));
/** Comme on écrit un message : « jai 830e », « ya », « 45 balles », et les mots qui ne disent rien. */
// « je sais pas quand », « plus tard » : ce n'est pas encore passé, et la date manque.
const FLOU = /(?<![\p{L}\d])(?:mais |et )?(?:(?:je |j ?|on |ch)?(?:ne |n['’]?)?(?:sais|sait|ais) (?:pas|plus) (?:encore |trop |vraiment )?quand|plus tard|bient[ôo]t|un de ces jours|sans date|date inconnue|pas de date|dans le mois)(?![\p{L}\d])/giu;
const simple = (t) => t.replace(/[\u00a0\u202f\t]+/g, " ").replace(/(?<![\p{L}\d])(j|l)(?=attend|autre)/giu, "$1’").replace(FLOU, " pas encore ").replace(/(?<![\p{L}\d])jai(?![\p{L}\d])|(?<![\p{L}\d])(?:g|jé)(?=\s+\d)/giu, "j’ai").replace(/(?<![\p{L}\d])ya(?![\p{L}\d])/giu, "il y a").replace(/(\d)\s*balles?(?![\p{L}\d])/giu, "$1 €").replace(/(\d{2,}|\d[.,]\d{1,2})\s?e(?![\p{L}\d’'])/giu, "$1 €").replace(BRUIT, " ").replace(/ {2,}/g, " ");
// « revenu 1 480 », « je gagne 1 480 », « ce qui rentre 1 480 » : dit sans nom de métier ni d'aide, ça rentre quand même.
const VERBE = /^(?:je (?:gagne|touche|re[çc]ois|perçois|(?:suis|serai|vais être) pay[ée]e?|(?:vais|dois) (?:gagner|toucher|recevoir|avoir))|on (?:gagne|touche|reçoit|va (?:toucher|recevoir))|(?:j['’]|on )attends?|(?:on|il|elle) (?:me|nous) (?:doit|devait))\s+(?:(?:aussi|encore|mon|ma|mes|une?|des?|la|le|les)\s+)*(?=\p{L}{2})/iu, RENTRE = /^(?:revenus?|rentr[ée]es?(?! scolaire| des classes)|entr[ée]es?|ce qui rentre|je (?:gagne|touche|re[çc]ois|perçois|(?:suis|serai|vais être) pay[ée]e?|(?:vais|dois) (?:gagner|toucher|recevoir|avoir))|on (?:gagne|touche|reçoit|va (?:toucher|recevoir))|(?:j['’]|on )attends?|(?:on|il|elle) (?:me|nous) (?:doit|devait)|gains?)(?![\p{L}])/iu;
const TETE_V = "(?:je (?:gagne|touche|re[çc]ois|perçois|(?:suis|serai|vais être) pay[ée]e?|(?:vais|dois) (?:gagner|toucher|recevoir|avoir))|on (?:gagne|touche|reçoit)|j['’]attends|on (?:me|nous) (?:doit|devait))", ATTENDU = new RegExp(`^${TETE_V}`, "iu");
// « je touche 640 vers le 18 et 520 plus tard » : le verbe vaut pour les deux sommes.
const PARTAGE = new RegExp(`(?<![\\p{L}\\d])(${TETE_V}(?: encore| aussi)?)\\s+(\\d+(?: \\d{3})*(?:[.,]\\d{1,2})?\\s*(?:€|euros?)?(?:\\s+(?:vers |autour )?(?:le|du|au) (?:\\d{1,2}|premier)(?:er)?)?)\\s+(?:et|puis|plus)\\s+(?:(?:encore|aussi|une? autre|l['’]autre)\\s+)?(?=\\d)`, "giu");
function morceau(brut0) {
  const debut = brut0.match(DEBUT), semaine = SEMAINE.test(brut0); let brut = (debut ? brut0.slice(debut[0].length) : brut0).replace(SEMAINE, " "), mois = null; const an = PAR_AN.test(brut); brut = brut.replace(EN_MOIS, (_, k) => { mois = rangMois(k); return " "; });
  if (an) { DATE.lastIndex = COURTE.lastIndex = 0; if (mois || rangMois([...brut.matchAll(DATE)][0]?.[2] || "") || COURTE.test(brut)) brut = brut.replace(PAR_AN, " "); COURTE.lastIndex = 0; }
  const seulCeMois = /(?<![\p{L}\d])ce mois(?:[- ]ci)?(?![\p{L}\d])/iu.test(brut); if (seulCeMois) brut = brut.replace(/(?<![\p{L}\d])(?:dans |pour )?ce mois(?:[- ]ci)?(?![\p{L}\d])/giu, " ");
  if (RYTHME.test(brut)) return null; const D = [], T = [];
  const s = ` ${brut} `.replace(/\s*\/\s*mois\b/gi, " ").replace(/\bpar mois\b/gi, " ").replace(COURTE, (_, j, k) => { D.push({ j: +j, k: +k >= 1 && +k <= 12 ? +k : null }); return ` §${D.length - 1}§ `; }).replace(DATE, (_, j, k) => { D.push({ j: /^p/i.test(j) ? 1 : +j, k: k ? rangMois(k) : null }); return ` §${D.length - 1}§ `; });
  for (const p of s.split(/(§\d+§)/)) {
    if (/^§\d+§$/.test(p)) { const d = D[+p.slice(1, -1)]; T.push({ j: d.j, k: d.k }); continue; } let i = 0;
    for (const m of p.matchAll(SOMME)) { if (nommer(p.slice(i, m.index))) T.push({ n: p.slice(i, m.index) }); T.push({ v: +m[1].replace(/ /g, "") * 100 + +(m[2] || (m[3] && m[4]) || "0").padEnd(2, "0") }); i = m.index + m[0].length; }
    if (nommer(p.slice(i))) T.push({ n: p.slice(i) });
  }
  const sommes = T.filter((x) => x.v !== undefined).length, dates = D.length, avant = T[0]?.j !== undefined && dates === sommes, L = []; let c = null; const neuf = () => { if (c) L.push(c); c = { nom: "", montant: null, jour: null }; }; neuf();
  for (const x of T) {
    const H = x.n !== undefined && c.montant !== null && x.n.match(TETE); if (H) { c.deja = !!H[1]; x.n = x.n.slice(H[0].length); }
    const E = x.n !== undefined && etatDit(x.n, D.length > 0); if (E && (E.nom.trim() || c.montant !== null || c.nom || /[dé]j|encore/i.test(x.n))) { if (GAGNE.test(x.n.slice(E.nom.length))) c.entre = true; if (!E.nom.trim()) { c.deja = E.deja; continue; } if (c.montant !== null) neuf(); c.nom = `${c.nom} ${E.nom}`; c.deja = E.deja; continue; }
    if (x.n !== undefined && c.montant !== null && (RECU.test(x.n) || SUITE.test(x.n) || liant(x.n))) { if (RECU.test(x.n)) c.entre = true; }
    else if (x.n !== undefined) { if (c.montant !== null) neuf(); c.nom = `${c.nom} ${x.n}`; }
    else if (x.j !== undefined) { if (avant ? c.montant !== null : c.jour !== null) neuf(); c.jour = x.j; if (x.k) c.mois = x.k; }
    else if (c.montant !== null) return null; else c.montant = x.v;
  }
  L.push(c); if (debut) for (const x of L) { x.deja ??= !(debut[2] || debut[4]); if (GAGNE.test(debut[5]) || /m['’]a\s/.test(debut[0])) x.entre = true; }
  if (T.length && T.every((x) => x.n === undefined || (liant(x.n) && !ATTENDU.test(x.n.trim()))) && L.length === 1) return { jour: c.jour, montant: c.montant }; // « il est de 1 540 », « elle tombe le 5 » : la fin de la ligne d'avant
  for (const x of L) { x.nom = nommer(x.nom); const v = x.nom.match(VERSE), m = v || x.nom.match(DOIT) || x.nom.match(DONNE); if (m) { x.nom = m[3] ? nommer(m[3]) : /^(?:on|ils?|elles?|[çc]a)$/i.test(m[1]) ? "Revenu" : nommer(m[1]); x.entre = x.du = true; if (v) x.deja ??= true; else if (m[2]) x.deja ??= false; } else if (ATTENDU.test(x.nom)) { x.du = true; if (!/^(?:je|on) (?:gagne|touche|re|per|suis)/i.test(x.nom)) x.deja ??= false; } }
  const R = L.map((x) => ({ nom: x.nom, montant: x.montant, jour: x.jour >= 1 && x.jour <= 31 ? x.jour : null, ...(x.mois || (mois && L.length === 1) ? { mois: x.mois || mois } : {}), ...(an ? { an: true } : {}), ...(seulCeMois ? { ceMois: true } : {}), ...(x.entre ? { entre: true } : {}), ...(x.du ? { du: true } : {}), ...(x.deja === undefined ? {} : { deja: x.deja }), ...(semaine ? { semaine } : {}) })); if ((semaine || an || mois) && R.length > 1) return null;
  return R.every((x) => x.nom && /\p{L}{2}/u.test(x.nom) && !SEUL.test(x.nom) && (x.montant === null ? x.nom.split(" ").length <= 4 : x.montant > 0 && x.montant <= 1e7)) ? R : null;
}
export function enVrac(texte) {
  const t = simple(String(texte ?? "").slice(0, 2000)).replace(PARTAGE, "$1 $2, $1 ").replace(ENVERS, "$2 $1").replace(/\s+(?:et|puis) (?=(?:l['’]|une? )autre\s)/giu, ", ").replace(/^\s*(?:voici |voilà )?(?:mes |les |nos )?(?:charges?|factures?|prélèvements?)(?: fixes?)?(?: du mois)?\s*[:=]\s*/i, ""), lignes = [], reste = []; let suit = false; // « ma paye arrive le 28, 1 320 € » : la somme seule finit la ligne d'avant
  for (const b0 of t.split(/\n+|;|,\s+|,(?!\d)|\.\s+/).map((x) => x.trim().replace(/[.,]$/, "")).filter(Boolean)) {
    const d = lignes.at(-1), b = d ? b0.replace(/^(?:(?:et|puis) )?(?:l['’]|une? )autre\s+(?=\d)/iu, () => { const n = d.nom.replace(VERBE, "").replace(/^autre /i, ""); return RENTRE.test(n) ? "je touche " : `autre ${n.toLowerCase()} `; }) : b0, E = d ? etatDit(b) : null; if (E && !E.nom.trim()) { d.deja = E.deja; continue; } if (liant(b)) { if (!d && SEUL.test(b)) reste.push(b); continue; }
    const L = morceau(b); if (Array.isArray(L)) { lignes.push(...L); suit = L.length === 1; continue; }
    // « on me doit 640 le 18, et 520 plus tard » : la même phrase continue, c'est encore de l'argent qui rentre.
    if (d?.du && d.montant !== null && !Array.isArray(L)) { const e = etatDit(b, true), k = morceau(`${d.nom} ${(e ? e.nom : b).replace(/^(?:et|puis|plus|aussi|encore|\s)+/i, "")}`); if (k?.length === 1 && k[0].montant !== null) { const { deja, ...x } = k[0]; lignes.push({ ...x, entre: true, du: true, ...(e ? { deja: e.deja } : d.deja === false ? { deja: false } : {}) }); suit = true; continue; } }
    // « , elle tombe le 5 », « , 1 320 € », « , il est de 1 540 » : la fin de la ligne d'avant, si la place est libre.
    const s = b.match(SOMME_SEULE), v = L?.montant ?? (s ? +s[1].replace(/ /g, "") * 100 + +(s[2] || "0").padEnd(2, "0") : null), j = L?.jour ?? null;
    if (d && (v || j) && (!v || (suit && d.montant === null)) && (!j || d.jour === null)) { if (v) { d.montant = v; suit = false; } if (j) d.jour = j; } else { reste.push(b); suit = false; }
  }
  return { lignes, reste };
}

// --- le mois entier dit d'une traite : « j'ai 612 €, salaire 1 480 le 28, loyer 495 le 5, courses 220 » ---
const N = "(\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,](\\d{1,2})(?!\\d)|\\s*(?:€|euros?)\\s?(\\d{2})(?!\\d))?\\s*(?:€|euros?|eur)?(?![\\p{L}\\d])", LA = "(?:sur|dans|à|en) (?:mon |le |notre |la )?(?:compte(?: courant| bancaire| en banque| commun| joint)?|banque)", MO = "(?:-|−|moins )?\\s*";
const SOLDES = [`(?:j['’]ai|il y a|on a|il me reste|il nous reste|je suis à)\\s+(?:d[ée]j[àa]\\s+)?(${MO})${N}(\\s*(?:de )?découvert)?\\s*${LA}`, `(?:j['’]ai|il y a|on a|il me reste|il nous reste|je suis à)\\s+(?:d[ée]j[àa]\\s+)?(${MO})${N}(\\s*(?:de |à |en )?découvert|\\s*en négatif)?(?=\\s*(?:[,;.\\n]|$|et |puis |je |on |mon |ma |mes |salaire|loyer|paye|paie))`, `(?:mon |le |notre )?(?:solde(?: du compte)?|compte(?: courant| bancaire)?|${LA}|en banque)\\s*(?:de|à|est à|est de|j['’]ai|il y a|:|=)?\\s*(${MO})${N}(\\s*(?:de |à |en )?découvert|\\s*en négatif)?(?!\\s*(?:le \\d|par mois|tous les))`, `()(?:je suis )?(?:à )?découvert(?: de| :)?\\s*${MO}${N}()`, `(?<=^|[,;\\n]\\s*)(${MO})${N}(\\s*(?:de )?découvert)?\\s*${LA}`, `(?:mon |le |notre )?compte (?:commun|joint)\\s*(?:de|à|est à|est de|:|=)?\\s*(${MO})${N}(\\s*(?:de |à |en )?découvert|\\s*en négatif)?(?!\\s*(?:le \\d|par mois|tous les))`].map((r) => new RegExp(`(?<![\\p{L}\\d])${r}`, "iu"));
/** Ce qu'il y a sur le compte, s'il est dit : { solde (centimes, négatif à découvert) ou null, texte sans ce bout }. */
export function soldeDit(texte) {
  for (const [i, R] of SOLDES.entries()) { const m = texte.match(R); if (!m || /(?:tenue|frais|vir\p{L}*|vers\p{L}*|(?<!\p{L})au|donne|mets)\s+(?:(?:de|du|au|sur|le|mon|notre|pour)\s+)*$/iu.test(texte.slice(0, m.index))) continue; const v = +m[2].replace(/ /g, "") * 100 + +(m[3] || m[4] || "0").padEnd(2, "0"), moins = i === 3 || !!m[5] || /[-−]|moins/i.test(m[1]); return { solde: moins ? -v : v, texte: `${texte.slice(0, m.index)}, ${texte.slice(m.index + m[0].length)}`.replace(/^[\s,]+/, "").replace(/(?:,\s*){2,}/g, ", ") }; }
  return { solde: null, texte };
}
const SUR = new RegExp(`^${LA}$`, "iu"), AUTRE = /^(?:comptes?|livrets?|solde|ldds?|lep|pea)(?![\p{L}])/iu; // le solde d'un autre compte n'est ni une charge ni une dépense
// « l'autre mission », « une deuxième box » : une autre, mais de la même sorte.
const EN_PLUS = /^(?:autres?|(?:deuxi[èe]me|seconde?|troisi[èe]me|2[èe]?(?:me)?|3[èe]?(?:me)?))\s+(?=\p{L}{2})/iu, connu = (nom) => { const n = nom.replace(EN_PLUS, ""), r = n !== nom ? reconnaitre(n) : null; return r && !r.vague ? { ...r, exact: false, unefois: r.unefois } : reconnaitre(nom); };
// « je mange pour 200 » : dit avec un verbe, c'est une catégorie de tous les jours.
const SENS = [[/^(?:(?:je|on) mange|(?:de quoi )?manger)$/i, "Courses"], [/^(?:(?:je|on) sor[st]|sortir)$/i, "Sorties"], [/^(?:(?:je|on) roule|rouler)$/i, "Essence"]];
// « sallaire », « loyé » : une faute de frappe se corrige, un autre mot (« mission ») reste celui de la personne.
const proche = (a, b) => { if (a === b) return true; if (a[0] !== b[0] || Math.abs(a.length - b.length) > 2) return false; let P = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const Q = [i]; for (let j = 1; j <= b.length; j++) Q[j] = Math.min(P[j] + 1, Q[j - 1] + 1, P[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); P = Q; } return P[b.length] <= 2; };
/** Tout le mois : { solde, lignes: [{ l: "charges"|"depenses"|"revenus" ou null s'il faut demander, nom, icone, montant, jour, unefois? }], reste }. ou : la liste où l'on écrit, pour ce qui n'est pas reconnu. Une dépense qui a son jour part toute seule : c'est une charge. */
export function leMois(texte, { ou = null, solde: avec = true, jours = 0, ici = 0, dernier = 31, cle = null } = {}) {
  // « tombée hier », « arrive demain » : un vrai jour, si la phrase parle du mois en cours (ici : le numéro du jour).
  const relatif = (s) => (ici ? s.replace(/(?<![\p{L}\d])(?:(avant[- ]hier)|(hier)|(aujourd['’]?hui|ce matin)|(apr[èe]s[- ]demain)|(demain))(?![\p{L}\d])/giu, (tout, a, b, c, d) => { const j = ici + (a ? -2 : b ? -1 : c ? 0 : d ? 2 : 1); return j >= 1 && j <= dernier ? `le ${j}` : " "; }) : s);
  const t = relatif(simple(String(texte ?? "").slice(0, 2000))), S = avec ? soldeDit(t) : { solde: null, texte: t }, V = enVrac(S.texte);
  // « retraite 1 240 et celle d'Odile 870 » : la même chose, pour quelqu'un d'autre.
  V.lignes = V.lignes.map((x, i, T) => { const c = i && x.nom.match(/^cel(?:le|ui) (?:de |du |d['’]\s?)(.{2,})$/i); return c ? { ...x, nom: `${T[i - 1].nom.split(" ")[0]} ${/^(?:ma|mon|notre|sa|son) /i.test(c[1]) ? `de ${c[1]}` : `${c[1][0].toUpperCase()}${c[1].slice(1)}`}` } : x; });
  const inconnue = (x) => !ou && x.montant === null && !RENTRE.test(x.nom) && !reconnaitre(x.nom.replace(VERBE, "")); // un mot sans montant et sans sens : on le montre, on n'en fait pas une ligne vide
  const L = V.lignes.filter((x) => !AUTRE.test(x.nom) && !inconnue(x)).map((x) => {
    const vrai = x.nom.replace(VERBE, ""), entre = vrai !== x.nom || x.entre || RENTRE.test(x.nom); if (vrai !== x.nom) x = { ...x, nom: nommer(vrai) }; else { const s = SENS.find(([r]) => r.test(x.nom)); if (s) x = { ...x, nom: s[1] }; }
    const vague = RENTRE.test(x.nom), r = vague ? null : connu(x.nom), dit = entre ? "revenus" : r && !r.vague && r.liste, su = dit === "depenses" && x.jour ? "charges" : dit, l = su || (r?.vague ? null : ou || (x.jour ? "charges" : "depenses"));
    return { l, su: !!su, net: entre || !!r?.exact, ...x, ...(vague && !/^revenu/i.test(x.nom) ? { nom: "Revenu" } : {}), icone: r?.icone || { charges: "receipt", depenses: "tag", revenus: "banknote" }[l] || "users", ...(r?.exact && !r.marque && !/^(?:paye|paie)$/i.test(x.nom) && ((r.faute && proche(plat(x.nom), plat(r.nom))) || /^(?:elec|tel)$/.test(plat(x.nom))) ? { nom: r.nom } : {}), ...(su === "revenus" && (r?.unefois || (x.ceMois && !r?.exact)) ? { unefois: true } : {}), ...(l === "revenus" && x.deja !== undefined ? { recu: x.deja } : {}) };
  });
  // « taxe foncière 864 le 15 octobre », dit en septembre : elle attend octobre. Un autre mois, sans savoir si ça revient : on le montre, on ne le compte pas ici.
  const m0 = cle ? +cle.slice(5) : 0, an0 = cle ? +cle.slice(0, 4) : 0, ailleurs = []; for (const x of [...L]) {
    if (!m0 || !x.mois) continue; const annuelle = x.l === "charges" && (x.an || ANNUELLE.test(plat(x.nom)));
    if (annuelle) { x.tous = 12; x.duMois = `${an0 + (x.mois < m0 ? 1 : 0)}-${String(x.mois).padStart(2, "0")}`; } else if (x.mois !== m0) { L.splice(L.indexOf(x), 1); ailleurs.push({ nom: x.nom, montant: x.montant, mois: x.mois }); }
  }
  // « courses 50 par semaine » : le montant du mois se compte avec les jours qu'il couvre, et l'écran le dit. Une charge à la semaine reste à préciser.
  // « mission 640 le 18, mission 520 » : deux lignes, deux noms. La même somme redite reste la même ligne.
  const vus = new Map(); for (const x of L) { const k = plat(x.nom), D = vus.get(k); if (!D) vus.set(k, [x]); else if (x.montant !== null && !D.some((y) => y.montant === x.montant && (!y.jour || !x.jour || y.jour === x.jour))) { D.push(x); x.nom = `${x.nom} ${D.length}`; } }
  const compte = (x) => !x.semaine || (x.l === "depenses" && jours > 0);
  return { solde: S.solde, ailleurs, reste: [...V.reste, ...V.lignes.filter((x) => AUTRE.test(x.nom) || inconnue(x)).map((x) => x.nom).filter((x) => S.solde === null || !SUR.test(x)), ...L.filter((x) => !compte(x)).map((x) => `${x.nom} par semaine`)], lignes: L.filter(compte).map((x) => (x.semaine ? { ...x, semaine: x.montant, montant: Math.round((x.montant * jours) / 700) * 100 } : x)) };
}
/** Deux noms pour la même chose : « gazoil » et « Essence », « paye » et « Salaire ». Une marque reste une marque. */
export const memeNom = (a, b) => { if (plat(a) === plat(b)) return true; const A = reconnaitre(a), B = reconnaitre(b); return !!A?.exact && !!B?.exact && !A.marque && !B.marque && A.sorte === B.sorte; };
/** Pose ces lignes dans le mois. id : fabrique d'identifiants, jour : la date du jour, compte : où. Une ligne déjà là, vide, se remplit ; la même somme sous le même nom n'est jamais ajoutée deux fois. -> { mois, ajoutees, deja } */
export function poserMois(m, V, { id, jour, compte, budget, neuve = (x) => ({ ...x, budget: null, ops: [], compte }) }) {
  const M2 = structuredClone(m), j0 = +jour.slice(8), ici = jour.startsWith(m.cle), meme = memeNom; let ajoutees = 0, deja = 0;
  if (V.solde !== null && M2.comptes.length === 1) { M2.comptes[0].solde = V.solde; M2.comptes[0].soldeLe = jour; delete M2.comptes[0].estime; }
  // « déjà payé », « pas encore », « déjà reçu » : dit pour une ligne qui était déjà là, ça compte aussi.
  const dire = (y, x) => { if (x.l === "charges" && typeof x.deja === "boolean") { y.etat = x.deja ? "passe" : "avenir"; if (x.deja) delete y.main; else y.main = true; } else if (x.l === "revenus" && typeof x.recu === "boolean") y.etat = x.recu ? "inclus" : "avenir"; };
  for (const x of V.lignes) {
    if (!x.l) continue; const chez = (y) => M2.comptes.length < 2 || y.compte === compte, L = M2[x.l];
    if (x.l === "depenses") { const i = L.findIndex((d) => meme(d.nom, x.nom)), d = i < 0 ? neuve({ id: id(), nom: x.nom, icone: x.icone }) : L[i]; const y = x.montant === null ? d : budget(d, x.montant, x); if (i < 0) { const f = L.findIndex((z) => z.fin); L.splice(f < 0 ? L.length : f, 0, y); } else L[i] = y; ajoutees++; continue; }
    const vide = L.find((y) => chez(y) && y.montant === null && meme(y.nom, x.nom)), pareille = x.montant !== null && L.find((y) => chez(y) && y.montant === x.montant && meme(y.nom, x.nom) && (!y.jour || !x.jour || y.jour === x.jour));
    const etat = x.l === "charges" ? (x.deja ? "passe" : "avenir") : x.recu ? "inclus" : x.recu === false ? "avenir" : !x.jour ? null : ici && x.jour < j0 ? "inclus" : "avenir";
    if (pareille) { deja++; if (x.jour && !pareille.jour) { pareille.jour = x.jour; if (x.l === "revenus" && !pareille.etat) pareille.etat = etat; } dire(pareille, x); continue; }
    // Une fois par an : elle compte le mois où elle tombe, et elle attend le reste du temps.
    if (x.tous && x.duMois !== m.cle) { const y = [...(M2.dort?.[x.l] || [])].find((z) => meme(z.nom, x.nom)); M2.dort = endormir({ ...M2, dort: M2.dort || {} }, x.l, { id: y?.id || id(), nom: x.nom, icone: x.icone, compte, montant: x.montant, etat: "avenir", ...(x.jour ? { jour: x.jour } : {}), tous: x.tous, du: x.duMois }).dort; ajoutees++; continue; }
    ajoutees++; if (vide) { vide.montant = x.montant; dire(vide, x); if (x.jour) { vide.jour = x.jour; if (x.l === "revenus") vide.etat = etat; } continue; }
    L.push({ id: id(), nom: x.nom, icone: x.icone, compte, montant: x.montant, etat, ...(x.jour ? { jour: x.jour } : {}), ...(x.unefois ? { unefois: true } : {}), ...(x.tous ? { tous: x.tous, du: x.duMois } : {}), ...(x.l === "charges" && x.deja === false ? { main: true } : {}) });
  }
  return { mois: M2, ajoutees, deja };
}
// Une dépense dite dans la loupe : « j'ai dépensé 42,30 aux courses hier ». Un seul montant, et une catégorie du mois ou un verbe qui dit la dépense. Sinon rien : la loupe cherche, comme d'habitude.
const DEPENSE = /\b(?:depense|depenser|paye|payee|payer|achete|achetee|acheter|claque|noter|note|ajoute|ajouter|mis|pris|coute)\b/, PETITS = /\b(?:j|ai|jai|on|a|me|m|s|c|est|etait|depense|depenser|paye|payee|payer|achete|achetee|acheter|claque|noter|note|ajoute|ajouter|mis|pris|coute|pour|de|d|du|des|aux|au|la|le|les|l|chez|en|un|une|dans|mes|mon|ma|euros?|eur|e|balles|avant|hier|aujourd|hui|ce|matin|midi|soir)\b/g;
/** -> { env, nom, montant, jour, note } ou null. ici : le jour d'aujourd'hui, en nombre. env : l'id de la catégorie, null quand aucune ne va. */
export function depenseDite(texte, depenses, ici) {
  let t = ` ${String(texte || "")} `; const le = /\ble (1er|\d{1,2})(?=\s|$)/i.exec(t), jour = /avant[- ]?hier/i.test(t) ? ici - 2 : /\bhier\b/i.test(t) ? ici - 1 : le ? parseInt(le[1], 10) : ici; if (le) t = t.replace(le[0], " ");
  const N = [...t.matchAll(/(?<![\d.,])(\d{1,3}(?: \d{3})+|\d{1,5})(?:([.,])(\d{1,2}))?(?![\d.,]*\d)/g)]; if (N.length !== 1 || jour < 1 || jour > ici) return null;
  const montant = +N[0][1].replace(/ /g, "") * 100 + +(N[0][3] || "").padEnd(2, "0"), s = plat(t.replace(N[0][0], " ")), dit = s.replace(PETITS, " ").replace(/\s+/g, " ").trim(); if (!montant || !dit) return null;
  const R = reconnaitre(dit), d = depenses.find((x) => memeNom(x.nom, dit)) || depenses.find((x) => R?.liste === "depenses" && [R.nom, R.parent].filter(Boolean).some((n) => memeNom(x.nom, n))) || depenses.find((x) => ` ${dit} `.includes(` ${plat(x.nom).split(" ")[0]} `)); if (!d && (!DEPENSE.test(s) || (R?.exact && R.liste !== "depenses"))) return null;
  return { env: d?.id ?? null, nom: d?.nom ?? null, montant, jour, note: d && memeNom(d.nom, dit) ? "" : dit.charAt(0).toUpperCase() + dit.slice(1) };
}
