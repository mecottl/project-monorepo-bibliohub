# BiblioHub Mobile — Convenciones para agentes de código

App Flutter (Dart) para que el **cliente** haga sus pedidos en línea. Consume la misma API NestJS
que la tienda web; los empleados (admin/cajero) usan la web. Estado: Riverpod 3, rutas: go_router,
HTTP: dio. Cómo correrla: `docs/movil.md`.

## Estructura (`lib/`)

- `core/` — transversal sin dominio: `config/` (entorno), `http/` (cliente Dio y `ApiException`),
  `auth/` (token seguro y sesión), `router/` (go_router y rutas protegidas), `theme/` (tokens).
- `domain/<area>/` — modelos y servicios de API (uno por área, como `domain/` del frontend web).
- `features/<pantalla>/` — pantallas y widgets propios; consumen `domain/` por providers.
- `widgets/` — widgets compartidos entre pantallas (portada, tarjeta de libro, error con reintento); pueden usar `core/` y `domain/`.
- `core/` no importa `features/`; las features no se importan entre sí.

## Reglas

- Textos de interfaz en español. Nombres de código en español, igual que el resto del repositorio.
- Colores y tipografía solo desde el tema (`context.colores`, `Theme.of(context).textTheme`);
  nunca `Color(0x…)` suelto en pantallas. Los tokens son los de `apps/frontend/src/styles/variables.css`.
- Toda llamada a la API pasa por `dioProvider`; los errores se muestran con `ApiException.desde(e)`.
- Un provider que falla muestra el error y deja reintentar: no hay reintento automático (`sinReintentos`).
- Accesibilidad: objetivos táctiles ≥ 48 dp, contraste AA, `Semantics` en encabezados y controles
  sin texto, y que el texto escale con el sistema.
- Una pantalla de cliente que exija sesión se agrega a `rutasProtegidas` (`core/router/app_router.dart`).

## Verificación

`dart format .`, `flutter analyze` y `flutter test` deben quedar limpios (los corre el CI, job `movil`).
