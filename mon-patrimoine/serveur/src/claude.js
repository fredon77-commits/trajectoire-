// Appel à l'API de Claude, avec fetch et sans bibliothèque.
// Documentation : https://platform.claude.com/docs/en/api/messages/create

const ADRESSE = "https://api.anthropic.com/v1/messages";
const VERSION = "2026-10-21";

/**
 * @returns {Promise<{etat: "ok", texte: string, coupe: boolean} | {etat: "refus"} | {etat: "panne", facture: boolean}>}
 *   ok     Claude a répondu (coupe = la réponse a été tronquée)
 *   refus  les filtres de sécurité de l'API ont décliné la demande
 *   panne  clé absente, délai dépassé, erreur réseau ou erreur de l'API ; facture = l'appel a pu être payé quand même
 */
export async function demanderAClaude(env, { modele, systeme, messages, effort, schema, maxTokens, delai }) {
  if (!env.ANTHROPIC_API_KEY) return { etat: "panne", facture: false };
  try {
    const reponse = await fetch(ADRESSE, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": VERSION },
      body: JSON.stringify({
        model: modele,
        max_tokens: maxTokens, // compte aussi la réflexion du modèle : garder de la marge
        system: systeme,
        messages,
        output_config: { effort, ...(schema && { format: { type: "json_schema", schema } }) },
      }),
      signal: AbortSignal.timeout(delai),
    });
    if (!reponse.ok) {
      // On note le type d'erreur, jamais le texte de la personne.
      const type = (await reponse.json().catch(() => null))?.error?.type;
      console.error("claude", reponse.status, type ?? "");
      return { etat: "panne", facture: false };
    }
    const message = await reponse.json();
    if (message.stop_reason === "refusal") return { etat: "refus" };
    // La réponse peut commencer par des blocs « thinking » : on ne lit que le texte.
    const texte = (message.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    if (!texte) return { etat: "panne", facture: true };
    return { etat: "ok", texte, coupe: message.stop_reason === "max_tokens" };
  } catch (e) {
    console.error("claude", e?.name ?? "erreur");
    return { etat: "panne", facture: e?.name === "TimeoutError" || e?.name === "AbortError" };
  }
}
