/**
 * WooCommerce'tan taşınan açıklamalarda kalan kısa kodları (`[video …][/video]`,
 * `[caption]` vb.) ve HTML etiketlerini ayıklar; paragraf aralarını korur.
 * "Tavşan kanı" ifadesi ürün metinlerinde "kızıl dem / kızıl renk" ile değiştirilir.
 */
export function cleanProductText(text?: string | null): string {
  return (text || "")
    .replace(/\[(\w+)[^\]]*\][\s\S]*?\[\/\1\]/g, "")
    .replace(/\[\/?\w+[^\]]*\]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[Tt]avşan kanı rengi/g, (m) => (m[0] === "T" ? "Kızıl renk" : "kızıl renk"))
    .replace(/[Tt]avşan kanı demleme/g, (m) => (m[0] === "T" ? "Kızıl demleme" : "kızıl demleme"))
    .replace(/[Tt]avşan kanı dem/g, (m) => (m[0] === "T" ? "Kızıl dem" : "kızıl dem"))
    .replace(/[Tt]avşan kanı/g, (m) => (m[0] === "T" ? "Kızıl dem" : "kızıl dem"))
    .trim()
}
