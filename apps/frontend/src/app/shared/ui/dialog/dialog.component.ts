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
 * Modal genérico para "crear/editar algo" (referencia: el modal de "Nuevo proveedor"). Reemplaza los
 * modales hechos a mano en proveedores, catálogo y reportes. El contenido (formulario, lo que sea) se
 * proyecta; el diálogo pone fondo, foco atrapado, Esc y cierre al hacer clic fuera.
 */
@Component({
  selector: 'app-dialog',
  template: `
    @if (abierto()) {
      <div class="dialog__fondo" (click)="cerrado.emit()" aria-hidden="true"></div>
      <div
        #caja
        class="dialog"
        [class.dialog--ancho]="ancho()"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'dialog-titulo-' + id"
      >
        <header class="dialog__cabecera">
          <h2 [id]="'dialog-titulo-' + id" class="font-display">{{ titulo() }}</h2>
          <button type="button" class="dialog__cerrar" aria-label="Cerrar" (click)="cerrado.emit()">
            ×
          </button>
        </header>
        <div class="dialog__cuerpo">
          <ng-content />
        </div>
      </div>
    }
  `,
  styles: `
    .dialog__fondo {
      position: fixed;
      inset: 0;
      z-index: 800;
      background: rgba(0, 0, 0, 0.45);
    }
    .dialog {
      position: fixed;
      z-index: 801;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(480px, calc(100vw - 32px));
      max-height: 85vh;
      display: flex;
      flex-direction: column;
      background: var(--color-superficie);
      color: var(--color-negro-suave);
      border-radius: var(--border-radius-lg);
      box-shadow: var(--shadow-modal);
    }
    .dialog--ancho {
      width: min(720px, calc(100vw - 32px));
    }
    .dialog__cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 22px;
      border-bottom: 1px solid var(--color-beige);
    }
    .dialog__cabecera h2 {
      margin: 0;
      font-size: 20px;
    }
    .dialog__cerrar {
      border: none;
      background: none;
      color: var(--color-gris-oscuro);
      font-size: 26px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 8px;
      border-radius: var(--border-radius-sm);
    }
    .dialog__cerrar:hover {
      background: var(--color-beige);
    }
    .dialog__cuerpo {
      padding: 20px 22px 22px;
      overflow-y: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'teclado($event)' },
})
export class DialogComponent {
  private static contador = 0;
  readonly id = DialogComponent.contador++;

  abierto = input.required<boolean>();
  titulo = input.required<string>();
  /** Modales con formularios más largos (p. ej. pedido de compra). */
  ancho = input(false);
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
