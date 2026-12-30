import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import opentype from 'opentype.js'
import { expect, test } from 'vitest'
import { armar } from '../src/extensiones/portallaves/produccion.js'
import portallaves from '../src/extensiones/portallaves/index.js'
import { enlaceWhatsapp, mensajePedido, precioCorto, slug } from '../src/lib/formato.js'

test('mensaje y enlace de WhatsApp', () => {
  const m = mensajePedido({ numero: 7, producto: 'Portallaves', variante: '1 puesto', color: 'Crema', detalle: 'Puesto 1: Golden, «Ñoño & Co»', cantidad: 2, total: null, cliente: 'Ana', nota: '' })
  expect(m).toBe('Hola, soy Ana. Hice el pedido N.º 7 en la tienda D&D:\n\n*2 × Portallaves* (1 puesto)\nColor: Crema\nPuesto 1: Golden, «Ñoño & Co»\nTotal: por confirmar')
  expect(new URL(enlaceWhatsapp('300 123 4567', m)).searchParams.get('text')).toBe(m)
  expect(enlaceWhatsapp('300 123 4567', '')).toContain('wa.me/573001234567')
})

test('precios y direcciones', () => {
  expect(slug('  Separador Pokémon ¡Ñandú! ')).toBe('separador-pokemon-nandu')
  expect(precioCorto({ precio: null, variantes: [] })).toBe('Consultar precio')
  expect(precioCorto({ precio: null, variantes: [{ precio: 30000 }, { precio: 20000 }] })).toMatch(/^Desde .*20\.000/)
})

test('el portallaves describe el pedido', () => {
  const o = { maxPuestos: 3, nombres: true }, c = { ...portallaves.inicial(o), nombres: ['Luna ', '', 'x'] }
  expect(portallaves.describe(c, o)).toEqual({ variante: '2', detalle: 'Puesto 1: Golden, «Luna»\nPuesto 2: Salchicha, sin nombre' })
})

test('ningún modelo de impresión está en el repositorio', () => {
  const busca = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (['node_modules', '.git', 'dist'].includes(f.name) ? [] : f.isDirectory() ? busca(`${d}/${f.name}`) : [`${d}/${f.name}`]))
  expect(busca('.').filter((f) => /\.(stl|3mf|step|obj)$|produccion.*\.json$/i.test(f))).toEqual([])
})

// Necesita el archivo privado: PRODUCCION=/ruta/portallaves-produccion.json npm test
const privado = process.env.PRODUCCION
test.skipIf(!privado || !existsSync(privado))('crea los archivos de impresión', () => {
  const D = JSON.parse(readFileSync(privado, 'utf8')), F = ['latin', 'latin-ext'].map((n) => { const b = readFileSync(`public/ext/portallaves/poppins-${n}-700-normal.woff`); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) })
  const color = { nombre: 'Rojo & negro', hex: '#aa0000' }
  for (const n of [1, 2, 3]) {
    const a = armar(D, F, { puestos: n, razas: ['shih_tzu', 'labrador', 'golden'], nombres: ['Ñoño', '', 'María José'] }, color)
    expect(Object.keys(a)[0]).toMatch(/^cama-1-cuerpo-rojo-negro/)
    for (const z of Object.values(a)) {
      const xml = new TextDecoder().decode(unzipSync(z)['3D/3dmodel.model'])
      expect(xml).not.toMatch(/NaN|undefined/); expect(xml).toMatch(/<item objectid="2"\/>/)
    }
  }
  expect(() => armar(D, F, { puestos: 1, razas: ['constructor'], nombres: [''] }, color)).toThrow()
})
