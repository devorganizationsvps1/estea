import { defineRouteConfig } from "@medusajs/admin-sdk"
import { friendlyError } from "../../lib/friendly-error"
import { formatTL } from "../../lib/money"
import { ArrowUturnLeft } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useRef } from "react"
import { Link, useNavigate } from "react-router-dom"
import { formatEventDate } from "../../lib/ops-events"
import { useNavBadges } from "../../components/nav-badges"
import { usePersistedState, useScrollRestore } from "../../lib/persisted-state"

type ReturnState = "open" | "received" | "refunded" | "problem" | "rejected" | "canceled"
type BadgeColor = "green" | "orange" | "red" | "grey" | "blue"

type AdminReturn = {
  id: string
  state: ReturnState
  created_at: string
  order_id: string | null
  order_display_id: number | null
  customer: string
  email: string
  source: string | null
  customer_note: string | null
  tracking_number: string | null
  return_code: string | null
  return_code_sent?: boolean
  exchange?: boolean
  send_back?: "awaiting" | "shipped" | "delivered" | "returned" | "closed" | "disposed" | null
  refund_amount: number | null
  refund_error: string | null
  manual_required: boolean
  items: { title: string; quantity: number; received_quantity: number; reason: string | null }[]
}

type ReturnsResponse = {
  returns: AdminReturn[]
  counts: Record<ReturnState, number>
  total: number
}

const STATE: Record<ReturnState, { label: string; color: BadgeColor }> = {
  open: { label: "Bekliyor (paket gelmedi)", color: "orange" },
  received: { label: "Teslim alındı", color: "blue" },
  refunded: { label: "Para iade edildi", color: "green" },
  problem: { label: "Sorunlu", color: "red" },
  rejected: { label: "Reddedildi", color: "grey" },
  canceled: { label: "İptal", color: "grey" },
}

const FILTERS: { value: ReturnState | "all"; label: string }[] = [
  { value: "open", label: "Bekleyen" },
  { value: "problem", label: "Sorunlu" },
  { value: "received", label: "Teslim alındı" },
  { value: "refunded", label: "Para iade edildi" },
  { value: "rejected", label: "Reddedildi" },
  { value: "all", label: "Tümü" },
]

const SOURCE_LABEL: Record<string, string> = {
  customer: "Üye",
  guest: "Misafir",
  admin: "Panelden",
}

/**
 * Tüm iadeler tek listede. Satıra tıklayınca iade sayfası açılır (/iadeler/:id);
 * teslim alma / reddetme orada.
 */
const ReturnsPage = () => {
  useNavBadges()
  const navigate = useNavigate()
  const [filter, setFilter] = usePersistedState<ReturnState | "all">("returns:filter", "open")

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["escay-returns"],
    queryFn: async () => {
      const res = await fetch(`/admin/escay-returns`, { credentials: "include" })
      if (!res.ok) throw new Error(friendlyError())
      return res.json() as Promise<ReturnsResponse>
    },
  })

  const all = data?.returns || []
  const rows = filter === "all" ? all : all.filter((r) => r.state === filter)
  const counts = data?.counts
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollRestore("returns", rootRef, !isLoading)

  // Durum hücresi: masaüstü tablosu ve telefon kartı aynı içeriği kullanır.
  const statusOf = (r: AdminReturn) => {
    const st = STATE[r.state]
    return (
      <>
                    <Badge size="2xsmall" color={st.color}>
                      {r.state === "problem" && r.manual_required ? "Elle iade gerekli (havale)" : st.label}
                    </Badge>
                    {r.exchange ? (
                      <Badge size="2xsmall" color="blue" className="ml-1">Değişim</Badge>
                    ) : null}
                    {r.send_back === "awaiting" ? (
                      <Badge size="2xsmall" color="orange" className="ml-1">Ürün geri gönderilecek</Badge>
                    ) : r.send_back === "returned" ? (
                      <Badge size="2xsmall" color="red" className="ml-1">Geri gönderim bize döndü</Badge>
                    ) : null}
                    {r.state === "refunded" && r.refund_amount != null ? (
                      <div className="txt-compact-small text-ui-fg-subtle">{formatTL(r.refund_amount)}</div>
                    ) : null}
                    {r.state === "problem" && !r.manual_required && r.refund_error ? (
                      <div className="txt-compact-small text-ui-fg-error">{r.refund_error}</div>
                    ) : null}
                    {r.state === "open" ? (
                      r.return_code ? (
                        <div className={`txt-compact-small ${r.return_code_sent === false ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}>
                          İade kodu: {r.return_code}
                          {r.return_code_sent === false ? ", müşteriye gönderilemedi" : ""}
                        </div>
                      ) : (
                        <div className="txt-compact-small text-ui-fg-error">İade kodu gönderilmedi</div>
                      )
                    ) : null}
      </>
    )
  }

  return (
    <Container ref={rootRef} className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <Heading level="h1">İadeler</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            İadeyi açın; paket gelince teslim alın, para iadesi otomatik başlar. Kabul edilmeyeni oradan reddedin.
          </Text>
        </div>
        <Button size="small" variant="secondary" isLoading={isFetching} onClick={() => refetch()}>
          Yenile
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 px-6 py-3">
        {FILTERS.map((f) => {
          const n = f.value === "all" ? data?.total ?? 0 : counts?.[f.value] ?? 0
          return (
            <Button
              key={f.value}
              size="small"
              variant={filter === f.value ? "primary" : "transparent"}
              onClick={() => setFilter(f.value)}
            >
              {f.label} ({n})
            </Button>
          )
        })}
      </div>

      {isLoading ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">Yükleniyor…</Text>
      ) : rows.length === 0 ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">Bu durumda iade yok.</Text>
      ) : (
        <>
        {/* Telefonda tablo yerine satır kartı: sipariş no ve durum üstte, hiçbir şey ekran dışında kalmaz. */}
        <ul className="m-0 list-none divide-y p-0 sm:hidden">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to={`/iadeler/${r.id}`} className="flex flex-col gap-1 px-6 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="txt-compact-small-plus text-ui-fg-interactive">
                    #{r.order_display_id ?? r.order_id?.slice(-6) ?? "—"} {r.customer}
                  </span>
                  <span className="txt-compact-small text-ui-fg-subtle">{formatEventDate(r.created_at)}</span>
                </div>
                <div>{statusOf(r)}</div>
                {r.items.map((it, i) => (
                  <div key={i} className="txt-compact-small text-ui-fg-subtle">
                    {it.quantity} × {it.title}
                  </div>
                ))}
              </Link>
            </li>
          ))}
        </ul>
        <div className="overflow-x-auto max-sm:hidden">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Tarih</Table.HeaderCell>
              <Table.HeaderCell>Sipariş</Table.HeaderCell>
              <Table.HeaderCell>Müşteri</Table.HeaderCell>
              <Table.HeaderCell>Ürünler / sebep</Table.HeaderCell>
              <Table.HeaderCell>Durum</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((r) => {
              return (
                <Table.Row
                  key={r.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("a,button,input")) return
                    navigate(`/iadeler/${r.id}`)
                  }}
                >
                  <Table.Cell className="whitespace-nowrap">{formatEventDate(r.created_at)}</Table.Cell>
                  <Table.Cell>
                    {r.order_id ? (
                      <Link
                        to={`/iadeler/${r.id}`}
                        aria-label={`Sipariş #${r.order_display_id ?? r.order_id.slice(-6)} iadesini aç`}
                        className="-my-2 inline-flex min-h-[40px] min-w-[44px] items-center text-ui-fg-interactive"
                      >
                        #{r.order_display_id ?? r.order_id.slice(-6)}
                      </Link>
                    ) : "—"}
                  </Table.Cell>
                  <Table.Cell>
                    <div className="txt-compact-small-plus">{r.customer || "—"}</div>
                    <div className="txt-compact-small text-ui-fg-subtle">
                      {r.source ? SOURCE_LABEL[r.source] || r.source : "Panelden"}
                    </div>
                  </Table.Cell>
                  <Table.Cell className="max-w-[420px]">
                    {r.items.map((it, i) => (
                      <div key={i} className="txt-compact-small">
                        {it.quantity} × {it.title}
                        {it.reason ? <span className="text-ui-fg-subtle">, {it.reason}</span> : null}
                      </div>
                    ))}
                    {r.customer_note ? (
                      <div className="txt-compact-small text-ui-fg-subtle">Not: {r.customer_note}</div>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell>{statusOf(r)}</Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
        </div>
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "İadeler",
  rank: 2,
  icon: ArrowUturnLeft,
})

export default ReturnsPage
