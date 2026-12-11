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

    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [rows] = await pool.query<ItemRow[]>(
      `SELECT id, codigo, nombre, categoria, unidad, stock_actual, stock_minimo, ubicacion, creado_en
       FROM items_inventario ${where} ORDER BY nombre ASC, id ASC`,
      params
    );

    return res.json(rows);
  } catch (error) {
    console.error('Error en listarItems:', error);
    return res.status(500).json({ error: 'Error al consultar el inventario' });
  }
}

export async function crearItem(req: Request, res: Response): Promise<Response> {
  const codigo = typeof req.body.codigo === 'string' ? req.body.codigo.trim() : '';
  const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
  const categoria = typeof req.body.categoria === 'string' ? req.body.categoria.trim() : '';
  const unidad = typeof req.body.unidad === 'string' ? req.body.unidad.trim() : '';
  const ubicacion =
    typeof req.body.ubicacion === 'string' && req.body.ubicacion.trim()
      ? req.body.ubicacion.trim()
      : null;

  const stockActual = req.body.stock_actual === undefined ? 0 : Number(req.body.stock_actual);
  const stockMinimo = req.body.stock_minimo === undefined ? 0 : Number(req.body.stock_minimo);

  if (!codigo || !nombre || !categoria || !unidad) {
    return res.status(400).json({ error: 'codigo, nombre, categoria y unidad son obligatorios' });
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
  } catch (error) {
    console.error('Error en crearItem:', error);
    return res.status(500).json({ error: 'Error al crear el ítem' });
  }
}