import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google'
import { AppProviders } from '@/components/app-providers'
import { TopBar } from '@/components/top-bar'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-instrument', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Lecture to Notes', template: '%s · Lecture to Notes' },
  description: 'Turn classroom recordings into clear notes and thoughtful study questions.',
  applicationName: 'Lecture to Notes',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#FAF9F7' }, { media: '(prefers-color-scheme: dark)', color: '#0C0C0F' }],
  colorScheme: 'light dark',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="bg-background" data-scroll-behavior="smooth">
      <body className={`${geist.variable} ${geistMono.variable} ${instrument.variable} font-sans antialiased`}>
        <AppProviders>
          <TopBar />
          {children}
        </AppProviders>
        <Analytics />
      </body>
    </html>
  )
}
