import { ContractText } from "@/components/legal/ContractText"
import { LegalLayout } from "@/components/legal/LegalLayout"

import { pageMetadata } from "@/lib/seo"

export const metadata = pageMetadata({
  title: "Ön Bilgilendirme Formu",
  path: "/legal/on-bilgilendirme-formu",
})

export default function OnBilgilendirmePage() {
  return (
    <LegalLayout title="Ön Bilgilendirme Formu" updatedAt="16 Ekim 2026">
      <ContractText kind="on-bilgilendirme-formu" />
    </LegalLayout>
  )
}
