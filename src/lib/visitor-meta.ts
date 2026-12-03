/** Parse user-agent into deviceType / os / browser. */
export function parseUserAgent(ua: string): { deviceType: string; os: string; browser: string } {
  const s = ua || ''
  const deviceType = /iPad|Tablet/i.test(s) ? 'tablet' : /Mobile|Android|iPhone|iPod/i.test(s) ? 'mobile' : 'desktop'

  let os = 'Unknown'
  if (/Windows NT/i.test(s)) os = 'Windows'
  else if (/Mac OS X|Macintosh/i.test(s)) os = 'macOS'
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS'
  else if (/Android/i.test(s)) os = 'Android'
  else if (/Linux/i.test(s)) os = 'Linux'
  else if (/CrOS/i.test(s)) os = 'ChromeOS'

  let browser = 'Unknown'
  if (/Edg\//i.test(s)) browser = 'Edge'
  else if (/OPR\/|Opera/i.test(s)) browser = 'Opera'
  else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = 'Chrome'
  else if (/Firefox\//i.test(s)) browser = 'Firefox'
  else if (/Safari\//i.test(s) && /Version\//i.test(s)) browser = 'Safari'

  return { deviceType, os, browser }
}

export type GeoResult = { ip: string; city?: string; region?: string; countryName?: string; countryCode?: string }

/** Resolve IP → city/region/country via ip-api.com (free, server-side only). */
export async function geoLookup(ip: string): Promise<GeoResult> {
  const cleanIp = (ip || '').split(',')[0].trim()
  const base: GeoResult = { ip: cleanIp }
  if (!cleanIp || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|::1|localhost)/.test(cleanIp)) return base
  try {
    const res = await fetch(`http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,country,countryCode,regionName,city,query`, {
      signal: AbortSignal.timeout(4000),
    })
    const d: any = await res.json()
    if (d?.status === 'success') {
      return {
        ip: cleanIp,
        city: d.city || undefined,
        region: d.regionName || undefined,
        countryName: d.country || undefined,
        countryCode: d.countryCode || undefined,
      }
    }
  } catch { /* geo is best-effort */ }
  return base
}
