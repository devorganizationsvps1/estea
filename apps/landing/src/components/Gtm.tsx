'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { GTM_ID } from '@/lib/gtm'
import { isProductionHostname } from '@/lib/site'

export { GTM_ID }

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

function injectGtm(id: string) {
  if (document.getElementById('gtm-js')) return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
  const s = document.createElement('script')
  s.id = 'gtm-js'
  s.async = true
  s.src = `https://www.googletagmanager.com/gtm.js?id=${id}`
  document.head.appendChild(s)
}

/**
 * Ortak GTM container (landing + mağaza). Yalnız canlı domain'de.
 * GA4 / Ads'i GTM içinden yönet; Analytics.tsx GTM varken gtag yüklemez.
 */
export function Gtm() {
  const pathname = usePathname()
  const first = useRef(true)

  useEffect(() => {
    if (!GTM_ID || !isProductionHostname(window.location.hostname)) return
    injectGtm(GTM_ID)
  }, [])

  useEffect(() => {
    if (!GTM_ID || !isProductionHostname(window.location.hostname)) return
    if (first.current) {
      first.current = false
      return
    }
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({
      event: 'page_view',
      page_path: pathname,
      page_location: window.location.href,
      site: 'landing',
    })
  }, [pathname])

  return null
}
