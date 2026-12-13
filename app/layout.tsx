import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { AppProviders } from '@/components/app-providers'
import { SiteFooter } from '@/components/site-footer'
import { TopBar } from '@/components/top-bar'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-instrument', display: 'swap' })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://lecture-notes-space.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Lecture to Notes', template: '%s · Lecture to Notes' },
  description:
    'Turn classroom recordings and audio into timestamped study notes, active-recall practice questions, searchable transcripts, and PDF handouts.',
  applicationName: 'Lecture to Notes',
  keywords: [
    'lecture notes',
    'audio to notes',
    'study guide generator',
    'active recall flashcards',
    'lecture transcript',
    'student study workspace',
  ],
  authors: [{ name: 'Rudresh' }],
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Lecture to Notes',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon-light-32x32.png', sizes: '32x32', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', sizes: '32x32', media: '(prefers-color-scheme: dark)' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'Lecture to Notes',
    title: 'Lecture to Notes — Classroom Audio into Structured Study Material',
    description:
      'Upload or record class lectures to create timestamped study notes, active-recall flashcards, searchable transcripts, and formatted PDFs.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lecture to Notes',
    description:
      'Turn classroom recordings into timestamped study notes, active-recall questions, and PDF handouts.',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF9F7' },
    { media: '(prefers-color-scheme: dark)', color: '#0C0C0F' },
  ],
  colorScheme: 'light dark',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="bg-background" data-scroll-behavior="smooth">
      <body className={`${geist.variable} ${geistMono.variable} ${instrument.variable} font-sans antialiased`}>
        <AppProviders>
          <TopBar />
          {children}
          <SiteFooter />
        </AppProviders>
        <Analytics />
      </body>
    </html>
  )
}
