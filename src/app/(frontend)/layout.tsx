import React from 'react'
import Script from 'next/script'
import { Roboto, Roboto_Condensed } from 'next/font/google'
import SiteHeader from '../../components/SiteHeader'
import SiteFooter from '../../components/SiteFooter'
import JivoLoader from '../../components/JivoLoader'
import ScrollToTop from '../../components/ScrollToTop'
import CartProvider from '../../components/CartProvider'
import './styles.css'

const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto', display: 'swap' })
const robotoCondensed = Roboto_Condensed({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-roboto-condensed',
  display: 'swap',
})

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gpslane.com'),
  alternates: {
    languages: { 'en-US': '/', 'en-CA': '/', 'x-default': '/' },
  },
  title: {
    default: 'GPS Lane — GPS Navigation Devices & Map Updates for USA & Canada',
    template: '%s | GPS Lane',
  },
  description:
    'GPS Lane — GPS navigation devices, mounts and accessories plus professional GPS map update service for USA and Canada. One-time $99.99 map updates, PayPal payments, real human support.',
  keywords:
    'GPS Lane, GPS map update, GPS navigation device, update GPS maps USA Canada, GPS devices, CarPlay display, GPS cycling computer',
  openGraph: {
    type: 'website',
    siteName: 'GPS Lane',
    title: 'GPS Lane - GPS Navigation Devices & Map Updates for USA & Canada',
    description: 'Affordable GPS navigation devices and professional $99.99 map update service for USA and Canada.',
    images: [{ url: '/logo-gpslane.png', width: 600, height: 400, alt: 'GPS Lane' }],
  },
  twitter: {
    card: 'summary',
    title: 'GPS Lane',
    description: 'GPS navigation devices & map updates for USA and Canada.',
    images: ['/logo-gpslane.png'],
  },
}

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/map-updates', label: 'Map Updates' },
  { href: '/guides', label: 'Guides' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${roboto.variable} ${robotoCondensed.variable}`}>
      <head>
        <Script id="gtm" strategy="beforeInteractive">{`
          (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-KPX9BRM9');
        `}</Script>
      </head>
      <body className={`${roboto.variable} ${robotoCondensed.variable}`}>
        <noscript>
          <iframe src="https://www.googletagmanager.com/ns.html?id=GTM-KPX9BRM9" height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} />
        </noscript>
        <JivoLoader />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'GPS Lane',
              url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gpslane.com',
              logo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gpslane.com'}/logo-gpslane.png`,
              email: 'info@gpslane.com',
              telephone: '+1-844-966-7866',
              address: {
                '@type': 'PostalAddress',
                streetAddress: '202 Main Street',
                addressLocality: 'Wasco',
                addressRegion: 'OR',
                postalCode: '97065',
                addressCountry: 'US',
              },
            }),
          }}
        />
        <ScrollToTop />
        <CartProvider>
        <SiteHeader items={NAV} />
        <main>{children}</main>
        <SiteFooter />
        </CartProvider>
      </body>
    </html>
  )
}
