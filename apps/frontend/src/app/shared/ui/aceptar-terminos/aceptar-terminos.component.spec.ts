import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AceptarTerminosComponent } from './aceptar-terminos.component';

describe('AceptarTerminosComponent', () => {
  function montar() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AceptarTerminosComponent);
    fixture.detectChanges();
    return fixture;
  }

  const casilla = (f: ReturnType<typeof montar>) =>
    f.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;

  it('empieza sin aceptar y refleja lo que marca el usuario', () => {
    const fixture = montar();
    expect(fixture.componentInstance.aceptado()).toBe(false);
    expect(casilla(fixture).checked).toBe(false);

    casilla(fixture).click();
    expect(fixture.componentInstance.aceptado()).toBe(true);
    casilla(fixture).click();
    expect(fixture.componentInstance.aceptado()).toBe(false);
  });

  it('enlaza términos y privacidad en otra pestaña', () => {
    const fixture = montar();
    const enlaces = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a'));
    expect(enlaces.map((a) => a.getAttribute('href'))).toEqual(['/terminos', '/privacidad']);
    expect(enlaces.every((a) => a.target === '_blank')).toBe(true);
  });

  it('con devoluciones agrega ese enlace', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AceptarTerminosComponent);
    fixture.componentRef.setInput('conDevoluciones', true);
    fixture.detectChanges();
    const rutas = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).map(
      (a) => a.getAttribute('href'),
    );
    expect(rutas).toEqual(['/terminos', '/devoluciones', '/privacidad']);
  });
});
