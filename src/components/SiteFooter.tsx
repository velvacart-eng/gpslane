'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const FOOTER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/map-updates', label: 'GPS Map Update Service' },
  { href: '/how-to-update-gps-maps-diy-guide', label: 'How to Update Maps (DIY Guide)' },
  { href: '/faq', label: 'FAQs' },
  { href: '/shipping-and-returns', label: 'Shipping & Returns' },
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/cookie-policy', label: 'Cookie Policy' },
  { href: '/payment-security', label: 'Payment Security' },
  { href: '/accessibility', label: 'Accessibility' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/contact', label: 'Contact Us' },
]

export default function SiteFooter() {
  const pathname = usePathname()
  if (pathname === '/map-updates/get-started') return null
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link href="/" aria-label="GPS Lane home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-gpslane.png" alt="GPS Lane" className="logo-img footer-logo" />
          </Link>
          <p className="muted">
            Your trusted GPS brand for reliable navigation and map updates across the USA &amp; Canada.
            Affordable devices, verified North American shipping, and real human support for every order.
          </p>
          <ul className="footer-highlights">
            <li>✓ Verified USA &amp; Canada stock</li>
            <li>✓ Secure PayPal checkout</li>
            <li>✓ Tracking on every order</li>
            <li>✓ Expert map update help by phone</li>
          </ul>
        </div>
        <div>
          <h4>Store</h4>
          <Link href="/shop">All Products</Link>
          <Link href="/shop/gps-navigators">GPS Navigators</Link>
          <Link href="/shop/navigation-displays">Navigation Displays</Link>
          <Link href="/shop/gps-cycling-computers">Cycling Computers</Link>
          <Link href="/shop/gps-accessories">GPS Accessories</Link>
          <Link href="/guides">GPS Guides</Link>
          <Link href="/track-order">Track Your Order</Link>
          <Link href="/reviews">Customer Reviews</Link>
        </div>
        <div>
          <h4>Support &amp; Contact</h4>
          <div className="footer-contact">
            <div><span>📞</span><a href="tel:+18449667866" className="tel-link">+1 (844) 966-7866</a><small>Toll-free USA &amp; Canada</small></div>
            <div><span>📧</span><a href="mailto:info@gpslane.com">info@gpslane.com</a><small>Reply within 24h</small></div>
            <div><span>💬</span><span>Live chat on every page</span><small>Green widget, bottom-right</small></div>
            <div><span>📍</span><span>202 Main Street</span><small>Wasco, OR 97065</small></div>
            <div><span>🕐</span><span>Mon–Sat: 9 AM – 7 PM PT</span><small>Sunday closed</small></div>
          </div>
        </div>
        <div>
          <h4>Company</h4>
          {FOOTER_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
        </div>
      </div>
      <div className="container footer-bottom">
        <p className="muted footer-disclaimer">
          GPS Lane is an independent GPS navigation service provider and is not affiliated with
          Garmin, TomTom, Magellan, or any other OEM brand. Map update assistance is guidance
          and support only — not resale of proprietary software.
        </p>
        <p className="muted footer-copy">© {new Date().getFullYear()} GPS Lane. All rights reserved.</p>
      </div>
    </footer>
  )
}
