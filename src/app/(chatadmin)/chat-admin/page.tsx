import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayloadClient } from '@/lib/storefront'
import LiveChats from './LiveChats'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Live Chats — GPS Lane', robots: { index: false, follow: false } }

export default async function ChatAdminPage() {
  const hdrs = await headers()
  const payload = await getPayloadClient()
  const auth: any = await payload.auth({ headers: hdrs }).catch(() => null)
  const user = auth?.user
  if (!user) redirect('/admin')

  return <LiveChats agentName={(user.name as string) || (user.email as string) || 'Agent'} />
}
