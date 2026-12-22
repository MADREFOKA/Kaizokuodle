'use client'
import { useState } from 'react'
import { leer, guardar } from '@/lib/guardado'
import { limpiarCodigo, nuevoCodigo } from '@/lib/juegos/multijugador'
import { limpiarNombre } from '@/lib/juegos/sala'
import { Boton, copiar } from '../ui'
import type { Red } from './red'

const COLORES = ['#e0343f', '#f5b83d', '#2e9e6a', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#84cc16', '#06b6d4', '#eab308', '#8b5cf6']
export const colorJugador = (i: number) => COLORES[i % COLORES.length]

export function Ficha({ nombre, i, tachado, children, grande }: { nombre: string; i: number; tachado?: boolean; children?: React.ReactNode; grande?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full bg-mar/60 py-1 pl-1 pr-3 ring-1 ring-white/10 ${tachado ? 'opacity-45' : ''} ${grande ? 'text-base' : 'text-sm'}`}>
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold text-mar" style={{ background: colorJugador(i) }}>
        {nombre.slice(0, 1).toUpperCase()}
      </span>
      <span className={tachado ? 'line-through' : ''}>{nombre}</span>
      {children}
    </span>
  )
}

export const TEXTO_RED: Partial<Record<Red, string>> = {
  conectando: 'Conectando…',
  reconectando: 'Se ha cortado la conexión. Reconectando…',
  lenta: 'La conexión tarda más de lo normal. Comprobad que el anfitrión sigue con la página abierta; algunas redes (wifi de empresa o del cole) bloquean estas conexiones: prueba con datos móviles.',
  'no-existe': 'No hay ninguna sala con ese código. Revisa el código o pide que la vuelvan a crear.',
  empezada: 'Esa partida ya ha empezado. Espera a que vuelvan a la sala para entrar.',
  llena: 'La sala está llena (12 jugadores).',
  ocupado: 'No se ha podido abrir la sala con ese código. Crea una sala nueva.',
  error: 'No se ha podido conectar con el servicio de salas. Comprueba tu conexión a internet.',
}


const FINALES: Red[] = ['no-existe', 'empezada', 'llena', 'ocupado', 'error']

/** Identificador de este móvil: sirve para volver a la sala con el mismo sitio si se corta. */
export function miId() {
  let id = leer<string>('sala:id', '') || leer<string>('impostor:id', '')
  if (!id) id = nuevoCodigo(12)
  guardar('sala:id', id)
  return id
}

/** Código de sala del enlace (?sala=XXXX), si se ha entrado por una invitación. */
export function salaDelEnlace() {
  try {
    const c = limpiarCodigo(new URLSearchParams(location.search).get('sala') ?? '').slice(0, 4)
    if (c) history.replaceState(null, '', location.pathname)
    return c.length === 4 ? c : ''
  } catch { return '' }
}

/** Marco de una sala en línea: código, invitar, salir y estado de la conexión. */
export function MarcoSala({ codigo, ruta, juego, red, invitar, onSalir, children }: {
  codigo: string; ruta: string; juego: string; red: Red; invitar: boolean; onSalir: () => void; children: React.ReactNode
}) {
  const [copiado, setCopiado] = useState(false)
  const compartir = async () => {
    const url = `${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${ruta}/?sala=${codigo}`
    try { if (navigator.share) { await navigator.share({ title: `${juego} · Fokagames`, text: `Únete a mi sala: ${codigo}`, url }); return } } catch { return }
    if (await copiar(url)) { setCopiado(true); setTimeout(() => setCopiado(false), 2000) }
  }
  const aviso = TEXTO_RED[red]
  const final = FINALES.includes(red)
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-niebla">Código de sala</p>
          <p className="font-display text-4xl font-extrabold tracking-[0.2em] text-berry">{codigo}</p>
        </div>
        <div className="flex items-center gap-2">
          {invitar && <Boton variante="acento" onClick={compartir}>{copiado ? 'Enlace copiado' : 'Invitar'}</Boton>}
          <button type="button" onClick={onSalir} className="rounded-lg px-2 py-1 text-sm text-niebla underline underline-offset-4 hover:text-papel">Salir</button>
        </div>
      </div>
      {aviso && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${final ? 'bg-sombrero/20 ring-1 ring-sombrero' : 'bg-berry/15 ring-1 ring-berry/50'}`}>
          {!final && <span aria-hidden className="anim-pulso mr-2 inline-block size-2 rounded-full bg-berry align-middle" />}
          {aviso}
        </p>
      )}
      {!final && children}
    </div>
  )
}

/** Lista de jugadores en la sala de espera (el anfitrión puede quitar a alguien). */
export function ListaEspera({ jugadores, yo, esAnfitrion, onEchar, min }: {
  jugadores: { id: string; nombre: string }[]; yo: number; esAnfitrion: boolean; onEchar: (i: number) => void; min: number
}) {
  const n = jugadores.length
  return (
    <div>
      <h2 className="font-display text-xl font-bold">Jugadores <span className="tabular-nums text-niebla">{n}/12</span></h2>
      <ul className="mt-3 flex flex-wrap gap-2" aria-live="polite">
        {jugadores.map((j, i) => (
          <li key={j.id} className="anim-pop">
            <Ficha nombre={j.nombre} i={i}>
              {i === 0 && <span className="text-xs text-berry">anfitrión</span>}
              {i === yo && i !== 0 && <span className="text-xs text-niebla">tú</span>}
              {esAnfitrion && i > 0 && (
                <button type="button" onClick={() => onEchar(i)} aria-label={`Quitar a ${j.nombre}`} className="ml-1 rounded-full px-1 text-niebla hover:text-sombrero">×</button>
              )}
            </Ficha>
          </li>
        ))}
      </ul>
      {n < min && <p className="mt-3 text-sm text-niebla">Faltan {min - n} para poder empezar. Pasad el código o el enlace.</p>}
    </div>
  )
}

/** Aviso para quien espera a que el anfitrión haga algo. */
export const Esperando = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-niebla"><span aria-hidden className="anim-pulso mr-2 inline-block size-2 rounded-full bg-acierto align-middle" />{children}</p>
)

export const CAMPO = 'w-full rounded-xl border-2 border-white/10 bg-mar/70 px-3 py-2.5 focus:border-berry focus-visible:outline-none'

/** «Cada uno en su móvil»: tu nombre, crear sala o unirse con código. */
export function PanelEnLinea({ invitacion, color, texto, onCrear, onUnirse }: {
  invitacion: string; color: string; texto: string; onCrear: (nombre: string) => void; onUnirse: (codigo: string, nombre: string) => void
}) {
  const [nombre, setNombre] = useState(() => leer('sala:minombre', '') || leer('impostor:minombre', ''))
  const [codigo, setCodigo] = useState(invitacion)
  const [falta, setFalta] = useState(false)
  const limpio = limpiarNombre(nombre)
  const ponerNombre = (v: string) => { setNombre(v.slice(0, 20)); setFalta(false); guardar('sala:minombre', v.slice(0, 20)) }
  const conNombre = (f: () => void) => () => { if (!limpio) { setFalta(true); document.getElementById('mi-nombre')?.focus(); return } f() }
  const crear = conNombre(() => onCrear(limpio))
  const unirse = conNombre(() => { if (codigo.length === 4) onUnirse(codigo, limpio) })

  return (
  <section className="panel panel-acento space-y-5 p-5 sm:p-6" style={{ '--acento': color } as React.CSSProperties}>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-berry">Recomendado</p>
        <h2 className="font-display text-2xl font-extrabold">Cada uno en su móvil</h2>
        <p className="mt-1 text-sm text-niebla">{texto}</p>
      </div>
      <div>
        <label htmlFor="mi-nombre" className="mb-1.5 block text-sm font-bold">Tu nombre</label>
        <input id="mi-nombre" value={nombre} onChange={(e) => ponerNombre(e.target.value)} maxLength={20} autoComplete="nickname" enterKeyHint="done"
          placeholder="Cómo te verán los demás" aria-invalid={falta} aria-describedby={falta ? 'falta-nombre' : undefined} className={CAMPO} />
        {falta && <p id="falta-nombre" className="mt-1.5 text-sm text-sombrero">Escribe tu nombre para entrar.</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col justify-between gap-3 rounded-2xl bg-mar/50 p-4 ring-1 ring-white/5">
          <div>
            <h3 className="font-display text-lg font-bold">Crear sala</h3>
            <p className="text-sm text-niebla">Te dará un código para pasar a los demás.</p>
          </div>
          <Boton variante="primario" onClick={crear}>Crear sala</Boton>
        </div>
        <form className="flex flex-col gap-3 rounded-2xl bg-mar/50 p-4 ring-1 ring-white/5" onSubmit={(e) => { e.preventDefault(); unirse() }}>
          <h3 className="font-display text-lg font-bold"><label htmlFor="codigo-sala">Unirse con código</label></h3>
          <input id="codigo-sala" value={codigo} onChange={(e) => setCodigo(limpiarCodigo(e.target.value).slice(0, 4))}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD" inputMode="text"
            className={`${CAMPO} text-center font-display text-2xl font-extrabold uppercase tracking-[0.3em]`} />
          <Boton type="submit" variante="acento" disabled={codigo.length !== 4}>Entrar</Boton>
        </form>
      </div>
    </section>
  )
}
