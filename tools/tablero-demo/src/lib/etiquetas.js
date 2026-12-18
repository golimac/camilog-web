// Etiquetas libres con color estable. Cada etiqueta guarda su tono en Firestore (etiquetas/{tag}.tono);
// al crearse recibe el tono de la paleta que más se distingue de los que ya están en uso.
const FIJAS = { trabajo: 215, musica: 285, casa: 150, ideas: 38 }
// 16 tonos repartidos para distinguirse de día y de noche, sin rojos casi duplicados.
export const PALETA = [0, 22, 40, 58, 82, 120, 150, 170, 190, 205, 225, 248, 268, 288, 310, 332]
export const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

let asignados = {}
export const fijarTonos = (mapa) => { asignados = mapa }

// Tono anterior, calculado desde el nombre: se usa mientras la etiqueta no tenga tono guardado.
function porNombre(tag) {
  let h = 0
  for (const c of tag) h = (h * 31 + c.codePointAt(0)) >>> 0
  const libres = [0, 18, 60, 95, 120, 175, 195, 240, 262, 310, 330, 345]
  return libres[h % libres.length]
}

export function tono(tag) {
  if (!tag) return null
  if (asignados[tag] !== undefined) return asignados[tag]
  if (FIJAS[tag] !== undefined) return FIJAS[tag]
  return porNombre(tag)
}
export const estiloTag = (tag) => tag ? { '--h': tono(tag) } : undefined

const distancia = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d) }
const cercano = (h) => PALETA.reduce((m, p) => distancia(p, h) < distancia(m, h) ? p : m, PALETA[0])

// Recibe las etiquetas ordenadas por uso (más usadas primero) y devuelve los tonos a guardar
// para las que todavía no tienen. Las más usadas conservan su color si no choca con otra.
export function repartirTonos(etiquetas) {
  const usados = etiquetas.filter((e) => e.tono !== undefined).map((e) => e.tono)
  const nuevos = {}
  for (const e of etiquetas) {
    if (e.tono !== undefined) continue
    const actual = FIJAS[e.id] ?? cercano(porNombre(e.id))
    let elegido = actual
    if (FIJAS[e.id] === undefined && usados.some((u) => distancia(u, actual) < 30)) {
      // El tono libre más lejano de todos los usados; si la paleta se agotó, el menos repetido.
      const libres = PALETA.filter((p) => !usados.includes(p))
      const opciones = libres.length ? libres : PALETA
      elegido = opciones.reduce((mejor, p) => {
        const dp = Math.min(...usados.map((u) => distancia(u, p)))
        const dm = Math.min(...usados.map((u) => distancia(u, mejor)))
        return dp > dm ? p : mejor
      }, opciones[0])
    }
    usados.push(elegido)
    nuevos[e.id] = elegido
  }
  return nuevos
}
