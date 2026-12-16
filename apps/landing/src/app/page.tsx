import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import SkipLink from '@/components/layout/SkipLink'
import RevealInit from '@/components/ui/RevealInit'
import LeafCursor from '@/components/ui/LeafCursor'
import Hero from '@/components/sections/Hero'
import Manifesto from '@/components/sections/Manifesto'
import Collection from '@/components/sections/Collection'
import Shelf from '@/components/sections/Shelf'
import Journey from '@/components/sections/Journey'
import Faq from '@/components/sections/Faq'
import Blog from '@/components/sections/Blog'
import JsonLd from '@/components/seo/JsonLd'
import { faq } from '@/data/content'
import { pageMetadata, siteUrl } from '@/lib/seo'
import type { Metadata } from 'next'

export const metadata: Metadata = pageMetadata({
  title: 'Esçay — Hayrat / Trabzon Karadeniz çayı',
  description:
    'Esçay, Hayrat’taki fabrikasında yüksek Karadeniz yaprağını katkısız harmanlar. Gold, İlk Hasat, Karadeniz ve Tiryaki; satış escay.co üzerinden.',
  path: '/',
})

export default function LandingPage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          url: `${siteUrl()}/#sss`,
          mainEntity: faq.items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <SkipLink />
      <Navbar />
      <main id="icerik">
        <Hero />
        <Manifesto />
        <Collection />
        <Shelf />
        <Journey />
        <Faq />
        <Blog />
      </main>
      <Footer />
      <RevealInit />
      <LeafCursor />
    </>
  )
}
