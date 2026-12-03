import type { Metadata } from 'next'
import MapUpdateRequestForm from '../request/RequestForm'
import AiChat from '../../../../components/AiChat'
import { getChatSettings } from '@/lib/storefront'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'GPS Map Updates — Free Compatibility Check | GPS Lane',
  description: 'Get latest GPS maps for Garmin, TomTom, Magellan, nuvi and more. Free compatibility check — a specialist calls you to confirm updates for your device.',
  robots: { index: false, follow: false },
}

export default async function GetStartedPage() {
  const chatSettings = await getChatSettings()
  return (
    <section style={{ padding: '2rem 0 3rem', minHeight: 'calc(100svh - 64px)', display: 'flex', flexDirection: 'column', background: 'linear-gradient(180deg, #f4faf0 0%, #ffffff 55%)' }}>
      <div className="container" style={{ maxWidth: '620px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', margin: '0 auto', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{ display: 'inline-block', background: 'var(--primary)', color: '#fff', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '0.35rem 0.9rem', borderRadius: '999px', marginBottom: '1rem' }}>
            GPS Map Update Center
          </div>
          <h1 style={{ margin: '0 0 0.6rem', fontSize: 'clamp(1.7rem, 4.5vw, 2.5rem)', lineHeight: 1.15 }}>
            Get Latest GPS Maps for Your Device
          </h1>
          <p className="lede" style={{ margin: '0 auto', maxWidth: '480px' }}>
            Free compatibility check for <strong>Garmin, TomTom, Magellan, nuvi</strong> and other GPS units.
            A specialist calls you to confirm your update — no obligation.
          </p>
        </div>

        <div className="card" style={{ padding: '2rem', boxShadow: '0 8px 30px rgba(34,112,0,0.08)', border: '1px solid #dcefd4' }}>
          <h2 style={{ marginTop: 0, fontSize: '1.25rem', textAlign: 'center' }}>Check My Map Update — Free</h2>
          <MapUpdateRequestForm compact submitLabel="Check My Maps — Free" />
        </div>

        <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.5rem', fontSize: '0.85rem' }} className="muted">
          <span>✓ Free compatibility check</span>
          <span>📞 Specialist calls you</span>
          <span>🗺️ USA &amp; Canada coverage</span>
          <span>🔒 No payment upfront</span>
        </div>
      </div>
      <AiChat settings={chatSettings} />
    </section>
  )
}
