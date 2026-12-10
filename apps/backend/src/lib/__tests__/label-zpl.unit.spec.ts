import { buildZplBundle, printsAsZpl, rendersZplInPdf, zplFileName, zplLabelsAsPdf, zplPrintMode } from "../label-zpl"
import type { LabelOrder } from "../order-packing-label"

function label(partial: Partial<LabelOrder> & { id: string }): LabelOrder {
  return {
    displayId: "65",
    createdAt: null,
    customerName: "Ayşe Yılmaz",
    phone: "",
    email: "",
    addressLines: [],
    lines: [],
    note: "",
    carrier: "DHL eCommerce",
    trackingNumber: "",
    shipment: { orderNumber: `ESC-${partial.id}` } as LabelOrder["shipment"],
    carrierLabelUrl: "",
    carrierLabelZpl: "",
    ...partial,
  }
}

describe("DHL etiketi ZPL dosyası", () => {
  const ZPL = "^XA^PW831^LL0959^FDx^FS^XZ\r\n"

  const ZPL_MODE = { DHL_LABEL_FORMAT: "zpl" }

  it("ZPL'li siparişler tek dosyada, sırayla; PDF'liler ve gönderisizler PDF'e; etiketi olmayan gönderi atlanır", () => {
    const b = buildZplBundle(
      [
        label({ id: "1", carrierLabelZpl: ZPL }),
        label({ id: "2", carrierLabelUrl: "https://firma/etiket.pdf" }),
        label({ id: "3", shipment: null }),
        label({ id: "4" }),
        label({ id: "5", carrierLabelZpl: "^XA^FDy^FS^XZ" }),
      ],
      ZPL_MODE
    )
    expect(b.includedIds).toEqual(["1", "5"])
    expect(b.pdfIds).toEqual(["2", "3", "4"])
    expect(b.skipped).toEqual(["ESC-4"])
    expect(b.zpl).toBe("^XA^PW831^LL0959^FDx^FS^XZ\r\n^XA^FDy^FS^XZ\r\n")
    expect(b.zpl.match(/\^XA/g)).toHaveLength(2)
  })

  it("varsayılan: DHL etiketi PDF'e bizde çizilir, dosya inmez; 'ZPL indir' yine dosya verir", () => {
    const o = label({ id: "1", carrierLabelZpl: ZPL })
    expect(zplPrintMode({})).toBe("pdf")
    expect(printsAsZpl(o, {})).toBe(false)
    expect(rendersZplInPdf(o, {})).toBe(true)
    expect(buildZplBundle([o], {}).zpl).toBe("")
    expect(buildZplBundle([o], {}, { force: true }).includedIds).toEqual(["1"])
    // Firmanın PDF etiketi varsa ZPL çizilmez.
    expect(rendersZplInPdf(label({ id: "2", carrierLabelZpl: ZPL, carrierLabelUrl: "https://f/e.pdf" }), {})).toBe(false)
  })

  it("DHL_LABEL_FORMAT=zpl: dosya yolu; DHL_LABEL_PDF=labelary: eski PDF yolu", () => {
    const o = label({ id: "1", carrierLabelZpl: ZPL })
    expect(printsAsZpl(o, ZPL_MODE)).toBe(true)
    expect(rendersZplInPdf(o, ZPL_MODE)).toBe(false)
    expect(zplLabelsAsPdf({ DHL_LABEL_PDF: "labelary" })).toBe(true)
    expect(printsAsZpl(o, { DHL_LABEL_PDF: "labelary" })).toBe(false)
    expect(rendersZplInPdf(o, { DHL_LABEL_PDF: "labelary" })).toBe(false)
    expect(buildZplBundle([o], { DHL_LABEL_PDF: "labelary" }).zpl).toBe("")
  })

  it("dosya adı Türkiye saatiyle", () => {
    expect(zplFileName(new Date("2026-11-11T14:45:00Z"))).toBe("dhl-etiket-20261111-1745.zpl")
  })
})
