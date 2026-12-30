// « Mes chiffres » : ce que l'argent noté raconte, en images. Un mois à la fois en haut, tous les mois ensuite. Les calculs sont dans calculs/tendances.js.
// Un chiffre inconnu ne s'affiche pas, un écart ne se juge pas, et rien ici ne parle de placement au niveau facile.
import { E, auj, maj, moisNom, deMois, parcours } from "../etat.js";
import { moisLus, surCent, memeJour, postesDuMois, histoirePoste, plusGros, habitudes, enUnAn, joursDevant } from "../calculs/tendances.js";
import { devinettes } from "../calculs/devinettes.js";
import { comptesDuJour } from "../calculs/possede.js";
import { somme, repartir } from "../calculs/budget.js";
import { h, ico, eur, agir, aller, bouton, barre, feuille, fermer, nav, ouvrir, rendre, pastille, pluie, pluriel, segments, vibrer, dateCourte } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { cols } from "../grand.js";
import { court } from "./graphes.js";

const S = { cle: null, plus: false, moins: "10" }, MAX = 6, BARRES = 12;
const maj1 = (s) => s[0].toUpperCase() + s.slice(1), epargne = () => parcours() !== "budget", rond = (v) => eur(v, { rond: true }), JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const bref = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5) - 1, 1).toLocaleDateString("fr-FR", { month: "short" });
const TEINTES = { "shopping-cart": 1, utensils: 7, fuel: 4, "train-front": 3, "heart-pulse": 5, baby: 6, ticket: 2, sofa: 4, shirt: 5, gift: 7, "paw-print": 6, plane: 3 }, teinte = (p) => TEINTES[p.icone] ?? 1 + ([...p.cle].reduce((t, c) => t + c.charCodeAt(0), 0) % 7);

/** Le mois montré : celui qu'on a choisi, sinon le mois en cours dès qu'il parle, sinon le dernier qui parle. */
const leMois = (L) => L.find((x) => x.cle === S.cle) || (L.at(-1)?.achats.length >= 3 ? L.at(-1) : [...L].reverse().find((x) => x.entier)) || L.at(-1);

// --- cent pièces : où va l'argent qui entre ---
const PARTS = [["charges", "Charges fixes"], ["depenses", "Dépenses"], ["cote", "Mis de côté"], ["reste", "Il reste"]];
/** Sans revenus sûrs, les cent pièces racontent les dépenses seules : les trois plus gros postes, et le reste. */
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
  <div class="mc-leg">${P.map(([k, t, n]) => `<span><i class="${k}"></i>${t}<b>${n} €</b></span>`).join("")}</div>${c.trop ? `<p>Il sort ${plein > 100 ? plein : 100 + c.trop} € pour 100 € qui entrent. Ça arrive, un mois chargé.</p>` : x.encours ? "<p>Avec ce qui est encore prévu d’ici la fin du mois.</p>" : ""}</div>`;
}

// --- mois après mois ---
function moisApresMois(L, x) {
  const V = L.filter((y) => y.entier).slice(-BARRES); if (V.length < 2) return "";
  // Un relevé dit les dépenses, pas toutes les charges ni tous les revenus : avec un seul mois comme ça, on ne compare que les dépenses.
  const tout = V.every((y) => y.complet), max = Math.max(...V.map((y) => Math.max((tout ? y.charges : 0) + (y.encours ? Math.max(y.prevu, y.depenses) : y.depenses), tout ? y.entre : 0)), 1), H = (v) => `${Math.max(0, (v / max) * 100).toFixed(1)}%`;
  return `<section data-k="mc-mois"><div class="titre-bloc"><h2>${tout ? "Mois après mois" : "Tes dépenses, mois après mois"}</h2><span>Touche une barre</span></div><div class="carte mc-carte"><div class="mc-barres" style="--n:${V.length}">${V.map((y) => `<button class="${y.cle === x.cle ? "on" : ""}" data-a="mc-mois" data-v="${y.cle}" aria-pressed="${y.cle === x.cle}" aria-label="${maj1(moisNom(y.cle))} : ${rond((tout ? y.charges : 0) + y.depenses)} ${tout ? "sortis" : "de dépenses"}"><span>${tout && y.entre ? `<em style="bottom:${H(y.entre)}"></em>` : ""}${y.encours && y.prevu > y.depenses ? `<i class="prevu" style="height:${H(y.prevu - y.depenses)}"></i>` : ""}<i class="depenses" style="height:${H(y.depenses)}"></i>${tout ? `<i class="charges" style="height:${H(y.charges)}"></i>` : ""}</span><small>${bref(y.cle)}</small></button>`).join("")}</div>
  ${tout ? `<div class="mc-leg clair"><span><i class="charges"></i>Charges</span><span><i class="depenses"></i>Dépenses</span><span><i class="entre"></i>Ce qui est entré</span></div>` : ""}
  <p class="mc-dit"><b>${maj1(moisNom(x.cle, { annee: true }))}</b> : ${tout && x.entre ? `${eur(x.entre)} de rentrées, ` : ""}${tout ? `${eur(x.charges)} de charges et ` : ""}${eur(x.depenses)} de dépenses${x.encours ? " notées" : ""}${x.lu ? ", d’après tes relevés" : ""}.</p></div></section>`;
}

// --- où va l'argent, poste par poste ---
function lesPostes(L, x) {
  const P = postesDuMois(L, x); if (!P.length) return ""; const max = P[0].v, V = S.plus ? P : P.slice(0, MAX);
  const dit = (p) => (p.d !== null && Math.abs(p.d) >= 100 ? `${rond(Math.abs(p.d))} de ${p.d > 0 ? "plus" : "moins"} que d’habitude` : p.d !== null ? "comme d’habitude" : p.moyenne !== null ? `${rond(p.moyenne)} ${p.sur > 1 ? "d’habitude" : "le mois d’avant"}` : p.n ? pluriel(p.n, "achat") : "");
  return `<section data-k="mc-postes"><div class="titre-bloc"><h2>Où va ton argent</h2><span>${eur(x.depenses)} notés</span></div><div class="mc-postes">${V.map((p) => `<button data-k="p-${h(p.cle)}" data-a="mc-poste" data-v="${h(p.cle)}">${pastille(p.icone || "tag", teinte(p), 42)}<span><span class="mc-l"><b>${h(p.nom)}</b><em>${eur(p.v)}</em></span>${barre((p.v / max) * 100)}<small>${dit(p)}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div>${P.length > MAX ? `<button class="lien" data-a="mc-plus">${S.plus ? "Voir moins" : `Voir les ${P.length - MAX} autres`}</button>` : ""}</section>`;
}
/** La fiche d'un poste : ses mois côte à côte, ce que ça fait en un an, et un petit « et si ». */
function fichePoste(cle) {
  const L = moisLus(E, auj()), x = leMois(L), p = x?.postes.find((q) => q.cle === cle) || L.flatMap((y) => y.postes).find((q) => q.cle === cle); if (!p) return feuille("Mes chiffres", "<p>Ce poste n’existe plus.</p>");
  const T = histoirePoste(L, cle).slice(-BARRES), max = Math.max(...T.map((t) => t.v), 1), an = enUnAn(L).find((q) => q.cle === cle), A = x.achats.filter((a) => a.poste === p.nom).sort((a, b) => b.v - a.v), base = an?.mois ?? (x.encours ? null : p.v), moins = base ? Math.round((base * +S.moins) / 100) : 0;
  return feuille(h(p.nom), `${T.length > 1 ? `<div class="mc-barres seul" style="--n:${T.length}">${T.map((t) => `<div class="${t.cle === x.cle ? "on" : ""}"><b>${t.v ? court(t.v / 100) : "0"}</b><span><i class="depenses${t.encours ? " prevu" : ""}" style="height:${((t.v / max) * 100).toFixed(1)}%"></i></span><small>${bref(t.cle)}</small></div>`).join("")}</div>` : ""}
  <div class="mc-tuiles">${an ? tuile("calendar-days", "Par mois, en moyenne", rond(an.mois), `sur ${pluriel(an.sur, "mois fini", "mois finis")}`) + tuile("trending-up", "En un an, à ce rythme", rond(an.an), "12 fois ta moyenne") : ""}${A.length ? tuile("shopping-bag", `En ${moisNom(x.cle)}`, pluriel(A.length, "achat"), `${eur(Math.round(somme(A, (a) => a.v) / A.length))} en moyenne`) + tuile("arrow-up", "Le plus gros", eur(A[0].v), A[0].nom !== p.nom ? h(A[0].nom) : A[0].date ? `le ${dateCourte(A[0].date)}` : "") : ""}</div>
  ${base ? `<div class="carte mc-si"><b>Et si tu en dépensais un peu moins ?</b>${segments("mc-moins", [["10", "−10 %"], ["20", "−20 %"], ["30", "−30 %"]], S.moins, { nom: "Combien de moins" })}<p>Il te resterait <b>${rond(moins)}</b> de plus par mois, soit <b>${rond(moins * 12)}</b> en un an.</p><small>C’est juste pour voir. Rien ne change dans ton mois.</small></div>` : ""}${bouton("Voir ces lignes", "mc-lignes", { cl: "creux", icone: "list-tree", d: { v: x.cle } })}`, { sous: `Tes dépenses ${deMois(x.cle)} et d’avant` });
}

// --- les petites tuiles ---
const tuile = (icone, nom, v, dit) => `<div class="mc-tuile">${ico(icone, 20)}<small>${nom}</small><b>${v}</b><span>${dit}</span></div>`;
function lesHabitudes(L, x) {
  const H = habitudes([x]), T = habitudes(L.slice(-3)), M = memeJour(L), devant = joursDevant(L, somme(comptesDuJour(E, auj()), (c) => c.solde)), C = [];
  if (H) { if (H.sans) C.push(tuile("leaf", "Sans rien dépenser", pluriel(H.sans, "jour"), `sur ${H.jours}, d’après ${H.lu ? "ton relevé" : "ce que tu as noté"}`)); C.push(tuile("shopping-bag", "Un achat, en moyenne", eur(H.moyen), `${H.n} achats notés`), tuile("sun", "Par jour", eur(H.parJour), "sans tes charges fixes")); }
  if (devant?.jours > 31 && x === L.at(-1)) C.push(tuile("life-buoy", "Devant toi", pluriel(devant.jours, "jour"), `ce que tes comptes peuvent tenir, à ${rond(devant.jour)} par jour tout compris`));
  if (M && x === L.at(-1)) C.push(tuile("calendar-days", `Au ${M.jour === 1 ? "1er" : M.jour} du mois`, eur(M.v), `${eur(M.avant)} au même jour en ${moisNom(M.cle)}`));
  if (!C.length) return "";
  const max = T?.semaine ? Math.max(...T.semaine.map((s) => s.v), 1) : 0;
  return `<section data-k="mc-hab"><div class="titre-bloc"><h2>Tes habitudes</h2><span>${maj1(moisNom(x.cle))}</span></div><div class="mc-tuiles">${C.join("")}</div>${T?.semaine ? `<div class="carte mc-carte"><p class="mc-dit"><b>Ton jour à dépenses : le ${JOURS[T.top]}</b></p><div class="mc-semaine">${T.semaine.map((s, i) => `<span class="${i === T.top ? "top" : ""}"><i style="height:${Math.max(3, (s.v / max) * 100).toFixed(1)}%"></i><small>${JOURS[i][0].toUpperCase()}</small></span>`).join("")}</div><small class="mc-note">${T.n} achats notés sur ${pluriel(Math.min(3, L.length), "mois", "mois")}.${T.lu ? " Les banques datent souvent les achats du week-end au lundi." : ""}</small></div>` : ""}</section>`;
}
function lesGros(x) {
  const G = plusGros(x).filter((a) => a.v >= 1000); if (G.length < 3) return "";
  return `<section data-k="mc-gros"><div class="titre-bloc"><h2>Tes plus gros achats</h2><span>${maj1(moisNom(x.cle))}</span></div><ol class="mc-gros">${G.map((a) => `<li>${pastille(a.icone || "tag", teinte({ icone: a.icone, cle: a.poste }), 38)}<span><b>${h(a.nom)}</b><small>${[a.nom !== a.poste ? h(a.poste) : "", a.date ? dateCourte(a.date) : ""].filter(Boolean).join(", ")}</small></span><em>${eur(a.v)}</em></li>`).join("")}</ol></section>`;
}
function unAn(L) {
  const U = enUnAn(L).slice(0, 3); if (!U.length) return "";
  return `<section data-k="mc-an"><div class="titre-bloc"><h2>En un an, à ce rythme</h2></div><div class="mc-an">${U.map((u) => `<button data-a="mc-poste" data-v="${h(u.cle)}">${pastille(u.icone || "tag", teinte(u), 40)}<b>${rond(u.an)}</b><small>${h(u.nom)}</small></button>`).join("")}</div><p class="mc-note">Ta moyenne ${U[0].sur > 1 ? `sur ${U[0].sur} mois finis` : "d’un seul mois fini"}, multipliée par 12.</p></section>`;
}

// --- « Devine tes chiffres » : trois questions par jour, dans une feuille qui cache la page. Aucun point, aucune perte : c'est pour se connaître. ---
const D = { jour: "", rep: [] };
function lesQuestions() {
  const jour = auj(); if (D.jour !== jour) Object.assign(D, { jour, rep: [] });
  return devinettes(moisLus(E, jour), jour, { eur, pluriel, nomMois: moisNom, jours: JOURS, h });
}
const justes = (Q) => Q.filter((q, i) => D.rep[i] === q.bon).length;
export function carteDevine() {
  const Q = lesQuestions(); if (!Q.length) return ""; const n = D.rep.length, fini = n >= Q.length && D.rep.at(-1) !== undefined;
  return `<button class="carte ap-carte mc-devine" data-k="mc-devine" data-a="mc-devine">${pepite({ t: 50, humeur: fini ? "fete" : "pense" })}<span><b>Devine tes chiffres</b><small>${fini ? `${justes(Q) ? `${justes(Q)} sur ${Q.length} aujourd’hui` : "C’est fait pour aujourd’hui"}. Reviens demain.` : `${pluriel(Q.length, "question")} sur ton argent à toi`}</small></span>${ico("chevron-right", 20)}</button>`;
}
function feuilleDevine() {
  const Q = lesQuestions(), i = Math.min(D.vue || 0, Q.length), q = Q[i]; if (!Q.length) return feuille("Devine tes chiffres", "<p>Note encore quelques dépenses, et je te prépare des questions.</p>");
  if (!q) { const n = justes(Q); return feuille("Devine tes chiffres", `<div class="ap-fete">${pepite({ t: 120, humeur: "fete" })}<h3>${n ? `${n} sur ${Q.length}` : "Bien essayé"}</h3><p>${n === Q.length ? "Tu connais ton argent par cœur." : "Maintenant, tu les connais. C’est ça qui compte."}</p><p class="doux">Demain, j’en aurai d’autres.</p></div>`, { pied: bouton("Voir mes chiffres", "mc-voir") }); }
  const dit = D.rep[i], juste = dit === q.bon;
  return feuille("Devine tes chiffres", `<div class="lecon">${parle(q.q, { humeur: dit === undefined ? "pense" : juste ? "fete" : "clin" })}<fieldset class="le-q"><legend class="lecteur">${q.q}</legend>${q.choix.map((r, k) => `<button type="button" class="le-r ${dit === undefined ? "" : k === q.bon ? "bon" : k === dit ? "non" : "autre"}" data-a="mc-dire" data-v="${k}" ${dit === undefined ? "" : "disabled"}>${dit !== undefined && k === q.bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</fieldset>
  ${dit === undefined ? "" : `<div class="le-suite" role="status"><p><b>${juste ? "C’est ça." : "Pas tout à fait."}</b> ${q.dit}</p></div>`}</div>`, { sous: `Question ${i + 1} sur ${Q.length}`, pied: dit === undefined ? "" : bouton(i + 1 < Q.length ? "Question suivante" : "Voir mon score", "mc-suivante") });
}

/** La page. */
export function mesChiffres() {
  const L = moisLus(E, auj()), x = leMois(L);
  if (!x || !x.achats.length) return `<section class="page-mes-chiffres"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>Mes chiffres</h1><p>Note tes dépenses, ou fais lire un relevé. Dès les premières lignes, je te montre où va ton argent.</p>${bouton("Noter une dépense", "op-neuve", { icone: "plus" })}</div></section>`;
  const i = L.indexOf(x), saut = (y, ic, t) => `<button class="rond" ${y ? `data-a="mc-mois" data-v="${y.cle}"` : "disabled"} aria-label="${t}">${ico(ic, 20)}</button>`, cent = centPieces(x);
  return `<section class="page-mes-chiffres"><div class="bande mc-haut"><h1>Mes chiffres</h1>${L.length > 1 ? `<div class="mc-choix">${saut(L[i - 1], "chevron-left", "Mois d’avant")}<b>${maj1(moisNom(x.cle, { annee: true }))}</b>${saut(L[i + 1], "chevron-right", "Mois d’après")}</div>` : ""}
  ${cent || `<div class="mc-cent"><h2>${eur(x.depenses)}</h2><p>de dépenses notées en ${moisNom(x.cle)}${x.entier ? "" : ", un mois commencé en route"}.</p></div>`}</div>
  ${cols(carteDevine() + lesPostes(L, x) + moisApresMois(L, x), lesHabitudes(L, x) + lesGros(x) + unAn(L))}</section>`;
}
/** La porte, dans « Bilan ». Rien tant qu'il n'y a pas assez de lignes pour raconter quelque chose. */
export function porteChiffres() {
  const L = moisLus(E, auj()), x = leMois(L); if (!x || x.achats.length < 3) return ""; const P = postesDuMois(L, x), n = L.filter((y) => y.entier).length, max = P[0]?.v || 1;
  return `<button class="carte mc-porte" data-k="mc-porte" data-a="aller" data-v="mes-chiffres"><span class="mc-mini" aria-hidden="true">${P.slice(0, 4).map((p) => `<i class="s${teinte(p)}" style="height:${Math.max(14, (p.v / max) * 100).toFixed(0)}%"></i>`).join("")}</span><span><b>Mes chiffres</b><small>${n > 1 ? `Où va ton argent, sur ${n} mois` : `Où va ton argent en ${moisNom(x.cle)}`}</small></span>${ico("chevron-right", 20)}</button>`;
}

agir({
  "mc-mois": (d) => { S.cle = d.v; S.plus = false; vibrer(); rendre(); },
  "mc-plus": () => { S.plus = !S.plus; rendre(); },
  "mc-poste": (d) => ouvrir("mc-poste", () => fichePoste(d.v)),
  "mc-devine": () => { const Q = lesQuestions(); D.vue = Math.min(D.rep.length, Q.length); ouvrir("mc-devine", feuilleDevine); },
  "mc-dire": (d, el) => { const q = lesQuestions()[D.vue]; if (!q || D.rep[D.vue] !== undefined) return; D.rep[D.vue] = +d.v; const juste = +d.v === q.bon; vibrer(juste ? [12, 40, 24] : 10); rendre(); if (juste) pluie(16, el); },
  "mc-suivante": () => { D.vue++; rendre(); if (D.vue >= lesQuestions().length && justes(lesQuestions()) === D.vue) pluie(30); },
  "mc-voir": () => { fermer("mc-devine"); if (nav.page !== "mes-chiffres") aller("mes-chiffres"); },
  "mc-moins": (d) => { S.moins = d.o; vibrer(); rendre(); },
  "mc-lignes": (d) => { maj(() => { if (E.mois[d.v]) E.courant = d.v; }); aller("arbre"); },
});
