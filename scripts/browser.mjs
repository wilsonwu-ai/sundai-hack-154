// Run against npm run serve, or pass a deployed GitHub Pages base URL.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { ideas } from '../docs/lab/ideas.js';

const base = process.argv[2] || 'http://127.0.0.1:8154/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
const errors = [];
try {
  for (const width of [1366, 390, 320, 820, 1024]) {
    const small = width <= 820;
    const page = await browser.newPage({
      viewport: { width, height: 840 },
      reducedMotion: small ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 140));
    });
    page.on('request', (req) => {
      if (new URL(req.url()).origin !== new URL(base).origin)
        errors.push('Unexpected network request to ' + req.url());
    });
    await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
    const $ = (selector) => page.locator(selector);
    const button = (label) => page.getByRole('button', { name: label, exact: true }).click();
    const expectResult = async (text) =>
      await $('#demo .outcome').filter({ hasText: text }).waitFor({ timeout: 16000 });
    const pick = (n, index) => $('#demo select').nth(n).selectOption({ index });
    const checkWidth = async (id) => {
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.equal(extra, 0, id + ' overflow at ' + width + ' by ' + extra);
    };
    assert.equal(await $('#ideas a').count(), 11);
    assert.equal(await $('#motion').getAttribute('aria-label'), small ? 'Play animation' : 'Pause animation');
    if (!small) await button('Pause animation');
    assert.ok(await $('#scene').evaluate((s) => s.animationsPaused()));
    await button('Replay animation');
    assert.ok(await $('#scene').evaluate((s) => !s.animationsPaused()));
    await button('Pause animation');
    await $('#prev').click();
    await $('h1').filter({ hasText: 'BabelGuard' }).waitFor();
    await $('#next').click();
    await $('h1').filter({ hasText: 'BlueSecret' }).waitFor();
    for (const [i, idea] of ideas.entries()) {
      if (small) await $('#picker').selectOption({ index: i });
      else await $('#ideas a').nth(i).click();
      await $('h1').filter({ hasText: idea.name }).waitFor();
      await $('#overview').click();
      assert.equal(await $('#story .part').count(), 4);
      await checkWidth(idea.id);
      await $('#overview').press('ArrowLeft');
      assert.ok(await $('#notes').isVisible());
      await checkWidth(idea.id + ' notes');
      await $('#try').click();
      await $('#demo h2').filter({ hasText: idea.title }).waitFor();
      await checkWidth(idea.id + ' experiment');
      assert.ok(page.url().endsWith('#' + idea.id + '/try'));
      if (width !== 1366 && width !== 390) continue;
      switch (idea.id) {
        case 'bluesecret':
        case 'tonecom':
          await expectResult('Review this pair');
          await pick(0, 1);
          await expectResult('Below');
          break;
        case 'sqlite-ledger':
          await expectResult('Verified');
          await button('Append entry');
          await $('#demo li').nth(3).waitFor();
          await button('Edit row 2');
          await expectResult('Mismatch at row 2');
          await button('Reset');
          await button('Drop last row');
          await expectResult('Checkpoint mismatch');
          break;
        case 'private-forms':
          await button('Fill selected field');
          await expectResult('Filled Booking code');
          assert.equal(await $('#demo input').inputValue(), '427');
          await pick(0, 3);
          await button('Fill selected field');
          await expectResult('two fields');
          break;
        case 'network':
          await expectResult('Analytics');
          await pick(0, 0);
          await expectResult('stays on the device');
          await $('#demo input').press('End');
          assert.equal(await $('#demo input').inputValue(), '30');
          break;
        case 'anonymizer':
          await expectResult('[email 1]');
          await $('#demo textarea').fill('<script>Mia Chen</script>');
          await expectResult('<script>[name 1]</script>');
          break;
        case 'ads-b':
          await expectResult('6.0 km');
          await pick(0, 1);
          await expectResult('0 of 11');
          break;
        case 'rust':
          await expectResult('Both digests match');
          await button('Change one letter');
          await expectResult('a52d159f');
          break;
        case 'quantaveil':
          await button('Sign and verify');
          await expectResult('Signature valid');
          await pick(2, 1);
          await button('Sign and verify');
          await expectResult('Signature rejected');
          break;
        case 'keywords':
          await button('Encrypt and check');
          await expectResult('Yes');
          await pick(4, 4);
          await button('Encrypt and check');
          await expectResult('No');
          break;
        case 'babelguard':
          await expectResult('Allowed');
          await pick(2, 1);
          await expectResult('Blocked');
          break;
      }
      await checkWidth(idea.id + ' results');
      console.log(width, idea.name, 'OK');
    }
    if (width === 1366) {
      await page.goto(base + '#limits');
      await page.waitForURL('**/over18.html#limits');
      await $('#get-credential').click();
      await $('#prove').click();
      await $('#verdicts .ok').waitFor({ timeout: 45000 });
      await $('#replay-same').click();
      await $('#verdicts .bad').waitFor({ timeout: 15000 });
      console.log('Original proof and replay OK');
    }
    await page.close();
    console.log('Layout and navigation OK at', width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
