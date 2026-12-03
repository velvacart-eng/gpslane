import React from 'react'

export const metadata = {
  title: 'Live Chat Console — GPS Lane',
  robots: { index: false, follow: false },
}

export default function ChatAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#0b1220', fontFamily: "-apple-system, 'Segoe UI', Roboto, sans-serif" }}>
        {children}
      </body>
    </html>
  )
}
