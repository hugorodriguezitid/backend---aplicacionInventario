import { Router } from 'express';
import { crearMovimiento, listarMovimientos } from '../controllers/movimientosControllers';

const router = Router();

router.get('/', listarMovimientos);
router.post('/', crearMovimiento);

export default router;