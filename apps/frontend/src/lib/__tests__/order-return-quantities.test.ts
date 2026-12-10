import { describe, expect, it } from "vitest"
import {
  getReturnableQuantity,
  hasRejectedReturn,
  rejectedReturnQuantities,
} from "@/components/order/order-types"

const rejected = { escay_rejection: { rejected: true } }

describe("iade formunda reddedilen adet", () => {
  it("3 adetten 1'i reddedildiyse kalan 2 adet iade edilebilir", () => {
    const returns = [{ status: "canceled", metadata: rejected, items: [{ item_id: "L1", quantity: 1 }] }]
    const max = getReturnableQuantity({ delivered_quantity: 3 }) - (rejectedReturnQuantities(returns).get("L1") ?? 0)
    expect(max).toBe(2)
    expect(hasRejectedReturn(returns)).toBe(true)
  })

  it("teslim alınmış iadenin reddi ikinci kez düşülmez", () => {
    const returns = [{ status: "received", metadata: rejected, items: [{ item_id: "L1", quantity: 1 }] }]
    expect(rejectedReturnQuantities(returns).size).toBe(0)
    expect(getReturnableQuantity({ delivered_quantity: 3, return_received_quantity: 1 })).toBe(2)
  })

  it("reddedilmemiş iptal iade kilitlemez; eski kayıt biçimi (metadata.rejected) okunur", () => {
    expect(
      rejectedReturnQuantities([{ status: "canceled", metadata: {}, items: [{ item_id: "L1", quantity: 2 }] }]).size
    ).toBe(0)
    expect(
      rejectedReturnQuantities([
        { canceled_at: "2026-12-09", metadata: { rejected: true }, items: [{ item_id: "L1", quantity: "2" }] },
      ]).get("L1")
    ).toBe(2)
    expect(hasRejectedReturn([{ metadata: {} }])).toBe(false)
  })
})
