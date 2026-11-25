'use server'

import { getPayloadClient } from '../../../../lib/storefront'
import { notifyOwner } from '../../../../lib/notify'

export type RequestState = { ok: boolean; message: string; requestNumber?: string; deviceModel?: string; country?: string }

const DEVICE_BLOCKLIST = ['test', 'testing', 'abc', 'qwerty', 'asdf', 'zxcv', 'xxx', 'spam', 'hello', 'device', 'gps', 'na', 'none', 'null']

function isSpamDevice(v: string): boolean {
  const s = v.trim().toLowerCase()
  if (s.length < 3) return true
  if (/^(.)\1+$/.test(s)) return true
  if (/^\d{7,}$/.test(s)) return true
  const uniq = new Set(s.replace(/[^a-z0-9]/g, '')).size
  if (s.length >= 4 && uniq <= 2) return true
  if (DEVICE_BLOCKLIST.includes(s)) return true
  return false
}

function isValidPhone(v: string): boolean {
  const d = v.replace(/\D/g, '')
  const n = d.length === 11 && d.startsWith('1') ? d.slice(1) : d
  if (n.length !== 10) return false
  if (/^(\d)\1{9}$/.test(n)) return false
  if (n === '1234567890' || n === '0123456789') return false
  return true
}

export async function submitMapUpdateRequest(_prev: RequestState, formData: FormData): Promise<RequestState> {
  const str = (k: string) => String(formData.get(k) ?? '').trim()
  // Honeypot — silently succeed for bots, save nothing
  if (str('website')) {
    return { ok: true, message: '', deviceModel: str('deviceModel'), country: str('country') || 'us' }
  }
  if (!str('fullName')) return { ok: false, message: 'Please enter your name.' }
  if (str('email') && !/^\S+@\S+\.\S+$/.test(str('email'))) return { ok: false, message: 'Please enter a valid email address.' }
  if (!str('deviceModel')) return { ok: false, message: 'Please enter your GPS device name or model number so we can confirm map compatibility.' }
  if (isSpamDevice(str('deviceModel'))) return { ok: false, message: 'That doesn\u2019t look like a GPS device name or model number. Please enter the exact model (e.g., Garmin DriveSmart 65, TomTom GO 520, nuvi 55) or the number on the back of your device.' }
  if (!str('phone')) return { ok: false, message: 'Please enter your phone number.' }
  if (!isValidPhone(str('phone'))) return { ok: false, message: 'Please enter a valid 10-digit phone number so our specialist can reach you.' }

  try {
    const payload = await getPayloadClient()
    const doc: any = await payload.create({
      collection: 'map-update-requests',
      overrideAccess: true,
      data: {
        fullName: str('fullName'),
        email: str('email') || undefined,
        phone: str('phone'),
        deviceManufacturer: str('deviceManufacturer') || 'Unknown',
        deviceModel: str('deviceModel'),
        country: (str('country') || 'us') as 'us' | 'ca',
        deviceAgeBand: 'unknown' as any,
        mapSource: 'unknown' as any,
        notes: str('notes') || undefined,
        status: 'new',
        eligibilityOutcome: 'pending_review',
      } as any,
    })
    await notifyOwner(
      `New map-update request ${doc.requestNumber ?? ''} — ${doc.deviceModel || 'GPS device'}`,
      `Name: ${doc.fullName}\nPhone: ${doc.phone}\nEmail: ${doc.email ?? 'n/a'}\nDevice: ${doc.deviceModel ?? 'n/a'}\nCountry: ${doc.country}\nRequest #: ${doc.requestNumber}`,
    )
    return { ok: true, message: 'Request received — a GPS Lane technician will call you to confirm compatibility. No payment is taken until your update is confirmed.', requestNumber: doc.requestNumber, deviceModel: doc.deviceModel, country: doc.country }
  } catch {
    return { ok: false, message: 'Something went wrong submitting the form. Please call +1 (844) 966-7866 or email info@gpslane.com.' }
  }
}
