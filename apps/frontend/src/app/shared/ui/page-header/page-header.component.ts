import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Cabecera estándar de página de administración: título, subtítulo opcional y acciones a la
 * derecha (proyectadas). Unifica lo que antes cada pantalla armaba a mano (proveedores, empleados,
 * inventario, bitácora…).
 */
@Component({
  selector: 'app-page-header',
  template: `
    <header class="page-header">
      <div class="page-header__texto">
        <h1 class="font-display">{{ titulo() }}</h1>
        @if (subtitulo()) {
          <p class="page-header__subtitulo">{{ subtitulo() }}</p>
        }
      </div>
      <div class="page-header__acciones">
        <ng-content />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    .page-header h1 {
      margin: 0;
    }
    .page-header__subtitulo {
      margin: 4px 0 0;
      color: var(--color-gris-oscuro);
      font-family: var(--font-ui);
      font-size: 14px;
    }
    .page-header__acciones {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .page-header__acciones:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  titulo = input.required<string>();
  subtitulo = input<string | null>(null);
}
