// Le scan : il vérifie la page ouverte, le mois ou le patrimoine, dit ce qui ne colle pas, et corrige seulement ce que la personne valide.
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine, bilanDe, moisNom, deMois } from "../etat.js";
import { corriger, scannerMois, scannerPatrimoine } from "../calculs/scan.js";
import { oublier } from "../calculs/baguette.js";
import { synthese } from "../calculs/patrimoine.js";
import * as Catalogue from "../services/catalogue.js";
import { garder } from "../services/versions.js";
import { catalogue, avant } from "./baguette.js";
import { h, ico, eur, agir, bouton, aller, rendre, nav, dire, faire, vibrer, pluie, pluriel, inter, calme, dateCourte } from "../ui.js";
import { parle } from "../pepite.js";

const S = {}, remettre = (ou = "mois") => Object.assign(S, { ou, etape: "scan", non: new Set(), dits: new Map(), voir: new Set() }); remettre();
const patrimoine = () => parcours() === "patrimoine", total = () => synthese(E.actifs).net, ici = (page) => (patrimoine() && ["patrimoine", "dca", "simuler"].includes(page) ? "patrimoine" : "mois");
const regarder = (ou) => (ou === "patrimoine" ? scannerPatrimoine(E, { jour: auj(), catalogue, total: total(), eur }) : scannerMois(E, M(), { jour: auj(), bilan: M()?.genere ? bilanDe(M()) : null, eur }));
const quoi = (ou) => (ou === "patrimoine" ? "ton patrimoine" : `ton mois ${deMois(M().cle)}`), pretes = (L) => L.filter((t) => !t.action && (t.choix ? S.dits.has(t.cle) : !S.non.has(t.cle))), choisies = (L) => pretes(L).map((t) => ({ t, v: t.choix ? S.dits.get(t.cle) : null }));
const OPT = () => ({ id, jour: auj(), epargne: parcours() !== "budget", catalogue });

/** Le bouton, en haut, à gauche de la baguette : un cadre de scan. Il vérifie la page où l'on est. */
export const boutonScan = (page) => (!M() ? "" : `<button class="rond nu h-scan" data-k="scan" data-a="scan" data-v="${ici(page)}" aria-label="Scan : vérifier ${ici(page) === "patrimoine" ? "mon patrimoine" : "mon mois"}">${ico("scan-line", 22)}</button>`);

export function scan() {
  if (!M()) return `<section class="page-scan"><h1>Scan</h1>${parle("Commence ton mois, et je pourrai tout vérifier.")}${bouton("Commencer", "aller", { d: { v: "mois", racine: 1 } })}</section>`; S.ou = nav.p.v === "patrimoine" && patrimoine() ? "patrimoine" : "mois";
  return `<section class="page-scan" data-k="scan-${S.etape}-${S.ou}">${S.etape === "scan" ? passage() : resultat()}</section>`;
}
const passage = () => { const P = regarder(S.ou).points; return `<h1 class="lecteur">Scan</h1><div class="sc-tour" role="status"><div class="sc-feuille" aria-hidden="true">${"<i></i>".repeat(6)}<b></b></div><strong>Je vérifie ${quoi(S.ou)}…</strong><ul>${P.map((p, i) => `<li style="--n:${i}">${ico("check", 16)}${h(p.nom)}</li>`).join("")}</ul></div>`; };

const detail = (t) => { const L = t.lignes || []; if (L.length < 2 && !(L[0]?.date && L[0].nom !== t.nom)) return ""; return S.voir.has(t.cle) ? `<div class="liste sc-l">${L.map((o) => `<div class="ligne-info"><span>${h(o.nom)}${o.date ? `<small>${dateCourte(o.date)}</small>` : ""}</span><b>${eur(o.montant)}</b></div>`).join("")}</div>` : `<button class="lien" data-a="sc-voir" data-v="${h(t.cle)}">Voir ${L.length > 1 ? `les ${L.length} lignes` : "la ligne"}</button>`; };
const va = (t) => (t.vers ? `<span class="bag-va"><s>${h(t.de)}</s>${ico("arrow-right", 15)}<b>${h(t.vers)}</b></span>` : ""), tete = (t) => `<div class="ligne-info"><span><b>${h(t.nom)}</b><small>${va(t) || (t.de ? `${h(t.de)}<br>` : "")}${h(t.dit)}</small></span>${t.montant ? `<b>${eur(t.montant)}</b>` : ""}</div>`;
const sure = (t) => `<div class="mr bag-t" data-k="s-${h(t.cle)}">${inter("sc-oui", !S.non.has(t.cle), h(t.nom), { aide: `${va(t)}${eur(t.montant)}${t.dit ? `<br>${h(t.dit)}` : ""}`, d: { v: t.cle } })}${detail(t)}</div>`;
const question = (t) => `<div class="mr bag-t" data-k="s-${h(t.cle)}">${tete(t)}${detail(t)}<div class="puces">${t.choix.map((c) => `<button class="puce ${S.dits.get(t.cle) === c.v ? "on" : ""}" aria-pressed="${S.dits.get(t.cle) === c.v}" data-a="sc-dit" data-v="${h(t.cle)}" data-o="${h(c.v)}">${h(c.texte)}</button>`).join("")}</div></div>`;
const geste = (t) => `<div class="mr bag-t" data-k="s-${h(t.cle)}">${tete(t)}<div class="puces"><button class="puce on" data-a="${t.action[0]}"${Object.entries(t.action[1]).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}>${h(t.action[2])}</button><button class="puce" data-a="sc-laisser" data-v="${h(t.cle)}">C’est bon comme ça</button></div></div>`;
const bloc = (titre, L, f) => (L.length ? `<div class="titre-bloc"><h2>${titre}</h2></div><div class="carte">${L.map(f).join("")}</div>` : "");

// Ce que la correction change, avant de valider : les mêmes chiffres, calculés sur une copie.
const chiffres = (X) => { if (S.ou === "patrimoine") return { "Total": synthese(X.actifs).net }; const m = X.mois[M().cle]; if (!m.genere) return {}; const b = bilanDe(m); return { [`Fin ${deMois(m.cle)}`]: b.finApres, "Sur tes comptes": b.soldes, "Revenus": b.revenus, "Charges": b.charges, "Dépensé": b.depense, ...(parcours() === "budget" ? {} : { "Mis de côté": m.versements.reduce((t, v) => t + v.montant, 0) }) }; };
function effet(L) {
  const C = choisies(L).filter((x) => x.v !== "non"); if (!C.length) return ""; const X = JSON.parse(JSON.stringify(E)); corriger(X, S.ou, M().cle, C, OPT()); const a = chiffres(E), b = chiffres(X), K = Object.keys(a).filter((k, i) => !i || a[k] !== b[k]); if (!K.length) return "";
  return `<div class="carte sc-effet" data-k="sc-effet" role="status"><b class="bag-q">Avec ces corrections</b>${K.map((k) => `<div><span>${k}</span><b>${a[k] === b[k] ? `${eur(a[k])} <small>ne bouge pas</small>` : `<s>${eur(a[k])}</s>${ico("arrow-right", 15)}${eur(b[k])}`}</b></div>`).join("")}</div>`;
}
function resultat() {
  const { vus, L, points } = regarder(S.ou), surs = L.filter((t) => !t.choix && !t.action), Q = L.filter((t) => t.choix), G = L.filter((t) => t.action), n = pretes(L).length, bien = points.filter((p) => !p.n).length, autre = S.ou === "patrimoine" ? "mois" : patrimoine() && E.actifs.length ? "patrimoine" : "", la = autre ? regarder(autre).L.length : 0;
  return `<h1>Scan</h1>
  <div class="carte sc-verdict ${L.length ? "a-voir" : "bien"}" data-k="sc-verdict" role="status"><span class="sc-rond">${ico(L.length ? "scan-line" : "check", 28)}</span><span><b>${L.length ? `${pluriel(L.length, "chose")} à voir` : "Tout concorde"}</b><small>J’ai vérifié ${pluriel(vus, "ligne")} dans ${quoi(S.ou)}. ${L.length ? "Rien ne change sans ton accord." : "Rien à corriger."}</small></span></div>
  ${bloc("À corriger", surs, sure)}${bloc("À toi de dire", Q, question)}${effet(L)}${bloc("À compléter", G, geste)}
  <div class="titre-bloc"><h2>Ce que j’ai vérifié</h2><small>${bien} sur ${points.length}</small></div>
  <div class="carte sc-points">${points.map((p) => `<div class="${p.n ? "a-voir" : ""}">${ico(p.n ? "triangle-alert" : "check", 18)}<span><b>${h(p.nom)}</b>${p.dit ? `<small>${h(p.dit)}</small>` : ""}</span>${p.n ? `<em>${p.n} à voir</em>` : ""}</div>`).join("")}</div>
  ${autre ? `<button class="carte bag-autre" data-k="sc-autre" data-a="scan" data-v="${autre}">${ico("scan-line", 22)}<span><b>Scanner aussi ${autre === "mois" ? `mon mois ${deMois(M().cle)}` : "mon patrimoine"}</b><small>${la ? `${pluriel(la, "chose")} à voir` : "Rien à signaler"}</small></span>${ico("chevron-right", 18)}</button>` : ""}
  ${avant()}
  ${surs.length + Q.length ? `<div class="collant">${bouton(n ? `Corriger (${n})` : "Choisis une réponse pour corriger", "sc-ok", { icone: "check", off: !n })}</div>` : ""}`;
}

let minuteur = null;
agir({
  scan: (d) => {
    const ou = d.v ? (d.v === "patrimoine" && patrimoine() ? "patrimoine" : "mois") : ici(nav.pile[0]?.page || nav.page), deja = nav.page === "scan"; remettre(ou); vibrer(12); if (ou === "patrimoine") Catalogue.ouvrir(() => {}).then(() => { if (nav.page === "scan" && S.etape === "fini") rendre(); }).catch(() => {});
    if (deja) { nav.p.v = ou; rendre(); globalThis.scrollTo?.(0, 0); } else aller("scan", { v: ou }); clearTimeout(minuteur);
    const fin = () => { if (S.etape !== "scan") return; S.etape = "fini"; if (nav.page === "scan") { rendre(); globalThis.scrollTo?.(0, 0); } }; if (calme() || !M()) fin(); else minuteur = setTimeout(fin, 1700);
  },
  "sc-voir": (d) => { S.voir.add(d.v); rendre(); }, "sc-oui": (d) => { if (!S.non.delete(d.v)) S.non.add(d.v); vibrer(8); rendre(); }, "sc-dit": (d) => { if (S.dits.get(d.v) === d.o) S.dits.delete(d.v); else S.dits.set(d.v, d.o); vibrer(8); rendre(); },
  "sc-laisser": (d) => { const r = photo(); maj(() => oublier(E, { cle: d.v }, auj())); vibrer(8); rendre(); dire("C’est retenu, je n’en parle plus", { annuler: r }); },
  "sc-ok": (d, el) => {
    const L = choisies(regarder(S.ou).L); if (!L.length) return; const r = photo(); let R = { n: 0 }; maj(() => { R = corriger(E, S.ou, M().cle, L, OPT()); if (S.ou === "patrimoine") noterPatrimoine(); }); const revient = R.n ? garder(r, { quoi: "Le scan a corrigé", cle: M().cle }) : r;
    S.dits.clear(); S.voir.clear(); vibrer(); if (R.n && !regarder(S.ou).L.length) pluie(24, el); rendre(); globalThis.scrollTo?.(0, 0); dire(R.n ? `${pluriel(R.n, "chose")} corrigée${R.n > 1 ? "s" : ""}` : "C’est retenu, je n’en parle plus", { annuler: revient }); if (R.soldes) setTimeout(() => faire("soldes"), 400);
  },
});
