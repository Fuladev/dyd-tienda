import { lazy } from 'react'

export default {
  id: 'texto',
  nombre: 'Texto personalizado',
  descripcion: 'El cliente escribe un nombre o frase corta y ve cómo queda. Sirve para cualquier producto.',
  opciones: [
    { clave: 'etiqueta', etiqueta: 'Pregunta al cliente', tipo: 'texto', defecto: '¿Qué texto le ponemos?' },
    { clave: 'maximo', etiqueta: 'Máximo de letras', tipo: 'numero', defecto: 15, min: 1, max: 60 },
    { clave: 'obligatorio', etiqueta: 'El texto es obligatorio', tipo: 'si', defecto: false },
  ],
  inicial: () => ({ texto: '' }),
  describe: (c, o) => ({
    detalle: c.texto.trim() ? `Texto: ${c.texto.trim()}` : 'Sin texto',
    error: o.obligatorio && !c.texto.trim() ? 'Escribe el texto que quieres.' : null,
  }),
  Vista: lazy(() => import('./Vista.jsx')),
}
