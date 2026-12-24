/**
 * Ürün görsel adreslerindeki eski sunucu adını mağaza adresine çevirir.
 *
 * Ürünler içe aktarılırken görsel adresi o günkü STOREFRONT_URL ile yazıldı
 * (http://<IP>:3025/urunler/…). Alan adı https'e geçince admin paneli bu http
 * adreslerini yükleyemiyor (karışık içerik) ve sipariş özetinde görseller kırık çıkıyor.
 *
 * Yalnız `http(s)://<başka-sunucu>/urunler/<dosya>` kalıbındaki adreslerin sunucu
 * kısmı değişir; dosya adı, panelden yüklenen görseller (/static, S3) ve başka hiçbir
 * alan değişmez. Tekrar çalıştırmak zararsızdır.
 *
 *   Önizleme (yazmaz):  npx medusa exec ./src/scripts/fix-image-hosts.js
 *   Uygula:             FIX_IMAGE_HOSTS_APPLY=1 ESCAY_PROD_WRITE=fix-image-hosts npx medusa exec ./src/scripts/fix-image-hosts.js
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { assertProdWriteAllowed } from "../lib/prod-write-guard"

const TARGETS: [table: string, column: string][] = [
  ["product", "thumbnail"],
  ["product_variant", "thumbnail"],
  ["image", "url"],
  ["inventory_item", "thumbnail"],
  ["order_line_item", "thumbnail"],
  ["cart_line_item", "thumbnail"],
]

const PATTERN = "^https?://[^/]+/urunler/"

export default async function fixImageHosts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const apply = process.env.FIX_IMAGE_HOSTS_APPLY === "1"
  if (apply) assertProdWriteAllowed("fix-image-hosts")

  const base = (process.env.IMAGE_BASE || `${(process.env.STOREFRONT_URL || "").replace(/\/+$/, "")}/urunler`).replace(/\/+$/, "")
  if (!/^https?:\/\/[^/]+\/urunler$/.test(base)) {
    throw new Error(`[fix-image-hosts] Hedef adres geçersiz: "${base}" (STOREFRONT_URL dolu mu?)`)
  }
  if (process.env.NODE_ENV === "production" && !base.startsWith("https://")) {
    throw new Error(`[fix-image-hosts] Canlıda hedef https olmalı: "${base}"`)
  }
  const prefix = `${base}/`
  const out: string[] = [`Hedef: ${prefix}  (${apply ? "UYGULANIYOR" : "önizleme, yazılmıyor"})`]

  await knex.transaction(async (trx) => {
    for (const [table, column] of TARGETS) {
      const where = `"${column}" ~ ? and "${column}" not like ?`
      const args = [PATTERN, `${prefix}%`]
      const { rows } = await trx.raw(
        `select count(*)::int as n, min("${column}") as sample from "${table}" where ${where}`,
        args
      )
      const { n, sample } = rows[0] as { n: number; sample: string | null }
      out.push(`${table}.${column}: ${n} satır${sample ? `  örnek: ${sample}` : ""}`)
      if (apply && n > 0) {
        await trx.raw(
          `update "${table}" set "${column}" = regexp_replace("${column}", ?, ?) where ${where}`,
          [PATTERN, prefix, ...args]
        )
      }
    }
  })

  logger.info(`[fix-image-hosts]\n${out.join("\n")}`)
}
