// Un robot qui visite le site comme quelqu'un qui touche à tout : chaque page, puis chaque bouton, puis chaque bouton de ce qui s'est ouvert. Tout est inventé.
// Les pages viennent de main.js lui-même : une page ajoutée demain est visitée sans rien changer ici.
import { readFileSync } from "node:fs";
globalThis.CSS ??= { escape: String }; globalThis.scrollY ??= 0; globalThis.innerWidth ??= 390; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
globalThis.document ??= { addEventListener() {}, documentElement: { toggleAttribute() {}, setAttribute() {}, dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, visibilityState: "visible" };
// Un téléchargement ou un fil d'attente peut finir après le test : il trouve ici de quoi se taire.
const rien = () => new Proxy(function () {}, { get: (x, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" || typeof k === "symbol" ? undefined : rien()), set: () => true, apply: rien }); document.createElement ??= rien; document.body ??= rien();
const { monde, E } = await import("./pepite-aide.js"), etat = await import("../app/js/etat.js"), { nav, faire, bulleVue, taire } = await import("../app/js/ui.js");
const src = readFileSync(new URL("../app/js/main.js", import.meta.url), "utf8"), portee = { nav, CONFIG: null, salon: () => "" };
for (const [, noms, d] of src.matchAll(/^import \{([^}]+)\} from "(\.[^"]+)";/gm)) { const m = await import(new URL(d, new URL("../app/js/", import.meta.url))); for (const n of noms.split(",").map((x) => x.trim()).filter(Boolean)) { const [a, b = a] = n.split(" as "); portee[b] = m[a]; } }
for (const [, n, d] of src.matchAll(/^import \* as (\w+) from "(\.[^"]+)";/gm)) portee[n] = await import(new URL(d, new URL("../app/js/", import.meta.url)));
const lit = /const PAGES = (\{[\s\S]*?\n\});/.exec(src)[1];
export const PAGES = new Function(...Object.keys(portee), `return ${lit}`)(...Object.values(portee)); Object.assign(PAGES, portee.PAGES_PLUS);
const attr = (s) => Object.fromEntries([...s.matchAll(/data-([a-z]+)="([^"]*)"/g)].map(([, k, v]) => [k, v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")]));
const boutons = (html) => [...html.matchAll(/<(?:button|a|label)\b([^>]*\bdata-a="[^"]+"[^>]*)>/g)].map(([, s]) => attr(s));
const el = () => { const x = { value: "", dataset: {}, style: {}, files: [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, matches: () => false, click() {}, focus() {}, animate() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), querySelector: () => null, querySelectorAll: () => [], append() {}, remove() {} }; x.closest = () => x; return x; };
// Ce qui sort du site ou attend un vrai appareil n'apprend rien ici.
const LAISSE = /^(?:sauver|exporter|restaurer|contact|mail-copier|livre-fichier|im-copier|im-tout|lancer-demo|demo-quitter|effacer|confirmer-oui|verrou-effacer)$/;
/** monter() remet le monde de départ. voir(html, chemin) reçoit chaque écran et chaque fiche. Rend { ecrans, gestes, pannes }. */
export async function visiter({ monter, voir, profondeur = 2, pages = Object.keys(PAGES), garde = () => true, max = 4000 }) {
  const faits = new Set(), vus = new Set(), pannes = []; let gestes = 0, file = [];
  const ecran = () => { const p = PAGES[nav.page], L = []; if (p) L.push([`${nav.page}`, () => p.vue(nav.p || {})]); for (const f of nav.feuilles) if (!f.sort) L.push([`fiche ${f.cle}`, f.vue]); L.push(["bulle", bulleVue]); return L; };
  const lire = (chemin) => { for (const [n, f] of ecran()) { let html = ""; try { html = String(f() ?? ""); } catch (e) { pannes.push(`${chemin.join(" > ")} [${n}] ${e.message}`); continue; } const c = `${n}|${html}`; if (vus.has(c)) continue; vus.add(c); voir(html, [...chemin, n]); for (const d of boutons(html)) { const k = JSON.stringify(d); if (faits.has(k) || LAISSE.test(d.a) || !garde(d)) continue; faits.add(k); file.push([...chemin, d]); } } };
  const poser = () => { taire(); monter(); nav.feuilles = []; nav.pile = []; nav.avant = []; nav.p = {}; nav.page = "mois"; };
  const rejouer = async (chemin) => { poser(); [nav.page, nav.p] = Array.isArray(chemin[0]) ? chemin[0] : [chemin[0], {}]; for (const d of chemin.slice(1)) { const { a, ...x } = d; try { const r = faire(a, x, el(), { preventDefault() {} }); if (r?.then) await Promise.race([r.catch(() => {}), new Promise((ok) => setTimeout(ok, 30))]); } catch (e) { pannes.push(`${chemin.map((y) => y.a || y).join(" > ")} ${e.message}`); } } };
  for (const p of pages) { poser(); [nav.page, nav.p] = Array.isArray(p) ? p : [p, {}]; lire([p]); }
  for (let n = 1; n <= profondeur; n++) { const L = file; file = []; for (const c of L) { if (++gestes > max) break; await rejouer(c); lire(c.map((x) => (x.a ? x : x))); } }
  poser(); return { ecrans: vus.size, gestes, pannes };
}
export { monde, E, etat, nav, faire };
