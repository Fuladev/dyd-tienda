// Cada carpeta con un index.js es una extensión y aparece sola en el admin. Ver docs/EXTENSIONES.md
const modulos = import.meta.glob('./*/index.js', { eager: true, import: 'default' })

export const EXTENSIONES = Object.fromEntries(Object.values(modulos).map((e) => [e.id, e]))

export const conDefecto = (ext, opciones = {}) => Object.fromEntries((ext.opciones || []).map((o) => [o.clave, opciones[o.clave] ?? o.defecto]))
