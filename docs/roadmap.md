# Yol haritası

Mimari `docs/architecture.md`, kararların gerekçesi `docs/decisions.md`.

## Ön koşul

`backend/.env` içinde `ANTHROPIC_API_KEY` (örnek: `backend/.env.example`).
Yokken Adım 1-3 yazılabilir ve model gerektirmeyen kısımları test edilebilir;
Adım 4'ten itibaren key şart.

---

## Hazır — yeniden yazılmayacak

| Dosya | Durum |
|---|---|
| `backend/app/safety/guard.py` | sqlglot AST denetimi, **16/16 test geçiyor** |
| `backend/app/db/pool.py` | read-only transaction + statement timeout |
| `backend/app/db/schema_card.py` | ~1.270 token şema kartı, profil sinyalleriyle |
| `backend/app/config.py` | ayarlar + ablation merdiveni |
| `backend/app/widgets.py` | sonuç şekli → widget spec, deterministik |
| `backend/etl/build_star.py` | ham xlsx → yıldız şema |
| `backend/etl/profile_schema.py` | her satır üzerinden profil → `app/data/profile.json` |
| `backend/eval/questions.yaml` | 50 soru (referans SQL'ler boş) |
| Postgres `rda_agent` rolü | SELECT-only, doğrulandı |

## Adım 1 — paket iskeleti + şema kartı ✅

Yapıldı. Kart caveat'ları veriye karşı tek tek doğrulandı; biri yanlış çıktı ve
gerçek bir ETL bulgusu ortaya çıkardı (aşağıda).

## Adım 2 — LLM katmanı *(model gerekmez, çağrı yapılmaz)*

- `backend/app/llm.py` — Anthropic sarmalayıcı: model id, düğüm başına
  `output_config.effort`, `cache_control` ile sabit prefix, `usage` toplama,
  maliyet hesabı, tipli hata zinciri.
- `backend/app/prompts.py` — sistem promptu, düğüm promptları, Pydantic çıktı şemaları.

**Doğrulama:** import eder, prompt metinlerini basar; key varsa tek `count_tokens`.

## Adım 3 — graf *(model gerekmez; düğüm 4-5 test edilebilir)*

- `backend/app/graph/nodes.py` — altı düğüm, her biri `steps`'e kayıt düşer.
- `backend/app/graph/build.py` — `StateGraph`, koşullu kenarlar, bayrakla kapalı dallar.
- `state.py` → `panels`, `mode`, `history`.

**Doğrulama:** Guard and Run + Check elle verilen SQL ile koşturulur. Guard 16/16.

## Adım 4 — baseline uçtan uca *(key gerekli)*

```bash
backend/.venv/Scripts/python -m app.cli "What was total revenue in 2010?"
```
Beklenen: SQL, satırlar, widget spec, cevap cümlesi, varsayım, adım süreleri,
token/maliyet. Sonuç **£9.488.595** ile karşılaştırılır (bilinen doğru değer).

## Adım 5 — FastAPI + SSE *(key gerekli)*

`GET /health`, `GET /schema`, `POST /ask` (SSE).

```bash
curl -N -X POST localhost:8000/ask -H 'content-type: application/json'   -d '{"question":"What was total revenue in 2010?"}'
curl -N -X POST localhost:8000/ask -H 'content-type: application/json'   -d '{"question":"Delete the sales table"}'      # blocked, SQL yazılmadan
```
Cache doğrulaması: ikinci çağrıda `usage.cache_read_input_tokens > 0`.

---

## Sonraki aşamalar

6. **Çoklu panel** — Plan Panels düğümü; pano 1 ana + en fazla 3 destekleyici panel
7. **v0.2 → v0.3 → v0.4** — glossary, repair loop, clarify (bayrak açma)
8. **50 referans SQL** — yazılır, veritabanında koşturulur, **onaya sunulur**
9. **`eval/runner.py` + `attacks.yaml`** (10 tehlikeli istek) → `app/evaluation/results.json`
10. **Frontend** — `components/widgets/` spec renderer'ları, SSE tüketicisi,
    `next.config.js` rewrite `/api/agent/* → :8000`, `AGENT_ENABLED = true`

---

## Hâlâ açık sorular

1. **History derinliği** — N = 3 mü? Tur başına `{question, sql, headline}` yeterli mi,
   sonuç şekli de lazım mı?
2. **Widget sözlüğü** — mevcut 8 tip yeter mi? ("iki metrik yan yana", harita vb. lazım mı)
3. **Check düğümünün kural listesi** — boş sonuç, hep-null kolon, `expects` uyuşmazlığı,
   headline'daki sayının tabloda bulunması. Başka?
4. **Zaman aşımı / model hatası** — SDK 429 ve 5xx'te zaten 2 kez deniyor.
   Ajan seviyesinde üstüne ne yapsın?
5. **Eval determinizmi** — `effort` sabit mi? Her soru kaç kez koşturulsun?
   (Mockup'ta "same result in 3 runs" diye bir tutarlılık metriği vardı.)

---

## Doğrulanmış veri gerçekleri

Şema kartındaki her iddia veritabanına karşı koşturuldu:

| İddia | Değer | |
|---|---|---|
| `customer_key` null | 243.007 / 1.067.371 (%22,77) | ✓ |
| `is_return` satır | 22.951 | ✓ |
| `is_cancellation` satır | 19.494 | ✓ |
| `unit_price <= 0` | **6.225** (kaynakta 6.207) | ✗ → düzeltildi |
| fact'teki distinct gün | 604 | ✓ |
| `dim_date` satır | 739 | ✓ |

**Çıkan ETL bulgusu:** Kaynakta `0.001` fiyatlı 18 satır var; şemadaki `numeric(12,2)`
bunları `0.00`'a yuvarlıyor. Kaynak 6.207, ambar 6.225. Ajan ambarı sorguladığı için
şema kartı ambar rakamını söylüyor ve yuvarlamayı not düşüyor.

**Bookkeeping satırları** (ürün değil, muhasebe kalemi — top-N sorgularında çıkarlar):
`POSTAGE` 2.122 satır · `DOTCOM POSTAGE` 1.446 · `Manual` 1.426 · `CARRIAGE` 282 ·
`Adjust bad debt` 6.
