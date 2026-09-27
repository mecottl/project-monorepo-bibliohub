import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PedidosService } from '@domain/pedidos/pedidos.service';
import { DireccionEntrega } from '@domain/pedidos/pedido.model';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';

@Component({
  selector: 'app-cuenta-direcciones',
  imports: [EmptyStateComponent, ReactiveFormsModule, PageHeaderComponent, DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../../../shared/styles/cuenta-shared.css',
  template: `
    <section class="cuenta-page">
      <app-page-header titulo="Mis direcciones">
        <button type="button" class="btn-primary" (click)="abrirCrear()">
          + Agregar dirección
        </button>
      </app-page-header>

      <div class="card">
        <div class="card__filas">
          @for (d of direcciones(); track d.id) {
            <div class="card__fila">
              <span>
                <strong>{{ d.alias }}</strong>
                @if (d.esPrincipal) {
                  <span class="cuenta-insignia">Principal</span>
                }
                <br />
                <small
                  >{{ d.calle }}{{ d.colonia ? ', ' + d.colonia : '' }}, {{ d.ciudad }},
                  {{ d.estado }} {{ d.codigoPostal }}</small
                >
              </span>
              <span class="card__fila-acciones">
                @if (!d.esPrincipal) {
                  <button type="button" class="link-btn" (click)="hacerPrincipal(d)">
                    Usar como principal
                  </button>
                }
                <button type="button" class="link-btn" (click)="abrirEditar(d)">Editar</button>
                <button type="button" class="link-btn link-btn--danger" (click)="eliminar(d.id)">
                  Eliminar
                </button>
              </span>
            </div>
          } @empty {
            <app-empty-state
              icono="pedidos"
              title="Aún no guardas ninguna dirección"
              description="Agrega una para pedir envíos a domicilio."
            />
          }
        </div>
      </div>

      <app-dialog
        [abierto]="mostrarForm()"
        [titulo]="editandoId() ? 'Editar dirección' : 'Agregar dirección'"
        (cerrado)="cerrarForm()"
      >
        <form [formGroup]="form" (ngSubmit)="guardar()">
          <div class="field">
            <label for="alias">Alias</label>
            <input id="alias" type="text" formControlName="alias" />
          </div>
          <div class="field">
            <label for="calle">Calle y número</label>
            <input id="calle" type="text" formControlName="calle" />
          </div>
          <div class="field">
            <label for="colonia">Colonia</label>
            <input id="colonia" type="text" formControlName="colonia" />
          </div>
          <div class="cuenta-form-row">
            <div class="field">
              <label for="ciudad">Ciudad</label
              ><input id="ciudad" type="text" formControlName="ciudad" />
            </div>
            <div class="field">
              <label for="estado">Estado</label
              ><input id="estado" type="text" formControlName="estado" />
            </div>
            <div class="field">
              <label for="cp">C.P.</label
              ><input id="cp" type="text" formControlName="codigoPostal" />
            </div>
          </div>
          <div class="field">
            <label for="referencias">Referencias (opcional)</label>
            <input id="referencias" type="text" formControlName="referencias" />
          </div>
          @if (error()) {
            <p class="cuenta-error">{{ error() }}</p>
          }
          <div class="cuenta-acciones">
            <button type="button" class="btn-outline" (click)="cerrarForm()">Cancelar</button>
            <button type="submit" class="btn-primary" [disabled]="form.invalid">
              {{ editandoId() ? 'Guardar cambios' : 'Guardar dirección' }}
            </button>
          </div>
        </form>
      </app-dialog>
    </section>
  `,
})
export class DireccionesPage {
  private readonly pedidos = inject(PedidosService);
  private readonly fb = inject(FormBuilder);

  direcciones = signal<DireccionEntrega[]>([]);
  error = signal<string | null>(null);
  editandoId = signal<string | null>(null);
  mostrarForm = signal(false);

  form = this.fb.nonNullable.group({
    alias: ['Casa'],
    calle: ['', Validators.required],
    colonia: [''],
    ciudad: ['', Validators.required],
    estado: ['', Validators.required],
    codigoPostal: ['', Validators.required],
    referencias: [''],
  });

  constructor() {
    this.pedidos.listarDirecciones().subscribe((data) => this.direcciones.set(data));
  }

  abrirCrear(): void {
    this.editandoId.set(null);
    this.error.set(null);
    this.form.reset({ alias: 'Casa' });
    this.mostrarForm.set(true);
  }

  abrirEditar(d: DireccionEntrega): void {
    this.editandoId.set(d.id);
    this.error.set(null);
    this.form.reset({
      alias: d.alias ?? 'Casa',
      calle: d.calle,
      colonia: d.colonia ?? '',
      ciudad: d.ciudad,
      estado: d.estado,
      codigoPostal: d.codigoPostal,
      referencias: d.referencias ?? '',
    });
    this.mostrarForm.set(true);
  }

  cerrarForm(): void {
    this.mostrarForm.set(false);
    this.editandoId.set(null);
  }

  guardar(): void {
    if (this.form.invalid) return;
    this.error.set(null);
    const id = this.editandoId();
    const valores = this.form.getRawValue();

    if (id) {
      this.pedidos.actualizarDireccion(id, valores).subscribe({
        next: () => {
          this.cerrarForm();
          this.recargar();
        },
        error: () => this.error.set('No se pudo actualizar la dirección.'),
      });
      return;
    }

    this.pedidos.crearDireccion(valores).subscribe({
      next: () => {
        this.cerrarForm();
        this.recargar();
      },
      error: () => this.error.set('No se pudo guardar la dirección.'),
    });
  }

  hacerPrincipal(d: DireccionEntrega): void {
    this.pedidos.actualizarDireccion(d.id, { esPrincipal: true }).subscribe({
      next: () => this.recargar(),
      error: () => this.error.set('No se pudo cambiar la dirección principal.'),
    });
  }

  private recargar(): void {
    this.pedidos.listarDirecciones().subscribe((data) => this.direcciones.set(data));
  }

  eliminar(id: string): void {
    this.pedidos.eliminarDireccion(id).subscribe(() => {
      if (this.editandoId() === id) this.cerrarForm();
      this.recargar();
    });
  }
}
