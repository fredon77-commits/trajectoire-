// Le moteur d'écran : un champ où l'on tape garde le clavier, le texte et le curseur, quoi qu'il apparaisse autour.
import test from "node:test"; import assert from "node:assert/strict"; import { page, racine, ecrit } from "./mini-dom.js";
const stock = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, matchMedia: () => ({ matches: true }), document: page });
const { poser } = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), { etape } = await import("../app/js/ecrans/etapes.js"), { nav } = await import("../app/js/ui.js"), { moisVide, cleMois } = await import("../app/js/calculs/budget.js");
const champ = (r, i = 0) => r.querySelectorAll("INPUT")[i], taper = (e, t) => { e.focus(); e.value = t; e.setSelectionRange(t.length, t.length); };
const C = (n, v = "") => `<span class="euro"><input data-i="montant" data-v="${n}" value="${v}"><b>€</b></span>`;

test("17 : la première charge fixe se tape d'une traite, même quand « tout est déjà passé ? » apparaît", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 24, 12) });
  const { E } = Etat, cle = cleMois(), m = { ...moisVide(cle), comptes: [{ id: "a", nom: "Courant", solde: 100000, personne: "p" }], charges: [{ id: "l", nom: "Loyer", icone: "house", montant: null, etat: "avenir", compte: "a" }], etapes: { comptes: 1 } };
  Object.assign(E, { parcours: "budget", personnes: [{ id: "p", nom: "Alex", couleur: 1 }], mois: { [cle]: m }, courant: cle }); nav.page = "etape"; nav.p = { v: "charges" };
  const r = racine(); poser(r, etape()); const e = r.querySelectorAll("INPUT").find((x) => x.dataset.i === "ligne-montant"); assert.doesNotMatch(etape(), /charges-passees/);
  for (const [frappe, v] of [["6", 600], ["60", 6000], ["600", 60000]]) { taper(e, frappe); m.charges[0].montant = v; poser(r, etape()); assert.ok(page.activeElement === e, `le champ garde la main après « ${frappe} »`); assert.equal(e.value, frappe); assert.ok(e.isConnected); }
  assert.match(etape(), /charges-passees/, "le bandeau est bien là"); assert.match(ecrit(r), /charges-passees/);
});
test("17 : un bandeau au-dessus, au-dessous, ou à la place d'un paragraphe ne refait pas le champ", () => {
  const cadres = [(x) => x, (x) => `<p class="aide">Aide</p>${x}`, (x) => `<button class="bandeau" data-a="tout"><b>Tout est passé ?</b></button>\n${x}`, (x) => `${x}<div class="etonne">C’est bien ça ?</div>`, (x) => `<p>Un</p><p>Deux</p>\n${x}<p>Trois</p>`, (x) => `<div class="carte"><p>Autre carte</p></div>${x}<div class="carte">Fin</div>`, (x) => `<button class="bandeau">A</button><button class="bandeau">B</button><p>C</p>${x}`];
  for (const [i, avant] of cadres.entries()) for (const [j, apres] of cadres.entries()) for (const cle of ["", ' data-k="x"']) {
    const zone = (v) => `<div class="carte"${cle}><div class="ligne">${C("a", v)}</div></div>`, r = racine(); poser(r, avant(zone("6"))); const e = champ(r); taper(e, "60"); poser(r, apres(zone("60"))); assert.ok(page.activeElement === e, `cadre ${i} vers ${j}`); assert.equal(e.value, "60");
  }
});
test("17 : une ligne qui change de place ne lui fait pas perdre la main", () => {
  const l = (n) => `<div class="ligne" data-k="${n}">${C(n)}</div>`, r = racine(); poser(r, ["a", "b", "c", "d"].map(l).join("")); const e = champ(r, 2); taper(e, "12");
  for (const ordre of ["cabd", "abdc", "dcba", "xcy", "abcd", "c", "bac"]) { poser(r, [...ordre].map(l).join("")); assert.ok(page.activeElement === e, ordre); assert.equal(r.childNodes.map((n) => n.getAttribute("data-k")).join(""), ordre); }
});
test("17 : si l'écran change au point de refaire le champ, le texte et le curseur suivent", () => {
  const r = racine(); poser(r, `<div class="un">${C("a", "1")}</div>`); taper(champ(r), "123"); champ(r).setSelectionRange(2, 2); poser(r, `<section><p>Tout autre chose</p><div>${C("a", "1")}</div></section>`);
  const e = champ(r); assert.ok(page.activeElement === e); assert.equal(e.value, "123"); assert.equal(e.selectionStart, 2);
});
test("17 : le clavier ne saute jamais sur un autre champ, ni sur une autre page", () => {
  const r = racine(); poser(r, `<main data-k="un">${C("a", "1")}</main>`); taper(champ(r), "123"); poser(r, `<main data-k="un">${C("b", "7")}</main>`); assert.equal(page.activeElement, null); assert.equal(champ(r).value, "7", "le texte de l'un ne passe pas dans l'autre");
  taper(champ(r), "8"); poser(r, `<main data-k="deux">${C("b", "7")}</main>`); assert.equal(page.activeElement, null);
});
test("17 : mille écrans au hasard, l'affichage est juste et le champ garde la main tant qu'il existe", () => {
  let g = 11; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return (g >> 8) % n; };
  const bloc = (p, vus) => { const x = alea(9); if (x < 2 || p > 3) return `<p class="${"ab"[alea(2)]}">${alea(3)}</p>`; if (x === 2) return `<button class="bandeau" data-a="x${alea(3)}">${alea(4)}</button>`; if (x === 3) return `texte ${alea(3)} `; const cle = alea(2) ? "" : `k${alea(6)}`, k = cle && !vus.has(cle) ? (vus.add(cle), ` data-k="${cle}"`) : "", dans = new Set(); if (x < 6) return `<div class="ligne"${k}>${C("abcd"[alea(4)])}</div>`; return `<div class="${"cd"[alea(2)]}"${k}>${Array.from({ length: alea(5) }, () => bloc(p + 1, dans)).join("")}</div>`; };
  const ecran = () => { const v = new Set(); return Array.from({ length: 1 + alea(6) }, () => bloc(0, v)).join(""); }; let gardes = 0;
  const r = racine(); poser(r, ecran());
  for (let n = 0; n < 1000; n++) {
    const L = r.querySelectorAll("INPUT"), e = L.length ? L[alea(L.length)] : null; if (e) taper(e, `t${n}`); const html = ecran(), but = racine(); poser(r, html); { const actif = page.activeElement; page.activeElement = null; poser(but, html); page.activeElement = actif; } assert.equal(ecrit(r), ecrit(but), `écran ${n}`);
    const a = page.activeElement; if (a) { gardes++; assert.equal(a.value, `t${n}`); assert.equal(a.dataset.v, e.dataset.v); assert.ok(a.isConnected); }
  }
  assert.ok(gardes > 20, `${gardes} champs gardés`); page.activeElement = null;
});
