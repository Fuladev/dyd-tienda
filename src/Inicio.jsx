import { useEffect } from 'react'
import { enlaceWhatsapp, precioCorto } from './lib/formato.js'
import { Foto, Logo } from './piezas.jsx'

export function Marco({ children, t }) {
  const w = t?.ajustes.whatsapp
  return (
    <>
      <header className="cabeza"><a href="#/" aria-label="D&D, inicio"><Logo /></a>
        <nav><a href="#/">Catálogo</a>{w && <a href={enlaceWhatsapp(w, 'Hola, quiero más información.')} target="_blank" rel="noopener">WhatsApp</a>}</nav></header>
      <main>{children}</main>
      <footer className="pie"><Logo alto={26} /><span>Impresión 3D en Colombia</span><a href="#/admin">Entrar al admin</a></footer>
    </>
  )
}

export function Inicio({ t }) {
  useEffect(() => { document.title = 'D&D · Impresión 3D' }, [])
  const [primero, ...resto] = t.productos
  if (!primero) return <div className="vacio"><h1>{t.ajustes.titulo}</h1><p>Pronto vas a ver aquí nuestros productos.</p></div>
  return (
    <>
      <section className="portada">
        <div><h1>{t.ajustes.titulo}</h1><p>{t.ajustes.intro}</p><a className="btn claro" href={`#/producto/${primero.slug}`}>Ver {primero.nombre.toLowerCase()}</a></div>
        <a className="grande" href={`#/producto/${primero.slug}`} tabIndex={-1} aria-hidden="true"><Foto src={primero.portada} alt="" /></a>
      </section>
      <section className="catalogo"><h2>Catálogo</h2>
        <ul>{[primero, ...resto].map((p) => {
          const cs = t.colores.filter((c) => c.disponible && p.colores.includes(c.id))
          return (
            <li key={p.id}><a href={`#/producto/${p.slug}`}><Foto src={p.portada} alt="" /><h3>{p.nombre}</h3><p>{precioCorto(p)}</p></a>
              {cs.length > 0 && <div className="puntos" role="img" aria-label={`Colores: ${cs.map((c) => c.nombre).join(', ')}`}>{cs.slice(0, 8).map((c) => <i key={c.id} style={{ background: c.hex }} />)}{cs.length > 8 && <small>+{cs.length - 8}</small>}</div>}</li>
          )
        })}</ul>
      </section>
    </>
  )
}
