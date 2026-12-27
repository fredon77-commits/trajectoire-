// Le vrai écran de Pépite (ecrans/chat.js), sans navigateur : on lui écrit, on touche ses boutons, on lit ce qui s'affiche. Tout est inventé.
import { feuilleValidee, propres } from "./pepite-aide.js";
globalThis.requestAnimationFrame ??= () => 0; globalThis.scrollY ??= 0; const { faire, fermer, nav, agir } = await import("../app/js/ui.js"), IA = await import("../app/js/services/ia.js"); await import("../app/js/ecrans/chat.js"); agir({ "soldes-dits": (d) => feuilleValidee(["soldes-dits", d]) });
const clair = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const html = () => /** @type {any} */ (nav.feuilles.find((f) => f.cle === "pepite" && !f.sort))?.vue() || "", texte = (h) => propres(clair(h.replace(/<(?:svg|style)[\s\S]*?<\/(?:svg|style)>/g, "").replace(/<button[^>]*>/g, " [").replace(/<\/button>/g, "]").replace(/<[^>]+>/g, " "))).replace(/\s+/g, " ").trim();
/** Ce qui suit la dernière phrase de la personne : les réponses, la carte, la question et ses boutons. */
const suite = () => { const h = html(), F = h.slice(h.indexOf('class="chat-fil"')).split('<p class="lu"')[0], i = F.lastIndexOf('<div class="toi"'); return texte((i < 0 ? F : F.slice(F.indexOf("</div>", i))).replace(/^[^<]*/, "").replace(/<span class="bot-pied">[\s\S]*?<\/span>/g, "")); };
/** neuve() ouvre une conversation vide. dit(phrase), touche(texte d'un bouton) : ce qu'elle répond. attend() : tout ce qui est à l'écran. */
export function neuve(d = {}, muette = { nom: "Claude", demander: async () => null }) {
  IA.brancher(muette); IA.choisir("question"); // on n'écrit à Pépite qu'avec une IA connectée : ici elle ne dit rien, et tout ce qui s'affiche vient de l'appli
  faire("conv-neuve"); faire("pepite", d); return {
    dit: async (q) => { await faire("chat-idee", { v: q }); return suite(); }, vue: suite, tout: () => texte(html()), ferme: () => fermer("pepite"), ouvre: (x = {}) => { faire("pepite", x); return suite(); },
    touche: async (t) => { const B = [...html().matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, a, x]) => ({ d: Object.fromEntries([...a.matchAll(/data-(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, clair(v)])), x: texte(x) })).filter((b) => b.x.startsWith(t)), b = B.at(-1); if (!b) return `pas de bouton « ${t} »`; const { a, k, ...r } = b.d; await faire(a, r); await new Promise((ok) => setTimeout(ok, 0)); return suite(); },
  };
}
