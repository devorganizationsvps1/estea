import Sources from '@/components/seo/Sources'
import { blendFaq } from '@/data/blends'

/** Harman karşılaştırması için kısa SSS; details/summary, JS gerekmez. */
export default function BlendFaq() {
  return (
    <section id="harman-sss" aria-labelledby="harman-sss-baslik" className="relative z-10 bg-linen py-24 text-ink sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <h2 id="harman-sss-baslik" className="headline text-[clamp(2.2rem,4vw,3.4rem)] leading-[0.95] tracking-[-0.025em]">
          {blendFaq.title}
        </h2>
        <dl className="mt-10 grid items-start gap-x-10 gap-y-5 sm:mt-12 sm:grid-cols-3 sm:gap-y-8">
          {blendFaq.items.map((item) => (
            <details key={item.q} className="group border-t border-ink/15">
              <summary className="cursor-pointer list-none pt-5 text-left [&::-webkit-details-marker]:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-linen">
                <dt className="headline text-[clamp(1.2rem,1.6vw,1.45rem)] leading-[1.15] transition-colors group-hover:text-brand group-open:text-brand">
                  {item.q}
                </dt>
              </summary>
              <dd className="mt-3 pb-2 text-[1.05rem] leading-[1.6] text-ink/75">{item.a}</dd>
            </details>
          ))}
        </dl>
        <Sources items={blendFaq.sources} />
      </div>
    </section>
  )
}
