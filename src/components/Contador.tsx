'use client'
import { useEffect, useRef } from 'react'

/**
 * Cifra que sube desde 0 hasta su valor. Escribe directamente en el nodo para no
 * re-renderizar en cada fotograma; con movimiento reducido muestra el valor final.
 */
export function Contador({ valor, formato, duracion = 700 }: { valor: number; formato: (n: number) => string; duracion?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.textContent = formato(0)
    let raf = 0
    const inicio = performance.now()
    const paso = (t: number) => {
      const x = Math.min(1, (t - inicio) / duracion)
      el.textContent = formato(Math.round(valor * (1 - (1 - x) ** 3)))
      if (x < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor, duracion, formato])
  return <span ref={ref} aria-label={formato(valor)}>{formato(valor)}</span>
}
