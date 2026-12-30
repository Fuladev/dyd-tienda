import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase.js'

// undefined mientras carga, null sin cuenta
export function useSesion() {
  const [s, setS] = useState(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setS(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, x) => setS(x)); return () => data.subscription.unsubscribe()
  }, [])
  return s
}

const MENSAJES = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ese correo ya tiene cuenta. Elige «Ya tengo cuenta».',
  weak_password: 'Esa contraseña es muy fácil. Usa una más larga.',
  email_address_invalid: 'Revisa el correo.',
  email_not_confirmed: 'Abre el enlace que te enviamos al correo y vuelve a entrar.',
  over_request_rate_limit: 'Hiciste muchos intentos. Espera unos minutos.',
}

export function Cuenta() {
  const [nueva, setNueva] = useState(true), [f, setF] = useState({ email: '', password: '' }), [m, setM] = useState(''), [va, setVa] = useState(false)
  const enviar = async (e) => {
    e.preventDefault(); setVa(true); setM('')
    const { data, error } = nueva
      ? await supabase.auth.signUp({ ...f, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
      : await supabase.auth.signInWithPassword(f)
    setVa(false)
    if (error) setM(MENSAJES[error.code] || 'No se pudo entrar. Revisa tu internet e intenta de nuevo.')
    else if (!data.session) { setNueva(false); setM('Te enviamos un correo. Abre el enlace para activar tu cuenta y luego entra aquí.') }
  }
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  return (
    <form className="cuenta" onSubmit={enviar}>
      <h3>{nueva ? 'Crea tu cuenta para pedir' : 'Entra para pedir'}</h3>
      <p className="nota">Lo que personalizaste se queda como está.</p>
      <label className="campo">Correo<input type="email" required autoComplete="email" {...campo('email')} /></label>
      <label className="campo">Contraseña<input type="password" required minLength={nueva ? 8 : undefined} autoComplete={nueva ? 'new-password' : 'current-password'} {...campo('password')} />{nueva && <small>Mínimo 8 caracteres.</small>}</label>
      {m && <p className="error" role="alert">{m}</p>}
      <div className="acciones"><button className="btn" disabled={va}>{va ? 'Un momento…' : nueva ? 'Crear cuenta y seguir' : 'Entrar y seguir'}</button>
        <button type="button" className="btn borde" onClick={() => { setNueva(!nueva); setM('') }}>{nueva ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button></div>
    </form>
  )
}
