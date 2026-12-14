/**
 * Test siparişlerini panelden kaldırır. Varsayılan kuru çalışmadır: yalnız listeler.
 *
 *   # 1) Ne silineceğini gör (hiçbir şey yazmaz):
 *   npx medusa exec ./src/scripts/delete-test-orders.js simulasyon
 *   # 2) Sil (canlıda kilit + açık onay):
 *   ESCAY_PROD_WRITE=delete-test-orders DELETE_TEST_ORDERS_APPLY=1 \
 *     npx medusa exec ./src/scripts/delete-test-orders.js simulasyon
 *
 * Argüman: "simulasyon" (dhl-simulate siparişleri, metadata.escay_simulation) ya da
 * sipariş numaraları: "2-16", "2,3,5" ya da ikisi birden ("2-9,11").
 *
 * Yaptığı (hepsi geri alınabilir yumuşak silme, deleted_at):
 * - siparişin iadeleri, değişimleri, talepleri ve sipariş kalemleri,
 * - sipariş bağlantıları (ödeme koleksiyonu, gönderi, sepet, promosyon),
 * - siparişin olay kaydı satırları ve "DHL gönderisi bulunamadı: ESC-N" yoklama uyarıları,
 * - açık stok rezervasyonları (stok yeniden satılabilir olur).
 * Gönderi kayıtları yalnız bizde iptal işaretlenir (canceled_at); DHL'e istek gitmez,
 * yoklama ve denetim onları artık sormaz.
 *
 * Dokunmadığı: depo stok miktarı (teslim edilmiş testlerin düştüğü stok panelden
 * düzeltilir), Paraşüt faturaları, DHL'deki gönderiler, PayTR kayıtları, müşteri hesapları.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { OPS_EVENT_MODULE } from "../modules/ops-event"
import type OpsEventModuleService from "../modules/ops-event/service"
import { assertProdWriteAllowed } from "../lib/prod-write-guard"
import { readFulfillmentData } from "../modules/carrier/types"

type Row = {
  id: string
  display_id: number
  created_at: string | Date
  status?: string | null
  email?: string | null
  total?: number | null
  metadata?: Record<string, unknown> | null
  shipping_address?: { first_name?: string | null; last_name?: string | null } | null
  items?: { id: string }[] | null
  payment_collections?: { status?: string | null }[] | null
  fulfillments?: {
    id: string
    shipped_at?: string | null
    delivered_at?: string | null
    canceled_at?: string | null
    data?: Record<string, unknown> | null
  }[] | null
}

export function parseDisplayIds(arg: string): number[] {
  const out = new Set<number>()
  for (const part of arg.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^#?(\d+)(?:\s*-\s*#?(\d+))?$/)
    if (!m) throw new Error(`Anlaşılmayan sipariş numarası: "${part}"`)
    const from = Number(m[1])
    const to = m[2] ? Number(m[2]) : from
    if (to < from || to - from > 500) throw new Error(`Geçersiz aralık: "${part}"`)
    for (let n = from; n <= to; n++) out.add(n)
  }
  return [...out].sort((a, b) => a - b)
}

/** "DHL gönderisi bulunamadı: ESC-11" → 11 (siparişsiz yoklama uyarıları için). */
export function pollEventDisplayId(title: string): number | null {
  const m = title.match(/\bESC-?(\d+)\b/i)
  return m ? Number(m[1]) : null
}

const SIM_METADATA_KEY = "escay_simulation"

/** Panelle aynı gün: UTC tarihi gece 00:00–03:00 arası siparişi bir önceki güne yazar. */
export function trDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))
}

export default async function deleteTestOrders({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const apply = process.env.DELETE_TEST_ORDERS_APPLY === "1"

  const arg = (args ?? []).join(",").trim()
  if (!arg) throw new Error('Sipariş numaralarını verin (ör. 2-16 ya da 2,3,5) ya da "simulasyon"')
  const simulationOnly = /^sim(ulasyon|ülasyon)?$/i.test(arg)
  const displayIds = simulationOnly ? [] : parseDisplayIds(arg)

  const fields = [
      "id",
      "display_id",
      "created_at",
      "status",
      "email",
      "total",
      "metadata",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "items.id",
      "payment_collections.status",
      "fulfillments.id",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
      "fulfillments.data",
  ]
  let rows: Row[]
  if (simulationOnly) {
    // dhl-simulate'in açtığı siparişler metadata.escay_simulation taşır; tarihe ya da numaraya bakılmaz.
    rows = []
    for (let page = 0; page < 100; page++) {
      const { data } = await query.graph({ entity: "order", fields, pagination: { take: 200, skip: page * 200 } })
      rows.push(...((data as unknown as Row[]) || []).filter((o) => o.metadata?.[SIM_METADATA_KEY]))
      if ((data || []).length < 200) break
    }
  } else {
    rows = ((await query.graph({ entity: "order", fields, filters: { display_id: displayIds } as never })).data as unknown as Row[]) || []
  }
  const orders = rows.sort((a, b) => a.display_id - b.display_id)
  const found = new Set(orders.map((o) => o.display_id))
  const missing = displayIds.filter((n) => !found.has(n))
  if (missing.length) logger.warn(`[delete-test-orders] bulunamadı: ${missing.map((n) => `#${n}`).join(" ")}`)
  if (!orders.length) return

  const orderIds = orders.map((o) => o.id)
  const { data: returns } = await query.graph({ entity: "return", fields: ["id", "order_id"], filters: { order_id: orderIds } })
  const { data: exchanges } = await query.graph({ entity: "order_exchange", fields: ["id", "order_id"], filters: { order_id: orderIds } })
  const { data: claims } = await query.graph({ entity: "order_claim", fields: ["id", "order_id"], filters: { order_id: orderIds } })
  const returnIds = (returns as { id: string }[]).map((r) => r.id)
  const exchangeIds = (exchanges as { id: string }[]).map((r) => r.id)
  const claimIds = (claims as { id: string }[]).map((r) => r.id)

  const ops = container.resolve<OpsEventModuleService>(OPS_EVENT_MODULE)
  const orderEvents = await ops.listOpsEvents({ order_id: orderIds }, { select: ["id"], take: 100_000 })
  const pollEvents = (await ops.listOpsEvents({ order_id: null, kind: "shipment.poll" }, { select: ["id", "title"], take: 100_000 }))
    .filter((e) => {
      const n = pollEventDisplayId(e.title)
      return n !== null && found.has(n)
    })

  const lines = orders.map((o) => {
    const name = [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ") || "-"
    const pay = (o.payment_collections || []).map((p) => p.status).join("/") || "-"
    const ful = (o.fulfillments || [])
      .map((f) => {
        const d = readFulfillmentData(f.data)
        const st = f.canceled_at ? "iptal" : f.delivered_at ? "teslim" : f.shipped_at ? "kargoda" : "hazır"
        return `${st}${d.shipment_ref ? ` ref ${d.shipment_ref}` : ""}`
      })
      .join(", ") || "gönderi yok"
    const invoice = o.metadata?.parasut_invoice ? " PARAŞÜT FATURASI VAR" : ""
    const sim = o.metadata?.[SIM_METADATA_KEY] ? ` [simülasyon: ${String(o.metadata[SIM_METADATA_KEY])}]` : " [SİMÜLASYON DEĞİL]"
    return `#${o.display_id} ${trDateTime(o.created_at)}${sim} ${name} <${o.email || "-"}> ${Number(o.total ?? 0).toFixed(2)} TL ödeme:${pay} kargo:${ful}${invoice}`
  })
  logger.info(`[delete-test-orders] ${orders.length} sipariş:\n  ${lines.join("\n  ")}`)
  logger.info(
    `[delete-test-orders] ayrıca ${returnIds.length} iade, ${exchangeIds.length} değişim, ${claimIds.length} talep, ` +
      `${orderEvents.length + pollEvents.length} olay kaydı satırı`
  )

  if (!apply) {
    logger.info("[delete-test-orders] KURU ÇALIŞMA — hiçbir şey silinmedi. Silmek için DELETE_TEST_ORDERS_APPLY=1 ekleyin.")
    return
  }
  assertProdWriteAllowed("delete-test-orders")

  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const inventory = container.resolve(Modules.INVENTORY)
  const orderModule = container.resolve(Modules.ORDER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)

  // Açık gönderiler: yalnız bizde iptal (DHL'e istek yok) → yoklama ve denetim bırakır.
  const now = new Date()
  for (const o of orders) {
    for (const f of o.fulfillments || []) {
      if (f.canceled_at) continue
      // UpdateFulfillmentDTO tipinde yok ama servis yazar (entegrasyon testi doğrular).
      await fulfillment.updateFulfillment(f.id, { canceled_at: now } as never)
    }
  }

  const lineItemIds = orders.flatMap((o) => (o.items || []).map((i) => i.id))
  if (lineItemIds.length) await inventory.deleteReservationItemsByLineItem(lineItemIds)

  if (returnIds.length) await orderModule.softDeleteReturns(returnIds)
  if (exchangeIds.length) await orderModule.softDeleteOrderExchanges(exchangeIds)
  if (claimIds.length) await orderModule.softDeleteOrderClaims(claimIds)
  await link.delete({ [Modules.ORDER]: { order_id: orderIds } })
  await orderModule.softDeleteOrders(orderIds)

  const eventIds = [...orderEvents, ...pollEvents].map((e) => e.id)
  if (eventIds.length) await ops.softDeleteOpsEvents(eventIds)

  logger.info(
    `[delete-test-orders] silindi: ${orders.map((o) => `#${o.display_id}`).join(" ")} ` +
      `(geri almak için sipariş kimlikleri: ${orderIds.join(",")})`
  )
}
