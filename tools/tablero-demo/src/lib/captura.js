// Convierte una línea de la captura rápida en una entrada del Bullet Journal.
import { normalizar } from './etiquetas.js'
import { hoy, sumarDias, diaDeSemana } from './tiempo.js'
import { leerRegla, primeraFecha } from './repetir.js'

function leerHora(texto) {
  const m = texto.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.\s?m\.|p\.\s?m\.)?\s+(.+)$/i)
  if (!m) return null
  let h = Number(m[1]); const min = Number(m[2] || 0); const suf = (m[3] || '').replace(/[\s.]/g, '').toLowerCase()
  if (!m[2] && !suf) return null
  if (suf === 'pm' && h < 12) h += 12
  if (suf === 'am' && h === 12) h = 0
  if (h > 23 || min > 59) return null
  return { hora: h, minuto: min, resto: m[4] }
}

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 }
const DIAS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 }
const dos = (n) => String(n).padStart(2, '0')

export function leerFecha(token, base = hoy()) {
  const t = normalizar(token)
  if (t === 'hoy') return base
  if (t === 'manana') return sumarDias(base, 1)
  if (t === 'pasado' || t === 'pasadomanana') return sumarDias(base, 2)
  if (DIAS[t] !== undefined) { let n = (DIAS[t] - diaDeSemana(base) + 7) % 7; if (n === 0) n = 7; return sumarDias(base, n) }
  const [y, m, d] = base.split('-').map(Number)
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (r) return `${r[1]}-${dos(r[2])}-${dos(r[3])}`
  r = t.match(/^(\d{1,2})(?:[\/.-]?([a-z]{3})[a-z]*|[\/.-](\d{1,2}))?$/)
  if (!r) return null
  const dia = Number(r[1]); let mes = r[2] ? MESES[r[2]] : r[3] ? Number(r[3]) : null
  if (r[2] && !mes) return null
  if (!mes) { mes = dia >= d ? m : m + 1 }
  let anio = y
  if (mes > 12) { mes = 1; anio++ }
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null
  let f = `${anio}-${dos(mes)}-${dos(dia)}`
  if (f < base) f = `${anio + 1}-${dos(mes)}-${dos(dia)}`
  return f
}

export function interpretar(linea) {
  let t = linea.trim()
  if (!t) return null
  const etiquetas = []
  let fecha = null, vence = null, repite = null
  let m
  // "@cada 3 días", "@cada lunes y jueves desde @viernes": va antes de las etiquetas finales.
  const rep = t.match(/\s+@cada\s+(.+?)(?:\s+desde\s+@([\p{L}\p{N}_\/.-]+))?((?:\s+#[\p{L}\p{N}_\/.-]+)*)$/u)
  if (rep) {
    const regla = leerRegla(rep[1])
    const desde = rep[2] ? leerFecha(rep[2]) : hoy()
    if (regla && desde) {
      if (regla.tipo === 'mes') regla.dia = Number(desde.slice(8))
      repite = regla; fecha = primeraFecha(regla, desde)
      t = (t.slice(0, rep.index) + (rep[3] || '')).trim()
    }
  }
  while ((m = t.match(/\s*([#@])([\p{L}\p{N}_\/.-]+)$/u))) {
    if (m[1] === '#') etiquetas.unshift(normalizar(m[2].replace(/[\/.]/g, '')))
    else {
      const f = leerFecha(m[2]); if (!f) break
      if (repite) { t = t.slice(0, m.index).trim(); continue }
      t = t.slice(0, m.index).trim()
      const h = t.match(/\s+hasta$/i)
      if (h) { vence = f; t = t.slice(0, h.index).trim() } else fecha = f
      continue
    }
    t = t.slice(0, m.index).trim()
  }

  let tipo = 'tarea', prioridad = 'media', enCurso = false
  const c = t[0]
  if (c === '•' || c === '.') t = t.slice(1)
  else if (c === '*') { prioridad = 'alta'; t = t.slice(1) }
  else if (c === '–' || c === '-') { tipo = 'nota'; t = t.slice(1) }
  else if (c === '!') { tipo = 'idea'; t = t.slice(1) }
  else if (c === '○' || (c === 'o' && t[1] === ' ')) { tipo = 'evento'; t = t.slice(1) }
  else if (c === '~') { enCurso = true; t = t.slice(1) }
  t = t.trim()
  if (!t) return null
  const unicas = [...new Set(etiquetas)]
  const area = unicas[0] || (tipo === 'idea' ? 'ideas' : null)

  const conHora = tipo === 'evento' ? leerHora(t) : null
  const extra = { ...(fecha ? { fecha } : {}), ...(vence ? { vence } : {}), ...(enCurso ? { enCurso: true } : {}), ...(repite && tipo === 'tarea' ? { repite } : {}) }
  if (conHora) return { tipo, texto: conHora.resto, area, etiquetas: unicas, hora: conHora.hora, minuto: conHora.minuto, ...extra }
  return { tipo, texto: t, area, etiquetas: unicas, prioridad, ...extra }
}
