'use client'
/**
 * Salas en línea genéricas (El impostor, ¿Quién soy?…). El anfitrión guarda el estado completo,
 * aplica cada acción con el «motor» del juego y envía a cada jugador solo su vista.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { abrirPeer, idSala, tipoError, type DataConnection, type Peer } from '@/lib/p2p'
import type { Jugador } from '@/lib/juegos/sala'

export type AccionBase = { t: 'entrar'; nombre: string } | { t: 'desconectar' }
export type SalaBase = { codigo: string; fase: string; jugadores: Jugador[] }
export type Motor<S, A, V> = { aplicar: (s: S, quien: string, a: A) => S; vista: (s: S, id: string) => V }

type Mensaje<A, V> =
  | { t: 'hola'; id: string; nombre: string }
  | { t: 'accion'; a: A }
  | { t: 'vista'; v: V }
  | { t: 'rechazo'; motivo: 'empezada' | 'llena' }

export type Red = 'conectando' | 'conectado' | 'reconectando' | 'lenta' | 'no-existe' | 'empezada' | 'llena' | 'ocupado' | 'error'

/** Anfitrión: abre la sala con el código, recibe las acciones y reparte las vistas. */
export function useAnfitrion<S extends SalaBase, A extends { t: string }, V>(
  juego: string, inicial: S, miId: string, motor: Motor<S, A | AccionBase, V>, onCambio: (s: S) => void,
) {
  const [estado, setEstado] = useState(inicial)
  const [red, setRed] = useState<Red>('conectando')
  const ref = useRef(inicial)
  const conns = useRef(new Map<string, DataConnection>())
  const m = useRef(motor)
  const aviso = useRef(onCambio)
  useEffect(() => { m.current = motor; aviso.current = onCambio })

  const enviarVista = useCallback((id: string, c: DataConnection, s: S) => { if (c.open) c.send({ t: 'vista', v: m.current.vista(s, id) } satisfies Mensaje<A, V>) }, [])

  const aplicarDe = useCallback((quien: string, a: A | AccionBase) => {
    const s = m.current.aplicar(ref.current, quien, a)
    if (s === ref.current) return s
    ref.current = s
    setEstado(s)
    aviso.current(s)
    for (const [id, c] of conns.current) enviarVista(id, c, s)
    return s
  }, [enviarVista])

  useEffect(() => {
    let vivo = true
    let peer: Peer | null = null
    let espera: ReturnType<typeof setTimeout>
    const arrancar = async (intento: number) => {
      try {
        peer = await abrirPeer(idSala(juego, inicial.codigo))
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
        c.on('data', (d) => {
          const msg = d as Mensaje<A, V>
          if (msg.t === 'hola' && typeof msg.id === 'string') {
            id = msg.id
            const previa = conns.current.get(id)
            if (previa && previa !== c) previa.close()
            conns.current.set(id, c)
            const s = aplicarDe(id, { t: 'entrar', nombre: String(msg.nombre ?? '') })
            if (s.jugadores.some((j) => j.id === id)) enviarVista(id, c, s)
            else {
              c.send({ t: 'rechazo', motivo: s.fase === 'lobby' ? 'llena' : 'empezada' } satisfies Mensaje<A, V>)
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
  }, [juego, inicial.codigo, aplicarDe, enviarVista])

  return { v: motor.vista(estado, miId), red, enviar: (a: A) => aplicarDe(miId, a) }
}

/** Invitado: se conecta al anfitrión por el código y recibe su vista. Reintenta si se corta. */
export function useInvitado<A, V>(juego: string, codigo: string, miId: string, nombre: string) {
  const [v, setV] = useState<V | null>(null)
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
      const c = peer.connect(idSala(juego, codigo), { reliable: true })
      conn.current = c
      lento = setTimeout(() => { if (!c.open) setRed('lenta') }, 10000)
      c.on('open', () => { clearTimeout(lento); fallos = 0; alguna = true; setRed('conectado'); c.send({ t: 'hola', id: miId, nombre } satisfies Mensaje<A, V>) })
      c.on('data', (d) => {
        const msg = d as Mensaje<A, V>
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
  }, [juego, codigo, miId, nombre])

  const enviar = (a: A) => { if (conn.current?.open) conn.current.send({ t: 'accion', a } satisfies Mensaje<A, V>) }
  return { v, red, enviar }
}
