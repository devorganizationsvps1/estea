# Es Çay — Açık kararlar ve seçilen geçici değerler

Blueprint §13'teki kararların durumu. "Geçici değer" sütunu kodda şu an ne olduğunu söyler;
karar verilince ilgili dosyalar güncellenir. Son güncelleme: 2026-11-02.

| # | Karar | Geçici değer (kodda) | Nerede değişir |
|---|---|---|---|
| K1 | Kargo firması ve API durumu | **DHL eCommerce Türkiye, doğrudan Apizone** (2026-11-04; Geliver yok). Adaptör resmi swagger'a göre yazıldı, 39 senaryo birim testli (2026-11-06, `adapters/dhl`, `docs/DHL-APIZONE.md`); **gerçek API henüz çağrılmadı**. `SHIPPING_CARRIER` boşken elle kargo sürer. Kalan: Es Çay'ın kendi DHL hesabı + Apizone uygulaması (sandbox + prod, abonelikler), sunucu IP yetkisi, `npm run dhl:error-codes`, `npm run smoke:carrier` (sandbox teyit listesi), tek paket şube testi, etiket yazıcısı (Zebra/ZPL mi PDF mi), iade ücreti alıcıda onayı. | `docs/DHL-APIZONE.md`, `apps/backend/src/modules/carrier/README.md`, `.env.template` (SHIPPING_*, DHL_*, RETURN_*), koli profili `SHIPPING_PACKAGE_DEFAULT` |
| K2 | Çay KDV oranı | `KDV_RATE=1` (%1, gıda listesi varsayımı — **mali müşavir teyidi şart**) | `.env.template` (KDV_RATE, PARASUT_DEFAULT_VAT_RATE), storefront `NEXT_PUBLIC_VAT_RATE`, seed region tax rate |
| K3 | Havale/EFT açık mı, banka bilgileri | **Kapalı, kullanılmayacak (2026-11-07): satış yalnız kartla (PayTR).** Kod silinmedi, giriş noktaları yorum satırında: `medusa-config.ts` sağlayıcı kaydı, `api/store/bank-transfer/route.ts`, storefront `checkout-actions.ts` `loadCheckoutBootstrap`. Env tek başına açmaz. | `.env.template` BANK_TRANSFER_* → `npm run enable:bank-transfer:prod` |
| K4 | Sabit kargo ücreti / ücretsiz eşik | 149,90 TL sabit, eşik yok (`FREE_SHIPPING_THRESHOLD=0`) | `.env.template` SHIPPING_FLAT_PRICE / FREE_SHIPPING_THRESHOLD → `npm run seed` iki seçeneği kurallarla kurar |
| K5 | İade/değişim kapsamı (gıda istisnası) | Mareen RMA akışı korunuyor; iade sebepleri çaya uyarlandı (`wrong_variant`, "ambalajı açılmamış"); yasal metin **taslak**, hukukçu onayı yok. Üyelik Sözleşmesi (2026-11-11) de taslak: sürümü `-draft` bittiği sürece noindex ve sitemap dışı; kayıtta zorunlu kutu (18 yaş + kabul), sürüm ve tarih müşteri metadata'sına yazılır. İade ve Teslimat sayfalarına 11 Kasım'da yeni taahhütler eklendi (3 iş günü iade incelemesi, 5 iş günü kargo, stok yoksa 3 gün bildirim + 14 gün iade); onayda bunlar da gözden geçirilmeli | `shared/legal-contracts.ts` (CONTRACT_TEXT_VERSION `-draft`), storefront `lib/legal.ts` (MEMBERSHIP_TERMS, POLICY_UPDATED_AT), seed RETURN_REASONS, storefront iade politikası sayfası |
| K6 | Varyant modeli (gramaj/aroma) | Kategoriler: siyah-cay, yesil-cay, bitki-cayi, harmanlar, hediye; etiket/fiş seçenek adını olduğu gibi basar (Gramaj/Paket) | seed kategorileri, storefront `spec-labels.ts`, BizimHesap ürün kimliği SKU eşleştirmesi (her varyanta SKU) |
| K7 | Omnisend/Meta/GA4/Ads/Pixel/Clarity/CookieYes hesapları | Hepsi env ile; kodda **hiç** sabit ID yok (boşsa kapalı) | `.env.template` (backend 8.7, storefront NEXT_PUBLIC_*), `Dockerfile.storefront` ARG'ları |
| K8 | Domain ve e-posta | Storefront `escay.co`, kurumsal `escay.com.tr` (landing); ayrı API alan adı yok, backend `escay.co` altında yol kurallarıyla açılır (admin yolu, `/admin`, `/auth`, `/paytr/callback`, `/parasut`; `docs/DOKPLOY-ENV.md`); e-posta `info@esteacay.com` **yer tutucu** | storefront `lib/site.ts`/`company.ts`/`next.config.ts`, backend `emails/company.ts`, `shared/legal-contracts.ts`, `.env.template` CORS/SMTP |
| K9 | Çoklu dil | Yok — yalnız TR (i18n iskeleti kaldırıldı) | — |
| K10 | Hata izleme / uptime / yedek doğrulaması | Yok; kurulumda `/health` + `/health/revision` + `/api/build-info` uptime monitörü, **yedek cron'una başarı sinyali** (heartbeat ping ya da `ops_event`) ve aylık restore provası — Mareen'de cron haftalarca sessizce çalışmadı | §7.7, `apps/backend/scripts/README-backup.md` |
| K11 | Sipariş ne zaman oluşur | **Karar (2026-11-05): kart ödemesinde sipariş ödeme başarılı olunca oluşur.** Ödeme öncesi yalnız `paytr_checkout` kaydı açılır, sepet açık kalır, stok düşmez. Geç bildirim bu kayıttan sahibini bulur; bildirim gelmezse iş PayTR'ye sorar. Havale eski yolda (sipariş hemen). Ayrıntı aşağıda. | `src/lib/paytr-checkout.ts`, `src/jobs/reconcile-paytr-checkouts.ts`, `src/api/paytr/callback/route.ts`, storefront `lib/checkout-actions.ts`, `PaytrResultPoller` |
| K12 | Mail sağlayıcı (Gmail SMTP mi, işlemsel servis mi) | Gmail SMTP varsayımı (`SMTP_HOST=smtp.gmail.com`), `info@esteacay.com` hesabı **yok**. Gmail günlük limiti toplu mail günlerinde takılır; sağlayıcı değişirse yalnız `SMTP_*` değişir. `SMTP_PASS` boş ya da yer tutucuysa hata loglanır, mail gitmez; canlıda sunucu açılışta doğrulanır. Gönderilemeyen sipariş onayı 15 dk'da bir, en çok 8 deneme tekrarlanır; çözülmeyen her mail türü için Logs + zil uyarısı (`mail.failed`, liste değiştikçe). Diğer mailler tekrar denenmez (içerik saklanmıyor). **Kalan:** `info@esteacay.com` hesabı + uygulama şifresi, alan adında SPF/DKIM/DMARC, `SMTP_TEST_TO=<adres> npm run test:emails`. | `.env.template` 8.4, `src/modules/smtp-notification`, `lib/notify.ts`, `lib/failed-emails.ts`, `jobs/process-failed-emails.ts` |
| K13 | Staging ortamı | Tek Dokploy projesi (`estea / production`), staging yok. Staging açılırsa **ayrı proje + ayrı sırlar**, `PAYTR_OID_PREFIX=STG` (PayTR iade, Omnisend, CAPI ve **Paraşüt dry-run** bu işaretle kapanır), mümkünse ayrı IP | `docs/DOKPLOY-ENV.md`, `src/modules/parasut/options.ts` (`isNonProdDeployment`) |
| K14 | Fatura: Paraşüt | **BizimHesap iptal edildi, Paraşüt'e dönüldü (2026-11-24).** Sebep: pazaryeri satışı var, Shopside faturayı Paraşüt'ten kesiyor; iki muhasebe programı olmaz. Satış faturası teslimden sonra kesilir (`delivery.created`): cari → satış faturası → e-arşiv / e-fatura (VKN e-fatura mükellefiyse) → müşteriye fatura maili. Es Çay'ın kendi hesabı; kimlikler boşken mock, `PARASUT_DRY_RUN` ya da `PAYTR_OID_PREFIX` doluyken yalnız taslak açılır. Çift fatura koruması: sipariş kilidi; satış faturası isteği kör tekrar edilmez, sonucu belirsizse `unknown` olur ve admin Paraşüt'te kontrol edip onaylamadan gitmez; satış faturası açıldıysa tekrar deneme yalnız resmileştirir; toplamı tutmayan fatura gönderilmez (adet başına 1 kuruş yuvarlama payı). İade faturası varsayılan olarak Paraşüt'ten elle kesilir (admin maili + `invoice.refund_manual`); `PARASUT_REFUND_INVOICE_AUTO=true` API'den keser ama **uç gerçek hesapta doğrulanmadı**. **Giriş (2026-11-26):** Paraşüt password grant'i kaldırdı; kod Authorization Code + PKCE'ye geçti. Kimlikler env'de (client id/secret, firma no), bağlantı Admin → Paraşüt → "Paraşüt'e bağlan" ile entegrasyon kullanıcısının bir kez onayıyla kurulur; refresh token `parasut_connection` tablosunda. Aynı gün devhub OpenAPI'ye göre düzeltilenler: e-belge 202 + trackable job olarak beklenir, numara `active_e_document`'tan; e-faturada `invoice` ilişkisi + `scenario` + `to`; alıcı kontrolü `e_invoice_inbox_checks` (eski uç deprecated), kontrol edilemezse e-arşive düşülmez; `order_date` eklendi (order_no ile zorunlu); `external_reference_key` ile çift fatura Paraşüt tarafında da engellenir ve `unknown` kendiliğinden çözülür; PDF adresi süreli → imzalı kalıcı bağlantı. **Bekleyen:** Paraşüt API başvurusu — geri dönüş adresi olarak `https://escay.co/parasut/oauth/callback` (ve yerel deneme için `http://localhost:9000/parasut/oauth/callback`) yazılacak, başvurudan sonra değişmez; paket (rate limit, aylık kota: stok eşitlemesi ayda ~9.000 tur yapar); Paraşüt'te yalnız entegrasyona ayrılmış kullanıcı; firma no, e-arşiv/e-fatura aktivasyonu, e-fatura senaryosu (varsayılan temel) mali müşavirle; ilk taslak denemesi `npm run test:parasut:draft`, ürün eşleştirme `npm run parasut:product-match`. İade faturasının (`item_type: refund`) orijinal faturaya bağlanma biçimi OpenAPI'de yok; otomatik iade kapalı kalır. | `src/modules/parasut`, `src/lib/parasut-*.ts`, `src/lib/invoice-customer.ts`, `docs/DOKPLOY-ENV.md` |
| K15 | Stok: Paraşüt + Shopside | **Stok sahibi Paraşüt (2026-11-24; önceki sahip BizimHesap'tı).** 5 dakikada bir: Medusa hedefi = Paraşüt stoğu (`stock_count`, ürün kodu = SKU) − kargolanmış ama satış faturası açılmamış site adetleri − Shopside'da faturası kesilmemiş pazaryeri siparişleri (durum 1/2). Ardından Medusa'nın satılabilir adedi (stok − rezerve) Shopside'a yazılır; site siparişi kargolanmadan pazaryerinde de düşer. Satış faturası resmileşmese de Paraşüt stoğunu düşürdüğü için ölçüt e-belge değil açılmış satış faturasıdır (`parasut_invoice.invoice_id` + `items`). `PARASUT_STOCK_APPLY=true` olmadan Medusa'ya, `SHOPSIDE_STOCK_APPLY=true` olmadan Shopside'a yazılmaz (yalnız rapor). Paraşüt'te bulunmayan ya da stok takibi kapalı SKU sıfırlanmaz, raporlanır; eşleşenlerin yarısından fazlasını sıfırlayacak tur yazılmaz; Shopside siparişleri okunamazsa tur hiç yazmaz. **Gerçek API henüz çağrılmadı.** Teyit bekleyen: Paraşüt ürün yanıtında `stock_count` alanı; satış faturasının stoğu düştüğü; Shopside'ın kendisi de Paraşüt stoğunu pazaryerlerine itiyorsa bizim yazmamız gereksizdir (o zaman `SHOPSIDE_STOCK_APPLY` kapalı kalır). İlk bağlantı: `npm run test:stock`. Açıkken admindeki elle stok değişikliğinin üzerine yazılır. | `src/lib/stock-plan.ts`, `src/lib/stock-sync.ts`, `src/jobs/sync-stock.ts`, `src/modules/shopside/stock.ts` |
| K16 | Pazaryeri: Shopside | **Pazaryeri siparişleri Shopside'da yönetilir, Medusa'ya sipariş olarak alınmaz (2026-11-24).** Shopside (Paraşüt'ün pazaryeri paneli) Trendyol / Hepsiburada / N11 vb. siparişlerini toplar ve faturasını Paraşüt'ten keser. API'sinde dışarıdan sipariş oluşturma ucu yok; site siparişi Shopside'a gitmez, site faturası doğrudan Paraşüt API'sinden kesilir. Backend Shopside'a yalnız stok için bağlanır (K15). Dokümanda yanıt örneği ve test ortamı yok (yayın 2023-01); alan adları adaylarla okunur, `SHOPSIDE_*_FIELD` ile ezilir. Kimlik boşken kapalı. **Bekleyen:** Shopside hesabı + API bilgileri (Profil → API Bilgileri), `npm run test:shopside` ile gerçek yanıt biçimi, `order/list` ve `product/list` `process_id` anlamı, Shopside ürünlerinde stok kodunun Medusa SKU'su ile aynı olması. | `src/modules/shopside`, `src/scripts/test-shopside.ts` |
| K17 | İade reddi ve reddedilen ürünün akıbeti | **Karar (2026-11-25): geri gönderim kargosu bizden, müşteri onayıyla imha seçeneği var, teslim alınmayıp bize dönen paket 14 gün bekletilir.** Ret iki durum: *paket gelmeden* (kargo firmasındaki iade kodu iptal edilir, müşteriye "göndermeyin" maili; paket yoldaysa ret durur) ve *inceleme sonrası* (sebep listeden, en az bir fotoğraf zorunlu; mailde müşteriye gider). İncelenip reddedilen ürün ve kısmi kabulde kabul edilmeyen adet `return.metadata.escay_send_back` kaydına düşer: admin "Müşteriye geri gönder" (adaptör varsa gönderi teslimat adresine açılır, yoksa takip no elle) ya da yazılı onay notuyla "imha". Teslim alınmayan paket bize dönünce (yoklama ya da elle) müşteriye bildirilir, 14 gün sonra kayıt kapanır ve son bildirim gider; ürün depoda kalır, yeniden gönderilebilir. Geri gönderim Medusa fulfillment'ı değildir (stok rezervasyonu istemesin); durumu `track-send-backs` işi (30 dk) izler. **Bekleyen:** DHL'de gerçek geri gönderim denemesi (sandbox/canlı; durum 7 "göndericiye geri geliyor" bu kayıtta görülmedi), İade ve Geri Ödeme Politikası metnine geri gönderim / imha / 14 gün maddesi (hukuk teyidi), fotoğrafların kalıcılığı için S3 (yoksa container diskinde, deploy'da silinir). | `src/lib/return-rejection.ts`, `return-rejection-plan.ts`, `return-send-back.ts`, `return-code-cancel.ts`, `src/jobs/track-send-backs.ts`, `api/admin/returns/[id]/send-back`, admin `send-back-panel.tsx`, `shared/return-status.ts` |

## K11 — Kart ödemesinde sipariş yaşam döngüsü

Kullanıcı kararı (2026-11-05): çift sipariş ihtimali kalkacak, geç gelen onay bildirimi kaçmayacak.

| Adım | Ne olur | Sipariş | Stok |
|---|---|---|---|
| Ödeme ekranı açılır | `paytr_checkout` kaydı (`pending`): numara, sepet, tutar, ürünler. Kayıt, müşteriye gösterilecek iframe token'ının oturumuna yazılır; sepetin oturumu değişmişse (ikinci sekme) 409 `stale_token`, müşteri ödemeye yeniden geçer. Kayıt yazılamazsa ekran açılmaz | yok | düşmez |
| PayTR **failed** | yalnız sayaç; müşteri aynı ekranda ya da aynı sepetle tekrar dener | yok | düşmez |
| PayTR **success** | para önce kayda yazılır (`paid`) → sipariş oluşur → tahsilat kaydedilir (`completed`) → mail, kargo; fatura teslimde | oluşur | düşer |
| Bildirim gelmez | `reconcile-paytr-checkouts` (5 dk): ilk 2 saat her tur, 48 saate kadar saatte bir PayTR durum sorgusu; ödenmişse aynı yol, Logs'a uyarı | oluşur | düşer |
| 48 saat sonra | `expired`, sorgu durur. Bildirim yine de gelirse işlenir | oluşur | düşer |

Para alınıp sipariş açılamayan durumlar. **Hiçbirinde otomatik iade yok**, hepsinde `[KRİTİK]` mail + Logs:

| Durum | Davranış |
|---|---|
| Stok bitmiş / geçici hata | `paid` kalır, iş her 5 dk dener (uyarı bir kez). Stok gelince sipariş açılır. PayTR'de iade görülürse `refunded`, deneme durur. 3 gün olmazsa `review` |
| Aynı sepet iki ekrandan ödendi | tek sipariş; ikinci ödeme `review` (`duplicate_payment`), PayTR panelinden iade edilir |
| Ödeme sırasında sepet değişti | `review` (`cart_changed`); ödenen ürünler kayıtta, elle karar |
| Tutar tutmuyor | `review` (`amount_mismatch`) |
| Para birimi TL değil | `review` (`currency_mismatch`); kuruşu denk gelen başka birim sipariş açmaz |
| Sipariş açılmış ama iptal edilmiş, tahsilat eksik | `review` (`order_canceled`); iptal siparişe tahsilat yazılmaz |
| PayTR panelinden iade edilmiş (`pending` ya da `paid`) | `refunded`; sipariş açılmaz, deneme durur |

Para alınmayan özel durum: **canlı modda test kartı** (`PAYTR_TEST_MODE=0`, bildirimde ya da durum sorgusunda `test_mode=1`) → sipariş açılmaz, kayıt `expired` (`last_error` `test_mode:` ile başlar), Logs'a `payment.failed`, sonuç sayfası `not_paid` → "Ödeme alınamadı", sepet açık kalır.

Müşteri tarafı: sonuç sayfası `completed` → onay, `processing` → bekler (90 sn sonra sepet bırakılır ama ödenen sepet kimliği `_escay_paytr_cart` çerezinde kalır; geç bildirim sonrası yenileme yine onaya gider), `attention` (`review` / `refunded`) → "ödemeniz alındı, sipariş inceleniyor, yeniden ödemeyin".

Kilitler Redis'te (`@medusajs/medusa/locking-redis`, `medusa-config.ts`): aynı numara için callback / durum sorgusu / temizlik işi süreçler arası sıralanır; `expired` yazımı kilit altında ve yalnız hâlâ `pending` ise. Prod'da `REDIS_URL` şart (event-bus zaten istiyor).

Sıra bilinçli: Medusa'nın `processPaymentWorkflow`'u önce capture edip sepeti sonra tamamlar ve tamamlama hatasını yutar; capture edilmiş ödemede `completeCart` telafisi parayı PayTR'den otomatik iade etmeye çalışır. Bu yüzden önce sipariş (`completeCartWorkflow`), sonra tahsilat.

Bilinen bedel: stok ödeme öncesi rezerve edilmez, son adetler için aynı anda ödeyen iki müşteriden biri "stok bitmiş" durumuna düşebilir. Müşteri ödeme öncesinde sipariş numarası görmez.

Doğrudan mağaza API'siyle ödenmemiş sepet tamamlanamaz (`authorizePayment` → `requires_more`). Kimliksiz / mock stub oturumlar yerel test için eski yolda kalır; `cancel-unpaid-paytr-orders` yalnız onlar için durur.

**Durum (2026-11-06): kod tarafı kapandı.** Gerçek PayTR ile test modunda denendi: mağaza checkout'u → gerçek `get-token` → iframe'de test kartıyla ödeme → PayTR bildirimi (panel URL'i henüz bize bakmadığı için `inject-paytr-callback` ile aynı gövde/hash) → sipariş #18 oluştu, tek capture, mock fatura, onay maili. Hash/tutar formülleri (61 kontrol), callback simülasyonu (33/33, mock), uçtan uca smoke (23/23), HTTP entegrasyon (`paytr-order-on-success` 14/14, yaşam döngüsü/havale/sepet 17/17) geçiyor. Gerçek PayTR'ye **denenmeyen** tek şey: `durum-sorgu` ucu (entegrasyon testinde stub ile); canlıda bildirim kapalıyken ilk 3 dk sonra Logs'ta `status_query` kaynaklı `payment.succeeded` görülmeli.

**Canlıya geçiş için kalan (kod değil, kurulum):**
1. PayTR paneli → Bildirim URL: `https://escay.co/paytr/callback` (`docs/DOKPLOY-ENV.md` Dönem B adım 1–2; önce `curl -X POST` ile "bad hash" görülmeli).
2. Canlı kimlikler + env üçlüsü birlikte: `PAYTR_MERCHANT_*`, `PAYTR_OID_PREFIX=` (boş), `PAYTR_TEST_MODE=0`, `PAYTR_MOCK` silinir (Dönem B adım 7; env-guard aksi halde backend'i başlatmaz).
3. Deploy'da `paytr_checkout` migrasyonu (`medusa db:migrate`, prebuild'de var) ve `REDIS_URL`.
4. 1 TL gerçek ödeme + panelden iade; Logs'ta `payment.succeeded`, admin'de tek capture.

Bilerek açık bırakılan: kayıt adımı atlanmış oturumda (yalnız doğrudan Store API istemcisi) sepet-değişti koruması çalışmaz; callback'teki eski oturum yolu stub/lokal için duruyor; elle işlem ekranı (`review` listesi) yok, şimdilik mail + Logs + PayTR paneli.

Test: `integration-tests/http/paytr-order-on-success.spec.ts`, `modules/paytr-checkout/__tests__`, `modules/paytr/__tests__/service-order-on-success.unit.spec.ts`, `api/paytr/callback/__tests__`; betikler `npm run test:paytr`, `test:paytr:token`, `test:paytr:callback`, `test:paytr:inject`, `test:smoke:full`.

## PayTR dersleri (Mareen) — uygulama durumu

| Ders | Durum | Nerede |
|---|---|---|
| Callback ucu DNS'ten önce ayakta, panel URL'i önceden test | Kurulum adımı | `docs/DOKPLOY-ENV.md` Dönem B 1–3 |
| Geç success'te iade değil, uyarı + elle inceleme | **Yapıldı** (tüm tutarsız success türleri için) | `callback/route.ts` `compensateOrThrow`, `PAYTR_CALLBACK_AUTO_REFUND` |
| Failed'da yalnız sayaç; idempotency sadece success | **Yapıldı** | `callback/route.ts`, `modules/paytr/callback-state.ts`, temizlik işi |
| Sipariş–ödeme oturumu / ödenmemiş sipariş yaşam döngüsü, çift sipariş | **Yapıldı (2026-11-05)** — sipariş ödeme başarılı olunca oluşur | K11 |
| Geç / gelmeyen bildirim | **Yapıldı (2026-11-05)** — kalıcı `paytr_checkout` kaydı + PayTR durum sorgusu işi | K11 |
| Admin "yine de devam et" / force ile yanlış `merchant_oid` | Portta yok — admin'de `merchant_oid` yazan uç yok; eklenirse tutar + numara doğrulaması zorunlu | — |
| Env varsayılanları tuzak; boot'ta doğrulama | **Yapıldı** — prod'da `PAYTR_TEST_MODE` tanımsız / canlı+önek / canlı+mock → backend başlamaz | `modules/paytr/env-guard.ts`, `.env.template` |
| Taksitte tutar kontrolü `payment_amount` ile | **Yapıldı** (hash `total_amount`, karşılaştırma ve capture `payment_amount`) | `callback/route.ts` |
| Log'larda `[object Object]` | **Yapıldı** | `formatUnknownError`, `describeError` |
| Kilit süreç içi / ttl yok sayılıyor; ikinci replika kilidi görmez | **Yapıldı (2026-11-06)** — Redis kilit sağlayıcısı, `expired` koşullu | `medusa-config.ts`, `order-guards.ts` `resolveLocking` |
| Para birimi doğrulanmıyor; iptal siparişe capture; panelden iade sonrası sipariş | **Yapıldı (2026-11-06)** — `currency_mismatch`, `order_canceled`, `pending` dalında iade kontrolü | `settle-rules.ts`, `paytr-checkout.ts` |
| Müşteri sonuç sayfasında yanlış/boş bilgi (review'da "e-posta gelecek", 90 sn sonra sorgu kopuyor) | **Yapıldı (2026-11-06)** — `attention` durumu, ödenen sepet çerezi | `status/route.ts`, `PaytrResultPoller`, `checkout-actions.ts` |
| İki sekme: ödenen token ile kaydedilen oturum farklı | **Yapıldı (2026-11-06)** — kayıt token'a bağlı, 409 `stale_token` | `register/route.ts`, `paytr-checkout.ts` |

## Şirket künyesi (landing `content.ts`'ten)

Hamzalı Çay Gıda Tur. ve İnş. A.Ş. · Balaban Mah. Uğurlu Cad. No: 9, Merkez, Hayrat / Trabzon · 0462 692 30 61 ·
Instagram/Facebook `esteacay`. MERSİS / vergi no / KVKK sorumlusu bilgisi yok → yasal sayfalar TODO.

## Mareen dersleri (fatura / pazarlama / altyapı) — Es Çay'daki durumu

Kaynak: Mareen kapanış notları (2026-10-30), blueprint §11 madde 39–49. "Durum" kodda bugün ne olduğunu söyler.

| Ders | Durum | Kalan iş |
|---|---|---|
| Paraşüt'te çift ürün (ad değişiminde yeni kayıt, kod boş) | **Yapıldı** — `ensureProduct` önce `code` (SKU), sonra birebir ad; DRY-RUN'da ürün oluşturma kapalı | Katalogda her varyanta SKU (K6); canlı ilk satış öncesi `parasut-product-match` raporu |
| Paraşüt API: TRL, satır başı ürün referansı, 429 "N saniye" gövdesi | **Yapıldı** — `toParasutCurrency`, `retryAfterMs`, retry/backoff | — |
| KDV hariç birim fiyat yuvarlaması, çay oranı farklı | **Yapıldı (2026-10-30)** — %1 testleri eklendi; `mapMedusaTaxRateToVat(1)` %100 döndürüyordu, düzeltildi | K2 teyidi gelince `KDV_RATE`/`PARASUT_DEFAULT_VAT_RATE`/`NEXT_PUBLIC_VAT_RATE` tek değer |
| Test ortamında gerçek e-fatura (#59) | **Yapıldı (2026-10-30)** — `PAYTR_OID_PREFIX` doluyken dry-run zorlanır; test script'leri dry-run kapalıysa reddeder | Canlıya geçişte önek boşaltma adımı `DOKPLOY-ENV.md` Dönem B'de |
| Arşiv siparişleri Medusa siparişi olarak içe alınca subscriber tetiklendi | **Sorun yok** — sipariş importu yok, yalnız ürün importu (`import-wc-products`) | Arşiv gerekirse ayrı tablo, `order`'a yazılmaz |
| Trendyol stok çakışması | **Yapıldı (2026-11-24)** — pazaryerleri Shopside üzerinden; stok sahibi tek sistem Paraşüt, Medusa ve Shopside ondan beslenir (K15, K16) | Gerçek hesapla `test:stock` / `test:shopside` |
| CookieYes banner'ı hidrasyonu bozdu, takip hiç yüklenmedi | **Yapıldı** — `afterInteractive`, takip onaya bağlı, ID boşsa yüklenmez | K7 açılışında "onay verilmedi" oranını izle |
| Omnisend sandbox yok, staging adresleri gerçek hesaba düştü | **Yapıldı** — `OMNISEND_TEST_EMAILS` allowlist, canlı dışı ortamda liste dışına gönderim yok | Test e-posta listesi K7 ile |
| GTM + kod çift sayım | **Yapıldı** — GTM container yok, tek kaynak `Analytics.tsx` | GTM açılırsa koddaki gtag kapatılır |
| SMTP_PASS boş, info@ yok, idempotency "not found" | **Kısmen** — boş şifrede uyarı, `createNotificationIdempotent` var | K12 sağlayıcı kararı, K8 hesap + SPF/DKIM/DMARC |
| Staging/prod aynı IP, build bilgisi "unknown", eski .js | **Kısmen** — `GIT_COMMIT`/`CACHE_BUST` build arg, `/health/revision`, `/api/build-info`; `.js` kopyaları yok | K13 staging ayrımı; deploy sonrası commit hash kontrolü rutin |
| Gözlem yok, yedek cron'u sessiz | **Kısmen** — `ops_event` + admin Logs var; backup/restore script'leri var | K10: uptime monitörü, yedek heartbeat'i, restore provası |
| S3 ACL, WP'ye bağlı thumbnail'lar | **Yapıldı** — `acl: false`; görseller kendi kökünden | Canlıdan önce S3 doldur (boşsa container diski, kalıcı değil) |
