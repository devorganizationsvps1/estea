/**
 * Panelde gösterilecek hata metni. Sunucudan gelen iş cümleleri ("Tek seferde en fazla
 * 50 etiket yazdırılabilir") aynen kalır; kurulum ve yazılım ayrıntısı taşıyan metinler
 * (ortam değişkeni adı, HTTP kodu, sunucu hatası, İngilizce istisna) personele
 * gösterilmez, yerine genel cümle çıkar. Asıl metin tarayıcı konsoluna yazılır.
 */
export const GENERIC_ERROR = "İşlem tamamlanamadı. Tekrar deneyin; düzelmezse teknik sorumluya haber verin."

const TECHNICAL: RegExp[] = [
  /\bHTTP \d{3}\b/i,
  /\b[A-Z][A-Z0-9]+_[A-Z0-9_]+\b/, // ORTAM_DEGISKENI
  /\b(env|S3|SMTP|API|JSON|SQL|token|webhook|adapt[öe]r|sandbox|mock|dry-?run|redis|undefined|null|NaN|stack|timeout|socket|fetch failed)\b/i,
  /yapılandırılmamış|kimlikleri eksik|ortam değişkeni/i,
  /\bE[A-Z]{4,}\b/, // ECONNREFUSED, ETIMEDOUT
  /\b(error|exception|cannot|unexpected|invalid|failed|missing|required|unknown|occurred|unauthorized|forbidden|not found|internal server)\b/i,
  /\bat \S+ \(|[{}<>]|https?:\/\//,
]

export function isTechnicalText(text: string): boolean {
  return TECHNICAL.some((re) => re.test(text))
}

export function friendlyError(message?: unknown, fallback: string = GENERIC_ERROR): string {
  const text = typeof message === "string" ? message.trim() : ""
  if (!text) return fallback
  if (isTechnicalText(text)) {
    console.error("[escay-admin]", text)
    return fallback
  }
  return text
}
