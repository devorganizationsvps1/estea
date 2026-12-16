import type { Metadata, Viewport } from "next"
import Script from "next/script"
// Figtree repoda, next/font ile (preload + kalıcı önbellek); ayrıntı lib/fonts.ts.
// Aileler globals.css :root'ta --font-* değişkenleriyle tanımlı.
import "@/lib/fonts"
import { Analytics } from "@/components/Analytics"
import { Gtm } from "@/components/Gtm"
import { BackToTop } from "@/components/BackToTop"
import { GTM_ID } from "@/lib/gtm"
import RevealInit from "@/components/brand/RevealInit"
import { FavoritesProvider } from "@/components/FavoritesProvider"
import { OmnisendSnippet } from "@/components/OmnisendSnippet"
import { SiteFooter } from "@/components/SiteFooter"
import { SiteHeader } from "@/components/SiteHeader"
import { getLoggedInCustomer } from "@/lib/auth/customer"
import { COOKIEYES_SITE_ID } from "@/lib/consent"
import JsonLd from "@/components/seo/JsonLd"
import { organizationGraph } from "@/lib/seo"
import { siteUrl } from "@/lib/site"
import "./globals.css"
import "@/components/site-header.css"
import "@/components/site-footer.css"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Es Çay mağazası — Karadeniz çayı, fiyat ve stok",
    template: "%s | Es Çay",
  },
  description:
    "Es Çay online mağazası. Siyah çay, yeşil çay, bitki çayları ve harmanlar. Güncel fiyat ve stok ürün sayfasında.",
  alternates: { canonical: "/" },
  // Merchant Center / Search Console — escay.co
  verification: {
    google: "AboaZFMfwYYeRar2lRWHml5u8DYheIlWs7U_EzJhx_w",
  },
  // Omnisend mağaza doğrulaması
  ...(process.env.NEXT_PUBLIC_OMNISEND_BRAND_ID
    ? {
        other: {
          "omnisend-site-verification":
            process.env.NEXT_PUBLIC_OMNISEND_BRAND_ID,
        },
      }
    : {}),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const customer = await getLoggedInCustomer()
  const isLoggedIn = Boolean(customer)

  return (
    <html lang="tr" suppressHydrationWarning>
      <body>
        <JsonLd data={organizationGraph()} />
        {/* CookieYes — hidrasyondan SONRA yüklenir; NEXT_PUBLIC_COOKIEYES_ID boşsa hiç yüklenmez.
            Senkron <head> kurulumunda banner React hidrasyonundan önce <body>'ye
            eklenip hidrasyon uyuşmazlığına (React #418) yol açıyor, React sayfayı
            yeniden çizince banner siliniyordu → ziyaretçi onay veremiyordu.
            Takip script'leri zaten kendi kodumuzda onaya bağlı (Analytics,
            OmnisendSnippet), CookieYes'in otomatik engellemesine ihtiyaç yok;
            daha önce onay vermiş ziyaretçide onay çerezden okunur. */}
        {COOKIEYES_SITE_ID ? (
          <Script
            id="cookieyes"
            src={`https://cdn-cookieyes.com/client_data/${COOKIEYES_SITE_ID}/script.js`}
            strategy="afterInteractive"
          />
        ) : null}
        {GTM_ID ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height={0}
              width={0}
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        ) : null}
        <FavoritesProvider isLoggedIn={isLoggedIn}>
          <div className="site-chrome">
            <div className="site-top">
              <SiteHeader />
            </div>
          </div>
          <main>{children}</main>
          <SiteFooter />
          <BackToTop />
          <RevealInit />
          <OmnisendSnippet />
          <Gtm />
          <Analytics />
        </FavoritesProvider>
      </body>
    </html>
  )
}
