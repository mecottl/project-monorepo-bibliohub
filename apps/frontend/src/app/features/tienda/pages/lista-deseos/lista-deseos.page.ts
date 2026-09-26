import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookCardComponent } from '../../components/book-card/book-card.component';
import { ListaDeseosService } from '@domain/lista-deseos/lista-deseos.service';
import { Libro } from '@domain/catalogo/catalogo.model';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { LibrosSkeletonComponent } from '@shared/ui/skeleton/libros-skeleton.component';

@Component({
  selector: 'app-lista-deseos',
  imports: [LibrosSkeletonComponent, EmptyStateComponent, BookCardComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="lista-deseos">
      <h1 class="font-display">Lista de deseos</h1>
      @if (cargando()) {
        <app-libros-skeleton [cantidad]="4" />
      } @else if (libros().length === 0) {
        <app-empty-state
          icono="deseos"
          title="Tu lista de deseos está vacía"
          description="Toca el corazón de un libro para guardarlo aquí."
        >
          <a routerLink="/inicio" class="btn-primary">Explorar libros</a>
        </app-empty-state>
      } @else {
        <div class="lista-deseos__grid">
          @for (libro of libros(); track libro.id) {
            <app-book-card [libro]="libro" />
          }
        </div>
      }
    </section>
  `,
  styles: `
    .lista-deseos {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .lista-deseos__vacia {
      color: var(--color-gris-oscuro);
    }
    .lista-deseos__grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 220px));
      gap: 24px;
    }
    @media (max-width: 480px) {
      .lista-deseos__grid {
        grid-template-columns: repeat(auto-fill, minmax(140px, 170px));
        gap: 16px;
      }
    }
  `,
})
export class ListaDeseosPage {
  private readonly service = inject(ListaDeseosService);

  libros = signal<Libro[]>([]);
  cargando = signal(true);

  constructor() {
    this.service.cargarIds();
    this.service.listar().subscribe({
      next: (libros) => {
        this.libros.set(libros);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
