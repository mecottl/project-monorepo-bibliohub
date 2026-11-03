import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import type { AuthenticatedUser } from './jwt-payload.interface';

// Datos del negocio que ningún cliente ni visitante debe ver, en cualquier respuesta donde
// aparezca un libro (catálogo, carrito, lista de deseos, pedidos…).
export const CAMPOS_INTERNOS = ['precioCosto', 'stockMinimo'];
const ROLES_INTERNOS = ['admin', 'cajero'];

export function sinCamposInternos(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(sinCamposInternos);
  if (
    valor === null ||
    typeof valor !== 'object' ||
    valor instanceof Date ||
    Buffer.isBuffer(valor) ||
    valor instanceof StreamableFile
  ) {
    return valor;
  }
  return Object.fromEntries(
    Object.entries(valor)
      .filter(([clave]) => !CAMPOS_INTERNOS.includes(clave))
      .map(([clave, v]) => [clave, sinCamposInternos(v)]),
  );
}

// Quita los campos internos de toda respuesta que no sea para un admin o cajero.
@Injectable()
export class OcultarDatosInternosInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const usuario: AuthenticatedUser | undefined = context.switchToHttp().getRequest().user;
    if (usuario?.tipo === 'empleado' && ROLES_INTERNOS.includes(usuario.rol)) {
      return next.handle();
    }
    return next.handle().pipe(map(sinCamposInternos));
  }
}
