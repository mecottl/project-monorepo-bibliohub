import { registerLocaleData } from '@angular/common';
import localeEsMx from '@angular/common/locales/es-MX';
import { ApplicationConfig, DEFAULT_CURRENCY_CODE, ErrorHandler, LOCALE_ID } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from '@core/auth/auth.interceptor';
import { servidorInterceptor } from '@core/http/servidor.interceptor';
import { GlobalErrorHandler } from '@core/error/global-error-handler';

registerLocaleData(localeEsMx);

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'es-MX' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'MXN' },
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, servidorInterceptor])),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
  ],
};
