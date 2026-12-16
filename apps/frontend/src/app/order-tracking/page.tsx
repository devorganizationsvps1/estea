import { OrderTrackingForm } from "./OrderTrackingForm"

import { pageMetadata } from "@/lib/seo"

export const metadata = pageMetadata({
  title: "Sipariş Takibi",
  path: "/order-tracking",
  index: false,
})

export default async function OrderTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; email?: string }>
}) {
  const sp = await searchParams
  const initialOrder = typeof sp.order === "string" ? sp.order : ""
  const initialEmail = typeof sp.email === "string" ? sp.email : ""
  const autoLookup = Boolean(initialOrder.trim() && initialEmail.trim())

  return (
    <div className="page-shell">
      <OrderTrackingForm
        initialOrder={initialOrder}
        initialEmail={initialEmail}
        autoLookup={autoLookup}
      />
    </div>
  )
}
