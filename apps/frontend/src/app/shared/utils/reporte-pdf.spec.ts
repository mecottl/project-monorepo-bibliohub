import { htmlReporte, seccion } from './reporte-pdf';

interface Fila {
  titulo: string;
  total: number;
}

describe('htmlReporte', () => {
  const cols = [
    { key: 'titulo' as const, label: 'Libro' },
    {
      key: 'total' as const,
      label: 'Total',
      align: 'right' as const,
      formatter: (v: unknown) => `$${Number(v).toFixed(2)}`,
    },
  ];

  it('incluye encabezado, rango, resumen y filas formateadas', () => {
    const html = htmlReporte(
      {
        titulo: 'Ventas',
        subtitulo: 'Del 2026-09-01 al 2026-09-30',
        resumen: [['Ventas', '4']],
        secciones: [seccion<Fila>('Más vendidos', cols, [{ titulo: 'Dune', total: 450 }])],
      },
      new Date('2026-10-01T12:00:00'),
    );
    expect(html).toContain('BiblioHub · Ventas');
    expect(html).toContain('Del 2026-09-01 al 2026-09-30');
    expect(html).toContain('<b>4</b>');
    expect(html).toContain('$450.00');
  });

  it('escapa HTML y avisa cuando no hay filas', () => {
    const html = htmlReporte({
      titulo: 'X',
      secciones: [
        seccion<Fila>('S', cols, [{ titulo: '<script>', total: 1 }]),
        seccion<Fila>('Vacía', cols, []),
      ],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('Sin datos en el período');
  });
});
