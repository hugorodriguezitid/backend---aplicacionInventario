// /home/hugor/Escritorio/ProgramacionWeb/inventario-backend/src/config/db.ts
import 'dotenv/config';
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'java_user',
  password: process.env.DB_PASSWORD || '1234',
  database: process.env.DB_NAME || 'inventario_db',
  waitForConnections: true,
  connectionLimit: 10,
});

export default pool;