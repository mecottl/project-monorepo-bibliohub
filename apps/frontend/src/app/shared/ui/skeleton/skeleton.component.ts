import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Bloque de carga con brillo suave (respeta prefers-reduced-motion). Decorativo: el contenedor anuncia el estado. */
@Component({
  selector: 'app-skeleton',
  template: '',
  host: {
    'aria-hidden': 'true',
    '[style.width]': 'ancho()',
    '[style.height]': 'alto()',
    '[style.border-radius]': 'radio()',
  },
  styles: `
    :host {
      display: block;
      background: linear-gradient(
        90deg,
        var(--color-beige) 0%,
        color-mix(in srgb, var(--color-beige) 55%, var(--color-superficie)) 50%,
        var(--color-beige) 100%
      );
      background-size: 200% 100%;
      animation: skeleton-brillo 1.4s ease-in-out infinite;
    }
    @keyframes skeleton-brillo {
      from {
        background-position: 200% 0;
      }
      to {
        background-position: -200% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonComponent {
  ancho = input('100%');
  alto = input('16px');
  radio = input('6px');
}
