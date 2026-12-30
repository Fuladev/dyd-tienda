// Vista 3D pública. El cuerpo se dibuja con formas simples y las cabezas son cáscaras simplificadas,
// abiertas por detrás y sin mecanismo: sirven para ver el producto, no para imprimirlo.
import * as T from 'three'
import { bytes, CARA, centros, letras } from './letras.js'

const ALTO = 118, RANURA = 17.6, GIRO = Math.PI / 180
const FIJOS = { crema: '#f4e8d2' }

const decodifica = ([v, t]) => {
  const V = Float32Array.from(new Int16Array(bytes(v).buffer), (x) => x / 100), g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(V, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(t).buffer), 1)); g.computeVertexNormals()
  return g
}
// Las formas se dibujan en (x, z) y se paran mirando hacia -Y
const parar = (g, y) => g.rotateX(Math.PI / 2).translate(0, y, 0)

function placa(n) {
  const e = (n * 65 + 33) / 2, r = 14, s = new T.Shape(), a = RANURA / 2
  s.moveTo(-e + r, 0)
  for (const x of centros(n)) { s.lineTo(x - a, 0); s.lineTo(x - a, 64); s.absarc(x, 64, a, Math.PI, 0, true); s.lineTo(x + a, 0) }
  s.lineTo(e - r, 0); s.absarc(e - r, r, r, -Math.PI / 2, 0, false); s.lineTo(e, ALTO - r); s.absarc(e - r, ALTO - r, r, 0, Math.PI / 2, false)
  s.lineTo(-e + r, ALTO); s.absarc(-e + r, ALTO - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-e, r); s.absarc(-e + r, r, r, Math.PI, Math.PI * 1.5, false)
  return parar(new T.ExtrudeGeometry(s, { depth: 1, bevelThickness: 1, bevelSize: 1, bevelOffset: -1, bevelSegments: 2, curveSegments: 10 }), -33)
}
function costado(n, lado) {
  const e = (n * 65 + 33) / 2, s = new T.Shape(), R = 14, r = 11, c = e - R
  s.moveTo(c, 0); s.absarc(c, R, R, -Math.PI / 2, 0, false); s.lineTo(e, ALTO - R); s.absarc(c, ALTO - R, R, 0, Math.PI / 2, false)
  s.lineTo(c, ALTO - 3); s.absarc(c, ALTO - R, r, Math.PI / 2, 0, true); s.lineTo(e - 3, R); s.absarc(c, R, r, 0, -Math.PI / 2, true)
  const g = new T.ExtrudeGeometry(s, { depth: 32, bevelEnabled: false, curveSegments: 10 })
  if (lado < 0) { g.scale(-1, 1, 1); const i = g.attributes.position; for (let k = 0; k < i.count; k += 3) for (let j = 0; j < 3; j++) { const q = i.array[3 * k + j]; i.array[3 * k + j] = i.array[3 * k + 3 + j]; i.array[3 * k + 3 + j] = q } g.computeVertexNormals() }
  return parar(g, -0.3)
}
function adornos(n) {
  const S = []
  for (const x of centros(n)) {
    const s = new T.Shape(), o = (RANURA + 9) / 2, i = (RANURA + 6.6) / 2
    s.moveTo(x - o, 6); s.lineTo(x - o, 64); s.absarc(x, 64, o, Math.PI, 0, true); s.lineTo(x + o, 6); s.lineTo(x + i, 6); s.lineTo(x + i, 64); s.absarc(x, 64, i, 0, Math.PI, false); s.lineTo(x - i, 6)
    S.push(s)
  }
  const huellas = n === 1 ? [-31, 31] : centros(n).slice(1).map((x) => x - 32.5)
  for (const x of huellas) for (const [dx, z, w, h] of [[0, 60, 10, 8], [-6.6, 65, 3.4, 4.6], [-2.4, 68.6, 3.6, 5], [2.4, 68.6, 3.6, 5], [6.6, 65, 3.4, 4.6]]) {
    const s = new T.Shape(); s.absellipse(x + dx, z, w / 2, h / 2, 0, Math.PI * 2); S.push(s)
  }
  return S
}
const figura = (poli) => {
  const aV = (r) => r.map(([x, z]) => new T.Vector2(x, z)), s = new T.Shape(aV(poli[0]))
  s.holes = poli.slice(1).map((r) => new T.Path(aV(r))); return s
}

export function crearEscena(el, datos, fuentes, alTocar) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true })
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); el.append(r.domElement)
  const esc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 10, 3000), g = new T.Group()
  esc.add(g); cam.up.set(0, 0, 1)
  const luces = [new T.HemisphereLight(0xffffff, 0xb08a60, 1.5), new T.DirectionalLight(0xffffff, 2.4)]
  luces[1].position.set(-160, -260, 330); esc.add(...luces)
  const cuerpo = new T.MeshStandardMaterial({ roughness: 0.75, flatShading: true, side: T.DoubleSide }), hundido = new T.MeshBasicMaterial({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const mats = {}, mat = (c) => (mats[c] ??= new T.MeshStandardMaterial({ color: c, roughness: 0.75, side: T.DoubleSide }))
  const cabezas = Object.fromEntries(Object.entries(datos.razas).map(([k, l]) => [k, l.map(([c, ...m]) => [decodifica(m), mat(c || FIJOS.crema)])]))
  const gancho = decodifica(datos.gancho), cabeza = (k) => { const p = new T.Group(); cabezas[k].forEach((q) => p.add(new T.Mesh(...q))); return p }
  const propias = []; const nueva = (geo, m) => { propias.push(geo); return new T.Mesh(geo, m) }
  let perros = [], ga = -0.3, gb = 0.24, d = 600, puestos = 2, sucio = true, vivo = true
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, est = [0, 0, 0], meta = [0, 0, 0]

  function mide() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return
    r.setSize(w, h); cam.aspect = w / h; const t = Math.tan((cam.fov * Math.PI) / 360)
    d = Math.max((puestos * 65 + 83) / (2 * t * cam.aspect), 215 / (2 * t)) + 50; cam.updateProjectionMatrix(); sucio = true
  }
  const ro = new ResizeObserver(mide); ro.observe(el)

  let ini = null, movio = false
  const baja = (e) => { ini = [e.clientX, e.clientY]; movio = false; el.setPointerCapture(e.pointerId) }
  const mueve = (e) => {
    if (!ini) return; const dx = e.clientX - ini[0], dy = e.clientY - ini[1]
    if (!movio && Math.hypot(dx, dy) < 5) return
    movio = true; ga = Math.max(-0.95, Math.min(0.95, ga - dx * 0.008)); gb = Math.max(-0.1, Math.min(0.7, gb + dy * 0.006)); ini = [e.clientX, e.clientY]; sucio = true
  }
  const sube = (e) => {
    if (ini && !movio) {
      const q = el.getBoundingClientRect(), rc = new T.Raycaster()
      rc.setFromCamera(new T.Vector2(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2), cam)
      let o = rc.intersectObjects(g.children, true)[0]?.object; while (o && o.userData.i === undefined) o = o.parent
      if (o) alTocar(o.userData.i)
    }
    ini = null
  }
  const suelta = () => { ini = null }
  el.addEventListener('pointerdown', baja); el.addEventListener('pointermove', mueve); el.addEventListener('pointerup', sube); el.addEventListener('pointercancel', suelta)

  let antes = 0
  const paso = (t) => {
    if (!vivo) return
    const dt = Math.min(0.05, (t - antes) / 1000); antes = t; let anda = false
    est.forEach((e, i) => { if (e !== meta[i]) { est[i] = quieto ? meta[i] : meta[i] > e ? Math.min(1, e + dt * 2.2) : Math.max(0, e - dt * 2.2); anda = true } })
    if (sucio || anda) {
      sucio = false
      perros.forEach(([p, c], i) => { const k = est[i] * est[i] * (3 - 2 * est[i]); p.position.z = 36 * k; c.rotation.x = (k * 52 - 26) * GIRO })
      cam.position.set(d * Math.sin(ga) * Math.cos(gb), -d * Math.cos(ga) * Math.cos(gb), 72 + d * Math.sin(gb)); cam.lookAt(0, -15, 72); r.render(esc, cam)
    }
    requestAnimationFrame(paso)
  }
  requestAnimationFrame(paso)

  return {
    pinta({ puestos: n, razas, nombres }, color) {
      cuerpo.color.set(color); hundido.color.set(color); const l = hundido.color.getHSL({}).l
      if (l < 0.13) hundido.color.lerp(new T.Color('#ffffff'), 0.22); else hundido.color.multiplyScalar(0.4)
      propias.splice(0).forEach((x) => x.dispose()); g.clear(); perros = []
      const an = n * 65 + 33
      g.add(nueva(placa(n), cuerpo), nueva(costado(n, 1), cuerpo), nueva(costado(n, -1), cuerpo), nueva(new T.BoxGeometry(an - 5, 4, 98).translate(0, -2, 51), cuerpo))
      const dibujos = adornos(n), errores = []
      centros(n).forEach((x, i) => {
        const t = letras(nombres[i] || '', fuentes, x); errores.push(t.error || null); t.polis.forEach((p) => dibujos.push(figura(p)))
        const p = cabeza(razas[i]); p.position.x = x; p.add(nueva(new T.BoxGeometry(30, 5, 82).translate(0, -7, 47), cuerpo))
        const c = new T.Mesh(gancho, cuerpo); c.position.set(x, -25.5, 49); p.userData.i = c.userData.i = i; g.add(p, c); perros.push([p, c])
      })
      g.add(nueva(parar(new T.ShapeGeometry(dibujos, 8), CARA - 0.02), hundido))
      if (n !== puestos || !cam.userData.lista) { puestos = n; cam.userData.lista = true; mide() }
      sucio = true; return errores
    },
    llaves(l) { l.forEach((v, i) => { meta[i] = v ? 1 : 0 }); sucio = true },
    retratos() {
      const e = new T.Scene(), c = new T.PerspectiveCamera(27, 1, 10, 900), out = {}; luces.forEach((l) => e.add(l.clone()))
      c.up.set(0, 0, 1); c.position.set(-28, -118, 106); c.lookAt(0, -18, 97.5); r.setPixelRatio(1); r.setSize(176, 176)
      for (const k in cabezas) { const p = cabeza(k); e.add(p); r.render(e, c); out[k] = r.domElement.toDataURL(); e.remove(p) }
      r.setPixelRatio(Math.min(devicePixelRatio, 2)); mide(); return out
    },
    cierra() {
      vivo = false; ro.disconnect(); el.removeEventListener('pointerdown', baja); el.removeEventListener('pointermove', mueve); el.removeEventListener('pointerup', sube); el.removeEventListener('pointercancel', suelta)
      propias.forEach((x) => x.dispose()); Object.values(cabezas).flat().forEach(([x]) => x.dispose()); gancho.dispose(); r.dispose(); r.domElement.remove()
    },
  }
}
