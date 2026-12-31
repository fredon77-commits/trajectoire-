// Une conversation avec Pépite sans écran : les messages s'enchaînent comme dans ecrans/chat.js (question qui attend, récapitulatif, « oui », saisie guidée). Tout est inventé.
import { E, feuilleValidee, figer, propres } from "./pepite-aide.js";
const Cerveau = await import("../app/js/services/cerveau.js"), Dialogue = await import("../app/js/pepite/dialogue.js"), { ACTIONS, executer, aConfirmer } = await import("../app/js/pepite/actions.js"), { reponse } = await import("../app/js/pepite/comprendre.js"), { carte, claire, lasse } = await import("../app/js/pepite/attente.js");
const LIRE = new Set(["lire", "ouvrir"]), risque = (f) => (f.ouvre ? "ouvrir" : ACTIONS[f.nom]?.risque);
/** parle(phrase) rend ce que Pépite répond, en une ligne. toucher(texte) choisit un bouton. attend() : la question ou la carte en cours. page : l'écran sous la conversation. */
export function fil(contexte = {}) {
  figer(); Cerveau.oublier(); Dialogue.annuler(); let dits = [], annuler = null, plan = null, question = null; const historique = []; const dire = (...t) => dits.push(...t.filter(Boolean));
  const ouvre = (sujet, ajout) => { const D = Dialogue.ouvrir(sujet, { ajout }); dire(D?.dit); };
  function noter(r) {
    const F = r?.faits || [], notes = F.filter((f) => !LIRE.has(risque(f)) && f.nom !== "annuler"), rates = r?.rates || []; if (notes.length) { annuler = r.annuler; dire(`[noté] ${notes.map((f) => f.phrase).join(" ")}`); } dire(...F.filter((f) => !notes.includes(f)).map((f) => f.phrase));
    const Q = rates.some((x) => x.question) ? Cerveau.relire({ actions: rates.filter((x) => x.question).map((x) => ({ nom: x.nom, args: x.args || {} })) }) : null; if (r?.ecran) dire(`[écran ${r.ecran[0]} ${JSON.stringify(r.ecran[1] || {})}]`); feuilleValidee(r?.ecran); if (Q?.question) { question = Q; return poser(Q.question); } dire(...rates.map((x) => x.phrase));
  }
  const poser = (q) => dire(`${q.texte}${q.choix?.length ? ` [${q.choix.map((c) => c.texte).join(" | ")}]` : ""}`);
  function suivre(r) {
    dire(r.mot); if (r.reponse) return dire(r.reponse.texte, r.reponse.essais?.length && `{${r.reponse.essais.join(" | ")}}`, r.exemples?.length && `{${r.exemples.join(" | ")}}`); dire(r.apres); r = { ...r, apres: null }; if (r.question?.attend) return ouvre(r.question.attend, r.question.ajout);
    if (r.question) { question = { ...r, ailleurs: false, mot: "" }; return poser(r.question); } if (!r.actions?.length) return dire("Je n’ai pas bien compris, et je préfère ne rien faire au hasard.");
    const c = aConfirmer(r.actions, E(), { doute: r.sur < Cerveau.SUR }); if (c) { plan = { ...c, actions: r.actions, reste: r.reste }; return dire(`[carte] ${c.titre} : ${c.lignes.map((l) => [l.nom, l.avant && `${l.avant} →`, l.apres, l.detail, ...(l.alertes || []).map((a) => a.texte)].filter(Boolean).join(" ")).join(" ; ")}`, r.reste && `Pas compris : « ${r.reste} »`); }
    noter(executer(r.actions)); if (r.reste) dire(`Je n’ai pas compris « ${r.reste} ».`);
  }
  // Une phrase arrive alors qu'une question ou une carte attend.
  function concilier(P, Q, r, q) {
    if (P && r.actions?.[0]?.nom === "annuler") { plan = null; Cerveau.laisser(); return dire("D’accord, je ne touche à rien."); }
    const X = P || Q; if (!X || r.reponse?.urgence || r.reponse?.appui) { if (Q) question = Q; return suivre(r); } if (r.rien) r = { ...r, reponse: { texte: "D’accord, ça, je ne le note pas." } };
    const nette = !!Q && !P && r.actions?.length > 0 && !r.question && claire(r), lues = r.actions?.length > 0 && !r.question && (nette || r.actions.every((a) => LIRE.has(risque(a)) || a.nom === "annuler")), rien = !r.reponse && !r.actions?.length && !r.question, perdue = rien || (!!r.reponse && !!(r.reste || r.exemples?.length)); X.relance = nette ? X.relance || 0 : lasse(X.relance, r, perdue);
    if (r.reponse || lues || rien) { if (P && perdue) { plan = null; Cerveau.laisser(); return dire(`Je n’ai pas compris « ${q} ». Je n’ai rien noté : redis-moi ce que tu veux.`); } if (perdue) dire(`Je n’ai pas compris « ${q} ».`); else if (lues) noter(executer(r.actions)); else dire(r.reponse.texte); if (Q && X.relance <= 2) { question = Q; poser(Q.question); } return; }
    const mes = P ? P.actions : X.relance > 1 ? Q.actions.filter((_, i) => i !== Q.question.i) : Dialogue.porter(Q), simples = (L) => L.every((a) => risque(a) === "simple");
    if (!r.question?.attend && simples(mes) && simples(r.actions || [])) { plan = null; if (Q && mes.length) dire("Je garde aussi…"); return suivre({ ...(r.question && r.question.i === undefined ? Cerveau.joindre({ actions: mes }, r) : Cerveau.relire({ ...r, actions: [...mes, ...r.actions] })), relance: Q ? X.relance : 0 }); }
    plan = null; dire("Je laisse ma question de côté."); return suivre(r);
  }
  const avancer = (r) => { if (r?.reponse) return dire(r.reponse.texte); if (r?.fini) { if (r.ecran) dire(`[écran ${r.ecran[0]}]`); if (r.fait?.faits.length || r.fait?.rates.length) noter(r.fait); dire(r.dit); return r.puis && ouvre(r.puis, true); } dire(r?.dit); };
  const fini = () => { const x = propres(dits.join(" ")); dits = []; historique.push({ de: "pepite", texte: x }); return x; };
  return {
    async parle(q) {
      const court = reponse(q) || carte(q, plan); if (Dialogue.etat()) { avancer(Dialogue.entendre(q)); return fini(); } if (plan && court) { const P = plan; plan = null; if (court === "oui" || court === "tout") noter(executer(P.actions)); else { Cerveau.laisser(); dire("D’accord, je ne touche à rien."); } return fini(); }
      if (court && court !== "annuler" && !question) { dire(court === "oui" ? "Je t’écoute." : "D’accord."); return fini(); } const P = plan, Q = question, ctx = { page: "mois", depense: !!P?.actions?.some((a) => a.nom === "depense-noter"), ...contexte, historique, maintenant: contexte.maintenant || new Date() };
      const change = P && Dialogue.rectifier(P.actions, q), ote = P && !change && Dialogue.retirer(P.actions, q); if (change || ote) { plan = null; suivre(Cerveau.relire({ actions: change || ote.actions, reste: P.reste, sur: 0 })); return fini(); }
      const r = await (Q ? Cerveau.suivre(Q, q, ctx) : Cerveau.demanderPlan(q, ctx)), Q2 = Q && r.ailleurs ? Q : null; question = null; if (Q && !Q2) r.relance = r.question && r.question.texte === Q.question.texte ? lasse(Q.relance, r, !r.mot?.startsWith("Je corrige")) : 0; concilier(P, Q2, r, q); return fini();
    },
    toucher(texte) { const q = question?.question || Dialogue.etat()?.question, i = q?.choix.findIndex((c) => propres(c.texte).startsWith(texte)); if (!(i >= 0)) return `pas de bouton « ${texte} »`; if (question) { const p = question; question = null; suivre(Cerveau.choisir(p, q.choix[i].valeur ?? i)); } else avancer(Dialogue.choisir(i)); return fini(); },
    attend: () => (plan ? `carte ${plan.titre}` : question?.question.texte || Dialogue.etat()?.question?.texte || ""), defaire: () => annuler?.(), guide: ouvre,
  };
}
/** Tout ce qui est écrit dans le mois, en une ligne : pour vérifier qu'une phrase n'a rien touché. */
// Sans l’annonce de fin de mois : le site la note tout seul, ce n’est pas Pépite qui écrit.
export const ecrit = () => JSON.stringify([E().mois, E().actifs, E().personnes, E().parcours], (k, v) => (k === "annonce" ? undefined : v));
/** Une conversation d'un trait : chaque phrase, puis la réponse. */
export async function echange(phrases, contexte) { const f = fil(contexte), R = []; for (const p of phrases) R.push(p.startsWith(">") ? f.toucher(p.slice(1)) : await f.parle(p)); return R; }
