import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createInventoryItemsWorkflow,
  createInventoryLevelsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"

/**
 * 2026-12-03 firma talebi (bir kez çalışır, deploy'daki db:migrate ile):
 *  - Küp şeker stokta yok: iki varyantta stok takibi açılır, stok 0 yazılır.
 *    Fiyat yine görünür: 1000 gr 70 TL, 5000 gr Tek Sargılı 430 TL.
 *  - Bardak poşet bitki çayları 90 TL (Yeşil Çay bardak poşet dahil).
 *
 * SKU'lar wc-import-plan.ts ile aynı. Bulunamayan SKU deploy'u durdurmaz, uyarı yazar.
 * Sonraki fiyat/stok değişiklikleri panelden yapılır; bu dosya yeniden çalışmaz.
 */
const CURRENCY = "try"

const PRICES: Record<string, number> = {
  "ESC-SEKER-1000": 70,
  "ESC-SEKER-5000S": 430,
  "ESC-BOGURTLEN-BP": 90,
  "ESC-IHLAMUR-BP": 90,
  "ESC-KUSBURNU-BP": 90,
  "ESC-MELISA-BP": 90,
  "ESC-YESIL-BP": 90,
  "ESC-NANELIMON-BP": 90,
  "ESC-PAPATYA-BP": 90,
  "ESC-REZENE-BP": 90,
}

const OUT_OF_STOCK = ["ESC-SEKER-1000", "ESC-SEKER-5000S"]

type VariantRow = {
  id: string
  sku: string
  title?: string | null
  manage_inventory?: boolean | null
  product?: { title?: string | null } | null
  price_set?: { prices?: { id: string; amount: number; currency_code: string }[] } | null
  inventory_items?: {
    inventory_item_id: string
    inventory?: { location_levels?: { id: string; location_id: string; stocked_quantity: number }[] } | null
  }[]
}

export default async function sekerStokYokBitkiCayiFiyat({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const tag = "[fiyat-stok 2026-12-03]"

  const skus = Object.keys(PRICES)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "sku",
      "title",
      "manage_inventory",
      "product.title",
      "price_set.prices.id",
      "price_set.prices.amount",
      "price_set.prices.currency_code",
      "inventory_items.inventory_item_id",
      "inventory_items.inventory.location_levels.id",
      "inventory_items.inventory.location_levels.location_id",
      "inventory_items.inventory.location_levels.stocked_quantity",
    ],
    filters: { sku: skus },
  })
  const variants = data as unknown as VariantRow[]
  const bySku = new Map(variants.map((v) => [v.sku, v]))
  for (const sku of skus) {
    if (!bySku.has(sku)) logger.warn(`${tag} ${sku} bulunamadı, atlandı`)
  }
  if (!variants.length) return

  // --- Fiyatlar: yalnız TRY satırı değişir, başka para birimi varsa korunur ---
  await updateProductVariantsWorkflow(container).run({
    input: {
      product_variants: variants.map((v) => {
        const existing = v.price_set?.prices ?? []
        const others = existing.filter((p) => p.currency_code !== CURRENCY)
        const tryPrice = existing.find((p) => p.currency_code === CURRENCY)
        return {
          id: v.id,
          ...(OUT_OF_STOCK.includes(v.sku) ? { manage_inventory: true, allow_backorder: false } : {}),
          prices: [
            ...others.map((p) => ({ id: p.id, amount: p.amount, currency_code: p.currency_code })),
            { ...(tryPrice ? { id: tryPrice.id } : {}), amount: PRICES[v.sku], currency_code: CURRENCY },
          ],
        }
      }),
    },
  })
  for (const v of variants) {
    const old = v.price_set?.prices?.find((p) => p.currency_code === CURRENCY)?.amount
    logger.info(`${tag} ${v.sku}: ${old ?? "?"} → ${PRICES[v.sku]} TL`)
  }

  // --- Şeker: stok 0 ---------------------------------------------------------
  const { data: locations } = await query.graph({ entity: "stock_location", fields: ["id", "name"] })
  if (!locations.length) {
    logger.warn(`${tag} stok lokasyonu yok; şeker stok takibine alındı ama seviye yazılamadı`)
    return
  }

  for (const sku of OUT_OF_STOCK) {
    const v = bySku.get(sku)
    if (!v) continue
    let itemId = v.inventory_items?.[0]?.inventory_item_id
    const levels = v.inventory_items?.[0]?.inventory?.location_levels ?? []

    if (!itemId) {
      const { data: found } = await query.graph({
        entity: "inventory_item",
        fields: ["id"],
        filters: { sku },
      })
      itemId = found[0]?.id
      if (!itemId) {
        const { result } = await createInventoryItemsWorkflow(container).run({
          input: {
            items: [{ sku, title: [v.product?.title, v.title].filter(Boolean).join(" ") || sku, requires_shipping: true }],
          },
        })
        itemId = result[0].id
      }
      await link.create({
        [Modules.PRODUCT]: { variant_id: v.id },
        [Modules.INVENTORY]: { inventory_item_id: itemId },
        data: { required_quantity: 1 },
      })
    }

    const toCreate = locations
      .filter((l) => !levels.some((lv) => lv.location_id === l.id))
      .map((l) => ({ inventory_item_id: itemId!, location_id: l.id, stocked_quantity: 0 }))
    const toZero = levels
      .filter((lv) => Number(lv.stocked_quantity) !== 0)
      .map((lv) => ({ id: lv.id, inventory_item_id: itemId!, location_id: lv.location_id, stocked_quantity: 0 }))
    if (toCreate.length) {
      await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: toCreate } })
    }
    if (toZero.length) {
      await updateInventoryLevelsWorkflow(container).run({ input: { updates: toZero } })
    }
    logger.info(`${tag} ${sku}: stok takibi açık, stok 0 (tükendi)`)
  }
}
