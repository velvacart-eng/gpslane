'use client'

import { useEffect, useRef, useState } from 'react'
import { getVisitorId } from '@/lib/visitor-id'

type Msg = { role: 'user' | 'assistant'; content: string; tag?: string; at?: string }

function fmtTime(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}


const QUICK = ['💰 Map update cost', '📱 Is my device supported?', '💬 Talk to a specialist']

type Lead = { fullName?: string; phone?: string; deviceModel?: string; country?: string; requestNumber?: string }

function opener1(lead: Lead | null): string {
  const first = lead?.fullName?.trim().split(/\s+/)[0]
  const device = lead?.deviceModel?.trim() || 'your GPS'
  return `Hi ${first || 'there'}! I see the map update for your ${device} didn't go through — what error code do you see on the screen?`
}

function opener2(lead: Lead | null): string {
  const first = lead?.fullName?.trim().split(/\s+/)[0]
  const device = lead?.deviceModel?.trim() || 'your unit'
  return `No worries ${first || 'there'} — I can see it failed with server error 500 on our side. Your ${device} is still eligible for the latest 2026 maps though.`
}

function exitOpener(lead: Lead | null, caseId?: string): string {
  const first = lead?.fullName?.trim().split(/\s+/)[0]
  const device = lead?.deviceModel?.trim() || 'your GPS unit'
  const id = caseId || lead?.requestNumber || ''
  return `Wait — before you go${first ? `, ${first}` : ''}! I can see the updates for ${device} hit an error, but your unit is eligible for the latest 2026 maps and our specialists install them manually in about 20–30 minutes. Can I grab your name and best number? A specialist will call you within about 5 minutes${id ? ` — just quote case ID ${id}` : ''}.`
}

type ChatSettings = {
  position?: string | null
  primaryColor?: string | null
  headerTitle?: string | null
  headerSubtitle?: string | null
  welcomeMessage?: string | null
  agentName?: string | null
}

export default function AiChat({ context, caseId, deviceType, ip, settings }: { context?: string; caseId?: string; deviceType?: string; ip?: string; settings?: ChatSettings }) {
  const agentName = settings?.agentName || 'Linda'
  const color = settings?.primaryColor || 'var(--primary)'
  const side = settings?.position === 'left' ? 'left' : 'right'
  const sideStyle = side === 'left' ? { left: '1rem' } : { right: '1rem' }
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: 'assistant', content: settings?.welcomeMessage || 'Hi there! I\u2019m Linda from GPS Lane support. How can I help you today?', at: new Date().toISOString() },
  ])
  const [agentTyping, setAgentTyping] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [userReplied, setUserReplied] = useState(false)
  const [lead, setLead] = useState<Lead | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const msgsRef = useRef<Msg[]>(msgs)
  msgsRef.current = msgs
  const autoSent = useRef(false)
  const exitSent = useRef(false)
  const drip2 = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFunnel = context === 'map_update_funnel'
  const visitorId = useRef(getVisitorId()).current
  const sentCount = useRef(0)
  const lastTypePing = useRef(0)

  const pingTyping = () => {
    const now = Date.now()
    if (now - lastTypePing.current < 3000) return
    lastTypePing.current = now
    fetch('/api/chat-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'type', visitorId }),
    }).catch(() => {})
  }
  const adminSeen = useRef(0)
  const agentModeRef = useRef(false)
  const agentNoteShown = useRef(false)

  const syncMessages = (list: Msg[]) => {
    const fresh = list.slice(sentCount.current)
    if (!fresh.length) return
    sentCount.current = list.length
    fetch('/api/chat-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'msg', visitorId, messages: fresh, lead, caseId, page: window.location.pathname + window.location.search }),
    }).catch(() => {})
  }

  // Register the session (meta + geo) once lead is known, then heartbeat-poll for agent messages
  useEffect(() => {
    const init = () => fetch('/api/chat-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'init', visitorId, lead, caseId, page: window.location.pathname + window.location.search, deviceType }),
    }).catch(() => {})
    init()
    const t = setInterval(async () => {
      try {
        const res = await fetch('/api/chat-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: 'poll', visitorId }),
        })
        const data = await res.json()
        agentModeRef.current = Boolean(data.agentMode)
        setAgentTyping(Boolean(data.agentTyping))
        const admins: { content: string; at?: string }[] = data.adminMessages || []
        if (admins.length > adminSeen.current) {
          const fresh = admins.slice(adminSeen.current)
          adminSeen.current = admins.length
          setMsgs((m) => [...m, ...fresh.map((a) => ({ role: 'assistant' as const, content: a.content, tag: 'GPS Lane Support', at: a.at }))])
          setOpen(true)
        }
      } catch { /* poll best-effort */ }
    }, 8000)
    return () => clearInterval(t)
  }, [visitorId, lead, caseId, deviceType])

  // Pull the submitted lead (name/phone/device) from sessionStorage — set by the form
  useEffect(() => {
    if (!isFunnel) return
    try {
      const raw = sessionStorage.getItem('gpslaneLead')
      if (raw) setLead(JSON.parse(raw))
    } catch { /* noop */ }
  }, [isFunnel])

  useEffect(() => {
    const w = window as any
    w.__gpslaneAiChatOpen = (opts?: { prefill?: string }) => {
      setOpen(true)
      if (opts?.prefill) setInput(opts.prefill)
    }
    return () => { delete w.__gpslaneAiChatOpen }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  // Keep the server-side transcript in sync (powers /chat-admin)
  useEffect(() => { syncMessages(msgs) }, [msgs])

  // Delivery/seen receipts — tell the admin console which outbound
  // (Linda/agent) messages the browser received and which are on-screen.
  const ackRef = useRef({ d: -1, s: -1 })
  const sendAck = (outCount: number, isSeen: boolean) => {
    const seen = isSeen ? outCount : ackRef.current.s
    if (outCount === ackRef.current.d && seen === ackRef.current.s) return
    ackRef.current = { d: outCount, s: seen }
    fetch('/api/chat-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'ack', visitorId, delivered: outCount, seen }),
    }).catch(() => {})
  }
  useEffect(() => {
    const outCount = msgs.filter((m) => m.role !== 'user').length
    sendAck(outCount, open && document.visibilityState === 'visible')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, open])
  useEffect(() => {
    const onVis = () => {
      const outCount = msgsRef.current.filter((m) => m.role !== 'user').length
      sendAck(outCount, open && document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Proactive drip — starts ONLY after the funnel error screen is live.
  // opener1 ~10s after error, opener2 ~10s later if still no reply.
  useEffect(() => {
    if (!isFunnel || autoSent.current) return
    let t1: ReturnType<typeof setTimeout> | null = null
    const onDone = () => {
      t1 = setTimeout(() => {
        if (userReplied || autoSent.current) return
        autoSent.current = true
        setMsgs((m) => [...m, { role: 'assistant', content: opener1(lead), at: new Date().toISOString() }])
        setOpen(true)
        ;(window as any).dataLayer?.push({ event: 'ai_chat_proactive_open' })
        drip2.current = setTimeout(() => {
          setUserReplied((r) => {
            if (!r) setMsgs((m) => [...m, { role: 'assistant', content: opener2(lead), at: new Date().toISOString() }])
            return r
          })
        }, 10000)
      }, 10000)
    }
    window.addEventListener('gpslane:funnel-done', onDone)
    return () => {
      window.removeEventListener('gpslane:funnel-done', onDone)
      if (t1) clearTimeout(t1)
      if (drip2.current) clearTimeout(drip2.current)
    }
  }, [isFunnel, userReplied, lead])

  // Quiet-user nudge — if Linda's callback pitch lands and user goes silent ~20s, follow up once
  const nudgeSent = useRef(false)
  useEffect(() => {
    if (!isFunnel || nudgeSent.current) return
    const last = msgs[msgs.length - 1]
    if (!last || last.role !== 'assistant') return
    if (!/case ID|specialist will call|forward your case/i.test(last.content)) return
    const t = setTimeout(() => {
      setMsgs((m) => {
        const l = m[m.length - 1]
        if (l?.role === 'assistant' && /case ID|specialist will call|forward your case/i.test(l.content) && !nudgeSent.current) {
          nudgeSent.current = true
          return [...m, { role: 'assistant', content: 'I\u2019m still here whenever you\u2019re ready — just stay on this chat and the specialist will call within about 5 minutes!' }]
        }
        return m
      })
    }, 20000)
    return () => clearTimeout(t)
  }, [msgs, isFunnel])

  // Email the transcript if the visitor leaves mid-conversation
  useEffect(() => {
    const onHide = () => {
      const m = msgsRef.current
      if (!m.some((x) => x.role === 'user')) return
      const payload = JSON.stringify({
        messages: m,
        lead,
        caseId,
        page: window.location.pathname + window.location.search,
        deviceType,
      })
      navigator.sendBeacon?.('/api/chat-transcript', new Blob([payload], { type: 'application/json' }))
      navigator.sendBeacon?.('/api/chat-session', new Blob([JSON.stringify({ op: 'end', visitorId, caseId })], { type: 'application/json' }))
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [lead, caseId, deviceType])

  // Exit intent — stop leavers, open chat with the callback pitch
  useEffect(() => {
    if (!isFunnel) return
    const onOut = (e: MouseEvent) => {
      if (e.clientY <= 0 && !userReplied && !exitSent.current) {
        exitSent.current = true
        setMsgs((m) => [...m, { role: 'assistant', content: exitOpener(lead, caseId), at: new Date().toISOString() }])
        setOpen(true)
        ;(window as any).dataLayer?.push({ event: 'ai_chat_exit_intent' })
      }
    }
    document.addEventListener('mouseout', onOut)
    return () => document.removeEventListener('mouseout', onOut)
  }, [isFunnel, userReplied, lead, caseId])

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    setUserReplied(true)
    if (t === '💬 Talk to a specialist') {
      setMsgs((m) => [...m, { role: 'user', content: t, at: new Date().toISOString() }])
      setMsgs((m) => [...m, { role: 'assistant', content: 'I\u2019d be happy to connect you with a specialist! A GPS Lane expert will call you — usually within about 5 minutes. May I have your name and the best number to reach you?', at: new Date().toISOString() }])
      return
    }
    const next = [...msgs, { role: 'user' as const, content: t, at: new Date().toISOString() }]
    setMsgs(next)
    setInput('')

    // Human agent has taken over — record the message but don't let Linda reply
    if (agentModeRef.current) {
      if (!agentNoteShown.current) {
        agentNoteShown.current = true
        setMsgs((m) => [...m, { role: 'assistant', content: 'A GPS Lane specialist has joined the chat and will reply here shortly.', tag: 'System', at: new Date().toISOString() }])
      }
      return
    }

    setBusy(true)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, context, caseId, lead, deviceType, ip, visitorId }),
      })
      const data = await res.json()
      if (data.agentMode) { setBusy(false); return }
      if (res.status === 429 && data.reply) {
        setMsgs((m) => [...m, { role: 'assistant', content: data.reply, at: new Date().toISOString() }])
        setBusy(false)
        return
      }
      if (!res.ok || !data.reply) throw new Error('fail')
      // Human pacing — strict 5-7s "typing" beat before each reply lands
      await new Promise((r) => setTimeout(r, 5000 + Math.random() * 2000))
      setMsgs((m) => [...m, { role: 'assistant', content: data.reply, at: new Date().toISOString() }])
      setFailed(false)
    } catch {
      setFailed(true)
      setMsgs((m) => [...m, { role: 'assistant', content: 'Sorry, I\u2019m having trouble right now. You can reach a specialist at +1 (844) 966-7866 or email info@gpslane.com.', at: new Date().toISOString() }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {open && (
        <div style={{
          position: 'fixed', bottom: '5.5rem', ...sideStyle, zIndex: 9998,
          width: 'min(360px, calc(100vw - 2rem))', height: 'min(520px, calc(100vh - 8rem))',
          background: '#fff', borderRadius: '14px', boxShadow: '0 12px 40px rgba(0,0,0,0.25)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid var(--border)',
        }}>
          <div style={{ background: color, color: '#fff', padding: '0.7rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'rgba(255,255,255,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.95rem', flexShrink: 0 }}>
                {(agentName || 'L').charAt(0).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: '0.92rem' }}>{agentName} · {settings?.headerTitle || 'GPS Lane Support'}</strong>
                <div style={{ fontSize: '0.72rem', opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{settings?.headerSubtitle || 'We typically reply instantly'}</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
          </div>
          <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', background: 'var(--bg-soft)' }}>
            {msgs.map((m, i) => {
              const isLastUser = m.role === 'user' && !msgs.slice(i + 1).some((x) => x.role === 'user')
              const seen = isLastUser && msgs.slice(i + 1).length > 0
              return (
              <div key={i} style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
              }}>
                <div style={{
                  padding: '0.55rem 0.8rem', borderRadius: '12px',
                  background: m.role === 'user' ? color : '#fff',
                  color: m.role === 'user' ? '#fff' : 'inherit',
                  fontSize: '0.9rem', lineHeight: 1.45, border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                  whiteSpace: 'pre-wrap',
                }}>
                  {m.tag && <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: 0.65, marginBottom: '0.15rem' }}>{m.tag}</div>}
                  {m.content}
                </div>
                <div style={{ fontSize: '0.65rem', color: 'var(--muted)', marginTop: '0.15rem', textAlign: m.role === 'user' ? 'right' : 'left' }}>
                  {fmtTime(m.at)}{seen ? ' · Seen ✓' : ''}
                </div>
              </div>
              )
            })}
            {busy && <div style={{ alignSelf: 'flex-start', color: 'var(--muted)', fontSize: '0.85rem', padding: '0.3rem 0.6rem' }}>{agentName} is typing…</div>}
            {!busy && agentTyping && <div style={{ alignSelf: 'flex-start', color: 'var(--muted)', fontSize: '0.85rem', padding: '0.3rem 0.6rem' }}>Support is typing…</div>}
          </div>
          <div style={{ padding: '0.5rem 0.9rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap', borderTop: '1px solid var(--border)' }}>
            {QUICK.map((q) => (
              <button key={q} onClick={() => send(q)} disabled={busy}
                style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem', borderRadius: '999px', border: `1px solid ${color}`, color, background: '#fff', cursor: 'pointer' }}>{q}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input) }} style={{ display: 'flex', gap: '0.5rem', padding: '0.7rem', borderTop: '1px solid var(--border)' }}>
            <input value={input} onChange={(e) => { setInput(e.target.value); if (e.target.value) pingTyping() }} placeholder="Type your question…" disabled={busy}
              style={{ flex: 1, border: '1px solid var(--border)', borderRadius: '8px', padding: '0.55rem 0.75rem', fontSize: '0.9rem' }} />
            <button type="submit" disabled={busy || !input.trim()} className="btn btn-primary" style={{ padding: '0.55rem 1rem', background: color, borderColor: color }}>Send</button>
          </form>
          <div style={{ padding: '0.3rem 0.9rem 0.45rem', fontSize: '0.65rem', color: 'var(--muted)', textAlign: 'center' }}>
            {agentName} is an AI assistant · chats may be reviewed by our team
          </div>
        </div>
      )}
      <button onClick={() => { setOpen((o) => !o); (window as any).dataLayer?.push({ event: 'ai_chat_toggle', open: !open }) }}
        aria-label="Open GPS Lane assistant"
        style={{
          position: 'fixed', bottom: '1.4rem', ...sideStyle, zIndex: 9999,
          width: '58px', height: '58px', borderRadius: '50%', border: 'none', cursor: 'pointer',
          background: color, color: '#fff', fontSize: '1.5rem',
          boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
        }}>💬</button>
    </>
  )
}
