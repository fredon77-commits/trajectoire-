// Les niveaux, les quêtes, le rôle et les deux mois offerts : les morceaux que la page « Mes récompenses » assemble (recompenses.js). Tout est facultatif : un interrupteur les range, et rien ne se perd.
import { E, maj, auj, enDemo, parcours, premium, enregistrer } from "../etat.js";
import { GRADES, CADEAU, CLES, MILLES, ROLES, ESCALES, QUETES } from "../contenu/niveaux.js";
import { niveau, quetes, aVoir, aFaire, carnet, cadeau, cadeauPrevu, cles, resteCadeau } from "../calculs/niveaux.js";
import { suivante } from "../calculs/chemin.js";
import { LECONS } from "../contenu/lecons.js";
import { vente, activerCadeau } from "../services/achats.js";
import { ico, agir, aller, bouton, pastille, barre, feuille, ouvrir, fermer, dire, vibrer, pluie, pluriel, faire, data, dateLongue, calme, rendre } from "../ui.js";
import { pepite } from "../pepite.js";
import { demarrer } from "./intro.js";
import { medailles, moi } from "./plus.js";

/** Ce qui est déplié dans « Mes récompenses », le temps de la visite. */
export const PLI = { niveau: false, badges: false };
const V = { n: null }, long = (iso) => dateLongue(auj(new Date(iso))), milles = (n) => pluriel(n, "mille");
/** Les niveaux, les quêtes et le coffre commencent au deuxième choix, « Budget et épargne ». Dans « Mon budget », il n'y a que les badges. Et la personne peut toujours les ranger. */
export const niveauxVus = () => E.reglages.niveaux !== false && parcours() !== "budget";
const role = () => ROLES.find((r) => r.id === E.chemin.role) || null;

/** Le grade, la jauge, ce qu'il manque. */
export function carteGrade() {
  const N = niveau(moi()), r = role();
  return `<div class="carte rc-grade" data-k="rc-grade"><div class="ap-haut nv-haut"><span class="nv-ecusson" style="--part:${N.part}%"><i>${ico(N.grade.icone, 34)}</i></span><div><small>Niveau ${N.n} sur ${N.sur}${r ? ` · ${r.nom}` : ""}</small><h3>${N.grade.nom}</h3><p>${N.grade.dit}</p></div></div>
  <div class="nv-jauge" role="img" aria-label="${N.suivant ? `${milles(N.milles)}, il en manque ${N.reste} pour devenir ${N.suivant.nom}` : `${milles(N.milles)}, le plus haut niveau`}"><b style="width:${N.part}%"></b></div>
  <div class="nv-sous"><small>${N.suivant ? `<b>${milles(N.milles)}</b> (tes points), encore ${N.reste} avant « ${N.suivant.nom} »` : `<b>${milles(N.milles)}</b>, tu es au plus haut`}</small><button class="lien" data-a="niveau-comment">Comment ça marche</button></div></div>`;
}

// --- les quêtes ---
const compte = (q) => (q.sur && !q.fait ? `<span class="ap-compte">${barre((q.n / q.sur) * 100, { nom: `${q.n} sur ${q.sur}`, cl: "vert" })}<em>${q.n} sur ${q.sur}</em></span>` : "");
const rangQuete = (q) => `<button class="nv-q ${q.fait ? "ok" : ""}" data-k="q-${q.id}"${data({ a: q.fait ? "quete-faite" : "quete", v: q.id })}><i>${ico(q.fait ? "check" : q.icone, 20)}</i><span><b>${q.nom}</b><small>${q.fait ? "C’est fait." : q.dit}</small>${compte(q)}</span><em>+${MILLES.quete.n}</em></button>`;
export function carteQuetes() {
  const e = moi(), L = aVoir(e), F = aFaire(e), n = L.filter((q) => q.fait).length, r = role(); if (!F.length) return `<div class="titre-bloc"><h2>Mes quêtes</h2><button class="lien" data-a="quetes">Les revoir</button></div><p class="doux">Tu les as toutes réussies. Bravo.</p>`;
  return `<div class="titre-bloc"><h2>Mes quêtes</h2><button class="lien" data-a="quetes">${n} sur ${L.length}</button></div><p class="doux">Chaque quête réussie te fait monter de niveau.</p><div class="carte nv-quetes" data-k="quetes">${F.map(rangQuete).join("")}</div>${r ? `<button class="lien" data-a="roles">${r.nom} : changer de rôle</button>` : ""}`;
}
const feuilleQuetes = () => { const L = aVoir(moi()), faites = L.filter((q) => q.fait), reste = L.filter((q) => !q.fait); return feuille("Mes quêtes", `<p class="doux">Fais celles que tu veux, dans l’ordre que tu veux.</p>${reste.length ? `<div class="nv-quetes">${reste.map(rangQuete).join("")}</div>` : ""}${faites.length ? `<h3>Réussies</h3><div class="nv-quetes">${faites.map(rangQuete).join("")}</div>` : ""}`, { sous: `${faites.length} sur ${L.length}` }); };
const feuilleRoles = () => feuille("Ton rôle à bord", `<p class="doux">Il change seulement les quêtes que je te propose en premier. Tu peux en changer quand tu veux.</p><div class="nv-roles" role="radiogroup" aria-label="Ton rôle à bord">${ROLES.map((r, i) => { const on = E.chemin.role === r.id; return `<button class="nv-role ${on ? "on" : ""}" role="radio" aria-checked="${on}" data-a="role" data-v="${r.id}">${pastille(r.icone, i + 1, 52)}<b>${r.nom}</b><small>${r.dit}</small></button>`; }).join("")}</div>`);

// --- les deux mois offerts ---
const suite = (P) => (P.sorte === "seul" ? `S’arrête tout seul le ${long(P.fin)}.` : P.sorte === "annee" ? `Ils s’ajoutent à ton année, qui finira le ${long(P.fin)}.` : `Tes 2 prochains prélèvements passent à 0 €. Le prix normal reprend le ${long(P.fin)}.`);
export const boutonCadeau = () => { const P = cadeauPrevu(E.abo, Date.now()); return `${bouton("Activer mes 2 mois offerts", "cadeau-activer", { icone: "gift" })}<p class="nv-petit">${P.sorte === "seul" ? "Sans carte bancaire. " : ""}${suite(P)}</p>`; };
/** Le coffre se propose à partir du deuxième choix, « Budget et épargne ». Dans « Mon budget », la page « Mes récompenses » dit qu'il existe et où il commence : les clés déjà gagnées attendent. */
export const propose = () => vente() && parcours() !== "budget";
export const ESSAI_DIT = `<p class="nv-petit">Version d’essai : récompense simulée.</p>`;
/** Où en sont les 2 mois offerts, une fois activés. null sinon. */
export const offre = () => resteCadeau(E.chemin.cadeau, Date.now());
/** Le badge des 2 mois : les jours qui restent au milieu, l'anneau doré qui se vide autour. */
export const badgeOr = (R, petit = false) => `<span class="rc-med ${R.etat} ${petit ? "petit" : ""}" style="--part:${R.part}%" aria-hidden="true"><i>${R.etat === "encours" ? `<b>${R.jours}</b><small>${R.jours > 1 ? "jours" : "jour"}</small>` : ico(R.etat === "fini" ? "check" : "gift", petit ? 22 : 42)}</i></span>`;
export const coffre = (ouvert = false) => `<svg class="nv-cof ${ouvert ? "ouvert" : ""}" viewBox="0 0 72 64" width="72" height="64" aria-hidden="true">${ouvert ? `<path class="nv-lueur" d="M12 30L4 4h64l-8 26Z" fill="#FFD977" opacity=".4"/>` : ""}<g class="nv-couvercle"><path d="M8 30V22A14 14 0 0 1 22 8h28a14 14 0 0 1 14 14v8Z" fill="#B4673A"/><path d="M18 9v21M54 9v21" stroke="#F2C24B" stroke-width="5"/></g><path d="M8 32h56v22a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4Z" fill="#9A5430"/><path d="M18 32v26M54 32v26" stroke="#F2C24B" stroke-width="5"/><rect x="28" y="27" width="16" height="17" rx="4" fill="#F2C24B"/><circle cx="36" cy="34" r="2.600" fill="#5A2E17"/><path d="M36 35v5" stroke="#5A2E17" stroke-width="2.600" stroke-linecap="round"/></svg>`;
export const rangCle = (k) => { const dit = k.id === "grade" ? `niveau ${k.n} sur ${k.sur}` : `${k.n} sur ${k.sur}`; return `<button class="nv-q ${k.fait ? "ok" : ""}" data-k="cle-${k.id}"${data({ a: "cle", v: k.id })}><i>${ico(k.fait ? "key-round" : k.icone, 20)}</i><span><b>${k.nom}</b><small>${k.fait ? "Elle est à toi." : `${k.dit}.`}</small>${k.fait ? "" : `<span class="ap-compte">${barre((k.n / k.sur) * 100, { nom: dit, cl: "vert" })}<em>${dit}</em></span>`}</span></button>`; };
/** Sous une leçon : ce que la réponse change pour la clé du savoir. "" quand il n'y a rien à en dire. */
export function motDeCle(id, juste) {
  if (!propose() || !niveauxVus() || enDemo()) return ""; const C = cadeau(moi()), k = C.cles.find((x) => x.id === "savoir"); if (C.pris || (k.fait && E.chemin.justes[id] !== auj())) return "";
  return E.chemin.justes[id] ? (juste && E.chemin.justes[id] === auj() ? (k.fait ? "Tu as la clé du savoir." : `Clé du savoir : ${k.n} sur ${k.sur}.`) : "") : "Refais-la un autre jour : juste, elle comptera pour la clé du savoir.";
}

// --- monter d'un niveau ---
/** Sur la page du mois : un niveau gagné, dit une seule fois. */
export function carteNiveau() {
  if (enDemo() || !niveauxVus()) return ""; const N = niveau(moi()); if (!N.monte) return "";
  return `<button class="carte ap-carte nv-carte" data-k="nv-carte" data-a="niveau-fete"><span class="nv-ecusson petit" style="--part:${N.part}%"><i>${ico(N.grade.icone, 22)}</i></span><span><small>Niveau ${N.n} sur ${N.sur}${propose() && !E.chemin.cadeau ? `, ${pluriel(cadeau(moi()).cles.filter((k) => k.fait).length, "clé")} sur ${CLES.length}` : ""}</small><b>Te voilà ${N.grade.nom} !</b></span>${ico("chevron-right", 20)}</button>`;
}
/** Un badge gagné se dit une fois, sur la page du mois, dans tous les parcours. Celui des 2 mois a sa propre fête. */
const nouveau = () => (enDemo() || E.reglages.niveaux === false || !E.chemin.badges ? null : medailles().L.find((x) => x[3] && x[0] !== "gift" && !E.chemin.badges[x[0]]) || null);
export function carteBadge() { const x = nouveau(); return x ? `<button class="carte ap-carte nv-carte" data-k="nv-badge" data-a="badge-neuf" data-v="${x[0]}"><span class="rc-coupe petit">${ico(x[0], 22)}</span><span><small>Badge gagné</small><b>${x[1]}</b></span>${ico("chevron-right", 20)}</button>` : ""; }
const feuilleBadge = () => { const x = medailles().L.find((y) => y[0] === V.badge); return x ? feuille("Badge gagné !", `<div class="ap-fete nv-fete"><span class="rc-coupe grand">${ico(x[0], 58)}</span><h3>${x[1]}</h3><p>${x[2]}. C’est fait, il est à toi.</p></div>`, { pied: bouton("Super", "fermer") + bouton("Voir mes badges", "badge-tous", { cl: "creux" }) }) : feuille("Badge", ""); };
const feuilleCoffre = () => feuille("Le coffre de Pépite", `<div class="ap-fete nv-fete"><span class="nv-grand-coffre">${coffre(true)}</span><h3>2 mois offerts</h3><p>Le parcours Patrimoine en entier. Tu les as gagnés en apprenant.</p><div class="nv-cadeau pret">${boutonCadeau()}<p class="nv-petit">Version d’essai : récompense simulée.</p></div></div>`, { pied: bouton("Plus tard", "fermer", { cl: "creux" }) });
function feuilleFete() {
  const N = niveau(moi()), g = GRADES[V.n - 1] || N.grade, C = propose() ? cadeau(moi()) : { libre: false };
  return feuille(`Niveau ${V.n}`, `<div class="ap-fete nv-fete"><span class="nv-ecusson grand" style="--part:100%"><i>${ico(g.icone, 58)}</i></span><h3>${g.nom}</h3><p>${g.dit}</p>${C.libre ? `<div class="nv-cadeau pret"><div><b>Et tu gagnes 2 mois offerts</b><p>Le parcours Patrimoine en entier.</p>${boutonCadeau()}<p class="nv-petit">Version d’essai : récompense simulée.</p></div></div>` : `${V.n === CADEAU && propose() && !C.pris ? `<p class="note-ok">${ico("key-round", 18)} Tu gagnes la clé du niveau, pour le coffre de Pépite.</p>` : ""}${N.suivant ? `<p class="doux">Encore ${milles(N.reste)} avant « ${N.suivant.nom} ». Rien ne presse.</p>` : ""}`}</div>`, { pied: C.libre ? bouton("Plus tard", "fermer", { cl: "creux" }) : bouton("Super", "fermer") + bouton("Voir mes récompenses", "niveau-voir", { cl: "creux" }) });
}
const feuilleComment = () => { const r = parcours() === "patrimoine" ? 2 : 0, N = niveau(moi()), C = new Map(carnet(moi()).lignes.map((x) => [x.id, x])); return feuille("Comment ça marche", `<p>Tu apprends, tu découvres, tu gagnes des milles. Les milles font monter ton niveau. C’est facultatif : le site marche pareil sans.</p>
  <div class="nv-bareme">${Object.entries(MILLES).filter(([, x]) => (x.de ?? 0) <= r).map(([id, x]) => `<p><span>${x.d}${C.get(id)?.n ? `<small>déjà ${milles(C.get(id).milles)} à toi</small>` : ""}</span><b>+${x.n}</b></p>`).join("")}</div><p class="aide">${ico("info", 16)} <span>Aucun mille pour acheter, vendre, verser ou posséder plus. Un niveau gagné le reste.</span></p>
  <h3>Les huit niveaux</h3><ol class="nv-grades">${GRADES.map((g, i) => `<li class="${i + 1 < N.n ? "ok" : i + 1 === N.n ? "ici" : ""}"><i>${ico(g.icone, 20)}</i><b>${g.nom}</b><small>${i + 1 === N.n ? "Tu es ici" : g.des ? `dès ${g.des.toLocaleString("fr-FR")} milles` : "le départ"}</small></li>`).join("")}</ol>`); };

/** Un badge ou un niveau gagné se montre le jour où il arrive. Le lendemain, il est rangé avec les autres, même sans avoir été touché. */
function ranger() {
  const x = nouveau(), N = !enDemo() && niveauxVus() && niveau(moi()), b = x?.[0] || "", n = N && N.monte ? N.n : 0, F = E.vus.fete || {}; if (!b && !n) return;
  const vieux = F.d && F.d < auj(), badge = vieux && b && F.b === b, grade = vieux && n && F.n === n;
  if (badge || grade) E.chemin = { ...E.chemin, ...(badge ? { badges: { ...E.chemin.badges, [b]: F.d } } : {}), ...(grade ? { niveau: n } : {}) };
  else if (F.b === b && F.n === n) return;
  E.vus.fete = badge || grade ? null : { d: auj(), b, n }; enregistrer(); if (badge || grade) rendre();
}
/** Une page ouverte pour la première fois compte comme une escale. Appelée par main.js après chaque dessin, sans rien redessiner. Rien n'est retenu quand les niveaux sont coupés. */
export function passage(p) {
  if (!E.parcours || E.reglages.niveaux === false) return false; // dans « Mon budget », ça se garde sans se dire : rien n'est perdu en passant au choix suivant
  if (p === "recompenses" && niveauxVus() && !E.vus.niveaux) { E.vus.niveaux = true; enregistrer(); }
  if (!enDemo() && !E.chemin.jours[auj()]) { E.chemin = { ...E.chemin, jours: { ...E.chemin.jours, [auj()]: 1 } }; enregistrer(); }
  if (!enDemo() && !E.chemin.badges) { E.chemin = { ...E.chemin, badges: Object.fromEntries(medailles().L.filter((x) => x[3]).map((x) => [x[0], "avant"])) }; enregistrer(); } // ceux d'avant ne se fêtent pas après coup
  if (p === "mois" || p === "apprendre") ranger();
  if (!ESCALES.includes(p) || E.chemin.escales[p]) return false;
  E.chemin = { ...E.chemin, escales: { ...E.chemin.escales, [p]: auj() } }; enregistrer(); const q = QUETES.find((x) => x.id === (p === "mes-abos" ? "abos" : p));
  if (q && E.vus.niveaux && niveauxVus() && !enDemo()) setTimeout(() => dire(`Quête réussie : +${MILLES.quete.n} milles`), 900); return true;
}

agir({
  "rc-chemin": () => document.querySelector('[data-k="rc-suite"]')?.scrollIntoView?.({ block: "start", behavior: calme() ? "instant" : "smooth" }),
  quetes: () => ouvrir("quetes", feuilleQuetes), roles: () => ouvrir("roles", feuilleRoles), "niveau-comment": () => ouvrir("niveau-comment", feuilleComment),
  quete: (d) => { const q = quetes(moi()).find((x) => x.id === d.v); if (!q || q.fait) return; fermer("quetes"); if (q.a[0] === "aller") return aller(q.a[1].v, {}, { racine: !!q.a[1].racine }); setTimeout(() => faire(q.a[0], { ...q.a[1] }), nouvelleFeuille.has(q.a[0]) ? 220 : 0); },
  "quete-faite": () => dire("Celle-là, c’est fait"),
  "lecon-suivante": () => { const l = suivante(E); if (l) faire("lecon", { v: l.id }); else aller("apprendre", {}, { racine: parcours() !== "patrimoine" }); },
  role: (d, el) => { if (!ROLES.some((r) => r.id === d.v)) return; const neuf = !E.chemin.role; maj(() => { E.chemin = { ...E.chemin, role: d.v }; }); vibrer(12); if (neuf) pluie(16, el); setTimeout(() => fermer("roles"), 350); },
  "niveau-fete": () => { const N = niveau(moi()); V.n = N.n; maj(() => { E.chemin = { ...E.chemin, niveau: N.n }; }); vibrer([15, 30, 40]); ouvrir("niveau-fete", feuilleFete, { petite: true }); setTimeout(() => pluie(34), 120); },
  "coffre-voir": () => { maj(() => { E.vus.coffre = true; }); vibrer([15, 30, 40]); ouvrir("niveau-fete", feuilleCoffre, { petite: true }); setTimeout(() => pluie(34), 120); },
  cle: (d) => {
    const k = cles(moi()).find((x) => x.id === d.v); if (!k) return; if (k.fait) return dire("Cette clé est à toi"); if (k.id === "grade") return faire("niveau-comment");
    if (k.id === "constance") return dire(`${pluriel(k.n, "jour")} à bord. Reviens quand tu veux.`);
    const c = E.chemin, l = LECONS.find((x) => !c.justes[x.id] && c.ratees[x.id] !== auj()); if (l) faire("lecon", { v: l.id }); else dire("Reviens demain pour refaire tes leçons");
  },
  "niveau-voir": () => { PLI.niveau = true; fermer("niveau-fete"); aller("recompenses"); },
  "badge-neuf": (d) => { V.badge = d.v; maj(() => { E.chemin = { ...E.chemin, badges: { ...E.chemin.badges, [d.v]: auj() } }; }); vibrer([15, 30, 40]); ouvrir("badge", feuilleBadge, { petite: true }); setTimeout(() => pluie(28), 120); },
  "badge-tous": () => { PLI.badges = true; fermer("badge"); aller("recompenses"); },
  "niveaux-montrer": () => { maj(() => { E.reglages.niveaux = !niveauxVus(); }); vibrer(8); },
  "cadeau-activer": () => {
    if (!propose() || !cadeau(moi()).libre || enDemo()) return enDemo() ? dire("Quitte d’abord la démo.", { ton: "non" }) : undefined; const avant = premium(); activerCadeau(); vibrer([20, 40, 30]); pluie(44); fermer("niveau-fete");
    if (avant) return dire("Tes 2 mois offerts sont ajoutés"); ouvrir("cadeau", () => feuille("C’est ouvert !", `<div class="ap-fete">${pepite({ t: 130, humeur: "fete" })}<h3>2 mois offerts</h3><p>Tout le parcours Patrimoine est à toi. ${E.chemin.cadeau ? `Il s’arrête tout seul le ${long(E.chemin.cadeau.fin)}.` : ""}</p><p class="doux">Ton badge doré compte les jours, dans « Mes récompenses ».</p></div>`, { pied: bouton("Ouvrir le parcours Patrimoine", "cadeau-ouvrir", { icone: "gem" }) + bouton("Voir mon badge", "badge-voir", { cl: "creux" }) }), { petite: true });
  },
  "badge-voir": () => { fermer("cadeau"); aller("recompenses"); }, "cadeau-ouvrir": () => { fermer("cadeau"); demarrer("patrimoine"); },
});
const nouvelleFeuille = new Set(["roles", "op-neuve", "lecon", "lecon-suivante"]);
