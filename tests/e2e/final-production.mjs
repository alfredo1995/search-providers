import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.FSH_BROWSER_URL ?? 'https://search-providers.ag7.workers.dev';
const output = process.env.FSH_SCREENSHOTS;
const credentials = process.env.FSH_TEST_LOGIN_DIR;
assert.ok(output && credentials, 'Defina FSH_SCREENSHOTS e FSH_TEST_LOGIN_DIR');
const require = createRequire(import.meta.url);
const moduleDir = process.env.FSH_PLAYWRIGHT_ROOT ?? join(tmpdir(), 'fsh-browser-tools');
const { chromium } = require(join(moduleDir, 'node_modules', 'playwright-core'));
const browser = await chromium.launch({ channel: 'msedge' });
const adminViews = ['dashboard', 'search-tester', 'providers', 'quotas', 'fallback', 'discovery', 'sources', 'runs',
  'usage-overview', 'usage-services', 'usage-projects', 'usage-renewals', 'usage-history', 'usage-alerts',
  'usage-billing', 'usage-optimizer', 'history', 'logs', 'settings'];
const accountViews = ['dashboard', 'fontes', 'descoberta', 'provedores', 'como-conectar', 'minha-conta'];
const sensitive = ['input[type=password]', '#keyValue', '#adminApiKey', '#apiKey', '#webhookUrl',
  '#discoveryWebhookUrl', '#usageEventKey', '#usageSigningKey', '#newAccountKey'];
const report = [];

async function capture(page, folder, name) {
  await mkdir(folder, { recursive: true });
  await page.screenshot({
    path: join(folder, name + '.png'), animations: 'disabled', fullPage: true,
    mask: sensitive.map(selector => page.locator(selector)), maskColor: '#8d96a7',
  });
}

async function verify() {
  for (const profile of [
    { folder: 'Admin', file: 'admin_login.json', admin: true },
    { folder: 'Senha Freeroll Poker', file: 'login2.json', id: 'senha-freeroll-poker' },
    { folder: 'Auto Job', file: 'login1.json', id: 'job-agent-ai' },
  ]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    const problems = [];
    const requests = new Map();
    page.on('pageerror', error => problems.push(error.message));
    page.on('response', response => {
      const { pathname, origin } = new URL(response.url());
      if (origin !== base || !pathname.startsWith('/api/')) return;
      requests.set(pathname, response.status());
      if (response.status() >= 500) problems.push(pathname + ' HTTP ' + response.status());
    });
    const signIn = JSON.parse(await readFile(join(credentials, profile.file), 'utf8'));
    await page.goto(new URL('/login', base).href);
    await capture(page, join(output, profile.folder, 'Desktop', 'Tema claro'), 'login');
    await page.locator('#username').fill(signIn.username);
    await page.locator('#password').fill(signIn.password);
    const login = page.waitForResponse(response => new URL(response.url()).pathname === '/api/login');
    await page.locator('#loginForm button[type=submit]').click();
    assert.equal((await login).status(), 200, profile.folder);
    await page.waitForURL(profile.admin ? '**/admin' : '**/account');
    if (profile.admin) await page.locator('#view-dashboard[aria-busy=false]').waitFor();
    else await page.locator('#accountId').filter({ hasText: profile.id }).waitFor();
    const root = profile.admin ? '/admin' : '/account';
    const navigation = profile.admin ? adminViews : await page.locator('.account-nav [data-nav]').evaluateAll(links =>
      links.map(link => link.getAttribute('href').slice(1)));
    if (!profile.admin) assert.equal(navigation.length, accountViews.length);

    for (let index = 0; index < navigation.length; index++) {
      const hash = navigation[index];
      await page.evaluate(value => { location.hash = value; }, hash);
      const expected = profile.admin ? hash : await page.locator('.account-nav [data-nav]').nth(index).getAttribute('data-nav');
      const view = page.locator('#view-' + expected + '.active');
      await view.waitFor();
      if (profile.admin) await page.locator('#view-' + expected + '[aria-busy=false]').waitFor();
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: width < 769 ? 820 : 1040 });
        for (const theme of ['light', 'dark']) {
          await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
          const size = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
          if (size.document > size.viewport + 1) problems.push(`${expected} ${width}px ${theme}: ${size.document}px`);
          if (width === 360 || width === 1280) await capture(page,
            join(output, profile.folder, width === 360 ? 'Mobile' : 'Desktop', theme === 'dark' ? 'Tema escuro' : 'Tema claro'), expected);
        }
      }
    }
    if (!profile.admin) {
      await page.evaluate(() => { location.hash = document.querySelector('[data-nav="connect"]').hash; });
      await page.locator('#connectionCheck button').click();
      await page.locator('#connectionResult').filter({ hasText: 'Sessão autenticada' }).waitFor();
      await page.locator('#integrationLanguage').selectOption('python');
      assert.match(await page.locator('#integrationCode').textContent(), /urlopen/);
      await page.locator('#accountLogout').click();
      await page.waitForURL('**/login');
      assert.equal((await context.request.get(base + '/api/account')).status(), 401);
    }
    report.push({ profile: profile.folder, screens: navigation, widths: [360, 768, 1280, 1920], themes: ['light', 'dark'],
      requests: Object.fromEntries(requests), problems, root });
    await context.close();
  }
}

try {
  await verify();
} finally {
  await browser.close();
  await mkdir(join(output, 'Testes'), { recursive: true });
  await writeFile(join(output, 'Testes', 'edge.json'), JSON.stringify(report, null, 2));
}
assert.ok(report.every(row => row.problems.length === 0), JSON.stringify(report.flatMap(row => row.problems)));
console.log(JSON.stringify(report.map(({ profile, screens }) => ({ profile, screens: screens.length }))));
