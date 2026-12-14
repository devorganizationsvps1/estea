/**
 * Sol menünün Es Çay sırasını Medusa'nın varsayılan düzeni olarak bir kez yazar.
 * Sıra bundan sonra panelden değiştirilir: sağ üstteki "Düzeni özelleştir" → sol menü →
 * sürükle → Kaydet ("Varsayılan" herkes için, "Kişisel" yalnız o kullanıcı için).
 *
 *   npx medusa exec ./src/scripts/setup-admin-sidebar.js
 *
 * Varsayılan düzen zaten kayıtlıysa (panelden kaydedildiyse) dokunmaz; panelin sırası
 * geçerli kalır. Bilerek ezmek için ADMIN_SIDEBAR_FORCE=1 (canlıda ayrıca
 * ESCAY_PROD_WRITE=setup-admin-sidebar).
 *
 * Kişisel düzeni olan kullanıcı varsayılanı görmez; betik onları listeler. O kullanıcı
 * panelde düzenleme ekranında "Varsayılan"ı seçip kaydederek varsayılana döner.
 *
 * Yeni eklenen menü öğeleri (bu listede olmayanlar) sona düşer:
 * scripts/patch-dashboard-order-filters.mjs → LayoutUnorderedNavLast.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { assertProdWriteAllowed } from "../lib/prod-write-guard"

export const SIDEBAR_ZONE = "sidebar"

/** Medusa menü kimlikleri: "core:" + LayoutComposer.Entry id ("nav:" + rota). */
export const SIDEBAR_ORDER = [
  "core:Searchbar",
  "core:nav:/orders",
  "core:nav:/iadeler",
  "core:nav:/degisimler",
  "core:nav:/products",
  "core:nav:/inventory",
  "core:nav:/customers",
  "core:nav:/sales-stats",
  "core:nav:/promotions",
  "core:nav:/price-lists",
  "core:nav:/ops-events",
  "core:nav:/kargo-uzlastirma",
  "core:nav:/parasut",
]

export function sidebarWidgets(): Record<string, { order: number; section: string }> {
  return Object.fromEntries(SIDEBAR_ORDER.map((id, i) => [id, { order: (i + 1) * 10, section: "main" }]))
}

type LayoutRow = { user_id?: string | null; configuration?: { widgets?: Record<string, unknown> } | null }

export default async function setupAdminSidebar({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const settings = container.resolve(Modules.SETTINGS) as unknown as {
    listLayoutConfigurations: (f: Record<string, unknown>, c?: Record<string, unknown>) => Promise<LayoutRow[]>
    setSystemDefaultLayoutConfiguration: (zone: string, configuration: Record<string, unknown>) => Promise<unknown>
  }
  const force = process.env.ADMIN_SIDEBAR_FORCE === "1"

  const rows = await settings.listLayoutConfigurations({ zone: SIDEBAR_ZONE }, { take: 1000 })
  const existingDefault = rows.find((r) => !r.user_id && Object.keys(r.configuration?.widgets ?? {}).length)

  if (existingDefault && !force) {
    logger.info("[admin-sidebar] varsayılan menü düzeni zaten kayıtlı (panelden) — dokunulmadı. Ezmek için ADMIN_SIDEBAR_FORCE=1.")
  } else {
    if (existingDefault) assertProdWriteAllowed("setup-admin-sidebar")
    await settings.setSystemDefaultLayoutConfiguration(SIDEBAR_ZONE, { widgets: sidebarWidgets() })
    logger.info(`[admin-sidebar] varsayılan menü düzeni yazıldı (${SIDEBAR_ORDER.length} öğe).`)
  }

  const personal = rows.filter((r) => r.user_id && Object.keys(r.configuration?.widgets ?? {}).length)
  if (personal.length) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "user", fields: ["id", "email"], filters: { id: personal.map((r) => r.user_id!) } })
    const emails = (data as { email: string }[]).map((u) => u.email)
    logger.warn(
      `[admin-sidebar] kişisel menü düzeni olan kullanıcılar varsayılanı görmez: ${emails.join(", ")}. ` +
        "Panelde düzenleme ekranında Varsayılan'ı seçip kaydederek varsayılana dönebilirler."
    )
  }
}
