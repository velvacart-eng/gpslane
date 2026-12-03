import type { Metadata } from 'next'
import { headers } from 'next/headers'
import ResultFunnel from './ResultFunnel'
import AiChat from '../../../../components/AiChat'
import { getChatSettings } from '@/lib/storefront'

export const metadata: Metadata = {
  title: 'Map Update Assistant | GPS Lane',
  robots: { index: false, follow: false },
}

function detectDevice(ua: string): 'mobile' | 'tablet' | 'desktop' {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet'
  if (/mobi|android|iphone|ipod|windows phone|blackberry/i.test(ua)) return 'mobile'
  return 'desktop'
}

export default async function MapUpdateResultPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; country?: string; req?: string; chat?: string }>
}) {
  const { model = '', country = 'us', req = '', chat = 'jivo' } = await searchParams
  const h = await headers()
  const ua = h.get('user-agent') ?? ''
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim()
  const deviceType = detectDevice(ua)
  const chatProvider = chat === 'ai' ? 'ai' : 'jivo'
  const chatSettings = chatProvider === 'ai' ? await getChatSettings() : undefined
  return (
    <section style={{ padding: '2rem 0 3rem' }}>
      <div className="container" style={{ maxWidth: '720px' }}>
        <ResultFunnel model={model} country={country} chatProvider={chatProvider} deviceType={deviceType} />
      </div>
      {chatProvider === 'ai' && <AiChat context="map_update_funnel" caseId={req} deviceType={deviceType} ip={ip} settings={chatSettings} />}
    </section>
  )
}
