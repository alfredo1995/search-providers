const { chromium } = require('playwright');
(async () => {
  const context = await chromium.launchPersistentContext(
    'C:/Users/7/AppData/Local/Microsoft/Edge/User Data',
    { channel: 'msedge', headless: true }
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('https://search-providers.ag7.workers.dev/admin');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  const text = await page.locator('body').textContent();
  console.log('ADMIN STATE:', /Sair|Logout|Dashboard|Consumidores|Provedores/i.test(text) ? 'AUTHENTICATED' : 'LOGIN SCREEN');
  console.log('sample:', text.replace(/\s+/g,' ').slice(0,250));
  console.log('JS errors:', errors.length ? errors : 'none');
  await page.screenshot({ path: 'test-results/prod-shots/admin-edge-session.png' });
  await context.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
