export const dynamic = 'force-dynamic'

/** Deploy sonrası gerçekten yeni kodun çalıştığını görmek için (uptime / HEALTHCHECK). */
export function GET() {
  return Response.json({
    service: 'escay-landing',
    gitCommit: process.env.GIT_COMMIT ?? 'unknown',
    builtAt: process.env.BUILD_TIMESTAMP ?? 'unknown',
    ga4: Boolean((process.env.NEXT_PUBLIC_GA4_ID || '').trim()),
    gtm: Boolean((process.env.NEXT_PUBLIC_GTM_ID || '').trim()),
    clarity: Boolean((process.env.NEXT_PUBLIC_CLARITY_ID || '').trim()),
  })
}
