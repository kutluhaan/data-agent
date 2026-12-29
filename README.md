# Retail Data Agent

## Çalıştır
Node.js 20.9+ ve Docker gerekir.

    npm install
    npm run dev

Tarayıcıda http://localhost:3000 adresini aç.

## Veri
Gerçek veri: **Online Retail II** — bir Birleşik Krallık online perakendecisinin
1 Aralık 2009 – 9 Aralık 2011 arası bütün fatura satırları (UCI ML Repository).

    # 1. ham veriden yıldız şemayı üret
    backend/.venv/Scripts/python backend/etl/build_star.py
    # 2. backend/.env dosyasını oluştur, şifreleri kendin belirle
    cp backend/.env.example backend/.env

    # 3. Postgres'i başlat ve yükle
    set -a; source backend/.env; set +a
    docker run -d --name rda-postgres -e POSTGRES_PASSWORD="$PG_ADMIN_PASSWORD" \
      -e POSTGRES_USER="$PG_ADMIN_USER" -e POSTGRES_DB="$PG_DB" -p 5432:5432 \
      -v rda_pgdata:/var/lib/postgresql/data \
      -v "$PWD/data:/data:ro" postgres:17
    docker exec -e PG_AGENT_PASSWORD="$PG_AGENT_PASSWORD" rda-postgres bash /data/load-star.sh

| Tablo | Satır |
|---|---|
| `fact_sale` | 1.067.371 |
| `dim_product` | 5.131 |
| `dim_customer` | 5.942 |
| `dim_date` | 739 |
| `dim_country` | 43 |

Veri olduğu gibi duruyor: 243.007 satırda müşteri kimliği yok, 22.951 satır iade
veya iptal, 6.225 satırda fiyat sıfır ya da eksi (kaynakta 6.207 — fark,
kaynaktaki 0.001 fiyatlı 18 satırın `numeric(12,2)` ile 0.00'a yuvarlanması).

## Sayfalar
| Adres | Sayfa | İçerik |
|---|---|---|
| / | Overview | Ajanın karnesi — ajan yok, boş |
| /chat | Chat with Agent | boş |
| /data | Data Explorer | **dolu** — şema, kolon profilleri, örnek satırlar, veri grafikleri |
| /pipeline | Pipeline | boş |
| /evaluation | Evaluation | boş |

Proje ajan projesi: `/` ajanın doğruluk, gecikme ve maliyet karnesi olacak.
Veriye dair her şey `/data` altında.

## Dosya yapısı
- `view.jsx`: görünüm
- `logic.js`: durum ve veri
- `screen.jsx`: ikisini birleştirir
- `components/`: sol bar ve üst çubuk
- `backend/`: ajan (yapım aşamasında) — graf, SQL guard, eval seti
- `data/`: ham veri ve yükleme betikleri (git'e girmez)

## Dokümanlar
| Dosya | İçerik |
|---|---|
| `docs/architecture.md` | Ajan mimarisi — graf, state, düğüm sözleşmeleri, güvenlik, cache, SSE |
| `docs/decisions.md` | Karar kaydı — veri seti, stack, model seçimleri ve gerekçeleri |
| `docs/roadmap.md` | Yol haritası, açık sorular, doğrulanmış veri gerçekleri |

## Ajan henüz yok
`/`, `/chat`, `/pipeline` ve `/evaluation` sol menüde görünür ama içleri boş
("No agent runs yet", "No run yet", "Not evaluated yet"). Ekranların kodu
`screen.jsx` / `view.jsx` / `logic.js` içinde olduğu gibi duruyor; sadece
`components/features.js` içindeki `AGENT_ENABLED` false olduğu için
render edilmiyor. Ajan uçtan uca çalışınca true yapmak yeterli.

Hazır olan backend parçaları:
- `backend/app/safety/guard.py` — sqlglot ile salt-okunur SQL denetimi (16/16 test)
- `backend/app/db/pool.py` — her sorgu read-only transaction + statement timeout
- `backend/app/config.py` — v0.1→v0.4 ablation flag'leri
- `backend/eval/questions.yaml` — 50 soruluk test seti (referans SQL'ler yazılacak)

Veritabanında `rda_agent` rolü yalnızca SELECT yapabilir; DROP/DELETE/UPDATE/INSERT/CREATE
denemeleri `cannot execute ... in a read-only transaction` ile reddedilir.
