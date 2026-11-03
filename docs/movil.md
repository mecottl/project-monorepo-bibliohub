# App móvil (Flutter)

`apps/mobile` es la app para que el cliente haga sus pedidos en línea desde el teléfono. Usa la misma
API que la tienda web (`/api`). Vive en el monorepo pero **fuera de pnpm/Nx** (es un proyecto Dart): se
trabaja con los comandos de Flutter y el CI la verifica en el job `movil`.

## Requisitos

- Flutter estable (3.44 o superior) y, para compilar Android, el SDK de Android con las licencias
  aceptadas (`flutter doctor --android-licenses`).
- El backend corriendo (`pnpm --filter backend start:dev`, puerto 2077).

## Correr la app

```bash
cd apps/mobile
flutter pub get
flutter run                      # emulador o teléfono conectado
```

La URL de la API se elige al compilar:

| Destino                           | URL por defecto                                            |
| --------------------------------- | ---------------------------------------------------------- |
| Emulador de Android               | `http://10.0.2.2:2077/api` (el `localhost` del equipo)     |
| iOS simulador / web / escritorio  | `http://localhost:2077/api`                                |
| Teléfono físico o servidor remoto | `--dart-define=API_BASE_URL=http://IP-DEL-EQUIPO:2077/api` |

### Vista previa en el navegador (sin emulador)

```bash
flutter run -d web-server --web-port 4300 --release
```

El navegador exige CORS: agrega el origen a `CORS_ORIGINS` del backend
(`CORS_ORIGINS=http://localhost:4200,http://localhost:4300`). Se usa `--release` porque el modo debug
de Flutter web necesita un servicio de depuración que no siempre conecta.

## Autenticación

Pantallas `/login`, `/registro`, `/recuperar` y `/restablecer` (código del correo, o `?token=`). Usan los
mismos endpoints y reglas que la web (`/auth/*`): teléfono de 10 dígitos, contraseña segura
(`core/validation/contrasena.dart`, espejo de la política del backend) y bloqueo por intentos. Solo los
clientes abren sesión: si entra un empleado (admin/cajero) se revoca su token y se muestra un aviso. El
menú de la cuenta, en el inicio, cierra la sesión en este dispositivo o en todos.

## Ícono de la app

El ícono sale del logo de la marca (`assets/images/logo.png`). Para regenerarlo (Android adaptativo, monocromático de Android 13+ e iOS sin transparencia):

```bash
cd apps/mobile
dart run tool/generar_iconos.dart      # compone assets/icon/icono.png y primer_plano.png
dart run flutter_launcher_icons        # escribe los íconos de android/ e ios/
git checkout -- ios/Runner.xcodeproj/project.pbxproj   # la herramienta lo daña
```

El nombre visible (`BiblioHub`) está en `android:label` y en `CFBundleDisplayName`.

## Pantalla de carga

La app abre en `/splash` (`features/splash`): restaura la sesión y precarga el inicio, dura entre 600 ms y 5 s y pasa sola al inicio con un fundido; no tiene botón. Antes de que arranque Flutter se ve la pantalla nativa (mismo fondo y logo, en claro y oscuro). Se regenera con:

```bash
cd apps/mobile
dart run tool/generar_iconos.dart      # también compone assets/splash/
dart run flutter_native_splash:create
```

## Mi cuenta

La pestaña **Cuenta** (`/cuenta`, solo clientes con sesión; sin ella lleva al login y regresa) reúne: **datos personales** (nombre y correo; el teléfono es el usuario y no se edita), **puntos** (saldo, cómo se ganan y se usan, e historial), **direcciones** (agregar, editar, hacer principal y eliminar), **tarjetas guardadas** (predeterminada, eliminar y agregar una nueva con el PaymentSheet de Stripe en modo guardar, sin cobrar) y **cambio de contraseña** (mismas reglas que el registro; el servidor cierra las demás sesiones). Desde ahí también se cierra la sesión, en este dispositivo o en todos. Todo usa los endpoints `/cuenta/*` y `/direcciones` de la web.

## Mis pedidos

`/cuenta/pedidos` junta los pedidos en línea (`/pedidos`) y las compras en la tienda física (`/cuenta/compras-tienda`) del más reciente al más antiguo; si falla la parte de tienda se ve igual el historial en línea. Cada pedido en curso muestra su avance ("Paso 2 de 4"). El detalle (`/cuenta/pedidos/:origen/:id`) trae la línea de tiempo de estados (recibido, en preparación, listo, enviado —solo en envíos a domicilio— y entregado; o cancelado), los libros, los totales, la entrega, la dirección y el estado de pago. Se actualiza con pull-to-refresh. Tras pagar, la confirmación enlaza con "Ver mi pedido".

## Lista de deseos

Cada tarjeta de libro y la ficha tienen un corazón (`/lista-deseos`; el estado de todos los corazones viene de `/lista-deseos/ids`). Cambia al instante y, si el servidor falla, vuelve a como estaba y avisa. A un visitante se le invita a iniciar sesión (y regresa a donde estaba) en lugar de obligarlo. `/cuenta/deseos` lista los libros guardados, cada uno con "Mover al carrito" (lo agrega al carrito y lo quita de la lista; si no cabe por stock se queda en la lista) y quitar.

## Compra y pago con Stripe

El carrito lleva a `/checkout` (`features/checkout`). El cliente con sesión pasa por **Entrega → Puntos → Pago**; el invitado (sin cuenta, teléfono y correo opcionales) por **Datos y entrega → Pago**, igual que la web (#49). Los totales los calcula siempre el servidor (`/pedidos/checkout/totales`), la app solo los muestra. Al terminar se abre `/pedido-confirmado` con el número de orden (los primeros 8 caracteres del id del pedido).

El pago usa `flutter_stripe`:

- **Tarjeta guardada** (la predeterminada llega preseleccionada): el servidor crea el cobro con `metodoPagoId` y la app lo confirma con `confirmPayment`.
- **Tarjeta nueva:** se escribe en el PaymentSheet de Stripe; si el cliente marca "Guardar", el cobro se crea con `guardarTarjeta` y Stripe la deja guardada.
- Tras el cobro, la app llama a `/pedidos/confirmar-pago` (o `/pedidos/invitado/confirmar-pago`) con el `paymentIntentId`: el backend lo verifica con Stripe y crea el pedido, igual que la web. Si esa llamada falla después de cobrar, la app ofrece "Confirmar pedido" y no vuelve a cobrar.
- El backend no necesitó cambios: PaymentSheet solo requiere el `clientSecret` porque las tarjetas guardadas las muestra la propia pantalla de pago (no hace falta ephemeral key ni customer session).

La llave **pública** de Stripe se pasa al compilar; la secreta vive solo en el backend:

```bash
flutter run --dart-define=STRIPE_PUBLISHABLE_KEY=pk_test_...
```

Sin ella, el pago muestra que no está configurado. En modo prueba sirven las [tarjetas de prueba de Stripe](https://docs.stripe.com/testing) (por ejemplo `4242 4242 4242 4242`, cualquier fecha futura y CVC). En Android, `MainActivity` es una `FlutterFragmentActivity` y los temas heredan de Material (requisitos de PaymentSheet).

## Verificación

```bash
dart format .
flutter analyze
flutter test
```

## Secretos

La app no guarda llaves en el repositorio: la URL de la API y, más adelante, la llave pública de Stripe
se pasan con `--dart-define`.
