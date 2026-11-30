/** Canonical host (www'suz). Takip script'leri yalnız burada yüklenir. */
export const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_HOST || 'escay.com.tr')
  .trim()
  .replace(/^www\./, '')

/** Public origin (canonical, sitemap, robots). */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || `https://${SITE_HOST}`).replace(/\/+$/, '')
}

/** Yalnız gerçek domain indekslenir; staging / geçici host noindex. */
export function isIndexableSite(): boolean {
  try {
    const host = new URL(siteUrl()).hostname.replace(/^www\./, '')
    return host === SITE_HOST
  } catch {
    return false
  }
}

/** Tarayıcı tarafı: canlı domain mi. */
export function isProductionHostname(hostname: string): boolean {
  return hostname === SITE_HOST || hostname === `www.${SITE_HOST}`
}

/** Boş string de yedeğe düşer: Dokploy build argümanı boş gelince linkler landing'in kendi yoluna gidiyordu. */
export const shopUrl = (process.env.NEXT_PUBLIC_SHOP_URL || 'http://localhost:3025').replace(/\/+$/, '')

export const shopProductsUrl = `${shopUrl}/urun-kategori`

/** Mağaza ürün sayfası; handle Medusa'daki ürün handle'ı (apps/backend/src/lib/wc-import-plan.ts). */
export const shopProduct = (handle: string) => `${shopUrl}/urun/${handle}`

/** Doodle shown next to the link; keys map to `@/components/ui/Doodles`. */
export type NavIcon = 'sprig' | 'hills' | 'teapot' | 'quill' | 'glass'

export type NavLink = {
  href: string
  label: string
  icon?: NavIcon
  external?: boolean
}

/** Main navigation; section links carry the leading slash so they work from sub-pages too. */
export const navLinks: NavLink[] = [
  { href: '/harmanlar', label: 'Harmanlar', icon: 'sprig' },
  { href: '/hakkimizda', label: 'Hakkımızda', icon: 'hills' },
  { href: '/blog', label: 'Blog', icon: 'quill' },
]

/** Kurumsal sayfalar (mağaza da buraya bağlanır). */
export const corporateLinks: NavLink[] = [
  { href: '/hakkimizda', label: 'Hakkımızda' },
  { href: '/#yolculuk', label: 'Çayın Yolculuğu' },
  { href: '/#sss', label: 'Sıkça sorulan sorular' },
  { href: '/#iletisim', label: 'İletişim' },
]

/** Mağaza tarafındaki yardım/yasal sayfalar (escay-storefront yolları). */
export const shopLinks: NavLink[] = [
  { href: shopUrl, label: 'Online mağaza', external: true },
  { href: shopProductsUrl, label: 'Tüm çaylar', external: true },
  { href: `${shopUrl}/order-tracking`, label: 'Sipariş takibi', external: true },
  { href: `${shopUrl}/iade-ve-geri-odeme-politikasi`, label: 'İade ve geri ödeme', external: true },
]

export const legalLinks: NavLink[] = [
  { href: `${shopUrl}/gizlilik-politikasi`, label: 'Gizlilik ve KVKK', external: true },
  { href: `${shopUrl}/cerez-politikasi`, label: 'Çerez politikası', external: true },
  { href: `${shopUrl}/legal/mesafeli-satis-sozlesmesi`, label: 'Mesafeli satış sözleşmesi', external: true },
]
