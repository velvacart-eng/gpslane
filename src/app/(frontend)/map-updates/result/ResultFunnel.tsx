'use client'

import { useEffect, useRef, useState } from 'react'
import { getVisitorId } from '@/lib/visitor-id'

// ~45s total: 20s searching (rotating servers) → 5s found → 20s downloading → error 500 → assist
const PHASE_MS = [20000, 5000, 20000]
const PHASE_TARGET = [45, 60, 92, 92]

const SERVERS = [
  'map-cdn-01.gpslane.net',
  'na-mirror-02.gpslane.net',
  'nav-express-eu-114.mapdata.io',
  'update-node-07.gpslane.net',
  'roads-poi-cdn-03.navserve.com',
  'map-cdn-02.gpslane.net',
]

const phaseMeta = [
  { icon: '🔍', title: 'Searching', sub: 'Querying map update servers' },
  { icon: '🗺️', title: 'Found', sub: 'Latest 2026 map package located' },
  { icon: '⬇️', title: 'Downloading', sub: 'Fetching map files to your device' },
  { icon: '🛠️', title: 'Specialist Assist', sub: 'Our team takes over' },
]

export default function ResultFunnel({ model, country, chatProvider = 'jivo', deviceType = 'desktop' }: { model: string; country: string; chatProvider?: 'ai' | 'jivo'; deviceType?: 'mobile' | 'tablet' | 'desktop' }) {
  const [phase, setPhase] = useState(0)
  const [pct, setPct] = useState(0)
  const [filePct, setFilePct] = useState(0)
  const [speed, setSpeed] = useState(24)
  const [serverIdx, setServerIdx] = useState(0)
  const [logs, setLogs] = useState<string[]>([])
  // Randomized package size per visit — 1.3–2.9 GB
  const [fileMB] = useState(() => Math.round((1.3 + Math.random() * 1.6) * 1024))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const device = model || 'your GPS device'
  const region = country === 'ca' ? 'Canada' : 'USA'

  // Phase advancement
  useEffect(() => {
    if (phase >= PHASE_MS.length) return
    timer.current = setTimeout(() => setPhase((p) => p + 1), PHASE_MS[phase])
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [phase])

  // Rotate "servers" + append log lines during search phase
  useEffect(() => {
    if (phase !== 0) return
    const id = setInterval(() => {
      setServerIdx((i) => {
        const next = (i + 1) % SERVERS.length
        setLogs((l) => [...l.slice(-4), `→ querying ${SERVERS[next]} …`])
        return next
      })
    }, 3200)
    return () => clearInterval(id)
  }, [phase])

  // Seed initial logs
  useEffect(() => {
    setLogs([
      `→ initializing map update client for ${device}`,
      `→ connecting to ${SERVERS[0]} …`,
      `✓ handshake ok — scanning ${region} map catalog`,
    ])
  }, [device, region])

  // Progress bar eases toward each phase target; download simulates file %
  useEffect(() => {
    const target = PHASE_TARGET[phase]
    const id = setInterval(() => {
      setPct((p) => (p >= target ? p : Math.min(target, p + (phase === 2 ? 0.25 : 0.9) + Math.random() * 0.3)))
      if (phase === 2) {
        setFilePct((f) => Math.min(94, f + 0.35 + Math.random() * 0.5))
        setSpeed((s) => Math.max(11, Math.min(46, s + (Math.random() - 0.5) * 8)))
      }
    }, 140)
    return () => clearInterval(id)
  }, [phase])

  // Tracking
  useEffect(() => {
    const w = window as any
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ event: 'lead_form_submit', form_name: 'map-update', chat_provider: chatProvider })
    if (phase === 3) {
      w.dataLayer.push({ event: 'map_update_result', outcome: 'assist_needed', chat_provider: chatProvider })
      w.dataLayer.push({ event: 'generate_lead', lead_type: 'map_update_assist', chat_provider: chatProvider })
    }
  }, [phase, chatProvider])

  const [chatFailed, setChatFailed] = useState(false)
  const [agentPing, setAgentPing] = useState('')
  const adminSeen = useRef(0)
  const visitorId = useRef(getVisitorId()).current

  // Register this lead in the live-chat console the moment they land —
  // gives the admin instant sound/popup + full visitor profile. For the
  // Jivo path we also heartbeat so "online" status stays accurate and
  // surface agent messages (admin replies) as a popup that opens Jivo.
  useEffect(() => {
    let lead: any = {}
    try { lead = JSON.parse(sessionStorage.getItem('gpslaneLead') || '{}') } catch { /* noop */ }
    const caseId = new URLSearchParams(window.location.search).get('req') || lead.requestNumber || ''
    const post = (op: string, extra: any = {}) => fetch('/api/chat-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, visitorId, lead, caseId, page: window.location.pathname + window.location.search, deviceType, ...extra }),
    }).catch(() => {})
    post('init')

    const onHide = () => {
      navigator.sendBeacon?.('/api/chat-session', new Blob([JSON.stringify({ op: 'end', visitorId, caseId })], { type: 'application/json' }))
    }
    window.addEventListener('pagehide', onHide)

    if (chatProvider === 'ai') return () => window.removeEventListener('pagehide', onHide) // AiChat handles heartbeat + agent messages

    const t = setInterval(async () => {
      try {
        const res = await fetch('/api/chat-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: 'poll', visitorId }),
        })
        const data = await res.json()
        const admins: { content: string }[] = data.adminMessages || []
        if (admins.length > adminSeen.current) {
          adminSeen.current = admins.length
          setAgentPing(admins[admins.length - 1].content)
          // Popup is on screen — ack all admin messages as delivered+seen
          fetch('/api/chat-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ op: 'ack', visitorId, delivered: admins.length, seen: admins.length }),
          }).catch(() => {})
        }
      } catch { /* best-effort */ }
    }, 10000)
    return () => { clearInterval(t); window.removeEventListener('pagehide', onHide) }
  }, [chatProvider, deviceType, visitorId])

  const openChat = (intent: 'chat' | 'callback' = 'chat') => {
    const w = window as any
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ event: intent === 'callback' ? 'callback_request' : 'chat_open', page: 'map_update_funnel' })
    // AI path opens Linda with a prefill; Jivo path opens the JivoChat widget
    if (chatProvider === 'ai' && w.__gpslaneAiChatOpen) {
      w.__gpslaneAiChatOpen({
        prefill: intent === 'callback'
          ? 'I need a callback to get help installing my GPS map update.'
          : 'My map update download failed with server error 500 — can you help me?',
      })
      return
    }
    const tryOpen = (attemptsLeft: number) => {
      if (w.jivo_api?.open) { w.jivo_api.open(); return }
      if (w.jivo_api?.show) { w.jivo_api.show(); return }
      if (attemptsLeft > 0) setTimeout(() => tryOpen(attemptsLeft - 1), 700)
      else setChatFailed(true)
    }
    tryOpen(8)
  }

  const failed = phase === 3

  // Signal the chatbot that the error screen is live — Linda's drip starts from here
  useEffect(() => {
    if (failed) window.dispatchEvent(new Event('gpslane:funnel-done'))
  }, [failed])
  const downloadedMB = Math.round((filePct / 100) * fileMB)
  const remainingMB = Math.max(0, fileMB - downloadedMB)
  const etaSec = speed > 0 ? Math.round(remainingMB / speed) : 0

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

      {/* Stepper + progress */}
      <div className="card" style={{ padding: '1.4rem 1.6rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '1rem' }}>
          {phaseMeta.map((m, i) => {
            const state = i < phase || (i === 3 && failed) ? 'done' : i === phase ? 'active' : 'todo'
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

        <div style={{ height: '8px', background: 'var(--bg-soft)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border)' }}>
          <div style={{
            height: '100%',
            width: `${pct}%`,
            background: failed ? '#d33' : 'linear-gradient(90deg, var(--primary), #7bc24a)',
            transition: 'width 0.25s linear',
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.4rem' }}>
          <span>{phaseMeta[Math.min(phase, 3)]?.title}: {phaseMeta[Math.min(phase, 3)]?.sub}</span>
          <span>{Math.round(pct)}%</span>
        </div>
      </div>

      {!failed && (
        <p className="muted" style={{ textAlign: 'center', fontSize: '0.85rem', marginTop: '1rem' }}>
          Having trouble waiting?{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); openChat('chat') }}>Chat with a specialist now →</a>
        </p>
      )}

      {/* Phase content */}
      <div className="card" style={{ padding: '1.8rem', marginTop: '1rem', textAlign: 'center' }}>
        {phase === 0 && (
          <>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</div>
            <h2 style={{ marginTop: 0 }}>Searching for latest map updates 2026</h2>
            <p className="muted">Scanning regional map servers for <strong>{device}</strong> — {region} coverage…</p>
            <div style={{
              margin: '1rem auto 0', maxWidth: '460px', textAlign: 'left',
              background: '#0d1f0d', color: '#9fe08a', borderRadius: '8px',
              padding: '0.8rem 1rem', fontFamily: 'monospace', fontSize: '0.78rem',
              minHeight: '110px',
            }}>
              {logs.map((l, i) => (
                <div key={i} style={{ opacity: i === logs.length - 1 ? 1 : 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
              ))}
              <div style={{ opacity: 0.9 }}>● active: {SERVERS[serverIdx]}</div>
            </div>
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
                ['File size', `≈ ${(fileMB / 1024).toFixed(1)} GB`],
                ['Compatibility', 'Verified for your model'],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', gap: '0.75rem', padding: '0.3rem 0', fontSize: '0.92rem' }}>
                  <span className="muted" style={{ minWidth: '110px' }}>{k}:</span>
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
              {downloadedMB} MB of {fileMB} MB · {speed.toFixed(0)} MB/s · ETA {etaSec}s · keep this page open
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
              {deviceType === 'desktop' && (
                <><br /><br />💻 <em>Tip:</em> since you're on a computer, keep your GPS device connected via USB — the specialist will guide the connection step.</>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => openChat('chat')}>
                💬 Chat Now — Get Help Installing
              </button>
              <button type="button" className="btn" onClick={() => openChat('callback')}>
                📞 Request a Callback
              </button>
            </div>
            {chatFailed && (
              <p className="muted" style={{ fontSize: '0.85rem', marginTop: '0.75rem' }}>
                Chat is still loading — call us now at <a href="tel:+18449667866">+1 (844) 966-7866</a>
              </p>
            )}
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

      {/* Specialist message popup — admin replied while visitor is on Jivo path */}
      {agentPing && chatProvider === 'jivo' && (
        <div style={{
          position: 'fixed', bottom: '1.25rem', right: '1.25rem', zIndex: 9999,
          background: '#111c30', color: '#e2e8f0', border: '1px solid #334155',
          borderRadius: '14px', padding: '1rem 1.1rem', maxWidth: '330px',
          boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
        }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#93c5fd', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>
            💬 GPS Lane specialist
          </div>
          <div style={{ fontSize: '0.88rem', lineHeight: 1.45, marginBottom: '0.7rem' }}>{agentPing}</div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary" style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }} onClick={() => { setAgentPing(''); openChat('chat') }}>
              Open live chat
            </button>
            <button type="button" className="btn" style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem' }} onClick={() => setAgentPing('')}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
