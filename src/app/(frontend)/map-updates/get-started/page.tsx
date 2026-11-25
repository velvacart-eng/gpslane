import type { Metadata } from 'next'
import MapUpdateRequestForm from '../request/RequestForm'
import AiChat from '../../../../components/AiChat'

export const metadata: Metadata = {
  title: 'GPS Map Update — $99.99 One-Time | GPS Lane',
  description: 'Get latest USA & Canada GPS maps for your device. $99.99 one-time, technician-guided install by chat or phone. Garmin, TomTom, Magellan & more.',
  robots: { index: false, follow: false },
}

export default function GetStartedPage() {
  return (
    <section style={{ padding: '1.5rem 0 3rem', minHeight: 'calc(100svh - 64px)', display: 'flex', flexDirection: 'column' }}>
      <div className="container" style={{ maxWidth: '860px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-gpslane.png" alt="GPS Lane" style={{ height: '44px', marginBottom: '1rem' }} />
          <h1 style={{ margin: '0 0 0.5rem', fontSize: 'clamp(1.6rem, 4vw, 2.4rem)' }}>
            Get Your GPS Maps Updated — USA &amp; Canada
          </h1>
          <p className="lede" style={{ margin: '0 auto', maxWidth: '560px' }}>
            Latest 2026 map data for your device. One-time <strong>$99.99</strong> —
            our specialists install it with you by chat or phone.
          </p>
        </div>

        <div className="card" style={{ padding: '1.8rem' }}>
          <MapUpdateRequestForm compact submitLabel="Get My Map Update" />
        </div>

        <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.25rem', fontSize: '0.85rem' }} className="muted">
          <span>🔒 No payment now</span>
          <span>📞 Specialist calls you</span>
          <span>🗺️ USA &amp; Canada coverage</span>
          <span>⏱️ Avg. response under 2 min</span>
        </div>
      </div>
      <AiChat />
    </section>
  )
}
