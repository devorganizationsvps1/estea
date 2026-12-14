import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AUDIT_ORDER_FIELDS, auditOptionsFromEnv, auditOrders, type AuditOrder } from "../../../lib/shipping/shipment-audit"
import { flagsByOrder } from "../../../lib/shipping/order-flags"

const MAX_IDS = 100

/**
 * Admin: GET /admin/escay-order-flags?ids=order_1,order_2
 * Sipariş listesindeki satırlar için kargo denetimini o an çalıştırır (günlük işle
 * aynı kurallar ve eşikler; hiçbir şey yazmaz). Sorun çözülünce etiket kendiliğinden
 * kalkar; olay kaydındaki eski satırları beklemez.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const raw = String((req.query as Record<string, unknown>).ids ?? "")
  const ids = [...new Set(raw.split(",").map((s) => s.trim()).filter((s) => s.startsWith("order_")))].slice(0, MAX_IDS)
  if (!ids.length) {
    res.json({ flags: {} })
    return
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: AUDIT_ORDER_FIELDS,
    filters: { id: ids },
  })
  const findings = auditOrders((data as AuditOrder[]) || [], auditOptionsFromEnv())
  res.json({ flags: flagsByOrder(findings) })
}
