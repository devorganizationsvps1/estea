import { ContactForm } from "./ContactForm"

import { pageMetadata } from "@/lib/seo"

export const metadata = pageMetadata({
  title: "İletişim",
  path: "/iletisim",
})

export default function ContactPage() {
  return (
    <div className="page-shell">
      <ContactForm />
    </div>
  )
}
