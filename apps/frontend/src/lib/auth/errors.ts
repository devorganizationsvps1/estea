import { FetchError } from "@medusajs/js-sdk"

/**
 * Sunucudan gelen Türkçe iş cümlesi müşteriye gösterilir; yazılım ayrıntısı taşıyan
 * metin (İngilizce istisna, HTTP kodu, ortam değişkeni adı) gösterilmez.
 */
const TECHNICAL: RegExp[] = [
  /\bHTTP \d{3}\b/i,
  /\b[A-Z][A-Z0-9]+_[A-Z0-9_]+\b/,
  /\b(error|exception|cannot|unexpected|invalid|failed|missing|required|unknown|occurred|unauthorized|forbidden|not found|internal server|undefined|null|fetch|timeout|token|json)\b/i,
  /\bE[A-Z]{4,}\b/,
  /[{}<>]|https?:\/\//,
]

export function isTechnicalMessage(text: string): boolean {
  return TECHNICAL.some((re) => re.test(text))
}

/** Ham sunucu metni: yalnız sınıflandırma (regex) için, müşteriye gösterilmez. */
export function rawErrMessage(e: unknown): string {
  const raw =
    e instanceof FetchError
      ? e.message
      : e && typeof e === "object" && "message" in e
        ? (e as { message?: unknown }).message
        : null
  return typeof raw === "string" ? raw.trim() : ""
}

/** Müşteriye gösterilecek metin: Türkçe iş cümlesi aynen, teknik metin yerine `fallback`. */
export function errMessage(e: unknown, fallback: string) {
  const text = rawErrMessage(e)
  return text && !isTechnicalMessage(text) ? text : fallback
}
