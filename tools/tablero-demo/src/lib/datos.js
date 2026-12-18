// Lectura y escritura en Firestore, y la migración automática al abrir.
import { collection, doc, addDoc, updateDoc, deleteDoc, getDoc, getDocs, setDoc, query, where, writeBatch, serverTimestamp, increment } from 'firebase/firestore'
import { db } from '../firebase'
import { hoy } from './tiempo'

export const col = (uid, nombre) => collection(db, 'usuarios', uid, nombre)
export const ref = (uid, nombre, id) => doc(db, 'usuarios', uid, nombre, id)

export const registrarEtiquetas = (uid, etiquetas = []) => Promise.all(etiquetas.map((t) => setDoc(ref(uid, 'etiquetas', t), { usos: increment(1), ultima: serverTimestamp() }, { merge: true })))

export const crearEntrada = (uid, e) => { registrarEtiquetas(uid, e.etiquetas).catch(() => {}); return addDoc(col(uid, 'entradas'), {
  tipo: e.tipo, texto: e.texto, area: e.area || null, etiquetas: e.etiquetas || (e.area ? [e.area] : []), prioridad: e.prioridad || 'media',
  estado: 'abierta', fecha: e.fecha || hoy(), vence: e.vence || null, enCurso: !!e.enCurso, migraciones: 0, top3: false, repite: e.repite || null, creada: serverTimestamp(), creadaDia: hoy(),
}) }
export const actualizar = (uid, id, cambios) => updateDoc(ref(uid, 'entradas', id), cambios)
export const borrar = (uid, id) => deleteDoc(ref(uid, 'entradas', id))

export async function migrar(uid) {
  const meta = ref(uid, 'meta', 'estado')
  const snap = await getDoc(meta)
  const dia = hoy()
  if (snap.exists() && snap.data().ultimaMigracion === dia) return
  const abiertas = await getDocs(query(col(uid, 'entradas'), where('estado', '==', 'abierta')))
  const lote = writeBatch(db)
  abiertas.forEach((d) => {
    const e = d.data()
    // Rescate: las tareas que la versión anterior mandó a "Algún día" vuelven a Hoy.
    if (e.lista === 'algun-dia') { lote.update(d.ref, { fecha: dia, lista: null, top3: false }); return }
    if (!e.fecha || e.fecha >= dia) return
    if (e.tipo === 'tarea' && e.enCurso) { lote.update(d.ref, { fecha: dia, top3: false }); return }
    if (e.tipo === 'tarea' && e.repite) { lote.update(d.ref, { fecha: dia, top3: false }); return }
    if (e.tipo === 'tarea') {
      lote.update(d.ref, { fecha: dia, migraciones: (e.migraciones || 0) + 1, top3: false })
    } else if (e.tipo === 'idea' && !e.rescatada && e.creadaDia && e.creadaDia < '2026-12-03') {
      // Las ideas de antes del cambio pasan un día por Hoy para alcanzar a llevarlas al cuaderno.
      lote.update(d.ref, { fecha: dia, rescatada: true })
    } else if (e.tipo === 'nota' || e.tipo === 'evento' || e.tipo === 'idea') {
      lote.update(d.ref, { estado: 'archivada' })
    }
  })
  lote.set(meta, { ultimaMigracion: dia }, { merge: true })
  await lote.commit()
}

export async function sembrarHabitos(uid) {
  const s = await getDocs(col(uid, 'habitos'))
  if (!s.empty) {
    // Cambio de nombre pedido el 10 de diciembre; la racha y el registro se conservan porque el id no cambia.
    const j = s.docs.find((d) => d.id === 'journaling')
    if (j && j.data().nombre === 'Escribir o journaling') await updateDoc(j.ref, { nombre: 'Meditar o journaling' })
    return
  }
  await setDoc(ref(uid, 'habitos', 'ejercicio'), { nombre: 'Ejercicio o caminar', orden: 1 })
  await setDoc(ref(uid, 'habitos', 'journaling'), { nombre: 'Meditar o journaling', orden: 2 })
}
