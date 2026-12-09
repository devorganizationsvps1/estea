"use client"

import { useEffect, useRef, useState } from "react"

type Props = {
  iframeToken: string
}

/**
 * PayTR iFrame ödeme formu.
 *
 * Kullanım:
 *   <PaytrIframe iframeToken="28cc613c..." />
 *
 * iframeResizer PayTR CDN'inden yüklenir; iframe yüksekliğini otomatik ayarlar.
 * Form gelene kadar yerinde bir iskelet durur (boş beyaz kutu yerine).
 * Sayfa en üstten açılır; form yüklenirken kendiliğinden kaydırılmaz. Yalnız bankanın
 * 3D adımı yüklendiğinde iframe'in tepesi ekran dışındaysa bir kez tepeye kaydırılır.
 *
 * ÖNEMLİ: merchant_ok_url'e ulaşmak ödeme onayı DEĞİLDİR.
 * Gerçek onay /paytr/callback webhook'undan gelir.
 */
export function PaytrIframe({ iframeToken }: Props) {
  const scriptLoaded = useRef(false)
  const [loaded, setLoaded] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const loadCount = useRef(0)

  // Adres adımından gelince sayfa önceki kaydırma konumunu (form sonu / footer)
  // taşıyordu; ödeme adımı her zaman en üstten, animasyonsuz açılır.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [])

  /**
   * Yalnız sonraki yüklemelerde (bankanın 3D adımı): müşteri "Ödeme Yap"a basmak için
   * aşağı kaydırmıştır, 3D sayfası iframe'in tepesinde açılır ve ekran dışında kalır.
   * Tepe görünür alandaysa hiç kaydırılmaz — form yüklenirken ya da yüksekliği
   * değişirken sayfa oynamaz.
   */
  const revealTopIfHidden = () => {
    const frame = frameRef.current
    if (!frame) return
    const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    if (frame.getBoundingClientRect().top >= offset) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    frame.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" })
  }

  useEffect(() => {
    if (scriptLoaded.current) return
    scriptLoaded.current = true

    const script = document.createElement("script")
    script.src = "https://www.paytr.com/js/iframeResizer.min.js"
    script.onload = () => {
      if (typeof (window as { iFrameResize?: (opts: unknown, sel: string) => void }).iFrameResize === "function") {
        ;(window as { iFrameResize?: (opts: unknown, sel: string) => void }).iFrameResize!(
          {},
          "#paytriframe"
        )
      }
    }
    document.body.appendChild(script)
  }, [])

  return (
    <div className="paytr-frame" data-loaded={loaded ? "true" : "false"}>
      {loaded ? null : (
        <div className="paytr-frame__skeleton" aria-hidden>
          <span className="paytr-frame__bone paytr-frame__bone--title" />
          <span className="paytr-frame__bone" />
          <span className="paytr-frame__bone paytr-frame__bone--half" />
          <span className="paytr-frame__bone paytr-frame__bone--half" />
          <span className="paytr-frame__bone paytr-frame__bone--cta" />
        </div>
      )}
      <iframe
        ref={frameRef}
        id="paytriframe"
        data-testid="paytr-iframe"
        src={`https://www.paytr.com/odeme/guvenli/${iframeToken}`}
        frameBorder={0}
        scrolling="no"
        style={{ width: "100%", minHeight: 600 }}
        title="PayTR Güvenli Ödeme"
        onLoad={() => {
          setLoaded(true)
          loadCount.current += 1
          if (loadCount.current > 1) revealTopIfHidden()
        }}
      />
    </div>
  )
}
