// Ce que la personne veut quand elle parle de ses propres chiffres, ou d'un geste à faire. « G combien de coté en tt », « pas 150, c'est 130 ».
// Le même calcul que classer.js, avec d'autres poids, appris sur des phrases du quotidien par « node outils/entrainer-intentions.mjs ».
// Il ne répond jamais lui-même : pepite/chiffres.js cherche la réponse dans l'appli, et se tait s'il ne la trouve pas.
import { POIDS } from "../contenu/poids-intentions.js";
import { lecteur, motsDe } from "./classer.js";

/** Ces deux-là ne sont pas des demandes sur soi : « savoir » (une question d'argent en général), « bavardage » (bonjour, la pluie, une plainte). */
export const GENERAL = new Set(["savoir", "bavardage"]);
/** Ce que la calibration regarde. Partagé avec outils/entrainer-intentions.mjs. */
export function indices(S, phrase) {
  const I = S.filter(([id]) => !GENERAL.has(id)), de = (id) => S.find(([x]) => x === id)?.[1] ?? -1, n = motsDe(phrase).length;
  return [1, I[0][1], I[0][1] - I[1][1], de("savoir"), de("bavardage"), Math.min(n, 25) / 10, Math.min(1, 3 / Math.max(1, n))];
}
const lire = lecteur(POIDS); let vu = null;
/** { id, sur, autres: [[id, score]], savoir, bavardage } ; sur : la chance que ce soit bien ce qu'elle demande, entre 0 et 1. */
export function intention(phrase) {
  if (vu?.phrase === phrase) return vu; const S = lire(phrase), x = indices(S, phrase), z = x.reduce((s, v, i) => s + v * POIDS.confiance[i], 0), I = S.filter(([id]) => !GENERAL.has(id));
  return (vu = { phrase, id: I[0][0], sur: 1 / (1 + Math.exp(-z)), autres: I.slice(0, 4), savoir: x[3], bavardage: x[4] });
}
