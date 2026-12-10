import {
  rejectedReturnQuantities,
  storeReturnableQuantity,
} from "../returns/_create-return"

const rejectedMeta = { escay_rejection: { rejected: true, at: "2026-12-09T10:00:00Z" } }

describe("reddedilen iade adedi", () => {
  it("3 adetten 1'i reddedilip iade iptal edildiyse yalnız o adet kilitlenir", () => {
    // Ret iadeyi iptal etti: Medusa talep adedini serbest bıraktı (requested 0)
    const detail = { delivered_quantity: 3, return_requested_quantity: 0 }
    const rejected = rejectedReturnQuantities([
      { status: "canceled", metadata: rejectedMeta, items: [{ item_id: "L1", quantity: 1 }] },
    ])
    expect(rejected.get("L1")).toBe(1)
    expect(storeReturnableQuantity(detail, rejected.get("L1") ?? 0)).toBe(2)
  })

  it("tüm adetler reddedildiyse kalem kilitli kalır", () => {
    const rejected = rejectedReturnQuantities([
      { canceled_at: "2026-12-09T10:00:00Z", metadata: rejectedMeta, items: [{ item_id: "L1", quantity: 2 }] },
      { status: "canceled", metadata: { rejected: true }, items: [{ item_id: "L1", quantity: 1 }] },
    ])
    expect(rejected.get("L1")).toBe(3)
    expect(storeReturnableQuantity({ delivered_quantity: 3 }, 3)).toBe(0)
  })

  it("teslim alınmış iadenin reddi iptal edilmez: adet Medusa sayaçlarında, ikinci kez düşülmez", () => {
    const rejected = rejectedReturnQuantities([
      { status: "received", metadata: rejectedMeta, items: [{ item_id: "L1", quantity: 1 }] },
    ])
    expect(rejected.size).toBe(0)
    expect(storeReturnableQuantity({ delivered_quantity: 3, return_received_quantity: 1 }, 0)).toBe(2)
  })

  it("reddedilmemiş iptal iadeler adedi kilitlemez", () => {
    const rejected = rejectedReturnQuantities([
      { status: "canceled", metadata: { customer_note: "vazgeçtim" }, items: [{ item_id: "L1", quantity: 2 }] },
    ])
    expect(rejected.size).toBe(0)
  })

  it("adetler kalem başına ayrı sayılır, BigNumber biçimi okunur", () => {
    const rejected = rejectedReturnQuantities([
      {
        status: "canceled",
        metadata: rejectedMeta,
        items: [
          { item_id: "L1", quantity: { value: "1" } },
          { item_id: "L2", quantity: 2 },
          { item_id: null, quantity: 5 },
        ],
      },
    ])
    expect(Object.fromEntries(rejected)).toEqual({ L1: 1, L2: 2 })
  })
})
