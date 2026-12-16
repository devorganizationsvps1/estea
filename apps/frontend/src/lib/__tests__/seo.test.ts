import { describe, expect, it } from "vitest"
import { pageTitle } from "@/lib/seo"

describe("pageTitle", () => {
  it("marka sonekini şablona bırakır", () => {
    expect(pageTitle("Gold Karadeniz Çayı | Es Çay")).toBe("Gold Karadeniz Çayı")
    expect(pageTitle("Hakkımızda | Es Çay | Es Çay")).toBe("Hakkımızda")
    expect(pageTitle("Siyah Çay")).toBe("Siyah Çay")
  })
})
