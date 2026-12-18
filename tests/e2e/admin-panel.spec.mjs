import { test, expect } from '@playwright/test';

const BASE_URL = 'https://search-providers.ag7.workers.dev';

test.describe('Admin Panel', () => {
  test('should load admin dashboard', async ({ page }) => {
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

    // Go to admin login
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    
    // Should redirect to login
    await expect(page.locator('#loginForm')).toBeVisible({ timeout: 10000 });
    
    // Login with admin key (we can't test without the key, but we can verify the page loads)
    console.log('Admin panel loads login page correctly');
    console.log('Errors:', errors);
  });
});