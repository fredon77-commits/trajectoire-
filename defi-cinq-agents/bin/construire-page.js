#!/usr/bin/env node
'use strict';
// Construit dist/ : une version autonome (sans serveur) du bureau et de la boutique, pour un hébergement statique.
const fs = require('fs');
const path = require('path');

const racine = path.join(__dirname, '..');
const dist = path.join(racine, 'dist');
fs.mkdirSync(dist, { recursive: true });
const modules = ['config', 'temps', 'budget', 'bureau', 'boutique', 'agents', 'reunion', 'donnees-demo', 'rapport', 'simulation', 'navigateur'];

let app = `// Généré par bin/construire-page.js à partir de src/ — ne pas modifier à la main.
(function () {
  'use strict';
  var defs = {}, cache = {};
  function req(nom) {
    var cle = nom.replace(/^\\.\\//, '');
    if (cache[cle]) return cache[cle].exports;
    if (!defs[cle]) throw new Error('module inconnu : ' + nom);
    var module = { exports: {} };
    cache[cle] = module;
    defs[cle](module, module.exports, req);
    return module.exports;
  }
`;
for (const m of modules) {
  const code = fs.readFileSync(path.join(racine, 'src', `${m}.js`), 'utf8');
  app += `  defs[${JSON.stringify(m)}] = function (module, exports, require) {\n${code}\n};\n`;
}
app += `
  var defi = null;
  try { if (window.parent !== window && window.parent.DEFI) defi = window.parent.DEFI; } catch (e) { defi = null; }
  if (!defi) defi = req('navigateur');
  window.DEFI = defi;
  var fetchOrigine = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (url, opts) {
    opts = opts || {};
    var u = String(url);
    if (u.indexOf('/api/') !== 0) return fetchOrigine(url, opts);
    var corps = {};
    try { corps = opts.body ? JSON.parse(opts.body) : {}; } catch (e) { corps = {}; }
    return defi.traiter(opts.method || 'GET', u.split('?')[0], corps).then(function (r) {
      return new Response(JSON.stringify(r[1]), { status: r[0], headers: { 'Content-Type': 'application/json' } });
    });
  };
})();
`;
fs.writeFileSync(path.join(dist, 'app.js'), app);

const meta = (titre, desc) => `<title>${titre}</title>\n<meta name="claude:search" content="${desc}">`;
const injecterApp = (html) => html.replace('<script>\n(() => {', '<script src="app.js"></script>\n<script>\n(() => {');

let bureau = fs.readFileSync(path.join(racine, 'public', 'bureau.html'), 'utf8');
bureau = bureau.replace(', viewport-fit=cover', '')
  .replace(/<title>[^<]*<\/title>/, meta('Défi cinq agents', 'Bureau de démonstration où cinq agents (Direction, Acquisition, Boutique, Analyse, Alternant contenu) se réunissent matin et soir pendant sept jours pour lancer une affiche personnalisée de portrait d’animal. On approuve leurs propositions, on utilise un joker ou le bouton stop, et on lit le rapport de fin. Interface sombre avec fil de discussion animé, indicateurs réel et démo, et une boutique test mobile.'))
  .replace('<button id="stop"', '<button class="b" id="onglet" data-testid="onglet">Boutique test ▸</button>\n  <button id="stop"')
  .replace('</main>', `  <section id="vue-boutique" hidden style="margin-top:14px">
    <div class="panneau" style="display:flex;flex-direction:column;align-items:center;gap:10px">
      <p class="note" style="margin:0">Boutique test vue comme sur un téléphone. Les commandes TEST apparaissent dans le bureau, jamais comme des ventes.</p>
      <iframe id="cadre-boutique" title="Boutique test" src="boutique.html" style="width:min(400px,100%);height:760px;border:10px solid #000;border-radius:34px;background:#fff"></iframe>
    </div>
  </section>
</main>`);
bureau = injecterApp(bureau).replace('</body>', `<script>
{
  const o = document.getElementById('onglet'), v = document.getElementById('vue-boutique'), g = document.querySelector('.grille'), t = document.querySelector('.tuiles');
  const montrer = (b) => { v.hidden = !b; g.hidden = b; o.textContent = b ? '◂ Bureau' : 'Boutique test ▸'; if (!b) dispatchEvent(new Event('defi:rafraichir')); };
  o.addEventListener('click', () => { const b = v.hidden; location.hash = b ? 'boutique' : 'bureau'; montrer(b); });
  addEventListener('hashchange', () => montrer(location.hash === '#boutique'));
  if (location.hash === '#boutique') montrer(true);
}
</script>
</body>`);
fs.writeFileSync(path.join(dist, 'index.html'), bureau);

let boutique = fs.readFileSync(path.join(racine, 'public', 'boutique.html'), 'utf8');
boutique = boutique.replace(', viewport-fit=cover', '')
  .replace(/<title>[^<]*<\/title>/, meta('Portrait de mon animal — boutique test', 'Boutique test mobile pour une affiche A4 personnalisée de portrait d’animal : choix du style, de l’animal et du nom, aperçu illustré en direct, panier et commande de test sans paiement.'))
  .replace(' src="/api/apercu.svg?style=aquarelle&animal=chat&nom="', '');
fs.writeFileSync(path.join(dist, 'boutique.html'), injecterApp(boutique));
console.log('dist/ construit :', fs.readdirSync(dist).join(', '));
