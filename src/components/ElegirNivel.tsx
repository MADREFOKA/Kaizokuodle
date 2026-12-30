'use client'
import { NIVELES, type Nivel } from '@/lib/juegos/dificultad'

const opcion = (activo: boolean) =>
  `rounded-full px-4 py-2 font-bold ring-1 transition-[color,background-color,box-shadow] ${activo ? 'bg-papel text-mar ring-papel' : 'ring-white/15 text-niebla hover:text-papel hover:ring-white/30'}`

/** Qué personajes pueden salir: muy conocidos (1), conocidos (hasta 2), difíciles (hasta 4) o todos (hasta 5). */
export function ElegirNivel({ valor, onCambiar }: { valor: Nivel; onCambiar: (n: Nivel) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-niebla">Personajes</legend>
      <div className="flex flex-wrap gap-2">
        {NIVELES.map(({ valor: v, texto }) => (
          <button key={v} type="button" aria-pressed={valor === v} onClick={() => onCambiar(v)} className={opcion(valor === v)}>{texto}</button>
        ))}
      </div>
      <p className="mt-2 text-xs text-niebla">Cada nivel incluye también los anteriores.</p>
    </fieldset>
  )
}
