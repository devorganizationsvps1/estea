import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

/**
 * Medusa'nın kendi para/iade/iptal uçları sunucuda kapalı. Admin'deki butonlar
 * yalnız CSS ile gizleniyordu (hide-native-return-actions); API'den çağrılınca
 * Es Çay iade kaydı, sipariş kilidi, kargo iptali, müşteri maili ve fatura uyarısı
 * atlanıyor, ardından iade kutusundan ikinci iade yapılabiliyordu (Mareen 179de68).
 *
 * Yerine: iade kabul/ret/para iadesi `/admin/returns/:id/{accept,reject,refund}`,
 * sipariş iptali `/admin/orders/:id/escay-cancel`, değişim `/admin/orders/:id/exchange`.
 *
 * Regex'ler `i` bayraklı: Express yolları büyük/küçük harf duyarsız eşler,
 * `/admin/orders/x/CANCEL` da yerel işleyiciye ulaşırdı.
 * Kodumuz bu akışları workflow ile doğrudan çalıştırır, HTTP uçlarına ihtiyaç yok.
 */
export const NATIVE_BLOCKED: { matcher: RegExp; methods: ("POST" | "DELETE")[]; use: string }[] = [
  { matcher: /^\/admin\/payments\/[^/]+\/refund\/?$/i, methods: ["POST"], use: "İade kutusu (/admin/returns/:id/refund)" },
  { matcher: /^\/admin\/orders\/[^/]+\/cancel\/?$/i, methods: ["POST"], use: "Siparişi iptal et (escay-cancel)" },
  // Sağlayıcı iptali firmanın reddini yutar (DHL'de gönderi açık kalır, yeniden açınca
  // ikinci kayıt oluşur). Kod yolu cancelOpenFulfillmentStrict: firma reddederse durur.
  {
    matcher: /^\/admin\/orders\/[^/]+\/fulfillments\/[^/]+\/cancel\/?$/i,
    methods: ["POST"],
    use: "Gönderiyi yeniden aç / Siparişi iptal et",
  },
  // Yerel gönderi oluşturma / kargoya verme / teslim işaretleme: sipariş kilidini, kargo
  // firması kaydını, müşteri mailini ve teslimde kesilen faturayı atlar. Kod bu adımları
  // workflow ile çalıştırır (auto-fulfill-order, carrier-actions); HTTP uçları kullanılmaz.
  {
    matcher: /^\/admin\/orders\/[^/]+\/fulfillments\/?$/i,
    methods: ["POST"],
    use: "Sipariş durumu kartı (Gönderi aç)",
  },
  {
    matcher: /^\/admin\/orders\/[^/]+\/fulfillments\/[^/]+\/(shipments|mark-as-delivered)\/?$/i,
    methods: ["POST"],
    use: "Sipariş durumu kartı",
  },
  { matcher: /^\/admin\/fulfillments(\/.*)?$/i, methods: ["POST"], use: "Sipariş durumu kartı" },
  { matcher: /^\/admin\/returns\/?$/i, methods: ["POST"], use: "Müşteri iade talebi / iade kutusu" },
  {
    matcher:
      /^\/admin\/returns\/[^/]+(\/(cancel|dismiss-items|receive|receive-items|request|request-items|shipping-method)(\/.*)?)?\/?$/i,
    methods: ["POST", "DELETE"],
    use: "İade kutusu (kabul / ret)",
  },
  { matcher: /^\/admin\/exchanges(\/.*)?$/i, methods: ["POST", "DELETE"], use: "Değişim (/admin/orders/:id/exchange)" },
  { matcher: /^\/admin\/claims(\/.*)?$/i, methods: ["POST", "DELETE"], use: "İade kutusu" },
  { matcher: /^\/admin\/order-edits(\/.*)?$/i, methods: ["POST", "DELETE"], use: "Değişim" },
  // Elle "ödendi" işaretleme ve kredi satırı: PayTR kaydı olmadan siparişte para hareketi
  // yaratır (sonra iade kutusu bu tutarı da iade edebilir). Havale onayı kendi ucunda.
  {
    matcher: /^\/admin\/payment-collections\/[^/]+\/mark-as-paid\/?$/i,
    methods: ["POST"],
    use: "Havale onayı (sipariş kartı)",
  },
  { matcher: /^\/admin\/orders\/[^/]+\/credit-lines(\/.*)?$/i, methods: ["POST", "DELETE"], use: "İade kutusu" },
]

/**
 * Mağaza tarafında kapalı Medusa uçları (oturumsuz / Es Çay kontrollerini atlar):
 * - POST /store/returns: yalnız order_id ile iade açıp receive_now ile teslim alır;
 *   e-posta/sahip, teslim adedi, ret, değişim kuralları ve sipariş kilidi atlanır,
 *   giden kargo seçeneğiyle gerçek DHL iade kaydı açılabilir. Yerine
 *   /store/returns/request (üye) ve /store/returns/guest (misafir).
 * - /store/orders/:id/transfer/*: sipariş devri kullanılmıyor; açık bir devir talebi
 *   siparişte "aktif değişiklik" bırakıp sahibinin iadesini kilitler.
 */
export const STORE_NATIVE_BLOCKED: { matcher: RegExp; methods: ("POST" | "DELETE")[] }[] = [
  { matcher: /^\/store\/returns\/?$/i, methods: ["POST"] },
  {
    matcher: /^\/store\/orders\/[^/]+\/transfer\/(request|cancel|accept|decline)\/?$/i,
    methods: ["POST"],
  },
]

export function blockStoreNativeAction(
  _req: MedusaRequest,
  res: MedusaResponse,
  _next: MedusaNextFunction
) {
  res.status(404).json({ type: "not_found", message: "Bulunamadı." })
}

export function blockNativeOrderAction(use: string) {
  return (_req: MedusaRequest, res: MedusaResponse, _next: MedusaNextFunction) => {
    res.status(403).json({
      type: "not_allowed",
      message: `Bu işlem Es Çay'da kapalı; panelde "${use}" kullanın.`,
    })
  }
}
