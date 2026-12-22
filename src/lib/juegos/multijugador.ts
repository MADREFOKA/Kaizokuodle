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

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const mes = (p: Personaje) => MESES.findIndex((m) => p.cumpleanos?.toLowerCase().includes(m))
const palabrasNombre = (p: Personaje) => p.nombre.split(/\s+/).filter(Boolean)

/**
 * Temáticas difíciles para Torres que la app sí puede comprobar con los datos de OPBD.
 * Las de apariciones, familia y armas se ocultan en modo sin spoilers (cuentan toda la historia).
 */
export function tematicasDificiles(sinSpoilers: boolean): Condicion[] {
  const t = (id: string, texto: string, cumple: (p: Personaje) => boolean, spoiler = false) =>
    ({ id: `df:${id}`, familia: 'dificil' as const, texto, cumple, spoiler })
  const todas = [
    t('meito', 'Ha tenido una meito', (p) => p.meito, true),
    t('arma', 'Ha tenido un arma con nombre', (p) => p.armas.length > 0, true),
    t('familia', 'Tiene familia conocida en la historia', (p) => p.familia, true),
    t('arcos', 'Aparece en 8 arcos o más', (p) => p.nArcos >= 8, true),
    t('caps', 'Aparece en 150 capítulos o más', (p) => p.nCapitulos >= 150, true),
    t('pocos', 'Aparece en 3 capítulos o menos', (p) => p.nCapitulos > 0 && p.nCapitulos <= 3, true),
    t('edad', 'Tiene 60 años o más', (p) => (p.edad ?? 0) >= 60),
    t('joven', 'Tiene menos de 18 años', (p) => p.edad != null && p.edad < 18),
    t('invierno', 'Cumple años en invierno (diciembre a febrero)', (p) => [11, 0, 1].includes(mes(p))),
    t('verano', 'Cumple años en verano (junio a agosto)', (p) => [5, 6, 7].includes(mes(p))),
    t('vocal', 'Su nombre empieza por vocal', (p) => /^[AEIOUÁÉÍÓÚ]/i.test(p.nombre)),
    t('una', 'Su nombre es una sola palabra', (p) => palabrasNombre(p).length === 1),
    t('tres', 'Su nombre tiene tres palabras o más', (p) => palabrasNombre(p).length >= 3),
    t('d', 'Lleva la «D.» en el nombre', (p) => /\bD\./.test(p.nombre)),
    t('antes100', 'Debuta antes del capítulo 100', (p) => (p.debutCap ?? 9999) < 100),
    t('despues900', 'Debuta a partir del capítulo 900', (p) => (p.debutCap ?? 0) >= 900),
  ]
  return todas.filter((c) => !(sinSpoilers && c.spoiler))
}

/** Ideas de temáticas propias (las juzga quien tiene la torre). */
export const IDEAS_PROPIAS = [
  'Es rubio', 'Tiene el pelo verde', 'Lleva sombrero', 'Lleva gafas', 'Fuma', 'Tiene barba', 'Tiene alguna cicatriz visible',
  'Ha salido en una portada de volumen', 'Ha protagonizado una historia de portada', 'Lleva capa', 'Tiene un tatuaje',
  'Tiene una risa característica', 'Ha llorado en el manga', 'Va siempre con un animal', 'Lleva pendientes',
]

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
export function parecido(p: Personaje, personajes: Personaje[], r: () => number, maxDificultad = 3): Personaje {
  const puntos = (q: Personaje) =>
    q.afiliaciones.filter((a) => p.afiliaciones.includes(a)).length * 3 +
    (q.debutArco && q.debutArco === p.debutArco ? 2 : 0) +
    q.razas.filter((x) => x !== 'Humano' && p.razas.includes(x)).length * 2 +
    q.frutaTipos.filter((x) => p.frutaTipos.includes(x)).length +
    (q.sexo === p.sexo ? 0.5 : 0) + r() * 0.9
  return personajes
    .filter((q) => q.id !== p.id && q.dificultad <= maxDificultad)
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

/**
 * Personajes hasta la dificultad pedida; si no llegan a `minimo` (p. ej. con el modo sin spoilers
 * en un capítulo bajo), se sube la dificultad de uno en uno en vez de usar todos de golpe.
 */
export function conDificultad(personajes: Personaje[], max: number, minimo: number) {
  for (let d = max; d <= 5; d++) {
    const lista = personajes.filter((p) => p.dificultad <= d)
    if (lista.length >= minimo || d === 5) return { lista: lista.length ? lista : personajes, dificultad: d }
  }
  return { lista: personajes, dificultad: 5 }
}

/** Reparto de una ronda: el mismo en todos los móviles con el mismo código y número de ronda. */
export function repartoImpostor(personajes: Personaje[], semilla: string, a: AjustesImpostor) {
  const r = rngCodigo('impostor', semilla)
  const { lista: base, dificultad } = conDificultad(personajes, a.dificultad, 20)
  const secreto = base[Math.floor(r() * base.length)]
  const impostores = new Set(barajar([...Array(a.jugadores).keys()], r).slice(0, a.impostores))
  const otro = parecido(secreto, base, r, dificultad)
  const pista = pistaImpostor(secreto, r)
  const empieza = Math.floor(r() * a.jugadores)
  const carta = (i: number): Carta =>
    !impostores.has(i) ? { impostor: false, personaje: secreto, pista: null }
      : a.tipo === 'pista' ? { impostor: true, personaje: null, pista }
      : { impostor: true, personaje: otro, pista: null }
  return { secreto, impostores, carta, empieza }
}
