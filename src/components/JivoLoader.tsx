'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'

export default function JivoLoader() {
  const pathname = usePathname()
  // Landing page + funnel result run the AI chatbot A/B test — no JivoChat there
  if (pathname === '/map-updates/get-started' || pathname === '/map-updates/result') return null
  return <Script src="//code.jivosite.com/widget/89zATt2IcH" strategy="lazyOnload" />
}
