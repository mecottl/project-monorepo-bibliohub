import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { CarritoService } from './carrito.service';

describe('CarritoService', () => {
  let servicio: CarritoService;
  let http: HttpTestingController;
  let esCliente = true;

  beforeEach(() => {
    esCliente = true;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isCliente: () => esCliente } },
      ],
    });
    servicio = TestBed.inject(CarritoService);
    http = TestBed.inject(HttpTestingController);
  });

  const carrito = { id: 'c1', items: [], totalItems: 3, subtotal: 300 };
  const libro = { id: 'l1', titulo: 'Libro', precioVenta: 100, stockActual: 5, imagenUrl: null };

  it('cargar no consulta al servidor si el usuario no es cliente', () => {
    esCliente = false;
    servicio.cargar();
    http.expectNone(() => true);
  });

  it('cargar guarda el carrito recibido', () => {
    servicio.cargar();
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/carrito')).flush(carrito);
    expect(servicio.carrito().totalItems).toBe(3);
  });

  it('agregar, actualizar y quitar reemplazan el carrito con la respuesta', () => {
    servicio.agregarItem(libro, 2).subscribe();
    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/carrito/items'));
    expect(post.request.body).toEqual({ libroId: 'l1', cantidad: 2 });
    post.flush(carrito);
    expect(servicio.carrito().subtotal).toBe(300);

    servicio.actualizarItem('l1', 1).subscribe();
    http
      .expectOne((r) => r.method === 'PATCH' && r.url.endsWith('/carrito/items/l1'))
      .flush({ ...carrito, subtotal: 100 });
    expect(servicio.carrito().subtotal).toBe(100);

    servicio.quitarItem('l1').subscribe();
    http
      .expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/carrito/items/l1'))
      .flush({ ...carrito, items: [], subtotal: 0 });
    expect(servicio.carrito().subtotal).toBe(0);
  });

  it('invitado: agrega, respeta el stock y guarda en localStorage sin llamar al servidor', () => {
    esCliente = false;
    const memoria = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memoria.get(k) ?? null,
      setItem: (k: string, v: string) => memoria.set(k, v),
      removeItem: (k: string) => memoria.delete(k),
    });
    servicio.agregarItem(libro, 3).subscribe();
    servicio.agregarItem(libro, 9).subscribe();
    expect(servicio.carrito().totalItems).toBe(5);
    expect(servicio.carrito().subtotal).toBe(500);
    expect(JSON.parse(localStorage.getItem('carrito-invitado')!)).toHaveLength(1);

    servicio.quitarItem('l1').subscribe();
    expect(servicio.carrito().totalItems).toBe(0);
    expect(localStorage.getItem('carrito-invitado')).toBeNull();
    http.expectNone(() => true);
  });

  it('limpiarLocal deja el carrito vacío sin llamar al servidor', () => {
    servicio.cargar();
    http.expectOne(() => true).flush(carrito);
    servicio.limpiarLocal();
    expect(servicio.carrito().totalItems).toBe(0);
    http.verify();
  });
});
