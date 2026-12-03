'use client'
import { useId, useState } from 'react'
import { limpiarCodigo, nuevoCodigo } from '@/lib/juegos/multijugador'
import { Boton } from './ui'

/** Crear partida (código nuevo) o unirse con el código que dicta otro jugador. */
export function Sala({ onEntrar, extra, texto }: { onEntrar: (codigo: string) => void; extra?: React.ReactNode; texto: string }) {
  const [codigo, setCodigo] = useState('')
  const id = useId()
  const valido = limpiarCodigo(codigo).length === 4
  return (
    <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-2xl bg-tinta/90 p-5 backdrop-blur">
        <h2 className="font-display text-xl font-bold">Crear partida</h2>
        <p className="flex-1 text-sm text-niebla">{texto}</p>
        {extra}
        <Boton variante="primario" onClick={() => onEntrar(nuevoCodigo())}>Crear partida</Boton>
      </section>
      <form className="flex flex-col gap-3 rounded-2xl bg-tinta/90 p-5 backdrop-blur"
        onSubmit={(e) => { e.preventDefault(); if (valido) onEntrar(limpiarCodigo(codigo)) }}>
        <h2 className="font-display text-xl font-bold">Unirse</h2>
        <label htmlFor={id} className="flex-1 text-sm text-niebla">Escribe el código que te diga quien ha creado la partida.</label>
        <input id={id} value={codigo} onChange={(e) => setCodigo(limpiarCodigo(e.target.value).slice(0, 4))}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD" maxLength={4}
          className="w-full rounded-xl border-2 border-tinta-2 bg-mar px-4 py-3 text-center font-display text-3xl font-extrabold tracking-[0.4em] uppercase focus:border-berry focus-visible:outline-none" />
        <Boton type="submit" variante="acento" disabled={!valido}>Unirse</Boton>
      </form>
    </div>
  )
}

/** Código de la partida en curso, grande para dictarlo, y botón para salir. */
export function CabeceraSala({ codigo, onSalir, children }: { codigo: string; onSalir: () => void; children?: React.ReactNode }) {
  const [confirmar, setConfirmar] = useState(false)
  return (
    <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl bg-tinta/80 px-5 py-3 backdrop-blur">
      <p className="text-niebla">Código <strong className="ml-1 font-display text-2xl font-extrabold tracking-[0.25em] text-berry">{codigo}</strong></p>
      {children}
      {confirmar ? (
        <span className="flex items-center gap-2 text-sm">
          ¿Salir? Se perderá la partida.
          <button type="button" onClick={onSalir} className="rounded-full bg-sombrero px-3 py-1 font-bold">Salir</button>
          <button type="button" onClick={() => setConfirmar(false)} className="rounded-full px-3 py-1 ring-1 ring-tinta-2">Seguir</button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirmar(true)} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Salir de la partida</button>
      )}
    </div>
  )
}
