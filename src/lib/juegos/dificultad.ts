/**
 * Escala de dificultad de `juegos.dificultad_personaje`:
 * 1 muy conocidos · 2 conocidos · 3–4 difíciles o poco conocidos · 5 imposibles.
 * Los filtros son acumulativos: «hasta 2» incluye los de 1 y 2.
 */
import type { Personaje } from '@/lib/types'

export const MUY_CONOCIDOS = 1
export const CONOCIDOS = 2
export const DIFICILES = 4
export const TODOS = 5

export type Nivel = 1 | 2 | 4 | 5
export const NIVELES: { valor: Nivel; texto: string }[] = [
  { valor: 1, texto: 'Muy conocidos' },
  { valor: 2, texto: 'Conocidos' },
  { valor: 4, texto: 'Difíciles' },
  { valor: 5, texto: 'Imposibles' },
]
export const textoNivel = (n: Nivel) => NIVELES.find((x) => x.valor === n)?.texto ?? 'Conocidos'
export const esNivel = (n: unknown): n is Nivel => n === 1 || n === 2 || n === 4 || n === 5

/**
 * Personajes hasta la dificultad pedida; si no llegan a `minimo` (p. ej. con el modo sin spoilers
 * en un capítulo bajo), se sube la dificultad de uno en uno en vez de usar todos de golpe.
 */
export function conDificultad<T extends Pick<Personaje, 'dificultad'>>(personajes: T[], max: number, minimo: number) {
  for (let d = max; d <= 5; d++) {
    const lista = personajes.filter((p) => p.dificultad <= d)
    if (lista.length >= minimo || d === 5) return { lista: lista.length ? lista : personajes, dificultad: d }
  }
  return { lista: personajes, dificultad: 5 }
}

/** Solo la lista de `conDificultad`. */
export const hasta = <T extends Pick<Personaje, 'dificultad'>>(personajes: T[], max: number, minimo: number) => conDificultad(personajes, max, minimo).lista
