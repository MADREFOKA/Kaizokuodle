import Link from 'next/link'
import { JUEGOS, type Juego } from '@/lib/juegos/catalogo'
import { Icono } from '@/components/Icono'
import { Fondo } from '@/components/Fondo'
import { EtiquetaDiario, FechaHoy, ProgresoHoy } from '@/components/EtiquetaDiario'

function Tarjeta({ j, i, etiqueta }: { j: Juego; i: number; etiqueta: React.ReactNode }) {
  return (
    <li className="anim-entrar" style={{ '--i': i } as React.CSSProperties}>
      <Link href={j.ruta} className="tarjeta group flex h-full flex-col gap-3 p-5" style={{ '--acento': j.color } as React.CSSProperties}>
        <span aria-hidden className="marca pointer-events-none absolute -bottom-6 -right-6 -z-10 opacity-[0.08]">
          <Icono id={j.id} color={j.color} size={130} />
        </span>
        <span className="flex items-start justify-between gap-3">
          <span className="azulejo grid size-13 place-items-center rounded-2xl">
            <Icono id={j.id} color={j.color} size={32} />
          </span>
          {etiqueta}
        </span>
        <span className="font-display text-xl font-extrabold leading-tight">{j.nombre}</span>
        <span className="text-sm text-niebla">{j.descripcion}</span>
        <span className="mt-auto pt-1 text-sm font-bold" style={{ color: j.color }}>
          Jugar <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span>
        </span>
      </Link>
    </li>
  )
}

function Titulo({ id, children, color }: { id: string; children: React.ReactNode; color: string }) {
  return (
    <h2 id={id} className="flex items-center gap-3 font-display text-2xl font-extrabold">
      <span aria-hidden className="h-6 w-1.5 rounded-full" style={{ background: color }} />
      {children}
    </h2>
  )
}

export default function Inicio() {
  const solo = JUEGOS.filter((j) => j.listo && !j.multijugador)
  const grupo = JUEGOS.filter((j) => j.listo && j.multijugador)
  return (
    <div className="mx-auto max-w-6xl space-y-14">
      <section className="anim-entrar pt-10 text-center sm:pt-20">
        <p className="inline-block rounded-full bg-black/30 px-3 py-1 text-sm font-bold text-berry ring-1 ring-berry/30 backdrop-blur first-letter:uppercase">
          <FechaHoy />
        </p>
        <h1 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-balance drop-shadow-[0_4px_24px_rgb(0_0_0/0.5)] sm:text-7xl">
          Minijuegos de <span className="texto-atardecer">One Piece</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-papel/85 text-pretty [text-shadow:0_2px_12px_rgb(0_0_0/0.8)]">
          Retos nuevos cada día, iguales para todos, con más de 1.500 personajes del manga.
        </p>
        <ProgresoHoy />
      </section>

      <section aria-labelledby="solo">
        <div className="mb-5"><Titulo id="solo" color="var(--berry)">Retos diarios</Titulo></div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {solo.map((j, i) => <Tarjeta key={j.id} j={j} i={i} etiqueta={<EtiquetaDiario id={j.id} color={j.color} />} />)}
        </ul>
      </section>

      <section aria-labelledby="amigos">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <Titulo id="amigos" color="var(--sombrero)">Para jugar con amigos</Titulo>
          <p className="text-sm text-niebla">Crea una sala y jugad cada uno desde su móvil, o pasaos uno.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {grupo.map((j, i) => (
            <Tarjeta key={j.id} j={j} i={solo.length + i}
              etiqueta={<span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-bold text-niebla">{j.multijugador}</span>} />
          ))}
        </ul>
      </section>
      <Fondo />
    </div>
  )
}
