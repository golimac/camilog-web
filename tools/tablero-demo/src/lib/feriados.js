// Festivos de Colombia (ley Emiliani y Semana Santa) y festivos federales de Estados Unidos.
const f = (y, m, d) => new Date(Date.UTC(y, m - 1, d))
const iso = (d) => d.toISOString().slice(0, 10)
const mas = (d, n) => new Date(d.getTime() + n * 86400000)
const lunesSiguiente = (d) => { const w = d.getUTCDay(); return w === 1 ? d : mas(d, (8 - w) % 7) }
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433)
  const mes = Math.floor((h + l - 7 * m + 90) / 25), dia = (h + l - 7 * m + 33 * mes + 19) % 32
  return f(y, mes, dia)
}
const enesimo = (y, m, diaSemana, n) => { let d = f(y, m, 1); while (d.getUTCDay() !== diaSemana) d = mas(d, 1); return mas(d, 7 * (n - 1)) }
const ultimo = (y, m, diaSemana) => { let d = f(y, m + 1, 0); while (d.getUTCDay() !== diaSemana) d = mas(d, -1); return d }

function colombia(y) {
  const p = pascua(y), L = lunesSiguiente
  return [
    [f(y, 1, 1), 'Año Nuevo'], [L(f(y, 1, 6)), 'Reyes Magos'], [L(f(y, 3, 19)), 'San José'],
    [mas(p, -3), 'Jueves Santo'], [mas(p, -2), 'Viernes Santo'], [f(y, 5, 1), 'Día del Trabajo'],
    [L(mas(p, 39)), 'Ascensión del Señor'], [L(mas(p, 60)), 'Corpus Christi'], [L(mas(p, 68)), 'Sagrado Corazón'],
    [L(f(y, 6, 29)), 'San Pedro y San Pablo'], [f(y, 7, 20), 'Día de la Independencia'], [f(y, 8, 7), 'Batalla de Boyacá'],
    [L(f(y, 8, 15)), 'Asunción de la Virgen'], [L(f(y, 10, 12)), 'Día de la Raza'], [L(f(y, 11, 1)), 'Todos los Santos'],
    [L(f(y, 11, 11)), 'Independencia de Cartagena'], [f(y, 12, 8), 'Inmaculada Concepción'], [f(y, 12, 25), 'Navidad'],
  ].map(([d, nombre]) => ({ fecha: iso(d), nombre, pais: 'co' }))
}
function estadosUnidos(y) {
  return [
    [f(y, 1, 1), 'Año Nuevo'], [enesimo(y, 1, 1, 3), 'Día de Martin Luther King Jr.'], [enesimo(y, 2, 1, 3), 'Día de los Presidentes'],
    [ultimo(y, 5, 1), 'Memorial Day'], [f(y, 6, 19), 'Juneteenth'], [f(y, 7, 4), 'Día de la Independencia'],
    [enesimo(y, 9, 1, 1), 'Labor Day'], [enesimo(y, 10, 1, 2), 'Día de Colón'], [f(y, 11, 11), 'Día de los Veteranos'],
    [enesimo(y, 11, 4, 4), 'Acción de Gracias'], [f(y, 12, 25), 'Navidad'],
  ].map(([d, nombre]) => ({ fecha: iso(d), nombre, pais: 'us' }))
}
export function feriadosEntre(desde, hasta) {
  const y0 = Number(desde.slice(0, 4)), y1 = Number(hasta.slice(0, 4))
  const todos = []
  for (let y = y0; y <= y1; y++) todos.push(...colombia(y), ...estadosUnidos(y))
  return todos.filter((x) => x.fecha >= desde && x.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.pais.localeCompare(b.pais))
}
