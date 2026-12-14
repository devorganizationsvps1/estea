import { flagsByOrder } from "../order-flags"
import { auditOrders } from "../shipment-audit"

const now = new Date("2026-12-14T10:00:00Z")
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString()
const paid = [{ status: "captured" }]

describe("flagsByOrder", () => {
  it("bekleyen etiket, geciken teslim ve gönderisiz ödeme listede etiket olur", () => {
    const findings = auditOrders(
      [
        { id: "o1", display_id: 1, created_at: daysAgo(30), payment_collections: paid, fulfillments: [{ id: "f1", created_at: daysAgo(6) }] },
        { id: "o2", display_id: 2, created_at: daysAgo(30), payment_collections: paid, fulfillments: [{ id: "f2", created_at: daysAgo(20), shipped_at: daysAgo(12) }] },
        { id: "o3", display_id: 3, created_at: daysAgo(3), payment_collections: paid, fulfillments: [] },
        { id: "o4", display_id: 4, created_at: daysAgo(3), payment_collections: paid, fulfillments: [{ id: "f4", created_at: daysAgo(1) }] },
      ],
      { now }
    )
    const flags = flagsByOrder(findings)
    expect(flags.o1).toMatchObject({ level: "warning", label: "Kargoya verilmedi (6 gün)" })
    expect(flags.o2).toMatchObject({ level: "warning", label: "Teslim gecikti (12 gün)" })
    expect(flags.o3).toMatchObject({ level: "warning", label: "Gönderi açılmadı" })
    expect(flags.o4).toBeUndefined()
  })

  it("hata uyarının önüne geçer; aynı gönderi iki siparişe de yazılır", () => {
    const ref = { carrier: "dhl", shipment_ref: "R1" }
    const findings = auditOrders(
      [
        { id: "a", display_id: 1, status: "canceled", created_at: daysAgo(30), fulfillments: [{ id: "fa", created_at: daysAgo(9), data: ref }] },
        { id: "b", display_id: 2, created_at: daysAgo(30), payment_collections: paid, fulfillments: [{ id: "fb", created_at: daysAgo(9), data: ref }] },
      ],
      { now }
    )
    const flags = flagsByOrder(findings)
    expect(flags.a).toMatchObject({ level: "error", label: "İptalde açık gönderi" })
    expect(flags.b).toMatchObject({ level: "error", label: "Aynı gönderi iki kayıtta" })
  })
})
