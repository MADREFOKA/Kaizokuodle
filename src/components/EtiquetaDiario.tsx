'use client'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { hoy } from '@/lib/azar'
import { historial, useJugadoHoy } from '@/lib/estadisticas'
import { leer } from '@/lib/guardado'
import { JUEGOS, type IdJuego } from '@/lib/juegos/catalogo'

/** «Pendiente» o «Hecho hoy» según el reto diario; en Mayor o menor, el récord. */
export function EtiquetaDiario({ id, color }: { id: IdJuego; color: string }) {
  const hecho = useJugadoHoy(id)
  const record = useSyncExternalStore(() => () => {}, () => leer('recompensas:record', 0), () => 0)
  if (id === 'recompensas') {
    return record ? <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-bold text-niebla">Récord: <span style={{ color }}>{record}</span></span> : null
  }
  return hecho ? (
    <span className="rounded-md px-2 py-0.5 text-xs font-bold text-mar" style={{ background: color }}>✓ Hecho hoy</span>
  ) : (
    <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-bold text-niebla">Reto de hoy</span>
  )
}

const diarios = JUEGOS.filter((j) => j.listo && j.diario)
const suscribir = (cb: () => void) => {
  window.addEventListener('fokagames:historial', cb)
  window.addEventListener('storage', cb)
  return () => { window.removeEventListener('fokagames:historial', cb); window.removeEventListener('storage', cb) }
}
// Instantánea estable (cadena) para useSyncExternalStore.
const hechosHoy = () => diarios.filter((j) => historial(j.id)[hoy()]).map((j) => j.id).join(',')

/** Barra de progreso de los retos de hoy y acceso al siguiente pendiente. */
export function ProgresoHoy() {
  const hechos = useSyncExternalStore(suscribir, hechosHoy, () => '').split(',').filter(Boolean)
  const siguiente = diarios.find((j) => !hechos.includes(j.id))
  const total = diarios.length
  return (
    <div className="mx-auto mt-6 flex max-w-md flex-col items-center gap-4">
      <div className="w-full">
        <div className="mb-1.5 flex justify-between text-sm text-niebla">
          <span>Retos de hoy</span>
          <span className="tabular-nums"><strong className="text-papel">{hechos.length}</strong> de {total}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-black/30 ring-1 ring-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechos.length} aria-label="Retos de hoy completados">
          <div className="h-full rounded-full bg-gradient-to-r from-berry to-[var(--atardecer)] transition-[width] duration-500" style={{ width: `${(hechos.length / total) * 100}%` }} />
        </div>
      </div>
      {siguiente ? (
        <Link href={siguiente.ruta} className="boton-atardecer rounded-2xl px-7 py-3.5 font-display text-lg font-bold text-papel hover:brightness-110">
          {hechos.length ? `Seguir con ${siguiente.nombre}` : `Empezar con ${siguiente.nombre}`}
        </Link>
      ) : (
        <p className="anim-pop font-display text-lg font-bold text-berry">¡Has completado todos los retos de hoy!</p>
      )}
    </div>
  )
}

const formatoFecha = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' })

/** Fecha de hoy en España (la página es estática: se calcula en el navegador). */
export function FechaHoy() {
  const f = useSyncExternalStore(() => () => {}, () => formatoFecha.format(new Date()), () => '')
  return <time className="inline-block min-h-5">{f}</time>
}
