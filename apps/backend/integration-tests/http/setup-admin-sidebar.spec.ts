import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import setupAdminSidebar, { SIDEBAR_ZONE } from "../../src/scripts/setup-admin-sidebar"
import { createAdminHeaders } from "./helpers/auth"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  env: { PAYTR_MOCK: "1", PAYTR_OID_PREFIX: "STG", SHIPPING_CARRIER: "", PARASUT_CLIENT_ID: "" },
  testSuite: ({ api, getContainer }) => {
    describe("setup-admin-sidebar", () => {
      it("varsayılan menü sırasını bir kez yazar; panelden kaydedilen sırayı ezmez", async () => {
        const container = getContainer()
        const admin = await createAdminHeaders(container)
        const settings = container.resolve(Modules.SETTINGS) as any
        const args = { container, args: [] } as any

        await setupAdminSidebar(args)
        const read = async () =>
          (await api.get(`/admin/layouts/${SIDEBAR_ZONE}/configuration`, admin)).data
        const first = await read()
        const widgets = first.default_configuration.configuration.widgets
        expect(widgets["core:nav:/orders"].order).toBeLessThan(widgets["core:nav:/iadeler"].order)
        expect(widgets["core:nav:/parasut"].order).toBeGreaterThan(widgets["core:nav:/kargo-uzlastirma"].order)
        // Kişisel düzen yokken kişisel görünüm varsayılanı kullanır.
        expect(first.personal_configuration).toBeFalsy()

        // Panelden kaydedilmiş gibi: Paraşüt en üstte.
        await settings.setSystemDefaultLayoutConfiguration(SIDEBAR_ZONE, {
          widgets: { ...widgets, "core:nav:/parasut": { order: 1, section: "main" } },
        })
        await setupAdminSidebar(args)
        const after = await read()
        expect(after.default_configuration.configuration.widgets["core:nav:/parasut"].order).toBe(1)
      })
    })
  },
})
