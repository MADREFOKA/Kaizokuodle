'use client'
import { useEffect, useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { leer, guardar } from '@/lib/guardado'
import { nuevoCodigo } from '@/lib/juegos/multijugador'
import type { Mini } from '@/lib/juegos/sala'
import {
  aplicarQS, clasificacion, mini, MIN_JUGADORES, nuevaSalaQS, repartirPersonajes, terminado, vistaQS,
  type AccionQS, type Dificultad, type EstadoQS, type VistaQS,
} from '@/lib/juegos/quienSoy'
import { Buscador } from '../Buscador'
import { Modal } from '../Modal'
import { Retrato } from '../Retrato'
import { Boton } from '../ui'
import { useAnfitrion, useInvitado, type Red } from '../enlinea/red'
import { CAMPO, colorJugador, Esperando, Ficha, ListaEspera, MarcoSala, miId, PanelEnLinea, salaDelEnlace } from '../enlinea/Sala'

const JUEGO = 'quiensoy'
const RUTA = '/quien-soy'
const COLOR = '#2dd4bf'
const CLAVE = 'quiensoy:pantalla'

/** Un solo móvil: cada uno, por turnos, se lo pone en la frente. */
type Frente = {
  nombres: string[]
  asignados: Mini[]
  dificultad: Dificultad
  turno: number
  fase: 'pasar' | 'jugando' | 'resultado' | 'fin'
  inicio: number | null
  resultados: ({ ms: number; ok: boolean } | null)[]
}

type Pantalla =
  | { t: 'menu' }
  | { t: 'frente'; partida: Frente }
  | { t: 'anfitrion'; sala: EstadoQS }
  | { t: 'invitado'; codigo: string; nombre: string }

export function QuienSoy({ personajes }: { personajes: Personaje[] }) {
  const [invitacion] = useState(salaDelEnlace)
  const [pantalla, setPantalla] = useState<Pantalla>(() => {
    const p = leer<Pantalla>(CLAVE, { t: 'menu' })
    if (invitacion && !(p.t === 'invitado' && p.codigo === invitacion)) return { t: 'menu' }
    return p?.t ? p : { t: 'menu' }
  })
  const [id] = useState(miId)
  const ir = (p: Pantalla) => { setPantalla(p); guardar(CLAVE, p) }

  if (pantalla.t === 'frente') return <EnLaFrente partida={pantalla.partida} personajes={personajes} actualizar={(p) => ir(p ? { t: 'frente', partida: p } : { t: 'menu' })} />
  if (pantalla.t === 'anfitrion') {
    return <SalaAnfitrion key={pantalla.sala.codigo} sala={pantalla.sala} id={id} personajes={personajes}
      onGuardar={(sala) => guardar(CLAVE, { t: 'anfitrion', sala })} onSalir={() => ir({ t: 'menu' })} />
  }
  if (pantalla.t === 'invitado') {
    return <SalaInvitado key={pantalla.codigo + pantalla.nombre} codigo={pantalla.codigo} nombre={pantalla.nombre} id={id} personajes={personajes} onSalir={() => ir({ t: 'menu' })} />
  }
  return <Menu invitacion={invitacion} id={id} personajes={personajes} onIr={ir} />
}

const opcion = (activo: boolean) =>
  `rounded-full px-4 py-2 font-bold ring-1 transition ${activo ? 'bg-papel text-mar ring-papel' : 'ring-white/15 text-niebla hover:text-papel hover:ring-white/30'}`

function ElegirDificultad({ valor, onCambiar }: { valor: Dificultad; onCambiar: (d: Dificultad) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-niebla">Personajes</legend>
      <div className="flex flex-wrap gap-2">
        {([[2, 'Muy conocidos'], [3, 'Conocidos'], [5, 'Todos']] as const).map(([d, t]) => (
          <button key={d} type="button" onClick={() => onCambiar(d)} className={opcion(valor === d)}>{t}</button>
        ))}
      </div>
    </fieldset>
  )
}

function Menu({ invitacion, id, personajes, onIr }: { invitacion: string; id: string; personajes: Personaje[]; onIr: (p: Pantalla) => void }) {
  const [dificultad, setDificultad] = useState<Dificultad>(() => leer<Dificultad>('quiensoy:dificultad', 2))
  const [n, setN] = useState(() => Math.min(12, Math.max(2, leer('quiensoy:jugadores', 4))))
  const [nombres, setNombres] = useState<string[]>(() => leer<string[]>('quiensoy:nombres', []))
  const ponerD = (d: Dificultad) => { setDificultad(d); guardar('quiensoy:dificultad', d) }
  const ponerN = (x: number) => { setN(x); guardar('quiensoy:jugadores', x) }
  const ponerJugador = (i: number, v: string) => { const l = [...nombres]; l[i] = v.slice(0, 20); setNombres(l); guardar('quiensoy:nombres', l) }

  const frente = () => {
    const lista = [...Array(n).keys()].map((i) => nombres[i]?.trim() || `Jugador ${i + 1}`)
    onIr({ t: 'frente', partida: {
      nombres: lista, asignados: repartirPersonajes(personajes, n, dificultad).map(mini), dificultad,
      turno: 0, fase: 'pasar', inicio: null, resultados: Array(n).fill(null),
    } })
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5 lg:grid-cols-[1.1fr_1fr]">
      <PanelEnLinea invitacion={invitacion} color={COLOR}
        texto="Uno crea la sala y el resto entra con el código. En tu móvil ves los personajes de todos menos el tuyo."
        onCrear={(nombre) => onIr({ t: 'anfitrion', sala: nuevaSalaQS(nuevoCodigo(4), { id, nombre }, dificultad) })}
        onUnirse={(codigo, nombre) => onIr({ t: 'invitado', codigo, nombre })} />

      <section className="panel space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="font-display text-2xl font-extrabold">Un solo móvil: en la frente</h2>
          <p className="mt-1 text-sm text-niebla">Por turnos, cada uno se pone el móvil en la frente con la pantalla hacia los demás y adivina quién es. Gana quien tarde menos.</p>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">Jugadores</legend>
          <div className="flex items-center gap-3">
            <Boton aria-label="Menos jugadores" disabled={n <= 2} onClick={() => ponerN(n - 1)}>−</Boton>
            <span className="w-10 text-center font-display text-3xl font-extrabold tabular-nums">{n}</span>
            <Boton aria-label="Más jugadores" disabled={n >= 12} onClick={() => ponerN(n + 1)}>+</Boton>
          </div>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...Array(n).keys()].map((i) => (
              <li key={i}>
                <input value={nombres[i] ?? ''} onChange={(e) => ponerJugador(i, e.target.value)} placeholder={`Jugador ${i + 1}`}
                  aria-label={`Nombre del jugador ${i + 1}`} autoComplete="off" maxLength={20} className={CAMPO} />
              </li>
            ))}
          </ol>
        </fieldset>
        <ElegirDificultad valor={dificultad} onCambiar={ponerD} />
        <Boton className="w-full" onClick={frente}>Empezar en este móvil</Boton>
      </section>
    </div>
  )
}

/* ───────────── Sala en línea ───────────── */

function SalaAnfitrion({ sala, id, personajes, onGuardar, onSalir }: { sala: EstadoQS; id: string; personajes: Personaje[]; onGuardar: (s: EstadoQS) => void; onSalir: () => void }) {
  const motor = useMemo(() => {
    const reparto = (n: number, d: Dificultad) => repartirPersonajes(personajes, n, d).map(mini)
    return { aplicar: (s: EstadoQS, quien: string, a: AccionQS) => aplicarQS(s, quien, a, reparto), vista: vistaQS }
  }, [personajes])
  const { v, red, enviar } = useAnfitrion<EstadoQS, AccionQS, VistaQS>(JUEGO, sala, id, motor, onGuardar)
  return (
    <>
      <PantallaSala v={v} red={red} enviar={enviar} codigo={sala.codigo} esAnfitrion personajes={personajes} onSalir={onSalir} />
      <p className="mx-auto mt-4 max-w-lg text-center text-xs text-niebla">Eres el anfitrión: no cierres esta página mientras jugáis, la sala vive en tu móvil.</p>
    </>
  )
}

function SalaInvitado({ codigo, nombre, id, personajes, onSalir }: { codigo: string; nombre: string; id: string; personajes: Personaje[]; onSalir: () => void }) {
  const { v, red, enviar } = useInvitado<AccionQS, VistaQS>(JUEGO, codigo, id, nombre)
  return <PantallaSala v={v} red={red} enviar={enviar} codigo={codigo} esAnfitrion={false} personajes={personajes} onSalir={onSalir} />
}

function PantallaSala({ v, red, enviar, codigo, esAnfitrion, personajes, onSalir }: {
  v: VistaQS | null; red: Red; enviar: (a: AccionQS) => void; codigo: string; esAnfitrion: boolean; personajes: Personaje[]; onSalir: () => void
}) {
  return (
    <MarcoSala codigo={codigo} ruta={RUTA} juego="¿Quién soy?" red={red} invitar={!v || v.fase === 'lobby'} onSalir={onSalir}>
      {v && <Fase v={v} enviar={enviar} esAnfitrion={esAnfitrion} personajes={personajes} />}
    </MarcoSala>
  )
}

const DIFICULTAD = { 2: 'Muy conocidos', 3: 'Conocidos', 5: 'Todos los personajes' } as const

function Fase({ v, enviar, esAnfitrion, personajes }: { v: VistaQS; enviar: (a: AccionQS) => void; esAnfitrion: boolean; personajes: Personaje[] }) {
  const [adivinando, setAdivinando] = useState(false)
  const nombres = v.jugadores.map((j) => j.nombre)
  const anfitrion = nombres[0]

  if (v.fase === 'lobby') {
    const n = v.jugadores.length
    return (
      <section className="panel space-y-5 p-5">
        <ListaEspera jugadores={v.jugadores} yo={v.yo} esAnfitrion={esAnfitrion} onEchar={(i) => enviar({ t: 'echar', i })} min={MIN_JUGADORES} />
        {esAnfitrion ? (
          <>
            <ElegirDificultad valor={v.dificultad} onCambiar={(d) => enviar({ t: 'dificultad', d })} />
            <Boton variante="primario" className="w-full text-lg" disabled={n < MIN_JUGADORES} onClick={() => enviar({ t: 'empezar' })}>Empezar con {n} jugadores</Boton>
          </>
        ) : (
          <div className="space-y-1 rounded-xl bg-mar/50 p-4 text-sm">
            <p>{DIFICULTAD[v.dificultad]}</p>
            <Esperando>Esperando a que {anfitrion} empiece la partida…</Esperando>
          </div>
        )}
      </section>
    )
  }

  if (v.fase === 'fin') {
    return (
      <section aria-live="polite" className="anim-pop panel panel-acento space-y-4 p-5" style={{ '--acento': COLOR } as React.CSSProperties}>
        <h2 className="text-center font-display text-3xl font-extrabold">Clasificación</h2>
        <ol className="space-y-2">
          {clasificacion(v).map((i, k) => (
            <li key={i} className="flex items-center gap-3 rounded-xl bg-mar/50 p-2.5">
              <span className="w-7 text-center font-display text-xl font-extrabold text-berry">{v.acierto[i] != null ? `${k + 1}º` : '—'}</span>
              <Retrato src={v.personajes[i]?.imagen ?? null} alt="" size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold" style={{ color: colorJugador(i) }}>{nombres[i]}</span>
                <span className="block truncate text-sm text-niebla">
                  Era {v.personajes[i]?.nombre} · {v.acierto[i] != null ? `${v.fallos[i]} ${v.fallos[i] === 1 ? 'fallo' : 'fallos'}` : v.rendido[i] ? 'se rindió' : 'no lo adivinó'}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {esAnfitrion ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Boton variante="primario" onClick={() => enviar({ t: 'otra' })}>Otra partida</Boton>
            <Boton onClick={() => enviar({ t: 'lobby' })}>Volver a la sala</Boton>
          </div>
        ) : <Esperando>{anfitrion} decide si jugáis otra.</Esperando>}
      </section>
    )
  }

  const miTurno = v.turno === v.yo
  const acabe = terminado(v, v.yo)
  const delTurno = v.personajes[v.turno]

  return (
    <div className="space-y-4">
      <section key={v.turno} className="anim-entrar panel panel-acento space-y-3 p-5 text-center" style={{ '--acento': colorJugador(v.turno) } as React.CSSProperties}>
        {miTurno ? (
          <>
            <p className="font-display text-3xl font-extrabold">¡Te toca!</p>
            <p className="text-niebla">Haz una pregunta de sí o no sobre tu personaje, o intenta adivinarlo.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Boton variante="primario" onClick={() => setAdivinando(true)}>Adivinar quién soy</Boton>
              <Boton onClick={() => enviar({ t: 'pasar' })}>Ya he preguntado: pasar turno</Boton>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm font-bold uppercase tracking-widest text-niebla">Turno de</p>
            <p className="font-display text-3xl font-extrabold" style={{ color: colorJugador(v.turno) }}>{nombres[v.turno]}</p>
            {delTurno && (
              <p className="flex items-center justify-center gap-2 text-niebla">
                Responded sobre <Retrato src={delTurno.imagen} alt="" size={32} /><strong className="text-papel">{delTurno.nombre}</strong>
              </p>
            )}
            {esAnfitrion && <button type="button" onClick={() => enviar({ t: 'pasar' })} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Pasar su turno</button>}
          </>
        )}
      </section>

      {v.registro[0] && (
        <p key={v.registro.length + v.registro[0].nombre} aria-live="polite"
          className={`anim-pop rounded-xl px-4 py-2.5 text-center text-sm ${v.registro[0].ok ? 'bg-acierto/20 ring-1 ring-acierto' : 'bg-sombrero/15 ring-1 ring-sombrero/60'}`}>
          <strong>{nombres[v.registro[0].j]}</strong> {v.registro[0].ok ? `¡ha acertado! Era ${v.registro[0].nombre}.` : `dijo «${v.registro[0].nombre}»… y no es.`}
        </p>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {v.jugadores.map((j, i) => {
          const p = v.personajes[i]
          const fin = v.acierto[i] != null || v.rendido[i]
          return (
            <li key={j.id} className="panel flex flex-col items-center gap-2 p-3 text-center"
              style={v.turno === i ? { outline: `2px solid ${colorJugador(i)}`, outlineOffset: 2 } : undefined}>
              <Ficha nombre={i === v.yo ? `${j.nombre} (tú)` : j.nombre} i={i}>
                {!j.conectado && <span className="text-xs text-parcial">sin conexión</span>}
              </Ficha>
              {p ? (
                <>
                  <Retrato src={p.imagen} alt="" size={72} />
                  <span className={`font-display font-bold leading-tight ${fin ? 'text-niebla' : ''}`}>{p.nombre}</span>
                </>
              ) : (
                <>
                  <span aria-hidden className="carta-dorso grid size-18 place-items-center rounded-full font-display text-4xl font-extrabold">?</span>
                  <span className="font-display font-bold text-niebla">¿Quién eres?</span>
                </>
              )}
              <span className="text-xs text-niebla">
                {v.acierto[i] != null ? <span className="font-bold text-acierto">✓ Acertó ({v.acierto[i]}º)</span>
                  : v.rendido[i] ? 'Se rindió' : v.fallos[i] ? `${v.fallos[i]} ${v.fallos[i] === 1 ? 'fallo' : 'fallos'}` : '\u00a0'}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
        {acabe ? <p className="text-niebla">Ya has terminado: ayuda a los demás respondiendo.</p>
          : <button type="button" onClick={() => enviar({ t: 'rendirse' })} className="text-niebla underline underline-offset-4 hover:text-papel">Me rindo</button>}
        {esAnfitrion && <button type="button" onClick={() => enviar({ t: 'terminar' })} className="text-niebla underline underline-offset-4 hover:text-papel">Terminar partida</button>}
      </div>

      <Modal abierto={adivinando && miTurno} onCerrar={() => setAdivinando(false)} titulo="¿Quién eres?">
        <Buscador opciones={personajes} autoFocus onElegir={(p) => { enviar({ t: 'intento', id: p.id, nombre: p.nombre }); setAdivinando(false) }} />
        <p className="mt-3 text-sm text-niebla">Si fallas, pierdes el turno.</p>
      </Modal>
    </div>
  )
}

/* ───────────── Un solo móvil: en la frente ───────────── */

const tiempo = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

function Cronometro({ desde }: { desde: number }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 500); return () => clearInterval(t) }, [])
  return <span className="font-display text-2xl font-extrabold tabular-nums">{tiempo(ahora - desde)}</span>
}

function EnLaFrente({ partida: p, personajes, actualizar }: { partida: Frente; personajes: Personaje[]; actualizar: (p: Frente | null) => void }) {
  const nombre = p.nombres[p.turno]
  const pj = p.asignados[p.turno]

  const acabar = (ok: boolean) => {
    const resultados = p.resultados.map((r, i) => (i === p.turno ? { ms: Date.now() - (p.inicio ?? Date.now()), ok } : r))
    actualizar({ ...p, resultados, fase: 'resultado' })
  }
  const siguiente = () => (p.turno + 1 >= p.nombres.length ? actualizar({ ...p, fase: 'fin' }) : actualizar({ ...p, turno: p.turno + 1, fase: 'pasar', inicio: null }))
  const otra = () => actualizar({
    ...p, asignados: repartirPersonajes(personajes, p.nombres.length, p.dificultad).map(mini),
    turno: 0, fase: 'pasar', inicio: null, resultados: Array(p.nombres.length).fill(null),
  })

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {p.fase === 'pasar' && (
        <section key={p.turno} className="anim-entrar panel space-y-4 p-6 text-center">
          <p className="text-sm text-niebla">Jugador {p.turno + 1} de {p.nombres.length}</p>
          <p className="font-display text-3xl font-extrabold" style={{ color: colorJugador(p.turno) }}>Turno de {nombre}</p>
          <p className="text-niebla">Sin mirar la pantalla, pulsa el botón y ponte el móvil en la frente con la pantalla hacia los demás. Pregunta cosas de sí o no hasta adivinar quién eres.</p>
          <Boton variante="primario" className="w-full text-lg" onClick={() => actualizar({ ...p, fase: 'jugando', inicio: Date.now() })}>Estoy listo</Boton>
        </section>
      )}

      {p.fase === 'jugando' && p.inicio && (
        <section className="anim-carta panel panel-acento flex min-h-[70dvh] flex-col items-center justify-between gap-4 p-6 text-center" style={{ '--acento': COLOR } as React.CSSProperties}>
          <Cronometro desde={p.inicio} />
          <div className="flex flex-col items-center gap-4">
            <Retrato src={pj.imagen} alt="" size={150} />
            <p className="font-display text-5xl font-extrabold leading-none text-balance sm:text-6xl">{pj.nombre}</p>
          </div>
          <div className="grid w-full gap-2">
            <p className="text-sm text-niebla">Los demás: responded sí o no a {nombre}.</p>
            <Boton variante="primario" className="py-4 text-xl" onClick={() => acabar(true)}>¡Lo ha adivinado!</Boton>
            <Boton onClick={() => acabar(false)}>Se rinde</Boton>
          </div>
        </section>
      )}

      {p.fase === 'resultado' && p.resultados[p.turno] && (
        <section className="anim-pop panel space-y-4 p-6 text-center">
          <Retrato src={pj.imagen} alt="" size={96} />
          <p className="font-display text-2xl font-extrabold">{nombre} era {pj.nombre}</p>
          <p className={p.resultados[p.turno]!.ok ? 'text-acierto' : 'text-niebla'}>
            {p.resultados[p.turno]!.ok ? `Lo ha adivinado en ${tiempo(p.resultados[p.turno]!.ms)}.` : 'Se ha rendido.'}
          </p>
          <Boton variante="primario" className="w-full" onClick={siguiente}>{p.turno + 1 >= p.nombres.length ? 'Ver clasificación' : `Siguiente: ${p.nombres[p.turno + 1]}`}</Boton>
        </section>
      )}

      {p.fase === 'fin' && (
        <section aria-live="polite" className="anim-pop panel panel-acento space-y-4 p-5" style={{ '--acento': COLOR } as React.CSSProperties}>
          <h2 className="text-center font-display text-3xl font-extrabold">Clasificación</h2>
          <ol className="space-y-2">
            {p.nombres.map((_, i) => i).sort((a, b) => (p.resultados[a]?.ok ? p.resultados[a]!.ms : 1e12) - (p.resultados[b]?.ok ? p.resultados[b]!.ms : 1e12)).map((i, k) => (
              <li key={i} className="flex items-center gap-3 rounded-xl bg-mar/50 p-2.5">
                <span className="w-7 text-center font-display text-xl font-extrabold text-berry">{p.resultados[i]?.ok ? `${k + 1}º` : '—'}</span>
                <Retrato src={p.asignados[i].imagen} alt="" size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold" style={{ color: colorJugador(i) }}>{p.nombres[i]}</span>
                  <span className="block truncate text-sm text-niebla">Era {p.asignados[i].nombre}</span>
                </span>
                <span className="font-display font-bold tabular-nums">{p.resultados[i]?.ok ? tiempo(p.resultados[i]!.ms) : 'Se rindió'}</span>
              </li>
            ))}
          </ol>
          <div className="grid gap-2 sm:grid-cols-2">
            <Boton variante="primario" onClick={otra}>Otra partida</Boton>
            <Boton onClick={() => actualizar(null)}>Cambiar jugadores</Boton>
          </div>
        </section>
      )}

      {p.fase !== 'fin' && (
        <p className="text-center"><button type="button" onClick={() => actualizar(null)} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Salir</button></p>
      )}
    </div>
  )
}
