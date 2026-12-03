'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type ChatMsg = { sender: 'visitor' | 'linda' | 'admin'; content: string; at?: string }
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

export default function LiveChats({ agentName }: { agentName: string }) {
  const [sessions, setSessions] = useState<Session[]>([])
  const [selected, setSelected] = useState<Session | null>(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const [notifyOn, setNotifyOn] = useState(false)
  const [unread, setUnread] = useState<Record<string, number>>({})
  const listRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const knownIds = useRef<Set<string>>(new Set())
  const msgCounts = useRef<Map<string, number>>(new Map())
  const readCounts = useRef<Map<string, number>>(new Map())
  const selectedRef = useRef<Session | null>(null)
  selectedRef.current = selected
  const soundOnRef = useRef(false)
  soundOnRef.current = soundOn

  const beep = () => {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      audioRef.current = audioRef.current || new AC()
      const ctx = audioRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g); g.connect(ctx.destination)
      o.frequency.setValueAtTime(880, ctx.currentTime)
      o.frequency.setValueAtTime(1175, ctx.currentTime + 0.12)
      g.gain.setValueAtTime(0.18, ctx.currentTime)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
      o.start(); o.stop(ctx.currentTime + 0.45)
    } catch { /* audio unavailable */ }
  }

  const enableSound = () => { setSoundOn(true); beep() }
  const enableNotify = async () => {
    try {
      const p = await Notification.requestPermission()
      setNotifyOn(p === 'granted')
    } catch { /* noop */ }
  }
  const desktopNotify = (title: string, body: string) => {
    if (notifyOn && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
      try { new Notification(title, { body, icon: '/icon.svg' }) } catch { /* noop */ }
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin-chat', { cache: 'no-store' })
      if (!res.ok) { setError(res.status === 401 ? 'Not authorized' : 'Load failed'); return }
      const data = await res.json()
      const list: Session[] = data.sessions || []
      setSessions(list)

      // Diff for alerts: new visitor or new visitor message
      const alerts: { kind: 'new' | 'msg'; name: string }[] = []
      for (const s of list) {
        const total = (s.messages || []).length
        const prevTotal = msgCounts.current.get(s.visitorId)
        const isNew = !knownIds.current.has(s.visitorId)
        if (isNew) alerts.push({ kind: 'new', name: s.fullName || 'A visitor' })
        else if (prevTotal !== undefined && total > prevTotal) {
          const last = s.messages?.[s.messages.length - 1]
          if (last?.sender === 'visitor') alerts.push({ kind: 'msg', name: s.fullName || 'A visitor' })
        }
        msgCounts.current.set(s.visitorId, total)
        knownIds.current.add(s.visitorId)
      }
      if (alerts.length && soundOnRef.current) beep()
      for (const a of alerts.slice(0, 3)) {
        desktopNotify('GPS Lane chat', a.kind === 'new' ? `${a.name} just opened the chat` : `${a.name} sent a new message`)
      }

      // Unread counts (visitor messages since last read)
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
        body: JSON.stringify({ visitorId: selected.visitorId, content: text }),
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
  }

  const online = sessions.filter((s) => s.online).length

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Chats</h1>
          <p className="text-sm text-slate-500">{online} visitor{online === 1 ? '' : 's'} online now · signed in as {agentName}</p>
        </div>
        <div className="flex items-center gap-2">
          {!soundOn ? (
            <button onClick={enableSound} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-100">🔔 Enable sound alerts</button>
          ) : (
            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">🔔 Sound on</span>
          )}
          {!notifyOn ? (
            <button onClick={enableNotify} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">🖥️ Desktop alerts</button>
          ) : (
            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">🖥️ Alerts on</span>
          )}
          <button onClick={load} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">Refresh</button>
        </div>
      </div>
      {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        {/* Session list */}
        <div className="space-y-2">
          {sessions.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">No chat sessions yet</div>}
          {sessions.map((s) => (
            <button
              key={s.visitorId}
              onClick={() => selectSession(s)}
              className={`w-full rounded-xl border p-3 text-left transition ${selected?.visitorId === s.visitorId ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  {s.fullName || 'Anonymous'}
                  {(unread[s.visitorId] || 0) > 0 && (
                    <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{unread[s.visitorId]}</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5">
                  {s.typing && <span className="text-[10px] font-medium italic text-emerald-600">typing…</span>}
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${s.online ? 'bg-emerald-500' : 'bg-slate-300'}`} title={s.online ? 'Online' : 'Offline'} />
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">{s.typing ? 'typing a message…' : (s.lastMessage || 'No messages yet')}</div>
              <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-slate-400">
                {s.phone && <span>{s.phone}</span>}
                {s.deviceModel && <span>· {s.deviceModel}</span>}
                {s.agentMode && <span className="font-medium text-blue-600">· agent mode</span>}
              </div>
            </button>
          ))}
        </div>

        {/* Thread + visitor details */}
        <div className="rounded-xl border border-slate-200 bg-white">
          {!selected ? (
            <div className="flex h-96 items-center justify-center text-sm text-slate-400">Select a conversation</div>
          ) : (
            <>
              {/* Visitor details header */}
              <div className="border-b border-slate-100 p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="font-bold text-slate-900">{selected.fullName || 'Anonymous'}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${selected.online ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{selected.online ? '● Online' : '○ Offline'}</span>
                  {selected.agentMode && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">Agent mode — Linda paused</span>}
                  {selected.typing && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium italic text-emerald-700">visitor is typing…</span>}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-600 md:grid-cols-3">
                  {selected.phone && <span>📞 {selected.phone}</span>}
                  {selected.deviceModel && <span>📱 {selected.deviceModel}</span>}
                  {selected.requestNumber && <span>🎫 {selected.requestNumber}</span>}
                  {(selected.city || selected.region || selected.countryName) && (
                    <span>📍 {[selected.city, selected.region, selected.countryName].filter(Boolean).join(', ')}</span>
                  )}
                  {selected.ip && <span>🌐 IP {selected.ip}</span>}
                  {selected.os && <span>💻 {selected.os}{selected.browser ? ` · ${selected.browser}` : ''}</span>}
                  {selected.deviceType && <span>🖥️ {selected.deviceType}</span>}
                  {selected.page && <span className="col-span-2 truncate md:col-span-3">🔗 {selected.page}</span>}
                </div>
              </div>

              {/* Messages */}
              <div ref={listRef} className="h-96 space-y-2 overflow-y-auto p-4">
                {(selected.messages || []).length === 0 && <div className="text-center text-sm text-slate-400">No messages yet</div>}
                {(selected.messages || []).map((m, i) => (
                  <div key={i} className={`flex ${m.sender === 'visitor' ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${SENDER_STYLE[m.sender] || 'bg-slate-200'}`}>
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">{SENDER_LABEL[m.sender] || m.sender}</div>
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reply box */}
              <div className="flex gap-2 border-t border-slate-100 p-3">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                  placeholder={selected.agentMode ? 'Reply as agent…' : 'Reply — this switches to agent mode (Linda pauses)'}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  onClick={sendReply}
                  disabled={sending || !reply.trim()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
