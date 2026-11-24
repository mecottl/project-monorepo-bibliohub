import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { Libro } from '@domain/catalogo/catalogo.model';
import { EstanteComponent } from '@shared/ui/estante/estante.component';
import { BookCardComponent } from '../book-card/book-card.component';

// "Quienes compraron esto también compraron" para el carrito: parte del primer libro y omite
// los que ya están en él.
@Component({
  selector: 'app-recomendados',
  imports: [EstanteComponent, BookCardComponent],
  template: `
    @if (visibles().length) {
      <section class="recomendados">
        <h2 class="font-display">Quienes compraron esto también compraron</h2>
        <app-estante etiqueta="Libros recomendados">
          @for (libro of visibles(); track libro.id) {
            <app-book-card [libro]="libro" />
          }
        </app-estante>
      </section>
    }
  `,
  styles: `
    .recomendados {
      margin-top: 32px;
    }
    .recomendados h2 {
      margin: 0 0 12px;
      font-size: 20px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecomendadosComponent {
  private readonly catalogo = inject(CatalogoService);

  /** Ids de los libros del carrito. */
  libroIds = input.required<string[]>();

  private readonly encontrados = signal<Libro[]>([]);
  visibles = computed(() => {
    const enCarrito = new Set(this.libroIds());
    return this.encontrados()
      .filter((l) => !enCarrito.has(l.id))
      .slice(0, 6);
  });

  constructor() {
    effect(() => {
      const id = this.libroIds()[0];
      if (!id) return this.encontrados.set([]);
      untracked(() =>
        this.catalogo.relacionados(id).subscribe({
          next: (libros) => this.encontrados.set(libros),
          error: () => this.encontrados.set([]),
        }),
      );
    });
  }
}
