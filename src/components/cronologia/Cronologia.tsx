'use client'
import { useRegistrarDiario } from '@/lib/estadisticas'
import { useLayoutEffect, useRef, useState } from 'react'
import { hoy, rngDiario } from '@/lib/azar'
import { guardarDiario, leerDiario } from '@/lib/guardado'
import { corregir, generarRonda, type ConDebut } from '@/lib/juegos/cronologia'
import { Retrato } from '../Retrato'
import { Boton, PanelFinal, SelectorModo, copiar, type Modo } from '../ui'

type Estado = { orden: number[]; intentos: boolean[][] }

export function Cronologia({ personajes }: { personajes: ConDebut[] }) {
  const porId = new Map(personajes.map((p) => [p.id, p]))
  const diaria = () => {
    const fecha = hoy()
    const ronda = generarRonda(personajes, rngDiario('cronologia', fecha), 3)
    const guardado = leerDiario<Estado>('cronologia', fecha)
    return { fecha, estado: guardado ?? { orden: ronda.map((p) => p.id), intentos: [] } }
  }
  const [inicial] = useState(diaria)
  const [modo, setModo] = useState<Modo>('diario')
  const [fecha, setFecha] = useState(inicial.fecha)
  const [estado, setEstado] = useState<Estado>(inicial.estado)
  // Arrastre con puntero (ratón y táctil) desde el asa: índice arrastrado, desplazamiento y hueco de destino.
  const [arrastre, setArrastre] = useState<{ de: number; dy: number; destino: number } | null>(null)
  const inicioY = useRef(0)
  const puntero = useRef<number | null>(null)
  const lista = useRef<HTMLOListElement>(null)
  const [anuncio, setAnuncio] = useState('')
  const enfocar = useRef<{ id: number; dir: 'subir' | 'bajar' } | null>(null)
  const posicionesAntes = useRef<Map<number, number> | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [verArcos, setVerArcos] = useState(false)

  const orden = estado.orden.map((id) => porId.get(id)!).filter(Boolean)
  const ultimo = estado.intentos.at(-1)
  const resuelto = !!ultimo && ultimo.every(Boolean)
  useRegistrarDiario('cronologia', modo === 'diario' && resuelto, fecha, { gano: true, valor: estado.intentos.length })

  const actualizar = (e: Estado) => {
    setEstado(e)
    if (modo === 'diario') guardarDiario('cronologia', fecha, e)
  }

  const mover = (de: number, a: number) => {
    if (resuelto || a < 0 || a >= orden.length || de === a) return
    // FLIP: guarda dónde estaba cada fila para animar el cambio de sitio.
    posicionesAntes.current = new Map([...(lista.current?.children ?? [])].map((li) => [Number((li as HTMLElement).dataset.id), li.getBoundingClientRect().top]))
    const nuevo = [...estado.orden]
    const [x] = nuevo.splice(de, 1)
    nuevo.splice(a, 0, x)
    actualizar({ ...estado, orden: nuevo })
    // Aviso diferido: si el foco se recoloca a la vez, el lector de pantalla se lo comería.
    setAnuncio('')
    setTimeout(() => setAnuncio(`${porId.get(x)?.nombre}, posición ${a + 1} de ${nuevo.length}.`), 400)
  }

  const moverConBoton = (i: number, dir: 'subir' | 'bajar') => {
    const a = dir === 'subir' ? i - 1 : i + 1
    // Mantiene el foco en la misma flecha de la fila movida; si queda desactivada (extremo), pasa a la otra.
    const extremo = dir === 'subir' ? a === 0 : a === orden.length - 1
    enfocar.current = { id: orden[i].id, dir: extremo ? (dir === 'subir' ? 'bajar' : 'subir') : dir }
    mover(i, a)
  }

  useLayoutEffect(() => {
    const antes = posicionesAntes.current
    posicionesAntes.current = null
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (antes && lista.current && !reducir) {
      for (const li of lista.current.children as HTMLCollectionOf<HTMLElement>) {
        const y0 = antes.get(Number(li.dataset.id))
        const dy = y0 == null ? 0 : y0 - li.getBoundingClientRect().top
        if (dy) li.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' })
      }
    }
    const f = enfocar.current
    enfocar.current = null
    if (f) lista.current?.querySelector<HTMLButtonElement>(`[data-id="${f.id}"] [data-dir="${f.dir}"]`)?.focus({ preventScroll: true })
  }, [estado.orden])

  // Hueco de destino según el centro de cada fila (no según el elemento bajo el puntero, que es el asa capturada).
  const destinoPara = (y: number) => {
    const filas = [...(lista.current?.children ?? [])] as HTMLElement[]
    const i = filas.findIndex((li) => { const r = li.getBoundingClientRect(); return y < r.top + r.height / 2 })
    return i === -1 ? filas.length : i
  }

  const empezar = (e: React.PointerEvent<HTMLElement>, i: number) => {
    if (resuelto || e.button !== 0 || puntero.current !== null) return
    puntero.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    inicioY.current = e.clientY
    setArrastre({ de: i, dy: 0, destino: i })
  }
  const seguir = (e: React.PointerEvent) => {
    if (e.pointerId !== puntero.current || !arrastre) return
    setArrastre({ ...arrastre, dy: e.clientY - inicioY.current, destino: destinoPara(e.clientY) })
  }
  const soltar = (e: React.PointerEvent) => {
    if (e.pointerId !== puntero.current || !arrastre) return
    puntero.current = null
    const { de, destino } = arrastre
    setArrastre(null)
    mover(de, destino > de ? destino - 1 : destino)
  }
  const cancelar = (e: React.PointerEvent | React.KeyboardEvent) => {
    if ('pointerId' in e && e.pointerId !== puntero.current) return
    puntero.current = null
    if (arrastre) setAnuncio('Movimiento cancelado.')
    setArrastre(null)
  }

  const comprobar = () => actualizar({ ...estado, intentos: [...estado.intentos, corregir(orden)] })

  const cambiarModo = (m: Modo) => {
    setModo(m); setVerArcos(false)
    if (m === 'diario') { const d = diaria(); setFecha(d.fecha); setEstado(d.estado) }
    else nuevaLibre()
  }
  const nuevaLibre = () => { setVerArcos(false); return setEstado({ orden: generarRonda(personajes, Math.random, 4).map((p) => p.id), intentos: [] }) }

  // Tras comprobar, cada posición se marca hasta que vuelvas a mover algo.
  const marcas = ultimo && estado.intentos.length && corregir(orden).every((v, i) => v === ultimo[i]) ? ultimo : null

  const compartir = async () => {
    const filas = estado.intentos.map((f) => f.map((v) => (v ? '🟩' : '🟥')).join(''))
    if (await copiar(`Cronología · ${fecha}\n${filas.join('\n')}\n${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH}/cronologia/`)) {
      setCopiado(true); setTimeout(() => setCopiado(false), 2000)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-center"><SelectorModo modo={modo} onCambiar={cambiarModo} /></div>

      {resuelto && (
        <PanelFinal titulo="¡Orden correcto!"
          acciones={modo === 'diario'
            ? <Boton variante="acento" onClick={compartir}>{copiado ? 'Copiado' : 'Copiar resultado'}</Boton>
            : <Boton variante="primario" onClick={nuevaLibre}>Otra ronda</Boton>}>
          {estado.intentos.length === 1 ? 'A la primera.' : `En ${estado.intentos.length} intentos.`}
          {modo === 'diario' && ' Mañana, otra ronda.'}
        </PanelFinal>
      )}

      <div className="mx-auto max-w-xl space-y-2">
        <p className="text-sm text-niebla">Primera aparición</p>
        <ol ref={lista} className="relative space-y-2" onKeyDown={(e) => e.key === 'Escape' && arrastre && cancelar(e)}>
          {orden.map((p, i) => {
            const marca = marcas?.[i]
            const color = resuelto || marca ? 'bg-acierto' : marca === false ? 'bg-fallo' : 'bg-tinta/90'
            const levantado = arrastre?.de === i
            // Línea de destino: encima de la fila de destino, o debajo de la última; no si es su propio sitio.
            const linea = arrastre && arrastre.destino !== arrastre.de && arrastre.destino !== arrastre.de + 1
              ? arrastre.destino === i ? 'antes' : arrastre.destino === orden.length && i === orden.length - 1 ? 'despues' : null
              : null
            return (
              <li key={p.id} data-id={p.id}
                style={levantado ? { translate: `0 ${arrastre.dy}px` } : undefined}
                className={`ficha relative flex items-center gap-3 rounded-xl p-2 pr-3 backdrop-blur transition-colors ${color} ${levantado ? 'pointer-events-none z-10 scale-[1.02] !bg-tinta-2 shadow-2xl shadow-black/50' : ''}
                  ${linea === 'antes' ? 'before:absolute before:inset-x-2 before:-top-[6px] before:h-1 before:rounded-full before:bg-berry' : ''}
                  ${linea === 'despues' ? 'after:absolute after:inset-x-2 after:-bottom-[6px] after:h-1 after:rounded-full after:bg-berry' : ''}`}>
                {!resuelto && (
                  <span aria-hidden title="Arrastra para mover"
                    onPointerDown={(e) => empezar(e, i)} onPointerMove={seguir} onPointerUp={soltar} onPointerCancel={cancelar} onLostPointerCapture={cancelar}
                    className="grid h-12 w-6 shrink-0 cursor-grab touch-none select-none place-items-center rounded-md text-papel/60 [-webkit-user-select:none] hover:bg-black/20 active:cursor-grabbing">⠿</span>
                )}
                <span className="w-6 text-center font-display text-lg font-extrabold text-papel/70">{i + 1}</span>
                <Retrato src={p.imagen} alt="" size={48} />
                <span className="min-w-0 flex-1 font-display font-bold leading-tight">
                  {p.nombre}
                  {resuelto ? <span className="block font-sans text-sm font-normal opacity-85">{p.debutArco}, cap. {p.debutCap}</span>
                    : verArcos && <span className="block font-sans text-sm font-normal opacity-85">Debuta en {p.debutArco}</span>}
                </span>
                {!resuelto && (
                  <span className="flex gap-1">
                    <button type="button" data-dir="subir" aria-label={`Subir a ${p.nombre}`} disabled={i === 0} onClick={() => moverConBoton(i, 'subir')}
                      className="grid size-9 place-items-center rounded-lg bg-black/20 hover:bg-black/35 disabled:opacity-30">▲</button>
                    <button type="button" data-dir="bajar" aria-label={`Bajar a ${p.nombre}`} disabled={i === orden.length - 1} onClick={() => moverConBoton(i, 'bajar')}
                      className="grid size-9 place-items-center rounded-lg bg-black/20 hover:bg-black/35 disabled:opacity-30">▼</button>
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        <p aria-live="polite" className="sr-only">{anuncio}</p>
        <p className="text-sm text-niebla">Última aparición</p>
      </div>

      {!resuelto && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Boton variante="primario" onClick={comprobar}>Comprobar</Boton>
          {estado.intentos.length > 0 && !verArcos && <Boton onClick={() => setVerArcos(true)}>💡 Ver arcos de debut</Boton>}
          <span className="text-sm text-niebla">
            {estado.intentos.length ? `${estado.intentos.length} ${estado.intentos.length === 1 ? 'intento' : 'intentos'}` : 'Arrastra desde ⠿ o usa las flechas para ordenar.'}
          </span>
        </div>
      )}
    </div>
  )
}
