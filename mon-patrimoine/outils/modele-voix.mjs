// Pose le modèle vocal français de « Hey Pépite » dans l'appli Android, hors du dépôt : node outils/modele-voix.mjs <vosk-model-small-fr-0.22.zip>
// Source officielle : https://alphacephei.com/vosk/models (licence Apache 2.0). Sans lui, l'appli se fabrique quand même, et « Hey Pépite » reste caché.
import { createHash } from "node:crypto"; import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, mkdirSync, renameSync, readdirSync, existsSync } from "node:fs"; import { join } from "node:path";
const EMPREINTE = "cabf6180e177eb9b3a9a9d43a437bd5e549f3a7d09525e5d69a3fed787be12ad", NOM = "vosk-model-small-fr-0.22";
const zip = process.argv[2]; if (!zip) throw new Error("Donne le fichier zip du modèle.");
const lu = createHash("sha256").update(readFileSync(zip)).digest("hex"); if (lu !== EMPREINTE) throw new Error(`Ce fichier n’est pas le modèle attendu (${lu}).`);
const D = new URL("../android/app/modele-voix/", import.meta.url).pathname, T = join(D, "attente");
rmSync(D, { recursive: true, force: true }); mkdirSync(T, { recursive: true });
execFileSync("unzip", ["-q", zip, "-d", T]); renameSync(join(T, NOM), join(D, "modele-fr")); rmSync(T, { recursive: true });
if (!existsSync(join(D, "modele-fr/am/final.mdl"))) throw new Error("Modèle incomplet.");
console.log("Modèle posé :", readdirSync(join(D, "modele-fr")).join(", "));
