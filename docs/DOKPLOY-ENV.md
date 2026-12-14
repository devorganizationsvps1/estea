# Dokploy env'leri — Es Çay (187.77.69.91, proje `estea / production`)

İki dönem var. **Dönem A (şimdi):** domain yok, Dokploy'un ürettiği `*.traefik.me`
adresleri, HTTP. **Dönem B:** gerçek domain + TLS. B'ye geçişte yalnızca URL/CORS/cookie
satırları değişir; kod ve build aynı kalır (storefront `NEXT_PUBLIC_*` için rebuild gerekir).

Geçici adres: her serviste **Domains → Generate Domain**. Host port AÇMAYIN (blueprint §7.1).
Aşağıda `<backend>`, `<frontend>`, `<landing>` = üretilen hostname (ör. `estea-backend-ab12cd.traefik.me`).

## Servis ayarları

| Servis | Docker File | Port | Build args (her deploy) |
|---|---|---|---|
| backend | `Dockerfile.backend` | 9000 | `GIT_COMMIT`, `CACHE_BUST`, `BUILD_TIMESTAMP`, `MEDUSA_ADMIN_PATH` |
| frontend | `Dockerfile.storefront` | 3025 | aynı + tüm `NEXT_PUBLIC_*` + `MEDUSA_BACKEND_URL` |
| landing | `Dockerfile.landing` | 3020 | aynı + `NEXT_PUBLIC_SHOP_URL` + `NEXT_PUBLIC_GTM_ID` (+ isteğe `NEXT_PUBLIC_GA4_ID`) |
| postgres | Database → PostgreSQL 17 | iç | — |
| redis | Database → Redis 7 | iç | — |

Build Path `/`, Docker Context `.` hepsinde.

**Admin paneli escay.co altında, gizli yolda.** Panel backend'de servis edilir; yolu `MEDUSA_ADMIN_PATH`
(yalnız Build-time Argument, ör. `/yonetim-<rastgele>`; boşsa `/app`) belirler ve build'e gömülür,
değiştirince rebuild. Repoya yazılmaz. Backend Domains'e `escay.co` için beş kayıt (port 9000, HTTPS,
Strip Path kapalı, yol `/` ile başlar): `<MEDUSA_ADMIN_PATH>`, `/admin`, `/auth`, `/paytr/callback` (PayTR bildirimi),
`/parasut` (Paraşüt geri dönüşü + fatura PDF bağlantısı). Ayrı bir `api.` alt alan adı yok: dışarıdan backend'e
ulaşması gereken her yeni yol için buraya kayıt eklenir, yoksa istek mağazaya düşer. Frontend'in `escay.co` kaydı `/`'da kalır;
Traefik uzun yolu öne alır. `ADMIN_CORS` ve `AUTH_CORS`'a `https://escay.co` eklenir. Admin şifre
sıfırlama maili `ADMIN_PUBLIC_URL` (ör. `https://escay.co`) + panel yolunu kullanır; boşsa
`MEDUSA_BACKEND_PUBLIC_URL`. Gizli yol tek başına güvenlik değildir: güçlü şifre şart, `/admin` API'si
oturumsuz zaten 401 döner.

**Watch Paths** (Advanced → otomatik deploy hangi dosyalarda tetiklensin; yanlışsa push deploy başlatmaz):

| Servis | Watch Paths |
|---|---|
| backend | `apps/backend/**`, `shared/**`, `Dockerfile.backend` |
| frontend | `apps/frontend/**`, `shared/**`, `Dockerfile.storefront` |
| landing | `apps/landing/**`, `packages/ui/**`, `shared/media/**`, `Dockerfile.landing`, `package.json`, `package-lock.json` |

### Görsel hattı (landing + mağaza)

Yerel görseller (`public/` altı) build'de `shared/media/build-media.mjs` ile 9 genişlikte AVIF + WebP'ye çevrilir → `public/_m/<hash>-<w>.<ext>`, manifest `src/generated/media.json` (repoda). Sunucu istek anında sıkıştırmaz; `/_m/*` bir yıl `immutable`. Videolar da hash'li kopyalanır.

- İlk build sıkıştırma yüzünden ~2 dk uzun sürer; sonrakiler BuildKit cache mount'tan gelir (değişen fotoğraf kadar). Dokploy builder'ı temizlenirse bir kez daha uzun sürer.
- Yeni fotoğraf: `public/`'e koy, `npm run media` (dev/build bunu kendisi çalıştırır), değişen `media.json`'ı commit'le. Bileşenlerde `@/components/ui/Img` (landing) / `@/components/Img` (mağaza) kullan, `next/image` değil.
- Mağazadaki ürün görselleri (Medusa/S3) hâlâ Next optimizer'ından geçer (yalnız WebP). Önbelleği deploy'lar arasında korumak için frontend'e **Volume** ekle: Advanced → Volumes → tür *Volume*, ad `escay-shop-image-cache`, mount path `/app/.next/cache/images` (yalnız görseller; tüm `.next/cache` eski sürümün veri önbelleğini de taşırdı). Yoksa her deploy sonrası her ürün görseli ilk açılışta yeniden sıkıştırılır.
- Önüne CDN (ör. Cloudflare) konursa `/_m/*` olduğu gibi önbelleklenebilir: biçimi `<picture type>` seçtiği için `Vary: Accept` gerekmez.

## backend — canlı veri koruması (2026-12-10)

Mağaza kullanıma açıldı; ürün, fiyat, stok, kargo ve ayarlar admin panelinden yönetilir. Panel verisi hiçbir deploy'da ya da script'le sıfırlanmamalı.

- **Deploy veriye dokunmaz.** `entrypoint.sh` yalnız `medusa db:migrate` çalıştırır: şema göçleri ve `src/migration-scripts/` (her dosya adı bir kez, `script_migrations` tablosunda kayıtlı). Seed/import deploy'da çalışmaz.
- **`src/migration-scripts/` içine artık fiyat, stok, ürün, kargo verisi yazan dosya eklenmez.** Bu değişiklikler panelden yapılır. Var olan dosyalar yeniden adlandırılmaz, silinmez: ad değişirse Medusa onu yeni sayar ve yeniden çalıştırır (ör. `seker-stok-yok-bitki-cayi-fiyat.ts` şeker/bitki çayı fiyatlarını geri yazar, `initial-data-seed.ts` ikinci mağaza/bölge açar).
- **Kilitli script'ler.** Canlı konteynerde (`NODE_ENV=production`) aşağıdakiler `ESCAY_PROD_WRITE=<script-adı>` verilmeden çalışmaz (`src/lib/prod-write-guard.ts`). Değer Dokploy env'ine yazılmaz, tek komutta verilir; önce DB yedeği alınır.
  - Paneli ezer: `seed-escay` / `setup-turkey` (kargo fiyatını env'e çeker, fazla kargo seçeneklerini ve Türkiye dışı bölgeleri siler), `import-wc-products` (ürün metni, görsel, fiyatı CSV'ye döndürür; `DRY_RUN=1` serbest), `cleanup-medusa-defaults`, `enable-bank-transfer` (havale kapalı).
  - Sipariş kaldırır: `delete-test-orders` (`simulasyon` ya da verilen sipariş numaralarını yumuşak siler; ayrıca `DELETE_TEST_ORDERS_APPLY=1` olmadan yalnız listeler).
  - Panele test kaydı düşürür: `seed-order-status-demos`, `create-verified-customer`, `emit-order-placed`, `test-bank-transfer`, `test-paytr-callback`, `test-order-contracts`, `smoke-*`.
- `PARASUT_STOCK_APPLY=true` olunca stok her 5 dakikada Paraşüt'ten yazılır; panelde elle girilen stok o andan sonra Paraşüt'teki değerle ezilir. Açmadan önce Paraşüt stokları panelle eşitlenmeli.

## backend — Medusa 2.22.4 yükseltmesi (2026-11-20, tek seferlik)

- İmaj Node 22'ye geçti (Medusa 2.22 `node >=22.22` ister).
- `product_variant_inventory_item.required_quantity` kolonu `integer` → `numeric` olur. Medusa bunu
  "güvensiz bağlantı değişikliği" sayar; açılış betiği varsayılan olarak yalnız güvenli işlemleri
  uygular (soru sorup deploy'u takmasın diye). Yükseltmeyi deploy ederken **bir kez**
  `MEDUSA_LINKS=all` ekleyin, backend açılınca değişkeni silin. Değişiklik veri kaybettirmez
  (tam sayıdan ondalığa genişletme). Unutulursa backend yine açılır, kolon tam sayı kalır.
- Deploy öncesi `pg_dump` yedeği alın.
- `STOREFRONT_URL` canlı adres olmalı (boş / localhost ise backend açılmaz).

## backend — Dönem A

```
DATABASE_URL=postgres://<user>:<pass>@postgres:5432/<db>
# İç ağ Postgres'te TLS yok → tanımsız bırak. Dış/yönetilen DB'de: DATABASE_SSL=true
# (sertifika doğrulanır; özel CA için DATABASE_SSL_CA=<PEM>)
# DATABASE_SSL=true
REDIS_URL=redis://redis:6379
MEDUSA_WORKER_MODE=shared
# MEDUSA_LINKS=all   # yalnız güvensiz bağlantı değişikliği bekleyen tek deploy'da (yukarı bakın)
JWT_SECRET=<openssl rand -base64 32>
COOKIE_SECRET=<openssl rand -base64 32, farklı>
# İkisi de en az 32 karakter ve birbirinden farklı olmalı; aksi halde backend açılmaz
# (medusa-config.ts → assertStrongSecrets).
# Mağaza sunucusu müşterinin gerçek IP'sini bu sırla iletir (istek sınırları müşteri
# başına tutulsun diye). frontend'deki değerle AYNI olmalı; yoksa tüm müşteriler tek sayaç.
STOREFRONT_PROXY_SECRET=<openssl rand -base64 32>
# HTTP döneminde zorunlu; TLS gelince SİL
COOKIE_SECURE=false

STORE_CORS=http://<frontend>
ADMIN_CORS=http://<backend>
AUTH_CORS=http://<frontend>,http://<backend>
STOREFRONT_URL=http://<frontend>
MEDUSA_BACKEND_PUBLIC_URL=http://<backend>

CONTACT_INBOX=info@esteacay.com
RETURNS_INBOX=info@esteacay.com
UNPAID_ORDER_TIMEOUT_MINUTES=30

# Canlı-dışı işareti: gerçek iade engellenir, Omnisend/CAPI kapalı, Paraşüt DRY-RUN
# zorlanır (PARASUT_DRY_RUN ne olursa olsun), OID öneki STG. Canlıya geçerken BOŞALT.
PAYTR_OID_PREFIX=STG
PAYTR_TEST_MODE=1
PAYTR_MERCHANT_ID=
PAYTR_MERCHANT_KEY=
PAYTR_MERCHANT_SALT=
# PayTR kimliği yoksa mock akış (HTTP yok): PAYTR_MOCK=1
BANK_TRANSFER_ENABLED=0

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=info@esteacay.com
SMTP_PASS=<google app password>
SMTP_FROM=Es Çay <info@esteacay.com>
SMTP_SECURE=false
# Alan adı DNS'inde SPF, DKIM ve DMARC kayıtları olmadan mailler spam'e düşer.
# Deploy sonrası logda "[smtp] Sunucu doğrulanamadı" olmamalı; SMTP_TEST_TO=<adres> npm run test:emails

# Paraşüt: Es Çay'ın kendi hesabı (K14). Kimlikler verilene dek boş → mock.
# Kimlikler girilip deploy edildikten sonra Admin → Paraşüt → "Paraşüt'e bağlan" (entegrasyon
# kullanıcısıyla bir kez onay). Kullanıcı adı/şifre env'e girilmez; refresh token veritabanında.
PARASUT_CLIENT_ID=
PARASUT_CLIENT_SECRET=
PARASUT_COMPANY_ID=
PARASUT_ENV=prod
# Paraşüt başvurusundaki geri dönüş adresiyle birebir aynı (boşsa MEDUSA_BACKEND_PUBLIC_URL'den)
PARASUT_REDIRECT_URI=https://escay.co/parasut/oauth/callback
PARASUT_DRY_RUN=true
PARASUT_DEFAULT_VAT_RATE=1
PARASUT_SHIPPING_VAT_RATE=20
# Ürünler Paraşüt'te stok takibi açık olarak elle açılır; kod kendisi ürün açmasın.
PARASUT_PRODUCT_CREATE=false
# İade faturası Paraşüt'ten elle kesilir; API ile kesim gerçek hesapta denenmeden açılmaz.
PARASUT_REFUND_INVOICE_AUTO=false
# Stok eşitlemesi (K15). APPLY, test:stock raporu doğrulanmadan açılmaz.
PARASUT_STOCK_APPLY=false
# Shopside (K16). Kimlik boş → kapalı. APPLY, test:shopside + test:stock doğrulanmadan açılmaz.
SHOPSIDE_API_KEY=
SHOPSIDE_API_SECRET=
SHOPSIDE_STOCK_APPLY=false

SHIPPING_CARRIER=
SHIPPING_CARRIER_TEST_MODE=true
# DHL (SHIPPING_CARRIER=dhl olunca): DHL_ENV=prod yalnız canlıda
# Sandbox kimlikleri ayrı adla (DHL_ENV=prod değilken bunlar okunur, canlıda hiç okunmaz):
# DHL_SANDBOX_CLIENT_ID=
# DHL_SANDBOX_CLIENT_SECRET=
# DHL_SANDBOX_CUSTOMER_NUMBER=
# DHL_SANDBOX_PASSWORD=
# DHL_CLIENT_ID=
# DHL_CLIENT_SECRET=
# DHL_CUSTOMER_NUMBER=
# DHL_PASSWORD=
# DHL_LABEL_FORMAT=zpl
# DHL_LABEL_PDF=labelary
# RETURN_CARRIER_NAME=DHL eCommerce
# RETURN_CUSTOMER_NUMBER=
ORDER_REF_PREFIX=ESC-
SHIPPING_FLAT_PRICE=149.90
FREE_SHIPPING_THRESHOLD=0
KDV_RATE=1

# S3 boşsa görseller container diskine (Swarm'da kalıcı değil). Ürün görseli yüklemeden önce doldur.
S3_BUCKET=
S3_FILE_URL=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_REGION=
S3_ENDPOINT=
```

İlk deploy sonrası (proje terminali → backend container):
```
npm run setup:turkey:prod
npx medusa user -e admin@esteacay.com -p <şifre>
npm run setup:admin-layouts:prod
npm run setup:admin-sidebar:prod   # sol menü sırası (bir kez; sonra panelden düzenlenir, panel kaydını ezmez)
```
`setup:admin-layouts` admin sipariş sayfasının ortak düzenini yazar (Es Çay kutuları iş sırasında, JSON/Meta Veriler gizli); kullanıcı oluşturulduktan sonra çalışmalı, tekrar çalıştırmak güvenli.
Çıktıdan `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` ve `NEXT_PUBLIC_MEDUSA_REGION_ID` alınır.
Admin: `http://<backend>/app`. Doğrulama: `http://<backend>/health`, `/health/revision`.

## frontend — Dönem A (Environment + Build-time Arguments, ikisine de)

```
MEDUSA_BACKEND_URL=http://<backend>
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://<backend>
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_…
NEXT_PUBLIC_MEDUSA_REGION_ID=reg_…
# Geçici adres: SITE_URL ≠ SITE_HOST olduğu için site noindex kalır (istenen).
SITE_URL=http://<frontend>
NEXT_PUBLIC_SITE_HOST=escay.co
NEXT_PUBLIC_LANDING_URL=https://escay.com.tr
COOKIE_SECURE=false
NEXT_PUBLIC_VAT_RATE=1
NEXT_PUBLIC_S3_FILE_URL=
NEXT_PUBLIC_COOKIEYES_ID=
# Ortak GTM (landing ile aynı). GA4/Ads'i GTM'den yayınla; aşağıdaki G-/AW boş kalsın.
NEXT_PUBLIC_GTM_ID=GTM-PF7R2XGB
NEXT_PUBLIC_GA4_ID=
NEXT_PUBLIC_GOOGLE_ADS_ID=
NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL=
# Mağaza Meta Pixel (escay.co, e-ticaret; kurumsal sitenin Pixel'i ayrı: 981365194733795).
# Boş geçilse de kodda varsayılan bu; kapatmak için off. Doğrulama: /api/build-info → "pixel": true
NEXT_PUBLIC_META_PIXEL_ID=1157293070225214
# Mağaza Clarity (escay.co). CookieYes yokken canlıda açılır; varsa analytics onayı şart.
NEXT_PUBLIC_CLARITY_ID=zlr5b9o7a2
NEXT_PUBLIC_OMNISEND_BRAND_ID=
```
Yalnız **Environment**'a (Build-time Arguments'a YAZMA — imaj katmanına gömülür):
```
# backend'deki STOREFRONT_PROXY_SECRET ile aynı değer
STOREFRONT_PROXY_SECRET=<backend ile aynı>
```
Takip ID'leri boşken hiçbir script yüklenmez; CookieYes banner'ı da çıkmaz. Doğrulama: `http://<frontend>/api/build-info`.

## landing — Dönem A

```
NEXT_PUBLIC_SHOP_URL=https://escay.co      (Build-time Argument da; Dockerfile varsayılanı da bu)
NEXT_PUBLIC_SITE_URL=http://<landing>      (Build-time Argument; boşsa https://escay.com.tr, paylaşım önizlemeleri için)
# Ortak GTM (escay.co ile aynı container). Build-time Argument.
NEXT_PUBLIC_GTM_ID=GTM-PF7R2XGB
NEXT_PUBLIC_GA4_ID=
NEXT_PUBLIC_CLARITY_ID=zlr4u43lj2
NEXT_PUBLIC_SITE_HOST=escay.com.tr
NEXT_PUBLIC_META_PIXEL_ID=981365194733795  (Build-time Argument; Dockerfile varsayılanı da bu)
NEXT_PUBLIC_COOKIEYES_ID=                  (Build-time Argument; escay.com.tr için CookieYes site kimliği)
```
Meta Pixel yalnız `escay.com.tr` / `www.escay.com.tr` adresinde yüklenir. `NEXT_PUBLIC_COOKIEYES_ID`
doluysa banner çıkar ve Pixel reklam çerezlerine onay verilince çalışır; boşken onay beklemeden açılır.

## Dönem B'ye geçiş (domain + TLS)

PayTR bildirim URL'i **tek** ve **panelde** yaşar; DNS yayılırken callback'in
ulaşamadığı her dakika "para çekildi, sipariş iptal" riskidir (Mareen #9). Sıra bu yüzden
önce callback ucu, sonra DNS, en son canlı mod:

1. **Callback ucu DNS'ten önce ayakta:** Dokploy backend Domains'e `escay.co` + yol `/paytr/callback` + HTTPS ekle
   (Generate Domain henüz kalsın). `curl -X POST https://escay.co/paytr/callback`
   → `PAYTR notification failed: bad hash` dönmeli (uç ayakta, imza reddediyor). Dönmüyorsa DNS'e geçme.
2. **Panel URL'ini cutover gecesinden önce test et:** PayTR paneli bildirim URL'i
   `https://escay.co/paytr/callback` yap; staging kimlikleriyle (`PAYTR_OID_PREFIX=STG`,
   `PAYTR_TEST_MODE=1`) bir test ödemesi at, admin **Logs**'ta `payment.succeeded` gör. Eski WordPress/başka
   ucu aynı panelde bırakma — bildirim tek yere gider.
3. DNS: `escay.co` apex/`www` (mağaza + backend yolları), `escay.com.tr` apex/`www` (landing) → 187.77.69.91; Generate Domain'leri sil. Geçiş sırasında callback
   sayfası eski IP'ye giderse PayTR retry eder; temizlik işi (`UNPAID_ORDER_TIMEOUT_MINUTES`) geç gelen
   success'i artık iade etmez, uyarı maili + elle inceleme ister.
4. backend: tüm `http://<…>` → `https://…`; `COOKIE_SECURE` satırını sil; `PARASUT_DRY_RUN=false`
   mali müşavir onayıyla. Not: `PAYTR_OID_PREFIX` dolu kaldıkça Paraşüt'te yalnız taslak açılır, e-belge kesilmez;
   gerçek kayıt ancak 7. adımda önek boşalınca başlar. Deploy sonrası
   `/health/revision` commit hash'i push edilenle aynı mı kontrol et.
5. frontend: `SITE_URL=https://escay.co`, `MEDUSA_BACKEND_URL` iç ağ adresinde kalır (`http://<backend servis adı>:9000`; escay.co'da `/store` dışarı açık değil), `COOKIE_SECURE` sil → **rebuild** (NEXT_PUBLIC_* gömülü).
6. landing: `NEXT_PUBLIC_SHOP_URL=https://escay.co`, `NEXT_PUBLIC_SITE_URL=https://escay.com.tr`, `NEXT_PUBLIC_GTM_ID=GTM-PF7R2XGB` → rebuild. GA4'ü GTM'den bağla (kodda doğrudan `G-` verme). SPA için GTM'de `page_view` özel etkinlik tetikleyicisi veya History Change kullan.
7. **Canlı PayTR (ayrı adım, kimlikler girilince):** `PAYTR_MERCHANT_*` canlı değerler, `PAYTR_OID_PREFIX=` (boş),
   `PAYTR_TEST_MODE=0`, `PAYTR_MOCK` satırını sil. Üçü birlikte değişir; boot'taki env doğrulaması
   (`src/modules/paytr/env-guard.ts`) `TEST_MODE=0 + önek dolu`, `TEST_MODE tanımsız` ya da `mock açık`
   görürse backend başlamaz — Dokploy log'unda `[paytr/env]` satırına bak. Sonra 1 TL gerçek ödeme + panelden iade.
8. Postgres Backups → S3, `0 3 * * *`, restore testi; cron'a başarı sinyali (heartbeat ping) ekle —
   sessiz kalan cron Mareen'de haftalarca fark edilmedi (K10).

## DHL sandbox simülasyonu (staging)

Admin panelde her kargo/iade durumunu sahte siparişlerle görmek için. **Yalnız staging'de**
(`PAYTR_OID_PREFIX=STG` olan ortam): sahte siparişler veritabanına yazılır, stok ayırır, mail gönderir.

1. Backend ortam değişkenleri, sonra yeniden deploy:
   ```
   SHIPPING_CARRIER=dhl
   SHIPPING_CARRIER_TEST_MODE=true
   DHL_ENV=sandbox
   DHL_SANDBOX_CLIENT_ID=…  DHL_SANDBOX_CLIENT_SECRET=…
   DHL_SANDBOX_CUSTOMER_NUMBER=…  DHL_SANDBOX_PASSWORD=…
   ```
2. Backend container terminali:
   ```
   npm run setup:turkey:prod            # kargo seçeneği → carrier_carrier
   npm run smoke:carrier:prod           # tek paket: aç → durum → etiket → iptal
   SIM_EMAIL=<maillerin gideceği adres> npm run dhl:simulate:prod
   ```
   Sandbox yavaştır; 15 senaryo 10–20 dk sürebilir. Özet tablosu log sonunda.
3. Admin → Siparişler / İadeler / Logs. Tek siparişi ilerletmek:
   `npm run dhl:simulate:prod -- set <sipariş no> <kod>` (1 hazırlandı, 2 transfer, 3 şubede,
   4 dağıtımda, 5 teslim, 6 teslim edilemedi, 7 geri geliyor, 8 destek). Liste: `-- list`.
4. Bitince: `npm run dhl:simulate:prod -- clean` (DHL sandbox kayıtlarını ve iptal edilebilen
   siparişleri iptal eder; kargoya verilmiş/teslim edilmiş siparişler kayıtta kalır).

Simülasyon `DHL_ENV=prod` iken ve `SHIPPING_CARRIER_TEST_MODE=false` iken çalışmayı reddeder.
Tüm senaryoların API düzeyinde testi: `npm run dhl:sandbox-suite:prod` (veritabanına dokunmaz).
