const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
export const dinero = (n) => (n === null || n === undefined || n === '' ? 'Precio por confirmar' : cop.format(n))

export const precioDe = (producto, variante) =>
  producto.variantes.length ? producto.variantes.find((v) => v.id === variante)?.precio ?? null : producto.precio ?? null

export function precioCorto(p) {
  if (!p.variantes.length) return p.precio === null ? 'Consultar precio' : dinero(p.precio)
  const precios = p.variantes.map((v) => v.precio).filter((x) => x !== null && x !== '')
  if (!precios.length) return 'Consultar precio'
  return `${precios.length > 1 ? 'Desde ' : ''}${dinero(Math.min(...precios))}`
}

export const slug = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export function numeroWhatsapp(tel) {
  const d = String(tel || '').replace(/\D/g, '')
  // Los celulares de Colombia tienen 10 dígitos y empiezan por 3: falta el indicativo
  return d.length === 10 && d.startsWith('3') ? `57${d}` : d
}

export const enlaceWhatsapp = (tel, texto) => `https://wa.me/${numeroWhatsapp(tel)}?text=${encodeURIComponent(texto)}`

export function mensajePedido({ numero, producto, variante, color, detalle, cantidad, total, cliente, nota }) {
  return [
    `Hola, soy ${cliente}. Hice el pedido N.º ${numero} en la tienda D&D:`,
    '',
    `*${cantidad} × ${producto}*${variante ? ` (${variante})` : ''}`,
    color && `Color: ${color}`,
    detalle,
    nota && `Nota: ${nota}`,
    `Total: ${total === null ? 'por confirmar' : dinero(total)}`,
  ].filter((l) => l !== null && l !== undefined && l !== '' || l === '').filter((l, i) => l || i === 1).join('\n')
}

export const fecha = (f) => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
