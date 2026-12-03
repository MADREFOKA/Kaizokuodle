import type { Metadata } from 'next'
import { PaginaJuego } from '@/components/PaginaJuego'

export const metadata: Metadata = { title: 'Quién es quién' }

export default function Pagina() {
  return <PaginaJuego id="quien" />
}
