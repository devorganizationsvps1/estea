// Çerez onayı CookieYes'ten (layout.tsx'te yüklenir). Mağazadaki lib/consent.ts ile aynı kural:
// CookieYes kuruluysa reklam takibi (Meta Pixel) yalnız `advertisement` kategorisi onaylanınca çalışır.

/** Boşsa CookieYes yüklenmez: banner yok, Pixel canlı domain'de onay beklemeden açılır. */
export const COOKIEYES_SITE_ID = process.env.NEXT_PUBLIC_COOKIEYES_ID?.trim() || ''

type CkyConsent = {
  categories: Record<string, boolean>
  isUserActionCompleted: boolean
}

declare global {
  interface Window {
    getCkyConsent?: () => CkyConsent
  }
}

/** `cookieyes-consent=consentid:…,consent:yes,action:yes,advertisement:yes,…` */
function readCookie(): boolean | null {
  const raw = document.cookie
    .split('; ')
    .find((p) => p.startsWith('cookieyes-consent='))
    ?.slice('cookieyes-consent='.length)
  if (!raw) return null
  const map: Record<string, string> = {}
  for (const pair of decodeURIComponent(raw).split(',')) {
    const [k, v] = pair.split(':')
    if (k) map[k] = v
  }
  if (map.action !== 'yes') return null
  return map.advertisement === 'yes'
}

/** Reklam çerezlerine onay: verildi / reddedildi; banner'da henüz seçim yapılmadıysa null. */
export function readMarketingConsent(): boolean | null {
  try {
    const cky = window.getCkyConsent?.()
    if (cky) return cky.isUserActionCompleted ? Boolean(cky.categories.advertisement) : null
    return readCookie()
  } catch {
    return null
  }
}

/** Banner'da kabul / ret / değişiklik olunca çağrılır. */
export function onConsentChange(cb: (marketing: boolean | null) => void) {
  const handler = () => cb(readMarketingConsent())
  document.addEventListener('cookieyes_consent_update', handler)
  return () => document.removeEventListener('cookieyes_consent_update', handler)
}
