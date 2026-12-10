import { parcelText } from "../order-packing-label"

describe("fişteki koli desi / kg", () => {
  it("DHL'e giden koliyle aynı (desi, kg yukarı; en az 1)", () => {
    expect(parcelText({ dhl_parcel: { weight: 1.2, length: 20, width: 15, height: 10 } })).toBe("1 desi · 2 kg")
    expect(parcelText({ dhl_parcel: { weight: 2, length: 30, width: 20, height: 15 } })).toBe("3 desi · 2 kg")
  })

  it("koli yoksa boş", () => {
    expect(parcelText({})).toBe("")
  })
})
