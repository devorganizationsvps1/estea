"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { COOKIEYES_SITE_ID, onConsentChange, readConsent, type Consent } from "@/lib/consent"
import { GTM_ID } from "@/lib/gtm"
import { isProductionHostname } from "@/lib/site"
import { maskPath, maskUrl } from "@/lib/tracking-privacy"

export { GTM_ID }

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

function injectGtm(id: string) {
  if (document.getElementById("gtm-js")) return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    "gtm.start": new Date().getTime(),
    event: "gtm.js",
  })
  const s = document.createElement("script")
  s.id = "gtm-js"
  s.async = true
  s.src = `https://www.googletagmanager.com/gtm.js?id=${id}`
  document.head.appendChild(s)
}

/** CookieYes yoksa landing gibi canlı host'ta aç; varsa analytics onayı şart. */
function mayLoad(consent: Consent | null) {
  if (!GTM_ID || !isProductionHostname(window.location.hostname)) return false
  if (!COOKIEYES_SITE_ID) return true
  return Boolean(consent?.analytics)
}

function pushPageView(pathname: string) {
  const page = maskUrl(window.location.href)
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    event: "page_view",
    page_path: maskPath(pathname),
    ...(page ? { page_location: page } : {}),
    site: "shop",
  })
}

/**
 * Ortak GTM container. GA4/Ads etiketlerini GTM'den yayınla;
 * Analytics.tsx GTM varken doğrudan gtag yüklemez.
 */
export function Gtm() {
  const pathname = usePathname()
  const first = useRef(true)
  const loaded = useRef(false)

  useEffect(() => {
    const apply = (consent: Consent | null) => {
      if (!mayLoad(consent) || loaded.current) return
      injectGtm(GTM_ID)
      loaded.current = true
    }
    apply(readConsent())
    return onConsentChange(apply)
  }, [])

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!loaded.current && !mayLoad(readConsent())) return
    if (!loaded.current) {
      injectGtm(GTM_ID)
      loaded.current = true
    }
    pushPageView(pathname)
  }, [pathname])

  return null
}
