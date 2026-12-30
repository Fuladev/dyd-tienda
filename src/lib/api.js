import { SEMILLA } from '../semilla.js'
import { supabase } from './supabase.js'

const FALTA_TABLA = ['PGRST205', '42P01']
const ok = ({ data, error }) => {
  if (error) throw Object.assign(new Error(error.code === 'P0001' ? error.message : 'No se pudo conectar. Revisa tu internet e intenta de nuevo.'), { code: error.code, detalle: error.message })
  return data
}

export async function cargarTienda() {
  try {
    const [productos, colores, ajustes] = await Promise.all([
      supabase.from('tienda_productos').select('*').eq('publicado', true).order('orden').order('creado'),
      supabase.from('tienda_colores').select('*').order('orden'),
      supabase.from('tienda_ajustes').select('*').single(),
    ])
    return { productos: ok(productos), colores: ok(colores), ajustes: ok(ajustes) }
  } catch (e) {
    if (FALTA_TABLA.includes(e.code)) return { ...SEMILLA, provisional: true }
    throw e
  }
}

export const crearPedido = async (p) =>
  ok(await supabase.rpc('tienda_crear_pedido', {
    p_slug: p.slug, p_cantidad: p.cantidad, p_variante: p.variante, p_color: p.color, p_config: p.config,
    p_detalle: p.detalle, p_cliente: p.cliente, p_telefono: p.telefono, p_nota: p.nota,
  }))

// ---- Admin. La base de datos rechaza todo esto si la cuenta no tiene permiso.
const admin = ({ data, error }) => {
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data
}

export async function soyAdmin(userId) {
  const r = await supabase.from('tienda_admins').select('user_id').eq('user_id', userId).maybeSingle()
  if (r.error && FALTA_TABLA.includes(r.error.code)) return 'sin-tablas'
  return !!admin(r)
}

export async function cargarAdmin() {
  const [productos, colores, ajustes, enlaces, app] = await Promise.all([
    supabase.from('tienda_productos').select('*').order('orden').order('creado'),
    supabase.from('tienda_colores').select('*').order('orden'),
    supabase.from('tienda_ajustes').select('*').single(),
    supabase.from('tienda_enlaces').select('*'),
    supabase.from('products').select('id,name,price,image').order('name'),
  ])
  return { productos: admin(productos), colores: admin(colores), ajustes: admin(ajustes), enlaces: Object.fromEntries(admin(enlaces).map((e) => [e.producto_id, e.producto_app])), app: admin(app) }
}

export async function guardarProducto({ creado, actualizado, ...p }, productoApp) {
  const fila = { ...p, actualizado: new Date().toISOString() }
  const g = admin(await supabase.from('tienda_productos').upsert(fila).select().single())
  if (productoApp) admin(await supabase.from('tienda_enlaces').upsert({ producto_id: g.id, producto_app: productoApp }))
  else admin(await supabase.from('tienda_enlaces').delete().eq('producto_id', g.id))
  return g
}
export const borrar = async (tabla, id) => admin(await supabase.from(tabla).delete().eq('id', id))
export const guardarColor = async (c) => admin(await supabase.from('tienda_colores').upsert(c).select().single())
export const guardarAjustes = async (a) => admin(await supabase.from('tienda_ajustes').update(a).eq('id', 1).select().single())

export const cargarPedidos = async () => admin(await supabase.from('tienda_pedidos').select('*').order('creado', { ascending: false }).limit(300))
export const cambiarPedido = async (id, cambios) => admin(await supabase.from('tienda_pedidos').update(cambios).eq('id', id).select().single())

// Pasa el pedido a la app D-D3DPrint, donde se factura y se descuenta el stock
export async function pasarAApp(pedido, enlaces) {
  const o = admin(await supabase.from('orders').insert({
    client: pedido.cliente, phone: pedido.telefono, status: 'pendiente', note: [`Pedido web N.º ${pedido.numero}`, pedido.items[0].detalle, pedido.nota].filter(Boolean).join('\n'),
    items: pedido.items.map((i) => ({ productId: enlaces[i.producto] || null, name: [i.nombre, i.varianteNombre, i.color?.nombre].filter(Boolean).join(' · '), qty: i.cantidad, price: Number(i.precio) || 0 })),
  }).select('id,number').single())
  try {
    return { pedido: await cambiarPedido(pedido.id, { estado: 'aceptado', pedido_app: o.id, items: pedido.items, total: pedido.total }), numero: o.number }
  } catch {
    throw new Error(`Quedó en D-D3DPrint como pedido #${o.number}, pero aquí no se pudo marcar como aceptado. No lo pases otra vez.`)
  }
}

export async function subirFoto(archivo) {
  const url = URL.createObjectURL(archivo), img = new Image()
  await new Promise((r, x) => { img.onload = r; img.onerror = () => x(new Error('No se pudo leer esa imagen.')); img.src = url })
  const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86)), nombre = `${crypto.randomUUID()}.jpg`
  admin(await supabase.storage.from('tienda-fotos').upload(nombre, blob, { contentType: 'image/jpeg' }))
  return supabase.storage.from('tienda-fotos').getPublicUrl(nombre).data.publicUrl
}

export const listarModelos = async () => admin(await supabase.storage.from('tienda-modelos').list('', { limit: 100 }))
export const subirModelo = async (clave, archivo) => admin(await supabase.storage.from('tienda-modelos').upload(clave, archivo, { upsert: true, contentType: 'application/octet-stream' }))
export async function leerModelo(clave) {
  const { data, error } = await supabase.storage.from('tienda-modelos').download(clave)
  if (error) throw new Error('Falta el archivo de producción. Súbelo en la pestaña Archivos.')
  return data
}
