// Firebase de mentira con memoria: guarda los cambios mientras la página está abierta y avisa a quien escucha.
// Nada sale del navegador y nada se conserva al recargar.
const store = new Map()
const oyentes = new Set()
let semilla = () => {}
let pendiente = false

const copia = (x) => (x === undefined ? x : structuredClone(x))
class Inc { constructor(n) { this.n = n } }
const emitir = () => {
  if (pendiente) return
  pendiente = true
  queueMicrotask(() => { pendiente = false; oyentes.forEach((o) => o.avisar()) })
}

export const sembrar = (f) => { semilla = f; reiniciar() }
export function reiniciar() {
  store.clear()
  semilla({ poner: (ruta, datos) => store.set(ruta, copia(datos)), cambiar: cambiar })
  emitir()
}
export function cambiar(ruta, datos, { fusionar = true } = {}) {
  const previo = store.get(ruta) || {}
  const nuevo = fusionar ? { ...previo } : {}
  for (const [k, v] of Object.entries(datos)) nuevo[k] = v instanceof Inc ? (Number(previo[k]) || 0) + v.n : v
  store.set(ruta, copia(nuevo)); emitir()
}

const comparar = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b }
const instantaneaDoc = (ruta) => ({ id: ruta.split('/').at(-1), exists: () => store.has(ruta), data: () => copia(store.get(ruta)), ref: { kind: 'doc', path: ruta, id: ruta.split('/').at(-1) } })
function instantaneaCol(path, cons = []) {
  const docs = []
  for (const [ruta, d] of store) {
    if (!ruta.startsWith(path + '/') || ruta.slice(path.length + 1).includes('/')) continue
    if (!cons.every((c) => comparar[c.op](d[c.campo], c.valor))) continue
    docs.push(instantaneaDoc(ruta))
  }
  return { empty: !docs.length, size: docs.length, docs, forEach: (f) => docs.forEach(f) }
}
const leer = (t) => (t.kind === 'doc' ? instantaneaDoc(t.path) : instantaneaCol(t.path, t.cons))

let auto = 0
export const initializeApp = () => ({})
export const getAuth = () => ({})
export class GoogleAuthProvider {}
export const signOut = async () => {}
export const onAuthStateChanged = () => () => {}
export const signInWithPopup = async () => {}
export const getFirestore = () => ({})
export const collection = (_db, ...seg) => ({ kind: 'col', path: seg.join('/') })
export const doc = (base, ...seg) => {
  if (base?.kind === 'col') { const id = seg.length ? seg.join('/') : 'n' + (++auto).toString(36) + Math.random().toString(36).slice(2, 6); return { kind: 'doc', path: `${base.path}/${id}`, id } }
  return { kind: 'doc', path: seg.join('/'), id: seg.at(-1) }
}
export const where = (campo, op, valor) => ({ campo, op, valor })
export const query = (c, ...cons) => ({ kind: 'q', path: c.path, cons })
export const onSnapshot = (t, cb) => {
  const o = { avisar: () => cb(leer(t)) }
  oyentes.add(o); o.avisar()
  return () => oyentes.delete(o)
}
export const getDoc = async (r) => instantaneaDoc(r.path)
export const getDocs = async (q) => instantaneaCol(q.path, q.cons || [])
export const setDoc = async (r, datos, opc = {}) => cambiar(r.path, datos, { fusionar: !!opc.merge })
export const updateDoc = async (r, datos) => cambiar(r.path, datos, { fusionar: true })
export const addDoc = async (c, datos) => { const r = doc(c); cambiar(r.path, datos, { fusionar: false }); return r }
export const deleteDoc = async (r) => { store.delete(r.path); emitir() }
export const writeBatch = () => {
  const ops = []
  const b = {
    set: (r, d, o = {}) => { ops.push(() => cambiar(r.path, d, { fusionar: !!o.merge })); return b },
    update: (r, d) => { ops.push(() => cambiar(r.path, d, { fusionar: true })); return b },
    delete: (r) => { ops.push(() => { store.delete(r.path); emitir() }); return b },
    commit: async () => { ops.forEach((f) => f()) },
  }
  return b
}
export const serverTimestamp = () => Date.now()
export const increment = (n) => new Inc(n)
export const disableNetwork = async () => {}
export const enableNetwork = async () => {}
