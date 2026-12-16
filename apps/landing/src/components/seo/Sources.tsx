import type { SourceLink } from '@/data/sources'

/** Kısa kaynak satırı. Bağlantılar mevcut altı çizili metin dilini kullanır. */
export default function Sources({ items }: { items: readonly SourceLink[] }) {
  if (items.length === 0) return null

  return (
    <p className="mt-8 max-w-[62ch] text-[0.95rem] leading-[1.55] text-ink/60">
      Kaynaklar:{' '}
      {items.map((item, index) => (
        <span key={item.href}>
          {index > 0 ? ' · ' : null}
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-ink underline decoration-ink/30 decoration-[1.5px] underline-offset-[5px] transition-colors hover:decoration-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {item.label}
          </a>
        </span>
      ))}
    </p>
  )
}
