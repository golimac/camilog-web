// Marca con «hay-mas» las tarjetas que tienen contenido oculto por abajo, para desvanecer su borde.
export function vigilarDesliza() {
  const marcar = (el) => el.classList.toggle('hay-mas', el.scrollHeight - el.clientHeight - el.scrollTop > 6)
  const ro = new ResizeObserver((es) => es.forEach((e) => marcar(e.target)))
  const vistos = new WeakSet()
  const enganchar = () => document.querySelectorAll('.desliza').forEach((el) => {
    marcar(el)
    if (vistos.has(el)) return
    vistos.add(el); ro.observe(el); el.addEventListener('scroll', () => marcar(el), { passive: true })
  })
  const mo = new MutationObserver(enganchar)
  mo.observe(document.body, { childList: true, subtree: true })
  enganchar()
}
