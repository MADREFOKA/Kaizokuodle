import Link from 'next/link'
import { juego, type IdJuego } from '@/lib/juegos/catalogo'
import { ComoSeJuega } from './ComoSeJuega'
import { Icono } from './Icono'
import { Fondo } from './Fondo'
import { MontarJuego } from './MontarJuego'
import { BotonEstadisticas } from './Estadisticas'

/** Cabecera compacta de cada juego: el tablero queda a la vista desde el principio, también en el móvil. */
export function PaginaJuego({ id }: { id: IdJuego }) {
  const j = juego(id)
  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="panel panel-acento mx-auto max-w-4xl p-3 sm:p-5" style={{ '--acento': j.color } as React.CSSProperties}>
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="azulejo grid size-11 shrink-0 place-items-center rounded-xl sm:size-14 sm:rounded-2xl">
            <Icono id={id} color={j.color} size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <Link href="/" className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-niebla hover:text-papel">
              <span aria-hidden>←</span> Juegos
            </Link>
            <h1 className="font-display text-lg font-extrabold leading-tight tracking-tight text-balance sm:text-3xl">{j.nombre}</h1>
            <p className="hidden text-sm text-niebla sm:block">{j.descripcion}</p>
          </div>
          <div className="flex shrink-0 gap-2"><ComoSeJuega id={id} /><BotonEstadisticas id={id} /></div>
        </div>
      </header>
      <div className="anim-aparecer"><MontarJuego id={id} /></div>
      <Fondo suave />
    </div>
  )
}
