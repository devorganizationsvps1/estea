import { describe, expect, it } from "vitest"
import { productJsonLd, productMetaDescription, productPriceSummary } from "@/lib/product-schema"

const product = {
  id: "prod_1",
  handle: "gold-karadeniz-cayi",
  title: "Gold Karadeniz Çayı",
  description: "Elenen ilk parti.",
  thumbnail: "https://escay.co/gold.jpg",
  variants: [
    {
      id: "var_500",
      title: "500 gr",
      sku: "GOLD-500",
      inventory_quantity: 4,
      manage_inventory: true,
      calculated_price: { calculated_amount: 380 },
    },
    {
      id: "var_1000",
      title: "1000 gr",
      sku: "GOLD-1000",
      inventory_quantity: 0,
      manage_inventory: true,
      calculated_price: { calculated_amount: 720 },
    },
  ],
}

describe("productJsonLd", () => {
  it("her varyantın fiyatını ve stok durumunu Offer olarak yazar", () => {
    const data = productJsonLd(product)
    expect(data["@type"]).toBe("Product")
    expect(data.name).toBe("Gold Karadeniz Çayı")
    expect(Array.isArray(data.offers)).toBe(true)
    const offers = data.offers as Array<{ price: string; priceCurrency: string; availability: string; sku: string }>
    expect(offers).toHaveLength(2)
    expect(offers[0]).toMatchObject({
      price: "380.00",
      priceCurrency: "TRY",
      availability: "https://schema.org/InStock",
      sku: "GOLD-500",
    })
    expect(offers[1]).toMatchObject({
      price: "720.00",
      availability: "https://schema.org/OutOfStock",
      sku: "GOLD-1000",
    })
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|review/i)
  })

  it("fiyatsız varyantı teklife koymaz", () => {
    const data = productJsonLd({
      ...product,
      variants: [{ id: "var_x", title: "500 gr", calculated_price: null }],
    })
    expect(data.offers).toBeUndefined()
  })
})

describe("productMetaDescription", () => {
  it("ürün metninin sonuna fiyat ve stok ekler", () => {
    const description = productMetaDescription(product, "Elenen ilk parti.")
    expect(description).toContain("Elenen ilk parti.")
    expect(description).toContain("380,00")
    expect(description).toContain("Stokta seçenek var.")
  })
})

describe("productPriceSummary", () => {
  it("en düşük fiyatı ve stok varlığını özetler", () => {
    expect(productPriceSummary(product)).toEqual({
      minPrice: 380,
      maxPrice: 720,
      anyInStock: true,
    })
  })
})
