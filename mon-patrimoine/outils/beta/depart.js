// Une liste de charges préparée pour le propriétaire de la page d'essai, à sa demande : elle est lue dans la base privée de la page (règle « owner » : lui seul), jamais écrite dans un fichier.
// Rien ne se note sans son geste : une feuille montre la liste, il choisit le compte et touche « Les ajouter ».
import { E, M, maj, enDemo, moisReel, compteNom } from "../../app/js/etat.js";
import { h, agir, bouton, rendre, nav, dire, eur, ouvrir, fermer, feuille, pluriel, inter, champ } from "../../app/js/ui.js";
import { nu } from "../../app/js/pepite/mots.js";
import { aDemander } from "../../app/js/ecrans/accord.js";

const S = { groupes: null, comptes: {}, passees: true, vue: false };
/** Garde ce qui a la bonne forme : un nom court et une somme en centimes. */
export const lireListe = (d) => (Array.isArray(d?.groupes) ? d.groupes : []).map((g) => ({ nom: String(g?.nom ?? "").slice(0, 30), lignes: (Array.isArray(g?.lignes) ? g.lignes : []).filter((x) => typeof x?.nom === "string" && x.nom.trim() && Number.isInteger(x.montant) && x.montant > 0 && x.montant <= 1e7).slice(0, 60).map((x) => ({ nom: x.nom.trim().slice(0, 40), montant: x.montant })) })).filter((g) => g.lignes.length);
/** Ce qui n'est pas encore dans le mois affiché. */
export const manquantes = (G, m) => { const la = new Set(m.charges.map((c) => nu(c.nom))); return G.map((g) => ({ ...g, lignes: g.lignes.filter((x) => !la.has(nu(x.nom))) })).filter((g) => g.lignes.length); };
/** Le compte proposé pour un groupe : celui dont le nom, ou la personne, porte son nom. Sinon le premier. */
export const compteDe = (g, m, E) => (m.comptes.find((c) => nu(g.nom) && nu(`${c.nom} ${E.personnes.find((p) => p.id === c.personne)?.nom || ""}`).split(" ").includes(nu(g.nom))) || m.comptes[0])?.id ?? null;
/** Les actions à faire, dans l'ordre de la liste. */
export const enActions = (G, comptes, passees) => G.flatMap((g, i) => g.lignes.map((x) => ({ nom: "ligne-mettre", args: { liste: "charges", nom: x.nom, montant: x.montant, compte: comptes[i], nouveau: true, sur: true, ...(passees ? { passee: true } : {}) } })));

const reste = () => { const m = M(); return S.groupes && m && !enDemo() && !m.genere && !m.apres && m.comptes.length ? manquantes(S.groupes, m) : []; }, tard = () => M()?.cle === moisReel() && new Date().getDate() >= 20;
const total = (L) => L.reduce((s, x) => s + x.montant, 0);
function vue() {
  const G = reste(), m = M(); if (!G.length) return feuille("Tes charges fixes", `<p>Elles sont toutes dans ton mois.</p>`); const multi = m.comptes.length > 1;
  return feuille("Tes charges fixes sont prêtes", `<p>Je les ai recopiées de ta page « Mon patrimoine ». Toi seul les vois ici.</p>
  ${G.map((g, i) => `<h3>${h(g.nom)}, ${pluriel(g.lignes.length, "charge")}, ${eur(total(g.lignes))}</h3>${multi ? champ("Elles partent de", `<select class="saisie" data-c="depart-compte" data-i="${i}">${m.comptes.map((c) => `<option value="${h(c.id)}"${c.id === (S.comptes[i] ?? compteDe(g, m, E)) ? " selected" : ""}>${h(compteNom(c.id, m))}</option>`).join("")}</select>`) : ""}<div class="carte liste">${g.lignes.map((x) => `<div class="ligne-info"><span>${h(x.nom)}</span><b>${eur(x.montant)}</b></div>`).join("")}</div>`).join("")}
  ${tard() ? inter("depart-passees", S.passees, "Déjà parties ce mois-ci", { aide: "Ton solde d’aujourd’hui les compte déjà." }) : ""}`, { pied: bouton(`Ajouter ${pluriel(G.reduce((n, g) => n + g.lignes.length, 0), "charge")}`, "depart-oui", { icone: "check" }) });
}
export async function ajouter() {
  const { executer } = await import("../../app/js/pepite/actions.js"), G = reste(); if (!G.length) return; const m = M(), r = executer(enActions(G, G.map((g, i) => S.comptes[i] ?? compteDe(g, m, E)), tard() && S.passees)), n = r.faits.length, rate = r.rates.map((x) => x.phrase || x.question?.texte).filter(Boolean);
  fermer("depart"); rendre(); dire(rate.length ? `${pluriel(n, "charge ajoutée", "charges ajoutées")}. Pas notées : ${rate.length}` : pluriel(n, "charge ajoutée", "charges ajoutées"), n ? { annuler: r.annuler } : { ton: "non" }); return r;
}
agir({ "depart-voir": () => ouvrir("depart", vue), "depart-oui": () => ajouter(), "depart-passees": () => { S.passees = !S.passees; rendre(); }, "depart-compte": (d, el) => { S.comptes[+d.i] = el.value; } });
/** Sur « Mon mois » ou « Mes charges fixes », une fois les comptes remplis : la feuille s'ouvre d'elle-même, une seule fois par mois : fermée, elle ne revient pas. */
export function proposer() {
  if (S.vue || E.vus?.departVu === M()?.cle || aDemander() || document.documentElement.hasAttribute("data-verrou") || nav.feuilles.length || document.visibilityState !== "visible" || !(nav.page === "mois" || (nav.page === "etape" && nav.p?.v === "charges"))) return false;
  if (!reste().length || M().comptes.every((c) => !Number.isFinite(c.solde))) return false; S.vue = true; maj(() => { E.vus.departVu = M().cle; }); ouvrir("depart", vue); return true;
}
export async function brancherDepart() {
  try { const db = await globalThis.claude?.use?.("db"); if (!db) return false; const s = await db.doc("depart/charges").get(); S.groupes = s.exists ? lireListe(s.data()) : null; } catch { S.groupes = null; }
  return !!S.groupes?.length;
}
export const etatDepart = S;
