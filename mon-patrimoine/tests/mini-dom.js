// Une page miniature pour les tests du moteur d'écran : assez de DOM pour poser(), et la même règle que le navigateur,
// un champ qu'on enlève ou qu'on déplace perd le clavier.
const VIDES = new Set(["INPUT", "IMG", "BR"]), clair = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
export const page = { activeElement: null };
class Noeud {
  constructor(type, nom) { this.nodeType = type; this.nodeName = nom; this.childNodes = []; this.parentNode = null; this.style = { setProperty() {}, removeProperty() {} }; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() { const L = this.parentNode?.childNodes; return L?.[L.indexOf(this) + 1] ?? null; }
  get isConnected() { let x = this; while (x.parentNode) x = x.parentNode; return !!x.racine; }
  get textContent() { return this.nodeType === 3 ? this.data : this.childNodes.map((n) => n.textContent).join(""); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  remove() { if (this.contains(page.activeElement)) page.activeElement = null; const L = this.parentNode?.childNodes; if (L) L.splice(L.indexOf(this), 1); this.parentNode = null; }
  insertBefore(n, ref) { n.remove(); const L = this.childNodes; L.splice(ref ? L.indexOf(ref) : L.length, 0, n); n.parentNode = this; return n; }
  append(n) { this.insertBefore(n, null); }
}
class Element extends Noeud {
  constructor(nom) { super(1, nom); this.a = new Map(); this.classList = { toggle() {} }; }
  get attributes() { return [...this.a].map(([name, value]) => ({ name, value })); }
  getAttribute(k) { return this.a.get(k) ?? null; } hasAttribute(k) { return this.a.has(k); } removeAttribute(k) { this.a.delete(k); }
  setAttribute(k, v) { this.a.set(k, String(v)); if (k === "value" && !this.sale) this.v = String(v); }
  get value() { return this.v ?? ""; } set value(x) { this.v = String(x); this.sale = true; }
  get dataset() { return Object.fromEntries([...this.a].filter(([k]) => k.startsWith("data-")).map(([k, v]) => [k.slice(5), v])); }
  get type() { return this.a.get("type") || "text"; }
  querySelectorAll(nom) { const R = []; const f = (n) => { for (const x of n.childNodes) { if (x.nodeName === nom.toUpperCase()) R.push(x); f(x); } }; f(this); return R; }
  closest() { return null; } matches() { return false; } setSelectionRange(d, f) { this.selectionStart = d; this.selectionEnd = f; }
  focus() { if (this.isConnected) page.activeElement = this; }
  set innerHTML(html) {
    const pile = [this.content || this];
    for (const [, com, ferme, nom, attrs, seul, texte] of html.matchAll(/(<!--.*?-->)|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/gs)) {
      if (com) continue; const haut = pile.at(-1); if (texte !== undefined) { const t = new Noeud(3, "#text"); t.data = clair(texte); haut.append(t); continue; }
      const N = nom.toUpperCase(); if (ferme) { if (pile.at(-1).nodeName !== N) throw new Error(`balise mal fermée : ${nom} dans ${pile.at(-1).nodeName}`); pile.pop(); continue; }
      const e = new Element(N); for (const [, k, x, y, z] of attrs.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) e.setAttribute(k, clair(x ?? y ?? z ?? "")); haut.append(e); if (!seul && !VIDES.has(N)) pile.push(e);
    }
    if (pile.length !== 1) throw new Error("balise jamais fermée");
  }
}
/** Ce que la page montre, pour comparer deux écrans. */
export const ecrit = (n) => (n.nodeType === 3 ? n.data : `<${n.nodeName}${[...n.a].sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => ` ${k}="${v}"`).join("")}>${n.childNodes.map(ecrit).join("")}</>`);
export const racine = () => Object.assign(new Element("DIV"), { racine: true });
Object.assign(page, {
  addEventListener() {}, querySelectorAll: () => [], getElementById: () => null, documentElement: { hasAttribute: () => false },
  createElement: (nom) => { const e = new Element(nom.toUpperCase()); if (nom === "template") e.content = new Element("#fragment"); return e; },
  createTreeWalker: (haut) => { const L = []; const f = (n) => n.childNodes.forEach((x) => { if (x.nodeType === 3) L.push(x); f(x); }); f(haut); let i = -1; return { nextNode: () => ++i < L.length, get currentNode() { return L[i]; } }; },
});
globalThis.NodeFilter = { SHOW_TEXT: 4 };
