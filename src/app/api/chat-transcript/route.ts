import { NextRequest, NextResponse } from 'next/server'
import { notifyOwner } from '@/lib/notify'

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : ''
}

export async function POST(req: NextRequest) {
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const msgs = Array.isArray(body?.messages) ? body.messages : []
  const transcript = msgs
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .slice(-30)
    .map((m: any) => `${m.role === 'user' ? 'VISITOR' : 'LINDA'}: ${String(m.content).slice(0, 1000)}`)
    .join('\n')

  // Only email real conversations — at least one visitor message
  if (!transcript || !msgs.some((m: any) => m?.role === 'user')) {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const lead = body?.lead && typeof body.lead === 'object' ? body.lead : {}
  const caseId = clean(body?.caseId, 30)
  const page = clean(body?.page, 200) || 'unknown page'
  const deviceType = clean(body?.deviceType, 10)
  const ip = clean(req.headers.get('x-forwarded-for'), 45)
  const name = clean(lead.fullName, 80) || 'Unknown'
  const phone = clean(lead.phone, 30)
  const device = clean(lead.deviceModel, 80)

  const subject = `Chat transcript — ${name}${caseId ? ` (${caseId})` : ''} — visitor left mid-chat`
  const text = [
    `A visitor ended the chat session. Transcript below:`,
    ``,
    `Name: ${name}`,
    phone ? `Phone: ${phone}` : null,
    device ? `Device: ${device}` : null,
    caseId ? `Case ID: ${caseId}` : null,
    `Page: ${page}`,
    `Device type: ${deviceType || 'unknown'}`,
    `IP: ${ip || 'unknown'}`,
    `Time: ${new Date().toISOString()}`,
    ``,
    `--- TRANSCRIPT ---`,
    transcript,
  ].filter((l) => l !== null).join('\n')

  await notifyOwner(subject, text)
  return NextResponse.json({ ok: true })
}
