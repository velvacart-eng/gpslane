import { NextRequest, NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/storefront'

const COLLECTION = 'chat-sessions'

async function requireStaff(req: NextRequest) {
  const payload = await getPayloadClient()
  const auth: any = await payload.auth({ headers: req.headers }).catch(() => null)
  const user = auth?.user
  if (!user) return { payload, user: null }
  return { payload, user }
}

export async function GET(req: NextRequest) {
  const { payload, user } = await requireStaff(req)
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const [res, cannedGlobal, total, today] = await Promise.all([
    payload.find({ collection: COLLECTION, sort: '-lastSeenAt', limit: 100, depth: 0 }),
    payload.findGlobal({ slug: 'chat-settings' }).catch(() => null),
    payload.count({ collection: COLLECTION }).catch(() => ({ totalDocs: 0 })),
    payload.count({
      collection: COLLECTION,
      where: { createdAt: { greater_than_equal: new Date(new Date().setHours(0, 0, 0, 0)).toISOString() } },
    }).catch(() => ({ totalDocs: 0 })),
  ])

  const now = Date.now()
  const dayStart = new Date(new Date().setHours(0, 0, 0, 0)).getTime()
  const sessions = res.docs.map((d: any) => ({
    id: d.id,
    visitorId: d.visitorId,
    fullName: d.fullName,
    phone: d.phone,
    deviceModel: d.deviceModel,
    requestNumber: d.requestNumber,
    ip: d.ip,
    city: d.city,
    region: d.region,
    countryName: d.countryName,
    deviceType: d.deviceType,
    os: d.os,
    browser: d.browser,
    page: d.page,
    status: d.status,
    agentMode: d.agentMode,
    internalNotes: d.internalNotes,
    tags: d.tags,
    lastSeenAt: d.lastSeenAt,
    online: d.lastSeenAt ? now - new Date(d.lastSeenAt).getTime() < 45000 : false,
    typing: d.typingAt ? now - new Date(d.typingAt).getTime() < 8000 : false,
    today: d.createdAt ? new Date(d.createdAt).getTime() >= dayStart : false,
    messageCount: Array.isArray(d.messages) ? d.messages.length : 0,
    lastMessage: Array.isArray(d.messages) && d.messages.length ? d.messages[d.messages.length - 1]?.content?.slice(0, 80) : '',
    messages: d.messages,
  }))

  const canned = ((cannedGlobal as any)?.cannedResponses || []).map((c: any) => ({ label: c.label, text: c.text }))

  return NextResponse.json({
    sessions,
    canned,
    stats: {
      total: total.totalDocs,
      today: today.totalDocs,
      online: sessions.filter((s) => s.online).length,
      agentMode: sessions.filter((s) => s.agentMode).length,
    },
  })
}

export async function POST(req: NextRequest) {
  const { payload, user } = await requireStaff(req)
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const visitorId = typeof body?.visitorId === 'string' ? body.visitorId.slice(0, 64) : ''
  if (!visitorId) return NextResponse.json({ error: 'bad_request' }, { status: 400 })

  const found = await payload.find({
    collection: COLLECTION,
    where: { visitorId: { equals: visitorId } },
    limit: 1,
    depth: 0,
  })
  const session = found.docs[0] as any
  if (!session) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const action = typeof body?.action === 'string' ? body.action : 'message'

  // Agent typing ping (drives "support is typing" on the visitor side)
  if (action === 'type') {
    await payload.update({ collection: COLLECTION, id: session.id, data: { agentTypingAt: new Date().toISOString() } })
    return NextResponse.json({ ok: true })
  }

  // Internal note (private — never sent to visitor)
  if (action === 'note') {
    const note = typeof body?.note === 'string' ? body.note.slice(0, 4000) : ''
    await payload.update({ collection: COLLECTION, id: session.id, data: { internalNotes: note } })
    return NextResponse.json({ ok: true })
  }

  // Tags
  if (action === 'tags') {
    const tags = typeof body?.tags === 'string' ? body.tags.slice(0, 300) : ''
    await payload.update({ collection: COLLECTION, id: session.id, data: { tags } })
    return NextResponse.json({ ok: true })
  }

  // Agent message (default action)
  const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 2000) : ''
  if (!content) return NextResponse.json({ error: 'bad_request' }, { status: 400 })

  const messages = [...(session.messages || []), { sender: 'admin', content, at: new Date().toISOString(), status: 'sent' }]
  await payload.update({
    collection: COLLECTION,
    id: session.id,
    data: { messages: messages.slice(-100), agentMode: true },
  })
  return NextResponse.json({ ok: true })
}
