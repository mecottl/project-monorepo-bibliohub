import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface Pestana {
  etiqueta: string;
  /** Ruta (navega, como en Reportes) o valor (filtra en la misma página, como en Pedidos en línea). */
  ruta?: string;
  valor?: string;
  contador?: number;
}

/**
 * Barra de secciones única para todo el proyecto: navega por ruta (Reportes, Proveedores,
 * Inventario, Mi cuenta) o filtra en la misma página emitiendo `cambio` (Pedidos en línea, Bitácora).
 * Con `ruta` en las pestañas actúa como navegación; sin ella, como un grupo de pestañas controlado
 * por `activa`.
 */
@Component({
  selector: 'app-section-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="section-tabs" [attr.aria-label]="etiqueta()">
      @if (esNavegacion()) {
        @for (p of pestanas(); track p.ruta) {
          <a
            [routerLink]="p.ruta"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: !!exacta() }"
            >{{ p.etiqueta }}</a
          >
        }
      } @else {
        <div role="tablist" [attr.aria-label]="etiqueta()">
          @for (p of pestanas(); track p.valor) {
            <button
              type="button"
              role="tab"
              [class.is-active]="activa() === p.valor"
              [attr.aria-selected]="activa() === p.valor"
              (click)="cambio.emit(p.valor!)"
            >
              {{ p.etiqueta }}
              @if (p.contador !== undefined) {
                <span class="section-tabs__contador">{{ p.contador }}</span>
              }
            </button>
          }
        </div>
      }
    </nav>
  `,
  styles: `
    .section-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 20px;
      border-bottom: 1px solid var(--color-beige);
    }
    .section-tabs [role='tablist'] {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .section-tabs a,
    .section-tabs button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 4px;
      margin-bottom: -1px;
      border: none;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--color-gris-oscuro);
      font-family: var(--font-ui);
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .section-tabs a + a,
    .section-tabs button + button {
      margin-left: 18px;
    }
    .section-tabs a.is-active,
    .section-tabs button.is-active {
      color: var(--color-negro-suave);
      border-bottom-color: var(--color-cafe-medio);
    }
    .section-tabs__contador {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: var(--color-beige);
      color: var(--color-gris-oscuro);
      font-size: 11px;
    }
    .section-tabs button.is-active .section-tabs__contador {
      background: var(--color-cafe-medio);
      color: var(--color-sobre-acento);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionTabsComponent {
  pestanas = input.required<Pestana[]>();
  etiqueta = input('Secciones');
  /** Solo modo filtro: valor de la pestaña activa. */
  activa = input<string | null>(null);
  /** Reportes usa coincidencia exacta en su primera pestaña; el resto no la necesita. */
  exacta = input(false);
  cambio = output<string>();

  esNavegacion(): boolean {
    return !!this.pestanas()[0]?.ruta;
  }
}
