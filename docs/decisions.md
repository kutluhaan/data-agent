# Karar kaydı

Bu projede alınan ve gerekçesi koddan okunamayan kararlar. Yeni karar en üste eklenir.

---

## K-15 — Check düğümü tek kurala indi: hep-null kolon

**Karar:** Check düğümü sadece "bir kolon bütün satırlarda NULL mu" diye bakar.
Boş sonuç, `expects` uyuşmazlığı ve negatif ölçü kuralları kaldırıldı.

**Gerekçe:** Hep-null kolon yanlış join'i ele verir ve yanlış alarm üretmez.
Diğerleri üretir: bu veride boş sonuç da negatif ciro da meşru olabilir, ve
`expects` aynı modelin kendi tahmini olduğu için hatalar ilişkilidir.

---

## K-14 — Model hatasında 2 tekrar, sonra koşu batar

**Karar:** vLLM 500 döndürürse, zaman aşımı olursa veya geçersiz JSON üretirse
kısa beklemeyle 2 kez tekrar denenir. Üçü de başarısızsa koşu "model hatası"
diye işaretlenir.

**Gerekçe:** Geçici bir ağ hatası 600 koşuluk eval'de delik açmamalı. Ama model
gerçekten bozuksa sonsuza kadar beklenmemeli.

**Sonucu:** Model hatası ajanın doğruluk hatası sayılmaz, ayrı raporlanır.

---

## K-13 — Kullanıcı ağır sorguyu reddederse koşu durur

**Karar:** Kullanıcı onay kutusunda "hayır" derse ajan sorguyu kendiliğinden
daraltmaz. Koşu biter, ekranda tahmin bilgisi kalır, karar kullanıcınındır.

**Sonucu — mevcut kodda hata var:** `Declined` şu an `QueryFailed`'den türüyor.
Öyle kalırsa onarım döngüsü devreye girer ve model sorguyu daraltır; bu kararın
tam tersidir. `Declined` da `DatabaseUnavailable` gibi döngünün dışına çıkmalı.

`TooLarge` (1 GB üstü otomatik ret) ise onarılabilir kalır: orada kullanıcı
yoktur ve mesaj zaten modele "daralt ve tekrar sor" der.

---

## K-12 — Halisinasyon kalkanı kaldırıldı

**Karar:** `widgets.py:headline_cites_result` silinir. Model ne yazarsa o gösterilir.

**Neydi:** Cevap cümlesindeki sayıların sonuç tablosunda gerçekten bulunup
bulunmadığını kontrol eden fonksiyon. Yüzde 1 tolerans, yuvarlama serbest,
yıllar sayılmaz. 8/8 test geçiyordu.

**Gerekçe:** Daha az kod, daha az karmaşıklık. Kalkan zaten durdurmuyordu,
sadece uyarı düşürüyordu.

**Riski açıkça:** Emin bir cümlede yanlış sayı kullanıcıya gidebilir.
Bu bilerek kabul edildi.

---

## K-11 — Eval'de her soru 3 kez koşar, çoğunluk alınır

**Karar:** 50 soru x 4 sürüm x 3 tekrar = 600 koşu, yaklaşık 40 dakika.

**Gerekçe:** "Aynı soruya hep aynı cevabı veriyor mu" ölçülebilir hale gelir.
Tek seferlik şans elenir; doğruluk üçün çoğunluğundan alınır.

---

## K-10 — Takip sorusu için son 5 tur taşınır

**Karar:** Dashboard modunda son 5 tur context'e girer. Tur başına sadece
`{soru, sql, cevap cümlesi}` saklanır — sonuç satırları saklanmaz.

**Gerekçe:** Uzun bir analiz zincirinde kullanıcı geriye referans verebilsin.
Yaklaşık 500 token ek yük.

**Değişmeyen:** Eval modunda geçmiş boş kalır (bkz. K-05), yoksa ölçüm soru
sırasına bağlı hale gelir.

---

## K-09 — 4 ve daha fazla kolonlu sonuç tek panelde kalır

**Karar:** Sadece ilk ölçü çizilir. Kalan kolonlar panelin altında metin olarak
yazılır: "Ülke: United Kingdom · Sipariş: 153".

**Gerekçe:** Tablo widget'ı kaldırıldı; çoklu panele bölmek ise panel mantığını
gereksiz karmaşıklaştırıyordu. Hiçbir veri kaybolmaz, sadece ikinci ölçü grafik
olmaz.

---

## K-08 — Model sonucun kendisini görür, Python özeti değil

**Karar:** Cevap cümlesini yazan model şunları görür: toplam satır sayısı, kolon
adları, ve ana ölçüye göre **sıralanmış ilk 10 satır**. Python tarafında ek
toplama, ortalama veya min-max hesaplanmaz.

**Gerekçe:** SQL zaten bir hesap yaptı. Onun üstüne Python'da ikinci bir hesap
koymak hem gereksiz hem yanlış olabilir — sorgu grup başına AVG döndürüyorsa
onların toplamını almak anlamsızdır.

**Çözdüğü sorun:** Model şimdiye kadar sonucun ilk 12 satırını görüyordu.
Sıralamasız bir sonuçta "en çok satan X" demesi yanlış olurdu, çünkü X sadece
ilk 12 satırın içindeki en büyüktü. Sıralama bunu düzeltir.

## K-07 — Adımların SSE'ye akışı: `asyncio.Queue`

**Karar:** LangGraph'ın `astream()` API'si yerine kendi kuyruğumuz.

**Gerekçe:** `astream(stream_mode="updates")` ancak düğüm bittiğinde state farkı verir.
Onarım döngüsünde "deneme 1/2" gibi *düğüm içi* ilerleme akıtılamaz; çoklu panelde de
her panel bitince anında akıtmak mümkün olmaz.

**Sonuçları:**
- Kuyruk düğümlere `RunnableConfig` üzerinden geçer: `config["configurable"]["events"]`.
  Global veya contextvar değil — test ederken sahte kuyruk verilebilsin.
- Graf bir `asyncio.Task`'ta koşar, API kuyruğu drain edip SSE'ye döker.
- `finally` bloğunda sentinel atılır; hata durumunda SSE asılı kalmaz.

---

## K-06 — Cevaplanamaz soru ayrı terminal dal olur (`NoAnswer`)

**Karar:** Veri soruyu cevaplayamıyorsa düğüm 1 durur, SQL yazılmaz, neden açıklanır.
Belirsiz soru (`clarify`) ile aynı kovaya atılmaz.

**Gerekçe:** İkisi farklı hata tipi. "Hangi anlamda sordun" ile "bu veride bu bilgi yok"
ayrı şeyler ve eval'de ayrı ölçülmeli. Somut örnek: *"Average days between a sale and
its return"* — bu veride iade satırı orijinal satış satırına bağlanmıyor, hesaplanamaz.

**Sonuçları:**
- Widget sözlüğüne yeni tip: `{"widget": "no_answer", "reason": "..."}`.
- `backend/eval/questions.yaml` soru başına `answerable: true|false` taşır. Q29 → `false`.
- Eval'de ajanın NoAnswer demesi **PASS**, uydurması **FAIL**. Böylece "uydurmama"
  ölçülebilir bir sayı olur.

---

## K-05 — Takip sorusu desteklenir, ama eval'de kapalı

**Karar:** Dashboard modunda son N tur context'e girer. Eval modunda `history=[]`.

**Gerekçe:** Doğal sohbet için gerekli ("peki ya 2011?"). Ama geçmiş taşınırsa soru
sırası sonucu etkiler ve ölçüm tekrarlanamaz hale gelir.

**Sonuçları:**
- Tur başına sadece `{question, sql, headline}` saklanır — sonuç satırları değil,
  yoksa token patlar.
- Prompt sıralaması cache'i korumak için: `[sistem + şema kartı + glossary]`
  ← `cache_control` breakpoint → `[history]` `[soru]`. Sabit büyük kısım cache'ten okunur.
- N henüz kesinleşmedi (3 öneriliyor).

---

## K-04 — Pano her soruda sıfırdan kurulur, insight tek cümle + varsayımla sınırlı

**Karar:** Widget biriktirme yok; her soru panoyu yeniden kurar (1 ana + en fazla 3
destekleyici panel). Ajan cevabın yanına sorulmayan gözlem eklemez.

**Gerekçe:** Biriken pano, hangi widget'ın hangi soruya ait olduğunu bulanıklaştırıyor.
Proaktif gözlem ise ("bu arada cumartesi cirosu sıfır") her biri ayrı SQL ile
doğrulanmadıkça halisinasyon üretir — doğrulama maliyeti faydasından büyük.

**Sonuçları:** Insight = `headline` + `assumption`, ikisi de sonuç tablosundan türetilir.
`headline`'daki sayının tabloda gerçekten bulunduğu kodla kontrol edilir.

---

## K-03 — Model: `claude-sonnet-5`

**Karar:** Opus 5 yerine Sonnet 5 ($2/$10 per 1M token).

**Gerekçe:** Eval sayfasında "cost per correct answer" metriği var; model seçimi bu
projede bir ürün kararı. Sonnet 5 çoğu text-to-SQL sorgusunda yeterli.

**Dikkat — bu modelde kaldırılmış parametreler (SDK `anthropic 2.25.0` üzerinde doğrulandı):**
`temperature`, `top_p`, `top_k` → **400**. `budget_tokens` → **400**.
Text-to-SQL kodlarının neredeyse tamamı `temperature=0` yazar; burada determinizm
`output_config: {"effort": ...}` ile ayarlanır.

---

## K-02 — Backend: Python + LangGraph + FastAPI

**Karar:** Next.js API route'ları yerine ayrı Python servisi (uvicorn :8000),
Next tarafında `/api/agent/* → :8000` rewrite ile proxy.

**Gerekçe:** LangGraph'ın koşullu kenar ve checkpoint yapısı altı düğümlü grafa ve
onarım döngüsüne doğrudan oturuyor. Eval harness'ı Python'da yazmak çok daha rahat.
`/pipeline` sayfasındaki LangGraph/FastAPI rozetleri de bu seçimle tutarlı hale geliyor.

**Bedeli:** İkinci bir süreç ve deploy adımı.

---

## K-01 — Veri seti: TPC-DS yerine Online Retail II

**Karar:** Sentetik TPC-DS üretimi durduruldu (24 tablodan 11'i, 429 MB üretilmişti),
yerine gerçek veri kullanıldı: **UCI Online Retail II** — bir Birleşik Krallık online
hediyelik eşya perakendecisinin 1 Aralık 2009 – 9 Aralık 2011 arası bütün fatura satırları.

**Gerekçe:** TPC-DS bir üreteç; ürettiği sayılar anlamsız, dolayısıyla panodaki
"içgörü" cümleleri gürültüden ibaret olurdu. Gerçek veride ajan gerçekten karar vermek
zorunda: "iptal faturalarını ciroya katayım mı", "müşteri kimliği olmayan %23'ü dahil
edeyim mi". Bu da "Asks When Unclear" metriğini anlamlı kılıyor.

**Elenen alternatifler:**

| Aday | Neden elendi |
|---|---|
| Olist (Brezilya e-ticaret) | Kaggle auth gerekti (API 404 döndü) |
| Instacart | **Fiyat kolonu yok** — ciro hesaplanamıyor |
| Dunnhumby Complete Journey | Kayıt gerektiriyor; iade yok |
| M5 / Favorita / Rossmann | Forecasting formatı (store-item-date-units), ambar değil |
| UCI Online Retail II | **Seçildi** — tek düz tablo ama gerçek; 5 tabloluk yıldız şemaya normalize edildi |

**Bedeli:** 24 tablo → 5, üç satış kanalı → tek kanal, stok ve promosyon tabloları gitti.
Ajanın "doğru tabloyu bulma" işi kolaylaştı; bu yüzden ablation merdiveninden
`table_search` çıkarılıp yerine `glossary` kondu (bkz. `docs/architecture.md`).

**Not:** Ham veri `data/` altında ve `.gitignore`'da. `backend/etl/build_star.py`
ham xlsx'ten yıldız şemayı baştan üretir, uydurma kolon yoktur.
