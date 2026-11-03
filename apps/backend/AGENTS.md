# BiblioHub Backend — Convenciones para agentes de código

NestJS + TypeORM + PostgreSQL. Sigue estas convenciones en cualquier código nuevo.

## Estructura de módulos

Cada módulo de negocio vive en `src/modules/<nombre>/`, con subcarpetas según lo que
necesite (no todos los módulos tienen las 5):

- `controllers/` — un controller por módulo, decorado con `@ApiTags`
- `services/` — lógica de negocio, inyectado con `@InjectRepository`
- `dto/` — un DTO por operación (`create-x.dto.ts`, `update-x.dto.ts`, `query-x.dto.ts`),
  usando `class-validator` y `@ApiProperty`/`@ApiPropertyOptional` de Swagger
- `interfaces/` — tipos TypeScript propios del módulo (respuestas paginadas, tipos
  derivados de entidades)
- `strategies/` — solo en `auth/`; decoradores y guards viven en `common/auth/`
- `infra/` — patrón de abstracción de infraestructura (ver `infra/storage/`,
  interfaz + implementación intercambiable vía variable de entorno). Sigue este mismo
  patrón para cualquier otra pieza de infraestructura externa (email, colas, etc.)

Las entidades TypeORM viven en `entities/` de su módulo dueño (p. ej. `Libro` en
`catalogo/entities/`); se registran en `src/config/typeorm.config.ts`. Otro módulo que las necesite
las importa por alias, sin duplicarlas.

## Capas y alias de importación

- `@common/*` (`src/common/`): transversal sin dominio. `common/auth/` tiene `@Roles`, `@CurrentUser`,
  `@Public`, `JwtAuthGuard`, `RolesGuard` y `JwtPayload`.
- `@infra/*` (`src/infra/`): proveedores externos con interfaz + implementación (`email/`, `storage/`).
- `@config/*`, `@modules/*`. Dentro de un mismo módulo se usan rutas relativas cortas.
- Red de seguridad: `pnpm test:e2e` (arranque, mapa de rutas/roles con snapshot, humo HTTP). Si
  cambias rutas o roles a propósito, actualiza el snapshot con `pnpm test:e2e -u`.

## Roles y permisos

- `@Roles('admin')`, `@Roles('admin', 'cajero')` sobre el método del controller.
- Sin decorador `@Roles`, el endpoint es accesible para cualquier usuario autenticado
  (`RolesGuard` es permisivo por defecto — revisa `AGENTS.md` raíz para la asimetría con
  frontend).
- `RolesGuard` y `JwtAuthGuard` ya están registrados globalmente vía `APP_GUARD` en
  `app.module.ts` — no los agregues por módulo.

## DTOs y validación

- `class-validator` para validación (`@IsString`, `@IsOptional`, `@IsIn`, etc.), nunca
  validación manual en el service.
- `@IsOptional()` antes de otros validadores permite que el campo llegue como `null` o
  `undefined` sin fallar — úsalo para campos que puedan "borrarse" explícitamente
  (ver `UpdateClienteDto.nombre` como referencia).
- Un DTO nunca debe exponer un campo derivado/calculado como editable (ejemplo real:
  `puntosSaldo` se quitó de `UpdateClienteDto` a propósito — ver reglas de negocio en
  `AGENTS.md` raíz).

## Transacciones

Cuando una operación toca más de una tabla y ambas escrituras deben ser atómicas (ej.
actualizar un saldo Y registrar el movimiento que lo explica), usa
`this.dataSource.transaction(async (manager) => { ... })` — ver
`ClientesService.ajustarPuntos()` como referencia de patrón.

Para lógica ya escrita como función de PostgreSQL (ver `db/bibliohub_estructura.sql`),
prefiere llamarla vía SQL crudo (`dataSource.query('SELECT nombre_funcion(...)', [params])`)
en vez de reimplementarla en TypeORM — ya está escrita, probada, y evita duplicar lógica de
negocio en dos lugares.

## Manejo de errores

- `NotFoundException`, `BadRequestException`, `ConflictException`, `ForbiddenException` de
  `@nestjs/common` — nunca lanzar errores genéricos ni devolver `null` silenciosamente.
- Si una operación puede violar un `CHECK` constraint de Postgres (ej. saldo no negativo),
  valida la condición en el service ANTES del `UPDATE`/`INSERT`, para devolver un
  `BadRequestException` con mensaje claro en vez de dejar que el error crudo de Postgres
  llegue como 500.

## TypeScript

- Evita `any`: usa las interfaces de `interfaces/` o los tipos de las entidades (convención del equipo; no hay linter que lo marque).

## Antes de dar por buena una regla de negocio

Revisa `db/bibliohub_estructura.sql` (funciones, triggers, constraints) y el resumen de
reglas de negocio en el `AGENTS.md` raíz. Si necesitas el detalle completo de una regla que
solo está resumida ahí, pregúntalo explícitamente — la versión extendida vive en un
documento fuera de este repo (Google Drive del proyecto), a la que Claude Code no tiene
acceso directo.
## Límites entre módulos

Convención (ya no hay linter que la imponga; se revisa en el PR): no importar `controllers/`, `dto/` o `interfaces/` de otro módulo, no salir de la carpeta del módulo con `../../` y que `common/`/`infra/` no dependan de servicios ni controllers. Entre módulos solo se usan `entities/`, `services/` y el `*.module` por alias `@modules/...` (no se usan barrels `index.ts`: con entidades que se referencian entre sí provocan ciclos de carga).

## Frontera cuenta / clientes

`cuenta` es la fachada "mi cuenta" del cliente autenticado: opera sobre su propio `Cliente`/`Sesion`, y para historial de puntos y compras usa `ClientesService.movimientosPuntos` y `VentasService.listarPorCliente/obtenerDeCliente` en vez de repositorios ajenos. Los parámetros se leen con `ConfiguracionService` y Stripe con `StripeService`.

## Reglas de dinero y puntos

El cálculo de totales de un pedido en línea vive solo en SQL: `calcular_totales_pedido()` (solo lectura) la usan la vista previa del checkout (`CheckoutService`) y `confirmar_pedido_linea()`. No lo repliques en TypeScript. `pnpm test:e2e` incluye `test/paridad-sql.e2e-spec.ts`, que prueba estas funciones, `confirmar_venta_pos()` y `cancelar_venta()` dentro de transacciones que se revierten (requiere la base del `.env`).

## Migraciones de base de datos

Archivos SQL en `apps/backend/migrations/` (`AAAA-MM-DD_nombre.sql`), con tabla de control `schema_migrations` (nombre + checksum).

- `pnpm --filter backend migrar` aplica las pendientes en orden, cada una en su transacción; `migrar:estado` las lista.
- Una migración ya aplicada no se edita (el script falla si cambia su checksum): agrega una nueva.
- Base nueva: cargar `db/bibliohub_estructura.sql` y correr `migrar:baseline` (marca las existentes como aplicadas).
- Tras migrar, regenerar el volcado: `pnpm --filter backend db:dump` (necesita `pg_dump` en el PATH o `PG_DUMP=ruta`).
- Las migraciones deben ser reproducibles; las funciones se definen con `CREATE OR REPLACE`.

## Bitácora (auditoría)

`BitacoraService.registrar({ accion, entidad, entidadId, antes, despues })` guarda quién (empleado del JWT, tomado del contexto de la petición vía `ActorInterceptor`) hizo qué, con IP. Úsalo al añadir acciones sensibles (dinero, puntos, stock, precios, empleados, configuración, cancelaciones). Si registrar falla no rompe la operación. La API solo expone lectura (`GET /bitacora`, admin). Acciones ya cubiertas: ajuste de puntos, cambios de precio/stock mínimo/activo de libros, bajas de libro, movimientos de inventario, cancelación de ventas y pedidos, alta y cambios de empleados, cambios de configuración.

## Datos internos en respuestas

`OcultarDatosInternosInterceptor` (global) quita `precioCosto` y `stockMinimo` de cualquier respuesta que no sea para un admin o cajero, aunque el libro venga anidado (carrito, lista de deseos, pedidos). Para que funcione en rutas `@Public` (catálogo), `JwtAuthGuard` identifica al usuario si llega un token válido, sin bloquear si es inválido. Un campo interno nuevo se agrega a `CAMPOS_INTERNOS` en `common/auth/ocultar-datos-internos.interceptor.ts`.
