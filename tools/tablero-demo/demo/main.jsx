// Entrada del demo del Tablero. El reloj va primero: reemplaza Date antes de que nada lo use.
import { fijarMinutos, hoyBogota } from './reloj.js'
import './fuentes.css'
import { sembrar, reiniciar } from './firebase-demo.js'
import { semilla, GUION, respuestaCalendario, respuestaCorreo, respuestaTitulares, respuestaClima, clima, eventosExtra } from './datos.js'
import { createRoot } from 'react-dom/client'
import Tablero from '../src/Tablero.jsx'
import '../src/index.css'
import { vigilarDesliza } from '../src/lib/desliza'

const params = new URLSearchParams(location.search)
let minutos = Math.min(1439, Math.max(0, Number(params.get('m')) || 8 * 60))
clima.lluvia = params.get('lluvia') === '1'
fijarMinutos(minutos)
try { localStorage.removeItem('correoVisto') } catch { /* sin almacenamiento */ }

// ---------- red de mentira: calendario, correo, titulares y clima ----------
const respuesta = (c) => ({ ok: true, status: 200, json: async () => c })
const fetchReal = globalThis.fetch?.bind(globalThis)
globalThis.fetch = async (url, init = {}) => {
  const u = String(url)
  if (u.startsWith('/api/calendar')) return respuesta(respuestaCalendario(JSON.parse(init.body || '{}')))
  if (u.startsWith('/api/gmail')) return respuesta(respuestaCorreo())
  if (u.startsWith('/api/titulares')) return respuesta(respuestaTitulares())
  if (u.includes('open-meteo')) return respuesta(respuestaClima(Number(new URL(u).searchParams.get('latitude'))))
  return fetchReal ? fetchReal(url, init) : Promise.reject(new Error('sin red'))
}

// ---------- el guion del día ----------
let aplicado = -1
function sincronizarGuion(m) {
  if (m < aplicado) { reiniciar(); aplicado = -1; eventosExtra.length = 0; try { localStorage.removeItem('correoVisto') } catch { /* sin almacenamiento */ } }
  GUION.filter((g) => g.min <= m && g.min > aplicado).forEach((g) => g.hacer())
  aplicado = m
}
sembrar(semilla)
sincronizarGuion(minutos)

// ---------- mensajes de la página que contiene el demo ----------
const hora = (m) => Math.floor(m / 60)
const ACCIONES = {
  captura() {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    setTimeout(() => {
      const i = document.querySelector('.captura input')
      if (!i) return
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Llamar al banco #casa @viernes')
      i.dispatchEvent(new Event('input', { bubbles: true }))
    }, 140)
  },
  tarea() { document.querySelector('.item3:not(.hecha) .check, .fila:not(.proximo) .check[aria-checked="false"]')?.click() },
  pendientes() { document.querySelector('button[aria-label="Pendientes"]')?.click() },
  habito() { [...document.querySelectorAll('.habitos .check')].find((b) => b.getAttribute('aria-checked') === 'false')?.click() },
  ayuda() { document.querySelector('button[aria-label="Ayuda de la captura"]')?.click() },
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return
  const d = e.data
  if (!d || typeof d !== 'object') return
  if (d.tipo === 'demo:reiniciar') { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); reiniciar(); aplicado = -1; eventosExtra.length = 0; sincronizarGuion(minutos); window.dispatchEvent(new Event('demo-clima')); window.dispatchEvent(new Event('demo-hora')); return }
  if (d.tipo === 'demo:accion') { ACCIONES[d.accion]?.(); return }
  if (d.tipo !== 'demo:hora') return
  const anterior = minutos
  const llovia = clima.lluvia
  minutos = Math.min(1439, Math.max(0, Math.round(Number(d.minutos) || 0)))
  if (typeof d.lluvia === 'boolean') clima.lluvia = d.lluvia
  fijarMinutos(minutos)
  sincronizarGuion(minutos)
  window.dispatchEvent(new Event('demo-hora'))
  if (hora(anterior) !== hora(minutos) || llovia !== clima.lluvia) window.dispatchEvent(new Event('demo-clima'))
})
window.addEventListener('demo-reiniciar', () => window.postMessage({ tipo: 'demo:reiniciar' }, location.origin))

// En el demo los enlaces no salen de la página.
document.addEventListener('click', (e) => { const a = e.target.closest?.('a'); if (a && !a.classList.contains('boton')) e.preventDefault() }, true)

createRoot(document.getElementById('root')).render(<Tablero user={{ uid: 'demo', displayName: 'Camilo Galeano', photoURL: '', getIdToken: async () => 'demo' }} />)
vigilarDesliza()
parent !== window && parent.postMessage({ tipo: 'demo:listo' }, location.origin)
