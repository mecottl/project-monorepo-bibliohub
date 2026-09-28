import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';

@Component({
  selector: 'app-pedido-confirmado',
  imports: [RouterLink],
  templateUrl: './pedido-confirmado.page.html',
  styleUrl: './pedido-confirmado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoConfirmadoPage {
  readonly auth = inject(AuthService);
}
