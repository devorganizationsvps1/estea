/**
 * DHL etiketini (ZPL) kendi sunucumuzda PDF sayfasına çizer: etiket fişle aynı pencerede açılır,
 * tek "Yazdır" ile basılır, dosya inmez. Alıcı bilgisi dışarı (Labelary vb.) gitmez.
 *
 * Yalnız DHL eCommerce etiketinin kullandığı ZPL alt kümesi desteklenir:
 *   ^XA ^XZ, ^FO ^FT (konum), ^A0 (yazı, N/R/I/B yönü), ^FH (_XX onaltılık kaçış), ^CI28 (UTF-8),
 *   ^FD ^FS ^FX, ^GB (kutu / çizgi), ^BY (modül), ^BC (Code128), ^BX (DataMatrix).
 * Bilinmeyen komut yok sayılır (yazdırma ayarları: ^PW ^LL ^MM ^PR ~SD ^PQ ^LS).
 *
 * Ölçek 1:1 (203 dpi: 1 nokta = 0,125 mm): barkod modülleri küçültülmez. Önceki Labelary PDF'i
 * fiş alanına sığdırıldığı için barkodu ~%62 küçültüyordu (lib/label-zpl.ts); burada etiket
 * kendi 10×15 sayfasında, yalnız sayfa genişliğine sığmazsa (DHL etiketinde sığar) küçülür.
 *
 * Yazı tipi: Zebra'nın 0 fontu (dar, kalın) yerine Inter, yatayda daraltılarak. Konumlar ve
 * barkodlar birebir; yazıların görünümü yakın. Doğrulama: __tests__/zpl-pdf.unit.spec.ts.
 */
import bwipjs from "bwip-js"
import {
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setLineWidth,
  setStrokingColor,
  setTextRenderingMode,
  TextRenderingMode,
  type PDFDocument,
  type PDFFont,
  type PDFPage,
} from "pdf-lib"

const MM = 72 / 25.4
/** 203 dpi yazıcı noktası → PDF puanı. */
export const DOT = 72 / 203
const BLACK = rgb(0, 0, 0)

export type Orientation = "N" | "R" | "I" | "B"

type Anchor = { x: number; y: number; mode: "FO" | "FT" }

export type ZplElement =
  | { kind: "text"; at: Anchor; orient: Orientation; height: number; width: number; text: string }
  | { kind: "box"; at: Anchor; width: number; height: number; thickness: number }
  | {
      kind: "code128"
      at: Anchor
      orient: Orientation
      module: number
      height: number
      /** Çubuk / boşluk genişlikleri modül cinsinden, çubukla başlar. */
      widths: number[]
      /** İnsan okunur satır ("Y" ise), altında. */
      text: string | null
    }
  | { kind: "datamatrix"; at: Anchor; orient: Orientation; module: number; rows: boolean[][] }

export type ZplLabel = { width: number; height: number; elements: ZplElement[] }

/* ------------------------------------------------------------------ Code128 */

/** Code128 desenleri (değer 0–106): çubuk/boşluk modül genişlikleri. */
const C128 = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 " +
  "122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 " +
  "322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 " +
  "112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 " +
  "331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 " +
  "112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 " +
  "124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 " +
  "411311 113141 114131 311141 411131 211412 211214 211232 2331112"
)
  .split(" ")
  .map((p) => [...p].map(Number))

const START = { A: 103, B: 104, C: 105 } as const
const STOP = 106
const FNC1 = 102

type Subset = "A" | "B" | "C"

function valueIn(subset: Subset, ch: string): number | null {
  const code = ch.charCodeAt(0)
  if (subset === "B") return code >= 32 && code <= 127 ? code - 32 : null
  if (subset === "A") {
    if (code >= 32 && code <= 95) return code - 32
    if (code >= 0 && code < 32) return code + 64
    return null
  }
  return null
}

/**
 * ZPL ^BC "N" kipi: veri başındaki çağrı kodlarıyla alt küme seçilir (">:" B, ">;" C, ">9" A),
 * yoksa B. Veri içinde ">5" C'ye, ">6" B'ye, ">7" A'ya geçer, ">8" FNC1.
 * Dönen: değerler (başlangıç + veri + sağlama + bitiş) ve insan okunur metin.
 */
export function encodeCode128(data: string): { values: number[]; text: string } {
  let subset: Subset = "B"
  let i = 0
  const starts: Record<string, Subset> = { ">:": "B", ">;": "C", ">9": "A" }
  const head = data.slice(0, 2)
  if (starts[head]) {
    subset = starts[head]
    i = 2
  }
  const values: number[] = [START[subset]]
  let text = ""
  const switches: Record<string, { subset: Subset; value: Record<Subset, number> }> = {
    ">5": { subset: "C", value: { A: 99, B: 99, C: 99 } },
    ">6": { subset: "B", value: { A: 100, B: 100, C: 100 } },
    ">7": { subset: "A", value: { A: 101, B: 101, C: 101 } },
  }
  while (i < data.length) {
    const pair = data.slice(i, i + 2)
    if (pair === ">8") {
      values.push(FNC1)
      i += 2
      continue
    }
    if (switches[pair]) {
      values.push(switches[pair].value[subset])
      subset = switches[pair].subset
      i += 2
      continue
    }
    if (pair === ">>" ) {
      // Değişmez ">" karakteri.
      const v = valueIn(subset === "C" ? "B" : subset, ">")
      if (v !== null) values.push(v)
      text += ">"
      i += 2
      continue
    }
    if (subset === "C") {
      if (/^\d\d$/.test(pair)) {
        values.push(Number(pair))
        text += pair
        i += 2
        continue
      }
      // Tek kalan / rakam olmayan karakter: B'ye geç.
      values.push(100)
      subset = "B"
      continue
    }
    const v = valueIn(subset, data[i])
    if (v === null) throw new Error(`Code128: "${data[i]}" ${subset} alt kümesinde yok`)
    values.push(v)
    text += data[i]
    i += 1
  }
  const checksum = values.reduce((sum, v, idx) => sum + v * (idx === 0 ? 1 : idx), 0) % 103
  values.push(checksum, STOP)
  return { values, text }
}

export function code128Widths(values: number[]): number[] {
  return values.flatMap((v) => C128[v])
}

/* ------------------------------------------------------------------ DataMatrix */

/** ZPL ^BX kaçışları (g karakteri, varsayılan "~"): ~1 → FNC1, ~dNNN → bayt, ~~ → ~. */
function datamatrixText(data: string, escape: string): { text: string; parsefnc: boolean } {
  if (!escape || !data.includes(escape)) return { text: data, parsefnc: false }
  let out = ""
  let fnc = false
  for (let i = 0; i < data.length; i++) {
    const ch = data[i]
    if (ch !== escape) {
      out += ch === "^" ? "^094" : ch
      continue
    }
    const next = data[i + 1]
    if (next === "1") {
      out += "^FNC1"
      fnc = true
      i += 1
    } else if (next === "d" && /^\d{3}$/.test(data.slice(i + 2, i + 5))) {
      out += `^${data.slice(i + 2, i + 5)}`
      fnc = true
      i += 4
    } else if (next === escape) {
      out += escape
      i += 1
    } else {
      out += ch
    }
  }
  return { text: out, parsefnc: fnc }
}

export function encodeDatamatrix(data: string, escape = "~"): boolean[][] {
  const { text, parsefnc } = datamatrixText(data, escape)
  const [sym] = bwipjs.raw({ bcid: "datamatrix", text, parse: parsefnc, parsefnc } as never) as unknown as {
    pixs: number[]
    pixx: number
    pixy: number
  }[]
  const rows: boolean[][] = []
  for (let r = 0; r < sym.pixy; r++) {
    rows.push(Array.from({ length: sym.pixx }, (_, c) => sym.pixs[r * sym.pixx + c] === 1))
  }
  return rows
}

/* ------------------------------------------------------------------ Ayrıştırma */

/** ^FH: "_C4_b1" → bayt; sonuç UTF-8 (^CI28). */
export function decodeFieldHex(data: string, indicator = "_"): string {
  const bytes: number[] = []
  const src = Buffer.from(data, "utf8")
  const ind = indicator.charCodeAt(0)
  for (let i = 0; i < src.length; i++) {
    if (src[i] === ind && i + 2 < src.length + 0 && /^[0-9a-fA-F]{2}$/.test(src.subarray(i + 1, i + 3).toString("latin1"))) {
      bytes.push(parseInt(src.subarray(i + 1, i + 3).toString("latin1"), 16))
      i += 2
    } else {
      bytes.push(src[i])
    }
  }
  return Buffer.from(bytes).toString("utf8")
}

const ORIENTS = new Set(["N", "R", "I", "B"])
const orient = (v: string | undefined, fallback: Orientation): Orientation => {
  const c = (v || "").trim().charAt(0).toUpperCase()
  return ORIENTS.has(c) ? (c as Orientation) : fallback
}
const int = (v: string | undefined, fallback: number): number => {
  const n = parseInt((v || "").trim(), 10)
  return Number.isFinite(n) ? n : fallback
}

type Token = { code: string; params: string }

function tokenize(zpl: string): Token[] {
  // Satır sonları ZPL'de anlamsız. DHL şablonunda satır başı ";" açıklamadır (aynı satırda
  // komut da olabilir: ";^FD…"): ";" ile ilk komuta kadarki metin atılır.
  const src = zpl.replace(/(^|\n);[^\^\n]*/g, "$1").replace(/[\r\n]/g, "")
  const tokens: Token[] = []
  let i = src.search(/[\^~]/)
  while (i >= 0 && i < src.length) {
    const prefix = src[i]
    let code = src.slice(i + 1, i + 3).toUpperCase()
    let start = i + 3
    // ^A0N,…: komut "A", font adı parametrelerin başında.
    if (prefix === "^" && code[0] === "A" && code !== "A@") {
      code = "A"
      start = i + 2
    }
    let end: number
    if (prefix === "^" && code === "FD") {
      end = src.indexOf("^", start)
    } else {
      const rest = src.slice(start).search(/[\^~]/)
      end = rest < 0 ? -1 : start + rest
    }
    if (end < 0) end = src.length
    tokens.push({ code: prefix === "~" ? `~${code}` : code, params: src.slice(start, end) })
    i = end
  }
  return tokens
}

/** ZPL metnini etiketlere (^XA…^XZ) ayırır. */
export function parseZpl(zpl: string): ZplLabel[] {
  const labels: ZplLabel[] = []
  let label: ZplLabel | null = null
  let at: Anchor = { x: 0, y: 0, mode: "FO" }
  let font = { orient: "N" as Orientation, height: 30, width: 30 }
  let by = { module: 2, ratio: 3, height: 10 }
  let hex: string | null = null
  let barcode:
    | { kind: "code128"; orient: Orientation; height: number; interpretation: boolean }
    | { kind: "datamatrix"; orient: Orientation; module: number; escape: string }
    | null = null
  let data: string | null = null

  const resetField = () => {
    hex = null
    barcode = null
    data = null
  }

  for (const { code, params } of tokenize(zpl)) {
    const p = params.split(",")
    switch (code) {
      case "XA":
        label = { width: 812, height: 1218, elements: [] }
        at = { x: 0, y: 0, mode: "FO" }
        resetField()
        break
      case "XZ":
        if (label) labels.push(label)
        label = null
        break
      case "PW":
        if (label) label.width = int(p[0], label.width)
        break
      case "LL":
        if (label) label.height = int(p[0], label.height)
        break
      case "FO":
        at = { x: int(p[0], 0), y: int(p[1], 0), mode: "FO" }
        break
      case "FT":
        at = { x: int(p[0], at.x), y: int(p[1], at.y), mode: "FT" }
        break
      case "A": {
        // params: "0N,23,25" — ilk karakter font adı.
        const o = orient(params.slice(1, 2), font.orient)
        const rest = params.slice(1).split(",")
        const height = int(rest[1], font.height)
        font = { orient: o, height, width: int(rest[2], height) }
        break
      }
      case "FH":
        hex = params.trim().charAt(0) || "_"
        break
      case "BY":
        by = { module: int(p[0], by.module), ratio: Number(p[1]) || by.ratio, height: int(p[2], by.height) }
        break
      case "BC":
        barcode = {
          kind: "code128",
          orient: orient(p[0], font.orient),
          height: int(p[1], by.height),
          interpretation: (p[2] || "Y").trim().charAt(0).toUpperCase() !== "N",
        }
        break
      case "BX":
        barcode = {
          kind: "datamatrix",
          orient: orient(p[0], font.orient),
          module: int(p[1], Math.max(1, by.module)),
          escape: (p[6] ?? "~").trim().charAt(0) || "~",
        }
        break
      case "FD":
        data = params
        break
      case "GB":
        if (label) {
          const thickness = Math.max(1, int(p[2], 1))
          label.elements.push({
            kind: "box",
            at,
            width: Math.max(int(p[0], 1), thickness),
            height: Math.max(int(p[1], 1), thickness),
            thickness,
          })
        }
        break
      case "FS": {
        if (label && data !== null) {
          const raw: string = data
          const value = hex ? decodeFieldHex(raw, hex) : raw
          const bc = barcode as typeof barcode
          if (bc?.kind === "code128") {
            const { values, text } = encodeCode128(value)
            label.elements.push({
              kind: "code128",
              at,
              orient: bc.orient,
              module: by.module,
              height: bc.height,
              widths: code128Widths(values),
              text: bc.interpretation ? text : null,
            })
          } else if (bc?.kind === "datamatrix") {
            label.elements.push({
              kind: "datamatrix",
              at,
              orient: bc.orient,
              module: bc.module,
              rows: encodeDatamatrix(value, bc.escape),
            })
          } else if (value) {
            label.elements.push({ kind: "text", at, orient: font.orient, height: font.height, width: font.width, text: value })
          }
        }
        resetField()
        break
      }
      default:
        break
    }
  }
  if (label) labels.push(label)
  return labels
}

/* ------------------------------------------------------------------ Geometri */

/**
 * Yerel çerçeve: u ilerleme yönü, v "yukarı" (nokta). Ekran (ZPL, y aşağı):
 * N: (x+u, y−v) · R (90° saat yönü): (x+v, y+u) · I (180°): (x−u, y+v) · B (270°): (x−v, y−u).
 */
function toScreen(o: Orientation, x: number, y: number, u: number, v: number): [number, number] {
  switch (o) {
    case "R":
      return [x + v, y + u]
    case "I":
      return [x - u, y + v]
    case "B":
      return [x - v, y - u]
    default:
      return [x + u, y - v]
  }
}

type Rect = { x: number; y: number; w: number; h: number }

/** Yerel dikdörtgeni (u0..u1, v0..v1) ekran dikdörtgenine çevirir. */
function localRect(o: Orientation, x: number, y: number, u0: number, u1: number, v0: number, v1: number): Rect {
  const [ax, ay] = toScreen(o, x, y, u0, v0)
  const [bx, by] = toScreen(o, x, y, u1, v1)
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) }
}

/** Zebra 0 fontu: yükseklik = karakter hücresi; harf boyu Inter'de buna denk gelsin. */
const FONT_EM = 0.96
/** 0 fontu dar: genişlik parametresi yüksekliğe eşitken Inter bu oranda daraltılır. */
const FONT_NARROW = 0.84
/** 0 fontu kalın: Inter Medium dolgu + bu kalınlıkta kontur (yazı boyuna oran). */
const FONT_STROKE = 0.035
/** Taban çizgisi hücrenin altından bu oranda yukarıda (^FO ile konumlanan yazı için). */
const FONT_DESCENT = 0.2

type Drawn =
  | { kind: "rect"; rect: Rect }
  | { kind: "text"; o: Orientation; x: number; y: number; size: number; scaleX: number; text: string; advance: number }

/** Bir öğeyi ekran noktalarına (dikdörtgen + yazı) indirger. ^FO ise kutusu (x,y)'den başlar. */
function layout(el: ZplElement, measure: (text: string, size: number) => number): Drawn[] {
  const out: Drawn[] = []
  if (el.kind === "box") {
    const { x, y } = el.at
    const t = el.thickness
    const w = el.width
    const h = el.height
    if (w <= t || h <= t) return [{ kind: "rect", rect: { x, y, w, h } }]
    return [
      { kind: "rect", rect: { x, y, w, h: t } },
      { kind: "rect", rect: { x, y: y + h - t, w, h: t } },
      { kind: "rect", rect: { x, y, w: t, h } },
      { kind: "rect", rect: { x: x + w - t, y, w: t, h } },
    ]
  }

  // ^FT: yerel (0,0) = sol alt (yazıda taban çizgisi). ^FO: ekran kutusunun sol üstü.
  const place = (draw: (x: number, y: number) => Drawn[], box: { u0: number; u1: number; v0: number; v1: number }, o: Orientation) => {
    if (el.at.mode === "FT") return draw(el.at.x, el.at.y)
    const r = localRect(o, 0, 0, box.u0, box.u1, box.v0, box.v1)
    return draw(el.at.x - r.x, el.at.y - r.y)
  }

  if (el.kind === "text") {
    const size = el.height * FONT_EM
    const scaleX = (el.width / el.height) * FONT_NARROW
    const advance = measure(el.text, size) * scaleX
    const descent = el.height * FONT_DESCENT
    return place(
      (x, y) => [{ kind: "text", o: el.orient, x, y, size, scaleX, text: el.text, advance }],
      { u0: 0, u1: advance, v0: -descent, v1: el.height - descent },
      el.orient
    )
  }

  if (el.kind === "code128") {
    const m = el.module
    const length = el.widths.reduce((a, b) => a + b, 0) * m
    const textSize = el.text ? Math.max(14, m * 9) : 0
    const gap = el.text ? m * 2 : 0
    return place(
      (x, y) => {
        const drawn: Drawn[] = []
        let u = 0
        el.widths.forEach((w, i) => {
          if (i % 2 === 0) drawn.push({ kind: "rect", rect: localRect(el.orient, x, y, u, u + w * m, 0, el.height) })
          u += w * m
        })
        if (el.text) {
          const advance = measure(el.text, textSize)
          // İnsan okunur satır çubukların altında, ortalı.
          const [tx, ty] = toScreen(el.orient, x, y, (length - advance) / 2, -gap - textSize * 0.75)
          drawn.push({ kind: "text", o: el.orient, x: tx, y: ty, size: textSize, scaleX: 1, text: el.text, advance })
        }
        return drawn
      },
      { u0: 0, u1: length, v0: el.text ? -gap - textSize : 0, v1: el.height },
      el.orient
    )
  }

  // DataMatrix: satır 0 en üstte (yerel v en büyük).
  const m = el.module
  const rows = el.rows.length
  const cols = el.rows[0]?.length ?? 0
  return place(
    (x, y) => {
      const drawn: Drawn[] = []
      el.rows.forEach((row, r) => {
        // Yan yana dolu modüller tek dikdörtgen: PDF küçük, kenarlar keskin.
        let c = 0
        while (c < cols) {
          if (!row[c]) {
            c++
            continue
          }
          let end = c
          while (end + 1 < cols && row[end + 1]) end++
          drawn.push({
            kind: "rect",
            rect: localRect(el.orient, x, y, c * m, (end + 1) * m, (rows - r - 1) * m, (rows - r) * m),
          })
          c = end + 1
        }
      })
      return drawn
    },
    { u0: 0, u1: cols * m, v0: 0, v1: rows * m },
    el.orient
  )
}

/* ------------------------------------------------------------------ Çizim */

/** Etiketin çizilen alanı (nokta): sayfaya yerleştirmek için. */
function bounds(drawn: Drawn[]): Rect {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const add = (x: number, y: number) => {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  for (const d of drawn) {
    if (d.kind === "rect") {
      add(d.rect.x, d.rect.y)
      add(d.rect.x + d.rect.w, d.rect.y + d.rect.h)
    } else {
      const r = localRect(d.o, d.x, d.y, 0, d.advance, -d.size * 0.25, d.size)
      add(r.x, r.y)
      add(r.x + r.w, r.y + r.h)
    }
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 }
}

/** Yazının yerel çerçevesi → PDF matrisi (bkz. toScreen). */
function textMatrix(o: Orientation, scaleX: number, e: number, f: number): [number, number, number, number, number, number] {
  switch (o) {
    case "R":
      return [0, -scaleX, 1, 0, e, f]
    case "I":
      return [-scaleX, 0, 0, -1, e, f]
    case "B":
      return [0, scaleX, -1, 0, e, f]
    default:
      return [scaleX, 0, 0, 1, e, f]
  }
}

export type ZplPageOptions = {
  pageWidth: number
  pageHeight: number
  /** Kenarlarda en az bu kadar boşluk (puan). */
  margin: number
  /** Üstten boşluk (puan). */
  top: number
  /** Etiket (0,0) sayfanın sol üstüne, ölçek 1:1 (karşılaştırma testi için). */
  absolute?: boolean
}

/**
 * Her ^XA…^XZ etiketini ayrı sayfaya çizer (1:1). Dönen: çizilen sayfalar.
 * Sayfa genişliğine sığmayan etiket orantılı küçülür (barkod modülü küçülür; DHL'de olmaz).
 */
export function drawZplLabels(doc: PDFDocument, zpl: string, font: PDFFont, opts: ZplPageOptions): PDFPage[] {
  const measure = (text: string, size: number) => font.widthOfTextAtSize(text, size)
  const pages: PDFPage[] = []
  for (const label of parseZpl(zpl)) {
    const drawn = label.elements.flatMap((el) => layout(el, measure))
    if (!drawn.length) continue
    const box = bounds(drawn)
    const available = opts.pageWidth - 2 * opts.margin
    const scale = opts.absolute
      ? DOT
      : Math.min(DOT, available / Math.max(1, box.w), (opts.pageHeight - opts.top - opts.margin) / Math.max(1, box.h))
    const offX = opts.absolute ? 0 : (opts.pageWidth - box.w * scale) / 2 - box.x * scale
    const offTop = opts.absolute ? 0 : opts.top - box.y * scale
    const page = doc.addPage([opts.pageWidth, opts.pageHeight])
    const X = (x: number) => offX + x * scale
    const Y = (y: number) => opts.pageHeight - offTop - y * scale

    for (const d of drawn) {
      if (d.kind === "rect") {
        page.drawRectangle({ x: X(d.rect.x), y: Y(d.rect.y + d.rect.h), width: d.rect.w * scale, height: d.rect.h * scale, color: BLACK })
        continue
      }
      const [a, b, c, dd, e, f] = textMatrix(d.o, d.scaleX, X(d.x), Y(d.y))
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(a, b, c, dd, e, f),
        setTextRenderingMode(TextRenderingMode.FillAndOutline),
        setStrokingColor(BLACK),
        setLineWidth(d.size * scale * FONT_STROKE)
      )
      page.drawText(d.text, { x: 0, y: 0, size: d.size * scale, font, color: BLACK })
      page.pushOperators(popGraphicsState())
    }
    pages.push(page)
  }
  return pages
}

/** Etiket sayfası seçenekleri: 10×15 rulo, kenarlarda 2 mm, üstte 4 mm. */
export const ZPL_PAGE = (pageWidth: number, pageHeight: number): ZplPageOptions => ({
  pageWidth,
  pageHeight,
  margin: 2 * MM,
  top: 4 * MM,
})
