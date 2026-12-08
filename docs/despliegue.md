# Despliegue y operación

BiblioHub son dos procesos más una base de datos: el backend (NestJS, `node dist/main`), el frontend (archivos estáticos de `pnpm --filter frontend build`, carpeta `apps/frontend/dist/frontend/browser`) y PostgreSQL 15 o superior. El hosting concreto se decide fuera del repo; nada aquí depende de un proveedor.

## Backend

```bash
pnpm install --frozen-lockfile
pnpm --filter backend build
NODE_ENV=production node apps/backend/dist/main   # con las variables de abajo
```

Variables (ver `apps/backend/.env.example`):

| Variable                                                      | Notas                                                                                                                                                                                                                               |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | Base de datos.                                                                                                                                                                                                                      |
| `JWT_SECRET`                                                  | Mínimo 32 caracteres (`openssl rand -hex 32`). En producción el backend no arranca si es más corto.                                                                                                                                 |
| `PORT`                                                        | Por defecto 3000 (en desarrollo, 2077).                                                                                                                                                                                             |
| `CORS_ORIGINS`                                                | Orígenes del frontend, separados por coma.                                                                                                                                                                                          |
| `TRUST_PROXY=true`                                            | Si va detrás de un proxy/balanceador (para el límite por IP).                                                                                                                                                                       |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                  | Modo test mientras no se cobre dinero real.                                                                                                                                                                                         |
| `STRIPE_TERMINAL_READER_ID`                                   | Lector de la terminal de tarjeta del POS (`tmr_…`). En modo test, un lector simulado: `stripe.terminal.readers.create({ registration_code: 'simulated-wpe', location })`. Con un lector real, regístralo en el dashboard de Stripe. |
| `EMAIL_DRIVER` (+ `SMTP_*`, `EMAIL_FROM`, `FRONTEND_URL`)     | `console` imprime los correos en el log; `smtp` los envía.                                                                                                                                                                          |
| `LOG_FORMAT=json`                                             | Logs JSON (en producción ya lo son).                                                                                                                                                                                                |

## Base de datos

- Base nueva: cargar `db/bibliohub_estructura.sql`, insertar los parámetros con `apps/backend/seed/configuracion.sql` y correr `pnpm --filter backend migrar:baseline`.
- Base existente: `pnpm --filter backend migrar` aplica las migraciones pendientes (cada una en su transacción; una migración ya aplicada no se edita). `migrar:estado` las lista.
- Primer administrador: `ADMIN_USUARIO=admin ADMIN_PASSWORD='una-contraseña-larga' node apps/backend/scripts/crear-admin.mjs` (lee las variables `DB_*`).
- Tras cambiar el esquema, regenerar el volcado: `pnpm --filter backend db:dump` (necesita `pg_dump`).

### Base de datos y portadas en Supabase

El esquema y los parámetros se cargan como en cualquier base nueva (`db/bibliohub_estructura.sql` y `apps/backend/seed/configuracion.sql`, con `psql` y la cadena _Session pooler_ de Supabase). Después de cargar el esquema se activa RLS en las tablas y se revoca el acceso de `anon` y `authenticated` (el backend entra como `postgres` y no se ve afectado).

Las portadas viven en el bucket público `portadas` de Supabase Storage. Con `STORAGE_DRIVER=supabase`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en el backend, las portadas nuevas se suben ahí y las URLs apuntan al bucket.

Para copiar el catálogo de la base local a la nube (editoriales, categorías, autores, libros y portadas), idempotente y sin tocar clientes, ventas ni empleados:

```bash
cd apps/backend
export DESTINO_DB_URL="postgresql://postgres.<ref>:<contraseña>@<host-pooler>:5432/postgres"
export SUPABASE_URL="https://<ref>.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="<clave service_role>"
bash scripts/cargar-catalogo-nube.sh
```

Para cargar libros nuevos en masa (por ejemplo 200), importarlos por CSV desde el panel con el backend apuntando a la base de Supabase; las portadas que se agreguen quedan en el bucket.

## Frontend

`NG_APP_API_BASE_URL` y `NG_APP_STRIPE_PUBLISHABLE_KEY` se resuelven **en tiempo de build** (`apps/frontend/.env.production`). Cualquier servidor de estáticos sirve el resultado, con fallback a `index.html` para las rutas de Angular.

Se recomienda servirlo desde el mismo origen que la API (proxy de `/api` y `/uploads` al backend) para no depender de CORS, y con HTTPS terminado en el proxy.

### CSP recomendada

El build no inyecta CSS crítico inline ni scripts inline, así que una CSP estricta funciona. Configúrala en el servidor de estáticos:

```
default-src 'self'; script-src 'self' https://js.stripe.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://api.stripe.com https://m.stripe.network; frame-src https://js.stripe.com https://hooks.stripe.com https://m.stripe.network; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

La API ya responde con `default-src 'none'` (salvo Swagger, `/api/docs`). Si añades un tercero (analítica, mapas…), agrégalo a la política.

## Salud y logs

- `GET /api/health` → 200 `{status, db, stripe, uptimeSegundos}` o 503 si la base no responde. Úsalo en el balanceador/hosting.
- Logs: una línea JSON por evento (`ts`, `nivel`, `contexto`, `requestId`, `mensaje`). Cada petición lleva un `x-request-id` (se respeta el entrante) que aparece en todos sus logs. No se registran cuerpos, cabeceras ni query strings.
- Los errores no controlados del backend (5xx) se registran con stack. Los del frontend se envían a `POST /api/telemetria/errores` (tope de 10 por minuto por IP) y quedan en el mismo log con contexto `ErrorFrontend`. Para un servicio tipo Sentry basta con inicializarlo en `main.ts` y en `GlobalErrorHandler`; hoy no se depende de ninguno.

## Respaldos

Programa un `pg_dump` diario con cron o el planificador del hosting y conserva varias copias (por ejemplo 14 días):

```bash
pg_dump -h HOST -U USUARIO -Fc -f bibliohub-$(date +%Y%m%d).dump bibliohubv1
pg_restore --list bibliohub-AAAAMMDD.dump > /dev/null   # verifica que el archivo se puede leer
```

Restaurar (con el backend detenido): `dropdb`/`createdb` y `pg_restore --no-owner -d bibliohubv1 ARCHIVO.dump`. Prueba la restauración en una base temporal de vez en cuando; un respaldo que nunca se restauró no está probado.

**Importante:** un respaldo en el mismo servidor no protege de perderlo. Copia los respaldos a otro sitio. Las portadas subidas viven en `apps/backend/uploads/` y también hay que respaldarlas.

## Seguridad de sesión y contraseñas

- **Contraseñas** (registro, cambio y restablecimiento; clientes y empleados): 8–72 caracteres, sin lista de contraseñas comunes, repeticiones ni secuencias simples. La regla vive en `apps/backend/src/common/validation/contrasena-segura.ts` y se replica en `apps/frontend/src/app/shared/utils/contrasena.ts`; si cambias una, cambia la otra. Las cuentas existentes con contraseñas cortas siguen entrando; la política aplica al establecer una nueva.
- **Bloqueo por cuenta**: 5 intentos fallidos desde el último acceso correcto bloquean la cuenta 15 minutos (HTTP 429), además del límite por IP. Al llegar al 5.º fallo el cliente recibe un correo si tiene uno registrado. Se calcula sobre `log_acceso`.

## Stripe en producción

Configura el webhook de Stripe apuntando a `https://TU-DOMINIO/api/pedidos/webhook` y copia su secreto a `STRIPE_WEBHOOK_SECRET`. Mientras se use el modo test no se cobra dinero real.

Eventos a suscribir en el webhook: `payment_intent.succeeded` (crea el pedido si el frontend no alcanzó a confirmarlo) y `payment_intent.payment_failed` (solo se registra en el log; el pedido se crea al cobrar, así que no hay nada que revertir). El frontend además confirma por `confirmar-pago`, por lo que el webhook es respaldo.

## SEO: sitemap, robots.txt y fichas de libros

- El backend sirve `GET /sitemap.xml` (páginas públicas y todos los libros activos) y `GET /robots.txt` **en la raíz**, fuera de `/api`. Sus URLs salen de `FRONTEND_URL`, que en producción debe ser el origen público del sitio (`https://tu-dominio`). El proxy del frontend debe reenviar esas dos rutas al backend (en nginx: `location = /sitemap.xml` y `location = /robots.txt` con `proxy_pass` al backend).
- Cada ficha de libro (`/libro/:id`) pone en el navegador su título, descripción, Open Graph, URL canónica y datos estructurados `Book` con la oferta. Eso lo leen los buscadores que ejecutan JavaScript (Google, Bing).
- **Prerender/SSR (evaluado, no incluido):** las vistas previas de WhatsApp, Facebook o X no ejecutan JavaScript, así que no verían esas etiquetas. Si importan, la opción de menor costo es prerender solo de `/libro/:id` o un endpoint que sirva el HTML con las etiquetas a esos rastreadores; el SSR completo de Angular cambiaría el despliegue.
- Tras publicar, envía `https://tu-dominio/sitemap.xml` en Google Search Console.

## Documentos legales

Términos, aviso de privacidad y devoluciones viven en `apps/frontend/src/app/features/legal/legal.contenido.ts` (rutas `/terminos`, `/privacidad`, `/devoluciones`). El texto es una base preliminar: antes de producción debe revisarlo alguien con conocimiento legal y entonces se pone `REVISADO_LEGALMENTE = true` para quitar el aviso. `NG_APP_CONTACTO_LEGAL` (correo para derechos ARCO) se muestra en los documentos si está definido.
