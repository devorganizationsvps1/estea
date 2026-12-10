/**
 * Toplu etiket listesinde siparişe girmeden kontrol: kalemler ("1 × İlk Hasat Çay · 1000 gr")
 * ve DHL'e bildirilen koli ("2 desi · 1 kg").
 */

type Dict = Record<string, unknown>

export type ListItem = {
  title?: string | null
  product_title?: string | null
  variant_title?: string | null
  quantity?: unknown
  detail?: { quantity?: unknown } | null
}

const num = (value: unknown): number => {
  if (value && typeof value === "object") {
    const v = value as Dict
    return num(v.numeric ?? v.value)
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "")

export type ItemLine = { quantity: number; title: string; variant: string }

export function itemLines(items: ListItem[] | null | undefined): ItemLine[] {
  return (items || []).map((item) => {
    const variant = str(item.variant_title)
    return {
      // Satır adedi order_item (detail) tablosunda; line item kolonu boş gelebilir.
      quantity: num(item.quantity) || num(item.detail?.quantity),
      title: str(item.product_title) || str(item.title) || "—",
      variant: !variant || /^default/i.test(variant) ? "" : variant,
    }
  })
}

/**
 * Gönderi verisindeki koli (`dhl_parcel`) → "2 desi · 1 kg". Hesap DHL'e gidenle aynı:
 * desi = en×boy×yükseklik / 3000 yukarı, kg yukarı, ikisi de en az 1
 * (modules/carrier/adapters/dhl/shipment.ts → parcelToPiece). Koli yoksa "".
 */
export function parcelSummary(data: Dict | null | undefined): string {
  const p = data?.dhl_parcel as Dict | undefined
  if (!p || typeof p !== "object") return ""
  const desiRaw = (num(p.length) * num(p.width) * num(p.height)) / 3000
  const desi = Math.max(1, Math.ceil(desiRaw - 1e-9))
  const kg = Math.max(1, Math.ceil(num(p.weight) - 1e-9))
  return `${desi} desi · ${kg} kg`
}
