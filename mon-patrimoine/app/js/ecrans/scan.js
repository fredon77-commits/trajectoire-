// Le scan : il vérifie la page ouverte, un mois, le patrimoine, les frais ou tout le site, dit ce qui ne colle pas, et corrige seulement ce que la personne valide.
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine, bilanDe, moisNom, moisReel, soldesDuJourDe, deMois } from "../etat.js";
import { corriger, scannerMois, scannerPatrimoine } from "../calculs/scan.js";
import { scannerFrais } from "../calculs/frais.js";
import { oublier } from "../calculs/baguette.js";
import { synthese } from "../calculs/patrimoine.js";
import * as Catalogue from "../services/catalogue.js";
import { garder } from "../services/versions.js";
import { catalogue, avant } from "./baguette.js";
import { moyennes, tableau } from "./frais.js";
import { h, ico, eur, pct, agir, bouton, aller, rendre, nav, dire, faire, vibrer, pluie, pluriel, inter, calme, dateCourte } from "../ui.js";
import { parle } from "../pepite.js";

const S = {}, remettre = (ou = "mois") => Object.assign(S, { ou, etape: "scan", non: new Set(), dits: new Map(), voir: new Set() }); remettre();
const patrimoine = () => parcours() === "patrimoine", total = () => synthese(E.actifs).net, grand = (t) => t[0].toUpperCase() + t.slice(1), deux = (x) => pct(x, { d: 2 });
// Ce qu'on peut scanner. « Tout le site » n'a de sens que s'il y a plus d'une chose à regarder.
const lesMois = () => Object.keys(E.mois).sort().reverse(), choixDe = () => (patrimoine() ? ["mois", "patrimoine", "frais", "tout"] : lesMois().length > 1 ? ["mois", "tout"] : ["mois"]), admis = (v) => (choixDe().includes(v) ? v : "mois");
const ici = (page) => admis({ patrimoine: "patrimoine", rangement: "patrimoine", dca: "patrimoine", simuler: "patrimoine", actif: "patrimoine", portefeuille: "patrimoine", frais: "frais", bilan: "tout", plus: "tout" }[page] || "mois");
/** Une partie du site, relue : { src, nom, cle, vus, L, points }. Chaque trouvaille porte k, unique dans tout le site. */
const PARTIES = {
  mois: (cle) => ({ nom: grand(moisNom(cle)), ...scannerMois(E, E.mois[cle], { jour: auj(), bilan: E.mois[cle]?.genere ? bilanDe(E.mois[cle]) : null, soldes: E.mois[cle]?.genere && cle === moisReel() ? soldesDuJourDe(E.mois[cle]) : null, eur }) }),
  patrimoine: () => ({ nom: "Patrimoine", ...scannerPatrimoine(E, { jour: auj(), catalogue, total: total(), eur }) }),
  frais: () => ({ nom: "Frais", ...scannerFrais(E, tableau(), { jour: auj(), vu: (cle) => !!E.vus?.baguette?.[cle], dit: deux }) }),
};
// Relire un mois prend du temps sur un téléphone : tant que rien n'a changé, on garde ce qui a été trouvé.
const memo = { etat: "", P: new Map() }, neuf = () => { const e = JSON.stringify([auj(), E]); if (e !== memo.etat) { memo.etat = e; memo.P.clear(); } };
const partie = (ou, cle = M().cle) => { const src = ou === "mois" ? `mois:${cle}` : ou; if (!memo.P.has(src)) memo.P.set(src, relire(ou, cle, src)); return memo.P.get(src); };
const relire = (ou, cle, src) => { const P = PARTIES[ou](cle); return { ...P, src, ou, cle, L: P.L.map((t) => ({ choix: null, montant: 0, ...t, k: `${src}|${t.cle}`, ou, mois: cle })) }; };
const morceaux = (ou) => (ou === "tout" ? [...lesMois().map((c) => ["mois", c]), ...(patrimoine() ? [["patrimoine"], ["frais"]] : [])] : [[ou]]), parties = (ou) => { neuf(); return morceaux(ou).map((x) => partie(...x)); };
const quoi = (ou) => ({ patrimoine: "ton patrimoine", frais: "tes frais", tout: "tout le site" })[ou] || `ton mois ${deMois(M().cle)}`, pretes = (L) => L.filter((t) => !t.action && (t.choix ? S.dits.has(t.k) : !S.non.has(t.k))), choisies = (L) => pretes(L).map((t) => ({ t, v: t.choix ? S.dits.get(t.k) : null }));
const OPT = () => ({ id, jour: auj(), epargne: parcours() !== "budget", catalogue });
/** Corrige, partie par partie. Rend { n, soldes }. */
const reparer = (X, C) => { let n = 0, soldes = false; const G = new Map(); for (const c of C) { const k = `${c.t.ou}|${c.t.mois}`; (G.get(k) ?? G.set(k, []).get(k)).push(c); } for (const L of G.values()) { const r = corriger(X, L[0].t.ou, L[0].t.mois, L, OPT()); n += r.n; if (r.soldes && L[0].t.mois === M().cle) soldes = true; } return { n, soldes }; };

/** Le bouton, en haut, à gauche de la baguette : un cadre de scan, bleu et brillant. Il vérifie la page où l'on est, puis laisse choisir le reste. */
export const boutonScan = (page) => { if (!M()) return ""; const v = ici(page); return `<button class="rond nu h-scan" data-k="scan" data-a="scan" data-v="${v}" aria-label="Scan : vérifier ${{ patrimoine: "mon patrimoine", frais: "mes frais", tout: "tout le site" }[v] || "mon mois"}">${ico("scan-line", 22)}<i class="h-mot" aria-hidden="true">Vérifier</i></button>`; };

export function scan() {
  if (!M()) return `<section class="page-scan"><h1>Scan</h1>${parle("Commence ton mois, et je pourrai tout vérifier.")}${bouton("Commencer", "aller", { d: { v: "mois", racine: 1 } })}</section>`; S.ou = admis(nav.p.v);
  return `<section class="page-scan" data-k="scan-${S.etape}-${S.ou}">${S.etape === "scan" ? passage() : resultat()}</section>`;
}
const passage = () => { const C = morceaux(S.ou), N = C.length > 1 ? C.slice(0, 7).map(([ou, c]) => (c ? grand(moisNom(c)) : NOMS[ou])) : parties(S.ou)[0].points.map((p) => p.nom); return `<h1 class="lecteur">Scan</h1><div class="sc-tour" role="status"><div class="sc-feuille" aria-hidden="true">${"<i></i>".repeat(6)}<b></b></div><strong>Je vérifie ${quoi(S.ou)}…</strong><ul>${N.map((n, i) => `<li style="--n:${i}">${ico("check", 16)}${h(n)}</li>`).join("")}</ul></div>`; };
const ICONES = { mois: "calendar-days", patrimoine: "gem", frais: "badge-percent", tout: "scan-line" }, NOMS = { mois: "Mois", patrimoine: "Patrimoine", frais: "Frais", tout: "Tout le site" };
const tuiles = (P) => { const C = choixDe(); if (C.length < 2) return ""; const nb = (v) => P.reduce((t, p) => t + (v === "tout" || (p.ou === v && p.cle === M().cle) ? p.L.length : 0), 0); return `<div class="bag-tuiles sc-tuiles" role="group" aria-label="Que veux-tu vérifier ?">${C.map((v) => { const n = nb(v); return `<button class="${S.ou === v ? "on" : ""}" aria-pressed="${S.ou === v}" data-a="scan" data-v="${v}"${n ? ` aria-label="${NOMS[v]}, ${n} à voir"` : ""}>${ico(ICONES[v], 22)}<b>${NOMS[v]}</b>${n ? `<em>${n}</em>` : ""}</button>`; }).join("")}</div>`; };

const detail = (t) => { const L = t.lignes || []; if (L.length < 2 && !(L[0]?.date && L[0].nom !== t.nom)) return ""; return S.voir.has(t.k) ? `<div class="liste sc-l">${L.map((o) => `<div class="ligne-info"><span>${h(o.nom)}${o.date ? `<small>${dateCourte(o.date)}</small>` : ""}</span><b>${eur(o.montant)}</b></div>`).join("")}</div>` : `<button class="lien" data-a="sc-voir" data-v="${h(t.k)}">Voir ${L.length > 1 ? `les ${L.length} lignes` : "la ligne"}</button>`; };
const va = (t) => (t.vers ? `<span class="bag-va"><s>${h(t.de)}</s>${ico("arrow-right", 15)}<b>${h(t.vers)}</b></span>` : ""), tete = (t) => `<div class="ligne-info"><span><b>${h(t.nom)}</b><small>${va(t) || (t.de ? `${h(t.de)}<br>` : "")}${h(t.dit)}</small></span>${t.montant ? `<b>${eur(t.montant)}</b>` : ""}</div>`;
const sure = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${inter("sc-oui", !S.non.has(t.k), h(t.nom), { aide: `${va(t)}${eur(t.montant)}${t.dit ? `<br>${h(t.dit)}` : ""}`, d: { v: t.k } })}${detail(t)}</div>`;
const question = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${tete(t)}${detail(t)}<div class="puces">${t.choix.map((c) => `<button class="puce ${S.dits.get(t.k) === c.v ? "on" : ""}" aria-pressed="${S.dits.get(t.k) === c.v}" data-a="sc-dit" data-v="${h(t.k)}" data-o="${h(c.v)}">${h(c.texte)}</button>`).join("")}</div></div>`;
const geste = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${tete(t)}<div class="puces"><button class="puce on" ${t.ou === "mois" && t.mois !== M().cle ? `data-a="sc-aller" data-v="${h(t.k)}"` : `data-a="${t.action[0]}"${Object.entries(t.action[1]).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}`}>${h(t.action[2])}</button><button class="puce" data-a="sc-laisser" data-v="${h(t.k)}">C’est bon comme ça</button></div></div>`;
const bloc = (titre, L, f) => (L.length ? `<div class="titre-bloc"><h2>${titre}</h2></div><div class="carte">${L.map(f).join("")}</div>` : ""), une = (t) => (t.action ? geste(t) : t.choix ? question(t) : sure(t));

// Ce que la correction change, avant de valider : les mêmes chiffres, calculés sur une copie.
const chiffres = (X, C) => {
  const R = {}, seul = S.ou !== "tout"; if (C.some((c) => c.t.ou === "patrimoine")) R["Tes placements et tes biens"] = synthese(X.actifs).net;
  for (const cle of new Set(C.filter((c) => c.t.ou === "mois").map((c) => c.t.mois))) { const m = X.mois[cle]; if (!m?.genere) continue; const b = bilanDe(m); R[`Fin ${deMois(cle)}`] = b.finApres; if (seul) Object.assign(R, { "Sur tes comptes": b.soldes, "Revenus": b.revenus, "Charges": b.charges, "Dépensé": b.depense, ...(parcours() === "budget" ? {} : { "Mis de côté": m.versements.reduce((t, v) => t + v.montant, 0) }) }); } return R;
};
function effet(L) {
  const C = choisies(L).filter((x) => x.v !== "non"); if (!C.length) return ""; const X = JSON.parse(JSON.stringify(E)); reparer(X, C); const a = chiffres(E, C), b = chiffres(X, C), K = Object.keys(a).filter((k, i) => !i || a[k] !== b[k]); if (!K.length) return "";
  return `<div class="carte sc-effet" data-k="sc-effet" role="status"><b class="bag-q">Avec ces corrections</b>${K.map((k) => `<div><span>${k}</span><b>${a[k] === b[k] ? `${eur(a[k])} <small>ne bouge pas</small>` : `<s>${eur(a[k])}</s>${ico("arrow-right", 15)}${eur(b[k])}`}</b></div>`).join("")}</div>`;
}
const point = (p) => `<div class="${p.n ? "a-voir" : ""}">${ico(p.n ? "triangle-alert" : "check", 18)}<span><b>${h(p.nom)}</b>${p.dit ? `<small>${h(p.dit)}</small>` : ""}</span>${p.n ? `<em>${p.n} à voir</em>` : ""}</div>`;
// Le scan des frais dit aussi ce qu'on paye, puis les moyennes : la même liste pour tout le monde, dans son bloc à elle.
function lesFrais() { const T = tableau(); if (!T.pf.length) return ""; const sait = T.connus && T.an > 0; return `<button class="carte sc-frais" data-k="sc-frais" data-a="aller" data-v="frais" data-racine="1"><span><small>${sait ? `Tes frais par an${T.manquent ? ", au moins" : ""}` : "Tes frais par an"}</small><b>${sait ? eur(Math.round(T.an)) : T.manquent ? "À trouver" : eur(0)}</b><small>${sait ? `${deux(T.taux)} de ${eur(T.valeur, { rond: true })} placés` : "Note-les, ou demande à ton IA"}</small></span><em>Tout le détail</em>${ico("chevron-right", 20)}</button>${T.manquent ? bouton("Trouver mes frais avec mon IA", "ia-prompt", { icone: "wand-sparkles", cl: "soleil", d: { v: "frais" } }) : ""}${moyennes(true)}`; }
function resultat() {
  const tout = parties("tout"), P = S.ou === "tout" ? tout : tout.filter((p) => p.ou === S.ou && p.cle === M().cle), L = P.flatMap((p) => p.L), vus = P.reduce((t, p) => t + p.vus, 0), corr = L.filter((t) => !t.action), n = pretes(L).length, F = P.flatMap((p) => p.points), bien = F.filter((p) => !p.n).length;
  return `<h1>Scan</h1>${tuiles(tout)}
  <div class="carte sc-verdict ${L.length ? "a-voir" : "bien"}" data-k="sc-verdict" role="status"><span class="sc-rond">${ico(L.length ? "scan-line" : "check", 28)}</span><span><b>${L.length ? `${pluriel(L.length, "chose")} à voir` : "Tout concorde"}</b><small>J’ai vérifié ${S.ou === "frais" ? "les frais de " : ""}${S.ou === "frais" ? pluriel(vus, "contrat ou support", "contrats et supports") : `${pluriel(vus, "ligne")} dans ${quoi(S.ou)}`}. ${!L.length ? "Rien à corriger dans ce que tu as noté." : S.ou === "frais" ? "Voici ce qui manque ou étonne." : "Rien ne change sans ton accord."}</small></span></div>
  ${S.ou === "frais" ? lesFrais() : ""}
  ${S.ou === "tout" ? P.map((p) => bloc(p.nom, p.L, une)).join("") + effet(L) : `${bloc("À corriger", L.filter((t) => !t.choix && !t.action), sure)}${bloc("À toi de dire", L.filter((t) => t.choix), question)}${effet(L)}${bloc("À compléter", L.filter((t) => t.action), geste)}`}
  <details class="det sc-vu" data-k="sc-vu"><summary><span>Ce que j’ai vérifié</span><small>${bien} sur ${F.length}</small></summary>
  ${S.ou === "tout" ? `<div class="carte sc-parties">${P.map((p) => { const x = p.L.length; return `<details data-k="sc-p-${p.src}"><summary>${ico(x ? "triangle-alert" : "check", 18)}<span><b>${p.nom}</b></span><em class="${x ? "a-voir" : ""}">${x ? `${x} à voir` : "Rien à redire"}</em></summary><div class="sc-points">${p.points.map(point).join("")}</div></details>`; }).join("")}</div>` : `<div class="carte sc-points">${F.map(point).join("")}</div>`}</details>
  ${avant()}
  ${corr.length ? `<div class="collant">${bouton(n ? `Corriger (${n})` : "Choisis une réponse pour corriger", "sc-ok", { icone: "check", off: !n })}</div>` : ""}`;
}
const trouve = (k) => parties("tout").flatMap((p) => p.L).find((t) => t.k === k);

let minuteur = null;
agir({
  scan: (d) => {
    const ou = d.v ? admis(d.v) : ici(nav.pile[0]?.page || nav.page), deja = nav.page === "scan"; remettre(ou); vibrer(12); if (patrimoine() && ou !== "frais") Catalogue.ouvrir(() => {}).then(() => { memo.etat = ""; if (nav.page === "scan" && S.etape === "fini") rendre(); }).catch(() => {});
    if (deja) { nav.p.v = ou; rendre(); globalThis.scrollTo?.(0, 0); } else aller("scan", { v: ou }); clearTimeout(minuteur);
    const fin = () => { if (S.etape !== "scan") return; S.etape = "fini"; if (nav.page === "scan") { rendre(); globalThis.scrollTo?.(0, 0); } }; if (calme() || !M()) return fin(); minuteur = setTimeout(fin, 1700); const suite = morceaux("tout"), avancer = () => { if (S.etape !== "scan" || !suite.length || !M()) return; neuf(); partie(...suite.shift()); setTimeout(avancer, 40); }; setTimeout(avancer, 120); // le reste se lit pendant le passage, un morceau à la fois
  },
  "sc-voir": (d) => { S.voir.add(d.v); rendre(); }, "sc-oui": (d) => { if (!S.non.delete(d.v)) S.non.add(d.v); vibrer(8); rendre(); }, "sc-dit": (d) => { if (S.dits.get(d.v) === d.o) S.dits.delete(d.v); else S.dits.set(d.v, d.o); vibrer(8); rendre(); },
  "sc-laisser": (d) => { const t = trouve(d.v); if (!t) return rendre(); const r = photo(); maj(() => oublier(E, { cle: t.cle }, auj())); vibrer(8); rendre(); dire("C’est retenu, je n’en parle plus", { annuler: r }); },
  "sc-aller": (d, el) => { const t = trouve(d.v); if (!t?.action) return rendre(); if (E.mois[t.mois] && E.courant !== t.mois) maj(() => { E.courant = t.mois; }); faire(t.action[0], { ...t.action[1] }, el); }, // la réponse est dans un autre mois : on l'ouvre d'abord
  "sc-ok": (d, el) => {
    const L = choisies(parties(S.ou).flatMap((p) => p.L)); if (!L.length) return; const r = photo(); let R = { n: 0 }; maj(() => { R = reparer(E, L); if (L.some((x) => x.t.ou === "patrimoine")) noterPatrimoine(); }); const revient = R.n ? garder(r, { quoi: "Le scan a corrigé", cle: M().cle }) : r;
    S.dits.clear(); S.voir.clear(); vibrer(); if (R.n && !parties(S.ou).some((p) => p.L.length)) pluie(24, el); rendre(); globalThis.scrollTo?.(0, 0); dire(R.n ? `${pluriel(R.n, "chose")} corrigée${R.n > 1 ? "s" : ""}` : "C’est retenu, je n’en parle plus", { annuler: revient }); if (R.soldes) setTimeout(() => faire("soldes"), 400);
  },
});
