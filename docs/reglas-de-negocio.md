# Reglas de negocio

Resumen de cómo funciona el sistema, extraído del código y del esquema. Si este documento contradice
a `db/bibliohub_estructura.sql` (funciones, triggers, constraints), manda el SQL y hay que corregir
este archivo. Los valores configurables viven en la tabla `configuracion` (valores por defecto en
`apps/backend/seed/configuracion.sql`).

## 1. Clientes

El teléfono (10 dígitos) es el identificador único de un cliente en tienda física y en línea; nunca se
duplica. Un cliente puede estar en tres estados:

1. **Solo teléfono:** lo crea el mostrador (venta del POS) o un admin. No tiene nombre, contraseña ni
   cuenta activa, y ya acumula puntos.
2. **Cuenta activada:** el mismo teléfono se registra en línea (`POST /auth/registro-cliente`). Se
   activa sin perder sus puntos.
3. **Registro directo:** si el teléfono no existía, el registro exige nombre. Es el único caso en que
   el nombre es obligatorio.

**Compra como invitado.** No exige sesión ni teléfono. Con un teléfono libre (o de un cliente «solo
teléfono») la compra se liga a ese cliente y acumula puntos. Sin teléfono, o con el de una cuenta
registrada, se usa un cliente técnico propio de la compra, para no tocar el carrito, las direcciones
ni los puntos de esa cuenta. Un invitado no canjea puntos ni guarda tarjetas.

## 2. Puntos de lealtad

- `cliente.puntos_saldo` es un caché; la fuente de verdad es `transaccion_puntos` (`ganado` o
  `canjeado`), de la que el saldo siempre se puede recalcular.
- **Acumulación:** `tasa_puntos_acumulacion` (hoy 10): 1 punto por cada 10 MXN del total pagado.
- **Canje:** `tasa_puntos_canje` (hoy 1): 1 punto descuenta 1 MXN. El canje es opcional, no puede
  superar el saldo ni el subtotal, y no hay mínimo.
- **Niveles:** Bronce, Plata y Oro según las compras de los últimos 12 meses (ventas en tienda y pedidos
  en línea pagados, sin cancelados y sin lo devuelto; función SQL `nivel_cliente`). Umbrales y
  multiplicadores en configuración (`nivel_plata_desde` 3000 y ×1.25, `nivel_oro_desde` 8000 y ×1.5; Bronce
  ×1). El multiplicador se aplica a los puntos que se ganan en compras nuevas
  (`confirmar_venta_pos` y `calcular_totales_pedido`); el nivel se muestra en Mis puntos, Mi perfil y la
  ficha del cliente.
- **Caducidad:** `dias_expiracion_puntos` (0 = los puntos no caducan, que es el valor por defecto). Con un
  valor mayor, lo ganado que no se usó vence esos días después; los canjes gastan primero lo más antiguo
  (FIFO). El vencimiento se registra como un movimiento `canjeado` con concepto «Puntos vencidos» (así el
  saldo sigue siendo recalculable desde `transaccion_puntos`) y corre al arrancar el sistema, cada 6 horas y
  con el botón de Configuración (`POST /puntos/vencer`). Al activarla, los puntos ya más antiguos que el
  plazo vencen en la siguiente corrida. `dias_aviso_expiracion` (30) define el aviso previo: el cliente ve
  cuántos puntos vencen y cuándo en Mis puntos.
- Los parámetros del programa se editan en Configuración → Programa de puntos (solo admin).
- **Únicas vías válidas para modificar el saldo,** todas transaccionales: `confirmar_venta_pos()`,
  `confirmar_pedido_linea()` y `POST /clientes/:id/ajuste-puntos` (solo admin, con concepto
  obligatorio). Escribir `puntos_saldo` por otra vía rompe la integridad.
- Cancelar una venta o un pedido revierte los puntos ganados y devuelve los canjeados; el saldo se
  recalcula desde el historial.

## 3. Venta en tienda (POS)

`POST /ventas` llama a la función SQL `confirmar_venta_pos()`, que en una transacción valida el stock
(`FOR UPDATE`), calcula subtotal, descuento y total, descuenta existencias, inserta venta y detalle y
registra los puntos. El precio de cada línea sale siempre de `libro.precio_venta`, nunca del cliente
HTTP.

- **Medios de pago:** efectivo, o tarjeta mediante terminal Stripe (simulada en modo de prueba, detrás
  de la interfaz `PagoPresencial`). La venta solo se confirma si el cobro se aprueba.
- Un canje inválido llega como error de negocio (400 «puntos insuficientes»), no como 500.
- **Cancelar una venta** (`POST /ventas/:id/cancelar`, solo admin) repone el stock y revierte los
  puntos.

### Devoluciones parciales

- `POST /devoluciones` devuelve N unidades de uno o más libros de una **venta en tienda** (admin y cajero) o de un **pedido en línea entregado y pagado** (solo admin). Se registra en `devolucion` y `detalle_devolucion` (inmutables).
- **Reembolso proporcional a lo pagado:** precio × (1 − descuento por puntos / subtotal). El envío y los puntos canjeados como descuento no se reembolsan en una devolución parcial; la suma de devoluciones nunca excede lo pagado por la mercancía.
- **Stock:** se repone con un movimiento de inventario `entrada` (motivo «Devolución»).
- **Puntos:** se revierten los puntos ganados en la misma proporción (insertando un movimiento `canjeado` en `transaccion_puntos`), sin pasar de los que faltan por revertir ni del saldo actual del cliente.
- **Dinero:** ventas con tarjeta y pedidos en línea se reembolsan por Stripe (`refunds` con el monto parcial; idempotente); en efectivo, la devolución se descuenta del efectivo esperado del turno abierto de quien la registra (si no tiene turno abierto, se rechaza).
- **Reglas:** solo lo comprado y no devuelto, dentro del plazo `dias_devolucion` (configuración, 15 por defecto) contado desde la compra. Una venta o pedido con devoluciones ya no se puede cancelar completo.
- Las devoluciones aparecen en el historial de ventas (detalle), en el detalle de compra del cliente y en el reporte «Devoluciones del período».

### Caja y turnos (corte de caja)

- Para cobrar en el POS hay que tener un **turno abierto** (`POST /caja/turnos` con el fondo inicial); sin turno, `POST /ventas` responde 400. Cada empleado tiene como máximo un turno abierto (índice único parcial en `turno_caja`).
- Cada venta queda ligada al turno en que se cobró (`venta.turno_id`); al cancelarla se guarda el turno en el que se devolvió el dinero (`venta.turno_cancelacion_id`).
- **Efectivo esperado** = fondo inicial + ventas en efectivo del turno (no canceladas) − efectivo devuelto en este turno por ventas de otros turnos. Las ventas con tarjeta se reportan aparte y no entran al efectivo.
- Al cerrar (`POST /caja/turnos/:id/cerrar`) se guarda el corte: esperado, contado, diferencia y notas; un turno cerrado no se reabre ni se vuelve a cerrar.
- El administrador ve los cortes de todos y el cajero solo los suyos; cada quien cierra su propio turno (el admin puede cerrar cualquiera).

## 4. Pedido en línea

1. El cliente arma su carrito (para invitados vive en el navegador).
2. `POST /pedidos/checkout` calcula los totales en el servidor y crea un PaymentIntent de Stripe (modo
   de prueba, por lo que los pagos son simulados). El pedido **no existe todavía**.
3. Al cobrarse, el pedido se crea con `confirmar_pedido_linea()`, ya sea por `confirmar-pago` (lo
   llama el frontend) o por el webhook de Stripe. Ambas rutas son idempotentes.
4. Un pago fallido no crea nada: no hay pedido, stock ni puntos que revertir.

**Envío:** costo `costo_envio_default` (hoy 80 MXN), gratis desde `envio_gratis_desde` (hoy 500).
Recoger en tienda no lleva costo.

**Estados:** `recibido → en_preparacion → listo → (enviado, solo envío a domicilio) → entregado`.
No se puede retroceder. Solo un admin cambia el estado y puede cancelar.

**Cancelar** un pedido no entregado repone el stock, revierte los puntos y, si ya estaba pagado,
reembolsa en Stripe (idempotente). Un pedido entregado o ya cancelado no se cancela de nuevo.

## 5. Proveedores y compras

- Un pedido de compra pasa por `pendiente`, `enviado`, `recibido_parcial`, `recibido` y `cancelado`.
- Cada línea guarda el precio de costo pactado; de ahí sale el historial de precios por proveedor y
  libro (`GET /proveedores/historial-precios`, sin pedidos cancelados).
- La recepción informa la cantidad **total acumulada** recibida por línea, no un incremento. El
  trigger `trg_fn_recepcion_compra` suma la diferencia al `stock_actual`, así que soporta entregas
  parciales sin lógica extra en la aplicación.

## 6. Roles y datos visibles

- `empleado.rol` es `admin` o `cajero`; un cliente siempre tiene rol `cliente`.
- El cajero opera el POS y consulta inventario y clientes en solo lectura; no ajusta stock, no
  cancela ventas ni edita clientes.
- **Asimetría a recordar:** en el backend, un endpoint sin `@Roles(...)` deja pasar a cualquier
  usuario autenticado; en el frontend, una ruta sin `data.roles` no deja pasar a nadie. Hay que
  declarar los roles explícitamente en ambos lados.
- Un interceptor global quita `precioCosto` y `stockMinimo` de las respuestas a quien no sea admin o
  cajero.
- El stock mínimo de cada libro dispara la alerta de «stock bajo» (stock actual menor o igual al
  mínimo).
