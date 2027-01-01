import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ZAPIER_WEBHOOK_PATH_RE = /^\/hooks\/catch\/\d+\/[A-Za-z0-9_-]+\/?$/;

function normalizeMimeType(raw: unknown): string {
  const m = String(raw || "").trim().toLowerCase();
  return ALLOWED_MIME_TYPES.has(m) ? m : "image/jpeg";
}

function isAllowedZapierWebhook(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    return (
      u.protocol === "https:" &&
      u.hostname === "hooks.zapier.com" &&
      u.port === "" &&
      u.username === "" &&
      u.password === "" &&
      ZAPIER_WEBHOOK_PATH_RE.test(u.pathname)
    );
  } catch {
    return false;
  }
}

function csvSafeCell(input: unknown, maxLen: number): string {
  let s = String(input ?? "").replace(/\r?\n/g, " ").trim().slice(0, maxLen);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin &&
    (origin === "https://bozkurtalpab-stack.github.io" ||
      ALLOWED_LOCAL_ORIGIN_RE.test(origin))
      ? origin
      : "https://bozkurtalpab-stack.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResp(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function sanitizeBrandText(input: unknown): string {
  let s = String(input ?? "");
  s = s.replace(/victoria(?:'|’)?s?\s*secret/gi, "Asmin Butik");
  s = s.replace(/\bvictoria\b/gi, "Asmin Butik");
  s = s.replace(/izmir\s*i[cç]i\s*elden\s*[tl]eslim/gi, "");
  s = s.replace(/izmiricielden[tl]eslim/gi, "");
  s = s.replace(/elden\s*[tl]eslim/gi, "");
  s = s.replace(/elden[tl]eslim/gi, "");
  s = s.replace(/\s{2,}/g, " ").replace(/\s+([.,;!?])/g, "$1").trim();
  return s;
}

function scrubPiiText(input: unknown): string {
  let s = sanitizeBrandText(input);
  s = s.replace(/(?:\+?90|0090|0)?\s*5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g, "[TEL]");
  s = s.replace(/\bTR\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, "[IBAN]");
  return s.trim();
}

function sanitizeHashtags(input: unknown): string {
  let raw = String(input ?? "");
  raw = raw.replace(
    /#(?:victoria[a-z0-9_]*|izmir[a-zçğıöşü0-9_-]*elden[a-zçğıöşü0-9_-]*|elden[_-]?[tl]eslim[a-zçğıöşü0-9_-]*)/gi,
    ""
  );
  raw = sanitizeBrandText(raw);
  const tags = raw
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.startsWith("#") && t.length > 2);
  const seen = new Set<string>();
  const uniq: string[] = [];
  for (const t of tags) {
    const k = t.toLocaleLowerCase("tr-TR");
    if (!seen.has(k)) {
      seen.add(k);
      uniq.push(t);
    }
  }
  if (!seen.has("#asminlingerie")) {
    uniq.unshift("#asminlingerie");
  }
  return uniq.slice(0, 12).join(" ");
}

function sanitizeStringArray(arr: unknown, limit = 8): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => sanitizeBrandText(x))
    .filter((x) => x.length > 0)
    .slice(0, limit);
}

function stripJsonFences(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return s;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
}

function buildImagePrompt(category: string, style: string, customNote: string, fabric = "auto_lock"): string {
  const catMap: Record<string, string> = {
    fantezi: "delicate lace boutique garment",
    sutyen: "structured bra and matching brief lingerie set",
    kadin_pijama: "women pajama loungewear set",
    cocuk_pijama: "children printed pajama set",
    pijama: "pajama loungewear set",
    setler: "coordinated multi-piece boutique homewear set",
    kulot: "cotton/lace brief set",
    mayokini: "women swimwear monokini garment",
    kutu: "minimalist kraft gift box packaging",
  };
  const safeStyle = style === "editoryal_manken" && category !== "kulot" ? "manken" : style;
  const styleMap: Record<string, string> = {
    manken:
      "Displayed neatly on a matte beige fabric dress form mannequin (no human model, no skin). Minimalist warm ivory plaster studio backdrop, soft diffused north-facing window daylight from camera left, zero harsh flash glare, subtle natural shadows, shot on 50mm lens f/4, tack-sharp textile texture, editorial boutique aesthetic.",
    flatlay:
      "Overhead editorial flatlay product photography styled neatly on soft cream textured linen fabric with minimal category-appropriate props. Pure top-down angle, soft diffused morning window light, zero harsh flash reflections, calm neutral ivory palette.",
    kutu:
      "Boutique ready-to-gift presentation nestled neatly inside an open minimalist kraft gift box lined with crisp ivory tissue paper and subtle kraft crinkle filler, warm beige wooden table, soft diffused daylight, delicate matte cotton grosgrain ribbon accent, luxury gift unboxing mood.",
    oda:
      "Authentic sunlit boutique interior apparel photo displayed on a matte beige torso form or slim wooden hanger in front of softly blurred sheer cream curtains, shallow depth of field f/2.8, gentle natural daylight, calm warm neutral palette, realistic unretouched matte fabric look, zero neon or excessive gloss.",
    aski:
      "Displayed neatly on a minimalist natural oak wooden boutique hanger suspended against a soft matte cream linen/plaster wall with gentle diffused morning window daylight from camera left, authentic natural drape, zero harsh flash glare, shot on 50mm lens f/4, tack-sharp textile texture, calm boutique editorial mood.",
    editoryal_manken:
      "Tasteful headless cropped lower-body editorial fashion studio framing (waist-to-upper-thigh crop only, strictly zero face, zero explicit posing, refined commercial hosiery/brief lookbook framing) on a minimalist warm ivory studio background, soft diffused daylight, natural matte cotton/lace textile realism, 50mm f/4, zero harsh gloss.",
  };

  const catText = catMap[category] || "boutique apparel item";
  const styleText = styleMap[safeStyle] || styleMap.manken;
  const fabricLock =
    fabric === "saten"
      ? "Preserve authentic soft diffused woven luster from the reference photo without harsh plastic glare."
      : "Strictly preserve the exact matte/woven textile finish from the uploaded photo; do NOT add artificial sheen, silk effect, or plastic gloss.";
  const cleanNote = customNote ? ` Additional art direction: ${customNote.slice(0, 240)}.` : "";
  const ending =
    safeStyle === "editoryal_manken"
      ? "Vertical 4:5 portrait framing, headless cropped editorial framing, tasteful commercial catalog aesthetic, no text, no price tags, no watermark."
      : "Vertical 4:5 portrait framing, no human skin or faces, no text, no price tags, no watermark.";

  return (
    `Commercial apparel catalog photography preserving the exact ${catText} design, lace pattern, ` +
    `buttons, trims, color, and fabric weave from the uploaded photo unchanged. ${fabricLock} ${styleText}` +
    `${cleanNote} ${ending}`
  );
}

async function callGeminiJson(
  apiKey: string,
  parts: Array<Record<string, unknown>>
): Promise<
  | { ok: true; data: Record<string, unknown>; modelUsed: string; rawText: string }
  | { ok: false; status: number; error: string }
> {
  const textModels = ["gemini-3.5-flash-lite", "gemini-helium"];
  let lastStatus = 502;
  let lastErr = "Metin servisi yanıt vermedi.";
  let saw429 = false;

  for (const model of textModels) {
    const gUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    try {
      const gRes = await fetchWithTimeout(
        gUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        },
        25000
      );
      if (!gRes.ok) {
        if (gRes.status === 429) saw429 = true;
        lastStatus = gRes.status;
        lastErr = `Model ${model} HTTP ${gRes.status}`;
        continue;
      }
      const data = await gRes.json();
      const rawText = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || "");
      const cleaned = stripJsonFences(rawText);
      let parsed: Record<string, unknown> = {};
      try {
        const tmp = JSON.parse(cleaned);
        if (tmp && typeof tmp === "object" && !Array.isArray(tmp)) {
          parsed = tmp as Record<string, unknown>;
        }
      } catch {
        parsed = { rawFallback: cleaned };
      }
      return { ok: true, data: parsed, modelUsed: model, rawText: cleaned };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : "Ağ hatası";
    }
  }

  return { ok: false, status: saw429 ? 429 : lastStatus, error: lastErr };
}

function roundTo50(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.ceil(n / 50) * 50;
}

const VALID_CATEGORIES = new Set([
  "Fantezi",
  "Sütyen Takımları",
  "Kadın Pijama",
  "Çocuk Pijama",
  "Setler",
  "Külot",
  "Mayokini",
]);

const VALID_PACK = new Set(["buyuk_kutu", "kucuk_kutu", "opak_poset"]);
const VALID_SCENES = new Set(["manken", "flatlay", "kutu", "oda"]);
const VALID_LOGOS = new Set(["koyu", "acik", "rozet"]);
const VALID_SIZE_TYPES = new Set([
  "S-M-L-XL",
  "S-5XL",
  "S-M..XL-XXL",
  "XL-5XL",
  "75B-95B",
  "4-14 Yaş",
  "Standart",
  "XL-2XL-3XL",
  "4-12 Yaş",
  "S-M",
  "L-XL",
]);

function defaultSizeTypeForCategory(cat: string): string {
  if (cat === "Sütyen Takımları") return "75B-95B";
  if (cat === "Çocuk Pijama") return "4-14 Yaş";
  if (cat === "Külot") return "Standart";
  return "S-M-L-XL";
}

function mapStyleToScene(style: string): string {
  if (style === "aski") return "oda";
  if (style === "editoryal_manken") return "manken";
  return VALID_SCENES.has(style) ? style : "flatlay";
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResp(405, { error: "Yalnızca POST desteklenir." }, origin);
  }

  const authHeader = req.headers.get("authorization") || "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return jsonResp(401, { error: "Oturum doğrulaması gerekli." }, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResp(500, { error: "Supabase ortam yapılandırması eksik." }, origin);
  }

  const userRes = await fetchWithTimeout(
    `${supabaseUrl}/auth/v1/user`,
    { headers: { apikey: supabaseAnonKey, Authorization: authHeader } },
    8000
  );
  if (!userRes.ok) {
    return jsonResp(401, { error: "Geçersiz veya süresi dolmuş oturum." }, origin);
  }
  const userData = await userRes.json();
  const userId = userData?.id;
  if (!userId) {
    return jsonResp(401, { error: "Kullanıcı kimliği okunamadı." }, origin);
  }

  const roleRes = await fetchWithTimeout(
    `${supabaseUrl}/rest/v1/team_members?user_id=eq.${encodeURIComponent(userId)}&select=role`,
    { headers: { apikey: supabaseAnonKey, Authorization: authHeader } },
    8000
  );
  if (!roleRes.ok) {
    return jsonResp(403, { error: "Yetki doğrulaması başarısız." }, origin);
  }
  const roleRows = await roleRes.json();
  const role = Array.isArray(roleRows) && roleRows[0]?.role ? roleRows[0].role : "";
  if (role !== "admin" && role !== "viewer") {
    return jsonResp(403, { error: "Yetkisiz kullanıcı." }, origin);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResp(400, { error: "Geçersiz JSON gövdesi." }, origin);
  }

  const action = String(body.action || "");

  /* 0. NOTIFY ORDER (Zapier webhook relay — allowed for admin & viewer, no Gemini key needed) */
  if (action === "notify_order") {
    const cfgRes = await fetchWithTimeout(
      `${supabaseUrl}/rest/v1/app_settings?key=eq.config&select=value`,
      { headers: { apikey: supabaseAnonKey, Authorization: authHeader } },
      8000
    );
    if (!cfgRes.ok) {
      return jsonResp(502, { error: "Mağaza ayarları okunamadı." }, origin);
    }
    const cfgRows = await cfgRes.json();
    const cfg = Array.isArray(cfgRows) && cfgRows[0]?.value ? cfgRows[0].value : {};
    const webhookUrl = String(cfg?.zapierWebhookUrl || "").trim();

    if (!webhookUrl) {
      return jsonResp(200, { ok: true, skipped: true, reason: "Webhook URL tanımlı değil." }, origin);
    }
    if (!isAllowedZapierWebhook(webhookUrl)) {
      return jsonResp(400, { error: "Yalnızca geçerli https://hooks.zapier.com/hooks/catch/... adresleri desteklenir." }, origin);
    }

    const orderPayload = {
      event: csvSafeCell(body.event || "order_event", 40),
      orderId: csvSafeCell(body.orderId || "", 40),
      tarih: csvSafeCell(body.tarih || new Date().toISOString(), 40),
      musteri_ad: csvSafeCell(body.musteri_ad || "", 120),
      urun_ad: csvSafeCell(body.urun_ad || "", 160),
      beden: csvSafeCell(body.beden || "", 40),
      adet: Number(body.adet) || 0,
      satis_tutari: Number(body.satis_tutari) || 0,
      net_kar: Number(body.net_kar) || 0,
      kargo_turu: csvSafeCell(body.kargo_turu || "", 80),
      kargo_kod: csvSafeCell(body.kargo_kod || "", 80),
      durum: csvSafeCell(body.durum || "", 40),
      notlar: csvSafeCell(body.notlar || "", 300),
      actorRole: role,
      source: "asmin-lingerie-panel",
    };

    try {
      const zRes = await fetchWithTimeout(
        webhookUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderPayload),
          redirect: "error",
        },
        10000
      );
      return jsonResp(200, { ok: true, delivered: zRes.ok, status: zRes.status }, origin);
    } catch (e) {
      return jsonResp(502, { ok: false, error: e instanceof Error ? e.message : "Webhook bağlantı hatası" }, origin);
    }
  }

  /* All AI actions below are strictly admin-only */
  if (role !== "admin") {
    return jsonResp(403, { error: "Bu özellik yalnızca yönetici (Aslı) hesabına açıktır." }, origin);
  }

  const apiKey = (Deno.env.get("GEMINI_API_KEY") || "").trim();
  if (!apiKey) {
    return jsonResp(
      503,
      {
        code: "NO_KEY",
        error: "Gemini API anahtarı henüz Supabase gizli kasasına eklenmemiş.",
      },
      origin
    );
  }

  /* 1. CAPTION */
  if (action === "caption") {
    const productName = String(body.productName || "").slice(0, 120);
    const category = String(body.category || "").slice(0, 60);
    const price = String(body.price || "").slice(0, 40);
    const sizes = String(body.sizes || "").slice(0, 120);
    const extraNote = String(body.extraNote || "").slice(0, 300);
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);

    if (imageBase64 && imageBase64.length > 4_800_000) {
      return jsonResp(413, { error: "Fotoğraf boyutu çok büyük (maks ~3.5 MB)." }, origin);
    }

    const prompt = [
      "Sen İzmir Buca merkezli Asmin Lingerie (@asminlingerie) iç giyim ve ev giyim butiğinin deneyimli Türkçe sosyal medya & satış metni yazarısın.",
      "Kurallar:",
      "- Asla üçüncü taraf marka adı (ör. Victoria, Victoria's Secret vb.) yazma.",
      "- Şık, zarif, güven veren ve abartısız bir Türkçe butik dili kullan.",
      "- '%100 gizli paketleme (dışarıdan içeriği belli olmaz)' ve 'Türkiye geneli indirimli sabit kargo' güven unsurlarından doğal şekilde bahset (asla elden teslim yazma).",
      "- DM satış cevabı mutlaka müşteriye geri dönen kısa bir soru (beden/ayırma) ile bitsin.",
      `Ürün: ${productName || "Görseldeki ürün"}`,
      `Kategori: ${category || "Kadın giyim / iç giyim"}`,
      `Fiyat: ${price ? price + " TL" : "Belirtilmedi"}`,
      `Mevcut bedenler: ${sizes || "Stoktan sorunuz"}`,
      extraNote ? `Ek not: ${extraNote}` : "",
      'Sadece şu JSON şemasıyla yanıt ver: {"instagramCaption":"...","reelsHook":"...","dmReply":"...","hashtags":"#asminlingerie #gizlikargo #icgiyim #pijamatakimi ..."}',
    ]
      .filter(Boolean)
      .join("\n");

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });

    const r = await callGeminiJson(apiKey, parts);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Metin servisi yanıt vermedi: ${r.error}` },
        origin
      );
    }
    const parsed = r.data;
    return jsonResp(
      200,
      {
        instagramCaption: sanitizeBrandText(parsed.instagramCaption || parsed.rawFallback || ""),
        reelsHook: sanitizeBrandText(parsed.reelsHook || ""),
        dmReply: sanitizeBrandText(parsed.dmReply || ""),
        hashtags: sanitizeHashtags(parsed.hashtags || "#asminlingerie #gizlikargo #icgiyim #pijamatakimi"),
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 2. STUDIO DIRECTOR */
  if (action === "studio_director") {
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);
    const category = String(body.category || "fantezi").slice(0, 40);
    const reqStyle = String(body.style || "flatlay").slice(0, 40);
    const customNote = String(body.customNote || "").slice(0, 240);

    if (!imageBase64) {
      return jsonResp(400, { error: "Lütfen önce bir ürün fotoğrafı seçin." }, origin);
    }
    if (imageBase64.length > 5_200_000) {
      return jsonResp(413, { error: "Fotoğraf boyutu çok büyük (maks ~3.8 MB)." }, origin);
    }

    const prompt = [
      "Sen lüks bir iç giyim ve ev giyim butiğinin (Asmin Lingerie) fotoğraf sanat yönetmenisin.",
      "Ekteki ürün fotoğrafının ışığını, kontrastını, rengini ve kadrajını incele ve en şık 4:5 Instagram stüdyo kompozisyonu için sayısal ayar öner.",
      `Kategori: ${category}. Kullanıcının seçtiği sahne tercihi: ${reqStyle}.`,
      customNote ? `Kullanıcı notu: ${customNote}` : "",
      "Kurallar:",
      "- scene değeri kullanıcı tercihi uygunsa onu koru, değilse şu 4'ünden en uygununu seç: 'manken', 'flatlay', 'kutu', 'oda'.",
      "- brightness: 0.94 ile 1.16 arası (hafif aydınlık/doğal ton öner).",
      "- contrast: 0.94 ile 1.16 arası.",
      "- saturate: 0.92 ile 1.18 arası.",
      "- warmth: 0.00 ile 0.14 arası (sıcak krem sepia dokunuşu).",
      "- scale: 0.72 ile 0.86 arası.",
      "- shadowOpacity: 0.16 ile 0.32 arası.",
      "- recommendedLogo: açık zemin için 'koyu', koyu zemin için 'acik', köşe vurgu için 'rozet'.",
      "- tipTr: Maksimum 130 karakterlik, pratik, nazik Türkçe fotoğraf/ışık iyileştirme notu (üçüncü taraf marka adı yazma).",
      'Sadece şu JSON ile yanıt ver: {"scene":"flatlay","brightness":1.05,"contrast":1.04,"saturate":1.05,"warmth":0.06,"scale":0.80,"shadowOpacity":0.24,"recommendedLogo":"koyu","tipTr":"..."}',
    ]
      .filter(Boolean)
      .join("\n");

    const r = await callGeminiJson(apiKey, [
      { text: prompt },
      { inlineData: { mimeType, data: imageBase64 } },
    ]);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Stüdyo analizi yapılamadı: ${r.error}` },
        origin
      );
    }

    const d = r.data;
    const rawScene = String(d.scene || reqStyle);
    const scene = VALID_SCENES.has(rawScene) ? rawScene : mapStyleToScene(reqStyle);
    const rawLogo = String(d.recommendedLogo || "koyu");
    const recommendedLogo = VALID_LOGOS.has(rawLogo) ? rawLogo : "koyu";

    return jsonResp(
      200,
      {
        scene,
        brightness: clampNum(d.brightness, 0.94, 1.16, 1.05),
        contrast: clampNum(d.contrast, 0.94, 1.16, 1.03),
        saturate: clampNum(d.saturate, 0.92, 1.18, 1.05),
        warmth: clampNum(d.warmth, 0, 0.15, 0.05),
        scale: clampNum(d.scale, 0.68, 0.88, 0.80),
        shadowOpacity: clampNum(d.shadowOpacity, 0.14, 0.36, 0.24),
        recommendedLogo,
        tipTr: sanitizeBrandText(d.tipTr || "Gün ışığı tonu ve lüks zemin uyumu uygulandı.").slice(0, 140),
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 2B. CRAFT PROMPT (0 TL Gemini Vision -> External Gemini image generation prompt) */
  if (action === "craft_prompt") {
    const category = String(body.category || "fantezi").slice(0, 40);
    const rawStyle = String(body.style || "manken").slice(0, 40);
    const style = rawStyle === "editoryal_manken" && category !== "kulot" ? "manken" : rawStyle;
    const productName = String(body.productName || "").slice(0, 120);
    const customNote = String(body.customNote || "").slice(0, 300);
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);

    if (imageBase64 && imageBase64.length > 5_200_000) {
      return jsonResp(413, { error: "Fotoğraf boyutu çok büyük (maks ~3.8 MB)." }, origin);
    }

    const styleDescMap: Record<string, string> = {
      manken: "Cansız bej kumaş terzi mankeninde (insan/cilt/yüz yok), sıcak krem sıva arka plan, yumuşak doğal pencere ışığı.",
      flatlay: "Tam tepeden editoryal flatlay, kırışıksız ekru keten zemin, minimalist parfüm şişesi/kuru çiçek gibi sade aksesuarlar, doğal gün ışığı.",
      kutu: "Açık kraft hediye kutusu içinde beyaz pelur ve kırpık kağıt ile hazır lüks hediye sunumu, yumuşak yan gün ışığı.",
      oda: "Aydınlık butik odası arka planı, hafif bulanık tül perde, bej terzi mankeni veya ahşap askı, yumuşak gün ışığı.",
      aski: "Minimalist doğal ahşap butik askıda, düz açık krem sıva/keten duvar önünde doğal dökümlü görünüm, yumuşak sabah ışığı.",
      editoryal_manken: "Yalnızca alt giyim / külot kategorisi için: belden üst uyluğa kırpılmış yüzsüz editoryal ticari katalog kadrajı (kesinlikle yüz yok, kışkırtıcı poz yok, sade ve zarif ticari lookbook dili, en düşük güvenlik filtresi riski).",
    };

    const styleRule = style === "editoryal_manken"
      ? "Seçilen stil 'editoryal_manken' (SADECE alt giyim/külot): bel-kalça arası yüzsüz, ölçülü ve sade ticari katalog kadrajı tarif et; asla yüz, cinsellik veya aşırı açık poz tarif etme."
      : "KESİNLİKLE insan manken, insan cildi veya yüz tarif etme. Yalnızca cansız manken/askı/flatlay/kutu/butik ortamı tarif et.";

    const prompt = [
      "Sen Asmin Lingerie (@asminlingerie) için uzman bir moda fotoğrafçılığı ve Gemini görsel üretim prompt mühendisisin.",
      imageBase64
        ? "Ekteki ürün fotoğrafını dikkatlice incele: ürünün GERÇEK rengini, dantel/kumaş dokusunu, askı, biye, düğme, desen ve kesim detaylarını prompt içine doğrudan yansıt ki harici Gemini görseli ürünü birebir koruyarak üretsin."
        : "Verilen kategori, ürün adı ve stile göre yüksek kaliteli, ürün sadakatini koruyan bir görsel üretim promptu hazırla.",
      `Kategori: ${category}`,
      `Çekim stili (${style}): ${styleDescMap[style] || styleDescMap.manken}`,
      productName ? `Ürün adı: ${productName}` : "",
      customNote ? `Kullanıcının ek isteği: ${customNote}` : "",
      "Kurallar:",
      `- ${styleRule}`,
      "- promptEn: Doğal, detaylı, profesyonel fotoğrafçılık terimleriyle (50mm f/4, diffused north-facing daylight, matte realistic textile, vertical 4:5, no text, no watermark) yazılmış İngilizce prompt. En düşük sansür riski ve en yüksek ürün sadakati.",
      "- promptTr: Aynı promptun net ve doğal Türkçe sürümü.",
      "- shootingTip: Maksimum 140 karakterlik pratik çekim / ışık / yükleme ipucu (Türkçe).",
      `- safetyNote: ${style === "editoryal_manken" ? "Gemini güvenlik filtresine takılırsa Cansız Manken veya Flatlay stiline geçilmesi gerektiğini belirten kısa uyarı." : "Boş bırakabilir veya gerekiyorsa kısa bir telif/güvenlik notu yaz."}`,
      "- Asla üçüncü taraf marka adı (Victoria, Victoria's Secret vb.), fiyat etiketi, filigran veya yazı ekleme.",
      'Sadece şu JSON şemasıyla yanıt ver: {"promptEn":"...","promptTr":"...","shootingTip":"...","safetyNote":"..."}',
    ]
      .filter(Boolean)
      .join("\n");

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });

    const r = await callGeminiJson(apiKey, parts);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Özel prompt üretilemedi: ${r.error}` },
        origin
      );
    }

    const d = r.data;
    return jsonResp(
      200,
      {
        promptEn: sanitizeBrandText(d.promptEn || d.rawFallback || ""),
        promptTr: sanitizeBrandText(d.promptTr || ""),
        shootingTip: sanitizeBrandText(d.shootingTip || "").slice(0, 180),
        safetyNote: sanitizeBrandText(d.safetyNote || (style === "editoryal_manken" ? "Gemini güvenlik filtresine takılırsa Cansız Manken veya Lüks Editorial Flatlay stiline geçin." : "")).slice(0, 200),
        styleApplied: style,
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 3. PARSE RECEIPT */
  if (action === "parse_receipt") {
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);
    const extraNote = String(body.extraNote || "").slice(0, 300);
    const customCatsRaw = Array.isArray(body.categories) ? body.categories : [];
    const allowedCats = new Set<string>(VALID_CATEGORIES);
    for (const c of customCatsRaw.slice(0, 30)) {
      const cleaned = sanitizeBrandText(c).slice(0, 60);
      if (cleaned) allowedCats.add(cleaned);
    }
    const catListText = Array.from(allowedCats).map((c) => `'${c}'`).join(", ");

    if (!imageBase64) {
      return jsonResp(400, { error: "Lütfen bir toptancı fişi veya fatura fotoğrafı yükleyin." }, origin);
    }
    if (imageBase64.length > 5_200_000) {
      return jsonResp(413, { error: "Fiş fotoğrafı çok büyük (maks ~3.8 MB)." }, origin);
    }

    const prompt = [
      "Sen Türkiye'deki iç giyim ve pijama toptancı fişlerini (EGELİ termal fiş, el yazısı sipariş fişi/GürMat, fatura) hatasız okuyan bir veri çıkarıcısın.",
      "GÜVENLİK / KVKK KURALLARI:",
      "- Fiş üzerindeki kişi adlarını (alıcı/satıcı şahıs adı), telefon numaralarını ve adresleri ASLA çıktıya yazma.",
      "- Tescilli üçüncü taraf marka adlarını (özellikle Victoria, Victoria's Secret) cleanName içine yazma; yerine sade Türkçe ürün tanımı kullan.",
      "ÖNEMLİ KURALLAR:",
      "- Satırdaki Miktar (adet) ve Birim Fiyatı doğru oku. Eğer sadece Toplam Tutar okunabiliyorsa unitCost = toplam / adet olarak hesapla.",
      `- Kategori sadece şu değerlerden biri olmalı: ${catListText}.`,
      "- paketTipi: pijama/kalın set için 'buyuk_kutu', sütyen/fantezi/elbise için 'kucuk_kutu', külot/tanga için 'opak_poset'.",
      "- bedenTipi: fişteki ipucuna göre sadece şu değerlerden birini seç: 'S-M-L-XL', 'S-5XL', 'S-M..XL-XXL', 'XL-5XL', 'XL-2XL-3XL', '75B-95B', '4-14 Yaş', '4-12 Yaş', 'S-M', 'L-XL', 'Standart'. İpucu yoksa Sütyen Takımları -> '75B-95B', Çocuk Pijama -> '4-14 Yaş', Külot -> 'Standart', diğerleri -> 'S-M-L-XL'.",
      "- suggestedPrice: TL cinsinden 50 TL'nin katına yukarı yuvarla, en az max(unitCost * 2.1, unitCost + 150) olsun.",
      extraNote ? `Kullanıcı notu: ${extraNote}` : "",
      "Sadece şu JSON şemasıyla yanıt ver:",
      '{"supplier":"Toptancı/Mağaza adı (kişi adı değil)","receiptDate":"YYYY-AA-GG veya boş","totalAmount":0,"notes":"kısa not","items":[{"rawLine":"fişteki ürün satırı (kişi/tel olmadan)","cleanName":"temiz katalog adı","category":"Kadın Pijama","bedenTipi":"S-M-L-XL","quantity":1,"unitCost":0,"suggestedPrice":0,"paketTipi":"buyuk_kutu"}]}',
    ]
      .filter(Boolean)
      .join("\n");

    const r = await callGeminiJson(apiKey, [
      { text: prompt },
      { inlineData: { mimeType, data: imageBase64 } },
    ]);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Fiş okunamadı: ${r.error}` },
        origin
      );
    }

    const rawItems = Array.isArray(r.data.items) ? r.data.items : [];
    const items = rawItems.slice(0, 40).map((it) => {
      const obj = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
      const qty = Math.max(1, Math.round(Number(obj.quantity) || 1));
      const cost = Math.max(0, Math.round((Number(obj.unitCost) || 0) * 100) / 100);
      const minSuggested = roundTo50(Math.max(cost * 2.1, cost + 150));
      const modelSuggested = roundTo50(Number(obj.suggestedPrice) || 0);
      const cat = allowedCats.has(String(obj.category || "")) ? String(obj.category) : (Array.from(allowedCats)[0] || "Fantezi");
      const pack = VALID_PACK.has(String(obj.paketTipi || ""))
        ? String(obj.paketTipi)
        : (cat.includes("Pijama") ? "buyuk_kutu" : (cat === "Külot" ? "opak_poset" : "kucuk_kutu"));
      const rawSizeType = String(obj.bedenTipi || "");
      const sizeType = VALID_SIZE_TYPES.has(rawSizeType) ? rawSizeType : defaultSizeTypeForCategory(cat);
      return {
        rawLine: scrubPiiText(obj.rawLine || "").slice(0, 120),
        cleanName: scrubPiiText(obj.cleanName || obj.rawLine || "Yeni Ürün").slice(0, 100),
        category: cat,
        bedenTipi: sizeType,
        quantity: qty,
        unitCost: cost,
        suggestedPrice: Math.max(minSuggested, modelSuggested),
        paketTipi: pack,
      };
    });

    const computedTotal = items.reduce((s, x) => s + x.quantity * x.unitCost, 0);
    const totalAmount = Number(r.data.totalAmount) > 0 ? Math.round(Number(r.data.totalAmount) * 100) / 100 : Math.round(computedTotal * 100) / 100;

    return jsonResp(
      200,
      {
        supplier: scrubPiiText(r.data.supplier || "Toptancı").slice(0, 80),
        receiptDate: String(r.data.receiptDate || "").slice(0, 20),
        totalAmount,
        notes: scrubPiiText(r.data.notes || "").slice(0, 240),
        items,
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 4. DM REPLY */
  if (action === "dm_reply") {
    const customerMessage = String(body.customerMessage || "").slice(0, 1200);
    const tone = String(body.tone || "samimi");
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);
    const catalogRaw = body.catalogSummary;
    const catalogText = (typeof catalogRaw === "string" ? catalogRaw : JSON.stringify(catalogRaw || [])).slice(0, 8000);

    if (!customerMessage && !imageBase64) {
      return jsonResp(400, { error: "Lütfen müşteri mesajını yazın veya DM ekran görüntüsü yükleyin." }, origin);
    }
    if (imageBase64 && imageBase64.length > 4_800_000) {
      return jsonResp(413, { error: "Ekran görüntüsü çok büyük (maks ~3.5 MB)." }, origin);
    }

    const toneGuide: Record<string, string> = {
      samimi: "Sıcak, samimi, güler yüzlü ve güven veren bir butik sahibi dili kullan (az ve yerinde emoji).",
      kisa: "Kısa, net, hızlı okunur 2-3 cümlelik WhatsApp/DM dili kullan.",
      luks: "Zarif, özenli, premium butik dili kullan (minimum emoji, şık hitap).",
    };

    const prompt = [
      "Sen İzmir Buca merkezli Asmin Lingerie (@asminlingerie) için canlı stok bilinçli Instagram DM / WhatsApp satış asistanısın.",
      `Üslup: ${toneGuide[tone] || toneGuide.samimi}`,
      "Kurallar:",
      "- Fiyat ve beden bilgisini SADECE aşağıdaki güncel stok listesinden al; listede olmayan fiyat veya beden uydurma.",
      "- Eğer müşteri mesajı bir ekran görüntüsündeyse önce son soruyu/ilgiyi oku; kişisel isim/telefonu gereksiz tekrarlama.",
      "- Asla üçüncü taraf marka adı (Victoria, Victoria's Secret vb.) yazma.",
      "- '%100 gizli paketleme' ve 'Türkiye geneli indirimli sabit kargo' güven unsurlarından doğal şekilde bahset (asla elden teslim yazma).",
      "- primaryReply ve shortReply mutlaka nazik bir kapanış/beden/ayırma sorusu ile bitsin.",
      customerMessage ? `Müşteri mesajı: ${customerMessage}` : "Müşteri mesajı ekteki ekran görüntüsündedir.",
      `Güncel stokta olan ürünler (JSON): ${catalogText}`,
      'Sadece şu JSON şemasıyla yanıt ver: {"intent":"Fiyat/Beden/Kargo/Sipariş/Genel","matchedProducts":["KOD - Ürün Adı"],"primaryReply":"...","shortReply":"...","upsellTip":"..."}',
    ].join("\n");

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64) parts.push({ inlineData: { mimeType, data: imageBase64 } });

    const r = await callGeminiJson(apiKey, parts);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `DM cevabı üretilemedi: ${r.error}` },
        origin
      );
    }
    const p = r.data;
    return jsonResp(
      200,
      {
        intent: sanitizeBrandText(p.intent || "Genel").slice(0, 60),
        matchedProducts: sanitizeStringArray(p.matchedProducts, 5),
        primaryReply: sanitizeBrandText(p.primaryReply || p.rawFallback || ""),
        shortReply: sanitizeBrandText(p.shortReply || ""),
        upsellTip: sanitizeBrandText(p.upsellTip || ""),
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 4b. PARSE ORDER DM (admin only) — extract structured order draft from pasted DM / WhatsApp text */
  if (action === "parse_order_dm") {
    const rawText = String(body.text || "").trim();
    if (!rawText) {
      return jsonResp(400, { error: "Lütfen müşteriden gelen DM veya WhatsApp mesajını yapıştırın." }, origin);
    }
    if (rawText.length > 4000) {
      return jsonResp(413, { error: "Mesaj metni çok uzun (maks 4000 karakter)." }, origin);
    }

    const rawCatalog = Array.isArray(body.catalog) ? body.catalog : [];
    const safeCatalog = rawCatalog.slice(0, 200).map((item) => {
      const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      const rawSizes = obj.bedenler && typeof obj.bedenler === "object" ? obj.bedenler as Record<string, unknown> : {};
      const cleanSizes: Record<string, number> = {};
      for (const [k, v] of Object.entries(rawSizes).slice(0, 20)) {
        cleanSizes[String(k).slice(0, 24)] = Math.max(0, Math.round(Number(v) || 0));
      }
      return {
        id: String(obj.id || "").slice(0, 80),
        kod: String(obj.kod || "").slice(0, 40),
        ad: sanitizeBrandText(obj.ad || "").slice(0, 100),
        satis: Math.max(0, Number(obj.satis) || 0),
        bedenler: cleanSizes,
      };
    });

    const prompt = [
      "Sen Asmin Lingerie sipariş kayıt asistanısın. Aşağıda müşteriden gelen dağınık Instagram DM veya WhatsApp mesajı ve mağazanın stok kataloğu var.",
      "Görevin mesajdaki sipariş bilgilerini hatasız JSON olarak çıkarmaktır.",
      "KESİN KURALLAR:",
      "- urun_id alanını SADECE katalogdaki gerçek 'id' değerlerinden biriyle doldur. Emin değilsen '' bırak ve urun_tahmin alanına mesajdaki ürün tarifini yaz.",
      "- beden alanını eşleşen ürünün bedenler anahtarlarından biriyle normalize et (ör. 'tek beden' -> 'Standart', 'medium' -> 'M', '2xl' -> 'XXL'). Emin değilsen ''.",
      "- telefon alanını varsa Türkiye formatına normalize et: '05XX XXX XX XX'. Yoksa ''.",
      "- adet en az 1 tam sayı olsun.",
      "- Mesajda açıkça yazmayan adres veya fiyatı ASLA uydurma. Fiyat yazmıyorsa eşleşen ürünün satis * adet değerini hesaplayabilirsin; ürün de eşleşmediyse 0 yaz.",
      "- guven alanı: 'yuksek' (ürün + beden + isim net), 'orta' (bazı alanlar eksik veya tahmini), 'dusuk' (ürün eşleşmedi veya çok belirsiz).",
      "- Üçüncü taraf marka adı (Victoria vb.) yazma.",
      `Müşteri mesajı:\n${rawText}`,
      `Katalog (JSON - maliyet bilgisi içermez): ${JSON.stringify(safeCatalog).slice(0, 12000)}`,
      'Sadece şu JSON şemasıyla yanıt ver: {"musteri_ad":"","telefon":"","sehir_adres":"","urun_id":"","urun_tahmin":"","beden":"","adet":1,"satis_tutari":0,"kargo_notu":"","guven":"orta"}',
    ].join("\n");

    const r = await callGeminiJson(apiKey, [{ text: prompt }]);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Sipariş mesajı çözümlenemedi: ${r.error}` },
        origin
      );
    }

    const p = r.data;
    const validIds = new Set(safeCatalog.map((c) => c.id).filter(Boolean));
    const matchedId = validIds.has(String(p.urun_id || "")) ? String(p.urun_id) : "";
    const matchedProd = matchedId ? safeCatalog.find((c) => c.id === matchedId) : undefined;
    const adet = Math.max(1, Math.min(99, Math.round(Number(p.adet) || 1)));
    let satisTutari = Math.max(0, Math.round((Number(p.satis_tutari) || 0) * 100) / 100);
    if (satisTutari <= 0 && matchedProd && matchedProd.satis > 0) {
      satisTutari = Math.round(matchedProd.satis * adet * 100) / 100;
    }

    let rawTelDigits = String(p.telefon || "").replace(/\D+/g, "");
    if (rawTelDigits.length === 14 && rawTelDigits.startsWith("00905")) rawTelDigits = "0" + rawTelDigits.slice(4);
    else if (rawTelDigits.length === 12 && rawTelDigits.startsWith("905")) rawTelDigits = "0" + rawTelDigits.slice(2);
    else if (rawTelDigits.length === 10 && rawTelDigits.startsWith("5")) rawTelDigits = "0" + rawTelDigits;
    const formattedTel = (rawTelDigits.length === 11 && rawTelDigits.startsWith("05"))
      ? `${rawTelDigits.slice(0, 4)} ${rawTelDigits.slice(4, 7)} ${rawTelDigits.slice(7, 9)} ${rawTelDigits.slice(9, 11)}`
      : String(p.telefon || "").slice(0, 32);

    const rawBeden = String(p.beden || "").trim();
    const normBeden = /^tek\s*beden$/i.test(rawBeden.toLocaleLowerCase("tr-TR")) ? "Standart" : rawBeden.slice(0, 24);
    const guvenRaw = String(p.guven || "orta").toLowerCase();
    const guven = (guvenRaw === "yuksek" || guvenRaw === "dusuk") ? guvenRaw : "orta";

    return jsonResp(
      200,
      {
        musteri_ad: String(p.musteri_ad || "").trim().slice(0, 120),
        telefon: formattedTel,
        sehir_adres: String(p.sehir_adres || "").trim().slice(0, 400),
        urun_id: matchedId,
        urun_tahmin: sanitizeBrandText(p.urun_tahmin || "").slice(0, 120),
        beden: normBeden,
        adet,
        satis_tutari: satisTutari,
        kargo_notu: sanitizeBrandText(p.kargo_notu || "").slice(0, 200),
        guven,
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 5. WEEKLY BRIEF */
  if (action === "weekly_brief") {
    const metricsRaw = body.metrics;
    const metricsText = (typeof metricsRaw === "string" ? metricsRaw : JSON.stringify(metricsRaw || {})).slice(0, 8000);

    const prompt = [
      "Sen Asmin Lingerie (@asminlingerie, İzmir Buca, 2 ortaklı yeni iç giyim/pijama butiği) için pratik ve gerçekçi Türkçe iş koçusun.",
      "Kurallar:",
      "- Sadece verilen özet rakamlara dayanarak somut, uygulanabilir öneriler ver.",
      "- Genel geçer nasihat değil; nakit disiplini, stok eritme, kârlı fiyatlama ve Instagram Reels/DM dönüşümüne odaklan.",
      "- Asla üçüncü taraf marka adı (Victoria vb.) kullanma.",
      "- Müşteri verisi yoktur, isteme.",
      `Güncel işletme özeti (JSON): ${metricsText}`,
      'Sadece şu JSON şemasıyla yanıt ver: {"headline":"Tek cümle haftalık durum özeti","urgentActions":["..."],"stockToPush":["..."],"reelsIdeas":[{"title":"...","hook":"...","cta":"..."}],"cashAdvice":"..."}',
    ].join("\n");

    const r = await callGeminiJson(apiKey, [{ text: prompt }]);
    if (!r.ok) {
      return jsonResp(
        r.status === 429 ? 402 : 502,
        { code: r.status === 429 ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR", error: `Haftalık özet üretilemedi: ${r.error}` },
        origin
      );
    }
    const p = r.data;
    const reelsRaw = Array.isArray(p.reelsIdeas) ? p.reelsIdeas : [];
    const reelsIdeas = reelsRaw.slice(0, 4).map((x) => {
      const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return {
        title: sanitizeBrandText(o.title || "Reels Fikri"),
        hook: sanitizeBrandText(o.hook || ""),
        cta: sanitizeBrandText(o.cta || "DM'den beden sorabilirsiniz."),
      };
    });

    return jsonResp(
      200,
      {
        headline: sanitizeBrandText(p.headline || "Haftalık işletme özeti hazır."),
        urgentActions: sanitizeStringArray(p.urgentActions, 6),
        stockToPush: sanitizeStringArray(p.stockToPush, 6),
        reelsIdeas,
        cashAdvice: sanitizeBrandText(p.cashAdvice || ""),
        modelUsed: r.modelUsed,
      },
      origin
    );
  }

  /* 6. GENERATE IMAGE */
  if (action === "generate_image") {
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = normalizeMimeType(body.mimeType);
    const category = String(body.category || "fantezi").slice(0, 40);
    const style = String(body.style || "manken").slice(0, 40);
    const fabric = body.fabric === "saten" ? "saten" : "auto_lock";
    const customNote = String(body.customNote || "").slice(0, 240);

    if (!imageBase64) {
      return jsonResp(400, { error: "Lütfen önce bir ürün fotoğrafı seçin." }, origin);
    }
    if (imageBase64.length > 6_000_000) {
      return jsonResp(413, { error: "Fotoğraf boyutu çok büyük (maks ~4.5 MB)." }, origin);
    }

    const prompt = buildImagePrompt(category, style, customNote, fabric);
    const imgModels = ["gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1", "gemini-3-pro-image"];
    let quotaHitCount = 0;
    let safetyBlocked = false;
    let lastErr = "Görsel üretilemedi.";

    for (const model of imgModels) {
      const gUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      try {
        const gRes = await fetchWithTimeout(
          gUrl,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    { inlineData: { mimeType, data: imageBase64 } },
                  ],
                },
              ],
              generationConfig: { responseModalities: ["IMAGE"] },
            }),
          },
          45000
        );
        if (!gRes.ok) {
          if (gRes.status === 429) quotaHitCount++;
          lastErr = `Model ${model} HTTP ${gRes.status}`;
          continue;
        }
        const data = await gRes.json();
        const candidate = data?.candidates?.[0];
        const finish = String(candidate?.finishReason || "");
        const parts: Array<Record<string, unknown>> = candidate?.content?.parts || [];
        const imgPart = parts.find((p) => {
          const idata = p?.inlineData as { data?: string } | undefined;
          return idata && typeof idata.data === "string" && idata.data.length > 100;
        });

        if (imgPart) {
          const idata = imgPart.inlineData as { data: string; mimeType?: string };
          return jsonResp(
            200,
            {
              imageBase64: idata.data,
              mimeType: idata.mimeType || "image/png",
              modelUsed: model,
            },
            origin
          );
        }
        if (finish.includes("SAFETY") || finish.includes("PROHIBITED") || data?.promptFeedback?.blockReason) {
          safetyBlocked = true;
          break;
        }
      } catch (e) {
        lastErr = e instanceof Error ? e.message : "Ağ hatası";
      }
    }

    if (quotaHitCount > 0) {
      return jsonResp(
        402,
        {
          code: "QUOTA_EXCEEDED",
          fallbackAvailable: true,
          error: "Ücretsiz katmanda bulut görsel üretimi kapalı; 0 TL Gemini Vision + Lüks Sahne motoruna geçiliyor.",
        },
        origin
      );
    }

    if (safetyBlocked) {
      return jsonResp(
        422,
        {
          code: "SAFETY_BLOCK",
          error: "Görsel güvenlik filtresine takıldı. 'Lüks Editorial Flatlay' veya 'Hediye Kutusu (Unboxing)' stilini deneyin.",
        },
        origin
      );
    }

    return jsonResp(502, { code: "UPSTREAM_ERROR", error: `Görsel üretilemedi: ${lastErr}` }, origin);
  }

  return jsonResp(400, { error: "Geçersiz işlem türü." }, origin);
});
