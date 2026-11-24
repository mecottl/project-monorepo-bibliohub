import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { CONTENIDO_LEGAL, Documento } from './legal.contenido';
import { LegalPage } from './legal.page';

function montar(documento: Documento) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { documento } } } },
    ],
  });
  const fixture = TestBed.createComponent(LegalPage);
  fixture.detectChanges();
  return fixture;
}

describe('LegalPage', () => {
  it.each(['terminos', 'privacidad', 'devoluciones'] as Documento[])(
    'muestra el documento "%s" con todas sus secciones',
    (documento) => {
      const fixture = montar(documento);
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('h1')?.textContent).toContain(CONTENIDO_LEGAL[documento].titulo);
      expect(el.querySelectorAll('section h2').length).toBeGreaterThanOrEqual(
        CONTENIDO_LEGAL[documento].secciones.length,
      );
      expect(TestBed.inject(Title).getTitle()).toBe(
        `${CONTENIDO_LEGAL[documento].titulo} | BiblioHub`,
      );
    },
  );

  it('enlaza los otros dos documentos y avisa que es preliminar', () => {
    const fixture = montar('terminos');
    const el: HTMLElement = fixture.nativeElement;
    const rutas = Array.from(el.querySelectorAll('nav a')).map((a) => a.getAttribute('href'));
    expect(rutas).toEqual(['/privacidad', '/devoluciones']);
    expect(el.querySelector('[role="note"]')?.textContent).toContain('preliminar');
  });

  it('el aviso de privacidad cubre lo que exige la ley', () => {
    const fixture = montar('privacidad');
    const texto: string = fixture.nativeElement.textContent;
    for (const termino of ['LFPDPPP', 'ARCO', 'Stripe', 'finalidades']) {
      expect(texto.toLowerCase()).toContain(termino.toLowerCase());
    }
  });
});
