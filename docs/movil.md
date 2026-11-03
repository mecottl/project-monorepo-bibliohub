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

## Verificación

```bash
dart format .
flutter analyze
flutter test
```

## Secretos

La app no guarda llaves en el repositorio: la URL de la API y, más adelante, la llave pública de Stripe
se pasan con `--dart-define`.
