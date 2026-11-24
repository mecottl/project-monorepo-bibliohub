import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';

// Casilla "Acepto los términos…" con enlaces a los documentos legales. Los enlaces abren en otra
// pestaña para no perder lo que el usuario ya escribió en el formulario.
@Component({
  selector: 'app-aceptar-terminos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="aceptar">
      <input
        type="checkbox"
        [checked]="aceptado()"
        (change)="aceptado.set($any($event.target).checked)"
      />
      <span>
        {{ verbo() }}
        <a routerLink="/terminos" target="_blank">términos y condiciones</a>,
        @if (conDevoluciones()) {
          la <a routerLink="/devoluciones" target="_blank">política de devoluciones</a> y
        }
        el <a routerLink="/privacidad" target="_blank">aviso de privacidad</a>.
      </span>
    </label>
  `,
  styles: `
    .aceptar {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-family: var(--font-ui);
      font-size: 14px;
      line-height: 1.5;
      color: var(--color-negro-suave);
      cursor: pointer;
    }
    .aceptar input {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      margin-top: 2px;
      accent-color: var(--color-cafe-medio);
    }
    .aceptar a {
      color: var(--color-acento-texto);
      font-weight: 500;
      text-decoration: underline;
    }
  `,
})
export class AceptarTerminosComponent {
  readonly aceptado = model(false);
  readonly verbo = input('Acepto los');
  readonly conDevoluciones = input(false);
}
