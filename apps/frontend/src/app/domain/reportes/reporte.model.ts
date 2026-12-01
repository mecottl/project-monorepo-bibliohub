export interface RendimientoEmpleado {
  id: string;
  nombre: string;
  rol: string;
  totalVentas: number;
  montoTotal: number | null;
  primeraVenta: string | null;
  ultimaVenta: string | null;
}

export interface LibroMasVendido {
  id: string;
  isbn: string;
  titulo: string;
  unidadesVendidas: number;
  ingresosGenerados: number;
  apareceEnVentas: number;
}

export interface ResumenVentasPeriodo {
  ventas: number;
  monto: number;
  promedio: number;
  masVendidos: { titulo: string; unidades: number; ingresos: number }[];
}

export interface LibroRotacion {
  id: string;
  isbn: string;
  titulo: string;
  categoria: string | null;
  existencia: number;
  stockMinimo: number;
  existenciaBaja: boolean;
  unidadesVendidas: number;
  valorInventario: number;
}

export interface ClienteActivo {
  id: string;
  nombre: string | null;
  telefono: string;
  compras: number;
  puntos: number;
  ultimaCompra: string | null;
}

export interface VentasPorDia {
  fecha: string;
  totalVentas: number;
  montoTotal: number;
}
