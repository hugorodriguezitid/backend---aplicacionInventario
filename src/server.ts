import cors from 'cors';
import 'dotenv/config';
import express, { Request, Response } from 'express';
import pool from './config/db';
import itemsRoutes from './routes/itemRoutes';
import movimientosRoutes from './routes/movimientosRoutes';
import reportesRoutes from './routes/reportesRoutes';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ ok: true, database: 'connected' });
  } catch (error) {
    console.error('Error en /api/health:', error);
    return res.status(500).json({ ok: false, database: 'disconnected' });
  }
});

app.use('/api/items', itemsRoutes);
app.use('/api/movimientos', movimientosRoutes);
app.use('/api/reportes', reportesRoutes);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API escuchando en http://0.0.0.0:${PORT}/api`);
});