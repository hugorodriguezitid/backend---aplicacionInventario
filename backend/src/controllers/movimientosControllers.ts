import { Request, Response } from 'express';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import pool from '../config/db';

export type TipoMovimiento = 'entrada' | 'salida' | 'ajuste';

const TIPOS_VALIDOS: readonly TipoMovimiento[] = ['entrada', 'salida', 'ajuste'];

interface CrearMovimientoBody {
  item_id?: unknown;
  usuario_id?: unknown;
  tipo?: unknown;
  cantidad?: unknown;
  motivo?: unknown;
}

interface ItemStockRow extends RowDataPacket {
  id: number;
  nombre: string;
  stock_actual: number;
}

interface MovimientoListadoRow extends RowDataPacket {
  id: number;
  tipo: TipoMovimiento;
  cantidad: number;
  motivo: string | null;
  creado_en: Date;
  item_id: number;
  codigo: string;
  item_nombre: string;
  unidad: string;
  usuario_id: number;
  usuario_nombre: string;
}

interface MysqlError extends Error {
  code?: string;
}

function esTipoMovimiento(valor: unknown): valor is TipoMovimiento {
  return typeof valor === 'string' && (TIPOS_VALIDOS as readonly string[]).includes(valor);
}

function tieneCodigoError(err: unknown): err is MysqlError {
  return typeof err === 'object' && err !== null && 'code' in err;
}

export async function crearMovimiento(
  req: Request<unknown, unknown, CrearMovimientoBody>,
  res: Response
): Promise<Response> {
  const { item_id, usuario_id, tipo, cantidad, motivo } = req.body;

  const itemIdNum = Number(item_id);
  const usuarioIdNum = Number(usuario_id);
  const cantidadNum = Number(cantidad);

  if (!Number.isInteger(itemIdNum) || itemIdNum <= 0) {
    return res.status(400).json({ error: 'item_id debe ser un entero positivo' });
  }
  if (!Number.isInteger(usuarioIdNum) || usuarioIdNum <= 0) {
    return res.status(400).json({ error: 'usuario_id debe ser un entero positivo' });
  }
  if (!esTipoMovimiento(tipo)) {
    return res.status(400).json({
      error: `tipo inválido. Usa uno de: ${TIPOS_VALIDOS.join(', ')}`,
    });
  }
  if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
    return res.status(400).json({ error: 'cantidad debe ser un entero mayor a 0' });
  }

  const motivoLimpio =
    typeof motivo === 'string' && motivo.trim().length > 0 ? motivo.trim() : null;

  let connection: PoolConnection | undefined;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [items] = await connection.query<ItemStockRow[]>(
      'SELECT id, nombre, stock_actual FROM items_inventario WHERE id = ? FOR UPDATE',
      [itemIdNum]
    );

    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'El ítem de inventario no existe' });
    }

    const stockAnterior = items[0].stock_actual;
    let nuevoStock: number;

    if (tipo === 'entrada') {
      nuevoStock = stockAnterior + cantidadNum;
    } else if (tipo === 'salida') {
      if (stockAnterior < cantidadNum) {
        await connection.rollback();
        return res.status(409).json({
          error: 'Stock insuficiente para realizar la salida',
          stock_actual: stockAnterior,
          cantidad_solicitada: cantidadNum,
        });
      }
      nuevoStock = stockAnterior - cantidadNum;
    } else {
      nuevoStock = cantidadNum;
    }

    const [insertResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO movimientos_inventario (item_id, usuario_id, tipo, cantidad, motivo)
       VALUES (?, ?, ?, ?, ?)`,
      [itemIdNum, usuarioIdNum, tipo, cantidadNum, motivoLimpio]
    );

    await connection.query<ResultSetHeader>(
      'UPDATE items_inventario SET stock_actual = ? WHERE id = ?',
      [nuevoStock, itemIdNum]
    );

    await connection.commit();

    return res.status(201).json({
      mensaje: 'Movimiento registrado correctamente',
      movimiento: {
        id: insertResult.insertId,
        item_id: itemIdNum,
        usuario_id: usuarioIdNum,
        tipo,
        cantidad: cantidadNum,
        motivo: motivoLimpio,
      },
      stock: {
        anterior: stockAnterior,
        actual: nuevoStock,
      },
    });
  } catch (error: unknown) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // Ignorar fallo secundario en rollback si la conexión cayó
      }
    }

    if (tieneCodigoError(error) && error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ error: 'El usuario_id especificado no existe' });
    }

    console.error('Error en crearMovimiento:', error);
    return res.status(500).json({ error: 'Error interno al registrar el movimiento' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

export async function listarMovimientos(_req: Request, res: Response): Promise<Response> {
  try {
    const [rows] = await pool.query<MovimientoListadoRow[]>(
      `SELECT m.id, m.tipo, m.cantidad, m.motivo, m.creado_en,
              i.id AS item_id, i.codigo, i.nombre AS item_nombre, i.unidad,
              u.id AS usuario_id, u.nombre AS usuario_nombre
       FROM movimientos_inventario m
       JOIN items_inventario i ON m.item_id = i.id
       JOIN usuarios u ON m.usuario_id = u.id
       ORDER BY m.creado_en DESC, m.id DESC
       LIMIT 100`
    );

    return res.json(rows);
  } catch (error: unknown) {
    console.error('Error en listarMovimientos:', error);
    return res.status(500).json({ error: 'Error al obtener los movimientos' });
  }
}