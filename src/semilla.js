// Se muestra solo mientras la base de datos no tenga todavía las tablas de la tienda.
const colores = [['Verde salvia', '#7fa598'], ['Crema', '#f4e8d2'], ['Caramelo', '#cf8a45'], ['Chocolate', '#4a2f26'], ['Coral', '#e8705f']].map(([nombre, hex], i) => ({ id: `c${i}`, nombre, hex, disponible: true, orden: i }))

export const SEMILLA = {
  colores,
  ajustes: { whatsapp: '', titulo: 'Impresión 3D hecha a tu gusto', intro: 'Elige, personaliza y pide por WhatsApp.' },
  productos: [
    {
      id: 'semilla', slug: 'portallaves-perritos', nombre: 'Portallaves de perritos', resumen: 'Cuelga las llaves y tu perrito se asoma a saludarte.',
      precio: null, portada: 'fotos/portallaves.webp', publicado: true, orden: 0, colores: colores.map((c) => c.id),
      variantes: [1, 2, 3].map((n) => ({ id: String(n), nombre: n === 1 ? '1 puesto' : `${n} puestos`, precio: null })),
      bloques: [{ id: 'b1', tipo: 'personalizador', extension: 'portallaves', opciones: {} }],
    },
  ],
}
