import type { Personaje } from '@/lib/types'
import { barajar, hash, rng } from '@/lib/azar'
import { sufijoSpoiler } from '@/lib/contexto'
import { respuestas, type Condicion } from './condiciones'

/** Letras sin ambigüedad (sin I, L, O, 0, 1) para dictar el código en voz alta. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function nuevoCodigo(largo = 4) {
  const a = new Uint32Array(largo)
  crypto.getRandomValues(a)
  return [...a].map((n) => LETRAS[n % LETRAS.length]).join('')
}

export const limpiarCodigo = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Generador compartido: mismo juego + mismo código (+ mismo capítulo sin spoilers) = misma partida en todos los móviles. */
export const rngCodigo = (juego: string, codigo: string) => rng(hash(`${juego}:${limpiarCodigo(codigo)}${sufijoSpoiler()}`))

/** La condición, escrita como pregunta de sí o no. */
export function pregunta(c: Condicion): string {
  const t = c.texto
  switch (c.familia) {
    case 'afiliacion': return `¿Es de ${t}?`
    case 'fruta': return t.startsWith('Ha ') ? `¿${t}?` : `¿Tiene ${t.startsWith('Zoan Mítica') ? 'una fruta Zoan Mítica' : t.replace('Fruta', 'una fruta')}?`
    case 'haki': return `¿Tiene ${t}?`
    case 'origen': return `¿${t.replace('Nacido en', 'Nació en')}?`
    case 'raza': return `¿Es ${t.toLowerCase()}?`
    case 'recompensa': return t === 'Tiene recompensa' ? '¿Tiene recompensa?' : `¿Tiene una ${t.toLowerCase()}?`
    case 'sexo': return `¿Es ${t.toLowerCase()}?`
    case 'ocupacion': return `¿Su ocupación es «${t}»?`
    default: return `¿${t}?`
  }
}

/** Temática de torre, en minúscula inicial para frases («Mi torre es de: …»). */
export const tematica = (c: Condicion) => c.texto

/** Preguntas que dividen a los personajes que quedan, de más a menos equilibradas. */
export function preguntasUtiles(banco: Condicion[], quedan: Personaje[]) {
  return banco
    .map((c) => ({ c, si: respuestas(quedan, c).length }))
    .filter(({ si }) => si > 0 && si < quedan.length)
    .sort((a, b) => Math.abs(a.si - quedan.length / 2) - Math.abs(b.si - quedan.length / 2))
}

/** 20 personajes conocidos para Quién es quién, con variedad de afiliaciones. */
export function tableroQuien(personajes: Personaje[], codigo: string, n = 20): Personaje[] {
  const r = rngCodigo('quien', codigo)
  const conocidos = personajes.filter((p) => p.dificultad <= 2)
  const pool = conocidos.length >= n * 2 ? conocidos : personajes
  const elegidos: Personaje[] = []
  const porAfiliacion = new Map<string, number>()
  for (const p of barajar(pool, r)) {
    const a = p.afiliaciones[0] ?? '—'
    if ((porAfiliacion.get(a) ?? 0) >= 3) continue
    porAfiliacion.set(a, (porAfiliacion.get(a) ?? 0) + 1)
    elegidos.push(p)
    if (elegidos.length === n) break
  }
  return elegidos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Temáticas posibles para Torres: ni muy pequeñas ni muy amplias. */
export function tematicasTorre(personajes: Personaje[], banco: Condicion[]) {
  const conocidos = personajes.filter((p) => p.dificultad <= 3)
  return banco
    .map((c) => ({ c, n: respuestas(conocidos, c).length }))
    .filter(({ n }) => n >= 8 && n < conocidos.length * 0.35)
    .map(({ c }) => c)
}

/**
 * Personaje parecido para el impostor: comparte afiliación, arco de debut, raza o tipo de fruta.
 * Devuelve el más parecido entre los conocidos (con algo de azar para no repetir siempre el mismo).
 */
export function parecido(p: Personaje, personajes: Personaje[], r: () => number): Personaje {
  const puntos = (q: Personaje) =>
    q.afiliaciones.filter((a) => p.afiliaciones.includes(a)).length * 3 +
    (q.debutArco && q.debutArco === p.debutArco ? 2 : 0) +
    q.razas.filter((x) => x !== 'Humano' && p.razas.includes(x)).length * 2 +
    q.frutaTipos.filter((x) => p.frutaTipos.includes(x)).length +
    (q.sexo === p.sexo ? 0.5 : 0) + r() * 0.9
  return personajes
    .filter((q) => q.id !== p.id && q.dificultad <= 3)
    .map((q) => ({ q, s: puntos(q) }))
    .sort((a, b) => b.s - a.s)[0].q
}

/** Pista para el impostor: un dato del personaje que no lo delata del todo. */
export function pistaImpostor(p: Personaje, r: () => number): string {
  const opciones = [
    p.afiliaciones[0] && `Está relacionado con ${p.afiliaciones[0]}`,
    p.debutArco && `Aparece por primera vez en ${p.debutArco}`,
    p.razas.find((x) => x !== 'Humano') && `Es de raza ${p.razas.find((x) => x !== 'Humano')!.toLowerCase()}`,
    p.frutaTipos[0] && `Tiene una fruta ${p.frutaTipos[0]}`,
    p.origen && !['Desconocido'].includes(p.origen) && `Nació en ${p.origen === 'Grand Line' ? 'el ' : ''}${p.origen}`,
  ].filter((x): x is string => !!x)
  return opciones.length ? opciones[Math.floor(r() * opciones.length)] : 'Es un personaje de One Piece'
}

export type AjustesImpostor = { jugadores: number; impostores: number; tipo: 'pista' | 'parecido'; dificultad: 2 | 3 | 5 }
export type Carta = { impostor: boolean; personaje: Personaje | null; pista: string | null }

const DIF = { F: 2, N: 3, D: 5 } as const
const DIF_LETRA = { 2: 'F', 3: 'N', 5: 'D' } as const

/** Código de impostor: 4 letras + ajustes (p. ej. «QKTR6P1N» = 6 jugadores, pista, 1 impostor, normal). */
export const codigoImpostor = (base: string, a: AjustesImpostor) =>
  `${base}${a.jugadores}${a.tipo === 'pista' ? 'P' : 'S'}${a.impostores}${DIF_LETRA[a.dificultad]}`

export function leerCodigoImpostor(codigo: string): { base: string; ajustes: AjustesImpostor } | null {
  const m = limpiarCodigo(codigo).match(/^([A-Z2-9]{4})(1[0-2]|[3-9])([PS])([12])([FND])$/)
  if (!m) return null
  const ajustes: AjustesImpostor = { jugadores: Number(m[2]), tipo: m[3] === 'P' ? 'pista' : 'parecido', impostores: Number(m[4]), dificultad: DIF[m[5] as keyof typeof DIF] }
  return ajustes.impostores < ajustes.jugadores - 1 ? { base: m[1], ajustes } : null
}

/** Reparto de una ronda: el mismo en todos los móviles con el mismo código y número de ronda. */
export function repartoImpostor(personajes: Personaje[], semilla: string, a: AjustesImpostor) {
  const r = rngCodigo('impostor', semilla)
  const pool = personajes.filter((p) => p.dificultad <= a.dificultad)
  const base = pool.length >= 20 ? pool : personajes
  const secreto = base[Math.floor(r() * base.length)]
  const impostores = new Set(barajar([...Array(a.jugadores).keys()], r).slice(0, a.impostores))
  const otro = parecido(secreto, base.length >= 20 ? base : personajes, r)
  const pista = pistaImpostor(secreto, r)
  const empieza = Math.floor(r() * a.jugadores)
  const carta = (i: number): Carta =>
    !impostores.has(i) ? { impostor: false, personaje: secreto, pista: null }
      : a.tipo === 'pista' ? { impostor: true, personaje: null, pista }
      : { impostor: true, personaje: otro, pista: null }
  return { secreto, impostores, carta, empieza }
}
