import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Script from 'next/script'
import '@estea/ui/fonts'
import { Analytics } from '@/components/Analytics'
import { Gtm } from '@/components/Gtm'
import { GTM_ID } from '@/lib/gtm'
import { DevLanLinks } from '@/components/layout/DevLanLinks'
import { MetaPixel } from '@/components/layout/MetaPixel'
import { COOKIEYES_SITE_ID } from '@/lib/consent'
import JsonLd from '@/components/seo/JsonLd'
import { organizationGraph } from '@/lib/seo'
import './globals.css'

/** Paylaşım önizlemelerinin mutlak adresi; geçici Dokploy adresinde build argümanıyla verilir. */
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://escay.com.tr').replace(/\/+$/, '')

/** Hero.tsx'teki isConstrainedConnection ile aynı kural. */
const LITE_SCRIPT =
  "try{var c=navigator.connection;if(c&&(c.saveData||/2g|3g/.test(c.effectiveType||'')))document.documentElement.setAttribute('data-lite','')}catch(e){}"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Esçay — Hayrat / Trabzon Karadeniz çayı',
  description:
    'Esçay, Hayrat’taki fabrikasında yüksek Karadeniz yaprağını katkısız harmanlar. Gold, İlk Hasat, Karadeniz ve Tiryaki; satış escay.co üzerinden.',
  icons: { icon: '/favicon.svg' },
  alternates: { canonical: '/' },
  // Search Console — escay.com.tr
  verification: {
    google: 'PpyBdMAc9Z4Uk4cEvgYEG3GDtmv0saWDE3UrVeEZknA',
  },
  openGraph: {
    title: 'Esçay — Hayrat / Trabzon Karadeniz çayı',
    description:
      'Esçay, Hayrat’taki fabrikasında yüksek Karadeniz yaprağını katkısız harmanlar. Gold, İlk Hasat, Karadeniz ve Tiryaki.',
    url: siteUrl,
    locale: 'tr_TR',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: aşağıdaki script <html>'e data-lite ekleyebilir.
    <html lang="tr" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />
      </head>
      <body>
        <JsonLd data={organizationGraph()} />
        {/* İlk boyamadan önce: yavaş bağlantıda hero'nun sabit düzeni (bkz. Hero.tsx, globals.css). */}
        <script dangerouslySetInnerHTML={{ __html: LITE_SCRIPT }} />
        {/* JS kapalıysa kaydırınca beliren bloklar hep görünür olsun. */}
        <noscript>
          <style>{'[data-reveal]{opacity:1!important;transform:none!important}'}</style>
        </noscript>
        {GTM_ID ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height={0}
              width={0}
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        ) : null}
        {/* CookieYes banner'ı hidrasyondan sonra yüklenir (önce yüklenirse React banner'ı siler,
            bkz. mağaza layout'u). ID boşsa banner yok; Pixel onay beklemeden açılır. */}
        {COOKIEYES_SITE_ID ? (
          <Script
            id="cookieyes"
            src={`https://cdn-cookieyes.com/client_data/${COOKIEYES_SITE_ID}/script.js`}
            strategy="afterInteractive"
          />
        ) : null}
        {children}
        <Gtm />
        <Analytics />
        <MetaPixel />
        {process.env.NODE_ENV === 'development' && <DevLanLinks />}
      </body>
    </html>
  )
}
