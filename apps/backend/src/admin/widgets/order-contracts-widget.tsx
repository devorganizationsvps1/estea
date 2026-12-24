import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { friendlyError } from "../lib/friendly-error"
import { formatDateTime } from "../lib/dates"
import { Badge, Button, Container, Heading, Text } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "react-router-dom"
import { useState } from "react"

/** src/lib/order-contracts.ts ORDER_CONTRACTS ile aynı (o dosya sunucu tarafı, buraya import edilmez). */
const CONTRACTS = [
  { kind: "on-bilgilendirme-formu", label: "Ön bilgilendirme formu" },
  { kind: "mesafeli-satis-sozlesmesi", label: "Mesafeli satış sözleşmesi" },
] as const

type ContractsMeta = {
  source?: string
  generated_at?: string
  legal_accepted_at?: string | null
  backfilled?: boolean
  text_version?: string
}

const fmt = (iso?: string | null) => formatDateTime(iso) || "—"

/**
 * Sipariş detayı — yeni sistemin sözleşme PDF'leri (S3 contracts/<sipariş>/).
 * PDF'ler sipariş anında üretilir (order.placed → order-contracts.ts).
 */
const OrderContractsWidget = () => {
  const { id: orderId } = useParams()
  const qc = useQueryClient()
  const [msg, setMsg] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["escay-order-contracts", orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const res = await fetch(`/admin/orders/${orderId}?fields=id,metadata`, {
        credentials: "include",
      })
      if (!res.ok) throw new Error(friendlyError())
      const body = (await res.json()) as {
        order?: { metadata?: { contracts?: ContractsMeta; legal_accepted_at?: string; source?: string } | null }
      }
      return body.order?.metadata ?? null
    },
  })

  const generate = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/admin/orders/${orderId}/contracts`, {
        method: "POST",
        credentials: "include",
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(friendlyError(body?.message))
      return body as { skipped?: string }
    },
    onSuccess: (body) => {
      setMsg(body.skipped ? "Zaten oluşturulmuş." : "Oluşturuldu.")
      void qc.invalidateQueries({ queryKey: ["escay-order-contracts", orderId] })
    },
    onError: (err) => setMsg(err instanceof Error ? friendlyError(err.message) : friendlyError()),
  })

  if (!orderId) return null

  const meta = data?.contracts?.source === "medusa" ? data.contracts : null
  const accepted = meta?.legal_accepted_at ?? data?.legal_accepted_at ?? null

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex items-center justify-between gap-x-2">
        <Heading level="h2">Sözleşmeler</Heading>
        {meta?.backfilled ? (
          <Badge size="2xsmall" color="orange">
            Sonradan oluşturuldu
          </Badge>
        ) : null}
      </div>

      {isLoading ? (
        <Text size="small" className="text-ui-fg-subtle">
          Yükleniyor…
        </Text>
      ) : meta ? (
        <>
          <Text size="small" className="text-ui-fg-subtle">
            {accepted ? `Müşteri ${fmt(accepted)} tarihinde onayladı.` : "Müşteri onay tarihi kayıtlı değil."}
          </Text>
          {CONTRACTS.map((c) => (
            <a
              key={c.kind}
              href={`/admin/orders/${orderId}/contracts/${c.kind}`}
              target="_blank"
              rel="noreferrer"
              className="txt-small text-ui-fg-interactive"
            >
              {c.label} (PDF)
            </a>
          ))}
        </>
      ) : (
        <>
          <Text size="small" className="text-ui-fg-subtle">
            Sözleşme dosyaları henüz oluşturulmadı.
            {accepted ? ` Müşteri ${fmt(accepted)} tarihinde onayladı.` : ""}
          </Text>
          <Button
            size="small"
            variant="secondary"
            isLoading={generate.isPending}
            onClick={() => {
              setMsg(null)
              generate.mutate()
            }}
          >
            Sözleşmeleri oluştur
          </Button>
        </>
      )}
      {msg ? (
        <Text size="xsmall" className="text-ui-fg-subtle">
          {msg}
        </Text>
      ) : null}
    </Container>
  )
}

export const config = defineWidgetConfig({
  // Düzen kimliği: scripts/setup-admin-layouts.ts sıralamayı bununla yapar.
  id: "escay-order-contracts",
  zone: "order.details.side.after",
})

export default OrderContractsWidget
