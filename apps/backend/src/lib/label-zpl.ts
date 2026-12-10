/**
 * DHL eCommerce etiketi 203 dpi ZPL gelir (≈10,4 × 12 cm). Nasıl basılacağı:
 *
 * - **pdf (varsayılan, 2026-12-10):** etiket kendi sunucumuzda PDF sayfasına 1:1 çizilir
 *   (lib/zpl-pdf.ts), fişle aynı pencerede açılır, tek "Yazdır" ile basılır; dosya inmez,
 *   alıcı bilgisi dışarı gitmez. Barkod küçültülmez (eski Labelary PDF'i fiş alanına
 *   sığdırıldığı için barkodu ~%62 küçültüyordu; DHL konveyör okuması barkod kalitesi ister).
 * - **zpl (`DHL_LABEL_FORMAT=zpl`):** ZPL olduğu gibi, birden çok sipariş tek dosyada (her
 *   etiket kendi ^XA…^XZ bloğu) indirilir, Zebra uyumlu yazıcıya "raw" basılır.
 *   Kurulum: docs/DHL-APIZONE.md → "Etiket baskısı (ZPL)". Panelde "ZPL indir" her kipte var.
 * - **labelary (`DHL_LABEL_PDF=labelary`):** eski yol; alıcı bilgisi Labelary'ye gider.
 */
import type { LabelOrder } from "./order-packing-label"

type Env = Record<string, string | undefined>

export type ZplPrintMode = "pdf" | "zpl" | "labelary"

export function zplPrintMode(env: Env = process.env): ZplPrintMode {
  if (String(env.DHL_LABEL_PDF ?? "").trim().toLowerCase() === "labelary") return "labelary"
  if (String(env.DHL_LABEL_FORMAT ?? "").trim().toLowerCase() === "zpl") return "zpl"
  return "pdf"
}

/** ZPL etiketi Labelary ile PDF'e mi çevrilir (eski yol, yalnız açık tercih)? */
export function zplLabelsAsPdf(env: Env = process.env): boolean {
  return zplPrintMode(env) === "labelary"
}

const hasZplOnly = (order: LabelOrder) => Boolean(order.carrierLabelZpl) && !order.carrierLabelUrl

/** Bu sipariş etiketi ZPL dosyasıyla mı basılır (yalnız zpl kipi)? */
export function printsAsZpl(order: LabelOrder, env: Env = process.env): boolean {
  return hasZplOnly(order) && zplPrintMode(env) === "zpl"
}

/** Bu siparişin ZPL etiketi PDF'e bizde mi çizilir (varsayılan kip)? */
export function rendersZplInPdf(order: LabelOrder, env: Env = process.env): boolean {
  return hasZplOnly(order) && zplPrintMode(env) === "pdf"
}

export type ZplBundle = {
  /** Tüm etiketler art arda; boşsa ZPL'li sipariş yok. */
  zpl: string
  /** ZPL'e giren sipariş id'leri ("etiket yazdırıldı" işareti bunlara). */
  includedIds: string[]
  /** PDF ile basılacaklar: firmanın PDF etiketi olanlar ya da gönderisi olmayanlar (hazırlık fişi). */
  pdfIds: string[]
  /** Gönderi var ama etiket yok (bekliyor / kayıp) — adlarıyla. */
  skipped: string[]
}

function displayName(order: LabelOrder): string {
  return order.shipment?.orderNumber || `#${order.displayId || order.id}`
}

/** Saf: sipariş etiketlerini ZPL dosyası / PDF / atlanan olarak ayırır. */
/**
 * `force`: kipten bağımsız, ZPL'i olan her etiket dosyaya girer (panelde "ZPL indir").
 */
export function buildZplBundle(labels: LabelOrder[], env: Env = process.env, opts: { force?: boolean } = {}): ZplBundle {
  const blocks: string[] = []
  const includedIds: string[] = []
  const pdfIds: string[] = []
  const skipped: string[] = []
  for (const order of labels) {
    if (opts.force ? hasZplOnly(order) : printsAsZpl(order, env)) {
      blocks.push(order.carrierLabelZpl.trim())
      includedIds.push(order.id)
    } else if (order.shipment && !order.carrierLabelUrl && !order.carrierLabelZpl) {
      skipped.push(displayName(order))
      pdfIds.push(order.id)
    } else {
      pdfIds.push(order.id)
    }
  }
  return { zpl: blocks.length ? `${blocks.join("\r\n")}\r\n` : "", includedIds, pdfIds, skipped }
}

/** İndirilen dosyanın adı: dhl-etiket-20261111-1745.zpl (Türkiye saati). */
export function zplFileName(now: Date = new Date()): string {
  const tr = new Date(now.getTime() + 3 * 3_600_000).toISOString()
  return `dhl-etiket-${tr.slice(0, 10).replace(/-/g, "")}-${tr.slice(11, 16).replace(":", "")}.zpl`
}
