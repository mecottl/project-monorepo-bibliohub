import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { loadStripe, Stripe, StripeElements } from '@stripe/stripe-js';
import { STRIPE_PUBLISHABLE_KEY } from '@core/api.config';
import { CuentaService, TarjetaGuardada } from '@domain/cuenta/cuenta.service';
import { token, esOscuro } from '@core/theme/theme.service';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';

@Component({
  selector: 'app-cuenta-tarjetas',
  imports: [PageHeaderComponent, DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../../../shared/styles/cuenta-shared.css',
  template: `
    <section class="cuenta-page">
      <app-page-header titulo="Facturación y tarjetas">
        <button type="button" class="btn-primary" (click)="abrirFormulario()">
          + Agregar tarjeta
        </button>
      </app-page-header>

      @if (error() && !mostrarForm()) {
        <p class="cuenta-error">{{ error() }}</p>
      }

      <div class="card">
        <div class="card__filas">
          @for (t of tarjetas(); track t.id) {
            <div class="card__fila">
              <span>
                <strong>{{ t.marca.toUpperCase() }}</strong> •••• {{ t.ultimos4 }}
                @if (t.predeterminada) {
                  <em class="cuenta-badge">Predeterminada</em>
                }
                <br />
                <small>Vence {{ t.expMes }}/{{ t.expAnio }}</small>
              </span>
              <span class="card__fila-acciones">
                @if (!t.predeterminada) {
                  <button type="button" class="link-btn" (click)="predeterminada(t.id)">
                    Hacer predeterminada
                  </button>
                }
                <button type="button" class="link-btn link-btn--danger" (click)="eliminar(t.id)">
                  Eliminar
                </button>
              </span>
            </div>
          } @empty {
            <p class="cuenta-hint">No tienes tarjetas guardadas.</p>
          }
        </div>
      </div>

      <app-dialog [abierto]="mostrarForm()" titulo="Agregar tarjeta" (cerrado)="cancelar()">
        <div id="stripe-tarjeta-element"></div>
        @if (error()) {
          <p class="cuenta-error">{{ error() }}</p>
        }
        <div class="cuenta-acciones">
          <button type="button" class="btn-outline" (click)="cancelar()">Cancelar</button>
          <button type="button" class="btn-primary" [disabled]="guardando()" (click)="guardar()">
            {{ guardando() ? 'Guardando…' : 'Guardar tarjeta' }}
          </button>
        </div>
      </app-dialog>
    </section>
  `,
})
export class TarjetasPage {
  private readonly cuenta = inject(CuentaService);
  private readonly injector = inject(Injector);

  tarjetas = signal<TarjetaGuardada[]>([]);
  mostrarForm = signal(false);
  guardando = signal(false);
  error = signal<string | null>(null);

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;

  constructor() {
    this.cargar();
  }

  predeterminada(id: string): void {
    this.cuenta.establecerPredeterminada(id).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar la tarjeta.'),
    });
  }

  private cargar(): void {
    this.cuenta.tarjetas().subscribe({
      next: (data) => this.tarjetas.set(data),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las tarjetas.'),
    });
  }

  abrirFormulario(): void {
    this.error.set(null);
    if (!STRIPE_PUBLISHABLE_KEY) {
      this.error.set('Stripe no está configurado (falta NG_APP_STRIPE_PUBLISHABLE_KEY).');
      return;
    }

    this.cuenta.iniciarGuardadoTarjeta().subscribe({
      next: ({ clientSecret }) => {
        this.mostrarForm.set(true);
        // App zoneless: hay que esperar al render real para que exista el div del diálogo.
        afterNextRender(() => this.montar(clientSecret), { injector: this.injector });
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo iniciar el guardado.'),
    });
  }

  private async montar(clientSecret: string): Promise<void> {
    this.stripe = await loadStripe(STRIPE_PUBLISHABLE_KEY);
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
    this.elements.create('payment').mount('#stripe-tarjeta-element');
  }

  async guardar(): Promise<void> {
    if (!this.stripe || !this.elements) return;
    this.guardando.set(true);
    this.error.set(null);

    const { error } = await this.stripe.confirmSetup({
      elements: this.elements,
      redirect: 'if_required',
    });
    this.guardando.set(false);

    if (error) {
      this.error.set(error.message ?? 'No se pudo guardar la tarjeta.');
      return;
    }
    this.cancelar();
    this.cargar();
  }

  cancelar(): void {
    this.elements = null;
    this.mostrarForm.set(false);
  }

  eliminar(id: string): void {
    this.cuenta
      .eliminarTarjeta(id)
      .subscribe(() => this.tarjetas.update((actuales) => actuales.filter((t) => t.id !== id)));
  }
}
