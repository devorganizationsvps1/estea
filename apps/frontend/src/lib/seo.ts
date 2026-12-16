import type { Metadata } from "next"
import { COMPANY } from "@/lib/company"
import { siteUrl } from "@/lib/site"

const BRAND_SUFFIX = ` | ${COMPANY.brand}`

/** Layout şablonu markayı bir kez ekler. Sayfa başlığındaki tekrarlayan sonek düşer. */
export function pageTitle(title: string): string {
  let next = title.trim()
  while (next.endsWith(BRAND_SUFFIX)) next = next.slice(0, -BRAND_SUFFIX.length).trim()
  return next || COMPANY.brand
}

export function absoluteUrl(path = "/"): string {
  const base = siteUrl()
  if (!path || path === "/") return base
  return `${base}${path.startsWith("/") ? path : `/${path}`}`
}

export function pageMetadata(opts: {
  title: string
  path: string
  description?: string
  index?: boolean
}): Metadata {
  const title = pageTitle(opts.title)
  return {
    title,
    ...(opts.description ? { description: opts.description } : {}),
    alternates: { canonical: opts.path },
    openGraph: {
      title: `${title} | ${COMPANY.brand}`,
      ...(opts.description ? { description: opts.description } : {}),
      url: absoluteUrl(opts.path),
      locale: "tr_TR",
      type: "website",
    },
    ...(opts.index === false ? { robots: { index: false, follow: true } } : {}),
  }
}

export function organizationGraph() {
  const base = siteUrl()
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${base}/#organization`,
        name: COMPANY.brand,
        legalName: COMPANY.legalName,
        url: base,
        logo: `${base}/logo.png`,
        telephone: "+90-462-692-30-61",
        address: {
          "@type": "PostalAddress",
          streetAddress: "Balaban Mah. Uğurlu Cad. No: 9",
          addressLocality: "Hayrat",
          addressRegion: "Trabzon",
          addressCountry: "TR",
        },
        sameAs: [COMPANY.instagramUrl, COMPANY.facebookUrl, COMPANY.corporateSite],
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: base,
        name: COMPANY.brand,
        inLanguage: "tr-TR",
        publisher: { "@id": `${base}/#organization` },
      },
    ],
  }
}
