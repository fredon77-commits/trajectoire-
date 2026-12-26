// Tablette et ordinateur, à partir de 600 px de large : la mise en page est dans css/grand.css, avec les mêmes seuils. Sous 600 px, rien d'ici ne change l'affichage.
const Q = ["(min-width: 600px)", "(min-width: 1000px), (min-width: 600px) and (max-device-height: 640px)"].map((q) => globalThis.matchMedia?.(q));
export const grand = () => !!Q[0]?.matches; // l'écran n'est plus un téléphone tenu droit
export const lateral = () => !!Q[1]?.matches; // la barre passe sur le côté
/** Le mot juste pour ce que la personne a en main. */
export const appareil = () => (grand() ? "appareil" : "téléphone");
export const surveiller = (rendre) => Q.forEach((q) => q?.addEventListener?.("change", rendre));
/** Des blocs côte à côte quand il y a la place, à la suite sinon. */
export const cols = (...L) => `<div class="cols">${L.map((x) => `<div class="col">${x}</div>`).join("")}</div>`;
/** Le cadre d'un graphique : 340 de large sur téléphone, le double au-delà. demi : il partage la largeur avec une autre colonne, ses textes doivent rester lisibles. */
export const cadre = (haut, demi) => (grand() ? [demi ? 460 : 680, Math.round(haut * 1.15)] : [340, haut]);
