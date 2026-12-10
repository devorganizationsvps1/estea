import { itemLines, parcelSummary } from "../order-items-summary"

describe("liste kalemleri", () => {
  it("ürün adı, gramaj ve adet; adet detail'den de okunur", () => {
    expect(
      itemLines([
        { product_title: "İlk Hasat Çay", title: "1000 gr", variant_title: "1000 gr", quantity: 1 },
        { title: "Gold", variant_title: "Default variant", quantity: null, detail: { quantity: { value: "2" } } },
      ])
    ).toEqual([
      { quantity: 1, title: "İlk Hasat Çay", variant: "1000 gr" },
      { quantity: 2, title: "Gold", variant: "" },
    ])
  })
})

describe("koli desi / kg", () => {
  const data = { dhl_parcel: { weight: 1.2, length: 20, width: 15, height: 10 } }

  it("DHL'e giden hesapla aynı: desi ve kg yukarı yuvarlanır", () => {
    // 20×15×10 / 3000 = 1 desi; 1,2 kg → 2 kg
    expect(parcelSummary(data)).toBe("1 desi · 2 kg")
  })

  it("en az 1; koli yoksa boş", () => {
    expect(parcelSummary({ dhl_parcel: { weight: 0.3, length: 10, width: 10, height: 5 } })).toBe("1 desi · 1 kg")
    expect(parcelSummary({})).toBe("")
    expect(parcelSummary(null)).toBe("")
  })
})
