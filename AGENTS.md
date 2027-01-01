# AGENTS.md — Asmin Lingerie App

Bu klasör, **Asmin Lingerie** online yönetim paneli (`index.html`), halka açık müşteri vitrini (`vitrin.html`), PWA kabuğu (`sw.js`) ve Supabase arka uç kaynağının (`supabase/`) **tek yetkili yerel Git çalışma kopyasıdır**.

## Mimari Özet
- **Barındırma:** GitHub Pages (`main` dalı, depo kökü: `bozkurtalpab-stack/asmin-lingerie`).
- **Arka Uç:** Supabase projesi `yjmbygeikvemgxjjemco` (`eu-central-1`).
  - Ham 5 tablo (`team_members`, `products`, `orders`, `ledger_entries`, `app_settings`) `anon` erişimine kapalıdır (`HTTP 401`).
  - `vitrin.html` yalnızca `get_public_catalog()` ve `get_public_shop_info()` RPC'lerini çağırır.
  - `viewer` (ortak) yalnızca `update_order_fulfillment` RPC'si ile paket/kargo durumu, takip kodu ve not güncelleyebilir; fiyat/kasa/ürün yazma yetkisi yoktur.
- **Edge Function:** `supabase/functions/gemini-studio/index.ts` (`verify_jwt: true`).
  - `admin` aksiyonları: `caption`, `studio_director`, `parse_receipt`, `parse_order_dm`, `dm_reply`, `weekly_brief`, `generate_image`.
  - `admin` + `viewer` aksiyonu: `notify_order` (yalnızca `https://hooks.zapier.com/` adresine SSRF korumalı röle).

## Değiştirilemez Güvenlik ve Geliştirme Kuralları
1. **XSS Sıfır Tolerans:** `index.html` ve `vitrin.html` içinde `.innerHTML`, `.outerHTML`, `insertAdjacentHTML`, `document.write` veya `eval()` **asla** kullanma. Her zaman `el()` / `createElement` / `textContent` kullan. Yazdırılabilir çıktılarda yalnızca `#printStage` + `@media print` kullan.
2. **Herkese Açık Repo Gizliliği:** Bu GitHub deposu **public**'tir. Toptan alış fiyatı (`alis`), gerçek müşteri/fiş verisi (PII), parola, `GEMINI_API_KEY`, `sb_secret_*`, IBAN, Zapier webhook URL'i veya Google Sheet ID'lerini **asla** izlenen dosyalara yazma. Gizli yerel notları yalnızca gitignored `local-private/` altında tut.
3. **UTF-8 (BOM'suz):** Tüm HTML, JS, TS, SQL, MD ve JSON dosyalarını BOM'suz UTF-8 kaydet.
4. **Service Worker Sürümü:** `index.html`, `vitrin.html` veya `assets/` değiştiğinde `sw.js` içindeki `CACHE_NAME` değerini artır (örn. `asmin-shell-v11` → `asmin-shell-v12`).
5. **Yayın Öncesi Zorunlu Kapı:** Her `git push` öncesinde `python scripts/audit.py` komutunu çalıştır ve `AUDIT_OK` çıktısını doğrula.
6. **Edge Function Güncellemesi:** `supabase/functions/gemini-studio/index.ts` dosyası değişirse `supabase_mcp` `deploy_edge_function` (veya Supabase CLI) ile canlıya da dağıt.
7. **Kurumsal Marka Kilidi (`BRAND.md`):** Tüm ekranlarda, PWA ikonlarında, Open Graph kartında, Stüdyo çıktılarında ve baskı/PDF raporlarında yalnızca resmi yuvarlak rose-gold logo (`assets/asmin_marka_rozet.png` / `assets/asmin_rozet_yuvarlak.png` / `assets/asmin_icon_192.png`) kullanılır. Emekli yazı logoları (`asmin_logo_koyu`, `asmin_logo_acik`) ve eski bordo renk (`#6B1D3A`) yeniden eklenmez; Rose-Gold/Blush/Espresso paleti (`#8C4A3E`, `#C98A7A`, `#FDF7F6`, `#FBECEF`, `#241715`) ve *"Kendini özel hisset..."* sloganı korunur.
