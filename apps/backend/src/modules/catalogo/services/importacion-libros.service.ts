import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import { Libro } from '../entities/libro.entity';
import { Autor } from '../entities/autor.entity';
import { Editorial } from '../entities/editorial.entity';
import { Categoria } from '../entities/categoria.entity';
import { LibroAutor } from '../entities/libro-autor.entity';
import {
  ContextoImportacion,
  ResultadoFila,
  clave,
  validarFilas,
} from '../utils/importacion-libros';

export interface ReporteImportacion {
  importados: number;
  omitidos: number;
  filas: ResultadoFila[];
}

@Injectable()
export class ImportacionLibrosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bitacora: BitacoraService,
  ) {}

  private async contexto(filas: Record<string, unknown>[]): Promise<ContextoImportacion> {
    const isbns = filas
      .flatMap((f) => Object.entries(f))
      .filter(([k]) => /^\s*isbn\s*$/i.test(k))
      .map(([, v]) =>
        String(v ?? '')
          .replace(/[\s-]/g, '')
          .toUpperCase(),
      );
    const [libros, categorias, editoriales, autores] = await Promise.all([
      isbns.length
        ? this.dataSource
            .getRepository(Libro)
            .createQueryBuilder('l')
            .select('l.isbn', 'isbn')
            .where('l.isbn IN (:...isbns)', { isbns })
            .getRawMany<{ isbn: string }>()
        : [],
      this.dataSource.getRepository(Categoria).find({ where: { activo: true } }),
      this.dataSource.getRepository(Editorial).find(),
      this.dataSource.getRepository(Autor).find(),
    ]);
    const mapa = (lista: { nombre: string }[]) =>
      new Map(lista.map((e) => [clave(e.nombre), e.nombre] as [string, string]));
    return {
      isbnExistentes: new Set(libros.map((l) => l.isbn)),
      categorias: mapa(categorias),
      editoriales: mapa(editoriales),
      autores: mapa(autores),
    };
  }

  async validar(filas: Record<string, unknown>[]): Promise<ResultadoFila[]> {
    return validarFilas(filas, await this.contexto(filas));
  }

  // Importa las filas válidas en una sola transacción (o todas o ninguna); las inválidas o duplicadas
  // se omiten y quedan en el reporte. Editoriales y autores nuevos se crean; la categoría debe existir.
  async importar(filas: Record<string, unknown>[]): Promise<ReporteImportacion> {
    const resultados = await this.validar(filas);
    const validas = resultados.filter((r) => r.datos);

    if (validas.length) {
      await this.dataSource.transaction(async (manager) => {
        const editoriales = new Map(
          (await manager.find(Editorial)).map((e) => [clave(e.nombre), e] as [string, Editorial]),
        );
        const autores = new Map(
          (await manager.find(Autor)).map((a) => [clave(a.nombre), a] as [string, Autor]),
        );
        const categorias = new Map(
          (await manager.find(Categoria)).map((c) => [clave(c.nombre), c] as [string, Categoria]),
        );
        const ahora = new Date();

        for (const { datos } of validas) {
          const d = datos!;
          let editorial = editoriales.get(clave(d.editorial));
          if (!editorial) {
            editorial = await manager.save(
              Editorial,
              manager.create(Editorial, { nombre: d.editorial, activo: true, createdAt: ahora }),
            );
            editoriales.set(clave(d.editorial), editorial);
          }

          const libro = await manager.save(
            Libro,
            manager.create(Libro, {
              isbn: d.isbn,
              titulo: d.titulo,
              editorialId: editorial.id,
              categoriaId: categorias.get(clave(d.categoria))!.id,
              precioVenta: d.precioVenta,
              precioCosto: d.precioCosto,
              stockActual: d.stockActual,
              stockMinimo: d.stockMinimo,
              sinopsis: d.sinopsis,
              activo: true,
              createdAt: ahora,
              updatedAt: ahora,
            }),
          );

          for (const nombre of d.autores) {
            let autor = autores.get(clave(nombre));
            if (!autor) {
              autor = await manager.save(Autor, manager.create(Autor, { nombre, activo: true }));
              autores.set(clave(nombre), autor);
            }
            await manager.save(
              LibroAutor,
              manager.create(LibroAutor, { libroId: libro.id, autorId: autor.id, rol: 'autor' }),
            );
          }
        }
      });

      await this.bitacora.registrar({
        accion: 'importar_libros',
        entidad: 'libro',
        despues: { importados: validas.length, omitidos: resultados.length - validas.length },
      });
    }

    return {
      importados: validas.length,
      omitidos: resultados.length - validas.length,
      filas: resultados,
    };
  }
}
