import { getPayloadClient } from '@/lib/storefront'

/** Daily: mark chat sessions inactive >24h as ended. Runs via Vercel Cron (Bearer CRON_SECRET). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('unauthorized', { status: 401 })
  }
  try {
    const payload = await getPayloadClient()
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const stale = await payload.find({
      collection: 'chat-sessions',
      where: {
        and: [
          { status: { equals: 'active' } },
          { lastSeenAt: { less_than: cutoff } },
        ],
      },
      limit: 200,
      depth: 0,
    })
    let ended = 0
    for (const s of stale.docs as any[]) {
      await payload.update({ collection: 'chat-sessions', id: s.id, data: { status: 'ended' } })
      ended++
    }
    return Response.json({ ok: true, ended })
  } catch (e: any) {
    return Response.json({ error: e?.message ?? 'error' }, { status: 500 })
  }
}
