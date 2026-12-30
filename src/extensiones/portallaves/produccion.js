// Crea los archivos de impresión de un pedido. Solo corre en el admin: los modelos se leen del almacenamiento privado.
import earcut from 'earcut'
import * as fflate from 'fflate'
import { slug } from '../../lib/formato.js'
import { area, cargarFuentes, CARA, centros, letras, malla } from './letras.js'

const HONDO = 0.8
const xmlSeguro = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// Rellena un polígono con agujeros. Reparte los puntos alineados que earcut omite, para no dejar rendijas.
function rellena(anillos, P) {
  const ids = anillos.flat(), plano = ids.flatMap(i => P[i]), huecos = []; let k = 0;
  anillos.forEach((a, i) => { if (i) huecos.push(k); k += a.length; });
  let T = []; const e = earcut(plano, huecos);
  for (let i = 0; i < e.length; i += 3) T.push([ids[e[i]], ids[e[i + 1]], ids[e[i + 2]]]);
  const cruz = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  T = T.map(t => cruz(...t) < 0 ? [t[0], t[2], t[1]] : t);
  const usados = new Set(T.flat()), faltan = ids.filter(i => !usados.has(i));
  for (const f of faltan) {
    let mejor = null;
    T.forEach((t, n) => { for (let j = 0; j < 3; j++) {
      const a = t[j], b = t[(j + 1) % 3], dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], L = dx * dx + dy * dy;
      const u = ((P[f][0] - P[a][0]) * dx + (P[f][1] - P[a][1]) * dy) / L;
      if (u <= 0 || u >= 1) continue;
      const d = Math.abs(cruz(a, b, f)) / Math.sqrt(L);
      if (!mejor || d < mejor.d) mejor = { d, n, j };
    } });
    if (!mejor || mejor.d > 1e-3) throw Error('No pude cerrar la malla del frente');
    const t = T[mejor.n], a = t[mejor.j], b = t[(mejor.j + 1) % 3], c = t[(mejor.j + 2) % 3];
    T.splice(mejor.n, 1, [a, f, c], [f, b, c]);
  }
  // Un lado que pasa por encima de otro punto se parte allí, hasta que todos los lados coincidan
  const borde = new Set(); for (const r of anillos) r.forEach((i, k) => { const j = r[(k + 1) % r.length]; borde.add(i + ',' + j).add(j + ',' + i); });
  for (let vuelta = 0; vuelta < 400; vuelta++) {
    const lados = new Set(T.flatMap(t => t.map((a, j) => a + ',' + t[(j + 1) % 3])));
    let corte = null;
    for (let n = 0; n < T.length && !corte; n++) for (let j = 0; j < 3 && !corte; j++) {
      const t = T[n], a = t[j], b = t[(j + 1) % 3], c = t[(j + 2) % 3];
      if (borde.has(a + ',' + b) || lados.has(b + ',' + a)) continue;
      const dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], L = dx * dx + dy * dy; let cerca = 1;
      for (const f of ids) {
        if (f === a || f === b || f === c) continue;
        const u = ((P[f][0] - P[a][0]) * dx + (P[f][1] - P[a][1]) * dy) / L;
        if (u > 0 && u < cerca && Math.abs(cruz(a, b, f)) / Math.sqrt(L) < 1e-3) { cerca = u; corte = [n, a, b, c, f]; }
      }
    }
    if (!corte) break;
    const [n, a, b, c, f] = corte; T.splice(n, 1, [a, f, c], [f, b, c]);
  }
  return T;
}

export function grabar(frente, polis) {
  const V = Array.from(frente.V), T = frente.T;
  if (!polis.length) return { V, T: Array.from(T) };
  const enCara = i => Math.abs(V[3 * i + 1] - CARA) < 1e-3, cara = [], resto = [];
  for (let i = 0; i < T.length; i += 3) { const t = [T[i], T[i + 1], T[i + 2]]; (t.every(enCara) ? cara : resto).push(t); }
  // La zona de la cara donde van los nombres, separada de los marcos de las puertitas
  const padre = new Map(), raiz = i => { while (padre.get(i) !== i) i = padre.get(i); return i; };
  cara.flat().forEach(i => padre.set(i, i));
  for (const [a, b, c] of cara) { padre.set(raiz(a), raiz(b)); padre.set(raiz(b), raiz(c)); }
  const cuenta = new Map(); let alto = null;
  for (const i of padre.keys()) if (!alto || V[3 * i + 2] > V[3 * alto + 2]) alto = i;
  const zona = raiz(alto), dentro = cara.filter(t => raiz(t[0]) === zona);
  cara.filter(t => raiz(t[0]) !== zona).forEach(t => resto.push(t));
  for (const t of dentro) for (let j = 0; j < 3; j++) cuenta.set(t[j] + ',' + t[(j + 1) % 3], [t[j], t[(j + 1) % 3]]);
  const sig = new Map();
  for (const [a, b] of cuenta.values()) if (!cuenta.has(b + ',' + a)) { if (sig.has(a)) throw Error('Borde inesperado en el frente'); sig.set(a, b); }
  const P = {}, bordes = []; for (const i of sig.keys()) P[i] = [V[3 * i], V[3 * i + 2]];
  while (sig.size) { const ini = sig.keys().next().value, l = []; let i = ini; do { l.push(i); const s = sig.get(i); sig.delete(i); i = s; } while (i !== ini); bordes.push(l); }
  bordes.sort((a, b) => Math.abs(area(b.map(i => P[i]))) - Math.abs(area(a.map(i => P[i]))));

  const pon = (p, y) => { const i = V.length / 3; V.push(p[0], y, p[1]); P[i] = p; return i; };
  const agujeros = [], islas = [];
  for (const poli of polis) {
    const arriba = poli.map(r => r.map(p => pon(p, CARA))), abajo = poli.map(r => r.map(p => pon(p, CARA + HONDO)));
    agujeros.push(arriba[0]); islas.push(...arriba.slice(1));
    resto.push(...rellena(abajo, P));
    arriba.forEach((r, k) => {
      // El material queda fuera del contorno y dentro de los ojos de la letra
      const izq = (area(r.map(i => P[i])) > 0) !== (k === 0), b = abajo[k];
      r.forEach((i, m) => { const n = (m + 1) % r.length, j = r[n];
        izq ? resto.push([j, i, b[m]], [j, b[m], b[n]]) : resto.push([i, j, b[n]], [i, b[n], b[m]]); });
    });
  }
  // Una letra dentro del ojo de otra, como en ©, se recorta de esa isla y no de la cara
  const adentro = (r, i) => { const [x, y] = P[i]; let d = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const p = P[r[a]], q = P[r[b]]; if (p[1] > y !== q[1] > y && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) d = !d; } return d; };
  const duena = agujeros.map(h => islas.filter(r => adentro(r, h[0])).sort((a, b) => Math.abs(area(a.map(i => P[i]))) - Math.abs(area(b.map(i => P[i]))))[0]);
  resto.push(...rellena([...bordes, ...agujeros.filter((_, k) => !duena[k])], P));
  for (const r of islas) resto.push(...rellena([r, ...agujeros.filter((_, k) => duena[k] === r)], P));
  // Nada sale de aquí con una rendija: cada lado debe tener su pareja
  const lados = new Set(resto.flatMap(t => t.map((a, j) => a + ',' + t[(j + 1) % 3])));
  if (lados.size !== resto.length * 3 || [...lados].some(l => !lados.has(l.split(',').reverse().join(',')))) throw Error('La malla del frente quedó abierta');
  return { V, T: resto.flat() };
}

// Modelo -> cama de impresión: la cara delantera va contra la cama
function acostar(m, n) {
  const [a, b, c, d] = n.M, V = new Array(m.V.length);
  for (let i = 0; i < V.length; i += 3) {
    const x = m.V[i], z = m.V[i + 2] - 59;
    V[i] = a * x + c * z + n.c[0]; V[i + 1] = b * x + d * z + n.c[1]; V[i + 2] = m.V[i + 1] - CARA;
  }
  return { V, T: m.T };
}

function xml(V, T, [ox, oy, oz] = [0, 0, 0]) {
  const s = ['<vertices>'];
  for (let i = 0; i < V.length; i += 3) s.push(`<vertex x="${(V[i] + ox).toFixed(5)}" y="${(V[i + 1] + oy).toFixed(5)}" z="${(V[i + 2] + oz).toFixed(5)}"/>`);
  s.push('</vertices><triangles>');
  for (let i = 0; i < T.length; i += 3) s.push(`<triangle v1="${T[i]}" v2="${T[i + 1]}" v3="${T[i + 2]}"/>`);
  s.push('</triangles>'); return s.join('');
}

const COLORES = { '#7fa598': 'Cuerpo', '#f4e8d2': 'Crema', '#cf8a45': 'Caramelo', '#4a2f26': 'Chocolate', '#e8705f': 'Coral' };
const CAMA = 256, MARGEN = 5, AIRE = 6;

// Todas las piezas que lleva este pedido, ya en posición de impresión y apoyadas en z = 0
function lista(D, n, razas, frente) {
  const f = acostar(frente, D.n[n]), lo = [0, 1].map(k => { let m = Infinity; for (let i = k; i < f.V.length; i += 3) m = Math.min(m, f.V[i]); return m; });
  const F = { ...D.frente, color: '#7fa598', V: f.V.map((v, i) => i % 3 < 2 ? v - lo[i % 3] : v), T: f.T };
  const de = id => { const p = D.piezas[id], m = malla(p.malla, 10000); return { ...p, ...m }; };
  const ids = ['base' + n]; for (let i = 0; i < n; i++) ids.push('soporte', 'gancho', 'balancin', 'pasador', ...D.razas[razas[i]].piezas);
  return [F, ...ids.map(de)].map(p => { let w = 0, h = 0; for (let i = 0; i < p.V.length; i += 3) { w = Math.max(w, p.V[i]); h = Math.max(h, p.V[i + 1]); } return { ...p, w, h }; });
}

// Reparte las piezas de un color en camas sin que se toquen; puede girarlas 90 grados
function reparte(piezas) {
  const L = CAMA - 2 * MARGEN, camas = [];
  for (const p of [...piezas].sort((a, b) => b.w * b.h - a.w * a.h)) {
    let puesto = null;
    for (let c = 0; !puesto; c++) {
      if (!camas[c]) { if (c > camas.length) throw Error('Una pieza no cabe en la cama'); camas[c] = []; }
      const q = camas[c], xs = [0, ...q.map(r => r.x + r.w + AIRE)], ys = [0, ...q.map(r => r.y + r.h + AIRE)];
      for (const gira of [false, true]) { const w = gira ? p.h : p.w, h = gira ? p.w : p.h;
        for (const x of xs) for (const y of ys) {
          if (x + w > L + 1e-6 || y + h > L + 1e-6) continue;
          if (q.some(r => x < r.x + r.w + AIRE - 1e-6 && r.x < x + w + AIRE - 1e-6 && y < r.y + r.h + AIRE - 1e-6 && r.y < y + h + AIRE - 1e-6)) continue;
          const nota = Math.max(x + w, y + h) * 1000 + x + y; if (!puesto || nota < puesto.nota) puesto = { p, x, y, w, h, gira, nota, c };
        } }
      if (!puesto && !q.length) throw Error('Una pieza no cabe en la cama');
    }
    camas[puesto.c].push(puesto);
  }
  for (const q of camas) { const dx = (L - Math.max(...q.map(r => r.x + r.w))) / 2 + MARGEN, dy = (L - Math.max(...q.map(r => r.y + r.h))) / 2 + MARGEN; q.forEach(r => { r.x += dx; r.y += dy; }); }
  return camas;
}

// Cada cama lleva un solo color, para no cambiar de filamento durante la impresión
export function camas(D, n, razas, frente, cuerpo) {
  const P = lista(D, n, razas, frente), out = [];
  for (const [hex, color] of Object.entries(COLORES)) {
    const q = P.filter(p => p.color === hex); if (!q.length) continue;
    const c = reparte(q), propio = hex === '#7fa598' && cuerpo;
    c.forEach((piezas, i) => out.push({ hex: propio ? cuerpo.hex : hex, color: (propio ? `Cuerpo ${cuerpo.nombre}` : color) + (c.length > 1 ? ' ' + (i + 1) : ''), piezas }));
  }
  return out;
}

export function tresMF(D, cama) {
  const ns = 'http://schemas.microsoft.com/3dmanufacturing/', cab = '<?xml version="1.0" encoding="UTF-8"?>', P = cama.piezas;
  const o = [cab + `<model unit="millimeter" xmlns="${ns}core/2015/02" xmlns:cura="http://software.ultimaker.com/xml/cura/3mf/2015/10"><resources><basematerials id="1"><base name="${xmlSeguro(cama.color)}" displaycolor="${cama.hex}"/></basematerials>`];
  const ms = [], lr = [], sl = [];
  P.forEach(({ p, x, y, gira }, k) => {
    const id = k + 2, V = gira ? new Float64Array(p.V.length) : p.V;
    if (gira) for (let i = 0; i < V.length; i += 3) { V[i] = p.h - p.V[i + 1]; V[i + 1] = p.V[i]; V[i + 2] = p.V[i + 2]; }
    o.push(`<object id="${id}" name="${p.nombre}" type="model" pid="1" pindex="0">${p.cura}<mesh>`, xml(V, p.T, [x, y, 0]), '</mesh></object>');
    ms.push(p.ms.replaceAll('id="@"', `id="${id}"`)); lr.push(p.lr.replace('id="@"', `id="${k + 1}"`)); sl.push(p.sl.replaceAll('id="@"', `id="${id}"`).replace('"#"', `"${p.T.length / 3 - 1}"`));
  });
  o.push('</resources><build>', ...P.map((_, k) => `<item objectid="${k + 2}"/>`), '</build></model>');
  const z = { ...D.meta, 'Metadata/model_settings.config': `${cab}<config>${ms.join('')}</config>`, 'Metadata/layer_config_ranges.xml': `${cab}<objects>${lr.join('')}</objects>`, 'Metadata/Slic3r_PE_model.config': `${cab}<config>${sl.join('')}</config>`, '3D/3dmodel.model': o.join('') };
  return fflate.zipSync(Object.fromEntries(Object.entries(z).map(([k, v]) => [k, fflate.strToU8(v)])), { level: 6 });
}


export function armar(D, fuentes, config, color) {
  const n = config.puestos
  if (![1, 2, 3].includes(n) || !config.razas.slice(0, n).every((r) => Object.hasOwn(D.razas, r))) throw new Error('El pedido tiene datos que no reconozco.')
  const polis = centros(n).flatMap((x, i) => {
    const l = letras(String(config.nombres[i] || ''), fuentes, x)
    if (l.error) throw new Error(`Puesto ${i + 1}: ${l.error}`)
    return l.polis
  })
  const frente = grabar(malla(D.n[n].frente, 10000), polis)
  return Object.fromEntries(camas(D, n, config.razas, frente, color).map((c, i) => [`cama-${i + 1}-${slug(c.color)}.3mf`, tresMF(D, c)]))
}

export async function producir({ config, opciones, color }, leer) {
  const [D, fuentes] = await Promise.all([leer('portallaves-produccion.json').then((b) => b.text()).then(JSON.parse), cargarFuentes()])
  const c = opciones.nombres ? config : { ...config, nombres: ['', '', ''] }
  return { extension: 'zip', datos: fflate.zipSync(armar(D, fuentes, c, color), { level: 0 }) }
}
