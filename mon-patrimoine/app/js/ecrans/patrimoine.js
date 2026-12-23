import { E, M, maj, photo, id, noterPatrimoine } from "../etat.js";
import { synthese, mesurer, classeDe, constats } from "../calculs/patrimoine.js";
import { bilan } from "../calculs/budget.js";
import { PROFILS } from "../calculs/repartition.js";
import { GROUPES, CLASSES } from "../contenu/classes.js";
import { placement } from "./placer.js";
import { h, ico, eur, pct, agir, bouton, aller, rendre, pluie, vibrer, nav, montant, texte, lire, nombre, dire, secouer, ouvrir, fermer, feuille, champ, pastille, pluriel, segments, jourLocal } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { empile, courbe, evolution } from "./graphes.js";
import { planResume, ACC, envNom } from "./plan.js";

const S = { ouvert: {}, qui: "tous", periode: "tout" };

const G = Object.fromEntries(GROUPES.map((g) => [g.id, g]));
const actifs = () => { if (!E.personnes.some((p) => p.id === S.qui)) S.qui = "tous"; return qui(); }; // une personne supprimée ne filtre plus rien
const qui = () => (S.qui === "tous" ? E.actifs : E.actifs.filter((a) => (a.qui || E.personnes[0]?.id) === S.qui));

export function patrimoine() {
  const s = synthese(actifs()), m = M(), dm = m ? bilan(m) : null;
  if (!E.actifs.length) return `<section class="page-patrimoine"><div class="etat-vide">${pepite({ t: 140, humeur: "content", cl: "flotte" })}<h1>Ton patrimoine commence ici</h1><p class="doux">Un livret, une voiture, un crédit… Ajoute une première ligne, le reste suivra.</p>${bouton("Ajouter ma première ligne", "actif-ajouter", { icone: "plus" })}${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}</div>${blocProfil(m, dm)}</section>`;
  const pts = E.histo.map((x) => ({ x: +jourLocal(x.d), y: x.net / 100 })), C = constats(s, dm ? dm.charges + dm.budgets : 0);
  const n0 = E.histo[0], delta = E.histo.length > 1 && S.qui === "tous" ? s.net - n0.net : null;
  return `<section class="page-patrimoine"><div class="carte-net"><small>Patrimoine net</small><b class="tres-gros" data-n="${s.net}" data-rond></b><div class="net-l">${delta !== null ? `<span>${evolution(delta)} depuis ${depuis(n0.d)}</span>` : ""}</div>
  <div class="trio"><div><small>Ce que j’ai</small><b>${eur(s.brut, { rond: true })}</b></div><div><small>Ce que je dois</small><b>${eur(s.dette, { rond: true })}</b></div><div><small>Plus-value</small><b class="${s.gain < 0 ? "moins" : ""}">${s.gain === null ? "–" : eur(s.gain, { rond: true, signe: true })}</b></div></div></div>
  ${E.personnes.length > 1 ? `<div class="puces">${[["tous", "Tout le foyer"], ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])].map(([v, t]) => `<button class="puce ${S.qui === v ? "on" : ""}" data-a="pat-qui" data-v="${v}">${h(t)}</button>`).join("")}</div>` : ""}
  <div class="duo">${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}${bouton("Actualiser", "actualiser", { cl: "creux", icone: "refresh-cw" })}</div>
  ${pts.length > 1 && S.qui === "tous" ? `<div class="titre-bloc"><h2>Évolution</h2></div><div class="carte">${courbe([{ nom: "Patrimoine net", serie: 1, valeurs: pts, aire: true }], { x: (v) => new Date(v).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }), zero: false })}</div>` : `<p class="aide">${ico("chart-line", 16)} Ta courbe apparaîtra dès ta prochaine mise à jour, un autre jour.</p>`}
  <div class="titre-bloc"><h2>Répartition</h2>${s.pct !== null ? evolution(s.gain, s.pct) : ""}</div><div class="carte">${empile(s.parGroupe.map((g) => ({ id: g.id, nom: G[g.id].nom, valeur: g.valeur, serie: G[g.id].serie })), { action: "pat-groupe" })}</div>
  ${m ? planResume(m, dm) : ""}${blocProfil(m, dm)}
  <div class="titre-bloc"><h2>Mes lignes</h2><span>${E.actifs.length}</span></div>
  ${[...s.parGroupe, ...(s.dettes.length ? [{ id: "dettes", valeur: -s.dette, lignes: s.dettes, part: null }] : [])].map((g) => groupe(g)).join("")}
  ${C.length ? `<div class="titre-bloc"><h2>À remarquer</h2></div>${C.map((c) => `<div class="carte constat ${c.ton}">${ico(c.ton === "ok" ? "circle-check" : "triangle-alert", 22)}<div><b>${c.titre}</b><p>${c.texte}</p></div></div>`).join("")}` : ""}
  ${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}</section>`;
}
const blocProfil = (m, b) => {
  const p = E.profil && PROFILS[E.profil.niveau - 1];
  return `<button class="carte profil-ligne" data-a="vers-profil">${pepite({ t: 54, humeur: "clin", acc: p ? ACC[p.niveau] : "" })}<span><b>${p ? `${p.nom} · ${p.mot}` : "Quel investisseur es-tu ?"}</b><small>${p ? "Voir ma répartition type" : "7 questions pour trouver ton rythme"}</small></span>${ico("chevron-right", 20)}</button>`;
};
function groupe(g) {
  const I = G[g.id], ouvert = S.ouvert[g.id] ?? true;
  return `<div class="groupe ${ouvert ? "on" : ""}" data-k="g-${g.id}" id="g-${g.id}"><button class="g-tete" data-a="pat-plier" data-v="${g.id}" aria-expanded="${ouvert}">${pastille(I.icone, I.serie, 40)}<b>${I.nom}</b><em>${eur(g.valeur, { rond: true })}</em>${ico("chevron-down", 18)}</button>
  ${ouvert ? `<div class="carte liste">${[...g.lignes].sort((a, b) => b.valeur - a.valeur).map((l) => `<button class="actif" data-k="${l.a.id}" data-a="actif" data-v="${l.a.id}"><span><b>${h(l.a.nom)}</b><small>${h([l.a.enveloppe && envNom(l.a.enveloppe) !== l.a.nom && l.a.enveloppe !== "livret" ? envNom(l.a.enveloppe) : l.c.nom !== l.a.nom ? l.c.nom : "", l.a.plateforme].filter(Boolean).join(" · "))}</small></span><span class="a-v"><b>${eur(l.c.dette ? -l.valeur : l.valeur, { rond: l.valeur >= 100000 })}</b>${l.gain !== null ? `<small class="${l.gain < 0 ? "moins" : "plus"}">${eur(l.gain, { signe: true, rond: Math.abs(l.gain) >= 100000 })} · ${pct(l.pct, { signe: true })}</small>` : l.c.dette && l.a.mensualite ? `<small>${eur(l.a.mensualite)}/mois</small>` : ""}</span></button>`).join("")}</div>` : ""}</div>`;
}

// --- ajouter : famille, puis classe, puis fiche -----------------------------------------------
export function ajouter() {
  const g = nav.p.g && G[nav.p.g];
  if (!g) return `<section class="page-ajouter" data-k="aj"><h1>Qu’est-ce que tu ajoutes ?</h1><p class="doux">Choisis une famille, je te montre tout ce qui existe dedans.</p><div class="grille-familles">${GROUPES.map((x) => { const n = E.actifs.filter((a) => classeDe(a).groupe === x.id).length; return `<button class="famille" data-a="aller" data-v="ajouter" data-g="${x.id}">${pastille(x.icone, x.serie, 56)}<b>${x.nom}</b><small>${n ? pluriel(n, "ligne") : x.phrase}</small></button>`; }).join("")}</div></section>`;
  return `<section class="page-ajouter" data-k="aj-${g.id}"><h1>${g.nom}</h1><p class="doux">${g.phrase}</p><div class="grille-classes">${CLASSES.filter((c) => c.groupe === g.id).map((c) => `<button class="classe" data-a="actif-classe" data-v="${c.id}">${pastille(c.icone, g.serie, 44)}<b>${c.nom}</b></button>`).join("")}</div></section>`;
}

const F = {};
const depuis = (d) => { const x = jourLocal(d), j = new Date(); return (j - x) / 864e5 > 300 ? x.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : `le ${x.getDate() === 1 ? "1er" : x.getDate()} ${x.toLocaleDateString("fr-FR", { month: "long" })}`; };
const ENV_CLASSE = { derives: ["cto", "autre"], obligations: ["cto", "assurance-vie", "per", "autre"], monetaire: ["cto", "assurance-vie", "per", "autre"], pea: ["pea"], "pea-pme": ["pea"], cto: ["cto"], "assurance-vie-lux": ["assurance-vie"], pel: [] };
const envPossibles = (c) => ENV_CLASSE[c.id] || ({ bourse: ["pea", "cto", "assurance-vie", "per", "autre"], assurance: ["assurance-vie", "per", "autre"], crypto: ["crypto", "autre"], metaux: ["metaux", "cto", "autre"] })[c.groupe] || (["scpi", "opci"].includes(c.id) ? ["scpi", "assurance-vie", "autre"] : []);
function fiche() {
  const a = F.a, c = classeDe(a), x = mesurer(a), g = G[c.groupe], par = F.mode === "quantite", taux = c.taux && placement(c.taux), env = envPossibles(c);
  return feuille(F.neuf ? c.nom : h(a.nom), `<div class="fiche-tete">${pastille(c.icone, g.serie, 52)}<div><small>${c.dette ? "Reste à rembourser" : "Valeur"}</small><b class="gros">${eur(x.valeur)}</b>${x.gain !== null ? evolution(x.gain, x.pct) : ""}</div></div>
  ${champ("Nom", texte("ac-nom", a.nom, { ph: c.nom, max: 50 }))}
  ${c.dette ? "" : segments("ac-mode", [["valeur", "Un montant"], ["quantite", "Quantité × prix"]], F.mode, { nom: "Façon de saisir" })}
  ${par && !c.dette ? `<div class="deux">${champ(c.unite ? `Combien (${c.unite})` : "Combien j’en ai", `<input class="saisie" inputmode="decimal" value="${a.quantite === null || a.quantite === undefined ? "" : h(String(a.quantite).replace(".", ","))}" placeholder="0" data-i="ac-quantite" data-focus>`)}${champ("Prix actuel, à l’unité", montant("ac-prix", a.prix, { fin: 4 }))}</div>${champ("Prix d’achat, à l’unité", montant("ac-achat", a.prixAchat, { ph: "Facultatif", fin: 4 }), "Pour connaître ta plus ou moins-value.")}`
    : `${champ(c.dette ? "Il reste à payer" : "Ça vaut aujourd’hui", montant("ac-valeur", a.valeur, { gros: true, focus: F.neuf }))}${c.dette ? `<div class="deux">${champ("Mensualité", montant("ac-mensualite", a.mensualite, { ph: "Facultatif" }))}${champ("Taux", `<span class="euro"><input inputmode="decimal" value="${a.taux ?? ""}" placeholder="Facultatif" data-i="ac-taux"><b>%</b></span>`)}</div>` : ["disponible"].includes(c.groupe) ? "" : champ("Ce que ça m’a coûté", montant("ac-cout", a.cout, { ph: "Facultatif" }), "Pour connaître ta plus ou moins-value.")}`}
  ${taux ? `<p class="aide">${ico("info", 16)} ${h(taux.nom)} : ${pct(taux.taux, { d: 2 })} par an${taux.plafond ? `, plafond ${eur(taux.plafond * 100, { clair: true })}` : ""}.${x.valeur > (taux.plafond || Infinity) * 100 ? " <b>Tu dépasses le plafond des versements : normal si ce sont des intérêts.</b>" : ""}</p>` : ""}
  ${env.length ? `<div class="champ"><span class="et">Dans quel portefeuille ?</span><div class="puces">${env.map((e) => `<button class="puce ${a.enveloppe === e ? "on" : ""}" data-a="ac-env" data-v="${e}">${envNom(e)}</button>`).join("")}</div></div>` : ""}
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${(a.qui || E.personnes[0].id) === p.id ? "on" : ""}" data-a="ac-qui" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  ${c.groupe === "objets" && c.id !== "creance" ? "" : champ(c.dette ? "Organisme" : "Banque ou plateforme", texte("ac-pf", a.plateforme, { ph: "Facultatif", max: 40 }))}`,
  { pied: bouton(F.neuf ? "Ajouter" : "Enregistrer", "ac-ok") + (F.neuf ? "" : bouton("Supprimer", "ac-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
export function ouvrirActif(a, neuf) { F.a = { ...a }; F.neuf = neuf; F.mode = neuf ? classeDe(a).saisie : a.quantite > 0 ? "quantite" : "valeur"; ouvrir("actif", fiche); }

// --- actualiser : tous les prix sur un seul écran ------------------------------------------------
export function actualiser() {
  const L = E.actifs.map((a) => ({ a, c: classeDe(a), ...mesurer(a) })).sort((x, y) => GROUPES.findIndex((g) => g.id === x.c.groupe) - GROUPES.findIndex((g) => g.id === y.c.groupe));
  return `<section class="page-actualiser"><h1>Actualiser mes valeurs</h1>${parle("Passe la liste en revue, change ce qui a bougé. Une fois par mois suffit.")}
  <div class="carte liste">${L.map((l) => `<div class="ligne act" data-k="${l.a.id}">${pastille(l.c.icone, G[l.c.groupe].serie, 40)}<span class="l-nom"><b>${h(l.a.nom)}</b><span class="mini-etat">${l.a.quantite > 0 ? `${l.a.quantite.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} × prix` : l.c.dette ? "reste à payer" : "valeur"}</span></span>${montant("act-valeur", l.a.quantite > 0 ? l.a.prix : l.a.valeur, { d: { v: l.a.id }, nom: l.a.nom, fin: l.a.quantite > 0 ? 4 : 0 })}</div>`).join("")}</div>
  <div class="total"><span>Patrimoine net</span><b data-n="${synthese(E.actifs).net}"></b></div><div class="collant">${bouton("C’est à jour", "act-ok", { icone: "check" })}</div></section>`;
}

const num = (el, f, fin = 0) => { const v = lire(el.value, fin); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) { f(v === null ? null : Math.abs(v)); rendre(); } };
agir({
  "actif-ajouter": () => aller("ajouter"),
  "actif-classe": (d) => { const c = CLASSES.find((x) => x.id === d.v), e = envPossibles(c); ouvrirActif({ id: id(), classe: c.id, nom: c.nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: e[0] || null, plateforme: "", qui: S.qui !== "tous" ? S.qui : undefined }, true); },
  actif: (d) => { const a = E.actifs.find((x) => x.id === d.v); if (a) ouvrirActif(a, false); },
  "ac-nom": (d, el) => { F.a.nom = el.value; }, "ac-pf": (d, el) => { F.a.plateforme = el.value; },
  "ac-mode": (d) => { F.mode = d.o; rendre(); }, "ac-env": (d) => { F.a.enveloppe = d.v; rendre(); }, "ac-qui": (d) => { F.a.qui = d.v; rendre(); },
  "ac-valeur": (d, el) => num(el, (v) => { F.a.valeur = v; }), "ac-cout": (d, el) => num(el, (v) => { F.a.cout = v; }), "ac-prix": (d, el) => num(el, (v) => { F.a.prix = v; }, 4), "ac-achat": (d, el) => num(el, (v) => { F.a.prixAchat = v; }, 4), "ac-mensualite": (d, el) => num(el, (v) => { F.a.mensualite = v; }),
  "ac-quantite": (d, el) => { const v = nombre(el.value); if (!Number.isNaN(v)) { F.a.quantite = v === null ? null : Math.min(1e9, Math.abs(v)); rendre(); } }, "ac-taux": (d, el) => { const v = nombre(el.value); if (!Number.isNaN(v)) F.a.taux = v; },
  "ac-ok": (d, el) => {
    const a = { ...F.a, nom: F.a.nom.trim() || classeDe(F.a).nom };
    if (F.mode === "quantite") { if (!(a.quantite > 0) || a.prix === null || a.prix === undefined) { secouer(el); return dire("Il manque la quantité ou le prix.", { ton: "non" }); } a.valeur = null; a.cout = null; } else { if (a.valeur === null) { secouer(el); return dire("Il manque un montant.", { ton: "non" }); } a.quantite = a.prix = a.prixAchat = null; }
    const neuf = F.neuf; maj(() => { const i = E.actifs.findIndex((x) => x.id === a.id); if (i < 0) E.actifs.push(a); else E.actifs[i] = a; noterPatrimoine(); }); vibrer(); S.ouvert[classeDe(a).groupe] = true; fermer("actif");
    if (neuf) { pluie(14); dire(`${a.nom} ajouté`); aller("patrimoine", {}, { racine: true }); }
  },
  "ac-suppr": () => { const r = photo(), a = F.a; maj(() => { E.actifs = E.actifs.filter((x) => x.id !== a.id); noterPatrimoine(); }); fermer("actif"); dire(`${a.nom} supprimé`, { annuler: r }); },
  "pat-plier": (d) => { S.ouvert[d.v] = !(S.ouvert[d.v] ?? true); rendre(); },
  "pat-groupe": (d) => { S.ouvert[d.v] = true; rendre(); setTimeout(() => document.getElementById(`g-${d.v}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 30); },
  "pat-qui": (d) => { S.qui = d.v; rendre(); },
  actualiser: () => aller("actualiser"),
  "act-valeur": (d, el) => { const v = lire(el.value, 4); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (v !== null && !Number.isNaN(v)) maj(() => { const a = E.actifs.find((x) => x.id === d.v); if (a.quantite > 0) a.prix = Math.abs(v); else a.valeur = Math.round(Math.abs(v)); }); },
  "act-ok": (d, el) => { maj(() => noterPatrimoine()); vibrer(); pluie(16, el); aller("patrimoine", {}, { racine: true }); dire("Patrimoine à jour"); },
});
