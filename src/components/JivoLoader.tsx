'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

export default function JivoLoader() {
  const pathname = usePathname()
  const [load, setLoad] = useState(false)

  useEffect(() => {
    // AI-chat routes: landing page always, result page only when ?chat=ai
    if (pathname === '/map-updates/get-started') return
    if (pathname === '/map-updates/result') {
      const chat = new URLSearchParams(window.location.search).get('chat')
      if (chat === 'ai') return
    }
    setLoad(true)
  }, [pathname])

  if (!load) return null
  return <Script src="//code.jivosite.com/widget/89zATt2IcH" strategy="lazyOnload" />
}
