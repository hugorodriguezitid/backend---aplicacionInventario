import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import pool from '../config/db';

export type SeveridadReporte = 'baja' | 'media' | 'alta' | 'critica';
export type EstadoReporte = 'abierto' | 'en_revision' | 'resuelto';

const SEVERIDADES_VALIDAS: readonly SeveridadReporte[] = ['baja', 'media', 'alta', 'critica'];
const ESTADOS_VALIDOS: readonly EstadoReporte[] = ['abierto', 'en_revision', 'resuelto'];

interface ReporteRow extends RowDataPacket {
  id: number;
  item_id: number | null;
  usuario_id: number;
  titulo: string;
  descripcion: string;
  severidad: SeveridadReporte;
  estado: EstadoReporte;
  creado_en: Date;
  item_nombre: string | null;
}

interface CrearReporteBody {
  item_id?: unknown;
  usuario_id?: unknown;
  titulo?: unknown;
  descripcion?: unknown;
  severidad?: unknown;
}

interface ActualizarEstadoBody {
  estado?: unknown;
}

function esSeveridad(valor: unknown): valor is SeveridadReporte {
  return typeof valor === 'string' && (SEVERIDADES_VALIDAS as readonly string[]).includes(valor);
}

function esEstado(valor: unknown): valor is EstadoReporte {
  return typeof valor === 'string' && (ESTADOS_VALIDOS as readonly string[]).includes(valor);
}

export async function listarReportes(req: Request, res: Response): Promise<Response> {
  try {
    const estadoFiltro = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
    const condiciones: string[] = [];
    const params: string[] = [];

    if (esEstado(estadoFiltro)) {
      condiciones.push('r.estado = ?');
      params.push(estadoFiltro);
    }

    const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [rows] = await pool.query<ReporteRow[]>(
      `SELECT r.id, r.item_id, r.usuario_id, r.titulo, r.descripcion,
              r.severidad, r.estado, r.creado_en,
              i.nombre AS item_nombre
       FROM reportes_operativos r
       LEFT JOIN items_inventario i ON r.item_id = i.id
       ${whereClause}
       ORDER BY r.creado_en DESC, r.id DESC`,
      params
    );

    return res.json(rows);
  } catch (error: unknown) {
    console.error('Error en listarReportes:', error);
    return res.status(500).json({ error: 'Error al obtener los reportes operativos' });
  }
}

export async function crearReporte(
  req: Request<unknown, unknown, CrearReporteBody>,
  res: Response
): Promise<Response> {
  const titulo = typeof req.body.titulo === 'string' ? req.body.titulo.trim() : '';
  const descripcion = typeof req.body.descripcion === 'string' ? req.body.descripcion.trim() : '';
  const usuarioIdNum = Number(req.body.usuario_id);
  const severidad: SeveridadReporte = esSeveridad(req.body.severidad)
    ? req.body.severidad
    : 'media';

  let itemIdNum: number | null = null;
  if (req.body.item_id !== undefined && req.body.item_id !== null) {
    const parsedItem = Number(req.body.item_id);
    if (!Number.isInteger(parsedItem) || parsedItem <= 0) {
      return res.status(400).json({ error: 'item_id debe ser null o un entero positivo' });
    }
    itemIdNum = parsedItem;
  }

  if (!Number.isInteger(usuarioIdNum) || usuarioIdNum <= 0) {
    return res.status(400).json({ error: 'usuario_id debe ser un entero positivo' });
  }
  if (!titulo || !descripcion) {
    return res.status(400).json({ error: 'titulo y descripcion son obligatorios' });
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO reportes_operativos (item_id, usuario_id, titulo, descripcion, severidad, estado)
       VALUES (?, ?, ?, ?, ?, 'abierto')`,
      [itemIdNum, usuarioIdNum, titulo, descripcion, severidad]
    );

    return res.status(201).json({
      id: result.insertId,
      item_id: itemIdNum,
      usuario_id: usuarioIdNum,
      titulo,
      descripcion,
      severidad,
      estado: 'abierto',
    });
  } catch (error: unknown) {
    console.error('Error en crearReporte:', error);
    return res.status(500).json({ error: 'Error al crear el reporte operativo' });
  }
}

export async function actualizarEstadoReporte(
  req: Request<{ id: string }, unknown, ActualizarEstadoBody>,
  res: Response
): Promise<Response> {
  const idNum = Number(req.params.id);
  const nuevoEstado = req.body.estado;

  if (!Number.isInteger(idNum) || idNum <= 0) {
    return res.status(400).json({ error: 'id de reporte inválido' });
  }
  if (!esEstado(nuevoEstado)) {
    return res.status(400).json({
      error: `estado inválido. Usa uno de: ${ESTADOS_VALIDOS.join(', ')}`,
    });
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      'UPDATE reportes_operativos SET estado = ? WHERE id = ?',
      [nuevoEstado, idNum]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Reporte no encontrado' });
    }

    return res.json({ id: idNum, estado: nuevoEstado });
  } catch (error: unknown) {
    console.error('Error en actualizarEstadoReporte:', error);
    return res.status(500).json({ error: 'Error al actualizar el estado del reporte' });
  }
}