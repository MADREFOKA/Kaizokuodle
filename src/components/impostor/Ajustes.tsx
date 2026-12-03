'use client'
import type { Config } from '@/lib/juegos/impostorSala'

const opcion = (activo: boolean) =>
  `rounded-full px-4 py-2 font-bold ring-1 transition disabled:opacity-30 ${activo ? 'bg-papel text-mar ring-papel' : 'ring-white/15 text-niebla hover:text-papel hover:ring-white/30'}`

/** Ajustes de una partida de El impostor (los mismos para un móvil y para la sala en línea). */
export function Ajustes({ config: c, maxImpostores, onCambiar }: { config: Config; maxImpostores: number; onCambiar: (c: Config) => void }) {
  const cambiar = (x: Partial<Config>) => onCambiar({ ...c, ...x })
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm text-niebla">Impostores</legend>
        <div className="flex gap-2">
          {[1, 2].map((n) => <button key={n} type="button" disabled={n > maxImpostores} onClick={() => cambiar({ impostores: n })} className={opcion(Math.min(c.impostores, maxImpostores) === n)}>{n}</button>)}
        </div>
        {maxImpostores < 2 && <p className="mt-2 text-xs text-niebla">Con 6 jugadores o más se pueden poner 2 impostores.</p>}
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-niebla">El impostor recibe</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => cambiar({ tipo: 'pista' })} className={opcion(c.tipo === 'pista')}>Una pista</button>
          <button type="button" onClick={() => cambiar({ tipo: 'parecido' })} className={opcion(c.tipo === 'parecido')}>Un personaje parecido</button>
        </div>
        <p className="mt-2 text-sm text-niebla">
          {c.tipo === 'pista' ? 'Sabe que es el impostor y recibe un dato del personaje.' : 'Recibe otro personaje relacionado y no sabe que es el impostor.'}
        </p>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-niebla">Personajes</legend>
        <div className="flex flex-wrap gap-2">
          {([[2, 'Muy conocidos'], [3, 'Conocidos'], [5, 'Todos']] as const).map(([d, t]) => (
            <button key={d} type="button" onClick={() => cambiar({ dificultad: d })} className={opcion(c.dificultad === d)}>{t}</button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
