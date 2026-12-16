/** Sayfadaki fiyat, stok ve kimlik bilgisinin makine okunur kopyası. */
export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
}
