'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { leer, guardar } from '@/lib/guardado'
import { codigoImpostor, leerCodigoImpostor, nuevoCodigo, repartoImpostor, type AjustesImpostor, type Carta } from '@/lib/juegos/multijugador'
import { Retrato } from '../Retrato'
import { Boton } from '../ui'

type Partida =
  | { modo: 'uno'; semilla: string; ajustes: AjustesImpostor; ronda: number }
  | { modo: 'varios'; codigo: string; base: string; ajustes: AjustesImpostor; ronda: number; jugador: number | null }

const CLAVE = 'impostor:partida'
const AJUSTES: AjustesImpostor = { jugadores: 5, impostores: 1, tipo: 'pista', dificultad: 3 }

export function Impostor({ personajes }: { personajes: Personaje[] }) {
  const [partida, setPartida] = useState<Partida | null>(() => leer<Partida | null>(CLAVE, null))
  const actualizar = (p: Partida | null) => { setPartida(p); guardar(CLAVE, p) }
  if (!partida) return <Preparar onEmpezar={actualizar} />
  return partida.modo === 'uno'
    ? <UnMovil personajes={personajes} partida={partida} actualizar={actualizar} />
    : <VariosMoviles personajes={personajes} partida={partida} actualizar={actualizar} />
}

function Preparar({ onEmpezar }: { onEmpezar: (p: Partida) => void }) {
  const [a, setA] = useState<AjustesImpostor>(() => leer('impostor:ajustes', AJUSTES))
  const [codigo, setCodigo] = useState('')
  const cambiar = (x: Partial<AjustesImpostor>) => {
    const n = { ...a, ...x }
    if (n.impostores >= n.jugadores - 1) n.impostores = 1
    setA(n); guardar('impostor:ajustes', n)
  }
  const unido = leerCodigoImpostor(codigo)
  const opcion = (activo: boolean) => `rounded-full px-4 py-2 font-bold ring-1 transition ${activo ? 'bg-papel text-mar ring-papel' : 'ring-tinta-2 text-niebla hover:text-papel'}`
  return (
    <div className="mx-auto grid max-w-3xl gap-4 md:grid-cols-[3fr_2fr]">
      <section className="space-y-4 rounded-2xl bg-tinta/90 p-5 backdrop-blur">
        <h2 className="font-display text-xl font-bold">Nueva partida</h2>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">Jugadores</legend>
          <div className="flex items-center gap-3">
            <Boton aria-label="Menos jugadores" disabled={a.jugadores <= 3} onClick={() => cambiar({ jugadores: a.jugadores - 1 })}>−</Boton>
            <span className="w-10 text-center font-display text-3xl font-extrabold tabular-nums">{a.jugadores}</span>
            <Boton aria-label="Más jugadores" disabled={a.jugadores >= 12} onClick={() => cambiar({ jugadores: a.jugadores + 1 })}>+</Boton>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">Impostores</legend>
          <div className="flex gap-2">
            {[1, 2].map((n) => <button key={n} type="button" disabled={n >= a.jugadores - 1} onClick={() => cambiar({ impostores: n })} className={`${opcion(a.impostores === n)} disabled:opacity-30`}>{n}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">El impostor recibe</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => cambiar({ tipo: 'pista' })} className={opcion(a.tipo === 'pista')}>Una pista</button>
            <button type="button" onClick={() => cambiar({ tipo: 'parecido' })} className={opcion(a.tipo === 'parecido')}>Un personaje parecido</button>
          </div>
          <p className="mt-2 text-sm text-niebla">
            {a.tipo === 'pista' ? 'Sabe que es el impostor y recibe un dato del personaje.' : 'Recibe otro personaje relacionado y no sabe que es el impostor.'}
          </p>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">Personajes</legend>
          <div className="flex flex-wrap gap-2">
            {([[2, 'Muy conocidos'], [3, 'Conocidos'], [5, 'Todos']] as const).map(([d, t]) => (
              <button key={d} type="button" onClick={() => cambiar({ dificultad: d })} className={opcion(a.dificultad === d)}>{t}</button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2 pt-2">
          <Boton variante="primario" onClick={() => onEmpezar({ modo: 'uno', semilla: nuevoCodigo(6), ajustes: a, ronda: 1 })}>Jugar con este móvil</Boton>
          <Boton variante="acento" onClick={() => { const base = nuevoCodigo(); onEmpezar({ modo: 'varios', base, codigo: codigoImpostor(base, a), ajustes: a, ronda: 1, jugador: null }) }}>Cada uno en su móvil</Boton>
        </div>
      </section>
      <form className="flex flex-col gap-3 rounded-2xl bg-tinta/90 p-5 backdrop-blur"
        onSubmit={(e) => { e.preventDefault(); if (unido) onEmpezar({ modo: 'varios', base: unido.base, codigo: codigoImpostor(unido.base, unido.ajustes), ajustes: unido.ajustes, ronda: 1, jugador: null }) }}>
        <h2 className="font-display text-xl font-bold">Unirse</h2>
        <label htmlFor="codigo-impostor" className="text-sm text-niebla">Escribe el código que te diga quien ha creado la partida.</label>
        <input id="codigo-impostor" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9))}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="QKTR5P1N"
          className="w-full rounded-xl border-2 border-tinta-2 bg-mar px-3 py-3 text-center font-display text-2xl font-extrabold tracking-[0.2em] focus:border-berry focus-visible:outline-none" />
        <p className="min-h-5 text-sm text-niebla">
          {unido ? `${unido.ajustes.jugadores} jugadores · ${unido.ajustes.impostores} impostor${unido.ajustes.impostores > 1 ? 'es' : ''} · ${unido.ajustes.tipo === 'pista' ? 'pista' : 'personaje parecido'}` : codigo.length >= 7 ? 'Ese código no es válido.' : ''}
        </p>
        <Boton type="submit" variante="acento" disabled={!unido}>Unirse</Boton>
      </form>
    </div>
  )
}

/** Un solo móvil que se va pasando: cada jugador destapa su carta y la vuelve a tapar. */
function UnMovil({ personajes, partida, actualizar }: { personajes: Personaje[]; partida: Extract<Partida, { modo: 'uno' }>; actualizar: (p: Partida | null) => void }) {
  const { ajustes: a } = partida
  const reparto = useMemo(() => repartoImpostor(personajes, `${partida.semilla}#${partida.ronda}`, a), [personajes, partida.semilla, partida.ronda, a])
  const [turno, setTurno] = useState(0)
  const [visible, setVisible] = useState(false)
  const [revelado, setRevelado] = useState(false)
  const nuevaRonda = () => { actualizar({ ...partida, ronda: partida.ronda + 1 }); setTurno(0); setVisible(false); setRevelado(false) }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Barra ronda={partida.ronda} onSalir={() => actualizar(null)} />
      {turno < a.jugadores ? (
        <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
          <p className="font-display text-2xl font-extrabold">Jugador {turno + 1}</p>
          {visible ? (
            <>
              <VerCarta carta={reparto.carta(turno)} />
              <Boton variante="primario" className="w-full" onClick={() => { setVisible(false); setTurno(turno + 1) }}>
                {turno + 1 < a.jugadores ? `Tapar y pasar al jugador ${turno + 2}` : 'Tapar y empezar'}
              </Boton>
            </>
          ) : (
            <>
              <p className="text-niebla">Coge el móvil y que nadie más mire.</p>
              <Boton variante="acento" className="w-full" onClick={() => setVisible(true)}>Ver mi carta</Boton>
            </>
          )}
          <p className="text-sm text-niebla">{turno + 1} de {a.jugadores}</p>
        </section>
      ) : (
        <Final reparto={reparto} revelado={revelado} onRevelar={() => setRevelado(true)} onNueva={nuevaRonda} />
      )}
    </div>
  )
}

/** Cada jugador en su móvil con el mismo código: elige su número y ve solo su carta. */
function VariosMoviles({ personajes, partida, actualizar }: { personajes: Personaje[]; partida: Extract<Partida, { modo: 'varios' }>; actualizar: (p: Partida | null) => void }) {
  const { ajustes: a } = partida
  const reparto = useMemo(() => repartoImpostor(personajes, `${partida.codigo}#${partida.ronda}`, a), [personajes, partida.codigo, partida.ronda, a])
  const [visible, setVisible] = useState(false)
  const [revelado, setRevelado] = useState(false)
  const ronda = (n: number) => { actualizar({ ...partida, ronda: Math.max(1, n) }); setVisible(false); setRevelado(false) }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-2xl bg-tinta/80 px-5 py-3 text-center backdrop-blur">
        <p className="text-niebla">Código <strong className="ml-1 font-display text-2xl font-extrabold tracking-[0.15em] text-berry">{partida.codigo}</strong></p>
        <p className="text-sm text-niebla">{a.jugadores} jugadores. Todos tenéis que estar en la misma ronda.</p>
      </div>
      <Barra ronda={partida.ronda} onSalir={() => actualizar(null)} onCambiarRonda={ronda} />
      {partida.jugador === null ? (
        <section className="space-y-3 rounded-2xl bg-tinta/90 p-5 text-center backdrop-blur">
          <p className="text-lg">¿Qué número eres? Repartíos los números sin repetir.</p>
          <div className="grid grid-cols-4 gap-2">
            {[...Array(a.jugadores).keys()].map((i) => (
              <Boton key={i} onClick={() => actualizar({ ...partida, jugador: i })}>{i + 1}</Boton>
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
          <p className="font-display text-2xl font-extrabold">Jugador {partida.jugador + 1}
            <button type="button" onClick={() => actualizar({ ...partida, jugador: null })} className="ml-3 align-middle text-sm font-normal text-niebla underline">cambiar</button>
          </p>
          {visible ? <VerCarta carta={reparto.carta(partida.jugador)} /> : <p className="text-niebla">Que nadie más mire tu pantalla.</p>}
          <Boton variante={visible ? 'secundario' : 'acento'} className="w-full" onClick={() => setVisible((v) => !v)}>{visible ? 'Tapar' : 'Ver mi carta'}</Boton>
          <p className="text-sm">Empieza hablando el <strong>jugador {reparto.empieza + 1}</strong>.</p>
        </section>
      )}
      <Final reparto={reparto} revelado={revelado} onRevelar={() => setRevelado(true)} onNueva={() => ronda(partida.ronda + 1)} sinEmpieza />
    </div>
  )
}

function VerCarta({ carta }: { carta: Carta }) {
  if (carta.pista) {
    return (
      <div className="space-y-2 rounded-2xl bg-sombrero/20 p-5 ring-2 ring-sombrero">
        <p className="font-display text-3xl font-extrabold text-sombrero">Eres el impostor</p>
        <p className="text-lg">Pista: {carta.pista}</p>
        <p className="text-sm text-niebla">Disimula y averigua el personaje por lo que digan los demás.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-mar/60 p-5">
      <Retrato src={carta.personaje?.imagen ?? null} alt="" size={120} />
      <p className="font-display text-3xl font-extrabold">{carta.personaje?.nombre}</p>
      <p className="text-sm text-niebla">Describe a tu personaje sin decir su nombre.</p>
    </div>
  )
}

function Final({ reparto, revelado, onRevelar, onNueva, sinEmpieza }: {
  reparto: ReturnType<typeof repartoImpostor>; revelado: boolean; onRevelar: () => void; onNueva: () => void; sinEmpieza?: boolean
}) {
  const [confirmar, setConfirmar] = useState(false)
  const lista = [...reparto.impostores].sort((x, y) => x - y).map((i) => i + 1)
  return (
    <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
      {!sinEmpieza && <p className="font-display text-2xl font-extrabold">Empieza el jugador {reparto.empieza + 1}</p>}
      {!sinEmpieza && <p className="text-niebla">Por turnos, decid una palabra o frase sobre vuestro personaje. Después votad al impostor.</p>}
      {revelado ? (
        <div className="space-y-2">
          <p className="text-lg">{lista.length > 1 ? 'Los impostores eran los jugadores' : 'El impostor era el jugador'} <strong className="text-sombrero">{lista.join(' y ')}</strong>.</p>
          <p className="flex items-center justify-center gap-2">El personaje era <Retrato src={reparto.secreto.imagen} alt="" size={32} /><strong>{reparto.secreto.nombre}</strong>.</p>
          <Boton variante="primario" onClick={onNueva}>Nueva ronda</Boton>
        </div>
      ) : confirmar ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span>¿Habéis votado ya?</span>
          <Boton variante="primario" onClick={onRevelar}>Sí, revelar</Boton>
          <Boton onClick={() => setConfirmar(false)}>Todavía no</Boton>
        </div>
      ) : (
        <Boton onClick={() => setConfirmar(true)}>Revelar al impostor</Boton>
      )}
    </section>
  )
}

function Barra({ ronda, onSalir, onCambiarRonda }: { ronda: number; onSalir: () => void; onCambiarRonda?: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between text-sm text-niebla">
      <span className="flex items-center gap-2">
        Ronda <strong className="text-papel tabular-nums">{ronda}</strong>
        {onCambiarRonda && <>
          <button type="button" aria-label="Ronda anterior" disabled={ronda <= 1} onClick={() => onCambiarRonda(ronda - 1)} className="grid size-7 place-items-center rounded-md ring-1 ring-tinta-2 disabled:opacity-30">−</button>
          <button type="button" aria-label="Ronda siguiente" onClick={() => onCambiarRonda(ronda + 1)} className="grid size-7 place-items-center rounded-md ring-1 ring-tinta-2">+</button>
        </>}
      </span>
      <button type="button" onClick={onSalir} className="underline underline-offset-4 hover:text-papel">Cambiar ajustes</button>
    </div>
  )
}
