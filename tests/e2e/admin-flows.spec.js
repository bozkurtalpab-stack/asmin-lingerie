const { test, expect } = require('@playwright/test');
const { installSupabaseMock } = require('../fixtures/mock-supabase');

test.describe('Admin Flows (Stok, Sipariş, Kasa, Stüdyo, Rehber, XSS)', () => {
  test('loads all 5 tabs cleanly without ReferenceError (verifies getSignedUrl & renderGuide)', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    for (const tab of ['stok', 'siparis', 'kasa', 'studyo', 'rehber']) {
      await page.locator(`.nav-btn[data-tab="${tab}"]`).click();
      await expect(page.locator(`#tab-${tab}`)).toBeVisible();
    }

    // Guide tab must actually render content (was broken when renderStudio threw ReferenceError: getSignedUrl)
    await expect(page.locator('#guideBody')).not.toBeEmpty();
    expect(pageErrors).toEqual([]);
    expect(mock.leaked).toEqual([]);
  });

  test('prevents deleting Storage photos before product upsert succeeds', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true, failProductUpsert: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    // Open edit modal for ASM-001
    const editBtn = page.locator('#productList button', { hasText: /Düzenle/i }).first();
    await editBtn.click();
    await expect(page.locator('#dlgProduct')).toBeVisible();

    // Try removing photo if remove button exists
    const removePhotoBtn = page.locator('#pFotoWrap button', { hasText: /Kaldır|Sil/i }).first();
    if (await removePhotoBtn.isVisible()) {
      await removePhotoBtn.click();
    }
    await page.click('#btnSaveProduct');

    // Because upsert fails with 500, Storage DELETE must NOT have executed!
    await page.waitForTimeout(400);
    expect(mock.failStorageDelete.count).toBe(0);
    expect(mock.leaked).toEqual([]);
  });

  test('order creation preserves selected size on quantity change, decrements stock, and cancellation rolls back', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    await page.locator('.nav-btn[data-tab="siparis"]').click();
    await page.click('#btnNewOrder');
    await expect(page.locator('#dlgOrder')).toBeVisible();

    // Select product ASM-001 and size L
    await page.selectOption('#oUrun', 'TEST-P01');
    await page.selectOption('#oBeden', 'L');
    await expect(page.locator('#oBeden')).toHaveValue('L');

    // Change quantity to 2 — selected size L MUST remain selected (regression test!)
    await page.fill('#oAdet', '2');
    await page.locator('#oAdet').dispatchEvent('input');
    await page.locator('#oAdet').dispatchEvent('change');
    await expect(page.locator('#oBeden')).toHaveValue('L');

    await page.fill('#oMusteri', 'Yeni Test Müşteri');
    await page.fill('#oTel', '0500 222 33 44');
    await page.fill('#oAdres', 'İzmir / Konak');
    await page.fill('#oSatis', '1500');
    await page.click('#btnSaveOrder');

    // Verify order saved and stock decremented (L: 3 -> 1)
    await expect(page.locator('#dlgOrder')).toBeHidden();
    const p1AfterCreate = mock.db.products.find((p) => p.id === 'TEST-P01');
    expect(Number(p1AfterCreate.bedenler.L)).toBe(1);

    // Cancel the newly created order and confirm stock is rolled back (L: 1 -> 3)
    const newOrderCard = page.locator('#orderList article.card', { hasText: 'Yeni Test Müşteri' });
    await expect(newOrderCard).toBeVisible();
    await newOrderCard.locator('select').selectOption('İptal Edildi');
    await expect.poll(() => Number(mock.db.products.find((p) => p.id === 'TEST-P01').bedenler.L)).toBe(3);

    // Kasa tab should exclude cancelled order from revenue/profit
    await page.locator('.nav-btn[data-tab="kasa"]').click();
    const kasaText = await page.locator('#kasaKpis').innerText();
    expect(kasaText).toContain('750'); // Only SIP-TEST01 (750 TL), NOT cancelled 1500 TL
    expect(mock.leaked).toEqual([]);
  });

  test('DM order AI parser scales total price when adet > 1 and satis_tutari is 0', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    await page.locator('.nav-btn[data-tab="siparis"]').click();
    await page.click('#btnNewOrder');
    await page.fill('#oDmPaste', 'Merhaba 2 adet ekru pijama L beden Ayşe Test');
    await page.click('#btnParseOrderDm');

    await expect(page.locator('#oMusteri')).toHaveValue('Ayşe Test');
    await expect(page.locator('#oAdet')).toHaveValue('2');
    await expect(page.locator('#oBeden')).toHaveValue('L');
    // TEST-P01 satis = 750, adet = 2 -> 1500
    await expect(page.locator('#oSatis')).toHaveValue('1500');
    expect(mock.leaked).toEqual([]);
  });

  test('Studio tab opens without crash and PrintCard modal renders Turkish slogan', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    await page.locator('.nav-btn[data-tab="studyo"]').click();
    await expect(page.locator('#studioBody')).toContainText('Bugün Ne Paylaşayım');

    // Open print card for SIP-TEST01
    await page.locator('.nav-btn[data-tab="siparis"]').click();
    const printBtn = page.locator('#orderList button', { hasText: /Etiket|Kart/i }).first();
    if (await printBtn.isVisible()) {
      await printBtn.click();
      await expect(page.locator('#dlgPrintCard')).toBeVisible();
      const cardText = await page.locator('#printCardBody').innerText();
      expect(cardText.toLowerCase()).toContain('kendini özel hisset');
      expect(cardText.toUpperCase()).toContain('GİZLİ PAKET');
      await page.keyboard.press('Escape');
    }

    expect(pageErrors).toEqual([]);
    expect(mock.leaked).toEqual([]);
  });

  test('XSS payload in product name, customer name, and notes never executes', async ({ page }) => {
    const mock = await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    mock.db.products[0].ad = '<img src=x onerror="window.__xss=1">Test Ürün';
    mock.db.orders[0].musteri_ad = '<script>window.__xss=2</script>Müşteri';
    mock.db.orders[0].notlar = '<svg onload="window.__xss=3">';
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();
    await page.locator('.nav-btn[data-tab="siparis"]').click();
    await page.locator('.nav-btn[data-tab="kasa"]').click();
    const xss = await page.evaluate(() => window.__xss);
    expect(xss).toBeUndefined();
    expect(mock.leaked).toEqual([]);
  });
});
