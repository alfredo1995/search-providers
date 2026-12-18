# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\e2e\consumer-panel.spec.mjs >> Consumer Panel >> search should work
- Location: tests\e2e\consumer-panel.spec.mjs:101:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.waitForURL: Test timeout of 30000ms exceeded.
=========================== logs ===========================
waiting for navigation to "https://search-providers.ag7.workers.dev/account**" until "load"
============================================================
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - button "Tema escuro" [ref=e2] [cursor=pointer]
  - main [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]: SEARCH PROVIDERS
      - heading "Criar conta de projeto" [level=1] [ref=e11]
    - generic [ref=e12]:
      - alert [ref=e13]: Limite de cadastros atingido. Tente novamente na próxima hora.
      - generic [ref=e14]:
        - generic [ref=e15]: Nome do projeto
        - textbox "Nome do projeto" [required] [ref=e16]: Search Test
      - generic [ref=e17]:
        - generic [ref=e18]: Usuário
        - textbox "Usuário" [required] [ref=e19]: testsearch1797560646449
        - generic [ref=e20]: Use de 3 a 40 letras minúsculas, números ou hífens.
      - generic [ref=e21]:
        - generic [ref=e22]: Senha
        - textbox "Senha" [required] [ref=e23]: TestPassword123!
        - generic [ref=e24]: Use pelo menos 15 caracteres.
      - generic [ref=e25]:
        - generic [ref=e26]: Confirmar senha
        - textbox "Confirmar senha" [required] [ref=e27]: TestPassword123!
      - button "Criar conta" [ref=e28] [cursor=pointer]
    - button "Voltar para entrar" [expanded] [ref=e30] [cursor=pointer]
```

# Test source

```ts
  11  |   });
  12  | 
  13  |   test('should load login page', async ({ page }) => {
  14  |     await expect(page.locator('#loginForm')).toBeVisible();
  15  |     await expect(page.locator('#loginTitle')).toContainText('Entrar no Hub');
  16  |   });
  17  | 
  18  |   test('should register new account and login', async ({ page }) => {
  19  |     // Click "Criar conta"
  20  |     await page.click('#showRegister');
  21  |     await expect(page.locator('#registerForm')).toBeVisible();
  22  |     
  23  |     // Fill registration form
  24  |     const testUser = `testuser${Date.now()}`;
  25  |     await page.fill('#projectName', 'Test Project');
  26  |     await page.fill('#registerUsername', testUser);
  27  |     await page.fill('#registerPassword', 'TestPassword123!');
  28  |     await page.fill('#confirmPassword', 'TestPassword123!');
  29  |     
  30  |     // Submit registration
  31  |     await page.click('#registerForm button[type="submit"]');
  32  |     
  33  |     // Should redirect to /account
  34  |     await page.waitForURL(`${BASE_URL}/account**`);
  35  |     await page.waitForLoadState('networkidle');
  36  |     
  37  |     // Verify dashboard loads
  38  |     await expect(page.locator('#view-dashboard')).toHaveClass(/active/);
  39  |     await expect(page.locator('#accountTitle')).toContainText('Test Project');
  40  |     await expect(page.locator('#accountId')).not.toContainText('—');
  41  |     await expect(page.locator('#accountKeyValue')).not.toContainText('—');
  42  |     await expect(page.locator('#accountSearches')).not.toContainText('—');
  43  |   });
  44  | 
  45  |   test('navigation should work between views', async ({ page }) => {
  46  |     // First register and login
  47  |     await page.click('#showRegister');
  48  |     const testUser = `testnav${Date.now()}`;
  49  |     await page.fill('#projectName', 'Nav Test');
  50  |     await page.fill('#registerUsername', testUser);
  51  |     await page.fill('#registerPassword', 'TestPassword123!');
  52  |     await page.fill('#confirmPassword', 'TestPassword123!');
  53  |     await page.click('#registerForm button[type="submit"]');
  54  |     
  55  |     await page.waitForURL(`${BASE_URL}/account**`);
  56  |     await page.waitForLoadState('networkidle');
  57  |     
  58  |     // Test navigation to each view
  59  |     const views = [
  60  |       { link: '#buscar', view: 'view-search', title: 'Pesquisar' },
  61  |       { link: '#fontes', view: 'view-sources', title: 'Fontes' },
  62  |       { link: '#descoberta', view: 'view-discovery', title: 'Descoberta' },
  63  |       { link: '#provedores', view: 'view-providers', title: 'Provedores' },
  64  |       { link: '#minha-conta', view: 'view-account', title: 'Minha conta' },
  65  |     ];
  66  |     
  67  |     for (const { link, view, title } of views) {
  68  |       await page.click(`a[href="${link}"]`);
  69  |       await page.waitForTimeout(500); // Wait for view transition
  70  |       await expect(page.locator(`#${view}`)).toHaveClass(/active/);
  71  |       await expect(page.locator('#accountPageTitle')).toContainText(title);
  72  |     }
  73  |     
  74  |     // Go back to dashboard
  75  |     await page.click('a[href="#dashboard"]');
  76  |     await page.waitForTimeout(500);
  77  |     await expect(page.locator('#view-dashboard')).toHaveClass(/active/);
  78  |   });
  79  | 
  80  |   test('logout should work', async ({ page }) => {
  81  |     // Register and login
  82  |     await page.click('#showRegister');
  83  |     const testUser = `testlogout${Date.now()}`;
  84  |     await page.fill('#projectName', 'Logout Test');
  85  |     await page.fill('#registerUsername', testUser);
  86  |     await page.fill('#registerPassword', 'TestPassword123!');
  87  |     await page.fill('#confirmPassword', 'TestPassword123!');
  88  |     await page.click('#registerForm button[type="submit"]');
  89  |     
  90  |     await page.waitForURL(`${BASE_URL}/account**`);
  91  |     await page.waitForLoadState('networkidle');
  92  |     
  93  |     // Click logout
  94  |     await page.click('#accountLogout');
  95  |     
  96  |     // Should redirect to login
  97  |     await page.waitForURL(`${BASE_URL}/login`);
  98  |     await expect(page.locator('#loginForm')).toBeVisible();
  99  |   });
  100 | 
  101 |   test('search should work', async ({ page }) => {
  102 |     // Register and login
  103 |     await page.click('#showRegister');
  104 |     const testUser = `testsearch${Date.now()}`;
  105 |     await page.fill('#projectName', 'Search Test');
  106 |     await page.fill('#registerUsername', testUser);
  107 |     await page.fill('#registerPassword', 'TestPassword123!');
  108 |     await page.fill('#confirmPassword', 'TestPassword123!');
  109 |     await page.click('#registerForm button[type="submit"]');
  110 |     
> 111 |     await page.waitForURL(`${BASE_URL}/account**`);
      |                ^ Error: page.waitForURL: Test timeout of 30000ms exceeded.
  112 |     await page.waitForLoadState('networkidle');
  113 |     
  114 |     // Navigate to search
  115 |     await page.click('a[href="#buscar"]');
  116 |     await page.waitForTimeout(500);
  117 |     await expect(page.locator('#view-search')).toHaveClass(/active/);
  118 |     
  119 |     // Perform search
  120 |     await page.fill('#accountSearchQuery', 'TypeScript tutorial');
  121 |     await page.click('#accountSearchBtn');
  122 |     
  123 |     // Wait for results
  124 |     await expect(page.locator('#accountResultsCard')).toBeVisible({ timeout: 30000 });
  125 |     const resultsCount = await page.locator('#accountResultsList article').count();
  126 |     expect(resultsCount).toBeGreaterThan(0);
  127 |   });
  128 | 
  129 |   test('dashboard indicators should load', async ({ page }) => {
  130 |     // Register and login
  131 |     await page.click('#showRegister');
  132 |     const testUser = `testdash${Date.now()}`;
  133 |     await page.fill('#projectName', 'Dash Test');
  134 |     await page.fill('#registerUsername', testUser);
  135 |     await page.fill('#registerPassword', 'TestPassword123!');
  136 |     await page.fill('#confirmPassword', 'TestPassword123!');
  137 |     await page.click('#registerForm button[type="submit"]');
  138 |     
  139 |     await page.waitForURL(`${BASE_URL}/account**`);
  140 |     await page.waitForLoadState('networkidle');
  141 |     
  142 |     // Check dashboard indicators
  143 |     await expect(page.locator('#accountSearches')).not.toContainText('—');
  144 |     await expect(page.locator('#accountProducts')).not.toContainText('—');
  145 |     await expect(page.locator('#accountQuota')).not.toContainText('—');
  146 |     await expect(page.locator('#accountProviders')).not.toContainText('—');
  147 |     await expect(page.locator('#accountId')).not.toContainText('—');
  148 |     await expect(page.locator('#accountKeyValue')).not.toContainText('—');
  149 |   });
  150 | });
```