# Testler

Dört katman var. İlk üçü yerelde ve CI'da (`.github/workflows/test.yml`) çalışır. Dördüncüsü yalnız staging'e karşı çalışır.

| Katman | Nerede | Komut | Ne gerekir |
|---|---|---|---|
| Backend birim | `apps/backend/src/**/__tests__/*.unit.spec.ts` | `npm run test:unit --prefix apps/backend` | hiçbir şey |
| Backend HTTP entegrasyon | `apps/backend/integration-tests/http/*.spec.ts` | `npm run test:integration` | Postgres |
| Mağaza birim | `apps/frontend/src/lib/__tests__/*.test.ts` | `npm test --prefix apps/frontend` | hiçbir şey |
| Mağaza e2e (Playwright) | `apps/frontend/e2e/` | `npm run test:e2e` | staging adresleri (aşağıda) |

Kökten:

```bash
npm test                 # backend + mağaza birim testleri (saniyeler)
npm run test:integration # backend HTTP testleri (Postgres, ~2 dk)
npm run test:all         # typecheck + birim + entegrasyon
```

## Entegrasyon testleri için Postgres

```bash
docker compose -f docker-compose.dev.yml up -d postgres
npm run test:integration
```

Varsayılan bağlantı `localhost:5433`, kullanıcı ve parola `medusa/medusa` (`docker-compose.dev.yml`). Başka bir sunucu kullanacaksanız `DB_HOST`, `DB_PORT`, `DB_USERNAME` ve `DB_PASSWORD` ile değiştirin. Her test dosyası kendi geçici veritabanını açar ve iş bitince siler. Geliştirme verisine dokunulmaz.

Dış servislerin hiçbiri çağrılmaz:

- PayTR: `PAYTR_MOCK=1`. Ödeme oturumu taklittir ve `/odeme/iade` isteği `mock-iade` katmanına gider.
- Paraşüt: `PARASUT_CLIENT_ID` boş, yani mock modda. Shopside: kimlik boş, kapalı.
- Kargo: `SHIPPING_CARRIER` boş, yani manuel.
- E-posta: notification modülü kayıt tutar, mail göndermez.

## Ne test ediliyor

**Ödeme**

- `cart-checkout`: sepet, adres, kargo ve TL toplamları.
- `paytr-order-on-success`: siparişin yalnız ödeme başarılı olunca açılması; çift ödeme, geç bildirim, tutar uyuşmazlığı, stok bitmesi.
- `bank-transfer`: havale siparişi, ödeme bekleyen siparişte IBAN gösterimi, admin "Havale alındı" onayı. Tekrar tıklama ve eşzamanlı iki tıklamanın tek capture ürettiği; iptal edilmiş ya da kartla ödenmiş siparişin onaylanamadığı.

**Sipariş yaşam döngüsü (`order-lifecycle`)**

- Admin uçlarıyla hazırla → kargola (takip numarası) → teslim et; stok düşer.
- Misafir iade → kabul (stoğa geri girer) → PayTR geri ödemesi (ürün bedeli kadar, kargo hariç) → ikinci "İade et" yeniden para göndermez.
- Hasarlı ürün stoğa girmez.
- Talep edilenden fazla adet kabul edilemez.
- Reddedilen iadeye geri ödeme yapılmaz.
- İncelenip reddedilen ürün fotoğrafsız reddedilemez; geri gönderim → bize döndü → 14 gün dolunca kapanır → yeniden gönderilebilir. Paket gelmeden rette geri gönderim açılmaz; imha yalnız müşteri onayı notuyla (K17).
- PayTR iadeyi reddederse admin'e gerçek hata mesajı gelir.

**Güvenlik (`access-control`)**

- Her özel admin ucu token olmadan da müşteri token'ıyla da 401 döner. `src/api/admin` taranır; listeye eklenmemiş yeni bir uç testi kırar.
- Müşteri uçları girişsiz 401 döner.
- Siparişi yalnız sahibi görür; kimlik doğrulaması olmadan id ile sipariş okunamaz.

**Mağaza kuralları (`store-rules`)**

- Stoktan fazla, sıfır ya da negatif adet sepete eklenemez.
- İstemci fiyat belirleyemez.
- Sunucuya ait metadata anahtarları (`source`, ağırlık ve ölçüler) istekten silinir.
- Kupon ürün toplamını düşürür, kargoya dokunmaz.
- İstek listesi müşteriler arasında ayrık tutulur.
- İletişim formunda doğrulama, bal tuzağı alanı ve hız sınırı çalışır.

**Diğerleri:** `auth`, `guest-customer` (misafir siparişinin hesaba bağlanması), `order-lookup`, `returns` (misafir iadesi güvenliği), `parasut-invoice`, `stock-sync` (Paraşüt → Medusa → Shopside, sahte API), `catalog`, `errors`.

## Yardımcılar (`integration-tests/http/helpers`)

- `seedStorefrontFixture` / `createPricedProducts`: Türkiye bölgesi, TL, depo, kargo seçeneği ve stoklu ürün.
- `placeGuestStubOrder`: hızlı sipariş açar; ödeme yalnız **authorize** edilir. `headers` ile giriş yapmış müşteri, `providerId: "pp_havale_havale"` ile havale siparişi açılır.
- `placePaidCardOrder`: canlıdaki yolu izler (iframe kaydı → PayTR başarı bildirimi → sipariş + **capture**). Geri ödeme ya da fatura gibi capture gerektiren akışlarda bunu kullanın.
- `createAdminHeaders`, `registerVerifiedCustomer`: admin ve e-postası doğrulanmış müşteri oturumu.
- `noThrow`: 4xx/5xx yanıtında axios hata fırlatmaz, durum kodu kontrol edilebilir.

Dikkat: test runner `env` bloğunu `medusa-config` yüklendikten **sonra** uygular. Provider seçenekleri (örneğin `PAYTR_MERCHANT_*`) config'ten okunduğu için spec dosyasının başında `process.env` ile atanmalıdır (bkz. `order-lifecycle.spec.ts`). Çalışma anında okunan değişkenler (`PAYTR_MOCK`, `BANK_TRANSFER_*`) `env` bloğunda kalabilir.

## Mağaza e2e

Staging ortamı yok; e2e yerel yığına karşı çalışır. Canlı adres (`escay.co`, `:3025`) reddedilir.

```bash
# 1) Postgres + Redis
docker compose -f docker-compose.dev.yml up -d postgres redis

# 2) Backend :9000 — sipariş sorgulama sınırı yükseltilmiş (varsayılan 10 dk'da 30;
#    paket bunu aşar ve misafir takip/iade testleri 429 ile düşer)
cd apps/backend && npx medusa db:migrate && ORDER_LOOKUP_RATE_MAX=1000 npm run dev

# 3) Mağaza :3016 — production build (next dev'de sayfa geç hidrate olur, testler
#    form hazır olmadan seçim yapar ve checkout testleri zaman aşımına düşer)
cd apps/frontend && npm run build && npx next start -p 3016

# 4) Testler
cd apps/frontend && \
STAGING_FRONTEND_URL=http://localhost:3016 \
STAGING_BACKEND_URL=http://localhost:9000 \
STAGING_PUBLISHABLE_KEY=<.env.local'deki NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY> \
npm run test:e2e
```

Backend `STORE_CORS` içinde `http://localhost:3016` olmalı (`.env.template`'te var); yoksa `6-config` CORS testi düşer.

Yerelde `PAYTR_MOCK=1` olduğundan gerçek PayTR iframe testleri atlanır; kupon testi yerel veritabanında kupon yoksa atlanır. Son tam tur (2026-12-08): 40 geçti, 5 atlandı.

## Bilinen hatalar (`it.fails` olarak işaretli)

Bu testler hatanın varlığını belgeler. Hata düzeltilince test "beklenmedik şekilde geçti" diye kırılır; o zaman `it.fails` kaldırılır.

- `apps/frontend/src/lib/cart-pricing.ts`:
  - `roundMoney(1.005)` 1.00 veriyor, 1.01 olmalı (kayan nokta hatası).
  - `NEXT_PUBLIC_VAT_RATE` boş string gelirse değer 0 oluyor (kargo yedeği `||` ile okunduğu için etkilenmez).
- `apps/frontend/src/lib/spec-labels.ts`:
  - `feature_10`, `feature_2`'den önce sıralanıyor.
  - Türkçe anahtarlarda baş harf büyütme bozuk: `çay_türü` → `çAy TüRü`.
