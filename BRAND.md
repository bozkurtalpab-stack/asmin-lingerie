# BRAND.md — Asmin Lingerie Kurumsal Marka Kılavuzu

Bu doküman, **Asmin Lingerie**'nin tüm dijital ve basılı çıktılarında (Yönetim Paneli, Müşteri Vitrini, PWA, WhatsApp/Instagram paylaşım kartları, Stüdyo çıktıları, kargo etiketi, teşekkür kartı ve aylık raporlar) **zorunlu tek kaynak** olarak kullanılır.

## 1. Marka Özeti
- **Marka Adı:** Asmin Lingerie
- **Resmi Slogan:** *"Kendini özel hisset..."*
- **Konumlandırma:** Butik iç giyim, pijama takımı ve ev giyiminde zarif, mahremiyete saygılı, güvenilir alışveriş deneyimi.
- **Temel Vaat:** `%100 Gizli Paketleme • Özel Hediye Paketi • Türkiye Geneli İndirimli Sabit Kargo`
- **Kaldırılmış / Yasak İfadeler:** `elden teslim`, `İzmir elden`, `Buca elden` ve `Tek Beden` (yerine daima **`Standart`** kullanılır).

## 2. Resmi Logo Varlıkları (Tek Marka Mührü)
Tüm uygulamalarda yalnızca resmi yuvarlak **rose-gold Asmin Lingerie mührü** kullanılır. Eski metin logoları (`asmin_logo_koyu`, `asmin_logo_acik`) tamamen kaldırılmıştır ve yeniden eklenmez.

| Dosya | Ölçü | Kullanım Yeri |
|---|---|---|
| `assets/asmin_marka_rozet.png` | `1024×1024` RGBA | Ana marka mührü, giriş ekranı, başlık, Stüdyo filigran, 9:16 Story, 3'lü Carousel, kargo etiketi, teşekkür kartı, aylık rapor |
| `assets/asmin_rozet_yuvarlak.png` | `512×512` RGBA | Kompakt rozet, PWA 512px ikonu, favicon, `apple-touch-icon`, WhatsApp profil görseli |
| `assets/asmin_icon_192.png` | `192×192` RGBA | PWA standart ana ekran ikonu |
| `assets/asmin_og_card.jpg` | `1200×630` RGB | Open Graph / Twitter (`og:image`) WhatsApp ve Instagram link paylaşım kartı |

- Logoyu asla uzatmayın, çarpıtmayın, üzerine yazı bindirmeyin veya dairesel sınırını kesmeyin.
- Koyu veya desenli ürün fotoğraflarında logo etrafında yumuşak düşme gölgesi kullanarak okunabilirliği koruyun.

## 3. Resmi Renk Paleti (Pudra Gül • Rose-Gold • Espresso)

| Token | Hex | Rolü |
|---|---|---|
| `--bg` | `#FDF7F6` | Ana sayfa zemini (sıcak pudra-krem) |
| `--surface` | `#FFFFFF` | Kart ve modal yüzeyleri |
| `--surface-soft` | `#FBECEF` | Yumuşak pudra pembe vurgu zemini |
| `--primary` | `#8C4A3E` | Ana kurumsal renk (rose-bronze, WCAG AA uyumlu) |
| `--primary-dark` | `#6B342A` | Hover / aktif buton tonu |
| `--primary-soft` | `#FCECEF` | Açık rozet ve yumuşak buton zemini |
| `--accent` | `#C98A7A` | Rose-gold çerçeve, ayraç ve dekoratif vurgu |
| `--accent-soft` | `#F8E5E1` | Sıcak vurgu kutuları |
| `--ink` | `#241715` | Ana koyu espresso metin |
| `--muted` | `#735B57` | İkincil açıklama metni |
| `--border` | `#EEDAD7` | İnce kart ve form sınır çizgileri |

> Eski bordo tonu (`#6B1D3A`) artık kullanılmaz.

## 4. Tipografi
- **Başlık / Slogan / Kurumsal Kartlar:** `Georgia`, `"Times New Roman"`, serif (Slogan daima italik: *Kendini özel hisset...*).
- **Arayüz / Gövde / Tablolar:** Sistem sans-serif (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`).
- **Türkçe karakter desteği:** Canvas ve PDF/baskı çıktılarında Türkçe karakterler (`ğ, ü, ş, ı, İ, ö, ç`) eksiksiz test edilir.

## 5. Ses Tonu ve İletişim Kuralları
- **Ton:** Zarif, sıcak, güven verici, özenli ve mahremiyete saygılı.
- **Kaçınılan dil:** Ucuz/bağıran kampanya dili, yapay zeka klişeleri, gereksiz büyük harf spam'i, `"elden teslim"` veya `"Tek Beden"` ifadeleri.
- **İmza:** Müşteri takip mesajları, teşekkür kartları ve Story kartlarında *"Kendini özel hisset..."* imzası yer alır.

## 6. Görsel & Fotoğraf Standardı
- Ürün fotoğraflarında kumaş dokusu, renk ve kalıp **%100 referans fotoğrafa kilitlenir**. Mat pamuk/penye/viskon/dantel ürünlere yapay saten/ipek parlaklığı eklenmez.
- Stüdyo promptları için `asmin-commerce-visuals` eklentisi, kurumsal kimlik ve metin için `asmin-brand-identity` eklentisi birlikte kullanılır.

## 7. Basılı & Sosyal Kart Ölçüleri
- **Kargo Etiketi + Teşekkür Kartı (A4/A5):** Tek sayfada üstte `%100 GİZLİ PAKET • TEKSTİL` etiketi, altta kesilebilir *"Kendini özel hisset..."* teşekkür ve bakım kartı (`30°C Hassas Yıkama • Ağartıcı Kullanmayın • Sererek Kurutun`).
- **Termal Kargo Etiketi:** `100mm × 150mm` tek renk/yüksek kontrast baskı uyumlu.
- **Instagram Story Kartı:** `1080×1920` (9:16), resmi logo + ürün + fiyat + küçükten büyüğe sıralı bedenler + slogan.
- **Instagram Carousel:** `1080×1350` (4:5), 3 slayt (Vitrin • Fiyat/Beden • Güven Kartı).
- **Aylık Kâr / Ortaklık Raporu:** A4 dikey, resmi logo + dönem cirosu, gider, net kâr, %50/%50 ortak payı, kanal bakiyeleri ve hareket tablosu.
