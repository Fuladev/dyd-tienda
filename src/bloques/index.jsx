import { Component, Suspense, useState } from 'react'
import { conDefecto, EXTENSIONES } from '../extensiones/index.js'
import { Foto, SubirFoto } from '../piezas.jsx'

// Un personalizador con fallas no tumba la página del producto
class Protegido extends Component {
  state = { mal: false }
  static getDerivedStateFromError() { return { mal: true } }
  render() { return this.state.mal ? <p className="vacio">El personalizador no cargó. Recarga la página.</p> : this.props.children }
}

const Parrafos = ({ t }) => t.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)

export const BLOQUES = {
  personalizador: {
    nombre: 'Personalizador',
    nuevo: () => ({ extension: Object.keys(EXTENSIONES)[0], opciones: {} }),
    Vista({ b, pedido }) {
      const ext = EXTENSIONES[b.extension]
      if (!ext || !pedido.config) return null
      return (
        <section className="bloque ancho" id="personalizar"><Protegido><Suspense fallback={<p className="vacio">Cargando el personalizador…</p>}>
          <ext.Vista config={pedido.config} onChange={pedido.setConfig} onError={pedido.setError} opciones={conDefecto(ext, b.opciones)} color={pedido.color?.hex} />
        </Suspense></Protegido></section>
      )
    },
    Editor({ b, set }) {
      const ext = EXTENSIONES[b.extension]
      return (
        <>
          <label className="campo">Extensión
            <select value={b.extension} onChange={(e) => set({ extension: e.target.value, opciones: {} })}>{Object.values(EXTENSIONES).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
            <small>{ext?.descripcion}</small>
          </label>
          {(ext?.opciones || []).map((o) => {
            const v = b.opciones[o.clave] ?? o.defecto, pon = (x) => set({ opciones: { ...b.opciones, [o.clave]: x } })
            if (o.tipo === 'si') return <label className="si" key={o.clave}><input type="checkbox" checked={v} onChange={(e) => pon(e.target.checked)} /> {o.etiqueta}</label>
            return <label className="campo" key={o.clave}>{o.etiqueta}{o.tipo === 'numero'
              ? <input type="number" min={o.min} max={o.max} value={v} onChange={(e) => pon(Math.max(o.min, Math.min(o.max, Math.round(+e.target.value) || o.min)))} />
              : <input value={v} onChange={(e) => pon(e.target.value)} />}</label>
          })}
        </>
      )
    },
  },
  galeria: {
    nombre: 'Galería de fotos',
    nuevo: () => ({ titulo: '', fotos: [] }),
    Vista({ b, pedido }) {
      const [ver, setVer] = useState(null)
      if (!b.fotos.length) return null
      const delColor = b.fotos.find((f) => f.color && f.color === pedido.color?.id)
      const f = b.fotos.find((x) => x.url === ver?.url && ver.color === pedido.color?.id) || delColor || b.fotos[0]
      const falta = pedido.color && b.fotos.some((x) => x.color) && !delColor
      return (
        <section className="bloque galeria">{b.titulo && <h2>{b.titulo}</h2>}
          <Foto src={f.url} alt={pedido.nombre} />
          {falta && <p className="nota">Todavía no tenemos foto en {pedido.color.nombre.toLowerCase()}, pero sí lo hacemos en ese color.</p>}
          {b.fotos.length > 1 && <div className="minis">{b.fotos.map((x, i) => <button type="button" key={x.url} aria-label={`Ver foto ${i + 1}`} aria-pressed={x.url === f.url} onClick={() => setVer({ url: x.url, color: pedido.color?.id })}><Foto src={x.url} alt="" /></button>)}</div>}
        </section>
      )
    },
    Editor({ b, set, colores }) {
      return (
        <>
          <label className="campo">Título (opcional)<input value={b.titulo} onChange={(e) => set({ titulo: e.target.value })} /></label>
          <div className="ed-fotos">{b.fotos.map((f, i) => (
            <div key={f.url}><Foto src={f.url} alt="" />
              <select aria-label="Color de la foto" value={f.color || ''} onChange={(e) => set({ fotos: b.fotos.map((x, k) => (k === i ? { ...x, color: e.target.value || null } : x)) })}><option value="">Cualquier color</option>{colores.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
              <button type="button" className="btn chico" onClick={() => set({ fotos: b.fotos.filter((_, k) => k !== i) })}>Quitar</button></div>
          ))}</div>
          <SubirFoto varias onLista={(urls) => set((a) => ({ fotos: [...a.fotos, ...urls.map((url) => ({ url, color: null }))] }))} />
          <small className="nota">Marca el color de cada foto y cambiará cuando el cliente elija ese color.</small>
        </>
      )
    },
  },
  texto: {
    nombre: 'Texto',
    nuevo: () => ({ titulo: '', texto: '' }),
    Vista: ({ b }) => <section className="bloque">{b.titulo && <h2>{b.titulo}</h2>}<Parrafos t={b.texto} /></section>,
    Editor: ({ b, set }) => <>
      <label className="campo">Título (opcional)<input value={b.titulo} onChange={(e) => set({ titulo: e.target.value })} /></label>
      <label className="campo">Texto<textarea rows={5} value={b.texto} onChange={(e) => set({ texto: e.target.value })} /></label>
    </>,
  },
  datos: {
    nombre: 'Medidas y datos',
    nuevo: () => ({ titulo: 'Detalles', filas: [{ n: '', v: '' }] }),
    Vista: ({ b }) => <section className="bloque">{b.titulo && <h2>{b.titulo}</h2>}<dl>{b.filas.filter((f) => f.n).map((f, i) => <div key={i}><dt>{f.n}</dt><dd>{f.v}</dd></div>)}</dl></section>,
    Editor: ({ b, set }) => <>
      <label className="campo">Título<input value={b.titulo} onChange={(e) => set({ titulo: e.target.value })} /></label>
      <Filas filas={b.filas} claves={[['n', 'Dato (ej. Alto)'], ['v', 'Valor (ej. 12 cm)']]} pon={(filas) => set({ filas })} />
    </>,
  },
  preguntas: {
    nombre: 'Preguntas frecuentes',
    nuevo: () => ({ titulo: 'Preguntas frecuentes', items: [{ p: '', r: '' }] }),
    Vista: ({ b }) => <section className="bloque">{b.titulo && <h2>{b.titulo}</h2>}{b.items.filter((i) => i.p).map((i, k) => <details key={k}><summary>{i.p}</summary><p>{i.r}</p></details>)}</section>,
    Editor: ({ b, set }) => <>
      <label className="campo">Título<input value={b.titulo} onChange={(e) => set({ titulo: e.target.value })} /></label>
      <Filas filas={b.items} claves={[['p', 'Pregunta'], ['r', 'Respuesta']]} pon={(items) => set({ items })} />
    </>,
  },
}

export function Filas({ filas, claves, pon, nueva }) {
  return (
    <div className="filas">
      {filas.map((f, i) => (
        <div key={i}>{claves.map(([k, t, tipo]) => <input key={k} type={tipo || 'text'} aria-label={t} placeholder={t} value={f[k] ?? ''} onChange={(e) => pon(filas.map((x, j) => (j === i ? { ...x, [k]: tipo === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value } : x)))} />)}
          <button type="button" className="btn chico" aria-label="Quitar fila" onClick={() => pon(filas.filter((_, j) => j !== i))}>✕</button></div>
      ))}
      <button type="button" className="btn chico" onClick={() => pon([...filas, nueva ? nueva(filas) : Object.fromEntries(claves.map(([k]) => [k, '']))])}>Agregar fila</button>
    </div>
  )
}
