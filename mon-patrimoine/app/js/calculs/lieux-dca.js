// Les portefeuilles du DCA : un type de compte, chez quelqu'un, pour une personne. Dedans, tous les supports : ceux qui reçoivent un versement ce mois-ci, ceux qui n'en reçoivent pas, et ce que la personne a déjà dans son patrimoine au même endroit.
// Rien ici ne choisit un support ni un montant : on range ce que la personne a noté.
//
// Une ligne à 0 € que la personne garde porte veille : true. Tant que le DCA se prépare, elle est dans p.lignes ; une fois validé, elle attend dans p.garde, et le mois d'après la retrouve (voir reporterPlan).
import { somme } from "./budget.js";
import { classeDe, clePortefeuille, enveloppeDe, nommerPf, nomPf, renommerPortefeuille, suivreNom } from "./mouvements.js";
import { cleSupport, pocheDe } from "./patrimoine.js";
import { nomPlateforme } from "./lecture/contrat.js";
import { ENVELOPPES } from "../contenu/classes.js";

const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const chez = (t) => (plat(t) === "ma banque" ? "" : String(t || "").trim()), detenu = (a) => { const c = classeDe(a); return c.financier && !c.dette && a.classe !== "compte-courant"; };
/** Où est une ligne du DCA -> { enveloppe, plateforme, qui }. Ce qu'elle ne dit pas, la ligne du patrimoine qu'elle remplit le dit. */
export function lieuDe(l, actifs = []) {
  const a = actifs.find((x) => x.id === (l.vers || l.actif)), e = l.enveloppe || "autre", la = a && enveloppeDe(a) === e ? a : null; return { enveloppe: e, plateforme: chez(l.plateforme) || chez(la?.plateforme), qui: l.qui || la?.qui || "" };
}
export const cleLieu = (x, premier = "") => clePortefeuille({ classe: "autre", enveloppe: x.enveloppe || "autre", plateforme: chez(x.plateforme), qui: x.qui }, premier);
const cleDe = (l, actifs, premier) => (l.poche === "dette" ? "dette" : cleLieu(lieuDe(l, actifs), premier));
/** « Assurance vie, Contrat Exemple ». */
export const nomLieu = (x) => `${ENVELOPPES.find((e) => e.id === x.enveloppe)?.nom || "Autre"}${chez(x.plateforme) ? `, ${nomPlateforme(chez(x.plateforme))}` : ""}`;

export const suivi = (a, L) => L.some((l) => (l.vers || l.actif ? (l.vers || l.actif) === a.id : plat(l.nom) === plat(a.nom) && (l.enveloppe || "autre") === (enveloppeDe(a) || "autre") && (!l.qui || !a.qui || l.qui === a.qui)));
/** La ligne qu'un support déjà dans son patrimoine aurait dans le DCA, sans rien verser. */
export const ligneMienne = (a) => ({ id: `m-${a.id}`, nom: a.nom, vers: a.id, ...(a.qui ? { qui: a.qui } : {}), classe: a.classe, poche: pocheDe(a.classe, a.nom) || null, enveloppe: enveloppeDe(a) || "autre", plateforme: a.plateforme || "", montant: 0, fait: false, actif: null, veille: true });
/**
 * Tous les portefeuilles : ceux du DCA d'abord, dans l'ordre où la personne les a notés, puis ceux de son patrimoine qui ne reçoivent rien.
 * -> [{ cle, enveloppe, plateforme, qui, nom, lignes, garde, miens: [des lignes à 0 €, pas encore écrites], total, faits }]
 */
export function lieux(p, actifs = [], premier = "") {
  const G = new Map(), L = p?.lignes || [], garde = p?.garde || [], tous = [...L, ...garde], dans = (cle, x) => G.get(cle) ?? G.set(cle, { cle, ...x, lignes: [], garde: [], miens: [] }).get(cle);
  for (const [liste, T] of [["lignes", L], ["garde", garde]]) for (const l of T) { const c = cleDe(l, actifs, premier), g = dans(c, c === "dette" ? { enveloppe: "dette", plateforme: "", qui: "" } : lieuDe(l, actifs)); g[liste].push(l); }
  for (const a of actifs) if (detenu(a) && !p?.caches?.includes(a.id) && !suivi(a, tous)) { const l = ligneMienne(a); dans(cleDe(l, actifs, premier), lieuDe(l, actifs)).miens.push(l); }
  // « Assurance vie (contrat entier) » n'est pas un support : dès qu'on en connaît un vrai, c'est lui qu'on remplit.
  for (const g of G.values()) { const vrais = g.miens.filter((l) => !classeDe(l).contrat); if (g.lignes.length || g.garde.length || vrais.length) g.miens = vrais; }
  return [...G.values()].map((g) => ({ ...g, qui: g.qui || (g.cle === "dette" ? "" : premier), nom: g.cle === "dette" ? "Mes crédits" : nomLieu(g), total: somme(g.lignes, (l) => l.montant), faits: g.lignes.filter((l) => l.fait).length }));
}

/** Le DCA validé se ferme : les supports sans versement attendent à côté, ils ne sont pas à cocher. */
export const fermer = (p) => { const G = [...(p.garde || []), ...p.lignes.filter((l) => !(l.montant > 0) && !l.fait).map(({ fixe, base, ...l }) => ({ ...l, montant: 0, veille: true }))], { garde, ...x } = p; return { ...x, lignes: p.lignes.filter((l) => l.montant > 0 || l.fait), ...(G.length ? { garde: G } : {}), valide: true, pas: 2 }; };
/** Il se rouvre : ils reviennent dans la répartition, à 0 €. */
export const ouvrir = (p) => { const { garde = [], ...x } = p; return { ...x, lignes: [...p.lignes, ...garde.filter((g) => !p.lignes.some((l) => l.id === g.id))], valide: false }; };

/**
 * Change l'endroit de lignes du DCA, versées ou non. La ligne du patrimoine suit seulement si c'est le DCA qui l'a créée, ou si personne n'avait dit chez qui elle est.
 * lieu : { enveloppe, plateforme, qui }. Rend le nombre de lignes rangées.
 */
export function ranger(E, p, ids, lieu) {
  const premier = E.personnes?.[0]?.id || "", vise = cleLieu(lieu, premier), I = new Set(ids); let n = 0;
  for (const l of [...p.lignes, ...(p.garde || [])]) {
    if (!I.has(l.id) || l.poche === "dette") continue; const a = E.actifs.find((x) => x.id === (l.actif || l.vers)), memo = cleSupport([l.nom, l.plateforme, l.qui].filter(Boolean).join(" ")), change = (l.enveloppe || "autre") !== lieu.enveloppe;
    l.enveloppe = lieu.enveloppe; l.plateforme = chez(lieu.plateforme); if (lieu.qui) l.qui = lieu.qui; else delete l.qui; if (change && !l.vers) l.classe = null; n++; if (!a) continue;
    if (l.cree || !chez(a.plateforme)) { if (classeDe(a).groupe !== "disponible") a.enveloppe = lieu.enveloppe; a.plateforme = l.plateforme; if (l.qui) a.qui = l.qui; } else if (!l.fait && l.vers === a.id && clePortefeuille(a, premier) !== vise) delete l.vers;
    // La réponse à « où ranger ce versement ? » suit la ligne.
    if (E.cibles && memo in E.cibles) { const { [memo]: ou, ...reste } = E.cibles; E.cibles = { ...reste, [cleSupport([l.nom, l.plateforme, l.qui].filter(Boolean).join(" "))]: ou }; }
  }
  return n;
}
/** Renomme tout un portefeuille : ses lignes du DCA et, si elle l'a dans son patrimoine, le même là-bas. */
export function renommer(E, p, cle, lieu) {
  const premier = E.personnes?.[0]?.id || "", g = lieux(p, E.actifs, premier).find((x) => x.cle === cle); if (!g) return 0;
  const n = ranger(E, p, [...g.lignes, ...g.garde].map((l) => l.id), lieu); renommerPortefeuille(E, cle, { enveloppe: lieu.enveloppe, plateforme: chez(lieu.plateforme), qui: lieu.qui || undefined }); suivreNom(E, cle, cleLieu(lieu, premier)); return n + g.miens.length;
}
/**
 * Un document dit enfin chez qui est « Mon PEA » : si c'était le seul PEA de cette personne et qu'il n'avait pas d'endroit, c'est le même. Tout ce qu'il contient suit, au lieu de laisser deux « Mon PEA ».
 * A appeler avant d'écrire les lignes lues, dans maj(). Un compte-titres ou une assurance vie déjà situés ailleurs ne bougent pas.
 */
export function situerLus(E, p, L) {
  const premier = E.personnes?.[0]?.id || "", vus = new Map(); for (const x of L) if (x.enveloppe && x.enveloppe !== "autre" && x.enveloppe !== "livret" && chez(x.plateforme)) { const k = `${x.enveloppe}|${x.qui || premier}`; (vus.get(k) ?? vus.set(k, new Set()).get(k)).add(chez(x.plateforme)); }
  for (const [k, S] of vus) { if (S.size !== 1) continue; const [enveloppe, qui] = k.split("|"), G = lieux(p, E.actifs, premier).filter((g) => g.enveloppe === enveloppe && (g.qui || premier) === qui); if (G.length === 1 && !chez(G[0].plateforme)) renommer(E, p, G[0].cle, { enveloppe, plateforme: [...S][0], qui: G[0].qui }); }
}
/** Donne aux portefeuilles les vrais noms lus dans un document (x.pf). force : ils remplacent ceux d'avant. Un nom qui répète seulement le type ou l'endroit n'apprend rien. */
export function nommerLus(E, L, { force = false } = {}) {
  const premier = E.personnes?.[0]?.id || ""; for (const x of L) { if (!x.pf) continue; const lieu = lieuDe(x, E.actifs), cle = cleLieu(lieu, premier), n = plat(x.pf), gens = (E.personnes || []).map((p) => plat(p.nom)).filter(Boolean), type = plat(nomLieu({ enveloppe: lieu.enveloppe })), banal = [type, plat(nomLieu(lieu)), `${type} ${plat(lieu.plateforme)}`]; if (banal.some((b) => n === b || gens.some((g) => n === `${b} ${g}`)) || (!force && nomPf(E, cle))) continue; nommerPf(E, cle, x.pf); }
}
