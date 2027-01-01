// Fail-closed Playwright mock layer for Supabase Auth, PostgREST, RPC, Storage, and Edge Function.
// ZERO requests to live Supabase or Zapier can leak during mocked tests.
const SUPABASE_HOST = 'https://yjmbygeikvemgxjjemco.supabase.co';
const ZAPIER_HOST = 'https://hooks.zapier.com';

// Tiny valid 1x1 blush PNG (base64) for deterministic image rendering in tests
const SAMPLE_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SAMPLE_IMG_URL = 'http://127.0.0.1:8791/assets/scenes/scene_flatlay.jpg';
const SAMPLE_IMG_URL_2 = 'http://127.0.0.1:8791/assets/scenes/scene_kutu.jpg';

function makeJwt(sub, email) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub,
      email,
      role: 'authenticated',
      aud: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString('base64url');
  return `${header}.${payload}.mock-signature`;
}

function createInitialDb() {
  return {
    products: [
      {
        id: 'TEST-P01',
        kod: 'ASM-001',
        ad: 'Ekru Dantelli Pijama Takımı',
        depo_notu: 'Raf A1',
        kategori: 'Kadın Pijama',
        alis: 300,
        satis: 750,
        onerilen_satis: 750,
        beden_tipi: 'S-M-L-XL',
        bedenler: { XL: 2, S: 1, L: 3, M: 2 },
        paket_tipi: 'buyuk_kutu',
        kanal: 'Instagram + WhatsApp',
        etiket: 'Yeni',
        uyari: '',
        foto_path: 'test/p01.jpg',
        ek_fotolar: [{ path: 'test/p01-b.jpg', vitrin_foto_url: SAMPLE_IMG_URL_2 }],
        vitrin_acik: true,
        vitrin_foto_url: SAMPLE_IMG_URL,
        updated_at: '2027-01-01T10:00:00.000Z',
      },
      {
        id: 'TEST-P02',
        kod: 'ASM-002',
        ad: 'Siyah Balenli Sütyen Takım',
        depo_notu: 'Raf B2',
        kategori: 'Sütyen Takımları',
        alis: 220,
        satis: 550,
        onerilen_satis: 550,
        beden_tipi: '75B-95B',
        bedenler: { '85B': 1, '75B': 1, '80B': 0 },
        paket_tipi: 'kucuk_kutu',
        kanal: 'Instagram + WhatsApp',
        etiket: '',
        uyari: '',
        foto_path: 'test/p02.jpg',
        ek_fotolar: [],
        vitrin_acik: true,
        vitrin_foto_url: SAMPLE_IMG_URL_2,
        updated_at: '2027-01-01T10:00:00.000Z',
      },
      {
        id: 'TEST-P03',
        kod: 'ASM-003',
        ad: 'Pamuklu Dantel Külot Seti',
        depo_notu: 'Raf C1',
        kategori: 'Külot',
        alis: 100,
        satis: 300,
        onerilen_satis: 300,
        beden_tipi: 'Standart',
        bedenler: { Standart: 5 },
        paket_tipi: 'opak_poset',
        kanal: 'Instagram + WhatsApp',
        etiket: '',
        uyari: '',
        foto_path: '',
        ek_fotolar: [],
        vitrin_acik: true,
        vitrin_foto_url: SAMPLE_IMG_URL,
        updated_at: '2027-01-01T10:00:00.000Z',
      },
      {
        id: 'TEST-P04',
        kod: 'ASM-004',
        ad: 'Gizli Stoksuz Test Ürünü',
        depo_notu: 'Gizli',
        kategori: 'Fantezi',
        alis: 180,
        satis: 450,
        onerilen_satis: 450,
        beden_tipi: 'S-M-L-XL',
        bedenler: { S: 0, M: 0 },
        paket_tipi: 'kucuk_kutu',
        kanal: 'Instagram',
        etiket: '',
        uyari: '',
        foto_path: '',
        ek_fotolar: [],
        vitrin_acik: false,
        vitrin_foto_url: '',
        updated_at: '2027-01-01T10:00:00.000Z',
      },
    ],
    orders: [
      {
        id: 'SIP-TEST01',
        tarih: '2027-01-01T09:00:00.000Z',
        musteri_ad: 'Test Müşteri A',
        telefon: '0500 000 00 01',
        sehir_adres: 'İzmir / Buca',
        urun_id: 'TEST-P01',
        urun_ad: 'Ekru Dantelli Pijama Takımı',
        beden: 'M',
        adet: 1,
        satis_tutari: 750,
        alis_toplam: 300,
        paket_tipi: 'buyuk_kutu',
        paket_maliyet: 45,
        kargo_turu: 'Dolap/Shopier',
        kargo_maliyet: 0,
        kargo_odeyen: 'musteri',
        odeme_kanali: 'Ortak 1 - Nakit',
        net_kar: 405,
        durum: 'Hazırlanıyor',
        kargo_kod: '',
        notlar: 'Hediye paketi isteniyor',
      },
    ],
    ledger_entries: [
      {
        id: 'KSA-TEST01',
        tarih: '2027-01-01T09:05:00.000Z',
        tip: 'gelir',
        kanal: 'Ortak 1 - Nakit',
        tutar: 750,
        aciklama: 'Sipariş geliri: SIP-TEST01',
        ilgili_id: 'SIP-TEST01',
      },
      {
        id: 'KSA-TEST02',
        tarih: '2027-01-01T08:00:00.000Z',
        tip: 'gider_kargo',
        kanal: 'Ortak 1 - Nakit',
        tutar: 50,
        aciklama: 'Test kargo gideri',
        ilgili_id: '',
      },
    ],
    app_settings: [
      {
        key: 'config',
        value: {
          instagramHandle: 'asminlingerie',
          whatsappTel: '05000000000',
          sabitKargoMusteri: 110,
          ibanAd: 'Test İşletme',
          ibanNo: 'TR000000000000000000000000',
          zapierWebhookUrl: '',
          categories: ['Fantezi', 'Sütyen Takımları', 'Kadın Pijama', 'Çocuk Pijama', 'Setler', 'Külot', 'Mayokini'],
        },
        updated_at: '2027-01-01T08:00:00.000Z',
      },
      {
        key: 'checklist',
        value: {},
        updated_at: '2027-01-01T08:00:00.000Z',
      },
    ],
  };
}

function buildPublicCatalog(products) {
  return products
    .filter((p) => p.vitrin_acik && Math.max(Number(p.satis) || 0, Number(p.onerilen_satis) || 0) > 0)
    .map((p) => {
      const available_sizes = {};
      for (const [k, v] of Object.entries(p.bedenler || {})) {
        if (Number(v) >= 1) available_sizes[k] = Number(v);
      }
      const total = Object.values(available_sizes).reduce((s, n) => s + n, 0);
      if (total <= 0) return null;
      const extras = (p.ek_fotolar || [])
        .map((x) => (x && x.vitrin_foto_url ? x.vitrin_foto_url : ''))
        .filter((u) => u && u !== p.vitrin_foto_url);
      const vitrin_fotolar = [p.vitrin_foto_url, ...extras].filter(Boolean);
      return {
        id: p.id,
        kod: p.kod,
        ad: p.ad,
        kategori: p.kategori,
        display_price: Number(p.satis) > 0 ? Number(p.satis) : Number(p.onerilen_satis),
        available_sizes,
        vitrin_foto_url: p.vitrin_foto_url || '',
        vitrin_fotolar,
      };
    })
    .filter(Boolean);
}

function applyEqFilters(rows, searchParams) {
  let out = [...rows];
  for (const [k, v] of searchParams.entries()) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    if (v.startsWith('eq.')) {
      const target = v.slice(3);
      out = out.filter((r) => String(r[k]) === target);
    }
  }
  return out;
}

async function installSupabaseMock(page, opts = {}) {
  const role = opts.role || 'admin'; // 'admin' | 'viewer'
  const autoLogin = Boolean(opts.autoLogin);
  const edgeOverrides = opts.edgeOverrides || {};
  const catalogError = Boolean(opts.catalogError);
  const emptyCatalog = Boolean(opts.emptyCatalog);
  const failProductUpsert = Boolean(opts.failProductUpsert);
  const failOrderUpdate = Boolean(opts.failOrderUpdate);
  const failStorageDelete = { count: 0 };

  const user =
    role === 'admin'
      ? { id: '00000000-0000-4000-8000-000000000001', email: 'admin@test.local', display_name: 'Aslı (Test)' }
      : { id: '00000000-0000-4000-8000-000000000002', email: 'viewer@test.local', display_name: 'Ortak (Test)' };

  const db = opts.db || createInitialDb();
  const requests = [];
  const leaked = [];

  const sessionObj = {
    access_token: makeJwt(user.id, user.email),
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: {
      id: user.id,
      email: user.email,
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: { provider: 'email' },
      user_metadata: {},
    },
  };

  if (autoLogin) {
    await page.addInitScript((sess) => {
      try {
        localStorage.setItem('sb-yjmbygeikvemgxjjemco-auth-token', JSON.stringify(sess));
      } catch (e) {}
    }, sessionObj);
  }

  // Block any accidental Zapier webhook call
  await page.route(`${ZAPIER_HOST}/**`, async (route) => {
    leaked.push(`ZAPIER ${route.request().method()} ${route.request().url()}`);
    await route.abort('blockedbyclient');
  });

  await page.route(`${SUPABASE_HOST}/**`, async (route) => {
    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const pathname = url.pathname;
    let bodyJson = null;
    try {
      const raw = req.postData();
      if (raw) bodyJson = JSON.parse(raw);
    } catch (e) {}

    requests.push({ method, pathname, query: url.search, body: bodyJson });

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    // AUTH endpoints
    if (pathname === '/auth/v1/token') {
      if (bodyJson && bodyJson.password === 'wrong-password') {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionObj) });
    }
    if (pathname === '/auth/v1/user') {
      if (method === 'PUT') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionObj.user) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionObj.user) });
    }
    if (pathname === '/auth/v1/logout') {
      return route.fulfill({ status: 204, body: '' });
    }

    // RPC endpoints
    if (pathname === '/rest/v1/rpc/get_public_catalog') {
      if (catalogError) {
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Mock DB error' }),
        });
      }
      const list = emptyCatalog ? [] : buildPublicCatalog(db.products);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
    }
    if (pathname === '/rest/v1/rpc/get_public_shop_info') {
      const cfg = (db.app_settings.find((x) => x.key === 'config') || {}).value || {};
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          instagram_handle: cfg.instagramHandle || 'asminlingerie',
          whatsapp_tel: cfg.whatsappTel || '',
          sabit_kargo_musteri: cfg.sabitKargoMusteri !== undefined ? cfg.sabitKargoMusteri : 110,
          kargo_notu: '%100 Gizli Paketleme • Türkiye Geneli İndirimli Sabit Kargo',
        }),
      });
    }
    if (pathname === '/rest/v1/rpc/update_order_fulfillment') {
      const { p_order_id, p_durum, p_kargo_kod, p_notlar } = bodyJson || {};
      const allowedViewer = ['Hazırlanıyor', 'Paket Hazır', 'Kargoda', 'Teslim Edildi'];
      if (role === 'viewer' && !allowedViewer.includes(p_durum)) {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Gozlemci hesabi bu duruma guncelleyemez' }),
        });
      }
      const row = db.orders.find((o) => o.id === p_order_id);
      if (!row) {
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Siparis bulunamadi' }),
        });
      }
      row.durum = p_durum;
      row.kargo_kod = String(p_kargo_kod || '').trim();
      row.notlar = String(p_notlar || '').trim();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: row.id, durum: row.durum, kargo_kod: row.kargo_kod, notlar: row.notlar }),
      });
    }

    // team_members
    if (pathname === '/rest/v1/team_members' && method === 'GET') {
      const single = req.headers()['accept'] && req.headers()['accept'].includes('pgrst.object');
      const obj = { user_id: user.id, role, display_name: user.display_name };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(single ? obj : [obj]),
      });
    }

    // Generic table CRUD for products, orders, ledger_entries, app_settings
    const tableMatch = pathname.match(/^\/rest\/v1\/(products|orders|ledger_entries|app_settings)$/);
    if (tableMatch) {
      const tbl = tableMatch[1];
      const rows = db[tbl];
      const accept = req.headers()['accept'] || '';
      const isSingle = accept.includes('pgrst.object');

      if (method === 'GET') {
        const filtered = applyEqFilters(rows, url.searchParams);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(isSingle ? filtered[0] || null : filtered),
        });
      }

      if (role !== 'admin') {
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'RLS violation: viewer cannot write' }),
        });
      }

      if (method === 'POST') {
        if (tbl === 'products' && failProductUpsert) {
          return route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Simulated upsert failure' }),
          });
        }
        const incoming = Array.isArray(bodyJson) ? bodyJson : [bodyJson];
        const pk = tbl === 'app_settings' ? 'key' : 'id';
        for (const item of incoming) {
          const idx = rows.findIndex((r) => r[pk] === item[pk]);
          if (idx >= 0) rows[idx] = { ...rows[idx], ...item };
          else rows.unshift(item);
        }
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(isSingle ? incoming[0] : incoming),
        });
      }

      if (method === 'PATCH') {
        if (tbl === 'orders' && failOrderUpdate) {
          return route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Simulated order update failure' }),
          });
        }
        const filtered = applyEqFilters(rows, url.searchParams);
        for (const r of filtered) Object.assign(r, bodyJson || {});
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(isSingle ? filtered[0] || null : filtered),
        });
      }

      if (method === 'DELETE') {
        const filtered = applyEqFilters(rows, url.searchParams);
        const ids = new Set(filtered);
        db[tbl] = rows.filter((r) => !ids.has(r));
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
    }

    // Storage endpoints
    if (pathname.startsWith('/storage/v1/object/sign/')) {
      if (bodyJson && Array.isArray(bodyJson.paths)) {
        const list = bodyJson.paths.map((p) => ({
          error: null,
          path: p,
          signedURL: `/object/sign/product-photos/${encodeURIComponent(p)}?token=mock`,
        }));
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(list),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ signedURL: '/object/sign/product-photos/mock.png?token=mock' }),
      });
    }
    if (pathname.startsWith('/storage/v1/object/')) {
      if (method === 'DELETE') {
        failStorageDelete.count += 1;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
      if (method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: Buffer.from(SAMPLE_PNG_B64, 'base64'),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ Key: pathname }),
      });
    }

    // Edge Function: gemini-studio
    if (pathname === '/functions/v1/gemini-studio') {
      const action = (bodyJson && bodyJson.action) || '';
      if (edgeOverrides[action]) {
        const ov = edgeOverrides[action];
        return route.fulfill({
          status: ov.status || 200,
          contentType: 'application/json',
          body: JSON.stringify(ov.body || {}),
        });
      }

      if (action === 'notify_order') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, skipped: true }) });
      }
      if (role !== 'admin') {
        return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Yalnızca admin' }) });
      }
      if (action === 'caption') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            instagramCaption: 'Zarif dantel dokusuyla evde şıklık. %100 gizli paketleme ve indirimli sabit kargo.',
            reelsHook: 'Kutuyu açınca bayılacaksınız...',
            dmReply: 'Merhaba! Ürünümüz stokta mevcut. Hangi bedeni düşünüyorsunuz?',
            hashtags: '#asminlingerie #gizlikargo #pijamatakimi',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'studio_director') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            scene: 'flatlay',
            brightness: 1.05,
            contrast: 1.04,
            saturate: 1.04,
            warmth: 0.05,
            scale: 0.8,
            shadowOpacity: 0.24,
            recommendedLogo: 'rozet',
            tipTr: 'Doğal gün ışığı tonu uygulandı.',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'craft_prompt') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            promptEn: 'Editorial flatlay catalog photo on warm cream linen, soft north daylight, 50mm f/4, vertical 4:5, no text.',
            promptTr: 'Krem keten üzerinde doğal gün ışıklı flatlay katalog çekimi.',
            shootingTip: 'Ürünü düz serip pencere ışığında çekin.',
            safetyNote: '',
            styleApplied: 'flatlay',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'parse_order_dm') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            musteri_ad: 'Ayşe Test',
            telefon: '0500 111 22 33',
            sehir_adres: 'İzmir / Bornova',
            urun_id: 'TEST-P01',
            urun_tahmin: '',
            beden: 'L',
            adet: 2,
            satis_tutari: 0,
            kargo_notu: 'Gizli paket olsun',
            guven: 'yuksek',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'dm_reply') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            intent: 'Fiyat',
            matchedProducts: ['ASM-001 - Ekru Dantelli Pijama Takımı'],
            primaryReply: 'Merhaba! ASM-001 pijama takımımız 750 TL ve %100 gizli paketleme ile gönderiyoruz. Hangi bedeni ayıralım?',
            shortReply: '750 TL, stokta mevcut. Hangi bedeni ayıralım?',
            upsellTip: 'Yanına pamuklu külot seti önerebilirsiniz.',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'parse_receipt') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            supplier: 'Örnek Tekstil',
            receiptDate: '2027-01-01',
            totalAmount: 600,
            notes: 'Test fiş',
            items: [
              {
                rawLine: 'Dantel Pijama',
                cleanName: 'Dantel Pijama Seti',
                category: 'Kadın Pijama',
                bedenTipi: 'S-M-L-XL',
                quantity: 2,
                unitCost: 300,
                suggestedPrice: 650,
                paketTipi: 'buyuk_kutu',
              },
            ],
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'weekly_brief') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            headline: 'Haftalık ciro hedefi yolunda.',
            urgentActions: ['Son 1 beden kalan sütyen takımını Story ile öne çıkarın.'],
            stockToPush: ['ASM-001'],
            reelsIdeas: [{ title: 'Paketleme', hook: 'Siparişiniz nasıl paketleniyor?', cta: 'DM yazın' }],
            cashAdvice: 'Kârlı stok devir hızına odaklanın.',
            modelUsed: 'mock-flash',
          }),
        });
      }
      if (action === 'generate_image') {
        return route.fulfill({
          status: 402,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'QUOTA_EXCEEDED',
            fallbackAvailable: true,
            error: 'Ücretsiz katman kotası dolu; 0 TL motoruna geçiliyor.',
          }),
        });
      }
      return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Unknown mock action' }) });
    }

    // Fail-closed for anything unmocked!
    leaked.push(`UNMOCKED ${method} ${url.href}`);
    await route.abort('blockedbyclient');
  });

  return { db, requests, leaked, failStorageDelete, user, sessionObj };
}

module.exports = {
  SUPABASE_HOST,
  SAMPLE_PNG_B64,
  SAMPLE_IMG_URL,
  createInitialDb,
  installSupabaseMock,
};
