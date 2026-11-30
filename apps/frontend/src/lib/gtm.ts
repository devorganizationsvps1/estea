/**
 * Ortak GTM (landing ile aynı). Dokploy boş string geçse bile varsayılan açık.
 * Kapatmak için: NEXT_PUBLIC_GTM_ID=off
 */
export const GTM_ID = (() => {
  const v = (process.env.NEXT_PUBLIC_GTM_ID || "").trim()
  if (v === "0" || v === "off") return ""
  return v || "GTM-5842QRFZ"
})()
