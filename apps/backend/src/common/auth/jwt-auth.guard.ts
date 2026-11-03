import { Injectable, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      // Una ruta pública con token identifica al usuario si la sesión es válida (el
      // interceptor de datos internos lo necesita); un token inválido no la bloquea.
      if (!context.switchToHttp().getRequest().headers.authorization) return true;
      return Promise.resolve(super.canActivate(context)).then(
        () => true,
        () => true,
      );
    }
    return super.canActivate(context);
  }
}
