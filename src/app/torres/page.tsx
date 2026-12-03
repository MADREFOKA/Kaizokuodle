import type { Metadata } from 'next'
import { PaginaJuego } from '@/components/PaginaJuego'

export const metadata: Metadata = { title: 'Torres' }

export default function Pagina() {
  return <PaginaJuego id="torres" />
}
