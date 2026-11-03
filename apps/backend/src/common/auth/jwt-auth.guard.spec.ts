import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './jwt-auth.guard';

function contexto(authorization?: string) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
  } as unknown as ExecutionContext;
}

function guard(publico: boolean) {
  const reflector = { getAllAndOverride: () => publico } as unknown as Reflector;
  return new JwtAuthGuard(reflector);
}

describe('JwtAuthGuard', () => {
  // AuthGuard('jwt') real exigiría passport: se sustituye su canActivate.
  const base = AuthGuard('jwt').prototype;
  const original = base.canActivate;
  afterEach(() => {
    base.canActivate = original;
  });

  it('una ruta pública sin token pasa sin consultar passport', () => {
    base.canActivate = jest.fn();
    expect(guard(true).canActivate(contexto())).toBe(true);
    expect(base.canActivate).not.toHaveBeenCalled();
  });

  it('una ruta pública con token válido intenta identificar al usuario', async () => {
    base.canActivate = jest.fn().mockResolvedValue(true);
    await expect(guard(true).canActivate(contexto('Bearer ok'))).resolves.toBe(true);
    expect(base.canActivate).toHaveBeenCalled();
  });

  it('una ruta pública con token inválido no se bloquea', async () => {
    base.canActivate = jest.fn().mockRejectedValue(new UnauthorizedException());
    await expect(guard(true).canActivate(contexto('Bearer malo'))).resolves.toBe(true);
  });

  it('una ruta privada con token inválido sigue rechazando', async () => {
    base.canActivate = jest.fn().mockRejectedValue(new UnauthorizedException());
    await expect(guard(false).canActivate(contexto('Bearer malo'))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
