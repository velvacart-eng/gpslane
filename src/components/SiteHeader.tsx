'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import CartIcon from './CartIcon'
import MobileNav from './MobileNav'

type NavItem = { href: string; label: string }

export default function SiteHeader({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/map-updates')) return null
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="GPS Lane home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-gpslane.png" alt="GPS Lane" className="logo-img" />
        </Link>
        <MobileNav items={items} />
        <div style={{ gridColumn: 3, justifySelf: 'end', display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <Link href="/wishlist" className="account-link" aria-label="My wishlist">♥</Link>
          <CartIcon />
          <Link href="/account" className="account-link" aria-label="My account">👤</Link>
          <Link href="/shop" className="btn btn-primary header-cta">Shop GPS Devices</Link>
        </div>
      </div>
    </header>
  )
}
