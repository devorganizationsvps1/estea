import { COMPANY } from "@/lib/company"
import { formatTry, variantPriceAmount } from "@/lib/medusa"
import { publicFeedImageUrl } from "@/lib/product-feed"
import { cleanProductText } from "@/lib/product-text"
import { absoluteUrl } from "@/lib/seo"
import { isVariantInStock } from "@/lib/stock"
import { productPath } from "@/lib/urls"

type SchemaVariant = {
  id: string
  title?: string | null
  sku?: string | null
  inventory_quantity?: number | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  calculated_price?: Parameters<typeof variantPriceAmount>[0]
}

export type SchemaProduct = {
  id: string
  handle: string
  title: string
  description?: string | null
  thumbnail?: string | null
  images?: { url?: string | null }[] | null
  metadata?: Record<string, unknown> | null
  variants?: SchemaVariant[] | null
}

function money(amount: number): string {
  return amount.toFixed(2)
}

function variantName(productTitle: string, variant: SchemaVariant): string {
  const label = variant.title?.trim()
  if (!label || /^(default|standart|tek)/i.test(label)) return productTitle
  return `${productTitle} ${label}`
}

type ProductOffer = {
  "@type": "Offer"
  name: string
  url: string
  priceCurrency: "TRY"
  price: string
  availability: string
  itemCondition: string
  sku: string
  seller: { "@id": string }
}

export type ProductJsonLd = {
  "@context": "https://schema.org"
  "@type": "Product"
  "@id": string
  name: string
  url: string
  description?: string
  image?: string[]
  brand: { "@type": "Brand"; name: string }
  sku: string
  offers?: ProductOffer | ProductOffer[]
}

/** Görünen fiyat ve stokla aynı kaynaktan Product + Offer. Puan veya yorum uydurulmaz. */
export function productJsonLd(product: SchemaProduct): ProductJsonLd {
  const url = absoluteUrl(productPath(product.handle))
  const meta = product.metadata || {}
  const description = cleanProductText(
    (typeof meta.seo_description === "string" && meta.seo_description) || product.description || ""
  )
    .replace(/\s+/g, " ")
    .trim()
  const images = [product.thumbnail, ...(product.images || []).map((image) => image.url)]
    .map((src) => publicFeedImageUrl(src))
    .filter((src): src is string => Boolean(src))
  const offers = (product.variants || []).flatMap((variant) => {
    const price = variantPriceAmount(variant.calculated_price)
    if (price == null) return []
    const inStock = isVariantInStock(variant)
    return [
      {
        "@type": "Offer" as const,
        name: variantName(product.title, variant),
        url: absoluteUrl(productPath(product.handle, new URLSearchParams({ v: variant.id }))),
        priceCurrency: "TRY" as const,
        price: money(price),
        availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        sku: variant.sku?.trim() || variant.id,
        seller: { "@id": `${absoluteUrl()}/#organization` },
      },
    ]
  })

  return {
    "@context": "https://schema.org" as const,
    "@type": "Product" as const,
    "@id": `${url}#product`,
    name: product.title,
    url,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    brand: { "@type": "Brand", name: COMPANY.brand },
    sku: offers[0]?.sku || product.id,
    ...(offers.length === 1 ? { offers: offers[0] } : offers.length > 1 ? { offers } : {}),
  }
}

/** Meta açıklamada ürün metnini korur; fiyat ve stok cümlesini sona ekler. */
export function productMetaDescription(product: SchemaProduct, baseDescription: string): string {
  const { minPrice, maxPrice, anyInStock } = productPriceSummary(product)
  const facts: string[] = []
  if (minPrice != null) {
    const price = formatTry(minPrice)
    facts.push(maxPrice != null && maxPrice !== minPrice ? `${price}’den başlayan fiyat.` : `${price}.`)
  }
  facts.push(anyInStock ? "Stokta seçenek var." : "Şu an tükendi.")
  const tail = facts.join(" ")
  const lead = baseDescription.replace(/\s+/g, " ").trim()
  if (!lead) return tail
  const room = Math.max(0, 158 - tail.length - 1)
  const clipped = lead.length > room ? `${lead.slice(0, room).trim()}…` : lead
  return `${clipped} ${tail}`
}

export function productPriceSummary(product: SchemaProduct): {
  minPrice: number | null
  maxPrice: number | null
  anyInStock: boolean
} {
  const prices = (product.variants || [])
    .map((variant) => variantPriceAmount(variant.calculated_price))
    .filter((price): price is number => price != null)
  return {
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    anyInStock: (product.variants || []).some((variant) => isVariantInStock(variant)),
  }
}
