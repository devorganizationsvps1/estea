import { friendlyError, GENERIC_ERROR } from "../friendly-error"

describe("friendlyError", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => undefined))
  afterEach(() => jest.restoreAllMocks())

  it.each([
    "Tek seferde en fazla 50 etiket yazdırılabilir.",
    "Stok eksiye düşemez (mevcut 3).",
    "Kargo firması bağlı değil. Paketi kargoya verip takip numarasını yazın.",
    "İade tutarı sipariş tutarını aşamaz: 1.250,00 TL",
  ])("iş cümlesini aynen bırakır: %s", (text) => {
    expect(friendlyError(text)).toBe(text)
  })

  it.each([
    "HTTP 500",
    'SHIPPING_CARRIER="dhl" için adaptör yok',
    "S3 yapılandırılmamış",
    "PAYTR_* kimlikleri eksik",
    "PAYTR_OID_PREFIX=STG (canlı dışı ortam) — gerçek iade yok, PAYTR_MOCK=1 kullanın",
    "connect ECONNREFUSED 127.0.0.1:6379",
    "Cannot read properties of undefined (reading 'id')",
    "An unknown error occurred.",
    "",
    undefined,
  ])("teknik metni gizler: %s", (text) => {
    expect(friendlyError(text)).toBe(GENERIC_ERROR)
  })

  it("verilen yedek cümleyi kullanır", () => {
    expect(friendlyError("HTTP 502", "Etiket alınamadı.")).toBe("Etiket alınamadı.")
  })
})
