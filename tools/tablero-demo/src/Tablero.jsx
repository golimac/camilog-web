import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { signOut } from 'firebase/auth'
import { onSnapshot, query, where, setDoc, writeBatch, doc, serverTimestamp, disableNetwork, enableNetwork } from 'firebase/firestore'
import { auth, db } from './firebase'
import { col, ref, crearEntrada, actualizar, migrar, sembrarHabitos, registrarEtiquetas } from './lib/datos'
import { estiloTag, normalizar, repartirTonos, fijarTonos } from './lib/etiquetas'
import { interpretar } from './lib/captura'
import { hoy, sumarDias, diaDeSemana, momento as calcMomento, horaCorta, minutoBogota } from './lib/tiempo'
import { cargarClima, describir, esLluvia } from './lib/clima'
import { ILUS, ICONO_CLIMA } from './lib/ilustraciones'
import { feriadosEntre } from './lib/feriados'
import { siguienteFecha, describirRegla } from './lib/repetir'
import { lunaSVG, faseLunar, nombreFase } from './lib/luna'

const etqs = (e) => e.etiquetas?.length ? e.etiquetas : e.area ? [e.area] : []
const SIM = { tarea: '•', evento: '○', nota: '–', idea: '!' }
const Ico = ({ d, s = 20, w = 1.7 }) => <svg aria-hidden="true" viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: d }} />
const CHK = '<path d="m5 12 5 5 9-10"/>'
const Html = ({ html, ...p }) => <span {...p} dangerouslySetInnerHTML={{ __html: html }} />

function Bandera({ pais }) {
  const t = pais === 'co' ? 'Colombia' : 'Estados Unidos'
  return pais === 'co'
    ? <svg role="img" aria-label={t} viewBox="0 0 18 12" width="18" height="12" style={{ borderRadius: 2, flex: 'none', boxShadow: '0 0 0 1px rgba(0,0,0,.08)' }}><rect width="18" height="6" fill="#fcd116" /><rect y="6" width="18" height="3" fill="#003893" /><rect y="9" width="18" height="3" fill="#ce1126" /></svg>
    : <svg role="img" aria-label={t} viewBox="0 0 19 12" width="18" height="12" style={{ borderRadius: 2, flex: 'none', boxShadow: '0 0 0 1px rgba(0,0,0,.08)' }}><rect width="19" height="12" fill="#fff" />{[0, 2, 4, 6, 8, 10, 12].map((i) => <rect key={i} y={i * 12 / 13} width="19" height={12 / 13} fill="#b22234" />)}<rect width="8" height="6.46" fill="#3c3b6e" /></svg>
}

const DSEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const diaCorto = (fecha) => { const d = new Date(`${fecha}T12:00:00Z`); return `${DSEM[d.getUTCDay()]} ${d.getUTCDate()} ${MES[d.getUTCMonth()]}` }

// Un evento toma el color de su primera #etiqueta; si no tiene, el color de su calendario en Google.
function leerEvento(e) {
  const enDesc = [...(e.descripcion || '').replace(/<[^>]+>/g, ' ').matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map((x) => normalizar(x[1]))
  let t = e.titulo; const tags = []; let m
  while ((m = t.match(/\s*#([\p{L}\p{N}_-]+)$/u))) { tags.unshift(normalizar(m[1])); t = t.slice(0, m.index).trim() }
  const todas = [...new Set([...enDesc, ...tags])]
  return { titulo: t || e.titulo, tag: todas[0] || null, tags: todas }
}
function Evento({ e }) {
  const { titulo, tag, tags } = leerEvento(e)
  const estilo = tag ? estiloTag(tag) : e.color ? { background: `color-mix(in srgb, ${e.color} 18%, var(--card))`, borderColor: e.color, color: 'var(--ink)' } : undefined
  return (
    <div className={`evento ${tag ? 'tag-c tag-borde' : e.color ? '' : 'casa'}`} style={estilo}>
      <div className="evento-tit">{titulo}</div>
      <div className="evento-sub">{tag ? tags.map((x) => `#${x}`).join(' ') : e.calendario}</div>
    </div>)
}

function Vence({ fecha }) {
  if (!fecha) return null
  const h = hoy()
  const d = Math.round((new Date(`${fecha}T12:00:00Z`) - new Date(`${h}T12:00:00Z`)) / 86400000)
  const texto = d < 0 ? (d === -1 ? 'venció ayer' : `venció hace ${-d} días`) : d === 0 ? 'vence hoy' : d === 1 ? 'vence mañana' : `vence ${diaCorto(fecha)}`
  const tono = d <= 1 ? 'urgente' : d <= 3 ? 'pronto' : ''
  return <span className={`vence ${tono}`}>{texto}</span>
}

function Anillo({ pct, size, grosor, color, children }) {
  const r = (size - grosor) / 2, c = 2 * Math.PI * r
  return (
    <span style={{ position: 'relative', width: size, height: size, display: 'inline-grid', placeItems: 'center', flex: 'none' }}>
      <svg aria-hidden="true" width={size} height={size} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={grosor} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={grosor} strokeLinecap="round" strokeDasharray={`${c * Math.min(1, pct)} ${c}`} />
      </svg>
      <span style={{ position: 'relative', textAlign: 'center', lineHeight: 1 }}>{children}</span>
    </span>
  )
}

function useAhora() {
  const [t, setT] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setT(new Date()), 30000); const f = () => setT(new Date()); window.addEventListener('demo-hora', f); return () => { clearInterval(i); window.removeEventListener('demo-hora', f) } }, [])
  return t
}

const aLinea = (e) => `${e.enCurso ? '~ ' : ''}${e.prioridad === 'alta' ? '* ' : e.tipo === 'nota' ? '- ' : e.tipo === 'idea' ? '! ' : e.tipo === 'evento' ? 'o ' : ''}${e.texto}${etqs(e).filter((t) => !(e.tipo === 'idea' && t === 'ideas')).map((t) => ` #${t}`).join('')}${e.repite ? ` @${describirRegla(e.repite)}` : ''}${e.vence ? ` hasta @${e.vence}` : ''}`

function Editor({ uid, e, alTerminar }) {
  const [v, setV] = useState(() => aLinea(e))
  const guardar = async () => {
    const r = interpretar(v)
    if (r) {
      registrarEtiquetas(uid, r.etiquetas).catch(() => {})
      const mismaRegla = r.repite && e.repite && JSON.stringify(r.repite) === JSON.stringify(e.repite)
      const fecha = mismaRegla ? null : r.fecha
      await actualizar(uid, e.id, { texto: r.texto, area: r.area || null, etiquetas: r.etiquetas, prioridad: r.prioridad || 'media', tipo: r.hora !== undefined ? e.tipo : r.tipo, vence: r.vence || null, enCurso: !!r.enCurso, repite: r.repite || null, ...(fecha ? { fecha, top3: false } : {}) })
    }
    alTerminar()
  }
  return (
    <input autoFocus value={v} onChange={(x) => setV(x.target.value)} aria-label="Editar entrada"
      onKeyDown={(x) => { if (x.key === 'Enter') guardar(); if (x.key === 'Escape') alTerminar() }} onBlur={guardar}
      style={{ flex: 1, minWidth: 0, font: 'inherit', fontSize: 16, color: 'inherit', background: 'var(--card)', border: '1.5px solid currentColor', borderRadius: 12, padding: '8px 12px', outline: 'none' }} />
  )
}

const avisar = (detalle) => window.dispatchEvent(new CustomEvent('tablero-aviso', { detail: detalle }))
const pedirDividir = (e) => window.dispatchEvent(new CustomEvent('tablero-dividir', { detail: e }))
// Crea la siguiente vez de una tarea repetida, a partir de su fecha programada.
const crearSiguiente = (uid, e, b) => {
  const d = doc(col(uid, 'entradas'))
  b.set(d, {
    tipo: 'tarea', texto: e.texto, area: e.area || null, etiquetas: e.etiquetas || [], prioridad: e.prioridad || 'media', estado: 'abierta',
    fecha: siguienteFecha(e.repite, e.fecha, hoy()), vence: null, enCurso: false, migraciones: 0, top3: false, repite: e.repite,
    creada: serverTimestamp(), creadaDia: hoy(),
  })
  return d
}
const completar = async (uid, e, extra = {}) => {
  const antes = { estado: e.estado, enCurso: !!e.enCurso, ...(extra.fecha ? { fecha: e.fecha } : {}) }
  const b = writeBatch(db)
  const sig = e.repite ? crearSiguiente(uid, e, b) : null
  b.update(ref(uid, 'entradas', e.id), { estado: 'hecha', ...extra, ...(sig ? { siguienteId: sig.id } : {}) })
  await b.commit()
  avisar({ texto: sig ? 'Hecha · la siguiente ya está agendada' : 'Tarea hecha', deshacer: async () => {
    const u = writeBatch(db)
    if (sig) u.delete(sig)
    u.update(ref(uid, 'entradas', e.id), { ...antes, siguienteId: null })
    await u.commit()
  } })
}
const reabrir = async (uid, e, extra = {}) => {
  const b = writeBatch(db)
  if (e.siguienteId) b.delete(ref(uid, 'entradas', e.siguienteId))
  b.update(ref(uid, 'entradas', e.id), { estado: 'abierta', siguienteId: null, ...extra })
  await b.commit()
}
const saltar = async (uid, e) => {
  const b = writeBatch(db)
  const sig = crearSiguiente(uid, e, b)
  b.update(ref(uid, 'entradas', e.id), { estado: 'descartada', saltada: true, top3: false, descartadaDia: hoy(), siguienteId: sig.id })
  await b.commit()
  avisar({ texto: 'Saltada · la siguiente ya está agendada', deshacer: async () => {
    const u = writeBatch(db); u.delete(sig); u.update(ref(uid, 'entradas', e.id), { estado: 'abierta', saltada: false, siguienteId: null, top3: !!e.top3 }); await u.commit()
  } })
}
const Repite = ({ e }) => e.repite ? <span className="repite" title={`Se repite ${describirRegla(e.repite)}`} aria-label={`Se repite ${describirRegla(e.repite)}`}>↻</span> : null

function Acciones({ uid, e, onEditar, conManana }) {
  const [pos, setPos] = useState(null)
  const boton = useRef(null)
  const menu = useRef(null)
  useEffect(() => {
    if (!pos) return
    const fuera = (x) => { if (!menu.current?.contains(x.target) && !boton.current?.contains(x.target)) setPos(null) }
    const esc = (x) => { if (x.key === 'Escape') setPos(null) }
    const cerrar = () => setPos(null)
    window.addEventListener('pointerdown', fuera, true); window.addEventListener('keydown', esc)
    window.addEventListener('resize', cerrar); document.addEventListener('scroll', cerrar, true)
    return () => { window.removeEventListener('pointerdown', fuera, true); window.removeEventListener('keydown', esc); window.removeEventListener('resize', cerrar); document.removeEventListener('scroll', cerrar, true) }
  }, [pos])
  const abrir = () => {
    if (pos) { setPos(null); return }
    const r = boton.current.getBoundingClientRect()
    const alto = 200, abajo = window.innerHeight - r.bottom > alto
    setPos({ right: Math.max(8, window.innerWidth - r.right), ...(abajo ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) })
  }
  const hacer = (fn) => () => { setPos(null); fn() }
  const descartar = () => {
    const antes = { estado: e.estado, top3: !!e.top3 }
    actualizar(uid, e.id, { estado: 'descartada', top3: false, descartadaDia: hoy() })
    avisar({ texto: e.repite ? 'Serie terminada' : 'Tarea descartada', deshacer: () => actualizar(uid, e.id, antes) })
  }
  const manana = () => {
    const antes = { fecha: e.fecha, top3: !!e.top3 }
    actualizar(uid, e.id, { fecha: sumarDias(hoy(), 1), top3: false })
    avisar({ texto: 'Pasada a mañana', deshacer: () => actualizar(uid, e.id, antes) })
  }
  const Op = ({ icono, texto, onClick, peligro }) => (
    <button type="button" role="menuitem" className={peligro ? 'peligro' : ''} onClick={onClick}><Ico s={16} d={icono} />{texto}</button>
  )
  return (
    <>
      <button ref={boton} type="button" className="icono mas" aria-label={`Opciones: ${e.texto}`} aria-haspopup="menu" aria-expanded={!!pos} onClick={abrir}>
        <Ico s={18} d='<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>' />
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" className="menu-acciones" style={pos} data-momento={document.querySelector('.marco')?.dataset.momento}>
          <Op icono='<path d="M4 20h4L19 9l-4-4L4 16z"/>' texto="Editar" onClick={hacer(onEditar)} />
          {e.tipo === 'tarea' && <Op icono='<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>' texto={e.enCurso ? 'Quitar de En curso' : 'En curso'} onClick={hacer(() => actualizar(uid, e.id, { enCurso: !e.enCurso, top3: false }))} />}
          {conManana && <Op icono='<path d="m9 6 6 6-6 6"/>' texto="Pasar a mañana" onClick={hacer(manana)} />}
          {e.tipo === 'tarea' && e.estado === 'abierta' && <Op icono='<path d="M4 6h16M4 12h10M4 18h6"/>' texto="Dividir" onClick={hacer(() => pedirDividir(e))} />}
          <hr />
          {e.repite && e.estado === 'abierta' && <Op icono='<path d="M5 12h12M13 6l6 6-6 6"/>' texto="Saltar esta vez" onClick={hacer(() => saltar(uid, e))} />}
          <Op icono='<path d="M5 7h14M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>' texto={e.repite ? 'Terminar la serie' : 'Descartar'} peligro onClick={hacer(descartar)} />
        </div>, document.body)}
    </>
  )
}

function Aviso() {
  const [aviso, setAviso] = useState(null)
  useEffect(() => {
    let t
    const k = (x) => { clearTimeout(t); setAviso(x.detail); t = setTimeout(() => setAviso(null), 6000) }
    window.addEventListener('tablero-aviso', k)
    return () => { window.removeEventListener('tablero-aviso', k); clearTimeout(t) }
  }, [])
  if (!aviso) return null
  return createPortal(
    <div className="aviso-flotante" role="status">
      <span>{aviso.texto}</span>
      {aviso.deshacer && <button type="button" onClick={() => { aviso.deshacer(); setAviso(null) }}>Deshacer</button>}
    </div>, document.body)
}

function useCorreo(user, cifrado) {
  const [correos, setCorreos] = useState(null)
  const [sinPermiso, setSinPermiso] = useState(false)
  const [nuevos, setNuevos] = useState([])
  const [falla, setFalla] = useState('')
  useEffect(() => {
    if (!cifrado) return
    let vivo = true
    const revisar = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const r = await fetch('/api/gmail', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ cifrado }) })
        if (r.status === 403) { if (vivo) setSinPermiso(true); return }
        if (!vivo) return
        if (!r.ok) { const x = await r.json().catch(() => ({})); setFalla(x.error || `error ${r.status}`); console.warn('Correo:', x.error || r.status); return }
        setFalla(''); setSinPermiso(false)
        const { correos: lista } = await r.json()
        lista.sort((a, b) => b.fecha - a.fecha)
        setCorreos(lista)
        let visto = 0
        try { visto = Number(localStorage.getItem('correoVisto')) || 0 } catch { /* sin almacenamiento */ }
        const max = Math.max(visto || Date.now(), ...lista.map((c) => c.fecha))
        try { localStorage.setItem('correoVisto', String(max)) } catch { /* sin almacenamiento */ }
        if (!visto) return
        const llegados = lista.filter((c) => c.fecha > visto)
        if (llegados.length) setNuevos((p) => [...p, ...llegados.map((c) => ({ ...c, llego: Date.now() }))])
      } catch { /* sin conexión: se reintenta en la próxima vuelta */ }
    }
    revisar()
    const i = setInterval(revisar, 2 * 60000)
    document.addEventListener('visibilitychange', revisar)
    window.addEventListener('demo-hora', revisar)
    return () => { vivo = false; clearInterval(i); document.removeEventListener('visibilitychange', revisar); window.removeEventListener('demo-hora', revisar) }
  }, [user, cifrado])
  return { correos, sinPermiso, nuevos, falla, cerrarPermiso: () => setSinPermiso(false) }
}

const esIOS = () => /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const enlaceGmail = (c) => esIOS() ? 'googlegmail://' : `https://mail.google.com/mail/u/0/#inbox/${c.hilo}`
const hace = (ms, ahora) => { const m = Math.max(0, Math.round((ahora - ms) / 60000)); return m < 1 ? 'ahora' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d` }
const ICO_CORREO = '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'

function AvisosCorreo({ correo }) {
  if (!correo.sinPermiso) return null
  return createPortal(
    <div className="correo-pila" role="status" data-momento={document.querySelector('.marco')?.dataset.momento}>
      <div className="correo-aviso">
        <Ico s={18} d={ICO_CORREO} />
        <span className="correo-txt"><b>Correo</b><span>Reconecta Google para ver tu bandeja</span></span>
        <a className="boton suave" href="/api/google/start">Conectar</a>
        <button type="button" className="icono" aria-label="Cerrar" onClick={correo.cerrarPermiso}><Ico s={14} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
      </div>
    </div>, document.body)
}

function Correo({ correo, ahora }) {
  const { correos } = correo
  const recientes = new Set(correo.nuevos.filter((c) => ahora - c.llego < 10 * 60000).map((c) => c.id))
  return (
    <section className="tarjeta correo" aria-label="Correo sin leer">
      <div className="correo-cab">
        <h2 className="tit p chico">Correo</h2>
        {correos && <span className="sub" style={{ margin: 0 }} title={correo.falla || undefined}>{correos.length ? `${correos.length} sin leer` : ''}{correo.falla ? ' · sin actualizar' : ''}</span>}
      </div>
      {!correos && <p className="vacio">{correo.sinPermiso ? 'Falta conectar Gmail.' : 'Revisando…'}</p>}
      {correos && correos.length === 0 && <p className="vacio">Bandeja al día.</p>}
      <div className="correo-lista desliza">
        {(correos || []).map((c) => (
          <a key={c.id} className="correo-fila" href={enlaceGmail(c)} target={esIOS() ? undefined : '_blank'} rel="noreferrer">
            <span className="correo-de">{recientes.has(c.id) && <span className="correo-punto" aria-label="Nuevo" />}{c.de}{c.pestaña === 'notificaciones' && <span className="correo-pest">Notif.</span>}<span className="correo-hace">{hace(c.fecha, ahora)}</span></span>
            <span className="correo-asunto">{c.asunto}</span>
          </a>))}
      </div>
    </section>
  )
}

function Modal({ alCerrar, etiqueta, ancho = 1100, arriba = false, children }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') alCerrar() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [alCerrar])
  const momento = document.querySelector('.marco')?.dataset.momento
  return createPortal(
    <div className={`modal-fondo${arriba ? ' arriba' : ''}`} data-momento={momento} onMouseDown={(e) => { if (e.target === e.currentTarget) alCerrar() }}>
      <div role="dialog" aria-modal="true" aria-label={etiqueta} className="modal-caja" style={{ width: `min(${ancho}px, 94vw)` }}>{children}</div>
    </div>,
    document.body,
  )
}

function Ayuda({ alCerrar }) {
  const K = ({ children }) => <code className="k">{children}</code>
  const Fila = ({ a, b }) => <tr><td>{a}</td><td>{b}</td></tr>
  return (
    <Modal alCerrar={alCerrar} etiqueta="Cómo usar la captura">
      <div className="ayuda-caja ayuda">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="ayuda-t" className="tit">Cómo usar la captura</h2>
          <button type="button" className="icono lleno" aria-label="Cerrar" onClick={alCerrar}><Ico s={16} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
        </div>
        <p className="sub" style={{ marginTop: -6 }}>Abre la barra con <K>/</K> o con «+ Agregar». Enter guarda, Esc cierra.</p>

        <div className="ayuda-cols">
          <section>
            <h3>Al inicio: qué es</h3>
            <table><tbody>
              <Fila a="(nada)" b={<>Tarea<br /><i>Pagar el internet</i></>} />
              <Fila a={<K>*</K>} b={<>Prioridad alta<br /><i>* Cerrar el borrador</i></>} />
              <Fila a={<K>-</K>} b={<>Nota<br /><i>- La letra va en re menor</i></>} />
              <Fila a={<K>!</K>} b={<>Idea<br /><i>! App de acordes</i></>} />
          <Fila a={<K>~</K>} b={<>En curso: algo que avanzas de a poco<br /><i>~ Estudiar libro #literatura</i></>} />
              <Fila a={<K>o</K>} b={<>Evento · con hora va a Google<br /><i>o 4pm Reunión · o 16:30 Ensayo</i></>} />
            </tbody></table>
          </section>
          <section>
            <h3>Al final: etiqueta y fecha</h3>
            <table><tbody>
              <Fila a={<K>#etiqueta</K>} b="Proyecto o área. Varias valen; la primera da el color. Tab completa." />
              <Fila a={<K>@mañana</K>} b="Mañana · también @pasado" />
              <Fila a={<K>@viernes</K>} b="El próximo viernes" />
              <Fila a={<K>@8dic</K>} b="8 de diciembre · también @8/12" />
              <Fila a={<K>@15</K>} b="El próximo día 15" />
          <Fila a={<K>hasta @viernes</K>} b="Aparece hoy y vence el viernes" />
          <Fila a={<K>@cada 3 días</K>} b={<>Se repite · también @cada día, @cada lunes y jueves, @cada mes<br /><i>Pastilla @cada 3 días desde @viernes</i></>} />
            </tbody></table>
            <p className="ejemplo">o 3pm Llamada con el socio #inmobiliario @jueves</p>
          </section>
          <section>
            <h3>Con lo que ya está</h3>
            <table><tbody>
              <Fila a="✎" b="Editar, o doble clic. Acepta símbolos, #etiquetas y @fechas." />
              <Fila a="›" b="Pasar a mañana" />
              <Fila a="✕" b="Descartar (queda en el historial)" />
              <Fila a="Cada día" b="Lo que no terminas migra solo; a la tercera vez queda estancado." />
            </tbody></table>
            <p className="sub" style={{ marginTop: 10 }}>En Google Calendar, pon la #etiqueta en la descripción del evento para darle color.</p>
          </section>
        </div>
        <p className="sub" style={{ margin: '4px 0 0', textAlign: 'center' }}>Esta ayuda se abre con <K>?</K></p>
      </div>
    </Modal>
  )
}

function usePantallaEncendida() {
  const soportado = false
  const [activa, setActiva] = useState(() => { try { return localStorage.getItem('pantallaEncendida') === '1' } catch { return false } })
  const [retenida, setRetenida] = useState(false)
  const bloqueo = useRef(null)
  useEffect(() => {
    try { localStorage.setItem('pantallaEncendida', activa ? '1' : '0') } catch { /* sin almacenamiento */ }
    if (!soportado) return
    if (!activa) { bloqueo.current?.release().catch(() => {}); bloqueo.current = null; setRetenida(false); return }
    let vivo = true
    const pedir = async () => {
      if (!vivo || document.visibilityState !== 'visible' || (bloqueo.current && !bloqueo.current.released)) return
      try {
        const b = await navigator.wakeLock.request('screen')
        if (!vivo) { b.release().catch(() => {}); return }
        bloqueo.current = b; setRetenida(true)
        b.addEventListener('release', () => { if (bloqueo.current === b) { bloqueo.current = null; setRetenida(false) } })
      } catch { setRetenida(false) }
    }
    pedir()
    // iOS solo devuelve el permiso cuando la petición viene de un toque: se reintenta en cada toque
    document.addEventListener('visibilitychange', pedir)
    window.addEventListener('pointerdown', pedir, true)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', pedir)
      window.removeEventListener('pointerdown', pedir, true)
      bloqueo.current?.release().catch(() => {}); bloqueo.current = null
    }
  }, [activa, soportado])
  return { soportado, activa, retenida, alternar: () => setActiva((x) => !x) }
}

function Riel({ estancadas, abrirAyuda, abrirPendientes }) {
  const pantalla = usePantallaEncendida()
  const items = [
    ['Hoy', '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>', true, 0],
    ['Pendientes', '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', abrirPendientes, estancadas],
  ]
  return (
    <nav aria-label="Secciones" className="riel">
      <div className="logo" role="img" aria-label="Tablero" />
      {items.map(([l, d, on, b]) => (
        <button key={l} type="button" className={on === true ? 'on' : ''} onClick={typeof on === 'function' ? on : undefined} aria-label={l} title={l}>
          <Ico d={d} s={22} />{b > 0 && <span className="insignia">{b}</span>}
        </button>
      ))}
      <span className="riel-pie" aria-hidden="true" />
      {pantalla.soportado && (
        <button type="button" onClick={pantalla.alternar} aria-pressed={pantalla.activa} style={{ ...(pantalla.activa ? { color: 'var(--peach)' } : {}) }}
          aria-label={!pantalla.activa ? 'Mantener la pantalla encendida' : pantalla.retenida ? 'Pantalla encendida: activa' : 'Pantalla encendida: el sistema la soltó, toca la pantalla para recuperarla'}
          title={!pantalla.activa ? 'Mantener la pantalla encendida' : pantalla.retenida ? 'Pantalla encendida (activa)' : 'El sistema soltó la pantalla; se recupera con el próximo toque'}>
          <Ico s={21} d={pantalla.activa && pantalla.retenida ? '<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'} />
        </button>)}
      <button type="button" aria-label="Actualizar" title="Actualizar" onClick={(x) => { x.currentTarget.classList.add('girando'); window.dispatchEvent(new Event('demo-reiniciar')) }}>
        <Ico d='<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>' s={20} />
      </button>
      <button type="button" aria-label="Ayuda de la captura" title="Ayuda (?)" onClick={abrirAyuda}  aria-keyshortcuts="?">
        <Ico d='<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>' s={21} />
      </button>
    </nav>
  )
}

function Captura({ uid, onEvento, aviso, alCerrar, conocidas }) {
  const [v, setV] = useState('')
  const [i, setI] = useState(0)
  const input = useRef(null)
  const parcial = v.match(/#([\p{L}\p{N}_-]*)$/u)?.[1]
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const sugerencias = parcial !== undefined ? conocidas.filter((t) => t.startsWith(norm(parcial)) && t !== norm(parcial)).slice(0, 5) : []
  const completar = (t) => { setV(v.replace(/#([\p{L}\p{N}_-]*)$/u, `#${t} `)); setI(0); input.current?.focus() }
  const [nota, setNota] = useState('')
  const previa = /@\S+$/.test(v.trim()) || /@cada\s/i.test(v) ? interpretar(v) : null
  async function enviar(e) {
    e.preventDefault()
    const r = interpretar(v)
    if (!r) return
    setV('')
    if (r.tipo === 'evento' && r.hora !== undefined) onEvento(r)
    else { await crearEntrada(uid, r); if (r.fecha && r.fecha !== hoy()) { setNota(`Guardada para el ${diaCorto(r.fecha)}`); setTimeout(() => setNota(''), 3000) } }
  }
  return (
    <Modal alCerrar={alCerrar} etiqueta="Captura rápida" ancho={720} arriba>
    <form className="captura" onSubmit={enviar} style={{ position: 'relative' }}>
      <span style={{ color: 'var(--accent)', display: 'grid' }}><Ico d='<path d="M12 5v14M5 12h14"/>' s={20} w={2.2} /></span>
      <label style={{ flex: 1, minWidth: 0, display: 'flex' }}>
        <span className="sr">Captura rápida</span>
        <input ref={input} autoFocus value={v} onChange={(e) => { setV(e.target.value); setI(0) }} placeholder="Tarea  ·  * prioridad  – nota  ! idea  o 4pm evento  ·  #etiqueta  @fecha"
          aria-autocomplete="list" aria-expanded={sugerencias.length > 0}
          onKeyDown={(e) => {
            if (sugerencias.length && (e.key === 'Tab' || (e.key === 'Enter' && parcial))) { e.preventDefault(); completar(sugerencias[i]) }
            else if (sugerencias.length && e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % sugerencias.length) }
            else if (sugerencias.length && e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + sugerencias.length) % sugerencias.length) }
            else if (e.key === 'Escape') { setV(''); alCerrar() }
          }}
          />
      </label>
      {previa?.repite ? <span className="previa">↻ {describirRegla(previa.repite)} · desde {diaCorto(previa.fecha)}</span> : previa?.vence && !previa.fecha ? <span className="previa">vence {diaCorto(previa.vence)}</span> : previa?.fecha ? <span className="previa">→ {diaCorto(previa.fecha)}{previa.vence ? ` · vence ${diaCorto(previa.vence)}` : ''}{previa.hora !== undefined ? ` · ${previa.hora > 12 ? previa.hora - 12 : previa.hora}:${String(previa.minuto).padStart(2, '0')} ${previa.hora >= 12 ? 'p. m.' : 'a. m.'}` : ''}</span>
        : /@\S+$/.test(v.trim()) ? <span className="previa error">Fecha no reconocida</span> : null}
      {(aviso || nota) && <span className="sub" role="status" style={{ margin: 0, whiteSpace: 'nowrap' }}>{aviso || nota}</span>}
      <button type="submit" className="boton" style={{ minHeight: 40, padding: '0 18px', borderRadius: 13 }} onMouseDown={(e) => e.preventDefault()}>Agregar</button>
      {sugerencias.length > 0 && (
        <ul className="sugerencias" role="listbox">
          {sugerencias.map((t, k) => (
            <li key={t} role="option" aria-selected={k === i}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); completar(t) }} className={k === i ? 'on' : ''}>
                <span className="punto tag-p" style={estiloTag(t)} />#{t}
              </button>
            </li>))}
          <li className="pista">Tab para completar</li>
        </ul>)}
    </form>
    <div className="recordatorio">
      <span><code className="k">*</code> prioridad</span><span><code className="k">-</code> nota</span><span><code className="k">!</code> idea</span><span><code className="k">~</code> en curso</span>
      <span><code className="k">o 4pm</code> evento</span><span><code className="k">#</code> etiqueta</span><span><code className="k">@viernes</code> fecha</span><span><code className="k">hasta @viernes</code> vence</span>
      <span className="mut">Enter guarda · Esc cierra</span>
    </div>
    </Modal>
  )
}

function Ahora({ ahora, momento, lluvia, nombre, pastillas, capturaAbierta, abrirCaptura, children }) {
  const saludo = { manana: 'Buenos días', tarde: 'Buenas tardes', cierre: 'Casi terminas', noche: 'Buenas noches' }[momento]
  const ilus = momento === 'noche' ? 'noche' : momento === 'cierre' ? 'cierre' : lluvia ? 'tarde' : 'manana'
  const partes = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(ahora)
  const hm = partes.filter((p) => ['hour', 'literal', 'minute'].includes(p.type)).map((p) => p.value).join('').replace(/\s+$/, '').trim().split(' ')[0]
  const ampm = partes.find((p) => p.type === 'dayPeriod')?.value?.replace(/\s/g, ' ') || ''
  const fecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long' }).format(ahora)
  const oscuro = momento === 'noche'
  return (
    <section className="ahora" aria-label="Ahora" style={{ color: oscuro ? '#eef3f5' : '#fff' }}>
      <Html html={ILUS[ilus].replace('<!--LUNA-->', lunaSVG(330, 95, 36)).replace('<!--LUZ-->', String(Math.min(1, Math.max(0, (minutoBogota() - 17 * 60) / 90)).toFixed(2)))} style={{ position: 'absolute', inset: 0 }} aria-hidden="true" />
      <div className="contenido">
        <p className="hero-texto" style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>{saludo}{nombre ? `, ${nombre}` : ''} <span style={{ fontWeight: 400, opacity: 0.88 }}>· {fecha}</span></p>
        <p className="reloj" style={{ margin: '2px 0 0', fontSize: 64, fontWeight: 300, letterSpacing: '-.04em', lineHeight: 1 }}>{hm}<span style={{ fontSize: 22, letterSpacing: 0, marginLeft: 6 }}>{ampm}</span></p>
        <div className="fila-pastillas">
          {pastillas.map(([t, fuerte, pais]) => <span key={t} className={`pastilla${fuerte ? ' fuerte' : ''}`} style={pais ? { display: 'inline-flex', alignItems: 'center', gap: 8 } : undefined}>{pais && <Bandera pais={pais} />}{t}</span>)}
        </div>
      </div>
      <button type="button" className="pastilla agregar arriba-der" onClick={abrirCaptura} aria-keyshortcuts="/">
        <Ico d='<path d="M12 5v14M5 12h14"/>' s={16} w={2.4} />Agregar<span className="tecla">/</span>
      </button>
      {capturaAbierta && children}
    </section>
  )
}

function Clima({ clima, momento }) {
  if (!clima) return <section className="clima" aria-label="Clima"><p className="mut" style={{ margin: 0 }}>Cargando el clima…</p></section>
  const [retiro, medellin] = clima.lugares
  const lluvia = esLluvia(retiro.code)
  const icono = momento === 'noche' ? 'luna' : momento === 'cierre' ? 'atardecer' : lluvia ? 'lluvia' : 'sol'
  const dato = momento === 'noche' ? ['Amanece', horaCorta(retiro.salida[1] + ':00-05:00')]
    : lluvia ? ['Escampa hacia', clima.escampa || 'más tarde']
    : clima.lluviaA && momento !== 'cierre' ? ['Lluvia desde', clima.lluviaA]
    : ['Atardece', horaCorta(retiro.puesta[0] + ':00-05:00')]
  return (
    <section className="clima" aria-label="Clima">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <span style={{ fontSize: 56, fontWeight: 300, letterSpacing: '-.04em', lineHeight: 1 }}>{retiro.temp}°</span>
          <span style={{ whiteSpace: 'nowrap', fontSize: 16, fontWeight: 500 }}>{describir(retiro.code)} <span className="mut" style={{ fontSize: 13, fontWeight: 400 }}>· El Retiro</span></span>
        </div>
        <Html html={ICONO_CLIMA[icono].replace('<!--LUNA-->', lunaSVG(62, 48, 30))} className="icono-clima" title={icono === 'luna' ? nombreFase(faseLunar()) : undefined} />
      </div>
      <div className="caja" style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px' }}>
        {clima.horas.map((h) => (
          <span key={h.texto} className={h.lluvia ? '' : 'mut'} style={{ textAlign: 'center', fontSize: 11, color: h.lluvia ? '#2b5797' : undefined }}>
            <span style={{ whiteSpace: 'nowrap' }}>{h.texto}</span><br /><b style={{ fontSize: 14, fontWeight: 500, color: h.lluvia ? '#2b5797' : 'inherit', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 2 }}>{h.lluvia && <svg aria-label="lluvia" viewBox="0 0 10 12" width="8" height="10" style={{ flex: "none" }}><path d="M5 0C3 3.5 1 5.6 1 7.6a4 4 0 0 0 8 0C9 5.6 7 3.5 5 0z" fill="#4f86d8" /></svg>}{h.temp}°</b>
          </span>
        ))}
      </div>
      <div className="clima-pie">
        <span className="caja" title={`Medellín ${medellin.temp}° · ${describir(medellin.code)}`}><span className="mut">Medellín </span><b style={{ fontWeight: 500 }}>{medellin.temp}°</b></span>
        <span style={{ background: 'var(--dark)', color: 'var(--darkt)' }}><span style={{ opacity: 0.75 }}>{dato[0]} </span><b style={{ fontWeight: 500 }}>{dato[1]}</b></span>
      </div>
    </section>
  )
}

function Top3({ uid, tareas, entradas, meta, momento, proximos = [] }) {
  const dia = hoy()
  const abiertas = tareas.filter((t) => t.estado === 'abierta' && !t.enCurso)
  // Si el Top 3 quedó vacío y hay tareas abiertas, se vuelve a proponer en lugar de mostrar 0/0.
  const confirmado = meta?.top3Fecha === dia && (tareas.some((t) => t.top3) || abiertas.length === 0)
  const enCurso = entradas.filter((e) => e.tipo === 'tarea' && e.enCurso && e.estado === 'abierta')
  const urgencia = (t) => (t.vence && t.vence <= sumarDias(dia, 1) ? 0 : 1)
  const propuesta = abiertas.filter((t) => !t.repite).sort((a, b) =>
    urgencia(a) - urgencia(b) || (a.prioridad === 'alta' ? 0 : 1) - (b.prioridad === 'alta' ? 0 : 1) || (b.migraciones || 0) - (a.migraciones || 0)).slice(0, 3).map((t) => t.id)
  const [elegidas, setElegidas] = useState(null)
  const [editando, setEditando] = useState(null)
  const [verHechas, setVerHechas] = useState(false)
  const sel = (elegidas ?? propuesta).filter((id) => abiertas.some((t) => t.id === id))
  const [arrastre, setArrastre] = useState(null)
  const topBase = tareas.filter((t) => t.top3).sort((a, b) => (a.top3Orden ?? 9) - (b.top3Orden ?? 9))
  const top = arrastre ? arrastre.orden.map((id) => topBase.find((t) => t.id === id)).filter(Boolean) : topBase
  const filas = useRef({})
  const empezarArrastre = (x, id) => {
    x.preventDefault(); x.currentTarget.setPointerCapture?.(x.pointerId)
    setArrastre({ id, orden: topBase.map((t) => t.id) })
  }
  const moverArrastre = (x) => {
    if (!arrastre) return
    const y = x.clientY
    const otros = arrastre.orden.filter((id) => id !== arrastre.id)
    let idx = otros.length
    for (let k = 0; k < otros.length; k++) { const r = filas.current[otros[k]]?.getBoundingClientRect(); if (r && y < r.top + r.height / 2) { idx = k; break } }
    const nuevo = [...otros.slice(0, idx), arrastre.id, ...otros.slice(idx)]
    if (nuevo.join() !== arrastre.orden.join()) setArrastre({ ...arrastre, orden: nuevo })
  }
  const soltarArrastre = async () => {
    if (!arrastre) return
    const orden = arrastre.orden
    setArrastre(null)
    const b = writeBatch(db)
    orden.forEach((id, i) => b.update(ref(uid, 'entradas', id), { top3Orden: i }))
    await b.commit()
  }
  const n = top.filter((t) => t.estado === 'hecha').length
  const resto = entradas.filter((e) => !(confirmado && e.top3) && !e.enCurso && e.estado === 'abierta' && !(!confirmado && e.tipo === 'tarea'))
  const hechas = entradas.filter((e) => !e.top3 && e.estado === 'hecha').length

  async function confirmar() {
    const b = writeBatch(db)
    tareas.forEach((t) => b.update(ref(uid, 'entradas', t.id), { top3: sel.includes(t.id), top3Orden: sel.includes(t.id) ? sel.indexOf(t.id) : null }))
    b.set(ref(uid, 'meta', 'estado'), { top3Fecha: dia }, { merge: true })
    await b.commit(); setElegidas(null)
  }
  const alternar = (id) => setElegidas(sel.includes(id) ? sel.filter((x) => x !== id) : sel.length < 3 ? [...sel, id] : sel)
  const origen = (t) => t.prioridad === 'alta' ? 'Prioridad alta' : t.migraciones ? 'De días anteriores' : 'De hoy'
  const titulo = momento === 'noche' ? 'Top 3 de hoy' : 'Top 3 del día'
  const sub = !confirmado ? (abiertas.length ? 'Elige hasta tres y confirma' : 'Escribe tus tareas arriba y aquí te propongo el Top 3')
    : momento === 'noche' ? 'Así cerró el día' : momento === 'cierre' ? 'Cómo va el cierre' : n === top.length && n ? '¡Listo por hoy!' : 'Lo importante de hoy'

  return (
    <section className="tarjeta desliza" aria-label="Top 3 y pendientes">
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Anillo pct={confirmado && top.length ? n / top.length : 0} size={64} grosor={7} color="var(--accent)">
          {confirmado ? <span style={{ fontSize: 22, fontWeight: 500 }}>{n}<span style={{ fontSize: 14, color: 'var(--mut)' }}>/{top.length}</span></span> : <span style={{ fontSize: 22, fontWeight: 500 }}>3</span>}
        </Anillo>
        <div style={{ flex: 1, minWidth: 0 }}><h2 className="tit">{confirmado ? titulo : 'Tu Top 3 de hoy'}</h2><p className="sub">{sub}</p></div>
        {confirmado && <button type="button" className="icono" aria-label="Cambiar el Top 3" title="Cambiar" onClick={() => setDoc(ref(uid, 'meta', 'estado'), { top3Fecha: null }, { merge: true })}><Ico s={17} d='<path d="M4 20h4L19 9l-4-4L4 16z"/>' /></button>}
      </div>

      {confirmado ? top.map((t) => {
        const h = t.estado === 'hecha'
        return (
          <div key={t.id} ref={(el) => { filas.current[t.id] = el }} className={`item3 ${t.area ? 'tag-c' : 'area-ninguna'}${h ? ' hecha' : ''}${arrastre?.id === t.id ? ' arrastrando' : ''}`} style={estiloTag(t.area)}>
            <span className="agarre" aria-label={`Mover: ${t.texto}`} title="Arrastra para reordenar" onPointerDown={(x) => empezarArrastre(x, t.id)} onPointerMove={moverArrastre} onPointerUp={soltarArrastre} onPointerCancel={soltarArrastre}>
              <Ico s={14} d='<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>' />
            </span>
            <button type="button" className="check" role="checkbox" aria-checked={h} aria-label={t.texto} onClick={() => (h ? reabrir(uid, t) : completar(uid, t))}>
              <span className={`circ${h ? ' on' : ''}`}>{h && <Ico s={15} w={3} d={CHK} />}</span>
            </button>
            {editando === t.id ? <Editor uid={uid} e={t} alTerminar={() => setEditando(null)} /> : <>
              <span className="txt" onDoubleClick={() => setEditando(t.id)}>
                <span style={h ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{t.texto} <Repite e={t} /></span>
                {(etqs(t).length > 0 || t.vence) && <span className="etq-area">{etqs(t).map((x) => `#${x} `).join('')}<Vence fecha={!h && t.vence} /></span>}
              </span>
              <Acciones uid={uid} e={t} onEditar={() => setEditando(t.id)} conManana={!h} />
            </>}
          </div>
        )
      }) : abiertas.length > 0 && <>
        {abiertas.slice(0, 8).map((t) => {
          const on = sel.includes(t.id)
          if (editando === t.id) return <div key={t.id} className={`item3 ${t.area ? 'tag-c' : 'area-ninguna'}`} style={{ ...estiloTag(t.area), paddingLeft: 14 }}><Editor uid={uid} e={t} alTerminar={() => setEditando(null)} /></div>
          return (
            <div key={t.id} className={`item3 ${t.area ? 'tag-c' : 'area-ninguna'}`} style={{ ...estiloTag(t.area), border: on ? '2px solid currentColor' : '2px solid transparent', opacity: on ? 1 : 0.8, padding: '0 8px 0 0' }}>
              <button type="button" aria-pressed={on} onClick={() => alternar(t.id)} onDoubleClick={() => setEditando(t.id)}
                style={{ font: 'inherit', color: 'inherit', textAlign: 'left', background: 'none', border: 0, cursor: 'pointer', flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 52, padding: '0 0 0 14px' }}>
                <span style={{ width: 26, height: 26, borderRadius: '50%', border: on ? 0 : '1.5px dashed currentColor', background: on ? 'currentColor' : 'transparent', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600, flex: 'none', boxSizing: 'border-box' }}><span style={{ color: 'var(--card)' }}>{on ? sel.indexOf(t.id) + 1 : ''}</span></span>
                <span className="txt"><span>{t.texto}</span><span className="etq-area">{etqs(t).map((x) => `#${x} · `).join('')}{origen(t)} <Vence fecha={t.vence} /></span></span>
              </button>
              <Acciones uid={uid} e={t} onEditar={() => setEditando(t.id)} conManana />
            </div>
          )
        })}
        <div><button type="button" className="boton" onClick={confirmar} disabled={!sel.length}>Confirmar Top 3</button></div>
      </>}

      {(resto.length > 0 || confirmado) && (
        <div style={{ marginTop: 4, borderTop: '1px solid var(--line)', paddingTop: 10, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="etiqueta">{momento === 'noche' ? 'Migran esta noche' : 'Siguen'}</span>
            {hechas > 0 && <button type="button" className="ver-hechas" aria-expanded={verHechas} onClick={() => setVerHechas(!verHechas)}>{hechas} hecha{hechas > 1 ? 's' : ''} hoy {verHechas ? '▴' : '▾'}</button>}
          </div>
          {verHechas && entradas.filter((e) => !e.top3 && e.estado === 'hecha').map((e) => (
            <div key={e.id} className="fila hecha-fila">
              <button type="button" className="check" role="checkbox" aria-checked="true" aria-label={`Reabrir: ${e.texto}`} title="Reabrir" onClick={() => reabrir(uid, e)}><span className="circ chico on"><Ico s={12} w={3} d={CHK} /></span></button>
              <span className="fila-txt"><span style={{ textDecoration: 'line-through' }}>{e.texto}</span></span>
            </div>))}
          {resto.length === 0 && <p className="vacio">Nada más por hoy.</p>}
          {resto.map((e) => {
            const m = e.migraciones || 0
            return (
              <div key={e.id} className="fila">
                {e.tipo === 'tarea'
                  ? <button type="button" className="check" role="checkbox" aria-checked="false" aria-label={e.texto} onClick={() => completar(uid, e)}><span className="circ chico" /></button>
                  : <span className="sim">{SIM[e.tipo]}</span>}
                {editando === e.id ? <Editor uid={uid} e={e} alTerminar={() => setEditando(null)} /> : <>
                  <span className="fila-txt" onDoubleClick={() => setEditando(e.id)}>
                    <span>
                      {e.prioridad === 'alta' && <b style={{ fontWeight: 600, marginRight: 4 }}>*</b>}{e.texto} <Repite e={e} />
                      {m >= 3 && <span style={{ fontSize: 12, color: 'var(--nowt)' }}> · estancada</span>}
                      {e.vence && <> <Vence fecha={e.vence} /></>}
                    </span>
                    {etqs(e).length > 0 && <span className="etq-linea" style={estiloTag(e.area)}>{etqs(e).map((t) => `#${t}`).join(' ')}</span>}
                  </span>
                  <Acciones uid={uid} e={e} onEditar={() => setEditando(e.id)} conManana={e.tipo === 'tarea'} />
                </>}
              </div>
            )
          })}
        </div>
      )}
      {enCurso.length > 0 && (
        <div style={{ marginTop: 4, borderTop: '1px solid var(--line)', paddingTop: 10, display: 'flex', flexDirection: 'column' }}>
          <span className="etiqueta">En curso</span>
          {enCurso.map((e) => {
            return (
              <div key={e.id} className="fila">
                {editando === e.id ? <Editor uid={uid} e={e} alTerminar={() => setEditando(null)} /> : <>
                  <span className="sim" title="En curso"><Ico s={16} d='<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>' /></span>
                  <span className="fila-txt" onDoubleClick={() => setEditando(e.id)}>
                    <span>{e.texto}</span>
                    {etqs(e).length > 0 && <span className="etq-linea" style={estiloTag(e.area)}>{etqs(e).map((t) => `#${t}`).join(' ')}</span>}
                  </span>
                  <button type="button" className="check" role="checkbox" aria-checked="false" aria-label={`Terminar: ${e.texto}`} title="Terminada" onClick={() => completar(uid, e, { enCurso: false })}><span className="circ chico" /></button>
                  <Acciones uid={uid} e={e} onEditar={() => setEditando(e.id)} />
                </>}
              </div>
            )
          })}
        </div>
      )}
      {proximos.length > 0 && (
        <div style={{ marginTop: 4, borderTop: '1px solid var(--line)', paddingTop: 10, display: 'flex', flexDirection: 'column' }}>
          <span className="etiqueta">Próximos</span>
          {proximos.map((e, i) => (
            <div key={e.id} className="fila proximo">
              <span className="prox-dia">{i === 0 || proximos[i - 1].fecha !== e.fecha ? (e.fecha === sumarDias(dia, 1) ? 'Mañana' : diaCorto(e.fecha)) : ''}</span>
              <span className="fila-txt" style={{ fontSize: 14 }}>
                <span>{e.texto} <Repite e={e} /></span>
                {etqs(e).length > 0 && <span className="etq-linea" style={estiloTag(e.area)}>{etqs(e).map((t) => `#${t}`).join(' ')}</span>}
              </span>
            </div>))}
        </div>
      )}
    </section>
  )
}

function Agenda({ user, cifrado, momento, recarga, errorG, ahora }) {
  const [eventos, setEventos] = useState(null)
  const [siguientes, setSiguientes] = useState(null)
  const [error, setError] = useState('')
  const manana = momento === 'noche'
  const dia = manana ? sumarDias(hoy(), 1) : hoy()
  useEffect(() => {
    if (!cifrado) return
    let vivo = true
    const pedir = async (desde, hasta) => {
      const r = await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ cifrado, accion: 'eventos', desde: `${desde}T00:00:00-05:00`, hasta: `${hasta}T00:00:00-05:00` }) })
      const d = await r.json()
      if (!r.ok) throw Object.assign(new Error(d.error), { permiso: d.error === 'permiso' })
      return d.eventos
    }
    const cargar = async () => {
      try {
        const [hoyEv, sig] = await Promise.all([pedir(dia, sumarDias(dia, 1)), pedir(sumarDias(dia, 1), sumarDias(dia, 31))])
        if (!vivo) return
        setError(''); setEventos(hoyEv); setSiguientes(sig)
      } catch (e) { if (vivo) setError(e.permiso ? 'permiso' : 'No pude leer el calendario.') }
    }
    cargar(); const i = setInterval(cargar, 10 * 60000)
    return () => { vivo = false; clearInterval(i) }
  }, [cifrado, dia, recarga])

  const min = minutoBogota(ahora)
  const minDe = (iso) => minutoBogota(new Date(iso))
  const festivosHoy = feriadosEntre(dia, dia)
  const festivosSig = feriadosEntre(sumarDias(dia, 1), sumarDias(dia, 30))
  const proximos = eventos?.filter((e) => !e.todoElDia && minDe(e.inicio) > min) || []
  const sub = !eventos ? (festivosHoy.length ? 'Festivo' : 'Calendario') : manana ? `${eventos.length} evento${eventos.length === 1 ? '' : 's'} mañana`
    : proximos.length ? `${eventos.length} evento${eventos.length === 1 ? '' : 's'} · el próximo a las ${horaCorta(proximos[0].inicio)}` : eventos.length ? 'Nada más por hoy' : 'Sin eventos hoy'

  const filaFestivo = (x, conFecha) => (
    <div key={x.fecha + x.pais} style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
      <span className="hora-ev" style={{ paddingTop: 0 }}>{conFecha ? diaCorto(x.fecha) : 'Festivo'}</span>
      <div className="evento festivo"><Bandera pais={x.pais} /><span style={{ fontSize: 15, fontWeight: 500 }}>{x.nombre}</span></div>
    </div>)
  let lineaPuesta = manana
  const linea = <div key="ahora" className="ahora-linea"><span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--now)' }} /><span style={{ flex: 1, height: 2, background: 'var(--now)', opacity: 0.5 }} /><span style={{ fontSize: 12, color: 'var(--nowt)', fontWeight: 500 }}>{horaCorta(ahora.toISOString())} ahora</span></div>

  const sigMezcla = [
    ...(siguientes || []).map((e) => ({ k: 'e' + e.calendario + e.id, fecha: e.inicio.slice(0, 10), orden: e.inicio, e })),
    ...festivosSig.map((x) => ({ k: 'f' + x.fecha + x.pais, fecha: x.fecha, orden: x.fecha, x })),
  ].sort((a, b) => a.orden.localeCompare(b.orden)).slice(0, 20)

  return (
    <section className="tarjeta desliza agenda" aria-label="Agenda">
      <div><h2 className="tit">{manana ? 'Mañana' : 'Hoy'}</h2><p className="sub">{sub}</p></div>
      {festivosHoy.map((x) => filaFestivo(x, false))}
      {(!cifrado || error === 'permiso') ? <>
        <p className="vacio">{errorG ? 'La conexión no se completó. Inténtalo de nuevo.' : error === 'permiso' ? 'Google retiró el permiso. Conéctalo otra vez.' : 'Conecta tu calendario una sola vez y el tablero lo mantiene al día.'}</p>
        <a className="boton" href="/api/google/start" style={{ alignSelf: 'flex-start' }}>Conectar Google Calendar</a>
      </> : error ? <p className="vacio" role="alert">{error}</p> : !eventos ? <p className="vacio">Cargando…</p> : <>
        {eventos.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {eventos.flatMap((e) => {
            const pasado = !manana && !e.todoElDia && minDe(e.fin) <= min
            const out = []
            if (!lineaPuesta && !e.todoElDia && minDe(e.inicio) > min) { out.push(linea); lineaPuesta = true }
            out.push(
              <div key={e.calendario + e.id} style={{ display: 'flex', gap: 14, alignItems: 'stretch', opacity: pasado ? 0.45 : 1 }}>
                <span className="hora-ev">{e.todoElDia ? 'Todo el día' : horaCorta(e.inicio)}</span>
                <Evento e={e} />
              </div>)
            return out
          }).concat(lineaPuesta ? [] : [linea])}
        </div>}
        {eventos.length === 0 && !manana && linea}
        {sigMezcla.length > 0 && <>
          <span className="etiqueta" style={{ marginTop: 6 }}>Siguientes</span>
          {sigMezcla.map((m) => m.x ? filaFestivo(m.x, true) : (
            <div key={m.k} style={{ display: 'flex', gap: 14, alignItems: 'stretch' }}>
              <span className="hora-ev" style={{ fontSize: 13 }}>{diaCorto(m.fecha)}<br /><span style={{ fontSize: 12 }}>{m.e.todoElDia ? '' : horaCorta(m.e.inicio)}</span></span>
              <Evento e={m.e} />
            </div>))}
        </>}
      </>}
    </section>
  )
}

function Habitos({ uid, habitos, registro, destacado, momento }) {
  const dia = hoy()
  const deHoy = registro[dia] || {}
  const n = habitos.filter((h) => deHoy[h.id]).length
  const colores = ['var(--peach)', 'var(--accent)']
  return (
    <section className={`tarjeta habitos${destacado ? ' durazno' : ''}`} aria-label="Hábitos">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 className="tit p chico">Hábitos</h2>
        <span className="sub" style={{ margin: 0 }}>{destacado ? '¿Los hiciste hoy?' : `${n} de ${habitos.length} hoy`}</span>
      </div>
      {habitos.map((h, i) => {
        const on = !!deHoy[h.id]
        let racha = 0
        for (let k = 0; k < 120; k++) { const f = sumarDias(dia, -k); if (registro[f]?.[h.id]) racha++; else if (k > 0) break }
        return (
          <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38 }}>
            <Anillo pct={Math.min(racha, 7) / 7} size={28} grosor={3.5} color={colores[i % 2]}><span style={{ fontSize: 12, fontWeight: 500 }}>{racha}</span></Anillo>
            <span className="habito-nombre">{h.nombre}</span>
            <span className="habito-racha">{racha ? `${racha} d` : ''}</span>
            <button type="button" className="check" role="checkbox" aria-checked={on} aria-label={`${h.nombre}${on ? ': hecho hoy' : ''}`} title={on ? 'Hecho hoy' : 'Marcar'} onClick={() => setDoc(ref(uid, 'registroHabitos', dia), { [h.id]: !on }, { merge: true })}>
              <span className={`circ cuad${on ? ' on' : ''}`}>{on && <Ico s={15} w={3} d={CHK} />}</span>
            </button>
          </div>
        )
      })}
    </section>
  )
}

const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'n' + (h >>> 0).toString(36) }

const EXCLUIR_INICIAL = ['velitas', 'navidad', 'bogotá']

function Dividir({ uid, e, alCerrar }) {
  const [v, setV] = useState('')
  const dia = hoy()
  const pasos = v.split('\n').map((x) => x.trim()).filter(Boolean)
  const guardar = async () => {
    if (!pasos.length) return
    const b = writeBatch(db)
    const nuevos = pasos.map((linea, i) => {
      const r = interpretar(linea)
      const etiquetas = r.etiquetas?.length ? r.etiquetas : (e.etiquetas || [])
      if (r.etiquetas?.length) registrarEtiquetas(uid, r.etiquetas).catch(() => {})
      const d = doc(col(uid, 'entradas'))
      b.set(d, {
        tipo: 'tarea', texto: r.texto || linea, area: r.area || e.area || null, etiquetas, prioridad: r.prioridad || 'media',
        estado: 'abierta', fecha: r.fecha || (i === 0 ? dia : sumarDias(dia, 1)), vence: r.vence || null, enCurso: false, migraciones: 0,
        top3: i === 0 && !r.fecha && !!e.top3, top3Orden: i === 0 && !r.fecha && e.top3 ? (e.top3Orden ?? null) : null,
        creada: serverTimestamp(), creadaDia: dia, de: e.id,
      })
      return d
    })
    b.update(ref(uid, 'entradas', e.id), { estado: 'archivada', dividida: true, top3: false })
    await b.commit()
    alCerrar()
    avisar({ texto: `Dividida en ${nuevos.length} paso${nuevos.length > 1 ? 's' : ''}`, deshacer: async () => {
      const u = writeBatch(db)
      nuevos.forEach((d) => u.delete(d))
      u.update(ref(uid, 'entradas', e.id), { estado: 'abierta', dividida: false, top3: !!e.top3, top3Orden: e.top3Orden ?? null })
      await u.commit()
    } })
  }
  return (
    <Modal alCerrar={alCerrar} etiqueta="Dividir tarea" ancho={560}>
      <div className="ayuda-caja">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="tit">Dividir en pasos</h2>
          <button type="button" className="icono lleno" aria-label="Cerrar" onClick={alCerrar}><Ico s={16} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
        </div>
        <p className="dividir-orig">{e.texto}{(e.etiquetas || []).length > 0 && <span className="etq-linea" style={estiloTag(e.area)}> {e.etiquetas.map((t) => `#${t}`).join(' ')}</span>}</p>
        <textarea className="dividir-campo" autoFocus rows={5} value={v} onChange={(x) => setV(x.target.value)}
          onKeyDown={(x) => { if (x.key === 'Enter' && (x.metaKey || x.ctrlKey)) guardar() }}
          placeholder={'Un paso por renglón, pequeño y concreto:\nlistar lo que hay que hacer\nprimer boceto en el cuaderno\npasarlo en limpio @viernes'} />
        <p className="sub" style={{ margin: 0, fontSize: 13 }}>El primer paso queda en Hoy{e.top3 ? ' y toma su lugar en el Top 3' : ''}; los demás pasan a mañana, salvo que les pongas @fecha. Heredan las etiquetas de la tarea.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="boton suave" onClick={alCerrar}>Cancelar</button>
          <button type="button" className="boton" disabled={!pasos.length} onClick={guardar}>Dividir{pasos.length ? ` en ${pasos.length}` : ''}</button>
        </div>
      </div>
    </Modal>
  )
}

function Fechas({ dia, alElegir }) {
  const lunes = sumarDias(dia, (8 - diaDeSemana(dia)) % 7 || 7)
  const opciones = [['Mañana', sumarDias(dia, 1)], ...(lunes !== sumarDias(dia, 1) ? [['El lunes', lunes]] : []), ['En una semana', sumarDias(dia, 7)]]
  return (
    <div className="pend-fechas">
      {opciones.map(([l, f]) => <button key={l} type="button" className="chip-fecha" onClick={() => alElegir(f)}>{l}</button>)}
      <label className="chip-fecha">Otra fecha<input type="date" min={sumarDias(dia, 1)} onChange={(x) => x.target.value && alElegir(x.target.value)} /></label>
    </div>
  )
}

function Pendientes({ uid, dia, onEvento, alCerrar }) {
  const [items, setItems] = useState(null)
  const [abierta, setAbierta] = useState(null)
  const [editando, setEditando] = useState(null)
  const [v, setV] = useState('')
  const [completadas, setCompletadas] = useState([])
  useEffect(() => onSnapshot(query(col(uid, 'entradas'), where('fecha', '>=', sumarDias(dia, -7))), (s) => {
    const todas = s.docs.map((d) => ({ id: d.id, ...d.data() }))
    setItems(todas.filter((e) => e.fecha >= dia && e.estado === 'abierta' && e.tipo !== 'evento' && e.tipo !== 'idea').sort((a, b) => a.fecha.localeCompare(b.fecha)))
    setCompletadas(todas.filter((e) => e.fecha < dia && e.estado === 'hecha' && e.tipo === 'tarea').sort((a, b) => b.fecha.localeCompare(a.fecha)))
  }), [uid, dia])
  const estancadas = (items || []).filter((e) => e.fecha === dia && e.tipo === 'tarea' && !e.enCurso && (e.migraciones || 0) >= 3)
  const futuras = (items || []).filter((e) => e.fecha > dia)
  const limite = sumarDias(dia, 7)
  const dias = []
  futuras.forEach((e) => {
    const clave = e.fecha <= limite ? e.fecha : 'despues'
    const g = dias.at(-1); if (g?.clave === clave) g.items.push(e); else dias.push({ clave, items: [e] })
  })
  const nombreDia = (f) => f === 'despues' ? 'Más adelante' : f === sumarDias(dia, 1) ? 'Mañana' : diaCorto(f)
  const mover = (e, fecha, texto) => {
    const antes = { fecha: e.fecha, migraciones: e.migraciones || 0, top3: !!e.top3 }
    actualizar(uid, e.id, { fecha, migraciones: 0, ...(fecha !== dia ? { top3: false } : {}) }); setAbierta(null)
    avisar({ texto, deshacer: () => actualizar(uid, e.id, antes) })
  }
  const agregar = async (x) => {
    x.preventDefault(); if (!v.trim()) return
    const r = interpretar(v)
    if (!r.fecha) r.fecha = sumarDias(dia, 1)
    if (r.tipo === 'evento' && r.hora !== undefined) onEvento(r); else await crearEntrada(uid, r)
    setV('')
  }
  const Etq = ({ e }) => e.etiquetas?.[0] ? <span className="etq-mini tag-c" style={estiloTag(e.etiquetas[0])}>#{e.etiquetas[0]}</span> : null
  const Texto = ({ e }) => <span className="pend-texto">{e.tipo === 'nota' ? '– ' : ''}{e.texto}<Repite e={e} /><Etq e={e} />{e.vence && <Vence fecha={e.vence} />}</span>
  return (
    <Modal alCerrar={alCerrar} etiqueta="Pendientes" ancho={760}>
      <div className="ayuda-caja pendientes">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="tit">Pendientes</h2>
          <button type="button" className="icono lleno" aria-label="Cerrar" onClick={alCerrar}><Ico s={16} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
        </div>
        <form onSubmit={agregar} className="pend-agregar">
          <input value={v} onChange={(x) => setV(x.target.value)} placeholder="Agregar a un día: revisar contrato @lunes" aria-label="Agregar tarea a un día" />
          <button type="submit" className="boton" disabled={!v.trim()}>Agregar</button>
        </form>
        <p className="sub pend-ayuda">Sin @fecha, queda para mañana.</p>

        {estancadas.length > 0 && (
          <section aria-label="Estancadas" className="pend-estancadas">
            <h3 className="pend-t">Estancadas <span>· llevan 3 días o más pasando de largo</span></h3>
            {estancadas.map((e) => (
              <div key={e.id} className="pend-fila">
                <div className="pend-linea">
                  <Texto e={e} />
                  <div className="pend-botones">
                    <button type="button" className="boton suave" onClick={() => mover(e, dia, 'Sigue en Hoy')}>Sigue</button>
                    <button type="button" className="boton suave" aria-expanded={abierta === e.id} onClick={() => setAbierta(abierta === e.id ? null : e.id)}>Agendar</button>
                    <button type="button" className="boton suave" onClick={() => pedirDividir(e)}>Dividir</button>
                    <button type="button" className="boton suave peligro" onClick={() => { actualizar(uid, e.id, { estado: 'descartada', top3: false, descartadaDia: dia }); avisar({ texto: 'Tarea descartada', deshacer: () => actualizar(uid, e.id, { estado: 'abierta' }) }) }}>Descartar</button>
                  </div>
                </div>
                {abierta === e.id && <Fechas dia={dia} alElegir={(f) => mover(e, f, `Agendada para el ${diaCorto(f)}`)} />}
              </div>))}
          </section>)}

        <section aria-label="Próximos">
          <h3 className="pend-t">Próximos</h3>
          {items && dias.length === 0 && <p className="vacio">No tienes nada agendado más adelante.</p>}
          {dias.map((g) => (
            <div key={g.clave} className="pend-dia">
              <p className="pend-fecha">{nombreDia(g.clave)}</p>
              {g.items.map((e) => editando === e.id
                ? <div key={e.id} className="pend-fila"><Editor uid={uid} e={e} alTerminar={() => setEditando(null)} /></div>
                : (
                <div key={e.id} className="pend-fila">
                  <div className="pend-linea">
                    {e.tipo === 'tarea'
                      ? <button type="button" className="check" role="checkbox" aria-checked="false" aria-label={`Marcar como hecha: ${e.texto}`} onClick={() => completar(uid, e, { fecha: dia })}><span className="circ chico" /></button>
                      : <span className="pend-sin-check" />}
                    <Texto e={e} />
                    {g.clave === 'despues' && <span className="pend-cuando">{diaCorto(e.fecha)}</span>}
                    <div className="pend-botones">
                      <button type="button" className="boton suave" onClick={() => mover(e, dia, 'Traída a Hoy')}>Hoy</button>
                      <button type="button" className="boton suave" aria-expanded={abierta === e.id} onClick={() => setAbierta(abierta === e.id ? null : e.id)}>Cambiar fecha</button>
                      <Acciones uid={uid} e={e} onEditar={() => setEditando(e.id)} conManana={false} />
                    </div>
                  </div>
                  {abierta === e.id && <Fechas dia={dia} alElegir={(f) => mover(e, f, `Movida al ${diaCorto(f)}`)} />}
                </div>))}
            </div>))}
        </section>

        {completadas.length > 0 && (
          <section aria-label="Completadas">
            <h3 className="pend-t">Completadas <span>· últimos 7 días</span></h3>
            {completadas.map((e) => (
              <div key={e.id} className="pend-fila">
                <div className="pend-linea">
                  <span className="pend-cuando">{e.fecha === sumarDias(dia, -1) ? 'Ayer' : diaCorto(e.fecha)}</span>
                  <span className="pend-texto" style={{ color: 'var(--mut)' }}><s>{e.texto}</s></span>
                  <div className="pend-botones">
                    <button type="button" className="boton suave" onClick={() => { reabrir(uid, e, { fecha: dia, migraciones: 0 }); avisar({ texto: 'Reabierta en Hoy' }) }}>Reabrir</button>
                  </div>
                </div>
              </div>))}
          </section>)}
      </div>
    </Modal>
  )
}

function Exclusiones({ lista, guardar, alCerrar }) {
  const [v, setV] = useState('')
  const agregar = (e) => { e.preventDefault(); const t = v.trim(); if (t && !lista.some((x) => normalizar(x) === normalizar(t))) guardar([...lista, t]); setV('') }
  return (
    <Modal alCerrar={alCerrar} etiqueta="Temas que no te interesan" ancho={560}>
      <div className="ayuda-caja">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="tit">Temas que no te interesan</h2>
          <button type="button" className="icono lleno" aria-label="Cerrar" onClick={alCerrar}><Ico s={16} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
        </div>
        <p className="sub" style={{ marginTop: -2 }}>Se oculta cualquier titular que contenga una de estas palabras o frases. No importan mayúsculas ni tildes.</p>
        <form onSubmit={agregar} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Ej. reguetón, farándula, Bogotá" aria-label="Palabra o frase a excluir"
            style={{ flex: 1, minWidth: 0, font: 'inherit', fontSize: 15, color: 'var(--ink)', background: 'var(--soft)', border: 0, borderRadius: 12, padding: '10px 14px', outline: 'none' }} />
          <button type="submit" className="boton" style={{ minHeight: 42 }}>Agregar</button>
        </form>
        <div className="chips" style={{ marginTop: 10 }}>
          {lista.length === 0 && <p className="vacio">No estás excluyendo nada.</p>}
          {lista.map((t) => (
            <span key={t} className="excluida">{t}
              <button type="button" aria-label={`Quitar ${t}`} onClick={() => guardar(lista.filter((x) => x !== t))}><Ico s={12} w={2.4} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
            </span>))}
        </div>
      </div>
    </Modal>
  )
}

function Titulares({ user, uid, compacto, excluir, guardarExcluir }) {
  const [datos, setDatos] = useState(null)
  const [leidos, setLeidos] = useState({})
  const [tema, setTema] = useState('todos')
  const [abierto, setAbierto] = useState(false)
  const [editandoExcl, setEditandoExcl] = useState(false)
  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      try {
        const r = await fetch('/api/titulares', { headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
        if (r.ok && vivo) setDatos(await r.json())
      } catch { /* sin conexión: se reintenta en la próxima vuelta */ }
    }
    cargar(); const i = setInterval(cargar, 30 * 60000); window.addEventListener('demo-clima', cargar)
    return () => { vivo = false; clearInterval(i); window.removeEventListener('demo-clima', cargar) }
  }, [user])
  useEffect(() => onSnapshot(col(uid, 'titularesLeidos'), (s) => { const r = {}; s.docs.forEach((d) => { r[d.id] = true }); setLeidos(r) }), [uid])
  const lista = useMemo(() => {
    if (!datos) return []
    const vistos = new Set()
    const fuera = excluir.map(normalizar).filter(Boolean)
    return datos.titulares.map((t) => ({ ...t, id: hash(t.enlace || t.titulo) })).filter((t) => {
      const clave = t.titulo.toLowerCase().slice(0, 60)
      const n = normalizar(t.titulo)
      if (leidos[t.id] || vistos.has(clave) || fuera.some((x) => n.includes(x))) return false
      vistos.add(clave); return true
    })
  }, [datos, leidos, excluir])
  const mezcla = useMemo(() => {
    if (tema !== 'todos') return lista.filter((t) => t.tema === tema).slice(0, 6)
    const porTema = {}; lista.forEach((t) => { (porTema[t.tema] ||= []).push(t) })
    const out = []; let k = 0
    while (out.length < 6 && k < 6) { Object.values(porTema).forEach((l) => { if (l[k] && out.length < 6) out.push(l[k]) }); k++ }
    return out
  }, [lista, tema])
  const abrir = (t) => setDoc(ref(uid, 'titularesLeidos', t.id), { fecha: hoy() })
  if (compacto && !abierto) return (
    <section className="tarjeta" aria-label="Titulares" style={{ padding: '18px 24px', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <div><h2 className="tit p">Titulares</h2><p className="sub">{datos ? `${lista.length} sin leer` : 'Cargando…'}</p></div>
      <button type="button" className="enlace" onClick={() => setAbierto(true)}>Ver</button>
    </section>
  )
  const temasConNovedad = datos ? datos.temas.filter((x) => lista.some((t) => t.tema === x.id)) : []
  return (
    <section className="tarjeta desliza crece" aria-label="Titulares" style={{ padding: '22px 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <h2 className="tit p">Titulares</h2>
        <button type="button" className="icono" aria-label="Temas que no te interesan" title="Temas que no te interesan" onClick={() => setEditandoExcl(true)}><Ico s={17} d='<path d="M4 5h16l-6 8v5l-4 2v-7z"/>' /></button>
        {compacto && <button type="button" className="enlace" onClick={() => setAbierto(false)}>Cerrar</button>}
        {editandoExcl && <Exclusiones lista={excluir} guardar={guardarExcluir} alCerrar={() => setEditandoExcl(false)} />}
      </div>
      {datos && <div className="chips una-fila">
        {[{ id: 'todos', nombre: 'Todos' }, ...temasConNovedad].map((x) => <button key={x.id} type="button" aria-pressed={tema === x.id} onClick={() => setTema(x.id)}>{x.nombre}</button>)}
      </div>}
      {!datos ? <p className="vacio">Cargando…</p> : mezcla.length === 0 ? <p className="vacio">Leíste todo. Vuelve más tarde.</p> :
        <div>{mezcla.map((t) => (
          <div key={t.id} className="titular-fila">
            <a className="titular" href={t.enlace} target="_blank" rel="noreferrer" onClick={() => abrir(t)}>
              <span className="t">{t.titulo}</span><span className="f">{t.temaNombre}{t.fuente ? ` · ${t.fuente}` : ''}</span>
            </a>
            <button type="button" className="icono quitar" aria-label={`Quitar sin abrir: ${t.titulo}`} title="No me interesa" onClick={() => abrir(t)}><Ico s={14} d='<path d="M6 6l12 12M18 6 6 18"/>' /></button>
          </div>))}
        </div>}
    </section>
  )
}

export default function Tablero({ user }) {
  const uid = user.uid
  const ahora = useAhora()
  const momento = calcMomento(ahora)
  const [entradas, setEntradas] = useState([])
  const [meta, setMeta] = useState(null)
  const [habitos, setHabitos] = useState([])
  const [registro, setRegistro] = useState({})
  const [clima, setClima] = useState(null)
  const [aviso, setAviso] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [errorG] = useState(() => /gerror=/.test(location.hash))
  const [capturaAbierta, setCapturaAbierta] = useState(false)
  const [conocidas, setConocidas] = useState([])
  const [ayuda, setAyuda] = useState(false)
  // La barra de estado del iPad toma el color del marco, también de noche.
  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', momento === 'noche' ? '#1a252e' : '#557b8c') }, [momento])
  // iOS suspende la conexión con la base de datos en segundo plano: al volver se fuerza la reconexión
  // para que aparezcan de inmediato los cambios hechos desde afuera (por ejemplo, desde Claude).
  useEffect(() => {
    let oculto = false
    const reconectar = () => { disableNetwork(db).then(() => enableNetwork(db)).catch(() => {}) }
    const alCambiar = () => { if (document.visibilityState === 'hidden') oculto = true; else if (oculto) { oculto = false; reconectar() } }
    document.addEventListener('visibilitychange', alCambiar)
    window.addEventListener('online', reconectar)
    return () => { document.removeEventListener('visibilitychange', alCambiar); window.removeEventListener('online', reconectar) }
  }, [])
  const [pendientes, setPendientes] = useState(false)
  const [dividiendo, setDividiendo] = useState(null)
  useEffect(() => { const f = (x) => setDividiendo(x.detail); window.addEventListener('tablero-dividir', f); return () => window.removeEventListener('tablero-dividir', f) }, [])
  const correo = useCorreo(user, meta?.gcal)
  const excluir = meta?.excluirTitulares ?? EXCLUIR_INICIAL
  const guardarExcluir = (lista) => setDoc(ref(uid, 'meta', 'estado'), { excluirTitulares: lista }, { merge: true })
  const dia = hoy()
  const [proximos, setProximos] = useState([])
  useEffect(() => onSnapshot(query(col(uid, 'entradas'), where('fecha', '>', dia)), (s) => setProximos(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => e.estado === 'abierta' && e.tipo === 'tarea').sort((a, b) => a.fecha.localeCompare(b.fecha)))), [uid, dia])
  useEffect(() => {
    const k = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
      if (e.key === '/') { e.preventDefault(); setCapturaAbierta(true) }
      if (e.key === '?') { e.preventDefault(); setAyuda(true) }
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])

  useEffect(() => {
    const m = location.hash.match(/gtoken=([\w-]+)/)
    if (m) setDoc(ref(uid, 'meta', 'estado'), { gcal: m[1] }, { merge: true })
    if (location.hash) history.replaceState(null, '', location.pathname)
  }, [uid])
  useEffect(() => { migrar(uid).catch(console.error); sembrarHabitos(uid).catch(console.error) }, [uid, dia])
  useEffect(() => onSnapshot(query(col(uid, 'entradas'), where('fecha', '==', dia)), (s) => setEntradas(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => e.estado === 'abierta' || e.estado === 'hecha'))), [uid, dia])
  useEffect(() => onSnapshot(ref(uid, 'meta', 'estado'), (s) => setMeta(s.data() || {})), [uid])
  const [, setTonos] = useState({})
  useEffect(() => onSnapshot(col(uid, 'etiquetas'), (s) => {
    const lista = s.docs.map((d) => ({ id: d.id, usos: d.data().usos || 0, tono: d.data().tono })).sort((a, b) => b.usos - a.usos)
    setConocidas(lista.map((x) => x.id))
    const nuevos = repartirTonos(lista)
    const mapa = Object.fromEntries(lista.map((x) => [x.id, x.tono ?? nuevos[x.id]]))
    fijarTonos(mapa); setTonos(mapa)
    if (Object.keys(nuevos).length) {
      const b = writeBatch(db)
      Object.entries(nuevos).forEach(([t, h]) => b.set(ref(uid, 'etiquetas', t), { tono: h }, { merge: true }))
      b.commit().catch(console.error)
    }
  }), [uid])
  useEffect(() => onSnapshot(col(uid, 'habitos'), (s) => setHabitos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.orden - b.orden))), [uid])
  useEffect(() => onSnapshot(col(uid, 'registroHabitos'), (s) => { const r = {}; s.docs.forEach((d) => { r[d.id] = d.data() }); setRegistro(r) }), [uid])
  useEffect(() => { const c = () => cargarClima().then(setClima).catch(() => {}); c(); const i = setInterval(c, 30 * 60000); window.addEventListener('demo-clima', c); return () => { clearInterval(i); window.removeEventListener('demo-clima', c) } }, [])

  async function crearEvento(r) {
    if (!meta?.gcal) { setAviso('Conecta el calendario primero'); setTimeout(() => setAviso(''), 3000); return }
    const hh = String(r.hora).padStart(2, '0'), mm = String(r.minuto).padStart(2, '0')
    const ini = new Date(`${r.fecha || dia}T${hh}:${mm}:00-05:00`), fin = new Date(ini.getTime() + 3600000)
    const resp = await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ cifrado: meta.gcal, accion: 'crear', evento: { titulo: r.texto, descripcion: (r.etiquetas || []).map((x) => `#${x}`).join(' '), inicio: ini.toISOString(), fin: fin.toISOString() } }) })
    setAviso(resp.ok ? (r.fecha && r.fecha !== dia ? `Agendado para el ${diaCorto(r.fecha)}` : 'Evento agendado') : 'No pude agendarlo'); setRecarga((x) => x + 1)
    setTimeout(() => setAviso(''), 3000)
  }

  const tareas = entradas.filter((e) => e.tipo === 'tarea')
  const pend = tareas.filter((t) => t.estado === 'abierta' && !t.enCurso).length
  const estancadas = tareas.filter((t) => t.estado === 'abierta' && (t.migraciones || 0) >= 3).length
  const lluvia = clima ? esLluvia(clima.lugares[0].code) : false
  const confirmado = meta?.top3Fecha === dia && (tareas.some((t) => t.top3) || !tareas.some((t) => t.estado === 'abierta' && !t.enCurso))
  const topPend = tareas.filter((t) => t.top3 && t.estado === 'abierta').length
  const pastillas = momento === 'noche'
    ? [[pend ? `${pend} pendiente${pend > 1 ? 's' : ''} migran` : 'Todo en orden', false]]
    : momento === 'cierre'
      ? [[topPend ? `Te queda${topPend > 1 ? 'n' : ''} ${topPend} del Top 3` : 'Top 3 completo', false], ['Lo demás migra solo', false], ['Marca tus hábitos', true]]
      : [[`${pend} pendiente${pend === 1 ? '' : 's'}`, false], ...(lluvia ? [['Está lloviendo', true]] : []), ...(!confirmado && tareas.length ? [['Confirma tu Top 3', true]] : [])]
  const nombre = (user.displayName || '').split(' ')[0]
  const festivoHoy = feriadosEntre(dia, dia)
  if (momento !== 'noche') festivoHoy.slice().reverse().forEach((x) => pastillas.unshift([`${x.pais === 'co' ? 'Festivo' : 'Festivo en EE. UU.'}: ${x.nombre}`, false, x.pais]))
  const destacarHabitos = momento === 'cierre'

  return (
    <div className="marco" data-momento={momento} data-lluvia={lluvia && (momento === 'manana' || momento === 'tarde') ? 'si' : 'no'}>
      <Riel estancadas={estancadas} abrirAyuda={() => setAyuda(true)} abrirPendientes={() => setPendientes(true)} />
      {ayuda && <Ayuda alCerrar={() => setAyuda(false)} />}
      {pendientes && <Pendientes uid={uid} dia={dia} onEvento={crearEvento} alCerrar={() => setPendientes(false)} />}
      {dividiendo && <Dividir uid={uid} e={dividiendo} alCerrar={() => setDividiendo(null)} />}
      <Aviso />
      <AvisosCorreo correo={correo} />
      <main className="hoja">
        <Ahora ahora={ahora} momento={momento} lluvia={lluvia} nombre={nombre} pastillas={pastillas} capturaAbierta={capturaAbierta} abrirCaptura={() => setCapturaAbierta(true)}>
          <Captura uid={uid} onEvento={crearEvento} aviso={aviso} alCerrar={() => setCapturaAbierta(false)} conocidas={conocidas} />
        </Ahora>
        <Clima clima={clima} momento={momento} />
        <Top3 uid={uid} tareas={tareas} entradas={entradas} meta={meta} momento={momento} proximos={proximos} />
        <div className="col">
          <Agenda user={user} cifrado={meta?.gcal} momento={momento} recarga={recarga} errorG={errorG} ahora={ahora} />
          <Correo correo={correo} ahora={ahora} />
        </div>
        <div className="col">
          <Titulares user={user} uid={uid} excluir={excluir} guardarExcluir={guardarExcluir} />
          <Habitos uid={uid} habitos={habitos} registro={registro} destacado={destacarHabitos} momento={momento} />
        </div>
      </main>
    </div>
  )
}
