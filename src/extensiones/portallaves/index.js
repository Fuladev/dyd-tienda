import { lazy } from 'react'
import { RAZAS } from './razas.js'

export default {
  id: 'portallaves',
  nombre: 'Portallaves de perritos en 3D',
  descripcion: 'De 1 a 3 puestos, con la raza y el nombre de cada uno. Crea los archivos de impresión con cada pedido.',
  opciones: [
    { clave: 'maxPuestos', etiqueta: 'Máximo de puestos', tipo: 'numero', defecto: 3, min: 1, max: 3 },
    { clave: 'nombres', etiqueta: 'Permitir nombres', tipo: 'si', defecto: true },
  ],
  inicial: (o) => ({ puestos: Math.min(2, o.maxPuestos), razas: ['golden', 'salchicha', 'pomerania'], nombres: ['', '', ''] }),
  // La variante es la opción del producto que define el precio: aquí, el número de puestos
  describe: (c, o) => ({
    variante: String(c.puestos),
    detalle: Array.from({ length: c.puestos }, (_, i) => `Puesto ${i + 1}: ${RAZAS[c.razas[i]]}${o.nombres && c.nombres[i].trim() ? `, «${c.nombres[i].trim()}»` : ', sin nombre'}`).join('\n'),
  }),
  Vista: lazy(() => import('./Vista.jsx')),
  archivos: [{ clave: 'portallaves-produccion.json', nombre: 'Modelos del portallaves' }],
  producir: async (datos, leer) => (await import('./produccion.js')).producir(datos, leer),
}
