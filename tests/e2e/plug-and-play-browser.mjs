import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = new URL(process.env.FSH_BROWSER_URL ?? 'http://127.0.0.1:8788');
const rotate = process.env.FSH_ROTATE_DISPOSABLE === '1';
assert.ok(!rotate || ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname));
const require = createRequire(import.meta.url);
const moduleDir = process.env.FSH_PLAYWRIGHT_ROOT ?? join(tmpdir(), 'fsh-browser-tools');
const { chromium } = require(join(moduleDir, 'node_modules', 'playwright-core'));
const browser = await chromium.launch({ channel: 'msedge' });
const calls = path => new URL(path, base).href;

try {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  const username = 'aceite-ui-' + randomBytes(5).toString('hex');
  const password = randomBytes(22).toString('hex');
  const waitResponse = (path, method) => page.waitForResponse(response =>
    new URL(response.url()).pathname === path && response.request().method() === method);
  const request = path => context.request.get(calls(path));

  await page.goto(calls('/login'));
  await page.locator('#showRegister').click();
  await page.locator('#projectName').fill('Documentação oficial Node.js');
  await page.locator('#registerUsername').fill(username);
  await page.locator('#registerPassword').fill(password);
  await page.locator('#confirmPassword').fill(password);
  const registering = waitResponse('/api/register', 'POST');
  await page.locator('#registerForm button[type=submit]').click();
  assert.equal((await registering).status(), 201);
  await page.waitForURL('**/account');
  await page.locator('#onboardingKeyNotice').waitFor();
  await page.locator('#onboardingKeyNotice a').click();
  const newKey = page.locator('#newAccountKey');
  await newKey.waitFor();
  assert.equal(await newKey.getAttribute('type'), 'password');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('fsh-onboarding-key')), null);
  const key = await newKey.inputValue();
  assert.ok(key.startsWith('fsh_'));
  assert.ok((await page.locator('#accountApiKey').innerText()).includes('••••'));
  await page.locator('#revealAccountKey').click();
  assert.equal(await newKey.getAttribute('type'), 'text');
  await page.locator('#revealAccountKey').click();
  await page.locator('#copyAccountKey').click();
  assert.ok(await page.evaluate(value => navigator.clipboard.readText().then(text => text === value), key));
  await page.locator('#copyAccountUrl').click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), calls('/api/search'));
  const apiMetrics = token => context.request.get(calls('/api/metrics'), {
    headers: { Authorization: 'Bearer ' + token, Cookie: '' },
  });
  assert.equal((await apiMetrics(key)).status(), 200);
  const state = await (await request('/api/account')).json();
  assert.equal(state.id, username);
  assert.equal(state.project.consumerId, username);
  assert.equal(state.metrics.totalSearches, 0);
  assert.equal(state.quota.used, 0);
  assert.ok(state.quota.limit > 0 && state.project.nextRun);

  if (rotate) {
    page.once('dialog', dialog => dialog.accept());
    const rotating = waitResponse('/api/account/key', 'POST');
    await page.locator('#rotateAccountKey').click();
    assert.equal((await rotating).status(), 200);
    await page.waitForFunction(original => document.querySelector('#newAccountKey').value !== original, key);
    assert.equal((await apiMetrics(key)).status(), 401);
    assert.equal((await apiMetrics(await newKey.inputValue())).status(), 200);
  }

  await page.locator('[data-nav="connect"]').click();
  await page.locator('#connectProvider option[value="hackernews"]').waitFor({ state: 'attached' });
  const entries = await page.locator('#connectProvider option').evaluateAll(options =>
    options.filter(option => option.value && option.value !== 'other').length);
  assert.equal(entries, 34);
  await page.locator('#connectProvider').selectOption('hackernews');
  assert.equal(await page.locator('#connectApiKey').isVisible(), false);
  await page.locator('#connectProvider').selectOption('rss');
  assert.equal(await page.locator('#connectSourceUrl').isVisible(), true);
  await page.locator('#connectProvider').selectOption('other');
  await page.locator('#connectOtherName').fill('Provedor desconhecido');
  const unknown = waitResponse('/api/account/connect-provider', 'POST');
  await page.locator('#connectProviderBtn').click();
  assert.equal((await (await unknown).json()).status, 'unsupported');

  await page.locator('#accountLogout').click();
  await page.waitForURL('**/login');
  assert.equal((await request('/api/account')).status(), 401);
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.locator('#loginBtn').click();
  await page.waitForURL('**/account');
  await page.locator('[data-nav="account"]').click();
  await page.waitForFunction(() => document.querySelector('#accountApiKey').textContent.startsWith('fsh_'));
  assert.equal(await newKey.isVisible(), false);
  assert.equal(await page.locator('#copyAccountKey').isEnabled(), false);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ browser: 'Microsoft Edge', origin: base.origin, account: username,
    catalog: entries, signup: 201, apiKeyAuthentication: 200, durableAccount: true, isolatedRotation: rotate, errors }));
} finally {
  await browser.close();
}
