-- Asmin Lingerie — Reproducible Supabase Schema Overview (zero secrets, zero real seed data)
-- Mirrors applied migrations:
--   1. init_asmin_lingerie_schema
--   2. rbac_admin_viewer_rls
--   3. asmin_v5_catalog_and_ops
--   4. partner_order_fulfillment_rpc
--   5. revoke_anon_fulfillment_rpc
--   6. add_orders_urun_id_index_and_rpc_guards

CREATE TABLE IF NOT EXISTS public.team_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'viewer')),
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id text PRIMARY KEY,
  kod text NOT NULL,
  ad text NOT NULL,
  depo_notu text NOT NULL DEFAULT '',
  kategori text NOT NULL,
  alis numeric NOT NULL DEFAULT 0,
  satis numeric NOT NULL DEFAULT 0,
  onerilen_satis numeric NOT NULL DEFAULT 0,
  beden_tipi text NOT NULL DEFAULT 'S-M-L-XL',
  bedenler jsonb NOT NULL DEFAULT '{}'::jsonb,
  paket_tipi text NOT NULL DEFAULT 'kucuk_kutu',
  kanal text NOT NULL DEFAULT 'Instagram + WhatsApp',
  etiket text NOT NULL DEFAULT '',
  uyari text NOT NULL DEFAULT '',
  foto_path text NOT NULL DEFAULT '',
  ek_fotolar jsonb NOT NULL DEFAULT '[]'::jsonb,
  vitrin_acik boolean NOT NULL DEFAULT true,
  vitrin_foto_url text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id text PRIMARY KEY,
  tarih timestamptz NOT NULL DEFAULT now(),
  musteri_ad text NOT NULL,
  telefon text NOT NULL DEFAULT '',
  sehir_adres text NOT NULL DEFAULT '',
  urun_id text REFERENCES public.products(id) ON DELETE SET NULL,
  urun_ad text NOT NULL,
  beden text NOT NULL DEFAULT '',
  adet integer NOT NULL DEFAULT 1,
  satis_tutari numeric NOT NULL DEFAULT 0,
  alis_toplam numeric NOT NULL DEFAULT 0,
  paket_tipi text NOT NULL DEFAULT 'kucuk_kutu',
  paket_maliyet numeric NOT NULL DEFAULT 0,
  kargo_turu text NOT NULL DEFAULT '',
  kargo_maliyet numeric NOT NULL DEFAULT 0,
  kargo_odeyen text NOT NULL DEFAULT 'musteri',
  odeme_kanali text NOT NULL DEFAULT 'Ortak 1 - Nakit',
  net_kar numeric NOT NULL DEFAULT 0,
  durum text NOT NULL DEFAULT 'Hazırlanıyor',
  kargo_kod text NOT NULL DEFAULT '',
  notlar text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id text PRIMARY KEY,
  tarih timestamptz NOT NULL DEFAULT now(),
  tip text NOT NULL,
  kanal text NOT NULL,
  tutar numeric NOT NULL DEFAULT 0,
  aciklama text NOT NULL DEFAULT '',
  ilgili_id text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_kategori ON public.products (kategori);
CREATE INDEX IF NOT EXISTS idx_orders_tarih ON public.orders (tarih DESC);
CREATE INDEX IF NOT EXISTS idx_orders_urun_id ON public.orders (urun_id);
CREATE INDEX IF NOT EXISTS idx_ledger_tarih ON public.ledger_entries (tarih DESC);

-- RLS enabled on all tables; anon revoked on raw tables.
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.team_members, public.products, public.orders, public.ledger_entries, public.app_settings FROM anon, PUBLIC;

-- Storage buckets:
--   product-photos  (private, 2 MB max, jpeg/png/webp) — SELECT: admin/viewer, INSERT/UPDATE/DELETE: admin
--   catalog-public  (public,  2 MB max, jpeg/png/webp) — SELECT: anon/authenticated, INSERT/UPDATE/DELETE: admin

-- Public storefront RPC (exposes only in-stock, vitrin-visible items; no alis/depo_notu/uyari)
CREATE OR REPLACE FUNCTION public.get_public_catalog()
RETURNS TABLE (
  id text,
  kod text,
  ad text,
  kategori text,
  display_price numeric,
  available_sizes jsonb,
  vitrin_foto_url text,
  vitrin_fotolar jsonb
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  WITH expanded AS (
    SELECT
      p.id,
      p.kod,
      p.ad,
      p.kategori,
      CASE WHEN COALESCE(p.satis, 0) > 0 THEN p.satis ELSE p.onerilen_satis END AS display_price,
      p.vitrin_foto_url,
      (
        SELECT COALESCE(jsonb_agg(u ORDER BY ord), '[]'::jsonb)
        FROM (
          SELECT p.vitrin_foto_url AS u, 0 AS ord
          WHERE COALESCE(trim(p.vitrin_foto_url), '') <> ''
          UNION ALL
          SELECT elem->>'vitrin_foto_url' AS u, (idx)::int AS ord
          FROM jsonb_array_elements(COALESCE(p.ek_fotolar, '[]'::jsonb)) WITH ORDINALITY AS t(elem, idx)
          WHERE jsonb_typeof(elem) = 'object'
            AND COALESCE(trim(elem->>'vitrin_foto_url'), '') <> ''
            AND (elem->>'vitrin_foto_url') IS DISTINCT FROM p.vitrin_foto_url
        ) sub
      ) AS vitrin_fotolar,
      (
        SELECT COALESCE(jsonb_object_agg(kv.key, (kv.value::text)::int), '{}'::jsonb)
        FROM jsonb_each(COALESCE(p.bedenler, '{}'::jsonb)) AS kv(key, value)
        WHERE jsonb_typeof(kv.value) = 'number'
          AND (kv.value::text)::numeric >= 1
      ) AS available_sizes,
      (
        SELECT COALESCE(SUM((kv.value::text)::numeric), 0)
        FROM jsonb_each(COALESCE(p.bedenler, '{}'::jsonb)) AS kv(key, value)
        WHERE jsonb_typeof(kv.value) = 'number'
          AND (kv.value::text)::numeric > 0
      ) AS total_stock
    FROM public.products p
    WHERE p.vitrin_acik = true
      AND GREATEST(COALESCE(p.satis, 0), COALESCE(p.onerilen_satis, 0)) > 0
  )
  SELECT e.id, e.kod, e.ad, e.kategori, e.display_price, e.available_sizes, e.vitrin_foto_url, e.vitrin_fotolar
  FROM expanded e
  WHERE e.total_stock > 0
  ORDER BY e.kategori, e.id;
$$;

-- Public shop metadata RPC (no IBAN, capital, partner names, or webhook URL)
CREATE OR REPLACE FUNCTION public.get_public_shop_info()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'instagram_handle', COALESCE(NULLIF(trim(value->>'instagramHandle'), ''), 'asminlingerie'),
        'whatsapp_tel', COALESCE(trim(value->>'whatsappTel'), ''),
        'sabit_kargo_musteri', CASE
          WHEN (value->>'sabitKargoMusteri') ~ '^[0-9]+(\.[0-9]+)?$' THEN (value->>'sabitKargoMusteri')::numeric
          ELSE 110
        END,
        'kargo_notu', '%100 Gizli Paketleme • Türkiye Geneli İndirimli Sabit Kargo'
      )
      FROM public.app_settings
      WHERE key = 'config'
      LIMIT 1
    ),
    jsonb_build_object(
      'instagram_handle', 'asminlingerie',
      'whatsapp_tel', '',
      'sabit_kargo_musteri', 110,
      'kargo_notu', '%100 Gizli Paketleme • Türkiye Geneli İndirimli Sabit Kargo'
    )
  );
$$;

-- Restricted fulfillment RPC (authenticated admin/viewer only; anon revoked)
CREATE OR REPLACE FUNCTION public.update_order_fulfillment(
  p_order_id text,
  p_durum text,
  p_kargo_kod text DEFAULT '',
  p_notlar text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_row public.orders%ROWTYPE;
BEGIN
  SELECT tm.role INTO v_role
  FROM public.team_members tm
  WHERE tm.user_id = (SELECT auth.uid())
  LIMIT 1;

  IF v_role IS NULL OR v_role NOT IN ('admin', 'viewer') THEN
    RAISE EXCEPTION 'Yetkisiz islem';
  END IF;

  IF v_role = 'viewer' AND COALESCE(p_durum, '') NOT IN ('Hazırlanıyor', 'Paket Hazır', 'Kargoda', 'Teslim Edildi') THEN
    RAISE EXCEPTION 'Gozlemci/kargo hesabi yalnizca hazirlama/paket/kargo/teslim durumlarini guncelleyebilir';
  END IF;

  IF v_role = 'admin' AND COALESCE(p_durum, '') NOT IN ('Hazırlanıyor', 'Paket Hazır', 'Kargoda', 'Teslim Edildi', 'İptal Edildi') THEN
    RAISE EXCEPTION 'Gecersiz siparis durumu';
  END IF;

  UPDATE public.orders
  SET
    durum = p_durum,
    kargo_kod = left(trim(COALESCE(p_kargo_kod, '')), 80),
    notlar = left(trim(COALESCE(p_notlar, '')), 300)
  WHERE id = p_order_id
    AND (v_role = 'admin' OR durum <> 'İptal Edildi')
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Siparis bulunamadi veya iptal edilmis siparis guncellenemez';
  END IF;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'durum', v_row.durum,
    'kargo_kod', v_row.kargo_kod,
    'notlar', v_row.notlar
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_catalog() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_shop_info() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_shop_info() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.update_order_fulfillment(text, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_order_fulfillment(text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_order_fulfillment(text, text, text, text) TO authenticated;
