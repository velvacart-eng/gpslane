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

  const res = await payload.find({
    collection: COLLECTION,
    sort: '-lastSeenAt',
    limit: 100,
    depth: 0,
  })
  const now = Date.now()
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
    lastSeenAt: d.lastSeenAt,
    online: d.lastSeenAt ? now - new Date(d.lastSeenAt).getTime() < 45000 : false,
    typing: d.typingAt ? now - new Date(d.typingAt).getTime() < 8000 : false,
    messageCount: Array.isArray(d.messages) ? d.messages.length : 0,
    lastMessage: Array.isArray(d.messages) && d.messages.length ? d.messages[d.messages.length - 1]?.content?.slice(0, 80) : '',
    messages: d.messages,
  }))
  return NextResponse.json({ sessions })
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
  const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 2000) : ''
  if (!visitorId || !content) return NextResponse.json({ error: 'bad_request' }, { status: 400 })

  const found = await payload.find({
    collection: COLLECTION,
    where: { visitorId: { equals: visitorId } },
    limit: 1,
    depth: 0,
  })
  const session = found.docs[0] as any
  if (!session) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const messages = [...(session.messages || []), { sender: 'admin', content, at: new Date().toISOString() }]
  await payload.update({
    collection: COLLECTION,
    id: session.id,
    data: { messages: messages.slice(-100), agentMode: true },
  })
  return NextResponse.json({ ok: true })
}
