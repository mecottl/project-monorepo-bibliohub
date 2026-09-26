import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '@core/toast/toast.service';

const RUTAS: Record<string, string> = {
  exito: 'M20 6 9 17l-5-5',
  error:
    'M12 8v5M12 16.01V16M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  aviso: 'M12 8v5M12 16.01V16M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  info: 'M12 11v5M12 8.01V8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
};

/** Contenedor de toasts: región viva (educada para éxito/info, asertiva para errores). Se monta una vez en <app-root>. */
@Component({
  selector: 'app-toast-host',
  template: `
    <div class="toasts" role="region" aria-label="Notificaciones">
      @for (t of servicio.toasts(); track t.id) {
        <div
          class="toast toast--{{ t.tipo }}"
          [attr.role]="t.tipo === 'error' ? 'alert' : 'status'"
          [attr.aria-live]="t.tipo === 'error' ? 'assertive' : 'polite'"
        >
          <svg class="toast__icono" viewBox="0 0 24 24" aria-hidden="true">
            <path [attr.d]="rutas[t.tipo]" />
          </svg>
          <span class="toast__mensaje">{{ t.mensaje }}</span>
          @if (t.accion; as accion) {
            <button
              type="button"
              class="toast__accion"
              (click)="accion.ejecutar(); servicio.cerrar(t.id)"
            >
              {{ accion.etiqueta }}
            </button>
          }
          <button
            type="button"
            class="toast__cerrar"
            aria-label="Cerrar notificación"
            (click)="servicio.cerrar(t.id)"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      background: var(--color-superficie);
      color: var(--color-negro-suave);
      border: 1px solid var(--color-beige);
      border-left: 4px solid var(--toast-color);
      border-radius: var(--border-radius-md);
      box-shadow: var(--shadow-modal);
      font-family: var(--font-ui);
      font-size: 14px;
      animation: toast-entrada 0.25s ease-out;
    }
    .toast--exito {
      --toast-color: var(--color-exito-texto);
    }
    .toast--error {
      --toast-color: var(--color-error-texto);
    }
    .toast--aviso {
      --toast-color: var(--color-aviso-texto);
    }
    .toast--info {
      --toast-color: var(--color-morado-texto);
    }
    .toast__icono {
      flex: none;
      width: 20px;
      height: 20px;
      fill: none;
      stroke: var(--toast-color);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .toast__mensaje {
      flex: 1;
    }
    .toast__accion {
      background: none;
      border: none;
      color: var(--color-acento-texto);
      font-weight: 600;
      cursor: pointer;
      padding: 4px 6px;
    }
    .toast__cerrar {
      background: none;
      border: none;
      color: var(--color-gris-oscuro);
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 6px;
    }
    @keyframes toast-entrada {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .toast {
        animation: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHostComponent {
  readonly servicio = inject(ToastService);
  readonly rutas = RUTAS;
}
