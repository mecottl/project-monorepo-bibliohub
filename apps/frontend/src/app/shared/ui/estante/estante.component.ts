import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Estante horizontal de tarjetas con scroll-snap y flechas (referencia "Carousel Cards" de 21st.dev).
 * El contenido proyectado son las tarjetas; cada hijo directo queda alineado al inicio.
 */
@Component({
  selector: 'app-estante',
  template: `
    <section
      class="estante"
      role="group"
      aria-roledescription="carrusel"
      [attr.aria-label]="etiqueta()"
    >
      <button
        type="button"
        class="estante__flecha estante__flecha--izq"
        aria-label="Anterior"
        [disabled]="!hayAnterior()"
        (click)="mover(-1)"
      >
        ‹
      </button>
      <div #pista class="estante__pista" tabindex="0" (scroll)="actualizar()">
        <ng-content />
      </div>
      <button
        type="button"
        class="estante__flecha estante__flecha--der"
        aria-label="Siguiente"
        [disabled]="!haySiguiente()"
        (click)="mover(1)"
      >
        ›
      </button>
    </section>
  `,
  styles: `
    .estante {
      position: relative;
    }
    .estante__pista {
      display: flex;
      gap: 20px;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-behavior: smooth;
      padding: 4px 2px 12px;
      scrollbar-width: none;
    }
    .estante__pista::-webkit-scrollbar {
      display: none;
    }
    .estante__pista > ::ng-deep * {
      scroll-snap-align: start;
      flex: 0 0 auto;
      width: 210px;
    }
    .estante__pista:focus-visible {
      outline: 2px solid var(--color-morado);
      outline-offset: 2px;
      border-radius: var(--border-radius-md);
    }
    .estante__flecha {
      position: absolute;
      top: 40%;
      z-index: 2;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--color-beige);
      background: var(--color-superficie);
      color: var(--color-negro-suave);
      box-shadow: var(--shadow-card);
      font-size: 24px;
      line-height: 1;
      cursor: pointer;
    }
    .estante__flecha:disabled {
      opacity: 0;
      pointer-events: none;
    }
    .estante__flecha--izq {
      left: -14px;
    }
    .estante__flecha--der {
      right: -14px;
    }
    @media (prefers-reduced-motion: reduce) {
      .estante__pista {
        scroll-behavior: auto;
      }
    }
    @media (max-width: 640px) {
      .estante__pista > ::ng-deep * {
        width: 160px;
      }
      .estante__flecha {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstanteComponent {
  etiqueta = input('Libros');

  private readonly pista = viewChild.required<ElementRef<HTMLElement>>('pista');
  hayAnterior = signal(false);
  haySiguiente = signal(true);

  constructor() {
    // El estado de las flechas se calcula tras el primer render y al cambiar el contenido/tamaño.
    queueMicrotask(() => setTimeout(() => this.actualizar(), 300));
  }

  mover(direccion: 1 | -1): void {
    const el = this.pista().nativeElement;
    el.scrollBy({ left: direccion * el.clientWidth * 0.8 });
  }

  actualizar(): void {
    const el = this.pista().nativeElement;
    this.hayAnterior.set(el.scrollLeft > 4);
    this.haySiguiente.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }
}
