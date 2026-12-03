/**
 * Sala en línea de El impostor. El móvil que crea la sala (anfitrión) guarda el estado
 * completo y aplica todas las acciones; a cada jugador le envía solo su «vista».
 */
import { hash } from '@/lib/azar'
import type { AjustesImpostor } from './multijugador'
import { ganador, recuento } from './impostor'

export const MAX_JUGADORES = 12
export const MIN_JUGADORES = 3

export type Jugador = { id: string; nombre: string; conectado: boolean }
export type Mini = { nombre: string; imagen: string | null }
export type CartaMini = { impostor: boolean; personaje: Mini | null; pista: string | null }
export type Config = Omit<AjustesImpostor, 'jugadores'>
export type Resultado = { expulsado: number | null; empatados?: number[]; eraImpostor?: boolean }
export type Reparto = { cartas: CartaMini[]; impostores: number[]; secreto: Mini }

export type EstadoSala = {
  codigo: string
  fase: 'lobby' | 'ronda' | 'votar' | 'resultado'
  jugadores: Jugador[]
  config: Config
  partida: number
  ronda: number
  expulsados: number[]
  ultimo: Resultado | null
  /** votos[i] = a quién vota el jugador i (null si aún no ha votado). */
  votos: (number | null)[]
  cartas: CartaMini[]
  impostores: number[]
  secreto: Mini | null
  ganan: 'inocentes' | 'impostores' | null
}

export type Accion =
  | { t: 'entrar'; nombre: string }
  | { t: 'desconectar' }
  | { t: 'echar'; i: number }
  | { t: 'config'; config: Config }
  | { t: 'empezar' }
  | { t: 'votar' }
  | { t: 'voto'; a: number }
  | { t: 'recuento' }
  | { t: 'siguiente' }
  | { t: 'otra' }
  | { t: 'lobby' }

/** Acciones que solo puede hacer el anfitrión. */
const DEL_ANFITRION = new Set<Accion['t']>(['echar', 'config', 'empezar', 'votar', 'recuento', 'siguiente', 'otra', 'lobby'])

export const nuevaSala = (codigo: string, anfitrion: { id: string; nombre: string }, config: Config): EstadoSala => ({
  codigo, fase: 'lobby', jugadores: [{ ...anfitrion, conectado: true }], config,
  partida: 0, ronda: 1, expulsados: [], ultimo: null, votos: [], cartas: [], impostores: [], secreto: null, ganan: null,
})

export const limpiarNombre = (n: string) => n.replace(/\s+/g, ' ').trim().slice(0, 20)

export const vivos = (s: EstadoSala) => s.jugadores.map((_, i) => i).filter((i) => !s.expulsados.includes(i))
export const impostoresPosibles = (n: number) => (n >= 6 ? 2 : 1)

/** Quién empieza a hablar en la ronda actual (igual para todos). */
export const habla = (s: EstadoSala) => { const v = vivos(s); return v[hash(`${s.codigo}#${s.partida}#${s.ronda}`) % v.length] }

function repartir(s: EstadoSala, reparto: (a: AjustesImpostor, partida: number) => Reparto): EstadoSala {
  const n = s.jugadores.length
  const config = { ...s.config, impostores: Math.min(s.config.impostores, impostoresPosibles(n)) }
  const partida = s.partida + 1
  const r = reparto({ ...config, jugadores: n }, partida)
  return {
    ...s, config, fase: 'ronda', partida, ronda: 1, expulsados: [], ultimo: null,
    votos: Array(n).fill(null), cartas: r.cartas, impostores: r.impostores, secreto: r.secreto, ganan: null,
  }
}

function contar(s: EstadoSala): EstadoSala {
  const votos = vivos(s).map((i) => s.votos[i]).filter((x): x is number => x !== null)
  if (!votos.length) return s
  const r: Resultado = recuento(votos)
  if (r.expulsado !== null) r.eraImpostor = s.impostores.includes(r.expulsado)
  const expulsados = r.expulsado === null ? s.expulsados : [...s.expulsados, r.expulsado]
  const ganan = ganador(s.jugadores.length, new Set(s.impostores), { partida: s.partida, ronda: s.ronda, expulsados, ultimo: r })
  return { ...s, fase: 'resultado', expulsados, ultimo: r, ganan }
}

/** Han votado todos los que siguen en juego y están conectados. */
const todosVotaron = (s: EstadoSala) => vivos(s).every((i) => s.votos[i] !== null || !s.jugadores[i].conectado)

/**
 * Aplica una acción del jugador `quien` (su id). Devuelve el mismo estado si no es válida.
 * `reparto` crea las cartas (lo pone el anfitrión, que es quien tiene los personajes).
 */
export function aplicar(s: EstadoSala, quien: string, a: Accion, reparto: (a: AjustesImpostor, partida: number) => Reparto): EstadoSala {
  const yo = s.jugadores.findIndex((j) => j.id === quien)
  if (DEL_ANFITRION.has(a.t) && yo !== 0) return s

  switch (a.t) {
    case 'entrar': {
      const nombre = limpiarNombre(a.nombre) || `Jugador ${s.jugadores.length + 1}`
      if (yo >= 0) return { ...s, jugadores: s.jugadores.map((j, i) => (i === yo ? { ...j, nombre: s.fase === 'lobby' ? nombre : j.nombre, conectado: true } : j)) }
      if (s.fase !== 'lobby' || s.jugadores.length >= MAX_JUGADORES) return s
      return { ...s, jugadores: [...s.jugadores, { id: quien, nombre: nombreLibre(s, nombre), conectado: true }] }
    }
    case 'desconectar': {
      if (yo <= 0) return s
      if (s.fase === 'lobby') return { ...s, jugadores: s.jugadores.filter((_, i) => i !== yo) }
      const t = { ...s, jugadores: s.jugadores.map((j, i) => (i === yo ? { ...j, conectado: false } : j)) }
      return t.fase === 'votar' && todosVotaron(t) ? contar(t) : t
    }
    case 'echar':
      return s.fase === 'lobby' && a.i > 0 ? { ...s, jugadores: s.jugadores.filter((_, i) => i !== a.i) } : s
    case 'config':
      return s.fase === 'lobby' ? { ...s, config: a.config } : s
    case 'empezar':
      return s.fase === 'lobby' && s.jugadores.length >= MIN_JUGADORES ? repartir(s, reparto) : s
    case 'otra':
      return s.fase === 'resultado' && s.ganan ? repartir(s, reparto) : s
    case 'votar':
      return s.fase === 'ronda' ? { ...s, fase: 'votar', votos: Array(s.jugadores.length).fill(null) } : s
    case 'voto': {
      const v = vivos(s)
      if (s.fase !== 'votar' || !v.includes(yo) || !v.includes(a.a) || a.a === yo) return s
      const t = { ...s, votos: s.votos.map((x, i) => (i === yo ? a.a : x)) }
      return todosVotaron(t) ? contar(t) : t
    }
    case 'recuento':
      return s.fase === 'votar' ? contar(s) : s
    case 'siguiente':
      return s.fase === 'resultado' && !s.ganan ? { ...s, fase: 'ronda', ronda: s.ronda + 1, ultimo: null } : s
    case 'lobby':
      return { ...s, fase: 'lobby', jugadores: s.jugadores.filter((j) => j.conectado), ganan: null, ultimo: null, expulsados: [] }
  }
}

function nombreLibre(s: EstadoSala, nombre: string) {
  const usados = new Set(s.jugadores.map((j) => j.nombre.toLowerCase()))
  if (!usados.has(nombre.toLowerCase())) return nombre
  for (let n = 2; ; n++) if (!usados.has(`${nombre} ${n}`.toLowerCase())) return `${nombre} ${n}`
}

/** Lo que ve cada jugador: su carta, quién ha votado (no a quién) y, al final, la solución. */
export type Vista = Omit<EstadoSala, 'cartas' | 'impostores' | 'secreto' | 'votos'> & {
  yo: number
  carta: CartaMini | null
  votado: boolean[]
  miVoto: number | null
  quedanImpostores: number
  habla: number
  solucion: { impostores: number[]; secreto: Mini; cartaImpostor: CartaMini } | null
}

export function vista(s: EstadoSala, id: string): Vista {
  const yo = s.jugadores.findIndex((j) => j.id === id)
  const { cartas, impostores, secreto, votos, ...resto } = s
  const fin = s.fase === 'resultado' && !!s.ganan && !!secreto
  return {
    ...resto,
    yo,
    carta: s.fase !== 'lobby' && yo >= 0 ? cartas[yo] ?? null : null,
    votado: votos.map((v) => v !== null),
    miVoto: yo >= 0 ? votos[yo] ?? null : null,
    quedanImpostores: impostores.filter((i) => !s.expulsados.includes(i)).length,
    habla: s.fase === 'lobby' ? 0 : habla(s),
    solucion: fin ? { impostores, secreto: secreto!, cartaImpostor: cartas[impostores[0]] } : null,
  }
}
