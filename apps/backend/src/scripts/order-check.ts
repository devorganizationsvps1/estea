/**
 * Son siparişlerin ödeme ve mail kontrolü — salt okunur, hiçbir şey yazmaz.
 *
 *   cd /server && npx medusa exec ./src/scripts/order-check.js
 *
 * Her sipariş için: ödeme durumu, PayTR kaydı (tutar, ödenen, bildirimin kaynağı),
 * siparişe bağlı mailler (şablon, durum) ve uyarı/hata düzeyindeki olaylar.
 * ORDER_CHECK_LIMIT ile sipariş sayısı değişir (varsayılan 5).
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { PAYTR_CHECKOUT_MODULE } from "../modules/paytr-checkout"
import { OPS_EVENT_MODULE } from "../modules/ops-event"
import type OpsEventModuleService from "../modules/ops-event/service"

const tr = (v: string | Date) =>
  new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(v))

const tl = (kurus?: number | null) => (kurus == null ? "-" : (kurus / 100).toFixed(2))

const maskEmail = (email?: string | null) => {
  if (!email) return "-"
  const [name, domain] = email.split("@")
  return `${name.slice(0, 2)}***@${domain ?? ""}`
}

export default async function orderCheck({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const limit = Math.max(1, Math.min(50, Number(process.env.ORDER_CHECK_LIMIT) || 5))
  const out: string[] = []

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "created_at", "status", "total", "currency_code", "payment_collections.status"],
    pagination: { order: { created_at: "DESC" }, take: limit },
  })
  const ids = (orders as { id: string }[]).map((o) => o.id)
  if (!ids.length) {
    logger.info("[order-check] Sipariş yok.")
    return
  }

  const checkouts = container.resolve(PAYTR_CHECKOUT_MODULE) as {
    listPaytrCheckouts: (f: Record<string, unknown>, c?: Record<string, unknown>) => Promise<Record<string, any>[]>
  }
  const paytrRows = await checkouts.listPaytrCheckouts({ order_id: ids }, { take: 500 })

  const notifications = container.resolve(Modules.NOTIFICATION)
  const mails = await notifications.listNotifications(
    { resource_id: ids, channel: "email" },
    { select: ["id", "to", "template", "status", "resource_id", "created_at"], order: { created_at: "ASC" }, take: 1000 }
  )

  const ops = container.resolve<OpsEventModuleService>(OPS_EVENT_MODULE)
  const events = await ops.listOpsEvents(
    { order_id: ids, level: ["warning", "error"] },
    { order: { created_at: "ASC" }, take: 500 }
  )

  for (const o of orders as Record<string, any>[]) {
    out.push(
      `#${o.display_id}  ${tr(o.created_at)}  ${maskEmail(o.email)}  ${Number(o.total).toFixed(2)} ${String(o.currency_code).toUpperCase()}  durum:${o.status}  ödeme:${(o.payment_collections ?? []).map((p: { status: string }) => p.status).join(",") || "-"}`
    )
    const pay = paytrRows.filter((r) => r.order_id === o.id)
    if (!pay.length) out.push("  PayTR: kayıt yok")
    for (const r of pay) {
      const match = r.paid_kurus != null && Number(r.paid_kurus) === Number(r.amount_kurus) ? "tutar uyumlu" : "TUTAR FARKLI"
      out.push(
        `  PayTR: ${r.merchant_oid} ${r.status} istenen:${tl(r.amount_kurus)} ödenen:${tl(r.paid_kurus)} (${match}) kaynak:${r.paid_source || "-"}${r.review_kind ? ` review:${r.review_kind}` : ""}`
      )
    }
    const own = mails.filter((m) => m.resource_id === o.id)
    if (!own.length) out.push("  Mail: HİÇ KAYIT YOK")
    for (const m of own) {
      out.push(`  Mail: ${tr(m.created_at)} ${m.template} → ${maskEmail(m.to)} ${m.status === "success" ? "gitti" : `SORUN (${m.status})`}`)
    }
    for (const e of events.filter((ev) => ev.order_id === o.id)) {
      out.push(`  Olay: ${tr(e.created_at)} ${e.level} ${e.kind} ${e.title}`)
    }
  }

  const since = new Date(Date.now() - 7 * 86_400_000)
  const mailFails = await ops.listOpsEvents(
    { kind: ["mail.failed"], created_at: { $gte: since } },
    { order: { created_at: "DESC" }, take: 20 }
  )
  out.push(`Son 7 gün mail hatası olayı: ${mailFails.length}`)
  out.push(...mailFails.map((e) => `  ${tr(e.created_at)} ${e.title}`))

  logger.info(`[order-check]\n${out.join("\n")}`)
}
