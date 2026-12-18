import { test, expect } from '@playwright/test';

const BASE_URL = 'https://search-providers.ag7.workers.dev';

test.describe('Consumer Panel Debug', () => {
  test('debug consumer panel', async ({ page }) => {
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
    const testUser = `debug${Date.now()}`;
    await page.fill('#projectName', 'Debug Project');
    await page.fill('#registerUsername', testUser);
    await page.fill('#registerPassword', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    
    // Submit registration
    await page.click('#registerForm button[type="submit"]');
    
    // Should redirect to /account
    await page.waitForURL(`${BASE_URL}/account**`);
    await page.waitForLoadState('networkidle');
    
    // Wait a bit for JS to execute
    await page.waitForTimeout(3000);
    
    // Check for errors
    console.log('All errors:', errors);
    
    // Check current state
    const html = await page.content();
    console.log('Page HTML (first 5000 chars):', html.substring(0, 5000));
    
    // Check if loadAccount was called
    const accountTitle = await page.locator('#accountTitle').textContent();
    const accountId = await page.locator('#accountId').textContent();
    const accountSearches = await page.locator('#accountSearches').textContent();
    
    console.log('accountTitle:', accountTitle);
    console.log('accountId:', accountId);
    console.log('accountSearches:', accountSearches);
    
    // Check active view
    const activeView = await page.locator('.view.active').getAttribute('id');
    console.log('Active view:', activeView);
    
    // Try clicking a nav link
    await page.click('a[href="#buscar"]');
    await page.waitForTimeout(1000);
    
    const activeViewAfter = await page.locator('.view.active').getAttribute('id');
    console.log('Active view after click:', activeViewAfter);
    
    // Check console errors again
    console.log('Final errors:', errors);
  });
});