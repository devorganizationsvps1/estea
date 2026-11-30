/**
 * Public site origin (canonical, sitemap, feed linkleri). Sunucu tarafında
 * runtime okunur — domain değişince rebuild gerekmez.
 * Dokploy frontend Environment: SITE_URL=https://escay.co
 *
 * Mağaza alan adı escay.co (eski: market.esteacay.com).
 */

/** Canonical host (www'suz). Build anında gömülür (next.config.ts de okur). */
export const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_HOST || "escay.co")
  .trim()
  .replace(/^www\./, "")

/**
 * Public origin. SITE_URL host SITE_HOST ile uyuşmuyorsa (eski IP:port)
 * yok sayılır — canonical hep https://SITE_HOST.
 */
export function siteUrl(): string {
  const raw = (process.env.SITE_URL || "").trim().replace(/\/$/, "")
  if (raw) {
    try {
      const host = new URL(raw).hostname.replace(/^www\./, "")
      if (host === SITE_HOST) return raw
    } catch {
      /* ignore */
    }
  }
  return `https://${SITE_HOST}`
}

/** Yalnızca gerçek domain indekslenir; staging / IP erişimi noindex. */
export function isIndexableSite(): boolean {
  try {
    const host = new URL(siteUrl()).hostname.replace(/^www\./, "")
    return host === SITE_HOST
  } catch {
    return false
  }
}

/** Tarayıcı tarafı: canlı domain mi (takip script'leri yalnız burada yüklenir). */
export function isProductionHostname(hostname: string): boolean {
  return hostname === SITE_HOST || hostname === `www.${SITE_HOST}`
}

/**
 * Kurumsal site (apps/landing, escay.com.tr). Hakkımızda kendi sayfasına, SSS / İletişim landing'deki
 * bölümlere gider. İstemcide de okunur → build anında gömülür (Dockerfile ARG).
 */
export const LANDING_URL = (process.env.NEXT_PUBLIC_LANDING_URL || "https://escay.com.tr").replace(/\/+$/, "")

export const LANDING_LINKS = {
  home: LANDING_URL,
  about: `${LANDING_URL}/hakkimizda`,
  faq: `${LANDING_URL}/#sss`,
  contact: `${LANDING_URL}/#iletisim`,
} as const
