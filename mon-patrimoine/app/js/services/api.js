import { CONFIG } from "../config.js";
import { E, maj, id } from "../etat.js";
import { examiner, sanctionFiltre, sansFaute, motifDe } from "./moderation.js";

export class Refus extends Error { constructor(code, message, d = {}) { super(message); Object.assign(this, { code, ...d }); } }
export const enLigne = () => !!CONFIG.serveur;
/** Ce que la personne peut accepter d'envoyer. Ses totaux ne passent par notre serveur que si CONFIG.chiffresEnLigne le permet. */
export const chiffresPermis = () => !enLigne() || CONFIG.chiffresEnLigne;
export const choixEnLigne = () => [["non", "Non"], ["question", "Ma question"], ...(chiffresPermis() ? [["chiffres", "Avec mes chiffres"]] : [])];

// Appel au vrai serveur.
export async function appel(methode, chemin, corps) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), chemin.includes("assistant") ? 45000 : 15000); let r;
  try { r = await fetch(CONFIG.serveur.replace(/\/$/, "") + chemin, { method: methode, signal: stop.signal, headers: { ...(corps ? { "Content-Type": "application/json" } : {}), ...(E.salon.jeton ? { Authorization: `Bearer ${E.salon.jeton}` } : {}) }, body: corps ? JSON.stringify(corps) : undefined }); }
  catch { throw new Refus("reseau", "Pas de connexion. Réessaie dans un instant."); } finally { clearTimeout(t); }
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = j?.erreur || {}; throw new Refus(e.code || "indisponible", e.message || "Le service ne répond pas pour l’instant.", e); }
  return j;
}

// Mode essai : les mêmes réponses, mais tout reste sur ce téléphone. Aucun faux membre.
const OFFICIELS = [["Budget du quotidien", "Finir le mois, réduire ses charges, s’organiser à deux ou en solo.", 1], ["Premiers pas en bourse", "PEA, ETF, frais, patience : comprendre avant d’investir.", 3], ["Livrets et assurance-vie", "Livret A, LEP, LDDS, fonds en euros : l’épargne tranquille.", 4], ["Immobilier et SCPI", "Acheter, louer, emprunter, ou investir dans la pierre à plusieurs.", 6], ["Crypto sans se brûler", "Comprendre, limiter la casse, déclarer correctement.", 8], ["Impôts et déclarations", "Cases, abattements, dates : on s’aide à y voir clair.", 2]];
const L = () => (E.salon.local ??= { groupes: OFFICIELS.map(([nom, sujet, couleur], i) => ({ id: `o${i}`, nom, sujet, couleur, officiel: true })), sujets: [], reponses: [], avertissements: 0, pause: null, banni: false });
const moi = () => { if (L().banni) throw new Refus("supprime", "Ce profil a été supprimé par la modération."); if (!E.salon.compte) throw new Refus("non-connecte", "Crée d’abord ton profil."); return E.salon.compte; };
function controler(texte, type) {
  const c = type === "pseudo" ? null : moi(), l = L(), t = Date.now();
  if (c && l.pause && l.pause > t) throw new Refus("pause", `Ton profil est en pause jusqu’au ${new Date(l.pause).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`, { jusqua: l.pause });
  const r = examiner(texte, { type }); if (r.ok) return;
  let s = null;
  // Aller mal n'est jamais puni, écrire de façon illisible non plus.
  if (c && !sansFaute(r.regle)) maj(() => {
    s = sanctionFiltre(l.avertissements, r.gravite); l.avertissements++;
    if (s.type === "pause") l.pause = t + s.heures * 36e5;
    if (s.type === "suppression") { l.banni = true; l.sujets = l.sujets.filter((x) => x.auteur.id !== c.id); l.reponses = l.reponses.filter((x) => x.auteur.id !== c.id); quitter(c.id); E.salon.compte = null; }
  });
  throw new Refus("modere", r.motif || motifDe(r.regle), { regle: r.regle, motif: r.motif || motifDe(r.regle), gravite: r.gravite, sanction: s });
}
// Les groupes d'un membre partent avec lui, sauf ceux où d'autres ont écrit.
const vide = (g, i) => !L().sujets.some((s) => s.groupe === g.id && s.auteur.id !== i);
const quitter = (i) => { const l = L(), partis = l.groupes.filter((g) => i && g.auteur === i && vide(g, i)).map((g) => g.id); l.groupes = l.groupes.filter((g) => !partis.includes(g.id)); l.sujets = l.sujets.filter((s) => !partis.includes(s.groupe)); };
const vueSujet = (s) => ({ ...s, reponses: L().reponses.filter((r) => r.sujet === s.id).length });
const local = {
  compte: ({ pseudo, avatar }) => { if (L().banni) throw new Refus("supprime", "Ce profil a été supprimé par la modération."); controler(pseudo, "pseudo"); const c = { id: id(), pseudo, avatar }; maj(() => { E.salon.compte = c; }); return { compte: c }; },
  moi: () => ({ compte: { ...moi(), avertissements: L().avertissements, pauseJusqua: L().pause } }),
  partir: () => { maj(() => { const c = E.salon.compte, l = L(); l.sujets = l.sujets.filter((s) => s.auteur.id !== c?.id); l.reponses = l.reponses.filter((r) => r.auteur.id !== c?.id); quitter(c?.id); E.salon.compte = null; }); return { ok: true }; },
  groupes: () => ({ groupes: L().groupes.map((g) => { const S = L().sujets.filter((s) => s.groupe === g.id); return { ...g, aMoi: !!g.auteur && g.auteur === E.salon.compte?.id, sujets: S.length, dernier: S[0]?.date ?? null }; }) }),
  creerGroupe: ({ nom, sujet, couleur }) => { controler(`${nom}\n${sujet}`, "groupe"); const g = { id: id(), nom, sujet, couleur, officiel: false, auteur: moi().id }; maj(() => { L().groupes.push(g); }); return { groupe: { ...g, aMoi: true, sujets: 0 } }; },
  sujets: (g) => ({ sujets: L().sujets.filter((s) => s.groupe === g).map(vueSujet), suite: null }),
  creerSujet: (g, { titre, texte }) => { controler(`${titre}\n${texte}`, "message"); const s = { id: id(), groupe: g, titre, texte, auteur: { ...moi() }, date: Date.now(), mercis: 0, merci: false }; maj(() => { L().sujets.unshift(s); }); return { sujet: vueSujet(s) }; },
  sujet: (i) => { const s = L().sujets.find((x) => x.id === i); if (!s) throw new Refus("introuvable", "Ce sujet n’existe plus."); return { sujet: vueSujet(s), reponses: L().reponses.filter((r) => r.sujet === i) }; },
  repondre: (i, { texte }) => { controler(texte, "message"); const r = { id: id(), sujet: i, texte, auteur: { ...moi() }, date: Date.now(), mercis: 0, merci: false }; maj(() => { L().reponses.push(r); }); return { reponse: r }; },
  merci: (type, i) => { const x = L()[type === "sujet" ? "sujets" : "reponses"].find((y) => y.id === i); if (x.auteur.id === moi().id) throw new Refus("invalide", "Tu ne peux pas te remercier toi-même."); maj(() => { x.merci = !x.merci; x.mercis += x.merci ? 1 : -1; }); return { merci: x.merci, mercis: x.mercis }; },
  effacer: (type, i) => {
    if (type === "groupe") { const g = L().groupes.find((x) => x.id === i), c = moi().id; if (!g || g.auteur !== c) throw new Refus("introuvable", "Ce groupe n’existe plus, ou n’est pas à toi."); if (!vide(g, c)) throw new Refus("invalide", "D’autres membres ont écrit dans ce groupe : il ne peut plus être supprimé."); maj(() => { const l = L(), S = l.sujets.filter((s) => s.groupe === i).map((s) => s.id); l.groupes = l.groupes.filter((x) => x.id !== i); l.sujets = l.sujets.filter((s) => s.groupe !== i); l.reponses = l.reponses.filter((r) => !S.includes(r.sujet)); }); return { ok: true }; }
    maj(() => { const l = L(); if (type === "sujet") { l.sujets = l.sujets.filter((x) => x.id !== i); l.reponses = l.reponses.filter((x) => x.sujet !== i); } else l.reponses = l.reponses.filter((x) => x.id !== i); }); return { ok: true }; },
  signaler: () => ({ ok: true }),
};
const distant = {
  compte: async (c) => { const r = await appel("POST", "/v1/compte", { ...c, majeur: true, regles: true }); maj(() => { E.salon.compte = r.compte; E.salon.jeton = r.jeton; }); return r; },
  technique: async () => { const r = await appel("POST", "/v1/compte", { technique: true }); maj(() => { E.salon.compte = r.compte; E.salon.jeton = r.jeton; }); return r; },
  moi: () => appel("GET", "/v1/compte"),
  partir: async () => { const r = await appel("DELETE", "/v1/compte"); maj(() => { E.salon.compte = null; E.salon.jeton = null; }); return r; },
  groupes: () => appel("GET", "/v1/groupes"), creerGroupe: (g) => appel("POST", "/v1/groupes", g),
  sujets: (g, avant) => appel("GET", `/v1/groupes/${encodeURIComponent(g)}/sujets${avant ? `?avant=${encodeURIComponent(avant)}` : ""}`), creerSujet: (g, s) => appel("POST", `/v1/groupes/${encodeURIComponent(g)}/sujets`, s),
  sujet: (i) => appel("GET", `/v1/sujets/${encodeURIComponent(i)}`), repondre: (i, r) => appel("POST", `/v1/sujets/${encodeURIComponent(i)}/reponses`, r),
  merci: (type, i) => appel("POST", "/v1/merci", { type, id: i }), effacer: (type, i) => appel("DELETE", `/v1/${{ sujet: "sujets", reponse: "reponses", groupe: "groupes" }[type]}/${encodeURIComponent(i)}`),
  signaler: (x) => appel("POST", "/v1/signalements", x),
};
// Une seule porte d'entrée : toujours une promesse, toujours les mêmes erreurs.
export const salon = new Proxy({}, { get: (_, k) => async (...a) => { try { return await (enLigne() ? distant : local)[k](...a); } catch (e) { if (e.code === "supprime" || e.sanction?.type === "suppression") maj(() => { E.salon.compte = null; E.salon.jeton = null; }); throw e; } } });
