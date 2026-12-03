import Link from 'next/link'
import { JUEGOS, type Juego } from '@/lib/juegos/catalogo'
import { Icono } from '@/components/Icono'
import { EtiquetaDiario, FechaHoy, ProgresoHoy } from '@/components/EtiquetaDiario'

function Tarjeta({ j, i, etiqueta }: { j: Juego; i: number; etiqueta: React.ReactNode }) {
  return (
    <li className="anim-entrar" style={{ '--i': i } as React.CSSProperties}>
      <Link href={j.ruta}
        className="group flex h-full flex-col gap-3 rounded-2xl bg-tinta p-5 ring-1 ring-tinta-2 transition hover:ring-[color:var(--c)] motion-safe:hover:-translate-y-0.5"
        style={{ '--c': j.color } as React.CSSProperties}>
        <span className="flex items-start justify-between gap-3">
          <span className="grid size-12 place-items-center rounded-xl" style={{ background: `color-mix(in oklab, ${j.color} 16%, var(--mar))` }}>
            <Icono id={j.id} color={j.color} size={30} />
          </span>
          {etiqueta}
        </span>
        <span className="font-display text-lg font-extrabold leading-tight">{j.nombre}</span>
        <span className="text-sm text-niebla">{j.descripcion}</span>
      </Link>
    </li>
  )
}

export default function Inicio() {
  const solo = JUEGOS.filter((j) => j.listo && !j.multijugador)
  const grupo = JUEGOS.filter((j) => j.listo && j.multijugador)
  return (
    <div className="mx-auto max-w-6xl space-y-14">
      <section className="anim-entrar pt-4 text-center sm:pt-8">
        <p className="text-sm font-bold text-berry first-letter:uppercase">
          <FechaHoy />
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">Minijuegos de One Piece</h1>
        <p className="mx-auto mt-3 max-w-xl text-niebla text-pretty">
          Retos nuevos cada día, iguales para todos, con más de 1.500 personajes del manga.
        </p>
        <ProgresoHoy />
      </section>

      <section aria-labelledby="solo">
        <h2 id="solo" className="mb-4 font-display text-xl font-extrabold">Juegos</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {solo.map((j, i) => <Tarjeta key={j.id} j={j} i={i} etiqueta={<EtiquetaDiario id={j.id} color={j.color} />} />)}
        </ul>
      </section>

      <section aria-labelledby="amigos">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="amigos" className="font-display text-xl font-extrabold">Para jugar con amigos</h2>
          <p className="text-sm text-niebla">En persona o por llamada, cada uno con su móvil o pasando uno.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3">
          {grupo.map((j, i) => (
            <Tarjeta key={j.id} j={j} i={solo.length + i}
              etiqueta={<span className="rounded-md bg-mar/60 px-2 py-0.5 text-xs font-bold text-niebla">{j.multijugador}</span>} />
          ))}
        </ul>
      </section>
    </div>
  )
}
