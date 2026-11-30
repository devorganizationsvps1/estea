/** Boşsa GTM yüklenmez. Dokploy: Build-time Argument. */
export const GTM_ID = (process.env.NEXT_PUBLIC_GTM_ID || '').trim()
