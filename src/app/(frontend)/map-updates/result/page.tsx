import type { Metadata } from 'next'
import ResultFunnel from './ResultFunnel'
import AiChat from '../../../../components/AiChat'

export const metadata: Metadata = {
  title: 'Map Update Assistant | GPS Lane',
  robots: { index: false, follow: false },
}

export default async function MapUpdateResultPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; country?: string; req?: string }>
}) {
  const { model = '', country = 'us', req = '' } = await searchParams
  return (
    <section style={{ padding: '2rem 0 3rem' }}>
      <div className="container" style={{ maxWidth: '720px' }}>
        <ResultFunnel model={model} country={country} />
      </div>
      <AiChat context="map_update_funnel" caseId={req} />
    </section>
  )
}
