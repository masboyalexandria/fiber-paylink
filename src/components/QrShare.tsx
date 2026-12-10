// QR + share actions for a payment link. Merchants sell from chat apps,
// so a link must be one tap from WhatsApp/Telegram, and a QR lets a
// buyer scan it from a screen or printed page. The QR is generated
// locally in the browser (no third-party QR service sees the link).
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

interface QrShareProps {
  url: string
  /** Short share text, e.g. "Kelas Foto Produk HP — 6 CKB". */
  text: string
  /** Start with the QR visible (buyer page) or behind a toggle (dashboard rows). */
  defaultOpen?: boolean
}

export default function QrShare({ url, text, defaultOpen = false }: QrShareProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [qrSrc, setQrSrc] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    QRCode.toDataURL(url, { width: 264, margin: 1 })
      .then((src) => {
        if (!cancelled) setQrSrc(src)
      })
      .catch(() => {
        if (!cancelled) setQrSrc(null)
      })
    return () => {
      cancelled = true
    }
  }, [open, url])

  const shareText = `${text}\nPay instantly over Fiber: ${url}`
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <span className="qr-share" data-testid="qr-share">
      <span className="share-row">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            void navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? 'Copied ✓' : 'Copy link'}
        </button>{' '}
        <a className="share-link" href={whatsappUrl} target="_blank" rel="noreferrer">
          WhatsApp
        </a>{' '}
        <a className="share-link" href={telegramUrl} target="_blank" rel="noreferrer">
          Telegram
        </a>{' '}
        {canNativeShare && (
          <>
            <button
              type="button"
              className="secondary"
              onClick={() => void navigator.share({ title: text, text: shareText, url }).catch(() => {})}
            >
              Share…
            </button>{' '}
          </>
        )}
        <button type="button" className="secondary" onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide QR' : 'Show QR'}
        </button>
      </span>
      {open && (
        <span className="qr-box">
          {qrSrc ? (
            <img src={qrSrc} alt={`QR code for payment link: ${text}`} width={220} height={220} />
          ) : (
            <span className="hint">Preparing QR…</span>
          )}
          <span className="hint">Scan to open this payment link on a phone.</span>
        </span>
      )}
    </span>
  )
}
