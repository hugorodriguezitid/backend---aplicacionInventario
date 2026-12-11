import cors from 'cors';
import express, { Request, Response } from 'express';
import pool from './config/db';
import movimientosRoutes from './routes/movimientosRoutes';
import { default as itemsRoutes, default as reportesRoutes } from './routes/reportesRoutes';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req: Request, res: Response): Promise<Response> => {
  try {
    await pool.query('SELECT 1');
    return res.json({
      ok: true,
      service: 'api',
      database: 'connected',
    });
  } catch (error: unknown) {
    const mensaje = error instanceof Error ? error.message : 'Error desconocido de base de datos';
    return res.status(500).json({
      ok: false,
      service: 'api',
      database: 'disconnected',
      error: mensaje,
    });
  }
});

app.use('/api/items', itemsRoutes);
app.use('/api/movimientos', movimientosRoutes);
app.use('/api/reportes', reportesRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

export default app;