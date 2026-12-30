import { useCallback, useEffect, useState } from 'react'
import { BLOQUES, Filas } from '../bloques/index.jsx'
import { conDefecto, EXTENSIONES } from '../extensiones/index.js'
import * as api from '../lib/api.js'
import { dinero, enlaceWhatsapp, fecha, precioCorto, slug } from '../lib/formato.js'
import { supabase } from '../lib/supabase.js'
import { Foto, Logo, SubirFoto } from '../piezas.jsx'

const SECCIONES = [['pedidos', 'Pedidos'], ['productos', 'Productos'], ['colores', 'Colores'], ['archivos', 'Archivos'], ['ajustes', 'Ajustes']]

export default function Admin({ seccion = 'pedidos', id }) {
  const [sesion, setSesion] = useState(undefined)
  const [permiso, setPermiso] = useState(null)
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const uid = sesion?.user.id

  useEffect(() => {
    document.title = 'Admin · D&D'
    supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s)); return () => data.subscription.unsubscribe()
  }, [])
  const carga = useCallback(async () => { setError(''); try { setD(await api.cargarAdmin()) } catch (e) { setError(e.message) } }, [])
  useEffect(() => {
    setPermiso(null); setD(null); if (!uid) return
    api.soyAdmin(uid).then((p) => { setPermiso(p); if (p === true) carga() }, (e) => setError(e.message))
  }, [uid, carga])

  const salir = <button className="btn chico" onClick={() => supabase.auth.signOut()}>Salir</button>
  if (sesion === undefined) return <p className="vacio">Cargando…</p>
  if (!sesion) return <Entrar />
  if (permiso === false) return <div className="vacio"><h1>Esta cuenta no tiene acceso</h1><p>{sesion.user.email} no está autorizada para administrar la tienda.</p>{salir}</div>
  if (permiso === 'sin-tablas') return <div className="vacio"><h1>Falta preparar la base de datos</h1><p>Las tablas de la tienda todavía no existen.</p>{salir}</div>
  const Seccion = { pedidos: Pedidos, productos: Productos, colores: ColoresAdmin, archivos: Archivos, ajustes: Ajustes }[seccion] || Pedidos
  return (
    <div className="admin">
      <header className="cabeza"><a href="#/" aria-label="Ver la tienda"><Logo /></a>
        <nav>{SECCIONES.map(([k, t]) => <a key={k} href={`#/admin/${k}`} aria-current={seccion === k ? 'page' : undefined}>{t}</a>)}</nav>{salir}</header>
      <main>{error ? <div className="vacio"><p>{error}</p><button className="btn" onClick={carga}>Reintentar</button></div> : d ? <Seccion d={d} carga={carga} id={id} /> : <p className="vacio">Cargando…</p>}</main>
    </div>
  )
}

function Entrar() {
  const [f, setF] = useState({ email: '', password: '' }), [e, setE] = useState(''), [va, setVa] = useState(false)
  const entrar = async (ev) => {
    ev.preventDefault(); setVa(true); setE('')
    const { error } = await supabase.auth.signInWithPassword(f); setVa(false)
    if (error) setE(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message)
  }
  return (
    <form className="entrar" onSubmit={entrar}><Logo alto={70} /><h1>Admin de la tienda</h1><p className="nota">Usa la misma cuenta de tu app D-D3DPrint.</p>
      <label className="campo">Correo<input type="email" required autoComplete="email" value={f.email} onChange={(x) => setF({ ...f, email: x.target.value })} /></label>
      <label className="campo">Contraseña<input type="password" required autoComplete="current-password" value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} /></label>
      {e && <p className="error" role="alert">{e}</p>}<button className="btn" disabled={va}>{va ? 'Entrando…' : 'Entrar'}</button><a href="#/">Volver a la tienda</a></form>
  )
}

// ---------- Pedidos
const ESTADOS = { nuevo: 'Nuevo', aceptado: 'Aceptado', entregado: 'Entregado', cancelado: 'Cancelado' }
const bajar = (datos, nombre) => { const u = URL.createObjectURL(new Blob([datos])), a = document.createElement('a'); a.href = u; a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000) }

function Pedidos({ d }) {
  const [l, setL] = useState(null), [filtro, setFiltro] = useState('nuevo'), [error, setError] = useState('')
  const carga = useCallback(() => api.cargarPedidos().then((x) => { setL(x); setError('') }, (e) => setError(e.message)), [])
  useEffect(() => { carga(); const t = setInterval(carga, 60000); window.addEventListener('focus', carga); return () => { clearInterval(t); window.removeEventListener('focus', carga) } }, [carga])
  if (error && !l) return <p className="vacio">{error}</p>
  if (!l) return <p className="vacio">Cargando los pedidos…</p>
  const ver = l.filter((p) => filtro === 'todos' || p.estado === filtro)
  return (
    <>
      <div className="barra"><h1>Pedidos</h1><button className="btn chico" onClick={carga}>Actualizar</button></div>
      <div className="fichas filtro" role="group" aria-label="Filtrar pedidos">{[['nuevo', 'Nuevos'], ['aceptado', 'Aceptados'], ['entregado', 'Entregados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']].map(([k, t]) => <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{t} {l.filter((p) => k === 'todos' || p.estado === k).length}</button>)}</div>
      {!ver.length && <p className="vacio">No hay pedidos en esta lista.</p>}
      {ver.map((p) => <Pedido key={p.id} p={p} d={d} set={(x) => setL((a) => a.map((q) => (q.id === x.id ? x : q)))} quita={() => setL((a) => a.filter((q) => q.id !== p.id))} />)}
    </>
  )
}

function Pedido({ p, d, set, quita }) {
  const i = p.items[0], prod = d.productos.find((x) => x.id === i.producto)
  const bloque = prod?.bloques.find((b) => b.tipo === 'personalizador'), ext = bloque && EXTENSIONES[bloque.extension]
  const [m, setM] = useState(''), [va, setVa] = useState(false), [precio, setPrecio] = useState(i.precio ?? '')
  const hacer = async (texto, f) => { setVa(true); setM(texto); try { setM((await f()) || '') } catch (e) { setM(e.message) } setVa(false) }
  const cambiar = (c) => hacer('Guardando…', async () => { set(await api.cambiarPedido(p.id, c)) })
  const conPrecio = () => { const n = Number(precio); if (precio === '' || !(n >= 0)) throw new Error('Escribe el precio por unidad.'); return { ...p, total: n * i.cantidad, items: [{ ...i, precio: n }] } }
  return (
    <article className={`pedido ${p.estado}`}>
      <div className="barra"><h2>N.º {p.numero} · {p.cliente}</h2><span className="estado">{ESTADOS[p.estado]}</span></div>
      <p className="nota">{fecha(p.creado)} · {p.telefono}</p>
      <p><b>{i.cantidad} × {i.nombre}</b>{i.varianteNombre && `, ${i.varianteNombre}`}{i.color && <> · <i className="punto" style={{ background: i.color.hex }} /> {i.color.nombre}</>}</p>
      {i.detalle && <p className="detalle">{i.detalle}</p>}{p.nota && <p className="detalle">Nota: {p.nota}</p>}
      <p className="total">{dinero(p.total)}</p>
      <div className="acciones">
        {ext?.producir && <button className="btn" disabled={va} onClick={() => hacer('Creando los archivos…', async () => {
          const r = await ext.producir({ config: i.config, opciones: conDefecto(ext, bloque.opciones), color: i.color || { nombre: 'principal', hex: '#7fa598' } }, api.leerModelo)
          bajar(r.datos, `pedido-${p.numero}-${slug(p.cliente)}.${r.extension}`); return `Archivos listos${i.cantidad > 1 ? `. Son para 1 unidad: imprímelos ${i.cantidad} veces.` : '.'}`
        })}>Descargar archivos</button>}
        <a className="btn borde" href={enlaceWhatsapp(p.telefono, `Hola ${p.cliente}, te escribimos de D&D por tu pedido N.º ${p.numero}.`)} target="_blank" rel="noopener">Escribir por WhatsApp</a>
        {p.estado === 'nuevo' && !p.pedido_app && <>
          {i.precio === null && <input className="precio" type="number" min={0} aria-label="Precio por unidad" placeholder="Precio por unidad" value={precio} onChange={(e) => setPrecio(e.target.value)} />}
          <button className="btn borde" disabled={va} onClick={() => hacer('Pasando el pedido…', async () => { const r = await api.pasarAApp(conPrecio(), d.enlaces); set(r.pedido); return `Quedó en D-D3DPrint como pedido #${r.numero}.` })}>Aceptar y pasar a D-D3DPrint</button></>}
        <label className="campo-linea">Estado <select disabled={va} value={p.estado} onChange={(e) => cambiar({ estado: e.target.value })}>{Object.entries(ESTADOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        {p.estado === 'cancelado' && <button className="btn chico" disabled={va} onClick={() => confirm(`¿Borrar el pedido N.º ${p.numero}? No se puede recuperar.`) && hacer('Borrando…', async () => { await api.borrar('tienda_pedidos', p.id); quita() })}>Borrar</button>}
      </div>
      {m && <p className="nota" role="status">{m}</p>}
    </article>
  )
}

// ---------- Productos
const NUEVO = { slug: '', nombre: '', resumen: '', precio: null, variantes: [], portada: null, colores: [], bloques: [], publicado: false, orden: 0 }

function Productos({ d, carga, id }) {
  const [error, setError] = useState('')
  if (id) {
    const p = id === 'nuevo' ? { ...NUEVO, colores: d.colores.map((c) => c.id), orden: d.productos.length } : d.productos.find((x) => x.id === id)
    return p ? <Editor key={id} inicial={p} d={d} carga={carga} /> : <p className="vacio">Ese producto ya no existe.</p>
  }
  const publica = async (p) => { try { await api.guardarProducto({ ...p, publicado: !p.publicado }, d.enlaces[p.id]); await carga() } catch (e) { setError(e.message) } }
  return (
    <>
      <div className="barra"><h1>Productos</h1><a className="btn" href="#/admin/productos/nuevo">Nuevo producto</a></div>
      <Importar d={d} carga={carga} />
      {error && <p className="error">{error}</p>}
      <ul className="lista">{d.productos.map((p) => (
        <li key={p.id}><Foto src={p.portada} alt="" /><a href={`#/admin/productos/${p.id}`}><b>{p.nombre}</b><small>{precioCorto(p)} · {p.bloques.length} {p.bloques.length === 1 ? 'bloque' : 'bloques'}</small></a>
          <label className="si"><input type="checkbox" checked={p.publicado} onChange={() => publica(p)} /> Publicado</label></li>
      ))}</ul>
      {!d.productos.length && <p className="vacio">Todavía no hay productos en la tienda.</p>}
    </>
  )
}

function Importar({ d, carga }) {
  const [sel, setSel] = useState([]), [m, setM] = useState(''), [va, setVa] = useState(false)
  const usados = new Set(Object.values(d.enlaces)), libres = d.app.filter((p) => !usados.has(p.id))
  if (!libres.length) return null
  const traer = async () => {
    setVa(true); const slugs = new Set(d.productos.map((p) => p.slug)); let n = 0
    try {
      for (const p of libres.filter((x) => sel.includes(x.id))) {
        setM(`Trayendo ${p.name}…`)
        const base = slug(p.name) || 'producto'; let s = base; for (let k = 2; slugs.has(s); k++) s = `${base}-${k}`; slugs.add(s)
        const portada = p.image ? await api.subirFoto(await (await fetch(p.image)).blob()).catch(() => null) : null
        await api.guardarProducto({ ...NUEVO, slug: s, nombre: p.name.slice(0, 80), precio: Number(p.price) || null, portada, colores: d.colores.map((c) => c.id), orden: d.productos.length + n }, p.id); n++
      }
      setM(''); setSel([])
    } catch (e) { setM(`Se trajeron ${n}. ${e.message}`) }
    setVa(false); carga()
  }
  return (
    <details className="panel"><summary>Traer productos de D-D3DPrint ({libres.length})</summary>
      <p className="nota">Llegan sin publicar, para que revises fotos y colores antes de mostrarlos.</p>
      <div className="importar">{libres.map((p) => <label className="si" key={p.id}><input type="checkbox" checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /> {p.name} <small>{dinero(Number(p.price) || null)}</small></label>)}</div>
      <button className="btn" disabled={!sel.length || va} onClick={traer}>Traer {sel.length || ''}</button> <span role="status">{m}</span></details>
  )
}

function Editor({ inicial, d, carga }) {
  const [p, setP] = useState(inicial), [enlace, setEnlace] = useState(d.enlaces[inicial.id] || ''), [m, setM] = useState(''), [va, setVa] = useState(false)
  const set = (c) => { setP((a) => ({ ...a, ...c })); setM('') }
  const pon = (i, c) => setP((a) => ({ ...a, bloques: a.bloques.map((b, k) => (k === i ? { ...b, ...(typeof c === 'function' ? c(b) : c) } : b)) }))
  const mover = (i, j) => { const l = [...p.bloques]; [l[i], l[j]] = [l[j], l[i]]; set({ bloques: l }) }
  const guardar = async (e) => {
    e.preventDefault(); setVa(true); setM('Guardando…')
    try {
      const g = await api.guardarProducto({ ...p, slug: p.slug || slug(p.nombre), variantes: p.variantes.filter((v) => v.nombre.trim()) }, enlace)
      await carga(); setP(g); setM('Guardado.'); if (!p.id) window.location.hash = `/admin/productos/${g.id}`
    } catch (x) { setM(x.code === '23505' ? 'Ya hay un producto con esa dirección. Cámbiala.' : x.message) }
    setVa(false)
  }
  const unico = p.bloques.some((b) => b.tipo === 'personalizador')
  return (
    <form className="editor" onSubmit={guardar}>
      <div className="barra"><h1>{p.id ? p.nombre : 'Nuevo producto'}</h1><a href="#/admin/productos">Volver a productos</a></div>
      <section className="panel dos">
        <label className="campo">Nombre<input required maxLength={80} value={p.nombre} onChange={(e) => set({ nombre: e.target.value })} /></label>
        <label className="campo">Dirección de la página<input value={p.slug} placeholder={slug(p.nombre)} onChange={(e) => set({ slug: e.target.value })} onBlur={(e) => set({ slug: slug(e.target.value) })} /></label>
        <label className="campo todo">Resumen<input value={p.resumen} onChange={(e) => set({ resumen: e.target.value })} /></label>
        <div><p className="rotulo">Foto principal</p>{p.portada && <div className="mini"><Foto src={p.portada} alt="" /></div>}<SubirFoto texto={p.portada ? 'Cambiar foto' : 'Subir foto'} onLista={([u]) => set({ portada: u })} /></div>
        <label className="campo">Producto en D-D3DPrint<select value={enlace} onChange={(e) => setEnlace(e.target.value)}><option value="">Sin enlazar</option>{d.app.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><small>Si lo enlazas, los pedidos aceptados descuentan su stock al entregarse.</small></label>
      </section>
      <section className="panel"><h2>Precio y opciones</h2>
        {!p.variantes.length && <label className="campo">Precio<input type="number" min={0} value={p.precio ?? ''} placeholder="Vacío: consultar precio" onChange={(e) => set({ precio: e.target.value === '' ? null : +e.target.value })} /></label>}
        <p className="nota">Agrega opciones si el precio cambia, por ejemplo por tamaño. El portallaves usa las opciones 1, 2 y 3 como número de puestos.</p>
        <Filas filas={p.variantes} claves={[['nombre', 'Opción'], ['precio', 'Precio', 'number']]} pon={(variantes) => set({ variantes })} nueva={(l) => { let k = l.length + 1; while (l.some((v) => v.id === String(k))) k++; return { id: String(k), nombre: '', precio: null } }} />
      </section>
      <section className="panel"><h2>Colores en que se puede imprimir</h2>
        <div className="importar">{d.colores.map((c) => <label className="si" key={c.id}><input type="checkbox" checked={p.colores.includes(c.id)} onChange={(e) => set({ colores: e.target.checked ? [...p.colores, c.id] : p.colores.filter((x) => x !== c.id) })} /> <i className="punto" style={{ background: c.hex }} /> {c.nombre}{!c.disponible && ' (agotado)'}</label>)}</div></section>
      <section className="panel"><h2>Bloques de la página</h2>
        {p.bloques.map((b, i) => { const B = BLOQUES[b.tipo]; return (
          <div className="ed-bloque" key={b.id}><div className="barra"><h3>{B?.nombre || b.tipo}</h3><span>
            <button type="button" className="btn chico" aria-label="Subir bloque" disabled={!i} onClick={() => mover(i, i - 1)}>↑</button> <button type="button" className="btn chico" aria-label="Bajar bloque" disabled={i === p.bloques.length - 1} onClick={() => mover(i, i + 1)}>↓</button> <button type="button" className="btn chico" onClick={() => set({ bloques: p.bloques.filter((_, k) => k !== i) })}>Quitar</button></span></div>
            {B && <B.Editor b={b} set={(c) => { pon(i, c); setM('') }} colores={d.colores} />}</div>) })}
        <div className="acciones">{Object.entries(BLOQUES).filter(([k]) => k !== 'personalizador' || !unico).map(([k, b]) => <button type="button" className="btn chico" key={k} onClick={() => set({ bloques: [...p.bloques, { id: crypto.randomUUID(), tipo: k, ...b.nuevo() }] })}>+ {b.nombre}</button>)}</div>
      </section>
      <div className="guardar"><label className="si"><input type="checkbox" checked={p.publicado} onChange={(e) => set({ publicado: e.target.checked })} /> Publicado en la tienda</label>
        <button className="btn" disabled={va}>Guardar</button>{p.id && p.publicado && <a href={`#/producto/${p.slug}`} target="_blank">Ver en la tienda</a>}
        {p.id && <button type="button" className="btn chico" onClick={async () => { if (confirm(`¿Borrar «${p.nombre}» de la tienda? En D-D3DPrint no cambia nada.`)) try { await api.borrar('tienda_productos', p.id); await carga(); window.location.hash = '/admin/productos' } catch (e) { setM(e.message) } }}>Borrar</button>}<span role="status">{m}</span></div>
    </form>
  )
}

// ---------- Colores, archivos y ajustes
function ColoresAdmin({ d, carga }) {
  const [n, setN] = useState({ nombre: '', hex: '#630000' }), [error, setError] = useState('')
  const hacer = async (f) => { setError(''); try { await f(); await carga() } catch (e) { setError(e.message) } }
  return (
    <><h1>Colores</h1><p className="nota">Desmarca los que se te acaben: desaparecen de la tienda hasta que los vuelvas a marcar.</p>
      <ul className="lista">{d.colores.map((c) => <li key={c.id}>
        <input type="color" aria-label={`Color de ${c.nombre}`} defaultValue={c.hex} onBlur={(e) => e.target.value !== c.hex && hacer(() => api.guardarColor({ ...c, hex: e.target.value }))} />
        <input aria-label="Nombre del color" defaultValue={c.nombre} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.nombre) hacer(() => api.guardarColor({ ...c, nombre: v })) }} />
        <label className="si"><input type="checkbox" checked={c.disponible} onChange={() => hacer(() => api.guardarColor({ ...c, disponible: !c.disponible }))} /> Disponible</label>
        <button className="btn chico" onClick={() => confirm(`¿Borrar el color ${c.nombre}?`) && hacer(() => api.borrar('tienda_colores', c.id))}>Borrar</button></li>)}</ul>
      <form className="panel acciones" onSubmit={(e) => { e.preventDefault(); hacer(async () => { await api.guardarColor({ ...n, orden: d.colores.length + 1 }); setN({ ...n, nombre: '' }) }) }}>
        <input type="color" aria-label="Color nuevo" value={n.hex} onChange={(e) => setN({ ...n, hex: e.target.value })} /><input required aria-label="Nombre del color nuevo" placeholder="Nombre del color" value={n.nombre} onChange={(e) => setN({ ...n, nombre: e.target.value })} /><button className="btn">Agregar color</button></form>
      {error && <p className="error" role="alert">{error}</p>}</>
  )
}

function Archivos() {
  const [hay, setHay] = useState(null), [m, setM] = useState('')
  const carga = useCallback(() => api.listarModelos().then(setHay, (e) => setM(e.message)), [])
  useEffect(() => { carga() }, [carga])
  const usos = Object.values(EXTENSIONES).filter((e) => e.archivos)
  return (
    <><h1>Archivos de producción</h1><p className="nota">Son los modelos con los que se crean los archivos de cada pedido. Se guardan en un espacio privado: la tienda pública no puede abrirlos.</p>
      {usos.map((e) => <section className="panel" key={e.id}><h2>{e.nombre}</h2>{e.archivos.map((a) => { const f = hay?.find((x) => x.name === a.clave); return (
        <div className="barra" key={a.clave}><p><b>{a.nombre}</b><br /><small>{a.clave} · {hay ? (f ? `subido el ${fecha(f.updated_at)}` : 'falta subirlo') : 'revisando…'}</small></p>
          <label className="btn chico subir">{f ? 'Reemplazar' : 'Subir archivo'}<input type="file" accept=".json" onChange={async (ev) => { const x = ev.target.files[0]; ev.target.value = ''; if (!x) return
            if (x.name !== a.clave) return setM(`Elige el archivo ${a.clave}.`)
            setM('Subiendo…'); try { await api.subirModelo(a.clave, x); setM('Archivo subido.'); carga() } catch (er) { setM(er.message) } }} /></label></div>) })}</section>)}
      <p role="status">{m}</p></>
  )
}

function Ajustes({ d, carga }) {
  const [a, setA] = useState(d.ajustes), [m, setM] = useState('')
  const c = (k) => ({ value: a[k], onChange: (e) => { setA({ ...a, [k]: e.target.value }); setM('') } })
  return (
    <form className="panel" onSubmit={async (e) => { e.preventDefault(); try { await api.guardarAjustes({ whatsapp: a.whatsapp.trim(), titulo: a.titulo, intro: a.intro }); await carga(); setM('Guardado.') } catch (x) { setM(x.message) } }}>
      <h1>Ajustes de la tienda</h1>
      <label className="campo">WhatsApp que recibe los pedidos<input type="tel" placeholder="300 123 4567" {...c('whatsapp')} /><small>Mientras esté vacío, la tienda no recibe pedidos.</small></label>
      <label className="campo">Título del inicio<input required {...c('titulo')} /></label><label className="campo">Texto del inicio<input {...c('intro')} /></label>
      <button className="btn">Guardar</button> <span role="status">{m}</span></form>
  )
}
