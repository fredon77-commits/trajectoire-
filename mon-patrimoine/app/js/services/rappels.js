import { greffon, natif } from "./natif.js";
import { E, maj } from "../etat.js";
// Un rappel par mois, posé sur le téléphone. Aucun serveur, aucun suivi.
const N = () => greffon("LocalNotifications"), ID = 101;
export const possible = () => natif() && !!N();
export async function poser(jour) {
  if (!possible()) return false;
  if ((await N().requestPermissions()).display !== "granted") return false;
  await N().cancel({ notifications: [{ id: ID }] });
  await N().schedule({ notifications: [{ id: ID, title: "Ta paye est arrivée ?", body: "Prends deux minutes pour préparer ton mois.", schedule: { on: { day: jour, hour: 18, minute: 30 }, allowWhileIdle: true }, isExactNotification: false }] });
  maj(() => { E.reglages.rappel = jour; }); return true;
}
export async function retirer() { if (possible()) await N().cancel({ notifications: [{ id: ID }] }); maj(() => { E.reglages.rappel = null; }); }
