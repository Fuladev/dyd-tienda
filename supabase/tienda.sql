-- Tienda D&D. Solo agrega objetos con prefijo tienda_; no cambia ninguna tabla existente.
begin;

create schema if not exists tienda_priv;
grant usage on schema tienda_priv to anon, authenticated;

create table public.tienda_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);

create function tienda_priv.es_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.tienda_admins a where a.user_id = (select auth.uid())) $$;
revoke all on function tienda_priv.es_admin() from public;
grant execute on function tienda_priv.es_admin() to anon, authenticated;

create table public.tienda_colores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 40),
  hex text not null check (hex ~ '^#[0-9a-fA-F]{6}$'),
  disponible boolean not null default true,
  orden integer not null default 0
);

create table public.tienda_productos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null check (char_length(nombre) between 1 and 80),
  resumen text not null default '',
  precio numeric check (precio >= 0),           -- null: "consultar precio"
  variantes jsonb not null default '[]',        -- [{id, nombre, precio}]
  portada text,
  colores uuid[] not null default '{}',
  bloques jsonb not null default '[]',
  publicado boolean not null default false,
  orden integer not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- Relación con el producto de la app D-D3DPrint. Va aparte para que el público no la vea.
create table public.tienda_enlaces (
  producto_id uuid primary key references public.tienda_productos(id) on delete cascade,
  producto_app uuid not null references public.products(id) on delete cascade
);

create table public.tienda_ajustes (
  id integer primary key default 1 check (id = 1),
  whatsapp text not null default '',
  titulo text not null default 'Impresión 3D hecha a tu gusto',
  intro text not null default 'Elige, personaliza y pide por WhatsApp.'
);
insert into public.tienda_ajustes default values;

create sequence public.tienda_pedidos_numero;
create table public.tienda_pedidos (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique default nextval('public.tienda_pedidos_numero'),
  estado text not null default 'nuevo' check (estado in ('nuevo', 'aceptado', 'entregado', 'cancelado')),
  cliente text not null,
  telefono text not null,
  nota text not null default '',
  items jsonb not null,
  total numeric,                                -- null: falta confirmar un precio
  pedido_app uuid,
  usuario uuid references auth.users(id) on delete set null,  -- cuenta con la que se pidió
  creado timestamptz not null default now()
);
alter sequence public.tienda_pedidos_numero owned by public.tienda_pedidos.numero;
create index tienda_pedidos_creado on public.tienda_pedidos (creado desc);
create index tienda_pedidos_usuario on public.tienda_pedidos (usuario);

alter table public.tienda_admins enable row level security;
alter table public.tienda_colores enable row level security;
alter table public.tienda_productos enable row level security;
alter table public.tienda_enlaces enable row level security;
alter table public.tienda_ajustes enable row level security;
alter table public.tienda_pedidos enable row level security;

revoke all on public.tienda_admins, public.tienda_colores, public.tienda_productos, public.tienda_enlaces, public.tienda_ajustes, public.tienda_pedidos from anon, authenticated;
revoke all on sequence public.tienda_pedidos_numero from anon, authenticated;
grant select on public.tienda_colores, public.tienda_productos, public.tienda_ajustes to anon, authenticated;
grant insert, update, delete on public.tienda_colores, public.tienda_productos to authenticated;
grant update on public.tienda_ajustes to authenticated;
grant select, insert, update, delete on public.tienda_enlaces to authenticated;
grant select, update, delete on public.tienda_pedidos to authenticated;
grant select on public.tienda_admins to authenticated;

create policy "ver mi permiso" on public.tienda_admins for select to authenticated using (user_id = (select auth.uid()));
create policy "ver colores" on public.tienda_colores for select to anon, authenticated using (true);
create policy "ver publicados" on public.tienda_productos for select to anon, authenticated using (publicado or (select tienda_priv.es_admin()));
create policy "ver ajustes" on public.tienda_ajustes for select to anon, authenticated using (true);
create policy "admin crea colores" on public.tienda_colores for insert to authenticated with check ((select tienda_priv.es_admin()));
create policy "admin edita colores" on public.tienda_colores for update to authenticated using ((select tienda_priv.es_admin())) with check ((select tienda_priv.es_admin()));
create policy "admin borra colores" on public.tienda_colores for delete to authenticated using ((select tienda_priv.es_admin()));
create policy "admin crea productos" on public.tienda_productos for insert to authenticated with check ((select tienda_priv.es_admin()));
create policy "admin edita productos" on public.tienda_productos for update to authenticated using ((select tienda_priv.es_admin())) with check ((select tienda_priv.es_admin()));
create policy "admin borra productos" on public.tienda_productos for delete to authenticated using ((select tienda_priv.es_admin()));
create policy "admin edita ajustes" on public.tienda_ajustes for update to authenticated using ((select tienda_priv.es_admin())) with check ((select tienda_priv.es_admin()));
create policy "admin enlaces" on public.tienda_enlaces for all to authenticated using ((select tienda_priv.es_admin())) with check ((select tienda_priv.es_admin()));
create policy "admin ve pedidos" on public.tienda_pedidos for select to authenticated using ((select tienda_priv.es_admin()));
create policy "admin edita pedidos" on public.tienda_pedidos for update to authenticated using ((select tienda_priv.es_admin())) with check ((select tienda_priv.es_admin()));
create policy "admin borra pedidos" on public.tienda_pedidos for delete to authenticated using ((select tienda_priv.es_admin()));

-- Única puerta para crear pedidos; pide una cuenta. Los nombres y precios salen de la base, nunca del navegador.
create function public.tienda_crear_pedido(p_slug text, p_cantidad integer, p_variante text, p_color uuid, p_config jsonb, p_detalle text, p_cliente text, p_telefono text, p_nota text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.tienda_productos; v jsonb; c public.tienda_colores; tel text; precio numeric; tot numeric; num integer; quien uuid := auth.uid();
begin
  if quien is null then raise exception 'Crea una cuenta o entra para hacer tu pedido.'; end if;
  tel := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  if char_length(btrim(coalesce(p_cliente, ''))) not between 2 and 80 then raise exception 'Escribe tu nombre.'; end if;
  if char_length(tel) not between 7 and 15 then raise exception 'Revisa tu número de teléfono.'; end if;
  if p_cantidad is null or p_cantidad not between 1 and 100 then raise exception 'La cantidad debe estar entre 1 y 100.'; end if;
  if pg_column_size(p_config) > 8000 or char_length(coalesce(p_nota, '')) > 500 or char_length(coalesce(p_detalle, '')) > 600 then raise exception 'El pedido tiene demasiado texto.'; end if;

  select * into p from public.tienda_productos where slug = p_slug and publicado;
  if not found then raise exception 'Este producto ya no está disponible.'; end if;

  precio := p.precio;
  if jsonb_array_length(p.variantes) > 0 then
    select x into v from jsonb_array_elements(p.variantes) x where x->>'id' = p_variante;
    if v is null then raise exception 'Elige una opción del producto.'; end if;
    precio := nullif(v->>'precio', '')::numeric;
  end if;
  if cardinality(p.colores) > 0 then
    select * into c from public.tienda_colores where id = p_color and disponible and id = any(p.colores);
    if not found then raise exception 'Ese color no está disponible. Elige otro.'; end if;
  end if;

  -- Freno contra envíos repetidos
  perform pg_advisory_xact_lock(hashtext('tienda_crear_pedido'));
  if (select count(*) from public.tienda_pedidos where (telefono = tel or usuario = quien) and creado > now() - interval '1 hour') >= 5
     or (select count(*) from public.tienda_pedidos where creado > now() - interval '1 hour') >= 60 then
    raise exception 'Recibimos muchos pedidos seguidos. Intenta de nuevo en un rato.';
  end if;

  tot := precio * p_cantidad;
  insert into public.tienda_pedidos (usuario, cliente, telefono, nota, total, items)
  values (quien, btrim(p_cliente), tel, btrim(coalesce(p_nota, '')), tot, jsonb_build_array(jsonb_build_object(
    'producto', p.id, 'nombre', p.nombre, 'cantidad', p_cantidad, 'precio', precio,
    'variante', v->>'id', 'varianteNombre', v->>'nombre',
    'color', case when c.id is null then null else jsonb_build_object('id', c.id, 'nombre', c.nombre, 'hex', c.hex) end,
    'config', p_config, 'detalle', coalesce(p_detalle, ''))))
  returning numero into num;
  return jsonb_build_object('numero', num, 'total', tot);
end $$;
revoke all on function public.tienda_crear_pedido(text, integer, text, uuid, jsonb, text, text, text, text) from public, anon;
grant execute on function public.tienda_crear_pedido(text, integer, text, uuid, jsonb, text, text, text, text) to authenticated;

-- Archivos: las fotos son públicas; los modelos para imprimir solo los ve un admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tienda-fotos', 'tienda-fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('tienda-modelos', 'tienda-modelos', false, 52428800, null);
create policy "tienda admin ve archivos" on storage.objects for select to authenticated using (bucket_id in ('tienda-fotos', 'tienda-modelos') and (select tienda_priv.es_admin()));
create policy "tienda admin sube archivos" on storage.objects for insert to authenticated with check (bucket_id in ('tienda-fotos', 'tienda-modelos') and (select tienda_priv.es_admin()));
create policy "tienda admin cambia archivos" on storage.objects for update to authenticated using (bucket_id in ('tienda-fotos', 'tienda-modelos') and (select tienda_priv.es_admin())) with check (bucket_id in ('tienda-fotos', 'tienda-modelos') and (select tienda_priv.es_admin()));
create policy "tienda admin borra archivos" on storage.objects for delete to authenticated using (bucket_id in ('tienda-fotos', 'tienda-modelos') and (select tienda_priv.es_admin()));

-- Contenido inicial: el portallaves, sin publicar precio
with c as (
  insert into public.tienda_colores (nombre, hex, orden) values
    ('Verde salvia', '#7fa598', 1), ('Crema', '#f4e8d2', 2), ('Caramelo', '#cf8a45', 3), ('Chocolate', '#4a2f26', 4), ('Coral', '#e8705f', 5)
  returning id, orden)
insert into public.tienda_productos (slug, nombre, resumen, portada, publicado, variantes, colores, bloques)
select 'portallaves-perritos', 'Portallaves de perritos', 'Cuelga las llaves y tu perrito se asoma a saludarte.', 'fotos/portallaves.webp', true,
  '[{"id":"1","nombre":"1 puesto","precio":null},{"id":"2","nombre":"2 puestos","precio":null},{"id":"3","nombre":"3 puestos","precio":null}]',
  (select array_agg(id order by orden) from c),
  '[{"id":"b1","tipo":"personalizador","extension":"portallaves","opciones":{}},{"id":"b2","tipo":"preguntas","titulo":"Preguntas frecuentes","items":[{"p":"¿Cómo funciona?","r":"Al colgar las llaves, el gancho baja y la cabeza del perrito sube. Al quitarlas, se esconde."},{"p":"¿Cómo se instala?","r":"Va fijo a la pared con 2 tornillos que quedan detrás del frente."},{"p":"¿Qué cuidados tiene?","r":"Es de PLA: no lo dejes al sol ni cerca del calor, y úsalo solo para llaves."}]}]'
;

commit;

-- Para dar acceso al admin a una cuenta que ya existe:
--   insert into public.tienda_admins (user_id) select id from auth.users where email = 'correo@ejemplo.com';
