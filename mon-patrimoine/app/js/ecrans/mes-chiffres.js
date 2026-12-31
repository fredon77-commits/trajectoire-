// « Mes chiffres » : ce que l'argent noté raconte, en images. Un mois à la fois en haut, tous les mois ensuite. Les calculs sont dans calculs/tendances.js.
// Un chiffre inconnu ne s'affiche pas, un écart ne se juge pas, et rien ici ne parle de placement au niveau facile.
import { moisReel, E, M, auj, bilanDe, enDemo, maj, moisNom, deMois, parcours, photo } from "../etat.js";
import { moisLus, parLivret, surCent, memeJour, postesDuMois, histoirePoste, habituel, plusGros, habitudes, enUnAn, joursDevant, moisNormal, endroits, misParMois, semaines, chargesFixes, records, rentrees, coteACote, quiPaie } from "../calculs/tendances.js";
import { devinettes, devineVide } from "../calculs/devinettes.js";
import { reperer } from "../calculs/abonnements.js";
import { LECON } from "../calculs/chemin.js";
import { comptesDuJour } from "../calculs/possede.js";
import { decaler, estPassee, somme, repartir } from "../calculs/budget.js";
import { h, ico, eur, agir, aller, bouton, barre, dire, faire, feuille, fermer, nav, ouvrir, rendre, pastille, pluie, pluriel, segments, vibrer, dateCourte, calme } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { cols, grand } from "../grand.js";
import { court } from "./graphes.js";
import { jeuxVus } from "./jeux.js"; import { pourDeviner } from "./patrimoine-vues.js";
import { lienTonMois } from "./ton-mois.js";

const S = { cle: null, plus: false, moins: "10" }, MAX = 6, BARRES = 12;
const maj1 = (s) => s[0].toUpperCase() + s.slice(1), epargne = () => parcours() !== "budget", rond = (v) => eur(v, { rond: true }), JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const bref = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5) - 1, 1).toLocaleDateString("fr-FR", { month: "short" });
const TEINTES = { "shopping-cart": 1, utensils: 7, fuel: 4, "train-front": 3, "heart-pulse": 5, baby: 6, ticket: 2, sofa: 4, shirt: 5, gift: 7, "paw-print": 6, plane: 3 }, teinte = (p) => TEINTES[p.icone] ?? 1 + ([...p.cle].reduce((t, c) => t + c.charCodeAt(0), 0) % 7);

/** Le mois montré : celui qu'on a choisi, sinon le mois en cours dès qu'il parle, sinon le dernier qui parle. */
const leMois = (L) => L.find((x) => x.cle === S.cle) || (L.at(-1)?.achats.length >= 3 ? L.at(-1) : [...L].reverse().find((x) => x.entier)) || L.at(-1);

// --- cent pièces : où va l'argent qui entre ---
const PARTS = [["charges", "Charges fixes"], ["depenses", "Dépenses"], ["cote", "Mis de côté"], ["reste", "Rien de prévu"]];
/** Sans revenus sûrs, les cent pièces racontent les dépenses seules : les trois plus grosses catégories, et le reste. */
function centDepenses(x) {
  const P = x.postes.filter((p) => p.v > 0), total = somme(P, (p) => p.v); if (P.length < 3 || !x.entier) return "";
  const G = P.slice(0, 3).map((p) => [h(p.nom), p.v]), autres = total - somme(G, (g) => g[1]); if (autres > 0) G.push(["Le reste", autres]);
  const N = repartir(100, G.map((g) => g[1])), K = ["charges", "depenses", "cote", "reste"], L = N.flatMap((n, i) => Array(n).fill(K[i]));
  return `<div class="mc-cent" data-k="cent-${x.cle}"><h2>Sur 100 € dépensés</h2><div class="mc-pieces" role="img" aria-label="${G.map(([t], i) => `${t} : ${N[i]} €`).join(", ")}">${L.map((k, i) => `<i class="${k}" style="--i:${i}"></i>`).join("")}</div>
  <div class="mc-leg">${G.map(([t], i) => `<span><i class="${K[i]}"></i>${t}<b>${N[i]} €</b></span>`).join("")}</div></div>`;
}
function centPieces(x) {
  const c = surCent(x, { cote: epargne() }); if (!c) return centDepenses(x);
  const P = PARTS.filter(([k]) => k !== "cote" || c.cote).map(([k, t]) => [k, t, c[k]]), plein = P.reduce((t, [, , n]) => t + n, 0), L = P.flatMap(([k, , n]) => Array(n).fill(k)).slice(0, 100);
  return `<div class="mc-cent" data-k="cent-${x.cle}"><h2>Sur 100 € qui entrent</h2><div class="mc-pieces" role="img" aria-label="${P.map(([, t, n]) => `${t} : ${n} €`).join(", ")}">${L.map((k, i) => `<i class="${k}" style="--i:${i}"></i>`).join("")}</div>
  <div class="mc-leg">${P.map(([k, t, n]) => `<span><i class="${k}"></i>${t}<b>${n} €</b></span>`).join("")}</div>${c.trop && c.cote && c.charges + c.depenses <= 100 ? `<p>Tu as mis de côté ${c.cote} € pour 100 € qui entrent : ils sont toujours à toi. Une partie vient de ce que tu avais déjà sur ton compte.</p>` : c.trop ? `<p>Il sort ${plein > 100 ? plein : 100 + c.trop} € pour 100 € qui entrent${c.cote ? `, dont ${c.cote} € mis de côté` : ""}.${x.encours && M()?.cle === x.cle && bilanDe(M()).finApres >= 0 ? " Ce que tu avais déjà sur ton compte couvre la différence." : " Ça arrive, un mois chargé."}</p>` : x.encours ? "<p>Avec ce qui est encore prévu d’ici la fin du mois.</p>" : x.manque ? `<p>Avec ${eur(x.manque)} prévus que tu n’as pas notés.</p>` : ""}</div>`;
}

const pasEntier = (x) => (x.trous.length ? `Il manque ${x.trous.map(([a, b]) => `du ${a === 1 ? "1er" : a} au ${b}`).join(", et ")} : ce mois ne compte pas dans tes moyennes.` : "Un mois commencé en route : il ne compte pas dans tes moyennes.");

// --- où tu en es, au même jour ---
function auMemeJour(L, x) {
  const M = x === L.at(-1) && memeJour(L); if (!M || (!M.v && !M.avant)) return ""; const max = Math.max(M.v, M.avant, 1), d = M.v - M.avant, ligne = (t, v, cl) => `<div><small>${t}</small><span><i class="${cl}" style="width:${Math.max(2, (v / max) * 100).toFixed(1)}%"></i></span><b>${rond(v)}</b></div>`;
  return `<section class="carte mc-carte mc-jour" data-k="mc-jour"><p class="mc-dit"><b>Au ${M.jour === 1 ? "1er" : M.jour} du mois</b>, ${Math.abs(d) < 100 ? `comme en ${moisNom(M.cle)}` : `${rond(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} qu’en ${moisNom(M.cle)}`}</p><div class="mc-deux">${ligne(maj1(moisNom(x.cle)), M.v, "ici")}${ligne(maj1(moisNom(M.cle)), M.avant, "")}</div></section>`;
}

// --- mois après mois ---
function moisApresMois(L, x) {
  // Un mois commencé en route, ou lu à moitié, se voit en gris : il est là, mais il ne se compare pas.
  if (L.filter((y) => y.entier).length < 2) return ""; const V = L.filter((y) => y.achats.length).slice(-BARRES), gris = V.some((y) => !y.entier), saut = (y, i) => i > 0 && decaler(V[i - 1].cle, 1) !== y.cle;
  // Un relevé dit les dépenses, pas toutes les charges ni tous les revenus : avec un seul mois comme ça, on ne compare que les dépenses.
  const tout = V.every((y) => y.complet || !y.entier), ch = (y) => (tout && y.complet ? y.charges : 0), en = (y) => (tout && y.complet ? y.entre : 0), plus = (y) => (y.encours ? Math.max(0, y.prevu - y.depenses) : y.complet ? y.manque : 0), max = Math.max(...V.map((y) => Math.max(ch(y) + y.depenses + plus(y), en(y))), 1), H = (v) => `${Math.max(0, (v / max) * 100).toFixed(1)}%`;
  return `<section data-k="mc-mois"><div class="titre-bloc"><h2>${tout ? "Mois après mois" : "Tes dépenses, mois après mois"}</h2><span>Touche une barre</span></div><div class="carte mc-carte"><div class="mc-barres" style="--n:${V.length}">${V.map((y, i) => `<button class="${[y.cle === x.cle ? "on" : "", y.entier ? "" : "gris", saut(y, i) ? "saut" : ""].filter(Boolean).join(" ")}" data-a="mc-mois" data-v="${y.cle}" aria-pressed="${y.cle === x.cle}" aria-label="${maj1(moisNom(y.cle))} : ${rond(ch(y) + y.depenses)} ${ch(y) ? "sortis" : "de dépenses"}${y.entier ? "" : ", mois incomplet"}"><span>${en(y) ? `<em style="bottom:${H(en(y))}"></em>` : ""}${plus(y) ? `<i class="prevu" style="height:${H(plus(y))}"></i>` : ""}<i class="depenses" style="height:${H(y.depenses)}"></i>${ch(y) ? `<i class="charges" style="height:${H(ch(y))}"></i>` : ""}</span><small>${bref(y.cle)}</small></button>`).join("")}</div>
  ${tout || gris ? `<div class="mc-leg clair">${tout ? `<span><i class="charges"></i>Charges</span>` : ""}<span><i class="depenses"></i>Dépenses</span>${tout ? `<span><i class="entre"></i>Ce qui est entré</span>` : ""}${V.some((y) => !y.encours && plus(y)) ? `<span><i class="prevu"></i>Prévu, pas noté</span>` : ""}${gris ? `<span><i class="gris"></i>Mois incomplet</span>` : ""}</div>` : ""}${V.some(saut) ? `<small class="mc-note">Le trait en pointillé : il manque un ou plusieurs mois entre les deux.</small>` : ""}
  <p class="mc-dit"><b>${maj1(moisNom(x.cle, { annee: true }))}</b> : ${en(x) ? `${eur(x.entre)} de rentrées, ` : ""}${ch(x) ? `${eur(x.charges)} de charges et ` : ""}${eur(x.depenses)} de dépenses${x.encours || plus(x) ? " notées" : ""}${plus(x) && !x.encours ? `, et ${eur(x.manque)} prévus que tu n’as pas notés` : ""}${x.lu ? ", d’après tes relevés" : ""}.${x.entier ? "" : ` ${pasEntier(x)}`}</p>${x.trous.length ? bouton("Ajouter un relevé", "importer", { cl: "creux", icone: "file-up", d: { v: "releve" } }) : ""}${bouton("Comparer deux mois", "mc-comparer", { cl: "creux", icone: "scale" })}</div></section>`;
}

// --- où va l'argent, catégorie par catégorie ---
function lesPostes(L, x) {
  const P = postesDuMois(L, x); if (!P.length) return ""; const max = P[0].v, V = S.plus ? P : P.slice(0, MAX);
  // Un seul mois n'est pas une habitude : on dit lequel.
  const que = (p) => (p.sur > 1 ? "que d’habitude" : `qu’en ${moisNom(p.dernier)}`), comme = (p) => (p.sur > 1 ? "d’habitude" : `en ${moisNom(p.dernier)}`);
  const dit = (p) => (p.d !== null && Math.abs(p.d) >= 100 ? `${rond(Math.abs(p.d))} de ${p.d > 0 ? "plus" : "moins"} ${que(p)}` : p.d !== null ? `comme ${comme(p)}` : p.moyenne !== null ? `${rond(p.moyenne)} ${comme(p)}` : p.n ? pluriel(p.n, "achat") : "");
  return `<section data-k="mc-postes"><div class="titre-bloc"><h2>Où va ton argent</h2><span>${eur(x.depenses)} notés</span></div><div class="mc-postes">${V.map((p) => `<button data-k="p-${h(p.cle)}" data-a="mc-poste" data-v="${h(p.cle)}">${pastille(p.icone || "tag", teinte(p), 42)}<span><span class="mc-l"><b>${h(p.nom)}</b><em>${eur(p.v)}</em></span>${barre((p.v / max) * 100)}<small>${dit(p)}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div>${P.length > MAX ? `<button class="lien" data-a="mc-plus">${S.plus ? "Voir moins" : `Voir les ${P.length - MAX} autres`}</button>` : ""}</section>`;
}
/** La fiche d'une catégorie : ses mois côte à côte, ce que ça fait en un an, et un petit « et si ». */
function fichePoste(cle) {
  const L = moisLus(E, auj()), x = leMois(L), p = x?.postes.find((q) => q.cle === cle) || L.flatMap((y) => y.postes).find((q) => q.cle === cle); if (!p) return feuille("Mes chiffres", "<p>Cette catégorie n’existe plus.</p>");
  const T = histoirePoste(L, cle).slice(-BARRES), max = Math.max(...T.map((t) => t.v), 1), an = enUnAn(L).find((q) => q.cle === cle), H = habituel(L, cle), A = x.achats.filter((a) => a.poste === p.nom).sort((a, b) => b.v - a.v), base = p.unefois ? 0 : an?.mois ?? (H?.sur > 1 ? H.moyenne : x.encours ? 0 : p.v), moins = base ? Math.round((base * +S.moins) / 100) : 0, Z = serre(T, max);
  return feuille(h(p.nom), `${T.length > 1 ? `<div class="mc-barres seul${Z.cl}" style="--n:${T.length}" role="img" aria-label="${T.map((t) => `${moisNom(t.cle)} : ${rond(t.v)}`).join(", ")}">${T.map((t, i) => `<div class="${t.cle === x.cle ? "on" : ""}"><b>${t.cle === x.cle && t.v ? court(t.v / 100) : Z.mot(t.v, i)}</b><span><i class="depenses${t.encours ? " prevu" : ""}" style="height:${((t.v / max) * 100).toFixed(1)}%"></i></span><small>${Z.nom(t.cle)}</small></div>`).join("")}</div>` : ""}
  <div class="mc-tuiles">${p.unefois && !an ? tuile("calendar-days", "En tout", rond(somme(T, (t) => t.v)), "une dépense d’une seule fois") : H?.sur > 1 ? tuile("calendar-days", "Par mois, en moyenne", rond(H.moyenne), `sur ${pluriel(H.sur, "mois fini", "mois finis")}`) : ""}${an ? tuile("trending-up", an.vrai ? "En un an" : "En un an, à ce rythme", rond(an.an), an.vrai ? "tes 12 derniers mois notés" : "12 fois ta moyenne") : ""}${A.length ? tuile("shopping-bag", `En ${moisNom(x.cle)}`, pluriel(A.length, "achat"), `${eur(Math.round(somme(A, (a) => a.v) / A.length))} en moyenne`) + tuile("arrow-up", "Le plus gros", eur(A[0].v), A[0].nom !== p.nom ? h(A[0].nom) : A[0].date ? `le ${dateCourte(A[0].date)}` : "") : ""}</div>
  ${base ? `<div class="carte mc-si"><b>Et si tu en dépensais un peu moins ?</b>${segments("mc-moins", [["10", "−10 %"], ["20", "−20 %"], ["30", "−30 %"]], S.moins, { nom: "Combien de moins" })}<p>Il te resterait <b>${rond(moins)}</b> de plus par mois, soit <b>${rond(moins * 12)}</b> en un an.</p><small>C’est juste pour voir. Rien ne change dans ton mois.</small></div>` : ""}${bouton("Voir ces lignes", "mc-lignes", { cl: "creux", icone: "list-tree", d: { v: x.cle } })}`, { sous: `Tes dépenses ${deMois(x.cle)} et d’avant` });
}

// --- les petites tuiles ---
export const tuile = (icone, nom, v, dit) => `<div class="mc-tuile">${ico(icone, 20)}<small>${nom}</small><b>${v}</b><span>${dit}</span></div>`;
function lesHabitudes(L, x) {
  const H = habitudes([x]), T = habitudes(L.slice(-3)), devant = joursDevant(L, somme(comptesDuJour(E, auj()), (c) => c.solde)), C = [];
  if (H) { if (H.sans) C.push(H.lu ? tuile("leaf", "Sans achat", pluriel(H.sans, "jour"), `sur ${H.suivis}, d’après les dates de ton relevé`) : tuile("leaf", "Sans dépense notée", pluriel(H.sans, "jour"), `entre le ${H.du === 1 ? "1er" : H.du} et le ${H.au}`)); C.push(tuile("shopping-bag", "Un achat, en moyenne", eur(H.moyen), `${H.n} achats notés`), tuile("sun", "Par jour", eur(H.parJour), "sans tes charges fixes")); }
  if (devant?.jours > 31 && x === L.at(-1)) C.push(tuile("life-buoy", "Sans rien recevoir, tu tiens", pluriel(devant.jours, "jour"), `avec tes comptes courants, à ${rond(devant.jour)} par jour tout compris`));
  if (!C.length) return "";
  // Une banque date souvent les achats du week-end au lundi : avec elle, pas de jour préféré.
  const semaine = T?.semaine && !T.lu, max = semaine ? Math.max(...T.semaine.map((s) => s.v), 1) : 0;
  return `<section data-k="mc-hab"><div class="titre-bloc"><h2>Tes habitudes</h2><span>${maj1(moisNom(x.cle))}</span></div><div class="mc-tuiles">${C.join("")}</div>${semaine ? `<div class="carte mc-carte"><p class="mc-dit"><b>Ton jour à dépenses : le ${JOURS[T.top]}</b></p><div class="mc-semaine">${T.semaine.map((s, i) => `<span class="${i === T.top ? "top" : ""}"><i style="height:${Math.max(3, (s.v / max) * 100).toFixed(1)}%"></i><small>${JOURS[i][0].toUpperCase()}</small></span>`).join("")}</div><small class="mc-note">${T.n} achats notés sur ${pluriel(Math.min(3, L.length), "mois", "mois")}.</small></div>` : ""}</section>`;
}
function lesGros(x) {
  const G = plusGros(x).filter((a) => a.v >= 1000); if (G.length < 3) return "";
  return `<section data-k="mc-gros"><div class="titre-bloc"><h2>Tes plus gros achats</h2><span>${maj1(moisNom(x.cle))}</span></div><ol class="mc-gros">${G.map((a) => `<li>${pastille(a.icone || "tag", teinte({ icone: a.icone, cle: a.poste }), 38)}<span><b>${h(a.nom)}</b><small>${[a.nom !== a.poste ? h(a.poste) : "", a.date ? dateCourte(a.date) : ""].filter(Boolean).join(", ")}</small></span><em>${eur(a.v)}</em></li>`).join("")}</ol></section>`;
}
function unAn(L) {
  const U = enUnAn(L).slice(0, 3); if (!U.length) return "";
  return `<section data-k="mc-an"><div class="titre-bloc"><h2>${U[0].vrai ? "En un an" : "En un an, à ce rythme"}</h2></div><div class="mc-an">${U.map((u) => `<button data-a="mc-poste" data-v="${h(u.cle)}">${pastille(u.icone || "tag", teinte(u), 40)}<b>${rond(u.an)}</b><small>${h(u.nom)}</small></button>`).join("")}</div><p class="mc-note">${U[0].vrai ? "Ce que tu as vraiment dépensé sur tes 12 derniers mois notés." : "Ta moyenne sur tes mois finis, multipliée par 12. Ce qui n’est arrivé qu’une fois n’y est pas."}</p></section>`;
}

// --- les charges fixes, au mois et à l'année ---
function lesFixes(x) {
  const C = chargesFixes(E.mois[x.cle], x); if (!C) return ""; const max = C.L[0].an, V = C.L.slice(0, 5), R = reperer(E), etale = C.L.some((c) => c.tous > 1), part = C.part === null ? null : etale ? C.part : surCent(x, { cote: epargne() })?.charges ?? C.part; // le même chiffre que les cent pièces, juste au-dessus, sauf quand une charge de l’année est étalée : alors la part suit le montant de l’année
  return `<section data-k="mc-fixes"><div class="titre-bloc"><h2>Tes charges fixes</h2><span>${rond(C.mois)} par mois</span></div><div class="carte mc-carte"><p class="mc-dit"><b class="mc-grand">${rond(C.an)}</b> en un an${part !== null && part <= 100 ? `, soit ${part} € sur 100 € qui entrent` : ""}.</p><div class="mc-deux">${V.map((c) => `<div><small>${h(c.nom)}</small><span><i class="charges" style="width:${Math.max(2, (c.an / max) * 100).toFixed(1)}%"></i></span><b>${rond(c.an)}</b></div>`).join("")}</div>${C.L.length > V.length ? `<small class="mc-note">Et ${pluriel(C.L.length - V.length, "autre")}, ${rond(somme(C.L.slice(5), (c) => c.an))} en un an.</small>` : ""}${C.L.some((c) => c.tous > 1) ? `<small class="mc-note">Ce qui tombe une fois par an ou par trimestre est étalé sur les mois : « Mon mois » le compte le jour où ça part.</small>` : ""}${R.surs.length > 1 ? `<button class="lien" data-a="mes-abos">${ico("refresh-cw", 18)} ${x.cle < moisReel() ? "Aujourd’hui" : "Dont"} ${pluriel(R.surs.length, "abonnement")}, ${rond(R.parAn)} en un an</button>` : ""}<button class="lien" data-a="aller" data-v="boussole" data-cap="charges">${ico("signpost", 18)} Face à la hausse des prix</button></div></section>`;
}
// À plusieurs : d'où part l'argent, et où il arrive. Des faits, jamais un jugement.
function lesParts(x) {
  const Q = quiPaie(E, E.mois[x.cle], !x.encours); if (!Q) return ""; const max = Math.max(...Q.P.flatMap((p) => [p.recoit, p.sort]), 1), W = (v) => `${Math.max(0, (v / max) * 100).toFixed(1)}%`;
  return `<section data-k="mc-parts"><div class="titre-bloc"><h2>Qui paie quoi</h2><span>${maj1(moisNom(x.cle))}</span></div><div class="carte mc-carte">${Q.P.map((p) => `<div class="mc-part" data-k="mp-${h(p.id)}"><p><b>${h(p.nom || "Sans nom")}</b><em>${p.part} € sur 100 € payés</em></p><div class="mc-deux">${p.recoit > 0 ? `<div><small>Reçoit</small><span><i class="entre" style="width:${W(p.recoit)}"></i></span><b>${rond(p.recoit)}</b></div>` : ""}<div><small>Paie</small><span><i class="charges" style="width:${W(p.charges)}"></i><i class="depenses" style="width:${W(p.depenses)}"></i></span><b>${rond(p.sort)}</b></div></div></div>`).join("")}<div class="mc-leg clair"><span><i class="charges"></i>Charges</span><span><i class="depenses"></i>Dépenses notées</span></div><small class="mc-note">D’après le compte qui paie. Les virements entre vos comptes ne sont pas dedans.</small></div></section>`;
}
// Deux mois côte à côte, au choix.
function feuilleCompare() {
  const L = moisLus(E, auj()), x = leMois(L), A = L.filter((y) => y.entier && y !== x), b = x?.entier && (!x.encours || A.length < 2) ? x : A.at(-1), // un mois commencé ne se compare à un mois fini que s'il n'y a rien d'autre
     T = A.filter((y) => y !== b), a = T.find((y) => y.cle === S.avec) || [...T].reverse().find((y) => y.cle < b?.cle) || T.at(-1), C = a && b && coteACote(a, b); if (!C) return feuille("Comparer deux mois", "<p>Il faut deux mois notés du début à la fin.</p>");
  const max = Math.max(...C.L.flatMap((g) => [g.a, g.b]), 1), W = (v) => `${Math.max(v ? 1.5 : 0, (v / max) * 100).toFixed(1)}%`, ecart = (d) => (Math.abs(d) < 100 ? "pareil" : `${eur(d, { rond: true, signe: true })}`), an = (y) => maj1(moisNom(y.cle, { annee: y.cle.slice(0, 4) !== auj().slice(0, 4) }));
  return feuille(`${an(a)} et ${moisNom(b.cle)}`, `${T.length > 1 ? `<div class="champ"><span class="et">Comparer ${moisNom(b.cle)} avec</span><div class="puces">${[...T].reverse().slice(0, 12).map((y) => `<button class="puce ${y === a ? "on" : ""}" aria-pressed="${y === a}" data-a="mc-avec" data-v="${y.cle}">${an(y)}</button>`).join("")}</div></div>` : ""}
  <table class="mc-table"><thead><tr><th><span class="lecteur">Quoi</span></th><th>${an(a)}</th><th>${an(b)}</th><th>Écart</th></tr></thead><tbody>${C.haut.map((l) => `<tr><th>${l.nom}</th><td>${rond(l.a)}</td><td>${rond(l.b)}</td><td>${ecart(l.d)}</td></tr>`).join("")}</tbody></table>
  <div class="mc-cote">${C.L.map((g) => `<div data-k="cc-${h(g.cle)}"><p><b>${h(g.nom)}</b><em>${ecart(g.d)}</em></p><span><i class="avant" style="width:${W(g.a)}"></i><small>${rond(g.a)}</small></span><span><i class="ici" style="width:${W(g.b)}"></i><small>${rond(g.b)}</small></span></div>`).join("")}</div>${b.encours ? `<small class="mc-note">${an(b)} n’est pas fini : il lui manque des jours.</small>` : ""}${[a, b].filter((y) => !y.encours && y.manque >= 1000).map((y) => `<small class="mc-note">${an(y)} : ${eur(y.manque)} étaient prévus et ne sont pas notés. L’écart peut venir de là.</small>`).join("")}`, { sous: "Ce qui a le plus bougé en premier" });
}
// Une paye qui change chaque mois : de quoi prévoir sans se tromper vers le haut.
function lesRentrees(L) {
  const R = rentrees(L); if (!R) return ""; const an = (cle) => maj1(moisNom(cle, { annee: cle.slice(0, 4) !== auj().slice(0, 4) }));
  return `<section data-k="mc-rentrees"><div class="titre-bloc"><h2>Ce qui rentre change</h2><span>Sur ${R.n} mois finis</span></div><div class="mc-tuiles">${tuile("hand-coins", "En moyenne", rond(R.moyenne), "par mois")}${tuile("arrow-down", "Ton plus petit mois", rond(R.bas.v), an(R.bas.cle))}${tuile("arrow-up", "Ton plus gros mois", rond(R.haut.v), an(R.haut.cle))}</div><p class="mc-note">Prévois ton mois avec le plus petit : s’il rentre plus, c’est une bonne surprise.</p></section>`;
}
// --- les records : pour sourire, jamais pour noter ---
function lesRecords(L) {
  const R = records(L); if (!R) return ""; const j = (d) => dateCourte(d).replace(/ \d{4}$/, ""), jour = (n) => (n === 1 ? "1er" : n), an = (cle) => maj1(moisNom(cle, { annee: cle.slice(0, 4) !== auj().slice(0, 4) }));
  return `<section data-k="mc-records"><div class="titre-bloc"><h2>Tes records</h2><span>Sur ${R.n} mois finis</span></div><div class="mc-tuiles">${R.leger ? tuile("leaf", "Le mois le plus léger", an(R.leger.cle), `${rond(R.leger.v)} de dépenses`) : ""}${tuile("shopping-bag", "Le mois le plus chargé", an(R.charge.cle), `${rond(R.charge.v)} de dépenses`)}${R.gros ? tuile("arrow-up", "Ton plus gros achat", rond(R.gros.v), [h(R.gros.nom), R.gros.date ? j(R.gros.date) : ""].filter(Boolean).join(", ")) : ""}${R.calme ? tuile("sun", "Sans rien noter", `${R.calme.n} jours de suite`, `du ${jour(R.calme.du)} au ${jour(R.calme.au)} ${moisNom(R.calme.cle)}`) : ""}</div></section>`;
}

// --- un mois normal, là où on retourne, ce qui est mis de côté ---
function normal(L) {
  const N = moisNormal(L); if (N.encore) return N.n ? `<div class="carte mc-carte mc-bientot" data-k="mc-normal">${pepite({ t: 46, humeur: "clin" })}<p class="mc-dit">Encore ${pluriel(N.encore, "mois fini", "mois finis")}, et je te montre ton mois normal.</p></div>` : "";
  const max = Math.max(N.entre, N.charges + N.depenses, 1), ligne = (t, v, cl, de) => `<div><small>${t}</small><span><i class="${cl}" style="width:${Math.max(1, (Math.abs(v) / max) * 100).toFixed(1)}%;margin-left:${((de / max) * 100).toFixed(1)}%"></i></span><b>${eur(v, { rond: true })}</b></div>`;
  return `<section data-k="mc-normal"><div class="titre-bloc"><h2>Un mois normal chez toi</h2><span>Sur ${N.n} mois finis</span></div><div class="carte mc-carte"><div class="mc-deux">${ligne("Ce qui rentre", N.entre, "entre", 0)}${ligne("Tes charges", N.charges, "charges", Math.max(0, N.entre - N.charges))}${ligne("Tes dépenses", N.depenses, "depenses", Math.max(0, N.entre - N.charges - N.depenses))}${N.reste > 0 ? ligne("Il reste", N.reste, "reste", 0) : ""}</div>
  <p class="mc-dit">${N.reste > 0 ? `En moyenne, il te reste <b>${rond(N.reste)}</b> à la fin du mois.` : N.reste < 0 ? `En moyenne, il sort <b>${rond(-N.reste)}</b> de plus qu’il n’en rentre.` : "En moyenne, tout ce qui rentre ressort."}${N.bas * 2 < N.haut ? ` Tes rentrées changent beaucoup : de ${rond(N.bas)} à ${rond(N.haut)}.` : ""}</p><small class="mc-note">Ce qui tombe une fois par an ou par trimestre, facture ou prime, est étalé.${N.manque >= 100 ? ` Tes dépenses comptent aussi ${rond(N.manque)} prévus et jamais notés, en moyenne.` : ""}</small></div></section>`;
}
function lesEndroits(L) {
  const R = endroits(L); if (!R.L.length) return "";
  return `<section data-k="mc-ou"><div class="titre-bloc"><h2>Là où tu vas le plus</h2><span>Sur ${pluriel(R.mois, "mois", "mois")}</span></div><ol class="mc-gros">${R.L.map((g, i) => `<li><span class="mc-rang" aria-hidden="true">${i + 1}</span><span><b>${h(g.nom)}</b><small>${pluriel(g.n, "passage")}, ${eur(g.moyen)} en moyenne</small></span><em>${rond(g.v)}</em></li>`).join("")}</ol><p class="mc-note">Souvent, ce n’est pas le plus cher qui compte, c’est ce qui revient.</p></section>`;
}
// Au-delà de sept barres sur un téléphone, les montants se marchent dessus : une lettre par mois, et le chiffre du plus haut et du dernier seulement.
export const serre = (T, max) => { const n = T.length > 7 && !grand(); return { cl: n ? " fin" : "", nom: (c) => (n ? moisNom(c)[0].toUpperCase() : bref(c)), mot: (v, i) => (!n || i === T.length - 1 || Math.abs(v) === max ? (v ? court(v / 100) : "0") : "") }; };
function lesSemaines(L) {
  const W = semaines(L, auj()); if (!W) return ""; const max = Math.max(...W.S.map((x) => x.v), 1), jour = (d) => dateCourte(d).replace(/ \d{4}$/, "");
  return `<section data-k="mc-sem"><div class="titre-bloc"><h2>Semaine après semaine</h2><span>${W.moyenne !== null ? `${rond(W.moyenne)} en moyenne` : ""}</span></div><div class="carte mc-carte"><div class="mc-barres seul" style="--n:${W.S.length}" role="img" aria-label="${W.S.map((x) => `semaine du ${jour(x.du)} : ${rond(x.v)}`).join(", ")}">${W.S.map((x) => `<div class="${x.pleine ? "" : "on"}"><b>${court(x.v / 100)}</b><span><i class="depenses${x.pleine ? "" : " prevu"}" style="height:${((x.v / max) * 100).toFixed(1)}%"></i></span><small>${+x.du.slice(8)}/${+x.du.slice(5, 7)}</small></div>`).join("")}</div>
  <small class="mc-note">Le jour écrit est le lundi.${W.S.some((x) => !x.pleine) ? " Une barre rayée : la semaine n’est pas finie, ou pas entière." : ""}${W.lu ? " Ta banque date souvent les achats du week-end au lundi." : ""}</small></div></section>`;
}
function misDeCoteBloc(L) {
  const C = epargne() && misParMois(L, auj()); if (!C) return ""; const max = Math.max(...C.L.map((x) => Math.abs(x.v)), 1), p = [...C.L].reverse().find((x) => x.part !== null && !x.encours), S = parLivret(E, C.L.map((x) => x.cle)), Z = serre(C.L, max), saut = (y, i) => i > 0 && decaler(C.L[i - 1].cle, 1) !== y.cle;
  return `<section data-k="mc-cote"><div class="titre-bloc"><h2>Mis de côté, mois par mois</h2></div><div class="carte mc-carte"><div class="mc-barres seul${Z.cl}" style="--n:${C.L.length}" role="img" aria-label="${C.L.map((x) => `${moisNom(x.cle)} : ${rond(x.v)}`).join(", ")}">${C.L.map((x, i) => `<div${saut(x, i) ? ' class="saut"' : ""}><b>${Z.mot(x.v, i)}</b><span><i class="${x.v < 0 ? "repris" : "cote"}" style="height:${((Math.abs(x.v) / max) * 100).toFixed(1)}%"></i></span><small>${Z.nom(x.cle)}</small></div>`).join("")}</div>
  <div class="mc-tuiles">${C.moyenne !== null ? tuile("piggy-bank", "En moyenne", rond(C.moyenne), C.sur100 ? `par mois fini, soit ${C.sur100} € sur 100 € entrés` : "par mois fini") : ""}${tuile("calendar-days", "Depuis janvier", rond(C.depuis), "ce que tu as repris est retiré")}</div>${p ? `<p class="mc-dit">En ${moisNom(p.cle)}, ${p.part} € mis de côté sur 100 € entrés.</p>` : ""}${S.some((x) => x.nom && x.v > 0) && S.length > 1 ? `<div class="mc-ou" data-k="mc-ou"><b>Où c’est allé</b>${S.map((x) => `<p><span>${h(x.nom || "Sans nom")}</span><b>${eur(x.v)}</b></p>`).join("")}</div>` : ""}${C.L.some((x) => x.v < 0) ? `<small class="mc-note">Une barre rayée : tu as repris plus que tu n’as mis. C’est à ça que ça sert.</small>` : ""}${C.L.some(saut) ? `<small class="mc-note">Le trait en pointillé : il manque un ou plusieurs mois entre les deux.</small>` : ""}</div></section>`;
}

// --- « Devine tes chiffres » : une question par jour, dans une feuille qui cache la page. Aucun point, aucune perte : c'est pour se connaître. ---
const DEMO = { ...devineVide() }, jeu = () => (enDemo() ? DEMO : E.chemin.devine || devineVide()); // la démo joue sans rien écrire dans le vrai parcours
const contexte = () => { const m = Object.values(E.mois).filter((x) => x.cle < auj().slice(0, 7) && x.genere).sort((a, b) => (a.cle < b.cle ? 1 : -1))[0], ici = E.mois[auj().slice(0, 7)], R = reperer(E), n = +auj().slice(8); return { eur, pluriel, nomMois: moisNom, biens: parcours() === "patrimoine" ? pourDeviner() : null, jours: JOURS, h, charges: (m || (ici?.genere ? ici : null))?.charges || [], fixes: (([L, y]) => (y ? chargesFixes(E.mois[y.cle], y)?.an : 0) || 0)(((L) => [L, L.at(-1)])(moisLus(E, auj()))), abos: R.surs.length > 1 ? R : null, avenir: ici?.genere ? ici.charges.filter((c) => c.montant > 0 && c.jour >= n && !estPassee(c)).sort((a, b) => a.jour - b.jour) : [] }; };
/** { q, rep } : la question d'aujourd'hui, et la réponse si elle est donnée. reste : une autre attend demain. null : rien à demander. */
function laQuestion() {
  const jour = auj(), d = jeu(), T = devinettes(moisLus(E, jour), jour, contexte()), dite = d.jour === jour && d.rep !== null, q = dite ? T.find((x) => x.cle === d.id) : T.find((x) => !(x.cle in d.vues));
  return dite || q ? { q: q || null, rep: dite ? d.rep : null, reste: T.some((x) => !(x.cle in d.vues) && x.cle !== q?.cle) } : null;
}
export const questionDuJour = laQuestion;
const score = () => { const V = Object.values(jeu().vues), n = V.filter(Boolean).length; return V.length > 1 && n ? `${n} ${n > 1 ? "justes" : "juste"} sur ${V.length}` : ""; };
export function carteDevine() {
  const x = jeuxVus() && laQuestion(); if (!x) return ""; const fait = x.rep !== null;
  return `<button class="carte ap-carte mc-devine" data-k="mc-devine" data-a="mc-devine">${pepite({ t: 50, humeur: fait ? "fete" : "pense" })}<span><b>La devinette du jour</b><small>${fait ? ["C’est fait pour aujourd’hui", score()].filter(Boolean).join(" · ") : "Une question sur ton argent à toi"}</small></span>${ico("chevron-right", 20)}</button>`;
}
function feuilleDevine() {
  const x = laQuestion(), non = `<button class="lien discret centre" data-a="mc-jamais">Ne plus me poser de devinette</button>`; if (!x?.q) return feuille("La devinette du jour", `<p>${x ? "C’est fait pour aujourd’hui. À demain." : "Note encore quelques dépenses, et je te prépare une question."}</p>`);
  // Une dépense notée depuis la réponse peut changer le vrai chiffre : on ne corrige pas la personne après coup.
  if (x.rep !== null && (x.rep === x.q.bon) !== !!jeu().vues[x.q.cle]) return feuille("La devinette du jour", "<p>C’est fait pour aujourd’hui. À demain.</p>", { pied: bouton(nav.page === "mes-chiffres" ? "Super" : "Voir mes chiffres", "mc-voir") });
  const { q, rep } = x, dit = rep !== null, juste = rep === q.bon, l = LECON[q.lecon], s = dit && score();
  return feuille("La devinette du jour", `<div class="lecon">${parle(q.q, { humeur: !dit ? "pense" : juste ? "fete" : "clin" })}<fieldset class="le-q"><legend class="lecteur">${q.q}</legend>${q.choix.map((r, k) => `<button type="button" class="le-r ${!dit ? "" : k === q.bon ? "bon" : k === rep ? "non" : "autre"}" data-a="mc-dire" data-v="${k}" ${dit ? "disabled" : ""}>${dit && k === q.bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</fieldset>
  ${dit ? `<div class="le-suite" role="status"><p><b>${juste ? "C’est ça." : "Voilà le vrai chiffre."}</b> ${q.dit}</p>${s ? `<p class="mc-score">${ico("sparkles", 18)} <span>${s} depuis le début.</span></p>` : ""}${l ? `<button class="bandeau" data-a="mc-lecon" data-v="${l.id}">${pastille("book-open", 3, 40)}<span><b>${l.titre}</b><small>La leçon d’une minute qui va avec</small></span>${ico("chevron-right", 20)}</button>` : ""}<p class="doux">${x.reste ? "Demain, j’en ai une autre." : "Tu as fait le tour. La suite quand ce mois sera fini."}</p></div>` : ""}${dit ? "" : non}</div>`, { pied: dit ? bouton(nav.page === "mes-chiffres" ? "Super" : "Voir mes chiffres", "mc-voir") : "" });
}

/** La page. */
export function mesChiffres() {
  if (S.p !== nav.p) { S.p = nav.p; S.cle = nav.p?.cle ?? null; } // rouverte : elle repart du mois qui parle
  const L = moisLus(E, auj()), x = leMois(L);
  if (!x || (!x.achats.length && L.length < 2)) return `<section class="page-mes-chiffres"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>Mes chiffres</h1><p>Note tes dépenses, ou fais lire un relevé. Dès les premières lignes, je te montre où va ton argent.</p>${bouton("Noter une dépense", "op-neuve", { icone: "plus" })}</div></section>`;
  const i = L.indexOf(x), saut = (y, ic, t) => `<button class="rond" ${y ? `data-a="mc-mois" data-v="${y.cle}"` : "disabled"} aria-label="${t}">${ico(ic, 20)}</button>`, cent = centPieces(x);
  return `<section class="page-mes-chiffres"><div class="bande mc-haut"><h1>Mes chiffres</h1>${L.length > 1 ? `<div class="mc-choix">${saut(L[i - 1], "chevron-left", "Mois d’avant")}<b>${maj1(moisNom(x.cle, { annee: true }))}</b>${saut(L[i + 1], "chevron-right", "Mois d’après")}</div>` : ""}
  ${cent || (x.achats.length ? `<div class="mc-cent"><h2>${eur(x.depenses)}</h2><p>de dépenses notées en ${moisNom(x.cle)}${x.entier ? "" : x.trous.length ? ", un mois lu en partie" : ", un mois commencé en route"}.</p></div>` : `<div class="mc-cent"><h2>Rien de noté</h2><p>Aucune dépense notée en ${moisNom(x.cle)}. Les flèches montrent tes autres mois.</p></div>`)}</div>
  ${cols(carteDevine() + auMemeJour(L, x) + lesPostes(L, x) + lienTonMois(L, x) + moisApresMois(L, x) + lesParts(x) + misDeCoteBloc(L) + lesFixes(x) + unAn(L), normal(L) + lesRentrees(L) + lesSemaines(L) + lesEndroits(L) + lesHabitudes(L, x) + lesGros(x) + lesRecords(L))}</section>`;
}
/** La porte, dans « Bilan ». Rien tant qu'il n'y a pas assez de lignes pour raconter quelque chose. */
export function porteChiffres() {
  const L = moisLus(E, auj()), x = leMois(L); if (!x || x.achats.length < 3) return ""; const P = postesDuMois(L, x), n = L.filter((y) => y.entier).length, max = P[0]?.v || 1, M = x === L.at(-1) && memeJour(L), d = M ? M.v - M.avant : 0;
  return `<button class="carte mc-porte" data-k="mc-porte" data-a="aller" data-v="mes-chiffres"><span class="mc-mini" aria-hidden="true">${P.slice(0, 4).map((p) => `<i class="s${teinte(p)}" style="height:${Math.max(14, (p.v / max) * 100).toFixed(0)}%"></i>`).join("")}</span><span><b>Mes chiffres</b><small>${Math.abs(d) >= 100 ? `Au ${M.jour === 1 ? "1er" : M.jour}, ${rond(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} qu’en ${moisNom(M.cle)}` : n > 1 ? `Où va ton argent, sur ${n} mois` : `Où va ton argent en ${moisNom(x.cle)}`}</small></span>${ico("chevron-right", 20)}</button>`;
}

/** Sous la liste de « Mon mois » : la même porte, en une ligne. */
export const lienChiffres = () => (porteChiffres() ? `<button class="bandeau" data-k="ou-va" data-a="aller" data-v="mes-chiffres">${pastille("chart-column", 1, 40)}<span><b>Où va mon argent ?</b><small>Tes mois côte à côte, tes habitudes, tes endroits</small></span>${ico("chevron-right", 20)}</button>` : "");

agir({
  "mc-mois": (d) => { S.cle = d.v; S.plus = false; vibrer(); rendre(); },
  "mc-comparer": () => { S.avec = null; ouvrir("mc-comparer", feuilleCompare); },
  "parts-voir": () => { aller("mes-chiffres"); setTimeout(() => document.querySelector('[data-k="mc-parts"]')?.scrollIntoView?.({ block: "start", behavior: calme() ? "instant" : "smooth" }), 350); },
  "mc-avec": (d) => { S.avec = d.v; vibrer(); rendre(); },
  "mc-plus": () => { S.plus = !S.plus; rendre(); },
  "mc-poste": (d) => ouvrir("mc-poste", () => fichePoste(d.v)),
  "mc-devine": () => ouvrir("mc-devine", feuilleDevine),
  "mc-dire": (d, el) => {
    const x = laQuestion(); if (!x?.q || x.rep !== null) return; const juste = +d.v === x.q.bon, y = { jour: auj(), id: x.q.cle, rep: +d.v, vues: { ...jeu().vues, [x.q.cle]: juste ? 1 : 0 } }; vibrer(juste ? [12, 40, 24] : 10);
    if (enDemo()) { Object.assign(DEMO, y); rendre(); } else maj(() => { E.chemin = { ...E.chemin, devine: y }; }); if (juste) pluie(16, el);
  },
  "mc-lecon": (d) => { fermer("mc-devine"); faire("lecon", { v: d.v }); },
  "mc-jamais": () => { const r = photo(); fermer("mc-devine"); maj(() => { E.reglages.jeux = false; }); dire("C’est coupé. Tu peux la remettre dans Plus, Réglages.", { annuler: r }); },
  "mc-voir": () => { fermer("mc-devine"); if (nav.page !== "mes-chiffres") aller("mes-chiffres"); },
  "mc-moins": (d) => { S.moins = d.o; vibrer(); rendre(); },
  "mc-lignes": (d) => { maj(() => { if (E.mois[d.v]) E.courant = d.v; }); aller("arbre"); },
});
