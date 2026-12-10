import { cleanLabel, parentFromMenu, resolveBackTarget, type VisitedPage } from "../back-nav"

const B = "/yonetim-x"
const pages = (list: (VisitedPage | null)[]) => (i: number) => list[i] ?? null
const none = () => ""

describe("geri düğmesi hedefi", () => {
  it("panel içinden gelindiyse geçmişle döner, önceki sayfanın adını gösterir", () => {
    const t = resolveBackTarget({
      idx: 1,
      pathname: `${B}/orders/order_1`,
      visited: pages([{ path: `${B}/orders?status=pending&offset=20`, label: "Siparişler" }]),
      parent: null,
      rememberedSearch: none,
    })
    expect(t).toEqual({ kind: "history", steps: 1, label: "Siparişler" })
  })

  it("çekmece kapanınca yeniden yazılan aynı sayfa kayıtlarını atlar", () => {
    const t = resolveBackTarget({
      idx: 3,
      pathname: `${B}/orders/order_1`,
      visited: pages([
        { path: `${B}/orders?q=ahmet`, label: "Siparişler" },
        { path: `${B}/orders/order_1`, label: "#1043" },
        { path: `${B}/orders/order_1`, label: "#1043" },
      ]),
      parent: null,
      rememberedSearch: none,
    })
    expect(t).toEqual({ kind: "history", steps: 3, label: "Siparişler" })
  })

  it("önceki kayıt panel dışıysa (giriş ekranı) üst sayfaya hatırlanan filtreyle gider", () => {
    const t = resolveBackTarget({
      idx: 1,
      pathname: `${B}/orders/order_1`,
      visited: pages([null]),
      parent: { pathname: `${B}/orders`, search: "", label: "Siparişler" },
      rememberedSearch: (p) => (p === `${B}/orders` ? "?status=pending" : ""),
    })
    expect(t).toEqual({ kind: "push", label: "Siparişler", href: `${B}/orders?status=pending` })
  })

  it("breadcrumb kendi aramasını taşıyorsa onu kullanır", () => {
    const t = resolveBackTarget({
      idx: 0,
      pathname: `${B}/products/p_1`,
      visited: pages([]),
      parent: { pathname: `${B}/products`, search: "?q=yesil", label: "Ürünler" },
      rememberedSearch: () => "?q=eski",
    })
    expect(t).toEqual({ kind: "push", label: "Ürünler", href: `${B}/products?q=yesil` })
  })

  it("gidecek yer yoksa düğme yok", () => {
    expect(
      resolveBackTarget({ idx: 0, pathname: `${B}/orders`, visited: pages([]), parent: null, rememberedSearch: none })
    ).toEqual({ kind: "none" })
  })
})

describe("menüden üst sayfa", () => {
  const menu = [
    { pathname: `${B}/orders`, search: "", label: "Siparişler" },
    { pathname: `${B}/iadeler`, search: "", label: "İadeler" },
    { pathname: `${B}/products`, search: "", label: "Ürünler" },
  ]

  it("yolun önekini oluşturan linki bulur", () => {
    expect(parentFromMenu(`${B}/iadeler/ret_1`, menu)?.label).toBe("İadeler")
  })

  it("sayfanın kendisi ya da benzer adlı yol üst sayfa sayılmaz", () => {
    expect(parentFromMenu(`${B}/orders`, menu)).toBeNull()
    expect(parentFromMenu(`${B}/orders-archive/x`, menu)).toBeNull()
  })
})

describe("düğme adı", () => {
  it("başlık ekini ve boşlukları temizler, uzun adı kısaltır", () => {
    expect(cleanLabel("  Siparişler - Es Çay ")).toBe("Siparişler")
    expect(cleanLabel("...")).toBe("")
    expect(cleanLabel("a".repeat(60))).toHaveLength(40)
  })
})
