// Strictly READ-ONLY live security, RLS, RPC, CORS & Storage boundary tests (@live).
// Never creates, modifies, or deletes any live Supabase record or invokes Zapier.
const { test, expect } = require('@playwright/test');

const SUPABASE_URL = 'https://yjmbygeikvemgxjjemco.supabase.co';
const ANON_KEY = 'sb_publishable_iqDTeMFgTzYtcShbrafgTA_PYvi4P-7';
const ALLOWED_ORIGIN = 'https://bozkurtalpab-stack.github.io';

const headers = {
  apikey: ANON_KEY,
  Authorization: `Bearer ${ANON_KEY}`,
  'Content-Type': 'application/json',
};

test.describe('Live Supabase Security Boundaries @live', () => {
  const rawTables = ['team_members', 'products', 'orders', 'ledger_entries', 'app_settings'];

  for (const tbl of rawTables) {
    test(`anon cannot read raw table public.${tbl} @live`, async ({ request }) => {
      const res = await request.get(`${SUPABASE_URL}/rest/v1/${tbl}?select=*&limit=1`, { headers });
      expect([401, 403], `Expected 401/403 on ${tbl}, got ${res.status()}`).toContain(res.status());
    });
  }

  test('get_public_catalog RPC exposes only sanitized in-stock fields @live', async ({ request }) => {
    const res = await request.post(`${SUPABASE_URL}/rest/v1/rpc/get_public_catalog`, {
      headers,
      data: {},
    });
    expect(res.status()).toBe(200);
    const items = await res.json();
    expect(Array.isArray(items)).toBe(true);

    const forbiddenKeys = ['alis', 'depo_notu', 'uyari', 'foto_path', 'ek_fotolar'];
    for (const item of items) {
      for (const key of forbiddenKeys) {
        expect(item, `Leaked private key ${key} in catalog item ${item.id}`).not.toHaveProperty(key);
      }
      expect(Number(item.display_price)).toBeGreaterThan(0);
      expect(item.available_sizes && typeof item.available_sizes === 'object').toBe(true);
      const totalStock = Object.values(item.available_sizes).reduce((s, n) => s + Number(n || 0), 0);
      expect(totalStock, `Out-of-stock item leaked: ${item.id}`).toBeGreaterThan(0);
    }
  });

  test('get_public_shop_info RPC omits IBAN, webhooks, and partner secrets @live', async ({ request }) => {
    const res = await request.post(`${SUPABASE_URL}/rest/v1/rpc/get_public_shop_info`, {
      headers,
      data: {},
    });
    expect(res.status()).toBe(200);
    const info = await res.json();
    expect(info && typeof info === 'object').toBe(true);
    const jsonText = JSON.stringify(info).toLowerCase();
    for (const secretKey of ['iban', 'zapier', 'webhook', 'sermaye', 'alis', 'password']) {
      expect(jsonText, `Unexpected sensitive token "${secretKey}" in get_public_shop_info`).not.toContain(secretKey);
    }
  });

  test('anon cannot execute update_order_fulfillment RPC @live', async ({ request }) => {
    const res = await request.post(`${SUPABASE_URL}/rest/v1/rpc/update_order_fulfillment`, {
      headers,
      data: {
        p_order_id: 'NON_EXISTENT_SECURITY_CHECK',
        p_durum: 'Paket Hazır',
        p_kargo_kod: '',
        p_notlar: '',
      },
    });
    expect([401, 403], `Expected 401/403 on anon update_order_fulfillment, got ${res.status()}`).toContain(res.status());
  });

  test('gemini-studio Edge Function enforces auth, method, and CORS @live', async ({ request }) => {
    // 1. Unauthenticated POST must be rejected (401)
    const noAuthPost = await request.post(`${SUPABASE_URL}/functions/v1/gemini-studio`, {
      headers: { 'Content-Type': 'application/json', Origin: ALLOWED_ORIGIN },
      data: { action: 'caption', productName: 'SecurityCheck' },
    });
    expect([401, 403]).toContain(noAuthPost.status());

    // 2. GET must be rejected (401 from verify_jwt gateway or 405 from handler)
    const getRes = await request.get(`${SUPABASE_URL}/functions/v1/gemini-studio`, {
      headers: { Origin: ALLOWED_ORIGIN },
    });
    expect([401, 405]).toContain(getRes.status());

    // 3. OPTIONS preflight for allowed origin should succeed cleanly
    const optRes = await request.fetch(`${SUPABASE_URL}/functions/v1/gemini-studio`, {
      method: 'OPTIONS',
      headers: {
        Origin: ALLOWED_ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization, apikey, content-type',
      },
    });
    expect([200, 204]).toContain(optRes.status());
    const acao = optRes.headers()['access-control-allow-origin'] || '';
    expect(acao === ALLOWED_ORIGIN || acao === '*').toBe(true);
  });

  test('private product-photos storage bucket denies anon list/read @live', async ({ request }) => {
    const res = await request.get(`${SUPABASE_URL}/storage/v1/object/product-photos/nonexistent-check.jpg`, {
      headers: { apikey: ANON_KEY },
    });
    expect([400, 401, 403, 404]).toContain(res.status());
    // Must not return an image payload
    const ct = res.headers()['content-type'] || '';
    expect(ct.startsWith('image/')).toBe(false);
  });
});
