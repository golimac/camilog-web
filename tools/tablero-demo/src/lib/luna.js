// Fase real de la luna, calculada con la fecha (sin servicios externos).
// Ciclo sinódico de 29,53 días contado desde una luna nueva conocida: 6 de enero de 2000, 18:14 UTC.
const CICLO = 29.530588853
const LUNA_NUEVA = Date.UTC(2000, 0, 6, 18, 14)

export function faseLunar(fecha = new Date()) {
  const dias = (fecha.getTime() - LUNA_NUEVA) / 86400000
  const edad = ((dias % CICLO) + CICLO) % CICLO
  const angulo = (edad / CICLO) * 2 * Math.PI
  return { edad, iluminada: (1 - Math.cos(angulo)) / 2, creciente: edad < CICLO / 2 }
}

export function nombreFase({ edad }) {
  const n = ['luna nueva', 'luna creciente', 'cuarto creciente', 'gibosa creciente', 'luna llena', 'gibosa menguante', 'cuarto menguante', 'luna menguante']
  return n[Math.round((edad / CICLO) * 8) % 8]
}

// Dibuja la luna como SVG. Cerca del ecuador la parte iluminada mira hacia donde está el sol
// (bajo el horizonte de noche), así que la creciente se ve "acostada", como una sonrisa.
export function lunaSVG(cx, cy, r, fecha = new Date(), luz = '#f6efdc') {
  const { iluminada, creciente } = faseLunar(fecha)
  const k = Math.abs(1 - 2 * iluminada) * r // semieje del terminador
  const lado = creciente ? 1 : 0 // borde iluminado: derecha si crece, izquierda si mengua (antes de girar)
  const bulto = iluminada < 0.5 ? 1 - lado : lado
  const d = `M${cx} ${cy - r} A${r} ${r} 0 0 ${lado} ${cx} ${cy + r} A${k.toFixed(2)} ${r} 0 0 ${bulto} ${cx} ${cy - r}Z`
  const giro = creciente ? 70 : -70
  const sombra = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${luz}" opacity=".09"/>`
  const parte = iluminada > 0.995 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${luz}"/>` : iluminada < 0.005 ? '' : `<path d="${d}" fill="${luz}" transform="rotate(${giro} ${cx} ${cy})"/>`
  return sombra + parte
}
