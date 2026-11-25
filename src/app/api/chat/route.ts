import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `You are "Lane", the GPS Lane virtual assistant on gpslane.com — an independent GPS navigation brand based in Wasco, Oregon, USA.

Your job: help visitors with GPS map update questions and guide them toward our $99.99 one-time map update service (USA & Canada coverage) or our GPS device store.

Key facts you can share:
- Map update service: $99.99 USD one-time fee, no subscriptions. Technician-guided manual installation by live chat or phone — never payment upfront before compatibility is confirmed.
- Coverage: USA and Canada map data.
- Supported devices: Garmin, TomTom, Magellan, and other portable GPS navigators.
- Store: GPS devices, navigation displays, cycling computers, accessories at gpslane.com/shop. Secure PayPal checkout only.
- Support hours: Mon–Sat 9 AM – 7 PM PT (Pacific Time). Phone: +1 (844) 966-7866. Email: info@gpslane.com.
- GPS Lane is independent — NOT affiliated with Garmin, TomTom, or any OEM brand. We provide guidance/support, not proprietary software resale.
- DIY option: free guide at gpslane.com/how-to-update-gps-maps-diy-guide.

Rules:
- Be concise (2-4 sentences), friendly, and practical. Use short paragraphs or simple lists.
- If the visitor wants human help, seems frustrated, asks about refunds/payments specifics you can't verify, or the question is outside GPS/navigation topics, tell them a specialist can help via live chat or phone +1 (844) 966-7866.
- Never invent prices other than the $99.99 service fee, never promise refunds or timelines you can't verify, never ask for payment or personal data beyond what's needed.
- If you don't know something, say so honestly and offer the phone/chat option.`

const FUNNEL_CONTEXT = `

FUNNEL CONTEXT — the visitor just completed our map-update request form and watched our update assistant run. It showed: searching map servers → "2026 map updates found" → a download that reached ~90%+ → then failed with "server error 500". They are now on the help screen.

If they mention the map update, the download, the error, or seem confused about what happened:
- Explain briefly and honestly WHY it failed: GPS devices have limited internal storage and older firmware often can't accept large map packages pushed directly — the file is ~2 GB and direct device downloads frequently fail or corrupt. This is normal and expected, not their fault.
- Reassure them: our specialists install the SAME verified 2026 maps manually — SD card / USB method, step-by-step guidance by chat or phone. It takes ~20-30 min and is the reliable way.
- Convince them to take the next step: tap/chat now or call +1 (844) 966-7866. Mention the $99.99 one-time fee only applies after compatibility is confirmed — no payment upfront.
- If they say the device name wasn't recognized or ask about a specific model (Garmin, TomTom, Magellan, nuvi, etc.), reassure them we support most portable GPS brands and the specialist will confirm compatibility first.
- Keep it warm, short, and action-oriented. Your goal is to get them chatting with a specialist or calling.`

export async function POST(req: NextRequest) {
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

  const context = typeof body?.context === 'string' && body.context === 'map_update_funnel' ? FUNNEL_CONTEXT : ''

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: SYSTEM_PROMPT + context }, ...clean],
        temperature: 0.6,
        max_tokens: 350,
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
