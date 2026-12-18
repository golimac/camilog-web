// Clima de Open-Meteo, sin clave: El Retiro y Medellín.
const LUGARES = [
  { nombre: 'El Retiro', lat: 6.06, lon: -75.50 },
  { nombre: 'Medellín', lat: 6.25, lon: -75.56 },
]
const LLUVIA = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])
export function describir(code) {
  if (code === 0) return 'Despejado'
  if (code <= 2) return 'Parcial'
  if (code === 3) return 'Nublado'
  if (code === 45 || code === 48) return 'Niebla'
  if (code >= 95) return 'Tormenta'
  if (LLUVIA.has(code)) return 'Lluvia'
  return 'Nublado'
}
export const esLluvia = (code) => LLUVIA.has(code)
const horaTexto = (h) => h === 0 ? '12 a. m.' : h < 12 ? `${h} a. m.` : h === 12 ? '12 m.' : `${h - 12} p. m.`

export async function cargarClima() {
  const r = await Promise.all(LUGARES.map(async (l) => {
    const q = new URLSearchParams({ latitude: l.lat, longitude: l.lon, current: 'temperature_2m,weather_code,precipitation', hourly: 'temperature_2m,weather_code,precipitation_probability', daily: 'sunrise,sunset', timezone: 'America/Bogota', forecast_days: '2' })
    const d = await (await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)).json()
    // Los modelos marcan llovizna en la montaña aunque haga sol: solo cuenta como lluvia
    // un código de lluvia (no llovizna) con al menos 0,3 mm medidos por el modelo en ese momento.
    const c = d.current.weather_code
    const confirmada = LLUVIA.has(c) && !(c >= 51 && c <= 57) && (d.current.precipitation ?? 0) >= 0.3
    const code = LLUVIA.has(c) && !confirmada ? 3 : c
    return { ...l, temp: Math.round(d.current.temperature_2m), code, salida: d.daily.sunrise, puesta: d.daily.sunset, hourly: d.hourly }
  }))
  const h = r[0].hourly
  const ahoraISO = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }).format(new Date()).replace(' ', 'T')
  const i0 = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) === ahoraISO.slice(0, 13)))
  const horas = [1, 3, 5, 7, 9].map((k) => {
    const i = i0 + k
    const hh = Number(h.time[i].slice(11, 13))
    return { texto: horaTexto(hh), temp: Math.round(h.temperature_2m[i]), lluvia: h.precipitation_probability[i] >= 60 }
  })
  let lluviaA = null
  for (let i = i0 + 1; i < Math.min(i0 + 13, h.time.length); i++) if (h.precipitation_probability[i] >= 60) { lluviaA = horaTexto(Number(h.time[i].slice(11, 13))); break }
  let escampa = null
  if (LLUVIA.has(r[0].code)) for (let i = i0 + 1; i < Math.min(i0 + 13, h.time.length); i++) if (h.precipitation_probability[i] < 40) { escampa = horaTexto(Number(h.time[i].slice(11, 13))); break }
  return { lugares: r, horas, lluviaA, escampa }
}
