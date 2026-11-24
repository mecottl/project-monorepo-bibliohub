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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { loadStripe, Stripe, StripeElements } from '@stripe/stripe-js';
import { STRIPE_PUBLISHABLE_KEY } from '@core/api.config';
import { esOscuro, token } from '@core/theme/theme.service';
import { CarritoService } from '@domain/carrito/carrito.service';
import { PedidosService } from '@domain/pedidos/pedidos.service';
import { TipoEntrega, TotalesCheckout } from '@domain/pedidos/pedido.model';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { RecomendadosComponent } from '../../components/recomendados/recomendados.component';
import { comprobanteDeCheckout } from '@shared/utils/comprobante';
import { AceptarTerminosComponent } from '@shared/ui/aceptar-terminos/aceptar-terminos.component';

/**
 * Compra sin cuenta: se pide teléfono (y correo opcional), se crea al cliente "solo teléfono" y se
 * paga con Stripe. Sin puntos ni tarjetas guardadas (no hay identidad verificada).
 */
@Component({
  selector: 'app-checkout-invitado',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    RouterLink,
    EmptyStateComponent,
    AceptarTerminosComponent,
    RecomendadosComponent,
  ],
  templateUrl: './checkout-invitado.page.html',
  styleUrl: './checkout-invitado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutInvitadoPage {
  private readonly carritoService = inject(CarritoService);
  private readonly pedidosService = inject(PedidosService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  carrito = this.carritoService.carrito;
  tipoEntrega = signal<TipoEntrega>('recoger_en_tienda');

  // Con pago en curso los datos quedan bloqueados (el cobro ya se creó con ese carrito).
  clientSecret = signal<string | null>(null);
  totales = signal<TotalesCheckout | null>(null);
  procesando = signal(false);
  aceptoTerminos = signal(false);
  error = signal<string | null>(null);

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;

  form = this.fb.nonNullable.group({
    telefono: ['', [Validators.pattern(/^[0-9]{10}$/)]],
    email: ['', [Validators.email]],
  });

  direccionForm = this.fb.nonNullable.group({
    calle: ['', [Validators.required]],
    colonia: [''],
    ciudad: ['', [Validators.required]],
    estado: ['', [Validators.required]],
    codigoPostal: ['', [Validators.required]],
    referencias: [''],
  });

  idsCarrito = computed(() => this.carrito().items.map((i) => i.libroId));
  puedeContinuar = computed(() => this.carrito().items.length > 0);

  cambiarCantidad(libroId: string, cantidad: number): void {
    if (cantidad <= 0) this.carritoService.quitarItem(libroId).subscribe();
    else this.carritoService.actualizarItem(libroId, cantidad).subscribe();
  }

  quitar(libroId: string): void {
    this.carritoService.quitarItem(libroId).subscribe();
  }

  continuarAlPago(): void {
    const envio = this.tipoEntrega() === 'envio_a_domicilio';
    if (this.form.invalid || (envio && this.direccionForm.invalid) || !this.puedeContinuar()) {
      this.form.markAllAsTouched();
      this.direccionForm.markAllAsTouched();
      return;
    }
    if (!STRIPE_PUBLISHABLE_KEY) {
      this.error.set('Stripe no está configurado (falta NG_APP_STRIPE_PUBLISHABLE_KEY).');
      return;
    }

    this.procesando.set(true);
    this.error.set(null);
    const { telefono, email } = this.form.getRawValue();
    const direccion = this.direccionForm.getRawValue();

    this.pedidosService
      .iniciarCheckoutInvitado({
        telefono: telefono || undefined,
        email: email || undefined,
        tipoEntrega: this.tipoEntrega(),
        direccion: envio
          ? {
              ...direccion,
              colonia: direccion.colonia || undefined,
              referencias: direccion.referencias || undefined,
            }
          : undefined,
        items: this.carrito().items.map((i) => ({ libroId: i.libroId, cantidad: i.cantidad })),
      })
      .subscribe({
        next: (resultado) => {
          this.totales.set(resultado.totales);
          this.clientSecret.set(resultado.clientSecret);
          this.procesando.set(false);
          // App zoneless: hay que esperar al render real para que exista el contenedor de Stripe.
          afterNextRender(() => void this.montarStripe(resultado.clientSecret), {
            injector: this.injector,
          });
        },
        error: (err) => {
          this.procesando.set(false);
          const mensaje = err?.error?.message;
          this.error.set(
            (Array.isArray(mensaje) ? mensaje[0] : mensaje) ?? 'No se pudo iniciar el pago.',
          );
        },
      });
  }

  editarDatos(): void {
    this.elements = null;
    this.clientSecret.set(null);
    this.totales.set(null);
    this.error.set(null);
  }

  private async montarStripe(clientSecret: string): Promise<void> {
    this.stripe ??= await loadStripe(STRIPE_PUBLISHABLE_KEY);
    if (!this.stripe) {
      this.error.set('No se pudo cargar Stripe.');
      return;
    }
    this.elements = this.stripe.elements({
      clientSecret,
      appearance: {
        theme: esOscuro() ? 'night' : 'stripe',
        variables: {
          colorPrimary: token('--color-cafe-medio'),
          colorText: token('--color-negro-suave'),
          fontFamily: 'inherit',
          borderRadius: '8px',
        },
      },
    });
    this.elements.create('payment').mount('#stripe-invitado-element');
  }

  async pagar(): Promise<void> {
    const clientSecret = this.clientSecret();
    if (!this.aceptoTerminos() || !this.stripe || !this.elements || !clientSecret) return;

    this.procesando.set(true);
    this.error.set(null);
    const { error, paymentIntent } = await this.stripe.confirmPayment({
      elements: this.elements,
      clientSecret,
      redirect: 'if_required',
    });

    if (error) {
      this.procesando.set(false);
      this.error.set(error.message ?? 'No se pudo procesar el pago.');
      return;
    }
    if (paymentIntent?.status !== 'succeeded') {
      this.procesando.set(false);
      this.error.set('El pago no se completó. Intenta de nuevo.');
      return;
    }

    // Sin depender del webhook: el backend verifica el pago con Stripe y crea el pedido.
    const items = this.carrito().items;
    const totales = this.totales();
    const terminar = (pedidoId: string | null) => {
      const comprobante = totales
        ? comprobanteDeCheckout(pedidoId, items, totales, this.tipoEntrega())
        : undefined;
      this.carritoService.vaciarInvitado();
      this.router.navigate(['/carrito/confirmacion'], { state: { comprobante } });
    };
    this.pedidosService.confirmarPagoInvitado(paymentIntent.id).subscribe({
      next: (r) => terminar(r.pedidoId),
      error: () => terminar(null),
    });
  }
}
