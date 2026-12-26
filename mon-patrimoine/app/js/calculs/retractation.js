// Le droit de changer d'avis : 14 jours pleins après l'achat, sans compter le jour de l'achat.
// Si le dernier jour tombe un samedi, un dimanche ou un jour férié, il va jusqu'au jour ouvrable suivant.
const deux = (n) => String(n).padStart(2, "0"), cle = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const FIXES = ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"];
/** Le dimanche de Pâques (calendrier grégorien). */
export function paques(a) {
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44); return new Date(a, m - 1, l + 28 - 31 * Math.floor(m / 4));
}
export const ferie = (d) => FIXES.includes(`${deux(d.getMonth() + 1)}-${deux(d.getDate())}`) || [1, 39, 50].some((n) => cle(plus(paques(d.getFullYear()), n)) === cle(d));
/** Le dernier jour pour changer d'avis, « AAAA-MM-JJ ». null si la date d'achat est inconnue. */
export function dernierJour(achat) {
  const a = achat ? new Date(achat) : null; if (!a || Number.isNaN(+a)) return null;
  let d = plus(a, 14); while ([0, 6].includes(d.getDay()) || ferie(d)) d = plus(d, 1); return cle(d);
}
/** Date d'achat inconnue : la fonction reste offerte, c'est au vendeur de prouver que le délai est passé. */
export const peutRenoncer = (achat, maintenant = new Date()) => { const d = dernierJour(achat); return !d || cle(maintenant) <= d; };
export const MAIL_SIMPLE = /^[^\s@<>"',;:]{1,64}@[^\s@<>"',;:]{1,190}\.[a-z]{2,24}$/i;
const premier = (t) => t.replace(/^1(?=\s)/, "1er");
/** La déclaration, telle qu'elle part et telle que la personne la garde. */
export const declaration = ({ nom, mail, commande, achat, le }) => [
  "Je renonce à mon contrat d’abonnement à Mon Cap (droit de rétractation).", `Nom : ${nom}`, `Mail : ${mail}`, ...(commande ? [`Commande Google Play : ${commande}`] : []),
  ...(achat ? [`Achat du : ${premier(new Date(achat).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))}`] : []), `Demande du : ${premier(new Date(le).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }))}`,
].join("\n");
