import { lazy, StrictMode, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { cargarTienda } from './lib/api.js'
import './estilos.css'
import { Inicio, Marco } from './Inicio.jsx'
import Producto from './Producto.jsx'

const Admin = lazy(() => import('./admin/Admin.jsx'))
const ruta = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).split('/')

function App() {
  const [r, setR] = useState(ruta)
  const [t, setT] = useState(null)
  const [error, setError] = useState('')
  const esAdmin = r[0] === 'admin'
  const carga = () => { setError(''); cargarTienda().then(setT, (e) => setError(e.message)) }

  useEffect(() => {
    const f = () => { setR(ruta()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { if (!esAdmin) carga() }, [esAdmin])

  if (esAdmin) return <Suspense fallback={<p className="vacio">Cargando…</p>}><Admin seccion={r[1]} id={r[2]} /></Suspense>
  if (error) return <Marco><div className="vacio"><p>{error}</p><button className="btn" onClick={carga}>Reintentar</button></div></Marco>
  if (!t) return <Marco><p className="vacio">Cargando los productos…</p></Marco>
  if (r[0] === 'producto') {
    const p = t.productos.find((x) => x.slug === r[1])
    return <Marco t={t}>{p ? <Producto key={p.id} p={p} t={t} /> : <div className="vacio"><h1>No encontramos ese producto</h1><a className="btn" href="#/">Ver el catálogo</a></div>}</Marco>
  }
  return <Marco t={t}><Inicio t={t} /></Marco>
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
