import { FetchError } from "@medusajs/js-sdk"
import { describe, expect, it } from "vitest"
import { errMessage, rawErrMessage } from "../auth/errors"

describe("errMessage", () => {
  it("teknik ya da İngilizce sunucu metni müşteriye gösterilmez; ham hâli sınıflandırmada kalır", () => {
    const e = new FetchError("  Invalid email or password  ", "Unauthorized", 401)
    expect(errMessage(e, "E-posta veya şifre hatalı.")).toBe("E-posta veya şifre hatalı.")
    expect(rawErrMessage(e)).toBe("Invalid email or password")
    expect(errMessage(new Error("HTTP 502"), "x")).toBe("x")
    expect(errMessage(new Error("Stokta yeterli ürün yok."), "x")).toBe("Stokta yeterli ürün yok.")
  })

  it("boş FetchError mesajında yedek", () => {
    expect(errMessage(new FetchError("   ", "Unauthorized", 401), "Giriş başarısız.")).toBe("Giriş başarısız.")
  })

  it("message alanı olan nesneler", () => {
    expect(errMessage(new Error("Bağlantı koptu"), "x")).toBe("Bağlantı koptu")
    expect(errMessage({ message: "düz nesne" }, "x")).toBe("düz nesne")
  })

  it.each([null, undefined, "metin", 42, {}, { message: 5 }, { message: "  " }, new Error("")])(
    "mesajsız: %j → yedek",
    (e) => {
      expect(errMessage(e, "Bir hata oluştu.")).toBe("Bir hata oluştu.")
    }
  )
})
