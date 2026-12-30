import { useEffect, useRef, useState } from 'react'
import { crearEscena } from './escena.js'
import { cargarFuentes } from './letras.js'
import { RAZAS } from './razas.js'

const cambia = (l, i, v) => l.map((x, k) => (k === i ? v : x))

export default function Vista({ config, onChange, onError, opciones, color }) {
  const caja = useRef(null), escena = useRef(null)
  const [estado, setEstado] = useState('cargando')
  const [fotos, setFotos] = useState({})
  const [errores, setErrores] = useState([])
  const [llaves, setLlaves] = useState([false, false, false])
  const n = config.puestos

  useEffect(() => {
    let vivo = true
    Promise.all([fetch('ext/portallaves/vista.json').then((r) => { if (!r.ok) throw new Error(); return r.json() }), cargarFuentes()])
      .then(([datos, fuentes]) => {
        if (!vivo) return
        const e = crearEscena(caja.current, datos, fuentes, (i) => setLlaves((l) => cambia(l, i, !l[i])))
        escena.current = e; setFotos(e.retratos()); setEstado('lista'); setTimeout(() => vivo && setLlaves([true, true, true]), 500)
      })
      .catch(() => vivo && setEstado('error'))
    return () => { vivo = false; escena.current?.cierra(); escena.current = null }
  }, [])

  useEffect(() => {
    if (estado !== 'lista') return
    const e = escena.current.pinta(opciones.nombres ? config : { ...config, nombres: ['', '', ''] }, color || '#7fa598')
    setErrores(e); onError(e.find(Boolean) || null)
  }, [estado, config, color, opciones.nombres]) // eslint-disable-line

  useEffect(() => { escena.current?.llaves(llaves) }, [llaves, estado])
  const hay = llaves.slice(0, n).some(Boolean)

  return (
    <div className="ext-llaves">
      <div className="escenario">
        <div className="lienzo" ref={caja} role="img" aria-label={`Vista 3D del portallaves de ${n} ${n === 1 ? 'puesto' : 'puestos'}`} />
        {estado !== 'lista' && <p className="aviso-3d">{estado === 'error' ? 'Este navegador no puede mostrar la vista 3D, pero puedes personalizar y pedir igual.' : 'Cargando la vista 3D…'}</p>}
        {estado === 'lista' && <button type="button" className="btn oscuro" onClick={() => setLlaves(hay ? [false, false, false] : [true, true, true])}>{hay ? 'Quitar las llaves' : 'Colgar las llaves'}</button>}
      </div>
      <div className="controles">
        {opciones.maxPuestos > 1 && (
          <fieldset><legend>¿Cuántos puestos?</legend>
            <div className="fichas">{Array.from({ length: opciones.maxPuestos }, (_, i) => i + 1).map((k) => (
              <label key={k}><input type="radio" name="puestos" checked={n === k} onChange={() => onChange({ ...config, puestos: k })} /><span>{k}</span></label>
            ))}</div>
          </fieldset>
        )}
        {Array.from({ length: n }, (_, i) => (
          <fieldset key={i}><legend>Puesto {i + 1}: <b>{RAZAS[config.razas[i]]}</b></legend>
            <div className="razas">{Object.entries(RAZAS).map(([k, t]) => (
              <label key={k} title={t}><input type="radio" name={`raza${i}`} aria-label={t} checked={config.razas[i] === k} onChange={() => onChange({ ...config, razas: cambia(config.razas, i, k) })} />
                {fotos[k] ? <img src={fotos[k]} alt="" /> : <span>{t}</span>}</label>
            ))}</div>
            {opciones.nombres && <>
              <input aria-label={`Nombre del puesto ${i + 1}`} placeholder="Nombre (opcional)" maxLength={24} autoComplete="off" value={config.nombres[i]} aria-invalid={!!errores[i]} onChange={(e) => onChange({ ...config, nombres: cambia(config.nombres, i, e.target.value) })} />
              {errores[i] && <p className="error" role="alert">{errores[i]}</p>}
            </>}
          </fieldset>
        ))}
        {opciones.nombres && <p className="nota">Los nombres van hundidos y del mismo color del cuerpo. En pantalla los mostramos en otro tono para que los leas.</p>}
      </div>
    </div>
  )
}
