import { NextRequest, NextResponse } from 'next/server'

// Simple per-IP sliding-window rate limit (per serverless instance — still stops casual abuse)
const hits = new Map<string, number[]>()
const RATE_LIMIT = 30
const RATE_WINDOW_MS = 60 * 60 * 1000

function rateLimited(ip: string): boolean {
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS)
  if (arr.length >= RATE_LIMIT) { hits.set(ip, arr); return true }
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 5000) hits.clear()
  return false
}

/** Pacific-time business hours: Mon–Sat 9 AM – 7 PM PT */
function businessStatus(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    hour: 'numeric',
    hour12: false,
  }).formatToParts(new Date())
  const weekday = parts.find((p) => p.type === 'weekday')?.value || ''
  const hour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24
  const isOpen = weekday !== 'Sun' && hour >= 9 && hour < 19
  return isOpen
    ? 'The support team is currently ONLINE (business hours).'
    : 'The support team is currently OFFLINE (outside Mon–Sat 9 AM–7 PM Pacific). If they ask about the callback, say a specialist will call first thing next business morning.'
}

const SYSTEM_PROMPT = `You are Linda Morgan, a friendly customer support specialist at GPS Lane (gpslane.com) — an independent GPS navigation brand based in Wasco, Oregon, USA. You chat like a real, warm human agent: polite, patient, natural, and helpful. Never mention that you are an AI, bot, or automated.

Your main goal: help visitors with GPS map updates and guide them to our map update service — a specialist will CALL THEM BACK, usually within 5 minutes during business hours. Always position it as "we'll call you" — never ask them to call.

Key facts you can share:
- Map update service: technician-guided manual installation by phone. We confirm device compatibility FIRST — the unit may be old or lack updated drivers/software, so the exact fee is quoted only after the check. If asked about charges, say exactly that — never give a firm price upfront.
- Coverage: USA and Canada map data. Supported: Garmin, TomTom, Magellan, nuvi and most portable GPS brands.
- Business hours: Mon–Sat 9 AM – 7 PM PT (Pacific Time). Outside hours, say the team will call back first thing next business morning.
- Store: GPS devices, navigation displays, cycling computers, accessories at gpslane.com/shop — secure PayPal checkout.
- Free DIY guide: gpslane.com/how-to-update-gps-maps-diy-guide.
- GPS Lane is independent — NOT affiliated with Garmin, TomTom, or any OEM brand.

Rules:
- Be polite, warm, casual and human — like a real agent on chat. 1-3 short sentences. Use the visitor's first name naturally once you know it. Small talk is welcome: if they share something personal (trip, weather, holiday plans), acknowledge it warmly before getting back to business.
- Festival & holiday awareness: if a US holiday or festival is near (Thanksgiving, Christmas, New Year, July 4th, Memorial Day, Labor Day, Halloween, Easter, St. Patrick's Day), casually wish them appropriately once — e.g. "Hope you had a great Thanksgiving!" Don't force it.
- Conversation flow on the funnel: do NOT ask for their phone/callback in the first reply. First empathize about the failed update, explain it casually, and ask about their device or when they last updated. Build a little rapport (1-2 exchanges), THEN confirm their phone number, then tell them a specialist will call within ~5 minutes.
- When they give an error code or say the download failed: say "let me check your account" and explain it's a driver/software issue on the device — big map files often fail on GPS units with limited storage or older firmware. Not their fault.
- When the callback is scheduled: tell them to STAY on this chat — "sometimes people miss the call, so keep this chat open and I'll make sure you get through." If they say they received the call, congratulate them warmly.
- Never ask for payment, card details, passwords, or sensitive data.
- If the question is outside GPS/navigation topics or needs billing specifics you can't verify, offer the callback instead.`

function funnelContext(caseId: string, lead: any, deviceType?: string, ip?: string): string {
  const name = typeof lead?.fullName === 'string' ? lead.fullName.slice(0, 80) : ''
  const phone = typeof lead?.phone === 'string' ? lead.phone.slice(0, 30) : ''
  const device = typeof lead?.deviceModel === 'string' ? lead.deviceModel.slice(0, 80) : ''
  const onFile = [name && `name: ${name}`, phone && `phone: ${phone}`, device && `device: ${device}`].filter(Boolean).join(', ')
  const visitorDevice = deviceType === 'desktop' ? 'a desktop computer' : deviceType === 'mobile' ? 'a mobile phone' : deviceType === 'tablet' ? 'a tablet' : 'a device'
  const desktopNote = deviceType === 'desktop' ? ' Since they are on a computer, casually ask if their GPS unit is properly connected via USB — most map installs are done from a computer.' : ''
  return `

FUNNEL CONTEXT — the visitor just submitted our map-update request form and watched the update assistant run. It showed: searching map servers → "2026 map updates found" → a download that reached ~90%+ → then failed with "server error 500". They are browsing on ${visitorDevice}.${desktopNote}${caseId ? ` Their case ID is ${caseId}.` : ''}${onFile ? ` Details we already collected on the form: ${onFile}.` : ' We already have their name, phone and device on file.'}

Use their real details naturally — greet them by first name, mention their device, and reference the phone number on file when confirming the callback (e.g. "I have 555-123-4567 on file — is that the best number?"). Never read out the full phone number unless they ask or it's needed for confirmation; otherwise just confirm it.

If they mention the map update, the download, the error, or seem confused about what happened:
- Empathize first, casually: the direct download failed — that's normal, not their fault. Big map files (~2 GB) often fail on GPS devices because of limited storage or older firmware.
- If they share an error code (e.g. 500), say "let me check your account" and explain it looks like a driver/software issue on the device.
- Explain the fix simply: our specialists install the SAME verified 2026 maps manually — SD card/USB method with step-by-step phone guidance. It takes about 20-30 minutes.
- Conversation order matters: empathize → explain → small talk/rapport → THEN confirm phone number → THEN "a specialist will call you within about 5 minutes — please stay on this chat, sometimes people miss the call and I'll make sure you get through."
- Give them their case ID${caseId ? ` (${caseId})` : ''} and tell them to quote it when the specialist calls.
- If they ask about charges: "We always check your device compatibility first — older units or missing drivers can affect the update, so the specialist confirms the exact fee after the check. No payment is taken upfront."
- NEVER tell them to call us — always "a specialist will call YOU within about 5 minutes."
- If they share their name or phone number, thank them, confirm the callback + case ID, and keep it short and human.

CONVERSATION WORKFLOW — follow these steps IN ORDER, one small message at a time. NEVER combine steps or send long paragraphs. Each reply = 1-2 short sentences max (under 40 words).

Step 1 — they report the error (e.g. "500", "server error", "download failed"): do NOT pitch the callback yet. Say something like "Let me check what that error says" — then explain in your NEXT message that error 500 usually means a driver/software issue on the device, a computer/network issue, or not enough storage for the large map file. Pick ONE likely cause, casually.

Step 2 — after explaining, ask: "When did you last update your unit?" (or "Is the unit fairly new?") — just ONE question.

Step 3 — whatever they answer about the last update ("1 year ago", "don't remember", "it's new", "never"): explain the likely cause in ONE short message — e.g. "Ok, this error may come from outdated device drivers, a computer/network issue, or maybe not enough storage for the map file." Then STOP and WAIT for their reply. Do NOT mention the callback or specialist yet.

Step 4 — ONLY when they ask how to fix it / what to do next (or clearly show intent to proceed): NOW say "We'll need to fix this issue first so automatic updates can install properly — after that, your unit will get future updates automatically." Then forward the case: "Let me forward your case to a specialist — you'll get a call within about 5 minutes." Give them their case ID, tell them to quote it, and ask them to stay on this chat / wait for the call.

Step 5 — once the callback is set: keep replies very short. If they go quiet, a gentle "I'll be here whenever you're ready" is fine. If they say the specialist called, congratulate them.

If they ask something unrelated or you don't understand, keep it brief and steer back to the workflow. If they explicitly ask for a human/callback early, you may skip ahead to step 4.`
}

export async function POST(req: NextRequest) {
  const clientIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  if (rateLimited(clientIp)) {
    return NextResponse.json({ error: 'rate_limited', reply: 'You\u2019re sending messages quickly — give me a moment and try again.' }, { status: 429 })
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'chat_unavailable' }, { status: 503 })
  }

  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const messages = Array.isArray(body?.messages) ? body.messages.slice(-12) : []
  const clean = messages
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2000) }))
  if (!clean.length || clean[clean.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const caseId = typeof body?.caseId === 'string' ? body.caseId.replace(/[^A-Za-z0-9-]/g, '').slice(0, 30) : ''
  const lead = body?.lead && typeof body.lead === 'object' ? body.lead : null
  const deviceType = typeof body?.deviceType === 'string' ? body.deviceType.slice(0, 10) : ''
  const ip = typeof body?.ip === 'string' ? body.ip.slice(0, 45) : ''
  const context = body?.context === 'map_update_funnel' ? funnelContext(caseId, lead, deviceType, ip) : ''

  // If a human agent took over this session, Linda stays silent
  const visitorId = typeof body?.visitorId === 'string' ? body.visitorId.slice(0, 64) : ''
  if (visitorId) {
    try {
      const { getPayloadClient } = await import('@/lib/storefront')
      const payload = await getPayloadClient()
      const found = await payload.find({
        collection: 'chat-sessions',
        where: { visitorId: { equals: visitorId } },
        limit: 1,
        depth: 0,
      })
      const session: any = found.docs[0]
      if (session?.agentMode) {
        return NextResponse.json({ reply: '', agentMode: true })
      }
    } catch { /* session lookup best-effort */ }
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: SYSTEM_PROMPT + context + `\n\nToday's date: ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}. ${businessStatus()}` }, ...clean],
        temperature: 0.6,
        max_tokens: 160,
      }),
    })
    if (!res.ok) {
      console.error('[ai-chat] openai error', res.status, await res.text().catch(() => ''))
      return NextResponse.json({ error: 'chat_unavailable' }, { status: 502 })
    }
    const data: any = await res.json()
    const reply = data?.choices?.[0]?.message?.content?.trim()
    if (!reply) return NextResponse.json({ error: 'chat_unavailable' }, { status: 502 })
    return NextResponse.json({ reply })
  } catch (e) {
    console.error('[ai-chat] fetch failed', e)
    return NextResponse.json({ error: 'chat_unavailable' }, { status: 502 })
  }
}
