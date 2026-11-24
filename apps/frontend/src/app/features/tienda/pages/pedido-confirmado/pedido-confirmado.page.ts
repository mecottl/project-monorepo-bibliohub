import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { ToastService } from '@core/toast/toast.service';
import { DatosComprobante, imprimirComprobante } from '@shared/utils/comprobante';

@Component({
  selector: 'app-pedido-confirmado',
  imports: [RouterLink],
  templateUrl: './pedido-confirmado.page.html',
  styleUrl: './pedido-confirmado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoConfirmadoPage {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  // Llega en el estado de la navegación desde el checkout (sobrevive a recargar la página).
  readonly comprobante = signal<DatosComprobante | null>(history.state?.comprobante ?? null);

  imprimir(): void {
    const datos = this.comprobante();
    if (datos && !imprimirComprobante(datos)) {
      this.toast.error('El navegador bloqueó la ventana. Permite las ventanas emergentes.');
    }
  }
}
