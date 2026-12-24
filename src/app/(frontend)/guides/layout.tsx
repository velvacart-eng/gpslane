import Link from 'next/link'

export default function GuidesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="guides-shell container">
      <div className="guides-content">{children}</div>
      <aside className="guides-rail">
        <div className="rail-card rail-card-accent">
          <h3>Map Update Service</h3>
          <p>
            Garmin &amp; TomTom units updated professionally — latest USA &amp; Canada maps,
            verified for your exact model. Guaranteed to work, with phone support until it does.
          </p>
          <p className="rail-price">$99.99 USD</p>
          <Link href="/gps-maps-updates" className="btn btn-primary" style={{ display: 'block', textAlign: 'center' }}>
            Start GPS Maps Updates
          </Link>
          <a href="tel:+18449667866" className="rail-phone">
            Questions? Call (844) 966-7866
          </a>
        </div>

        <div className="rail-card">
          <h3>Popular guides</h3>
          <ul className="rail-links">
            <li><Link href="/guides/how-to-update-garmin-maps">How to Update Garmin Maps</Link></li>
            <li><Link href="/guides/how-to-update-tomtom-maps">How to Update TomTom Maps</Link></li>
            <li><Link href="/guides/garmin-vs-tomtom">Garmin vs TomTom</Link></li>
            <li><Link href="/guides/gps-vs-smartphone-navigation">GPS vs Smartphone Navigation</Link></li>
            <li><Link href="/guides/best-gps-for-rv-travel">Best GPS for RV Travel</Link></li>
            <li><Link href="/guides/best-gps-for-truck-drivers">Best GPS for Truck Drivers</Link></li>
          </ul>
          <Link href="/guides" className="rail-all">All guides &rarr;</Link>
        </div>

        <div className="rail-card">
          <h3>Why GPS Lane</h3>
          <p className="rail-small">
            Navigation is all we do. Real specialists answer the phone — before and after the sale.
          </p>
          <ul className="rail-links">
            <li><Link href="/compare">Compare devices</Link></li>
            <li><Link href="/contact">Contact us</Link></li>
            <li><Link href="/faq">FAQ</Link></li>
          </ul>
        </div>
      </aside>
    </div>
  )
}
