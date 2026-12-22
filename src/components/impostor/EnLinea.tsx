'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { repartoImpostor, type AjustesImpostor } from '@/lib/juegos/multijugador'
import {
  aplicar, impostoresPosibles, MIN_JUGADORES, vista, type Accion, type CartaMini, type EstadoSala, type Reparto, type Vista,
} from '@/lib/juegos/impostorSala'
import { Retrato } from '../Retrato'
import { Boton } from '../ui'
import { useAnfitrion as useAnfitrionSala, useInvitado as useInvitadoSala, type Red } from '../enlinea/red'
import { colorJugador, Esperando, Ficha, ListaEspera, MarcoSala } from '../enlinea/Sala'
import { Ajustes } from './Ajustes'

const mini = (p: Personaje | null) => (p ? { nombre: p.nombre, imagen: p.imagen } : null)

function crearReparto(personajes: Personaje[], codigo: string) {
  return (a: AjustesImpostor, partida: number): Reparto => {
    const r = repartoImpostor(personajes, `${codigo}#${partida}#${Math.random()}`, a)
    const cartas: CartaMini[] = [...Array(a.jugadores).keys()].map((i) => { const c = r.carta(i); return { ...c, personaje: mini(c.personaje) } })
    return { cartas, impostores: [...r.impostores].sort((x, y) => x - y), secreto: mini(r.secreto)! }
  }
}

/** Anfitrión de El impostor: la sala genérica con el reparto de cartas de este juego. */
export function useAnfitrion(inicial: EstadoSala, miId: string, personajes: Personaje[], onCambio: (s: EstadoSala) => void) {
  const motor = useMemo(() => {
    const reparto = crearReparto(personajes, inicial.codigo)
    return { aplicar: (s: EstadoSala, quien: string, a: Accion) => aplicar(s, quien, a, reparto), vista }
  }, [personajes, inicial.codigo])
  return useAnfitrionSala<EstadoSala, Accion, Vista>('impostor', inicial, miId, motor, onCambio)
}

export const useInvitado = (codigo: string, miId: string, nombre: string) => useInvitadoSala<Accion, Vista>('impostor', codigo, miId, nombre)

/** Pantalla de la sala en línea: la usan igual el anfitrión y los invitados. */
export function PantallaSala({ v, red, enviar, codigo, esAnfitrion, onSalir }: {
  v: Vista | null; red: Red; enviar: (a: Accion) => void; codigo: string; esAnfitrion: boolean; onSalir: () => void
}) {
  return (
    <MarcoSala codigo={codigo} ruta="/impostor" juego="El impostor" red={red} invitar={!v || v.fase === 'lobby'} onSalir={onSalir}>
      {v && <Fase v={v} enviar={enviar} esAnfitrion={esAnfitrion} />}
    </MarcoSala>
  )
}

function Fase({ v, enviar, esAnfitrion }: { v: Vista; enviar: (a: Accion) => void; esAnfitrion: boolean }) {
  const nombres = v.jugadores.map((j) => j.nombre)
  const anfitrion = nombres[0]
  const fuera = v.expulsados.includes(v.yo)
  const espera = (t: string) => <p className="text-sm text-niebla">{t}</p>

  if (v.fase === 'lobby') {
    const n = v.jugadores.length
    return (
      <section className="panel space-y-5 p-5">
        <ListaEspera jugadores={v.jugadores} yo={v.yo} esAnfitrion={esAnfitrion} onEchar={(i) => enviar({ t: 'echar', i })} min={MIN_JUGADORES} />
        {esAnfitrion ? (
          <>
            <Ajustes config={v.config} maxImpostores={impostoresPosibles(n)} onCambiar={(config) => enviar({ t: 'config', config })} />
            <Boton variante="primario" className="w-full text-lg" disabled={n < MIN_JUGADORES} onClick={() => enviar({ t: 'empezar' })}>
              Empezar con {n} jugadores
            </Boton>
          </>
        ) : (
          <div className="space-y-1 rounded-xl bg-mar/50 p-4 text-sm">
            <p>{v.config.impostores === 1 ? '1 impostor' : '2 impostores'} · {v.config.tipo === 'pista' ? 'el impostor recibe una pista' : 'el impostor recibe un personaje parecido'}</p>
            <Esperando>Esperando a que {anfitrion} empiece la partida…</Esperando>
          </div>
        )}
      </section>
    )
  }

  const lista = (
    <ul className="flex flex-wrap justify-center gap-2">
      {v.jugadores.map((j, i) => (
        <li key={j.id}>
          <Ficha nombre={j.nombre} i={i} tachado={v.expulsados.includes(i)}>
            {!j.conectado && <span className="text-xs text-parcial">sin conexión</span>}
            {v.fase === 'votar' && !v.expulsados.includes(i) && (v.votado[i] ? <span className="text-acierto" aria-label="ha votado">✓</span> : <span className="text-niebla" aria-label="pensando">…</span>)}
          </Ficha>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-niebla">Partida <strong className="tabular-nums text-papel">{v.partida}</strong> · Ronda <strong className="tabular-nums text-papel">{v.ronda}</strong></p>

      {v.carta && !v.solucion && <MiCarta carta={v.carta} fuera={fuera} />}

      {v.fase === 'ronda' && (
        <section className="panel space-y-4 p-6 text-center">
          <p className="font-display text-2xl font-extrabold">Ronda {v.ronda}</p>
          <p>Empieza <strong style={{ color: colorJugador(v.habla) }}>{nombres[v.habla]}</strong>. Por turnos, decid una palabra o frase sobre vuestro personaje.</p>
          {lista}
          {esAnfitrion ? <Boton variante="primario" className="w-full" onClick={() => enviar({ t: 'votar' })}>Abrir votación</Boton>
            : espera(`Cuando acabe la ronda, ${anfitrion} abrirá la votación.`)}
        </section>
      )}

      {v.fase === 'votar' && (
        <section className="panel space-y-4 p-6 text-center">
          <p className="font-display text-2xl font-extrabold">¿Quién es el impostor?</p>
          {fuera ? espera('Te han expulsado: mira cómo votan los demás.')
            : v.miVoto === null ? (
              <div className="grid grid-cols-2 gap-2">
                {v.jugadores.map((j, i) => i !== v.yo && !v.expulsados.includes(i) && (
                  <Boton key={j.id} onClick={() => enviar({ t: 'voto', a: i })}>{j.nombre}</Boton>
                ))}
              </div>
            ) : <p className="anim-pop">Has votado a <strong>{nombres[v.miVoto]}</strong>. Esperando al resto…</p>}
          {lista}
          {esAnfitrion && <button type="button" onClick={() => enviar({ t: 'recuento' })} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Contar ya los votos (si alguien no responde)</button>}
        </section>
      )}

      {v.fase === 'resultado' && v.ultimo && (
        <section aria-live="polite" className="panel space-y-4 p-6 text-center">
          {v.ultimo.expulsado === null ? (
            <p className="font-display text-2xl font-extrabold">Empate{v.ultimo.empatados?.length ? ` entre ${v.ultimo.empatados.map((i) => nombres[i]).join(' y ')}` : ''}: no sale nadie</p>
          ) : v.ultimo.eraImpostor ? (
            <div className="anim-sello rounded-2xl bg-acierto/25 p-4 ring-2 ring-acierto">
              <p className="font-display text-3xl font-extrabold">¡{nombres[v.ultimo.expulsado]} era impostor!</p>
            </div>
          ) : (
            <div className="anim-pop rounded-2xl bg-sombrero/20 p-4 ring-2 ring-sombrero">
              <p className="font-display text-3xl font-extrabold">{nombres[v.ultimo.expulsado]} no era el impostor</p>
            </div>
          )}
          {v.solucion ? (
            <div className="anim-pop space-y-3">
              <p className={`font-display text-3xl font-extrabold ${v.ganan === 'inocentes' ? 'text-acierto' : 'text-sombrero'}`}>
                {v.ganan === 'inocentes' ? '¡Ganan los inocentes!' : v.solucion.impostores.length > 1 ? '¡Ganan los impostores!' : '¡Gana el impostor!'}
              </p>
              <p>{v.solucion.impostores.length > 1 ? 'Los impostores eran' : 'El impostor era'} <strong>{v.solucion.impostores.map((i) => nombres[i]).join(' y ')}</strong>.</p>
              <p className="flex items-center justify-center gap-2">El personaje era <Retrato src={v.solucion.secreto.imagen} alt="" size={32} /><strong>{v.solucion.secreto.nombre}</strong></p>
              <p className="text-sm text-niebla">{v.solucion.cartaImpostor.pista ? `Su pista: ${v.solucion.cartaImpostor.pista}.` : `Su personaje: ${v.solucion.cartaImpostor.personaje?.nombre}.`}</p>
              {esAnfitrion ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Boton variante="primario" onClick={() => enviar({ t: 'otra' })}>Otra partida</Boton>
                  <Boton onClick={() => enviar({ t: 'lobby' })}>Volver a la sala</Boton>
                </div>
              ) : espera(`${anfitrion} decide si jugáis otra.`)}
            </div>
          ) : (
            <>
              <p className="text-niebla">Quedan {v.jugadores.length - v.expulsados.length} jugadores y {v.quedanImpostores === 1 ? 'un impostor' : `${v.quedanImpostores} impostores`} entre ellos.</p>
              {esAnfitrion ? <Boton variante="primario" className="w-full" onClick={() => enviar({ t: 'siguiente' })}>Siguiente ronda</Boton> : espera(`${anfitrion} empezará la siguiente ronda.`)}
            </>
          )}
        </section>
      )}
    </div>
  )
}

/** Tu carta: tapada por defecto para que nadie la vea de reojo. */
function MiCarta({ carta, fuera }: { carta: CartaMini; fuera: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <section className="panel space-y-3 p-5 text-center">
      {ver ? <VerCarta carta={carta} /> : (
        <div className="carta-dorso grid h-40 place-items-center rounded-2xl">
          <p className="font-display text-lg font-bold">Tu carta está tapada</p>
        </div>
      )}
      <Boton variante={ver ? 'secundario' : 'acento'} className="w-full" onClick={() => setVer((x) => !x)}>{ver ? 'Tapar' : 'Ver mi carta'}</Boton>
      {fuera && <p className="text-sm text-niebla">Estás fuera de la partida.</p>}
    </section>
  )
}

export function VerCarta({ carta }: { carta: CartaMini }) {
  if (carta.pista) {
    return (
      <div className="anim-carta space-y-2 rounded-2xl bg-sombrero/20 p-5 ring-2 ring-sombrero">
        <p className="font-display text-3xl font-extrabold text-sombrero">Eres el impostor</p>
        <p className="text-lg">Pista: {carta.pista}</p>
        <p className="text-sm text-niebla">Disimula y averigua el personaje por lo que digan los demás.</p>
      </div>
    )
  }
  return (
    <div className="anim-carta flex flex-col items-center gap-3 rounded-2xl bg-mar/60 p-5">
      <Retrato src={carta.personaje?.imagen ?? null} alt="" size={120} />
      <p className="font-display text-3xl font-extrabold">{carta.personaje?.nombre}</p>
      <p className="text-sm text-niebla">Describe a tu personaje sin decir su nombre.</p>
    </div>
  )
}

