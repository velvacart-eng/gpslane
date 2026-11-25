'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

const STEPS = [
  'Request received — securing your slot',
  'Analyzing device model',
  'Searching map database',
  'Checking latest map release',
]

export default function ResultFunnel({
  model,
  country,
  requestNumber,
  matchedProduct,
}: {
  model: string
  country: string
  requestNumber: string
  matchedProduct: string | null
}) {
  const [step, setStep] = useState(0)
  const done = step >= STEPS.length

  useEffect(() => {
    if (step >= STEPS.length) return
    const t = setTimeout(() => setStep((s) => s + 1), step === 0 ? 900 : 1500)
    return () => clearTimeout(t)
  }, [step])

  useEffect(() => {
    const w = window as any
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ event: 'lead_form_submit', form_name: 'map-update' })
    if (done) w.dataLayer.push({ event: 'map_update_result', device_matched: !!matchedProduct })
  }, [done, matchedProduct])

  const openChat = () => {
    const w = window as any
    if (w.jivo_api?.open) w.jivo_api.open()
    else if (w.jivo_api?.show) w.jivo_api.show()
  }

  const region = country === 'ca' ? 'Canada' : 'USA'
  const deviceLabel = model || 'your GPS device'

  if (!done) {
    return (
      <div className="card" style={{ padding: '2.2rem', textAlign: 'center' }}>
        <div style={{ fontSize: '2.4rem', marginBottom: '0.75rem' }}>🛰️</div>
        <h2 style={{ marginTop: 0 }}>Finding map updates for {deviceLabel}</h2>
        <div style={{ maxWidth: '420px', margin: '1.25rem auto 0.5rem', textAlign: 'left' }}>
          {STEPS.slice(0, step + 1).map((s, i) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.4rem 0', opacity: i === step ? 1 : 0.55 }}>
              <span style={{ width: '20px', textAlign: 'center' }}>
                {i < step ? '✅' : i === step ? '⏳' : '▫️'}
              </span>
              <span style={{ fontSize: '0.95rem' }}>{s}{i === step ? '…' : ''}</span>
            </div>
          ))}
        </div>
        <div style={{ height: '6px', background: 'var(--border)', borderRadius: '3px', marginTop: '1rem', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((step + 1) / STEPS.length) * 100}%`, background: 'var(--primary)', transition: 'width 0.5s' }} />
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="card" style={{ padding: '2.2rem', textAlign: 'center', borderColor: 'var(--primary)' }}>
        <div style={{ fontSize: '2.6rem', marginBottom: '0.5rem' }}>✅</div>
        <h2 style={{ marginTop: 0 }}>Map Updates Found{matchedProduct ? ` for ${matchedProduct}` : ''}</h2>
        <p className="lede" style={{ margin: '0 auto 1rem' }}>
          Latest {region} map data is available{model ? <> for <strong>{model}</strong></> : ''}
          {requestNumber ? <> — request <strong>#{requestNumber}</strong></> : ''}.
        </p>
        <div className="notice" style={{ textAlign: 'left', margin: '0 auto 1.25rem', maxWidth: '520px' }}>
          <strong>Important:</strong> GPS map files must be <strong>installed manually on your device</strong>.
          Our technicians guide you through every step by live chat or phone — you stay in control, no risk of
          bricking your GPS.
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={openChat}>
            💬 Chat with a GPS Specialist Now
          </button>
          <a className="btn" href="tel:+18449667866" style={{ textDecoration: 'none' }}>
            📞 Call +1 (844) 966-7866
          </a>
        </div>
        <p className="muted" style={{ fontSize: '0.85rem', marginTop: '1rem' }}>
          Prefer email? Write to <a href="mailto:info@gpslane.com">info@gpslane.com</a> with your request number.
          {' '}Service fee: <strong>$99.99 one-time</strong> — pay only after compatibility is confirmed.
        </p>
      </div>
      <p className="muted" style={{ textAlign: 'center', fontSize: '0.85rem', marginTop: '1.25rem' }}>
        Want to try it yourself first? See our{' '}
        <Link href="/how-to-update-gps-maps-diy-guide">DIY map update guide</Link> or browse{' '}
        <Link href="/shop">GPS devices & accessories</Link>.
      </p>
    </div>
  )
}
