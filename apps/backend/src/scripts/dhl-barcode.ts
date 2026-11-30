/**
 * Canlı DHL'de açık bir siparişin son barkodunu ister ya da siparişi iptal eder.
 * Yeni sipariş AÇMAZ, veritabanına dokunmaz. Her zaman canlı DHL'e gider (DHL_* kimlikleri).
 *
 *   npm run dhl:barcode:prod                       → ESCSMOKEMX325L91 için barkod
 *   npm run dhl:barcode:prod -- <ref>              → başka referans için barkod
 *   npm run dhl:barcode:prod -- iptal <ref>        → gönderiyi ve siparişi iptal et
 *
 * Barkod alınırsa etiket /server/dhl-<ref>.zpl dosyasına yazılır.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { readDhlOptions, missingDhlCredentials } from "../modules/carrier/adapters/dhl"
import { DhlClient, isNotFoundDhlError } from "../modules/carrier/adapters/dhl/client"
import { buildCreateBarcodeBody, parseBarcodeResponse, parseShipmentInfo } from "../modules/carrier/adapters/dhl/shipment"
import { parsePackageProfile } from "../modules/carrier/package-profile"
import { CarrierError } from "../modules/carrier/types"

const DEFAULT_REF = "ESCSMOKEMX325L91"

function explain(error: unknown): string {
  if (error instanceof CarrierError) {
    const body = (error.context as { body?: unknown }).body
    return `${error.message}${body ? `\n  DHL yanıtı: ${JSON.stringify(body)}` : ""}`
  }
  return error instanceof Error ? error.message : String(error)
}

async function shipmentIdOf(client: DhlClient, ref: string): Promise<string> {
  try {
    return parseShipmentInfo(await client.getShipment(ref)).shipmentId
  } catch (error) {
    if (isNotFoundDhlError(error)) return ""
    throw error
  }
}

export default async function dhlBarcode({ args }: ExecArgs) {
  const [first, second] = args || []
  const cancel = first === "iptal" || first === "cancel"
  const ref = (cancel ? second : first)?.trim() || DEFAULT_REF

  const o = readDhlOptions({ ...process.env, DHL_ENV: "prod" })
  const missing = missingDhlCredentials(o)
  if (missing.length) throw new Error(`Canlı DHL kimlikleri eksik: ${missing.join(", ")} (Dokploy backend env).`)
  const client = new DhlClient(o)

  console.log(`\n[dhl-barcode] CANLI DHL · ${cancel ? "İPTAL" : "BARKOD"} · ${ref}\n`)

  if (cancel) {
    const shipmentId = await shipmentIdOf(client, ref)
    if (shipmentId) {
      try {
        await client.cancelShipment(ref, shipmentId)
        console.log(`✓ Gönderi iptal edildi (gönderi no ${shipmentId})`)
      } catch (error) {
        console.log(`✗ Gönderi iptali başarısız:\n  ${explain(error)}`)
      }
    }
    try {
      await client.cancelOrder(ref)
      console.log("✓ Sipariş iptal edildi")
    } catch (error) {
      if (isNotFoundDhlError(error)) console.log("✓ Sipariş DHL'de zaten yok / iptal edilmiş")
      else console.log(`✗ Sipariş iptali başarısız:\n  ${explain(error)}`)
    }
    return
  }

  const existing = await shipmentIdOf(client, ref)
  if (existing) {
    console.log(`✓ BARKOD ZATEN ALINMIŞ — gönderi no ${existing}. Etiketi DHL Online Şube'den basabilirsiniz.`)
    return
  }

  const p = parsePackageProfile(process.env.SHIPPING_PACKAGE_DEFAULT)
  try {
    const result = parseBarcodeResponse(
      await client.createBarcode(
        buildCreateBarcodeBody({
          referenceId: ref,
          parcel: { weight: Math.max(1, p.weight), length: p.length, width: p.width, height: p.height },
          content: `Es Cay siparis ${ref}`,
        })
      )
    )
    console.log(`✓ BARKOD OK — gönderi no ${result.shipmentId || "(yok)"} · barkod ${result.barcode || "-"}`)
    if (result.zpl) {
      const file = join(process.cwd(), `dhl-${ref}.zpl`)
      writeFileSync(file, result.zpl)
      console.log(`  Etiket kaydedildi: ${file}`)
    } else {
      console.log("  Yanıtta ZPL etiket yok; Online Şube'den basın.")
    }
  } catch (error) {
    console.log(`✗ BARKOD HATA:\n  ${explain(error)}`)
    process.exitCode = 1
  }
}
