const { test, expect } = require('@playwright/test');

test.describe('PWA Manifest & Service Worker', () => {
  test('manifest.webmanifest is valid and all declared icons return 200 PNG', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.status()).toBe(200);
    const manifest = await res.json();

    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBeTruthy();
    expect(manifest.scope).toBeTruthy();
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#8C4A3E');
    expect(manifest.background_color).toBe('#FDF7F6');
    expect(Array.isArray(manifest.icons) && manifest.icons.length >= 2).toBe(true);

    for (const icon of manifest.icons) {
      const iconPath = icon.src.replace(/^\.\//, '/');
      const iconRes = await request.get(iconPath);
      expect(iconRes.status(), `Missing icon ${icon.src}`).toBe(200);
      expect(iconRes.headers()['content-type']).toContain('image/png');
    }
  });

  test('sw.js registers, caches shell assets, excludes Supabase/storage, and serves offline', async ({ page, context }) => {
    // Intercept external CDN/Supabase calls so offline test is deterministic
    await page.route('https://yjmbygeikvemgxjjemco.supabase.co/**', (route) => {
      if (route.request().url().includes('get_public_catalog')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      if (route.request().url().includes('get_public_shop_info')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            instagram_handle: 'asminlingerie',
            whatsapp_tel: '',
            sabit_kargo_musteri: 110,
            kargo_notu: '%100 Gizli Paketleme • Türkiye Geneli İndirimli Sabit Kargo',
          }),
        });
      }
      return route.abort('blockedbyclient');
    });

    await page.goto('/');
    await page.waitForFunction(() => 'serviceWorker' in navigator);

    // Wait for SW registration and activation
    const swInfo = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cacheNames = await caches.keys();
      const cachedUrls = [];
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        for (const req of keys) cachedUrls.push(req.url);
      }
      return { active: !!reg.active, cacheNames, cachedUrls };
    });

    expect(swInfo.active).toBe(true);
    expect(swInfo.cacheNames.some((n) => n.startsWith('asmin-shell-v'))).toBe(true);
    expect(swInfo.cachedUrls.some((u) => u.includes('vitrin.html'))).toBe(true);
    expect(swInfo.cachedUrls.some((u) => u.includes('asmin_marka_rozet.png'))).toBe(true);

    // Ensure SW never caches supabase.co, esm.sh, staticimgly, or /storage/
    for (const url of swInfo.cachedUrls) {
      expect(url).not.toContain('supabase.co');
      expect(url).not.toContain('esm.sh');
      expect(url).not.toContain('staticimgly.com');
      expect(url).not.toContain('/storage/');
    }

    // Verify offline load of vitrin.html succeeds from SW cache
    await context.setOffline(true);
    await page.goto('/vitrin.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText('ASMIN');
    await context.setOffline(false);
  });
});
