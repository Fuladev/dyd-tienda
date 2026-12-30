# Tienda D&D

Tienda de D&D (impresión 3D): catálogo, personalizadores, pedidos por WhatsApp y admin.

- **Público:** muestra solo los productos publicados, en los colores disponibles. Mirar y personalizar no pide cuenta; hacer un pedido, sí. No ofrece archivos de impresión.
- **Admin (`#/admin`):** pedidos con su archivo para imprimir, productos por bloques, colores, archivos de producción y ajustes. Usa las cuentas de D-D3DPrint, pero solo entran las autorizadas.

## Puesta en marcha

1. Ejecuta `supabase/tienda.sql` en el proyecto de Supabase. Solo agrega tablas, funciones y espacios con el prefijo `tienda`.
2. Autoriza cada cuenta: `insert into public.tienda_admins (user_id) select id from auth.users where email = 'CORREO';`
3. En el admin, escribe el WhatsApp en Ajustes, sube el archivo de producción en Archivos y pon los precios en Productos.

Mientras las tablas no existan, la tienda muestra un catálogo de muestra y no recibe pedidos.

## Desarrollo

```
npm install
npm run dev
npm test
```

Cada cambio en `main` se prueba, se compila y se publica en la rama `gh-pages`.

Para agregar personalizadores, lee [docs/EXTENSIONES.md](docs/EXTENSIONES.md).
