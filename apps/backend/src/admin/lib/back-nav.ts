/**
 * Panelin geri düğmesi (widgets/back-nav.tsx) nereye ve hangi adla döneceğine burada karar verir.
 *
 * - Panel içinde gelinen bir önceki sayfa varsa tarayıcı geçmişiyle geri dönülür: liste
 *   filtreleri, arama ve sayfa numarası adreste (?q=…&offset=…) durduğu için aynen geri gelir.
 * - Sayfa doğrudan açıldıysa (yeni sekme, paylaşılan link) bir üst sayfaya gidilir; o sayfada
 *   en son kullanılan filtreler (sekme boyunca hatırlanır) adrese eklenir.
 * - İkisi de yoksa düğme gösterilmez.
 */

export type VisitedPage = { path: string; label: string }

export type BackTarget =
  | { kind: "history"; steps: number; label: string }
  | { kind: "push"; label: string; href: string }
  | { kind: "none" }

export type ParentLink = { pathname: string; search: string; label: string }

/** Sol menüdeki linklerden, adresin en uzun önekini oluşturan (kendisi olmayan) link. */
export function parentFromMenu(pathname: string, links: ParentLink[]): ParentLink | null {
  const current = trimSlash(pathname)
  let best: ParentLink | null = null
  for (const link of links) {
    const p = trimSlash(link.pathname)
    if (!p || p === current || !current.startsWith(p + "/")) continue
    if (!best || p.length > trimSlash(best.pathname).length) best = link
  }
  return best
}

export function resolveBackTarget(input: {
  /** React Router'ın history.state.idx değeri; panel içindeki konum. */
  idx: number
  /** Şu anki sayfanın yolu (arama hariç). */
  pathname: string
  /** Geçmişteki idx'e kaydedilmiş sayfa; panel dışı (giriş ekranı) ya da bilinmiyorsa null. */
  visited: (idx: number) => VisitedPage | null
  /** Breadcrumb'daki ya da menüdeki üst sayfa. */
  parent: ParentLink | null
  /** Üst sayfada en son kullanılan arama (`?status=…`), yoksa "". */
  rememberedSearch: (pathname: string) => string
}): BackTarget {
  const { idx, pathname, visited, parent, rememberedSearch } = input
  // Medusa çekmeceyi (düzenle, iade oluştur…) kapatırken aynı sayfayı geçmişe yeniden yazar;
  // aynı sayfanın kayıtları atlanır, yoksa ilk tıklama hiçbir şey yapmamış gibi görünür.
  const current = trimSlash(pathname)
  for (let i = idx - 1; i >= 0; i--) {
    const page = visited(i)
    if (!page) break
    if (trimSlash(pathOf(page.path)) === current) continue
    return { kind: "history", steps: idx - i, label: cleanLabel(page.label) || "Geri" }
  }
  if (parent) {
    const search = parent.search || rememberedSearch(parent.pathname)
    return { kind: "push", label: cleanLabel(parent.label) || "Geri", href: parent.pathname + search }
  }
  return { kind: "none" }
}

const pathOf = (url: string) => url.split(/[?#]/)[0]
const trimSlash = (p: string) => p.replace(/\/+$/, "")

/** "Siparişler - Es Çay" gibi başlıklar ve boşluklar temizlenir; çok uzun ad kısaltılır. */
export function cleanLabel(label: string | null | undefined): string {
  const t = (label || "").replace(/\s+/g, " ").trim().replace(/ - (Es Çay|Medusa)$/, "")
  if (!t || t === "...") return ""
  return t.length > 40 ? t.slice(0, 39) + "…" : t
}
