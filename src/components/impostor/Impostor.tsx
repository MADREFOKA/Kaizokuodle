'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { hash } from '@/lib/azar'
import { leer, guardar } from '@/lib/guardado'
import { codigoImpostor, leerCodigoImpostor, nuevoCodigo, repartoImpostor, type AjustesImpostor, type Carta } from '@/lib/juegos/multijugador'
import { empieza, ganador, nuevoEstado, recuento, vivos, type Estado } from '@/lib/juegos/impostor'
import { Retrato } from '../Retrato'
import { Boton, copiar } from '../ui'

type Partida = {
  modo: 'uno' | 'varios'
  /** Semilla (un móvil) o código con ajustes (varios móviles). */
  codigo: string
  ajustes: AjustesImpostor
  nombres: string[]
  /** Varios móviles: quién soy yo en este móvil. */
  yo: number | null
  estado: Estado
}

const CLAVE = 'impostor:partida'
const AJUSTES: AjustesImpostor = { jugadores: 5, impostores: 1, tipo: 'pista', dificultad: 3 }
const nombresPorDefecto = (n: number, previos: string[] = []) => [...Array(n).keys()].map((i) => previos[i]?.trim() || `Jugador ${i + 1}`)

/** Enlace para compartir: lleva el código y los nombres (no hace falta servidor). */
const enlace = (p: Partida) => {
  const u = new URL(`${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/impostor/`)
  u.searchParams.set('c', p.codigo)
  u.searchParams.set('n', p.nombres.join('|'))
  return u.toString()
}

/** Si se entra por un enlace compartido, se une directamente a esa partida. */
function desdeEnlace(): Partida | null {
  try {
    const q = new URLSearchParams(location.search)
    const c = leerCodigoImpostor(q.get('c') ?? '')
    if (!c) return null
    const nombres = nombresPorDefecto(c.ajustes.jugadores, (q.get('n') ?? '').split('|').map((x) => x.slice(0, 20)))
    history.replaceState(null, '', location.pathname)
    return { modo: 'varios', codigo: codigoImpostor(c.base, c.ajustes), ajustes: c.ajustes, nombres, yo: null, estado: nuevoEstado() }
  } catch { return null }
}

export function Impostor({ personajes }: { personajes: Personaje[] }) {
  const [partida, setPartida] = useState<Partida | null>(() => desdeEnlace() ?? leer<Partida | null>(CLAVE, null))
  const actualizar = (p: Partida | null) => { setPartida(p); guardar(CLAVE, p) }
  if (!partida?.estado) return <Preparar onEmpezar={actualizar} />
  return <Jugar personajes={personajes} partida={partida} actualizar={actualizar} />
}

function Preparar({ onEmpezar }: { onEmpezar: (p: Partida) => void }) {
  const [a, setA] = useState<AjustesImpostor>(() => leer('impostor:ajustes', AJUSTES))
  const [nombres, setNombres] = useState<string[]>(() => leer<string[]>('impostor:nombres', []))
  const [codigo, setCodigo] = useState('')
  const cambiar = (x: Partial<AjustesImpostor>) => {
    const n = { ...a, ...x }
    if (n.impostores >= n.jugadores - 1) n.impostores = 1
    setA(n); guardar('impostor:ajustes', n)
  }
  const ponerNombre = (i: number, v: string) => { const n = [...nombres]; n[i] = v.slice(0, 20); setNombres(n); guardar('impostor:nombres', n) }
  const empezar = (modo: Partida['modo']) => onEmpezar({
    modo, codigo: modo === 'uno' ? nuevoCodigo(6) : codigoImpostor(nuevoCodigo(), a), ajustes: a,
    nombres: nombresPorDefecto(a.jugadores, nombres), yo: null, estado: nuevoEstado(),
  })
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
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...Array(a.jugadores).keys()].map((i) => (
              <li key={i}>
                <input value={nombres[i] ?? ''} onChange={(e) => ponerNombre(i, e.target.value)} placeholder={`Jugador ${i + 1}`}
                  aria-label={`Nombre del jugador ${i + 1}`} autoComplete="off" maxLength={20}
                  className="w-full rounded-lg border-2 border-tinta-2 bg-mar px-3 py-2 focus:border-berry focus-visible:outline-none" />
              </li>
            ))}
          </ol>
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
          <Boton variante="primario" onClick={() => empezar('uno')}>Jugar con este móvil</Boton>
          <Boton variante="acento" onClick={() => empezar('varios')}>Cada uno en su móvil</Boton>
        </div>
      </section>
      <form className="flex flex-col gap-3 rounded-2xl bg-tinta/90 p-5 backdrop-blur"
        onSubmit={(e) => {
          e.preventDefault()
          if (unido) onEmpezar({ modo: 'varios', codigo: codigoImpostor(unido.base, unido.ajustes), ajustes: unido.ajustes, nombres: nombresPorDefecto(unido.ajustes.jugadores), yo: null, estado: nuevoEstado() })
        }}>
        <h2 className="font-display text-xl font-bold">Unirse</h2>
        <p className="text-sm text-niebla">Lo más fácil es abrir el enlace que te pasen: ya trae los nombres. También puedes escribir el código.</p>
        <label htmlFor="codigo-impostor" className="sr-only">Código</label>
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

/** Fases de la partida: ver cartas → ronda de pistas → votación → resultado → (otra ronda | fin). */
function Jugar({ personajes, partida, actualizar }: { personajes: Personaje[]; partida: Partida; actualizar: (p: Partida | null) => void }) {
  const { ajustes: a, nombres, estado } = partida
  const reparto = useMemo(() => repartoImpostor(personajes, `${partida.codigo}#${estado.partida}`, a), [personajes, partida.codigo, estado.partida, a])
  const [fase, setFase] = useState<'cartas' | 'ronda' | 'votar' | 'resultado'>(() => (estado.ultimo ? 'resultado' : estado.ronda > 1 ? 'ronda' : 'cartas'))
  const [copiado, setCopiado] = useState(false)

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

  const compartir = async () => {
    const url = enlace(partida)
    try {
      if (navigator.share) { await navigator.share({ title: 'El impostor · Fokagames', url }); return }
    } catch { return }
    if (await copiar(url)) { setCopiado(true); setTimeout(() => setCopiado(false), 2000) }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      {partida.modo === 'varios' && (
        <div className="space-y-2 rounded-2xl bg-tinta/80 px-5 py-3 text-center backdrop-blur">
          <p className="text-niebla">Código <strong className="ml-1 font-display text-2xl font-extrabold tracking-[0.15em] text-berry">{partida.codigo}</strong></p>
          <Boton variante="acento" onClick={compartir}>{copiado ? 'Enlace copiado' : 'Compartir enlace con los nombres'}</Boton>
          <p className="text-xs text-niebla">Las votaciones se apuntan en cada móvil: marcad todos al mismo expulsado.</p>
        </div>
      )}
      <div className="flex items-center justify-between text-sm text-niebla">
        <span>Partida <strong className="text-papel tabular-nums">{estado.partida}</strong> · Ronda <strong className="text-papel tabular-nums">{estado.ronda}</strong></span>
        <button type="button" onClick={() => actualizar(null)} className="underline underline-offset-4 hover:text-papel">Cambiar jugadores</button>
      </div>

      {fase === 'cartas' && (partida.modo === 'uno'
        ? <PasarMovil nombres={nombres} reparto={reparto} onListo={() => setFase('ronda')} />
        : <MiCarta partida={partida} reparto={reparto} onYo={(yo) => actualizar({ ...partida, yo })} onListo={() => setFase('ronda')} />)}

      {fase === 'ronda' && (
        <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
          <p className="font-display text-2xl font-extrabold">Ronda {estado.ronda}</p>
          <p>Empieza <strong className="text-berry">{nombres[habla]}</strong>. Por turnos, decid una palabra o frase sobre vuestro personaje.</p>
          <Jugadores nombres={nombres} estado={estado} />
          {partida.modo === 'varios' && partida.yo !== null && <MiCartaRapida carta={reparto.carta(partida.yo)} />}
          <Boton variante="primario" className="w-full" onClick={() => setFase('votar')}>Votar</Boton>
        </section>
      )}

      {fase === 'votar' && <Votacion nombres={nombres} quedan={quedan} secreta={partida.modo === 'uno'} onExpulsar={expulsar} onVolver={() => setFase('ronda')} />}

      {fase === 'resultado' && estado.ultimo && (
        <section aria-live="polite" className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
          {estado.ultimo.expulsado === null ? (
            <p className="font-display text-2xl font-extrabold">Empate entre {estado.ultimo.empatados?.map((i) => nombres[i]).join(' y ')}: no sale nadie</p>
          ) : reparto.impostores.has(estado.ultimo.expulsado) ? (
            <div className="space-y-2 rounded-2xl bg-acierto/25 p-4 ring-2 ring-acierto">
              <p className="font-display text-3xl font-extrabold">¡{nombres[estado.ultimo.expulsado]} era impostor!</p>
            </div>
          ) : (
            <div className="space-y-2 rounded-2xl bg-sombrero/20 p-4 ring-2 ring-sombrero">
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
    <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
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

/** Varios móviles: cada uno elige su nombre y ve solo su carta. */
function MiCarta({ partida, reparto, onYo, onListo }: { partida: Partida; reparto: ReturnType<typeof repartoImpostor>; onYo: (i: number | null) => void; onListo: () => void }) {
  const [visible, setVisible] = useState(false)
  if (partida.yo === null) {
    return (
      <section className="space-y-3 rounded-2xl bg-tinta/90 p-5 text-center backdrop-blur">
        <p className="text-lg">¿Quién eres?</p>
        <div className="grid grid-cols-2 gap-2">
          {partida.nombres.map((n, i) => <Boton key={i} onClick={() => onYo(i)}>{n}</Boton>)}
        </div>
      </section>
    )
  }
  return (
    <section className="space-y-4 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
      <p className="font-display text-2xl font-extrabold">{partida.nombres[partida.yo]}
        <button type="button" onClick={() => onYo(null)} className="ml-3 align-middle text-sm font-normal text-niebla underline">cambiar</button>
      </p>
      {visible ? <VerCarta carta={reparto.carta(partida.yo)} /> : <p className="text-niebla">Que nadie más mire tu pantalla.</p>}
      <Boton variante={visible ? 'secundario' : 'acento'} className="w-full" onClick={() => setVisible((v) => !v)}>{visible ? 'Tapar' : 'Ver mi carta'}</Boton>
      <Boton variante="primario" className="w-full" onClick={onListo}>Ya la he visto: empezar</Boton>
    </section>
  )
}

/** Recordatorio de tu carta durante las rondas (varios móviles), tapado por defecto. */
function MiCartaRapida({ carta }: { carta: Carta }) {
  const [ver, setVer] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setVer((v) => !v)} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">{ver ? 'Tapar mi carta' : 'Volver a ver mi carta'}</button>
      {ver && <div className="mt-2"><VerCarta carta={carta} /></div>}
    </div>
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
      <section className="space-y-3 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
        <p className="font-display text-2xl font-extrabold">¿Cómo votáis?</p>
        <Boton variante="primario" className="w-full" onClick={() => setModo('secreta')}>En secreto, pasando el móvil</Boton>
        <Boton className="w-full" onClick={() => setModo('directa')}>Ya hemos votado en voz alta</Boton>
        <button type="button" onClick={onVolver} className="text-sm text-niebla underline">Volver a la ronda</button>
      </section>
    )
  }

  if (modo === 'directa') {
    return (
      <section className="space-y-3 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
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
      <section className="space-y-3 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
        <p className="font-display text-2xl font-extrabold">Han votado todos</p>
        <Boton variante="primario" className="w-full" onClick={() => onExpulsar(recuento(votos))}>Ver resultado</Boton>
      </section>
    )
  }
  return (
    <section className="space-y-3 rounded-2xl bg-tinta/90 p-6 text-center backdrop-blur">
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
    <div className="space-y-3">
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
