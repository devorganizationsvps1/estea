import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import deleteTestOrders from "../../src/scripts/delete-test-orders"
import { OPS_EVENT_MODULE } from "../../src/modules/ops-event"
import { placeGuestStubOrder } from "./helpers/place-order"
import { fulfillOrderItems } from "./helpers/fulfill-order"
import { createAdminHeaders } from "./helpers/auth"
import { createPricedProducts, seedStorefrontFixture } from "./helpers/storefront-fixture"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  env: {
    PAYTR_MOCK: "1",
    PAYTR_MERCHANT_ID: "",
    PAYTR_MERCHANT_KEY: "",
    PAYTR_MERCHANT_SALT: "",
    SHIPPING_CARRIER: "",
    COOKIE_SECURE: "false",
    PARASUT_CLIENT_ID: "",
  },
  testSuite: ({ api, getContainer }) => {
    describe("delete-test-orders betiği", () => {
      it("kuru çalışma dokunmaz; uygulama yalnız verilen siparişi kaldırır, gönderiyi iptal eder, rezervasyonu bırakır", async () => {
        const container = getContainer()
        const fx = await seedStorefrontFixture(container)
        const [product] = await createPricedProducts(container, fx, 1)
        const variantId = product.variants[0].id
        const test = await placeGuestStubOrder(api, fx, variantId, "test@example.com", { quantity: 2 })
        const real = await placeGuestStubOrder(api, fx, variantId, "real@example.com")
        await fulfillOrderItems(container, {
          orderId: test.id,
          itemId: test.items[0].id,
          quantity: 1,
          locationId: fx.stockLocationId,
          shippingOptionId: fx.shippingOptionId,
        })

        const ops = container.resolve(OPS_EVENT_MODULE) as any
        await ops.createOpsEvents([
          { kind: "shipment.audit", level: "warning", title: "x", order_id: test.id },
          { kind: "shipment.poll", level: "warning", title: `DHL gönderisi bulunamadı: ESC-${test.display_id}` },
          { kind: "shipment.poll", level: "warning", title: `DHL gönderisi bulunamadı: ESC-${real.display_id}` },
        ])

        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const orderIds = async () =>
          ((await query.graph({ entity: "order", fields: ["id"], filters: { id: [test.id, real.id] } })).data as { id: string }[])
            .map((o) => o.id)
            .sort()
        const inventory = container.resolve(Modules.INVENTORY)
        const reservations = (lineItemId: string) => inventory.listReservationItems({ line_item_id: lineItemId })

        const args = { container, args: [String(test.display_id)] } as any
        delete process.env.DELETE_TEST_ORDERS_APPLY
        await deleteTestOrders(args)
        expect(await orderIds()).toEqual([test.id, real.id].sort())

        const testReservationsBefore = await reservations(test.items[0].id)
        expect(testReservationsBefore.length).toBeGreaterThan(0)

        process.env.DELETE_TEST_ORDERS_APPLY = "1"
        try {
          await deleteTestOrders(args)
        } finally {
          delete process.env.DELETE_TEST_ORDERS_APPLY
        }

        expect(await orderIds()).toEqual([real.id])
        expect(await reservations(test.items[0].id)).toHaveLength(0)
        expect((await reservations(real.items[0].id)).length).toBeGreaterThan(0)

        const fulfillments = await container.resolve(Modules.FULFILLMENT).listFulfillments({}, { take: 50 })
        expect(fulfillments.length).toBeGreaterThan(0)
        expect(fulfillments.every((f) => f.canceled_at)).toBe(true)

        const events: { title: string; order_id: string | null; kind: string }[] = await ops.listOpsEvents({}, { take: 50 })
        expect(events.filter((e) => e.order_id === test.id)).toHaveLength(0)
        expect(events.filter((e) => e.order_id === real.id).length).toBeGreaterThan(0)
        expect(events.filter((e) => e.kind === "shipment.poll").map((e) => e.title)).toEqual([
          `DHL gönderisi bulunamadı: ESC-${real.display_id}`,
        ])

        // Panel listesi silinen siparişi göstermez.
        const admin = await createAdminHeaders(container)
        const list = await api.get("/admin/orders?fields=id&limit=50", admin)
        expect(list.data.orders.map((o: { id: string }) => o.id)).toEqual([real.id])
      })
    })
  },
})
