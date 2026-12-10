/**
 * Canlı veriyi ezen / test verisi yazan elle çalıştırılan script'ler için kilit.
 *
 * Mağaza kullanıma açıldı: ürün, fiyat, stok, kargo ve ayarlar admin panelinden
 * yönetiliyor. Kurulum, import ve test script'leri canlı konteynerde (NODE_ENV=production,
 * Dockerfile.backend) yanlışlıkla çalışırsa panelde yapılan değişiklikleri geri alır
 * ya da panele sahte sipariş/müşteri düşürür. Bu yüzden canlıda yalnız açıkça
 * istenirse çalışırlar:
 *
 *   ESCAY_PROD_WRITE=<script-adı> npx medusa exec ./src/scripts/<script-adı>.js
 *
 * Değer script adıyla birebir eşleşmeli; Dokploy env'ine kalıcı yazılmaz, tek komutta verilir.
 * Yerelde (NODE_ENV production değil) kilit devrede değildir.
 */
export function assertProdWriteAllowed(names: string | string[]): void {
  if (process.env.NODE_ENV !== "production") return
  const allowed = Array.isArray(names) ? names : [names]
  const given = (process.env.ESCAY_PROD_WRITE ?? "").trim()
  if (given && allowed.includes(given)) return
  throw new Error(
    `[prod-write-guard] ${allowed[0]} canlı ortamda kilitli: admin panelindeki verinin üzerine yazar ` +
      `ya da panele test kaydı düşürür. Bilerek çalıştırmak için: ESCAY_PROD_WRITE=${allowed[0]} ` +
      `(önce veritabanı yedeği alın).`
  )
}
