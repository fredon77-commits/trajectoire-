// L'IA connectée de la page d'essai : Claude, avec le forfait de la personne, et seulement après son oui (ecrans/connecter.js, puis la demande de claude.ai).
// Il mène la conversation avec les consignes de Pépite, les taux de l'appli et les fiches proches de la question. Il ne voit ni les noms, ni les comptes, ni les placements :
// au plus les totaux du mois, si la case est cochée (services/ia.js, budgetDuMois). Avec la baguette, il range ce que la personne vient d'écrire, et voit au plus les noms de la section, si sa case est cochée.
import * as IA from "../../app/js/services/ia.js";
import { chercher } from "../../app/js/services/assistant.js";
import { CONSIGNES, MENE, RANGE, REPERE, REPERES, SANS_EPARGNE } from "../../serveur/src/consignes.js";
import { savoirPour } from "../../serveur/src/contenu.js";

const DELAI = 45000;
/** La conversation, tour à tour : deux messages du même côté se rejoignent, et le dernier est celui de la personne. */
export function tours(debut, historique, fin) {
  const L = [{ role: "user", content: debut }, { role: "assistant", content: "C’est compris." }];
  for (const m of [...historique.map((x) => ({ role: x.de === "moi" ? "user" : "assistant", content: x.texte })), { role: "user", content: fin }]) if (L.at(-1).role === m.role) L.at(-1).content += `\n${m.content}`; else L.push(m);
  return L;
}
export const source = (sample) => ({
  nom: "Claude", budget: true, noms: true, // la page d'essai est privée : les cases « mon budget du mois » et « les noms d'une section » y sont ouvertes
  async demander({ question, historique, contexte, budget, format, direct }) {
    const fiches = chercher(question, 8).map((f) => f.id), jour = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    // Avec ses totaux, pas de recherche sur le web : les mots cherchés partiraient chez d'autres.
    let web = false; if (!contexte) try { web = !!(await sample.limits?.())?.webSearch; } catch { web = false; }
    const debut = [CONSIGNES, MENE, format && RANGE(format), budget && SANS_EPARGNE, await savoirPour(fiches), `Nous sommes le ${jour}. Si tu n'es pas sûre, dis-le et indique le site officiel où vérifier.${web ? " Pour une règle, un taux ou un prix absent du savoir de référence, cherche sur un site officiel français." : ""}`, contexte && `Les totaux de son budget du mois, qu'elle accepte de te montrer :\n${contexte}`].filter(Boolean).join("\n\n"), M = tours(debut, historique, question);
    const essai = async (plus) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), DELAI); try { return await sample(M, { cache: false, modelTier: "default", signal: stop.signal, ...(direct && { onText: ({ text }) => direct(text) }), ...plus }); } finally { clearTimeout(t); } };
    let r; try { r = await essai(web ? { webSearch: true } : {}); } catch (e) { if (!web || ["not_granted", "sampling_disabled", "rate_limited", "session_expired"].includes(e?.code)) throw e; r = await essai({}); }
    const t = String(r?.text || ""), hors = t.search(REPERES) >= 0; if (t.replace(REPERES, "").trim() === "") return hors ? { texte: "", hors: true } : null; return { texte: t.replaceAll(REPERE, "").replace(REPERES, "").trim(), sources: r.sources || [] };
  },
  // La baguette d'une section : tout est dans le message, rien d'autre ne part, et jamais de recherche sur le web.
  async remplir({ message, stop, direct }) { const r = await avecDelai((signal) => sample(message, { cache: false, modelTier: "default", signal, ...(direct && { onText: ({ text }) => direct(text) }) }), stop, 90000); return r?.text || ""; },
  // Une recherche sur internet : le message ne porte rien de personnel (services/ia.js).
  async chercher({ demande, stop }) { let web = false; try { web = !!(await sample.limits?.())?.webSearch; } catch { web = false; } if (!web) return null; const r = await avecDelai((signal) => sample(demande, { modelTier: "default", signal, webSearch: true }), stop, 90000); return { texte: r?.text || "", sources: r?.sources || [] }; },
});
const avecDelai = async (f, stop, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms), a = () => c.abort(); stop?.addEventListener?.("abort", a); try { return await f(c.signal); } finally { clearTimeout(t); stop?.removeEventListener?.("abort", a); } };
export async function brancherIA() { try { const s = await globalThis.claude?.use?.("sample"); if (s) IA.brancher(source(s)); return !!s; } catch { return false; } }
