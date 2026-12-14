import type { AuditFinding } from "./shipment-audit"

/** Sipariş listesinde kargo durumunun yerine geçen kısa sorun etiketi. */
export type OrderFlag = { level: "warning" | "error"; label: string; detail: string }

function shortLabel(f: AuditFinding): string {
  const age = typeof f.data?.age_days === "number" ? ` (${f.data.age_days} gün)` : ""
  switch (f.kind) {
    case "paid_without_fulfillment":
      return "Gönderi açılmadı"
    case "stale_label":
      return `Kargoya verilmedi${age}`
    case "stale_transit":
      return `Teslim gecikti${age}`
    case "canceled_with_active_fulfillment":
      return "İptalde açık gönderi"
    case "duplicate_shipment_ref":
      return "Aynı gönderi iki kayıtta"
  }
}

/**
 * Denetim bulguları → sipariş başına tek etiket (önce hata, sonra ilk uyarı).
 * Aynı gönderi bulgusu ilgili tüm siparişlere yazılır.
 */
export function flagsByOrder(findings: AuditFinding[]): Record<string, OrderFlag> {
  const out: Record<string, OrderFlag> = {}
  for (const f of findings) {
    const ids = f.kind === "duplicate_shipment_ref" && Array.isArray(f.data?.order_ids)
      ? (f.data.order_ids as string[])
      : [f.orderId]
    for (const id of ids) {
      const current = out[id]
      if (current && (current.level === "error" || f.level === "warning")) continue
      out[id] = { level: f.level, label: shortLabel(f), detail: f.detail }
    }
  }
  return out
}
