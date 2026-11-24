import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { loadStripe, Stripe, StripeElements } from '@stripe/stripe-js';
import { STRIPE_PUBLISHABLE_KEY } from '@core/api.config';
import { RecomendadosComponent } from '../../components/recomendados/recomendados.component';
import { CarritoService } from '@domain/carrito/carrito.service';
import { PedidosService } from '@domain/pedidos/pedidos.service';
import { CuentaService, TarjetaGuardada } from '@domain/cuenta/cuenta.service';
import { DireccionEntrega, TipoEntrega, TotalesCheckout } from '@domain/pedidos/pedido.model';
import { token, esOscuro } from '@core/theme/theme.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { comprobanteDeCheckout } from '@shared/utils/comprobante';
import { AceptarTerminosComponent } from '@shared/ui/aceptar-terminos/aceptar-terminos.component';

type Paso = 1 | 2 | 3;

@Component({
  selector: 'app-carrito-checkout',
  imports: [
    EmptyStateComponent,
    ReactiveFormsModule,
    CurrencyPipe,
    RouterLink,
    DialogComponent,
    AceptarTerminosComponent,
    RecomendadosComponent,
  ],
  templateUrl: './carrito-checkout.page.html',
  styleUrl: './carrito-checkout.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarritoCheckoutPage {
  private readonly carritoService = inject(CarritoService);
  private readonly pedidosService = inject(PedidosService);
  private readonly cuentaService = inject(CuentaService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  carrito = this.carritoService.carrito;
  paso = signal<Paso>(1);

  tipoEntrega = signal<TipoEntrega>('recoger_en_tienda');
  direcciones = signal<DireccionEntrega[]>([]);
  direccionSeleccionadaId = signal<string | null>(null);
  mostrarFormDireccion = signal(false);

  totales = signal<TotalesCheckout | null>(null);
  // Paso de pago: tarjetas guardadas, cuál se usa ('nueva' = tarjeta nueva) y si se guarda la nueva.
  tarjetas = signal<TarjetaGuardada[]>([]);
  metodoSel = signal<string>('nueva');
  guardarTarjeta = signal(false);
  errorCheckout = signal<string | null>(null);
  errorPago = signal<string | null>(null);
  procesandoCheckout = signal(false);
  procesandoPago = signal(false);
  aceptoTerminos = signal(false);

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;

  puedeContinuarDireccion = computed(
    () => this.tipoEntrega() === 'recoger_en_tienda' || this.direccionSeleccionadaId() !== null,
  );

  direccionForm = this.fb.nonNullable.group({
    alias: ['Casa'],
    calle: ['', [Validators.required]],
    colonia: [''],
    ciudad: ['', [Validators.required]],
    estado: ['', [Validators.required]],
    codigoPostal: ['', [Validators.required]],
    referencias: [''],
  });

  // Puntos: saldo del cliente, pesos por punto y cuántos se aplican como descuento (máximo: sin pasarse del subtotal).
  saldoPuntos = signal(0);
  tasaCanje = signal(1);
  puntosUsados = signal(0);
  maxPuntos = computed(() =>
    Math.max(
      0,
      Math.min(this.saldoPuntos(), Math.floor(this.carrito().subtotal / this.tasaCanje())),
    ),
  );
  descuentoPuntos = computed(() => this.puntosUsados() * this.tasaCanje());

  fijarPuntos(valor: number): void {
    this.puntosUsados.set(Math.max(0, Math.min(this.maxPuntos(), Math.floor(Number(valor) || 0))));
    void this.recalcularTotales();
  }

  // El descuento por puntos cambia el total: se recalcula en el servidor y se actualiza el monto de Stripe.
  private async recalcularTotales(): Promise<void> {
    if (this.paso() !== 3) return;
    try {
      const totales = await firstValueFrom(
        this.pedidosService.totalesPrevios(this.payloadTotales()),
      );
      this.totales.set(totales);
      this.elements?.update({ amount: Math.round(totales.total * 100) });
    } catch (err) {
      this.errorPago.set(
        (err as { error?: { message?: string } })?.error?.message ??
          'No se pudo actualizar el total.',
      );
    }
  }

  private payloadTotales() {
    return {
      tipoEntrega: this.tipoEntrega(),
      puntosUsados: this.puntosUsados() > 0 ? this.puntosUsados() : undefined,
    };
  }

  idsCarrito = computed(() => this.carrito().items.map((i) => i.libroId));

  constructor() {
    this.cuentaService.puntos().subscribe({
      next: (p) => {
        this.saldoPuntos.set(p.saldo);
        this.tasaCanje.set(p.pesosPorPuntoCanjeado || 1);
      },
      error: () => undefined,
    });
    this.carritoService.cargar();
    this.pedidosService.listarDirecciones().subscribe((data) => {
      this.direcciones.set(data);
      const principal = data.find((d) => d.esPrincipal) ?? data[0];
      if (principal) this.direccionSeleccionadaId.set(principal.id);
    });
  }

  // --- Paso 1: carrito ---

  actualizarCantidad(libroId: string, cantidad: number): void {
    if (cantidad <= 0) {
      this.carritoService.quitarItem(libroId).subscribe();
      return;
    }
    this.carritoService.actualizarItem(libroId, cantidad).subscribe();
  }

  quitarItem(libroId: string): void {
    this.carritoService.quitarItem(libroId).subscribe();
  }

  vaciarCarrito(): void {
    this.carritoService.vaciar().subscribe();
  }

  irAPaso2(): void {
    this.paso.set(2);
  }

  // --- Paso 2: dirección ---

  seleccionarTipoEntrega(tipo: TipoEntrega): void {
    this.tipoEntrega.set(tipo);
  }

  seleccionarDireccion(id: string): void {
    this.direccionSeleccionadaId.set(id);
    this.mostrarFormDireccion.set(false);
  }

  abrirFormNuevaDireccion(): void {
    this.mostrarFormDireccion.set(true);
  }

  guardarNuevaDireccion(): void {
    if (this.direccionForm.invalid) return;

    this.pedidosService.crearDireccion(this.direccionForm.getRawValue()).subscribe((direccion) => {
      this.direcciones.update((actuales) => [...actuales, direccion]);
      this.direccionSeleccionadaId.set(direccion.id);
      this.mostrarFormDireccion.set(false);
      this.direccionForm.reset({ alias: 'Casa' });
    });
  }

  // --- Navegación entre pasos ---

  volver(): void {
    if (this.paso() > 1) this.paso.update((p) => (p - 1) as Paso);
    this.errorCheckout.set(null);
    this.errorPago.set(null);
  }

  /** Solo se puede saltar a pasos ya completados (los siguientes se alcanzan con "Continuar"). */
  irAPasoAnterior(n: Paso): void {
    if (n < this.paso()) {
      this.paso.set(n);
      this.errorCheckout.set(null);
      this.errorPago.set(null);
    }
  }

  async irAPaso3(): Promise<void> {
    if (!this.puedeContinuarDireccion()) return;

    this.procesandoCheckout.set(true);
    this.errorCheckout.set(null);
    try {
      const [totales, tarjetas] = await Promise.all([
        firstValueFrom(this.pedidosService.totalesPrevios(this.payloadTotales())),
        firstValueFrom(this.cuentaService.tarjetas()).catch(() => [] as TarjetaGuardada[]),
      ]);
      this.totales.set(totales);
      this.tarjetas.set(tarjetas);
      const predeterminada = tarjetas.find((t) => t.predeterminada) ?? tarjetas[0];
      this.metodoSel.set(predeterminada ? predeterminada.id : 'nueva');
      this.paso.set(3);
      // App zoneless: hay que esperar al render real para que exista el contenedor de Stripe.
      afterNextRender(() => void this.montarStripeElements(), { injector: this.injector });
    } catch (err) {
      this.errorCheckout.set(
        (err as { error?: { message?: string } })?.error?.message ?? 'No se pudo preparar el pago.',
      );
    } finally {
      this.procesandoCheckout.set(false);
    }
  }

  // --- Paso 3: pago ---

  seleccionarMetodo(id: string): void {
    this.metodoSel.set(id);
    this.errorPago.set(null);
  }

  alternarGuardar(valor: boolean): void {
    this.guardarTarjeta.set(valor);
    this.elements?.update({ setupFutureUsage: valor ? 'off_session' : undefined } as never);
  }

  private async montarStripeElements(): Promise<void> {
    if (!STRIPE_PUBLISHABLE_KEY) {
      this.errorPago.set('Stripe no está configurado (falta NG_APP_STRIPE_PUBLISHABLE_KEY).');
      return;
    }
    this.stripe ??= await loadStripe(STRIPE_PUBLISHABLE_KEY);
    const totales = this.totales();
    if (!this.stripe || !totales) {
      this.errorPago.set('No se pudo cargar Stripe.');
      return;
    }

    // Elements con monto diferido: el cobro real se crea al pagar, con los puntos ya elegidos.
    this.elements = this.stripe.elements({
      mode: 'payment',
      amount: Math.round(totales.total * 100),
      currency: 'mxn',
      appearance: {
        theme: esOscuro() ? 'night' : 'stripe',
        variables: {
          colorPrimary: token('--color-cafe-medio'),
          colorBackground: token('--color-superficie'),
          colorText: token('--color-negro-suave'),
          fontFamily: 'inherit',
          borderRadius: '8px',
        },
      },
    });
    this.elements.create('payment').mount('#stripe-payment-element');
  }

  async pagar(): Promise<void> {
    const guardada = this.metodoSel() !== 'nueva';
    if (!this.aceptoTerminos() || !this.stripe || (!guardada && !this.elements)) return;

    this.procesandoPago.set(true);
    this.errorPago.set(null);

    if (!guardada) {
      const { error } = await this.elements!.submit();
      if (error) {
        this.procesandoPago.set(false);
        this.errorPago.set(error.message ?? 'Revisa los datos de la tarjeta.');
        return;
      }
    }

    this.pedidosService
      .iniciarCheckout({
        tipoEntrega: this.tipoEntrega(),
        direccionId:
          this.tipoEntrega() === 'envio_a_domicilio' ? this.direccionSeleccionadaId()! : undefined,
        puntosUsados: this.puntosUsados() > 0 ? this.puntosUsados() : undefined,
        metodoPagoId: guardada ? this.metodoSel() : undefined,
        guardarTarjeta: !guardada && this.guardarTarjeta() ? true : undefined,
      })
      .subscribe({
        next: async (resultado) => {
          this.totales.set(resultado.totales);
          const { error, paymentIntent } = guardada
            ? await this.stripe!.confirmCardPayment(resultado.clientSecret, {
                payment_method: this.metodoSel(),
              })
            : await this.stripe!.confirmPayment({
                elements: this.elements!,
                clientSecret: resultado.clientSecret,
                redirect: 'if_required',
              });

          if (error) {
            this.procesandoPago.set(false);
            this.errorPago.set(error.message ?? 'No se pudo procesar el pago.');
            return;
          }
          if (paymentIntent?.status === 'succeeded') {
            // Sin depender del webhook: el backend verifica el pago con Stripe y crea el pedido.
            const irAConfirmacion = (pedidoId: string | null) => {
              const comprobante = comprobanteDeCheckout(
                pedidoId,
                this.carrito().items,
                resultado.totales,
                this.tipoEntrega(),
              );
              this.carritoService.limpiarLocal();
              this.router.navigate(['/carrito/confirmacion'], { state: { comprobante } });
            };
            this.pedidosService.confirmarPago(paymentIntent.id).subscribe({
              next: (r) => irAConfirmacion(r.pedidoId),
              error: () => irAConfirmacion(null),
            });
            return;
          }
          this.procesandoPago.set(false);
          this.errorPago.set('El pago no se completó. Intenta de nuevo.');
        },
        error: (err) => {
          this.procesandoPago.set(false);
          this.errorPago.set(err?.error?.message ?? 'No se pudo iniciar el pago.');
        },
      });
  }
}
