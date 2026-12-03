import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { AjusteSpoilers } from '@/components/AjusteSpoilers'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './globals.css'

// URL pública (GitHub Pages); se usa para la imagen al compartir enlaces.
const SITIO = `https://madrefoka.github.io${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/`

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: { default: 'Fokagames', template: '%s · Fokagames' },
  description: 'Minijuegos de One Piece. Un reto nuevo cada día.',
  openGraph: {
    type: 'website',
    siteName: 'Fokagames',
    locale: 'es_ES',
    images: [{ url: `${SITIO}og.png`, width: 1200, height: 630, alt: 'Fokagames: minijuegos de One Piece, cada día' }],
  },
  twitter: { card: 'summary_large_image', images: [`${SITIO}og.png`] },
}

export const viewport: Viewport = { themeColor: '#0d1236' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className="min-h-full antialiased">
      <body className="relative isolate flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0d1236]/70 backdrop-blur-md">
          <nav aria-label="Principal" className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
            <Link href="/" className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
                <defs><linearGradient id="logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd27a" /><stop offset="1" stopColor="#ff8a4c" /></linearGradient></defs>
                <circle cx="12" cy="12" r="11" fill="url(#logo)" />
                <path d="M5 13.5c2.3-1.4 4.5 1.4 7 0s4.7 1.4 7 0" fill="none" stroke="#0b1029" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              Fokagames
            </Link>
            <div className="flex items-center gap-2">
              <AjusteSpoilers />
              <Link href="/" className="hidden rounded-lg px-3 py-1.5 text-sm font-bold text-niebla hover:bg-white/10 hover:text-papel sm:block">Juegos</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-12 pt-6 sm:pt-8">{children}</main>
        <footer className="border-t border-white/10 bg-black/20 px-4 py-6 text-center text-sm text-niebla">
          Datos de One Piece Base de Datos. One Piece pertenece a Eiichiro Oda.
        </footer>
      </body>
    </html>
  )
}
