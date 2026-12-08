import { NextRequest, NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/storefront'
import { geoLookup, parseUserAgent } from '@/lib/visitor-meta'

const COLLECTION = 'chat-sessions'

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : ''
}

async function findSession(payload: any, visitorId: string) {
  const res = await payload.find({
    collection: COLLECTION,
    where: { visitorId: { equals: visitorId } },
    limit: 1,
    depth: 0,
  })
  return res.docs[0] as any
}

export async function POST(req: NextRequest) {
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const visitorId = clean(body?.visitorId, 64)
  const op = clean(body?.op, 10)
  if (!visitorId || !op) return NextResponse.json({ error: 'bad_request' }, { status: 400 })

  const payload = await getPayloadClient()
  const existing = await findSession(payload, visitorId)

  // ---- POLL: heartbeat + fetch agent messages ----
  if (op === 'poll') {
    if (!existing) return NextResponse.json({ ok: true, agentMode: false, adminMessages: [] })
    const typing = existing.typingAt ? Date.now() - new Date(existing.typingAt).getTime() < 8000 : false
    const agentTyping = existing.agentTypingAt ? Date.now() - new Date(existing.agentTypingAt).getTime() < 8000 : false
    await payload.update({
      collection: COLLECTION,
      id: existing.id,
      data: { lastSeenAt: new Date().toISOString() },
    })
    const adminMessages = (existing.messages || [])
      .filter((m: any) => m?.sender === 'admin')
      .map((m: any) => ({ content: m.content, at: m.at }))
    return NextResponse.json({ ok: true, agentMode: Boolean(existing.agentMode), typing, agentTyping, adminMessages })
  }

  // ---- ATYPE: agent is typing (called from /chat-admin) ----
  if (op === 'atype') {
    if (existing) {
      await payload.update({
        collection: COLLECTION,
        id: existing.id,
        data: { agentTypingAt: new Date().toISOString() },
      })
    }
    return NextResponse.json({ ok: true })
  }

  // ---- END: visitor left — close session, attach transcript to the map-update request ----
  if (op === 'end') {
    if (existing && existing.status !== 'ended') {
      const transcript = (existing.messages || [])
        .map((m: any) => `${m.sender === 'visitor' ? 'Visitor' : m.sender === 'admin' ? 'Agent' : 'Linda'}: ${m.content}`)
        .join('\n')
        .slice(0, 8000)
      await payload.update({
        collection: COLLECTION,
        id: existing.id,
        data: { status: 'ended', lastSeenAt: new Date().toISOString() },
      })
      // Link transcript onto the matching map-update request so leads keep full context
      const reqNum = clean(existing.requestNumber || body?.caseId, 30)
      if (reqNum && transcript) {
        try {
          const reqs = await payload.find({
            collection: 'map-update-requests',
            where: { requestNumber: { equals: reqNum } },
            limit: 1,
            depth: 0,
          })
          const reqDoc: any = reqs.docs[0]
          if (reqDoc) {
            const stamp = `\n\n--- Chat transcript (${new Date().toISOString().slice(0, 10)}) ---\n${transcript}`
            await payload.update({
              collection: 'map-update-requests',
              id: reqDoc.id,
              data: { notes: ((reqDoc.notes as string) || '') + stamp },
            })
          }
        } catch { /* linking best-effort */ }
      }
    }
    return NextResponse.json({ ok: true })
  }

  // ---- TYPE: visitor is typing (throttled client-side) ----
  if (op === 'type') {
    if (existing) {
      await payload.update({
        collection: COLLECTION,
        id: existing.id,
        data: { typingAt: new Date().toISOString() },
      })
    }
    return NextResponse.json({ ok: true })
  }

  // ---- INIT: create/update visitor meta once ----
  if (op === 'init') {
    const lead = body?.lead && typeof body.lead === 'object' ? body.lead : {}
    const ua = req.headers.get('user-agent') || ''
    const { deviceType, os, browser } = parseUserAgent(ua)
    const ip = (req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '').split(',')[0].trim()
    const geo = await geoLookup(ip)
    const page = clean(body?.page, 300) || '/'

    const data: any = {
      fullName: clean(lead.fullName, 80),
      phone: clean(lead.phone, 30),
      deviceModel: clean(lead.deviceModel, 80),
      country: clean(lead.country, 60),
      requestNumber: clean(body?.caseId, 30) || clean(lead.requestNumber, 30),
      ip: geo.ip || ip,
      city: geo.city || '',
      region: geo.region || '',
      countryName: geo.countryName || '',
      deviceType: clean(body?.deviceType, 10) || deviceType,
      os,
      browser,
      page,
      status: 'active',
      lastSeenAt: new Date().toISOString(),
    }

    if (existing) {
      await payload.update({ collection: COLLECTION, id: existing.id, data })
    } else {
      await payload.create({ collection: COLLECTION, data: { ...data, visitorId, messages: [] } })
    }
    return NextResponse.json({ ok: true })
  }

  // ---- ACK: visitor client confirms rendered outbound messages ----
  // delivered/seens are COUNTS of non-visitor (linda+admin) messages —
  // the transcript is append-only so prefix-marking is safe.
  if (op === 'ack') {
    if (!existing) return NextResponse.json({ ok: true })
    const delivered = Math.max(0, Math.min(500, parseInt(String(body?.delivered ?? 0), 10) || 0))
    const seen = Math.max(0, Math.min(delivered, parseInt(String(body?.seen ?? 0), 10) || 0))
    const RANK: Record<string, number> = { sent: 0, delivered: 1, seen: 2 }
    let s = seen
    let dOnly = delivered - seen
    const msgs = (existing.messages || []).map((m: any) => {
      if (m?.sender === 'visitor') return m
      let computed = 'sent'
      if (s > 0) { computed = 'seen'; s-- }
      else if (dOnly > 0) { computed = 'delivered'; dOnly-- }
      const cur = m?.status || 'sent'
      return RANK[computed] > RANK[cur] ? { ...m, status: computed } : m
    })
    await payload.update({ collection: COLLECTION, id: existing.id, data: { messages: msgs } })
    return NextResponse.json({ ok: true })
  }

  // ---- MSG: append new transcript messages ----
  if (op === 'msg') {
    const incoming = Array.isArray(body?.messages) ? body.messages : []
    const mapped = incoming
      .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant' || m?.role === 'admin') && typeof m?.content === 'string')
      .slice(-10)
      .map((m: any) => ({
        sender: m.role === 'user' ? 'visitor' : m.role === 'admin' ? 'admin' : 'linda',
        content: String(m.content).slice(0, 2000),
        at: new Date().toISOString(),
        status: m.role === 'user' ? 'seen' : 'sent',
      }))
    if (!mapped.length) return NextResponse.json({ ok: true })
    const hasVisitorMsg = mapped.some((m: any) => m.sender === 'visitor')

    const current = existing?.messages || []
    // Append only messages not already stored (dedupe by content tail)
    const fresh = mapped.filter((nm: any) => !current.some((cm: any) => cm.content === nm.content))
    if (existing) {
      // A visitor message proves they're watching — upgrade all prior outbound to 'seen'
      const upgraded = hasVisitorMsg
        ? current.map((cm: any) => (cm.sender !== 'visitor' && (cm.status || 'sent') !== 'seen' ? { ...cm, status: 'seen' } : cm))
        : current
      await payload.update({
        collection: COLLECTION,
        id: existing.id,
        data: {
          messages: [...upgraded, ...fresh].slice(-100),
          lastSeenAt: new Date().toISOString(),
        },
      })
    } else {
      const ua = req.headers.get('user-agent') || ''
      const { deviceType, os, browser } = parseUserAgent(ua)
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
      const geo = await geoLookup(ip)
      const lead = body?.lead && typeof body.lead === 'object' ? body.lead : {}
      await payload.create({
        collection: COLLECTION,
        data: {
          visitorId,
          fullName: clean(lead.fullName, 80),
          phone: clean(lead.phone, 30),
          deviceModel: clean(lead.deviceModel, 80),
          requestNumber: clean(body?.caseId, 30),
          ip: geo.ip || ip,
          city: geo.city || '',
          region: geo.region || '',
          countryName: geo.countryName || '',
          deviceType,
          os,
          browser,
          page: clean(body?.page, 300) || '/',
          status: 'active',
          lastSeenAt: new Date().toISOString(),
          messages: mapped.slice(-100),
        },
      })
    }
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'bad_op' }, { status: 400 })
}
