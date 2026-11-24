import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CONTACTO_LEGAL } from '@core/api.config';
import { ACTUALIZADO, CONTENIDO_LEGAL, Documento, REVISADO_LEGALMENTE } from './legal.contenido';

// Documentos legales estáticos (/terminos, /privacidad, /devoluciones): la ruta indica cuál.
@Component({
  selector: 'app-legal',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './legal.page.html',
  styleUrl: './legal.page.css',
})
export class LegalPage {
  private readonly documento = inject(ActivatedRoute).snapshot.data['documento'] as Documento;

  readonly contenido = computed(() => CONTENIDO_LEGAL[this.documento]);
  readonly actualizado = ACTUALIZADO;
  readonly preliminar = !REVISADO_LEGALMENTE;
  readonly contacto = CONTACTO_LEGAL;
  readonly otros = (Object.keys(CONTENIDO_LEGAL) as Documento[])
    .filter((d) => d !== this.documento)
    .map((d) => ({ ruta: `/${d}`, titulo: CONTENIDO_LEGAL[d].titulo }));

  constructor() {
    const { titulo, descripcion } = this.contenido();
    inject(Title).setTitle(`${titulo} | BiblioHub`);
    inject(Meta).updateTag({ name: 'description', content: descripcion });
  }
}
