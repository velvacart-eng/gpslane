'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type ChatMsg = { sender: 'visitor' | 'linda' | 'admin'; content: string; at?: string; status?: string }
type Session = {
  id: number | string
  visitorId: string
  fullName?: string
  phone?: string
  deviceModel?: string
  requestNumber?: string
  ip?: string
  city?: string
  region?: string
  countryName?: string
  deviceType?: string
  os?: string
  browser?: string
  page?: string
  status?: string
  agentMode?: boolean
  typing?: boolean
  internalNotes?: string
  tags?: string
  today?: boolean
  lastSeenAt?: string
  online: boolean
  messageCount: number
  lastMessage: string
  messages: ChatMsg[]
}

const SENDER_STYLE: Record<string, string> = {
  visitor: 'bg-slate-700 text-white',
  linda: 'bg-emerald-700 text-white',
  admin: 'bg-blue-600 text-white',
}
const SENDER_LABEL: Record<string, string> = { visitor: 'Visitor', linda: 'Linda (AI)', admin: 'You' }

function fmtTime(iso?: string) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export default function LiveChats({ agentName }: { agentName: string }) {
  const [sessions, setSessions] = useState<Session[]>([])
  const [selected, setSelected] = useState<Session | null>(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const [notifyOn, setNotifyOn] = useState(false)
  const [unread, setUnread] = useState<Record<string, number>>({})
  const [stats, setStats] = useState<{ total: number; today: number; online: number; agentMode: number } | null>(null)
  const [canned, setCanned] = useState<{ label: string; text: string }[]>([])
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState('')
  const [savingMeta, setSavingMeta] = useState(false)
  const [showMeta, setShowMeta] = useState(false)
  const [toasts, setToasts] = useState<{ id: number; title: string; body: string; visitorId: string }[]>([])
  const listRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const knownIds = useRef<Set<string>>(new Set())
  const firstLoad = useRef(true)
  const msgCounts = useRef<Map<string, number>>(new Map())
  const readCounts = useRef<Map<string, number>>(new Map())
  const selectedRef = useRef<Session | null>(null)
  selectedRef.current = selected
  const soundOnRef = useRef(false)
  soundOnRef.current = soundOn

  const beep = (kind: 'new' | 'msg' = 'msg') => {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      audioRef.current = audioRef.current || new AC()
      const ctx = audioRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const play = (freq: number, at: number, dur = 0.18) => {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.connect(g); g.connect(ctx.destination)
        o.frequency.value = freq
        g.gain.setValueAtTime(0.18, ctx.currentTime + at)
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur)
        o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + dur)
      }
      if (kind === 'new') { play(988, 0); play(1319, 0.15) }
      else play(659, 0, 0.3)
    } catch { /* audio unavailable */ }
  }

  const enableSound = () => { setSoundOn(true); beep('new') }
  const enableNotify = async () => {
    try {
      const p = await Notification.requestPermission()
      setNotifyOn(p === 'granted')
    } catch { /* noop */ }
  }
  const desktopNotify = (title: string, body: string) => {
    if (notifyOn && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
      try {
        const n = new Notification(title, { body, icon: '/icon.svg' })
        n.onclick = () => { window.focus() }
      } catch { /* noop */ }
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin-chat', { cache: 'no-store' })
      if (!res.ok) { setError(res.status === 401 ? 'Not authorized' : 'Load failed'); return }
      const data = await res.json()
      const list: Session[] = data.sessions || []
      setSessions(list)
      setStats(data.stats || null)
      if (Array.isArray(data.canned)) setCanned(data.canned)

      const alerts: { kind: 'new' | 'msg'; name: string; s: Session }[] = []
      for (const s of list) {
        const total = (s.messages || []).length
        const prevTotal = msgCounts.current.get(s.visitorId)
        const isNew = !knownIds.current.has(s.visitorId)
        // Only alert for genuinely new activity — skip the initial snapshot
        if (!firstLoad.current) {
          if (isNew) alerts.push({ kind: 'new', name: s.fullName || 'A visitor', s })
          else if (prevTotal !== undefined && total > prevTotal) {
            const last = s.messages?.[s.messages.length - 1]
            if (last?.sender === 'visitor') alerts.push({ kind: 'msg', name: s.fullName || 'A visitor', s })
          }
        }
        msgCounts.current.set(s.visitorId, total)
        knownIds.current.add(s.visitorId)
      }
      firstLoad.current = false
      if (alerts.length && soundOnRef.current) {
        alerts.forEach((a, i) => setTimeout(() => beep(a.kind), i * 250))
      }
      for (const a of alerts.slice(0, 3)) {
        const isLead = a.s.page?.includes('/map-updates/result')
        desktopNotify(
          a.kind === 'new' ? (isLead ? '🛰️ New map-update lead!' : 'GPS Lane chat') : 'GPS Lane chat',
          a.kind === 'new'
            ? `${a.name} just landed${isLead ? ' on the result page' : ' — opened chat'}${a.s.deviceModel ? ` · ${a.s.deviceModel}` : ''}`
            : `${a.name} sent a new message`,
        )
        // In-app popup toast — visible even when the tab is focused
        const toastId = Date.now() + Math.random()
        setToasts((t) => [...t.slice(-2), {
          id: toastId,
          title: a.kind === 'new' ? `🔔 ${a.name}` : `💬 ${a.name}`,
          body: a.kind === 'new'
            ? `New visitor${a.s.deviceModel ? ` · ${a.s.deviceModel}` : ''}${a.s.city ? ` · ${a.s.city}` : ''} — click to open chat`
            : (a.s.lastMessage || 'sent a message'),
          visitorId: a.s.visitorId,
        }])
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== toastId)), 12000)
      }

      setUnread(() => {
        const next: Record<string, number> = {}
        for (const s of list) {
          const visitorMsgs = (s.messages || []).filter((m) => m.sender === 'visitor').length
          const read = readCounts.current.get(s.visitorId) ?? 0
          next[s.visitorId] = s.visitorId === selectedRef.current?.visitorId ? 0 : Math.max(0, visitorMsgs - read)
        }
        return next
      })

      setSelected((cur) => {
        if (!cur) return cur
        const fresh = list.find((s) => s.visitorId === cur.visitorId)
        return fresh || cur
      })
    } catch { setError('Network error') }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [selected?.messages?.length])

  const sendReply = async () => {
    const text = reply.trim()
    if (!text || !selected || sending) return
    setSending(true)
    try {
      const res = await fetch('/api/admin-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId: selected.visitorId, action: 'message', content: text }),
      })
      if (res.ok) {
        setReply('')
        setSelected((s) => s ? { ...s, agentMode: true, messages: [...(s.messages || []), { sender: 'admin', content: text, at: new Date().toISOString() }] } : s)
        load()
      } else setError('Send failed')
    } finally {
      setSending(false)
    }
  }

  const selectSession = (s: Session) => {
    setSelected(s)
    const visitorMsgs = (s.messages || []).filter((m) => m.sender === 'visitor').length
    readCounts.current.set(s.visitorId, visitorMsgs)
    setUnread((u) => ({ ...u, [s.visitorId]: 0 }))
    setNotes(s.internalNotes || '')
    setTags(s.tags || '')
    setShowMeta(false)
  }

  const saveMeta = async (action: 'note' | 'tags', value: string) => {
    if (!selected || savingMeta) return
    setSavingMeta(true)
    try {
      await fetch('/api/admin-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId: selected.visitorId, action, [action === 'note' ? 'note' : 'tags']: value }),
      })
    } finally {
      setSavingMeta(false)
    }
  }

  const lastTypePing = useRef(0)
  const pingAgentTyping = () => {
    const now = Date.now()
    if (now - lastTypePing.current < 3000 || !selected) return
    lastTypePing.current = now
    fetch('/api/admin-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: selected.visitorId, action: 'type' }),
    }).catch(() => {})
  }

  const online = sessions.filter((s) => s.online).length
  const sorted = [...sessions].sort((a, b) => Number(b.online) - Number(a.online) || String(b.lastSeenAt || '').localeCompare(String(a.lastSeenAt || '')))

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0b1220', color: '#e2e8f0' }}>
      {/* Top bar */}
      <header style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.7rem 1.2rem', background: '#111c30', borderBottom: '1px solid #1e293b', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#052e16' }}>G</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.1 }}>Live Chats</div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>GPS Lane support console</div>
          </div>
        </div>

        {stats && (
          <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem', flexWrap: 'wrap' }}>
            {[
              { v: stats.online, l: 'online', c: '#34d399' },
              { v: stats.today, l: 'today', c: '#60a5fa' },
              { v: stats.agentMode, l: 'agent mode', c: '#fbbf24' },
              { v: stats.total, l: 'total', c: '#cbd5e1' },
            ].map((s) => (
              <div key={s.l} style={{ background: '#1e293b', borderRadius: '8px', padding: '0.3rem 0.7rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                <span style={{ color: s.c, fontWeight: 700 }}>{s.v}</span> {s.l}
              </div>
            ))}
          </div>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{agentName}</span>
          {!soundOn ? (
            <button onClick={enableSound} style={btnStyle('#b45309', '#fef3c7')}>🔔 Enable sound</button>
          ) : (
            <span style={{ ...btnStyle('#065f46', '#d1fae5'), cursor: 'default' }}>🔔 Sound on</span>
          )}
          {!notifyOn ? (
            <button onClick={enableNotify} style={btnStyle('#334155', '#e2e8f0')}>🖥️ Alerts</button>
          ) : (
            <span style={{ ...btnStyle('#065f46', '#d1fae5'), cursor: 'default' }}>🖥️ Alerts on</span>
          )}
          <button onClick={load} style={btnStyle('#334155', '#e2e8f0')}>↻</button>
          <a href="/admin" style={{ ...btnStyle('#334155', '#e2e8f0'), textDecoration: 'none' }}>Admin</a>
        </div>
      </header>

      {error && <div style={{ background: '#7f1d1d', color: '#fecaca', padding: '0.5rem 1.2rem', fontSize: '0.85rem' }}>{error}</div>}

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Sidebar */}
        <aside style={{ width: '300px', flexShrink: 0, borderRight: '1px solid #1e293b', overflowY: 'auto', background: '#0f172a' }}>
          {sorted.length === 0 && <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>No chat sessions yet</div>}
          {sorted.map((s) => {
            const active = selected?.visitorId === s.visitorId
            return (
              <button
                key={s.visitorId}
                onClick={() => selectSession(s)}
                style={{
                  display: 'block', width: '100%', textAlign: 'left', padding: '0.8rem 1rem',
                  background: active ? '#1e3a5f' : 'transparent', border: 'none', borderBottom: '1px solid #1e293b',
                  cursor: 'pointer', color: '#e2e8f0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.fullName || 'Anonymous'}</span>
                    {(unread[s.visitorId] || 0) > 0 && (
                      <span style={{ background: '#ef4444', color: '#fff', borderRadius: '999px', padding: '0 0.4rem', fontSize: '0.65rem', fontWeight: 700, flexShrink: 0 }}>{unread[s.visitorId]}</span>
                    )}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    {s.typing && <span style={{ fontSize: '0.62rem', fontStyle: 'italic', color: '#34d399' }}>typing…</span>}
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: s.online ? '#34d399' : '#475569', display: 'inline-block' }} />
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.typing ? 'typing a message…' : (s.lastMessage || 'No messages yet')}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.25rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {s.phone && <span>{s.phone}</span>}
                  {s.deviceModel && <span>· {s.deviceModel}</span>}
                  {s.agentMode && <span style={{ color: '#60a5fa' }}>· agent</span>}
                  {s.tags && <span style={{ color: '#fbbf24' }}>· {s.tags}</span>}
                </div>
              </button>
            )
          })}
        </aside>

        {/* Main chat pane */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: '#0b1220' }}>
          {!selected ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '0.95rem' }}>
              Select a conversation to start chatting
            </div>
          ) : (
            <>
              {/* Visitor header */}
              <div style={{ padding: '0.9rem 1.2rem', borderBottom: '1px solid #1e293b', background: '#111c30', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1rem', flexShrink: 0 }}>
                    {(selected.fullName || '?').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {selected.fullName || 'Anonymous'}
                      <span style={{ fontSize: '0.68rem', fontWeight: 600, padding: '0.15rem 0.55rem', borderRadius: '999px', background: selected.online ? '#064e3b' : '#1e293b', color: selected.online ? '#34d399' : '#94a3b8' }}>
                        {selected.online ? '● Online' : '○ Offline'}
                      </span>
                      {selected.agentMode && <span style={{ fontSize: '0.68rem', padding: '0.15rem 0.55rem', borderRadius: '999px', background: '#1e3a5f', color: '#93c5fd' }}>Agent mode</span>}
                      {selected.typing && <span style={{ fontSize: '0.72rem', fontStyle: 'italic', color: '#34d399' }}>typing…</span>}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.15rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      {selected.phone && <span>📞 {selected.phone}</span>}
                      {selected.deviceModel && <span>📱 {selected.deviceModel}</span>}
                      {selected.requestNumber && <span>🎫 {selected.requestNumber}</span>}
                      {(selected.city || selected.region || selected.countryName) && <span>📍 {[selected.city, selected.region, selected.countryName].filter(Boolean).join(', ')}</span>}
                      {selected.ip && <span>🌐 {selected.ip}</span>}
                      {selected.os && <span>💻 {selected.os}{selected.browser ? ` · ${selected.browser}` : ''}</span>}
                      {selected.page && <span>🔗 {selected.page}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => setShowMeta((v) => !v)}
                    style={{ ...btnStyle('#1e293b', '#94a3b8'), marginLeft: 'auto' }}
                  >
                    {showMeta ? 'Hide notes' : 'Notes & tags'}
                  </button>
                </div>

                {showMeta && (
                  <div style={{ marginTop: '0.7rem', background: '#1c1408', border: '1px solid #78350f', borderRadius: '10px', padding: '0.7rem' }}>
                    <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#fbbf24', marginBottom: '0.4rem' }}>Internal notes — visitor never sees</div>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      onBlur={() => saveMeta('note', notes)}
                      placeholder="e.g. Called at 3pm, no answer — retry tomorrow"
                      rows={2}
                      style={{ width: '100%', background: '#0b1220', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0', padding: '0.5rem 0.7rem', fontSize: '0.8rem', resize: 'vertical', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', alignItems: 'center' }}>
                      <input
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        onBlur={() => saveMeta('tags', tags)}
                        placeholder="tags: hot-lead, callback, spam…"
                        style={{ flex: 1, background: '#0b1220', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0', padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                      />
                      {savingMeta && <span style={{ fontSize: '0.7rem', color: '#64748b' }}>saving…</span>}
                    </div>
                    {selected.tags && (
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                        {selected.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                          <span key={t} style={{ background: '#292524', color: '#fbbf24', borderRadius: '999px', padding: '0.1rem 0.55rem', fontSize: '0.68rem', fontWeight: 600 }}>{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Messages */}
              <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {(selected.messages || []).length === 0 && <div style={{ textAlign: 'center', color: '#475569', fontSize: '0.85rem', marginTop: '2rem' }}>No messages yet — waiting for the visitor</div>}
                {(selected.messages || []).map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: m.sender === 'visitor' ? 'flex-start' : 'flex-end' }}>
                    <div style={{ maxWidth: '70%', display: 'flex', flexDirection: 'column', alignItems: m.sender === 'visitor' ? 'flex-start' : 'flex-end' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', marginBottom: '0.15rem' }}>{SENDER_LABEL[m.sender] || m.sender}</div>
                      <div className="rounded-2xl px-3.5 py-2 text-sm" style={{ background: SENDER_STYLE[m.sender] || '#334155', color: '#fff', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                        {m.content}
                      </div>
                      <div style={{ fontSize: '0.65rem', marginTop: '0.15rem', display: 'flex', gap: '0.3rem', alignItems: 'center', justifyContent: m.sender === 'visitor' ? 'flex-start' : 'flex-end' }}>
                        <span style={{ color: '#475569' }}>{fmtTime(m.at)}</span>
                        {m.sender !== 'visitor' && (
                          <span style={{
                            fontWeight: 700, fontSize: '0.7rem',
                            color: m.status === 'seen' ? '#34d399' : m.status === 'delivered' ? '#94a3b8' : '#475569',
                          }} title={m.status === 'seen' ? 'Seen by visitor' : m.status === 'delivered' ? 'Delivered to visitor' : 'Sent'}>
                            {m.status === 'seen' ? '✓✓ Seen' : m.status === 'delivered' ? '✓✓' : '✓ Sent'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Composer */}
              <div style={{ borderTop: '1px solid #1e293b', background: '#111c30', flexShrink: 0 }}>
                {canned.length > 0 && (
                  <div style={{ padding: '0.5rem 1rem 0' }}>
                    <select
                      value=""
                      onChange={(e) => { const c = canned[Number(e.target.value)]; if (c) setReply(c.text) }}
                      style={{ width: '100%', background: '#0b1220', border: '1px solid #334155', borderRadius: '8px', color: '#94a3b8', padding: '0.4rem 0.6rem', fontSize: '0.78rem' }}
                    >
                      <option value="">⚡ Insert canned reply…</option>
                      {canned.map((c, i) => <option key={i} value={i}>{c.label}</option>)}
                    </select>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.6rem', padding: '0.7rem 1rem' }}>
                  <input
                    value={reply}
                    onChange={(e) => { setReply(e.target.value); if (e.target.value) pingAgentTyping() }}
                    onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                    placeholder={selected.agentMode ? 'Reply as agent…' : 'Reply — switches to agent mode (Linda pauses)'}
                    style={{ flex: 1, background: '#0b1220', border: '1px solid #334155', borderRadius: '10px', color: '#e2e8f0', padding: '0.65rem 0.9rem', fontSize: '0.9rem', outline: 'none' }}
                  />
                  <button
                    onClick={sendReply}
                    disabled={sending || !reply.trim()}
                    style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '10px', padding: '0.65rem 1.4rem', fontWeight: 600, fontSize: '0.88rem', cursor: sending || !reply.trim() ? 'default' : 'pointer', opacity: sending || !reply.trim() ? 0.5 : 1 }}
                  >
                    Send
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Popup toasts — bottom-right, click to jump to the conversation */}
      <div style={{ position: 'fixed', bottom: '1rem', right: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', zIndex: 50, maxWidth: '340px' }}>
        {toasts.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              const s = sessions.find((x) => x.visitorId === t.visitorId)
              if (s) selectSession(s)
              setToasts((x) => x.filter((y) => y.id !== t.id))
            }}
            style={{
              background: '#1e293b', border: '1px solid #334155', borderLeft: '3px solid #22c55e',
              borderRadius: '10px', padding: '0.7rem 0.9rem', textAlign: 'left', cursor: 'pointer',
              color: '#e2e8f0', boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{t.title}</div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.2rem' }}>{t.body}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function btnStyle(bg: string, color: string): React.CSSProperties {
  return {
    background: bg, color, border: 'none', borderRadius: '8px',
    padding: '0.35rem 0.75rem', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
  }
}
