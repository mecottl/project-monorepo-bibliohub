import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, SelectQueryBuilder } from 'typeorm';
import { Libro } from '../entities/libro.entity';
import { QueryLibroDto } from '../dto/query-libro.dto';
import { LibroConImagen, PaginatedLibros } from '../interfaces/catalogo.interface';
import { CreateLibroDto } from '../dto/create-libro.dto';
import { LibroAutor } from '../entities/libro-autor.entity';
import { Autor } from '../entities/autor.entity';
import { IsbnLookupService, MetadatosIsbn, normalizarIsbn } from './isbn-lookup.service';
import { UpdateLibroDto } from '../dto/update-libro.dto';
import { STORAGE_SERVICE } from '@infra/storage/storage.interface';
import type { StorageService } from '@infra/storage/storage.interface';
import { portadaUrl } from '@infra/storage/portada-url';

export interface ConsultaIsbn {
  isbn: string;
  existente: { id: string; titulo: string; stockActual: number } | null;
  metadatos: MetadatosIsbn | null;
}

const HOSTS_PORTADA = [
  'books.google.com',
  'books.googleusercontent.com',
  'covers.openlibrary.org',
  'archive.org',
];
const TIPOS_PORTADA = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAXIMO_PORTADA = 2 * 1024 * 1024;

@Injectable()
export class LibrosService {
  // Tablas con FK ON DELETE RESTRICT hacia libro(id): un DELETE físico
  // fallaría con un error de base de datos si alguna tiene filas asociadas.
  private readonly TABLAS_CON_REFERENCIA_LIBRO = [
    'detalle_venta',
    'movimiento_inventario',
    'detalle_pedido_compra',
    'detalle_pedido_linea',
    'item_carrito',
  ];

  constructor(
    @InjectRepository(Libro)
    private readonly libroRepository: Repository<Libro>,
    private readonly dataSource: DataSource,
    private readonly bitacora: BitacoraService,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: StorageService,
    private readonly isbnLookup: IsbnLookupService,
  ) {}

  async findAll(query: QueryLibroDto, baseUrl: string): Promise<PaginatedLibros> {
    const {
      titulo,
      autor,
      isbn,
      categoriaId,
      editorialId,
      stockBajo,
      disponibles,
      precioMin,
      precioMax,
      orden,
      direccion = 'ASC',
      page = 1,
      limit = 10,
    } = query;

    const qb: SelectQueryBuilder<Libro> = this.libroRepository
      .createQueryBuilder('libro')
      .leftJoinAndSelect('libro.editorial', 'editorial')
      .leftJoinAndSelect('libro.categoria', 'categoria')
      .leftJoinAndSelect('libro.libroAutores', 'libroAutores')
      .leftJoinAndSelect('libroAutores.autor', 'autorRelacion')
      .where('libro.activo = :activo', { activo: true });

    if (titulo) {
      // Búsqueda general: coincide por título, ISBN o nombre de autor.
      qb.andWhere(
        '(libro.titulo ILIKE :busqueda OR libro.isbn ILIKE :busqueda OR autorRelacion.nombre ILIKE :busqueda)',
        { busqueda: `%${titulo}%` },
      );
    }

    if (isbn) {
      qb.andWhere('libro.isbn = :isbn', { isbn });
    }

    if (categoriaId) {
      qb.andWhere('libro.categoriaId = :categoriaId', { categoriaId });
    }

    if (editorialId) {
      qb.andWhere('libro.editorialId = :editorialId', { editorialId });
    }

    if (autor) {
      qb.andWhere('autorRelacion.nombre ILIKE :autor', { autor: `%${autor}%` });
    }

    if (disponibles) {
      qb.andWhere('libro.stockActual > 0');
    }

    if (precioMin !== undefined) {
      qb.andWhere('libro.precioVenta >= :precioMin', { precioMin });
    }

    if (precioMax !== undefined) {
      qb.andWhere('libro.precioVenta <= :precioMax', { precioMax });
    }

    if (stockBajo) {
      qb.andWhere('libro.stockActual <= libro.stockMinimo');
    }

    // Columnas ordenables (lista blanca: nunca se interpola texto del cliente en el ORDER BY).
    if (orden) {
      qb.orderBy(`libro.${orden}`, direccion).addOrderBy('libro.id', 'ASC');
    }

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data: data.map((libro) => this.mapLibro(libro, baseUrl)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findStockBajo(): Promise<unknown[]> {
    return this.dataSource.query(`
      SELECT
        id,
        isbn,
        titulo,
        editorial,
        stock_actual AS "stockActual",
        stock_minimo AS "stockMinimo",
        unidades_faltantes AS "unidadesFaltantes"
      FROM alerta_stock_bajo
    `);
  }

  async findOne(id: string, baseUrl: string): Promise<LibroConImagen> {
    const libro = await this.buscarLibroConRelaciones(id);
    return this.mapLibro(libro, baseUrl);
  }

  // "Quienes compraron esto también compraron": co-ocurrencia en ventas de tienda y pedidos en
  // línea (sin cancelados), con respaldo por categoría y autor cuando hay pocos datos.
  // ponytail: caché en memoria por proceso (10 min); pasar a Redis si hay varias instancias.
  private readonly cacheRelacionados = new Map<string, { hasta: number; ids: string[] }>();

  async relacionados(id: string, baseUrl: string, limite = 6): Promise<LibroConImagen[]> {
    const clave = `${id}:${limite}`;
    let ids = this.cacheRelacionados.get(clave);
    if (!ids || ids.hasta < Date.now()) {
      ids = { hasta: Date.now() + 10 * 60_000, ids: await this.idsRelacionados(id, limite) };
      this.cacheRelacionados.set(clave, ids);
    }
    if (!ids.ids.length) return [];
    const libros = await this.libroRepository
      .createQueryBuilder('libro')
      .leftJoinAndSelect('libro.editorial', 'editorial')
      .leftJoinAndSelect('libro.categoria', 'categoria')
      .leftJoinAndSelect('libro.libroAutores', 'libroAutores')
      .leftJoinAndSelect('libroAutores.autor', 'autorRelacion')
      .where('libro.id IN (:...ids) AND libro.activo = true', { ids: ids.ids })
      .getMany();
    // Se conserva el orden de relevancia (el IN no lo garantiza).
    return ids.ids
      .map((i) => libros.find((l) => l.id === i))
      .filter((l): l is Libro => !!l)
      .map((l) => this.mapLibro(l, baseUrl));
  }

  private async idsRelacionados(id: string, limite: number): Promise<string[]> {
    await this.buscarLibroSimple(id);
    const juntos: { libro_id: string }[] = await this.dataSource.query(
      `WITH compras AS (
         SELECT dv.venta_id AS compra, dv.libro_id FROM detalle_venta dv
           JOIN venta v ON v.id = dv.venta_id AND v.estado = 'completada'
         UNION ALL
         SELECT dp.pedido_linea_id, dp.libro_id FROM detalle_pedido_linea dp
           JOIN pedido_linea p ON p.id = dp.pedido_linea_id AND p.estado <> 'cancelado'
       )
       SELECT c.libro_id FROM compras c
         JOIN compras base ON base.compra = c.compra AND base.libro_id = $1
         JOIN libro l ON l.id = c.libro_id AND l.activo AND l.stock_actual > 0
        WHERE c.libro_id <> $1
        GROUP BY c.libro_id
        ORDER BY COUNT(DISTINCT c.compra) DESC, c.libro_id
        LIMIT $2`,
      [id, limite],
    );
    const ids = juntos.map((r) => r.libro_id);
    if (ids.length >= limite) return ids;

    const similares: { id: string }[] = await this.dataSource.query(
      `SELECT l.id FROM libro l
        WHERE l.activo AND l.stock_actual > 0 AND l.id <> $1 AND NOT (l.id = ANY($2::uuid[]))
          AND (l.categoria_id = (SELECT categoria_id FROM libro WHERE id = $1)
               OR EXISTS (SELECT 1 FROM libro_autor a JOIN libro_autor b ON b.autor_id = a.autor_id
                           WHERE a.libro_id = l.id AND b.libro_id = $1))
        ORDER BY (EXISTS (SELECT 1 FROM libro_autor a JOIN libro_autor b ON b.autor_id = a.autor_id
                           WHERE a.libro_id = l.id AND b.libro_id = $1)) DESC, l.titulo
        LIMIT $3`,
      [id, ids, limite - ids.length],
    );
    return [...ids, ...similares.map((r) => r.id)];
  }

  async create(dto: CreateLibroDto, baseUrl: string): Promise<LibroConImagen> {
    return this.dataSource.transaction(async (manager) => {
      const existente = await manager.findOne(Libro, {
        where: { isbn: dto.isbn },
      });
      if (existente) {
        throw new ConflictException(`Ya existe un libro con el ISBN ${dto.isbn}`);
      }

      const libro = manager.create(Libro, {
        isbn: dto.isbn,
        titulo: dto.titulo,
        editorialId: dto.editorialId,
        categoriaId: dto.categoriaId,
        precioVenta: dto.precioVenta,
        precioCosto: dto.precioCosto,
        stockActual: dto.stockActual,
        stockMinimo: dto.stockMinimo ?? 5,
        sinopsis: dto.sinopsis,
        activo: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const libroGuardado = await manager.save(Libro, libro);

      const relacionesAutores = new Map<string, string>(
        (dto.autores ?? []).map((a) => [a.autorId, a.rol]),
      );
      // Autores por nombre (alta por ISBN): se reutiliza el existente o se crea.
      for (const nombre of new Set(
        (dto.autoresNombres ?? []).map((n) => n.trim()).filter(Boolean),
      )) {
        const existente = await manager
          .createQueryBuilder(Autor, 'a')
          .where('LOWER(a.nombre) = LOWER(:nombre)', { nombre })
          .getOne();
        const autor =
          existente ?? (await manager.save(Autor, manager.create(Autor, { nombre, activo: true })));
        if (!relacionesAutores.has(autor.id)) relacionesAutores.set(autor.id, 'autor');
      }
      if (relacionesAutores.size) {
        await manager.save(
          LibroAutor,
          [...relacionesAutores].map(([autorId, rol]) =>
            manager.create(LibroAutor, { libroId: libroGuardado.id, autorId, rol }),
          ),
        );
      }

      const libroCompleto = await manager.findOne(Libro, {
        where: { id: libroGuardado.id },
        relations: ['editorial', 'categoria', 'libroAutores', 'libroAutores.autor'],
      });

      if (!libroCompleto) {
        throw new NotFoundException('Error al recuperar el libro recién creado');
      }

      return this.mapLibro(libroCompleto, baseUrl);
    });
  }

  async update(id: string, dto: UpdateLibroDto, baseUrl: string): Promise<LibroConImagen> {
    const previo = await this.buscarLibroSimple(id);

    await this.libroRepository.update(id, {
      ...dto,
      updatedAt: new Date(),
    });

    // Solo se audita lo sensible (precios, stock mínimo, activo), y solo lo que cambió.
    const antes: Record<string, unknown> = {};
    const despues: Record<string, unknown> = {};
    for (const campo of ['precioVenta', 'precioCosto', 'stockMinimo', 'activo'] as const) {
      const nuevo = dto[campo];
      if (nuevo !== undefined && String(nuevo) !== String(previo[campo])) {
        antes[campo] = previo[campo];
        despues[campo] = nuevo;
      }
    }
    if (Object.keys(despues).length) {
      await this.bitacora.registrar({
        accion: 'cambio_libro',
        entidad: 'libro',
        entidadId: id,
        antes: { titulo: previo.titulo, ...antes },
        despues,
      });
    }

    return this.findOne(id, baseUrl);
  }

  async remove(id: string): Promise<{ message: string }> {
    const libro = await this.buscarLibroSimple(id);

    const tieneReferencias = await this.tieneRegistrosAsociados(id);

    if (tieneReferencias) {
      libro.activo = false;
      libro.updatedAt = new Date();
      await this.libroRepository.save(libro);
      await this.bitacora.registrar({
        accion: 'baja_libro',
        entidad: 'libro',
        entidadId: id,
        antes: { titulo: libro.titulo, activo: true },
        despues: { activo: false },
      });
      return {
        message:
          'Libro tiene registros asociados (ventas, movimientos de inventario, pedidos o carritos): se marcó como inactivo (baja lógica), no se eliminó físicamente.',
      };
    }

    await this.libroRepository.remove(libro);
    await this.bitacora.registrar({
      accion: 'eliminar_libro',
      entidad: 'libro',
      entidadId: id,
      antes: { titulo: libro.titulo, isbn: libro.isbn },
    });
    return { message: 'Libro eliminado físicamente (sin registros asociados).' };
  }

  // Alta rápida: el libro local (si ya existe) y los metadatos del servicio externo (si responde).
  async consultarIsbn(texto: string): Promise<ConsultaIsbn> {
    const isbn = normalizarIsbn(texto);
    if (!isbn) throw new BadRequestException('El ISBN debe tener 10 o 13 dígitos.');

    const existente = await this.libroRepository.findOne({ where: { isbn } });
    if (existente) {
      return {
        isbn,
        existente: {
          id: existente.id,
          titulo: existente.titulo,
          stockActual: existente.stockActual,
        },
        metadatos: null,
      };
    }
    return { isbn, existente: null, metadatos: await this.isbnLookup.buscar(isbn) };
  }

  // Descarga la portada sugerida al almacenamiento propio. Solo https y solo hosts de las fuentes
  // conocidas (también tras redirecciones), con tope de tamaño: no es un proxy abierto.
  async actualizarPortadaDesdeUrl(
    id: string,
    url: string,
    baseUrl: string,
  ): Promise<LibroConImagen> {
    const permitido = (u: string) => {
      try {
        const { protocol, hostname } = new URL(u);
        return (
          protocol === 'https:' &&
          HOSTS_PORTADA.some((h) => hostname === h || hostname.endsWith(`.${h}`))
        );
      } catch {
        return false;
      }
    };
    if (!permitido(url))
      throw new BadRequestException('La portada debe venir de Google Books u Open Library.');

    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    } catch {
      throw new BadRequestException('No se pudo descargar la portada.');
    }
    const tipo = (res.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!res.ok || !permitido(res.url) || !TIPOS_PORTADA.includes(tipo)) {
      throw new BadRequestException('La portada no está disponible o no es una imagen válida.');
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > TAMANO_MAXIMO_PORTADA) {
      throw new BadRequestException('La portada supera 2 MB.');
    }

    const archivo = {
      buffer,
      mimetype: tipo,
      size: buffer.length,
      originalname: `portada.${tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg'}`,
    } as Express.Multer.File;
    return this.actualizarPortada(id, archivo, baseUrl);
  }

  async actualizarPortada(
    id: string,
    archivo: Express.Multer.File,
    baseUrl: string,
  ): Promise<LibroConImagen> {
    const libro = await this.buscarLibroConRelaciones(id);

    if (libro.imagenKey) {
      await this.storageService.eliminar(libro.imagenKey);
    }

    libro.imagenKey = await this.storageService.guardar(archivo);
    libro.updatedAt = new Date();
    await this.libroRepository.save(libro);

    return this.mapLibro(libro, baseUrl);
  }

  async eliminarPortada(id: string, baseUrl: string): Promise<LibroConImagen> {
    const libro = await this.buscarLibroConRelaciones(id);

    if (libro.imagenKey) {
      await this.storageService.eliminar(libro.imagenKey);
    }

    libro.imagenKey = null;
    libro.updatedAt = new Date();
    await this.libroRepository.save(libro);

    return this.mapLibro(libro, baseUrl);
  }

  private async buscarLibroSimple(id: string): Promise<Libro> {
    const libro = await this.libroRepository.findOne({ where: { id } });

    if (!libro) {
      throw new NotFoundException(`Libro con id ${id} no encontrado`);
    }

    return libro;
  }

  private async buscarLibroConRelaciones(id: string): Promise<Libro> {
    const libro = await this.libroRepository
      .createQueryBuilder('libro')
      .leftJoinAndSelect('libro.editorial', 'editorial')
      .leftJoinAndSelect('libro.categoria', 'categoria')
      .leftJoinAndSelect('libro.libroAutores', 'libroAutores')
      .leftJoinAndSelect('libroAutores.autor', 'autorRelacion')
      .where('libro.id = :id', { id })
      .getOne();

    if (!libro) {
      throw new NotFoundException(`Libro con id ${id} no encontrado`);
    }

    return libro;
  }

  private mapLibro(libro: Libro, baseUrl: string): LibroConImagen {
    const { imagenKey, ...resto } = libro;
    return {
      ...resto,
      imagenUrl: imagenKey ? portadaUrl(imagenKey, baseUrl) : null,
    };
  }

  private async tieneRegistrosAsociados(libroId: string): Promise<boolean> {
    for (const tabla of this.TABLAS_CON_REFERENCIA_LIBRO) {
      const encontrado = await this.dataSource
        .createQueryBuilder()
        .select('1')
        .from(tabla, 't')
        .where('t.libro_id = :libroId', { libroId })
        .limit(1)
        .getRawOne();

      if (encontrado) {
        return true;
      }
    }
    return false;
  }
}
