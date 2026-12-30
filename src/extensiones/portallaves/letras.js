// Medidas y letras del portallaves. Lo usan la vista pública y la producción, para que el texto quede igual.
// Ejes: X a la derecha, Z hacia arriba, el frente mira hacia -Y.
import opentype from 'opentype.js'
import polygonClipping from 'polygon-clipping'

export const CARA = -35, BASE_LETRA = 90, PASO = 65
const ALTO = 10, ALTO_MIN = 5, ANCHO = 58

export const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
export function malla([v, t], escala) {
  const i = new Int32Array(bytes(v).buffer), V = new Float64Array(i.length);
  for (let k = 0; k < i.length; k++) V[k] = i[k] / escala;
  return { V, T: new Uint16Array(bytes(t).buffer) };
}
export const area = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
export const centros = n => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * PASO);

// Contornos de una letra, con las curvas pasadas a tramos rectos
function contornos(cmds) {
  const out = []; let p = [], x = 0, y = 0;
  const cierra = () => {
    const q = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-3; });
    if (q.length > 2) out.push(q); p = [];
  };
  for (const c of cmds) {
    if (c.type === 'Z') { cierra(); continue; }
    if (c.type === 'M') cierra();
    const N = c.type === 'Q' || c.type === 'C' ? 8 : 1;
    for (let k = 1; k <= N; k++) {
      const t = k / N, u = 1 - t;
      p.push(c.type === 'Q' ? [u * u * x + 2 * u * t * c.x1 + t * t * c.x, u * u * y + 2 * u * t * c.y1 + t * t * c.y]
        : c.type === 'C' ? [u ** 3 * x + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * y + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y]
        : [c.x, c.y]);
    }
    x = c.x; y = c.y;
  }
  cierra(); return out;
}

// Polígonos del nombre ya centrados; error si no se puede grabar
export function letras(texto, fuentes, cx) {
  texto = texto.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!texto) return { polis: [], alto: 0 };
  const UPM = 1000; let pluma = 0, antes = null; const glifos = [];
  for (const ch of texto) {
    const f = fuentes.find(f => f.charToGlyphIndex(ch) > 0);
    if (!f) return { polis: [], error: `No puedo grabar «${ch}». Usa letras, números o signos.` };
    const g = f.charToGlyph(ch), e = UPM / f.unitsPerEm;
    if (antes && antes.f === f) pluma += f.getKerningValue(antes.g, g) * e;
    glifos.push(contornos(g.getPath(pluma, 0, UPM).commands)); pluma += g.advanceWidth * e; antes = { f, g };
  }
  const pts = glifos.flat(2); if (!pts.length) return { polis: [], alto: 0 };
  let a = Infinity, b = -Infinity; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
  const mayus = fuentes[0].tables.os2.sCapHeight * UPM / fuentes[0].unitsPerEm;
  const alto = Math.min(ALTO, ANCHO / (b - a) * mayus);
  if (alto < ALTO_MIN) return { polis: [], alto, error: 'Es muy largo: las letras quedarían demasiado pequeñas para imprimirse bien.' };
  const s = alto / mayus, r = v => Math.round(v * 1e4) / 1e4;
  const lleva = c => { const q = c.map(p => [r((p[0] - (a + b) / 2) * s + cx), r(BASE_LETRA - p[1] * s)]); q.push(q[0]); return [q]; };
  const porLetra = glifos.filter(g => g.length).map(g => polygonClipping.xor(...g.map(lleva)));
  const limpia = anillo => { const q = anillo.slice(0, -1); return q.filter((p, i) => { const o = q[(i + 1) % q.length]; return Math.hypot(p[0] - o[0], p[1] - o[1]) > 1e-4; }); };
  const polis = polygonClipping.union(...porLetra).map(p => p.map(limpia).filter(x => x.length > 2 && Math.abs(area(x)) > 1e-3));
  return { polis: polis.filter(p => p.length), alto };
}


let promesa
export const cargarFuentes = () => (promesa ??= Promise.all(['latin', 'latin-ext'].map(async (n) => {
  const r = await fetch(`ext/portallaves/poppins-${n}-700-normal.woff`)
  if (!r.ok) throw new Error('No se pudo cargar la letra.')
  return opentype.parse(await r.arrayBuffer())
})).catch((e) => { promesa = null; throw e }))
