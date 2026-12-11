import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import pool from '../config/db';

interface ItemRow extends RowDataPacket {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  unidad: string;
  stock_actual: number;
  stock_minimo: number;
  ubicacion: string | null;
  creado_en: Date;
}

interface CrearItemBody {
  codigo?: unknown;
  nombre?: unknown;
  categoria?: unknown;
  unidad?: unknown;
  stock_actual?: unknown;
  stock_minimo?: unknown;
  ubicacion?: unknown;
}

interface ActualizarItemBody {
  nombre?: unknown;
  categoria?: unknown;
  unidad?: unknown;
  stock_minimo?: unknown;
  ubicacion?: unknown;
}

interface MysqlError extends Error {
  code?: string;
}

function tieneCodigoError(err: unknown): err is MysqlError {
  return typeof err === 'object' && err !== null && 'code' in err;
}

export async function listarItems(req: Request, res: Response): Promise<Response> {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const bajoStock = req.query.bajo_stock === 'true';

    const condiciones: string[] = [];
    const params: (string | number)[] = [];

    if (q.length > 0) {
      const patron = `%${q}%`;
      condiciones.push('(codigo LIKE ? OR nombre LIKE ? OR categoria LIKE ?)');
      params.push(patron, patron, patron);
    }

    if (bajoStock) {
      condiciones.push('stock_actual <= stock_minimo');
    }

    const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [rows] = await pool.query<ItemRow[]>(
      `SELECT id, codigo, nombre, categoria, unidad, stock_actual, stock_minimo, ubicacion, creado_en
       FROM items_inventario
       ${whereClause}
       ORDER BY nombre ASC, id ASC`,
      params
    );

    return res.json(rows);
  } catch (error: unknown) {
    console.error('Error en listarItems:', error);
    return res.status(500).json({ error: 'Error al consultar el inventario' });
  }
}

export async function obtenerItemPorId(
  req: Request<{ id: string }>,
  res: Response
): Promise<Response> {
  const idNum = Number(req.params.id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return res.status(400).json({ error: 'id de ítem inválido' });
  }

  try {
    const [rows] = await pool.query<ItemRow[]>(
      `SELECT id, codigo, nombre, categoria, unidad, stock_actual, stock_minimo, ubicacion, creado_en
       FROM items_inventario
       WHERE id = ?`,
      [idNum]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Ítem no encontrado' });
    }

    return res.json(rows[0]);
  } catch (error: unknown) {
    console.error('Error en obtenerItemPorId:', error);
    return res.status(500).json({ error: 'Error al obtener el ítem' });
  }
}

export async function crearItem(
  req: Request<unknown, unknown, CrearItemBody>,
  res: Response
): Promise<Response> {
  const codigo = typeof req.body.codigo === 'string' ? req.body.codigo.trim() : '';
  const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
  const categoria = typeof req.body.categoria === 'string' ? req.body.categoria.trim() : '';
  const unidad = typeof req.body.unidad === 'string' ? req.body.unidad.trim() : '';
  const ubicacion =
    typeof req.body.ubicacion === 'string' && req.body.ubicacion.trim().length > 0
      ? req.body.ubicacion.trim()
      : null;

  const stockActual =
    req.body.stock_actual === undefined ? 0 : Number(req.body.stock_actual);
  const stockMinimo =
    req.body.stock_minimo === undefined ? 0 : Number(req.body.stock_minimo);

  if (!codigo || !nombre || !categoria || !unidad) {
    return res.status(400).json({
      error: 'codigo, nombre, categoria y unidad son obligatorios',
    });
  }
  if (!Number.isInteger(stockActual) || stockActual < 0) {
    return res.status(400).json({ error: 'stock_actual debe ser un entero >= 0' });
  }
  if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
    return res.status(400).json({ error: 'stock_minimo debe ser un entero >= 0' });
  }

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO items_inventario
        (codigo, nombre, categoria, unidad, stock_actual, stock_minimo, ubicacion)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [codigo, nombre, categoria, unidad, stockActual, stockMinimo, ubicacion]
    );

    return res.status(201).json({
      id: result.insertId,
      codigo,
      nombre,
      categoria,
      unidad,
      stock_actual: stockActual,
      stock_minimo: stockMinimo,
      ubicacion,
    });
  } catch (error: unknown) {
    if (tieneCodigoError(error) && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ya existe un ítem con ese código' });
    }
    console.error('Error en crearItem:', error);
    return res.status(500).json({ error: 'Error al crear el ítem' });
  }
}

export async function actualizarItem(
  req: Request<{ id: string }, unknown, ActualizarItemBody>,
  res: Response
): Promise<Response> {
  const idNum = Number(req.params.id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return res.status(400).json({ error: 'id de ítem inválido' });
  }

  const campos: string[] = [];
  const valores: (string | number | null)[] = [];

  if (typeof req.body.nombre === 'string' && req.body.nombre.trim().length > 0) {
    campos.push('nombre = ?');
    valores.push(req.body.nombre.trim());
  }
  if (typeof req.body.categoria === 'string' && req.body.categoria.trim().length > 0) {
    campos.push('categoria = ?');
    valores.push(req.body.categoria.trim());
  }
  if (typeof req.body.unidad === 'string' && req.body.unidad.trim().length > 0) {
    campos.push('unidad = ?');
    valores.push(req.body.unidad.trim());
  }
  if (req.body.stock_minimo !== undefined) {
    const minNum = Number(req.body.stock_minimo);
    if (!Number.isInteger(minNum) || minNum < 0) {
      return res.status(400).json({ error: 'stock_minimo debe ser un entero >= 0' });
    }
    campos.push('stock_minimo = ?');
    valores.push(minNum);
  }
  if (req.body.ubicacion !== undefined) {
    valores.push(
      typeof req.body.ubicacion === 'string' && req.body.ubicacion.trim().length > 0
        ? req.body.ubicacion.trim()
        : null
    );
    campos.push('ubicacion = ?');
  }

  if (campos.length === 0) {
    return res.status(400).json({ error: 'No enviaste campos válidos para actualizar' });
  }

  valores.push(idNum);

  try {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE items_inventario SET ${campos.join(', ')} WHERE id = ?`,
      valores
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Ítem no encontrado' });
    }

    return res.json({ id: idNum, actualizado: true });
  } catch (error: unknown) {
    console.error('Error en actualizarItem:', error);
    return res.status(500).json({ error: 'Error al actualizar el ítem' });
  }
}