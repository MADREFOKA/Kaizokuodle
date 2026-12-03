/** Lógica de rondas, votos y fin de partida de El impostor (sin interfaz). */

export type Estado = {
  /** Número de reparto: al empezar otra partida cambian personaje e impostores. */
  partida: number
  /** Ronda de pistas dentro de la partida (1, 2, 3…). */
  ronda: number
  expulsados: number[]
  /** Resultado de la última votación: expulsado (o null si hubo empate). */
  ultimo: { expulsado: number | null; empatados?: number[] } | null
}

export const nuevoEstado = (partida = 1): Estado => ({ partida, ronda: 1, expulsados: [], ultimo: null })

export const vivos = (n: number, e: Estado) => [...Array(n).keys()].filter((i) => !e.expulsados.includes(i))

/** Ganan los inocentes si no queda ningún impostor; ganan los impostores si igualan a los inocentes. */
export function ganador(n: number, impostores: Set<number>, e: Estado): 'inocentes' | 'impostores' | null {
  const v = vivos(n, e)
  const imp = v.filter((i) => impostores.has(i)).length
  if (imp === 0) return 'inocentes'
  if (v.length - imp <= imp) return 'impostores'
  return null
}

/** Recuento de votos: el más votado sale; si hay empate en cabeza, no sale nadie. */
export function recuento(votos: number[]): { expulsado: number | null; empatados?: number[] } {
  const c = new Map<number, number>()
  for (const v of votos) c.set(v, (c.get(v) ?? 0) + 1)
  const max = Math.max(...c.values())
  const top = [...c.entries()].filter(([, n]) => n === max).map(([i]) => i)
  return top.length === 1 ? { expulsado: top[0] } : { expulsado: null, empatados: top }
}

/** Quién empieza a hablar en cada ronda (entre los que siguen jugando), igual en todos los móviles. */
export const empieza = (vivosRonda: number[], semilla: number) => vivosRonda[semilla % vivosRonda.length]
