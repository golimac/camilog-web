// Datos inventados del demo. Ninguna tarea, evento, correo ni titular es real.
import { aMs, hoyBogota, sumarDias } from './reloj.js'
import { cambiar } from './firebase-demo.js'

const U = 'usuarios/demo'
const hoy = () => hoyBogota()

// ---------- estado inicial (6:00 a. m.) ----------
export function semilla({ poner }) {
  const d = hoy()
  const t = (id, o) => poner(`${U}/entradas/${id}`, { tipo: 'tarea', etiquetas: o.area ? [o.area] : [], estado: 'abierta', fecha: d, prioridad: 'media', migraciones: 0, top3: false, vence: null, enCurso: false, repite: null, ...o })
  t('t1', { texto: 'Enviar la propuesta de rediseño a Altamira', area: 'estudio', prioridad: 'alta' })
  t('t2', { texto: 'Mezclar el demo de «Marea baja»', area: 'musica', prioridad: 'alta' })
  t('t4', { texto: 'Revisar el borrador del contrato', area: 'estudio', vence: sumarDias(d, 1) })
  t('t5', { texto: 'Leer «El Método BuJo»', area: 'personal', enCurso: true })
  t('t6', { texto: 'Comprar cuerdas para la guitarra', area: 'musica' })
  t('t7', { texto: 'Pagar el recibo del agua', area: 'casa' })
  t('t8', { texto: 'Ordenar el archivo de fotos', area: 'casa', migraciones: 4 })
  t('r1', { texto: 'Regar las plantas', area: 'casa', repite: { tipo: 'dias', n: 3 } })
  t('h0', { texto: 'Responder a Altamira', area: 'estudio', estado: 'hecha' })
  t('f1', { texto: 'Preparar la presentación del jueves', area: 'estudio', fecha: sumarDias(d, 2) })
  t('f2', { texto: 'Llamar al plomero', area: 'casa', fecha: sumarDias(d, 4) })
  t('f3', { texto: 'Planear el repertorio del concierto', area: 'musica', fecha: sumarDias(d, 7) })
  ;[['estudio', 14, 170], ['musica', 11, 285], ['casa', 9, 150], ['personal', 6, 40]].forEach(([id, usos, tono]) => poner(`${U}/etiquetas/${id}`, { usos, tono }))
  poner(`${U}/habitos/ejercicio`, { nombre: 'Ejercicio o caminar', orden: 1 })
  poner(`${U}/habitos/journaling`, { nombre: 'Meditar o journaling', orden: 2 })
  for (let k = 1; k <= 5; k++) poner(`${U}/registroHabitos/${sumarDias(d, -k)}`, { ejercicio: k !== 6, ...(k <= 2 ? { journaling: true } : {}) })
  poner(`${U}/meta/estado`, { top3Fecha: null, ultimaMigracion: d, gcal: 'demo' })
}

// ---------- el día en guion: qué cambia y a qué hora (minutos desde la medianoche) ----------
const entrada = (id, c) => cambiar(`${U}/entradas/${id}`, c)
export const GUION = [
  { min: 6 * 60 + 50, hacer: () => { ['t4', 't1', 't2'].forEach((id, i) => entrada(id, { top3: true, top3Orden: i })); cambiar(`${U}/meta/estado`, { top3Fecha: hoy() }) } },
  { min: 7 * 60 + 10, hacer: () => cambiar(`${U}/registroHabitos/${hoy()}`, { ejercicio: true }) },
  { min: 10 * 60 + 20, hacer: () => entrada('t1', { estado: 'hecha' }) },
  { min: 12 * 60 + 30, hacer: () => entrada('t7', { estado: 'hecha' }) },
  { min: 13 * 60 + 50, hacer: () => entrada('t4', { estado: 'hecha' }) },
  { min: 20 * 60 + 30, hacer: () => cambiar(`${U}/registroHabitos/${hoy()}`, { journaling: true }) },
]

// ---------- calendario ----------
const iso = (ms) => new Date(ms).toISOString()
const cal = { Trabajo: '#3f51b5', Personal: '#7cb342' }
export const eventosExtra = []
function todosLosEventos() {
  const d = hoy()
  const ev = (id, dia, h, m, dur, titulo, tag, calendario = 'Personal') => ({ id, titulo, descripcion: `#${tag}`, calendario, color: cal[calendario], principal: true, inicio: iso(aMs(sumarDias(d, dia), h, m)), fin: iso(aMs(sumarDias(d, dia), h, m) + dur * 60000), todoElDia: false })
  return [
    ev('e1', 0, 9, 0, 60, 'Reunión de arranque · Altamira', 'estudio', 'Trabajo'),
    ev('e2', 0, 12, 30, 60, 'Almuerzo con Sofía', 'personal'),
    ev('e3', 0, 15, 0, 120, 'Ensayo de la banda', 'musica'),
    ev('e4', 0, 18, 30, 60, 'Cena en casa', 'casa'),
    ev('e5', 1, 10, 0, 60, 'Entrega de maquetas', 'estudio', 'Trabajo'),
    ev('e6', 1, 17, 0, 60, 'Clase de guitarra', 'musica'),
    ev('e7', 2, 11, 0, 90, 'Presentación del jueves', 'estudio', 'Trabajo'),
    ev('e8', 4, 8, 0, 60, 'Visita del plomero', 'casa'),
    { ...ev('e9', 9, 0, 0, 0, 'Cumpleaños de Sofía', 'personal'), todoElDia: true, inicio: iso(aMs(sumarDias(d, 9), 0)), fin: iso(aMs(sumarDias(d, 10), 0)) },
    ev('e10', 12, 19, 0, 120, 'Concierto en el teatro', 'musica'),
    ...eventosExtra,
  ]
}
export function respuestaCalendario(cuerpo) {
  if (cuerpo.accion === 'crear') {
    const e = cuerpo.evento
    eventosExtra.push({ id: 'x' + eventosExtra.length, titulo: e.titulo, descripcion: e.descripcion || '', calendario: 'Personal', color: cal.Personal, principal: true, inicio: e.inicio, fin: e.fin, todoElDia: false })
    return { ok: true }
  }
  const desde = new Date(cuerpo.desde).getTime(), hasta = new Date(cuerpo.hasta).getTime()
  return { eventos: todosLosEventos().filter((e) => new Date(e.inicio).getTime() >= desde && new Date(e.inicio).getTime() < hasta).sort((a, b) => a.inicio.localeCompare(b.inicio)) }
}

// ---------- correo: llega a lo largo del día ----------
export function respuestaCorreo() {
  const d = hoy(), ayer = sumarDias(d, -1), ahora = Date.now()
  const c = (id, fecha, de, asunto, pestana = 'principal') => ({ id, hilo: id, pestaña: pestana, fecha, de, asunto })
  const todos = [
    c('c0', aMs(ayer, 18, 10), 'Tienda de música', 'Tu pedido de cuerdas ya salió'),
    c('c1', aMs(d, 5, 50), 'Biblioteca Municipal', 'Tu libro «El Método BuJo» vence mañana'),
    c('c2', aMs(d, 8, 15), 'Estudio Altamira', 'Confirmación de la reunión de las 9:00'),
    c('c3', aMs(d, 11, 5), 'Banco Andino', 'Tu extracto de noviembre ya está disponible', 'notificaciones'),
    c('c4', aMs(d, 13, 20), 'Valentina Ríos', '¿Me pasas las fotos del ensayo?'),
    c('c5', aMs(d, 16, 40), 'Ciclo Tipográfico', 'Cinco fuentes para proyectos editoriales'),
    c('c6', aMs(d, 19, 30), 'Cine Club', 'La función del sábado ya está abierta', 'notificaciones'),
  ]
  return { correos: todos.filter((x) => x.fecha <= ahora) }
}

// ---------- titulares: aparecen durante el día ----------
const TEMAS = [{ id: 'destacadas', nombre: 'Destacadas' }, { id: 'tecnologia', nombre: 'Tecnología' }, { id: 'musica', nombre: 'Música' }, { id: 'diseno', nombre: 'Diseño' }, { id: 'cine', nombre: 'Cine' }, { id: 'ciencia', nombre: 'Ciencia' }]
const TIT = [
  [6, 0, 'destacadas', 'Medellín estrena un corredor de bicicletas con carril exclusivo', 'Gaceta Andina'],
  [6, 0, 'tecnologia', 'Los asistentes de código ya escriben una de cada tres líneas nuevas', 'Radar Tecnológico'],
  [6, 0, 'musica', 'Vuelve el vinilo: las ventas de discos físicos suben por quinto año', 'Revista Trama'],
  [7, 0, 'diseno', 'Tipografías variables: por qué cada vez más marcas las adoptan', 'Cuaderno de Diseño'],
  [8, 0, 'ciencia', 'Describen una nueva especie de rana en el oriente antioqueño', 'Gaceta Andina'],
  [9, 0, 'cine', 'Una película colombiana abre el festival de cine de la ciudad', 'Radar Cultural'],
  [10, 30, 'tecnologia', 'Nuevo récord de eficiencia en paneles solares de bajo costo', 'Radar Tecnológico'],
  [12, 0, 'destacadas', 'Alerta por lluvias en el Valle de Aburrá desde la tarde', 'Gaceta Andina'],
  [14, 0, 'musica', 'La Filarmónica anuncia su temporada de fin de año', 'Revista Trama'],
  [16, 0, 'diseno', 'Cinco tendencias de interfaz para 2027', 'Cuaderno de Diseño'],
  [18, 0, 'destacadas', 'El año cierra con la mayor afluencia de turistas en una década', 'Gaceta Andina'],
  [19, 30, 'ciencia', 'Cómo duermen las aves migratorias: nuevo estudio', 'Radar Científico'],
  [20, 0, 'cine', 'Las películas más esperadas del primer trimestre', 'Radar Cultural'],
]
export function respuestaTitulares() {
  const ahora = Date.now(), d = hoy()
  const lista = TIT.filter(([h, m]) => aMs(d, h, m) <= ahora).reverse()
    .map(([h, m, tema, titulo, fuente], i) => ({ tema, temaNombre: TEMAS.find((x) => x.id === tema).nombre, titulo, enlace: `#t${h}${m}${i}`, fuente, fecha: '' }))
  return { temas: TEMAS, titulares: lista }
}

// ---------- clima: curva del día, con o sin lluvia ----------
export const clima = { lluvia: false }
export function respuestaClima(lat = 6.06) {
  const d = hoy()
  const tiempo = Array.from({ length: 48 }, (_, i) => `${i < 24 ? d : sumarDias(d, 1)}T${String(i % 24).padStart(2, '0')}:00`)
  const extra = lat > 6.2 ? 3 : 0
  const temp = (h) => extra + 17.5 + 4.5 * Math.sin((2 * Math.PI * (h - 8)) / 24) - (clima.lluvia && h >= 10 && h <= 19 ? 2.5 : 0)
  const prob = (h) => clima.lluvia ? (h >= 6 && h <= 19 ? 80 : 25) : (h >= 16 && h <= 18 ? 65 : 15)
  const codigo = (h) => (clima.lluvia && h >= 10 && h <= 19 ? 63 : h >= 19 || h < 6 ? 0 : h < 12 ? 2 : h < 16 ? 1 : 3)
  const h0 = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hourCycle: 'h23' }).format(new Date()))
  return {
    current: { temperature_2m: temp(h0), weather_code: codigo(h0), precipitation: clima.lluvia && h0 >= 10 && h0 <= 19 ? 1.2 : 0 },
    hourly: { time: tiempo, temperature_2m: tiempo.map((_, i) => temp(i % 24)), weather_code: tiempo.map((_, i) => codigo(i % 24)), precipitation_probability: tiempo.map((_, i) => prob(i % 24)) },
    daily: { sunrise: [`${d}T05:58`, `${sumarDias(d, 1)}T05:58`], sunset: [`${d}T17:52`, `${sumarDias(d, 1)}T17:53`] },
  }
}
