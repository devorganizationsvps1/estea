import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { cleanLabel, parentFromMenu, resolveBackTarget, type BackTarget, type ParentLink, type VisitedPage } from "../lib/back-nav"

/**
 * Her sayfada üst çubukta belirgin bir geri düğmesi: "← Siparişler".
 *
 * Medusa yalnız küçük breadcrumb verir; sol menüden ya da breadcrumb'dan dönünce liste
 * filtreleri, arama ve sayfa numarası kaybolabiliyordu. Düğme önce tarayıcı geçmişiyle döner
 * (filtreler adreste durduğu için aynen gelir, kaydırma konumu da geri yüklenir); sayfa
 * doğrudan açıldıysa üst sayfaya, orada en son kullanılan filtrelerle gider. Karar:
 * lib/back-nav.ts.
 *
 * Medusa'nın üst çubuğu genişletilemediği için düğme DOM'a eklenir (bkz. nav-badges);
 * widget modülleri panel açılışında statik yüklenir, düğme bölgeden bağımsız her sayfada çıkar.
 * Dayandığı Medusa sınıfları lib/theme-anchors.ts'de.
 */

const PREFIX = "escay-admin:nav:"
const BTN_ID = "escay-back-nav"
const STYLE_ID = "escay-back-nav-style"
const MAX_PAGES = 300
const MAX_SCROLL = 60

type Store = {
  pages: Record<string, VisitedPage>
  search: Record<string, string>
  scroll: Record<string, number>
}

// Her DOM değişiminde depodan okumamak için bellekte tutulur; yazımlar depoya da gider.
const cache: Partial<Store> = {}

const load = <K extends keyof Store>(key: K): Store[K] => {
  if (cache[key]) return cache[key] as Store[K]
  let value: Store[K] = {} as Store[K]
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === "object") value = parsed
  } catch {
    // bozuk kayıt: boş başla
  }
  cache[key] = value
  return value
}

const save = <K extends keyof Store>(key: K, value: Store[K], max: number) => {
  const entries = Object.entries(value)
  // En eskiler atılır (ekleme sırası korunur).
  const trimmed = (entries.length > max ? Object.fromEntries(entries.slice(entries.length - max)) : value) as Store[K]
  cache[key] = trimmed
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(trimmed))
  } catch {
    // Depolama kapalı / dolu: düğme yine geçmişle çalışır.
  }
}

const historyState = () => (window.history.state ?? {}) as { idx?: unknown; key?: unknown }
const currentIdx = () => {
  const idx = historyState().idx
  return typeof idx === "number" && idx >= 0 ? idx : 0
}
const currentKey = () => {
  const key = historyState().key
  return typeof key === "string" ? key : "default"
}

const CSS = `
#${BTN_ID} {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  height: 32px;
  max-width: 220px;
  margin-right: 6px;
  padding: 0 12px 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--fg-base);
  font: 600 14px/1 Figtree, Inter, ui-sans-serif, system-ui, sans-serif;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, border-color 120ms ease;
}
#${BTN_ID}:hover { background: var(--bg-base-hover); border-color: var(--fg-muted); }
#${BTN_ID}:active { background: var(--bg-base-pressed); }
#${BTN_ID}:focus-visible { outline: 2px solid var(--fg-interactive); outline-offset: 2px; }
#${BTN_ID} svg { flex: none; width: 18px; height: 18px; }
#${BTN_ID} span { overflow: hidden; text-overflow: ellipsis; }
@media (max-width: 640px) {
  #${BTN_ID} { height: 40px; max-width: 150px; }
  /* Dar ekranda breadcrumb düğmeyle aynı şeyi söyler, yer açılır. */
  #${BTN_ID} + ol { display: none; }
}
`

const ARROW =
  '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

/** Üst çubuğun sol tarafı (menü düğmesi + breadcrumb). `main`in hemen önündeki çubuk. */
function topbarLeft(): HTMLElement | null {
  const bar = document.querySelector("main")?.previousElementSibling
  if (!bar || !bar.classList.contains("border-b") || !bar.classList.contains("grid-cols-2")) return null
  return bar.firstElementChild as HTMLElement | null
}

/** Breadcrumb'ın son öğesindeki sayfa adı (dar ekranda "..." yazan kopya atlanır). */
function pageLabel(left: HTMLElement): string {
  const li = left.querySelector("ol > li:last-child")
  const texts = li
    ? [...li.querySelectorAll("span")].map((s) => s.textContent?.trim() || "").filter((t) => t && t !== "...")
    : []
  return cleanLabel(texts[texts.length - 1] || li?.textContent || document.title)
}

const linkText = (a: HTMLAnchorElement) =>
  [...a.childNodes]
    .filter((n) => !(n instanceof HTMLElement && n.classList.contains("escay-nav-badge")))
    .map((n) => n.textContent || "")
    .join(" ")

const toLink = (a: HTMLAnchorElement): ParentLink => {
  const url = new URL(a.href, window.location.href)
  return { pathname: url.pathname, search: url.search, label: linkText(a) }
}

/** Breadcrumb'daki son link (bir üst sayfa); yoksa yolun önekini oluşturan menü linki. */
function parentLink(left: HTMLElement): ParentLink | null {
  const crumbs = [...left.querySelectorAll<HTMLAnchorElement>("ol a[href]")]
  if (crumbs.length) return toLink(crumbs[crumbs.length - 1])
  const menu = [...document.querySelectorAll<HTMLAnchorElement>("aside nav a[href]")]
    .filter((a) => new URL(a.href, window.location.href).origin === window.location.origin)
    .map(toLink)
  return parentFromMenu(window.location.pathname, menu)
}

let target: BackTarget = { kind: "none" }
let frame: number | null = null

function sync() {
  frame = null
  const left = topbarLeft()
  if (!left) {
    document.getElementById(BTN_ID)?.remove()
    return
  }

  const { pathname, search } = window.location
  const idx = currentIdx()

  // Bu sayfayı kaydet: geri dönülecek ad ve liste filtreleri.
  const pages = load("pages")
  const here: VisitedPage = { path: pathname + search, label: pageLabel(left) }
  const prev = pages[idx]
  if (!prev || prev.path !== here.path || prev.label !== here.label) {
    delete pages[idx]
    pages[idx] = here
    save("pages", pages, MAX_PAGES)
  }
  const remembered = load("search")
  if ((remembered[pathname] ?? "") !== search) {
    delete remembered[pathname]
    remembered[pathname] = search
    save("search", remembered, MAX_PAGES)
  }

  target = resolveBackTarget({
    idx,
    pathname,
    visited: (i) => pages[i] ?? null,
    parent: parentLink(left),
    rememberedSearch: (p) => remembered[p] ?? "",
  })

  let btn = document.getElementById(BTN_ID) as HTMLButtonElement | null
  if (target.kind === "none") {
    btn?.remove()
    return
  }
  if (!btn) {
    btn = document.createElement("button")
    btn.id = BTN_ID
    btn.type = "button"
    btn.innerHTML = `${ARROW}<span></span>`
    btn.addEventListener("click", goBack)
  }
  // Menü düğmesinden sonra, breadcrumb'dan önce.
  const toggle = [...left.children].find((c) => c !== btn) ?? null
  if (btn.parentElement !== left || btn.previousElementSibling !== toggle) {
    left.insertBefore(btn, toggle ? toggle.nextSibling : left.firstChild)
  }
  // Yalnız değişince yaz: MutationObserver kendini tetiklemesin.
  const span = btn.querySelector("span")!
  if (span.textContent !== target.label) span.textContent = target.label
  const aria = target.label === "Geri" ? "Geri dön" : `Geri dön: ${target.label}`
  if (btn.getAttribute("aria-label") !== aria) btn.setAttribute("aria-label", aria)
  if (btn.title !== aria) btn.title = aria
}

function schedule() {
  if (frame !== null) return
  frame = window.requestAnimationFrame(sync)
}

function goBack() {
  // Tıklama anındaki duruma göre karar ver (son çizimden sonra değişmiş olabilir).
  if (frame !== null) {
    window.cancelAnimationFrame(frame)
    sync()
  }
  if (target.kind === "history") {
    window.history.go(-target.steps)
  } else if (target.kind === "push") {
    // React Router'a kendi Link'i gibi bildir: yeni geçmiş kaydı + popstate. Sayfa yeniden yüklenmez.
    const state = { usr: null, key: Math.random().toString(36).slice(2, 10), idx: currentIdx() + 1 }
    window.history.pushState(state, "", target.href)
    window.dispatchEvent(new PopStateEvent("popstate", { state }))
  }
}

/* Kaydırma konumu: liste sayfası `main` içinde kayar; geri gelince kaldığı yere döner. */

const scroller = () => document.querySelector<HTMLElement>("main")

let scrollFrame = 0
function onScroll(e: Event) {
  const main = scroller()
  if (!main || e.target !== main) return
  cancelAnimationFrame(scrollFrame)
  scrollFrame = requestAnimationFrame(() => {
    const all = load("scroll")
    delete all[currentKey()]
    all[currentKey()] = Math.round(main.scrollTop)
    save("scroll", all, MAX_SCROLL)
  })
}

let restoreToken = 0
function restoreScroll() {
  const token = ++restoreToken
  const top = load("scroll")[currentKey()] ?? 0
  if (!top) {
    requestAnimationFrame(() => {
      const main = scroller()
      if (main && token === restoreToken) main.scrollTop = 0
    })
    return
  }
  const started = Date.now()
  const stop = () => {
    restoreToken++
  }
  const userEvents = ["wheel", "touchstart", "keydown", "mousedown"] as const
  userEvents.forEach((ev) => window.addEventListener(ev, stop, { once: true, passive: true }))
  // Liste verisi geç yüklenir: ~3 sn boyunca hedefe ulaşmayı dene.
  const tick = () => {
    if (token !== restoreToken) return cleanup()
    const main = scroller()
    if (main) main.scrollTop = top
    if ((main && Math.abs(main.scrollTop - top) < 2) || Date.now() - started > 3000) return cleanup()
    requestAnimationFrame(tick)
  }
  const cleanup = () => userEvents.forEach((ev) => window.removeEventListener(ev, stop))
  requestAnimationFrame(tick)
}

function start() {
  if (!document.getElementById(STYLE_ID)) {
    document.head.appendChild(Object.assign(document.createElement("style"), { id: STYLE_ID, textContent: CSS }))
  }
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true })
  document.addEventListener("scroll", onScroll, { capture: true, passive: true })
  window.addEventListener("popstate", (e) => {
    // Kendi "push" geri dönüşümüz yeni sayfadır, kaydırma geri yüklenmez.
    if (e.isTrusted) restoreScroll()
    schedule()
  })
  schedule()
}

if (typeof document !== "undefined" && !(window as { __escayBackNav?: boolean }).__escayBackNav) {
  ;(window as { __escayBackNav?: boolean }).__escayBackNav = true
  if (document.body) start()
  else document.addEventListener("DOMContentLoaded", start, { once: true })
}

const BackNav = () => null

export const config = defineWidgetConfig({
  zone: "login.before",
})

export default BackNav
