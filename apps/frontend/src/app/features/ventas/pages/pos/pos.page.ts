import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription, switchMap, takeWhile, timer } from 'rxjs';
import { RouterLink } from '@angular/router';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { Libro } from '@domain/catalogo/catalogo.model';
import { ClientesService } from '@domain/clientes/clientes.service';
import { ConsultaTelefono } from '@domain/clientes/cliente.model';
import { VentasService } from '@domain/ventas/ventas.service';
import { CreateVentaPayload, Venta } from '@domain/ventas/venta.model';
import { calcularCambio } from '@shared/utils/cambio';
import { normalizarIsbn } from '@shared/utils/isbn';
import { CajaService } from '@domain/caja/caja.service';

interface ItemCarrito {
  libro: Libro;
  cantidad: number;
}

type MedioPago = 'efectivo' | 'tarjeta';

@Component({
  selector: 'app-pos',
  imports: [RouterLink, SearchInputComponent],
  templateUrl: './pos.page.html',
  styleUrl: './pos.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PosPage {
  private readonly catalogoService = inject(CatalogoService);
  private readonly cajaService = inject(CajaService);
  private readonly buscador = viewChild(SearchInputComponent);
  private readonly ventasService = inject(VentasService);
  private readonly clientesService = inject(ClientesService);

  resultados = signal<Libro[]>([]);
  buscoAlgunaVez = signal(false);
  carrito = signal<ItemCarrito[]>([]);
  clienteTelefono = signal('');

  medioPago = signal<MedioPago>('efectivo');

  // Cobro en curso en la terminal de tarjeta (null si no hay): se consulta hasta que se aprueba.
  cobroTarjeta = signal<{ id: string; monto: number } | null>(null);
  private sondeo?: Subscription;

  cobrando = signal(false);
  errorMensaje = signal<string | null>(null);
  ventaConfirmada = signal<Venta | null>(null);

  // Snapshot del carrito y del teléfono en el momento de cobrar, para el ticket final
  // — carrito()/clienteTelefono() ya se limpian al confirmar la venta.
  ultimosItems = signal<ItemCarrito[]>([]);
  clienteTelefonoVenta = signal<string | null>(null);

  // Puntos del cliente identificado por teléfono: se consulta al completar los 10 dígitos.
  clienteInfo = signal<ConsultaTelefono | null>(null);
  puntosUsados = signal(0);
  private consultaId = 0;

  actualizarTelefono(valor: string): void {
    this.clienteTelefono.set(valor);
    this.puntosUsados.set(0);
    this.clienteInfo.set(null);
    if (!/^[0-9]{10}$/.test(valor)) return;

    const id = ++this.consultaId;
    this.clientesService.consultarPorTelefono(valor).subscribe({
      // Se ignora la respuesta si el teléfono ya cambió mientras tanto.
      next: (info) => {
        if (id === this.consultaId) this.clienteInfo.set(info);
      },
      error: () => undefined,
    });
  }

  tasaCanje = computed(() => this.clienteInfo()?.tasaCanje || 1);
  maxPuntos = computed(() =>
    Math.max(
      0,
      Math.min(this.clienteInfo()?.puntosSaldo ?? 0, Math.floor(this.total() / this.tasaCanje())),
    ),
  );
  descuento = computed(() => this.puntosUsados() * this.tasaCanje());
  totalAPagar = computed(() => Math.max(this.total() - this.descuento(), 0));

  fijarPuntos(valor: number): void {
    this.puntosUsados.set(Math.max(0, Math.min(this.maxPuntos(), Math.floor(Number(valor) || 0))));
  }

  total = computed(() =>
    this.carrito().reduce((acc, item) => acc + Number(item.libro.precioVenta) * item.cantidad, 0),
  );

  // Efectivo: lo que entrega el cliente y el cambio a devolver (null mientras no cubra el total).
  efectivoRecibido = signal('');
  cambio = computed(() => calcularCambio(this.efectivoRecibido(), this.totalAPagar()));
  // Snapshot para el comprobante: se limpia el formulario al confirmar la venta.
  ultimoRecibido = signal<number | null>(null);
  ultimoCambio = signal<number | null>(null);

  // Control de efectivo: sin turno de caja abierto no se puede cobrar (undefined = aún cargando).
  turnoAbierto = signal<boolean | undefined>(undefined);

  puedeCobrar = computed(
    () =>
      this.turnoAbierto() === true &&
      this.carrito().length > 0 &&
      !this.cobrando() &&
      (this.medioPago() === 'tarjeta' || this.cambio() !== null),
  );

  constructor() {
    this.cajaService.turnoActual().subscribe({
      next: (r) => this.turnoAbierto.set(r.turno !== null),
      error: () => this.turnoAbierto.set(false),
    });
  }

  buscar(termino: string): void {
    if (!termino) {
      this.buscoAlgunaVez.set(false);
      this.resultados.set([]);
      return;
    }
    this.buscoAlgunaVez.set(true);
    this.catalogoService.buscarLibros({ titulo: termino, limit: 8 }).subscribe({
      next: (res) => this.resultados.set(res.data),
      error: () => this.resultados.set([]),
    });
  }

  // Lector de código de barras (teclado HID): ISBN + Enter agrega el libro al ticket.
  alEscanear(texto: string): void {
    const isbn = normalizarIsbn(texto);
    if (!isbn) {
      this.buscar(texto);
      return;
    }
    this.errorMensaje.set(null);
    this.catalogoService.buscarLibros({ isbn, limit: 1 }).subscribe({
      next: (res) => {
        const libro = res.data[0];
        this.buscador()?.clear();
        if (!libro) {
          this.errorMensaje.set('No hay un libro con ese ISBN.');
        } else if (this.cantidadEnCarrito(libro.id) >= libro.stockActual) {
          this.errorMensaje.set(`Sin existencias suficientes de «${libro.titulo}».`);
        } else {
          this.agregarAlCarrito(libro);
        }
      },
      error: () => this.errorMensaje.set('No se pudo buscar el ISBN.'),
    });
  }

  cantidadEnCarrito(libroId: string): number {
    return this.carrito().find((item) => item.libro.id === libroId)?.cantidad ?? 0;
  }

  agregarAlCarrito(libro: Libro): void {
    const actual = this.carrito();
    const existente = actual.find((item) => item.libro.id === libro.id);

    if (existente) {
      this.carrito.set(
        actual.map((item) =>
          item.libro.id === libro.id ? { ...item, cantidad: item.cantidad + 1 } : item,
        ),
      );
    } else {
      this.carrito.set([...actual, { libro, cantidad: 1 }]);
    }
  }

  incrementar(libroId: string): void {
    const item = this.carrito().find((i) => i.libro.id === libroId);
    if (!item) return;
    if (item.cantidad >= item.libro.stockActual) return;
    this.cambiarCantidad(libroId, 1);
  }

  decrementar(libroId: string): void {
    this.cambiarCantidad(libroId, -1);
  }

  private cambiarCantidad(libroId: string, delta: number): void {
    const actual = this.carrito();
    const item = actual.find((i) => i.libro.id === libroId);
    if (!item) return;

    const nuevaCantidad = item.cantidad + delta;

    if (nuevaCantidad <= 0) {
      this.carrito.set(actual.filter((i) => i.libro.id !== libroId));
    } else {
      this.carrito.set(
        actual.map((i) => (i.libro.id === libroId ? { ...i, cantidad: nuevaCantidad } : i)),
      );
    }
  }

  quitarDelCarrito(libroId: string): void {
    this.carrito.set(this.carrito().filter((i) => i.libro.id !== libroId));
  }

  subtotalLinea(item: ItemCarrito): number {
    return Number(item.libro.precioVenta) * item.cantidad;
  }

  tieneDescuentoPorPuntos(venta: Venta): boolean {
    return Number(venta.descuentoPuntos) > 0;
  }

  autoresTexto(libro: Libro): string {
    const nombres = (libro.libroAutores ?? [])
      .map((relacion) => relacion.autor?.nombre)
      .filter((nombre): nombre is string => !!nombre);
    return nombres.length ? nombres.join(', ') : 'Autor desconocido';
  }

  private datosVenta() {
    return {
      clienteTelefono: this.clienteTelefono() || undefined,
      puntosUsados: this.puntosUsados() > 0 ? this.puntosUsados() : undefined,
      items: this.carrito().map((item) => ({ libroId: item.libro.id, cantidad: item.cantidad })),
    };
  }

  cobrar(): void {
    if (!this.puedeCobrar()) return;

    this.cobrando.set(true);
    this.errorMensaje.set(null);

    if (this.medioPago() === 'tarjeta') {
      this.cobrarConTarjeta();
      return;
    }
    this.registrarVenta({ ...this.datosVenta(), medioPago: 'efectivo' });
  }

  // Manda el monto a la terminal y espera (sondeo cada 1.5 s) a que se apruebe, rechace o cancele.
  private cobrarConTarjeta(): void {
    this.ventasService.iniciarCobroTarjeta(this.datosVenta()).subscribe({
      next: ({ cobroId, monto }) => {
        this.cobroTarjeta.set({ id: cobroId, monto });
        this.sondeo = timer(0, 1500)
          .pipe(
            switchMap(() => this.ventasService.estadoCobroTarjeta(cobroId)),
            takeWhile((cobro) => cobro.estado === 'pendiente', true),
          )
          .subscribe({
            next: (cobro) => {
              if (cobro.estado === 'aprobado') {
                this.cobroTarjeta.set(null);
                this.registrarVenta({ ...this.datosVenta(), medioPago: 'tarjeta', cobroId });
              } else if (cobro.estado !== 'pendiente') {
                this.terminarCobroTarjeta(
                  cobro.estado === 'rechazado'
                    ? (cobro.detalle ?? 'La tarjeta fue rechazada.')
                    : 'Cobro cancelado.',
                );
              }
            },
            error: () => this.terminarCobroTarjeta('No se pudo consultar la terminal.'),
          });
      },
      error: (err: HttpErrorResponse) =>
        this.terminarCobroTarjeta(
          err.error?.message ?? 'No se pudo iniciar el cobro en la terminal.',
        ),
    });
  }

  cancelarCobroTarjeta(): void {
    const cobro = this.cobroTarjeta();
    if (!cobro) return;
    this.ventasService.cancelarCobroTarjeta(cobro.id).subscribe({
      next: () => this.terminarCobroTarjeta(null),
      // Si el cobro ya se aprobó no se puede cancelar: el sondeo seguirá y registrará la venta.
      error: (err: HttpErrorResponse) =>
        this.errorMensaje.set(err.error?.message ?? 'No se pudo cancelar el cobro.'),
    });
  }

  private terminarCobroTarjeta(error: string | null): void {
    this.sondeo?.unsubscribe();
    this.cobroTarjeta.set(null);
    this.cobrando.set(false);
    this.errorMensaje.set(error);
  }

  private registrarVenta(payload: CreateVentaPayload): void {
    this.ventasService.crear(payload).subscribe({
      next: (venta) => {
        this.cobrando.set(false);
        this.ventaConfirmada.set(venta);
        const esEfectivo = payload.medioPago === 'efectivo';
        this.ultimoRecibido.set(
          esEfectivo ? Number(this.efectivoRecibido().replace(',', '.')) : null,
        );
        this.ultimoCambio.set(esEfectivo ? this.cambio() : null);
        this.efectivoRecibido.set('');
        this.ultimosItems.set(this.carrito());
        this.clienteTelefonoVenta.set(this.clienteTelefono() || null);
        this.carrito.set([]);
        this.clienteTelefono.set('');
        this.clienteInfo.set(null);
        this.puntosUsados.set(0);
        this.resultados.set([]);
      },
      error: (err: HttpErrorResponse) => {
        this.cobrando.set(false);
        this.errorMensaje.set(
          err.status === 400
            ? (err.error?.message ?? 'No se pudo completar la venta.')
            : 'No se pudo completar la venta. Intenta de nuevo.',
        );
      },
    });
  }

  nuevaVenta(): void {
    this.ventaConfirmada.set(null);
    this.ultimosItems.set([]);
    this.clienteTelefonoVenta.set(null);
  }

  // Sin librería de PDF: el diálogo de impresión del navegador ya permite
  // "Guardar como PDF" — apps/frontend/src/styles.css tiene la regla @media print
  // que oculta el sidebar/topbar y deja solo el ticket.
  imprimirTicket(): void {
    window.print();
  }
}
