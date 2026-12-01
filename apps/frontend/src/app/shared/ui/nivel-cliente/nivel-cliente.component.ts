import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { InfoPuntos } from '@domain/puntos/puntos.service';

/** Insignia del nivel del cliente (Bronce, Plata u Oro), su avance al siguiente y el aviso de puntos por vencer. */
@Component({
  selector: 'app-nivel-cliente',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (info(); as i) {
      <div class="nivel" [class]="'nivel nivel--' + i.nivel.nivel.toLowerCase()">
        <div class="nivel__cabecera">
          <span class="nivel__insignia" [attr.aria-label]="'Nivel ' + i.nivel.nivel">
            <span aria-hidden="true">★</span> {{ i.nivel.nivel }}
          </span>
          <span class="nivel__mult">
            @if (i.nivel.multiplicador > 1) {
              Ganas ×{{ i.nivel.multiplicador }} puntos
            } @else {
              Puntos normales
            }
          </span>
        </div>

        @if (i.nivel.siguiente; as s) {
          <div
            class="nivel__barra"
            role="progressbar"
            aria-label="Avance al siguiente nivel"
            [attr.aria-valuenow]="progreso()"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span [style.width.%]="progreso()"></span>
          </div>
          <p class="nivel__texto">
            Compras de los últimos 12 meses: {{ i.nivel.comprasAnio | currency }}. Te faltan
            {{ s.faltan | currency }} para {{ s.nombre }} (×{{ s.multiplicador }} puntos).
          </p>
        } @else {
          <p class="nivel__texto">
            Compras de los últimos 12 meses: {{ i.nivel.comprasAnio | currency }}. Tienes el nivel
            más alto.
          </p>
        }

        @if (i.expiracion.dias > 0) {
          <p class="nivel__texto">
            Los puntos caducan {{ i.expiracion.dias }} días después de ganarse.
          </p>
          @if (i.expiracion.porVencer > 0 && i.expiracion.proximoVencimiento) {
            <p class="nivel__aviso" role="status">
              Tienes {{ i.expiracion.porVencer }} puntos por vencer. El primero vence el
              {{ i.expiracion.proximoVencimiento | date: 'dd/MM/yyyy' }}: úsalos en tu próxima
              compra.
            </p>
          }
        }
      </div>
    }
  `,
  styles: `
    .nivel {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 14px 16px;
      border: 1px solid var(--color-beige);
      border-radius: var(--border-radius-md);
      background: var(--color-superficie);
      font-family: var(--font-ui);
      font-size: 13px;
    }
    .nivel__cabecera {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .nivel__insignia {
      padding: 3px 12px;
      border-radius: 999px;
      font-weight: 700;
      background: var(--nivel-fondo, #d9b38c);
      color: var(--nivel-texto, #4a2f17);
    }
    .nivel--bronce {
      --nivel-fondo: #e8cdb0;
      --nivel-texto: #5a3a1c;
    }
    .nivel--plata {
      --nivel-fondo: #dfe3e8;
      --nivel-texto: #33404d;
    }
    .nivel--oro {
      --nivel-fondo: #f6e2a0;
      --nivel-texto: #6b4d00;
    }
    .nivel__mult {
      color: var(--color-gris-oscuro);
    }
    .nivel__barra {
      height: 8px;
      border-radius: 999px;
      background: var(--color-beige);
      overflow: hidden;
    }
    .nivel__barra span {
      display: block;
      height: 100%;
      background: var(--color-morado);
    }
    .nivel__texto {
      margin: 0;
      color: var(--color-gris-oscuro);
    }
    .nivel__aviso {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--border-radius-md);
      background: var(--color-aviso-fondo);
      color: var(--color-aviso-texto);
      font-weight: 600;
    }
  `,
})
export class NivelClienteComponent {
  info = input.required<InfoPuntos>();

  /** Avance (0–100) dentro del tramo hacia el siguiente nivel. */
  progreso = computed(() => {
    const s = this.info().nivel.siguiente;
    if (!s || s.desde <= 0) return 100;
    const compras = this.info().nivel.comprasAnio;
    return Math.min(100, Math.max(0, Math.round((compras / s.desde) * 100)));
  });
}
