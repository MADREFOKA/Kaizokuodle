'use client'
import { useMemo, useState } from 'react'
import type { Personaje } from '@/lib/types'
import { leer, guardar } from '@/lib/guardado'
import { bancoDeCondiciones, type Condicion } from '@/lib/juegos/condiciones'
import { IDEAS_PROPIAS, tematicasDificiles, tematicasTorre } from '@/lib/juegos/multijugador'
import { useCapitulo } from '@/lib/capitulo'
import { Buscador } from '../Buscador'
import { Retrato } from '../Retrato'
import { Boton } from '../ui'

type Jugada = { id: number; entra: boolean }
type Partida = { tematica: string | null; mia: Jugada[]; rival: Jugada[] }
const CLAVE = 'torres:partida'
const vacia: Partida = { tematica: null, mia: [], rival: [] }

const FAMILIAS: Record<Condicion['familia'], string> = {
  afiliacion: 'Afiliación', fruta: 'Fruta del diablo', haki: 'Haki', origen: 'Origen', raza: 'Raza', debut: 'Debut',
  recompensa: 'Recompensa', estado: 'Estado', sexo: 'Sexo', altura: 'Altura', ocupacion: 'Ocupación', dificil: 'Difíciles',
}

/** Temática propia: texto libre que juzga quien tiene la torre. Se guarda como «propia:texto». */
const PROPIA = 'propia:'

export function Torres({ personajes }: { personajes: Personaje[] }) {
  const banco = useMemo(() => bancoDeCondiciones(personajes), [personajes])
  const capitulo = useCapitulo()
  const normales = useMemo(() => tematicasTorre(personajes, banco), [personajes, banco])
  const dificiles = useMemo(() => tematicasDificiles(capitulo != null), [capitulo])
  const tematicas = useMemo(() => [...normales, ...dificiles], [normales, dificiles])
  const porId = useMemo(() => new Map(personajes.map((p) => [p.id, p])), [personajes])
  const [partida, setPartida] = useState<Partida>(() => leer<Partida>(CLAVE, vacia))
  const [vista, setVista] = useState<'mia' | 'rival'>('mia')
  const actualizar = (p: Partida) => { setPartida(p); guardar(CLAVE, p) }

  const propia = partida.tematica?.startsWith(PROPIA) ? partida.tematica.slice(PROPIA.length) : null
  const mia = propia ?? tematicas.find((t) => t.id === partida.tematica)
  if (!mia) return <ElegirTematica normales={normales} dificiles={dificiles} onElegir={(id) => actualizar({ ...vacia, tematica: id })} />

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3">
        <div role="tablist" aria-label="Torre" className="inline-flex rounded-full bg-tinta/80 p-1 backdrop-blur">
          {(['mia', 'rival'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
              className={`rounded-full px-5 py-2 font-display font-bold transition ${vista === v ? 'bg-papel text-mar' : 'text-niebla hover:text-papel'}`}>
              {v === 'mia' ? 'Mi torre' : 'Torre del rival'}
            </button>
          ))}
        </div>
        <NuevaPartida onConfirmar={() => actualizar(vacia)} />
      </div>
      {vista === 'mia'
        ? <MiTorre tematica={mia} jugadas={partida.mia} porId={porId} personajes={personajes} onJugar={(j) => actualizar({ ...partida, mia: [...partida.mia, j] })} />
        : <TorreRival tematicas={tematicas} jugadas={partida.rival} porId={porId} personajes={personajes}
            onCambiar={(rival) => actualizar({ ...partida, rival })} />}
    </div>
  )
}

function ElegirTematica({ normales, dificiles, onElegir }: { normales: Condicion[]; dificiles: Condicion[]; onElegir: (id: string) => void }) {
  const [tipo, setTipo] = useState<'normal' | 'dificil' | 'propia'>('normal')
  const [filtro, setFiltro] = useState('')
  const [texto, setTexto] = useState('')
  const tematicas = tipo === 'dificil' ? dificiles : normales
  const lista = tematicas.filter((t) => t.texto.toLowerCase().includes(filtro.toLowerCase()))
  const grupos = Object.entries(FAMILIAS).map(([f, nombre]) => ({ nombre, items: lista.filter((t) => t.familia === f) })).filter((g) => g.items.length)
  const pestanas = [['normal', 'Normales'], ['dificil', 'Difíciles'], ['propia', 'Propia']] as const
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl bg-tinta/90 p-5 text-center backdrop-blur">
        <p className="text-lg">Elige en secreto la temática de tu torre. Que no te vea el rival.</p>
        <div role="tablist" aria-label="Tipo de temática" className="mt-3 inline-flex rounded-full bg-mar/70 p-1">
          {pestanas.map(([v, t]) => (
            <button key={v} role="tab" aria-selected={tipo === v} onClick={() => setTipo(v)}
              className={`rounded-full px-4 py-1.5 font-display font-bold transition ${tipo === v ? 'bg-papel text-mar' : 'text-niebla hover:text-papel'}`}>{t}</button>
          ))}
        </div>
        <p className="mt-2 text-sm text-niebla">
          {tipo === 'normal' ? 'La app comprueba sola si cada personaje entra.'
            : tipo === 'dificil' ? 'Más difíciles de adivinar; también las comprueba la app.'
            : 'Escribe la que quieras. Como la app no la conoce, tú decides si cada personaje entra.'}
        </p>
        {tipo !== 'propia' && (
          <Boton variante="primario" className="mt-3" onClick={() => onElegir(tematicas[Math.floor(Math.random() * tematicas.length)].id)}>Temática al azar</Boton>
        )}
      </div>
      {tipo === 'propia' ? (
        <form className="space-y-3 rounded-2xl bg-tinta/90 p-5 backdrop-blur" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) onElegir(PROPIA + texto.trim()) }}>
          <label htmlFor="propia" className="text-sm text-niebla">Tu temática</label>
          <div className="flex gap-2">
            <input id="propia" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={80} placeholder="Por ejemplo: Es rubio" autoComplete="off"
              className="min-w-0 flex-1 rounded-xl border-2 border-tinta-2 bg-mar px-4 py-3 focus:border-berry focus-visible:outline-none" />
            <Boton type="submit" variante="primario" disabled={!texto.trim()}>Usar</Boton>
          </div>
          <p className="text-sm text-niebla">Ideas:</p>
          <div className="flex flex-wrap gap-2">
            {IDEAS_PROPIAS.map((i) => (
              <button key={i} type="button" onClick={() => setTexto(i)} className="rounded-full bg-mar/70 px-3 py-1.5 text-sm ring-1 ring-tinta-2 hover:ring-berry">{i}</button>
            ))}
          </div>
        </form>
      ) : <>
      <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar temática…" aria-label="Buscar temática"
        className="w-full rounded-xl border-2 border-tinta-2 bg-tinta px-4 py-3 focus:border-berry focus-visible:outline-none" />
      {grupos.map((g) => (
        <section key={g.nombre}>
          <h2 className="mb-2 font-display font-bold text-niebla">{g.nombre}</h2>
          <div className="flex flex-wrap gap-2">
            {g.items.map((t) => (
              <button key={t.id} type="button" onClick={() => onElegir(t.id)}
                className="rounded-full bg-tinta/90 px-4 py-2 text-sm ring-1 ring-tinta-2 backdrop-blur hover:ring-berry">{t.texto}</button>
            ))}
          </div>
        </section>
      ))}
      </>}
    </div>
  )
}

function MiTorre({ tematica, jugadas, porId, personajes, onJugar }: {
  tematica: Condicion | string; jugadas: Jugada[]; porId: Map<number, Personaje>; personajes: Personaje[]; onJugar: (j: Jugada) => void
}) {
  const [ver, setVer] = useState(false)
  const [pendiente, setPendiente] = useState<Personaje | null>(null)
  const ultima = jugadas.at(-1)
  const propia = typeof tematica === 'string'
  const texto = propia ? tematica : tematica.texto
  const elegir = (p: Personaje) => (propia ? setPendiente(p) : onJugar({ id: p.id, entra: tematica.cumple(p) }))
  const decidir = (entra: boolean) => { if (pendiente) onJugar({ id: pendiente.id, entra }); setPendiente(null) }
  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[1fr_auto]">
      <div className="space-y-4">
        <button type="button" onClick={() => setVer((v) => !v)}
          className="w-full rounded-2xl bg-tinta/90 p-4 text-left ring-2 ring-berry/60 backdrop-blur">
          <span className="block text-xs text-niebla">Tu temática {ver ? '(pulsa para ocultar)' : '(pulsa para ver)'}</span>
          <span className="font-display text-xl font-bold">{ver ? texto : '• • • • • • •'}</span>
          {propia && <span className="mt-1 block text-xs text-niebla">Temática propia: decides tú si cada personaje entra.</span>}
        </button>
        <div className="rounded-2xl bg-tinta/90 p-4 backdrop-blur">
          {pendiente ? (
            <div className="flex flex-wrap items-center gap-3">
              <Retrato src={pendiente.imagen} alt="" size={48} />
              <p className="flex-1"><strong>{pendiente.nombre}</strong>: ¿entra en «{texto}»?</p>
              <Boton className="!bg-acierto" onClick={() => decidir(true)}>Entra</Boton>
              <Boton className="!bg-fallo" onClick={() => decidir(false)}>No entra</Boton>
            </div>
          ) : (
            <>
              <p className="mb-2 text-sm text-niebla">¿Qué personaje te ha dicho tu rival?</p>
              <Buscador opciones={personajes} excluir={new Set(jugadas.map((j) => j.id))} onElegir={elegir} />
            </>
          )}
        </div>
        {ultima && (
          <p aria-live="polite" className={`ficha rounded-2xl px-5 py-4 text-center font-display text-xl font-extrabold ${ultima.entra ? 'bg-acierto' : 'bg-fallo'}`}>
            {porId.get(ultima.id)?.nombre} {ultima.entra ? 'entra en tu torre' : 'no entra'}. Díselo.
          </p>
        )}
        <Descartes jugadas={jugadas} porId={porId} />
      </div>
      <Torre jugadas={jugadas} porId={porId} titulo="Tu torre" />
    </div>
  )
}

function TorreRival({ tematicas, jugadas, porId, personajes, onCambiar }: {
  tematicas: Condicion[]; jugadas: Jugada[]; porId: Map<number, Personaje>; personajes: Personaje[]; onCambiar: (j: Jugada[]) => void
}) {
  const [pendiente, setPendiente] = useState<Personaje | null>(null)
  const [ayuda, setAyuda] = useState(false)
  const posibles = tematicas.filter((t) => jugadas.every((j) => { const p = porId.get(j.id); return !p || t.cumple(p) === j.entra }))
  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[1fr_auto]">
      <div className="space-y-4">
        <div className="rounded-2xl bg-tinta/90 p-4 backdrop-blur">
          {pendiente ? (
            <div className="flex flex-wrap items-center gap-3">
              <Retrato src={pendiente.imagen} alt="" size={48} />
              <p className="flex-1"><strong>{pendiente.nombre}</strong>: ¿qué te ha dicho?</p>
              <Boton className="!bg-acierto" onClick={() => { onCambiar([...jugadas, { id: pendiente.id, entra: true }]); setPendiente(null) }}>Entra</Boton>
              <Boton className="!bg-fallo" onClick={() => { onCambiar([...jugadas, { id: pendiente.id, entra: false }]); setPendiente(null) }}>No entra</Boton>
              <button type="button" onClick={() => setPendiente(null)} className="text-sm text-niebla underline">Cancelar</button>
            </div>
          ) : (
            <>
              <p className="mb-2 text-sm text-niebla">¿Qué personaje le has dicho?</p>
              <Buscador opciones={personajes} excluir={new Set(jugadas.map((j) => j.id))} onElegir={setPendiente} />
            </>
          )}
        </div>
        {jugadas.length > 0 && (
          <button type="button" onClick={() => onCambiar(jugadas.slice(0, -1))} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">
            Deshacer el último
          </button>
        )}
        <Descartes jugadas={jugadas} porId={porId} />
        <div className="rounded-2xl bg-tinta/80 p-4 backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <p>💡 <strong className="tabular-nums">{posibles.length}</strong> {posibles.length === 1 ? 'temática encaja' : 'temáticas encajan'} con lo que has apuntado.
              <span className="block text-xs text-niebla">Si tu rival ha escrito una temática propia, aquí no aparece.</span></p>
            <Boton onClick={() => setAyuda((v) => !v)}>{ayuda ? 'Ocultar' : 'Ver'}</Boton>
          </div>
          {ayuda && (
            <ul className="mt-3 flex max-h-64 flex-wrap gap-2 overflow-y-auto">
              {posibles.map((t) => <li key={t.id} className="rounded-full bg-mar/70 px-3 py-1 text-sm">{t.texto}</li>)}
            </ul>
          )}
        </div>
      </div>
      <Torre jugadas={jugadas} porId={porId} titulo="Torre del rival" />
    </div>
  )
}

/** Torre de bloques: los que entran se apilan desde la base. */
function Torre({ jugadas, porId, titulo }: { jugadas: Jugada[]; porId: Map<number, Personaje>; titulo: string }) {
  const dentro = jugadas.filter((j) => j.entra)
  return (
    <section aria-label={titulo} className="flex flex-col items-center">
      <p className="mb-2 font-display font-bold">{titulo} <span className="text-niebla">({dentro.length})</span></p>
      <ol className="flex min-h-40 w-56 flex-col-reverse gap-1">
        {dentro.map((j, i) => (
          <li key={j.id} className="ficha flex items-center gap-2 rounded-md px-2 py-1 text-sm font-bold"
            style={{ background: `hsl(${32 + (i % 3) * 6} 45% ${40 + (i % 2) * 6}%)` }}>
            <Retrato src={porId.get(j.id)?.imagen ?? null} alt="" size={28} />
            <span className="truncate">{porId.get(j.id)?.nombre}</span>
          </li>
        ))}
      </ol>
      <div aria-hidden className="h-3 w-64 rounded-md bg-tinta-2" />
    </section>
  )
}

function Descartes({ jugadas, porId }: { jugadas: Jugada[]; porId: Map<number, Personaje> }) {
  const fuera = jugadas.filter((j) => !j.entra)
  if (!fuera.length) return null
  return (
    <div>
      <p className="mb-1 text-sm text-niebla">No entran</p>
      <ul className="flex flex-wrap gap-1.5">
        {fuera.map((j) => <li key={j.id} className="rounded-full bg-fallo/80 px-3 py-1 text-sm">{porId.get(j.id)?.nombre}</li>)}
      </ul>
    </div>
  )
}

function NuevaPartida({ onConfirmar }: { onConfirmar: () => void }) {
  const [confirmar, setConfirmar] = useState(false)
  return confirmar ? (
    <span className="flex items-center gap-2 text-sm">
      ¿Empezar otra? Se borran las dos torres.
      <button type="button" onClick={() => { onConfirmar(); setConfirmar(false) }} className="rounded-full bg-sombrero px-3 py-1 font-bold">Sí</button>
      <button type="button" onClick={() => setConfirmar(false)} className="rounded-full px-3 py-1 ring-1 ring-tinta-2">No</button>
    </span>
  ) : (
    <button type="button" onClick={() => setConfirmar(true)} className="text-sm text-niebla underline underline-offset-4 hover:text-papel">Nueva partida</button>
  )
}
