import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { CuentaService, PuntosCuenta } from '@domain/cuenta/cuenta.service';
import { ListaSkeletonComponent } from '@shared/ui/skeleton/lista-skeleton.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { NivelClienteComponent } from '@shared/ui/nivel-cliente/nivel-cliente.component';
import { PuntosCardComponent } from '@shared/ui/puntos-card/puntos-card.component';

@Component({
  selector: 'app-cuenta-puntos',
  imports: [
    PuntosCardComponent,
    NivelClienteComponent,
    EmptyStateComponent,
    ListaSkeletonComponent,
    DatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../../../shared/styles/cuenta-shared.css',
  template: `
    <section class="cuenta-page">
      <h1 class="font-display">Mis puntos</h1>

      @if (datos(); as datos) {
        <app-puntos-card
          [saldo]="datos.saldo"
          [detalle]="
            'Ganas 1 punto por cada $' +
            datos.pesosPorPunto +
            ' de compra y cada punto equivale a $' +
            datos.pesosPorPuntoCanjeado +
            ' de descuento.'
          "
        />

        <app-nivel-cliente [info]="datos" />

        <div class="cuenta-card">
          <h2 class="font-display">Movimientos</h2>
          @for (m of datos.movimientos; track m.id) {
            <div class="puntos-mov">
              <span>
                {{ m.concepto ?? (m.tipo === 'ganado' ? 'Puntos ganados' : 'Puntos canjeados') }}
                <small class="cuenta-hint"
                  >· {{ m.canal === 'pos' ? 'Tienda' : 'En línea' }} ·
                  {{ m.fecha | date: 'dd/MM/yyyy' }}</small
                >
              </span>
              <span [class]="m.tipo">{{ m.tipo === 'ganado' ? '+' : '−' }}{{ m.puntos }}</span>
            </div>
          } @empty {
            <app-empty-state
              icono="deseos"
              title="Aún no tienes movimientos"
              description="Tus puntos ganados y canjeados aparecerán aquí."
            />
          }
        </div>
      } @else {
        <app-lista-skeleton [filas]="3" alto="72px" />
      }
    </section>
  `,
})
export class PuntosPage {
  datos = signal<PuntosCuenta | null>(null);

  constructor() {
    inject(CuentaService)
      .puntos()
      .subscribe((datos) => this.datos.set(datos));
  }
}
