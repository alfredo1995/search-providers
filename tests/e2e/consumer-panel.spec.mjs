import { test, expect } from '@playwright/test';

const BASE_URL = 'https://search-providers.ag7.workers.dev';

test.describe('Consumer Panel', () => {
  test.beforeEach(async ({ page }) => {
    // Clear cookies and storage
    await page.context().clearCookies();
    await page.goto(`${BASE_URL}/login`);
    await page.waitForLoadState('networkidle');
  });

  test('should load login page', async ({ page }) => {
    await expect(page.locator('#loginForm')).toBeVisible();
    await expect(page.locator('#loginTitle')).toContainText('Entrar no Hub');
  });

  test('should register new account and login', async ({ page }) => {
    // Click "Criar conta"
    await page.click('#showRegister');
    await expect(page.locator('#registerForm')).toBeVisible();
    
    // Fill registration form
    const testUser = `testuser${Date.now()}`;
    await page.fill('#projectName', 'Test Project');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    
    // Submit registration
    await page.click('#registerForm button[type="submit"]');
    
    // Should redirect to /account
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Verify dashboard loads
    await expect(page.locator('#view-dashboard')).toHaveClass(/active/);
    await expect(page.locator('#accountTitle')).toContainText('Test Project');
    await expect(page.locator('#accountId')).not.toContainText('—');
    await expect(page.locator('#accountKeyValue')).not.toContainText('—');
    await expect(page.locator('#accountSearches')).not.toContainText('—');
  });

  test('navigation should work between views', async ({ page }) => {
    // First register and login
    await page.click('#showRegister');
    const testUser = `testnav${Date.now()}`;
    await page.fill('#projectName', 'Nav Test');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    await page.click('#registerForm button[type="submit"]');
    
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Test navigation to each view
    const views = [
      { link: '#buscar', view: 'view-search', title: 'Pesquisar' },
      { link: '#fontes', view: 'view-sources', title: 'Fontes' },
      { link: '#descoberta', view: 'view-discovery', title: 'Descoberta' },
      { link: '#provedores', view: 'view-providers', title: 'Provedores' },
      { link: '#minha-conta', view: 'view-account', title: 'Minha conta' },
    ];
    
    for (const { link, view, title } of views) {
      await page.click(`a[href="${link}"]`);
      await page.waitForTimeout(500); // Wait for view transition
      await expect(page.locator(`#${view}`)).toHaveClass(/active/);
      await expect(page.locator('#accountPageTitle')).toContainText(title);
    }
    
    // Go back to dashboard
    await page.click('a[href="#dashboard"]');
    await page.waitForTimeout(500);
    await expect(page.locator('#view-dashboard')).toHaveClass(/active/);
  });

  test('logout should work', async ({ page }) => {
    // Register and login
    await page.click('#showRegister');
    const testUser = `testlogout${Date.now()}`;
    await page.fill('#projectName', 'Logout Test');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    await page.click('#registerForm button[type="submit"]');
    
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Click logout
    await page.click('#accountLogout');
    
    // Should redirect to login
    await page.waitForURL(`${BASE_URL}/login`);
    await expect(page.locator('#loginForm')).toBeVisible();
  });

  test('search should work', async ({ page }) => {
    // Register and login
    await page.click('#showRegister');
    const testUser = `testsearch${Date.now()}`;
    await page.fill('#projectName', 'Search Test');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    await page.click('#registerForm button[type="submit"]');
    
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Navigate to search
    await page.click('a[href="#buscar"]');
    await page.waitForTimeout(500);
    await expect(page.locator('#view-search')).toHaveClass(/active/);
    
    // Perform search
    await page.fill('#accountSearchQuery', 'TypeScript tutorial');
    await page.click('#accountSearchBtn');
    
    // Wait for results
    await expect(page.locator('#accountResultsCard')).toBeVisible({ timeout: 30000 });
    const resultsCount = await page.locator('#accountResultsList article').count();
    expect(resultsCount).toBeGreaterThan(0);
  });

  test('dashboard indicators should load', async ({ page }) => {
    // Register and login
    await page.click('#showRegister');
    const testUser = `testdash${Date.now()}`;
    await page.fill('#projectName', 'Dash Test');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    await page.click('#registerForm button[type="submit"]');
    
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Check dashboard indicators
    await expect(page.locator('#accountSearches')).not.toContainText('—');
    await expect(page.locator('#accountProducts')).not.toContainText('—');
    await expect(page.locator('#accountQuota')).not.toContainText('—');
    await expect(page.locator('#accountProviders')).not.toContainText('—');
    await expect(page.locator('#accountId')).not.toContainText('—');
    await expect(page.locator('#accountKeyValue')).not.toContainText('—');
  });
});