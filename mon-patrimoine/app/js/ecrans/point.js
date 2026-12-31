// « Ton point du jour » : trente secondes, une fois par jour, puis c'est fini et le site le dit. Ce qui a changé, ce qui arrive, la devinette, une chose utile. Rien ne se perd si on ne vient pas.
import { E, maj, photo, auj, avoir, bilanDe, moisNom, moisReel, parcours } from "../etat.js";
import { change, relirePoint, passees, arrive, demain } from "../calculs/point.js";
import { racontable } from "../calculs/recit-mois.js"; import { moisLus } from "../calculs/tendances.js";
import { h, ico, eur, agir, aller, retour, rendre, nav, faire, bouton, pastille, pluriel, vibrer, dire, dateLongue } from "../ui.js";
import { pepite } from "../pepite.js";
import { bateau, gros, planche } from "./annee.js";
import { jeuxVus } from "./jeux.js";
import { pret } from "./mois.js"; import { aFaire } from "./bilan.js"; import { questionDuJour } from "./mes-chiffres.js";

const V = { i: 0, R: null }, JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], avant = () => relirePoint(E.vus.point);
const leMois = () => { const m = E.mois[moisReel()]; return m && pret(m) ? m : null; };
/** La photo d'aujourd'hui : les mêmes chiffres que « Mon mois » et « Patrimoine ». */
function photoDuJour(m) {
  const O = m.depenses.flatMap((d) => d.ops || []).filter((o) => o.montant > 0); return { d: auj(), mois: m.cle, fin: bilanDe(m).finApres, dep: O.reduce((n, o) => n + o.montant, 0), nb: O.length, total: parcours() === "patrimoine" && E.actifs.length ? avoir().net : null };
}
/** L'histoire du jour, figée à l'ouverture : un prix qui bouge pendant la lecture ne change pas la page qu'on lit. */
function histoire() {
  const m = leMois(); if (!m) return null; const ici = photoDuJour(m), p = avant(), c = change(p, ici), Q = questionDuJour(), S = arrive(m, ici.d), L = moisLus(E, ici.d);
  return { m: m.cle, ici, n: (p?.n || 0) + (p?.d === ici.d ? 0 : 1), c, passees: c ? passees(m, c.depuis, ici.d) : [], arrive: S.slice(0, 3), plus: Math.max(0, S.length - 3), question: !!Q, faire: aFaire().find((x) => x.sujet !== "charge") || null, demain: demain(m, ici.d, { raconte: racontable(L.find((x) => x.cle === m.cle)), question: !!Q?.reste }) };
}

/** En haut de « Mon mois », une fois par jour, dès le lendemain du premier mois lancé. */
export function cartePoint() {
  if (!E.parcours || !jeuxVus()) return ""; const m = leMois(), p = avant(); if (!m || p?.d === auj() || (!p && !(m.genere > 1 && new Date(m.genere).toDateString() !== new Date(`${auj()}T12:00:00`).toDateString()))) return "";
  return `<section class="carte an-carte" data-k="point"><button class="an-ouvre" data-a="point">${bateau(74)}<span><small>30 secondes</small><b>Ton point du jour</b></span>${ico("play", 22)}</button><button class="rond sobre" data-a="point-ranger" aria-label="Pas aujourd’hui">${ico("x", 18)}</button></section>`;
}

const depuis = (c) => (c.jours === 1 ? "Depuis hier" : c.jours < 7 ? `Depuis ${JOURS[new Date(`${c.depuis}T12:00:00`).getDay()]}` : `Depuis le ${dateLongue(c.depuis).replace(/ \d{4}$/, "")}`);
const quand = (n) => (n === 0 ? "aujourd’hui" : n === 1 ? "demain" : `dans ${n} jours`), noms = (L) => L.map((x) => `« ${h(x.nom)} »`).join(", ").replace(/, ([^,]*)$/, " et $1");
const rangs = (L) => `<ul class="an-bref">${L.map(([icone, a, b], i) => `<li style="--i:${i}">${pastille(icone, (i % 5) + 1, 44)}<span><b>${a}</b><small>${b}</small></span></li>`).join("")}</ul>`;
const finDit = (v) => (v < 0 ? `Il manquerait ${eur(-v)} fin ${moisNom(moisReel())}` : `${eur(v)} fin ${moisNom(moisReel())}`);
function change1(R) {
  const { c, ici } = R, T = [], C = R.passees.filter((x) => x.t === "charge"), P = R.passees.filter((x) => x.t === "revenu");
  if (c.total !== null) T.push(["landmark", eur(ici.total), Math.abs(c.total) < 100 ? "Ton patrimoine n’a pas bougé." : `Ton patrimoine : ${eur(Math.abs(c.total))} de ${c.total > 0 ? "plus" : "moins"}.`]);
  T.push(["calendar-days", finDit(ici.fin), c.fin === null ? "C’est ce qui est prévu aujourd’hui." : Math.abs(c.fin) < 100 ? "Pareil que la dernière fois : tout était prévu." : `${eur(Math.abs(c.fin))} de ${c.fin > 0 ? "plus" : "moins"} que la dernière fois.`]);
  if (c.nb !== null) T.push(c.nb > 0 && c.dep > 0 ? ["shopping-bag", eur(c.dep), `${pluriel(c.nb, "dépense notée", "dépenses notées")}.`] : ["leaf", "Aucune dépense notée", "Si tu en as fait une, note-la en deux touchers."]);
  if (P.length) T.push(["hand-coins", `${eur(P.reduce((n, x) => n + x.montant, 0))} arrivés`, `${noms(P.slice(0, 2))}.`]);
  if (C.length) T.push(["check", `${eur(C.reduce((n, x) => n + x.montant, 0))} de charges passées`, `${noms(C.slice(0, 2))}${C.length > 2 ? ` et ${pluriel(C.length - 2, "autre")}` : ""}.`]);
  return rangs(T.slice(0, 4));
}
const DEMAIN = { charge: (x) => `Demain, « ${h(x.nom)} » part : ${eur(x.montant)}.`, revenu: (x) => `Demain, « ${h(x.nom)} » arrive : ${eur(x.montant)}.`, raconte: (x) => `Demain, je te raconte ${moisNom(x.mois)}.`, question: () => "Demain, j’ai une autre question pour toi." };
function devine() {
  const x = questionDuJour(); if (!x?.q) return "<p>C’est fait pour aujourd’hui.</p>"; const { q, rep } = x, dit = rep !== null, juste = rep === q.bon;
  return `<p class="po-q">${q.q}</p><div class="po-choix" role="group" aria-label="Tes réponses">${q.choix.map((r, k) => `<button type="button" class="${!dit ? "" : k === q.bon ? "bon" : k === rep ? "non" : "autre"}" data-a="mc-dire" data-v="${k}" ${dit ? "disabled" : ""}>${dit && k === q.bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</div>${dit ? `<p role="status"><b>${juste ? "C’est ça." : "Voilà le vrai chiffre."}</b> ${q.dit}</p>` : ""}`;
}
const PAGE = {
  debut: (R) => (R.c ? { mot: depuis(R.c), titre: "", corps: change1(R), suite: "La suite" } : { mot: "Ton point du jour", titre: "", corps: `${gros(R.ici.fin)}<p>${R.ici.fin < 0 ? `C’est ce qui manquerait fin ${moisNom(R.m)}. On regarde ensemble, sans stress.` : `C’est ce qu’il te resterait fin ${moisNom(R.m)}.`} La prochaine fois, je te dirai ce qui a changé.</p>`, suite: "La suite" }),
  arrive: (R) => ({ mot: "Cette semaine", titre: "", corps: `${rangs(R.arrive.map((x) => [x.t === "charge" ? "repeat" : "hand-coins", h(x.nom), `${eur(x.montant)}, ${x.t === "charge" ? "part" : "arrive"} ${quand(x.dans)}`]))}${R.plus ? `<small>Et ${pluriel(R.plus, "autre ligne", "autres lignes")} dans « Mon mois ».</small>` : ""}<p>C’est déjà compté dans ta fin de mois.</p>` }),
  devine: () => { const x = questionDuJour(); return { mot: "La devinette du jour", titre: "", corps: devine(), suite: x?.q && x.rep === null ? "Passer" : "La suite" }; },
  fin: (R) => { const x = R.faire, presse = x?.ton === "alerte"; return { mot: presse ? "Avant de refermer" : "C’est tout pour aujourd’hui", titre: presse ? "" : "Tu peux refermer", corps: `${x ? `<button class="po-geste" data-a="point-faire" data-v="${h(x.id)}"><small>${presse ? "Une chose à voir" : "Si tu as une minute"}</small><b>${h(x.titre)}</b><span>${h(x.texte)}</span></button>` : "<p>Rien à faire. Tout est en ordre.</p>"}${R.demain ? `<p>${DEMAIN[R.demain.id](R.demain)}</p>` : ""}${R.n > 1 ? `<small>Ton ${R.n}e point du jour. Si tu sautes un jour, rien ne se perd.</small>` : ""}`, suite: "Terminer" }; },
};
const pages = (R) => ["debut", ...(R.arrive.length ? ["arrive"] : []), ...(R.question ? ["devine"] : []), "fin"];

export function tonPoint() {
  const R = (V.R ??= histoire()); if (!R) return `<section class="page-annee vide"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>Ton point du jour</h1><p>Lance d’abord ton mois : je te dirai ensuite, chaque jour, ce qui a changé.</p>${bouton("Voir mon mois", "point-fermer", { icone: "calendar-days" })}</div></section>`;
  const ids = pages(R), i = Math.min(V.i, ids.length - 1); return planche({ nom: "Ton point du jour", a: "point", ids, i, c: PAGE[ids[i]](R) });
}
const vu = (compte = true) => { const m = leMois(), p = avant(); if (!m) return; const ici = V.R?.ici.d === auj() ? V.R.ici : photoDuJour(m); if (p?.d !== ici.d) maj(() => { E.vus.point = { ...ici, n: (p?.n || 0) + (compte ? 1 : 0) }; }); };
const dehors = () => { V.i = 0; V.R = null; if (nav.pile.length) retour(); else aller("mois", {}, { racine: true }); };
const tourner = (n) => { V.i = n; rendre(); globalThis.scrollTo?.(0, 0); document.querySelector(".an-corps h1")?.focus?.({ preventScroll: true }); };
agir({
  point: () => { V.i = 0; V.R = null; vibrer(12); aller("point"); },
  "point-suite": () => { if (!V.R) return dehors(); const n = pages(V.R).length; if (V.i >= n - 1) { vu(); return dehors(); } vibrer(8); if (!V.i) vu(); tourner(V.i + 1); if (V.i === n - 1) { vu(); vibrer([12, 40, 24]); } },
  "point-avant": () => { vibrer(8); tourner(Math.max(0, V.i - 1)); }, "point-fermer": () => { vu(false); dehors(); },
  "point-faire": (d, el) => { vu(); V.i = 0; V.R = null; if (nav.pile.length) nav.pile.pop(); nav.page = "mois"; faire("bl-faire", { v: d.v }, el); },
  "point-ranger": () => { const r = photo(); vibrer(8); V.R = null; vu(false); dire("À demain. Tu le retrouves dans la loupe.", { annuler: r }); },
});
