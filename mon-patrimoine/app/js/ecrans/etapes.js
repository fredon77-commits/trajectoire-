import { E, M, maj, photo, id, moisNom, parcours, compteNom } from "../etat.js";
import { manquePour, etapesDe, somme } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, pastille, lire, dire, secouer, ouvrir, fermer, feuille, champ, segments, inter, calme, pluriel } from "../ui.js";
import { parle } from "../pepite.js";
import { IDEES } from "../contenu/classes.js";

export const INFO = {
  comptes: { nom: "Mes comptes", icone: "wallet", teinte: 1, phrase: "Combien il y a sur chaque compte courant, là, maintenant ? Regarde ta banque et recopie." },
  charges: { nom: "Mes charges fixes", icone: "receipt", teinte: 7, phrase: "Tout ce qui part tout seul chaque mois. Touche une idée pour l’ajouter, puis mets le montant." },
  depenses: { nom: "Mes dépenses prévues", icone: "shopping-cart", teinte: 2, phrase: "Combien tu penses dépenser ce mois-ci ? Une estimation suffit, tu pourras ajuster." },
  revenus: { nom: "Mes revenus", icone: "banknote", teinte: 3, phrase: "Tout ce qui rentre ce mois-ci. Précise si c’est déjà arrivé sur ton compte." },
  matelas: { nom: "Mon matelas", icone: "shield", teinte: 4, phrase: "La somme sous laquelle tu ne veux pas descendre en fin de mois. Ton filet de sécurité." },
};
export const estOk = (e, m = M()) => !!m.etapes[e] && !manquePour(e, m);
export const toutVert = (m = M()) => etapesDe(parcours()).every((e) => estOk(e, m));
export const resume = (e, m = M()) => ({
  comptes: () => `${pluriel(m.comptes.length, "compte")} · ${eur(somme(m.comptes, (c) => c.solde))}`,
  charges: () => (m.charges.length ? `${pluriel(m.charges.length, "charge")} · ${eur(somme(m.charges, (c) => c.montant))}` : "Aucune charge"),
  depenses: () => (m.depenses.length ? `${pluriel(m.depenses.length, "poste")} · ${eur(somme(m.depenses, (c) => c.budget))}` : "Aucune dépense"),
  revenus: () => (m.revenus.length ? `${pluriel(m.revenus.length, "revenu")} · ${eur(somme(m.revenus, (c) => c.montant))}` : "Aucun revenu"),
  matelas: () => (m.matelas === null ? "À choisir" : `${eur(m.matelas)} gardés de côté`),
})[e]();

const S = { compte: null, vus: new Set(), valide: false };
const compteActif = () => { const m = M(); if (!m.comptes.some((c) => c.id === S.compte)) S.compte = m.comptes[0]?.id ?? null; return S.compte; };
const sans = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function etape() {
  const m = M(), e = nav.p.v, i = INFO[e], L = etapesDe(parcours()), manque = manquePour(e, m), ok = estOk(e, m) || S.valide;
  const reprise = m.reprise && !m.etapes[e] && e !== "comptes" && e !== "matelas" ? `J’ai repris tes lignes de ${moisNom(m.reprise)}. Vérifie, change ce qui a bougé, et valide.` : i.phrase;
  return `<section class="page-etape" data-k="etape-${e}"><div class="fil" aria-hidden="true">${L.map((x) => `<i class="${estOk(x, m) ? "ok" : ""} ${x === e ? "ici" : ""}"></i>`).join("")}</div>
  <div class="titre-etape">${pastille(i.icone, i.teinte, 52)}<div><small>Étape ${L.indexOf(e) + 1} sur ${L.length} · ${moisNom(m.cle)}</small><h1>${i.nom}</h1></div></div>
  ${parle(reprise)}
  ${{ comptes, charges, depenses, revenus, matelas }[e](m)}
  <div class="collant"><button class="btn large valide ${ok ? "ok" : ""} ${!manque && !ok ? "pret" : ""}" data-a="valider-etape">${ico(manque ? "circle-alert" : "check", 22)}<span>${ok ? "OK, tout est renseigné" : manque || "Je valide cette étape"}</span></button></div></section>`;
}

// --- comptes ----------------------------------------------------------------
// Une fois le mois généré, un solde se change par « Mettre à jour mes soldes » : ce qui est déjà passé n'est pas compté deux fois.
const fige = (c, m) => m.genere && c.solde !== null && !(Date.now() - c.neuf < 6e5); // un compte tout juste ajouté reste modifiable ici dix minutes
const ligneCompte = (c, m, seul) => `<div class="ligne compte ${c.solde === null ? "vide" : ""}" data-k="${c.id}">${texte("compte-nom", c.nom, { ph: "Nom du compte", max: 30, d: { v: c.id } })}${seul ? `<button class="rond sobre" data-a="compte-suppr" data-v="${c.id}" aria-label="Supprimer ${h(c.nom)}">${ico("trash-2", 18)}</button>` : ""}${fige(c, m) ? `<button class="solde-fige" data-a="soldes" aria-label="Mettre à jour le solde de ${h(c.nom)}">${eur(c.solde)}${ico("refresh-cw", 16)}</button>` : `<button class="signe ${c.solde < 0 ? "on" : ""}" data-a="compte-signe" data-v="${c.id}" aria-label="Compte à découvert" aria-pressed="${c.solde < 0}">${ico("diff", 18)}</button>${montant("compte-solde", c.solde, { d: { v: c.id }, ph: "Solde", nom: `Solde de ${c.nom}` })}`}</div>`;
const compteNeuf = (personne, nom) => ({ id: id(), personne, nom, solde: null, ...(M().genere ? { neuf: Date.now() } : {}) });
function comptes(m) {
  const solo = E.personnes.length === 1, orphelins = m.comptes.filter((c) => !E.personnes.some((p) => p.id === c.personne));
  return `${E.personnes.map((p) => {
    const L = m.comptes.filter((c) => c.personne === p.id);
    return `<div class="carte personne" data-k="p${p.id}"><div class="p-tete"><span class="avatar a${p.couleur}">${p.commun ? ico("users", 20) : h((p.nom || "?")[0].toUpperCase())}</span>${texte("personne-nom", p.nom, { ph: "Prénom", max: 24, d: { v: p.id } })}${solo ? "" : `<button class="rond sobre" data-a="personne-suppr" data-v="${p.id}" aria-label="Supprimer ${h(p.nom)}">${ico("trash-2", 18)}</button>`}</div>
    <div class="compteur"><span>Comptes courants</span><div><button class="rond" data-a="compte-moins" data-v="${p.id}" aria-label="Un compte de moins" ${L.length < 2 ? "disabled" : ""}>${ico("minus", 18)}</button><b>${L.length}</b><button class="rond" data-a="compte-plus" data-v="${p.id}" aria-label="Un compte de plus">${ico("plus", 18)}</button></div></div>
    ${L.map((c) => ligneCompte(c, m)).join("")}</div>`;
  }).join("")}
  ${orphelins.length ? `<div class="carte personne" data-k="orphelins"><div class="p-tete"><b>Autres comptes</b></div>${orphelins.map((c) => ligneCompte(c, m, true)).join("")}</div>` : ""}
  <div class="duo">${bouton("Personne", "personne-plus", { cl: "creux", icone: "user-plus" })}${E.personnes.some((p) => p.commun) ? "" : bouton("Compte commun", "commun-plus", { cl: "creux", icone: "users" })}</div>
  <div class="total"><span>Total sur mes comptes</span><b data-n="${somme(m.comptes, (c) => c.solde)}"></b></div><p class="aide">${m.genere ? `${ico("refresh-cw", 16)} Touche un solde pour recopier celui de ta banque.` : `${ico("diff", 16)} Compte à découvert ? Touche ce bouton à côté du montant.`}</p>`;
}

// --- charges, dépenses, revenus --------------------------------------------
const onglets = (m, cle) => {
  if (m.comptes.length < 2) return "";
  const a = compteActif();
  return `<div class="puces comptes" role="tablist">${m.comptes.map((c) => { const L = m[cle].filter((x) => x.compte === c.id); return `<button role="tab" aria-selected="${c.id === a}" class="puce ${c.id === a ? "on" : ""}" data-a="voir-compte" data-v="${c.id}">${h(compteNom(c.id, m))}${L.length ? `<em>${L.length}</em>` : ""}</button>`; }).join("")}</div>`;
};
const idees = (cle, m) => {
  const deja = new Set(m[cle].map((x) => sans(x.nom)));
  return `<div class="idees">${IDEES[cle].filter(([n]) => !deja.has(sans(n))).map(([n, i]) => `<button class="puce" data-k="${h(n)}" data-a="idee" data-l="${cle}" data-n="${h(n)}" data-i="${i}">${ico(i, 18)}${n}</button>`).join("")}<button class="puce neuve" data-k="+" data-a="ligne-neuve" data-l="${cle}">${ico("plus", 18)}Autre chose</button></div>`;
};
const rang = (cle, x, i, plus = "") => { const v = cle === "depenses" ? x.budget : x.montant; return `<div class="ligne ${v === null ? "vide" : ""}" data-k="${x.id}">${pastille(x.icone || "package", i, 40)}<button class="l-nom" data-a="ligne-ouvrir" data-l="${cle}" data-v="${x.id}"><b>${h(x.nom)}</b>${plus}</button>${montant("ligne-montant", v, { d: { l: cle, v: x.id }, ph: "?", nom: x.nom })}<button class="rond sobre" data-a="ligne-suppr" data-l="${cle}" data-v="${x.id}" aria-label="Supprimer ${h(x.nom)}">${ico("x", 18)}</button></div>`; };

function charges(m) {
  const a = compteActif(); S.vus.add(a);
  const L = m.comptes.length < 2 ? m.charges : m.charges.filter((c) => c.compte === a);
  return `${onglets(m, "charges")}${L.length ? `<div class="carte liste">${L.map((c) => rang("charges", c, 7, `<span class="mini-etat ${c.etat === "inclus" ? "on" : ""}">${c.etat === "inclus" ? "déjà passée" : c.unefois ? "ce mois-ci seulement" : "à venir"}</span>`)).join("")}</div><p class="aide">${ico("hand", 16)} Touche un nom pour dire qu’une charge est déjà passée.</p>` : `<p class="vide-texte">Rien pour l’instant sur ${m.comptes.length > 1 ? `« ${h(compteNom(a, m))} »` : "ton compte"}.</p>`}
  <h3>Ajouter en un geste</h3>${idees("charges", m)}
  <div class="total"><span>Total de mes charges</span><b data-n="${somme(m.charges, (c) => c.montant)}"></b></div>`;
}
function depenses(m) {
  const L = [...m.depenses.filter((d) => !d.fin), ...m.depenses.filter((d) => d.fin)];
  return `<div class="carte liste">${L.map((d) => rang("depenses", d, 2, m.comptes.length > 1 ? `<span class="mini-etat">${h(compteNom(d.compte, m))}</span>` : "")).join("")}</div>
  ${m.depenses.some((d) => d.budget === null) && m.depenses.some((d) => d.budget !== null) ? bouton("Mettre 0 € aux postes vides", "depenses-zero", { cl: "creux", icone: "check-check" }) : ""}
  <h3>Ajouter un poste</h3>${idees("depenses", m)}
  <div class="total"><span>Total prévu</span><b data-n="${somme(m.depenses, (c) => c.budget)}"></b></div>`;
}
function revenus(m) {
  const a = compteActif(), L = m.comptes.length < 2 ? m.revenus : m.revenus.filter((c) => c.compte === a);
  return `${onglets(m, "revenus")}${L.map((r) => `<div class="carte revenu" data-k="${r.id}">${rang("revenus", r, 3)}${segments("revenu-etat", [["inclus", "Déjà sur mon compte"], ["avenir", "À venir"]], r.etat === "inclus" ? "inclus" : "avenir", { d: { v: r.id }, nom: "Reçu ou à venir" })}</div>`).join("") || `<p class="vide-texte">Rien pour l’instant${m.comptes.length > 1 ? ` sur « ${h(compteNom(a, m))} »` : ""}.</p>`}
  ${m.revenus.some((r) => r.etat === "inclus") ? `<p class="aide">${ico("info", 16)} « Déjà sur mon compte » : il est dans le solde de l’étape 1, je ne le compte pas deux fois.</p>` : ""}
  <h3>Ajouter en un geste</h3>${idees("revenus", m)}
  <div class="total"><span>Total de mes revenus</span><b data-n="${somme(m.revenus, (c) => c.montant)}"></b></div>`;
}

// --- matelas ------------------------------------------------------------------
function matelas(m) {
  const v = m.matelas ?? 0, haut = Math.max(100000, Math.ceil(v / 50000) * 50000);
  return `<div class="carte matelas"><div class="filet" style="--n:${Math.min(1, v / 60000).toFixed(2)}"><svg viewBox="0 0 220 120" aria-hidden="true"><path d="M16 26v84M204 26v84" stroke="#14143A" stroke-width="8" stroke-linecap="round" class="poteau"/><g class="toile"><path d="M16 40Q110 112 204 40" fill="none" stroke="#2A3BEB" stroke-width="7" stroke-linecap="round"/><path d="M42 57l20 18M72 74l20 11M178 57l-20 18M148 74l-20 11M110 88v0" stroke="#2A3BEB" stroke-width="4" stroke-linecap="round" opacity=".45"/></g><g class="saute"><circle cx="110" cy="42" r="25" fill="#E3A229"/><circle cx="110" cy="42" r="20" fill="#FBCB5C"/><path d="M118 34a11 11 0 1 0 0 16M96 39h14M96 45h14" stroke="#B87708" stroke-width="3.500" fill="none" stroke-linecap="round"/></g></svg></div>
  <div class="centre">${montant("matelas", m.matelas, { gros: true, ph: "0", nom: "Matelas de fin de mois" })}</div>
  <input type="range" min="0" max="${haut}" step="1000" value="${v}" data-i="matelas-curseur" aria-label="Matelas de fin de mois" style="--p:${(v / haut) * 100}%">
  <div class="puces centre">${[10000, 20000, 30000, 50000].map((x) => `<button class="puce ${m.matelas === x ? "on" : ""}" data-a="matelas-mettre" data-v="${x}">${eur(x, { clair: true })}</button>`).join("")}</div></div>
  <p class="vide-texte">${m.matelas === null ? "Choisis un montant. 200 € est un bon point de départ." : m.matelas === 0 ? "Sans matelas, le moindre imprévu te met à découvert. À toi de voir." : `Tu finiras le mois avec au moins <b>${eur(m.matelas, { clair: true })}</b>. Je te dirai ce que tu peux mettre de côté au-dessus.`}</p>`;
}

// --- fiche d'une ligne ----------------------------------------------------------
const F = {};
function ligneFeuille() {
  const m = M(), { l, x, neuve } = F, mots = { charges: ["Nouvelle charge", "Loyer, mutuelle…"], depenses: ["Nouveau poste", "Loisirs, cadeaux…"], revenus: ["Nouveau revenu", "Salaire, prime…"] }[l], ch = l === "depenses" ? "budget" : "montant";
  return feuille(neuve ? mots[0] : h(x.nom || "Ligne"), `${champ("Nom", texte("f-nom", x.nom, { ph: mots[1], max: 40, focus: neuve }))}${champ(l === "depenses" ? "Montant prévu ce mois-ci" : "Montant", montant("f-montant", x[ch], { gros: true }))}
  ${m.comptes.length > 1 ? `<div class="champ"><span class="et">Compte</span><div class="puces">${m.comptes.map((c) => `<button class="puce ${x.compte === c.id ? "on" : ""}" data-a="f-compte" data-v="${c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>` : ""}
  ${l === "charges" ? inter("f-etat", x.etat === "inclus", "Déjà passée", { aide: "Elle est déjà déduite du solde que tu as saisi." }) : ""}
  ${l === "revenus" ? inter("f-etat", x.etat === "inclus", "Déjà sur mon compte", { aide: "Il est déjà dans le solde que tu as saisi." }) : ""}
  ${l !== "depenses" ? inter("f-unefois", x.unefois, "Seulement ce mois-ci", { aide: "Je ne la reprendrai pas le mois prochain." }) : ""}`,
  { pied: bouton(neuve ? "Ajouter" : "Enregistrer", "f-ok", { d: {} }) + (neuve ? "" : bouton("Supprimer", "f-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
export function ligneNeuve(l) { Object.assign(F, { l, neuve: true, x: { id: id(), nom: "", icone: { charges: "receipt", depenses: "tag", revenus: "banknote" }[l], compte: compteActif(), ...(l === "depenses" ? { budget: null, ops: [] } : { montant: null, etat: "avenir" }) } }); ouvrir("ligne", ligneFeuille); }
export function ligneOuvrir(l, v) { const x = M()[l].find((y) => y.id === v); if (!x) return; Object.assign(F, { l, neuve: false, x: { ...x } }); ouvrir("ligne", ligneFeuille); }
export function ligneSuppr(l, v) { const x = M()[l].find((y) => y.id === v); if (!x) return; const r = photo(); maj(() => { M()[l] = M()[l].filter((y) => y.id !== v); }); dire(`${x.nom} supprimé`, { annuler: r }); }

const trouver = (l, v) => M()[l].find((y) => y.id === v);
const lu = (el, f) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) f(v); };

agir({
  etape: (d, el) => {
    const m = M(); if (!m) { dire("Choisis d’abord ton parcours."); return aller("choix", {}, { racine: true }); } if (d.v !== "comptes" && !estOk("comptes", m)) { secouer(el); return dire("Commence par tes comptes, le reste en découle.", { ton: "non" }); }
    S.valide = false; aller("etape", { v: d.v });
  },
  "valider-etape": (d, el) => {
    if (S.valide) return;
    const m = M(), e = nav.p.v, manque = manquePour(e, m);
    if (manque) { secouer(el); document.querySelector(".page-etape .vide input[data-euro]")?.focus(); return; }
    // Chaque compte mérite un coup d'œil avant de valider ses charges.
    if (e === "charges" && !m.etapes.charges && !m.reprise) { const reste = m.comptes.find((c) => !S.vus.has(c.id)); if (reste) { S.compte = reste.id; S.vus.add(reste.id); vibrer(); dire(`Et sur « ${compteNom(reste.id)} », il y a des charges ?`); return; } }
    S.valide = true; maj(() => { m.etapes[e] = 1; }); vibrer([12, 40, 24]); pluie(16, el);
    const ici = nav.p.v;
    setTimeout(() => {
      S.valide = false; if (nav.page !== "etape" || nav.p.v !== ici) return;
      const suite = !m.genere && etapesDe(parcours()).find((x) => !estOk(x));
      if (suite) { nav.p = { v: suite }; nav.sens = "avant"; rendre(); scrollTo({ top: 0, behavior: "instant" }); } else retour() || aller("mois", {}, { racine: true });
    }, calme() ? 250 : 900);
  },
  "personne-nom": (d, el) => maj(() => { E.personnes.find((p) => p.id === d.v).nom = el.value.slice(0, 24); }),
  "personne-plus": () => maj(() => { const p = id(); E.personnes.push({ id: p, nom: "", couleur: (E.personnes.length % 6) + 1 }); M().comptes.push(compteNeuf(p, "Compte courant")); setTimeout(() => [...document.querySelectorAll(".personne .p-tete input")].pop()?.focus(), 60); }),
  "commun-plus": () => maj(() => { const p = id(); E.personnes.push({ id: p, nom: "Commun", couleur: 5, commun: true }); M().comptes.push(compteNeuf(p, "Compte joint")); }),
  "personne-suppr": (d) => { const r = photo(), p = E.personnes.find((x) => x.id === d.v); maj(() => { E.personnes = E.personnes.filter((x) => x.id !== d.v); E.actifs.forEach((a) => { if (a.qui === d.v) delete a.qui; }); for (const m of Object.values(E.mois)) if (m === M() || !m.genere) retirerComptes(new Set(m.comptes.filter((c) => c.personne === d.v).map((c) => c.id)), m); }); dire(`${p.nom || "Personne"} supprimé, lignes déplacées`, { annuler: r }); },
  "compte-plus": (d) => maj(() => { const n = M().comptes.filter((c) => c.personne === d.v).length; if (n < 12) M().comptes.push(compteNeuf(d.v, `Compte ${n + 1}`)); }),
  "compte-moins": (d) => { const L = M().comptes.filter((c) => c.personne === d.v); if (L.length < 2) return; const vide = L.filter((c) => c.solde === null).pop(); if (vide) return maj(() => retirerComptes(new Set([vide.id]))); ouvrir("compte-suppr", () => feuille("Quel compte supprimer ?", `<div class="liste-liens">${L.map((c) => bouton(h(c.nom || "Compte"), "compte-suppr", { cl: "creux", icone: "trash-2", d: { v: c.id } })).join("")}</div><p class="aide">Ses charges et ses revenus passent sur ton autre compte.</p>`)); },
  "compte-suppr": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c) return; if (M().comptes.length < 2) return dire("Garde au moins un compte.", { ton: "non" }); const r = photo(); fermer("compte-suppr"); maj(() => retirerComptes(new Set([c.id]))); dire(`${c.nom || "Compte"} supprimé`, { annuler: r }); },
  "compte-nom": (d, el) => maj(() => { trouver("comptes", d.v).nom = el.value.slice(0, 30); }),
  "compte-solde": (d, el) => lu(el, (v) => maj(() => { trouver("comptes", d.v).solde = v; })),
  "compte-signe": (d) => maj(() => { const c = trouver("comptes", d.v); if (c.solde) c.solde = -c.solde; else dire("Écris d’abord le montant du découvert."); }),
  "voir-compte": (d) => { S.compte = d.v; S.vus.add(d.v); rendre(); },
  idee: (d) => { vibrer(8); maj(() => { const base = { id: id(), nom: d.n, icone: d.i, compte: compteActif() }; if (d.l === "depenses") { M().depenses.push({ ...base, budget: null, ops: [] }); } else M()[d.l].push({ ...base, montant: null, etat: d.l === "revenus" && ["Salaire", "Retraite"].includes(d.n) ? "inclus" : "avenir", ...(["Prime", "Remboursement", "Vente d’occasion"].includes(d.n) ? { unefois: true } : {}) }); }); },
  "ligne-neuve": (d) => ligneNeuve(d.l),
  "ligne-ouvrir": (d) => ligneOuvrir(d.l, d.v),
  "ligne-suppr": (d) => ligneSuppr(d.l, d.v),
  "ligne-montant": (d, el) => lu(el, (v) => maj(() => { trouver(d.l, d.v)[d.l === "depenses" ? "budget" : "montant"] = v === null ? null : Math.abs(v); })),
  "depenses-zero": () => maj(() => M().depenses.forEach((x) => { x.budget ??= 0; })),
  "revenu-etat": (d) => maj(() => { trouver("revenus", d.v).etat = d.o; }),
  matelas: (d, el) => lu(el, (v) => maj(() => { M().matelas = v === null ? null : Math.abs(v); })),
  "matelas-curseur": (d, el) => maj(() => { M().matelas = +el.value; }),
  "matelas-mettre": (d) => { vibrer(); maj(() => { M().matelas = +d.v; }); },
  "f-nom": (d, el) => { F.x.nom = el.value; }, "f-montant": (d, el) => lu(el, (v) => { F.x[F.l === "depenses" ? "budget" : "montant"] = v === null ? null : Math.abs(v); }),
  "f-compte": (d) => { F.x.compte = d.v; rendre(); }, "f-etat": () => { F.x.etat = F.x.etat === "inclus" ? "avenir" : "inclus"; rendre(); }, "f-unefois": () => { F.x.unefois = !F.x.unefois; rendre(); },
  "f-ok": (d, el) => {
    const x = { ...F.x, nom: F.x.nom.trim() }; if (!x.nom) { secouer(el); return dire("Donne-lui un nom.", { ton: "non" }); }
    maj(() => { const L = M()[F.l], i = L.findIndex((y) => y.id === x.id); if (i < 0) L.push(x); else L[i] = { ...L[i], ...x }; }); vibrer(); fermer("ligne");
  },
  "f-suppr": () => { fermer("ligne"); ligneSuppr(F.l, F.x.id); },
});
function retirerComptes(partis, m = M()) {
  if (!partis.size) return; m.comptes = m.comptes.filter((c) => !partis.has(c.id)); const a = m.comptes[0]?.id ?? null;
  for (const l of ["charges", "depenses", "revenus"]) m[l].forEach((x) => { if (partis.has(x.compte)) x.compte = a; });
}
