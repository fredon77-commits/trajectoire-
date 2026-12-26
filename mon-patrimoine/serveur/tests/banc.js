// Banc d'essai : un serveur complet en mémoire, une horloge que l'on avance, et de fausses API Claude et Google.
// Aucun test ne touche au réseau : tout appel non prévu fait échouer le test.

import { mock } from "node:test";
import serveur from "../src/index.js";
import { FauxD1 } from "./faux-d1.js";

const DEPART = Date.UTC(2026, 11, 23, 9, 0, 0);
export const HEURE = 3_600_000, JOUR = 24 * HEURE;
export const OK = { ok: true, regle: "aucune", gravite: 0, motif: "" };

export function monter(options = {}) {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: DEPART + (monter.decalage += 2 * JOUR) }); // chaque test a sa propre période
  const banc = {
    db: new FauxD1(),
    appels: [], // tout ce qui est parti vers l'extérieur
    logs: [],
    claude: () => OK, // reçoit le corps envoyé à l'API ; rend un verdict, un texte, une Response, ou lève une erreur
    google: null,
    relais: null, // le script de la boîte du support, qui envoie les accusés de réception
    attente: [],
  };
  banc.env = { DB: banc.db, SEL_IP: "sel de test", PAQUET_ANDROID: "fr.moncap.app", COMMUNAUTE: "oui", ...(options.sansCle ? {} : { ANTHROPIC_API_KEY: "cle-de-test" }), ...options.env };

  mock.method(console, "error", (...a) => banc.logs.push(a.join(" ")));
  mock.method(globalThis, "fetch", async (adresse, options) => {
    const url = String(adresse);
    banc.appels.push({ url, options, corps: options?.body && url.includes("anthropic") ? JSON.parse(options.body) : options?.body });
    if (url === "https://api.anthropic.com/v1/messages") {
      const r = await banc.claude(banc.appels.at(-1).corps, options);
      return r instanceof Response ? r : messageClaude(typeof r === "string" ? r : JSON.stringify(r));
    }
    if (url.includes("googleapis.com") && banc.google) return banc.google(url, options);
    if (url === banc.env.RELAIS_MAIL && banc.relais) return banc.relais(JSON.parse(options.body));
    throw new Error(`Appel réseau imprévu : ${url}`);
  });

  let numero = 0;
  banc.envoyer = async (methode, chemin, corps, { jeton, ip = "192.0.2.1", entetes = {} } = {}) => {
    const reponse = await serveur.fetch(new Request(`https://serveur.test${chemin}`, {
      method: methode,
      headers: { "CF-Connecting-IP": ip, ...(corps !== undefined && { "Content-Type": "application/json" }), ...(jeton && { Authorization: `Bearer ${jeton}` }), ...entetes },
      body: corps === undefined ? undefined : typeof corps === "string" ? corps : JSON.stringify(corps),
    }), banc.env, { waitUntil: (p) => banc.attente.push(p) });
    const texte = await reponse.text();
    return { statut: reponse.status, entetes: reponse.headers, ...(texte && JSON.parse(texte)) };
  };
  /** Crée un membre. Chacun a sa propre adresse IP, comme dans la vraie vie. */
  banc.membre = async (pseudo = `Membre test ${++numero}`) => {
    const ip = `198.51.100.${++numero}`;
    const r = await banc.envoyer("POST", "/v1/compte", { pseudo, avatar: 3, majeur: true, regles: true }, { ip });
    if (r.erreur) throw new Error(r.erreur.message);
    const agir = (methode) => (chemin, corps) => banc.envoyer(methode, chemin, corps, { jeton: r.jeton, ip });
    return { ...r.compte, jeton: r.jeton, ip, get: agir("GET"), post: agir("POST"), effacer: agir("DELETE") };
  };
  banc.avancer = (ms) => mock.timers.tick(ms);
  banc.cron = () => serveur.scheduled({}, banc.env, {});
  banc.finir = async () => { await Promise.all(banc.attente.splice(0)); };
  return banc;
}
monter.decalage = 0;

export const messageClaude = (texte, plus = {}) => new Response(JSON.stringify({
  id: "msg_test", type: "message", role: "assistant", stop_reason: "end_turn",
  content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: texte }], ...plus,
}), { status: 200, headers: { "content-type": "application/json" } });

export const erreurClaude = (statut, type) => new Response(JSON.stringify({ type: "error", error: { type, message: "détail interne" } }), { status: statut });
