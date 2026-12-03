import Link from 'next/link'
import { juego, type IdJuego } from '@/lib/juegos/catalogo'
import { ComoSeJuega } from './ComoSeJuega'
import { Icono } from './Icono'
import { MontarJuego } from './MontarJuego'
import { BotonEstadisticas } from './Estadisticas'

/** Cabecera compacta de cada juego: el tablero queda a la vista desde el principio, también en el móvil. */
export function PaginaJuego({ id }: { id: IdJuego }) {
  const j = juego(id)
  return (
    <div className="space-y-6">
      <header className="mx-auto max-w-4xl space-y-3">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-niebla hover:text-papel">
          <span aria-hidden>←</span> Juegos
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in oklab, ${j.color} 16%, var(--tinta))` }}>
            <Icono id={id} color={j.color} size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{j.nombre}</h1>
            <p className="text-sm text-niebla">{j.descripcion}</p>
          </div>
          <div className="flex gap-2"><ComoSeJuega id={id} /><BotonEstadisticas id={id} /></div>
        </div>
      </header>
      <div className="anim-aparecer"><MontarJuego id={id} /></div>
    </div>
  )
}
