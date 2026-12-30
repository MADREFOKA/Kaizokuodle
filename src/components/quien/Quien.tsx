'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { leer, guardar } from '@/lib/guardado'
import { bancoDeCondiciones, type Condicion } from '@/lib/juegos/condiciones'
import { pregunta, preguntasUtiles, tableroQuien } from '@/lib/juegos/multijugador'
import { formatoBerry } from '@/lib/texto'
import { Retrato } from '../Retrato'
import { Modal } from '../Modal'
import { CabeceraSala, Sala } from '../Sala'
import { Boton } from '../ui'

/** Estado guardado por código: si recargas, sigues donde ibas. */
type Partida = { codigo: string; secreto: number | null; tumbados: number[]; apuntes: { p: string; si: boolean }[] }
const CLAVE = 'quien:partida'

export function Quien({ personajes }: { personajes: Personaje[] }) {
  const [partida, setPartida] = useState<Partida | null>(() => leer<Partida | null>(CLAVE, null))
  const actualizar = (p: Partida | null) => { setPartida(p); guardar(CLAVE, p) }

  if (!partida) {
    return <Sala texto="Se repartirán 20 personajes al azar. Dicta el código a tu rival para que vea los mismos."
      onEntrar={(codigo) => actualizar({ codigo, secreto: null, tumbados: [], apuntes: [] })} />
  }
  return <Tablero personajes={personajes} partida={partida} actualizar={actualizar} />
}

function Tablero({ personajes, partida, actualizar }: { personajes: Personaje[]; partida: Partida; actualizar: (p: Partida | null) => void }) {
  const tablero = useMemo(() => tableroQuien(personajes, partida.codigo), [personajes, partida.codigo])
  const banco = useMemo(() => bancoDeCondiciones(personajes, 1), [personajes])
  const [ver, setVer] = useState<Personaje | null>(null)
  const [panel, setPanel] = useState<'preguntar' | 'responder' | null>(null)
  const [mostrarSecreto, setMostrarSecreto] = useState(false)

  const secreto = tablero.find((p) => p.id === partida.secreto) ?? null
  const tumbados = new Set(partida.tumbados)
  const quedan = tablero.filter((p) => !tumbados.has(p.id) && p.id !== partida.secreto)

  const alternar = (id: number) => actualizar({ ...partida, tumbados: tumbados.has(id) ? partida.tumbados.filter((x) => x !== id) : [...partida.tumbados, id] })

  // Apuntar la respuesta del rival tumba a los que no encajan.
  const apuntar = (c: Condicion, si: boolean) => {
    const fuera = tablero.filter((p) => p.id !== partida.secreto && c.cumple(p) !== si).map((p) => p.id)
    actualizar({ ...partida, tumbados: [...new Set([...partida.tumbados, ...fuera])], apuntes: [...partida.apuntes, { p: pregunta(c), si }] })
    setPanel(null)
  }

  if (!secreto) {
    return (
      <div className="space-y-5">
        <CabeceraSala codigo={partida.codigo} onSalir={() => actualizar(null)} />
        <p className="text-center text-lg">Elige tu personaje secreto. Tu rival tendrá que adivinarlo.</p>
        <Cuadricula>
          {tablero.map((p) => (
            <Carta key={p.id} p={p} onClick={() => actualizar({ ...partida, secreto: p.id })} etiqueta={`Elegir a ${p.nombre}`} />
          ))}
        </Cuadricula>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <CabeceraSala codigo={partida.codigo} onSalir={() => actualizar(null)}>
        <p className="text-niebla">Quedan <strong className="tabular-nums text-papel">{quedan.length}</strong></p>
      </CabeceraSala>

      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => setMostrarSecreto((v) => !v)}
          className="flex items-center gap-3 panel py-2 pl-2 pr-4 ring-2 ring-berry/60">
          {mostrarSecreto ? <Retrato src={secreto.imagen} alt="" size={44} /> : <span className="grid size-11 place-items-center rounded-md bg-tinta-2 font-display text-xl">?</span>}
          <span className="text-left leading-tight">
            <span className="block text-xs text-niebla">Tu personaje {mostrarSecreto ? '(pulsa para ocultar)' : '(pulsa para ver)'}</span>
            <span className="font-display font-bold">{mostrarSecreto ? secreto.nombre : '• • • • •'}</span>
          </span>
        </button>
        <Boton variante="acento" onClick={() => setPanel('preguntar')}>Apuntar respuesta</Boton>
        <Boton onClick={() => setPanel('responder')}>Responder a mi rival</Boton>
      </div>

      <Cuadricula>
        {tablero.map((p) => p.id === partida.secreto ? (
          <Carta key={p.id} p={p} mio onClick={() => setVer(p)} etiqueta={`${p.nombre} (tu personaje)`} />
        ) : (
          <Carta key={p.id} p={p} tumbado={tumbados.has(p.id)} onClick={() => alternar(p.id)}
            onInfo={() => setVer(p)} etiqueta={`${tumbados.has(p.id) ? 'Levantar' : 'Tumbar'} a ${p.nombre}`} />
        ))}
      </Cuadricula>

      {quedan.length === 1 && (
        <p className="mx-auto w-fit rounded-2xl bg-berry/15 px-5 py-3 text-center ring-1 ring-berry/50">
          Solo te queda <strong>{quedan[0].nombre}</strong>. ¡Díselo a tu rival!
        </p>
      )}

      {partida.apuntes.length > 0 && (
        <details className="mx-auto max-w-2xl panel p-4">
          <summary className="cursor-pointer font-bold">Tus preguntas ({partida.apuntes.length})</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {partida.apuntes.map((a, i) => <li key={i}>{a.p} <strong className={a.si ? 'text-acierto' : 'text-fallo'}>{a.si ? 'Sí' : 'No'}</strong></li>)}
          </ul>
        </details>
      )}

      <Modal abierto={panel === 'preguntar'} onCerrar={() => setPanel(null)} titulo="¿Qué le has preguntado?">
        <p className="mb-3 text-sm text-niebla">Elige la pregunta y lo que te ha contestado: se tumbarán solos los que no encajen.</p>
        <ListaPreguntas banco={banco} quedan={quedan} render={(c) => (
          <span className="flex gap-1">
            <Boton className="!px-3 !py-1 text-sm" onClick={() => apuntar(c, true)}>Sí</Boton>
            <Boton className="!px-3 !py-1 text-sm" onClick={() => apuntar(c, false)}>No</Boton>
          </span>
        )} />
      </Modal>

      <Modal abierto={panel === 'responder'} onCerrar={() => setPanel(null)} titulo="¿Qué te ha preguntado?">
        <p className="mb-3 text-sm text-niebla">Busca la pregunta y verás qué responder para {secreto.nombre}.</p>
        <ListaPreguntas banco={banco} quedan={tablero} render={(c) => (
          <strong className={`rounded-full px-3 py-1 text-sm ${c.cumple(secreto) ? 'bg-acierto' : 'bg-fallo'}`}>{c.cumple(secreto) ? 'Sí' : 'No'}</strong>
        )} />
      </Modal>

      <Modal abierto={!!ver} onCerrar={() => setVer(null)} titulo={ver?.nombre ?? ''}>
        {ver && <Ficha p={ver} />}
      </Modal>
    </div>
  )
}

function Cuadricula({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto grid max-w-4xl grid-cols-4 gap-2 sm:grid-cols-5">{children}</div>
}

function Carta({ p, tumbado, mio, onClick, onInfo, etiqueta }: { p: Personaje; tumbado?: boolean; mio?: boolean; onClick: () => void; onInfo?: () => void; etiqueta: string }) {
  return (
    <div className="relative">
      <button type="button" onClick={onClick} aria-label={etiqueta} aria-pressed={tumbado}
        className={`ficha flex w-full flex-col items-center gap-1 rounded-xl p-2 text-center transition-[opacity,scale,transform,background-color,filter] duration-300 ease-[var(--ease-out)] [transform-style:preserve-3d] ${mio ? 'bg-berry/25 ring-2 ring-berry' : tumbado ? 'bg-black/40 opacity-35 grayscale motion-safe:scale-90 motion-safe:rotate-x-12' : 'bg-tinta hover:bg-tinta-2'}`}>
        <Retrato src={p.imagen} alt="" size={64} />
        <span className="line-clamp-2 min-h-[2lh] text-xs font-bold leading-tight sm:text-sm">{p.nombre}</span>
      </button>
      {onInfo && (
        <button type="button" onClick={onInfo} aria-label={`Ver datos de ${p.nombre}`}
          className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-mar/80 text-xs text-niebla hover:text-papel">i</button>
      )}
    </div>
  )
}

function ListaPreguntas({ banco, quedan, render }: { banco: Condicion[]; quedan: Personaje[]; render: (c: Condicion) => React.ReactNode }) {
  const [filtro, setFiltro] = useState('')
  const lista = preguntasUtiles(banco, quedan).filter(({ c }) => pregunta(c).toLowerCase().includes(filtro.toLowerCase())).slice(0, filtro ? 200 : 60)
  return (
    <div className="space-y-2">
      <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar pregunta…" aria-label="Buscar pregunta"
        className="w-full rounded-xl border-2 border-tinta-2 bg-mar px-3 py-2 focus:border-berry focus-visible:outline-none" />
      <ul className="max-h-[55vh] space-y-1 overflow-y-auto pr-1">
        {lista.map(({ c }) => (
          <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-tinta-2/60">
            <span className="text-sm">{pregunta(c)}</span>{render(c)}
          </li>
        ))}
        {!lista.length && <li className="text-sm text-niebla">No hay preguntas que encajen.</li>}
      </ul>
    </div>
  )
}

function Ficha({ p }: { p: Personaje }) {
  const filas = [
    ['Afiliación', p.afiliaciones.join(', ') || 'Ninguna'],
    ['Raza', p.razas.join(', ') || 'Desconocida'],
    ['Fruta', p.frutas.join(', ') || 'Ninguna'],
    ['Haki', p.haki.join(', ') || 'Ninguno'],
    ['Origen', p.islaOrigen ?? p.origen ?? 'Desconocido'],
    ['Recompensa', p.recompensa ? formatoBerry(p.recompensa) : 'Ninguna'],
    ['Debut', p.debutArco ? `${p.debutArco}, cap. ${p.debutCap}` : 'Desconocido'],
    ['Estado', p.estado ?? 'Desconocido'],
  ]
  return (
    <div className="flex gap-4">
      <Retrato src={p.imagen} alt="" size={88} />
      <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {filas.map(([k, v]) => <div key={k} className="contents"><dt className="text-niebla">{k}</dt><dd>{v}</dd></div>)}
      </dl>
    </div>
  )
}
