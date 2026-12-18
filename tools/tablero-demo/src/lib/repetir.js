// Tareas repetidas: la regla se guarda en la entrada (campo repite) y al completarla se crea la siguiente.
// El ritmo se cuenta desde la fecha programada; la siguiente nunca cae hoy ni en el pasado.
import { normalizar } from './etiquetas.js'
import { hoy, sumarDias, diaDeSemana } from './tiempo.js'

const DIAS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 }
const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

// "día", "3 días", "lunes y jueves", "lunes, miércoles y viernes", "mes"
export function leerRegla(texto) {
  const t = normalizar(texto).trim()
  if (/^dias?$/.test(t)) return { tipo: 'dias', n: 1 }
  let m = t.match(/^(\d{1,3})\s*dias?$/)
  if (m) return Number(m[1]) >= 1 ? { tipo: 'dias', n: Number(m[1]) } : null
  if (/^mes(es)?$/.test(t)) return { tipo: 'mes' }
  const partes = t.split(/\s*(?:,|\by\b)\s*/).filter(Boolean)
  if (partes.length && partes.every((p) => DIAS[p] !== undefined)) return { tipo: 'semana', dias: [...new Set(partes.map((p) => DIAS[p]))].sort() }
  return null
}

// Primera fecha de la serie, desde el día indicado (incluido).
export function primeraFecha(regla, desde = hoy()) {
  if (regla.tipo === 'semana') { let f = desde; while (!regla.dias.includes(diaDeSemana(f))) f = sumarDias(f, 1); return f }
  return desde
}

function sumarMes(fecha, diaObjetivo) {
  let [y, m] = fecha.split('-').map(Number)
  m += 1; if (m > 12) { m = 1; y += 1 }
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(diaObjetivo, ultimo)).padStart(2, '0')}`
}

// Siguiente fecha después de la programada; si cae hoy o antes, avanza hasta la próxima del ciclo.
export function siguienteFecha(regla, programada, diaHoy = hoy()) {
  const paso = (f) => {
    if (regla.tipo === 'dias') return sumarDias(f, regla.n)
    if (regla.tipo === 'mes') return sumarMes(f, regla.dia || Number(programada.slice(8)))
    let g = sumarDias(f, 1); while (!regla.dias.includes(diaDeSemana(g))) g = sumarDias(g, 1); return g
  }
  let f = paso(programada)
  let guarda = 0
  while (f <= diaHoy && guarda++ < 1000) f = paso(f)
  return f
}

export function describirRegla(r) {
  if (!r) return ''
  if (r.tipo === 'dias') return r.n === 1 ? 'cada día' : `cada ${r.n} días`
  if (r.tipo === 'mes') return 'cada mes'
  const n = r.dias.map((d) => NOMBRES[d])
  return `cada ${n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0]}`
}
