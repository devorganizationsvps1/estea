/**
 * Ortak GTM. Dokploy boş string geçse bile canlıda açılsın diye varsayılan var.
 * Kapatmak için: NEXT_PUBLIC_GTM_ID=off
 */
export const GTM_ID = (() => {
  const v = (process.env.NEXT_PUBLIC_GTM_ID || '').trim()
  if (v === '0' || v === 'off') return ''
  return v || 'GTM-PF7R2XGB'
})()
