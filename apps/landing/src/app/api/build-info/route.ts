import { GTM_ID } from '@/lib/gtm'

export const dynamic = 'force-dynamic'

function clarityOn() {
  const v = (process.env.NEXT_PUBLIC_CLARITY_ID || '').trim()
  if (v === '0' || v === 'off') return false
  return true // varsayılan zlr4u43lj2
}

/** Deploy sonrası gerçekten yeni kodun çalıştığını görmek için (uptime / HEALTHCHECK). */
export function GET() {
  return Response.json({
    service: 'escay-landing',
    gitCommit: process.env.GIT_COMMIT ?? 'unknown',
    builtAt: process.env.BUILD_TIMESTAMP ?? 'unknown',
    ga4: Boolean((process.env.NEXT_PUBLIC_GA4_ID || '').trim()),
    gtm: Boolean(GTM_ID),
    clarity: clarityOn(),
  })
}
