import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SkeletonComponent } from './skeleton.component';

/** Cuadrícula de tarjetas de libro en carga (portada, título, autor y precio), como el "Product Grid Skeleton" de 21st.dev. */
@Component({
  selector: 'app-libros-skeleton',
  imports: [SkeletonComponent],
  template: `
    <div class="sk-grid" role="status" aria-live="polite" aria-busy="true">
      <span class="sr-only">Cargando libros…</span>
      @for (n of items(); track n) {
        <div class="sk-card" aria-hidden="true">
          <app-skeleton alto="240px" radio="10px" />
          <app-skeleton ancho="80%" alto="14px" />
          <app-skeleton ancho="55%" alto="12px" />
          <app-skeleton ancho="35%" alto="14px" />
          <app-skeleton alto="36px" radio="8px" />
        </div>
      }
    </div>
  `,
  styles: `
    .sk-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 220px));
      gap: 24px;
    }
    .sk-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 12px;
      background: var(--color-superficie);
      border: 1px solid var(--color-beige);
      border-radius: var(--border-radius-lg);
    }
    @media (max-width: 640px) {
      .sk-grid {
        grid-template-columns: repeat(auto-fill, minmax(140px, 170px));
        gap: 16px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibrosSkeletonComponent {
  cantidad = input(8);
  items = computed(() => Array.from({ length: this.cantidad() }, (_, i) => i));
}
