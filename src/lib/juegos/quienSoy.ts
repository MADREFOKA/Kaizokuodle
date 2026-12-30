/**
 * ¿Quién soy?: cada jugador tiene un personaje que ven todos menos él.
 * Por turnos, cada uno hace una pregunta de sí o no sobre el suyo o intenta adivinarlo.
 */
import { barajar, rng } from '@/lib/azar'
import { normalizar } from '@/lib/texto'
import type { Personaje } from '@/lib/types'
import { conDificultad, type Nivel } from './dificultad'
import { entrar, type Jugador, type Mini } from './sala'

export const MIN_JUGADORES = 2
export type Dificultad = Nivel

export const mini = (p: Personaje): Mini => ({ id: p.id, nombre: p.nombre, imagen: p.imagen })

/** Personajes distintos, uno por jugador, de la dificultad elegida. */
export function repartirPersonajes(personajes: Personaje[], n: number, dificultad: Dificultad, semilla = Math.random()): Personaje[] {
  const { lista } = conDificultad(personajes, dificultad, Math.max(20, n * 3))
  return barajar(lista, rng(Math.floor(semilla * 2 ** 31))).slice(0, n)
}

/** ¿El intento es el personaje? Por id, o por el nombre (por si el otro móvil usa otros datos). */
export const esElMismo = (intento: { id: number; nombre: string }, p: Mini) => intento.id === p.id || normalizar(intento.nombre) === normalizar(p.nombre)

export type Intento = { j: number; nombre: string; ok: boolean }

export type EstadoQS = {
  codigo: string
  fase: 'lobby' | 'juego' | 'fin'
  jugadores: Jugador[]
  dificultad: Dificultad
  partida: number
  asignados: Mini[]
  /** Puesto en que acertó cada jugador (1, 2…) o null. */
  acierto: (number | null)[]
  rendido: boolean[]
  fallos: number[]
  turno: number
  /** Últimos intentos, el más reciente primero. */
  registro: Intento[]
}

export type AccionQS =
  | { t: 'entrar'; nombre: string }
  | { t: 'desconectar' }
  | { t: 'echar'; i: number }
  | { t: 'dificultad'; d: Dificultad }
  | { t: 'empezar' }
  | { t: 'intento'; id: number; nombre: string }
  | { t: 'pasar' }
  | { t: 'rendirse' }
  | { t: 'terminar' }
  | { t: 'otra' }
  | { t: 'lobby' }

const DEL_ANFITRION = new Set<AccionQS['t']>(['echar', 'dificultad', 'empezar', 'terminar', 'otra', 'lobby'])

export const nuevaSalaQS = (codigo: string, anfitrion: { id: string; nombre: string }, dificultad: Dificultad): EstadoQS => ({
  codigo, fase: 'lobby', jugadores: [{ ...anfitrion, conectado: true }], dificultad, partida: 0,
  asignados: [], acierto: [], rendido: [], fallos: [], turno: 0, registro: [],
})

export const terminado = (s: Pick<EstadoQS, 'acierto' | 'rendido'>, i: number) => s.acierto[i] != null || !!s.rendido[i]

/** Siguiente jugador que sigue jugando (y está conectado, si hay alguno así). */
function siguiente(s: EstadoQS): EstadoQS {
  if (s.jugadores.every((_, i) => terminado(s, i))) return { ...s, fase: 'fin' }
  const n = s.jugadores.length
  for (const conectado of [true, false]) {
    for (let k = 1; k <= n; k++) {
      const i = (s.turno + k) % n
      if (!terminado(s, i) && (!conectado || s.jugadores[i].conectado)) return { ...s, turno: i }
    }
  }
  return s
}

function repartir(s: EstadoQS, reparto: (n: number, d: Dificultad) => Mini[]): EstadoQS {
  const n = s.jugadores.length
  return {
    ...s, fase: 'juego', partida: s.partida + 1, asignados: reparto(n, s.dificultad),
    acierto: Array(n).fill(null), rendido: Array(n).fill(false), fallos: Array(n).fill(0),
    turno: Math.floor(Math.random() * n), registro: [],
  }
}

export function aplicarQS(s: EstadoQS, quien: string, a: AccionQS, reparto: (n: number, d: Dificultad) => Mini[]): EstadoQS {
  const yo = s.jugadores.findIndex((j) => j.id === quien)
  if (DEL_ANFITRION.has(a.t) && yo !== 0) return s
  const enJuego = s.fase === 'juego' && yo >= 0 && !terminado(s, yo)

  switch (a.t) {
    case 'entrar': {
      const jugadores = entrar(s.jugadores, s.fase === 'lobby', quien, a.nombre)
      return jugadores ? { ...s, jugadores } : s
    }
    case 'desconectar': {
      if (yo <= 0) return s
      if (s.fase === 'lobby') return { ...s, jugadores: s.jugadores.filter((_, i) => i !== yo) }
      const t = { ...s, jugadores: s.jugadores.map((j, i) => (i === yo ? { ...j, conectado: false } : j)) }
      return t.fase === 'juego' && t.turno === yo ? siguiente(t) : t
    }
    case 'echar':
      return s.fase === 'lobby' && a.i > 0 ? { ...s, jugadores: s.jugadores.filter((_, i) => i !== a.i) } : s
    case 'dificultad':
      return s.fase === 'lobby' ? { ...s, dificultad: a.d } : s
    case 'empezar':
      return s.fase === 'lobby' && s.jugadores.length >= MIN_JUGADORES ? repartir(s, reparto) : s
    case 'otra':
      return s.fase === 'fin' ? repartir(s, reparto) : s
    case 'intento': {
      if (!enJuego || s.turno !== yo) return s
      const ok = esElMismo(a, s.asignados[yo])
      const puesto = s.acierto.filter((x) => x != null).length + 1
      return siguiente({
        ...s,
        acierto: ok ? s.acierto.map((x, i) => (i === yo ? puesto : x)) : s.acierto,
        fallos: ok ? s.fallos : s.fallos.map((x, i) => (i === yo ? x + 1 : x)),
        registro: [{ j: yo, nombre: a.nombre, ok }, ...s.registro].slice(0, 6),
      })
    }
    case 'pasar':
      return s.fase === 'juego' && (yo === s.turno || yo === 0) ? siguiente(s) : s
    case 'rendirse': {
      if (!enJuego) return s
      const t = { ...s, rendido: s.rendido.map((x, i) => (i === yo ? true : x)) }
      return t.turno === yo || t.jugadores.every((_, i) => terminado(t, i)) ? siguiente(t) : t
    }
    case 'terminar':
      return s.fase === 'juego' ? { ...s, fase: 'fin' } : s
    case 'lobby':
      return { ...s, fase: 'lobby', jugadores: s.jugadores.filter((j) => j.conectado), asignados: [], registro: [] }
  }
}

/** Lo que ve cada jugador: los personajes de los demás, y el suyo solo cuando ha terminado. */
export type VistaQS = Omit<EstadoQS, 'asignados'> & { yo: number; personajes: (Mini | null)[] }

export function vistaQS(s: EstadoQS, id: string): VistaQS {
  const yo = s.jugadores.findIndex((j) => j.id === id)
  const { asignados, ...resto } = s
  return {
    ...resto, yo,
    personajes: asignados.map((p, i) => (i !== yo || s.fase === 'fin' || terminado(s, i) ? p : null)),
  }
}

/** Clasificación: primero quien acertó antes, luego con menos fallos; los que se rindieron al final. */
export function clasificacion(v: { jugadores: Jugador[]; acierto: (number | null)[]; fallos: number[] }) {
  return v.jugadores.map((_, i) => i).sort((a, b) => (v.acierto[a] ?? 99) - (v.acierto[b] ?? 99) || v.fallos[a] - v.fallos[b])
}
