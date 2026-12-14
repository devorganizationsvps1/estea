/**
 * PayTR durum kontrolü — salt okunur, hiçbir şey yazmaz, sır yazdırmaz.
 *
 *   cd /server && npx medusa exec ./src/scripts/paytr-check.js
 *
 * Gösterir: mod (canlı / test / mock), sipariş öneki, kimliklerin dolu olup olmadığı,
 * env doğrulaması, ödeme denemelerinin durum dağılımı, son denemeler, elle bakılacak
 * (review / paid'de takılı) kayıtlar ve son 30 günün ödeme alarmları.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { checkPaytrEnv } from "../modules/paytr/env-guard"
import { PAYTR_CHECKOUT_MODULE } from "../modules/paytr-checkout"
import { OPS_EVENT_MODULE } from "../modules/ops-event"
import type OpsEventModuleService from "../modules/ops-event/service"
import { LIVE_TEST_PAYMENT_MARKER } from "../lib/paytr-checkout"

type Checkout = {
  merchant_oid: string
  status: string
  amount_kurus: number
  paid_kurus?: number | null
  paid_source?: string | null
  order_id?: string | null
  review_kind?: string | null
  last_error?: string | null
  created_at: string | Date
}

const tr = (v: string | Date) =>
  new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(v))

const tl = (kurus?: number | null) => (kurus == null ? "-" : (kurus / 100).toFixed(2))

export default async function paytrCheck({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const env = process.env
  const out: string[] = []

  const testMode = (env.PAYTR_TEST_MODE ?? "").trim()
  const prefix = (env.PAYTR_OID_PREFIX ?? "").trim()
  const mock = env.PAYTR_MOCK === "1" || env.PAYTR_MOCK === "true"
  const mode = mock ? "MOCK (PayTR'ye gidilmez)" : testMode === "0" ? "CANLI (gerçek para)" : "TEST (gerçek para çekilmez)"
  out.push(`Mod: ${mode}`)
  out.push(`PAYTR_TEST_MODE=${testMode || "(boş)"}  PAYTR_OID_PREFIX=${prefix || "(boş)"}  PAYTR_DEBUG_ON=${env.PAYTR_DEBUG_ON || "(boş)"}`)
  for (const k of ["PAYTR_MERCHANT_ID", "PAYTR_MERCHANT_KEY", "PAYTR_MERCHANT_SALT"]) {
    out.push(`${k}: ${(env[k] || "").trim() ? "dolu" : "BOŞ"}`)
  }
  const report = checkPaytrEnv(env)
  out.push(`Env doğrulaması: ${report.errors.length} hata, ${report.warnings.length} uyarı`)
  for (const e of report.errors) out.push(`  HATA: ${e}`)
  for (const w of report.warnings) out.push(`  uyarı: ${w}`)

  const checkouts = container.resolve(PAYTR_CHECKOUT_MODULE) as {
    listPaytrCheckouts: (f: Record<string, unknown>, c: Record<string, unknown>) => Promise<Checkout[]>
  }
  const rows = await checkouts.listPaytrCheckouts({}, { order: { created_at: "DESC" }, take: 5000 })
  const byStatus: Record<string, number> = {}
  for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1
  out.push(`Ödeme denemeleri: ${rows.length} (${Object.entries(byStatus).map(([s, n]) => `${s} ${n}`).join(", ") || "yok"})`)

  const orderIds = [...new Set(rows.map((r) => r.order_id).filter(Boolean))] as string[]
  const displayById = new Map<string, number>()
  if (orderIds.length) {
    const { data } = await query.graph({ entity: "order", fields: ["id", "display_id"], filters: { id: orderIds } })
    for (const o of data as { id: string; display_id: number }[]) displayById.set(o.id, o.display_id)
  }
  const line = (r: Checkout) => {
    const order = r.order_id ? `#${displayById.get(r.order_id) ?? "silinmiş"}` : "sipariş yok"
    const testPaid = (r.last_error || "").includes(LIVE_TEST_PAYMENT_MARKER) ? " TEST KARTI" : ""
    const note = r.review_kind ? ` review:${r.review_kind}` : r.last_error ? ` hata:${r.last_error.slice(0, 80)}` : ""
    return `  ${tr(r.created_at)} ${r.merchant_oid} ${r.status} ${tl(r.amount_kurus)} TL ödenen:${tl(r.paid_kurus)} kaynak:${r.paid_source || "-"} ${order}${testPaid}${note}`
  }
  out.push("Son 15 deneme:")
  out.push(...rows.slice(0, 15).map(line))

  const stuck = rows.filter((r) => r.status === "review" || r.status === "paid")
  out.push(`Elle bakılacak (review) ya da sipariş bekleyen (paid): ${stuck.length}`)
  out.push(...stuck.map(line))

  const ops = container.resolve<OpsEventModuleService>(OPS_EVENT_MODULE)
  const since = new Date(Date.now() - 30 * 86_400_000)
  const alerts = await ops.listOpsEvents(
    { kind: ["payment.alert", "payment.failed"], created_at: { $gte: since } },
    { order: { created_at: "DESC" }, take: 50 }
  )
  out.push(`Son 30 gün ödeme alarmı / başarısız ödeme: ${alerts.length}`)
  out.push(...alerts.slice(0, 20).map((e) => `  ${tr(e.created_at)} ${e.kind} ${e.level} ${e.title}`))

  logger.info(`[paytr-check]\n${out.join("\n")}`)
}
