import { loadEnv, defineConfig } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

// Veritabanı TLS'i. Dokploy iç ağındaki Postgres'te (postgres:5432) TLS yok →
// DATABASE_SSL tanımsız/false iken kapalı. Dış/yönetilen bir Postgres'e
// geçilirse DATABASE_SSL=true: sertifika doğrulanır (rejectUnauthorized),
// özel CA gerekirse DATABASE_SSL_CA (PEM metni; \n kaçışları kabul edilir).
function databaseSsl(): false | { rejectUnauthorized: true; ca?: string } {
  const flag = (process.env.DATABASE_SSL ?? "").trim().toLowerCase()
  if (flag === "" || flag === "false" || flag === "0") return false
  if (flag !== "true" && flag !== "1" && flag !== "require") {
    throw new Error(`DATABASE_SSL geçersiz: "${process.env.DATABASE_SSL}" (true | false bekleniyor)`)
  }
  const ca = process.env.DATABASE_SSL_CA?.replace(/\\n/g, "\n").trim()
  return ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true }
}

// JWT_SECRET / COOKIE_SECRET tanımsızsa Medusa "supersecret" kullanır; bunu yalnız
// NODE_ENV=production engeller. NODE_ENV Dokploy'da ezilirse açık geri gelir →
// sunucu yerel olmayan bir veritabanına bağlanıyorsa (ya da production'da) zayıf
// veya eksik sır ile açılmayı reddet. `medusa build` DATABASE_URL olmadan çalışır,
// yerel geliştirme localhost kullanır; ikisi de etkilenmez.
function assertStrongSecrets(): void {
  const dbUrl = process.env.DATABASE_URL ?? ""
  let dbHost = ""
  try {
    dbHost = dbUrl ? new URL(dbUrl).hostname : ""
  } catch {
    dbHost = ""
  }
  const localDb = dbHost === "" || dbHost === "localhost" || dbHost === "127.0.0.1" || dbHost === "::1"
  const isProd = process.env.NODE_ENV === "production" || process.env.NODE_ENV === "prod"
  if (!isProd && localDb) return

  const weak = new Set(["supersecret", "secret", "test", "changeme", "change-me", "change-me-jwt-secret", "change-me-cookie-secret"])
  const problems: string[] = []
  for (const name of ["JWT_SECRET", "COOKIE_SECRET"] as const) {
    const value = (process.env[name] ?? "").trim()
    if (!value) problems.push(`${name} tanımsız`)
    else if (weak.has(value.toLowerCase())) problems.push(`${name} varsayılan/yer tutucu değerde`)
    else if (value.length < 32) problems.push(`${name} 32 karakterden kısa`)
  }
  if (!problems.length && process.env.JWT_SECRET!.trim() === process.env.COOKIE_SECRET!.trim()) {
    problems.push("JWT_SECRET ile COOKIE_SECRET aynı")
  }
  if (problems.length) {
    throw new Error(`Güvensiz oturum sırları (${problems.join("; ")}). Üret: openssl rand -base64 32`)
  }

  // Mail linkleri, logo ve şifre sıfırlama adresi STOREFRONT_URL'den kurulur; boşsa
  // müşteriye http://localhost:3025 linki gider (container içinde 0.0.0.0 dersi).
  let storefrontHost = ""
  try {
    storefrontHost = new URL((process.env.STOREFRONT_URL ?? "").trim()).hostname
  } catch {
    storefrontHost = ""
  }
  if (!storefrontHost || ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(storefrontHost)) {
    throw new Error(
      "STOREFRONT_URL tanımsız ya da yerel adres; mail linkleri müşteriye çalışmayan adresle gider. Ör. STOREFRONT_URL=https://escay.co"
    )
  }
}

assertStrongSecrets()

/** "/yonetim-x7k" biçimine getirir; boşsa Medusa varsayılanı /app. */
function adminPath(): `/${string}` {
  const raw = (process.env.MEDUSA_ADMIN_PATH ?? "").trim().replace(/^\/+|\/+$/g, "")
  return raw ? `/${raw}` : "/app"
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Medusa yerel olmayan hostlarda SSL'i rejectUnauthorized:false ile zorlar;
    // bunun yerine açıkça seçiyoruz (bkz. databaseSsl).
    databaseDriverOptions: {
      connection: {
        ssl: databaseSsl(),
      },
    },
    redisUrl: process.env.REDIS_URL,
    workerMode: (process.env.MEDUSA_WORKER_MODE as "shared" | "worker" | "server") || "shared",
    // Admin oturumu (express-session, Redis). Varsayılan 10 saat sabitti →
    // panel sık sık çıkış yapıyordu. rolling: her istekte süre yenilenir.
    // "Beni hatırla" işaretliyse /auth/session middleware'i 7 güne çıkarır (src/api/auth/remember-me.ts).
    sessionOptions: {
      ttl: 12 * 60 * 60 * 1000, // 12 saat
      rolling: true,
    },
    // HTTP IP admin (no TLS): COOKIE_SECURE=false. HTTPS domain: unset or true.
    cookieOptions: {
      sameSite: "lax" as const,
      secure: process.env.COOKIE_SECURE !== "false",
    },
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      authMethodsPerActor: {
        user: ["emailpass"],
        customer: ["emailpass"],
      },
      // Müşteri e-posta doğrulaması zorunlu (tam JWT doğrulama sonrası); misafir checkout etkilenmez.
      authVerificationsPerActor: {
        user: [],
        customer: [{ entity_type: "email", auth_provider: "emailpass" }],
      },
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    // Panel yolu. Build'e gömülür (Dockerfile ARG MEDUSA_ADMIN_PATH, runtime'a da aynısı taşınır);
    // tahmin edilmesin diye prod'da gizli bir yol verilir, değer repoya yazılmaz.
    path: adminPath(),
    storefrontUrl: process.env.STOREFRONT_URL || "http://localhost:3025",
  },
  modules: [
    {
      // Auth yeniden tanımlanır: doğrulama token TTL'i 24 saat (varsayılan 15 dk).
      // emailpass açıkça listelenmeli (Medusa standart provider'ı).
      resolve: "@medusajs/medusa/auth",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/auth-emailpass",
            id: "emailpass",
          },
        ],
        verification: {
          providers: [
            {
              id: "token",
              options: {
                ttl_seconds: 60 * 60 * 24, // 24 hours
              },
            },
          ],
        },
      },
    },
    {
      resolve: "@medusajs/medusa/cache-redis",
      options: { redisUrl: process.env.REDIS_URL },
    },
    {
      resolve: "@medusajs/medusa/event-bus-redis",
      options: { redisUrl: process.env.REDIS_URL },
    },
    {
      // PayTR callback / reconcile / temizlik kilitleri süreçler arasında geçerli olmalı;
      // bellek içi sağlayıcı ttl'yi yok sayar ve ikinci replika kilidi görmez.
      resolve: "@medusajs/medusa/locking",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: { redisUrl: process.env.REDIS_URL },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "./src/modules/paytr",
            id: "paytr",
            options: {
              merchantId: process.env.PAYTR_MERCHANT_ID,
              merchantKey: process.env.PAYTR_MERCHANT_KEY,
              merchantSalt: process.env.PAYTR_MERCHANT_SALT,
              testMode: process.env.PAYTR_TEST_MODE ?? "1",
              storefrontUrl: process.env.STOREFRONT_URL ?? "http://localhost:3025",
            },
          },
          // Havale / EFT kapalı (2026-11-07): satış yalnız kartla (PayTR). Kod silinmedi;
          // açmak için bu bloğu geri al + BANK_TRANSFER_* env'leri + store/bank-transfer route
          // + storefront checkout-actions.ts loadCheckoutBootstrap.
          // {
          //   // Havale / EFT — provider_id: pp_havale_havale (BANK_TRANSFER_* env'leri).
          //   resolve: "./src/modules/bank-transfer",
          //   id: "havale",
          // },
        ],
      },
    },
    {
      // DİKKAT: Bu blok Medusa'nın varsayılan fulfillment tanımını KOMPLE değiştirir;
      // yerleşik "manual" sağlayıcısı AÇIKÇA tekrar tanımlanmalıdır (ders #8).
      // Kargo firması yokken (SHIPPING_CARRIER boş) seed shipping option'ı manual_manual'a bağlar.
      // Firma seçilince src/modules/carrier/adapters altına adaptör eklenir, env SHIPPING_CARRIER=<kod>
      // ve seed yeniden çalıştırılır → carrier_carrier.
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/fulfillment-manual",
            id: "manual",
          },
          {
            // Generic kargo provider'ı (provider_id: carrier_carrier). Adaptör yoksa
            // createFulfillment yalnızca kayıt açar (carrier: manual).
            resolve: "./src/modules/carrier",
            id: "carrier",
            options: {
              packageProfile: process.env.SHIPPING_PACKAGE_DEFAULT,
              defaultDistrict: process.env.SHIPPING_DEFAULT_DISTRICT,
              fallbackShippingPrice: process.env.SHIPPING_FALLBACK_PRICE,
            },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "./src/modules/smtp-notification",
            id: "smtp",
            options: {
              channels: ["email"],
              host: process.env.SMTP_HOST,
              port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined,
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
              from: process.env.SMTP_FROM,
              secure: process.env.SMTP_SECURE === "true",
            },
          },
          // Admin paneli zil bildirimleri (channel "feed", template "admin-ui")
          {
            resolve: "@medusajs/medusa/notification-local",
            id: "local",
            options: { channels: ["feed"] },
          },
        ],
      },
    },
    {
      resolve: "./src/modules/wishlist",
    },
    {
      // PayTR ödeme denemeleri: sipariş ödeme başarılı olunca oluşur
      resolve: "./src/modules/paytr-checkout",
    },
    {
      // Ödeme / iptal / kargo olay kaydı (admin "Logs")
      resolve: "./src/modules/ops-event",
    },
    {
      // Paraşüt e-arşiv / e-fatura + stok kaynağı. Kimlik yoksa mock (gerçek HTTP yok).
      resolve: "./src/modules/parasut",
      options: {
        clientId: process.env.PARASUT_CLIENT_ID,
        clientSecret: process.env.PARASUT_CLIENT_SECRET,
        companyId: process.env.PARASUT_COMPANY_ID,
        baseUrl: process.env.PARASUT_BASE_URL,
        oauthIssuer: process.env.PARASUT_OAUTH_ISSUER,
        redirectUri: process.env.PARASUT_REDIRECT_URI,
        // prod | staging (boş = prod)
        env: process.env.PARASUT_ENV,
        eInvoiceScenario: process.env.PARASUT_E_INVOICE_SCENARIO,
        defaultVatRate: process.env.PARASUT_DEFAULT_VAT_RATE,
        shippingVatRate: process.env.PARASUT_SHIPPING_VAT_RATE,
        dryRun: process.env.PARASUT_DRY_RUN,
        productCreate: process.env.PARASUT_PRODUCT_CREATE,
        shippingProductId: process.env.PARASUT_SHIPPING_PRODUCT_ID,
        shippingProductCode: process.env.PARASUT_SHIPPING_PRODUCT_CODE,
        stockApply: process.env.PARASUT_STOCK_APPLY,
        stockLocationId: process.env.PARASUT_STOCK_LOCATION_ID,
        stockMaxZeroRatio: process.env.PARASUT_STOCK_MAX_ZERO_RATIO,
      },
    },
    {
      // Shopside (pazaryerleri): açık siparişleri okur, satılabilir stoğu yazar. Kimlik yoksa kapalı.
      resolve: "./src/modules/shopside",
      options: {
        apiKey: process.env.SHOPSIDE_API_KEY,
        apiSecret: process.env.SHOPSIDE_API_SECRET,
        baseUrl: process.env.SHOPSIDE_BASE_URL,
        stockApply: process.env.SHOPSIDE_STOCK_APPLY,
        ordersEnabled: process.env.SHOPSIDE_ORDERS_ENABLED,
        orderListProcessId: process.env.SHOPSIDE_ORDER_LIST_PROCESS_ID,
        productListProcessId: process.env.SHOPSIDE_PRODUCT_LIST_PROCESS_ID,
        openOrderStatuses: process.env.SHOPSIDE_OPEN_ORDER_STATUSES,
        skuField: process.env.SHOPSIDE_SKU_FIELD,
        quantityField: process.env.SHOPSIDE_QUANTITY_FIELD,
        productIdField: process.env.SHOPSIDE_PRODUCT_ID_FIELD,
        orderLinesField: process.env.SHOPSIDE_ORDER_LINES_FIELD,
        maxZeroRatio: process.env.SHOPSIDE_STOCK_MAX_ZERO_RATIO,
      },
    },
    // File module: S3 when S3_BUCKET set, otherwise local static for dev.
    buildFileModule(),
  ],
})

function buildFileModule() {
  const useS3 = Boolean(process.env.S3_BUCKET)
  return {
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        useS3
          ? {
              resolve: "@medusajs/medusa/file-s3",
              id: "s3",
              options: {
                file_url: process.env.S3_FILE_URL,
                access_key_id: process.env.S3_ACCESS_KEY_ID,
                secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
                region: process.env.S3_REGION,
                bucket: process.env.S3_BUCKET,
                endpoint: process.env.S3_ENDPOINT,
                // Bucket policy yalnızca files/* public — admin yüklemeleri de oraya
                // (database-backups/ vb. private kalır)
                prefix: process.env.S3_PREFIX ?? "files/",
                // ACL kapalı bucket (Object Ownership: bucket owner enforced).
                acl: false,
              },
            }
          : {
              resolve: "@medusajs/medusa/file-local",
              id: "local",
              options: {
                upload_dir: "static",
                backend_url: process.env.MEDUSA_BACKEND_PUBLIC_URL
                  ? `${process.env.MEDUSA_BACKEND_PUBLIC_URL.replace(/\/$/, "")}/static`
                  : "http://localhost:9000/static",
              },
            },
      ],
    },
  }
}
