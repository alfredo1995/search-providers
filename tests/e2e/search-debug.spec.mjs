import { test, expect } from '@playwright/test';

const BASE_URL = 'https://search-providers.ag7.workers.dev';

test('search debug', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('CONSOLE ERROR:', msg.text());
    }
  });
  
  page.on('pageerror', error => {
    errors.push(error.message);
    console.log('PAGE ERROR:', error.message);
  });

  // Clear cookies and storage
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState('networkidle');

  // Click "Criar conta"
  await page.click('#showRegister');
  await expect(page.locator('#registerForm')).toBeVisible();
  
  // Fill registration form
  const testUser = `searchdebug${Date.now()}`;
  await page.fill('#projectName', 'Search Debug');
  await page.fill('#registerUsername', testUser);
  await page.fill('#registerPassword', 'TestPassword123!');
  await page.fill('#confirmPassword', 'TestPassword123!');
  
  // Submit registration
  await page.click('#registerForm button[type="submit"]');
  
  // Should redirect to /account
  await page.waitForURL(`${BASE_URL}/account**`, { timeout: 60000 });
  await page.waitForLoadState('networkidle');
  
  // Wait a bit for JS to execute
  await page.waitForTimeout(3000);
  
  // Check for errors
  console.log('All errors:', errors);
  
  // Navigate to search
  await page.click('a[href="#buscar"]');
  await page.waitForTimeout(1000);
  
  const activeView = await page.locator('.view.active').getAttribute('id');
  console.log('Active view:', activeView);
  
  // Perform search
  await page.fill('#accountSearchQuery', 'TypeScript tutorial');
  await page.click('#accountSearchBtn');
  
  // Wait for results
  await expect(page.locator('#accountResultsCard')).toBeVisible({ timeout: 60000 });
  
  // Check if there are results
  const resultsCount = await page.locator('#accountResultsList article').count();
  console.log('Results count:', resultsCount);
  
  // Check search results
  const resultProvider = await page.locator('#accountResultProvider').textContent();
  const resultTookMs = await page.locator('#accountResultTookMs').textContent();
  console.log('Result provider:', resultProvider);
  console.log('Result took ms:', resultTookMs);
  
  // Check if there's an error
  const searchError = await page.locator('#accountSearchError').isVisible();
  if (searchError) {
    const errorText = await page.locator('#accountSearchError').textContent();
    console.log('Search error:', errorText);
  }
  
  console.log('Search test completed!');
});