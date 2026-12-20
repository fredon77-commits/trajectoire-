'use strict';
// Serveur local sans dépendance : boutique test (publique sur le réseau local) + bureau privé (clé d'accès).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Simulation } = require('./simulation');
const { Boutique, apercuSVG, calculerPanier, STYLES, ANIMAUX } = require('./boutique');
const { ROLES } = require('./bureau');
const { calculerBilan } = require('./rapport');
const C = require('./config');

const PUBLIC = path.join(__dirname, '..', 'public');

function creerServeur({ cle = process.env.BUREAU_CLE || crypto.randomBytes(9).toString('base64url'), cerveaux } = {}) {
  const boutique = new Boutique();
  let sim = new Simulation({ mode: 'interactif', boutique, cerveaux });
  let enCours = false;

  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  const fichier = (res, nom, type) => {
    fs.readFile(path.join(PUBLIC, nom), (err, buf) => {
      if (err) { res.writeHead(404); res.end('introuvable'); return; }
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      res.end(buf);
    });
  };
  const lireCorps = (req) => new Promise((ok, ko) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 1e5) { ko(new Error('corps trop gros')); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { ko(new Error('JSON invalide')); } });
  });
  const autorise = (req) => {
    const ck = (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith('bureau='));
    const fourni = (ck && decodeURIComponent(ck.slice(7))) || req.headers['x-bureau-cle'] || '';
    const a = Buffer.from(String(fourni)); const b = Buffer.from(cle);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  function etatBureau() {
    const e = sim.exporter();
    const bilan = calculerBilan(e);
    return {
      roles: ROLES, mode: sim.mode, termine: sim.termine, etape: sim.etapeCourante, index: sim.index, raisonFin: sim.raisonFin,
      tuiles: {
        reel: { pub: e.budgets.REEL.parCategorie.publicite || 0, restant: e.budgets.REEL.restant, ventesVerifiees: bilan.reel.ventesPayeesVerifiees, ia: e.budgets.REEL.parCategorie.ia || 0 },
        demo: { pub: bilan.demo.pub, restant: e.budgets.DEMO.restant, reserve: e.budgets.DEMO.reserve, plafond: e.budgets.DEMO.plafondTotal, ventes: bilan.demo.nettes, annulees: bilan.demo.annulees, ia: bilan.demo.ia, ca: bilan.demo.ca, resultat: bilan.demo.resultat },
        tests: { commandes: boutique.commandesTest().length, evenements: boutique.evenements.length },
        referenceEur: C.PLAFOND_REFERENCE_EUR, plafondJournalier: C.PLAFOND_JOURNALIER_PROPOSE_EUR,
      },
      journal: e.journal, propositions: e.propositions, file: e.propositions.filter((p) => p.etat === 'en file'),
      lignes: e.lignes, joker: e.joker, arret: e.arret, gel: e.gel, rapport: sim.rapport,
    };
  }

  async function avancer(tout) {
    if (enCours) throw new Error('une étape est déjà en cours');
    enCours = true;
    try {
      if (tout) await sim.lancerTout(); else await sim.etape();
    } finally { enCours = false; }
  }

  const serveur = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    const p = url.pathname;
    try {
      // ---------- pages ----------
      if (req.method === 'GET' && (p === '/' || p === '/boutique')) return fichier(res, 'boutique.html', 'text/html; charset=utf-8');
      if (req.method === 'GET' && p === '/bureau') {
        const q = url.searchParams.get('cle');
        if (q) {
          if (q !== cle) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Clé du bureau invalide.'); }
          res.writeHead(302, { 'Set-Cookie': `bureau=${encodeURIComponent(cle)}; HttpOnly; SameSite=Strict; Path=/`, Location: '/bureau' });
          return res.end();
        }
        if (!autorise(req)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Bureau privé : ouvrez le lien avec ?cle=… affiché dans le terminal.'); }
        return fichier(res, 'bureau.html', 'text/html; charset=utf-8');
      }
      // ---------- API boutique (test) ----------
      if (req.method === 'GET' && p === '/api/produit') return json(res, 200, { produit: C.PRODUIT, styles: STYLES, animaux: ANIMAUX, panier: calculerPanier({}), env: 'TEST' });
      if (req.method === 'GET' && p === '/api/apercu.svg') {
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" });
        return res.end(apercuSVG({ style: url.searchParams.get('style'), animal: url.searchParams.get('animal'), nom: url.searchParams.get('nom') }));
      }
      if (req.method === 'POST' && p === '/api/evenements') {
        const b = await lireCorps(req);
        return json(res, 201, boutique.evenement(b.type, { variante: b.variante, source: b.source }));
      }
      if (req.method === 'POST' && p === '/api/commandes') {
        const b = await lireCorps(req);
        return json(res, 201, boutique.commanderTest(b));
      }
      // ---------- API bureau (privée) ----------
      if (p.startsWith('/api/bureau')) {
        if (!autorise(req)) return json(res, 403, { erreur: 'bureau privé' });
        if (req.method === 'GET' && p === '/api/bureau/etat') return json(res, 200, etatBureau());
        if (req.method === 'GET' && p === '/api/bureau/rapport') {
          res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
          return res.end(sim.rapport || 'Rapport disponible à la fin de la démo (ou après STOP).');
        }
        if (req.method !== 'POST') return json(res, 405, { erreur: 'méthode' });
        const b = await lireCorps(req);
        if (p === '/api/bureau/reinitialiser') {
          if (enCours) return json(res, 409, { erreur: 'étape en cours' });
          sim = new Simulation({ mode: b.mode === 'auto' ? 'auto' : 'interactif', boutique, cerveaux });
          return json(res, 200, etatBureau());
        }
        if (p === '/api/bureau/etape') { await avancer(false); return json(res, 200, etatBureau()); }
        if (p === '/api/bureau/lancer') { await avancer(true); return json(res, 200, etatBureau()); }
        if (p === '/api/bureau/stop') { sim.bureau.stop('proprietaire', b.motif || 'bouton stop'); if (!enCours) await sim.etape(); return json(res, 200, etatBureau()); }
        if (p === '/api/bureau/joker') { sim.bureau.utiliserJoker('proprietaire', b.consigne); return json(res, 200, etatBureau()); }
        const m = p.match(/^\/api\/bureau\/propositions\/(P-\d+)\/(approuver|refuser)$/);
        if (m) {
          if (m[2] === 'approuver') sim.bureau.approuver('proprietaire', m[1], { montant: b.montant });
          else sim.bureau.refuser('proprietaire', m[1], b.motif || 'refus du propriétaire');
          return json(res, 200, etatBureau());
        }
      }
      return json(res, 404, { erreur: 'introuvable' });
    } catch (e) {
      return json(res, 400, { erreur: e.message });
    }
  });
  return { serveur, cle, get sim() { return sim; }, boutique };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const hote = process.env.HOST || '127.0.0.1';
  const { serveur, cle } = creerServeur();
  serveur.listen(port, hote, () => {
    console.log('\nDéfi cinq agents — MODE DÉMO (0 € réel, aucune connexion Shopify/Meta, aucun paiement)\n');
    console.log(`  Boutique test (mobile) : http://${hote === '0.0.0.0' ? 'IP-DE-VOTRE-PC' : hote}:${port}/boutique`);
    console.log(`  Bureau privé           : http://${hote === '0.0.0.0' ? 'IP-DE-VOTRE-PC' : hote}:${port}/bureau?cle=${cle}\n`);
  });
}

module.exports = { creerServeur };
