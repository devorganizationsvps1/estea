import { sdk } from "@/lib/medusa"
import { siteUrl } from "@/lib/site"
import { categoryPath, productPath } from "@/lib/urls"

export const dynamic = "force-dynamic"

/** Mağaza için kısa makine özeti. Fiyat ve stok ürün sayfasındaki kaynaktan okunur. */
export async function GET() {
  const base = siteUrl()
  const lines = [
    "# Es Çay mağazası",
    "",
    `> ${base} Es Çay online satış sitesidir. Marka ve hikâye https://escay.com.tr adresindedir. Güncel fiyat ve stok her ürün sayfasında ve Product schema içindedir; sabit fiyat listesi tutulmaz.`,
    "",
    "## Katalog",
    "",
    `- [Tüm çaylar](${base}${categoryPath()})`,
  ]

  try {
    const { product_categories } = await sdk.store.category.list({ limit: 50, fields: "name,handle" })
    for (const category of product_categories) {
      if (!category.handle || !category.name) continue
      lines.push(`- [${category.name}](${base}${categoryPath(category.handle)})`)
    }
  } catch {
    /* kategori listesi yoksa ürünler yeter */
  }

  lines.push("", "## Ürünler", "")
  try {
    const { products } = await sdk.store.product.list({ limit: 200, fields: "title,handle" })
    for (const product of products) {
      if (!product.handle || !product.title) continue
      lines.push(`- [${product.title}](${base}${productPath(product.handle)})`)
    }
  } catch {
    lines.push(`- Sitemap: ${base}/sitemap.xml`)
  }

  lines.push("", "## Diğer", "", `- [Sitemap](${base}/sitemap.xml)`, `- [Kurumsal site](https://escay.com.tr)`, "")
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
