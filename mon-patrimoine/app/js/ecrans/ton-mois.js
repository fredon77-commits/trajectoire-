// « Ton mois raconté » : le mois qui vient de finir, en quelques pages animées. Proposé du 1er au 7, puis gardé dans « Mes chiffres ». Le calcul est dans calculs/recit-mois.js, le décor dans annee.js.
import { E, maj, photo, auj, moisNom, moisReel } from "../etat.js";
import { moisLus } from "../calculs/tendances.js";
import { decaler } from "../calculs/budget.js";
import { recit, racontable, dernierRacontable } from "../calculs/recit-mois.js";
import { h, ico, eur, agir, aller, retour, rendre, nav, bouton, pastille, pluriel, vibrer, pluie, dire, dateLongue } from "../ui.js";
import { pepite } from "../pepite.js";
import { bateau, gros, planche } from "./annee.js";
import { jeuxVus } from "./jeux.js";
import { selon } from "../sans-ia.js";

const V = { cle: null, i: 0 }, maj1 = (s) => s[0].toUpperCase() + s.slice(1), rond = (v) => eur(v, { rond: true }), lus = () => moisLus(E, auj());
const JUSQUAU = 7;
/** Le dernier mois fini, s'il a de quoi se raconter. */
export const moisARaconter = () => dernierRacontable(lus())?.cle || null;

/** En haut de « Mon mois », du 1er au 7, tant que la personne ne l'a ni regardé ni rangé. Jamais en même temps que l'année racontée. */
export function carteTonMois() {
  if (!E.parcours || !jeuxVus() || +auj().slice(8) > JUSQUAU) return ""; const cle = decaler(moisReel(), -1); if (E.vus.moisRaconte === cle || moisARaconter() !== cle) return "";
  return `<section class="carte an-carte" data-k="ton-mois"><button class="an-ouvre" data-a="ton-mois" data-v="${cle}">${bateau(74)}<span><small>${selon("Pépite te le raconte", "À regarder")}</small><b>${maj1(moisNom(cle))} en 30 secondes</b></span>${ico("play", 22)}</button><button class="rond sobre" data-a="ton-mois-ranger" aria-label="Ranger">${ico("x", 18)}</button></section>`;
}
/** Dans « Mes chiffres » : le mois affiché quand il se raconte, sinon le dernier qui se raconte. */
export const lienTonMois = (L, x0) => { const x = racontable(x0) ? x0 : dernierRacontable(L); return x && jeuxVus() ? `<button class="bandeau" data-k="raconte" data-a="ton-mois" data-v="${x.cle}">${pastille("sailboat", 3, 40)}<span><b>Raconte-moi ${moisNom(x.cle)}</b><small>${x === x0 ? "Ton mois" : "Ton dernier mois fini,"} en 30 secondes</small></span>${ico("play", 18)}</button>` : ""; };

const PAGE = {
  debut: (R) => ({ mot: "Ton mois raconté", titre: maj1(moisNom(R.cle)), corps: `<p><b>${R.n} dépenses</b>${R.jours > 1 ? `, sur ${R.jours} jours` : ""}. ${eur(R.total)} en tout, hors charges fixes. Je te raconte ?</p>`, suite: "Embarquer" }),
  poids: (R) => { const max = R.poids[0].v, p = R.poids[0]; return { mot: "Ce qui a compté le plus", titre: "", corps: `<div class="tm-poids">${R.poids.map((y, i) => `<div style="--i:${i}"><span><b>${h(y.nom)}</b><em>${eur(y.v)}</em></span><i><u style="width:${Math.max(4, Math.round((y.v / max) * 100))}%"></u></i></div>`).join("")}</div><p>« ${h(p.nom)} », c’est ${R.part} € sur 100 € dépensés${p.d !== null && Math.abs(p.d) >= 1000 ? `, ${rond(Math.abs(p.d))} de ${p.d > 0 ? "plus" : "moins"} ${p.sur > 1 ? "que d’habitude" : "que le mois d’avant"}` : ""}.</p>` }; },
  visee: ({ visee: x }) => (x.sorte === "bien" ? { mot: x.juste ? "Visé juste" : "Ta meilleure visée", titre: "", corps: `${gros(x.v)}<p>« ${h(x.nom)} » : ${eur(x.prevu)} prévus, ${eur(x.v)} dépensés.${x.juste ? " Pile dessus." : ""}</p>${x.sur > 1 ? `<small>${x.tenus === x.sur ? `Tes ${x.sur} catégories sont restées dans ce que tu avais prévu.` : `${pluriel(x.tenus, "catégorie")} sur ${x.sur} ${x.tenus > 1 ? "sont restées" : "est restée"} dans ce que tu avais prévu.`}</small>` : ""}`, humeur: "fete" }
    : { mot: "Un mois plus cher que prévu", titre: "", corps: `${gros(x.plus)}<p>de plus que ce que tu avais prévu. Ça arrive à tout le monde. Le mois prochain, on prévoit un peu plus large.</p>` }),
  bref: (R) => ({ mot: "Et aussi", titre: "", corps: `<ul class="an-bref">${R.bref.map((y, i) => { const [icone, a, b] = BREF[y.id](y); return `<li style="--i:${i}">${pastille(icone, i + 1, 44)}<span><b>${a}</b><small>${b}</small></span></li>`; }).join("")}</ul>` }),
  fin: (R) => { const pret = !!E.mois[decaler(R.cle, 1)]?.genere, n = moisNom(decaler(R.cle, 1)); return { mot: "Et maintenant", titre: `Cap sur ${n}`, corps: `<p>${pret ? "Ton mois est déjà lancé. Continue, à ton rythme." : R.cle === decaler(moisReel(), -1) ? `On prépare ${n} ? Je reprends tes lignes, tu mets ton solde.` : "Tu peux relire les autres mois dans « Mes chiffres »."}</p><p class="an-slogan">Va loin sans ramer.</p>`, suite: "Terminer" }; },
};
const BREF = {
  jour: (y) => ["sun", `${eur(y.v)} par jour`, "en moyenne, hors charges fixes"], achat: (y) => ["shopping-bag", `${eur(y.v)} l’achat`, "en moyenne"],
  sans: (y) => ["leaf", pluriel(y.n, "jour"), y.lu ? `sans paiement à la banque, sur ${y.sur}` : `sans dépense notée, sur ${y.sur}`], gros: (y) => ["arrow-up", eur(y.v), `ton plus gros achat, « ${h(y.nom)} »${y.date ? `, le ${dateLongue(y.date).replace(/ \d{4}$/, "")}` : ""}`],
};
const pages = (R) => ["debut", "poids", ...(R.visee ? ["visee"] : []), ...(R.bref.length > 1 ? ["bref"] : []), "fin"];

export function tonMois() {
  const cle = V.cle || moisARaconter(), R = cle && recit(lus(), cle); if (!R) return `<section class="page-annee vide"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>Ton mois raconté</h1><p>Il me faut un mois fini, avec au moins huit dépenses notées.</p>${bouton("Voir mon mois", "ton-mois-fermer", { icone: "calendar-days" })}</div></section>`;
  const ids = pages(R), i = Math.min(V.i, ids.length - 1); return planche({ nom: `${maj1(moisNom(cle))} raconté`, a: "ton-mois", ids, i, c: PAGE[ids[i]](R) });
}

const vu = () => { const cle = V.cle || moisARaconter(); if (cle === decaler(moisReel(), -1) && E.vus.moisRaconte !== cle) maj(() => { E.vus.moisRaconte = cle; }); }, dehors = () => { V.i = 0; if (nav.pile.length) retour(); else aller("mois", {}, { racine: true }); };
const tourner = (n) => { V.i = n; rendre(); globalThis.scrollTo?.(0, 0); document.querySelector(".an-corps h1")?.focus?.({ preventScroll: true }); };
agir({
  "ton-mois": (d) => { V.cle = d?.v || moisARaconter(); V.i = 0; vibrer(12); aller("ton-mois"); },
  "ton-mois-suite": () => { const R = recit(lus(), V.cle || moisARaconter()); if (!R) return dehors(); const n = pages(R).length; if (V.i >= n - 1) { vu(); return dehors(); } vibrer(8); tourner(V.i + 1); if (V.i === n - 1) { vu(); vibrer([12, 40, 24]); setTimeout(() => pluie(24), 250); } },
  "ton-mois-avant": () => { vibrer(8); tourner(Math.max(0, V.i - 1)); }, "ton-mois-fermer": () => { vu(); dehors(); },
  "ton-mois-ranger": () => { const r = photo(); vibrer(8); maj(() => { E.vus.moisRaconte = decaler(moisReel(), -1); }); dire("Rangé. Tu le retrouves dans « Mes chiffres ».", { annuler: r }); },
});
