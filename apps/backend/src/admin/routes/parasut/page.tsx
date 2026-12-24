import { defineRouteConfig } from "@medusajs/admin-sdk"
import { friendlyError } from "../../lib/friendly-error"
import { DocumentText } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Text } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { InlineConfirm, type ConfirmSpec } from "../../components/inline-confirm"
import { formatDateTime } from "../../lib/dates"

type ConnectionResponse = {
  config: {
    mode: "mock" | "live"
    env: "prod" | "staging"
    clientIdConfigured: boolean
    companyIdConfigured: boolean
    companyId: string | null
    redirectUri: string
    dryRun: boolean
  }
  authorization: {
    connected: boolean
    stale: boolean
    connectedAt: string | null
    lastRefreshedAt: string | null
    refreshExpiresAt: string | null
    lastError: string | null
    lastErrorAt: string | null
  } | null
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "content-type": "application/json" },
    ...init,
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(friendlyError(body?.message))
  return body as T
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-[12rem_1fr] sm:gap-4">
    <Text size="small" className="text-ui-fg-subtle">{label}</Text>
    <div className="min-w-0 break-words">{children}</div>
  </div>
)

const ParasutPage = () => {
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null)
  const result = params.get("baglanti")
  const resultMessage = params.get("mesaj")

  const { data, isLoading, error } = useQuery({
    queryKey: ["escay-parasut-connection"],
    queryFn: () => api<ConnectionResponse>("/admin/parasut/connection"),
  })

  const connect = useMutation({
    mutationFn: () => api<{ url: string }>("/admin/parasut/connect", { method: "POST" }),
    onSuccess: ({ url }) => {
      window.location.assign(url)
    },
  })

  const disconnect = useMutation({
    mutationFn: () => api("/admin/parasut/connection", { method: "DELETE" }),
    onSuccess: () => {
      setConfirm(null)
      void qc.invalidateQueries({ queryKey: ["escay-parasut-connection"] })
    },
  })

  const cfg = data?.config
  const auth = data?.authorization
  const live = cfg?.mode === "live"

  return (
    <Container className="flex flex-col gap-4 p-6">
      <div className="flex flex-col gap-1">
        <Heading level="h1">Paraşüt bağlantısı</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Fatura ve stok Paraşüt üzerinden yürür. Bağlantıyı Paraşüt'te bu iş için açılmış
          kullanıcıyla kurun; bir kez yapılır, sonrasında kendiliğinden yenilenir.
        </Text>
      </div>

      {result === "tamam" ? (
        <div className="rounded-md border border-ui-border-base bg-ui-bg-subtle p-3">
          <Text size="small">Bağlantı kuruldu.</Text>
        </div>
      ) : result === "hata" ? (
        <div className="rounded-md border border-ui-border-error p-3">
          <Text size="small" className="text-ui-fg-error">
            {friendlyError(resultMessage, "Bağlantı kurulamadı. Yeniden deneyin; düzelmezse teknik sorumluya haber verin.")}
          </Text>
        </div>
      ) : null}

      {isLoading ? <Text size="small">Yükleniyor…</Text> : null}
      {error ? (
        <Text size="small" className="text-ui-fg-error">
          {error instanceof Error ? friendlyError(error.message) : friendlyError()}
        </Text>
      ) : null}

      {cfg ? (
        <div className="divide-y divide-ui-border-base">
          <Row label="Durum">
            {!live ? (
              <Badge size="2xsmall" color="orange">Kurulum tamamlanmadı</Badge>
            ) : auth?.connected ? (
              <Badge size="2xsmall" color="green">Bağlı</Badge>
            ) : auth?.stale ? (
              <Badge size="2xsmall" color="red">Yeniden bağlanın</Badge>
            ) : (
              <Badge size="2xsmall" color="red">Bağlı değil</Badge>
            )}
            {cfg.dryRun ? (
              <Badge size="2xsmall" color="orange" className="ml-2">Taslak modu: resmi fatura kesilmez</Badge>
            ) : null}
          </Row>
          {auth?.connectedAt ? (
            <Row label="Bağlandı">
              <Text size="small">{formatDateTime(auth.connectedAt)}</Text>
            </Row>
          ) : null}
          {auth?.lastError ? (
            <Row label="Son deneme">
              <Text size="small" className="text-ui-fg-error">
                Bağlantı yenilenemedi. Yeniden bağlanın; düzelmezse teknik sorumluya haber verin.
              </Text>
            </Row>
          ) : null}
          {/* Kurulum bilgisi günlük işte gerekmez; ops-events sayfasındaki açılım kalıbı. */}
          <details className="py-3 text-ui-fg-subtle">
            <summary className="cursor-pointer txt-compact-small">Teknik ayrıntı</summary>
            <div className="divide-y divide-ui-border-base">
              <Row label="Ortam">
                <Text size="small">{cfg.env === "prod" ? "Canlı (id.parasut.com)" : "Staging (id-staging.parasut.com)"}</Text>
              </Row>
              <Row label="Firma no">
                <Text size="small" className="font-mono">{cfg.companyId || "—"}</Text>
              </Row>
              <Row label="Geri dönüş adresi">
                <Text size="small" className="font-mono">{cfg.redirectUri}</Text>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Paraşüt başvurusunda kayıtlı adresle birebir aynı olmalı.
                </Text>
              </Row>
              {auth?.lastRefreshedAt ? (
                <Row label="Son yenileme">
                  <Text size="small">{formatDateTime(auth.lastRefreshedAt)}</Text>
                </Row>
              ) : null}
              {auth?.refreshExpiresAt ? (
                <Row label="Kullanılmazsa düşer">
                  <Text size="small">{formatDateTime(auth.refreshExpiresAt)}</Text>
                </Row>
              ) : null}
              {auth?.lastError ? (
                <Row label="Son hata">
                  <Text size="small" className="text-ui-fg-error">{auth.lastError}</Text>
                  {auth.lastErrorAt ? (
                    <Text size="xsmall" className="text-ui-fg-subtle">{formatDateTime(auth.lastErrorAt)}</Text>
                  ) : null}
                </Row>
              ) : null}
            </div>
          </details>
        </div>
      ) : null}

      {live ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="small"
              isLoading={connect.isPending}
              onClick={() => {
                setParams({}, { replace: true })
                connect.mutate()
              }}
            >
              {auth?.connected ? "Yeniden bağlan" : "Paraşüt'e bağlan"}
            </Button>
            {auth?.connected ? (
              <Button
                size="small"
                variant="secondary"
                onClick={() =>
                  setConfirm({
                    text: "Bağlantı silinir. Faturalar ve stok eşitlemesi yeniden bağlanana kadar çalışmaz.",
                    confirmLabel: "Bağlantıyı kes",
                    danger: true,
                    onConfirm: () => disconnect.mutate(),
                  })
                }
              >
                Bağlantıyı kes
              </Button>
            ) : null}
          </div>
          {connect.error ? (
            <Text size="small" className="text-ui-fg-error">
              {connect.error instanceof Error ? friendlyError(connect.error.message) : friendlyError()}
            </Text>
          ) : null}
          <InlineConfirm spec={confirm} loading={disconnect.isPending} onClose={() => setConfirm(null)} />
        </div>
      ) : null}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Paraşüt", icon: DocumentText, rank: 99 })

export default ParasutPage
