const { test, expect } = require('@playwright/test');
const { installSupabaseMock } = require('../fixtures/mock-supabase');

test.describe('Vitrin Public Catalog', () => {
  test('renders in-stock catalog, sorts sizes with Standart last, filters, and builds WhatsApp link', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(e.message));

    const mock = await installSupabaseMock(page);
    await page.goto('/vitrin.html');

    //Wait for cards to load (3 in-stock & vitrin_acik; TEST-P04 excluded)
    const cards = page.locator('#catalogGrid article.prod-card');
    await expect(cards).toHaveCount(3);
    await expect(page.locator('#countText')).toContainText('3');

    // Verify S, M, L, XL ordering on ASM-001 card
    const firstCardSizes = await cards.nth(0).locator('.size-row button.size-pill').allTextContents();
    expect(firstCardSizes.map((s) => s.trim().split(/\s+/)[0])).toEqual(['S', 'M', 'L', 'XL']);

    // Verify 75B < 85B ordering on ASM-002 card (80B has stock 0 so excluded)
    const secondCardSizes = await cards.nth(1).locator('.size-row button.size-pill').allTextContents();
    expect(secondCardSizes.map((s) => s.trim().split(/\s+/)[0])).toEqual(['75B', '85B']);

    // Verify brand slogan & no forbidden phrases
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).toContain('kendini özel hisset');
    expect(bodyText.toLowerCase()).not.toContain('elden teslim');
    expect(bodyText.toLowerCase()).not.toContain('tek beden');

    // Gallery prev/next on ASM-001 (has 2 photos)
    const nextBtn = cards.nth(0).locator('.gal-nav.next');
    await expect(nextBtn).toBeVisible();
    await nextBtn.click();
    await expect(cards.nth(0).locator('.gal-dot').nth(1)).toHaveClass(/active/);

    // Category filter
    await page.locator('#catChips button.chip', { hasText: 'Külot' }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0)).toContainText('Standart');

    // Reset filter & search
    await page.locator('#catChips button.chip', { hasText: 'Tümü' }).click();
    await page.fill('#searchBox', 'Sütyen');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0)).toContainText('ASM-002');

    // Select size & verify WhatsApp href encoding
    await cards.nth(0).locator('.size-row button.size-pill', { hasText: '85B' }).click();
    const waHref = await cards.nth(0).locator('a.btn-wa').getAttribute('href');
    expect(waHref).toContain('https://wa.me/905000000000?text=');
    expect(decodeURIComponent(waHref)).toContain('ASM-002');
    expect(decodeURIComponent(waHref)).toContain('85B');

    // Size guide dialog opens & closes with Escape
    await page.locator('#btnSizeGuide').click();
    await expect(page.locator('#dlgSizeGuide')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#dlgSizeGuide')).toBeHidden();

    // Zero console errors & zero leaked requests
    expect(consoleErrors).toEqual([]);
    expect(mock.leaked).toEqual([]);
  });

  test('shows clean empty state and handles RPC error gracefully', async ({ page }) => {
    await installSupabaseMock(page, { emptyCatalog: true });
    await page.goto('/vitrin.html');
    await expect(page.locator('#catalogGrid .empty-state')).toBeVisible();

    await page.unrouteAll();
    await installSupabaseMock(page, { catalogError: true });
    await page.goto('/vitrin.html');
    await expect(page.locator('#catalogGrid .empty-state')).toBeVisible();
  });

  test('renders injected XSS strings safely as plain text on vitrin', async ({ page }) => {
    const mock = await installSupabaseMock(page);
    mock.db.products[0].ad = '<img src=x onerror="window.__xss=true">Güvenli Ürün';
    await page.goto('/vitrin.html');
    await expect(page.locator('#catalogGrid article.prod-card').first()).toContainText('<img src=x onerror="window.__xss=true">');
    const xss = await page.evaluate(() => window.__xss);
    expect(xss).toBeUndefined();
  });
});
