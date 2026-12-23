import { E, M, maj, photo, id, moisNom, deMois, moisReel, parcours, compteNom } from "../etat.js";
import { manquePour, etapesDe, somme, depense, estPassee, marquer, etonnant, garderOps, leJour } from "../calculs/budget.js";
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
  matelas: () => (m.matelas === null ? "À choisir" : m.matelas ? `Jamais moins de ${eur(m.matelas)}` : "Pas de matelas"),
})[e]();

const S = { compte: null, vus: new Set(), valide: false };
const compteActif = () => { const m = M(); if (!m.comptes.some((c) => c.id === S.compte)) S.compte = m.comptes[0]?.id ?? null; return S.compte; };
const sans = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Compte des dépenses : celui qu'elles partagent déjà, sinon le compte commun, sinon le premier.
const compteDepenses = (m = M()) => { const L = new Set(m.depenses.map((d) => d.compte)), j = E.personnes.find((p) => p.commun); return (m.comptes.find((c) => L.size === 1 && L.has(c.id)) || m.comptes.find((c) => c.personne === j?.id) || m.comptes[0])?.id ?? null; };
const compteDe = (l) => (l === "depenses" ? compteDepenses() : compteActif());
// Un mois commencé en cours de route : on demande ce qui reste à dépenser, pas le mois entier.
const entame = (m) => !m.genere && m.cle === moisReel() && new Date().getDate() > 8;
const dernierJour = (cle) => { const [a, x] = cle.split("-").map(Number); return new Date(a, x, 0).getDate(); };
function bulle(m, e) {
  const repris = m.reprise && !m.etapes[e];
  if (e === "depenses" && entame(m)) return `Combien tu penses encore dépenser d’ici le ${dernierJour(m.cle)} ? Ce que tu as déjà payé est déjà sorti de ton solde.`;
  if (e === "depenses" && repris && E.mois[m.reprise]?.partiel) return `Tes montants ${deMois(m.reprise)} étaient pour une fin de mois. Cette fois, mets-les pour le mois entier.`;
  if (e === "revenus" && repris) return `J’ai repris tes revenus ${deMois(m.reprise)}. Vérifie les montants, et dis-moi ce qui est déjà arrivé.`;
  return repris && ["charges", "depenses"].includes(e) ? `J’ai repris tes lignes ${deMois(m.reprise)}. Vérifie, change ce qui a bougé, et valide.` : INFO[e].phrase;
}
// Un montant loin de l'habitude : on demande, on ne bloque pas. « Oui » le garde pour de bon.
const ideeDe = (l, nom) => { const s = sans((nom || "").trim()); return IDEES[l].find(([n]) => s === sans(n) || s === sans(n.split(/[,(]/)[0].trim())); };
const valeur = (l, x) => (l === "depenses" ? x.budget : x.montant);
export function surprise(l, x, m = M()) {
  const v = valeur(l, x), av = E.mois[m.reprise], p = l === "depenses" && av?.partiel ? null : av?.[l].find((y) => y.id === x.id);
  return x.sur !== v && etonnant(v, { repere: ideeDe(l, x.nom)?.[2], avant: p && valeur(l, p) });
}

export function etape() {
  const m = M(), e = nav.p.v, i = INFO[e], L = etapesDe(parcours()), manque = manquePour(e, m), ok = estOk(e, m) || S.valide;
  return `<section class="page-etape" data-k="etape-${e}"><div class="fil" aria-hidden="true">${L.map((x) => `<i class="${estOk(x, m) ? "ok" : ""} ${x === e ? "ici" : ""}"></i>`).join("")}</div>
  <div class="titre-etape">${pastille(i.icone, i.teinte, 52)}<div><small>Étape ${L.indexOf(e) + 1} sur ${L.length} · ${moisNom(m.cle)}</small><h1>${i.nom}</h1></div></div>
  ${parle(bulle(m, e))}
  ${{ comptes, charges, depenses, revenus, matelas }[e](m)}
  <div class="collant"><button class="btn large valide ${ok ? "ok" : manque ? "" : "pret"}" data-a="valider-etape">${ico(manque ? "pencil" : "check", 22)}<span>${ok ? "OK, tout est renseigné" : manque || "Je valide cette étape"}</span></button></div></section>`;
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
// Une idée disparaît seulement du compte où elle est déjà : dans un couple, chacun a son salaire et son téléphone.
const idees = (cle, m) => {
  const c = compteDe(cle), deja = new Set(m[cle].filter((x) => m.comptes.length < 2 || x.compte === c).map((x) => sans(x.nom)));
  return `<div class="idees">${IDEES[cle].filter(([n]) => !deja.has(sans(n))).map(([n, i]) => `<button class="puce" data-k="${h(n)}" data-a="idee" data-l="${cle}" data-n="${h(n)}" data-i="${i}">${ico(i, 18)}${n}</button>`).join("")}<button class="puce neuve" data-k="+" data-a="ligne-neuve" data-l="${cle}">${ico("plus", 18)}Autre chose</button></div>`;
};
const rang = (cle, x, i, { plus = "", sous = "" } = {}) => {
  const v = valeur(cle, x);
  return `<div class="l-bloc" data-k="${x.id}"><div class="ligne ${v === null ? "vide" : ""}">${pastille(x.icone || "package", i, 40)}<button class="l-nom" data-a="ligne-ouvrir" data-l="${cle}" data-v="${x.id}"><b>${h(x.nom)}</b>${plus}</button>${montant("ligne-montant", v, { d: { l: cle, v: x.id, pos: 1 }, ph: "?", nom: x.nom })}<button class="rond sobre" data-a="ligne-suppr" data-l="${cle}" data-v="${x.id}" aria-label="Supprimer ${h(x.nom)}">${ico("x", 18)}</button></div>${sous}
  ${surprise(cle, x) ? `<div class="etonne"><span>${eur(v)} pour « ${h(x.nom)} », c’est bien ça ?</span><button data-a="montant-sur" data-l="${cle}" data-v="${x.id}">Oui</button></div>` : ""}</div>`;
};
const quand = (x) => [leJour(x.jour), x.unefois ? "ce mois-ci seulement" : ""].filter(Boolean).join(" · ");

function charges(m) {
  const a = compteActif(), multi = m.comptes.length > 1, jour = new Date().getDate(); S.vus.add(a);
  const L = multi ? m.charges.filter((c) => c.compte === a) : m.charges, tout = !m.genere && m.cle === moisReel() && jour > 5;
  return `${onglets(m, "charges")}${L.length ? `<div class="carte liste">${L.map((c) => { const ok = estPassee(c); return rang("charges", c, 7, { sous: `<div class="l-sous"><button class="bascule ${ok ? "on" : ""}" data-a="charge-etat" data-v="${c.id}" role="switch" aria-checked="${ok}" aria-label="${h(c.nom)}, déjà passée"><span>${ico(ok ? "check" : "clock", 15)}${ok ? "déjà passée" : "à venir"}</span></button><small>${quand(c)}</small></div>` }); }).join("")}</div>
  ${tout && L.some((c) => c.montant) && !m.charges.some(estPassee) ? `<button class="bandeau" data-a="charges-passees">${pastille("check-check", 3, 40)}<span><b>On est le ${jour} : tout est déjà passé ?</b><small>Touche ici${multi ? ", pour tous tes comptes" : ""}. Tu corriges ensuite ligne par ligne.</small></span>${ico("chevron-right", 20)}</button>` : `<p class="aide">${ico("hand", 16)} Déjà sortie de ton compte ? Touche « à venir » sous la charge.</p>`}` : `<p class="vide-texte">Rien pour l’instant sur ${multi ? `« ${h(compteNom(a, m))} »` : "ton compte"}.</p>`}
  <h3>Ajouter en un geste</h3>${idees("charges", m)}
  <div class="total"><span>Total de mes charges</span><b data-n="${somme(m.charges, (c) => c.montant)}"></b></div>`;
}
function depenses(m) {
  const L = [...m.depenses.filter((d) => !d.fin), ...m.depenses.filter((d) => d.fin)], multi = m.comptes.length > 1, melange = new Set(L.map((d) => d.compte)).size > 1, c0 = compteDepenses(m);
  return `${multi && L.length ? `<div class="champ"><span class="et">Payées depuis</span><div class="puces comptes">${m.comptes.map((c) => `<button class="puce ${!melange && c.id === c0 ? "on" : ""}" aria-pressed="${!melange && c.id === c0}" data-a="depenses-compte" data-v="${c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>` : ""}
  ${L.length ? `<div class="carte liste">${L.map((d) => { const t = [melange && multi ? h(compteNom(d.compte, m)) : "", quand(d)].filter(Boolean).join(" · "); return rang("depenses", d, 2, { plus: t ? `<span class="mini-etat">${t}</span>` : "" }); }).join("")}</div>` : `<p class="vide-texte">Aucun poste pour l’instant.</p>`}
  ${m.depenses.some((d) => d.budget === null) ? bouton("Mettre 0 € aux postes vides", "depenses-zero", { cl: "creux", icone: "check-check" }) : ""}
  <h3>Ajouter un poste</h3>${idees("depenses", m)}
  <div class="total"><span>${entame(m) ? `Total d’ici le ${dernierJour(m.cle)}` : "Total prévu"}</span><b data-n="${somme(m.depenses, (c) => c.budget)}"></b></div>`;
}
function revenus(m) {
  const a = compteActif(), multi = m.comptes.length > 1, L = multi ? m.revenus.filter((c) => c.compte === a) : m.revenus, n = m.revenus.filter((r) => !r.etat).length;
  return `${onglets(m, "revenus")}${n > 1 ? `<div class="l-tous"><div class="duo">${bouton("Tout est arrivé", "revenus-tous", { cl: "creux", icone: "check-check", d: { o: 1 } })}${bouton("Rien n’est arrivé", "revenus-tous", { cl: "creux", icone: "clock" })}</div>${multi ? `<p class="aide">Pour les ${n} revenus à confirmer, sur tous tes comptes.</p>` : ""}</div>` : ""}
  ${L.map((r) => `<div class="carte revenu ${r.etat ? "" : "a-dire"}" data-k="${r.id}">${rang("revenus", r, 3, { plus: quand(r) ? `<span class="mini-etat">${quand(r)}</span>` : "" })}${segments("revenu-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], r.etat ? (estPassee(r) ? "1" : "0") : "", { d: { v: r.id }, nom: `${r.nom} : arrivé ou pas encore` })}</div>`).join("") || `<p class="vide-texte">Rien pour l’instant${multi ? ` sur « ${h(compteNom(a, m))} »` : ""}.</p>`}
  ${m.revenus.some((r) => r.etat === "inclus") ? `<p class="aide">${ico("info", 16)} « Déjà sur mon compte » : il est dans ton solde, je ne le compte pas deux fois.</p>` : ""}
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
  <p class="vide-texte">${m.matelas === null ? "Choisis un montant. 200 € est un bon point de départ." : m.matelas === 0 ? "Sans matelas, le moindre imprévu te met à découvert. À toi de voir." : `Ton but : finir le mois avec au moins <b>${eur(m.matelas, { clair: true })}</b>. Je te dirai ce que tu peux mettre de côté au-dessus.`}</p>`;
}

// --- fiche d'une ligne ----------------------------------------------------------
const F = {};
function ligneFeuille() {
  const m = M(), { l, x, neuve } = F, mots = { charges: ["Nouvelle charge", "Loyer, mutuelle…"], depenses: ["Nouveau poste", "Loisirs, cadeaux…"], revenus: ["Nouveau revenu", "Salaire, prime…"] }[l], ch = l === "depenses" ? "budget" : "montant", la = l === "charges" ? "la" : "le";
  return feuille(neuve ? mots[0] : h(x.nom || "Ligne"), `${champ("Nom", texte("f-nom", x.nom, { ph: mots[1], max: 40, focus: neuve }))}${champ(l !== "depenses" ? "Montant" : entame(m) ? `Montant d’ici le ${dernierJour(m.cle)}` : "Montant prévu ce mois-ci", montant("f-montant", x[ch], { gros: true, d: { pos: 1 } }))}
  ${m.comptes.length > 1 ? `<div class="champ"><span class="et">Compte</span><div class="puces">${m.comptes.map((c) => `<button class="puce ${x.compte === c.id ? "on" : ""}" data-a="f-compte" data-v="${c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>` : ""}
  ${l === "charges" ? inter("f-etat", estPassee(x), "Déjà passée", { aide: m.genere ? "" : "Elle est déjà déduite du solde que tu as saisi.", d: { o: estPassee(x) ? 0 : 1 } }) : ""}
  ${l === "revenus" ? segments("f-etat", [["1", "Déjà sur mon compte"], ["0", "Pas encore"]], x.etat ? (estPassee(x) ? "1" : "0") : "", { nom: "Arrivé ou pas encore" }) : ""}
  ${l !== "depenses" && m.genere && estPassee(x) ? inter("f-dedans", x.etat === "inclus", "Mon solde en tient déjà compte", { aide: `Active si c’était passé avant de recopier ton solde de ${eur(somme(m.comptes, (c) => c.solde))}.` }) : ""}
  ${l !== "depenses" ? `<div class="f-jour"><span class="et">Quel jour du mois ?</span>${texte("f-jour", F.jour, { ph: "Facultatif", max: 2, type: "tel" })}</div>` : ""}
  ${inter("f-unefois", x.unefois, "Seulement ce mois-ci", { aide: `Je ne ${la} reprendrai pas le mois prochain.` })}`,
  { pied: bouton(neuve ? "Ajouter" : "Enregistrer", "f-ok", { d: {} }) + (neuve ? "" : bouton("Supprimer", "f-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
export function ligneNeuve(l) { Object.assign(F, { l, neuve: true, jour: "", x: { id: id(), nom: "", icone: { charges: "receipt", depenses: "tag", revenus: "banknote" }[l], compte: compteDe(l), ...(l === "depenses" ? { budget: null, ops: [] } : { montant: null, etat: l === "revenus" ? null : "avenir" }) } }); ouvrir("ligne", ligneFeuille); }
export function ligneOuvrir(l, v) { const x = M()[l].find((y) => y.id === v); if (!x) return; Object.assign(F, { l, neuve: false, jour: x.jour ?? "", x: { ...x } }); ouvrir("ligne", ligneFeuille); }
// Un poste avec des dépenses notées ne disparaît pas sans prévenir.
export function ligneSuppr(l, v, quoi) {
  const x = M()[l].find((y) => y.id === v); if (!x) return;
  if (l === "depenses" && x.ops?.length && !quoi) return ouvrir("poste-suppr", () => posteSuppr(v), { petite: true });
  const r = photo(); fermer("poste-suppr"); fermer("env");
  maj(() => { const m = M(); if (quoi === "garder") m.depenses = garderOps(m, v, id()).depenses; else m[l] = m[l].filter((y) => y.id !== v); });
  dire(quoi === "garder" ? `${x.nom} supprimé, dépenses gardées` : `${x.nom} supprimé`, { annuler: r });
}
function posteSuppr(v) {
  const x = M().depenses.find((d) => d.id === v); if (!x) return feuille("Poste supprimé", "");
  const n = x.ops.length, autre = x.fin || x.nom === "Autres dépenses";
  return feuille(`Supprimer « ${h(x.nom)} » ?`, `<p class="doux">Tu y as noté ${pluriel(n, "dépense")}, ${eur(depense(x))} en tout.${autre ? "" : " Je peux les ranger dans « Autres dépenses » pour que ton reste soit juste."}</p>`, { pied: (autre ? "" : bouton("Garder les dépenses", "poste-suppr", { d: { v, o: "garder" }, icone: "check" })) + bouton("Tout supprimer", "poste-suppr", { cl: "creux rouge", d: { v, o: "tout" }, icone: "trash-2" }) });
}

const trouver = (l, v) => M()[l].find((y) => y.id === v);
const dit = (l, si, passee) => maj(() => { const m = M(); m[l] = m[l].map((x) => (si(x) ? marquer(m, x, passee) : x)); });
// Amène à la première ligne à compléter, même si elle est sur un autre compte.
function versTrou(m, e) {
  const L = Array.isArray(m[e]) ? m[e] : [], t = L.find((x) => (e === "comptes" ? x.solde : valeur(e, x)) == null), x = t || (e === "revenus" && L.find((r) => !r.etat)); if (!x) return;
  if (["charges", "revenus"].includes(e) && x.compte !== compteActif() && m.comptes.length > 1) { S.compte = x.compte; rendre(); }
  setTimeout(() => { const el = document.querySelector(`main [data-k="${x.id}"]`); if (t) el?.querySelector("input[data-euro]")?.focus(); else { el?.scrollIntoView({ block: "center", behavior: calme() ? "instant" : "smooth" }); secouer(el); } }, 60);
}
const lu = (el, f) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) f(v); };

agir({
  etape: (d, el) => {
    const m = M(); if (!m) { dire("Choisis d’abord ton parcours."); return aller("choix", {}, { racine: true }); } if (d.v !== "comptes" && !estOk("comptes", m)) { secouer(el); return dire("Commence par tes comptes, le reste en découle.", { ton: "non" }); }
    S.valide = false; aller("etape", { v: d.v });
  },
  "valider-etape": (d, el) => {
    if (S.valide) return;
    const m = M(), e = nav.p.v, manque = manquePour(e, m);
    if (manque) { secouer(el); return versTrou(m, e); }
    // Chaque compte mérite un coup d'œil avant de valider ses charges.
    if (e === "charges" && !m.etapes.charges && !m.reprise) { const reste = m.comptes.find((c) => !S.vus.has(c.id)); if (reste) { S.compte = reste.id; S.vus.add(reste.id); vibrer(); dire(`Et sur « ${compteNom(reste.id)} », il y a des charges ?`); return; } }
    S.valide = true; maj(() => { m.etapes[e] = 1; if (e === "depenses" && !m.genere) { if (entame(m)) m.partiel = true; else delete m.partiel; } }); vibrer([12, 40, 24]); pluie(16, el);
    const ici = nav.p.v;
    setTimeout(() => {
      S.valide = false; if (nav.page !== "etape" || nav.p.v !== ici) return;
      const suite = !m.genere && etapesDe(parcours()).find((x) => !estOk(x));
      if (suite) { nav.p = { v: suite }; nav.sens = "avant"; rendre(); scrollTo({ top: 0, behavior: "instant" }); } else retour() || aller("mois", {}, { racine: true });
    }, calme() ? 250 : 900);
  },
  "personne-nom": (d, el) => maj(() => { E.personnes.find((p) => p.id === d.v).nom = el.value.slice(0, 24); }),
  "personne-plus": () => maj(() => { const p = id(); E.personnes.push({ id: p, nom: "", couleur: (E.personnes.length % 6) + 1 }); M().comptes.push(compteNeuf(p, "Compte courant")); setTimeout(() => [...document.querySelectorAll(".personne .p-tete input")].pop()?.focus(), 60); }),
  "commun-plus": () => maj(() => { const p = id(); const c = compteNeuf(p, "Compte joint"); E.personnes.push({ id: p, nom: "Commun", couleur: 5, commun: true }); M().comptes.push(c); M().depenses.forEach((d) => { if (d.budget === null && !d.ops?.length) d.compte = c.id; }); }),
  "personne-suppr": (d) => { const r = photo(), p = E.personnes.find((x) => x.id === d.v); maj(() => { E.personnes = E.personnes.filter((x) => x.id !== d.v); E.actifs.forEach((a) => { if (a.qui === d.v) delete a.qui; }); for (const m of Object.values(E.mois)) if (m === M() || !m.genere) retirerComptes(new Set(m.comptes.filter((c) => c.personne === d.v).map((c) => c.id)), m); }); dire(`${p.nom || "Personne"} supprimé, lignes déplacées`, { annuler: r }); },
  "compte-plus": (d) => maj(() => { const n = M().comptes.filter((c) => c.personne === d.v).length; if (n < 12) M().comptes.push(compteNeuf(d.v, `Compte ${n + 1}`)); }),
  "compte-moins": (d) => { const L = M().comptes.filter((c) => c.personne === d.v); if (L.length < 2) return; const vide = L.filter((c) => c.solde === null).pop(); if (vide) return maj(() => retirerComptes(new Set([vide.id]))); ouvrir("compte-suppr", () => feuille("Quel compte supprimer ?", `<div class="liste-liens">${L.map((c) => bouton(h(c.nom || "Compte"), "compte-suppr", { cl: "creux", icone: "trash-2", d: { v: c.id } })).join("")}</div><p class="aide">Ses charges et ses revenus passent sur ton autre compte.</p>`)); },
  "compte-suppr": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c) return; if (M().comptes.length < 2) return dire("Garde au moins un compte.", { ton: "non" }); const r = photo(); fermer("compte-suppr"); maj(() => retirerComptes(new Set([c.id]))); dire(`${c.nom || "Compte"} supprimé`, { annuler: r }); },
  "compte-nom": (d, el) => maj(() => { trouver("comptes", d.v).nom = el.value.slice(0, 30); }),
  "compte-solde": (d, el) => lu(el, (v) => maj(() => { trouver("comptes", d.v).solde = v; })),
  "compte-signe": (d) => maj(() => { const c = trouver("comptes", d.v); if (c.solde) c.solde = -c.solde; else dire("Écris d’abord le montant du découvert."); }),
  "voir-compte": (d) => { S.compte = d.v; S.vus.add(d.v); rendre(); },
  idee: (d) => {
    vibrer(8); const base = { id: id(), nom: d.n, icone: d.i, compte: compteDe(d.l) };
    maj(() => { M()[d.l].push(d.l === "depenses" ? { ...base, budget: null, ops: [] } : { ...base, montant: null, etat: d.l === "revenus" ? null : "avenir", ...(["Prime", "Remboursement", "Vente d’occasion"].includes(d.n) ? { unefois: true } : {}) }); });
    setTimeout(() => document.querySelector(`main [data-k="${base.id}"] input[data-euro]`)?.focus(), 60);
  },
  "ligne-neuve": (d) => ligneNeuve(d.l),
  "ligne-ouvrir": (d) => ligneOuvrir(d.l, d.v),
  "ligne-suppr": (d) => ligneSuppr(d.l, d.v),
  "ligne-montant": (d, el) => lu(el, (v) => maj(() => { trouver(d.l, d.v)[d.l === "depenses" ? "budget" : "montant"] = v === null ? null : Math.abs(v); })),
  "depenses-zero": () => maj(() => M().depenses.forEach((x) => { x.budget ??= 0; })),
  "depenses-compte": (d) => { const r = photo(); vibrer(8); maj(() => M().depenses.forEach((x) => { x.compte = d.v; })); dire(`Dépenses payées depuis « ${compteNom(d.v)} »`, { annuler: r }); },
  "montant-sur": (d) => maj(() => { const x = trouver(d.l, d.v); x.sur = valeur(d.l, x); }),
  "revenu-etat": (d) => { vibrer(8); dit("revenus", (x) => x.id === d.v, d.o === "1"); },
  "revenus-tous": (d) => { const r = photo(), n = M().revenus.filter((x) => !x.etat).length; vibrer(); dit("revenus", (x) => !x.etat, !!d.o); dire(d.o ? `${n} revenus arrivés` : `${n} revenus à venir`, { annuler: r }); },
  "charge-etat": (d) => { vibrer(8); dit("charges", (x) => x.id === d.v, !estPassee(trouver("charges", d.v))); },
  "charges-passees": () => { const r = photo(), j = new Date().getDate(), si = (x) => !estPassee(x) && (!x.jour || x.jour <= j), n = M().charges.filter(si).length; vibrer(); dit("charges", si, true); dire(`${pluriel(n, "charge")} déjà passée${n > 1 ? "s" : ""}`, { annuler: r }); },
  matelas: (d, el) => lu(el, (v) => maj(() => { M().matelas = v === null ? null : Math.abs(v); })),
  "matelas-curseur": (d, el) => maj(() => { M().matelas = +el.value; }),
  "matelas-mettre": (d) => { vibrer(); maj(() => { M().matelas = +d.v; }); },
  "f-nom": (d, el) => { F.x.nom = el.value; }, "f-montant": (d, el) => lu(el, (v) => { F.x[F.l === "depenses" ? "budget" : "montant"] = v === null ? null : Math.abs(v); }),
  "f-compte": (d) => { F.x.compte = d.v; rendre(); }, "f-etat": (d) => { F.x = marquer(M(), F.x, d.o === "1"); rendre(); }, "f-dedans": () => { F.x.etat = F.x.etat === "inclus" ? "passe" : "inclus"; rendre(); },
  "f-jour": (d, el) => { F.jour = el.value; }, "poste-suppr": (d) => ligneSuppr("depenses", d.v, d.o),
  "f-unefois": () => { F.x.unefois = !F.x.unefois; rendre(); },
  "f-ok": (d, el) => {
    const x = { ...F.x, nom: F.x.nom.trim() }, non = (t) => { secouer(el); dire(t, { ton: "non" }); }, j = String(F.jour).trim(); if (!x.nom) return non("Donne-lui un nom.");
    // Mois déjà généré : une ligne incomplète fausserait le reste affiché.
    if (M().genere && valeur(F.l, x) == null) return non("Mets un montant. 0 € si tu ne sais pas encore.");
    if (M().genere && F.l === "revenus" && !x.etat) return non("Dis-moi s’il est déjà arrivé.");
    if (j && !(/^\d+$/.test(j) && +j >= 1 && +j <= 31)) return non("Le jour va de 1 à 31."); if (j) x.jour = +j; else delete x.jour;
    maj(() => { const L = M()[F.l], i = L.findIndex((y) => y.id === x.id); if (i < 0) L.push(x); else L[i] = { ...x, ...(L[i].ops ? { ops: L[i].ops } : {}) }; }); vibrer(); fermer("ligne");
  },
  "f-suppr": () => { fermer("ligne"); ligneSuppr(F.l, F.x.id); },
});
function retirerComptes(partis, m = M()) {
  if (!partis.size) return; m.comptes = m.comptes.filter((c) => !partis.has(c.id)); const a = m.comptes[0]?.id ?? null;
  for (const l of ["charges", "depenses", "revenus"]) m[l].forEach((x) => { if (partis.has(x.compte)) x.compte = a; });
}
