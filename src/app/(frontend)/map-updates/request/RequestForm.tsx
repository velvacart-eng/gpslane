'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { submitMapUpdateRequest, type RequestState } from './actions'

const initial: RequestState = { ok: false, message: '' }

type Props = {
  compact?: boolean
  minimal?: boolean
  submitLabel?: string
}

export default function MapUpdateRequestForm({ compact = false, minimal = false, submitLabel }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [state, formAction, pending] = useActionState(submitMapUpdateRequest, initial)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [deviceModel, setDeviceModel] = useState('')
  const [phone, setPhone] = useState('')
  const [country, setCountry] = useState('us')
  useEffect(() => {
    if (!state.ok) return
    try {
      sessionStorage.setItem('gpslaneLead', JSON.stringify({
        fullName: state.fullName ?? '', phone: state.phone ?? '',
        deviceModel: state.deviceModel ?? '', country: state.country ?? 'us',
        requestNumber: state.requestNumber ?? '',
      }))
    } catch { /* noop */ }
    const p = new URLSearchParams()
    if (state.deviceModel) p.set('model', state.deviceModel)
    if (state.country) p.set('country', state.country)
    if (state.requestNumber) p.set('req', state.requestNumber)
    // A/B split: get-started landing = AI chat (Linda), everything else = JivoChat
    p.set('chat', pathname === '/map-updates/get-started' ? 'ai' : 'jivo')
    router.push(`/map-updates/result?${p.toString()}`)
  }, [state.ok, state.fullName, state.phone, state.deviceModel, state.country, state.requestNumber, router, pathname])
  const label = submitLabel ?? (minimal ? 'Schedule Map Update' : 'Request Map Update')
  return (
    <form action={formAction} className="form-grid">
      <div className={minimal ? 'grid grid-2' : 'grid grid-2'} style={{ gap: '1rem' }}>
        <div>
          <label htmlFor="fullName">Name *</label>
          <input id="fullName" name="fullName" placeholder="Your full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </div>
        {!minimal ? (
          <div>
            <label htmlFor="email">Your Email *</label>
            <input id="email" name="email" type="email" placeholder="you@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
        ) : null}
        <div>
          <label htmlFor="deviceModel">GPS Device Name or Model Number</label>
          <input id="deviceModel" name="deviceModel" placeholder="e.g. Garmin DriveSmart 65, TomTom GO 520, nuvi 55" value={deviceModel} onChange={(e) => setDeviceModel(e.target.value)} />
          <p className="muted" style={{ fontSize: '0.78rem', margin: '0.3rem 0 0' }}>
            If you know it — the model name or number on your device or its box helps us confirm your maps faster.
          </p>
        </div>
        <div>
          <label htmlFor="phone">Phone Number *</label>
          <input id="phone" name="phone" type="tel" placeholder="(555) 123-4567" required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
        </div>
        <div>
          <label htmlFor="country">Country</label>
          <select id="country" name="country" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="us">United States</option>
            <option value="ca">Canada</option>
          </select>
        </div>
      </div>
      {state.message ? (
        <div className="notice">{state.message}{state.requestNumber ? ` (${state.requestNumber})` : ''}</div>
      ) : null}
      <div style={{ display: 'none' }} aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Submitting…' : label}
        </button>
        <p className="muted" style={{ fontSize: '0.82rem', margin: '0.6rem 0 0', textAlign: 'center' }}>
          🔒 No payment now — a technician calls you to confirm first.
        </p>
        <p className="muted" style={{ fontSize: '0.82rem', margin: '0.3rem 0 0', textAlign: 'center' }}>
          Rather chat?{' '}
          <a href="#" onClick={(e) => {
            e.preventDefault()
            const w = window as any
            if (w.jivo_api?.open) w.jivo_api.open()
            else w.__gpslaneAiChatOpen?.()
          }}>Talk to a GPS specialist →</a>
        </p>
      </div>
      {!compact ? (
        <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>
          🔒 Your details are only used to contact you about your map update. See our{' '}
          <Link href="/privacy-policy">Privacy Policy</Link>.
        </p>
      ) : null}
    </form>
  )
}
