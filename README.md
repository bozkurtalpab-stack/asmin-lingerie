# Asmin Lingerie — Online Yönetim Paneli & Canlı Vitrin

Bilgisayara bağımlı kalmadan telefondan ve masaüstünden çalışan, **0 TL** altyapılı iç giyim/ev giyim yönetim paneli, AI Stüdyo ve müşteri kataloğu.

## Canlı Adresler
- **Yönetim Paneli (Girişli):** https://bozkurtalpab-stack.github.io/asmin-lingerie/
- **Müşteri Canlı Vitrini (Şifresiz, Instagram biyo):** https://bozkurtalpab-stack.github.io/asmin-lingerie/vitrin.html

## Klasör Yapısı
- `index.html` — PWA Yönetim Paneli (`Stok`, `Sipariş`, `Kasa`, `Stüdyo`, `Rehber`, `Fiş Tara`, `DM Asistanı`, `Haftalık AI Koçu`).
- `vitrin.html` — Sadece stoktaki ürünleri ve satış fiyatını gösteren izole müşteri kataloğu.
- `sw.js` — Ağ-öncelikli Service Worker (`asmin-shell-v8`).
- `assets/` — Şeffaf marka logoları ve `1080×1350` 4 adet lüks stüdyo sahnesi.
- `supabase/functions/gemini-studio/index.ts` — Canlı Edge Function (v5) kaynak kodu.
- `supabase/migrations/000_schema_overview.sql` — 5 canlı migration'ın temiz şema ve RLS özeti.
- `scripts/dev.ps1` — Yerel geliştirme sunucusu (`http://127.0.0.1:8791`).
- `scripts/audit.py` — Push öncesi güvenlik, BOM, PII ve JS sözdizimi denetleyicisi.
- `.github/workflows/keep-alive.yml` — Supabase ücretsiz katman uyku önleyici cron.
- `local-private/` *(gitignored)* — Kişisel bağlantı notları ve Zapier akış yedeği (GitHub'a gönderilmez).

## Yerel Geliştirme (Windows PowerShell)
```powershell
.\scripts\dev.ps1
```
Panel: `http://127.0.0.1:8791/` · Vitrin: `http://127.0.0.1:8791/vitrin.html`

## Push Öncesi Denetim ve Yayınlama
```powershell
python .\scripts\audit.py
```
Denetim `AUDIT_OK` verdikten sonra:
1. Arayüz veya `assets/` değiştiyse `sw.js` içindeki `CACHE_NAME` değerini bir artır.
2. `git add ...`, `git commit -m "..."`, `git push origin main` (GitHub Pages ~30–60 sn içinde güncellenir).
3. `supabase/functions/gemini-studio/index.ts` değiştiyse Supabase'e `gemini-studio` fonksiyonunu yeniden deploy et.

> **Not:** Özel iş arşivi (`asmin_urunler_36.csv`, `ortaklik_mutabakat_taslagi.md`, yol haritası vb.) bu public repo dışında, `..\asmin-lingerie\` klasöründe tutulur.
