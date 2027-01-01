import { greffon, natif } from "./natif.js";
import { E, maj, parcours, vraies, enDemo } from "../etat.js";
import { prevoir } from "../pepite/idees.js";
import { prevenir } from "../calculs/alertes.js";
import { ferme } from "./coffre.js";
import { selon } from "../sans-ia.js";
// Un rappel par mois, et les alertes de Pépite, posés sur le téléphone. Aucun serveur, aucun suivi, aucun montant.
const N = () => greffon("LocalNotifications"), ID = 101, IDS = Array.from({ length: 8 }, (_, i) => ID + 1 + i);
export const possible = () => natif() && !!N();
const permis = async () => (await N().requestPermissions()).display === "granted";
export async function poser(jour) {
  if (!possible() || !(await permis())) return false;
  await N().cancel({ notifications: [{ id: ID }] });
  await N().schedule({ notifications: [{ id: ID, title: "Ta paye est arrivée ?", body: "Prends deux minutes pour préparer ton mois.", schedule: { on: { day: jour, hour: 18, minute: 30 }, allowWhileIdle: true }, isExactNotification: false }] });
  maj(() => { E.reglages.rappel = jour; }); return true;
}
export async function retirer() { if (possible()) await N().cancel({ notifications: [{ id: ID }] }); maj(() => { E.reglages.rappel = null; }); }

// Les alertes : demandées une fois, au bon moment, puis reprogrammées à chaque passage dans l'appli.
export async function autoriser() { if (!possible() || !(await permis())) return false; maj(() => { E.reglages.notifs = true; }); await programmer(); return true; }
export async function couper() { maj(() => { E.reglages.notifs = false; }); if (possible()) await N().cancel({ notifications: IDS.map((id) => ({ id })) }); }
export async function programmer() {
  if (!possible() || ferme()) return; await N().cancel({ notifications: IDS.map((id) => ({ id })) });
  if (!E.reglages.notifs || enDemo()) return;
  const e = vraies(), L = [...prevenir(e), ...prevoir({ ...e, parcours: parcours() }, new Date(), e.vus.pepite, { niveau: e.reglages.pepite || "normale", sauf: e.reglages.rappel ? ["mois-suivant"] : [] })];
  if (L.length) await N().schedule({ notifications: L.slice(0, IDS.length).map((x, i) => ({ id: IDS[i], title: selon("Pépite", "Mon Cap"), body: x.titre, schedule: { at: x.quand, allowWhileIdle: true }, isExactNotification: false })) });
}
document.addEventListener("visibilitychange", () => { if (document.hidden) programmer().catch(() => {}); });
