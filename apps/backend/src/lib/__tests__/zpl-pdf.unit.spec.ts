import { readFileSync } from "fs"
import { join } from "path"
import { PDFDocument } from "pdf-lib"

import { zplToPdf } from "../label-pdf"
import { code128Widths, decodeFieldHex, encodeCode128, encodeDatamatrix, parseZpl } from "../zpl-pdf"

/**
 * Fixture: gerçek bir DHL eCommerce etiketinin yerleşimi, tüm alanlar sahte veriyle
 * (aynı uzunlukta). 2026-12-10'da Labelary çizimiyle üst üste karşılaştırıldı; zxing ile
 * iki Code128 ve DataMatrix okundu, içerikleri Labelary'ninkiyle aynı.
 */
const FIXTURE = readFileSync(join(__dirname, "fixtures", "dhl-label-fake.zpl"), "utf8")

describe("Code128 (ZPL ^BC, N kipi)", () => {
  it("'>:' B alt kümesiyle başlar; sağlama ve bitiş eklenir", () => {
    // A=33, B=34; sağlama (104 + 33·1 + 34·2) mod 103 = 102
    expect(encodeCode128(">:AB")).toEqual({ values: [104, 33, 34, 102, 106], text: "AB" })
  })

  it("'>;' C alt kümesi: rakam çiftleri", () => {
    const { values, text } = encodeCode128(">;1234")
    expect(values.slice(0, 3)).toEqual([105, 12, 34])
    expect(text).toBe("1234")
  })

  it("çağrı kodu yoksa B; desen genişlikleri her sembolde 11, bitişte 13 modül", () => {
    const { values } = encodeCode128("D@12")
    expect(values[0]).toBe(104)
    const widths = code128Widths(values)
    expect(widths.reduce((a, b) => a + b, 0)).toBe(11 * (values.length - 1) + 13)
  })

  it("alt kümede olmayan karakter hata verir (yanlış barkod basılmaz)", () => {
    expect(() => encodeCode128(">:ğ")).toThrow()
  })
})

describe("ZPL alanları", () => {
  it("^FH onaltılık kaçış UTF-8 olarak çözülür", () => {
    expect(decodeFieldHex("Var_C4_b1_C5_9f")).toBe("Varış")
    expect(decodeFieldHex("_5F_5f")).toBe("__")
  })

  it("DataMatrix kare, kenarlarında bulucu desen", () => {
    const rows = encodeDatamatrix("D@SAHTE0123456789VE")
    expect(rows.length).toBe(rows[0].length)
    // Sol sütun ve alt satır dolu (L bulucu).
    expect(rows.every((r) => r[0])).toBe(true)
    expect(rows[rows.length - 1].every(Boolean)).toBe(true)
  })
})

describe("DHL etiketi ayrıştırma", () => {
  const [label] = parseZpl(FIXTURE)

  it("etiket boyu ve öğeler", () => {
    expect(parseZpl(FIXTURE)).toHaveLength(1)
    expect(label.width).toBe(831)
    expect(label.height).toBe(959)
    const kinds = label.elements.map((e) => e.kind)
    expect(kinds.filter((k) => k === "code128")).toHaveLength(2)
    expect(kinds.filter((k) => k === "datamatrix")).toHaveLength(1)
    expect(kinds.filter((k) => k === "box")).toHaveLength(5)
    expect(kinds.filter((k) => k === "text").length).toBeGreaterThan(20)
  })

  it("ana barkod: modül 3 nokta, yükseklik 259, 90° dönük, insan okunur satırsız", () => {
    const main = label.elements.find((e) => e.kind === "code128" && e.height === 259)
    expect(main).toMatchObject({ kind: "code128", module: 3, orient: "R", text: null, at: { x: 147, y: 30, mode: "FT" } })
  })

  it("';' ile başlayan açıklama satırındaki komut kaybolmaz", () => {
    // Fixture'da ana barkodun ^FD'si ";^FD>:…" satırında.
    const main = label.elements.find((e) => e.kind === "code128" && e.height === 259)
    expect(main && main.kind === "code128" && main.widths.length).toBeGreaterThan(100)
  })

  it("DataMatrix: modül 7, 180° dönük", () => {
    expect(label.elements.find((e) => e.kind === "datamatrix")).toMatchObject({ module: 7, orient: "I" })
  })
})

describe("ZPL → PDF", () => {
  it("her etiket 10×15 cm sayfada", async () => {
    const pdf = await zplToPdf(FIXTURE)
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
    const doc = await PDFDocument.load(pdf)
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect(Math.round((width / 72) * 25.4)).toBe(100)
    expect(Math.round((height / 72) * 25.4)).toBe(150)
  })

  it("çizilecek öğe yoksa hata", async () => {
    await expect(zplToPdf("^XA^XZ")).rejects.toThrow()
  })
})
