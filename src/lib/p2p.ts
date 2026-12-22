/**
 * Conexión directa entre móviles (WebRTC) con PeerJS. El servidor de PeerJS solo presenta
 * a los móviles; los datos de la partida van de móvil a móvil. Por defecto usa el servidor
 * público gratuito de PeerJS; se puede cambiar con NEXT_PUBLIC_PEER_HOST/PORT/PATH/SECURE.
 */
import type { DataConnection, Peer, PeerOptions } from 'peerjs'

export type { DataConnection, Peer }

/** Id de la sala en el servidor de PeerJS (p. ej. «fokagames-impostor-QKTR»). */
export const idSala = (juego: string, codigo: string) => `fokagames-${juego}-${codigo}`

function opciones(): PeerOptions {
  const host = process.env.NEXT_PUBLIC_PEER_HOST
  const o: PeerOptions = { debug: 0 }
  if (host) {
    o.host = host
    o.port = Number(process.env.NEXT_PUBLIC_PEER_PORT || 443)
    o.path = process.env.NEXT_PUBLIC_PEER_PATH || '/'
    o.secure = process.env.NEXT_PUBLIC_PEER_SECURE !== 'false'
  }
  return o
}

/** Abre un «peer»: con id fijo (anfitrión de la sala) o con uno aleatorio (invitado). */
export async function abrirPeer(id?: string): Promise<Peer> {
  const { Peer } = await import('peerjs')
  return new Promise((ok, mal) => {
    const p = id ? new Peer(id, opciones()) : new Peer(opciones())
    const fallo = (e: Error) => { p.off('open', abierto); p.destroy(); mal(e) }
    const abierto = () => { p.off('error', fallo); ok(p) }
    p.once('open', abierto)
    p.once('error', fallo)
  })
}

/** Tipo de error de PeerJS («unavailable-id», «peer-unavailable», «network»…). */
export const tipoError = (e: unknown) => (e as { type?: string })?.type ?? 'desconocido'
