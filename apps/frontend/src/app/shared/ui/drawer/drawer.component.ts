import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

const FOCUSABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Panel lateral para "ver el detalle de un registro de una lista" (referencia: el detalle de venta
 * en historial). A diferencia de app-dialog (crear/editar en un formulario), este es de solo
 * lectura y se abre desde el click en una fila de tabla.
 */
@Component({
  selector: 'app-drawer',
  template: `
    @if (abierto()) {
      <div class="drawer__fondo" (click)="cerrado.emit()" aria-hidden="true"></div>
      <div
        #caja
        class="drawer"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'drawer-titulo-' + id"
      >
        <header class="drawer__cabecera">
          <h2 [id]="'drawer-titulo-' + id" class="font-display">{{ titulo() }}</h2>
          <button type="button" class="drawer__cerrar" aria-label="Cerrar" (click)="cerrado.emit()">
            ×
          </button>
        </header>
        <div class="drawer__cuerpo" tabindex="0">
          <ng-content />
        </div>
      </div>
    }
  `,
  styles: `
    .drawer__fondo {
      position: fixed;
      inset: 0;
      z-index: 800;
      background: rgba(0, 0, 0, 0.35);
    }
    .drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 801;
      width: min(460px, 100vw);
      display: flex;
      flex-direction: column;
      background: var(--color-superficie);
      color: var(--color-negro-suave);
      box-shadow: var(--shadow-modal);
    }
    .drawer__cabecera {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 22px;
      border-bottom: 1px solid var(--color-beige);
    }
    .drawer__cabecera h2 {
      margin: 0;
      font-size: 20px;
    }
    .drawer__cerrar {
      border: none;
      background: none;
      color: var(--color-gris-oscuro);
      font-size: 26px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 8px;
      border-radius: var(--border-radius-sm);
    }
    .drawer__cerrar:hover {
      background: var(--color-beige);
    }
    .drawer__cuerpo {
      padding: 20px 22px 22px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
      font-family: var(--font-ui);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'teclado($event)' },
})
export class DrawerComponent {
  private static contador = 0;
  readonly id = DrawerComponent.contador++;

  abierto = input.required<boolean>();
  titulo = input.required<string>();
  cerrado = output<void>();

  private readonly caja = viewChild<ElementRef<HTMLElement>>('caja');
  private elementoPrevio: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.abierto()) {
        this.elementoPrevio = document.activeElement as HTMLElement | null;
        queueMicrotask(() =>
          this.caja()?.nativeElement.querySelector<HTMLElement>(FOCUSABLES)?.focus(),
        );
      } else {
        this.elementoPrevio?.focus();
        this.elementoPrevio = null;
      }
    });
  }

  teclado(evento: KeyboardEvent): void {
    if (!this.abierto()) return;
    if (evento.key === 'Escape') {
      this.cerrado.emit();
      return;
    }
    if (evento.key !== 'Tab') return;
    const focos = Array.from(
      this.caja()?.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLES) ?? [],
    );
    if (!focos.length) return;
    const primero = focos[0];
    const ultimo = focos[focos.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      ultimo.focus();
      evento.preventDefault();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      primero.focus();
      evento.preventDefault();
    }
  }
}
