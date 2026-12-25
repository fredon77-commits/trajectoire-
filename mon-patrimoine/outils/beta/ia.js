// L'IA connectée de la page d'essai : Claude, avec le forfait de la personne, et seulement après son oui (services/ia.js, puis la demande de claude.ai).
// Il reçoit les mêmes consignes que le serveur, les taux de l'appli et les fiches proches de la question. Il ne voit ni les noms ni les comptes.
import * as IA from "../../app/js/services/ia.js";
import { chercher } from "../../app/js/services/assistant.js";
import { CONSIGNES, GESTE, REPERE, REPERES, SANS_EPARGNE } from "../../serveur/src/consignes.js";
import { savoirPour } from "../../serveur/src/contenu.js";

const DELAI = 45000;
export const source = (sample) => ({
  nom: "Claude",
  async demander({ question, historique, contexte, budget }) {
    const fiches = chercher(question, 10).map((f) => f.id), jour = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), dits = historique.map((m) => `${m.de === "moi" ? "La personne" : "Pépite"} : ${m.texte}`).join("\n");
    // Avec ses chiffres, pas de recherche sur le web : les mots cherchés partiraient chez d'autres.
    let web = false; if (!contexte) try { web = !!(await sample.limits?.())?.webSearch; } catch { web = false; }
    const texte = [CONSIGNES, GESTE, budget && SANS_EPARGNE, await savoirPour(fiches), `Nous sommes le ${jour}. Pépite n'a pas su répondre toute seule : réponds à sa place. Si tu n'es pas sûre, dis-le et indique le site officiel où vérifier.${web ? " Pour une règle, un taux ou un prix absent du savoir de référence, cherche sur un site officiel français." : ""}`, contexte && `Totaux que la personne accepte de montrer :\n${contexte}`, dits && `Derniers échanges :\n${dits}`, `Sa question :\n${question}`].filter(Boolean).join("\n\n");
    const essai = async (plus) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), DELAI); try { return await sample(texte, { cache: false, modelTier: "default", signal: stop.signal, ...plus }); } finally { clearTimeout(t); } };
    let r; try { r = await essai(web ? { webSearch: true } : {}); } catch (e) { if (e?.code === "not_granted") { IA.brancher(null); throw e; } if (!web || e?.code === "rate_limited") throw e; r = await essai({}); }
    const t = String(r?.text || ""); if (t.replace(REPERES, "").trim() === "") return null; return { texte: t.replaceAll(REPERE, "").replace(REPERES, "").trim(), sources: r.sources || [] };
  },
});
export async function brancherIA() { try { const s = await globalThis.claude?.use?.("sample"); if (s) IA.brancher(source(s)); return !!s; } catch { return false; } }
