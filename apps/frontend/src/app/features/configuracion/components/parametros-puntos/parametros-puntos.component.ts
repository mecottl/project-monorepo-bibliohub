import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ToastService } from '@core/toast/toast.service';
import {
  ConfiguracionService,
  ParametroConfiguracion,
} from '@domain/configuracion/configuracion.service';
import { PuntosService } from '@domain/puntos/puntos.service';

interface CampoPuntos {
  clave: string;
  etiqueta: string;
  ayuda: string;
  grupo: string;
}

const CAMPOS: CampoPuntos[] = [
  {
    clave: 'tasa_puntos_acumulacion',
    grupo: 'Tasas',
    etiqueta: 'Pesos por punto ganado',
    ayuda: 'Cada cuántos pesos de compra se gana 1 punto.',
  },
  {
    clave: 'tasa_puntos_canje',
    grupo: 'Tasas',
    etiqueta: 'Pesos por punto canjeado',
    ayuda: 'Cuántos pesos descuenta 1 punto al canjearlo.',
  },
  {
    clave: 'dias_expiracion_puntos',
    grupo: 'Caducidad',
    etiqueta: 'Caducidad de los puntos (días)',
    ayuda:
      '0 = los puntos no caducan. Si no se usan, vencen estos días después de ganarse. Al activarla, los puntos ya más antiguos que el plazo vencen en la siguiente corrida (revisa antes el aviso previo).',
  },
  {
    clave: 'dias_aviso_expiracion',
    grupo: 'Caducidad',
    etiqueta: 'Aviso previo (días)',
    ayuda: 'Con cuántos días de anticipación se avisa al cliente de puntos por vencer.',
  },
  {
    clave: 'nivel_plata_desde',
    grupo: 'Niveles',
    etiqueta: 'Nivel Plata desde (MXN)',
    ayuda: 'Compras de los últimos 12 meses para llegar a Plata.',
  },
  {
    clave: 'multiplicador_plata',
    grupo: 'Niveles',
    etiqueta: 'Multiplicador Plata',
    ayuda: 'Por cuánto se multiplican los puntos ganados en nivel Plata (p. ej. 1.25).',
  },
  {
    clave: 'nivel_oro_desde',
    grupo: 'Niveles',
    etiqueta: 'Nivel Oro desde (MXN)',
    ayuda: 'Compras de los últimos 12 meses para llegar a Oro.',
  },
  {
    clave: 'multiplicador_oro',
    grupo: 'Niveles',
    etiqueta: 'Multiplicador Oro',
    ayuda: 'Por cuánto se multiplican los puntos ganados en nivel Oro (p. ej. 1.5).',
  },
];

const GRUPOS = ['Tasas', 'Caducidad', 'Niveles'].map((titulo) => ({
  titulo,
  campos: CAMPOS.filter((c) => c.grupo === titulo),
}));

/** Parámetros del programa de lealtad: tasas, caducidad y niveles (solo administrador). */
@Component({
  selector: 'app-parametros-puntos',
  imports: [FormsModule],
  styleUrl: '../../../../shared/styles/ajustes-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="configuracion__panel">
      <h2 class="font-display">Programa de puntos</h2>

      @if (error()) {
        <p class="configuracion__error" role="alert">{{ error() }}</p>
      }

      <form class="configuracion__form" (ngSubmit)="guardar()">
        @for (g of grupos; track g.titulo) {
          <div class="configuracion__grupo" role="group" [attr.aria-label]="g.titulo">
            <h3>{{ g.titulo }}</h3>
            @for (c of g.campos; track c.clave) {
              <div class="field">
                <label [for]="'p-' + c.clave">{{ c.etiqueta }}</label>
                <input
                  [id]="'p-' + c.clave"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                  [name]="c.clave"
                  [ngModel]="valores()[c.clave] ?? ''"
                  (ngModelChange)="cambiar(c.clave, $event)"
                />
                <small class="ayuda-contrasena">{{ c.ayuda }}</small>
              </div>
            }
          </div>
        }
        <button type="submit" class="btn-primary" [disabled]="!hayCambios() || guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar parámetros' }}
        </button>
      </form>

      <button
        type="button"
        class="btn-outline configuracion__cerrar-todas"
        [disabled]="venciendo()"
        (click)="vencerAhora()"
      >
        {{ venciendo() ? 'Aplicando…' : 'Aplicar el vencimiento de puntos ahora' }}
      </button>
      <small class="ayuda-contrasena"
        >El vencimiento también se aplica solo, al arrancar el sistema y cada 6 horas.</small
      >
    </div>
  `,
})
export class ParametrosPuntosComponent {
  private readonly api = inject(ConfiguracionService);
  private readonly puntos = inject(PuntosService);
  private readonly toast = inject(ToastService);

  readonly grupos = GRUPOS;
  private original = signal<Record<string, string>>({});
  valores = signal<Record<string, string>>({});
  error = signal<string | null>(null);
  guardando = signal(false);
  venciendo = signal(false);

  hayCambios = computed(() =>
    CAMPOS.some((c) => (this.valores()[c.clave] ?? '') !== (this.original()[c.clave] ?? '')),
  );

  constructor() {
    this.api.listar().subscribe((lista: ParametroConfiguracion[]) => {
      const mapa = Object.fromEntries(lista.map((p) => [p.clave, p.valor]));
      this.original.set(mapa);
      this.valores.set(mapa);
    });
  }

  cambiar(clave: string, valor: string): void {
    this.valores.update((v) => ({ ...v, [clave]: valor }));
  }

  guardar(): void {
    const cambios = CAMPOS.filter(
      (c) => (this.valores()[c.clave] ?? '') !== (this.original()[c.clave] ?? ''),
    );
    if (!cambios.length) return;
    this.guardando.set(true);
    this.error.set(null);
    // Se guarda de uno en uno: el servidor valida cada valor contra su tipo.
    const guardarSiguiente = (i: number): void => {
      if (i >= cambios.length) {
        this.guardando.set(false);
        this.toast.exito('Parámetros guardados.');
        return;
      }
      const c = cambios[i];
      const valor = (this.valores()[c.clave] ?? '').trim().replace(',', '.');
      this.api.actualizar(c.clave, valor).subscribe({
        next: (p) => {
          this.original.update((o) => ({ ...o, [c.clave]: p.valor }));
          this.valores.update((v) => ({ ...v, [c.clave]: p.valor }));
          guardarSiguiente(i + 1);
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          const m = err.error?.message;
          this.error.set(
            `${c.etiqueta}: ${Array.isArray(m) ? m[0] : (m ?? 'no se pudo guardar.')}`,
          );
        },
      });
    };
    guardarSiguiente(0);
  }

  vencerAhora(): void {
    this.venciendo.set(true);
    this.puntos.vencerAhora().subscribe({
      next: (r) => {
        this.venciendo.set(false);
        this.toast.exito(
          r.puntos > 0
            ? `Se vencieron ${r.puntos} puntos de ${r.clientes} clientes.`
            : 'No había puntos por vencer.',
        );
      },
      error: () => {
        this.venciendo.set(false);
        this.error.set('No se pudo aplicar el vencimiento.');
      },
    });
  }
}
