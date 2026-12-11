import {
    ItemInventario,
    ReporteOperativo,
    SeveridadReporte,
    TipoMovimiento,
} from '../types/models';

// Cambia esta URL por la IP de tu computadora en la red local o 10.0.2.2 en emulador Android
const API_BASE_URL = 'http://192.168.1.50:3000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Error en la petición al servidor');
  }

  return data as T;
}

export const api = {
  getItems(params?: { q?: string; bajoStock?: boolean }): Promise<ItemInventario[]> {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.bajoStock) query.set('bajo_stock', 'true');
    const qs = query.toString();
    return request<ItemInventario[]>(`/items${qs ? `?${qs}` : ''}`);
  },

  crearMovimiento(payload: {
    item_id: number;
    usuario_id: number;
    tipo: TipoMovimiento;
    cantidad: number;
    motivo?: string;
  }) {
    return request('/movimientos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getReportes(): Promise<ReporteOperativo[]> {
    return request<ReporteOperativo[]>('/reportes');
  },

  crearReporte(payload: {
    item_id?: number | null;
    usuario_id: number;
    titulo: string;
    descripcion: string;
    severidad: SeveridadReporte;
  }) {
    return request<ReporteOperativo>('/reportes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};