import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

/**
 * Tarjeta de saldo de puntos (referencia "Moving Dot Card" de 21st.dev): fondo oscuro con un punto de luz
 * que recorre el borde y un contador que sube hasta el saldo. En modo oscuro es igual al diseño de
 * referencia; en modo claro adopta el acento morado de puntos (--color-morado) sobre fondo claro.
 */
@Component({
  selector: 'app-puntos-card',
  template: `
    <div class="puntos-card" role="group" aria-label="Saldo de puntos">
      <span class="puntos-card__etiqueta">Saldo disponible</span>
      <strong class="puntos-card__valor" [attr.aria-label]="saldo() + ' puntos'">{{
        mostrado()
      }}</strong>
      <span class="puntos-card__unidad">puntos</span>
      @if (detalle()) {
        <p class="puntos-card__detalle">{{ detalle() }}</p>
      }
      <span class="puntos-card__punto" aria-hidden="true"></span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .puntos-card {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 28px 24px;
      border-radius: 18px;
      color: #f4efe6;
      background:
        radial-gradient(120% 90% at 50% 0%, rgba(167, 139, 250, 0.22), transparent 60%),
        linear-gradient(160deg, #241d17, #15110d);
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: var(--shadow-card);
      font-family: var(--font-ui);
      text-align: center;
    }
    .puntos-card__etiqueta {
      font-size: 12px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #cfc6b6;
    }
    .puntos-card__valor {
      font-family: var(--font-display);
      font-size: 56px;
      line-height: 1.05;
      background: linear-gradient(180deg, #ffffff, #c9b8ff);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .puntos-card__unidad {
      font-size: 13px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #cfc6b6;
    }
    .puntos-card__detalle {
      margin: 10px 0 0;
      max-width: 46ch;
      font-size: 13px;
      color: #cfc6b6;
    }
    /* El punto recorre el borde de la tarjeta */
    .puntos-card__punto {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .puntos-card__punto::after {
      content: '';
      position: absolute;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #d8ccff;
      box-shadow:
        0 0 10px 3px rgba(167, 139, 250, 0.75),
        0 0 24px 8px rgba(167, 139, 250, 0.35);
      offset-path: inset(0 round 18px);
      offset-rotate: 0deg;
      animation: puntos-recorrer 7s linear infinite;
    }
    @keyframes puntos-recorrer {
      from {
        offset-distance: 0%;
      }
      to {
        offset-distance: 100%;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .puntos-card__punto::after {
        animation: none;
        offset-distance: 12%;
      }
    }

    /* Modo claro: mismo layout, paleta clara con el acento morado de puntos. */
    :host-context([data-theme='light']) .puntos-card {
      color: var(--color-negro-suave);
      background:
        radial-gradient(120% 90% at 50% 0%, rgba(124, 92, 255, 0.14), transparent 60%),
        linear-gradient(160deg, #ffffff, var(--color-crema));
      border-color: var(--color-beige);
    }
    :host-context([data-theme='light']) .puntos-card__etiqueta,
    :host-context([data-theme='light']) .puntos-card__unidad,
    :host-context([data-theme='light']) .puntos-card__detalle {
      color: var(--color-gris-oscuro);
    }
    :host-context([data-theme='light']) .puntos-card__valor {
      background: linear-gradient(180deg, var(--color-morado), var(--color-morado-dark));
      -webkit-background-clip: text;
      background-clip: text;
    }
    :host-context([data-theme='light']) .puntos-card__punto::after {
      background: var(--color-morado);
      box-shadow:
        0 0 10px 3px rgba(124, 92, 255, 0.45),
        0 0 24px 8px rgba(124, 92, 255, 0.25);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PuntosCardComponent {
  saldo = input.required<number>();
  detalle = input<string | null>(null);

  mostrado = signal(0);
  private raf = 0;

  constructor() {
    const destruir = inject(DestroyRef);
    // Cuenta hasta el saldo (sin animación si el usuario prefiere menos movimiento).
    effect(() => {
      const meta = this.saldo();
      cancelAnimationFrame(this.raf);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || meta <= 0) {
        this.mostrado.set(meta);
        return;
      }
      const inicio = performance.now();
      const duracion = 900;
      const paso = (ahora: number) => {
        const t = Math.min((ahora - inicio) / duracion, 1);
        this.mostrado.set(Math.round(meta * (1 - Math.pow(1 - t, 3))));
        if (t < 1) this.raf = requestAnimationFrame(paso);
      };
      this.raf = requestAnimationFrame(paso);
    });
    destruir.onDestroy(() => cancelAnimationFrame(this.raf));
  }
}
