// Reloj del demo: reemplaza Date para que el tablero viva a la hora de Bogotá que elija la página.
// El tiempo queda quieto en el minuto elegido; la página que lo contiene lo hace avanzar.
const Real = Date
let fijo = Real.now()
const TZ = 'America/Bogota'

export const hoyBogota = () => new Real().toLocaleDateString('en-CA', { timeZone: TZ })
export function fijarMinutos(m) {
  const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0')
  fijo = new Real(`${hoyBogota()}T${hh}:${mm}:00-05:00`).getTime()
}
class Falsa extends Real {
  constructor(...a) { if (a.length) super(...a); else super(fijo) }
  static now() { return fijo }
}
globalThis.Date = Falsa
// Medianoche de hoy (Bogotá) en milisegundos, para ubicar eventos y correos por hora.
export const aMs = (fecha, hh, mm = 0) => new Real(`${fecha}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-05:00`).getTime()
export const sumarDias = (fecha, n) => { const d = new Real(`${fecha}T12:00:00-05:00`); d.setUTCDate(d.getUTCDate() + n); return d.toLocaleDateString('en-CA', { timeZone: TZ }) }
