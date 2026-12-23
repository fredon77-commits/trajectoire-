// Limites de débit. Deux barrières :
// 1. un compteur en mémoire, gratuit et approximatif, qui arrête les rafales avant la base ;
// 2. des compteurs dans D1, exacts, pour ce qui publie ou coûte de l'argent.

import { Erreur, hmac, MINUTE, nouveauJeton } from "./outils.js";

// Sans le secret SEL_IP, on prend un sel au hasard, propre à cette machine : jamais d'adresse en clair.
// Il est tiré à la première demande : Cloudflare interdit le hasard pendant le démarrage du programme.
let selDeSecours;

/** Empreinte salée de l'adresse IP. En IPv6, un abonné dispose de tout un bloc /64 : on ne garde que ce bloc. */
export async function empreinteIp(requete, env) {
  const ip = requete.headers.get("CF-Connecting-IP") ?? "inconnue";
  const bloc = ip.includes(":") ? developper(ip).slice(0, 4).join(":") : ip;
  return (await hmac(env.SEL_IP || (selDeSecours ??= nouveauJeton()), bloc)).slice(0, 32);
}

function developper(ipv6) {
  const [debut, fin = ""] = ipv6.split("::");
  const a = debut.split(":").filter(Boolean), b = fin.split(":").filter(Boolean);
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b].map((x) => x.replace(/^0+(?=.)/, "").toLowerCase());
}

const depasse = (attendreMs, message) => {
  const attendre = Math.max(1, Math.ceil(attendreMs / 1000));
  return new Erreur(429, "limite", message ?? "Tu vas un peu vite. Attends un moment avant de recommencer.", { attendre });
};

let rafale = new Map(), finRafale = 0;

/** Au plus `max` requêtes par minute et par adresse, sur cette machine. */
export function freinerRafale(ip, max) {
  const maintenant = Date.now();
  if (maintenant >= finRafale) { rafale = new Map(); finRafale = maintenant + MINUTE; }
  const n = (rafale.get(ip) ?? 0) + 1;
  rafale.set(ip, n);
  if (n > max) throw depasse(finRafale - maintenant);
}

/**
 * Compte un passage. Rend une fonction qui l'annule, ou null si la limite est atteinte.
 * Au-delà de la limite, rien n'est écrit : une attaque ne peut pas épuiser le quota de la base.
 */
export async function compter(db, cle, max, duree) {
  const numero = Math.floor(Date.now() / duree);
  const cleFenetre = `${cle}|${duree}|${numero}`;
  const ligne = await db.prepare(
    `INSERT INTO limites (cle, fin, compteur) VALUES (?1, ?2, 1)
     ON CONFLICT (cle) DO UPDATE SET compteur = compteur + 1 WHERE limites.compteur < ?3
     RETURNING compteur`,
  ).bind(cleFenetre, (numero + 1) * duree, max).first();
  if (!ligne) return null;
  return () => db.prepare("UPDATE limites SET compteur = compteur - 1 WHERE cle = ? AND compteur > 0").bind(cleFenetre).run();
}

/** Comme `compter`, mais répond « limite » (429) quand c'est trop. */
export async function limiter(db, cle, max, duree, message) {
  const annuler = await compter(db, cle, max, duree);
  if (!annuler) throw depasse(duree - (Date.now() % duree), message);
  return annuler;
}

/** Pose un blocage daté. Pour une adresse IP, jamais plus de 23 h : l'empreinte doit partir en moins d'un jour. */
export const bloquer = (db, cle, jusqua) => db.prepare(
  "INSERT INTO limites (cle, fin, compteur) VALUES (?, ?, 1) ON CONFLICT (cle) DO UPDATE SET fin = MAX(fin, excluded.fin)",
).bind(cle, jusqua).run();

export const estBloque = async (db, cle) => Boolean(await db.prepare("SELECT 1 FROM limites WHERE cle = ? AND fin > ?").bind(cle, Date.now()).first());
