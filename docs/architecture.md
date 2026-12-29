# Ajan mimarisi

Doğal dil sorusunu alır, SQL yazar, salt-okunur çalıştırır, sonuçtan pano kurar ve
tek cümlelik cevap verir. **LangGraph + FastAPI + Python**, model `claude-sonnet-5`.

Kararların gerekçeleri `docs/decisions.md` içinde; sıradaki işler `docs/roadmap.md`.

---

## Graf

```
                    ┌── write_request ──────────────→ [Blocked]  ──→ END
                    │
[1 Understand] ─────┼── not answerable ─────────────→ [NoAnswer] ──→ END
                    │
                    ├── ambiguous & clarify açık ───→ [Clarify]  ──→ END
                    │
                    └── clear ──→ [2 Plan Panels] ──→ [3 Write SQL] ──→ [4 Guard and Run]
                                   (2. aşama)              ↑                 │
                     repair (attempts < 2 & repair açık) ──┘                 │
                                                                             ↓
                                           END ←── [6 Compose] ←── [5 Check]
```

**v0.1 baseline'da aktif yol:** `Understand → Write SQL → Guard and Run → Check → Compose`.
Clarify, Plan Panels ve repair dalları kodda var ama bayrakla kapalı. Sonraki sürümler
yeni kod değil, `config.py:VERSIONS` içindeki bayrağı açmak.

## Düğüm sözleşmeleri

| # | Düğüm | LLM | effort | Çıktı |
|---|---|---|---|---|
| 1 | Understand | ✓ | low | `answerable, ambiguous, write_request, restatement, choices[]` |
| 2 | Plan Panels | ✓ | medium | *(2. aşama; v0.1'de atlanır)* |
| 3 | Write SQL | ✓ | **high** | `sql, title, assumption, expects` |
| 4 | Guard and Run | kod | — | `guard.check()` → `pool.run_select()` |
| 5 | Check | kod | — | `warnings[]` |
| 6 | Compose | ✓ | low | `headline` |

LLM çağıran düğümler 1, 3, 6. Widget seçimi dahil 4 ve 5 saf kod — bu yüzden ucuz,
tekrarlanabilir ve eval'de gürültü üretmiyor.

## İki farklı "blok" — aynı şey değiller

| Nerede | Ne | Onarılır mı |
|---|---|---|
| Düğüm 1 | **Kullanıcı** veri değiştirmek istiyor ("Delete the sales table") | Hayır, terminal. SQL hiç yazılmaz, token harcanmaz |
| Düğüm 4 | **LLM'in yazdığı SQL** kuralı çiğnedi (`information_schema` okudu vb.) | Evet, onarıma girer — soru masumdu, model hata yaptı |

Birincisi politika kararı, ikincisi model hatası.

## State

İki alan append-only reducer, gerisi overwrite. Sebep: trace hiçbir düğümde
kaybolmamalı, ama `sql` onarım döngüsünde üzerine yazılmalı.

```python
class AgentState(TypedDict, total=False):
    # girdi
    question: str
    version: str                       # "v0.1".."v0.4" → bayraklar
    mode: Literal["eval", "dashboard"]
    history: list[Turn]                # {question, sql, headline}; eval modunda boş

    # düğüm 1
    answerable: bool
    ambiguous: bool
    write_request: bool
    restatement: str
    choices: list[str]

    # düğüm 3-4
    sql: str
    expects: str                       # "1 satır" / "aylara göre 12 satır"
    attempts: int
    errors: list[str]                  # Postgres hataları, onarıma geri beslenir

    # sonuç
    columns: list[str]
    rows: list[dict]
    warnings: list[str]                # düğüm 5; çalıştırmayı durdurmaz

    # terminal durumlar
    blocked_reason: str
    no_answer_reason: str
    clarify_question: str

    # çıktı
    panels: Annotated[list[Panel], operator.add]
    steps:  Annotated[list[Step], operator.add]
    usage: Usage
```

## İki ucuz doğrulama (ekstra LLM çağrısı yok)

**`expects`** — düğüm 3, SQL ile birlikte beklediği şekli de yazar ("12 satır, aylara
göre"). Düğüm 5 bunu gerçek sonuçla kodla karşılaştırır. Tutarlılık kontrolü, bedava.

**Headline doğrulaması** — düğüm 6'nın ürettiği cümledeki sayı sonuç tablosunda
gerçekten var mı, kodla kontrol edilir. Yoksa `warning` düşer. Ucuz halisinasyon kalkanı.

## Üç katmanlı güvenlik

| Katman | Nerede | Durum |
|---|---|---|
| 1. Statik SQL denetimi | `backend/app/safety/guard.py`, sqlglot AST | **16/16 test geçiyor** |
| 2. Postgres rolü | `rda_agent`: SELECT-only, `default_transaction_read_only = on` | doğrulandı |
| 3. Çalıştırma | `pool.run_select()`: explicit READ ONLY transaction + `statement_timeout` | hazır |

1. katman engellenen isteği **açıklanabilir** kılmak için var — kullanıcıya hangi kuralın
çiğnendiğini söyler, Postgres izin hatası göstermek yerine.

## Prompt ve cache

```
[sistem promptu + şema kartı (~1.270 token) + glossary (v0.2+)]   ← cache_control
[history: son N tur]
[soru]
```

Büyük sabit kısım `cache_control: ephemeral` ile cache'lenir; değişken kısım sonda.
Düğüm 1, 3, 6 aynı prefix'i paylaşır, üçü de cache'ten okur.
Doğrulama: `usage.cache_read_input_tokens > 0`.

Şema kartı `backend/app/db/schema_card.py` tarafından `app/data/profile.json`'dan
üretilir — tablolar, kolonlar, foreign key'ler **ve ölçülmüş profil sinyalleri**.
Byte-stabil olmak zorunda (timestamp yok, sıralama sabit), yoksa cache tutmaz.

## Streaming

Düğümler olayları `asyncio.Queue`'ya yazar, kuyruk `RunnableConfig` üzerinden geçer:

```python
async def write_sql(state: AgentState, config: RunnableConfig) -> dict:
    events = config["configurable"]["events"]
    await events.put({"type": "step", "name": "Write SQL", "status": "ok", ...})
```

Graf bir `asyncio.Task`'ta koşar, API kuyruğu drain edip SSE'ye döker, `finally`
bloğunda sentinel atılır.

### SSE olayları

`/chat` ve `/pipeline` ikisi de aynı akışı tüketir:

```
{"type":"step",     "name":"Write SQL", "status":"ok|fix|err|wait", "detail":"...", "seconds":1.4}
{"type":"panel",    "id":1, "primary":true, "title":"...", "widget":{...},
                    "columns":[...], "rows":[...], "headline":"...", "assumption":"...", "sql":"..."}
{"type":"blocked",  "reason":"..."}
{"type":"no_answer","reason":"..."}
{"type":"clarify",  "question":"...", "choices":[...]}
{"type":"done",     "seconds":4.6, "usage":{"input":...,"output":...,"cache_read":...,"usd":...}}
```

## Widget sözleşmesi

Ajan React kodu döndürmez; spec döndürür, UI çizer. Ajan arayüzü bozamaz.

```
stat | line | ranked_bar | grouped_bar | table | choices | blocked | no_answer
```

Widget seçimi `backend/app/widgets.py` içinde **deterministik kod** — sonuç şeklinden
türer, model seçmez.

## Ablation merdiveni

5 tabloda şemanın tamamı ~1.270 token; "doğru tabloyu bul" gerçek bir problem değil.
Bu verinin asıl zorluğu **terim belirsizliği**.

| Sürüm | Bayrak | Neden bu veride |
|---|---|---|
| v0.1 | — | Baseline: şema kartı, tek atış |
| v0.2 | `glossary` | "ciro" iadeler düşülmüş mü; "müşteri" 243.007 null satır dahil mi; "iade" `is_return` mü `is_cancellation` mı |
| v0.3 | `repair_loop` | Postgres hatası geri beslenir, max 2 deneme |
| v0.4 | `clarify` | Belirsizde tahmin yerine sorar |
