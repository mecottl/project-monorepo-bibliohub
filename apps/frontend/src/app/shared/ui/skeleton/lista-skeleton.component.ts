import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SkeletonComponent } from './skeleton.component';

/** Filas de carga para listados y tarjetas de Mi cuenta / administración. */
@Component({
  selector: 'app-lista-skeleton',
  imports: [SkeletonComponent],
  template: `
    <div class="sk-lista" role="status" aria-live="polite" aria-busy="true">
      <span class="sr-only">Cargando…</span>
      @for (n of items(); track n) {
        <app-skeleton [alto]="alto()" radio="12px" />
      }
    </div>
  `,
  styles: `
    .sk-lista {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaSkeletonComponent {
  filas = input(3);
  alto = input('64px');
  items = computed(() => Array.from({ length: this.filas() }, (_, i) => i));
}
