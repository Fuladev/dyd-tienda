import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'

const ADMIN = '00000000-0000-0000-0000-000000000001', OTRO = '00000000-0000-0000-0000-000000000002'
let db
const como = async (rol, uid, sql, args = []) => {
  await db.exec(`reset role; select set_config('prueba.uid', '${uid || ''}', false); set role ${rol}`)
  try { return (await db.query(sql, args)).rows } finally { await db.exec('reset role') }
}
const pedir = async (o = {}) => {
  const uid = o.uid === undefined ? crypto.randomUUID() : o.uid
  if (o.uid === undefined) await db.query('insert into auth.users (id) values ($1)', [uid])
  const d = { slug: 'portallaves-perritos', cant: 2, vari: '1', color: null, conf: '{"razas":["golden"]}', det: 'Golden', cli: 'Ana Ruiz', tel: '300 123 4567', nota: '', ...o }
  return como(o.rol || 'authenticated', uid, 'select public.tienda_crear_pedido($1,$2,$3,$4,$5,$6,$7,$8,$9) r', [d.slug, d.cant, d.vari, d.color, d.conf, d.det, d.cli, d.tel, d.nota])
}
let color

beforeAll(async () => {
  db = new PGlite()
  // Lo mínimo de Supabase que usa la migración, con sus permisos abiertos por defecto
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text); insert into auth.users values ('${ADMIN}','a@a.co'),('${OTRO}','b@b.co');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    create table public.products (id uuid primary key default gen_random_uuid());
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;`)
  await db.exec(readFileSync('supabase/tienda.sql', 'utf8'))
  await db.exec(`insert into public.tienda_admins (user_id) values ('${ADMIN}')`)
  color = (await db.query('select id from public.tienda_colores order by orden')).rows[0].id
}, 60000)

test('el público ve lo publicado y nada privado', async () => {
  expect(await como('anon', null, 'select slug from public.tienda_productos')).toHaveLength(1)
  await db.exec(`insert into public.tienda_productos (slug, nombre) values ('borrador','Borrador')`)
  expect(await como('anon', null, 'select slug from public.tienda_productos')).toHaveLength(1)
  expect(await como('authenticated', ADMIN, 'select slug from public.tienda_productos')).toHaveLength(2)
  for (const t of ['tienda_pedidos', 'tienda_admins', 'tienda_enlaces']) await expect(como('anon', null, `select * from public.${t}`)).rejects.toThrow(/permission/)
})

test('una cuenta que no es admin no puede leer pedidos, editar ni darse permiso', async () => {
  await pedir({ color })
  expect(await como('authenticated', OTRO, 'select * from public.tienda_pedidos')).toHaveLength(0)
  expect(await como('authenticated', ADMIN, 'select * from public.tienda_pedidos')).toHaveLength(1)
  await expect(como('authenticated', OTRO, `insert into public.tienda_colores (nombre, hex) values ('x','#000000')`)).rejects.toThrow(/row-level/)
  await expect(como('authenticated', OTRO, `insert into public.tienda_admins (user_id) values ('${OTRO}')`)).rejects.toThrow(/permission/)
  expect(await como('authenticated', OTRO, `update public.tienda_ajustes set whatsapp='1' returning id`)).toHaveLength(0)
})

test('los modelos de impresión solo los ve un admin', async () => {
  await como('authenticated', ADMIN, `insert into storage.objects (bucket_id, name) values ('tienda-modelos','portallaves.json')`)
  expect(await como('anon', null, 'select * from storage.objects')).toHaveLength(0)
  expect(await como('authenticated', OTRO, 'select * from storage.objects')).toHaveLength(0)
  expect(await como('authenticated', ADMIN, 'select * from storage.objects')).toHaveLength(1)
  await expect(como('authenticated', OTRO, `insert into storage.objects (bucket_id, name) values ('tienda-modelos','x')`)).rejects.toThrow(/row-level/)
})

test('el precio sale de la base y los datos malos se rechazan', async () => {
  await db.exec(`update public.tienda_productos set variantes = '[{"id":"1","nombre":"1 puesto","precio":45000}]' where slug='portallaves-perritos'`)
  const [{ r }] = await pedir({ color, tel: '3110000000' })
  expect(r.total).toBe(90000)
  await expect(pedir({ color: null })).rejects.toThrow(/color/)
  await expect(pedir({ color, vari: '9' })).rejects.toThrow(/opción/)
  await expect(pedir({ color, cli: ' ' })).rejects.toThrow(/nombre/)
  await expect(pedir({ color, tel: '12' })).rejects.toThrow(/teléfono/)
  await expect(pedir({ color, cant: 0 })).rejects.toThrow(/cantidad/)
  await expect(pedir({ color, slug: 'borrador' })).rejects.toThrow(/disponible/)
  await expect(pedir({ color, conf: JSON.stringify({ a: Array.from({ length: 3000 }, (_, i) => i) }) })).rejects.toThrow(/texto/)
})

test('frena pedidos repetidos desde el mismo teléfono', async () => {
  for (let i = 0; i < 5; i++) await pedir({ color, tel: '3220000000' })
  await expect(pedir({ color, tel: '3220000000' })).rejects.toThrow(/muchos pedidos/)
})

test('para pedir hace falta una cuenta, y el pedido queda a su nombre', async () => {
  await expect(pedir({ color, tel: '3330000000', rol: 'anon', uid: null })).rejects.toThrow(/permission/)
  await expect(pedir({ color, tel: '3330000000', uid: null })).rejects.toThrow(/cuenta/)
  for (let i = 0; i < 5; i++) await pedir({ color, tel: `333000000${i}`, uid: OTRO })
  expect((await db.query('select 1 from public.tienda_pedidos where usuario = $1', [OTRO])).rows).toHaveLength(5)
  await expect(pedir({ color, tel: '3330000009', uid: OTRO })).rejects.toThrow(/muchos pedidos/)
})
