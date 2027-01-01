const { test, expect } = require('@playwright/test');
const { installSupabaseMock } = require('../fixtures/mock-supabase');

test.describe('Authentication & RBAC (Admin vs Viewer)', () => {
  test('shows error on wrong password and succeeds on valid admin login', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: false });
    await page.goto('/');

    await expect(page.locator('#authScreen')).toBeVisible();
    await page.fill('#loginEmail', 'admin@test.local');
    await page.fill('#loginPassword', 'wrong-password');
    await page.click('#btnLogin');
    await expect(page.locator('#loginError')).toBeVisible();

    await page.fill('#loginPassword', 'correct-password');
    await page.click('#btnLogin');
    await expect(page.locator('#appShell')).toBeVisible();
    await expect(page.locator('#userGreeting')).toContainText('Aslı');
    expect(mock.leaked).toEqual([]);
  });

  test('viewer cannot access admin write controls and can only update fulfillment statuses via RPC', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'viewer', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    // Admin-only create/settings buttons must be hidden for viewer
    await expect(page.locator('#btnNewProduct')).toBeHidden();
    await expect(page.locator('#btnScanReceipt')).toBeHidden();
    await expect(page.locator('#btnCategories')).toBeHidden();

    // Navigate to Sipariş tab & confirm viewer cannot create new order
    await page.locator('.nav-btn[data-tab="siparis"]').click();
    await expect(page.locator('#btnNewOrder')).toBeHidden();

    // Verify viewer sees fulfillment control and excludes "İptal Edildi"
    const orderCard = page.locator('#orderList').first();
    await expect(orderCard).toContainText('Test Müşteri A');
    const selectOptions = await page.locator('#orderList select option').allTextContents();
    expect(selectOptions.join(' ')).not.toContain('İptal Edildi');

    // Update status via RPC
    await page.locator('#orderList select').first().selectOption('Paket Hazır');
    const saveBtn = page.locator('#orderList button', { hasText: /Kaydet|Güncelle/i }).first();
    if (await saveBtn.isVisible()) {
      await saveBtn.click();
      await expect.poll(() =>
        mock.requests.some((r) => r.pathname === '/rest/v1/rpc/update_order_fulfillment')
      ).toBe(true);
    }

    // Account dialog hides shopSettingsCard for viewer
    await page.click('#btnAccount');
    await expect(page.locator('#shopSettingsCard')).toBeHidden();
    await page.keyboard.press('Escape');

    expect(mock.leaked).toEqual([]);
  });

  test('logout clears auth screen and in-memory sensitive config', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    await page.click('#btnAccount');
    await page.click('#btnLogout');
    await expect(page.locator('#authScreen')).toBeVisible();
    await expect(page.locator('#cfgIbanNo')).toHaveValue('');
    expect(mock.leaked).toEqual([]);
  });
});
