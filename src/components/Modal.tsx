'use client'
import { useEffect, useId, useRef, useState } from 'react'

/**
 * Diálogo modal nativo: `showModal()` da fondo inerte, foco contenido, Esc y devolución del foco.
 * `closedby="any"` añade cerrar pulsando fuera; donde no existe (Safari), se simula midiendo el puntero.
 */
export function Modal({ abierto, onCerrar, titulo, children }: { abierto: boolean; onCerrar: () => void; titulo: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()
  // El contenido sigue montado durante la animación de salida.
  const [montado, setMontado] = useState(abierto)
  if (abierto && !montado) setMontado(true)
  useEffect(() => {
    if (abierto) return
    const t = setTimeout(() => setMontado(false), 260)
    return () => clearTimeout(t)
  }, [abierto])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  // Respaldo de closedby="any": cerrar solo si se pulsa y se suelta fuera de la caja del diálogo.
  useEffect(() => {
    const d = ref.current
    if (!d || 'closedBy' in HTMLDialogElement.prototype) return
    const fuera = (e: PointerEvent) => {
      const r = d.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pulsadoFuera = false
    const abajo = (e: PointerEvent) => { pulsadoFuera = fuera(e) }
    const arriba = (e: PointerEvent) => { if (pulsadoFuera && fuera(e)) d.close() }
    d.addEventListener('pointerdown', abajo)
    d.addEventListener('pointerup', arriba)
    return () => { d.removeEventListener('pointerdown', abajo); d.removeEventListener('pointerup', arriba) }
  }, [])

  return (
    <dialog ref={ref} onClose={onCerrar} aria-labelledby={idTitulo}
      {...{ closedby: 'any' }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] overflow-visible rounded-2xl border border-tinta-2 bg-tinta p-5 text-left text-papel shadow-2xl shadow-black/50">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h1 id={idTitulo} className="font-display text-xl font-bold leading-tight">{titulo}</h1>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Cerrar" className="-m-1 grid size-8 shrink-0 place-items-center rounded-lg text-niebla hover:bg-tinta-2 hover:text-papel">✕</button>
      </div>
      {montado && children}
    </dialog>
  )
}
