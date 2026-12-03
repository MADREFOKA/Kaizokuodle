'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { abrirPeer, idSala, tipoError, type DataConnection, type Peer } from '@/lib/p2p'
import { repartoImpostor, type AjustesImpostor } from '@/lib/juegos/multijugador'
import {
  aplicar, impostoresPosibles, MIN_JUGADORES, vista, type Accion, type CartaMini, type Config, type EstadoSala, type Reparto, type Vista,
} from '@/lib/juegos/impostorSala'
import { Retrato } from '../Retrato'
import { Boton, copiar } from '../ui'
import { Ajustes } from './Ajustes'

type Mensaje =
  | { t: 'hola'; id: string; nombre: string }
  | { t: 'accion'; a: Accion }
  | { t: 'vista'; v: Vista }
  | { t: 'rechazo'; motivo: 'empezada' | 'llena' }

export type Red = 'conectando' | 'conectado' | 'reconectando' | 'lenta' | 'no-existe' | 'empezada' | 'llena' | 'ocupado' | 'error'

const mini = (p: Personaje | null) => (p ? { nombre: p.nombre, imagen: p.imagen } : null)

function crearReparto(personajes: Personaje[], codigo: string) {
  return (a: AjustesImpostor, partida: number): Reparto => {
    const r = repartoImpostor(personajes, `${codigo}#${partida}#${Math.random()}`, a)
    const cartas: CartaMini[] = [...Array(a.jugadores).keys()].map((i) => { const c = r.carta(i); return { ...c, personaje: mini(c.personaje) } })
    return { cartas, impostores: [...r.impostores].sort((x, y) => x - y), secreto: mini(r.secreto)! }
  }
}

/** Anfitrión: guarda el estado, recibe las acciones y envía a cada uno su vista. */
export function useAnfitrion(inicial: EstadoSala, miId: string, personajes: Personaje[], onCambio: (s: EstadoSala) => void) {
  const [estado, setEstado] = useState(inicial)
  const [red, setRed] = useState<Red>('conectando')
  const ref = useRef(inicial)
  const conns = useRef(new Map<string, DataConnection>())
  const reparto = useRef(crearReparto(personajes, inicial.codigo))
  const aviso = useRef(onCambio)
  useEffect(() => { reparto.current = crearReparto(personajes, inicial.codigo); aviso.current = onCambio })

  const enviarVista = (id: string, c: DataConnection, s: EstadoSala) => { if (c.open) c.send({ t: 'vista', v: vista(s, id) } satisfies Mensaje) }

  const aplicarDe = useCallback((quien: string, a: Accion) => {
    const s = aplicar(ref.current, quien, a, reparto.current)
    if (s === ref.current) return s
    ref.current = s
    setEstado(s)
    aviso.current(s)
    for (const [id, c] of conns.current) enviarVista(id, c, s)
    return s
  }, [])

  useEffect(() => {
    let vivo = true
    let peer: Peer | null = null
    let espera: ReturnType<typeof setTimeout>
    const arrancar = async (intento: number) => {
      try {
        peer = await abrirPeer(idSala(inicial.codigo))
      } catch (e) {
        if (!vivo) return
        // Al recargar, el servidor tarda unos segundos en soltar el código anterior.
        if (tipoError(e) === 'unavailable-id' && intento < 6) { espera = setTimeout(() => arrancar(intento + 1), 2500); return }
        setRed(tipoError(e) === 'unavailable-id' ? 'ocupado' : 'error'); return
      }
      if (!vivo) { peer.destroy(); return }
      setRed('conectado')
      peer.on('disconnected', () => { setRed('reconectando'); peer?.reconnect() })
      peer.on('open', () => setRed('conectado'))
      peer.on('connection', (c) => {
        let id: string | null = null
        c.on('data', (m) => {
          const msg = m as Mensaje
          if (msg.t === 'hola' && typeof msg.id === 'string') {
            id = msg.id
            const previa = conns.current.get(id)
            if (previa && previa !== c) previa.close()
            conns.current.set(id, c)
            const s = aplicarDe(id, { t: 'entrar', nombre: String(msg.nombre ?? '') })
            if (s.jugadores.some((j) => j.id === id)) enviarVista(id, c, s)
            else {
              c.send({ t: 'rechazo', motivo: s.fase === 'lobby' ? 'llena' : 'empezada' } satisfies Mensaje)
              conns.current.delete(id)
              setTimeout(() => c.close(), 500)
            }
          } else if (msg.t === 'accion' && id) aplicarDe(id, msg.a)
        })
        c.on('close', () => { if (id && conns.current.get(id) === c) { conns.current.delete(id); aplicarDe(id, { t: 'desconectar' }) } })
      })
    }
    arrancar(0)
    return () => { vivo = false; clearTimeout(espera); peer?.destroy() }
  }, [inicial.codigo, aplicarDe])

  return { v: vista(estado, miId), red, enviar: (a: Accion) => aplicarDe(miId, a) }
}

/** Invitado: se conecta al anfitrión por el código y recibe su vista. Reintenta si se corta. */
export function useInvitado(codigo: string, miId: string, nombre: string) {
  const [v, setV] = useState<Vista | null>(null)
  const [red, setRed] = useState<Red>('conectando')
  const conn = useRef<DataConnection | null>(null)

  useEffect(() => {
    let vivo = true
    let peer: Peer | null = null
    let espera: ReturnType<typeof setTimeout>
    let lento: ReturnType<typeof setTimeout>
    let fallos = 0
    let alguna = false
    let fin = false

    const reintentar = () => {
      clearTimeout(espera); clearTimeout(lento)
      if (!vivo || fin) return
      setRed(alguna ? 'reconectando' : 'conectando')
      espera = setTimeout(conectar, 2000)
    }
    const conectar = () => {
      if (!vivo || !peer || peer.destroyed) return
      if (peer.disconnected) peer.reconnect()
      conn.current?.close()
      const c = peer.connect(idSala(codigo), { reliable: true })
      conn.current = c
      lento = setTimeout(() => { if (!c.open) setRed('lenta') }, 10000)
      c.on('open', () => { clearTimeout(lento); fallos = 0; alguna = true; setRed('conectado'); c.send({ t: 'hola', id: miId, nombre } satisfies Mensaje) })
      c.on('data', (m) => {
        const msg = m as Mensaje
        if (msg.t === 'vista') setV(msg.v)
        else if (msg.t === 'rechazo') { fin = true; setRed(msg.motivo) }
      })
      c.on('close', () => { if (conn.current === c) reintentar() })
    }
    ;(async () => {
      try { peer = await abrirPeer() } catch { if (vivo) setRed('error'); return }
      if (!vivo) { peer.destroy(); return }
      peer.on('error', (e) => {
        if (tipoError(e) !== 'peer-unavailable') return
        // La sala no existe (o el anfitrión ha cerrado la página).
        fallos++
        if (!alguna && fallos >= 3) { fin = true; setRed('no-existe') } else reintentar()
      })
      conectar()
    })()
    return () => { vivo = false; clearTimeout(espera); clearTimeout(lento); peer?.destroy() }
  }, [codigo, miId, nombre])

  const enviar = (a: Accion) => { if (conn.current?.open) conn.current.send({ t: 'accion', a } satisfies Mensaje) }
  return { v, red, enviar }
}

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

const TEXTO_RED: Partial<Record<Red, string>> = {
  conectando: 'Conectando…',
  reconectando: 'Se ha cortado la conexión. Reconectando…',
  lenta: 'La conexión tarda más de lo normal. Comprobad que el anfitrión sigue con la página abierta; algunas redes (wifi de empresa o del cole) bloquean estas conexiones: prueba con datos móviles.',
  'no-existe': 'No hay ninguna sala con ese código. Revisa el código o pide que la vuelvan a crear.',
  empezada: 'Esa partida ya ha empezado. Espera a que vuelvan a la sala para entrar.',
  llena: 'La sala está llena (12 jugadores).',
  ocupado: 'No se ha podido abrir la sala con ese código. Crea una sala nueva.',
  error: 'No se ha podido conectar con el servicio de salas. Comprueba tu conexión a internet.',
}

/** Pantalla de la sala en línea: la usan igual el anfitrión y los invitados. */
export function PantallaSala({ v, red, enviar, codigo, esAnfitrion, onSalir }: {
  v: Vista | null; red: Red; enviar: (a: Accion) => void; codigo: string; esAnfitrion: boolean; onSalir: () => void
}) {
  const [copiado, setCopiado] = useState(false)
  const compartir = async () => {
    const url = `${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/impostor/?sala=${codigo}`
    try { if (navigator.share) { await navigator.share({ title: 'El impostor · Fokagames', text: `Únete a mi sala: ${codigo}`, url }); return } } catch { return }
    if (await copiar(url)) { setCopiado(true); setTimeout(() => setCopiado(false), 2000) }
  }
  const aviso = TEXTO_RED[red]
  const final = ['no-existe', 'empezada', 'llena', 'ocupado', 'error'].includes(red)

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-niebla">Código de sala</p>
          <p className="font-display text-4xl font-extrabold tracking-[0.2em] text-berry">{codigo}</p>
        </div>
        <div className="flex items-center gap-2">
          {(!v || v.fase === 'lobby') && <Boton variante="acento" onClick={compartir}>{copiado ? 'Enlace copiado' : 'Invitar'}</Boton>}
          <button type="button" onClick={onSalir} className="rounded-lg px-2 py-1 text-sm text-niebla underline underline-offset-4 hover:text-papel">Salir</button>
        </div>
      </div>

      {aviso && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${final ? 'bg-sombrero/20 ring-1 ring-sombrero' : 'bg-berry/15 ring-1 ring-berry/50'}`}>
          {!final && <span aria-hidden className="anim-pulso mr-2 inline-block size-2 rounded-full bg-berry align-middle" />}
          {aviso}
        </p>
      )}

      {v && !final && <Fase v={v} enviar={enviar} esAnfitrion={esAnfitrion} />}
    </div>
  )
}

function Fase({ v, enviar, esAnfitrion }: { v: Vista; enviar: (a: Accion) => void; esAnfitrion: boolean }) {
  const nombres = v.jugadores.map((j) => j.nombre)
  const anfitrion = nombres[0]
  const fuera = v.expulsados.includes(v.yo)
  const espera = (t: string) => <p className="text-sm text-niebla">{t}</p>

  if (v.fase === 'lobby') {
    const n = v.jugadores.length
    return (
      <section className="panel space-y-5 p-5">
        <div>
          <h2 className="font-display text-xl font-bold">Jugadores <span className="tabular-nums text-niebla">{n}/12</span></h2>
          <ul className="mt-3 flex flex-wrap gap-2" aria-live="polite">
            {v.jugadores.map((j, i) => (
              <li key={j.id} className="anim-pop">
                <Ficha nombre={j.nombre} i={i}>
                  {i === 0 && <span className="text-xs text-berry">anfitrión</span>}
                  {i === v.yo && i !== 0 && <span className="text-xs text-niebla">tú</span>}
                  {esAnfitrion && i > 0 && (
                    <button type="button" onClick={() => enviar({ t: 'echar', i })} aria-label={`Quitar a ${j.nombre}`} className="ml-1 rounded-full px-1 text-niebla hover:text-sombrero">×</button>
                  )}
                </Ficha>
              </li>
            ))}
          </ul>
          {n < MIN_JUGADORES && <p className="mt-3 text-sm text-niebla">Faltan {MIN_JUGADORES - n} para poder empezar. Pasad el código o el enlace.</p>}
        </div>
        {esAnfitrion ? (
          <>
            <Ajustes config={v.config} maxImpostores={impostoresPosibles(n)} onCambiar={(config) => enviar({ t: 'config', config })} />
            <Boton variante="primario" className="w-full text-lg" disabled={n < MIN_JUGADORES} onClick={() => enviar({ t: 'empezar' })}>
              Empezar con {n} jugadores
            </Boton>
          </>
        ) : (
          <div className="space-y-1 rounded-xl bg-mar/50 p-4 text-sm">
            <p>{v.config.impostores === 1 ? '1 impostor' : '2 impostores'} · {v.config.tipo === 'pista' ? 'el impostor recibe una pista' : 'el impostor recibe un personaje parecido'}</p>
            <p className="text-niebla"><span aria-hidden className="anim-pulso mr-2 inline-block size-2 rounded-full bg-acierto align-middle" />Esperando a que {anfitrion} empiece la partida…</p>
          </div>
        )}
      </section>
    )
  }

  const lista = (
    <ul className="flex flex-wrap justify-center gap-2">
      {v.jugadores.map((j, i) => (
        <li key={j.id}>
          <Ficha nombre={j.nombre} i={i} tachado={v.expulsados.includes(i)}>
            {!j.conectado && <span className="text-xs text-parcial">sin conexión</span>}
            {v.fase === 'votar' && !v.expulsados.includes(i) && (v.votado[i] ? <span className="text-acierto" aria-label="ha votado">✓</span> : <span className="text-niebla" aria-label="pensando">…</span>)}
          </Ficha>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-niebla">Partida <strong className="tabular-nums text-papel">{v.partida}</strong> · Ronda <strong className="tabular-nums text-papel">{v.ronda}</strong></p>

      {v.carta && !v.solucion && <MiCarta carta={v.carta} fuera={fuera} />}

      {v.fase === 'ronda' && (
        <section className="panel space-y-4 p-6 text-center">
          <p className="font-display text-2xl font-extrabold">Ronda {v.ronda}</p>
          <p>Empieza <strong style={{ color: colorJugador(v.habla) }}>{nombres[v.habla]}</strong>. Por turnos, decid una palabra o frase sobre vuestro personaje.</p>
          {lista}
          {esAnfitrion ? <Boton variante="primario" className="w-full" onClick={() => enviar({ t: 'votar' })}>Abrir votación</Boton>
            : espera(`Cuando acabe la ronda, ${anfitrion} abrirá la votación.`)}
        </section>
      )}

      {v.fase === 'votar' && (
        <section className="panel space-y-4 p-6 text-center">
          <p className="font-display text-2xl font-extrabold">¿Quién es el impostor?</p>
          {fuera ? espera('Te han expulsado: mira cómo votan los demás.')
            : v.miVoto === null ? (
              <div className="grid grid-cols-2 gap-2">
                {v.jugadores.map((j, i) => i !== v.yo && !v.expulsados.includes(i) && (
                  <Boton key={j.id} onClick={() => enviar({ t: 'voto', a: i })}>{j.nombre}</Boton>
                ))}
              </div>
            ) : <p className="anim-pop">Has votado a <strong>{nombres[v.miVoto]}</strong>. Esperando al resto…</p>}
          {lista}
          {esAnfitrion && <button type="button" onClick={() => enviar({ t: 'recuento' })} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Contar ya los votos (si alguien no responde)</button>}
        </section>
      )}

      {v.fase === 'resultado' && v.ultimo && (
        <section aria-live="polite" className="panel space-y-4 p-6 text-center">
          {v.ultimo.expulsado === null ? (
            <p className="font-display text-2xl font-extrabold">Empate{v.ultimo.empatados?.length ? ` entre ${v.ultimo.empatados.map((i) => nombres[i]).join(' y ')}` : ''}: no sale nadie</p>
          ) : v.ultimo.eraImpostor ? (
            <div className="anim-sello rounded-2xl bg-acierto/25 p-4 ring-2 ring-acierto">
              <p className="font-display text-3xl font-extrabold">¡{nombres[v.ultimo.expulsado]} era impostor!</p>
            </div>
          ) : (
            <div className="anim-pop rounded-2xl bg-sombrero/20 p-4 ring-2 ring-sombrero">
              <p className="font-display text-3xl font-extrabold">{nombres[v.ultimo.expulsado]} no era el impostor</p>
            </div>
          )}
          {v.solucion ? (
            <div className="anim-pop space-y-3">
              <p className={`font-display text-3xl font-extrabold ${v.ganan === 'inocentes' ? 'text-acierto' : 'text-sombrero'}`}>
                {v.ganan === 'inocentes' ? '¡Ganan los inocentes!' : v.solucion.impostores.length > 1 ? '¡Ganan los impostores!' : '¡Gana el impostor!'}
              </p>
              <p>{v.solucion.impostores.length > 1 ? 'Los impostores eran' : 'El impostor era'} <strong>{v.solucion.impostores.map((i) => nombres[i]).join(' y ')}</strong>.</p>
              <p className="flex items-center justify-center gap-2">El personaje era <Retrato src={v.solucion.secreto.imagen} alt="" size={32} /><strong>{v.solucion.secreto.nombre}</strong></p>
              <p className="text-sm text-niebla">{v.solucion.cartaImpostor.pista ? `Su pista: ${v.solucion.cartaImpostor.pista}.` : `Su personaje: ${v.solucion.cartaImpostor.personaje?.nombre}.`}</p>
              {esAnfitrion ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Boton variante="primario" onClick={() => enviar({ t: 'otra' })}>Otra partida</Boton>
                  <Boton onClick={() => enviar({ t: 'lobby' })}>Volver a la sala</Boton>
                </div>
              ) : espera(`${anfitrion} decide si jugáis otra.`)}
            </div>
          ) : (
            <>
              <p className="text-niebla">Quedan {v.jugadores.length - v.expulsados.length} jugadores y {v.quedanImpostores === 1 ? 'un impostor' : `${v.quedanImpostores} impostores`} entre ellos.</p>
              {esAnfitrion ? <Boton variante="primario" className="w-full" onClick={() => enviar({ t: 'siguiente' })}>Siguiente ronda</Boton> : espera(`${anfitrion} empezará la siguiente ronda.`)}
            </>
          )}
        </section>
      )}
    </div>
  )
}

/** Tu carta: tapada por defecto para que nadie la vea de reojo. */
function MiCarta({ carta, fuera }: { carta: CartaMini; fuera: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <section className="panel space-y-3 p-5 text-center">
      {ver ? <VerCarta carta={carta} /> : (
        <div className="carta-dorso grid h-40 place-items-center rounded-2xl">
          <p className="font-display text-lg font-bold">Tu carta está tapada</p>
        </div>
      )}
      <Boton variante={ver ? 'secundario' : 'acento'} className="w-full" onClick={() => setVer((x) => !x)}>{ver ? 'Tapar' : 'Ver mi carta'}</Boton>
      {fuera && <p className="text-sm text-niebla">Estás fuera de la partida.</p>}
    </section>
  )
}

export function VerCarta({ carta }: { carta: CartaMini }) {
  if (carta.pista) {
    return (
      <div className="anim-carta space-y-2 rounded-2xl bg-sombrero/20 p-5 ring-2 ring-sombrero">
        <p className="font-display text-3xl font-extrabold text-sombrero">Eres el impostor</p>
        <p className="text-lg">Pista: {carta.pista}</p>
        <p className="text-sm text-niebla">Disimula y averigua el personaje por lo que digan los demás.</p>
      </div>
    )
  }
  return (
    <div className="anim-carta flex flex-col items-center gap-3 rounded-2xl bg-mar/60 p-5">
      <Retrato src={carta.personaje?.imagen ?? null} alt="" size={120} />
      <p className="font-display text-3xl font-extrabold">{carta.personaje?.nombre}</p>
      <p className="text-sm text-niebla">Describe a tu personaje sin decir su nombre.</p>
    </div>
  )
}

export type { Config }
