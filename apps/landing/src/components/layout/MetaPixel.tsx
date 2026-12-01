'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { COOKIEYES_SITE_ID, onConsentChange, readMarketingConsent } from '@/lib/consent'
import { isProductionHostname } from '@/lib/site'

/** escay.com.tr Meta Pixel (593 Emarketing, kurumsal site). Kapat: NEXT_PUBLIC_META_PIXEL_ID=off */
const META_PIXEL_ID = (() => {
  const v = (process.env.NEXT_PUBLIC_META_PIXEL_ID || '').trim()
  if (v === '0' || v === 'off') return ''
  return v || '981365194733795'
})()

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue: unknown[]
  push: Fbq
  loaded: boolean
  version: string
  /** fbevents.js: true ise history değişiminde kendiliğinden PageView atmaz. */
  disablePushState?: boolean
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

let revoked = false

function apply(marketing: boolean | null) {
  // Localhost / geçici adres verisi canlı Pixel'e karışmasın.
  if (!META_PIXEL_ID || !isProductionHostname(window.location.hostname)) return
  // Mağaza ve GTM ile aynı kural: CookieYes kurulu değilken canlıda açık, kuruluysa onay şart.
  if (COOKIEYES_SITE_ID && !marketing) {
    // Onay sonradan geri alındıysa yüklü Pixel susturulur.
    if (window.fbq && !revoked) {
      revoked = true
      window.fbq('consent', 'revoke')
    }
    return
  }
  if (window.fbq) {
    if (revoked) {
      revoked = false
      window.fbq('consent', 'grant')
    }
    return
  }
  // Meta'nın sabit kodunun karşılığı.
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  } as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  // Sayfa geçişlerinde PageView'i aşağıda biz atıyoruz; fbevents.js'in history dinleyicisi
  // /#bölüm linklerinde ve Next'in replaceState çağrılarında da atıp sayıyı şişirirdi.
  fbq.disablePushState = true
  window.fbq = fbq
  window._fbq = fbq
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(s)
  fbq('init', META_PIXEL_ID)
  fbq('track', 'PageView')
}

/** Meta Pixel: yalnız canlı domain'de; CookieYes kuruluysa reklam çerezlerine onay verilince. */
export function MetaPixel() {
  const pathname = usePathname()

  useEffect(() => {
    apply(readMarketingConsent())
    return onConsentChange(apply)
  }, [])

  // Sayfalar arası geçiş (ilk açılışın PageView'i init ile gider).
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // fbevents.js aynı sayfa ömründe ikinci "track PageView"i yutar (history dinleyicisi
    // kapalıyken); "trackSingle" gönderilir.
    if (window.fbq && !revoked) window.fbq('trackSingle', META_PIXEL_ID, 'PageView')
  }, [pathname])

  return null
}
