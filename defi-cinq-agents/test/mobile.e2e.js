'use strict';
// Test navigateur mobile (Galaxy S24 émulé) : parcours d'achat TEST + bureau. Nécessite Playwright.
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { creerServeur } = require('../src/server');

(async () => {
  let playwright;
  try { playwright = require('playwright'); } catch { console.error('Playwright absent : npm i -D playwright puis npx playwright install chromium'); process.exit(2); }
  const { chromium, devices } = playwright;
  const { serveur, cle } = creerServeur({ cle: 'cle-e2e' });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${serveur.address().port}`;
  const captures = path.join(__dirname, '..', 'rapports', 'captures');
  fs.mkdirSync(captures, { recursive: true });
  const navigateur = await chromium.launch();
  const resultats = [];
  const verifier = async (nom, fn) => { await fn(); resultats.push(`ok - ${nom}`); console.log(`ok - ${nom}`); };
  try {
    const ctx = await navigateur.newContext({ ...devices['Galaxy S24'], locale: 'fr-FR' });
    const page = await ctx.newPage();
    const erreursJS = [];
    page.on('pageerror', (e) => erreursJS.push(e.message));
    const requetesExternes = [];
    page.on('request', (r) => { if (!r.url().startsWith(base)) requetesExternes.push(r.url()); });

    await page.goto(`${base}/boutique`);
    await verifier('exemple visible avant toute saisie', async () => {
      await page.getByTestId('apercu').waitFor();
      const src = await page.getByTestId('apercu').getAttribute('src');
      assert.match(src, /apercu\.svg/);
      assert.equal(await page.getByTestId('nom').inputValue(), '');
      assert.ok(await page.getByTestId('apercu').evaluate((img) => img.complete && img.naturalWidth > 0));
    });
    await verifier('mention TEST et prix + livraison affichés', async () => {
      assert.match(await page.getByTestId('bandeau-test').innerText(), /aucun paiement/i);
      await page.getByTestId('total').filter({ hasText: '33,90' }).waitFor();
      assert.match(await page.getByTestId('livraison').innerText(), /4,90/);
    });
    await verifier('pas de défilement horizontal sur mobile', async () => {
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(deborde, false);
    });
    await page.screenshot({ path: path.join(captures, 'boutique-1-fiche.png') });
    await verifier('personnalisation : style, animal, nom → aperçu mis à jour', async () => {
      await page.getByTestId('style-pop').tap();
      await page.getByTestId('animal-chien').tap();
      await page.getByTestId('nom').fill('Biscuit');
      await page.waitForFunction(() => document.getElementById('apercu').src.includes('Biscuit') && document.getElementById('apercu').src.includes('pop'));
    });
    await verifier('panier : récapitulatif, livraison, total', async () => {
      await page.getByTestId('ajouter').tap();
      await page.getByTestId('recap').filter({ hasText: 'Biscuit' }).waitFor();
      assert.match(await page.getByTestId('panier-livraison').innerText(), /4,90/);
      assert.match(await page.getByTestId('panier-total').innerText(), /33,90/);
    });
    await page.screenshot({ path: path.join(captures, 'boutique-2-panier.png') });
    await verifier('confirmation TEST, aucun paiement', async () => {
      await page.getByTestId('confirmer').tap();
      await page.getByTestId('numero').filter({ hasText: 'TEST-' }).waitFor();
      assert.match(await page.getByTestId('mention-test').innerText(), /Aucun paiement/);
    });
    await page.screenshot({ path: path.join(captures, 'boutique-3-confirmation.png') });
    await verifier('aucune requête vers un tiers (pas de traceur)', async () => { assert.deepEqual(requetesExternes, []); });

    // Bureau : la commande test n'est pas une vente
    const bureau = await ctx.newPage();
    bureau.on('pageerror', (e) => erreursJS.push(e.message));
    await bureau.goto(`${base}/bureau?cle=${cle}`);
    await verifier('bureau : commande test exclue des ventes réelles', async () => {
      await bureau.locator('#t-ventes').filter({ hasText: /^0/ }).waitFor();
      await bureau.locator('#t-ventes-d').filter({ hasText: 'tests boutique : 1' }).waitFor();
    });
    await verifier('bureau : approbation manuelle avec montant exact', async () => {
      await bureau.selectOption('#vitesse', '20');
      await bureau.getByTestId('etape').tap();
      await bureau.getByTestId('etape').tap();
      await bureau.getByTestId('approuver-P-003').waitFor();
      await bureau.getByTestId('montant-P-003').fill('17');
      await bureau.getByTestId('approuver-P-003').tap();
      await bureau.locator('#erreur').filter({ hasText: 'exactement 18,00' }).waitFor();
      await bureau.getByTestId('montant-P-003').fill('18');
      await bureau.getByTestId('approuver-P-003').tap();
      await bureau.getByTestId('approuver-P-003').waitFor({ state: 'detached' });
    });
    await bureau.screenshot({ path: path.join(captures, 'bureau-mobile.png') });
    await verifier('bureau : les cinq agents parlent dans le fil', async () => {
      for (const nom of ['Direction', 'Analyse', 'Boutique', 'Acquisition', 'Alternant contenu']) {
        await bureau.locator('#fil .bulle .qui', { hasText: nom }).first().waitFor();
      }
    });
    await verifier('bureau : bouton STOP arrête tout', async () => {
      await bureau.getByTestId('stop').tap();
      await bureau.locator('#fil .sys.stop').first().waitFor();
      assert.equal(await bureau.getByTestId('stop').isDisabled(), true);
    });
    // Démo automatique complète sur grand écran
    const grand = await navigateur.newPage({ viewport: { width: 1440, height: 1000 } });
    grand.on('pageerror', (e) => erreursJS.push(e.message));
    await grand.context().addCookies([{ name: 'bureau', value: cle, url: base }]);
    await grand.goto(`${base}/bureau`);
    await grand.selectOption('#vitesse', '20');
    await verifier('bureau : « Lancer la démo » enchaîne J1 → J7 et produit le rapport', async () => {
      grand.on('dialog', (d) => d.accept());
      await grand.getByTestId('lancer').click();
      await grand.locator('#statut').filter({ hasText: 'J1 soir' }).waitFor();
      await grand.locator('#statut').filter({ hasText: 'fin du défi J7' }).waitFor({ timeout: 240000 });
      await grand.locator('#voir-rapport:not([disabled])').waitFor();
      await grand.locator('#fil .sys.fin').first().waitFor({ timeout: 120000 });
      assert.equal(await grand.locator('#fil .bulle').count(), 84, '14 réunions × 6 prises de parole');
      assert.match(await grand.locator('#t-ventes').innerText(), /^0/);
    });
    await grand.waitForTimeout(800);
    await grand.locator('#voir-rapport').click();
    await grand.screenshot({ path: path.join(captures, 'bureau-rapport.png') });
    await grand.keyboard.press('Escape');
    await grand.locator('#fil').evaluate((f) => { f.scrollTop = 900; });
    await grand.screenshot({ path: path.join(captures, 'bureau-fin-demo.png') });
    await verifier('aucune erreur JavaScript', async () => { assert.deepEqual(erreursJS, []); });
  } catch (e) {
    console.error('ÉCHEC :', e.message);
    process.exitCode = 1;
  } finally {
    await navigateur.close();
    serveur.close();
    console.log(`\n${resultats.length} vérification(s) réussie(s). Captures : rapports/captures/`);
  }
})();
