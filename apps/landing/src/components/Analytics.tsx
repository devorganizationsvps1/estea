'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { GTM_ID } from '@/lib/gtm'
import { isProductionHostname } from '@/lib/site'

/** Boşsa script yüklenmez. GTM açıksa GA4 kullanılmaz (çift sayım olmasın). */
const GA4_ID = (process.env.NEXT_PUBLIC_GA4_ID || '').trim()
/** Microsoft Clarity — escay.com.tr. Boşsa varsayılan; kapat: NEXT_PUBLIC_CLARITY_ID=off */
const CLARITY_ID = (() => {
  const v = (process.env.NEXT_PUBLIC_CLARITY_ID || '').trim()
  if (v === '0' || v === 'off') return ''
  return v || 'zlr4u43lj2'
})()

type ClarityFn = ((...a: unknown[]) => void) & { q?: unknown[] }

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    clarity?: ClarityFn
  }
}

function ensureGtag() {
  if (window.gtag || !GA4_ID) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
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

function ensureClarity() {
  if (!CLARITY_ID || document.getElementById('clarity-js')) return
  window.clarity =
    window.clarity ||
    Object.assign(
      function clarity(...args: unknown[]) {
        ;(window.clarity!.q = window.clarity!.q || []).push(args)
      },
      { q: [] as unknown[] }
    )
  const s = document.createElement('script')
  s.id = 'clarity-js'
  s.async = true
  s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`
  document.head.appendChild(s)
}

/**
 * Doğrudan GA4 (yalnız GTM yokken) + Clarity (GTM'den bağımsız).
 * Canlı domain dışında yüklenmez.
 */
export function Analytics() {
  const pathname = usePathname()
  const first = useRef(true)

  useEffect(() => {
    if (!isProductionHostname(window.location.hostname)) return
    ensureClarity()
    if (GTM_ID || !GA4_ID) return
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
    if (GTM_ID || !GA4_ID || !isProductionHostname(window.location.hostname)) return
    window.gtag?.('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
    })
  }, [pathname])

  return null
}
