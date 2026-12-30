export default function Vista({ config, onChange, opciones, color }) {
  return (
    <div className="ext-texto">
      <div className="placa" style={{ background: color || 'var(--vino)' }} aria-hidden="true"><span>{config.texto || 'Tu texto'}</span></div>
      <label className="campo">{opciones.etiqueta}
        <input value={config.texto} maxLength={opciones.maximo} onChange={(e) => onChange({ texto: e.target.value })} />
        <small>{config.texto.length} de {opciones.maximo} letras</small>
      </label>
    </div>
  )
}
