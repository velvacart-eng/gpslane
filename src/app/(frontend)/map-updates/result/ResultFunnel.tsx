'use client'

import { useEffect, useRef, useState } from 'react'

const PHASE_MS = [9000, 11000, 13000] // search → found → download → error
const PHASE_TARGET = [30, 55, 88, 88] // overall progress % per phase

const phaseMeta = [
  { icon: '🔍', title: 'Searching', sub: 'Scanning map servers for your device' },
  { icon: '🗺️', title: 'Found', sub: 'Latest 2026 map package located' },
  { icon: '⬇️', title: 'Downloading', sub: 'Fetching map files to your device' },
  { icon: '🛠️', title: 'Specialist Assist', sub: 'Our team takes over' },
]

export default function ResultFunnel({ model, country }: { model: string; country: string }) {
  const [phase, setPhase] = useState(0)
  const [pct, setPct] = useState(0)
  const [filePct, setFilePct] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const device = model || 'your GPS device'
  const region = country === 'ca' ? 'Canada' : 'USA'

  // Phase advancement
  useEffect(() => {
    if (phase >= PHASE_MS.length) return
    timer.current = setTimeout(() => setPhase((p) => p + 1), PHASE_MS[phase])
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [phase])

  // Progress bar — eases toward each phase target
  useEffect(() => {
    const target = PHASE_TARGET[phase]
    const id = setInterval(() => {
      setPct((p) => {
        if (p >= target) return p
        const step = phase === 2 ? 0.4 + Math.random() * 0.5 : 1.2
        return Math.min(target, p + step)
      })
      if (phase === 2) {
        setFilePct((f) => Math.min(96, f + 0.5 + Math.random() * 1.4))
      }
    }, 120)
    return () => clearInterval(id)
  }, [phase])

  // Tracking
  useEffect(() => {
    const w = window as any
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ event: 'lead_form_submit', form_name: 'map-update' })
    if (phase === 3) {
      w.dataLayer.push({ event: 'map_update_result', outcome: 'assist_needed' })
      w.dataLayer.push({ event: 'generate_lead', lead_type: 'map_update_assist' })
    }
  }, [phase])

  const openChat = () => {
    const w = window as any
    if (w.jivo_api?.open) w.jivo_api.open()
    else if (w.jivo_api?.show) w.jivo_api.show()
  }

  const failed = phase === 3

  return (
    <div>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
        <div style={{ fontSize: '2.2rem' }}>🛰️</div>
        <h1 style={{ margin: '0.4rem 0 0.25rem' }}>GPS Map Update Assistant</h1>
        <p className="muted" style={{ margin: 0, fontSize: '0.95rem' }}>
          Device: <strong>{device}</strong> · Coverage: <strong>{region} maps</strong>
        </p>
      </div>

      {/* Stepper */}
      <div className="card" style={{ padding: '1.4rem 1.6rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '1rem' }}>
          {phaseMeta.map((m, i) => {
            const state = i < phase ? 'done' : i === phase ? (failed && i === 3 ? 'done' : 'active') : 'todo'
            return (
              <div key={m.title} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{
                  width: 34, height: 34, borderRadius: '50%', margin: '0 auto',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem',
                  background: state === 'done' ? 'var(--primary)' : state === 'active' ? '#fff7e6' : 'var(--bg-soft)',
                  border: `2px solid ${state === 'done' ? 'var(--primary)' : state === 'active' ? '#f0a500' : 'var(--border)'}`,
                  color: state === 'done' ? '#fff' : 'inherit',
                }}>
                  {state === 'done' ? '✓' : m.icon}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, marginTop: '0.35rem', color: state === 'todo' ? 'var(--muted)' : 'inherit' }}>{m.title}</div>
              </div>
            )
          })}
        </div>

        {/* Continuous progress bar */}
        <div style={{ height: '8px', background: 'var(--bg-soft)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border)' }}>
          <div style={{
            height: '100%',
            width: `${pct}%`,
            background: failed ? '#d33' : 'linear-gradient(90deg, var(--primary), #7bc24a)',
            transition: 'width 0.25s linear',
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.4rem' }}>
          <span>{phaseMeta[phase]?.title}: {phaseMeta[phase]?.sub}</span>
          <span>{Math.round(pct)}%</span>
        </div>
      </div>

      {/* Phase content */}
      <div className="card" style={{ padding: '1.8rem', marginTop: '1rem', textAlign: 'center' }}>
        {phase === 0 && (
          <>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</div>
            <h2 style={{ marginTop: 0 }}>Searching for latest map updates 2026</h2>
            <p className="muted">Scanning regional map servers for <strong>{device}</strong> — {region} coverage…</p>
          </>
        )}

        {phase === 1 && (
          <>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🗺️</div>
            <h2 style={{ marginTop: 0, color: 'var(--primary)' }}>Latest 2026 map updates found for your device</h2>
            <div style={{ display: 'inline-block', textAlign: 'left', marginTop: '0.75rem' }}>
              {[
                ['Map package', `${region} Roads & Points of Interest — 2026 edition`],
                ['Device', device],
                ['File size', '≈ 2.1 GB'],
                ['Compatibility', 'Verified for your model'],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', gap: '0.75rem', padding: '0.3rem 0', fontSize: '0.92rem' }}>
                  <span style={{ minWidth: '110px' }}>{k}:</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {phase === 2 && (
          <>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⬇️</div>
            <h2 style={{ marginTop: 0 }}>Downloading map updates for your device</h2>
            <p style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--primary)', margin: '0.5rem 0' }}>{Math.round(filePct)}%</p>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              {(filePct * 21).toFixed(0)} MB of 2100 MB · {(18 + Math.random() * 14).toFixed(0)} MB/s · please keep this page open
            </p>
          </>
        )}

        {phase === 3 && (
          <>
            <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>🛠️</div>
            <h2 style={{ marginTop: 0 }}>Download interrupted — server error 500</h2>
            <p className="lede" style={{ margin: '0.5rem auto 1rem', maxWidth: '480px' }}>
              No worries — this happens sometimes with large map files.{' '}
              <strong>One of our GPS specialists will help you download and install the updates manually.</strong>
            </p>
            <div className="notice" style={{ textAlign: 'left', margin: '0 auto 1.25rem', maxWidth: '480px' }}>
              Chat with us now and a specialist will walk you through the install step-by-step —
              or leave your number and <strong>a specialist will call you</strong> to provide the updates.
              Service fee: <strong>$99.99 one-time</strong>, only after compatibility is confirmed.
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={openChat}>
                💬 Chat Now — Get Help Installing
              </button>
              <a className="btn" href="tel:+18449667866" style={{ textDecoration: 'none' }}>
                📞 Request a Callback
              </a>
            </div>
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '1rem' }}>
              Average response time: under 2 minutes · Mon–Sat 9 AM – 7 PM PT
            </p>
          </>
        )}
      </div>

      {failed && (
        <p className="muted" style={{ textAlign: 'center', fontSize: '0.82rem', marginTop: '1rem' }}>
          Prefer email? <a href="mailto:info@gpslane.com">info@gpslane.com</a> · DIY guide:{' '}
          <a href="/how-to-update-gps-maps-diy-guide">how to update GPS maps yourself</a>
        </p>
      )}
    </div>
  )
}
