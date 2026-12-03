'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { hash } from '@/lib/azar'
import { leer, guardar } from '@/lib/guardado'
import { limpiarCodigo, nuevoCodigo, repartoImpostor, type AjustesImpostor } from '@/lib/juegos/multijugador'
import { empieza, ganador, nuevoEstado, recuento, vivos, type Estado } from '@/lib/juegos/impostor'
import { limpiarNombre, nuevaSala, type Config, type EstadoSala } from '@/lib/juegos/impostorSala'
import { Retrato } from '../Retrato'
import { Boton } from '../ui'
import { Ajustes } from './Ajustes'
import { PantallaSala, useAnfitrion, useInvitado, VerCarta } from './EnLinea'

/** Partida en un solo móvil que se va pasando. */
type Partida = { codigo: string; ajustes: AjustesImpostor; nombres: string[]; estado: Estado }

type Pantalla =
  | { t: 'menu' }
  | { t: 'uno'; partida: Partida }
  | { t: 'anfitrion'; sala: EstadoSala }
  | { t: 'invitado'; codigo: string; nombre: string }

const CLAVE = 'impostor:pantalla'
const CONFIG: Config = { impostores: 1, tipo: 'pista', dificultad: 3 }
const nombresPorDefecto = (n: number, previos: string[] = []) => [...Array(n).keys()].map((i) => previos[i]?.trim() || `Jugador ${i + 1}`)

/** Identificador de este móvil: sirve para volver a la sala con el mismo sitio si se corta. */
function miId() {
  let id = leer<string>('impostor:id', '')
  if (!id) { id = nuevoCodigo(12); guardar('impostor:id', id) }
  return id
}

/** Código de sala del enlace (?sala=XXXX), si se ha entrado por una invitación. */
function salaDelEnlace() {
  try {
    const c = limpiarCodigo(new URLSearchParams(location.search).get('sala') ?? '').slice(0, 4)
    if (c) history.replaceState(null, '', location.pathname)
    return c.length === 4 ? c : ''
  } catch { return '' }
}

export function Impostor({ personajes }: { personajes: Personaje[] }) {
  const [invitacion] = useState(salaDelEnlace)
  const [pantalla, setPantalla] = useState<Pantalla>(() => {
    const p = leer<Pantalla>(CLAVE, { t: 'menu' })
    if (invitacion && !(p.t === 'invitado' && p.codigo === invitacion)) return { t: 'menu' }
    return p?.t ? p : { t: 'menu' }
  })
  const [id] = useState(miId)
  const ir = (p: Pantalla) => { setPantalla(p); guardar(CLAVE, p) }

  if (pantalla.t === 'uno') return <Jugar personajes={personajes} partida={pantalla.partida} actualizar={(p) => ir(p ? { t: 'uno', partida: p } : { t: 'menu' })} />
  if (pantalla.t === 'anfitrion') return <SalaAnfitrion key={pantalla.sala.codigo} sala={pantalla.sala} id={id} personajes={personajes} onGuardar={(sala) => guardar(CLAVE, { t: 'anfitrion', sala })} onSalir={() => ir({ t: 'menu' })} />
  if (pantalla.t === 'invitado') return <SalaInvitado key={pantalla.codigo + pantalla.nombre} codigo={pantalla.codigo} nombre={pantalla.nombre} id={id} onSalir={() => ir({ t: 'menu' })} />
  return <Menu invitacion={invitacion} id={id} onIr={ir} />
}

function SalaAnfitrion({ sala, id, personajes, onGuardar, onSalir }: { sala: EstadoSala; id: string; personajes: Personaje[]; onGuardar: (s: EstadoSala) => void; onSalir: () => void }) {
  const { v, red, enviar } = useAnfitrion(sala, id, personajes, onGuardar)
  return (
    <>
      <PantallaSala v={v} red={red} enviar={enviar} codigo={sala.codigo} esAnfitrion onSalir={onSalir} />
      <p className="mx-auto mt-4 max-w-lg text-center text-xs text-niebla">Eres el anfitrión: no cierres esta página mientras jugáis, la sala vive en tu móvil.</p>
    </>
  )
}

function SalaInvitado({ codigo, nombre, id, onSalir }: { codigo: string; nombre: string; id: string; onSalir: () => void }) {
  const { v, red, enviar } = useInvitado(codigo, id, nombre)
  return <PantallaSala v={v} red={red} enviar={enviar} codigo={codigo} esAnfitrion={false} onSalir={onSalir} />
}

const campo = 'w-full rounded-xl border-2 border-white/10 bg-mar/70 px-3 py-2.5 focus:border-berry focus-visible:outline-none'

function Menu({ invitacion, id, onIr }: { invitacion: string; id: string; onIr: (p: Pantalla) => void }) {
  const [nombre, setNombre] = useState(() => leer('impostor:minombre', ''))
  const [codigo, setCodigo] = useState(invitacion)
  const [config, setConfig] = useState<Config>(() => ({ ...CONFIG, ...leer<Partial<Config>>('impostor:ajustes', {}) }))
  const [n, setN] = useState(() => Math.min(12, Math.max(3, leer<{ jugadores?: number }>('impostor:ajustes', {}).jugadores ?? 5)))
  const [nombres, setNombres] = useState<string[]>(() => leer<string[]>('impostor:nombres', []))
  const [falta, setFalta] = useState(false)

  const limpio = limpiarNombre(nombre)
  const ponerNombre = (v: string) => { setNombre(v.slice(0, 20)); setFalta(false); guardar('impostor:minombre', v.slice(0, 20)) }
  const ponerConfig = (c: Config) => { setConfig(c); guardar('impostor:ajustes', { ...c, jugadores: n }) }
  const ponerN = (x: number) => { setN(x); guardar('impostor:ajustes', { ...config, jugadores: x }) }
  const ponerJugador = (i: number, v: string) => { const l = [...nombres]; l[i] = v.slice(0, 20); setNombres(l); guardar('impostor:nombres', l) }
  const conNombre = (f: () => void) => () => { if (!limpio) { setFalta(true); document.getElementById('mi-nombre')?.focus(); return } f() }

  const crear = conNombre(() => onIr({ t: 'anfitrion', sala: nuevaSala(nuevoCodigo(4), { id, nombre: limpio }, config) }))
  const unirse = conNombre(() => codigo.length === 4 && onIr({ t: 'invitado', codigo, nombre: limpio }))
  const unMovil = () => {
    const ajustes = { ...config, jugadores: n, impostores: n >= 6 ? config.impostores : 1 }
    onIr({ t: 'uno', partida: { codigo: nuevoCodigo(6), ajustes, nombres: nombresPorDefecto(n, nombres), estado: nuevoEstado() } })
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5 lg:grid-cols-[1.1fr_1fr]">
      <section className="panel panel-acento space-y-5 p-5 sm:p-6" style={{ '--acento': '#9aa4c8' } as React.CSSProperties}>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-berry">Recomendado</p>
          <h2 className="font-display text-2xl font-extrabold">Cada uno en su móvil</h2>
          <p className="mt-1 text-sm text-niebla">Uno crea la sala y el resto entra con el código. Cada uno ve su carta y vota desde su móvil.</p>
        </div>
        <div>
          <label htmlFor="mi-nombre" className="mb-1.5 block text-sm font-bold">Tu nombre</label>
          <input id="mi-nombre" value={nombre} onChange={(e) => ponerNombre(e.target.value)} maxLength={20} autoComplete="nickname" enterKeyHint="done"
            placeholder="Cómo te verán los demás" aria-invalid={falta} aria-describedby={falta ? 'falta-nombre' : undefined} className={campo} />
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
              className={`${campo} text-center font-display text-2xl font-extrabold uppercase tracking-[0.3em]`} />
            <Boton type="submit" variante="acento" disabled={codigo.length !== 4}>Entrar</Boton>
          </form>
        </div>
      </section>

      <section className="panel space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="font-display text-2xl font-extrabold">Un solo móvil</h2>
          <p className="mt-1 text-sm text-niebla">Os vais pasando el móvil para ver las cartas y votar en secreto.</p>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm text-niebla">Jugadores</legend>
          <div className="flex items-center gap-3">
            <Boton aria-label="Menos jugadores" disabled={n <= 3} onClick={() => ponerN(n - 1)}>−</Boton>
            <span className="w-10 text-center font-display text-3xl font-extrabold tabular-nums">{n}</span>
            <Boton aria-label="Más jugadores" disabled={n >= 12} onClick={() => ponerN(n + 1)}>+</Boton>
          </div>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...Array(n).keys()].map((i) => (
              <li key={i}>
                <input value={nombres[i] ?? ''} onChange={(e) => ponerJugador(i, e.target.value)} placeholder={`Jugador ${i + 1}`}
                  aria-label={`Nombre del jugador ${i + 1}`} autoComplete="off" maxLength={20} className={campo} />
              </li>
            ))}
          </ol>
        </fieldset>
        <Ajustes config={config} maxImpostores={n >= 6 ? 2 : 1} onCambiar={ponerConfig} />
        <Boton variante="secundario" className="w-full" onClick={unMovil}>Empezar en este móvil</Boton>
      </section>
    </div>
  )
}

/** Fases de la partida: ver cartas → ronda de pistas → votación → resultado → (otra ronda | fin). */
function Jugar({ personajes, partida, actualizar }: { personajes: Personaje[]; partida: Partida; actualizar: (p: Partida | null) => void }) {
  const { ajustes: a, nombres, estado } = partida
  const reparto = useMemo(() => repartoImpostor(personajes, `${partida.codigo}#${estado.partida}`, a), [personajes, partida.codigo, estado.partida, a])
  const [fase, setFase] = useState<'cartas' | 'ronda' | 'votar' | 'resultado'>(() => (estado.ultimo ? 'resultado' : estado.ronda > 1 ? 'ronda' : 'cartas'))
  const cambiar = (e: Estado) => actualizar({ ...partida, estado: e })
  const quedan = vivos(a.jugadores, estado)
  const fin = ganador(a.jugadores, reparto.impostores, estado)
  const habla = empieza(quedan, hash(`${partida.codigo}#${estado.partida}#${estado.ronda}`))

  const expulsar = (r: { expulsado: number | null; empatados?: number[] }) => {
    cambiar({ ...estado, expulsados: r.expulsado === null ? estado.expulsados : [...estado.expulsados, r.expulsado], ultimo: r })
    setFase('resultado')
  }
  const siguienteRonda = () => { cambiar({ ...estado, ronda: estado.ronda + 1, ultimo: null }); setFase('ronda') }
  const otraPartida = () => { cambiar(nuevoEstado(estado.partida + 1)); setFase('cartas') }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between text-sm text-niebla">
        <span>Partida <strong className="text-papel tabular-nums">{estado.partida}</strong> · Ronda <strong className="text-papel tabular-nums">{estado.ronda}</strong></span>
        <button type="button" onClick={() => actualizar(null)} className="underline underline-offset-4 hover:text-papel">Salir</button>
      </div>

      {fase === 'cartas' && <PasarMovil nombres={nombres} reparto={reparto} onListo={() => setFase('ronda')} />}

      {fase === 'ronda' && (
        <section className="space-y-4 panel p-6 text-center">
          <p className="font-display text-2xl font-extrabold">Ronda {estado.ronda}</p>
          <p>Empieza <strong className="text-berry">{nombres[habla]}</strong>. Por turnos, decid una palabra o frase sobre vuestro personaje.</p>
          <Jugadores nombres={nombres} estado={estado} />
          <Boton variante="primario" className="w-full" onClick={() => setFase('votar')}>Votar</Boton>
        </section>
      )}

      {fase === 'votar' && <Votacion nombres={nombres} quedan={quedan} secreta onExpulsar={expulsar} onVolver={() => setFase('ronda')} />}

      {fase === 'resultado' && estado.ultimo && (
        <section aria-live="polite" className="space-y-4 panel p-6 text-center">
          {estado.ultimo.expulsado === null ? (
            <p className="font-display text-2xl font-extrabold">Empate entre {estado.ultimo.empatados?.map((i) => nombres[i]).join(' y ')}: no sale nadie</p>
          ) : reparto.impostores.has(estado.ultimo.expulsado) ? (
            <div className="anim-sello space-y-2 rounded-2xl bg-acierto/25 p-4 ring-2 ring-acierto">
              <p className="font-display text-3xl font-extrabold">¡{nombres[estado.ultimo.expulsado]} era impostor!</p>
            </div>
          ) : (
            <div className="anim-pop space-y-2 rounded-2xl bg-sombrero/20 p-4 ring-2 ring-sombrero">
              <p className="font-display text-3xl font-extrabold">{nombres[estado.ultimo.expulsado]} no era el impostor</p>
            </div>
          )}
          {fin ? (
            <Final ganan={fin} nombres={nombres} reparto={reparto} onOtra={otraPartida} />
          ) : (
            <>
              <p className="text-niebla">
                Quedan {quedan.length} jugadores y {[...reparto.impostores].filter((i) => quedan.includes(i)).length === 1 ? 'un impostor' : 'impostores'} entre ellos.
              </p>
              <Boton variante="primario" className="w-full" onClick={siguienteRonda}>Siguiente ronda</Boton>
            </>
          )}
        </section>
      )}
    </div>
  )
}

/** Un solo móvil: cada jugador destapa su carta y la vuelve a tapar antes de pasarlo. */
function PasarMovil({ nombres, reparto, onListo }: { nombres: string[]; reparto: ReturnType<typeof repartoImpostor>; onListo: () => void }) {
  const [turno, setTurno] = useState(0)
  const [visible, setVisible] = useState(false)
  return (
    <section className="space-y-4 panel p-6 text-center">
      <p className="font-display text-2xl font-extrabold">{nombres[turno]}</p>
      {visible ? (
        <>
          <VerCarta carta={reparto.carta(turno)} />
          <Boton variante="primario" className="w-full" onClick={() => { setVisible(false); if (turno + 1 < nombres.length) setTurno(turno + 1); else onListo() }}>
            {turno + 1 < nombres.length ? `Tapar y pasar a ${nombres[turno + 1]}` : 'Tapar y empezar'}
          </Boton>
        </>
      ) : (
        <>
          <p className="text-niebla">Coge el móvil y que nadie más mire.</p>
          <Boton variante="acento" className="w-full" onClick={() => setVisible(true)}>Ver mi carta</Boton>
        </>
      )}
      <p className="text-sm text-niebla">{turno + 1} de {nombres.length}</p>
    </section>
  )
}

function Votacion({ nombres, quedan, secreta, onExpulsar, onVolver }: {
  nombres: string[]; quedan: number[]; secreta: boolean; onExpulsar: (r: { expulsado: number | null; empatados?: number[] }) => void; onVolver: () => void
}) {
  const [modo, setModo] = useState<'elegir' | 'secreta' | 'directa'>(secreta ? 'elegir' : 'directa')
  const [votos, setVotos] = useState<number[]>([])
  const [visto, setVisto] = useState(false)
  const votante = quedan[votos.length]

  if (modo === 'elegir') {
    return (
      <section className="space-y-3 panel p-6 text-center">
        <p className="font-display text-2xl font-extrabold">¿Cómo votáis?</p>
        <Boton variante="primario" className="w-full" onClick={() => setModo('secreta')}>En secreto, pasando el móvil</Boton>
        <Boton className="w-full" onClick={() => setModo('directa')}>Ya hemos votado en voz alta</Boton>
        <button type="button" onClick={onVolver} className="text-sm text-niebla underline">Volver a la ronda</button>
      </section>
    )
  }

  if (modo === 'directa') {
    return (
      <section className="space-y-3 panel p-6 text-center">
        <p className="font-display text-2xl font-extrabold">¿A quién expulsáis?</p>
        <div className="grid grid-cols-2 gap-2">
          {quedan.map((i) => <Boton key={i} onClick={() => onExpulsar({ expulsado: i })}>{nombres[i]}</Boton>)}
        </div>
        <Boton className="w-full" onClick={() => onExpulsar({ expulsado: null, empatados: [] })}>Empate: no sale nadie</Boton>
        <button type="button" onClick={onVolver} className="text-sm text-niebla underline">Volver a la ronda</button>
      </section>
    )
  }

  // Votación secreta: cada jugador vivo vota en su turno, sin ver los votos anteriores.
  if (votante === undefined) {
    return (
      <section className="space-y-3 panel p-6 text-center">
        <p className="font-display text-2xl font-extrabold">Han votado todos</p>
        <Boton variante="primario" className="w-full" onClick={() => onExpulsar(recuento(votos))}>Ver resultado</Boton>
      </section>
    )
  }
  return (
    <section className="space-y-3 panel p-6 text-center">
      <p className="font-display text-2xl font-extrabold">Vota {nombres[votante]}</p>
      {!visto ? (
        <Boton variante="acento" className="w-full" onClick={() => setVisto(true)}>Soy {nombres[votante]}: votar</Boton>
      ) : (
        <>
          <p className="text-niebla">¿Quién crees que es el impostor?</p>
          <div className="grid grid-cols-2 gap-2">
            {quedan.filter((i) => i !== votante).map((i) => (
              <Boton key={i} onClick={() => { setVotos([...votos, i]); setVisto(false) }}>{nombres[i]}</Boton>
            ))}
          </div>
        </>
      )}
      <p className="text-sm text-niebla">Voto {votos.length + 1} de {quedan.length}</p>
    </section>
  )
}

function Jugadores({ nombres, estado }: { nombres: string[]; estado: Estado }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {nombres.map((n, i) => (
        <li key={i} className={`rounded-full px-3 py-1 text-sm ${estado.expulsados.includes(i) ? 'bg-black/30 text-niebla line-through' : 'bg-mar/70'}`}>{n}</li>
      ))}
    </ul>
  )
}

function Final({ ganan, nombres, reparto, onOtra }: { ganan: 'inocentes' | 'impostores'; nombres: string[]; reparto: ReturnType<typeof repartoImpostor>; onOtra: () => void }) {
  const imp = [...reparto.impostores].sort((x, y) => x - y)
  const carta = reparto.carta(imp[0])
  return (
    <div className="anim-pop space-y-3">
      <p className={`font-display text-3xl font-extrabold ${ganan === 'inocentes' ? 'text-acierto' : 'text-sombrero'}`}>
        {ganan === 'inocentes' ? '¡Ganan los inocentes!' : imp.length > 1 ? '¡Ganan los impostores!' : '¡Gana el impostor!'}
      </p>
      <p>{imp.length > 1 ? 'Los impostores eran' : 'El impostor era'} <strong>{imp.map((i) => nombres[i]).join(' y ')}</strong>.</p>
      <p className="flex items-center justify-center gap-2">El personaje era <Retrato src={reparto.secreto.imagen} alt="" size={32} /><strong>{reparto.secreto.nombre}</strong></p>
      <p className="text-sm text-niebla">{carta.pista ? `Su pista: ${carta.pista}.` : `Su personaje: ${carta.personaje?.nombre}.`}</p>
      <Boton variante="primario" className="w-full" onClick={onOtra}>Otra partida</Boton>
    </div>
  )
}

