export type TipoMovimiento = 'entrada' | 'salida' | 'ajuste';
export type SeveridadReporte = 'baja' | 'media' | 'alta' | 'critica';
export type EstadoReporte = 'abierto' | 'en_revision' | 'resuelto';

export interface ItemInventario {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  unidad: string;
  stock_actual: number;
  stock_minimo: number;
  ubicacion: string | null;
}

export interface ReporteOperativo {
  id: number;
  item_id: number | null;
  usuario_id: number;
  titulo: string;
  descripcion: string;
  severidad: SeveridadReporte;
  estado: EstadoReporte;
  item_nombre?: string | null;
}