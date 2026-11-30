/**
 * Ortak GTM (Ads bağlı kapsayıcı, landing ile aynı).
 * Dokploy'da eski GTM-5842QRFZ kaldıysa yok sayılır.
 * Kapatmak: NEXT_PUBLIC_GTM_ID=off
 */
const DEFAULT_GTM = "GTM-PF7R2XGB"
const LEGACY_GTM = "GTM-5842QRFZ"

export const GTM_ID = (() => {
  const v = (process.env.NEXT_PUBLIC_GTM_ID || "").trim()
  if (v === "0" || v === "off") return ""
  if (!v || v === LEGACY_GTM) return DEFAULT_GTM
  return v
})()
