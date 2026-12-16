import type { Metadata } from 'next'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import SkipLink from '@/components/layout/SkipLink'
import RevealInit from '@/components/ui/RevealInit'
import LeafCursor from '@/components/ui/LeafCursor'
import BlendsHeader from '@/components/blends/BlendsHeader'
import BlendSpreads from '@/components/blends/BlendSpreads'
import BlendCompare from '@/components/blends/BlendCompare'
import Brew from '@/components/blends/Brew'
import BlendFaq from '@/components/blends/BlendFaq'
import Shelf from '@/components/sections/Shelf'
import JsonLd from '@/components/seo/JsonLd'
import { blendFaq, blends, brew, page } from '@/data/blends'
import { breadcrumbGraph, pageMetadata, siteUrl } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Gold, İlk Hasat, Karadeniz, Tiryaki — Esçay harmanları',
  description:
    'Esçay’ın dört harmanı aynı yüksek Karadeniz bahçesinden gelir. Gold, İlk Hasat, Karadeniz ve Tiryaki; yaprak, içim, dem rengi ve Karadeniz usulü demleme yan yana.',
  path: '/harmanlar',
  ogTitle: 'Esçay harmanları: Gold, İlk Hasat, Karadeniz, Tiryaki',
})

export default function BlendsPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbGraph([
          { name: 'Esçay', path: '/' },
          { name: 'Harmanlar', path: '/harmanlar' },
        ])}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Esçay harmanları',
          url: `${siteUrl()}/harmanlar`,
          description: page.lead,
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: blends.map((blend, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: blend.name,
              description: blend.summary,
              url: `${siteUrl()}/harmanlar#${blend.slug}`,
            })),
          },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: brew.title,
          description: brew.lead,
          step: brew.steps.map((text, index) => ({
            '@type': 'HowToStep',
            position: index + 1,
            text,
          })),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          url: `${siteUrl()}/harmanlar#harman-sss`,
          mainEntity: blendFaq.items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <SkipLink />
      <Navbar tone="ink" />
      <main id="icerik">
        <BlendsHeader />
        <BlendSpreads />
        <BlendCompare />
        <BlendFaq />
        <Brew />
        <Shelf />
      </main>
      <Footer />
      <RevealInit />
      <LeafCursor />
    </>
  )
}
