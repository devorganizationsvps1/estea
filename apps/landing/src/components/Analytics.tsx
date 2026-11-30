'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { isProductionHostname } from '@/lib/site'

/** Boşsa script yüklenmez. Dokploy: Build-time Argument + Environment. */
const GA4_ID = (process.env.NEXT_PUBLIC_GA4_ID || '').trim()

declare global {
  interface Window {
    dataLayer?: IArguments[]
    gtag?: (...args: unknown[]) => void
  }
}

function ensureGtag() {
  if (window.gtag || !GA4_ID) return
  const w = window as unknown as { dataLayer: IArguments[] }
  w.dataLayer = w.dataLayer || []
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  if (!document.getElementById('gtag-js')) {
    const s = document.createElement('script')
    s.id = 'gtag-js'
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`
    document.head.appendChild(s)
  }
}

/**
 * Kurumsal site GA4. Yalnız canlı domain'de; ID boşsa kapalı.
 * CookieYes henüz yok — mağaza consent modeline geçince burası da bağlanır.
 */
export function Analytics() {
  const pathname = usePathname()
  const first = useRef(true)

  useEffect(() => {
    if (!GA4_ID || !isProductionHostname(window.location.hostname)) return
    ensureGtag()
    window.gtag?.('config', GA4_ID, {
      page_path: window.location.pathname,
      page_location: window.location.href,
    })
  }, [])

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!GA4_ID || !isProductionHostname(window.location.hostname)) return
    window.gtag?.('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
    })
  }, [pathname])

  return null
}
