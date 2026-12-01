import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { CuentaService, Perfil } from '@domain/cuenta/cuenta.service';
import { ToastService } from '@core/toast/toast.service';
import { NivelClienteComponent } from '@shared/ui/nivel-cliente/nivel-cliente.component';
import { InfoPuntos } from '@domain/puntos/puntos.service';
import { KodamaAvatarComponent } from '@shared/ui/kodama-avatar/kodama-avatar.component';

@Component({
  selector: 'app-cuenta-perfil',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    KodamaAvatarComponent,
    NivelClienteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../../../shared/styles/cuenta-shared.css'],
  styles: `
    .perfil-resumen {
      flex-direction: row;
      align-items: center;
      gap: 18px;
      flex-wrap: wrap;
    }
    .perfil-resumen__datos {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-width: 160px;
    }
    .perfil-resumen__datos strong {
      font-size: 22px;
    }
    .perfil-resumen__puntos {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 10px 20px;
      border-radius: var(--border-radius-md);
      background: var(--color-crema);
      color: var(--color-morado-texto);
      text-decoration: none;
      font-size: 13px;
    }
    .perfil-resumen__puntos span {
      font-size: 28px;
      line-height: 1.1;
    }
    .perfil-atajos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
    }
    .perfil-atajos a {
      padding: 16px 20px;
      text-decoration: none;
      color: var(--color-cafe-oscuro);
      font-weight: 600;
    }
    .perfil-atajos a:hover {
      border-color: var(--color-cafe-claro);
    }
  `,
  template: `
    <section class="cuenta-page">
      <h1 class="font-display">Mi perfil</h1>

      @if (perfil(); as p) {
        <div class="perfil-resumen cuenta-card">
          <app-kodama-avatar [semilla]="p.id" [size]="72" />
          <div class="perfil-resumen__datos">
            <strong class="font-display">{{ p.nombre || 'Cliente' }}</strong>
            <span class="cuenta-hint">{{ p.telefono }}</span>
            <span class="cuenta-hint">Cliente desde {{ p.fechaRegistro | date: 'MMMM y' }}</span>
          </div>
          <a class="perfil-resumen__puntos" routerLink="/cuenta/puntos">
            <span class="font-display">{{ p.puntosSaldo }}</span>
            puntos
          </a>
        </div>
      }

      @if (nivel(); as n) {
        <app-nivel-cliente [info]="n" />
      }

      <form class="cuenta-card cuenta-form" [formGroup]="form" (ngSubmit)="guardar()">
        <div class="field">
          <label for="nombre">Nombre</label>
          <input id="nombre" type="text" formControlName="nombre" autocomplete="name" />
        </div>
        <div class="field">
          <label for="telefono">Teléfono</label>
          <input id="telefono" type="text" [value]="telefono()" readonly />
          <span class="cuenta-hint">No se puede cambiar.</span>
        </div>

        @if (error()) {
          <p class="cuenta-error">{{ error() }}</p>
        }

        <button type="submit" class="btn-primary" [disabled]="form.invalid || guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar cambios' }}
        </button>
      </form>

      <nav class="perfil-atajos" aria-label="Accesos rápidos">
        <a class="cuenta-card" routerLink="/cuenta/compras">Compras y rastreo →</a>
        <a class="cuenta-card" routerLink="/cuenta/direcciones">Mis direcciones →</a>
        <a class="cuenta-card" routerLink="/cuenta/tarjetas">Facturación →</a>
      </nav>
    </section>
  `,
})
export class PerfilPage {
  private readonly toast = inject(ToastService);
  private readonly cuenta = inject(CuentaService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  perfil = signal<Perfil | null>(null);
  nivel = signal<InfoPuntos | null>(null);
  telefono = signal('');
  guardando = signal(false);
  error = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
  });

  constructor() {
    this.cuenta.puntos().subscribe((p) => this.nivel.set(p));
    this.cuenta.perfil().subscribe((perfil) => {
      this.perfil.set(perfil);
      this.telefono.set(perfil.telefono);
      this.form.patchValue({ nombre: perfil.nombre ?? '' });
    });
  }

  guardar(): void {
    if (this.form.invalid) return;
    this.guardando.set(true);
    this.error.set(null);

    this.cuenta.actualizarPerfil({ nombre: this.form.getRawValue().nombre.trim() }).subscribe({
      next: (perfil) => {
        this.auth.actualizarNombreLocal(perfil.nombre ?? '');
        this.perfil.update((p) => (p ? { ...p, nombre: perfil.nombre } : p));
        this.toast.exito('Cambios guardados.');
        this.guardando.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo guardar.');
        this.guardando.set(false);
      },
    });
  }
}
