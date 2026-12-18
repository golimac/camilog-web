// Fechas y horas siempre en la zona de Bogotá (UTC-5, sin horario de verano).
const TZ = 'America/Bogota'
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

export const fechaDe = (d = new Date()) => fmt.format(d)
export const hoy = () => fechaDe()
export const sumarDias = (fecha, n) => {
  const d = new Date(`${fecha}T12:00:00-05:00`)
  d.setUTCDate(d.getUTCDate() + n)
  return fechaDe(d)
}
export const horaBogota = (d = new Date()) => Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(d))
export const minutoBogota = (d = new Date()) => horaBogota(d) * 60 + Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, minute: 'numeric' }).format(d))

export function momento(d = new Date()) {
  const h = horaBogota(d)
  if (h >= 5 && h < 12) return 'manana'
  if (h >= 12 && h < 17) return 'tarde'
  if (h >= 17 && h < 19) return 'cierre'
  return 'noche'
}

export const fechaLarga = (d = new Date()) => {
  const s = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const horaCorta = (iso) => new Intl.DateTimeFormat('es-CO', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
export const diaDeSemana = (fecha) => new Date(`${fecha}T12:00:00-05:00`).getUTCDay()
