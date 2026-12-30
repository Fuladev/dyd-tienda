import { useState } from 'react'
import { subirFoto } from './lib/api.js'

export const Logo = ({ alto = 34 }) => <span className="logo" role="img" aria-label="D&D" style={{ height: alto, width: alto * 2.195 }} />

export function Foto({ src, alt }) {
  const [mal, setMal] = useState(null)
  return src && mal !== src ? <img className="foto" src={src} alt={alt} loading="lazy" onError={() => setMal(src)} /> : <span className="foto sin" role="img" aria-label={alt || 'Sin foto'}><Logo alto={44} /></span>
}

export function SubirFoto({ onLista, varias, texto = 'Subir fotos' }) {
  const [e, setE] = useState('')
  const sube = async (ev) => {
    const l = [...ev.target.files]; ev.target.value = ''; if (!l.length) return
    setE('Subiendo…'); const urls = []
    try { for (const f of l) urls.push(await subirFoto(f)); setE('') } catch (x) { setE(x.message) }
    if (urls.length) onLista(urls)
  }
  return <div><label className="btn chico subir">{texto}<input type="file" accept="image/*" multiple={varias} onChange={sube} /></label>{e && <small className="nota" role="status"> {e}</small>}</div>
}

export function Colores({ lista, valor, onChange }) {
  return (
    <fieldset className="colores"><legend>Color: <b>{lista.find((c) => c.id === valor)?.nombre}</b></legend>
      <div>{lista.map((c) => <label key={c.id} title={c.nombre}><input type="radio" name="color" aria-label={c.nombre} checked={valor === c.id} onChange={() => onChange(c.id)} /><i style={{ background: c.hex }} /></label>)}</div>
    </fieldset>
  )
}
