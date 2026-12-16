import type { Metadata } from 'next'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import SkipLink from '@/components/layout/SkipLink'
import RevealInit from '@/components/ui/RevealInit'
import LeafCursor from '@/components/ui/LeafCursor'
import AboutHeader from '@/components/about/AboutHeader'
import Factory from '@/components/about/Factory'
import History from '@/components/about/History'
import JsonLd from '@/components/seo/JsonLd'
import { aboutPage, factory } from '@/data/about'
import { breadcrumbGraph, pageMetadata, siteUrl } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Hayrat çay fabrikası — Esçay hakkında',
  description:
    'Esçay 2019’da Hayrat / Trabzon’da, çay bahçelerinin ortasında kuruldu. Fabrika günde 150 ton yaş çay işler; yüksek Karadeniz yaprağı katkısız harmanlanır.',
  path: '/hakkimizda',
  ogTitle: 'Esçay hakkında: Hayrat çay fabrikası',
})

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbGraph([
          { name: 'Esçay', path: '/' },
          { name: 'Hakkımızda', path: '/hakkimizda' },
        ])}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'Esçay hakkında',
          url: `${siteUrl()}/hakkimizda`,
          description: aboutPage.lead,
          about: { '@id': `${siteUrl()}/#organization` },
          mainEntity: {
            '@type': 'Organization',
            '@id': `${siteUrl()}/#organization`,
            foundingDate: '2019',
            description: factory.lead,
          },
        }}
      />
      <SkipLink />
      <Navbar tone="ink" />
      <main id="icerik">
        <AboutHeader />
        <Factory />
        <History />
      </main>
      <Footer />
      <RevealInit />
      <LeafCursor />
    </>
  )
}
