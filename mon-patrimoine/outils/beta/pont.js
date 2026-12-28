// Le pont vers les connecteurs Claude de la personne, dans la page d'essai privée (claude.ai). Lecture seulement : tout autre outil est refusé ici, avant même de partir.
// ouvrirPont() -> le pont, ou null (page ouverte ailleurs, ou connecteurs indisponibles). appel(serveur, outil, entrée) -> la réponse, déjà lue. raison(e, serveur) -> une phrase simple. perdu(e) : inutile d'insister, c'est à la personne d'agir.
// À déclarer dans la page, à l'identique :
export const DECLARATION = { downloads: {}, ui: { claims: "all" }, sample: { webSearch: true }, dictation: {}, db: { rules: [{ path: "depart", read: "owner", write: "owner" }] }, mcp: { servers: [{ server: "CoinGecko", tools: ["get-coin-markets", "get-coin-market-chart"] }] } };
// Ce que chaque outil doit contenir : la page n'en reçoit parfois qu'un bout en texte, on cherche alors le bon bloc.
const CONTENU = { "get-coin-markets": "coins", "get-coin-market-chart": "prices" };

let mcp;
export async function ouvrirPont() {
  if (mcp) return mcp; if (typeof globalThis.claude?.use !== "function") return null;
  try { mcp = await globalThis.claude.use("mcp"); } catch { mcp = null; } return mcp || null;
}
export const horsClaude = () => typeof globalThis.claude?.use !== "function";
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };
function lire(r, cle) {
  const p = typeof r?.payload === "string" ? json(r.payload) : r?.payload; if (p && typeof p === "object" && cle in p) return p;
  for (const b of Array.isArray(r?.content) ? r.content : []) { const x = b?.type === "text" && json(b.text); if (x && typeof x === "object" && cle in x) return x; }
  throw Object.assign(new Error("réponse illisible"), { code: "illisible" });
}
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// permis : une autre liste, tenue par un module à part, avec ce que chaque outil doit contenir.
export async function appel(serveur, outil, entree = {}, { serveurs = DECLARATION.mcp.servers, contenu = CONTENU } = {}) {
  if (!serveurs.some((s) => s.server === serveur && s.tools.includes(outil))) throw Object.assign(new Error("lecture seule"), { code: "interdit" });
  const m = await ouvrirPont(); if (!m) throw Object.assign(new Error("pas de pont"), { code: horsClaude() ? "hors-claude" : "indisponible" });
  for (let i = 0; ; i++) try { return lire(await m.callTool(serveur, outil, entree), contenu[outil]); } catch (e) { if (i > 1 || !e?.retryable) throw e; await attendre(Math.min(e.retryAfterMs ?? 900 * (i + 1), 8000)); }
}
// Oublie les réponses gardées par la page : la prochaine lecture sera fraîche.
export const rafraichir = async (serveur) => { try { await (await ouvrirPont())?.invalidate?.(serveur); } catch { /* sans importance */ } };

/** Une fiche de la base privée, ou null. Au démarrage, la base peut répondre trop tôt : on redemande, au lieu de tout cacher jusqu'à la prochaine ouverture. */
export async function fiche(chemin, attentes = [0, 700, 2000, 5000, 12000]) {
  for (const ms of attentes) { if (ms) await attendre(ms); try { const db = await globalThis.claude?.use?.("db"); if (!db) return null; const s = await db.doc(chemin).get(); return s.exists ? s.data() : null; } catch { /* on redemande */ } }
  return null;
}

const ABSENT = (s) => `${s} n’est pas relié à ton compte Claude. Ajoute-le dans Claude : Réglages, puis Connecteurs.`, REFUS = (s) => `Cette page n’a pas encore le droit de lire ${s}. Réessaie, puis accepte la demande de Claude.`;
const RAISONS = {
  "hors-claude": () => "Cette lecture marche seulement quand la page est ouverte dans Claude, avec ton compte.", indisponible: () => "Claude ne donne pas accès à tes connecteurs ici. Ouvre la page dans l’appli Claude ou sur claude.ai, avec ton compte.",
  needs_reauth: (s) => `Ta connexion à ${s} a expiré. Reconnecte ${s} dans Claude : Réglages, puis Connecteurs.`, server_not_connected: ABSENT, server_not_found: ABSENT, selection_required: (s) => `Tu as plusieurs connexions ${s}. Choisis celle à utiliser quand Claude te le demande.`,
  blocked_by_policy: (s) => `Un réglage de ton compte Claude bloque la lecture de ${s}.`, not_in_manifest: REFUS, not_granted: REFUS, consent_required: REFUS, approval_required: REFUS, cancelled: REFUS,
};
export const perdu = (e) => !!RAISONS[e?.code];
export const raison = (e, serveur) => (Object.hasOwn(RAISONS, e?.code || "") ? RAISONS[e.code](serveur) : e?.code === "illisible" ? `Je n’ai pas compris la réponse de ${serveur}. Rien n’a été changé.` : `${serveur} ne répond pas pour l’instant. Réessaie dans une minute.`);
