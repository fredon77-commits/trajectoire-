// « Me verser un revenu » : le résultat, la courbe et les tableaux où toucher une ligne change la case.
import { enDemo, moisNom, moisReel } from "../etat.js";
import { decaler } from "../calculs/budget.js";
import { revenu, pourToucher, avecPension } from "../calculs/revenu.js";
import { ico, euros, pct, data } from "../ui.js";
import { courbe } from "./graphes.js"; import { carteBrutNet } from "./simuler-net.js";
import { grand } from "../grand.js";

export const QUAND = [["date", "À une date"], ["somme", "À un montant"], ["deux", "Les deux"]];
export const COMBIEN = [
  ["depart", "% du départ", "Tu prends ce pourcentage du capital la première année. Ensuite, le même revenu suit la hausse des prix. Il est stable, mais le capital peut s’épuiser."],
  ["annuel", "% chaque an", "Tu prends ce pourcentage de ce qu’il reste, recalculé chaque année. Le capital baisse moins vite, mais ton revenu bouge avec lui."],
  ["fixe", "Montant fixe", "Tu prends la même somme chaque mois, et elle suit la hausse des prix. Tu vois combien de temps le capital tiendrait."],
];
/** 27 mois : « 2 ans et 3 mois ». */
export const dureeDite = (n) => { const a = Math.floor(n / 12), m = n % 12; return n ? [a && `${a} an${a > 1 ? "s" : ""}`, m && `${m} mois`].filter(Boolean).join(" et ") : "déjà atteint"; };
/** Le mois et l'année, dans n mois. */
export const dansMois = (n) => moisNom(decaler(moisReel(), n), { annee: true });

const ansDe = (d) => (d === Infinity ? "60 ans +" : d < 12 ? "< 1 an" : `${Math.floor(d / 12)} an${d < 24 ? "" : "s"}`), avec = (L, x) => [...new Set([...L, x])].filter((n) => n > 0).sort((a, b) => a - b), tiret = "–";
const tableau = (tetes, lignes, { cl = "", nom = "" } = {}) => `<div class="tb-tour"><table class="tb ${cl}"${nom ? ` aria-label="${nom}"` : ""}><thead><tr>${tetes.map((t) => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${lignes.map((l) => `<tr${l.on ? ' class="on"' : ""}>${l.c.map((x, i) => (i ? `<td${x.t ? ` class="${x.t}"` : ""}>${x.h ?? x}</td>` : `<th scope="row">${x}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
const poser = (k, n, dit) => `<button type="button"${data({ a: "sim-c", o: "revenu", k, n })}>${dit}</button>`;

// Sur téléphone, un tableau de plus s'ouvre au toucher : la page reste courte, rien ne disparaît.
const pli = (t, corps) => (grand() ? `<h3>${t}</h3>${corps}` : `<details class="det sim-ans"><summary><span>${t}</span></summary>${corps}</details>`);
/** Le résumé qui reste en bas pendant qu'on remplit les cases, sur téléphone. */
export function barreRevenu(v, mode) {
  const x = revenu(v, mode); return `<button type="button" class="sim-barre" data-a="sim-voir"><span>${x.debut === null ? "Montant jamais atteint" : `<b>${euros(x.brut)} par mois</b>, ${x.fin ? `pendant ${ansDe(x.duree)}` : "encore de l’argent après 60 ans"}`}</span><b>Voir</b></button>`;
}
// Une retraite déjà prévue change tout : le capital donne plus avant elle, moins après. But : ce qu'il faut sans elle, pour comparer.
function carteRetraite(v, part, but) {
  if (!(v.pension > 0)) return ""; if (v.pensionDans === null) return `<p class="aide" data-k="sim-pension">${ico("info", 16)} <span>Écris dans combien d’années ta retraite arrive : je la compte dans ton revenu.</span></p>`;
  const r = avecPension(v, part), quand = v.pensionDans > 0 ? `en ${dansMois(Math.round(v.pensionDans * 12))}` : "dès maintenant", tot = v.pensionDans * 12 > (r.mois ?? Infinity), gagne = r.mois !== null && but.mois !== null ? but.mois - r.mois : 0, n = r.mois;
  return `<div class="carte constat" data-k="sim-pension">${ico("sunrise", 22)}<div><b>Avec ta retraite de ${euros(v.pension)} par mois</b><p>${n === null ? `Même avec elle, tu n’atteindrais pas ${euros(v.voulu)} par mois en 60 ans.` : `${n ? `Tu y serais vers <b>${dansMois(n)}</b>, dans ${dureeDite(n)}` : "<b>Tu y es déjà</b>"}, avec ${euros(r.capital)} d’aujourd’hui${gagne > 0 ? `. C’est ${dureeDite(gagne)} plus tôt que sans elle` : ""}.`}</p>
  <p>${tot ? `Tes placements donneraient ${euros(r.avant)} par mois, puis ${r.apres ? euros(r.apres) : "plus rien"} quand elle arrive, ${quand}.` : r.apres ? `Elle arrive ${quand} : tes placements donneraient les ${euros(r.apres)} qui manquent.` : `Elle arrive ${quand}, et suffit à elle seule.`}${v.loyers > 0 ? " Tes loyers d’aujourd’hui sont comptés." : ""} Avant impôts.</p></div></div>`;
}
// Le gros chiffre ne parle que des placements : avec une retraite prévue, le total se dit juste dessous.
function auTotal(v, x) {
  if (!(v.pension > 0) || v.pensionDans === null) return ""; const n = Math.round(v.pensionDans * 12), tot = n > x.debut, tout = x.reel + (v.loyers || 0) + v.pension;
  return `<p class="aide" data-k="sim-avec-retraite">${ico("sunrise", 16)} <span>Avec ta retraite de ${euros(v.pension)}${v.loyers > 0 ? " et tes loyers" : ""}, tu aurais <b>${euros(tout)}</b> par mois ${tot ? `quand elle arrivera, en ${dansMois(n)}` : "dès le départ"}, en euros d’aujourd’hui, avant impôts${tot && x.fin && x.fin < n ? ". Mais ton capital serait déjà épuisé" : ""}.</span></p>`;
}
export function vueRevenu(v, mode, hypo) {
  const annuel = mode.combien === "annuel", fixe = mode.combien === "fixe", essai = (o, m = {}) => revenu({ ...v, taxe: null, ...o }, { ...mode, ...m }), x = revenu(v, mode), an0 = +moisReel().slice(0, 4);
  if (x.debut === null) return `<p class="sim-nom">Ton revenu</p><b class="gros">Pas encore</b><p>Avec ces chiffres, tu n’atteindrais pas ${euros(v.cible)} en 60 ans. Augmente le versement, ou baisse le montant visé.</p>${hypo}`;
  // Ce que dit la dernière colonne : combien de temps ça tiendrait, ou ce que le revenu vaudrait vingt ans après.
  const bout = annuel ? "20 ans après*" : "Tiendrait", fin = (z) => (z.debut === null ? { h: tiret } : annuel ? { h: z.reel20 === null ? tiret : euros(z.reel20) } : { h: ansDe(z.duree), t: z.duree === Infinity ? "ok" : z.duree < 360 ? "bas" : "" }), reel = (z) => (z.debut === null ? tiret : euros(z.reel));
  const k = x.debut / 12, prix = 1 + v.inflation / 100, H = Math.min(75, Math.max(Math.ceil(k) + 30, x.fin ? Math.ceil(x.fin / 12) + 2 : 0)), L = Array.from({ length: H + 1 }, (_, i) => x.ans[i] || (x.fin ? { valeur: 0, retire: x.ans.at(-1).retire, brut: 0 } : null)).filter(Boolean), i30 = Math.min(L.length - 1, Math.ceil(k) + 30);
  const suite = v.pendant > 0 ? v.suite : 0, touche = x.net < x.brut - 1 && !v.T?.manque.size ? x.net : x.brut, i10 = Math.min(x.ans.length - 1, Math.ceil(k) + 10), ecart = touche - suite, cle = fixe ? "retrait" : "pct", dit = (n) => (fixe ? euros(n) : pct(n, { d: 2 })), part = fixe ? 4 : v.pct, but = pourToucher(v, part), depart = mode.quand === "date" ? v.debut : Math.round(k), mal = Math.max(4, v.inflation + 2);
  return `<p class="sim-nom">Ton revenu, au départ</p><b class="tres-gros sim-somme" data-n="${Math.round(x.brut) * 100}" data-rond></b><p>par mois, ${x.debut ? `à partir de <b>${dansMois(x.debut)}</b>` : "<b>dès maintenant</b>"}, avec ${euros(x.capital)} de capital.${x.debut ? ` Cela vaudrait <b>${euros(x.reel)}</b> en euros d’aujourd’hui.` : ""}</p>${v.loyers > 0 ? `<p class="aide" data-k="sim-loyers">${ico("key-round", 16)} <span>Avec tes loyers d’aujourd’hui, environ ${euros(v.loyers)} par mois, cela ferait <b>${euros(x.reel + v.loyers)}</b> par mois${x.debut ? " en euros d’aujourd’hui" : ""}, avant impôts et charges.</span></p>` : ""}
  ${auTotal(v, x)}${v.T ? carteBrutNet(v.T, { titre: "Par mois, la première année", brut: x.brut, impot: x.brut - x.net, mois: x.debut, plus: `En ${x.fin && x.fin / 12 < i10 ? "tout" : "dix ans"}, tu retirerais ${euros(x.ans[i10].retire)}, soit environ <b>${euros(x.ans[i10].retire - x.ans[i10].impot)}</b> après impôt.` }) : ""}
  <div class="sim-verdict ${x.fin ? "" : "ok"}">${ico(x.fin ? "triangle-alert" : "circle-check", 20)}<div><b>${x.fin ? `Il ne resterait plus rien en ${dansMois(x.fin)}` : "Il resterait de l’argent après 60 ans"}</b><p>${x.fin ? `Ton capital tiendrait ${dureeDite(x.duree)} après le premier retrait.` : `Avec ces chiffres, environ ${euros(L[i30].valeur)} en ${an0 + i30}, soit ${euros(L[i30].valeur / prix ** i30)} d’aujourd’hui.`}</p></div></div>${hypo}
  ${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: L.map((p, i) => ({ x: i, y: p.valeur })) }, { nom: "Total retiré", serie: 2, valeurs: L.map((p, i) => ({ x: i, y: p.retire })) }], { demi: true, haut: 210, x: (a) => (a ? String(an0 + a) : "Auj."), borne: { x: Math.min(k, L.length - 1), nom: "Premier retrait" } })}
  ${suite > 0 ? `<p class="sim-dit">${ecart > 0 ? `Tu touches ${euros(touche)}${touche < x.brut ? " après impôt" : ""} et tu réinvestis ${euros(suite)} : il te reste vraiment <b>${euros(ecart)}</b> de plus par mois.` : `Tu touches ${euros(touche)}${touche < x.brut ? " après impôt" : ""}, mais tu réinvestis ${euros(suite)} : au total, tu ajoutes encore de l’argent.${ecart < 0 ? ` Verser ${euros(-ecart)} sans rien retirer laisse le même budget.` : ""}`}</p>` : ""}
  <div class="sim-faits"><div><small>Retiré en 10 ans</small><b>${euros(x.ans[Math.min(x.ans.length - 1, Math.ceil(k) + 10)].retire)}</b></div><div><small>Capital au départ</small><b>${euros(x.capital)}</b></div></div>
  <h3>Combien te verser ?</h3>${tableau([fixe ? "Par mois" : "Part par an", fixe ? "En euros d’aujourd’hui" : "Par mois", bout], (fixe ? avec([300, 500, 800, 1000, 1500, 2000], v.retrait) : avec([2, 3, 4, 5, 6, 8, 10], v.pct)).map((n) => { const q = essai({ [cle]: n }); return { on: n === v[cle], c: [poser(cle, n, dit(n)), q.debut === null ? tiret : euros(fixe ? q.reel : q.brut), fin(q)] }; }), { nom: "Combien te verser" })}
  ${pli("Quand commencer ?", tableau(["Dans", "Capital", "Par mois*", bout], avec([5, 10, 15, 20, 25, 30], depart).map((n) => { const q = essai({ debut: n }, { quand: "date" }); return { on: n === depart, c: [poser("debut", n, `${n} an${n > 1 ? "s" : ""}`), euros(q.capital), reel(q), fin(q)] }; }), { nom: "Quand commencer" }))}
  ${pli("Selon le rendement", `<p class="doux">${annuel ? "Le revenu par mois 20 ans après le départ, en euros d’aujourd’hui." : "Combien de temps le capital tiendrait."} En ligne, le rendement par an. En colonne, ce que tu retires${fixe ? " par mois" : " par an"}.</p>${tableau([`<span class="lecteur">Rendement</span>`, ...(fixe ? [500, 1000, 1500, 2000] : [3, 4, 5, 6, 8]).map(dit)], avec([2, 3, 4, 5, 6, 7], v.taux).map((n) => ({ on: n === v.taux, c: [pct(n, { d: 2 }), ...(fixe ? [500, 1000, 1500, 2000] : [3, 4, 5, 6, 8]).map((a) => fin(essai({ taux: n, [cle]: a })))] })), { cl: "grille", nom: "Selon le rendement" })}`)}
  ${pli("Et si ça se passe mal ?", tableau(["Ce qui arrive", "Par mois*", bout], [[enDemo() ? "Les chiffres de la démo" : "Tes chiffres", {}], ["Chute de 30 % juste après le départ", { chute: 30 }], ["Rendement 2 points plus bas", { taux: v.taux - 2 }], [`Prix qui montent de ${pct(mal)} par an`, { inflation: mal }], ["Plus aucun versement après le départ", { suite: 0 }], ["Tout à la fois", { chute: 30, taux: v.taux - 2, inflation: mal, suite: 0 }]].map(([t, o], i) => { const q = essai(o); return { on: !i, c: [t, reel(q), fin(q)] }; }), { nom: "Et si ça se passe mal" }))}
  <p class="doux">* En euros d’aujourd’hui, avant impôt.${annuel ? "" : " « 60 ans + » : il resterait de l’argent 60 ans après le départ."}</p>
  <h3>Pour te verser ${euros(v.voulu)} par mois</h3><p>En retirant ${pct(part, { d: 2 })} par an, il te faudrait <b>${euros((v.voulu * 1200) / part)}</b> avec les prix d’aujourd’hui. ${v.loyers > 0 && v.loyers < v.voulu ? `En comptant tes loyers d’aujourd’hui, environ ${euros(v.loyers)} par mois, ce serait <b>${euros(((v.voulu - v.loyers) * 1200) / part)}</b>. ` : ""}${but.mois === null ? "Tu n’y arriverais pas en 60 ans avec ces versements." : but.mois ? `Tu y serais vers <b>${dansMois(but.mois)}</b>, dans ${dureeDite(but.mois)}${v.inflation > 0 ? ` : avec la hausse des prix, il faudra alors ${euros(but.capital)}` : ""}.` : "Tu les as déjà."}</p>${carteRetraite(v, part, but)}
  <details class="det sim-ans"><summary><span>Voir année par année</span></summary>${tableau(["Année", "Capital", "Par mois", "Total retiré"], L.map((p, i) => ({ on: i === Math.ceil(k), c: [an0 + i, euros(p.valeur), p.brut ? euros(p.brut) : tiret, euros(p.retire)] })), { nom: "Année par année" })}</details>`;
}
