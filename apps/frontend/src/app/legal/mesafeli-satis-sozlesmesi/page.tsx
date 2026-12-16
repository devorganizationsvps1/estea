import { ContractText } from "@/components/legal/ContractText"
import { LegalLayout } from "@/components/legal/LegalLayout"

import { pageMetadata } from "@/lib/seo"

export const metadata = pageMetadata({
  title: "Mesafeli Satış Sözleşmesi",
  path: "/legal/mesafeli-satis-sozlesmesi",
})

export default function MesafeliSatisPage() {
  return (
    <LegalLayout title="Mesafeli Satış Sözleşmesi" updatedAt="16 Ekim 2026">
      <ContractText kind="mesafeli-satis-sozlesmesi" />
    </LegalLayout>
  )
}
