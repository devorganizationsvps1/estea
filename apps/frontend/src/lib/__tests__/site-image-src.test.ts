import { describe, expect, it } from "vitest"
import { optimizedImg, siteImageSrc } from "../image"

describe("siteImageSrc", () => {
  it.each([
    ["http://187.77.69.91:3025/urunler/estea-karadeniz-cayi-500-gr.jpg", "/urunler/estea-karadeniz-cayi-500-gr.jpg"],
    ["http://localhost:3025/urunler/bogurtlen-bitki-cayi.jpg", "/urunler/bogurtlen-bitki-cayi.jpg"],
    ["https://escay.co/urunler/a.jpg?v=2", "/urunler/a.jpg?v=2"],
    ["https://www.escay.co/urunler/a.jpg", "/urunler/a.jpg"],
  ])("eski mağaza host'u → göreli: %s", (raw, want) => {
    expect(siteImageSrc(raw)).toBe(want)
  })

  it.each([
    "/urunler/a.jpg",
    "http://localhost:9000/static/upload.jpg",
    "https://cdn.example.com/x.jpg",
    "not a url",
  ])("dokunulmaz: %s", (raw) => {
    expect(siteImageSrc(raw)).toBe(raw)
  })
})

describe("optimizedImg + eski host", () => {
  it("manifestte olmayan yol bile http IP adresiyle dönmez", () => {
    const out = optimizedImg("http://187.77.69.91:3025/urunler/yok-boyle-dosya.jpg", "120px")
    expect(out.src).not.toMatch(/187\.77|^http:/)
  })
})
