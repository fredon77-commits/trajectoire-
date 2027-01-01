// Le grade, les quêtes, le rôle et le coffre : les morceaux que la page « Mes récompenses » assemble (recompenses.js). Tout est facultatif : un interrupteur les range, et rien ne se perd.
import { E, maj, auj, enDemo, parcours, premium, enregistrer } from "../etat.js";
import { GRADES, ROLES, ESCALES, QUETES } from "../contenu/niveaux.js";
import { rang, gradeDe, quetes, aVoir, aFaire, cadeau, cadeauPrevu, cles, resteCadeau } from "../calculs/niveaux.js";
import { suivante, nouveaux } from "../calculs/chemin.js"; import { reperer } from "../calculs/abonnements.js";
import { PALIERS, STADES } from "../contenu/lecons.js";
import { vente, activerCadeau } from "../services/achats.js";
import { ico, agir, aller, bouton, pastille, barre, feuille, ouvrir, fermer, dire, vibrer, pluie, pluriel, faire, data, dateLongue, calme, rendre } from "../ui.js";
import { pepite } from "../pepite.js";
import { demarrer } from "./intro.js";
import { medailles, moi } from "./plus.js";
import { selon } from "../sans-ia.js";

/** Ce qui est déplié dans « Mes récompenses », le temps de la visite. */
export const PLI = { niveau: false, badges: false };
const V = { badge: null }, long = (iso) => dateLongue(auj(new Date(iso)));
/** Les grades, les quêtes et le coffre commencent au deuxième choix, « Budget et épargne ». Dans « Mon budget », il y a les paliers et les badges. Et la personne peut toujours les ranger. */
export const niveauxVus = () => E.reglages.niveaux !== false && parcours() !== "budget";
const role = () => ROLES.find((r) => r.id === E.chemin.role) || null;

/** « encore 3 leçons et un pas » : ce qu'il manque pour franchir ce palier. */
export const resteDit = (p) => { const n = p.lecons.length - p.n; return `encore ${[n ? pluriel(n, "leçon") : "", p.pas.fait ? "" : "un pas à faire"].filter(Boolean).join(" et ")}`; };
// Quelqu'un qui arrive avec de l'épargne n'est pas « Débutant » d'office : tant qu'il n'a rien commencé, son niveau est à choisir.
export const aChoisir = () => parcours() !== "budget" && !enDemo() && !E.chemin.depart && !E.chemin.vus.length && !Object.keys(E.chemin.lues).length;
/** Où en est la personne : son niveau, son palier, son grade, et ce qu'il lui reste. */
export function carteGrade() {
  const N = rang(moi()), r = role(), p = N.palier, part = N.tout ? 100 : Math.round(((p.n + (p.pas.fait ? 1 : 0)) / (p.lecons.length + 1)) * 100), reste = N.tout ? `Tu as franchi les ${N.sur} paliers` : `${p.nom} : ${resteDit(p)}, et tu deviens ${N.prochain.nom}`;
  return `<div class="carte rc-grade" data-k="rc-grade"><div class="ap-haut nv-haut"><span class="nv-ecusson" style="--part:${part}%"><i>${ico(N.grade.icone, 34)}</i></span><div><small>${aChoisir() ? "Ton niveau de départ est à choisir" : N.tout ? `Les ${N.sur} paliers franchis` : `Niveau ${N.niveau.nom}, palier ${N.n} sur ${N.sur} en cours`}</small><h3>${N.grade.nom}</h3><p>${r ? `${r.nom}. ` : ""}${N.grade.dit}</p></div></div>
  <div class="nv-jauge" role="img" aria-label="${reste}"><b style="width:${part}%"></b></div>
  <div class="nv-sous"><small>${reste}</small><button class="lien" data-a="niveau-comment">Comment ça marche</button></div>${N.niveau.note ? `<p class="ap-note">${N.niveau.note}</p>` : ""}${N.tout ? "" : aChoisir() ? bouton("Choisir mon niveau", "aller", { d: { v: "apprendre", racine: parcours() === "patrimoine" ? undefined : 1 }, cl: "creux", icone: "graduation-cap" }) : bouton("Continuer mon palier", "cle", { d: { v: "savoir" }, cl: "creux", icone: "graduation-cap" })}</div>`;
}

// --- les quêtes ---
const compte = (q) => (q.sur && !q.fait ? `<span class="ap-compte">${barre((q.n / q.sur) * 100, { nom: `${q.n} sur ${q.sur}`, cl: "vert" })}<em>${q.n} sur ${q.sur}</em></span>` : "");
const rangQuete = (q) => `<button class="nv-q ${q.fait ? "ok" : ""}" data-k="q-${q.id}"${data({ a: q.fait ? "quete-faite" : "quete", v: q.id })}><i>${ico(q.fait ? "check" : q.icone, 20)}</i><span><b>${q.nom}</b><small>${q.fait ? "C’est fait." : q.dit}</small>${compte(q)}</span>${q.fait ? "" : ico("chevron-right", 18)}</button>`;
export function carteQuetes() {
  const e = moi(), L = aVoir(e), F = aFaire(e), n = L.filter((q) => q.fait).length, r = role(), cle = propose() && !E.chemin.cadeau ? cles(e).find((k) => k.id === "curiosite") : null; if (!F.length) return `<div class="titre-bloc"><h2>Mes quêtes</h2><button class="lien" data-a="quetes">Les revoir</button></div><p class="doux">Tu les as toutes réussies. Bravo.</p>`;
  return `<div class="titre-bloc"><h2>Mes quêtes</h2><button class="lien" data-a="quetes">${n} sur ${L.length}</button></div><p class="doux">Chaque quête te fait découvrir un outil.${cle && !cle.fait ? ` À ${cle.sur}, la clé de la curiosité est à toi.` : ""}</p><div class="carte nv-quetes" data-k="quetes">${F.map(rangQuete).join("")}</div>${r ? `<button class="lien" data-a="roles">${r.nom} : changer de rôle</button>` : ""}`;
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
export const rangCle = (k) => { const dit = `${k.n} sur ${k.sur}`; return `<button class="nv-q ${k.fait ? "ok" : ""}" data-k="cle-${k.id}"${data({ a: "cle", v: k.id })}><i>${ico(k.fait ? "key-round" : k.icone, 20)}</i><span><b>${k.nom}</b><small>${k.fait ? "Elle est à toi." : `${k.dit}.`}</small>${k.fait ? "" : `<span class="ap-compte">${barre((k.n / k.sur) * 100, { nom: `${dit} ${k.mot[1]}`, cl: "vert" })}<em>${dit}</em></span>`}</span></button>`; };

// --- les badges ---
/** Un badge gagné se dit une fois, sur la page du mois, dans tous les parcours. Celui des 2 mois a sa propre fête. */
const nouveau = () => (enDemo() || E.reglages.niveaux === false || !E.chemin.badges ? null : medailles().L.find((x) => x[3] && x[0] !== "gift" && !E.chemin.badges[x[0]]) || null);
export function carteBadge() { const x = nouveau(); return x ? `<button class="carte ap-carte nv-carte" data-k="nv-badge" data-a="badge-neuf" data-v="${x[0]}"><span class="rc-coupe petit">${ico(x[0], 22)}</span><span><small>Badge gagné</small><b>${x[1]}</b></span>${ico("chevron-right", 20)}</button>` : ""; }
const feuilleBadge = () => { const x = medailles().L.find((y) => y[0] === V.badge); return x ? feuille("Badge gagné !", `<div class="ap-fete nv-fete"><span class="rc-coupe grand">${ico(x[0], 58)}</span><h3>${x[1]}</h3><p>${x[2]}. C’est fait, il est à toi.</p></div>`, { pied: bouton("Super", "fermer") + bouton("Voir mes badges", "badge-tous", { cl: "creux" }) }) : feuille("Badge", ""); };
const feuilleCoffre = () => feuille(selon("Le coffre de Pépite", "Le coffre du bord"), `<div class="ap-fete nv-fete"><span class="nv-grand-coffre">${coffre(true)}</span><h3>2 mois offerts</h3><p>Le parcours Patrimoine en entier. Tu les as gagnés en apprenant.</p><div class="nv-cadeau pret">${boutonCadeau()}<p class="nv-petit">Version d’essai : récompense simulée.</p></div></div>`, { pied: bouton("Plus tard", "fermer", { cl: "creux" }) });
const feuilleComment = () => { const N = rang(moi()), k = cles(moi()); return feuille("Comment ça marche", `<p>Trois niveaux, huit paliers. Un palier, c’est cinq bonnes réponses et un pas dans la vraie vie. Chaque palier donne son grade. Tu pars ${GRADES[0].nom}. C’est facultatif : le site marche pareil sans.</p><p class="doux">Le niveau, c’est ce que tu sais. Le parcours, c’est ce que le site te montre. Pour finir Expert, il faut passer par le deuxième parcours, gratuit lui aussi.</p>
  <ol class="nv-grades">${PALIERS.map((p, i) => { const g = gradeDe(i + 1), ok = N.faits.includes(p.id), s = STADES.find((x) => x.paliers[0] === p.id); return `${s ? `<li class="nv-niv"><b>Niveau ${s.nom}</b>${s.note ? `<small>${s.note}</small>` : ""}</li>` : ""}<li class="${ok ? "ok" : i + 1 === N.n ? "ici" : ""}"><i>${ico(ok ? "check" : g.icone, 20)}</i><b>${g.nom}</b><small>${i + 1 === N.n && !N.tout ? "Tu es ici : " : ""}${i + 1}. ${p.nom}</small></li>`; }).join("")}</ol>
  ${propose() && !E.chemin.cadeau ? `<h3>Les trois clés du coffre</h3><p>Apprendre, découvrir, revenir. ${k.map((x) => `${x.nom} : ${x.dit[0].toLowerCase()}${x.dit.slice(1)}.`).join(" ")}</p>` : ""}<p class="aide">${ico("info", 16)} <span>Rien ne se gagne pour acheter, vendre, verser ou posséder plus. Un palier franchi, un grade ou un badge gagné, c’est à toi pour toujours.</span></p>`); };

/** Un badge gagné se montre le jour où il arrive. Le lendemain, il est rangé avec les autres, même sans avoir été touché. */
function ranger() {
  const b = nouveau()?.[0], F = E.vus.fete || {}; if (!b) return; const vieux = F.d && F.d < auj() && F.b === b;
  if (vieux) E.chemin = { ...E.chemin, badges: { ...E.chemin.badges, [b]: F.d } }; else if (F.b === b) return;
  E.vus.fete = vieux ? null : { d: auj(), b }; enregistrer(); if (vieux) rendre();
}
// Ouvrir ces pages ne suffit pas : la boussole attend un prix d'avant, « Revoir mes charges » une charge regardée, et « Mes abonnements » une réponse pour chacun.
const cles1 = (x) => Object.keys(x || {}), MERITE = { boussole: () => cles1(E.anciens).length + cles1(E.prixLus).length > 0, revoir: () => cles1(E.revoir).some((k) => k !== "foyer"), "mes-abos": () => reperer(E).surs.every((x) => x.choix) };
/** Une page ouverte pour la première fois compte comme une escale. Appelée par main.js après chaque dessin, sans rien redessiner. Rien n'est retenu quand les niveaux sont coupés. */
export function passage(p) {
  if (!E.parcours || E.reglages.niveaux === false) return false; // dans « Mon budget », ça se garde sans se dire : rien n'est perdu en passant au choix suivant
  if (p === "recompenses" && niveauxVus() && !E.vus.niveaux) { E.vus.niveaux = true; enregistrer(); }
  if (!enDemo() && !E.chemin.jours[auj()]) { E.chemin = { ...E.chemin, jours: { ...E.chemin.jours, [auj()]: 1 } }; enregistrer(); }
  if (!enDemo() && !E.chemin.badges) { E.chemin = { ...E.chemin, badges: Object.fromEntries(medailles().L.filter((x) => x[3]).map((x) => [x[0], "avant"])) }; enregistrer(); } // ceux d'avant ne se fêtent pas après coup
  if (p === "mois" || p === "apprendre") { ranger(); const F = enDemo() ? [] : nouveaux(E); if (F.length) { E.vus.franchis = { ...E.vus.franchis, ...Object.fromEntries(F.map((x) => [x, auj()])) }; enregistrer(); } }
  if (!ESCALES.includes(p) || E.chemin.escales[p] || (MERITE[p] && !MERITE[p]())) return false;
  E.chemin = { ...E.chemin, escales: { ...E.chemin.escales, [p]: auj() } }; enregistrer(); const q = QUETES.find((x) => x.id === (p === "mes-abos" ? "abos" : p));
  if (q && E.vus.niveaux && niveauxVus() && !enDemo()) setTimeout(() => dire(`Quête réussie : ${q.nom[0].toLowerCase()}${q.nom.slice(1)}`), 900); return true;
}

agir({
  "rc-chemin": () => document.querySelector('[data-k="rc-suite"]')?.scrollIntoView?.({ block: "start", behavior: calme() ? "instant" : "smooth" }),
  quetes: () => ouvrir("quetes", feuilleQuetes), roles: () => ouvrir("roles", feuilleRoles), "niveau-comment": () => ouvrir("niveau-comment", feuilleComment),
  quete: (d) => { const q = quetes(moi()).find((x) => x.id === d.v); if (!q || q.fait) return; fermer("quetes"); if (q.a[0] === "aller") return aller(q.a[1].v, {}, { racine: !!q.a[1].racine }); setTimeout(() => faire(q.a[0], { ...q.a[1] }), nouvelleFeuille.has(q.a[0]) ? 220 : 0); },
  "quete-faite": () => dire("Celle-là, c’est fait"),
  "lecon-suivante": () => { const l = suivante(E); if (l) faire("lecon", { v: l.id }); else aller("apprendre", {}, { racine: parcours() !== "patrimoine" }); },
  role: (d, el) => { if (!ROLES.some((r) => r.id === d.v)) return; const neuf = !E.chemin.role; maj(() => { E.chemin = { ...E.chemin, role: d.v }; }); vibrer(12); if (neuf) pluie(16, el); setTimeout(() => fermer("roles"), 350); },
  "coffre-voir": () => { maj(() => { E.vus.coffre = true; }); vibrer([15, 30, 40]); ouvrir("coffre", feuilleCoffre, { petite: true }); setTimeout(() => pluie(34), 120); },
  cle: (d) => {
    const k = cles(moi()).find((x) => x.id === d.v); if (!k) return; if (k.id === "curiosite") return k.fait ? dire("Cette clé est à toi") : faire("quetes");
    if (k.id === "constance") return dire(k.fait ? "Cette clé est à toi" : `${pluriel(k.n, "jour")} à bord. Reviens quand tu veux.`);
    const l = suivante(moi()); if (l && !Object.values(E.chemin.lues).includes(auj())) faire("lecon", { v: l.id }); else aller("apprendre", {}, { racine: parcours() !== "patrimoine" });
  },
  "badge-neuf": (d) => { V.badge = d.v; maj(() => { E.chemin = { ...E.chemin, badges: { ...E.chemin.badges, [d.v]: auj() } }; }); vibrer([15, 30, 40]); ouvrir("badge", feuilleBadge, { petite: true }); setTimeout(() => pluie(28), 120); },
  "badge-tous": () => { PLI.badges = true; fermer("badge"); aller("recompenses"); },
  "niveaux-montrer": () => { maj(() => { E.reglages.niveaux = !niveauxVus(); }); vibrer(8); },
  "cadeau-activer": () => {
    if (!propose() || !cadeau(moi()).libre || enDemo()) return enDemo() ? dire("Quitte d’abord la démo.", { ton: "non" }) : undefined; const avant = premium(); activerCadeau(); vibrer([20, 40, 30]); pluie(44); fermer("coffre");
    if (avant) return dire("Tes 2 mois offerts sont ajoutés"); ouvrir("cadeau", () => feuille("C’est ouvert !", `<div class="ap-fete">${pepite({ t: 130, humeur: "fete" })}<h3>2 mois offerts</h3><p>Tout le parcours Patrimoine est à toi. ${E.chemin.cadeau ? `Il s’arrête tout seul le ${long(E.chemin.cadeau.fin)}.` : ""}</p><p class="doux">Ton badge doré compte les jours, dans « Mes récompenses ».</p></div>`, { pied: bouton("Ouvrir le parcours Patrimoine", "cadeau-ouvrir", { icone: "gem" }) + bouton("Voir mon badge", "badge-voir", { cl: "creux" }) }), { petite: true });
  },
  "badge-voir": () => { fermer("cadeau"); aller("recompenses"); }, "cadeau-ouvrir": () => { fermer("cadeau"); demarrer("patrimoine"); },
});
const nouvelleFeuille = new Set(["roles", "op-neuve", "lecon", "lecon-suivante"]);
