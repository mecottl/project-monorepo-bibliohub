import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EstadoPedidoLinea, TipoEntrega } from '@domain/pedidos/pedido.model';
import { ETIQUETAS_ESTADO, pasosRastreo } from '@domain/pedidos/pedido-estado';

@Component({
  selector: 'app-pedido-tracker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (estado() === 'cancelado') {
      <p class="tracker__cancelado">Este pedido fue cancelado.</p>
    } @else {
      <ol class="tracker" [class.tracker--vertical]="vertical()" aria-label="Rastreo del pedido">
        @for (paso of pasos(); track paso; let i = $index) {
          <li
            [class.is-done]="i < indice()"
            [class.is-current]="i === indice()"
            [attr.aria-current]="i === indice() ? 'step' : null"
          >
            <span class="tracker__punto">{{ i < indice() ? '✓' : i + 1 }}</span>
            <span class="tracker__label">{{ etiquetas[paso] }}</span>
            @if (vertical()) {
              <span class="tracker__estado">{{
                i < indice() ? 'Completado' : i === indice() ? 'En curso' : 'Pendiente'
              }}</span>
            }
          </li>
        }
      </ol>
    }
  `,
  styles: `
    .tracker {
      display: flex;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .tracker li {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      position: relative;
    }
    .tracker li:not(:first-child)::before {
      content: '';
      position: absolute;
      top: 14px;
      right: 50%;
      width: 100%;
      height: 2px;
      background: var(--color-beige);
    }
    .tracker li.is-done:not(:first-child)::before,
    .tracker li.is-current:not(:first-child)::before {
      background: var(--color-cafe-medio);
    }
    .tracker__punto {
      position: relative;
      z-index: 1;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 700;
      background: var(--color-beige);
      color: var(--color-gris-oscuro);
    }
    .is-done .tracker__punto {
      background: var(--color-cafe-claro);
      color: var(--color-sobre-acento);
    }
    .is-current .tracker__punto {
      background: var(--color-cafe-medio);
      color: var(--color-sobre-acento);
    }
    .tracker__label {
      font-size: 12px;
      font-weight: 600;
      color: var(--color-gris-oscuro);
      text-align: center;
    }
    .is-current .tracker__label {
      color: var(--color-cafe-oscuro);
    }
    /* Línea de tiempo vertical (como el "Order History" de 21st.dev) */
    .tracker--vertical {
      flex-direction: column;
      gap: 0;
    }
    .tracker--vertical li {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 0 0 22px;
    }
    .tracker--vertical li:last-child {
      padding-bottom: 0;
    }
    .tracker--vertical li:not(:first-child)::before {
      top: auto;
      right: auto;
      bottom: calc(100% - 14px);
      left: 13px;
      width: 2px;
      height: calc(100% - 0px);
    }
    .tracker--vertical .tracker__label {
      text-align: left;
      font-size: 14px;
      flex: 1;
    }
    .tracker__estado {
      font-size: 12px;
      color: var(--color-gris-oscuro);
    }
    .is-current .tracker__punto {
      box-shadow: 0 0 0 5px color-mix(in srgb, var(--color-cafe-medio) 22%, transparent);
    }
    .tracker__cancelado {
      color: var(--color-error-texto);
      font-weight: 600;
      margin: 0;
    }
  `,
})
export class PedidoTrackerComponent {
  estado = input.required<EstadoPedidoLinea>();
  tipoEntrega = input.required<TipoEntrega>();
  /** Línea de tiempo vertical (detalle del pedido); por defecto, barra horizontal compacta. */
  vertical = input(false);

  readonly etiquetas = ETIQUETAS_ESTADO;
  pasos = computed(() => pasosRastreo(this.tipoEntrega()));
  indice = computed(() => this.pasos().indexOf(this.estado()));
}
