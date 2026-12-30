# Cómo crear un personalizador

Cada personalizador es una carpeta en `src/extensiones/<id>/`. La tienda la encuentra sola: al publicarla aparece en Admin → Productos → bloque Personalizador, y sirve para uno o varios productos.

`index.js` exporta por defecto:

| Campo | Para qué sirve |
| --- | --- |
| `id`, `nombre`, `descripcion` | El `id` es el nombre de la carpeta y no debe cambiar después |
| `opciones` | Ajustes que se eligen en el admin por producto: `{ clave, etiqueta, tipo: 'numero' \| 'si' \| 'texto', defecto, min, max }` |
| `inicial(opciones)` | La configuración con la que empieza el cliente (JSON de menos de 4 KB) |
| `describe(config, opciones)` | `{ variante?, detalle, error? }`. `variante` elige el precio del producto, `detalle` es el texto del pedido y `error` impide enviarlo |
| `Vista` | Componente de React cargado con `lazy()` |
| `archivos` (opcional) | Archivos privados que necesita: `{ clave, nombre }`. Se suben en Admin → Archivos |
| `producir({ config, opciones, color }, leer)` (opcional) | Crea el archivo de impresión en el admin y devuelve `{ extension, datos }`. `leer(clave)` abre un archivo privado |

`Vista` recibe `config`, `onChange(config)`, `onError(mensaje | null)`, `opciones` y `color` (hexadecimal elegido por el cliente).

El ejemplo corto es `texto`; el completo, con vista 3D y archivos de impresión, es `portallaves`.

## Regla importante

Este repositorio es público. **Nunca subas aquí un STL, 3MF, STEP ni los datos de producción.** Van en `archivos`, y para la vista pública usa una versión simplificada. Una prueba automática revisa que no se cuele ninguno.
