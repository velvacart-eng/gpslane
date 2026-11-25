import type { Metadata } from 'next'
import { getPublishedProducts } from '../../../../lib/storefront'
import ResultFunnel from './ResultFunnel'

export const metadata: Metadata = {
  title: 'Map Update Request Received | GPS Lane',
  robots: { index: false, follow: false },
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function findMatch(model: string, names: string[]): string | null {
  const m = norm(model)
  if (!m) return null
  const mTokens = m.split(' ').filter((t) => t.length > 2)
  let best: string | null = null
  let bestScore = 0
  for (const name of names) {
    const n = norm(name)
    if (!n) continue
    let score = 0
    for (const t of mTokens) if (n.includes(t)) score++
    // also reward if full model phrase appears in product name
    if (n.includes(m)) score += 3
    if (score > bestScore) { bestScore = score; best = name }
  }
  return bestScore >= 2 ? best : null
}

export default async function MapUpdateResultPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; country?: string; req?: string }>
}) {
  const { model = '', country = 'us', req = '' } = await searchParams
  let match: string | null = null
  try {
    const products = await getPublishedProducts()
    match = findMatch(model, products.map((p) => p.name))
  } catch {
    match = null
  }
  return (
    <section style={{ padding: '2rem 0 3rem' }}>
      <div className="container" style={{ maxWidth: '720px' }}>
        <ResultFunnel model={model} country={country} requestNumber={req} matchedProduct={match} />
      </div>
    </section>
  )
}
