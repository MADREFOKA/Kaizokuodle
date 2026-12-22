/** Piezas comunes de las salas en línea. */
export const MAX_JUGADORES = 12

export type Jugador = { id: string; nombre: string; conectado: boolean }
/** Personaje reducido a lo que se envía por la red. */
export type Mini = { id: number; nombre: string; imagen: string | null }

export const limpiarNombre = (n: string) => n.replace(/\s+/g, ' ').trim().slice(0, 20)

/** Evita dos jugadores con el mismo nombre («Ana», «Ana 2»). */
export function nombreLibre(jugadores: Jugador[], nombre: string) {
  const usados = new Set(jugadores.map((j) => j.nombre.toLowerCase()))
  if (!usados.has(nombre.toLowerCase())) return nombre
  for (let n = 2; ; n++) if (!usados.has(`${nombre} ${n}`.toLowerCase())) return `${nombre} ${n}`
}

/**
 * Alguien entra (o vuelve) a la sala. Devuelve los jugadores nuevos, o null si no puede entrar:
 * en la sala de espera entra cualquiera hasta 12; con la partida empezada solo vuelven los que ya estaban.
 */
export function entrar(jugadores: Jugador[], enEspera: boolean, quien: string, nombre: string): Jugador[] | null {
  const limpio = limpiarNombre(nombre) || `Jugador ${jugadores.length + 1}`
  const yo = jugadores.findIndex((j) => j.id === quien)
  if (yo >= 0) return jugadores.map((j, i) => (i === yo ? { ...j, nombre: enEspera ? limpio : j.nombre, conectado: true } : j))
  if (!enEspera || jugadores.length >= MAX_JUGADORES) return null
  return [...jugadores, { id: quien, nombre: nombreLibre(jugadores, limpio), conectado: true }]
}
