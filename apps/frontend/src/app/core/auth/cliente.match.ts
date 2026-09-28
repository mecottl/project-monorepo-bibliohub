import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';

/** Para rutas con una versión de cliente con sesión y otra de invitado en el mismo path. */
export const clienteMatch: CanMatchFn = () => inject(AuthService).isCliente();
