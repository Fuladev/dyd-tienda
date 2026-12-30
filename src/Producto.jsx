import { useEffect, useMemo, useState } from 'react'
import { BLOQUES } from './bloques/index.jsx'
import { conDefecto, EXTENSIONES } from './extensiones/index.js'
import { crearPedido } from './lib/api.js'
import { dinero, enlaceWhatsapp, mensajePedido, precioCorto, precioDe } from './lib/formato.js'
import { Colores, Foto } from './piezas.jsx'

export default function Producto({ p, t }) {
  const colores = t.colores.filter((c) => c.disponible && p.colores.includes(c.id))
  const bloque = p.bloques.find((b) => b.tipo === 'personalizador' && EXTENSIONES[b.extension])
  const ext = bloque && EXTENSIONES[bloque.extension]
  const opciones = useMemo(() => ext && conDefecto(ext, bloque.opciones), [ext, bloque])
  const [config, setConfig] = useState(() => (ext ? ext.inicial(opciones) : null))
  const [errorExt, setErrorExt] = useState(null)
  const [colorId, setColor] = useState(colores[0]?.id ?? null)
  const [elegida, setElegida] = useState(p.variantes[0]?.id ?? null)
  const [cantidad, setCantidad] = useState(1)
  const [datos, setDatos] = useState({ cliente: '', telefono: '', nota: '' })
  const [estado, setEstado] = useState({ paso: 'editar', error: '' })
  useEffect(() => { document.title = `${p.nombre} · D&D` }, [p.nombre])

  const color = colores.find((c) => c.id === colorId) || null
  const dicho = ext ? ext.describe(config, opciones) : {}
  const variante = dicho.variante ?? elegida
  const nombreVariante = p.variantes.find((v) => v.id === variante)?.nombre
  const precio = precioDe(p, variante), total = precio === null ? null : precio * cantidad
  const w = t.ajustes.whatsapp
  const pedido = { config, setConfig, setError: setErrorExt, color, nombre: p.nombre }
  const agotado = p.colores.length > 0 && !colores.length
  const tieneGaleria = p.bloques.some((b) => b.tipo === 'galeria' && b.fotos.length)

  const pedir = async (e) => {
    e.preventDefault()
    const error = errorExt || dicho.error
    if (error) return setEstado({ paso: 'editar', error })
    // La pestaña se abre con el clic; si esperara al pedido, el navegador la bloquearía
    const v = window.open('', '_blank'); if (v) v.opener = null
    setEstado({ paso: 'enviando', error: '' })
    try {
      const r = await crearPedido({ slug: p.slug, cantidad, variante, color: colorId, config, detalle: dicho.detalle || '', ...datos })
      const url = enlaceWhatsapp(w, mensajePedido({ numero: r.numero, total: r.total, producto: p.nombre, variante: nombreVariante, color: color?.nombre, detalle: dicho.detalle, cantidad, cliente: datos.cliente.trim(), nota: datos.nota.trim() }))
      if (v) v.location.replace(url)
      setEstado({ paso: 'listo', numero: r.numero, url })
    } catch (x) { v?.close(); setEstado({ paso: 'editar', error: x.message }) }
  }
  const campo = (k) => ({ value: datos[k], onChange: (e) => setDatos({ ...datos, [k]: e.target.value }) })

  return (
    <article className="producto">
      <header className={ext || tieneGaleria ? 'titulo' : 'titulo con-foto'}>
        {!ext && !tieneGaleria && <Foto src={p.portada} alt={p.nombre} />}
        <div><h1>{p.nombre}</h1>{p.resumen && <p>{p.resumen}</p>}<strong>{precioCorto(p)}</strong></div>
      </header>
      {colores.length > 0 && <Colores lista={colores} valor={colorId} onChange={setColor} />}
      {p.bloques.map((b) => { const B = BLOQUES[b.tipo]; return B ? <B.Vista key={b.id} b={b} pedido={pedido} /> : null })}

      <section className="pedir" id="pedir">
        {estado.paso === 'listo' ? (
          <div role="status"><h2>Recibimos tu pedido N.º {estado.numero}</h2><p>Envía el mensaje de WhatsApp para confirmarlo con nosotros.</p>
            <a className="btn whatsapp" href={estado.url} target="_blank" rel="noopener">Abrir WhatsApp</a> <button className="btn borde" onClick={() => setEstado({ paso: 'editar', error: '' })}>Hacer otro pedido</button></div>
        ) : (
          <form onSubmit={pedir}>
            <div className="resumen"><h2>Tu pedido</h2>
              <p><b>{p.nombre}</b>{nombreVariante && `, ${nombreVariante}`}{color && <><br />Color: {color.nombre}</>}</p>
              {dicho.detalle && <p className="detalle">{dicho.detalle}</p>}
              <p className="total">{dinero(total)}</p>
            </div>
            <div className="datos">
              {!dicho.variante && p.variantes.length > 0 && <label className="campo">Opción<select value={elegida} onChange={(e) => setElegida(e.target.value)}>{p.variantes.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.precio === null || x.precio === '' ? '' : ` · ${dinero(x.precio)}`}</option>)}</select></label>}
              <label className="campo">Cantidad<input type="number" min={1} max={100} required value={cantidad} onChange={(e) => setCantidad(Math.max(1, Math.min(100, Math.round(+e.target.value) || 1)))} /></label>
              <label className="campo">Tu nombre<input required minLength={2} maxLength={80} autoComplete="name" {...campo('cliente')} /></label>
              <label className="campo">Tu WhatsApp<input required type="tel" autoComplete="tel" placeholder="300 123 4567" {...campo('telefono')} /></label>
              <label className="campo todo">Nota (opcional)<textarea rows={2} maxLength={500} {...campo('nota')} /></label>
              <div className="todo">
                <button className="btn whatsapp" disabled={estado.paso === 'enviando' || !w || agotado}>{estado.paso === 'enviando' ? 'Guardando tu pedido…' : 'Pedir por WhatsApp'}</button>
                {!w && <p className="nota">Todavía no estamos recibiendo pedidos por aquí. Vuelve pronto.</p>}
                {agotado && <p className="nota">Por ahora no tenemos colores disponibles para este producto.</p>}
                {estado.error && <p className="error" role="alert">{estado.error}</p>}
                <p className="nota">Usamos tu nombre y tu teléfono solo para atender este pedido.</p>
              </div>
            </div>
          </form>
        )}
      </section>
    </article>
  )
}
