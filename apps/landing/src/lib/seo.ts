import type { Metadata } from 'next'
import { siteUrl } from '@/lib/site'

export { siteUrl }

export const BRAND = 'Esçay'

export function absoluteUrl(path = ''): string {
  const base = siteUrl()
  if (!path || path === '/') return base
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

/** Sayfa başlığı, açıklaması, canonical ve Open Graph. */
export function pageMetadata(opts: {
  title: string
  description: string
  path: string
  ogTitle?: string
  ogType?: 'website' | 'article'
  image?: string
}): Metadata {
  const canonical = opts.path || '/'
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical },
    openGraph: {
      title: opts.ogTitle ?? opts.title,
      description: opts.description,
      url: absoluteUrl(opts.path),
      locale: 'tr_TR',
      type: opts.ogType ?? 'website',
      ...(opts.image ? { images: [{ url: opts.image }] } : {}),
    },
  }
}

export function organizationGraph() {
  const base = siteUrl()
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: BRAND,
        legalName: 'Hamzalı Çay Gıda Tur. ve İnş. A.Ş.',
        url: base,
        logo: `${base}/logo.png`,
        telephone: '+90-462-692-30-61',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Balaban Mah. Uğurlu Cad. No: 9',
          addressLocality: 'Hayrat',
          addressRegion: 'Trabzon',
          addressCountry: 'TR',
        },
        sameAs: [
          'https://www.instagram.com/esteacay/',
          'https://www.facebook.com/esteacay/',
          'https://escay.co',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: base,
        name: BRAND,
        inLanguage: 'tr-TR',
        publisher: { '@id': `${base}/#organization` },
      },
    ],
  }
}

export function breadcrumbGraph(items: { name: string; path: string }[]) {
  const base = siteUrl()
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
    publisher: { '@id': `${base}/#organization` },
  }
}
