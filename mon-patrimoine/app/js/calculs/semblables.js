// Deux noms disent-ils la même chose ? « Loyers » et « Loyer », « Box internet » et « Internet », « Carburant » et « Essence ». Module pur.
//
// semblable(a, b) -> "meme" (le même mot, au pluriel, dans un autre ordre, ou la même famille connue), "proche" (l'un contient l'autre, ou la même grande famille), "" (rien à voir).
// jumelle(nom, montant, L, { ecart, jour, revenu, noms }) -> { x, lien: "meme"|"proche"|"montant" } ou null : la ligne de L (nom, montant, jour) que celle-ci répète sans doute, la plus ressemblante d'abord.
//   revenu : deux payes (« Job étudiant », « Job du week-end ») se ressemblent. noms : les prénoms du foyer, « Salaire Julie » n'est pas « Salaire Marc ».
import { reconnaitre } from "../pepite/mots.js";
import { lireNom } from "./abonnements.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
// Une IA répond parfois en anglais : le nom courant est ramené au français, pour ne pas noter « Rent » à côté de « Loyer ».
const ANGLAIS = Object.fromEntries(Object.entries({ Loyer: "rent|house rent|apartment rent", Salaire: "salary|wage|wages|paycheck|net salary", Courses: "groceries|grocery|food|food shopping|supermarket", Restaurant: "eating out|restaurants and bars|dining out|dining", Essence: "gas|fuel|petrol", Transport: "public transport|transportation|transit|travel pass", "Téléphone": "phone|mobile|mobile phone|cell phone|phone plan|phone bill", Internet: "internet box|broadband|wifi", "Électricité": "electricity|power|electric bill", Eau: "water|water bill", "Assurance auto": "car insurance|auto insurance", "Assurance habitation": "home insurance|house insurance|renters insurance", Mutuelle: "health insurance", "Vêtements": "clothes|clothing", "Salle de sport": "gym|gym membership", Loisirs: "leisure|entertainment|hobbies", "Santé": "health|healthcare|pharmacy", Cadeaux: "gifts|presents", APL: "housing benefit|housing aid", "Compte courant": "current account|checking account|checking|bank account|main account", "Compte joint": "joint account", "Crédit auto": "car loan|auto loan", "Crédit immobilier": "mortgage|home loan" }).flatMap(([fr, L]) => L.split("|").map((x) => [x, fr])));
export const enFrancais = (nom) => { const n = plat(nom); return Object.hasOwn(ANGLAIS, n) ? ANGLAIS[n] : nom; };
// Une aide a un sigle et un nom long : « APL » et « Aide au logement », c'est le même versement.
const SIGLES = Object.fromEntries(Object.entries({ APL: "aides? (?:personnalisees? |personnelles? )?(?:au )?logement|allocations? (?:de |au )?logement(?: (?:sociale?|familiale?))?|als|alf|apl als", RSA: "revenus? de solidarite active?", AAH: "allocations? (?:aux? )?adultes? handicapes?", "Prime d’activité": "primes? d? ?activite", ASS: "allocations? de solidarite specifique", ASPA: "minimum vieillesse|allocations? de solidarite aux personnes agees", AEEH: "allocations? (?:d )?education (?:de l )?enfants? handicapes?" }).map(([s, R]) => [s, new RegExp(`^(?:mes |mon |l |les |ma )?(?:${R})(?: (?:de la )?(?:caf|msa))?$`)]));
const sigle = (nom) => { const n = plat(nom); return Object.keys(SIGLES).find((s) => SIGLES[s].test(n) || n === `${plat(s)} caf` || n === `caf ${plat(s)}`) || nom; };
const VIDES = /^(?:de|du|des|la|le|les|l|d|un|une|mon|ma|mes|notre|nos|en|et|a|au|aux|pour|par|mois|mensuel(?:le)?s?|abonnements?|factures?|forfaits?|paiements?|prelevements?|budgets?|depenses?|frais|charges?|cotisations?|fixes?|courantes?)$/;
const mots = (nom) => { const L = plat(nom).split(" ").filter(Boolean), U = L.filter((m) => !VIDES.test(m)); return [...new Set((U.length ? U : L).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m)))].sort(); };
// « parent », « parents » et « parentale » : le même mot, à la fin près. Les chiffres comptent : la semaine 37 n'est pas la 40.
const FIN = /^(?:e|al|ale|aux|aire|el|elle|iel|ielle)$/, memeMot = (a, b) => a === b || (a.length > 4 && b.length > 4 && ((b.startsWith(a) && FIN.test(b.slice(a.length))) || (a.startsWith(b) && FIN.test(a.slice(b.length)))));
const chiffres = (nom) => (plat(nom).match(/\d+/g) || []).join(" "), autres = (a, b) => { const x = chiffres(a), y = chiffres(b); return !!x && !!y && x !== y; };
const PAYE = /\b(?:salaires?|paies?|payes?|jobs?|interim|missions?|travail|employeur|remuneration)\b/;
const CAF = /\bcaf\b/, DE_LA_CAF = /\b(?:apl|als|alf|rsa|aides? au logement|allocations? logement|allocations? familiales?|allocs?|prime d activite|caf)\b/, parCaf = (a, b) => (CAF.test(plat(a)) && DE_LA_CAF.test(plat(b))) || (CAF.test(plat(b)) && DE_LA_CAF.test(plat(a)));
const famille = (nom) => { const r = reconnaitre(nom); return r?.exact && !r.vague && !r.faute ? { sorte: plat(r.sorte), parent: plat(r.parent || r.sorte) } : null; };

// « Carburant scooter » et « Scooter essence » : chaque mot est ramené à son plus courant avant de comparer.
const COURANTS = { carburant: "essence", gasoil: "essence", gazole: "essence", diesel: "essence", resto: "restaurant", voiture: "auto", vehicule: "auto", vetement: "habit", fringue: "habit", portable: "telephone", mobile: "telephone", appartement: "logement", maison: "logement" }, courant = (L) => [...new Set(L.map((m) => COURANTS[m] || m))].sort();
export function semblable(a, b) {
  a = sigle(enFrancais(a)); b = sigle(enFrancais(b));
  const A = mots(a), B = mots(b); if (!A.length || !B.length || autres(a, b)) return ""; if (A.length === B.length && A.every((m, i) => memeMot(m, B[i]))) return "meme"; const A2 = courant(A), B2 = courant(B); if (A2.length > 1 && A2.length === B2.length && A2.every((m, i) => memeMot(m, B2[i]))) return "meme";
  if (parCaf(a, b) || enseigne(a, b) || enseigne(b, a)) return "proche"; const x = famille(a), y = famille(b); if (x && y) return x.sorte === y.sorte ? "meme" : x.parent === y.parent ? "proche" : ""; if (SEULS.has(rayon(a)) && rayon(a) === rayon(b)) return "proche";
  const [petit, grand] = A.length <= B.length ? [A, B] : [B, A]; return petit.every((m) => grand.some((n) => memeMot(m, n))) ? "proche" : "";
}
// « Streaming » compte sans doute déjà Netflix et Spotify, « Abonnements » le forfait et la salle de sport : un nom large, et les rayons qu'il couvre.
const LARGES = [[/^(?:streamings?|svod|videos?|musiques?|musique video|plateforme|streaming(?: video| musique)+|(?:musique )+streaming(?: video)?)$/, ["streaming"]], [/^abonnements?(?: (?:divers|autres?|numeriques?|mensuels?|en ligne|digitaux|internet et mobile))*$/, ["streaming", "abonnements", "sport", "telephone", "internet", "telecom"]], [/^(?:telecoms?|box et (?:mobile|telephone)|telephone et internet|internet et (?:telephone|mobile))$/, ["telephone", "internet", "telecom"]], [/^(?:mes |les )?assurances?$/, ["assurance-auto", "assurance-logement", "mutuelle"]], [/^(?:mes |les )?(?:credits?|prets?)$/, ["credit-auto", "credit-immo", "credit-conso", "credit"]]];
// Un nom commun et l'enseigne qui va avec : « Sport » et « Basic-Fit », « Téléphone » et « SFR ». Deux enseignes, elles, peuvent cohabiter.
const COMMUNS = [[/^(?:sports?|salle(?: de sport)?|fitness)$/, ["sport"]], [/^(?:transports?|transports? en commun|bus|metro)$/, ["transport"]], [/^(?:telephones?|mobiles?|portables?|forfait(?: mobile| telephone)?)$/, ["telephone", "telecom"]], [/^(?:internet|box|box internet|wifi)$/, ["internet", "telecom"]]];
const enseigne = (commun, nom) => { const c = plat(commun).replace(/^(?:mon |ma |mes |le |la |l )/, ""), r = COMMUNS.find(([R]) => R.test(c)); return !!r && !COMMUNS.some(([R]) => R.test(plat(nom))) && r[1].includes(rayon(nom)); };
/** Une charge et une dépense qui paient sans doute la même chose, l'une sous le nom de l'enseigne : « Pass Navigo » et « Transport ». */
export const memeUsage = (a, b) => enseigne(a, b) || enseigne(b, a);
const couvre = (nom) => LARGES.find(([R]) => R.test(plat(nom)) || R.test(mots(nom).join(" ")))?.[1] || null, rayon = (nom) => { const l = lireNom(nom); return l?.sur ? l.cat : null; };
export const estLarge = (nom) => !!couvre(nom);
/** Les lignes déjà là que ce nom large recouvre, ou la ligne large qui recouvre déjà ce nom. [] : rien. */
export function reunis(nom, L) { const R = couvre(nom); if (R) return L.filter((y) => !couvre(y.nom) && R.includes(rayon(y.nom))); const c = rayon(nom); return c ? L.filter((y) => couvre(y.nom)?.includes(c)).slice(0, 1) : []; }
/** Ce rayon est-il déjà noté, sous un nom ou un autre ? Pour ne pas redemander « Téléphone » quand « Forfait mobile » est là. */
const SEULS = new Set(["energie", "telephone", "internet", "assurance-auto", "assurance-logement", "mutuelle", "loyer"]);
export const dejaCouvert = (nom, noms) => noms.some((y) => semblable(nom, y) === "meme" || (SEULS.has(rayon(nom)) && rayon(nom) === rayon(y))) || (!!couvre(nom) && reunis(nom, noms.map((x) => ({ nom: x }))).length > 0);
/** Un compte où l'argent dort : il ne paie pas les courses, il ne se compte pas dans la fin du mois. */
export const pourPlusTard = (nom) => /\b(?:livrets?|ldds?|lep|cel|pel|epargne|pea|assurances? vie|compte titres?|cto|per|csl)\b/.test(plat(nom));
const memeMontant = (a, b, ecart) => a > 0 && b > 0 && Math.abs(a - b) <= Math.max(a, b) * ecart;
const deux = (a, b, noms) => { const A = noms.filter((n) => ` ${plat(a)} `.includes(` ${n} `)), B = noms.filter((n) => ` ${plat(b)} `.includes(` ${n} `)); return A.length > 0 && B.length > 0 && !A.some((n) => B.includes(n)); };
export function jumelle(nom, montant, L, { ecart = 0.02, jour = null, revenu = false, noms = [] } = {}) {
  let proche = null, mieux = -1; const P = noms.map(plat).filter(Boolean);
  for (const x of L) {
    if (deux(nom, x.nom, P)) continue; let s = semblable(nom, x.nom); const pres = memeMontant(montant, x.montant, ecart), date = !!jour && jour === x.jour;
    if (s === "meme") return { x, lien: s };
    // Deux familles connues et différentes, la même grande famille au-dessus (CAF, APL) : il faut un montant ou un jour qui les rapproche.
    if (s && famille(nom) && famille(x.nom) && !pres && !date) s = ""; if (!s && revenu && PAYE.test(plat(nom)) && PAYE.test(plat(x.nom)) && !autres(nom, x.nom)) s = "proche";
    // Le même montant au centime et le même jour : le nom peut changer du tout au tout (« Sport » et l'enseigne de la salle). Sans jour, un montant rond ne prouve rien.
    if (!s && !revenu && montant > 0 && montant === x.montant && (date || (!(jour && x.jour) && montant % 100))) s = "proche";
    // Même somme ou presque, et un vrai mot en commun (« Fibre Câblo » et « Box Câblo ») : la marque compte plus que la date.
    const marque = mots(nom).some((m) => m.length > 3 && !COURANT.test(m) && mots(x.nom).some((n) => memeMot(m, n))); if (!s && !revenu && marque && memeMontant(montant, x.montant, 0.005)) s = "proche";
    const note = s ? (marque && pres ? 3 : 0) + (date ? 2 : 0) + (pres ? 1 : 0) + (memeMontant(montant, x.montant, 0.005) ? 1 : 0) : -1; if (note > mieux) { mieux = note; proche = { x, lien: s }; }
  }
  if (proche || !ecart || !(montant >= 500)) return proche;
  // Le même montant, au même moment, sous un nom que rien ne rapproche : « Salaire » et « Virement employeur ». Deux familles connues et différentes ne se confondent pas.
  const connu = (n) => !!(famille(n) || rayon(n)), f = connu(nom), x = L.filter((y) => memeMontant(montant, y.montant, ecart) && !(jour && y.jour && ecart < 0.05 && Math.abs(jour - y.jour) > 4) && !(f && connu(y.nom))).sort((a, b) => Math.abs(a.montant - montant) - Math.abs(b.montant - montant))[0]; return x ? { x, lien: "montant" } : null;
}

// --- une charge et la ligne du relevé qui la paie -----------------------------------------------------------------
// Un abonnement passe souvent sous le nom de la société qui encaisse : « ChatGPT » est prélevé par « OpenAI ». large : la société vend beaucoup d'autres choses, le montant doit donc coller.
const ENCAISSE = [[/\b(?:chat ?gpt|gpt plus)\b/, /\bopenai\b/], [/\bclaude\b/, /\banthropic\b/], [/\b(?:icloud|apple (?:music|tv|one|arcade))\b/, /\b(?:apple|itunes)\b/, 1], [/\b(?:youtube|google (?:one|drive|play)|play store|gemini)\b/, /\bgoogle\b/, 1], [/\b(?:prime|audible|kindle)\b/, /\b(?:amazon|amzn)\b/, 1], [/\b(?:xbox|game ?pass|office|onedrive|copilot)\b/, /\b(?:microsoft|msft)\b/, 1], [/\b(?:playstation|ps plus|psn)\b/, /\bsony\b/, 1], [/\b(?:instagram|facebook)\b/, /\b(?:meta|facebk)\b/, 1]];
const COURANT = /^(?:abonnements?|mensuels?|mensuelles?|annuels?|forfaits?|cartes?|paiements?|achats?|france|paris|services?|clubs?|comptes?|assurances?|credits?|banques?|provisions?|frais|cotisations?|maisons?|autos?|voitures?|societe|online|store|shop|web|internet|telephones?|mobiles?|plus|premium|solo|duo|family|famille|enfants?|cours|ecoles?|loyers?|garanties?|mutuelles?|sante|electricite|salles?|sports?|transports?|parking|pour|avec|chez|mois|virements?|prelevements?|transfer|outgoing|incoming|card|payment|subscription|subscr)$/;
/** Ce que les noms disent : 3 le même nom, 2 la société qui encaisse, 1 un mot rare en commun ou une société très large, 0 rien. libelle : tel qu'écrit par la banque ; nom : le même, nettoyé. */
export function memePayeur(charge, libelle, nom = "") {
  const c = plat(charge), l = plat(libelle), n = plat(nom), U = c.split(" ").filter((m) => m && !VIDES.test(m)), u = U.join(" "); if (!u || !l) return 0;
  const dans = (a, b) => ` ${a} `.includes(` ${b} `), serre = (t) => t.replace(/ /g, ""); if (u.length > 2 && !(U.length === 1 && COURANT.test(u)) && (dans(l, u) || (serre(u).length > 4 && serre(l).includes(serre(u))))) return 3;
  if (n.length > 3 && !COURANT.test(n) && (dans(c, n) || (serre(n).length > 4 && serre(c).includes(serre(n))))) return 3;
  for (const [a, b, large] of ENCAISSE) if (a.test(c) && b.test(l)) return large ? 1 : 2;
  return U.some((m) => m.length > 3 && !COURANT.test(m) && !/^\d+$/.test(m) && dans(l, m)) ? 1 : 0;
}
/** Un nom qui ne dit aucune marque : « Abonnements », « Salle de sport », « Téléphone ». */
export const nomCommun = (nom) => plat(nom).split(" ").filter((m) => m && !VIDES.test(m)).every((m) => COURANT.test(m) || /^(?:streaming|musique|video|videos|tele|tv|gym|fitness|sportive?|logiciels?)$/.test(m));
/** Cette ligne paie-t-elle cette charge ? "sur", "doute" ou "". charge : { nom, montant, jour } ; ligne : { libelle, nom, montant (positif), jour }. */
export function paieLaCharge(charge, ligne) {
  const m = charge.montant, v = ligne.montant; if (!(m > 0) || !(v > 0)) return ""; const f = memePayeur(charge.nom, ligne.libelle || ligne.nom, ligne.nom), exact = m === v, pres = (p) => Math.abs(m - v) <= Math.max(m, v) * p;
  const jours = charge.jour && ligne.jour ? Math.min(Math.abs(charge.jour - ligne.jour), 31 - Math.abs(charge.jour - ligne.jour)) : null;
  if (f > 1) return pres(f === 3 ? 0.15 : 0.25) || Math.abs(m - v) <= 200 ? "sur" : pres(0.5) ? "doute" : ""; // un abonnement en dollars change un peu chaque mois
  if (f === 1) return exact || (pres(0.03) && jours !== null && jours < 4) ? "sur" : pres(0.15) ? "doute" : "";
  return exact && v % 100 && v >= 300 && jours !== null && jours < 4 ? "doute" : ""; // rien dans le nom, mais le même montant au centime, au même moment
}
