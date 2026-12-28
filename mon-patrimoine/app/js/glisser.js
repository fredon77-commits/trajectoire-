// Rester appuyé sur une ligne, puis la glisser. Tout élément avec data-prise se soulève ; tout élément avec data-but peut la recevoir. Relâchée sans bouger, la feuille des choix reste ouverte.
import { vibrer, calme } from "./ui.js";
const DELAI = 360, TREMBLE = 10, VOULU = 16; // ms d'appui, puis pixels tolérés avant et nécessaires après
const REGLES = []; let g = null, pose = false, avale = 0, tour = 0;
const vif = () => document.querySelectorAll(".ar-but.vise");
const lacherPrise = () => { if (!g) return; clearTimeout(g.t); cancelAnimationFrame(tour); g.el?.classList.remove("tenue"); document.documentElement.classList.remove("glisse"); vif().forEach((b) => b.classList.remove("vise")); g = null; };
function soulever() {
  if (!g || g.pris) return; const dit = g.regles.prendre(g.id); if (!dit) return lacherPrise();
  g.pris = true; g.x0 = g.x; g.y0 = g.y; vibrer(18); g.el.classList.add("tenue"); document.documentElement.classList.add("glisse"); getSelection?.()?.removeAllRanges?.();
  const f = document.createElement("div"); f.className = "ar-vole"; f.setAttribute("aria-hidden", "true"); const L = document.createElement("div"); f.append(L); for (const [t, x] of [["span", dit.nom], ["b", dit.montant], ...(dit.n > 1 ? [["i", `×${dit.n}`]] : [])]) { const e = document.createElement(t); e.textContent = x; L.append(e); } f.append(document.createElement("em")); document.body.append(f); g.vole = f; placer();
}
const placer = () => { const l = g.vole.offsetWidth / 2 + 8; g.vole.style.transform = `translate(${Math.round(Math.max(l, Math.min(innerWidth - l, g.x)))}px, ${Math.round(Math.max(g.vole.offsetHeight + 32, g.y))}px) translate(-50%, calc(-100% - 26px))`; }; // jamais hors de l'écran
const sous = () => document.elementFromPoint(g.x, g.y);
function suivre() {
  if (Math.hypot(g.x - g.x0, g.y - g.y0) > VOULU) g.bouge = true; placer(); const b = g.bouge ? sous()?.closest?.(".voile:not(.sort) [data-but]") : null;
  if (b !== g.but || (b && !b.classList.contains("vise"))) { vif().forEach((x) => x.classList.remove("vise")); b?.classList.add("vise"); g.vole.lastChild.textContent = b ? b.querySelector("b")?.textContent || "" : ""; if (b && b !== g.but) vibrer(6); g.but = b; }
  cancelAnimationFrame(tour); defiler();
}
// Près du haut ou du bas de la feuille, les branches cachées remontent toutes seules.
function defiler() { const c = document.querySelector(".voile:not(.sort):last-child .f-corps") || [...document.querySelectorAll(".voile:not(.sort) .f-corps")].pop(); if (!g?.bouge || !c) return; const r = c.getBoundingClientRect(), d = g.y > r.bottom - 46 ? 7 : g.y < r.top + 34 && g.y > r.top - 30 ? -7 : 0; if (!d) return; const avant = c.scrollTop; c.scrollTop += d; if (c.scrollTop !== avant) tour = requestAnimationFrame(suivre); }
function finir(coupe) {
  if (!g) return; if (!g.pris) return lacherPrise(); avale = Date.now(); const { vole, but, bouge, regles } = g, dehors = bouge && !coupe && !!sous()?.closest?.(".rideau"); lacherPrise();
  const partir = (t) => { if (calme() || !vole.animate) return vole.remove(); vole.animate([{ opacity: 1 }, { opacity: 0, transform: t }], { duration: 200, easing: "ease-in", fill: "forwards" }).finished.finally(() => vole.remove()); };
  if (but && !coupe) { const r = but.getBoundingClientRect(); partir(`translate(${r.left + r.width / 2}px, ${r.top + r.height / 2}px) translate(-50%, -50%) scale(.2)`); return regles.lacher(but); }
  partir(`${vole.style.transform} scale(.9)`); if (dehors) regles.annuler(); else regles.rester();
}
// Les règles d'une prise : celles de son préfixe (« pa: » pour un actif), sinon les premières, celles des dépenses.
const reglesDe = (prise) => REGLES.find((r) => r.pour && prise.startsWith(r.pour)) || REGLES.find((r) => !r.pour);
/** regles : { pour: préfixe de data-prise, prendre(id sans le préfixe) → { nom, montant, n } ou false, lacher(bouton visé), annuler(), rester() }. */
export function glisser(r) {
  REGLES.push(r); if (pose || typeof document === "undefined" || !document.addEventListener) return; pose = true;
  document.addEventListener("pointerdown", (ev) => { if (g) return ev.pointerId === g.doigt ? undefined : g.pris ? undefined : lacherPrise(); const el = ev.target.closest?.("[data-prise]"); if (!el || ev.button > 0 || ev.target.closest(".rond")) return; const regles = reglesDe(el.dataset.prise); if (!regles) return; g = { el, regles, id: el.dataset.prise.slice((regles.pour || "").length), x: ev.clientX, y: ev.clientY, xd: ev.clientX, yd: ev.clientY, doigt: ev.pointerId, souris: ev.pointerType === "mouse" }; g.t = setTimeout(soulever, DELAI); });
  document.addEventListener("pointermove", (ev) => { if (!g || ev.pointerId !== g.doigt) return; g.x = ev.clientX; g.y = ev.clientY; if (g.pris) return suivre(); if (Math.hypot(g.x - g.xd, g.y - g.yd) > TREMBLE) { if (!g.souris) return lacherPrise(); clearTimeout(g.t); soulever(); } }); // au doigt, bouger tôt fait défiler la page ; à la souris, c'est déjà glisser
  document.addEventListener("pointerup", (ev) => { if (g && ev.pointerId === g.doigt) { g.x = ev.clientX; g.y = ev.clientY; finir(false); } });
  document.addEventListener("pointercancel", (ev) => { if (g && ev.pointerId === g.doigt) finir(true); });
  document.addEventListener("touchmove", (ev) => { if (g?.pris && ev.cancelable) ev.preventDefault(); }, { passive: false });
  document.addEventListener("contextmenu", (ev) => { if (ev.target.closest?.("[data-prise]") && (g || Date.now() - avale < 800)) ev.preventDefault(); });
  document.addEventListener("dragstart", (ev) => { if (ev.target.closest?.("[data-prise]")) ev.preventDefault(); });
  document.addEventListener("click", (ev) => { if (Date.now() - avale < 400) { avale = 0; ev.preventDefault(); ev.stopPropagation(); } }, true); // le clic que le téléphone envoie en relâchant
  addEventListener("keydown", (ev) => { if (ev.key === "Escape" && g?.pris) { const v = g.vole; lacherPrise(); v.remove(); avale = Date.now(); } });
}
