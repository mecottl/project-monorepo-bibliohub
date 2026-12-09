import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '@core/toast/toast.service';

const ESPERA_MS = 8000;
let ultimoAviso = 0;

/** Avisa una sola vez cada pocos segundos cuando el servidor no responde o falla (0 o 5xx),
 *  para que una lista vacía por un error no parezca "sin datos". */
export const servidorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && (err.status === 0 || err.status >= 500)) {
        const ahora = Date.now();
        if (ahora - ultimoAviso > ESPERA_MS) {
          ultimoAviso = ahora;
          toast.error(
            err.status === 0
              ? 'No hay conexión con el servidor. Inténtalo de nuevo en unos segundos.'
              : 'El servidor tuvo un problema. Inténtalo de nuevo.',
          );
        }
      }
      return throwError(() => err);
    }),
  );
};
