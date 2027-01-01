const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { installSupabaseMock } = require('../fixtures/mock-supabase');

test.describe('Accessibility (WCAG 2.1 AA) & Brand Compliance', () => {
  test('vitrin.html has zero critical/serious axe violations, zero horizontal overflow, and clean brand tokens', async ({ page }) => {
    await installSupabaseMock(page);
    await page.goto('/vitrin.html');
    await expect(page.locator('#catalogGrid article.prod-card')).toHaveCount(3);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `Horizontal overflow detected: ${overflow}px`).toBeLessThanOrEqual(1);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
    expect(blocking, JSON.stringify(blocking.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)).toEqual([]);

    const htmlText = await page.content();
    const retiredHits = /#6b1d3a|107\s*,\s*29\s*,\s*58|asmin_logo_(koyu|acik)/i.test(htmlText);
    expect(retiredHits).toBe(false);
  });

  test('auth screen has zero critical/serious axe violations and zero overflow', async ({ page }) => {
    await installSupabaseMock(page, { autoLogin: false });
    await page.goto('/');
    await expect(page.locator('#authScreen')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
    expect(blocking, JSON.stringify(blocking.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });

  test('all 5 authenticated admin tabs pass axe critical/serious gate and have zero overflow', async ({ page }) => {
    await installSupabaseMock(page, { role: 'admin', autoLogin: true });
    await page.goto('/');
    await expect(page.locator('#appShell')).toBeVisible();

    for (const tab of ['stok', 'siparis', 'kasa', 'studyo', 'rehber']) {
      await page.locator(`.nav-btn[data-tab="${tab}"]`).click();
      await expect(page.locator(`#tab-${tab}`)).toBeVisible();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Overflow on tab ${tab}: ${overflow}px`).toBeLessThanOrEqual(1);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const blocking = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
      expect(
        blocking,
        `Tab ${tab} axe issues: ` + JSON.stringify(blocking.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })), null, 2)
      ).toEqual([]);
    }
  });
});
