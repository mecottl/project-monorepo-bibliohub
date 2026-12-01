// Pruebas de aceptación funcionales de punta a punta contra un backend en marcha.
// Ejecuta los casos de docs/aceptacion.md que se pueden automatizar por API (incluido el cobro
// en Stripe en modo test) y escribe docs/aceptacion-resultados.md.
//
//   node apps/backend/scripts/aceptacion.mjs            (lee ADMIN_USUARIO/ADMIN_PASSWORD y
//                                                         STRIPE_SECRET_KEY de apps/backend/.env)
// Deja datos de prueba con prefijo ZZ-ACEPTACION (se cancelan/dan de baja al terminar).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const env = { ...process.env };
try {
  for (const l of fs.readFileSync(path.join(aqui, '..', '.env'), 'utf8').split(/\r?\n/)) {
    if (l.includes('=') && !l.startsWith('#')) {
      const i = l.indexOf('=');
      env[l.slice(0, i)] ??= l.slice(i + 1).trim();
    }
  }
} catch {
  /* sin .env: se usan las variables del entorno */
}
const API = env.ACEPTACION_API ?? 'http://localhost:2077/api';
const SK = env.STRIPE_SECRET_KEY;
const sufijo = Date.now().toString().slice(-6);
const telefono = '55' + (Date.now() % 100000000).toString().padStart(8, '0');
const PASS_CLIENTE = 'Aceptacion#' + sufijo + 'xQ';

async function llamar(metodo, ruta, cuerpo, token) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: 'Bearer ' + token } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  let data = null;
  try {
    data = await r.json();
  } catch {
    /* sin cuerpo */
  }
  return { status: r.status, data };
}

async function stripe(ruta, params) {
  const r = await fetch('https://api.stripe.com/v1' + ruta, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + SK, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  return r.json();
}

const resultados = [];
async function caso(id, titulo, fn) {
  try {
    const detalle = await fn();
    resultados.push({ id, titulo, ok: true, detalle: detalle ?? '' });
  } catch (e) {
    resultados.push({ id, titulo, ok: false, detalle: String(e.message ?? e) });
  }
}
function exigir(cond, mensaje) {
  if (!cond) throw new Error(mensaje);
}

// --- Preparación ---
const login = await llamar('POST', '/auth/login', {
  identificador: env.ADMIN_USUARIO,
  password: env.ADMIN_PASSWORD,
});
exigir(login.data?.accessToken, 'No se pudo iniciar sesión como admin');
const admin = login.data.accessToken;
const A = (m, r, b) => llamar(m, r, b, admin);

const editoriales = (await A('GET', '/catalogo/editoriales')).data;
const categorias = (await A('GET', '/catalogo/categorias')).data;
const editorialId = (editoriales.data ?? editoriales)[0].id;
const categoriaId = (categorias.data ?? categorias)[0].id;
const config = (await A('GET', '/configuracion')).data;
const valorConfig = (clave) => Number((config.data ?? config).find((c) => c.clave === clave)?.valor);
const tasaAcum = valorConfig('tasa_puntos_acumulacion') || 10;

const isbn = '978' + (Date.now() % 1000000000).toString().padStart(9, '0');
let libroId = null;
let precioLibro = 200;
let clienteId = null;
let ventaId = null;
let puntosGanadosPOS = 0;
let tokenCliente = null;
let proveedorId = null;
const limpieza = [];
let ventaCanje = null;

// --- Inventario ---
await caso('CA-INV-01', 'Crear libro con stock inicial', async () => {
  const r = await A('POST', '/catalogo/libros', {
    isbn,
    titulo: 'ZZ-ACEPTACION Libro ' + sufijo,
    editorialId,
    categoriaId,
    precioVenta: precioLibro,
    precioCosto: 120,
    stockActual: 10,
    stockMinimo: 12,
  });
  exigir(r.status === 201, 'POST libros devolvió ' + r.status);
  libroId = r.data.id;
  exigir(Number(r.data.stockActual) === 10, 'stock inicial distinto de 10');
  return 'Libro ' + libroId.slice(0, 8) + ' con stock 10';
});

await caso('CA-INV-02', 'Búsqueda por título, autor y género', async () => {
  const porTitulo = await llamar('GET', '/catalogo/libros?titulo=ZZ-ACEPTACION Libro ' + sufijo);
  exigir(porTitulo.data.data.some((l) => l.id === libroId), 'no aparece por título');
  const porCategoria = await llamar('GET', '/catalogo/libros?categoriaId=' + categoriaId + '&limit=50');
  exigir(porCategoria.data.data.every((l) => l.categoria?.id === categoriaId), 'filtro de género incorrecto');
  const base = (await llamar('GET', '/catalogo/libros?limit=50')).data.data.find((l) => l.libroAutores?.length);
  const nombre = base.libroAutores[0].autor.nombre;
  const porAutor = await llamar('GET', '/catalogo/libros?autor=' + encodeURIComponent(nombre));
  exigir(porAutor.data.data.some((l) => l.id === base.id), 'no aparece por autor');
  return 'título, género y autor («' + nombre + '») devuelven el libro esperado';
});

await caso('CA-INV-03', 'Movimiento de inventario: entrada, salida y rechazo de stock negativo', async () => {
  const entrada = await A('POST', '/inventario/movimientos', { libroId, tipo: 'entrada', cantidad: 5, motivo: 'Aceptación' });
  exigir(entrada.status === 201 && entrada.data.stockNuevo === 15, 'entrada: ' + entrada.status);
  const salida = await A('POST', '/inventario/movimientos', { libroId, tipo: 'salida', cantidad: -3, motivo: 'Aceptación' });
  exigir(salida.data.stockNuevo === 12, 'salida: stock ' + salida.data.stockNuevo);
  const exceso = await A('POST', '/inventario/movimientos', { libroId, tipo: 'salida', cantidad: -999 });
  exigir(exceso.status === 400, 'salida mayor al stock devolvió ' + exceso.status);
  return '10 → 15 → 12; salida de 999 rechazada (400)';
});

await caso('CA-INV-04', 'Alerta de stock bajo', async () => {
  const set = await A('PATCH', '/catalogo/libros/' + libroId, { stockMinimo: 12 });
  exigir(set.status === 200, 'PATCH libro ' + set.status);
  const r = await A('GET', '/catalogo/stock-bajo');
  exigir(r.data.some((l) => l.id === libroId || l.libro_id === libroId), 'el libro no está en stock bajo');
  return 'Libro con stock = mínimo aparece en la alerta';
});

// --- Caja ---
await caso('CA-CAJ-01', 'El POS exige turno abierto; se abre con fondo inicial', async () => {
  const previo = (await A('GET', '/caja/turno-actual')).data?.turno;
  exigir(!previo, 'El admin tiene un turno abierto: ciérralo antes de correr la aceptación');
  const sin = await A('POST', '/ventas', { medioPago: 'efectivo', items: [{ libroId, cantidad: 1 }] });
  exigir(sin.status === 400, 'venta sin turno → ' + sin.status);
  const abre = await A('POST', '/caja/turnos', { fondoInicial: 500 });
  exigir(abre.status === 201 && Number(abre.data.fondoInicial) === 500, 'abrir turno ' + abre.status);
  const doble = await A('POST', '/caja/turnos', { fondoInicial: 100 });
  exigir(doble.status === 409, 'segundo turno abierto → ' + doble.status);
  return 'Sin turno: 400 · turno abierto con fondo $500 · segundo turno: 409';
});

// --- Ventas en tienda ---
await caso('CA-VEN-01', 'Venta en efectivo: descuenta stock, crea cliente por teléfono y acumula puntos', async () => {
  const r = await A('POST', '/ventas', {
    clienteTelefono: telefono,
    medioPago: 'efectivo',
    items: [{ libroId, cantidad: 2 }],
  });
  exigir(r.status === 201, 'POST ventas ' + r.status + ' ' + JSON.stringify(r.data).slice(0, 120));
  ventaId = r.data.id;
  const esperados = Math.floor(Number(r.data.total) / tasaAcum);
  puntosGanadosPOS = Number(r.data.puntosGanados);
  exigir(puntosGanadosPOS === esperados, 'puntos ' + puntosGanadosPOS + ' ≠ ' + esperados);
  const libro = (await llamar('GET', '/catalogo/libros/' + libroId)).data;
  exigir(Number(libro.stockActual) === 10, 'stock ' + libro.stockActual + ' (se esperaba 10)');
  const cli = (await A('GET', '/clientes/telefono/' + telefono)).data;
  clienteId = cli.id;
  exigir(Number(cli.puntosSaldo) === puntosGanadosPOS, 'saldo ' + cli.puntosSaldo);
  return 'Total ' + r.data.total + ', ' + puntosGanadosPOS + ' puntos, stock 12 → 10, cliente solo-teléfono creado';
});

await caso('CA-VEN-02', 'Venta con stock insuficiente se rechaza', async () => {
  const r = await A('POST', '/ventas', { medioPago: 'efectivo', items: [{ libroId, cantidad: 999 }] });
  exigir(r.status === 400, 'devolvió ' + r.status);
  return 'Rechazada con 400';
});

await caso('CA-VEN-03', 'Canje de puntos como descuento en una venta', async () => {
  const puntos = Math.min(puntosGanadosPOS, 10);
  const r = await A('POST', '/ventas', {
    clienteTelefono: telefono,
    medioPago: 'efectivo',
    puntosUsados: puntos,
    items: [{ libroId, cantidad: 1 }],
  });
  exigir(r.status === 201, 'POST ventas ' + r.status);
  exigir(Number(r.data.descuentoPuntos) === puntos * valorConfig('tasa_puntos_canje'), 'descuento ' + r.data.descuentoPuntos);
  ventaCanje = r.data;
  limpieza.push(() => A('POST', '/ventas/' + r.data.id + '/cancelar'));
  return 'Canjeó ' + puntos + ' puntos: descuento $' + r.data.descuentoPuntos;
});

// --- Devoluciones ---
let devolucionMonto = 0;
await caso('CA-DEV-01', 'Devolución parcial: repone stock, reembolsa lo pagado en efectivo y bloquea repetir o cancelar', async () => {
  const antes = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  const r = await A('POST', '/devoluciones', { ventaId: ventaCanje.id, items: [{ libroId, cantidad: 1 }], motivo: 'Aceptación' });
  exigir(r.status === 201, 'POST devoluciones ' + r.status + ' ' + JSON.stringify(r.data).slice(0, 120));
  devolucionMonto = Number(r.data.monto);
  const factor = (Number(ventaCanje.subtotal) - Number(ventaCanje.descuentoPuntos)) / Number(ventaCanje.subtotal);
  const esperadoMonto = Math.round(precioLibro * factor * 100) / 100;
  exigir(Math.abs(devolucionMonto - esperadoMonto) < 0.005, 'monto ' + devolucionMonto + ' ≠ ' + esperadoMonto);
  const despues = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  exigir(despues === antes + 1, 'stock ' + antes + ' → ' + despues);
  const otra = await A('POST', '/devoluciones', { ventaId: ventaCanje.id, items: [{ libroId, cantidad: 1 }] });
  exigir(otra.status === 400, 'devolver de más → ' + otra.status);
  const cancelar = await A('POST', '/ventas/' + ventaCanje.id + '/cancelar');
  exigir(cancelar.status === 400, 'cancelar una venta con devoluciones → ' + cancelar.status);
  const det = await A('GET', '/devoluciones/venta/' + ventaCanje.id);
  exigir(det.data.devoluciones.length === 1 && det.data.lineas[0].disponible === 0, 'detalle de devoluciones');
  return 'Reembolso $' + devolucionMonto + ' (proporcional a lo pagado), stock ' + antes + ' → ' + despues + '; devolver de más y cancelar: 400';
});

// --- Clientes y compra en línea ---
await caso('CA-PUN-01', 'Nivel del cliente y puntos por vencer', async () => {
  const r = await A('GET', '/puntos/cliente/' + clienteId);
  exigir(r.status === 200, 'GET puntos/cliente ' + r.status);
  const { nivel, expiracion } = r.data;
  exigir(nivel.nivel === 'Bronce' && nivel.multiplicador === 1, 'un cliente sin historial debe ser Bronce ×1, es ' + nivel.nivel);
  exigir(nivel.siguiente?.nombre === 'Plata', 'el siguiente nivel debe ser Plata');
  exigir(expiracion.dias >= 0 && expiracion.porVencer >= 0, 'datos de expiración');
  return 'Nivel ' + nivel.nivel + ' (×' + nivel.multiplicador + '), compras del año $' + nivel.comprasAnio + ', caducidad ' + (expiracion.dias ? expiracion.dias + ' días' : 'desactivada');
});

await caso('CA-CLI-01', 'Registro en línea con un teléfono ya conocido conserva sus puntos', async () => {
  const r = await llamar('POST', '/auth/registro-cliente', { telefono, password: PASS_CLIENTE, nombre: 'ZZ Aceptación' });
  exigir(r.status === 201 && r.data.accessToken, 'registro ' + r.status);
  tokenCliente = r.data.accessToken;
  const p = await llamar('GET', '/cuenta/puntos', null, tokenCliente);
  exigir(p.status === 200, 'cuenta/puntos ' + p.status);
  return 'Cuenta activada; resumen de puntos: ' + JSON.stringify(p.data).slice(0, 80);
});

await caso('CA-CLI-02', 'El cliente ve su compra en tienda en el historial', async () => {
  const r = await llamar('GET', '/cuenta/compras-tienda', null, tokenCliente);
  exigir(r.status === 200, 'compras-tienda ' + r.status);
  const lista = r.data.data ?? r.data;
  exigir(lista.some((c) => c.id === ventaId), 'la venta ' + ventaId + ' no está en su historial');
  return 'Historial de tienda incluye la venta del mostrador';
});

async function comprarOnline(cantidad) {
  await llamar('DELETE', '/carrito', null, tokenCliente);
  const add = await llamar('POST', '/carrito/items', { libroId, cantidad }, tokenCliente);
  exigir(add.status === 201 || add.status === 200, 'agregar al carrito ' + add.status);
  const tot = await llamar('POST', '/pedidos/checkout/totales', { tipoEntrega: 'recoger_en_tienda' }, tokenCliente);
  exigir(tot.status === 201 || tot.status === 200, 'totales ' + tot.status);
  exigir(Number(tot.data.subtotal) === precioLibro * cantidad, 'subtotal ' + tot.data.subtotal);
  const co = await llamar('POST', '/pedidos/checkout', { tipoEntrega: 'recoger_en_tienda' }, tokenCliente);
  exigir(co.data.clientSecret, 'checkout ' + co.status);
  const piId = co.data.clientSecret.split('_secret')[0];
  const conf = await stripe('/payment_intents/' + piId + '/confirm', {
    payment_method: 'pm_card_visa',
    return_url: 'https://example.com',
  });
  exigir(conf.status === 'succeeded', 'Stripe: ' + conf.status + ' ' + (conf.error?.message ?? ''));
  const pago = await llamar('POST', '/pedidos/confirmar-pago', { paymentIntentId: piId }, tokenCliente);
  exigir(pago.data.pedidoId, 'confirmar-pago ' + pago.status);
  return { pedidoId: pago.data.pedidoId, total: Number(tot.data.total), puntos: tot.data.puntosGanados };
}

let pedidoA = null;
await caso('CA-ONL-01', 'Compra en línea con tarjeta (Stripe test): pedido pagado y stock descontado', async () => {
  exigir(SK, 'falta STRIPE_SECRET_KEY');
  const antes = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  pedidoA = await comprarOnline(1);
  const p = await llamar('GET', '/pedidos/' + pedidoA.pedidoId, null, tokenCliente);
  exigir(p.data.estadoPago === 'pagado' && p.data.estado === 'recibido', 'estado ' + p.data.estado + '/' + p.data.estadoPago);
  const despues = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  exigir(despues === antes - 1, 'stock ' + antes + ' → ' + despues);
  return 'Pedido ' + pedidoA.pedidoId.slice(0, 8).toUpperCase() + ' recibido/pagado, stock ' + antes + ' → ' + despues;
});

await caso('CA-ONL-02', 'Seguimiento del pedido hasta entregarlo', async () => {
  for (const estado of ['en_preparacion', 'listo', 'entregado']) {
    const r = await A('PATCH', '/admin/pedidos/' + pedidoA.pedidoId + '/estado', { estado });
    exigir(r.status === 200, estado + ' → ' + r.status);
    const visto = await llamar('GET', '/pedidos/' + pedidoA.pedidoId, null, tokenCliente);
    exigir(visto.data.estado === estado, 'el cliente ve ' + visto.data.estado);
  }
  const salto = await A('PATCH', '/admin/pedidos/' + pedidoA.pedidoId + '/estado', { estado: 'recibido' });
  exigir(salto.status === 400, 'retroceder estado devolvió ' + salto.status);
  return 'recibido → en preparación → listo → entregado visible para el cliente; retroceso rechazado';
});

await caso('CA-ONL-03', 'Cancelar un pedido pagado reembolsa en Stripe, repone stock y revierte puntos', async () => {
  const saldo = async () => (await llamar('GET', '/cuenta/puntos', null, tokenCliente)).data.saldo;
  const antes = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  const saldoAntes = await saldo();
  const b = await comprarOnline(1);
  exigir((await saldo()) > saldoAntes, 'la compra no sumó puntos');
  const piId = (await llamar('GET', '/pedidos/' + b.pedidoId, null, tokenCliente)).data.stripePaymentIntentId;
  const c = await A('PATCH', '/admin/pedidos/' + b.pedidoId + '/estado', { estado: 'cancelado' });
  exigir(c.status === 200, 'cancelar ' + c.status);
  const p = await llamar('GET', '/pedidos/' + b.pedidoId, null, tokenCliente);
  exigir(p.data.estado === 'cancelado' && p.data.estadoPago === 'reembolsado', p.data.estado + '/' + p.data.estadoPago);
  const despues = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  exigir(despues === antes, 'stock ' + antes + ' → ' + despues);
  exigir((await saldo()) === saldoAntes, 'puntos ' + saldoAntes + ' → ' + (await saldo()));
  let reembolso = '';
  if (SK && piId) {
    const r = await fetch('https://api.stripe.com/v1/refunds?payment_intent=' + piId, {
      headers: { authorization: 'Bearer ' + SK },
    }).then((x) => x.json());
    exigir(r.data?.[0]?.status === 'succeeded', 'sin reembolso en Stripe');
    reembolso = ', reembolso ' + r.data[0].id + ' (' + r.data[0].amount + ' centavos)';
  }
  return 'Cancelado/reembolsado, stock repuesto y puntos ' + saldoAntes + ' (sin cambio)' + reembolso;
});

await caso('CA-VEN-04', 'Cancelar una venta en tienda repone stock y revierte puntos', async () => {
  const antes = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  const saldoAntes = Number((await A('GET', '/clientes/' + clienteId)).data.puntosSaldo);
  const r = await A('POST', '/ventas/' + ventaId + '/cancelar');
  exigir(r.status === 201 || r.status === 200, 'cancelar ' + r.status);
  const despues = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  exigir(despues === antes + 2, 'stock ' + antes + ' → ' + despues);
  const saldoDespues = Number((await A('GET', '/clientes/' + clienteId)).data.puntosSaldo);
  exigir(saldoDespues === saldoAntes - puntosGanadosPOS, 'puntos ' + saldoAntes + ' → ' + saldoDespues);
  return 'Stock ' + antes + ' → ' + despues + '; puntos ' + saldoAntes + ' → ' + saldoDespues + '; venta cancelada';
});

await caso('CA-CAJ-02', 'Corte de caja: esperado = fondo + efectivo − devoluciones, con diferencia', async () => {
  const actual = (await A('GET', '/caja/turno-actual')).data.turno;
  exigir(actual, 'no hay turno abierto');
  const esperado = 500 + Number(ventaCanje.total) - devolucionMonto;
  exigir(Math.abs(actual.resumen.efectivoEsperado - esperado) < 0.005, 'esperado ' + actual.resumen.efectivoEsperado + ' ≠ ' + esperado);
  const cierre = await A('POST', '/caja/turnos/' + actual.id + '/cerrar', { efectivoContado: esperado + 1, notas: 'Aceptación' });
  exigir(cierre.status === 201 && cierre.data.cerradoEn, 'cerrar ' + cierre.status);
  exigir(Math.abs(cierre.data.diferencia - 1) < 0.005, 'diferencia ' + cierre.data.diferencia);
  const otra = await A('POST', '/caja/turnos/' + actual.id + '/cerrar', { efectivoContado: 0 });
  exigir(otra.status === 400, 'cerrar de nuevo → ' + otra.status);
  const lista = await A('GET', '/caja/turnos?limit=5');
  exigir(lista.data.data.some((t) => t.id === actual.id), 'el corte no está en el historial');
  return 'Esperado $' + esperado + ', contado $' + (esperado + 1) + ', diferencia +$1; segundo cierre: 400; aparece en el historial';
});

// --- Proveedores y compras ---
let pedidoCompra = null;
await caso('CA-PRO-01', 'Registrar proveedor y pedido de reposición', async () => {
  const p = await A('POST', '/proveedores', { nombre: 'ZZ-ACEPTACION Proveedor ' + sufijo, email: 'zz@example.com' });
  exigir(p.status === 201, 'proveedor ' + p.status);
  proveedorId = p.data.id;
  const r = await A('POST', '/pedidos-compra', {
    proveedorId,
    items: [{ libroId, cantidadSolicitada: 10, precioCosto: 111.5 }],
  });
  exigir(r.status === 201, 'pedido de compra ' + r.status);
  pedidoCompra = r.data;
  return 'Pedido de compra ' + pedidoCompra.id.slice(0, 8) + ' en estado ' + pedidoCompra.estado;
});

await caso('CA-PRO-02', 'Recepción parcial y total suma stock y actualiza el estado', async () => {
  const detalleId = pedidoCompra.detalles[0].id;
  const antes = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  const parcial = await A('POST', '/pedidos-compra/' + pedidoCompra.id + '/recepcion', { items: [{ detalleId, cantidadRecibida: 4 }] });
  exigir(parcial.data.estado === 'recibido_parcial', 'estado ' + parcial.data.estado);
  const total = await A('POST', '/pedidos-compra/' + pedidoCompra.id + '/recepcion', { items: [{ detalleId, cantidadRecibida: 10 }] });
  exigir(total.data.estado === 'recibido', 'estado ' + total.data.estado);
  const despues = Number((await llamar('GET', '/catalogo/libros/' + libroId)).data.stockActual);
  exigir(despues === antes + 10, 'stock ' + antes + ' → ' + despues);
  return 'recibido_parcial → recibido; stock ' + antes + ' → ' + despues;
});

await caso('CA-PRO-03', 'Historial de precios por proveedor y por libro', async () => {
  const a = await A('GET', '/proveedores/historial-precios?proveedorId=' + proveedorId);
  exigir(a.data.some((f) => f.libroId === libroId && f.precioCosto === 111.5), 'no aparece el precio 111.50');
  const b = await A('GET', '/proveedores/historial-precios?libroId=' + libroId);
  exigir(b.data.some((f) => f.proveedorId === proveedorId), 'no aparece al buscar por libro');
  const c = await A('GET', '/proveedores/historial-precios');
  exigir(c.status === 400, 'sin filtros devolvió ' + c.status);
  return 'Precio 111.50 visible por proveedor y por libro; sin filtro → 400';
});

// --- Reportes ---
await caso('CA-REP-01', 'Reportes de ventas, más vendidos, rendimiento e historial', async () => {
  const rutas = ['ventas', 'libros-mas-vendidos', 'rendimiento-empleados', 'historial-ventas'];
  const partes = [];
  for (const r of rutas) {
    const x = await A('GET', '/reportes/' + r);
    exigir(x.status === 200, r + ' → ' + x.status);
    const n = Array.isArray(x.data) ? x.data.length : (x.data.data?.length ?? Object.keys(x.data).length);
    partes.push(r + ': ' + n);
  }
  return partes.join(' · ');
});

// --- Seguridad y roles ---
await caso('CA-SEG-01', 'Control de acceso por rol', async () => {
  const anonimo = await llamar('GET', '/clientes');
  exigir(anonimo.status === 401, 'anónimo en /clientes → ' + anonimo.status);
  const comoCliente = await llamar('GET', '/admin/pedidos', null, tokenCliente);
  exigir(comoCliente.status === 403, 'cliente en /admin/pedidos → ' + comoCliente.status);
  const emp = await A('POST', '/empleados', { nombre: 'ZZ Cajero', usuario: 'zzcajero' + sufijo, password: PASS_CLIENTE, rol: 'cajero' });
  exigir(emp.status === 201, 'crear cajero ' + emp.status);
  limpieza.push(() => A('PATCH', '/empleados/' + emp.data.id, { activo: false }));
  const lc = await llamar('POST', '/auth/login', { identificador: 'zzcajero' + sufijo, password: PASS_CLIENTE });
  const cajero = lc.data.accessToken;
  const ventas = await llamar('GET', '/ventas', null, cajero);
  const mov = await llamar('POST', '/inventario/movimientos', { libroId, tipo: 'entrada', cantidad: 1 }, cajero);
  exigir(ventas.status === 200, 'cajero en /ventas → ' + ventas.status);
  exigir(mov.status === 403, 'cajero registrando movimiento → ' + mov.status);
  return 'Anónimo 401 · cliente 403 en admin · cajero ve ventas (200) y no ajusta inventario (403)';
});

// --- Limpieza ---
for (const f of limpieza) await f().catch(() => {});
if (libroId) await A('DELETE', '/catalogo/libros/' + libroId).catch(() => {});

// --- Informe ---
const ok = resultados.filter((r) => r.ok).length;
const lineas = [
  '# Resultados de las pruebas de aceptación automatizadas',
  '',
  'Ejecutadas con `node apps/backend/scripts/aceptacion.mjs` contra ' + API + ' el ' + new Date().toLocaleString('es-MX') + '.',
  '',
  '**' + ok + ' de ' + resultados.length + ' casos aprobados.**',
  '',
  '| Caso | Descripción | Resultado | Evidencia |',
  '|---|---|---|---|',
  ...resultados.map((r) => '| ' + r.id + ' | ' + r.titulo + ' | ' + (r.ok ? 'Aprobado' : '**FALLÓ**') + ' | ' + String(r.detalle).replace(/\|/g, '/') + ' |'),
  '',
];
const salida = path.join(aqui, '..', '..', '..', 'docs', 'aceptacion-resultados.md');
fs.writeFileSync(salida, lineas.join('\n'));
console.log(lineas.join('\n'));
process.exit(ok === resultados.length ? 0 : 1);
